import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";

export function TermsPage() {
  const qc = useQueryClient();
  const { data: terms = [] } = useQuery({ queryKey: ["terms"], queryFn: api.terms.list });

  const [form, setForm] = useState({
    name: "",
    startDate: "",
    endDate: "",
  });

  const addTerm = useMutation({
    mutationFn: () => api.terms.create(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["terms"] });
      setForm({ name: "", startDate: "", endDate: "" });
    },
  });

  const deleteTerm = useMutation({
    mutationFn: (id: number) => api.terms.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["terms"] }),
  });

  return (
    <div>
      <h2>Terms</h2>
      <div className="card">
        <h3>Add Term</h3>
        <div className="form-row wrap">
          <input
            placeholder="Term name (e.g. Fall 2026)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
          <input
            type="date"
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
          />
          <button
            onClick={() => addTerm.mutate()}
            disabled={!form.name || !form.startDate || !form.endDate}
          >
            Add Term
          </button>
        </div>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Start</th>
              <th>End</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {terms.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td>{new Date(t.startDate).toLocaleDateString()}</td>
                <td>{new Date(t.endDate).toLocaleDateString()}</td>
                <td>
                  <button className="btn-danger" onClick={() => deleteTerm.mutate(t.id)}>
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
