import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  const terms = await prisma.term.findMany({ orderBy: { startDate: "desc" } });
  res.json(terms);
});

router.get("/:id", async (req: Request, res: Response) => {
  const term = await prisma.term.findUnique({
    where: { id: Number(req.params.id) },
    include: { timetables: true, courses: { include: { subject: true } } },
  });
  if (!term) return res.status(404).json({ error: "Term not found" });
  res.json(term);
});

router.post("/", async (req: Request, res: Response) => {
  const { name, startDate, endDate } = req.body;
  const term = await prisma.term.create({
    data: { name, startDate: new Date(startDate), endDate: new Date(endDate) },
  });
  res.status(201).json(term);
});

router.put("/:id", async (req: Request, res: Response) => {
  const { name, startDate, endDate } = req.body;
  const term = await prisma.term.update({
    where: { id: Number(req.params.id) },
    data: { name, startDate: new Date(startDate), endDate: new Date(endDate) },
  });
  res.json(term);
});

router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.term.delete({ where: { id: Number(req.params.id) } });
  res.status(204).send();
});

export default router;
