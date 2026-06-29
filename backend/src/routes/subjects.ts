import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const levelId = req.query.levelId ? Number(req.query.levelId) : undefined;
  const subjects = await prisma.subject.findMany({
    where: levelId ? { levelId } : undefined,
    include: { level: true },
    orderBy: { code: "asc" },
  });
  res.json(subjects);
});

router.get("/:id", async (req: Request, res: Response) => {
  const subject = await prisma.subject.findUnique({
    where: { id: Number(req.params.id) },
    include: { level: true },
  });
  if (!subject) return res.status(404).json({ error: "Subject not found" });
  res.json(subject);
});

router.post("/", async (req: Request, res: Response) => {
  const { code, name, levelId, creditHours } = req.body;
  const subject = await prisma.subject.create({
    data: { code, name, levelId, creditHours },
  });
  res.status(201).json(subject);
});

router.put("/:id", async (req: Request, res: Response) => {
  const { code, name, levelId, creditHours } = req.body;
  const subject = await prisma.subject.update({
    where: { id: Number(req.params.id) },
    data: { code, name, levelId, creditHours },
  });
  res.json(subject);
});

router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.subject.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});

export default router;
