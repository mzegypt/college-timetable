import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import {
  WORK_DAYS,
  parseDays,
  type Course,
  type DayOfWeek,
  type SessionType,
} from "../types";

const GROUP_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function formatGroupStructure(numberOfGroups: number, sectionsPerGroup: number, hasLab: boolean): string {
  return Array.from({ length: numberOfGroups }, (_, g) => {
    const groupLabel = `Group ${GROUP_LETTERS[g] ?? g + 1}`;
    if (!hasLab) return groupLabel;
    const sectionStart = g * sectionsPerGroup + 1;
    const sections = Array.from(
      { length: sectionsPerGroup },
      (_, s) => `Section ${sectionStart + s}`
    );
    return `${groupLabel} (${sections.join(", ")})`;
  }).join(" · ");
}

function courseStructureLabel(course: Course): string {
  const groups = course.numberOfGroups || 1;
  const perGroup = course.sectionsPerGroup || 3;
  if (course.groups?.length) {
    return course.groups
      .map((g) => {
        const groupLabel = `Group ${g.name}`;
        if (!course.hasLab || !g.sections?.length) return groupLabel;
        return `${groupLabel} (${g.sections.map((s) => s.name).join(", ")})`;
      })
      .join(" · ");
  }
  return formatGroupStructure(groups, perGroup, course.hasLab);
}

type CourseForm = {
  subjectId: number;
  termId: number;
  hasLecture: boolean;
  lectureDurationMinutes: number;
  lecturesPerWeek: number;
  preferredLectureDays: DayOfWeek[];
  hasLab: boolean;
  labDurationMinutes: number;
  labsPerWeek: number;
  preferredLabDays: DayOfWeek[];
  numberOfGroups: number;
  sectionsPerGroup: number;
  studentsPerGroup: number;
  studentsPerSection: number;
  lectureInstructorId: number;
  labInstructorId: number;
};

const emptyForm: CourseForm = {
  subjectId: 0,
  termId: 0,
  hasLecture: true,
  lectureDurationMinutes: 120,
  lecturesPerWeek: 1,
  preferredLectureDays: [],
  hasLab: false,
  labDurationMinutes: 120,
  labsPerWeek: 0,
  preferredLabDays: [],
  numberOfGroups: 1,
  sectionsPerGroup: 3,
  studentsPerGroup: 30,
  studentsPerSection: 30,
  lectureInstructorId: 0,
  labInstructorId: 0,
};

function courseToForm(course: Course): CourseForm {
  const lectureInstructor = course.instructors?.find((i) => i.sessionType === "LECTURE");
  const labInstructor = course.instructors?.find((i) => i.sessionType === "LAB");
  return {
    subjectId: course.subjectId,
    termId: course.termId,
    hasLecture: course.hasLecture ?? true,
    lectureDurationMinutes: course.lectureDurationMinutes,
    lecturesPerWeek: course.lecturesPerWeek,
    preferredLectureDays: parseDays(course.preferredLectureDays),
    hasLab: course.hasLab ?? false,
    labDurationMinutes: course.labDurationMinutes,
    labsPerWeek: course.labsPerWeek,
    preferredLabDays: parseDays(course.preferredLabDays),
    numberOfGroups: course.numberOfGroups || 1,
    sectionsPerGroup: course.sectionsPerGroup || 3,
    studentsPerGroup: course.studentsPerGroup,
    studentsPerSection: course.studentsPerSection,
    lectureInstructorId: lectureInstructor?.instructorId ?? 0,
    labInstructorId: labInstructor?.instructorId ?? 0,
  };
}

function buildPayload(form: CourseForm, termId: number, subjectId: number) {
  const instructorAssignments: { instructorId: number; sessionType: SessionType }[] = [];
  if (form.lectureInstructorId) {
    instructorAssignments.push({
      instructorId: form.lectureInstructorId,
      sessionType: "LECTURE",
    });
  }
  if (form.labInstructorId) {
    instructorAssignments.push({ instructorId: form.labInstructorId, sessionType: "LAB" });
  }

  const numberOfGroups =
    form.hasLecture || form.hasLab ? Math.max(1, form.numberOfGroups) : 1;

  return {
    subjectId,
    termId,
    hasLecture: form.hasLecture,
    lectureDurationMinutes: form.lectureDurationMinutes,
    lecturesPerWeek: form.lecturesPerWeek,
    preferredLectureDays: form.preferredLectureDays,
    hasLab: form.hasLab,
    labDurationMinutes: form.labDurationMinutes,
    labsPerWeek: form.hasLab ? form.labsPerWeek : 0,
    preferredLabDays: form.preferredLabDays,
    numberOfGroups,
    sectionsPerGroup: form.hasLab ? Math.max(1, form.sectionsPerGroup) : 3,
    studentsPerGroup: form.studentsPerGroup,
    studentsPerSection: form.studentsPerSection,
    instructorAssignments,
  };
}

