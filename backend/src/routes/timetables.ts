import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { expandCourseRequirements } from "../services/expansion";
import {
  generateTimetable,
  generateTimetableOptions,
  applyTimetableOption,
  listTimetableOptions,
} from "../services/scheduler";
import { validateConflicts } from "../services/conflicts";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const termId = req.query.termId ? Number(req.query.termId) : undefined;
  const timetables = await prisma.timetable.findMany({
    where: termId ? { termId } : undefined,
    include: { term: true },
    orderBy: { id: "desc" },
  });
  res.json(timetables);
});

router.get("/:id", async (req: Request, res: Response) => {
  const timetable = await prisma.timetable.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      term: true,
      sessionRequirements: {
        include: {
          course: { include: { subject: true } },
          courseGroup: true,
          courseSection: true,
          scheduledSessions: { include: { room: true, instructor: true } },
        },
      },
      scheduledSessions: {
        include: {
          sessionRequirement: {
            include: {
              course: { include: { subject: { include: { level: true } } } },
              courseGroup: true,
          courseSection: true,
            },
          },
          room: true,
          instructor: true,
        },
      },
    },
  });
  if (!timetable) return res.status(404).json({ error: "Timetable not found" });
  res.json(timetable);
});

router.post("/", async (req: Request, res: Response) => {
  const { termId, name } = req.body;
  const timetable = await prisma.timetable.create({
    data: { termId, name },
    include: { term: true },
  });
  res.status(201).json(timetable);
});

router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.timetable.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});

router.post("/:id/expand", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const preserveLocks = req.body?.preserveLocks === true;
  const result = await expandCourseRequirements(id, { fullRebuild: !preserveLocks });
  res.json(result);
});

router.post("/:id/generate", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const preserveLocks = req.body?.preserveLocks === true;
  const optionCount = Number(req.body?.optionCount) || 1;

  try {
    await expandCourseRequirements(id, { fullRebuild: !preserveLocks });

    if (optionCount > 1) {
      const result = await generateTimetableOptions(id, optionCount, preserveLocks);
      if (result.options.length > 0) {
        const applied = await applyTimetableOption(id, result.options[0].id);
        return res.json({
          generated: result.generated,
          options: result.options,
          applied: true,
          appliedOptionIndex: applied.optionIndex,
          scheduled: applied.scheduled,
          unscheduled: applied.unscheduled,
        });
      }
      return res.json({ ...result, applied: false });
    }

    const result = await generateTimetable(id, preserveLocks);
    res.json({ applied: true, appliedOptionIndex: 1, ...result, options: [] });
  } catch (err) {
    console.error("Generate failed:", err);
    const message = err instanceof Error ? err.message : "Failed to generate timetable";
    res.status(500).json({ error: message });
  }
});

router.get("/:id/options", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    const options = await listTimetableOptions(id);
    res.json(options);
  } catch (err) {
    console.error("List options failed:", err);
    const message = err instanceof Error ? err.message : "Failed to load options";
    res.status(500).json({ error: message });
  }
});

router.post("/:id/apply-option/:optionId", async (req: Request, res: Response) => {
  const timetableId = Number(req.params.id);
  const optionId = Number(req.params.optionId);
  try {
    const result = await applyTimetableOption(timetableId, optionId);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to apply option";
    res.status(404).json({ error: message });
  }
});

router.get("/:id/sessions", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const sessions = await prisma.scheduledSession.findMany({
    where: { timetableId: id },
    include: {
      sessionRequirement: {
        include: {
          course: { include: { subject: { include: { level: true } } } },
          courseGroup: true,
          courseSection: true,
        },
      },
      room: true,
      instructor: true,
    },
  });
  res.json(sessions);
});

router.get("/:id/conflicts", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const conflicts = await validateConflicts(id);
  res.json(conflicts);
});

router.get("/:id/unscheduled", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const unscheduled = await prisma.sessionRequirement.findMany({
    where: { timetableId: id, isScheduled: false },
    include: {
      course: { include: { subject: true } },
      courseGroup: true,
      courseSection: true,
    },
  });
  res.json(unscheduled);
});

export default router;
