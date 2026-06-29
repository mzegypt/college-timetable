# College Timetable

A web app for creating college timetables with automatic scheduling and manual drag-and-drop editing.

## Stack

- **Frontend:** React + Vite + TypeScript
- **Backend:** Node.js + Express + Prisma
- **Database:** SQLite (local dev)

## Setup

```bash
# Backend
cd backend
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

## Features

- **Levels & Subjects** — academic structure
- **Courses** — lecture/lab settings, groups, preferred days, instructor assignment
- **Rooms** — lecture halls and labs with capacity
- **Instructors** — weekly availability blocks
- **Terms** — semester management
- **Timetable Builder** — auto-generate schedule, drag-and-drop edits, lock sessions, conflict detection

## Workflow

1. Add levels, subjects, rooms, and instructors
2. Create a term and add course offerings
3. Create a timetable for the term
4. Click **Generate Timetable**
5. Drag sessions to adjust; lock manually placed sessions before re-generating
