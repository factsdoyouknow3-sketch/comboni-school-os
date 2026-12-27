"use client";

import { create } from "zustand";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/store";

/* ============================================================
   DM8 UI — one lightweight store for the whole Director's Mode:
   screen stacks, sheet/drawer/modal targets and shared queries.
   Every overlay is shell-hosted through this store so pop-ups
   always mount in the top-level portal above the 6-slot dock.
   ============================================================ */

/* ---------------- payload types ---------------- */
export type D8Home = {
  year: { id: string; name: string; termLabel: string };
  counts: { students: number; teachers: number; grades: number; sections: number; subjects: number; rooms: number; classes: number };
  schoolAvg: number | null;
  gradeAvgs: { gradeId: string; level: number; avg: number | null; students: number }[];
  timetable: {
    dow: number;
    dayLabel: string;
    classesToday: number;
    occupancy: { period: number; running: number; fraction: number }[];
  };
  ranking: {
    studentId: string;
    name: string;
    avatarColor: string | null;
    hasCode: boolean;
    gradeId: string;
    sectionId: string;
    gradeLevel: number;
    sectionLabel: string;
    avg: number | null;
  }[];
  broadcast: { kind: "news" | "gallery"; id: string; title: string; when: string; photos: number } | null;
};

export type D8Row = {
  studentId: string;
  name: string;
  avatarColor: string | null;
  sectionLabel: string;
  gradeLevel: number | null;
  value: number | null;
  extra?: { late: number; absent: number; deductions: number };
};

export type D8Analysis = {
  yearId: string;
  schoolAvg: number | null;
  topScoring: D8Row[];
  topFailing: D8Row[];
  topBehavior: D8Row[];
  topLate: D8Row[];
  topAbsent: D8Row[];
  behaviorList: D8Row[];
};

export type DmStudentsPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
  grades: {
    id: string;
    level: number;
    name: string;
    stream: string;
    students: number;
    sections: { id: string; name: string; gradeId: string; label: string; room: string | null; classTeacher: string | null; students: number }[];
  }[];
  students: {
    id: string;
    fullName: string;
    sex: string;
    status: string;
    avatarColor: string | null;
    email: string | null;
    sectionId: string;
    sectionLabel: string;
    gradeLevel: number;
    rollNumber: number;
    guardianPhone: string | null;
    guardianName: string | null;
  }[];
  total: number;
};

export type DmTeachersPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
  subjects: { id: string; code: string; name: string; color: string; icon: string; teachers: number; classes: number }[];
  teachers: {
    id: string;
    fullName: string;
    title: string;
    subjectTaught: string;
    email: string;
    phone: string | null;
    avatarColor: string | null;
    hasCode: boolean;
    homeroom: string | null;
    canPostNews: boolean;
    canPostGallery: boolean;
    subjects: { id: string; name: string; code: string; color: string }[];
    classes: number;
    sectionIds: string[];
  }[];
  total: number;
};

export type DmYearsPayload = {
  years: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    archived: boolean;
    terms: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
    counts: { terms: number; enrollments: number; assignments: number; conduct: number };
  }[];
};

export type D8Notif = { id: string; type: string; title: string; body: string; read: boolean; createdAt: string };

/* ---------------- UI state ---------------- */
export type StudentsLevel =
  | { level: "years" }
  | { level: "grades"; yearId: string }
  | { level: "sections"; yearId: string; gradeId: string }
  | { level: "roster"; yearId: string; gradeId: string; sectionId: string };

export type AnalysisLevel = { level: "hub" } | { level: "result" } | { level: "behavior" } | { level: "school" };

export type CellEditorCtx = { sectionId: string; sectionLabel: string; dow: number; period: number; subjectId: string | null } | null;

type D8UIState = {
  /* stacks */
  students: StudentsLevel;
  analysis: AnalysisLevel;
  teachersSubject: string | null; // null = All Faculty
  timetableSel: { dow: number; sectionId: string } | null;
  chatConv: string | null;
  rankingsFilter: string; // "all" | sectionId | "grade:9" | "grades:11,12"
  /* overlays */
  notifOpen: boolean;
  broadcast: { kind: "news" | "gallery"; id: string } | null;
  studentId: string | null;
  teacherId: string | null;
  composer: "news" | "gallery" | null;
  addKind: "student" | "teacher" | "grade" | "section" | "year" | null;
  analysisStudent: { studentId: string; kind: "result" | "behavior" } | null;
  behaviorStudent: string | null;
  cellEditor: CellEditorCtx;
  rankingsFilterOpen: boolean;
  /* actions */
  setStudents: (s: StudentsLevel) => void;
  setAnalysis: (a: AnalysisLevel) => void;
  setTeachersSubject: (id: string | null) => void;
  setTimetableSel: (s: D8UIState["timetableSel"]) => void;
  setChatConv: (id: string | null) => void;
  setRankingsFilter: (f: string) => void;
  setNotifOpen: (b: boolean) => void;
  setBroadcast: (b: D8UIState["broadcast"]) => void;
  openStudent: (id: string) => void;
  closeStudent: () => void;
  openTeacher: (id: string) => void;
  closeTeacher: () => void;
  setComposer: (c: "news" | "gallery" | null) => void;
  setAddKind: (k: D8UIState["addKind"]) => void;
  setAnalysisStudent: (s: D8UIState["analysisStudent"]) => void;
  setBehaviorStudent: (id: string | null) => void;
  setCellEditor: (c: CellEditorCtx) => void;
  setRankingsFilterOpen: (b: boolean) => void;
};

