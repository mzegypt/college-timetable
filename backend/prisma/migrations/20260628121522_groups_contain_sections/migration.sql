-- Groups contain sections: lectures use groups, labs use sections.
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
    "sectionsPerGroup" INTEGER NOT NULL DEFAULT 3,
    "studentsPerSection" INTEGER NOT NULL DEFAULT 30,
    "numberOfGroups" INTEGER NOT NULL DEFAULT 1,
    "studentsPerGroup" INTEGER NOT NULL DEFAULT 30,
    CONSTRAINT "Course_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Course_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Course" (
    "id", "subjectId", "termId", "hasLecture", "lectureDurationMinutes", "lecturesPerWeek",
    "preferredLectureDays", "hasLab", "labDurationMinutes", "labsPerWeek", "preferredLabDays",
    "hasSections", "numberOfSections", "sectionsPerGroup", "studentsPerSection", "numberOfGroups", "studentsPerGroup"
)
SELECT
    "id", "subjectId", "termId", "hasLecture", "lectureDurationMinutes", "lecturesPerWeek",
    "preferredLectureDays", "hasLab", "labDurationMinutes", "labsPerWeek", "preferredLabDays",
    "hasLab", "numberOfSections",
    CASE
        WHEN "hasLab" = 1 AND "numberOfGroups" > 0
        THEN MAX(1, "numberOfSections" / "numberOfGroups")
        ELSE 3
    END,
    "studentsPerSection", "numberOfGroups", "studentsPerGroup"
FROM "Course";
DROP TABLE "Course";
ALTER TABLE "new_Course" RENAME TO "Course";

-- Timetable sessions must be regenerated after this structural change.
DELETE FROM "ScheduledSession";
DELETE FROM "SessionRequirement";

DROP TABLE "CourseSection";

CREATE TABLE "CourseSection" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "courseId" INTEGER NOT NULL,
    "courseGroupId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "CourseSection_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CourseSection_courseGroupId_fkey" FOREIGN KEY ("courseGroupId") REFERENCES "CourseGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Rebuild lab sections under each group (Section 1-3 in A, 4-6 in B, …).
WITH RECURSIVE seq(n) AS (
    SELECT 0
    UNION ALL
    SELECT n + 1 FROM seq WHERE n + 1 < 32
),
ranked_groups AS (
    SELECT
        cg."id" AS "groupId",
        cg."courseId" AS "courseId",
        c."sectionsPerGroup" AS "sectionsPerGroup",
        (SELECT COUNT(*) FROM "CourseGroup" cg2 WHERE cg2."courseId" = cg."courseId" AND cg2."id" < cg."id") AS "groupIndex"
    FROM "CourseGroup" cg
    INNER JOIN "Course" c ON c."id" = cg."courseId"
    WHERE c."hasLab" = 1
)
INSERT INTO "CourseSection" ("courseId", "courseGroupId", "name")
SELECT
    rg."courseId",
    rg."groupId",
    'Section ' || (rg."groupIndex" * rg."sectionsPerGroup" + seq.n + 1)
FROM ranked_groups rg
CROSS JOIN seq
WHERE seq.n < rg."sectionsPerGroup";

UPDATE "Course"
SET "numberOfSections" = "numberOfGroups" * "sectionsPerGroup"
WHERE "hasLab" = 1;

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
