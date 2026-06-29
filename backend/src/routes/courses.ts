import { Router, Request, Response } from "express";
import { SessionType } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { syncCourseDivisions } from "../services/expansion";

const router = Router();

const courseInclude = {
  subject: { include: { level: true } },
  term: true,
  sections: { include: { group: true }, orderBy: { id: "asc" as const } },
  groups: { include: { sections: { orderBy: { id: "asc" as const } } }, orderBy: { id: "asc" as const } },
  instructors: { include: { instructor: true } },
};

function parseCourseFields(body: Record<string, unknown>) {
  const hasLecture = Boolean(body.hasLecture ?? true);
  const hasLab = Boolean(body.hasLab ?? false);
  const numberOfGroups = hasLecture || hasLab ? Math.max(1, Number(body.numberOfGroups) || 1) : 1;
  const sectionsPerGroup = hasLab ? Math.max(1, Number(body.sectionsPerGroup) || 3) : 3;

  return {
    subjectId: Number(body.subjectId),
    termId: Number(body.termId),
    hasLecture,
    lectureDurationMinutes: Number(body.lectureDurationMinutes) || 120,
    lecturesPerWeek: Number(body.lecturesPerWeek) || 1,
    preferredLectureDays: JSON.stringify(body.preferredLectureDays ?? []),
    hasLab,
    labDurationMinutes: Number(body.labDurationMinutes) || 120,
    labsPerWeek: hasLab ? Number(body.labsPerWeek) || 0 : 0,
    preferredLabDays: JSON.stringify(body.preferredLabDays ?? []),
    hasSections: hasLab,
    numberOfSections: hasLab ? numberOfGroups * sectionsPerGroup : 1,
    sectionsPerGroup,
    studentsPerSection: Number(body.studentsPerSection) || 30,
    numberOfGroups,
    studentsPerGroup: Number(body.studentsPerGroup) || 30,
  };
}

router.get("/", async (req: Request, res: Response) => {
  const termId = req.query.termId ? Number(req.query.termId) : undefined;
  const courses = await prisma.course.findMany({
    where: termId ? { termId } : undefined,
    include: courseInclude,
  });
  res.json(courses);
});

router.get("/:id", async (req: Request, res: Response) => {
  const course = await prisma.course.findUnique({
    where: { id: Number(req.params.id) },
    include: courseInclude,
  });
  if (!course) return res.status(404).json({ error: "Course not found" });
  res.json(course);
});

router.post("/", async (req: Request, res: Response) => {
  const { instructorAssignments } = req.body;
  const data = parseCourseFields(req.body);

  const course = await prisma.course.create({
    data: {
      ...data,
      instructors: instructorAssignments?.length
        ? {
            create: instructorAssignments.map(
              (a: { instructorId: number; sessionType: SessionType }) => ({
                instructorId: a.instructorId,
                sessionType: a.sessionType,
              })
            ),
          }
        : undefined,
    },
  });

  await syncCourseDivisions(course.id);

  const full = await prisma.course.findUnique({
    where: { id: course.id },
    include: courseInclude,
  });
  res.status(201).json(full);
});

router.put("/:id", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { instructorAssignments } = req.body;

  try {
    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Course not found" });

    const data = parseCourseFields(req.body);

    if (Array.isArray(instructorAssignments)) {
      await prisma.courseInstructor.deleteMany({ where: { courseId: id } });
      if (instructorAssignments.length) {
        await prisma.courseInstructor.createMany({
          data: instructorAssignments.map(
            (a: { instructorId: number; sessionType: SessionType }) => ({
              courseId: id,
              instructorId: a.instructorId,
              sessionType: a.sessionType,
            })
          ),
        });
      }
    }

    await prisma.course.update({ where: { id }, data });
    await syncCourseDivisions(id);

    const course = await prisma.course.findUnique({
      where: { id },
      include: courseInclude,
    });
    res.json(course);
  } catch (err) {
    console.error("Course update failed:", err);
    res.status(500).json({ error: "Failed to update course" });
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.course.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});

export default router;