export const useD8 = create<D8UIState>((set) => ({
  students: { level: "years" },
  analysis: { level: "hub" },
  teachersSubject: null,
  timetableSel: null,
  chatConv: null,
  rankingsFilter: "all",
  notifOpen: false,
  broadcast: null,
  studentId: null,
  teacherId: null,
  composer: null,
  addKind: null,
  analysisStudent: null,
  behaviorStudent: null,
  cellEditor: null,
  rankingsFilterOpen: false,
  setStudents: (students) => set({ students }),
  setAnalysis: (analysis) => set({ analysis }),
  setTeachersSubject: (teachersSubject) => set({ teachersSubject }),
  setTimetableSel: (timetableSel) => set({ timetableSel }),
  setChatConv: (chatConv) => set({ chatConv }),
  setRankingsFilter: (rankingsFilter) => set({ rankingsFilter }),
  setNotifOpen: (notifOpen) => set({ notifOpen }),
  setBroadcast: (broadcast) => set({ broadcast }),
  openStudent: (studentId) => set({ studentId }),
  closeStudent: () => set({ studentId: null }),
  openTeacher: (teacherId) => set({ teacherId }),
  closeTeacher: () => set({ teacherId: null }),
  setComposer: (composer) => set({ composer }),
  setAddKind: (addKind) => set({ addKind }),
  setAnalysisStudent: (analysisStudent) => set({ analysisStudent }),
  setBehaviorStudent: (behaviorStudent) => set({ behaviorStudent }),
  setCellEditor: (cellEditor) => set({ cellEditor }),
  setRankingsFilterOpen: (rankingsFilterOpen) => set({ rankingsFilterOpen }),
}));

/* ---------------- shared queries ---------------- */
export function useD8Home() {
  return useQuery<D8Home>({ queryKey: ["dm8-home"], queryFn: () => api<D8Home>("/api/dm8/home"), staleTime: 20_000, retry: 1 });
}
export function useD8Analysis() {
  return useQuery<D8Analysis>({ queryKey: ["dm8-analysis"], queryFn: () => api<D8Analysis>("/api/dm8/analysis"), staleTime: 20_000, retry: 1 });
}
export function useDmStudents(yearId?: string) {
  return useQuery<DmStudentsPayload>({
    queryKey: ["dm8-students", yearId ?? "current"],
    queryFn: () => api<DmStudentsPayload>(`/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`),
    staleTime: 20_000,
    retry: 1,
  });
}
export function useDmTeachers() {
  return useQuery<DmTeachersPayload>({ queryKey: ["dm8-teachers"], queryFn: () => api<DmTeachersPayload>("/api/dm/teachers"), staleTime: 20_000, retry: 1 });
}
export function useDmYears() {
  return useQuery<DmYearsPayload>({ queryKey: ["dm8-years"], queryFn: () => api<DmYearsPayload>("/api/dm/years"), staleTime: 60_000, retry: 1 });
}
export function useD8Notifications() {
  return useQuery<{ notifications: D8Notif[]; unread: number }>({
    queryKey: ["dm8-notifs"],
    queryFn: () => api<{ notifications: D8Notif[]; unread: number }>("/api/notifications"),
    staleTime: 10_000,
    retry: 1,
  });
}

/** invalidate every dm8 read surface after a mutation */
export function useD8Refresh() {
  const qc = useQueryClient();
  return () => {
    ["dm8-home", "dm8-analysis", "dm8-students", "dm8-teachers", "dm8-years", "dm8-notifs", "bootstrap"].forEach((k) =>
      qc.invalidateQueries({ queryKey: [k] }),
    );
  };
}

/* rankings filter → predicate over the ranking rows */
export function rankingsPredicate(filter: string): (r: D8Home["ranking"][number]) => boolean {
  if (filter === "all") return () => true;
  if (filter.startsWith("grade:")) {
    const lvl = Number(filter.slice(6));
    return (r) => r.gradeLevel === lvl;
  }
  if (filter.startsWith("grades:")) {
    const levels = filter.slice(7).split(",").map(Number);
    return (r) => levels.includes(r.gradeLevel);
  }
  return (r) => r.sectionId === filter;
}

export function rankingsFilterLabel(filter: string, sections: { id: string; label: string }[]): string {
  if (filter === "all") return "All";
  if (filter.startsWith("grade:")) return `All ${filter.slice(6)}s`;
  if (filter.startsWith("grades:")) return filter.slice(7).split(",").join(" & ");
  return sections.find((s) => s.id === filter)?.label.replace("Grade ", "") ?? "Filtered";
}
