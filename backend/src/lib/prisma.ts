import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export function parseJsonArray<T>(value: string, fallback: T[] = []): T[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const aStart = timeToMinutes(startA);
  const aEnd = timeToMinutes(endA);
  const bStart = timeToMinutes(startB);
  const bEnd = timeToMinutes(endB);
  return aStart < bEnd && bStart < aEnd;
}

export function isAvailableDuring(
  availability: { dayOfWeek: string; startTime: string; endTime: string }[],
  day: string,
  startTime: string,
  endTime: string
): boolean {
  if (availability.length === 0) return false;
  return availability.some(
    (a) =>
      a.dayOfWeek === day &&
      timeToMinutes(a.startTime) <= timeToMinutes(startTime) &&
      timeToMinutes(a.endTime) >= timeToMinutes(endTime)
  );
}

export const GROUP_NAMES = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function sectionName(index: number): string {
  return `Section ${index + 1}`;
}

export function groupDisplayName(name: string): string {
  return name.startsWith("Group ") ? name : `Group ${name}`;
}

/** Same student cohort (e.g. "Section 1") cannot attend two lab sessions at once, even across courses. */
export function hasSectionCohortConflict(
  sectionIdA: number | null | undefined,
  sectionNameA: string | null | undefined,
  sectionIdB: number | null | undefined,
  sectionNameB: string | null | undefined
): boolean {
  if (!sectionNameA || !sectionNameB) return false;
  if (sectionIdA && sectionIdB && sectionIdA === sectionIdB) return true;
  return sectionNameA === sectionNameB;
}

/** Same lecture group (e.g. "A") cannot attend two subjects at once, even across courses. */
export function hasGroupCohortConflict(
  groupIdA: number | null | undefined,
  groupNameA: string | null | undefined,
  groupIdB: number | null | undefined,
  groupNameB: string | null | undefined
): boolean {
  if (!groupNameA || !groupNameB) return false;
  if (groupIdA && groupIdB && groupIdA === groupIdB) return true;
  return groupNameA === groupNameB;
}

/** Total students divided evenly across lecture groups (room capacity per group). */
export function lectureRoomCapacity(course: {
  numberOfGroups: number;
  studentsPerGroup: number;
}): number {
  const total = course.studentsPerGroup || 30;
  if (course.numberOfGroups > 1) {
    return Math.ceil(total / course.numberOfGroups);
  }
  return total;
}

/** Total students divided evenly across lab sections (room capacity per section). */
export function labRoomCapacity(course: {
  numberOfGroups: number;
  sectionsPerGroup: number;
  studentsPerSection: number;
}): number {
  const total = course.studentsPerSection || 30;
  const totalSections = course.numberOfGroups * course.sectionsPerGroup;
  if (totalSections > 1) {
    return Math.ceil(total / totalSections);
  }
  return total;
}
