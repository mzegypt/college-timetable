const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (!res.ok) throw new Error(text.slice(0, 200) || "Request failed");
    }
  }
  if (!res.ok) {
    const msg = data.conflicts
      ? Array.isArray(data.conflicts)
        ? data.conflicts.join("; ")
        : String(data.error ?? "Request failed")
      : String(data.error ?? data.message ?? "Request failed");
    throw new Error(msg);
  }
  return data as T;
}

export const api = {
  dashboard: () => request<Record<string, number>>("/dashboard"),

  levels: {
    list: () => request<import("./types").Level[]>("/levels"),
    create: (body: object) => request("/levels", { method: "POST", body: JSON.stringify(body) }),
    update: (id: number, body: object) =>
      request(`/levels/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    remove: (id: number) => request(`/levels/${id}`, { method: "DELETE" }),
  },

  subjects: {
    list: (levelId?: number) =>
      request<import("./types").Subject[]>(
        `/subjects${levelId ? `?levelId=${levelId}` : ""}`
      ),
    create: (body: object) => request("/subjects", { method: "POST", body: JSON.stringify(body) }),
    update: (id: number, body: object) =>
      request(`/subjects/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    remove: (id: number) => request(`/subjects/${id}`, { method: "DELETE" }),
  },

  courses: {
    list: (termId?: number) =>
      request<import("./types").Course[]>(
        `/courses${termId ? `?termId=${termId}` : ""}`
      ),
    create: (body: object) => request("/courses", { method: "POST", body: JSON.stringify(body) }),
    update: (id: number, body: object) =>
      request<import("./types").Course>(`/courses/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    remove: (id: number) => request(`/courses/${id}`, { method: "DELETE" }),
  },

  rooms: {
    list: () => request<import("./types").Room[]>("/rooms"),
    create: (body: object) => request("/rooms", { method: "POST", body: JSON.stringify(body) }),
    update: (id: number, body: object) =>
      request(`/rooms/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    remove: (id: number) => request(`/rooms/${id}`, { method: "DELETE" }),
  },

  instructors: {
    list: () => request<import("./types").Instructor[]>("/instructors"),
    create: (body: object) =>
      request("/instructors", { method: "POST", body: JSON.stringify(body) }),
    update: (id: number, body: object) =>
      request(`/instructors/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    remove: (id: number) => request(`/instructors/${id}`, { method: "DELETE" }),
  },

  terms: {
    list: () => request<import("./types").Term[]>("/terms"),
    create: (body: object) => request("/terms", { method: "POST", body: JSON.stringify(body) }),
    update: (id: number, body: object) =>
      request(`/terms/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    remove: (id: number) => request(`/terms/${id}`, { method: "DELETE" }),
  },

  timetables: {
    list: (termId?: number) =>
      request<import("./types").Timetable[]>(
        `/timetables${termId ? `?termId=${termId}` : ""}`
      ),
    get: (id: number) => request<import("./types").Timetable>(`/timetables/${id}`),
    create: (body: object) =>
      request<import("./types").Timetable>("/timetables", { method: "POST", body: JSON.stringify(body) }),
    remove: (id: number) => request(`/timetables/${id}`, { method: "DELETE" }),
    generate: (
      id: number,
      options?: { preserveLocks?: boolean; optionCount?: number }
    ) =>
      request<{
        applied: boolean;
        appliedOptionIndex?: number;
        scheduled?: number;
        unscheduled?: number;
        generated?: number;
        options: import("./types").TimetableOption[];
      }>(`/timetables/${id}/generate`, {
        method: "POST",
        body: JSON.stringify({
          preserveLocks: options?.preserveLocks ?? false,
          optionCount: options?.optionCount ?? 1,
        }),
      }),
    options: (id: number) =>
      request<import("./types").TimetableOption[]>(`/timetables/${id}/options`),
    applyOption: (timetableId: number, optionId: number) =>
      request<{ optionIndex: number; scheduled: number; unscheduled: number }>(
        `/timetables/${timetableId}/apply-option/${optionId}`,
        { method: "POST" }
      ),
    sessions: (id: number) =>
      request<import("./types").ScheduledSession[]>(`/timetables/${id}/sessions`),
    conflicts: (id: number) =>
      request<import("./types").Conflict[]>(`/timetables/${id}/conflicts`),
    unscheduled: (id: number) =>
      request<import("./types").SessionRequirement[]>(`/timetables/${id}/unscheduled`),
  },

  sessions: {
    update: (id: number, body: object) =>
      request(`/sessions/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  },

  timeGrid: {
    active: () => request<import("./types").TimeGridConfig>("/time-grid/active"),
    update: (id: number, body: object) =>
      request(`/time-grid/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  },
};
