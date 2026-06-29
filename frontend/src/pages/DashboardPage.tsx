import { useQuery } from "@tanstack/react-query";
import { api } from "../api";

export function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.dashboard,
  });

  if (isLoading) return <p>Loading...</p>;

  const stats = [
    { label: "Levels", value: data?.levels ?? 0 },
    { label: "Courses", value: data?.courses ?? 0 },
    { label: "Rooms", value: data?.rooms ?? 0 },
    { label: "Instructors", value: data?.instructors ?? 0 },
    { label: "Terms", value: data?.terms ?? 0 },
    { label: "Timetables", value: data?.timetables ?? 0 },
  ];

  return (
    <div>
      <h2>Dashboard</h2>
      <p className="subtitle">Overview of your college timetable system</p>
      <div className="stats-grid">
        {stats.map((s) => (
          <div key={s.label} className="stat-card">
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </div>
      <div className="card" style={{ marginTop: "2rem" }}>
        <h3>Getting Started</h3>
        <ol className="steps">
          <li>Add levels and subjects under <strong>Levels & Subjects</strong></li>
          <li>Add rooms and instructors with their availability</li>
          <li>Create a term and add courses with lecture/lab settings</li>
          <li>Go to <strong>Timetable Builder</strong> to generate and edit the schedule</li>
        </ol>
      </div>
    </div>
  );
}
