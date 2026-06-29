import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { api } from "../api";
import type { DayOfWeek, ScheduledSession, TimetableOption } from "../types";
import { WORK_DAYS } from "../types";

function timeToMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function buildTimeSlots(start: string, end: string, slotMinutes: number) {
  const slots: string[] = [];
  let cur = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  while (cur < endMin) {
    slots.push(
      `${String(Math.floor(cur / 60)).padStart(2, "0")}:${String(cur % 60).padStart(2, "0")}`
    );
    cur += slotMinutes;
  }
  return slots;
}

function courseDisplayName(session: ScheduledSession): string {
  const subj = session.sessionRequirement?.course?.subject;
  return subj?.name || subj?.code || "Course";
}

function sessionDivisionLabel(session: ScheduledSession) {
  const section = session.sessionRequirement?.courseSection?.name;
  const group = session.sessionRequirement?.courseGroup?.name;
  if (section) return section;
  if (group) return group.startsWith("Group ") ? group : `Group ${group}`;
  return "";
}

function SessionCard({ session, compact }: { session: ScheduledSession; compact?: boolean }) {
  const courseName = courseDisplayName(session);
  const division = sessionDivisionLabel(session);
  const type = session.sessionRequirement?.sessionType;
  return (
    <div
      className={`session-card ${type?.toLowerCase()} ${session.isLocked ? "locked" : ""}`}
      title={`${courseName} ${type}${division ? ` ${division}` : ""}\n${session.room?.name || "No room"}\n${session.instructor?.name || "No instructor"}`}
    >
      <strong>{courseName}</strong>
      {!compact && (
        <>
          <span>
            {type}{division ? ` · ${division}` : ""}
          </span>
          <span>
            {session.startTime}–{session.endTime}
          </span>
          <span>{session.room?.name}</span>
        </>
      )}
      {session.isLocked && <span className="lock-icon">🔒</span>}
    </div>
  );
}

