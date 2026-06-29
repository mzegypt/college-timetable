import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import levelsRouter from "./routes/levels";
import subjectsRouter from "./routes/subjects";
import coursesRouter from "./routes/courses";
import roomsRouter from "./routes/rooms";
import instructorsRouter from "./routes/instructors";
import termsRouter from "./routes/terms";
import timetablesRouter from "./routes/timetables";
import sessionsRouter from "./routes/sessions";
import timeGridRouter from "./routes/timeGrid";
import { prisma } from "./lib/prisma";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || "0.0.0.0";

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/dashboard", async (_req, res) => {
  const [levels, courses, rooms, instructors, terms, timetables] = await Promise.all([
    prisma.level.count(),
    prisma.course.count(),
    prisma.room.count(),
    prisma.instructor.count(),
    prisma.term.count(),
    prisma.timetable.count(),
  ]);
  res.json({ levels, courses, rooms, instructors, terms, timetables });
});

app.use("/api/levels", levelsRouter);
app.use("/api/subjects", subjectsRouter);
app.use("/api/courses", coursesRouter);
app.use("/api/rooms", roomsRouter);
app.use("/api/instructors", instructorsRouter);
app.use("/api/terms", termsRouter);
app.use("/api/timetables", timetablesRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/time-grid", timeGridRouter);

const publicDir = path.join(__dirname, "../public");
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) {
      next();
      return;
    }
    res.sendFile(path.join(publicDir, "index.html"));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  if (fs.existsSync(publicDir)) {
    console.log("Serving frontend from /public");
  }
});
