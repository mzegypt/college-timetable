import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { LevelsPage } from "./pages/LevelsPage";
import { CoursesPage } from "./pages/CoursesPage";
import { RoomsPage } from "./pages/RoomsPage";
import { InstructorsPage } from "./pages/InstructorsPage";
import { TermsPage } from "./pages/TermsPage";
import { TimetableBuilderPage } from "./pages/TimetableBuilderPage";
import "./index.css";

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="levels" element={<LevelsPage />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="rooms" element={<RoomsPage />} />
            <Route path="instructors" element={<InstructorsPage />} />
            <Route path="terms" element={<TermsPage />} />
            <Route path="timetable" element={<TimetableBuilderPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
