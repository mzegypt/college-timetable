import {
  DayOfWeek,
  RoomType,
  SessionType,
  ScheduledSession,
  SessionRequirement,
  InstructorAvailability,
  RoomAvailability,
  CourseInstructor,
} from "@prisma/client";
import {
  prisma,
  parseJsonArray,
  timeToMinutes,
  minutesToTime,
  timesOverlap,
  isAvailableDuring,
  lectureRoomCapacity,
  labRoomCapacity,
  hasSectionCohortConflict,
  hasGroupCohortConflict,
} from "../lib/prisma";

type RoomWithAvailability = {
  id: number;
  type: RoomType;
  capacity: number;
  availability: RoomAvailability[];
};

type RequirementWithRelations = SessionRequirement & {
  course: {
    id: number;
    lecturesPerWeek: number;
    labsPerWeek: number;
    studentsPerGroup: number;
    studentsPerSection: number;
    numberOfGroups: number;
    sectionsPerGroup: number;
    instructors: (CourseInstructor & { instructor: { id: number; availability: InstructorAvailability[] } })[];
  };
  courseGroup: { id: number; name: string } | null;
  courseSection: { id: number; name: string } | null;
};

type ScheduledWithReq = {
  id?: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomId: number | null;
  instructorId: number | null;
  sessionRequirement: {
    courseId: number;
    courseGroupId: number | null;
    courseGroupName: string | null;
    courseSectionId: number | null;
    courseSectionName: string | null;
    sessionType: SessionType;
  };
};

export type SchedulePlacement = {
  sessionRequirementId: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomId: number | null;
  instructorId: number | null;
};

export type ScheduleResult = {
  scheduled: number;
  unscheduled: number;
  unscheduledDetails: { id: number; reason: string }[];
  placements: SchedulePlacement[];
};

interface SlotCandidate {
  day: DayOfWeek;
  startTime: string;
  endTime: string;
}

