import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";

export function LevelsPage() {
  const qc = useQueryClient();
  const { data: levels = [] } = useQuery({ queryKey: ["levels"], queryFn: api.levels.list });
  const { data: subjects = [] } = useQuery({ queryKey: ["subjects"], queryFn: () => api.subjects.list() });

  const [levelName, setLevelName] = useState("");
  const [subjectForm, setSubjectForm] = useState({
    code: "",
    name: "",
    levelId: 0,
    creditHours: 3,
  });

  const addLevel = useMutation({
    mutationFn: () => api.levels.create({ name: levelName, order: levels.length + 1 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["levels"] });
      setLevelName("");
    },
  });

  const addSubject = useMutation({
    mutationFn: () => api.subjects.create(subjectForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subjects"] });
      setSubjectForm({ code: "", name: "", levelId: levels[0]?.id ?? 0, creditHours: 3 });
    },
  });

  const deleteLevel = useMutation({
    mutationFn: (id: number) => api.levels.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["levels", "subjects"] }),
  });

  const deleteSubject = useMutation({
    mutationFn: (id: number) => api.subjects.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subjects"] }),
  });

  return (
    <div>
      <h2>Levels & Subjects</h2>

      <div className="grid-2">
        <div className="card">
          <h3>Levels</h3>
          <div className="form-row">
            <input
              placeholder="Level name (e.g. Level 1)"
              value={levelName}
              onChange={(e) => setLevelName(e.target.value)}
            />
            <button onClick={() => addLevel.mutate()} disabled={!levelName}>
              Add Level
            </button>
          </div>
          <ul className="list">
            {levels.map((l) => (
              <li key={l.id}>
                <span>{l.name}</span>
                <button className="btn-danger" onClick={() => deleteLevel.mutate(l.id)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h3>Subjects</h3>
          <div className="form-stack">
            <input
              placeholder="Subject code"
              value={subjectForm.code}
              onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
            />
            <input
              placeholder="Subject name"
              value={subjectForm.name}
              onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
            />
            <select
              value={subjectForm.levelId || levels[0]?.id || ""}
              onChange={(e) => setSubjectForm({ ...subjectForm, levelId: Number(e.target.value) })}
            >
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Credit hours"
              value={subjectForm.creditHours}
              onChange={(e) =>
                setSubjectForm({ ...subjectForm, creditHours: Number(e.target.value) })
              }
            />
            <button
              onClick={() => addSubject.mutate()}
              disabled={!subjectForm.code || !subjectForm.name || !subjectForm.levelId}
            >
              Add Subject
            </button>
          </div>
          <ul className="list">
            {subjects.map((s) => (
              <li key={s.id}>
                <span>
                  <strong>{s.code}</strong> — {s.name}{" "}
                  <em>({levels.find((l) => l.id === s.levelId)?.name})</em>
                </span>
                <button className="btn-danger" onClick={() => deleteSubject.mutate(s.id)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
