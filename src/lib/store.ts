"use client";
import { create } from "zustand";

export type Module =
  | "home" | "school-hub" | "class-hub" | "manage-hub" | "inbox" | "me-hub" | "feed"
  | "timetable" | "subjects" | "attendance" | "chat" | "notifications"
  | "gallery" | "news" | "events" | "announcements" | "requests" | "settings" | "report-card" | "progress"
  | "admin-dashboard" | "admin-students" | "admin-student" | "admin-teachers" | "admin-teacher"
  | "admin-sections" | "admin-results" | "admin-audit" | "admin-announcements" | "admin-news" | "admin-events"
  | "admin-gallery" | "admin-promotion" | "admin-intake" | "admin-analytics" | "admin-timetable" | "admin-attendance"
  | "teacher-results" | "teacher-attendance" | "teacher-family" | "guardian-child" | "timetables"
  | "teacher-section-results" | "contact" | "news-compose" | "admin-term-progress" | "teacher-cockpit" | "top50"
  | "teacher-ai" | "teacher-finish"
  | "director-people" | "director-curriculum" | "director-codes" | "director-timetable" | "director-grading" | "director-commendations" | "director-publish"
  /* Director Mode v3 — the PRISM console */
  | "dm-students" | "dm-student" | "dm-teachers" | "dm-teacher" | "dm-academics" | "dm-conduct" | "dm-analytics" | "dm-news" | "dm-messages" | "dm-years"
  /* Director Mode v5 — AURORA CLAY: exactly seven destinations */
  | "dm5-home" | "dm5-students" | "dm5-teachers" | "dm5-analysis" | "dm5-charts" | "dm5-chat" | "dm5-settings"
  /* Director Mode v6 — OASIS CLAY: exactly six destinations */
  | "dm6-home" | "dm6-students" | "dm6-teachers" | "dm6-analysis" | "dm6-chat" | "dm6-profile"
  /* Director Mode v7 — JELLY CLAY flagship: six destinations */
  | "dm7-home" | "dm7-students" | "dm7-teachers" | "dm7-analysis" | "dm7-chat" | "dm7-profile"
  /* Director Mode v8 — CARBON & COPPER hardware flagship: six dock
     destinations + Timetable / Rankings consoles reached from Home */
  | "dm8-home" | "dm8-students" | "dm8-teachers" | "dm8-analysis" | "dm8-chat" | "dm8-profile" | "dm8-timetable" | "dm8-rankings"
  /* the Director's mobile dock menu button — opens the console drawer, never a screen */
  | "menu";

export type NavParams = Record<string, string | number | undefined>;

type NavState = {
  module: Module;
  params: NavParams;
  navigate: (module: Module, params?: NavParams) => void;
  profileStudentId: string | null;
  setProfileStudentId: (id: string | null) => void;
  reset: () => void;
  beginSession: (userId: string) => void;
};

/* ---------- browser-history bridge ----------
   The app is a single-page console, but the Director (and everyone)
   deserve working Back / Forward / refresh-keeps-your-place. Every
   navigate() pushes a state entry; popstate restores it. */
type NavEntry = { dmNav: { module: Module; params: NavParams } };

function readBootModule(): { module: Module; params: NavParams } {
  if (typeof history === "undefined") return { module: "home", params: {} };
  const entry = (history.state as NavEntry | null)?.dmNav;
  if (entry && typeof entry.module === "string") return { module: entry.module, params: entry.params ?? {} };
  return { module: "home", params: {} };
}

/* Whose session is this? A refresh by the same user keeps their place;
   a different user (or a brand-new tab) starts at Home. */
const SESSION_USER_KEY = "comboni_nav_user";
function sessionUserMatches(userId: string): boolean {
  try { return sessionStorage.getItem(SESSION_USER_KEY) === userId; } catch { return false; }
}
function markSessionUser(userId: string) {
  try { sessionStorage.setItem(SESSION_USER_KEY, userId); } catch {}
}

export const useNav = create<NavState>((set) => {
  /* the back / forward buttons of the browser now walk the app */
  if (typeof window !== "undefined") {
    window.addEventListener("popstate", (e) => {
      const entry = (e.state as NavEntry | null)?.dmNav;
      if (entry && typeof entry.module === "string") {
        set({ module: entry.module, params: entry.params ?? {} });
      }
    });
  }
  /* initial state stays "home" so SSR and the first client render match —
   * the history-restore runs post-hydration in beginSession() */
  return {
    module: "home",
    params: {},
    navigate: (module, params = {}) => {
      set({ module, params });
      try {
        history.pushState({ dmNav: { module, params } }, "", window.location.pathname + window.location.search + window.location.hash);
      } catch {
        /* history is a nice-to-have, never a blocker */
      }
    },
    profileStudentId: null,
    setProfileStudentId: (id) => set({ profileStudentId: id }),
    reset: () => {
      set({ module: "home", params: {}, profileStudentId: null });
      try {
        history.replaceState({ dmNav: { module: "home" as Module, params: {} } }, "", window.location.pathname + window.location.search + window.location.hash);
      } catch {}
    },
    /* called once per signed-in user: same user refresh keeps the screen,
     * a different user (new tab / account switch) starts clean at Home */
    beginSession: (userId: string) => {
      const keep = sessionUserMatches(userId);
      markSessionUser(userId);
      if (keep) {
        const boot = readBootModule();
        set({ module: boot.module, params: boot.params, profileStudentId: null });
      } else {
        set({ module: "home", params: {}, profileStudentId: null });
        try {
          history.replaceState({ dmNav: { module: "home" as Module, params: {} } }, "", window.location.pathname + window.location.search + window.location.hash);
        } catch {}
      }
    },
  };
});

// ---------- client-side session token (cookie-blocked context fallback) ----------
// When the app runs inside a cross-site iframe, browsers refuse to store/send
// the session cookie. The login response also returns the raw token, which we
// keep in sessionStorage and repeat on every API call via x-session-token.
const TOKEN_KEY = "comboni_session_token";

export function setClientSessionToken(token: string) {
  try { sessionStorage.setItem(TOKEN_KEY, token); } catch {}
}

export function clearClientSessionToken() {
  try { sessionStorage.removeItem(TOKEN_KEY); } catch {}
}

export function getClientSessionToken(): string | null {
  try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
}

// ---------- fetch helper ----------
export async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? getClientSessionToken() : null;
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "x-session-token": token } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {}
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

// ---------- school year (dynamic, promotion-aware) ----------
export const FALLBACK_YEAR = "";
export const FALLBACK_TERM = "";
