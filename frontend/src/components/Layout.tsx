import { Link, Outlet, useLocation } from "react-router-dom";

const links = [
  { to: "/", label: "Dashboard" },
  { to: "/levels", label: "Levels & Subjects" },
  { to: "/courses", label: "Courses" },
  { to: "/rooms", label: "Rooms" },
  { to: "/instructors", label: "Instructors" },
  { to: "/terms", label: "Terms" },
  { to: "/timetable", label: "Timetable Builder" },
];

export function Layout() {
  const location = useLocation();

  return (
    <div className="app">
      <aside className="sidebar">
        <h1 className="logo">College Timetable</h1>
        <nav>
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={location.pathname === l.to ? "nav-link active" : "nav-link"}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