export function CoursesPage() {
  const qc = useQueryClient();
  const { data: courses = [] } = useQuery({ queryKey: ["courses"], queryFn: () => api.courses.list() });
  const { data: subjects = [] } = useQuery({ queryKey: ["subjects"], queryFn: () => api.subjects.list() });
  const { data: terms = [] } = useQuery({ queryKey: ["terms"], queryFn: api.terms.list });
  const { data: instructors = [] } = useQuery({ queryKey: ["instructors"], queryFn: api.instructors.list });

  const [editingId, setEditingId] = useState<number | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [form, setForm] = useState<CourseForm>({ ...emptyForm });

  useEffect(() => {
    if (editingId !== null) return;
    if (terms.length && form.termId === 0) {
      setForm((f) => ({ ...f, termId: terms[0].id }));
    }
  }, [terms, form.termId, editingId]);

  useEffect(() => {
    if (editingId !== null) return;
    if (subjects.length && form.subjectId === 0) {
      setForm((f) => ({ ...f, subjectId: subjects[0].id }));
    }
  }, [subjects, form.subjectId, editingId]);

  const effectiveTermId = form.termId || terms[0]?.id || 0;
  const effectiveSubjectId = form.subjectId || subjects[0]?.id || 0;
  const isEditing = editingId !== null;
  const totalSections = form.numberOfGroups * form.sectionsPerGroup;

  const resetForm = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      termId: terms[0]?.id ?? 0,
      subjectId: subjects[0]?.id ?? 0,
    });
  };

  const toggleDay = (field: "preferredLectureDays" | "preferredLabDays", day: DayOfWeek) => {
    setForm((prev) => {
      const days = prev[field];
      return {
        ...prev,
        [field]: days.includes(day) ? days.filter((d) => d !== day) : [...days, day],
      };
    });
  };

  const saveCourse = useMutation({
    mutationFn: ({
      courseId,
      payload,
    }: {
      courseId: number | null;
      payload: ReturnType<typeof buildPayload>;
    }) =>
      courseId != null ? api.courses.update(courseId, payload) : api.courses.create(payload),
    onSuccess: async () => {
      await qc.refetchQueries({ queryKey: ["courses"] });
      setSaveNotice("Course saved. Go to Timetable Builder and click Generate to apply changes.");
      resetForm();
    },
    onError: (err: Error) => alert(err.message),
  });

  const handleSave = () => {
    const payload = buildPayload(form, effectiveTermId, effectiveSubjectId);
    saveCourse.mutate({ courseId: editingId, payload });
  };

  const deleteCourse = useMutation({
    mutationFn: (id: number) => api.courses.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["courses"] });
      if (editingId !== null) resetForm();
    },
  });

  const startEdit = (course: Course) => {
    setEditingId(course.id);
    setForm(courseToForm(course));
  };

  return (
    <div>
      <h2>Courses</h2>
      {saveNotice && <div className="alert success">{saveNotice}</div>}

      <div className="card">
        <h3>{isEditing ? "Edit Course Offering" : "Add Course Offering"}</h3>
        <div className="form-grid">
          <label>
            Term
            <select
              value={effectiveTermId || ""}
              onChange={(e) => setForm({ ...form, termId: Number(e.target.value) })}
            >
              {terms.length === 0 && <option value="">No terms — add one first</option>}
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Subject
            <select
              value={effectiveSubjectId || ""}
              onChange={(e) => setForm({ ...form, subjectId: Number(e.target.value) })}
            >
              {subjects.length === 0 && <option value="">No subjects — add one first</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={form.hasLecture}
              onChange={(e) => setForm({ ...form, hasLecture: e.target.checked })}
            />
            Lecture
          </label>
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={form.hasLab}
              onChange={(e) => setForm({ ...form, hasLab: e.target.checked, labsPerWeek: 1 })}
            />
            Lab
          </label>
        </div>

        {(form.hasLecture || form.hasLab) && (
          <div className="form-grid count-row">
            <label>
              Number of groups
              <input
                type="number"
                min={1}
                value={form.numberOfGroups}
                onChange={(e) => setForm({ ...form, numberOfGroups: Number(e.target.value) })}
              />
              <span className="field-hint">Lectures are scheduled per group</span>
            </label>
            {form.hasLecture && (
              <label>
                Total students (lecture)
                <input
                  type="number"
                  min={1}
                  value={form.studentsPerGroup}
                  onChange={(e) => setForm({ ...form, studentsPerGroup: Number(e.target.value) })}
                />
                {form.numberOfGroups > 1 && (
                  <span className="field-hint">
                    ≈ {Math.ceil(form.studentsPerGroup / form.numberOfGroups)} per group
                  </span>
                )}
              </label>
            )}
            {form.hasLab && (
              <>
                <label>
                  Sections per group
                  <input
                    type="number"
                    min={1}
                    value={form.sectionsPerGroup}
                    onChange={(e) =>
                      setForm({ ...form, sectionsPerGroup: Number(e.target.value) })
                    }
                  />
                  <span className="field-hint">
                    {totalSections} lab section{totalSections === 1 ? "" : "s"} total
                  </span>
                </label>
                <label>
                  Total students (lab)
                  <input
                    type="number"
                    min={1}
                    value={form.studentsPerSection}
                    onChange={(e) =>
                      setForm({ ...form, studentsPerSection: Number(e.target.value) })
                    }
                  />
                  {totalSections > 1 && (
                    <span className="field-hint">
                      ≈ {Math.ceil(form.studentsPerSection / totalSections)} per section
                    </span>
                  )}
                </label>
              </>
            )}
            <p className="field-hint span-all">
              {formatGroupStructure(form.numberOfGroups, form.sectionsPerGroup, form.hasLab)}
            </p>
          </div>
        )}

        {form.hasLecture && (
        <fieldset className="fieldset">
          <legend>Lecture</legend>
            <div className="form-grid">
              <label>
                Duration (min)
                <input
                  type="number"
                  value={form.lectureDurationMinutes}
                  onChange={(e) =>
                    setForm({ ...form, lectureDurationMinutes: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Per week
                <input
                  type="number"
                  min={1}
                  value={form.lecturesPerWeek}
                  onChange={(e) => setForm({ ...form, lecturesPerWeek: Number(e.target.value) })}
                />
              </label>
              <label>
                Instructor
                <select
                  value={form.lectureInstructorId || ""}
                  onChange={(e) =>
                    setForm({ ...form, lectureInstructorId: Number(e.target.value) })
                  }
                >
                  <option value="">—</option>
                  {instructors.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="day-picker">
                <span>Preferred days:</span>
                {WORK_DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={
                      form.preferredLectureDays.includes(d) ? "day-btn active" : "day-btn"
                    }
                    onClick={() => toggleDay("preferredLectureDays", d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
        </fieldset>
        )}

        {form.hasLab && (
        <fieldset className="fieldset">
          <legend>Lab</legend>
            <div className="form-grid">
              <label>
                Duration (min)
                <input
                  type="number"
                  value={form.labDurationMinutes}
                  onChange={(e) => setForm({ ...form, labDurationMinutes: Number(e.target.value) })}
                />
              </label>
              <label>
                Per week
                <input
                  type="number"
                  min={1}
                  value={form.labsPerWeek}
                  onChange={(e) => setForm({ ...form, labsPerWeek: Number(e.target.value) })}
                />
              </label>
              <label>
                Instructor
                <select
                  value={form.labInstructorId || ""}
                  onChange={(e) => setForm({ ...form, labInstructorId: Number(e.target.value) })}
                >
                  <option value="">—</option>
                  {instructors.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="day-picker">
                <span>Preferred days:</span>
                {WORK_DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={form.preferredLabDays.includes(d) ? "day-btn active" : "day-btn"}
                    onClick={() => toggleDay("preferredLabDays", d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
        </fieldset>
        )}

        <div className="form-row" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            onClick={handleSave}
            disabled={!effectiveSubjectId || !effectiveTermId || saveCourse.isPending}
          >
            {saveCourse.isPending
              ? isEditing
                ? "Saving..."
                : "Adding..."
              : isEditing
                ? "Save Changes"
                : "Add Course"}
          </button>
          {isEditing && (
            <button type="button" className="btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
        {(terms.length === 0 || subjects.length === 0) && !isEditing && (
          <p className="hint">
            {terms.length === 0 && "Add a term under Terms. "}
            {subjects.length === 0 && "Add subjects under Levels & Subjects."}
          </p>
        )}
        {saveCourse.isError && (
          <p className="hint" style={{ color: "var(--danger)" }}>
            {saveCourse.error.message}
          </p>
        )}
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Term</th>
              <th>Lecture</th>
              <th>Lab</th>
              <th>Groups & sections</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id} className={editingId === c.id ? "row-editing" : undefined}>
                <td>
                  {c.subject?.code} — {c.subject?.name}
                </td>
                <td>{c.term?.name}</td>
                <td>
                  {c.hasLecture
                    ? `${c.lecturesPerWeek}×${c.lectureDurationMinutes}m · ${c.numberOfGroups} group${c.numberOfGroups === 1 ? "" : "s"}`
                    : "—"}
                </td>
                <td>
                  {c.hasLab
                    ? `${c.labsPerWeek}×${c.labDurationMinutes}m · ${c.numberOfSections} section${c.numberOfSections === 1 ? "" : "s"}`
                    : "—"}
                </td>
                <td>{courseStructureLabel(c)}</td>
                <td>
                  <div className="form-row">
                    <button type="button" className="btn-secondary" onClick={() => startEdit(c)}>
                      Edit
                    </button>
                    <button type="button" className="btn-danger" onClick={() => deleteCourse.mutate(c.id)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
