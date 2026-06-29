import { SessionType } from "@prisma/client";
import { prisma, parseJsonArray, GROUP_NAMES, sectionName } from "../lib/prisma";

function groupName(index: number): string {
  return GROUP_NAMES[index] ?? String.fromCharCode(65 + index);
}

export async function syncCourseDivisions(courseId: number) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      groups: { include: { sections: true }, orderBy: { id: "asc" } },
      sections: true,
    },
  });
  if (!course) return;

  const needsGroups = course.hasLecture || course.hasLab;
  const targetGroupCount = needsGroups ? Math.max(1, course.numberOfGroups) : 0;
  const sectionsPerGroup = Math.max(1, course.sectionsPerGroup ?? 3);
  const targetSectionCount = course.hasLab ? targetGroupCount * sectionsPerGroup : 0;

  const groupsNeedRebuild =
    course.groups.length !== targetGroupCount ||
    (course.hasLab &&
      (course.sections.length !== targetSectionCount ||
        course.groups.some((g) => g.sections.length !== sectionsPerGroup)));

  if (groupsNeedRebuild) {
    await prisma.courseSection.deleteMany({ where: { courseId } });
    await prisma.courseGroup.deleteMany({ where: { courseId } });

    for (let g = 0; g < targetGroupCount; g++) {
      const group = await prisma.courseGroup.create({
        data: { courseId, name: groupName(g) },
      });

      if (course.hasLab) {
        for (let s = 0; s < sectionsPerGroup; s++) {
          const globalIndex = g * sectionsPerGroup + s;
          await prisma.courseSection.create({
            data: {
              courseId,
              courseGroupId: group.id,
              name: sectionName(globalIndex),
            },
          });
        }
      }
    }
  } else {
    for (let g = 0; g < course.groups.length; g++) {
      const expected = groupName(g);
      if (course.groups[g].name !== expected) {
        await prisma.courseGroup.update({
          where: { id: course.groups[g].id },
          data: { name: expected },
        });
      }
    }

    if (course.hasLab) {
      let globalIndex = 0;
      for (const group of course.groups) {
        const sortedSections = [...group.sections].sort((a, b) => a.id - b.id);
        for (const section of sortedSections) {
          const expected = sectionName(globalIndex);
          if (section.name !== expected) {
            await prisma.courseSection.update({
              where: { id: section.id },
              data: { name: expected },
            });
          }
          globalIndex++;
        }
      }
    } else if (course.sections.length > 0) {
      await prisma.courseSection.deleteMany({ where: { courseId } });
    }
  }

  await prisma.course.update({
    where: { id: courseId },
    data: {
      hasSections: course.hasLab,
      numberOfSections: targetSectionCount || 1,
      sectionsPerGroup: course.hasLab ? sectionsPerGroup : course.sectionsPerGroup,
    },
  });
}

export async function expandCourseRequirements(
  timetableId: number,
  options: { fullRebuild?: boolean } = {}
) {
  const { fullRebuild = true } = options;

  const timetable = await prisma.timetable.findUnique({
    where: { id: timetableId },
    include: { term: true },
  });
  if (!timetable) throw new Error("Timetable not found");

  const termCourses = await prisma.course.findMany({
    where: { termId: timetable.termId },
    select: { id: true },
  });

  for (const { id } of termCourses) {
    await syncCourseDivisions(id);
  }

  if (fullRebuild) {
    await prisma.scheduledSession.deleteMany({ where: { timetableId } });
    await prisma.sessionRequirement.deleteMany({ where: { timetableId } });
  } else {
    const lockedReqIds = (
      await prisma.scheduledSession.findMany({
        where: { timetableId, isLocked: true },
        select: { sessionRequirementId: true },
      })
    ).map((s) => s.sessionRequirementId);

    await prisma.sessionRequirement.deleteMany({
      where: {
        timetableId,
        id: { notIn: lockedReqIds.length ? lockedReqIds : [-1] },
      },
    });

    await prisma.scheduledSession.deleteMany({
      where: { timetableId, isLocked: false },
    });
  }

  const coursesWithDivisions = await prisma.course.findMany({
    where: { termId: timetable.termId },
    include: {
      sections: { orderBy: { id: "asc" } },
      groups: { orderBy: { id: "asc" } },
      subject: true,
    },
  });

  let created = 0;

  for (const course of coursesWithDivisions) {
    if (course.hasLecture && course.lecturesPerWeek > 0) {
      const lecturesPerGroup = Math.max(1, course.lecturesPerWeek);

      if (course.groups.length > 0) {
        for (const group of course.groups) {
          for (let i = 0; i < lecturesPerGroup; i++) {
            await prisma.sessionRequirement.create({
              data: {
                timetableId,
                courseId: course.id,
                courseSectionId: null,
                courseGroupId: group.id,
                sessionType: SessionType.LECTURE,
                durationMinutes: course.lectureDurationMinutes,
                sessionsPerWeek: 1,
                preferredDays: course.preferredLectureDays,
              },
            });
            created++;
          }
        }
      } else {
        for (let i = 0; i < lecturesPerGroup; i++) {
          await prisma.sessionRequirement.create({
            data: {
              timetableId,
              courseId: course.id,
              courseSectionId: null,
              courseGroupId: null,
              sessionType: SessionType.LECTURE,
              durationMinutes: course.lectureDurationMinutes,
              sessionsPerWeek: 1,
              preferredDays: course.preferredLectureDays,
            },
          });
          created++;
        }
      }
    }

    if (course.hasLab && course.labsPerWeek > 0) {
      const labsPerSection = Math.max(1, course.labsPerWeek);
      const sections = course.sections.length > 0 ? course.sections : [];

      if (sections.length === 0) {
        continue;
      }

      for (const section of sections) {
        for (let i = 0; i < labsPerSection; i++) {
          await prisma.sessionRequirement.create({
            data: {
              timetableId,
              courseId: course.id,
              courseSectionId: section.id,
              courseGroupId: null,
              sessionType: SessionType.LAB,
              durationMinutes: course.labDurationMinutes,
              sessionsPerWeek: 1,
              preferredDays: course.preferredLabDays,
            },
          });
          created++;
        }
      }
    }
  }

  return { created, courses: coursesWithDivisions.length };
}

export { parseJsonArray };
