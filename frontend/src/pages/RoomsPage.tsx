import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { WORK_DAYS, type RoomType } from "../types";

function defaultAvailability() {
  return WORK_DAYS.map((day) => ({
    dayOfWeek: day,
    startTime: "08:00",
    endTime: "16:00",
  }));
}

export function RoomsPage() {
  const qc = useQueryClient();
  const { data: rooms = [] } = useQuery({ queryKey: ["rooms"], queryFn: api.rooms.list });

  const [form, setForm] = useState({
    name: "",
    type: "LECTURE" as RoomType,
    capacity: 30,
    building: "",
    availability: defaultAvailability(),
  });

  const updateAvail = (idx: number, field: string, value: string) => {
    setForm((prev) => ({
      ...prev,
      availability: prev.availability.map((a, i) =>
        i === idx ? { ...a, [field]: value } : a
      ),
    }));
  };

  const addRoom = useMutation({
    mutationFn: () => api.rooms.create(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rooms"] });
      setForm({
        name: "",
        type: "LECTURE",
        capacity: 30,
        building: "",
        availability: defaultAvailability(),
      });
    },
  });

  const deleteRoom = useMutation({
    mutationFn: (id: number) => api.rooms.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rooms"] }),
  });

  return (
    <div>
      <h2>Rooms</h2>
      <div className="card">
        <h3>Add Room</h3>
        <div className="form-row wrap">
          <input
            placeholder="Room name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as RoomType })}
          >
            <option value="LECTURE">Lecture</option>
            <option value="LAB">Lab</option>
          </select>
          <input
            type="number"
            placeholder="Capacity"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
          />
          <input
            placeholder="Building (optional)"
            value={form.building}
            onChange={(e) => setForm({ ...form, building: e.target.value })}
          />
        </div>

        <h4>Weekly Availability</h4>
        <p className="hint">Sessions will only be scheduled when the room is available.</p>
        <div className="availability-grid">
          {form.availability.map((a, idx) => (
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

        <button onClick={() => addRoom.mutate()} disabled={!form.name} style={{ marginTop: "1rem" }}>
          Add Room
        </button>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Capacity</th>
              <th>Building</th>
              <th>Availability</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rooms.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>
                  <span className={`badge ${r.type.toLowerCase()}`}>{r.type}</span>
                </td>
                <td>{r.capacity}</td>
                <td>{r.building || "—"}</td>
                <td>
                  {r.availability?.length
                    ? `${r.availability.length} day(s) configured`
                    : "—"}
                </td>
                <td>
                  <button className="btn-danger" onClick={() => deleteRoom.mutate(r.id)}>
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
