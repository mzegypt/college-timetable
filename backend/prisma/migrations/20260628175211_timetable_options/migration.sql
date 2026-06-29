-- CreateTable
CREATE TABLE "TimetableOption" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "timetableId" INTEGER NOT NULL,
    "optionIndex" INTEGER NOT NULL,
    "scheduledCount" INTEGER NOT NULL,
    "unscheduledCount" INTEGER NOT NULL,
    "placements" TEXT NOT NULL,
    "unscheduledDetails" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TimetableOption_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "Timetable" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TimetableOption_timetableId_optionIndex_key" ON "TimetableOption"("timetableId", "optionIndex");
