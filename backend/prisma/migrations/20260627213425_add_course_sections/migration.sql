-- CreateTable
CREATE TABLE "CourseSection" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "courseId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "CourseSection_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Course" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "subjectId" INTEGER NOT NULL,
    "termId" INTEGER NOT NULL,
    "hasLecture" BOOLEAN NOT NULL DEFAULT true,
    "lectureDurationMinutes" INTEGER NOT NULL DEFAULT 120,
    "lecturesPerWeek" INTEGER NOT NULL DEFAULT 1,
    "preferredLectureDays" TEXT NOT NULL DEFAULT '[]',
    "hasLab" BOOLEAN NOT NULL DEFAULT false,
    "labDurationMinutes" INTEGER NOT NULL DEFAULT 120,
    "labsPerWeek" INTEGER NOT NULL DEFAULT 0,
    "preferredLabDays" TEXT NOT NULL DEFAULT '[]',
    "hasSections" BOOLEAN NOT NULL DEFAULT false,
    "numberOfSections" INTEGER NOT NULL DEFAULT 1,
    "studentsPerSection" INTEGER NOT NULL DEFAULT 30,
    "numberOfGroups" INTEGER NOT NULL DEFAULT 1,
    "studentsPerGroup" INTEGER NOT NULL DEFAULT 30,
    CONSTRAINT "Course_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Course_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Course" ("hasLab", "hasLecture", "id", "labDurationMinutes", "labsPerWeek", "lectureDurationMinutes", "lecturesPerWeek", "numberOfGroups", "preferredLabDays", "preferredLectureDays", "studentsPerGroup", "subjectId", "termId") SELECT "hasLab", "hasLecture", "id", "labDurationMinutes", "labsPerWeek", "lectureDurationMinutes", "lecturesPerWeek", "numberOfGroups", "preferredLabDays", "preferredLectureDays", "studentsPerGroup", "subjectId", "termId" FROM "Course";
DROP TABLE "Course";
ALTER TABLE "new_Course" RENAME TO "Course";
CREATE TABLE "new_SessionRequirement" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "timetableId" INTEGER NOT NULL,
    "courseId" INTEGER NOT NULL,
    "courseSectionId" INTEGER,
    "courseGroupId" INTEGER,
    "sessionType" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "sessionsPerWeek" INTEGER NOT NULL DEFAULT 1,
    "preferredDays" TEXT NOT NULL DEFAULT '[]',
    "isScheduled" BOOLEAN NOT NULL DEFAULT false,
    "unscheduledReason" TEXT,
    CONSTRAINT "SessionRequirement_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "Timetable" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SessionRequirement_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SessionRequirement_courseSectionId_fkey" FOREIGN KEY ("courseSectionId") REFERENCES "CourseSection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SessionRequirement_courseGroupId_fkey" FOREIGN KEY ("courseGroupId") REFERENCES "CourseGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_SessionRequirement" ("courseGroupId", "courseId", "durationMinutes", "id", "isScheduled", "preferredDays", "sessionType", "sessionsPerWeek", "timetableId", "unscheduledReason") SELECT "courseGroupId", "courseId", "durationMinutes", "id", "isScheduled", "preferredDays", "sessionType", "sessionsPerWeek", "timetableId", "unscheduledReason" FROM "SessionRequirement";
DROP TABLE "SessionRequirement";
ALTER TABLE "new_SessionRequirement" RENAME TO "SessionRequirement";
CREATE TABLE "new_TimeGridConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL DEFAULT 'Default',
    "workingDays" TEXT NOT NULL DEFAULT '["SAT","SUN","MON","TUE","WED","THU"]',
    "dayStartTime" TEXT NOT NULL DEFAULT '08:00',
    "dayEndTime" TEXT NOT NULL DEFAULT '17:00',
    "slotMinutes" INTEGER NOT NULL DEFAULT 60,
    "isActive" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "new_TimeGridConfig" ("dayEndTime", "dayStartTime", "id", "isActive", "name", "slotMinutes", "workingDays") SELECT "dayEndTime", "dayStartTime", "id", "isActive", "name", "slotMinutes", "workingDays" FROM "TimeGridConfig";
DROP TABLE "TimeGridConfig";
ALTER TABLE "new_TimeGridConfig" RENAME TO "TimeGridConfig";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
