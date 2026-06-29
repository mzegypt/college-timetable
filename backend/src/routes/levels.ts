import { Router, Request, Response } from "express";
import { prisma, parseJsonArray } from "../lib/prisma";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  const levels = await prisma.level.findMany({
    orderBy: { order: "asc" },
    include: { subjects: true },
  });
  res.json(levels);
});

router.get("/:id", async (req: Request, res: Response) => {
  const level = await prisma.level.findUnique({
    where: { id: Number(req.params.id) },
    include: { subjects: true },
  });
  if (!level) return res.status(404).json({ error: "Level not found" });
  res.json(level);
});

router.post("/", async (req: Request, res: Response) => {
  const { name, order } = req.body;
  const level = await prisma.level.create({ data: { name, order: order ?? 0 } });
  res.status(201).json(level);
});

router.put("/:id", async (req: Request, res: Response) => {
  const { name, order } = req.body;
  const level = await prisma.level.update({
    where: { id: Number(req.params.id) },
    data: { name, order },
  });
  res.json(level);
});

router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.level.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});

export default router;
