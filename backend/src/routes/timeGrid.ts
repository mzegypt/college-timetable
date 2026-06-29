import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  const configs = await prisma.timeGridConfig.findMany();
  res.json(configs);
});

router.get("/active", async (_req: Request, res: Response) => {
  let config = await prisma.timeGridConfig.findFirst({ where: { isActive: true } });
  if (!config) {
    config = await prisma.timeGridConfig.create({ data: {} });
  }
  res.json(config);
});

router.put("/:id", async (req: Request, res: Response) => {
  const { name, workingDays, dayStartTime, dayEndTime, slotMinutes, isActive } = req.body;
  if (isActive) {
    await prisma.timeGridConfig.updateMany({ data: { isActive: false } });
  }
  const config = await prisma.timeGridConfig.update({
    where: { id: Number(req.params.id) },
    data: {
      name,
      workingDays: workingDays ? JSON.stringify(workingDays) : undefined,
      dayStartTime,
      dayEndTime,
      slotMinutes,
      isActive,
    },
  });
  res.json(config);
});

export default router;