function DraggableSession({ session }: { session: ScheduledSession }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `session-${session.id}`,
    data: session,
  });
  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)`, opacity: isDragging ? 0.5 : 1 }
    : undefined;

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <SessionCard session={session} />
    </div>
  );
}

function DroppableCell({
  day,
  time,
  sessions,
  children,
}: {
  day: DayOfWeek;
  time: string;
  sessions: ScheduledSession[];
  children?: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `${day}|${time}` });
  const cellSessions = sessions.filter((s) => {
    if (s.dayOfWeek !== day) return false;
    const slotStart = timeToMinutes(time);
    const sessStart = timeToMinutes(s.startTime);
    return sessStart === slotStart;
  });

  return (
    <td ref={setNodeRef} className={`grid-cell ${isOver ? "drop-over" : ""}`}>
      {cellSessions.map((s) => (
        <DraggableSession key={s.id} session={s} />
      ))}
      {children}
    </td>
  );
}

export function TimetableBuilderPage() {
  const qc = useQueryClient();
  const { data: terms = [] } = useQuery({ queryKey: ["terms"], queryFn: api.terms.list });
  const { data: timetables = [] } = useQuery({
    queryKey: ["timetables"],
    queryFn: () => api.timetables.list(),
  });
  const { data: timeGrid } = useQuery({ queryKey: ["timeGrid"], queryFn: api.timeGrid.active });
  const { data: rooms = [] } = useQuery({ queryKey: ["rooms"], queryFn: api.rooms.list });

  const [selectedTimetableId, setSelectedTimetableId] = useState<number | null>(null);
  const [newTimetableName, setNewTimetableName] = useState("");
  const [selectedTermId, setSelectedTermId] = useState<number>(0);
  const [filterLevel, setFilterLevel] = useState("");
  const [filterType, setFilterType] = useState("");
  const [activeSession, setActiveSession] = useState<ScheduledSession | null>(null);
  const [preserveLocks, setPreserveLocks] = useState(false);
  const [optionCount, setOptionCount] = useState(3);
  const [generateResult, setGenerateResult] = useState<string | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<number | null>(null);
  const [editSession, setEditSession] = useState<ScheduledSession | null>(null);

  const timetableId = selectedTimetableId ?? timetables[0]?.id ?? null;

  const { data: sessions = [] } = useQuery({
    queryKey: ["sessions", timetableId],
    queryFn: () => api.timetables.sessions(timetableId!),
    enabled: !!timetableId,
  });

  const { data: conflicts = [] } = useQuery({
    queryKey: ["conflicts", timetableId],
    queryFn: () => api.timetables.conflicts(timetableId!),
    enabled: !!timetableId,
  });

  const { data: unscheduled = [] } = useQuery({
    queryKey: ["unscheduled", timetableId],
    queryFn: () => api.timetables.unscheduled(timetableId!),
    enabled: !!timetableId,
  });

  const { data: timetableOptions = [], refetch: refetchOptions } = useQuery({
    queryKey: ["timetable-options", timetableId],
    queryFn: () => api.timetables.options(timetableId!),
    enabled: !!timetableId,
  });

  const workingDays = useMemo(() => {
    try {
      return JSON.parse(timeGrid?.workingDays ?? "[]") as DayOfWeek[];
    } catch {
      return WORK_DAYS;
    }
  }, [timeGrid]);

  const timeSlots = useMemo(
    () =>
      buildTimeSlots(
        timeGrid?.dayStartTime ?? "08:00",
        timeGrid?.dayEndTime ?? "17:00",
        timeGrid?.slotMinutes ?? 60
      ),
    [timeGrid]
  );

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (filterLevel && s.sessionRequirement?.course?.subject?.level?.name !== filterLevel)
        return false;
      if (filterType && s.sessionRequirement?.sessionType !== filterType) return false;
      return true;
    });
  }, [sessions, filterLevel, filterType]);

  const levels = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => {
      const l = s.sessionRequirement?.course?.subject?.level?.name;
      if (l) set.add(l);
    });
    return Array.from(set);
  }, [sessions]);

  const createTimetable = useMutation({
    mutationFn: () =>
      api.timetables.create({ termId: selectedTermId || terms[0]?.id, name: newTimetableName }),
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: ["timetables"] });
      setSelectedTimetableId(t.id);
      setNewTimetableName("");
    },
  });

  const generate = useMutation({
    mutationFn: () =>
      api.timetables.generate(timetableId!, { preserveLocks, optionCount }),
    onSuccess: async (result) => {
      await Promise.all([
        qc.refetchQueries({ queryKey: ["sessions", timetableId] }),
        qc.refetchQueries({ queryKey: ["conflicts", timetableId] }),
        qc.refetchQueries({ queryKey: ["unscheduled", timetableId] }),
        refetchOptions(),
      ]);

      if (result.applied) {
        setSelectedOptionId(result.appliedOptionIndex ?? 1);
        const optionNote =
          result.generated && result.generated > 1
            ? ` Generated ${result.generated} options; applied option ${result.appliedOptionIndex ?? 1} (best). Switch below if needed.`
            : "";
        setGenerateResult(
          `Scheduled ${result.scheduled ?? 0} sessions, ${result.unscheduled ?? 0} unscheduled.${optionNote}`
        );
        return;
      }

      if (result.generated) {
        setGenerateResult(
          `Generated ${result.generated} timetable option${result.generated === 1 ? "" : "s"}. Pick one below to load the grid.`
        );
      }
    },
    onError: (err: Error) => alert(err.message),
  });

  const applyOption = useMutation({
    mutationFn: (optionId: number) => api.timetables.applyOption(timetableId!, optionId),
    onSuccess: async (result) => {
      setSelectedOptionId(result.optionIndex);
      await Promise.all([
        qc.refetchQueries({ queryKey: ["sessions", timetableId] }),
        qc.refetchQueries({ queryKey: ["conflicts", timetableId] }),
        qc.refetchQueries({ queryKey: ["unscheduled", timetableId] }),
      ]);
      setGenerateResult(
        `Applied option ${result.optionIndex}: ${result.scheduled} scheduled, ${result.unscheduled} unscheduled.`
      );
    },
    onError: (err: Error) => alert(err.message),
  });

  const updateSession = useMutation({
    mutationFn: (data: { id: number; body: object }) => api.sessions.update(data.id, data.body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions", timetableId] });
      qc.invalidateQueries({ queryKey: ["conflicts", timetableId] });
      setEditSession(null);
    },
    onError: (err: Error) => alert(err.message),
  });

  const handleDragStart = (event: DragStartEvent) => {
    setActiveSession(event.active.data.current as ScheduledSession);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveSession(null);
    const session = event.active.data.current as ScheduledSession;
    const overId = event.over?.id as string | undefined;
    if (!overId || !session) return;

    const [day, startTime] = overId.split("|") as [DayOfWeek, string];
    const duration =
      timeToMinutes(session.endTime) - timeToMinutes(session.startTime);
    const endMin = timeToMinutes(startTime) + duration;
    const endTime = `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;

    updateSession.mutate({
      id: session.id,
      body: { dayOfWeek: day, startTime, endTime, isLocked: true },
    });
  };

  return (
    <div>
      <h2>Timetable Builder</h2>

      <p className="subtitle">
        Generate multiple timetable options, compare them, then apply the best one.
      </p>

      <div className="card toolbar">
        <select
          value={timetableId ?? ""}
          onChange={(e) => setSelectedTimetableId(Number(e.target.value))}
        >
          {timetables.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.term?.name})
            </option>
          ))}
        </select>
        <label>
          Options
          <input
            type="number"
            min={1}
            max={10}
            value={optionCount}
            onChange={(e) => setOptionCount(Math.min(10, Math.max(1, Number(e.target.value))))}
            style={{ width: "4rem", marginLeft: "0.35rem" }}
          />
        </label>
        <button onClick={() => generate.mutate()} disabled={!timetableId || generate.isPending}>
          {generate.isPending ? "Generating..." : "Generate Options"}
        </button>
        <label className="checkbox-inline">
          <input
            type="checkbox"
            checked={preserveLocks}
            onChange={(e) => setPreserveLocks(e.target.checked)}
          />
          Keep locked sessions
        </label>
        <select value={filterLevel} onChange={(e) => setFilterLevel(e.target.value)}>
          <option value="">All levels</option>
          {levels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
          <option value="">All types</option>
          <option value="LECTURE">Lecture</option>
          <option value="LAB">Lab</option>
        </select>
      </div>

      <div className="card form-row wrap">
        <input
          placeholder="New timetable name"
          value={newTimetableName}
          onChange={(e) => setNewTimetableName(e.target.value)}
        />
        <select
          value={selectedTermId || terms[0]?.id || ""}
          onChange={(e) => setSelectedTermId(Number(e.target.value))}
        >
          {terms.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          onClick={() => createTimetable.mutate()}
          disabled={!newTimetableName}
        >
          Create Timetable
        </button>
      </div>

      {generateResult && <div className="alert success">{generateResult}</div>}

      {timetableOptions.length > 0 && (
        <div className="card">
          <h3>Timetable Options ({timetableOptions.length})</h3>
          <p className="hint">Options are sorted by most sessions scheduled. Apply one to load it into the grid.</p>
          <div className="option-grid">
            {timetableOptions.map((option: TimetableOption, index: number) => (
              <div
                key={option.id}
                className={`option-card ${selectedOptionId === option.optionIndex ? "selected" : ""}`}
              >
                <div className="option-card-header">
                  <strong>Option {option.optionIndex}</strong>
                  {index === 0 && <span className="option-badge">Best</span>}
                </div>
                <p>
                  <span className="option-stat">{option.scheduled} scheduled</span>
                  {option.unscheduled > 0 && (
                    <span className="option-stat warn">{option.unscheduled} unscheduled</span>
                  )}
                </p>
                {option.unscheduledDetails && option.unscheduledDetails.length > 0 && (
                  <ul className="option-unscheduled">
                    {option.unscheduledDetails.slice(0, 3).map((u) => (
                      <li key={u.id}>{u.reason}</li>
                    ))}
                    {option.unscheduledDetails.length > 3 && (
                      <li>+{option.unscheduledDetails.length - 3} more</li>
                    )}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => applyOption.mutate(option.id)}
                  disabled={applyOption.isPending}
                >
                  {applyOption.isPending ? "Applying..." : "Use this option"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="card alert error">
          <h3>Conflicts ({conflicts.length})</h3>
          <ul>
            {conflicts.map((c, i) => (
              <li key={i}>{c.message}</li>
            ))}
          </ul>
        </div>
      )}

      {unscheduled.length > 0 && (
        <div className="card alert warning">
          <h3>Unscheduled ({unscheduled.length})</h3>
          <ul>
            {unscheduled.map((u) => (
              <li key={u.id}>
                {u.course?.subject?.name ?? u.course?.subject?.code} {u.sessionType}
                {u.courseSection ? ` ${u.courseSection.name}` : u.courseGroup ? ` Group ${u.courseGroup.name}` : ""}:{" "}
                {u.unscheduledReason}
              </li>
            ))}
          </ul>
        </div>
      )}

      <DndContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="card timetable-wrapper">
          <table className="timetable-grid">
            <thead>
              <tr>
                <th>Time</th>
                {workingDays.map((d) => (
                  <th key={d}>{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map((time) => (
                <tr key={time}>
                  <td className="time-col">{time}</td>
                  {workingDays.map((day) => (
                    <DroppableCell
                      key={`${day}-${time}`}
                      day={day}
                      time={time}
                      sessions={filteredSessions}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DragOverlay>
          {activeSession ? <SessionCard session={activeSession} compact /> : null}
        </DragOverlay>
      </DndContext>

      <div className="card">
        <h3>Sessions — click to edit</h3>
        <div className="session-list">
          {filteredSessions.map((s) => (
            <button key={s.id} className="session-list-item" onClick={() => setEditSession(s)}>
              {courseDisplayName(s)} {s.sessionRequirement?.sessionType}{" "}
              {sessionDivisionLabel(s)} — {s.dayOfWeek} {s.startTime}
              {s.isLocked ? " 🔒" : ""}
            </button>
          ))}
        </div>
      </div>

      {editSession && (
        <div className="modal-overlay" onClick={() => setEditSession(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Edit Session</h3>
            <div className="form-stack">
              <label>
                Day
                <select
                  value={editSession.dayOfWeek}
                  onChange={(e) =>
                    setEditSession({ ...editSession, dayOfWeek: e.target.value as DayOfWeek })
                  }
                >
                  {workingDays.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Start
                <input
                  type="time"
                  value={editSession.startTime}
                  onChange={(e) => setEditSession({ ...editSession, startTime: e.target.value })}
                />
              </label>
              <label>
                End
                <input
                  type="time"
                  value={editSession.endTime}
                  onChange={(e) => setEditSession({ ...editSession, endTime: e.target.value })}
                />
              </label>
              <label>
                Room
                <select
                  value={editSession.roomId ?? ""}
                  onChange={(e) =>
                    setEditSession({
                      ...editSession,
                      roomId: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                >
                  <option value="">—</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.type})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={editSession.isLocked}
                  onChange={(e) => setEditSession({ ...editSession, isLocked: e.target.checked })}
                />
                Locked (preserve on re-generate)
              </label>
              <div className="form-row">
                <button
                  onClick={() =>
                    updateSession.mutate({
                      id: editSession.id,
                      body: {
                        dayOfWeek: editSession.dayOfWeek,
                        startTime: editSession.startTime,
                        endTime: editSession.endTime,
                        roomId: editSession.roomId ?? null,
                        instructorId: editSession.instructorId ?? null,
                        isLocked: editSession.isLocked,
                      },
                    })
                  }
                >
                  Save
                </button>
                <button className="btn-secondary" onClick={() => setEditSession(null)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
