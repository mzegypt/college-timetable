export type DayOfWeek = "SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";
export type RoomType = "LECTURE" | "LAB";
export type SessionType = "LECTURE" | "LAB";

export interface Level {
  id: number;
  name: string;
  order: number;
  subjects?: Subject[];
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  creditHours?: number;
  levelId: number;
  level?: Level;
}

export interface Term {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface RoomAvailability {
  id?: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface Room {
  id: number;
  name: string;
  type: RoomType;
  capacity: number;
  building?: string;
  availability: RoomAvailability[];
}

export interface InstructorAvailability {
  id?: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface Instructor {
  id: number;
  name: string;
  email?: string;
  availability: InstructorAvailability[];
  courseLinks?: CourseInstructor[];
}

export interface CourseInstructor {
  id: number;
  courseId: number;
  instructorId: number;
  sessionType: SessionType;
  instructor?: Instructor;
}

export interface CourseSection {
  id: number;
  courseId: number;
  courseGroupId: number;
  name: string;
  group?: CourseGroup;
}

export interface CourseGroup {
  id: number;
  courseId: number;
  name: string;
  sections?: CourseSection[];
}

export interface Course {
  id: number;
  subjectId: number;
  termId: number;
  hasLecture: boolean;
  lectureDurationMinutes: number;
  lecturesPerWeek: number;
  preferredLectureDays: string;
  hasLab: boolean;
  labDurationMinutes: number;
  labsPerWeek: number;
  preferredLabDays: string;
  hasSections: boolean;
  numberOfSections: number;
  sectionsPerGroup: number;
  studentsPerSection: number;
  numberOfGroups: number;
  studentsPerGroup: number;
  subject?: Subject & { level?: Level };
  term?: Term;
  sections?: CourseSection[];
  groups?: CourseGroup[];
  instructors?: CourseInstructor[];
}

export interface TimetableOption {
  id: number;
  optionIndex: number;
  scheduled: number;
  unscheduled: number;
  unscheduledDetails?: { id: number; reason: string }[];
  createdAt?: string;
}

export interface Timetable {
  id: number;
  termId: number;
  name: string;
  term?: Term;
  scheduledSessions?: ScheduledSession[];
  sessionRequirements?: SessionRequirement[];
}

export interface SessionRequirement {
  id: number;
  timetableId: number;
  courseId: number;
  courseSectionId?: number | null;
  courseGroupId?: number | null;
  sessionType: SessionType;
  durationMinutes: number;
  isScheduled: boolean;
  unscheduledReason?: string;
  course?: Course & { subject?: Subject };
  courseSection?: CourseSection;
  courseGroup?: CourseGroup;
}

export interface ScheduledSession {
  id: number;
  timetableId: number;
  sessionRequirementId: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomId?: number;
  instructorId?: number;
  isLocked: boolean;
  sessionRequirement?: SessionRequirement & {
    course?: Course & { subject?: Subject & { level?: Level } };
    courseSection?: CourseSection;
    courseGroup?: CourseGroup;
  };
  room?: Room;
  instructor?: Instructor;
}

export interface TimeGridConfig {
  id: number;
  name: string;
  workingDays: string;
  dayStartTime: string;
  dayEndTime: string;
  slotMinutes: number;
  isActive: boolean;
}

export interface Conflict {
  type: string;
  sessionAId: number;
  sessionBId: number;
  message: string;
}

export const DAYS: DayOfWeek[] = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"];
export const WORK_DAYS: DayOfWeek[] = ["SAT", "SUN", "MON", "TUE", "WED", "THU"];

export function parseDays(json: string): DayOfWeek[] {
  try {
    return JSON.parse(json);
  } catch {
    return [];
  }
}
