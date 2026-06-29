import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { validateSessionMove } from "../services/conflicts";

const router = Router();

router.patch("/:id", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { dayOfWeek, startTime, endTime, roomId, instructorId, isLocked } = req.body;

  const existing = await prisma.scheduledSession.findUnique({
    where: { id },
    include: { sessionRequirement: true },
  });
  if (!existing) return res.status(404).json({ error: "Session not found" });

  const validation = await validateSessionMove(id, {
    dayOfWeek: dayOfWeek ?? existing.dayOfWeek,
    startTime: startTime ?? existing.startTime,
    endTime: endTime ?? existing.endTime,
    roomId: roomId !== undefined ? roomId : existing.roomId,
    instructorId: instructorId !== undefined ? instructorId : existing.instructorId,
  });

  if (!validation.valid) {
    return res.status(409).json({ error: "Conflict detected", conflicts: validation.conflicts });
  }

  const session = await prisma.scheduledSession.update({
    where: { id },
    data: {
      dayOfWeek,
      startTime,
      endTime,
      roomId,
      instructorId,
      isLocked: isLocked !== undefined ? isLocked : true,
    },
    include: {
      sessionRequirement: {
        include: {
          course: { include: { subject: true } },
          courseGroup: true,
          courseSection: true,
        },
      },
      room: true,
      instructor: true,
    },
  });
  res.json(session);
});

export default router;
