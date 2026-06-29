import { prisma, timesOverlap, isAvailableDuring, hasSectionCohortConflict, hasGroupCohortConflict, groupDisplayName } from "../lib/prisma";

function sessionLabel(
  req: {
    sessionType: string;
    courseGroup?: { name: string } | null;
    courseSection?: { name: string } | null;
    course: { subject: { code: string } };
  }
) {
  const code = req.course.subject.code;
  const part = req.courseSection
    ? req.courseSection.name
    : req.courseGroup
      ? groupDisplayName(req.courseGroup.name)
      : "";
  return `${code} ${req.sessionType}${part ? ` ${part}` : ""}`;
}

export async function validateConflicts(timetableId: number) {
  const sessions = await prisma.scheduledSession.findMany({
    where: { timetableId },
    include: {
      sessionRequirement: {
        include: {
          courseGroup: true,
          courseSection: true,
          course: { include: { subject: true } },
        },
      },
      room: true,
      instructor: true,
    },
  });

  const conflicts: {
    type: string;
    sessionAId: number;
    sessionBId: number;
    message: string;
  }[] = [];

  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i];
      const b = sessions[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (!timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) continue;

      const labelA = sessionLabel(a.sessionRequirement);
      const labelB = sessionLabel(b.sessionRequirement);

      if (a.roomId && a.roomId === b.roomId) {
        conflicts.push({
          type: "room",
          sessionAId: a.id,
          sessionBId: b.id,
          message: `Room conflict: ${labelA} and ${labelB} at ${a.startTime}-${a.endTime}`,
        });
      }
      if (a.instructorId && a.instructorId === b.instructorId) {
        conflicts.push({
          type: "instructor",
          sessionAId: a.id,
          sessionBId: b.id,
          message: `Instructor conflict: ${labelA} and ${labelB}`,
        });
      }
      if (
        hasSectionCohortConflict(
          a.sessionRequirement.courseSectionId,
          a.sessionRequirement.courseSection?.name,
          b.sessionRequirement.courseSectionId,
          b.sessionRequirement.courseSection?.name
        )
      ) {
        const sameCourse =
          a.sessionRequirement.courseSectionId === b.sessionRequirement.courseSectionId;
        conflicts.push({
          type: "section",
          sessionAId: a.id,
          sessionBId: b.id,
          message: sameCourse
            ? `Section conflict: ${labelA} and ${labelB}`
            : `Section cohort conflict: ${a.sessionRequirement.courseSection?.name} cannot attend ${labelA} and ${labelB} at the same time`,
        });
      }
      if (
        hasGroupCohortConflict(
          a.sessionRequirement.courseGroupId,
          a.sessionRequirement.courseGroup?.name,
          b.sessionRequirement.courseGroupId,
          b.sessionRequirement.courseGroup?.name
        )
      ) {
        const sameCourse =
          a.sessionRequirement.courseGroupId === b.sessionRequirement.courseGroupId;
        const groupLabel = groupDisplayName(a.sessionRequirement.courseGroup?.name ?? "");
        conflicts.push({
          type: "group",
          sessionAId: a.id,
          sessionBId: b.id,
          message: sameCourse
            ? `Group conflict: ${labelA} and ${labelB}`
            : `Group cohort conflict: ${groupLabel} cannot attend ${labelA} and ${labelB} at the same time`,
        });
      }
    }
  }

  return conflicts;
}

export async function validateSessionMove(
  sessionId: number,
  update: {
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomId: number | null;
    instructorId: number | null;
  }
) {
  const session = await prisma.scheduledSession.findUnique({
    where: { id: sessionId },
    include: { sessionRequirement: { include: { courseSection: true, courseGroup: true } } },
  });
  if (!session) return { valid: false, conflicts: ["Session not found"] };

  const others = await prisma.scheduledSession.findMany({
    where: { timetableId: session.timetableId, id: { not: sessionId } },
    include: {
      sessionRequirement: {
        include: { course: { include: { subject: true } }, courseGroup: true, courseSection: true },
      },
    },
  });

  const conflicts: string[] = [];

  if (update.roomId) {
    const room = await prisma.room.findUnique({
      where: { id: update.roomId },
      include: { availability: true },
    });
    if (room && !isAvailableDuring(room.availability, update.dayOfWeek, update.startTime, update.endTime)) {
      conflicts.push(`Room is not available at ${update.dayOfWeek} ${update.startTime}–${update.endTime}`);
    }
  }

  if (update.instructorId) {
    const instructor = await prisma.instructor.findUnique({
      where: { id: update.instructorId },
      include: { availability: true },
    });
    if (
      instructor &&
      !isAvailableDuring(instructor.availability, update.dayOfWeek, update.startTime, update.endTime)
    ) {
      conflicts.push(`Instructor is not available at ${update.dayOfWeek} ${update.startTime}–${update.endTime}`);
    }
  }

  for (const other of others) {
    if (other.dayOfWeek !== update.dayOfWeek) continue;
    if (!timesOverlap(update.startTime, update.endTime, other.startTime, other.endTime)) continue;

    if (update.roomId && other.roomId === update.roomId) {
      conflicts.push(`Room already booked at this time`);
    }
    if (update.instructorId && other.instructorId === update.instructorId) {
      conflicts.push(`Instructor already booked at this time`);
    }
    if (
      hasSectionCohortConflict(
        session.sessionRequirement.courseSectionId,
        session.sessionRequirement.courseSection?.name,
        other.sessionRequirement.courseSectionId,
        other.sessionRequirement.courseSection?.name
      )
    ) {
      const sameCourse =
        session.sessionRequirement.courseSectionId === other.sessionRequirement.courseSectionId;
      conflicts.push(
        sameCourse
          ? `Section already has a session at this time`
          : `${session.sessionRequirement.courseSection?.name ?? "Section"} already has ${other.sessionRequirement.course?.subject?.code ?? "another subject"} at this time`
      );
    }
    if (
      hasGroupCohortConflict(
        session.sessionRequirement.courseGroupId,
        session.sessionRequirement.courseGroup?.name,
        other.sessionRequirement.courseGroupId,
        other.sessionRequirement.courseGroup?.name
      )
    ) {
      const sameCourse =
        session.sessionRequirement.courseGroupId === other.sessionRequirement.courseGroupId;
      conflicts.push(
        sameCourse
          ? `Group already has a session at this time`
          : `${groupDisplayName(session.sessionRequirement.courseGroup?.name ?? "")} already has ${other.sessionRequirement.course?.subject?.code ?? "another subject"} at this time`
      );
    }
  }

  return { valid: conflicts.length === 0, conflicts };
}
