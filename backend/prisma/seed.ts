import { PrismaClient, RoomType, SessionType, DayOfWeek } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.timeGridConfig.create({
    data: {
      name: "Default",
      workingDays: JSON.stringify(["SAT", "SUN", "MON", "TUE", "WED", "THU"]),
      dayStartTime: "08:00",
      dayEndTime: "17:00",
      slotMinutes: 60,
      isActive: true,
    },
  });

  const level1 = await prisma.level.create({ data: { name: "Level 1", order: 1 } });
  const level2 = await prisma.level.create({ data: { name: "Level 2", order: 2 } });

  const cs101 = await prisma.subject.create({
    data: { code: "CS101", name: "Introduction to Programming", levelId: level1.id, creditHours: 3 },
  });
  const cs102 = await prisma.subject.create({
    data: { code: "CS102", name: "Data Structures", levelId: level1.id, creditHours: 3 },
  });
  const math201 = await prisma.subject.create({
    data: { code: "MATH201", name: "Calculus II", levelId: level2.id, creditHours: 3 },
  });

  const days: DayOfWeek[] = ["SAT", "SUN", "MON", "TUE", "WED", "THU"];
  const availability = days.flatMap((day) => [
    { dayOfWeek: day, startTime: "08:00", endTime: "12:00" },
    { dayOfWeek: day, startTime: "12:00", endTime: "16:00" },
  ]);

  await prisma.room.create({
    data: {
      name: "Hall A",
      type: RoomType.LECTURE,
      capacity: 120,
      building: "Main",
      availability: { create: availability },
    },
  });
  await prisma.room.create({
    data: {
      name: "Hall B",
      type: RoomType.LECTURE,
      capacity: 80,
      building: "Main",
      availability: { create: availability },
    },
  });
  await prisma.room.create({
    data: {
      name: "Lab 1",
      type: RoomType.LAB,
      capacity: 30,
      building: "CS Building",
      availability: { create: availability },
    },
  });
  await prisma.room.create({
    data: {
      name: "Lab 2",
      type: RoomType.LAB,
      capacity: 30,
      building: "CS Building",
      availability: { create: availability },
    },
  });

  const inst1 = await prisma.instructor.create({
    data: {
      name: "Dr. Ahmed Hassan",
      email: "ahmed@college.edu",
      availability: { create: availability },
    },
  });
  const inst2 = await prisma.instructor.create({
    data: {
      name: "Dr. Sara Mohamed",
      email: "sara@college.edu",
      availability: { create: availability },
    },
  });

  const term = await prisma.term.create({
    data: {
      name: "Fall 2026",
      startDate: new Date("2026-09-01"),
      endDate: new Date("2026-12-31"),
    },
  });

  const groupA = { name: "A" };
  const groupB = { name: "B" };

  const course1 = await prisma.course.create({
    data: {
      subjectId: cs101.id,
      termId: term.id,
      hasLecture: true,
      lectureDurationMinutes: 120,
      lecturesPerWeek: 2,
      preferredLectureDays: JSON.stringify(["SUN", "TUE"]),
      hasLab: true,
      labDurationMinutes: 120,
      labsPerWeek: 1,
      preferredLabDays: JSON.stringify(["MON"]),
      numberOfGroups: 2,
      sectionsPerGroup: 3,
      numberOfSections: 6,
      hasSections: true,
      studentsPerGroup: 90,
      studentsPerSection: 90,
      groups: {
        create: [
          {
            ...groupA,
            sections: {
              create: [
                { name: "Section 1" },
                { name: "Section 2" },
                { name: "Section 3" },
              ],
            },
          },
          {
            ...groupB,
            sections: {
              create: [
                { name: "Section 4" },
                { name: "Section 5" },
                { name: "Section 6" },
              ],
            },
          },
        ],
      },
      instructors: {
        create: [
          { instructorId: inst1.id, sessionType: SessionType.LECTURE },
          { instructorId: inst2.id, sessionType: SessionType.LAB },
        ],
      },
    },
  });

  await prisma.course.create({
    data: {
      subjectId: cs102.id,
      termId: term.id,
      hasLecture: true,
      lectureDurationMinutes: 120,
      lecturesPerWeek: 1,
      preferredLectureDays: JSON.stringify(["WED"]),
      hasLab: true,
      labDurationMinutes: 120,
      labsPerWeek: 1,
      preferredLabDays: JSON.stringify(["THU"]),
      numberOfGroups: 1,
      sectionsPerGroup: 3,
      numberOfSections: 3,
      hasSections: true,
      studentsPerGroup: 45,
      studentsPerSection: 45,
      groups: {
        create: [
          {
            name: "A",
            sections: {
              create: [
                { name: "Section 1" },
                { name: "Section 2" },
                { name: "Section 3" },
              ],
            },
          },
        ],
      },
      instructors: {
        create: [{ instructorId: inst1.id, sessionType: SessionType.LECTURE }],
      },
    },
  });

  await prisma.course.create({
    data: {
      subjectId: math201.id,
      termId: term.id,
      hasLecture: true,
      lectureDurationMinutes: 120,
      lecturesPerWeek: 2,
      preferredLectureDays: JSON.stringify(["SUN", "WED"]),
      hasLab: false,
      numberOfGroups: 2,
      sectionsPerGroup: 3,
      studentsPerGroup: 80,
      groups: { create: [{ name: "A" }, { name: "B" }] },
      instructors: {
        create: [{ instructorId: inst2.id, sessionType: SessionType.LECTURE }],
      },
    },
  });

  await prisma.timetable.create({
    data: { termId: term.id, name: "Fall 2026 - Main Schedule" },
  });

  console.log("Seed completed. Course 1 id:", course1.id);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
