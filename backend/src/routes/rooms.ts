import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  const rooms = await prisma.room.findMany({
    orderBy: { name: "asc" },
    include: { availability: true },
  });
  res.json(rooms);
});

router.get("/:id", async (req: Request, res: Response) => {
  const room = await prisma.room.findUnique({
    where: { id: Number(req.params.id) },
    include: { availability: true },
  });
  if (!room) return res.status(404).json({ error: "Room not found" });
  res.json(room);
});

router.post("/", async (req: Request, res: Response) => {
  const { name, type, capacity, building, availability } = req.body;
  const room = await prisma.room.create({
    data: {
      name,
      type,
      capacity,
      building,
      availability: availability?.length ? { create: availability } : undefined,
    },
    include: { availability: true },
  });
  res.status(201).json(room);
});

router.put("/:id", async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { name, type, capacity, building, availability } = req.body;

  if (availability) {
    await prisma.roomAvailability.deleteMany({ where: { roomId: id } });
  }

  const room = await prisma.room.update({
    where: { id },
    data: {
      name,
      type,
      capacity,
      building,
      availability: availability?.length ? { create: availability } : undefined,
    },
    include: { availability: true },
  });
  res.json(room);
});

router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.room.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});

export default router;