interface SchedulerContext {
  timetableId: number;
  workingDays: DayOfWeek[];
  dayStart: string;
  dayEnd: string;
  slotMinutes: number;
  rooms: RoomWithAvailability[];
  lockedSessions: ScheduledWithReq[];
  lockedRequirementIds: number[];
  requirements: RequirementWithRelations[];
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  const rand = mulberry32(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getActiveTimeGrid() {
  return prisma.timeGridConfig.findFirst({ where: { isActive: true } });
}

function generateSlots(
  workingDays: DayOfWeek[],
  dayStart: string,
  dayEnd: string,
  durationMinutes: number,
  slotMinutes: number
): SlotCandidate[] {
  const slots: SlotCandidate[] = [];
  const startMin = timeToMinutes(dayStart);
  const endMin = timeToMinutes(dayEnd);

  for (const day of workingDays) {
    for (let t = startMin; t + durationMinutes <= endMin; t += slotMinutes) {
      slots.push({
        day,
        startTime: minutesToTime(t),
        endTime: minutesToTime(t + durationMinutes),
      });
    }
  }
  return slots;
}

function instructorAvailable(
  availability: InstructorAvailability[],
  day: DayOfWeek,
  startTime: string,
  endTime: string
): boolean {
  return isAvailableDuring(availability, day, startTime, endTime);
}

function weeklyDivisionSessionCount(
  scheduled: ScheduledWithReq[],
  courseId: number,
  sessionType: SessionType,
  groupId: number | null,
  sectionId: number | null
): number {
  return scheduled.filter((s) => {
    if (s.sessionRequirement.courseId !== courseId) return false;
    if (s.sessionRequirement.sessionType !== sessionType) return false;
    if (sessionType === SessionType.LECTURE) {
      return groupId != null && s.sessionRequirement.courseGroupId === groupId;
    }
    if (sessionType === SessionType.LAB) {
      return sectionId != null && s.sessionRequirement.courseSectionId === sectionId;
    }
    return false;
  }).length;
}

function hasConflict(
  scheduled: ScheduledWithReq[],
  slot: SlotCandidate,
  roomId: number | null,
  instructorId: number | null,
  courseId: number,
  sessionType: SessionType,
  sectionId: number | null,
  sectionName: string | null,
  groupId: number | null,
  groupName: string | null,
  weeklyLimit: number
): boolean {
  if (sessionType === SessionType.LECTURE && groupId != null) {
    if (weeklyDivisionSessionCount(scheduled, courseId, SessionType.LECTURE, groupId, null) >= weeklyLimit) {
      return true;
    }
  }
  if (sessionType === SessionType.LAB && sectionId != null) {
    if (weeklyDivisionSessionCount(scheduled, courseId, SessionType.LAB, null, sectionId) >= weeklyLimit) {
      return true;
    }
  }

  for (const s of scheduled) {
    if (s.dayOfWeek !== slot.day) continue;
    if (!timesOverlap(s.startTime, s.endTime, slot.startTime, slot.endTime)) continue;

    if (roomId && s.roomId === roomId) return true;
    if (instructorId && s.instructorId === instructorId) return true;

    if (
      hasSectionCohortConflict(
        sectionId,
        sectionName,
        s.sessionRequirement.courseSectionId,
        s.sessionRequirement.courseSectionName
      )
    ) {
      return true;
    }

    if (
      hasGroupCohortConflict(
        groupId,
        groupName,
        s.sessionRequirement.courseGroupId,
        s.sessionRequirement.courseGroupName
      )
    ) {
      return true;
    }

    if (
      !sectionId &&
      !groupId &&
      s.sessionRequirement.courseId === courseId &&
      s.sessionRequirement.sessionType === SessionType.LECTURE &&
      !s.sessionRequirement.courseSectionId &&
      !s.sessionRequirement.courseGroupId
    ) {
      return true;
    }
  }
  return false;
}

function sortDays(preferred: DayOfWeek[], allDays: DayOfWeek[]): DayOfWeek[] {
  const rest = allDays.filter((d) => !preferred.includes(d));
  return [...preferred, ...rest];
}

function getCourseLectureDays(scheduled: ScheduledWithReq[], courseId: number): DayOfWeek[] {
  const days = new Set<DayOfWeek>();
  for (const s of scheduled) {
    if (
      s.sessionRequirement.courseId === courseId &&
      s.sessionRequirement.sessionType === SessionType.LECTURE
    ) {
      days.add(s.dayOfWeek);
    }
  }
  return Array.from(days);
}

function sortSlotsForSameCourseDay(
  slots: SlotCandidate[],
  courseLectureDays: DayOfWeek[],
  preferredDays: DayOfWeek[],
  seed: number
): SlotCandidate[] {
  if (courseLectureDays.length === 0) return slots;

  const onCourseDay: SlotCandidate[] = [];
  const onPreferred: SlotCandidate[] = [];
  const other: SlotCandidate[] = [];

  for (const slot of slots) {
    if (courseLectureDays.includes(slot.day)) {
      onCourseDay.push(slot);
    } else if (preferredDays.includes(slot.day)) {
      onPreferred.push(slot);
    } else {
      other.push(slot);
    }
  }

  return [
    ...shuffleWithSeed(onCourseDay, seed),
    ...shuffleWithSeed(onPreferred, seed + 11),
    ...shuffleWithSeed(other, seed + 23),
  ];
}

function orderRequirements(requirements: RequirementWithRelations[], seed: number) {
  const ordered = [...requirements].sort((a, b) => {
    if (a.sessionType === SessionType.LAB && b.sessionType !== SessionType.LAB) return -1;
    if (b.sessionType === SessionType.LAB && a.sessionType !== SessionType.LAB) return 1;
    if (a.sessionType === SessionType.LECTURE && b.sessionType === SessionType.LECTURE) {
      if (a.courseId !== b.courseId) return a.courseId - b.courseId;
      return (a.courseGroupId ?? 0) - (b.courseGroupId ?? 0);
    }
    return b.durationMinutes - a.durationMinutes;
  });

  const result: RequirementWithRelations[] = [];
  let i = 0;
  while (i < ordered.length) {
    if (ordered[i].sessionType !== SessionType.LECTURE) {
      result.push(ordered[i]);
      i++;
      continue;
    }
    const courseId = ordered[i].courseId;
    const batch: RequirementWithRelations[] = [];
    while (i < ordered.length && ordered[i].courseId === courseId && ordered[i].sessionType === SessionType.LECTURE) {
      batch.push(ordered[i]);
      i++;
    }
    result.push(...shuffleWithSeed(batch, seed + courseId * 13));
  }
  return result;
}

async function buildSchedulerContext(
  timetableId: number,
  preserveLocks: boolean
): Promise<SchedulerContext> {
  const timeGrid = await getActiveTimeGrid();
  const workingDays = parseJsonArray<DayOfWeek>(
    timeGrid?.workingDays ?? '["SAT","SUN","MON","TUE","WED","THU"]'
  );

  const lockedSessions = preserveLocks
    ? await prisma.scheduledSession.findMany({
        where: { timetableId, isLocked: true },
        include: { sessionRequirement: { include: { courseSection: true, courseGroup: true } } },
      })
    : [];

  const requirements = await prisma.sessionRequirement.findMany({
    where: {
      timetableId,
      id: { notIn: lockedSessions.map((s) => s.sessionRequirementId) },
    },
    include: {
      course: {
        include: {
          instructors: { include: { instructor: { include: { availability: true } } } },
        },
      },
      courseGroup: true,
      courseSection: true,
    },
  });

  const rooms = await prisma.room.findMany({ include: { availability: true } });

  return {
    timetableId,
    workingDays,
    dayStart: timeGrid?.dayStartTime ?? "08:00",
    dayEnd: timeGrid?.dayEndTime ?? "17:00",
    slotMinutes: timeGrid?.slotMinutes ?? 60,
    rooms,
    lockedRequirementIds: lockedSessions.map((s) => s.sessionRequirementId),
    lockedSessions: lockedSessions.map((s) => ({
      id: s.id,
      dayOfWeek: s.dayOfWeek,
      startTime: s.startTime,
      endTime: s.endTime,
      roomId: s.roomId,
      instructorId: s.instructorId,
      sessionRequirement: {
        courseId: s.sessionRequirement.courseId,
        courseGroupId: s.sessionRequirement.courseGroupId,
        courseGroupName: s.sessionRequirement.courseGroup?.name ?? null,
        courseSectionId: s.sessionRequirement.courseSectionId,
        courseSectionName: s.sessionRequirement.courseSection?.name ?? null,
        sessionType: s.sessionRequirement.sessionType,
      },
    })),
    requirements: requirements as RequirementWithRelations[],
  };
}

export function runSchedule(context: SchedulerContext, seed = 0): ScheduleResult {
  const requirements = orderRequirements(context.requirements as RequirementWithRelations[], seed);

  const scheduled: ScheduledWithReq[] = [...context.lockedSessions];
  const placements: SchedulePlacement[] = [];
  let scheduledCount = context.lockedSessions.length;
  let unscheduledCount = 0;
  const unscheduledDetails: { id: number; reason: string }[] = [];

  for (const req of requirements) {
    const preferredDays = parseJsonArray<DayOfWeek>(req.preferredDays);
    const dayOrder = sortDays(preferredDays, context.workingDays);
    const roomType = req.sessionType === SessionType.LAB ? RoomType.LAB : RoomType.LECTURE;

    const minCapacity =
      req.sessionType === SessionType.LAB
        ? labRoomCapacity(req.course)
        : lectureRoomCapacity(req.course);

    const eligibleRooms = shuffleWithSeed(
      context.rooms.filter(
        (r) => r.type === roomType && r.capacity >= minCapacity && r.availability.length > 0
      ),
      seed + req.id * 17
    );

    const eligibleInstructors = shuffleWithSeed(
      req.course.instructors
        .filter((ci) => ci.sessionType === req.sessionType)
        .map((ci) => ci.instructor),
      seed + req.id * 31
    );

    const slots = sortSlotsForSameCourseDay(
      shuffleWithSeed(
        generateSlots(
          dayOrder.filter((d) => context.workingDays.includes(d)),
          context.dayStart,
          context.dayEnd,
          req.durationMinutes,
          context.slotMinutes
        ),
        seed + req.id * 7
      ),
      req.sessionType === SessionType.LECTURE
        ? getCourseLectureDays(scheduled, req.courseId)
        : [],
      preferredDays,
      seed + req.id * 19
    );

    let placed = false;
    let lastReason = "No valid slot found";

    for (const slot of slots) {
      if (!eligibleRooms.length) {
        lastReason = `No ${roomType} room with capacity >= ${minCapacity} and availability configured`;
        break;
      }

      for (const room of eligibleRooms) {
        if (!isAvailableDuring(room.availability, slot.day, slot.startTime, slot.endTime)) {
          lastReason = `Room ${room.id} not available at ${slot.day} ${slot.startTime}–${slot.endTime}`;
          continue;
        }

        const instructorCandidates: { id: number | null; availability: InstructorAvailability[] }[] =
          eligibleInstructors.length
            ? eligibleInstructors.map((i) => ({ id: i.id, availability: i.availability }))
            : [{ id: null, availability: [] }];

        for (const instructor of instructorCandidates) {
          const instructorId = instructor.id ?? null;
          if (
            instructorId &&
            !instructorAvailable(instructor.availability, slot.day, slot.startTime, slot.endTime)
          ) {
            lastReason = "Instructor not available at this time";
            continue;
          }

          if (
            hasConflict(
              scheduled,
              slot,
              room.id,
              instructorId,
              req.courseId,
              req.sessionType,
              req.courseSectionId,
              req.courseSection?.name ?? null,
              req.courseGroupId,
              req.courseGroup?.name ?? null,
              req.sessionType === SessionType.LAB
                ? Math.max(1, req.course.labsPerWeek)
                : Math.max(1, req.course.lecturesPerWeek)
            )
          ) {
            lastReason = "Room, instructor, section, or group conflict";
            continue;
          }

          const placement: SchedulePlacement = {
            sessionRequirementId: req.id,
            dayOfWeek: slot.day,
            startTime: slot.startTime,
            endTime: slot.endTime,
            roomId: room.id,
            instructorId,
          };

          scheduled.push({
            dayOfWeek: slot.day,
            startTime: slot.startTime,
            endTime: slot.endTime,
            roomId: room.id,
            instructorId,
            sessionRequirement: {
              courseId: req.courseId,
              courseGroupId: req.courseGroupId,
              courseGroupName: req.courseGroup?.name ?? null,
              courseSectionId: req.courseSectionId,
              courseSectionName: req.courseSection?.name ?? null,
              sessionType: req.sessionType,
            },
          });

          placements.push(placement);
          scheduledCount++;
          placed = true;
          break;
        }
        if (placed) break;
      }
      if (placed) break;
    }

    if (!placed) {
      unscheduledCount++;
      unscheduledDetails.push({ id: req.id, reason: lastReason });
    }
  }

  return {
    scheduled: scheduledCount,
    unscheduled: unscheduledCount,
    unscheduledDetails,
    placements,
  };
}

async function persistSchedule(
  timetableId: number,
  context: SchedulerContext,
  result: ScheduleResult
) {
  await prisma.scheduledSession.deleteMany({
    where: { timetableId, isLocked: false },
  });

  await prisma.sessionRequirement.updateMany({
    where: { timetableId },
    data: { isScheduled: false, unscheduledReason: null },
  });

  for (const reqId of context.lockedRequirementIds) {
    await prisma.sessionRequirement.update({
      where: { id: reqId },
      data: { isScheduled: true },
    });
  }

  for (const placement of result.placements) {
    await prisma.scheduledSession.create({
      data: {
        timetableId,
        sessionRequirementId: placement.sessionRequirementId,
        dayOfWeek: placement.dayOfWeek,
        startTime: placement.startTime,
        endTime: placement.endTime,
        roomId: placement.roomId,
        instructorId: placement.instructorId,
      },
    });

    await prisma.sessionRequirement.update({
      where: { id: placement.sessionRequirementId },
      data: { isScheduled: true, unscheduledReason: null },
    });
  }

  for (const detail of result.unscheduledDetails) {
    await prisma.sessionRequirement.update({
      where: { id: detail.id },
      data: { isScheduled: false, unscheduledReason: detail.reason },
    });
  }
}

export async function generateTimetable(timetableId: number, preserveLocks = false) {
  const context = await buildSchedulerContext(timetableId, preserveLocks);
  const result = runSchedule(context, 0);
  await persistSchedule(timetableId, context, result);
  return {
    scheduled: result.scheduled,
    unscheduled: result.unscheduled,
    unscheduledDetails: result.unscheduledDetails,
  };
}

export async function generateTimetableOptions(
  timetableId: number,
  count = 3,
  preserveLocks = false
) {
  const optionCount = Math.min(Math.max(count, 1), 10);
  const context = await buildSchedulerContext(timetableId, preserveLocks);

  const results: ScheduleResult[] = [];
  for (let i = 0; i < optionCount; i++) {
    results.push(runSchedule(context, 1000 + i * 7919));
  }

  results.sort((a, b) => {
    if (b.scheduled !== a.scheduled) return b.scheduled - a.scheduled;
    return a.unscheduled - b.unscheduled;
  });

  await prisma.timetableOption.deleteMany({ where: { timetableId } });

  const options = [];
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const option = await prisma.timetableOption.create({
      data: {
        timetableId,
        optionIndex: i + 1,
        scheduledCount: result.scheduled,
        unscheduledCount: result.unscheduled,
        placements: JSON.stringify(result.placements),
        unscheduledDetails: JSON.stringify(result.unscheduledDetails),
      },
    });
    options.push({
      id: option.id,
      optionIndex: option.optionIndex,
      scheduled: option.scheduledCount,
      unscheduled: option.unscheduledCount,
      unscheduledDetails: result.unscheduledDetails,
    });
  }

  return { options, generated: options.length };
}

export async function applyTimetableOption(timetableId: number, optionId: number) {
  const option = await prisma.timetableOption.findFirst({
    where: { id: optionId, timetableId },
  });
  if (!option) throw new Error("Option not found");

  const context = await buildSchedulerContext(timetableId, true);
  const placements = parseJsonArray<SchedulePlacement>(option.placements);
  const unscheduledDetails = parseJsonArray<{ id: number; reason: string }>(
    option.unscheduledDetails
  );

  const result: ScheduleResult = {
    scheduled: option.scheduledCount,
    unscheduled: option.unscheduledCount,
    placements,
    unscheduledDetails,
  };

  await persistSchedule(timetableId, context, result);

  return {
    optionId: option.id,
    optionIndex: option.optionIndex,
    scheduled: result.scheduled,
    unscheduled: result.unscheduled,
    unscheduledDetails: result.unscheduledDetails,
  };
}

export async function listTimetableOptions(timetableId: number) {
  const options = await prisma.timetableOption.findMany({
    where: { timetableId },
    orderBy: { optionIndex: "asc" },
  });

  return options.map((o) => ({
    id: o.id,
    optionIndex: o.optionIndex,
    scheduled: o.scheduledCount,
    unscheduled: o.unscheduledCount,
    unscheduledDetails: parseJsonArray<{ id: number; reason: string }>(o.unscheduledDetails),
    createdAt: o.createdAt,
  }));
}
