import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  const instructors = await prisma.instructor.findMany({
    include: { availability: true, courseLinks: { include: { course: { include: { subject: true } } } } },
    orderBy: { name: "asc" },
  });
  res.json(instructors);
});

router.get("/:id", async (req: Request, res: Response) => {
  const instructor = await prisma.instructor.findUnique({
    where: { id: Number(req.params.id) },
    include: { availability: true, courseLinks: true },
  });
  if (!instructor) return res.status(404).json({ error: "Instructor not found" });
  res.json(instructor);
});

router.post("/", async (req: Request, res: Response) => {
  const { name, email, availability } = req.body;
  const instructor = await prisma.instructor.create({
    data: {
      name,
      email,
      availability: availability?.length
        ? { create: availability }
        : undefined,
    },
    include: { availability: true },
  });
  res.status(201).json(instructor);
});

router.put("/:id", async (req: Request, res: Response) => {
  const { name, email, availability } = req.body;
  const id = Number(req.params.id);

  if (availability) {
    await prisma.instructorAvailability.deleteMany({ where: { instructorId: id } });
  }

  const instructor = await prisma.instructor.update({
    where: { id },
    data: {
      name,
      email,
      availability: availability?.length
        ? { create: availability }
        : undefined,
    },
    include: { availability: true },
  });
  res.json(instructor);
});

router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.instructor.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});

export default router;
