import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { WORK_DAYS, type DayOfWeek } from "../types";

export function InstructorsPage() {
  const qc = useQueryClient();
  const { data: instructors = [] } = useQuery({
    queryKey: ["instructors"],
    queryFn: api.instructors.list,
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [availability, setAvailability] = useState<
    { dayOfWeek: DayOfWeek; startTime: string; endTime: string }[]
  >(
    WORK_DAYS.map((day) => ({ dayOfWeek: day, startTime: "08:00", endTime: "16:00" }))
  );

  const addInstructor = useMutation({
    mutationFn: () => api.instructors.create({ name, email, availability }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["instructors"] });
      setName("");
      setEmail("");
    },
  });

  const deleteInstructor = useMutation({
    mutationFn: (id: number) => api.instructors.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["instructors"] }),
  });

  const updateAvail = (idx: number, field: string, value: string) => {
    setAvailability((prev) =>
      prev.map((a, i) => (i === idx ? { ...a, [field]: value } : a))
    );
  };

  return (
    <div>
      <h2>Instructors</h2>

      <div className="card">
        <h3>Add Instructor</h3>
        <div className="form-row wrap">
          <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <h4>Weekly Availability</h4>
        <div className="availability-grid">
          {availability.map((a, idx) => (
            <div key={a.dayOfWeek} className="avail-row">
              <span className="day-label">{a.dayOfWeek}</span>
              <input
                type="time"
                value={a.startTime}
                onChange={(e) => updateAvail(idx, "startTime", e.target.value)}
              />
              <span>to</span>
              <input
                type="time"
                value={a.endTime}
                onChange={(e) => updateAvail(idx, "endTime", e.target.value)}
              />
            </div>
          ))}
        </div>
        <button onClick={() => addInstructor.mutate()} disabled={!name} style={{ marginTop: "1rem" }}>
          Add Instructor
        </button>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Availability blocks</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {instructors.map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td>
                <td>{i.email || "—"}</td>
                <td>{i.availability?.length ?? 0} blocks</td>
                <td>
                  <button className="btn-danger" onClick={() => deleteInstructor.mutate(i.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
