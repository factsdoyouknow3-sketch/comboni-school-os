"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Users, GraduationCap, Presentation, Newspaper, Images, Star, User,
  CalendarClock, Search, ChevronRight, ChevronDown, BookOpen, Megaphone, X,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import {
  D8Header, Gel, Skel, Star4, TrendSparkline, useDebounced, useD8Nav,
  personName, useScreenTheme, type D8SchoolView,
} from "./kit";

/* ============================================================
   DIRECTOR MODE v8 · HOME — the "SCULPTED CLAY AURORA" cockpit.
   Hero welcome banner → dual metric medallion cards → content
   shortcuts → rankings spotlight → school analysis module →
   today strip. Live via /api/dm5/home with legacy baselines.
   ============================================================ */

type HomePayload = {
  year: { id: string; name: string; termLabel: string };
  counts: { students: number; teachers: number; sections: number; grades: number; subjects?: number };
  schoolAvg: number | null;
  gradeAvgs: { gradeId: string; level: number; avg: number | null; students: number }[];
  timetable: { dayLabel: string; periods: { start: number; end: number; running: number }[]; nowPeriod: number | null } | null;
  ranking: { studentId: string; name: string; avatarColor: string | null; sectionLabel: string; avg: number | null }[];
};

/* legacy baselines — preserved as initial / fallback state */
const BASE = {
  students: 418,
  teachers: 28,
  attendance: "96%",
  performance: "92%",
  topName: "Roman Wolde",
  topAvg: "87%",
  topSection: "12B",
};
const FALLBACK_SPARK = [72, 78, 81, 84];
const TFS = ["This Week", "This Month", "This Term"];
/* which analysis tile carries the emphasis ring per timeframe */
const EMPHASIS = ["attendance", "performance", "students"];

const VIOLET_GRAD = "linear-gradient(158deg,#4C1D95,#7C3AED 55%,#3B1276)";
const AMBER_GRAD = "linear-gradient(158deg,#92400E,#D97706 55%,#F59E0B)";

/* no-op subscription — the greeting snapshot is a pure clock read */
const greetSubscribe = () => () => {};

/* ============================================================
   DECOR — bespoke inline illustrations
   ============================================================ */

/** 2.5D waving hand — rounded palm, 4 fingers, thumb, motion arcs */
function HandWave() {
  return (
    <svg width={27} height={26} viewBox="0 0 32 30" fill="none" aria-hidden className="d8h-wave shrink-0" style={{ transformOrigin: "70% 88%" }}>
      <path d="M6.2 10.8 C4.4 13.6 4.4 17.6 6.2 20.4" stroke="#FBBF24" strokeWidth="1.7" strokeLinecap="round" opacity="0.55" />
      <path d="M3 8.8 C0.6 13.4 0.6 17.8 3 22.4" stroke="#FBBF24" strokeWidth="1.7" strokeLinecap="round" opacity="0.3" />
      <rect x="11.4" y="7.2" width="2.9" height="7.6" rx="1.45" fill="#FCD34D" stroke="#D97706" strokeWidth="0.9" />
      <rect x="14.6" y="4.6" width="2.9" height="10.2" rx="1.45" fill="#FCD34D" stroke="#D97706" strokeWidth="0.9" />
      <rect x="17.8" y="4" width="2.9" height="10.8" rx="1.45" fill="#FCD34D" stroke="#D97706" strokeWidth="0.9" />
      <rect x="21" y="5.6" width="2.9" height="9.2" rx="1.45" fill="#FCD34D" stroke="#D97706" strokeWidth="0.9" />
      <rect x="10.6" y="12.4" width="14.2" height="11.8" rx="5" fill="#FBBF24" stroke="#D97706" strokeWidth="1.1" />
      <rect x="7" y="13.6" width="6.2" height="3" rx="1.5" fill="#FCD34D" stroke="#D97706" strokeWidth="0.9" transform="rotate(-24 10 15)" />
    </svg>
  );
}

/** mortarboard resting on 3 stacked books */
function BooksCap() {
  return (
    <svg width={110} height={96} viewBox="0 0 110 96" fill="none" aria-hidden style={{ filter: "drop-shadow(0 10px 16px rgba(23,10,54,0.45))" }}>
      <defs>
        <radialGradient id="d8h-hshadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(10,5,24,0.5)" />
          <stop offset="100%" stopColor="rgba(10,5,24,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="55" cy="88" rx="44" ry="6" fill="url(#d8h-hshadow)" />
      {/* bottom book — indigo */}
      <rect x="10" y="68" width="90" height="15" rx="2.5" fill="#3730A3" stroke="#17123F" strokeWidth="1.2" />
      <rect x="88" y="70.5" width="9.5" height="10" rx="1.5" fill="#FEF3C7" />
      <path d="M90 73h6M90 75.5h6M90 78h6" stroke="#D9C79A" strokeWidth="0.8" />
      <rect x="24" y="68" width="7" height="15" fill="#2A2278" opacity="0.9" />
      {/* middle book — amber */}
      <rect x="13" y="53" width="88" height="15" rx="2.5" fill="#D97706" stroke="#5F3007" strokeWidth="1.2" />
      <rect x="91" y="55.5" width="8.5" height="10" rx="1.5" fill="#FEF3C7" />
      <path d="M92.5 58h6M92.5 60.5h6M92.5 63h6" stroke="#D9C79A" strokeWidth="0.8" />
      <rect x="34" y="53" width="7" height="15" fill="#B45309" opacity="0.85" />
      {/* top book — violet */}
      <rect x="16" y="38" width="82" height="15" rx="2.5" fill="#7C3AED" stroke="#3B1276" strokeWidth="1.2" />
      <rect x="86" y="40.5" width="9.5" height="10" rx="1.5" fill="#FEF3C7" />
      <path d="M88 43h6M88 45.5h6M88 48h6" stroke="#D9C79A" strokeWidth="0.8" />
      <rect x="44" y="38" width="7" height="15" fill="#F59E0B" opacity="0.9" />
      {/* cap base + board */}
      <path d="M45 31 H67 C69 34 69 37 67 39 H45 C43 37 43 34 45 31 Z" fill="#26334A" stroke="#0B1220" strokeWidth="1.1" />
      <path d="M56 7 L92 22 L56 37 L20 22 Z" fill="#1E293B" stroke="#0B1220" strokeWidth="1.3" />
      <path d="M56 13 L80 22.5 L56 31 L36 22.5 Z" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="1" />
      <circle cx="56" cy="22" r="2.6" fill="#F59E0B" stroke="#B45309" strokeWidth="0.9" />
      {/* hanging gold tassel */}
      <path d="M58 23 C70 24.5 77 28 77 36 L77 45" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="77" cy="48" r="2.8" fill="#F59E0B" stroke="#B45309" strokeWidth="1" />
    </svg>
  );
}

/** sweeping S-curve amber-gold wave, bottom-right of the hero */
function HeroWave() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 340 152" preserveAspectRatio="none" fill="none" aria-hidden>
      <defs>
        <linearGradient id="d8h-hw" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#92400E" />
          <stop offset="55%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path d="M0 152 L340 152 L340 98 C296 104 262 98 224 112 C184 127 130 136 94 147 C66 155 30 150 0 152 Z" fill="url(#d8h-hw)" opacity="0.38" />
      <path d="M0 152 L340 152 L340 60 C312 74 284 72 252 88 C216 106 162 116 122 132 C92 144 46 150 0 152 Z" fill="url(#d8h-hw)" opacity="0.92" />
      <path d="M340 60 C312 74 284 72 252 88 C216 106 162 116 122 132 C92 144 46 150 0 152" stroke="rgba(255,241,184,0.55)" strokeWidth="1.5" />
    </svg>
  );
}

/** metallic gold trophy framed by laurel wreath branches */
function TrophyLaurel() {
  const branch = (
    <g>
      <path d="M12 50 C8.5 42.5 8.5 32.5 13 24.5" stroke="#D97706" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <ellipse cx="11.6" cy="45.5" rx="4.4" ry="2.1" fill="#F0B64A" stroke="#8A5A14" strokeWidth="0.9" transform="rotate(-28 11.6 45.5)" />
      <ellipse cx="10.2" cy="39.5" rx="4.4" ry="2.1" fill="#F6CE72" stroke="#8A5A14" strokeWidth="0.9" transform="rotate(-16 10.2 39.5)" />
      <ellipse cx="10" cy="33.4" rx="4.4" ry="2.1" fill="#F0B64A" stroke="#8A5A14" strokeWidth="0.9" transform="rotate(-4 10 33.4)" />
      <ellipse cx="11.2" cy="27.6" rx="4.4" ry="2.1" fill="#F6CE72" stroke="#8A5A14" strokeWidth="0.9" transform="rotate(9 11.2 27.6)" />
      <ellipse cx="13.6" cy="22.4" rx="4.2" ry="2" fill="#F0B64A" stroke="#8A5A14" strokeWidth="0.9" transform="rotate(23 13.6 22.4)" />
    </g>
  );
  return (
    <svg width={64} height={64} viewBox="0 0 64 64" fill="none" aria-hidden>
      <defs>
        <linearGradient id="d8h-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE39F" />
          <stop offset="52%" stopColor="#E9B44C" />
          <stop offset="100%" stopColor="#C48A28" />
        </linearGradient>
      </defs>
      {branch}
      <g transform="translate(64,0) scale(-1,1)">{branch}</g>
      <path d="M17 16 C6.5 15.5 5.5 27.5 16 31" stroke="#6B440B" strokeWidth="4.8" strokeLinecap="round" fill="none" />
      <path d="M47 16 C57.5 15.5 58.5 27.5 48 31" stroke="#6B440B" strokeWidth="4.8" strokeLinecap="round" fill="none" />
      <path d="M17 16 C6.5 15.5 5.5 27.5 16 31" stroke="url(#d8h-gold)" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M47 16 C57.5 15.5 58.5 27.5 48 31" stroke="url(#d8h-gold)" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M17.5 12 H46.5 V19.5 C46.5 30.5 40.5 37.5 32 38.5 C23.5 37.5 17.5 30.5 17.5 19.5 Z" fill="url(#d8h-gold)" stroke="#6B440B" strokeWidth="1.2" />
      <ellipse cx="32" cy="12.6" rx="15.2" ry="3.1" fill="#FFE9B8" stroke="#6B440B" strokeWidth="1.1" />
      <ellipse cx="32" cy="12.6" rx="11.6" ry="2.1" fill="#7A4E0E" opacity="0.6" />
      <ellipse cx="24.4" cy="20" rx="3.2" ry="6.6" fill="#FFF7DF" opacity="0.62" transform="rotate(-9 24.4 20)" />
      <path d="M23.5 31.5 C27.5 34.8 36.5 34.8 40.5 31.5" stroke="#6B440B" strokeWidth="1" opacity="0.5" fill="none" />
      <path d="M28.6 38.5 H35.4 L34.4 43.5 H29.6 Z" fill="url(#d8h-gold)" stroke="#6B440B" strokeWidth="1" />
      <rect x="24" y="43.5" width="16" height="4.4" rx="1.6" fill="url(#d8h-gold)" stroke="#6B440B" strokeWidth="1" />
      <rect x="21" y="47.9" width="22" height="4.8" rx="1.8" fill="#8A5A14" stroke="#5C3A08" strokeWidth="1" />
      <path d="M26 45 h12" stroke="#FFE39F" strokeWidth="0.9" opacity="0.7" />
    </svg>
  );
}

/** recessed 3-person student group silhouette */
function StudentsSil() {
  return (
    <svg width={118} height={88} viewBox="0 0 120 90" fill="none" aria-hidden className="pointer-events-none absolute bottom-1.5 right-1 opacity-20">
      <circle cx="27" cy="16" r="7.6" stroke="#fff" strokeWidth="2.4" />
      <path d="M15.5 76 V54 C15.5 43.5 38.5 43.5 38.5 54 V76" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="60" cy="10" r="8.8" stroke="#fff" strokeWidth="2.6" />
      <path d="M46.5 78 V52 C46.5 40 73.5 40 73.5 52 V78" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="93" cy="16" r="7.6" stroke="#fff" strokeWidth="2.4" />
      <path d="M81.5 76 V54 C81.5 43.5 104.5 43.5 104.5 54 V76" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** presenter at an easel board silhouette */
function TeacherSil() {
  return (
    <svg width={118} height={86} viewBox="0 0 120 90" fill="none" aria-hidden className="pointer-events-none absolute bottom-1.5 right-1 opacity-20">
      <rect x="60" y="10" width="46" height="32" rx="3" stroke="#fff" strokeWidth="2.4" />
      <path d="M66 33 L72 26 L78 30 L88 20" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M64 42 L56 74 M102 42 L110 74 M81 42 L81 74" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="26" cy="17" r="7.4" stroke="#fff" strokeWidth="2.4" />
      <path d="M14.5 76 V53 C14.5 43 37.5 43 37.5 53 V76" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M36 56 L53 47" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** faint circular editorial watermark arcs */
function NewsWatermark() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 200 92" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden>
      <circle cx="168" cy="6" r="26" stroke="#fff" strokeOpacity="0.09" strokeWidth="1.6" />
      <circle cx="168" cy="6" r="44" stroke="#fff" strokeOpacity="0.09" strokeWidth="1.6" />
      <circle cx="168" cy="6" r="62" stroke="#fff" strokeOpacity="0.09" strokeWidth="2.4" />
    </svg>
  );
}

/** tiny 3-bar rising chart icon */
function BarIcon3() {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" aria-hidden className="shrink-0">
      <defs>
        <linearGradient id="d8h-bars" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="55%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="10" width="3.6" height="6.5" rx="1.2" fill="url(#d8h-bars)" />
      <rect x="7.2" y="6.5" width="3.6" height="10" rx="1.2" fill="url(#d8h-bars)" />
      <rect x="12.9" y="2.5" width="3.6" height="14" rx="1.2" fill="url(#d8h-bars)" />
    </svg>
  );
}

/** small 3D photo frame with a tiny landscape (peeks above the gallery tile) */
function MiniFrame({ rotate, className, style }: { rotate: number; className?: string; style?: CSSProperties }) {
  return (
    <span
      className={`block rounded-[7px] p-[3px] ${className ?? ""}`}
      style={{
        width: 46, height: 36,
        background: "linear-gradient(160deg,#ffffff,#EDE9FE)",
        border: "2px solid #6D28D9",
        boxShadow: "0 6px 14px rgba(23,17,82,0.5)",
        transform: `rotate(${rotate}deg)`,
        ...style,
      }}
      aria-hidden
    >
      <svg viewBox="0 0 48 34" className="block h-full w-full rounded-[4px]">
        <rect width="48" height="34" fill="#FEF3C7" />
        <circle cx="12" cy="11" r="5" fill="#F59E0B" />
        <path d="M0 34 L14 15 L27 34 Z" fill="#7C3AED" />
        <path d="M18 34 L34 13 L48 34 Z" fill="#34D399" />
      </svg>
    </span>
  );
}

/* ============================================================
   QUICK SEARCH — defensive over /api/search (supports both
   { groups: [{ label, results }] } and { results: [...] })
   ============================================================ */

type SearchHit = { kind: string; title: string; subtitle: string };

function toHit(h: unknown): SearchHit | null {
  if (!h || typeof h !== "object") return null;
  const o = h as Record<string, unknown>;
  const title = typeof o.title === "string" ? o.title : typeof o.name === "string" ? o.name : "";
  if (!title) return null;
  const kind =
    typeof o.kind === "string" ? o.kind :
    typeof o.type === "string" ? o.type :
    typeof o.module === "string" ? o.module : "";
  const subtitle =
    typeof o.subtitle === "string" ? o.subtitle :
    typeof o.sub === "string" ? o.sub : "";
  return { kind, title, subtitle };
}

function normalizeSearch(raw: unknown): { label: string; hits: SearchHit[] }[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  if (Array.isArray(obj.groups)) {
    const out: { label: string; hits: SearchHit[] }[] = [];
    for (const g of obj.groups) {
      if (!g || typeof g !== "object") continue;
      const go = g as Record<string, unknown>;
      const label = typeof go.label === "string" ? go.label : typeof go.key === "string" ? go.key : "Results";
      const hits = (Array.isArray(go.results) ? go.results : []).map(toHit).filter((h): h is SearchHit => h !== null);
      if (hits.length) out.push({ label, hits });
    }
    return out;
  }
  if (Array.isArray(obj.results)) {
    const hits = obj.results.map(toHit).filter((h): h is SearchHit => h !== null);
    return hits.length ? [{ label: "Results", hits }] : [];
  }
  return [];
}

function hitIcon(kind: string): LucideIcon {
  const k = kind.toUpperCase();
  if (k.includes("STUDENT") || k.includes("SECTION") || k.includes("CHILD")) return Users;
  if (k.includes("TEACHER")) return GraduationCap;
  if (k.includes("NEWS")) return Newspaper;
  if (k.includes("GALLERY") || k.includes("IMAGE")) return Images;
  if (k.includes("ANNOUNCE") || k.includes("EVENT") || k.includes("NOTICE")) return Megaphone;
  if (k.includes("SUBJECT") || k.includes("BOOK")) return BookOpen;
  if (k.includes("TIME") || k.includes("CLASS")) return CalendarClock;
  return Search;
}

function hitView(kind: string): D8SchoolView | null {
  const k = kind.toUpperCase();
  if (k.includes("STUDENT") || k.includes("SECTION") || k.includes("CHILD")) return "students";
  if (k.includes("TEACHER")) return "teachers";
  if (k.includes("NEWS") || k.includes("ANNOUNCE") || k.includes("EVENT") || k.includes("NOTICE")) return "news";
  if (k.includes("GALLERY") || k.includes("IMAGE")) return "gallery";
  if (k.includes("SUBJECT") || k.includes("TIME") || k.includes("CLASS")) return "timetable";
  return null;
}

function QuickSearch({ open, theme, onClose }: { open: boolean; theme: "dark" | "light"; onClose: () => void }) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 240);
  const inputRef = useRef<HTMLInputElement>(null);

  const query = useQuery<unknown>({
    queryKey: ["d8", "search", dq],
    queryFn: () => api(`/api/search?q=${encodeURIComponent(dq)}`),
    enabled: open && dq.length >= 2,
    staleTime: 30_000,
    retry: 1,
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(t); };
  }, [open, onClose]);

  if (!open) return null;

  const dark = theme === "dark";
  const groups = normalizeSearch(query.data);
  const edge = dark ? "rgba(255,255,255,0.08)" : "#eef1f8";

  return (
    <div
      className="fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      style={{
        background: "rgba(4,4,10,0.6)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        animation: "d8h-fade 180ms ease both",
      }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="d8-enter mx-auto mt-[74px] w-[min(440px,calc(100vw-32px))] overflow-hidden rounded-[22px]"
        style={{
          background: dark ? "linear-gradient(170deg,#171226,#0e0a18)" : "#ffffff",
          border: `1px solid ${dark ? "rgba(255,255,255,0.12)" : "#e2e8f0"}`,
          boxShadow: dark ? "0 30px 70px rgba(0,0,0,0.7)" : "0 24px 60px rgba(15,23,42,0.2)",
          color: dark ? "#fff" : "#0f172a",
        }}
      >
        {/* input row */}
        <div className="flex items-center gap-2.5 px-4 py-3.5" style={{ borderBottom: `1px solid ${edge}` }}>
          <Search size={17} strokeWidth={2.3} className="shrink-0 opacity-55" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search students, teachers, news…"
            aria-label="Search everything"
            className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold outline-none"
            style={{ color: "inherit" }}
          />
          <button type="button" onClick={onClose} aria-label="Close search" className="d8-hbtn shrink-0" style={{ width: 32, height: 32 }}>
            <X size={14} strokeWidth={2.5} />
          </button>
        </div>

        {/* results */}
        <div className="d8-scroll max-h-[min(340px,calc(100dvh-220px))] overflow-y-auto p-2">
          {q.trim().length < 2 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <Search size={22} className="opacity-30" />
              <p className="text-[12.5px] font-bold opacity-60">Type at least 2 characters to search</p>
              <p className="text-[11px] font-semibold opacity-40">Students · Teachers · News · Gallery · Timetable</p>
            </div>
          ) : query.isFetching ? (
            [1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-2.5 px-2 py-2.5">
                <Skel className="h-8 w-8 rounded-full" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skel className="h-[11px] w-2/3" />
                  <Skel className="h-[9px] w-2/5" />
                </span>
              </div>
            ))
          ) : query.isError ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <Search size={22} className="opacity-30" />
              <p className="text-[12.5px] font-bold opacity-60">Search is unavailable right now.</p>
            </div>
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <Search size={22} className="opacity-30" />
              <p className="text-[12.5px] font-bold opacity-60">No matches for “{q.trim()}”</p>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.label} className="mb-1">
                <p className="d8-label px-2 py-1.5 opacity-50">{g.label}</p>
                {g.hits.map((h, i) => {
                  const Icon = hitIcon(h.kind);
                  return (
                    <button
                      key={`${h.title}-${i}`}
                      type="button"
                      className={`flex w-full items-center gap-2.5 rounded-[14px] px-2 py-2.5 text-left transition ${dark ? "hover:bg-white/10" : "hover:bg-black/5"}`}
                      onClick={() => {
                        const v = hitView(h.kind);
                        if (v) useD8Nav.getState().openSchool(v);
                        onClose();
                      }}
                    >
                      <span className="d8-hbtn shrink-0" style={{ width: 32, height: 32 }} aria-hidden>
                        <Icon size={14} strokeWidth={2.2} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold">{h.title}</span>
                        {h.subtitle && <span className="block truncate text-[11px] font-semibold opacity-60">{h.subtitle}</span>}
                      </span>
                      <ChevronRight size={13} strokeWidth={2.4} className="shrink-0 opacity-35" />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   THE HOME SCREEN
   ============================================================ */

export function D8Home({ user, yearLabel, unreadNotifications }: {
  user: SessionUser; yearLabel?: string; unreadNotifications: number;
}) {
  const { theme, toggle } = useScreenTheme("home", "dark");
  const [tf, setTf] = useState(1); /* 0 This Week · 1 This Month · 2 This Term */
  const [searchOpen, setSearchOpen] = useState(false);

  const { data, isLoading } = useQuery<HomePayload>({
    queryKey: ["d8", "/api/dm5/home"],
    queryFn: () => api<HomePayload>("/api/dm5/home"),
    staleTime: 60_000,
    retry: 1,
  });

  /* greeting — hydration-safe: SSR renders "Good morning", the client
     resolves the real hour right after mount (no setState in effect) */
  const greet = useSyncExternalStore(
    greetSubscribe,
    () => {
      const h = new Date().getHours();
      return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    },
    () => "Good morning",
  );

  /* full director name — big, bold, never truncated (user-visible in hero) */
  const fullName = useMemo(() => {
    const clean = personName(user.displayName || "");
    return clean || "Director";
  }, [user.displayName]);

  /* live values with legacy baselines */
  const studentsN = data?.counts?.students ?? BASE.students;
  const teachersN = data?.counts?.teachers ?? BASE.teachers;
  const perf = data?.schoolAvg != null ? `${Math.round(data.schoolAvg)}%` : BASE.performance;

  const top1 = data?.ranking?.[0];
  const topName = top1?.name ? personName(top1.name) : BASE.topName;
  const topAvg = top1?.avg != null ? `${Math.round(top1.avg)}%` : BASE.topAvg;
  const topSection = top1?.sectionLabel || BASE.topSection;

  /* grade-avg sparkline — timeframe-aware, always ≥2 points */
  const spark = useMemo(() => {
    const src = (data?.gradeAvgs ?? [])
      .filter((g) => g && typeof g.avg === "number")
      .sort((a, b) => a.level - b.level)
      .slice(0, 8);
    const withAll = tf === 2 && data?.schoolAvg != null;
    if (src.length >= 2) {
      return {
        pts: [...src.map((g) => g.avg as number), ...(withAll ? [data!.schoolAvg as number] : [])],
        labels: [...src.map((g) => `G${g.level}`), ...(withAll ? ["All"] : [])],
      };
    }
    return {
      pts: withAll ? [...FALLBACK_SPARK, data!.schoolAvg as number] : [...FALLBACK_SPARK],
      labels: ["G9", "G10", "G11", "G12", ...(withAll ? ["All"] : [])],
    };
  }, [data, tf]);

  const tt = data?.timetable ?? null;

  const analysisTiles = [
    { key: "students", cls: "d8-tile-violet", icon: Users, value: String(studentsN), label: "Total Students" },
    { key: "teachers", cls: "d8-tile-amber", icon: User, value: String(teachersN), label: "Teachers" },
    { key: "attendance", cls: "d8-tile-cobalt", icon: GraduationCap, value: BASE.attendance, label: "Attendance" },
    { key: "performance", cls: "d8-tile-magenta", icon: Star, value: perf, label: "Performance" },
  ];
  const emphasized = EMPHASIS[tf];

  /* theme-aware ambience */
  const metricShadow = (violet: boolean) =>
    theme === "dark"
      ? `inset 0 1.5px 0 rgba(255,255,255,0.32), inset 0 -10px 22px rgba(10,3,28,0.42), 0 20px 40px -12px ${violet ? "rgba(124,58,237,0.45)" : "rgba(217,119,6,0.45)"}`
      : `inset 0 1.5px 0 rgba(255,255,255,0.4), 0 14px 30px -10px ${violet ? "rgba(76,29,149,0.09)" : "rgba(217,119,6,0.11)"}`;
  const shortcutShadow = (rose: boolean) =>
    theme === "dark"
      ? `inset 0 1.5px 0 rgba(255,255,255,0.3), 0 16px 32px -12px ${rose ? "rgba(190,24,93,0.5)" : "rgba(30,58,138,0.5)"}`
      : `inset 0 1px 0 #ffffff, 0 10px 24px rgba(15,23,42,0.06), 0 12px 28px -10px ${rose ? "rgba(131,24,67,0.1)" : "rgba(30,58,138,0.1)"}`;
  const rankShadow = theme === "dark"
    ? "inset 0 1.5px 0 rgba(255,231,163,0.16), 0 20px 42px -12px rgba(0,0,0,0.8), 0 0 28px -8px rgba(245,158,11,0.28)"
    : "inset 0 1.5px 0 rgba(255,231,163,0.22), 0 16px 34px -12px rgba(15,23,42,0.38), 0 0 26px -8px rgba(245,158,11,0.3)";

  const chev = (
    <span className="d8-yc-glass-btn shrink-0" style={{ width: 30, height: 30 }} aria-hidden>
      <ChevronRight size={14} strokeWidth={2.6} className="transition-transform group-hover:translate-x-0.5" />
    </span>
  );

  return (
    <div
      className="d8-home d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]"
      data-t={theme}
      style={theme === "light"
        ? ({ "--head-bg": "rgba(247,248,252,0.84)", "--head-edge": "rgba(15,23,42,0.08)" } as CSSProperties)
        : undefined}
    >
      <style>{`
        @keyframes d8h-wave { 0%, 55%, 100% { transform: rotate(-8deg); } 18%, 36% { transform: rotate(14deg); } }
        .d8h-wave { animation: d8h-wave 2.4s ease-in-out infinite; }
        @keyframes d8h-pop { 0% { transform: scale(0.82); } 55% { transform: scale(1.07); } 100% { transform: scale(1); } }
        .d8h-pop { animation: d8h-pop 280ms cubic-bezier(0.22,1,0.36,1) both; }
        @keyframes d8h-fade { from { opacity: 0; } to { opacity: 1; } }
      `}</style>

      <div className="d8-home-glow" aria-hidden />

      <div className="relative z-[1]">
        {/* ---------------- header ---------------- */}
        <D8Header
          title={<span style={{ fontWeight: 700 }}>Home</span>}
          subtitle={yearLabel}
          titleSize="21px"
          theme={theme}
          onToggleTheme={toggle}
          unreadNotifications={unreadNotifications}
          right={
            <button type="button" className="d8-hbtn" onClick={() => setSearchOpen(true)} aria-label="Global search">
              <Search size={17} strokeWidth={2.2} />
            </button>
          }
        />

        <div className="d8-stag mx-auto flex w-full flex-col gap-4 px-4 pb-8 pt-3.5">

          {/* ============ hero welcome banner ============ */}
          <section
            className="d8-hero-banner relative flex w-full items-center justify-between gap-3 overflow-hidden px-5 py-4"
            style={{
              minHeight: 170,
              /* light mode keeps the violet canvas but softens the outer glow */
              ...(theme === "light"
                ? { boxShadow: "inset 0 1.5px 0 rgba(255,255,255,0.3), inset 0 -10px 22px rgba(30,7,64,0.45), 0 16px 34px -12px rgba(109,40,217,0.38)" }
                : {}),
            }}
          >
            <HeroWave />
            <span className="d8-dots" style={{ top: 12, left: 152, width: 108, height: 64, opacity: 0.75 }} aria-hidden />
            <Star4 size={15} color="#FDE68A" className="absolute" style={{ top: 16, right: 132 }} />
            <Star4 size={10} color="#FFFFFF" className="absolute" style={{ top: 38, right: 152 }} />
            <Star4 size={12} color="#FDE68A" className="absolute" style={{ bottom: 58, left: 36 }} />
            <Star4 size={8} color="#FFFFFF" className="absolute" style={{ bottom: 30, left: 118 }} />
            <Star4 size={9} color="#FDE68A" className="absolute" style={{ bottom: 72, right: 160 }} />

            <div className="relative z-[2] flex min-w-0 flex-col gap-1">
              <span className="text-[14.5px] font-semibold tracking-wide" style={{ color: "rgba(255,255,255,0.94)", textShadow: "0 1px 2px rgba(41,12,71,0.55)" }}>
                {greet},
              </span>
              <span className="flex min-w-0 items-end gap-2.5">
                <span className="relative min-w-0">
                  <span
                    className="d8-hero-name block"
                    title={fullName}
                    style={{ fontSize: "clamp(1.5rem, 7.4vw, 2.05rem)", lineHeight: 1.08, textWrap: "balance" } as CSSProperties}
                  >
                    {fullName}
                  </span>
                  {/* golden underline flourish — emphasizes the full name */}
                  <svg className="mt-[4px] block" width="128" height="7" viewBox="0 0 128 7" fill="none" aria-hidden>
                    <defs>
                      <linearGradient id="d8h-name-ink" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#FFE9AF" stopOpacity="0.95" />
                        <stop offset="55%" stopColor="#FBBF24" stopOpacity="0.85" />
                        <stop offset="100%" stopColor="#D97706" stopOpacity="0.1" />
                      </linearGradient>
                    </defs>
                    <path d="M2 5 C34 1.2 70 1 96 2.6 C110 3.6 120 3.4 126 2" stroke="url(#d8h-name-ink)" strokeWidth="2.6" strokeLinecap="round" fill="none" />
                  </svg>
                </span>
                <HandWave />
              </span>
              <p className="text-[13px] font-semibold" style={{ color: "#FFFFFF", opacity: 0.96, textShadow: "0 1px 2px rgba(41,12,71,0.45)" }}>
                Keep going, you&apos;re doing great!
              </p>
            </div>
            <span className="relative z-[2] shrink-0 self-end pb-1">
              <BooksCap />
            </span>
          </section>

          {/* ============ primary metrics row ============ */}
          <div className="grid grid-cols-2 gap-3">
            {/* Students — violet-indigo → electric purple */}
            <button
              type="button"
              onClick={() => useD8Nav.getState().openSchool("students")}
              aria-label={`Students — ${studentsN} enrolled`}
              className="d8-hcard d8-press group relative flex min-h-[146px] flex-col items-start justify-between p-4 text-left"
              style={
                theme === "dark"
                  ? { background: VIOLET_GRAD, color: "#fff", boxShadow: metricShadow(true) }
                  : {
                      background: "linear-gradient(168deg,#ffffff 0%,#fbfbff 62%,#f4f1fd 100%)",
                      color: "#0F172A",
                      border: "1px solid #E2E8F0",
                      boxShadow: metricShadow(true),
                    }
              }
            >
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 200 146" preserveAspectRatio="none" aria-hidden style={theme === "dark" ? { opacity: 0.25 } : { opacity: 1 }}>
                {theme === "dark"
                  ? <path d="M0 146 L200 146 L200 78 C168 96 132 102 92 120 C60 134 26 140 0 146 Z" fill="#0B021C" />
                  : <path d="M0 146 L200 146 L200 92 C160 104 128 108 90 118 C58 126 26 134 0 146 Z" fill="url(#d8h-lmv)" />}
                {theme === "light" && (
                  <defs>
                    <linearGradient id="d8h-lmv" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#A855F7" stopOpacity="0.16" />
                    </linearGradient>
                  </defs>
                )}
              </svg>
              <StudentsSil />
              <span className="relative z-[2]">
                <Gel size={44} color="#8B5CF6" color2="#4C1D95" glow="rgba(146,88,242,0.7)">
                  <Users size={20} strokeWidth={2.2} />
                </Gel>
              </span>
              <span className="relative z-[2] flex flex-col gap-0.5">
                <span className="d8-data" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1 }}>{studentsN}</span>
                <span style={{ fontSize: 14, fontWeight: 500, color: theme === "dark" ? "rgba(255,255,255,0.92)" : "#334155" }}>Students</span>
              </span>
              <span className="d8-yc-glass-btn absolute bottom-3 right-3 z-[2]" aria-hidden>
                <ChevronRight size={15} strokeWidth={2.6} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            {/* Teachers — burnt-amber → tangerine-gold */}
            <button
              type="button"
              onClick={() => useD8Nav.getState().openSchool("teachers")}
              aria-label={`Teachers — ${teachersN} faculty`}
              className="d8-hcard d8-press group relative flex min-h-[146px] flex-col items-start justify-between p-4 text-left"
              style={
                theme === "dark"
                  ? { background: AMBER_GRAD, color: "#fff", boxShadow: metricShadow(false) }
                  : {
                      background: "linear-gradient(168deg,#ffffff 0%,#fffdf8 62%,#fdf4e3 100%)",
                      color: "#0F172A",
                      border: "1px solid #E2E8F0",
                      boxShadow: metricShadow(false),
                    }
              }
            >
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 200 146" preserveAspectRatio="none" aria-hidden style={theme === "dark" ? { opacity: 0.25 } : { opacity: 1 }}>
                {theme === "dark"
                  ? <path d="M0 146 L200 146 L200 78 C168 96 132 102 92 120 C60 134 26 140 0 146 Z" fill="#431407" />
                  : <path d="M0 146 L200 146 L200 92 C160 104 128 108 90 118 C58 126 26 134 0 146 Z" fill="url(#d8h-lma)" />}
                {theme === "light" && (
                  <defs>
                    <linearGradient id="d8h-lma" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#D97706" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.16" />
                    </linearGradient>
                  </defs>
                )}
              </svg>
              <TeacherSil />
              <span className="relative z-[2]">
                <Gel size={44} color="#F59E0B" color2="#92400E" glow="rgba(245,158,11,0.65)">
                  <Presentation size={20} strokeWidth={2.2} />
                </Gel>
              </span>
              <span className="relative z-[2] flex flex-col gap-0.5">
                <span className="d8-data" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1 }}>{teachersN}</span>
                <span style={{ fontSize: 14, fontWeight: 500, color: theme === "dark" ? "rgba(255,255,255,0.92)" : "#334155" }}>Teachers</span>
              </span>
              <span className="d8-yc-glass-btn absolute bottom-3 right-3 z-[2]" aria-hidden>
                <ChevronRight size={15} strokeWidth={2.6} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          </div>

          {/* ============ content shortcut row ============ */}
          <div className="mt-1 grid grid-cols-2 gap-3">
            {/* News — crimson-magenta → rose */}
            <button
              type="button"
              onClick={() => useD8Nav.getState().openSchool("news")}
              aria-label="School news and latest updates"
              className="d8-press group relative flex min-h-[92px] w-full items-center gap-2.5 overflow-hidden rounded-[22px] pl-4 pr-3 pt-3.5 pb-3.5 text-left"
              style={
                theme === "dark"
                  ? {
                      background: "linear-gradient(150deg,#831843,#BE185D 52%,#E11D48)",
                      color: "#fff",
                      border: "1px solid rgba(255,255,255,0.16)",
                      boxShadow: shortcutShadow(true),
                    }
                  : {
                      background: "linear-gradient(168deg,#ffffff,#fffcfd)",
                      color: "#0F172A",
                      border: "1px solid #E2E8F0",
                      boxShadow: shortcutShadow(true),
                    }
              }
            >
              {theme === "light" && (
                <span aria-hidden className="absolute inset-y-0 left-0 w-[7px]" style={{ background: "linear-gradient(180deg,#E11D48,#BE185D)" }} />
              )}
              {theme === "dark" && <NewsWatermark />}
              <Gel size={36} color="#E11D48" color2="#881337" glow="rgba(225,29,72,0.6)" className="relative z-[2] shrink-0">
                <Newspaper size={18} strokeWidth={2.2} />
              </Gel>
              <span className="relative z-[2] flex min-w-0 flex-1 flex-col">
                <span className="d8-display" style={{ fontSize: 18, fontWeight: 700 }}>News</span>
                <span className="text-[11.5px] font-semibold leading-tight" style={{ color: theme === "dark" ? "rgba(255,255,255,0.95)" : "#334155" }}>Latest Updates</span>
              </span>
              <span className="relative z-[2]">{chev}</span>
            </button>

            {/* Gallery — cobalt → violet-indigo, photo frames peek above the edge */}
            <button
              type="button"
              onClick={() => useD8Nav.getState().openSchool("gallery")}
              aria-label="Gallery — our moments"
              className="d8-press group relative flex min-h-[92px] w-full items-center gap-2.5 rounded-[22px] pl-4 pr-3 pt-3.5 pb-3.5 text-left"
              style={
                theme === "dark"
                  ? {
                      background: "linear-gradient(150deg,#1E3A8A,#2563EB 52%,#6D28D9)",
                      color: "#fff",
                      border: "1px solid rgba(255,255,255,0.16)",
                      boxShadow: shortcutShadow(false),
                      overflow: "visible",
                    }
                  : {
                      background: "linear-gradient(168deg,#ffffff,#fbfcff)",
                      color: "#0F172A",
                      border: "1px solid #E2E8F0",
                      boxShadow: shortcutShadow(false),
                      overflow: "visible",
                    }
              }
            >
              {theme === "light" && (
                <span aria-hidden className="absolute inset-y-0 left-0 w-[7px]" style={{ background: "linear-gradient(180deg,#2563EB,#6D28D9)", borderRadius: "22px 0 0 22px" }} />
              )}
              {theme === "dark" && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(90% 120% at 88% -10%, rgba(96,165,250,0.3), transparent 55%)", borderRadius: 22 }} />}
              {/* photo frames peek above the edge — small, tidy, no collisions */}
              <span className="pointer-events-none absolute right-3.5 top-0 z-[1] flex items-start" style={{ transform: "translateY(-12px)" }} aria-hidden>
                <MiniFrame rotate={8} style={{ position: "absolute", right: 30, top: 2 }} />
                <MiniFrame rotate={-6} />
              </span>
              <Gel size={36} color="#2563EB" color2="#1E3A8A" glow="rgba(37,99,235,0.6)" className="relative z-[2] shrink-0">
                <Images size={18} strokeWidth={2.2} />
              </Gel>
              <span className="relative z-[2] flex min-w-0 flex-1 flex-col">
                <span className="d8-display" style={{ fontSize: 18, fontWeight: 700 }}>Gallery</span>
                <span className="text-[11.5px] font-semibold leading-tight" style={{ color: theme === "dark" ? "rgba(255,255,255,0.95)" : "#334155" }}>Our Moments</span>
              </span>
              <span className="relative z-[2]">{chev}</span>
            </button>
          </div>

          {/* ============ rankings spotlight ============ */}
          <button
            type="button"
            onClick={() => useD8Nav.getState().openSchool("rankings")}
            aria-label="Rankings — top performers"
            className="d8-press group relative flex min-h-[112px] w-full items-center gap-3.5 overflow-hidden rounded-[24px] px-4 py-3 text-left"
            style={
              theme === "dark"
                ? {
                    color: "#fff",
                    background:
                      "radial-gradient(120% 150% at 82% 96%, rgba(245,158,11,0.16), transparent 50%), linear-gradient(160deg,#1A130C,#0D0A09 70%)",
                    border: "1px solid rgba(245,158,11,0.22)",
                    boxShadow: rankShadow,
                  }
                : {
                    color: "#291806",
                    background: "linear-gradient(160deg,#FFFBEB,#FEF3C7 68%,#FDE68A)",
                    border: "1px solid rgba(217,119,6,0.35)",
                    boxShadow: "inset 0 1.5px 0 rgba(255,255,255,0.7), 0 16px 34px -12px rgba(217,119,6,0.2)",
                  }
            }
          >
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 340 112" preserveAspectRatio="none" fill="none" aria-hidden>
              <path d="M0 112 L340 112 L340 80 C292 88 254 84 216 94 C168 106 108 108 64 112 Z" fill="#92400E" opacity="0.3" />
              <path d="M0 112 L340 112 L340 58 C298 68 260 64 220 76 C176 89 118 94 72 103 C44 108 20 110 0 112 Z" fill="#F5C451" opacity="0.32" />
              <path d="M0 112 L340 112 L340 40 C290 52 252 48 210 62 C160 78 100 84 56 96 C32 102 12 106 0 112 Z" fill="#F5C451" opacity="0.12" />
            </svg>
            <span className="absolute left-4 top-0 h-[1.5px] w-[46%] rounded-full" style={{ background: "linear-gradient(90deg, rgba(255,231,163,0.7), rgba(255,231,163,0))" }} aria-hidden />
            <span className="relative z-[2] shrink-0" style={{ transform: "scale(0.9)" }}><TrophyLaurel /></span>
            <span className="relative z-[2] flex min-w-0 flex-1 flex-col items-start gap-1.5">
              <span className="d8-display text-[20px]" style={{ color: theme === "dark" ? undefined : "#291806" }}>Rankings</span>
              <span className="flex w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="d8-data shrink-0 text-[13px] font-extrabold" style={{ color: theme === "dark" ? "#FBBF24" : "#B45309" }}>#1</span>
                <span className="min-w-0 text-[13px] font-bold leading-tight" style={{ overflowWrap: "anywhere", color: theme === "dark" ? "#fff" : "#431407" }}>{topName}</span>
                <span
                  className="d8-data shrink-0 rounded-full px-2 py-[2.5px] text-[11px] font-extrabold text-white"
                  style={{ background: theme === "dark" ? "linear-gradient(120deg,#4C1D95,#7C3AED)" : "linear-gradient(120deg,#B45309,#D97706)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)" }}
                >
                  {topAvg}
                </span>
                <span className="d8-data shrink-0 rounded-full px-2 py-[2px] text-[11px] font-extrabold" style={theme === "dark" ? { border: "1px solid rgba(255,255,255,0.26)", background: "rgba(255,255,255,0.08)", color: "#FFFFFF" } : { background: "rgba(180,83,9,0.12)", color: "#92400E" }}>{topSection}</span>
              </span>
            </span>
            <span className="relative z-[2]">{chev}</span>
          </button>

          {/* ============ school analysis module ============ */}
          <section
            className="d8-hcard"
            style={theme === "dark"
              ? { boxShadow: "inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -2px 6px rgba(0,0,0,0.55), 0 18px 38px rgba(0,0,0,0.78), 0 0 24px -6px rgba(124,58,237,0.3)" }
              : undefined}
          >
            <div className="flex flex-col gap-3 p-4">
              {/* header row */}
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <BarIcon3 />
                  <h2 className="d8-display truncate text-[16px]" style={{ fontWeight: 700 }}>School Analysis</h2>
                </span>
                <button
                  type="button"
                  onClick={() => setTf((t) => (t + 1) % 3)}
                  aria-label={`Timeframe — currently ${TFS[tf]}`}
                  className="flex shrink-0 items-center rounded-full px-3 py-1.5 text-[12px] font-bold transition-transform active:scale-95"
                  style={theme === "dark"
                    ? { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "var(--ink)" }
                    : { background: "rgba(24,20,31,0.05)", border: "1px solid rgba(24,20,31,0.16)", color: "var(--ink)" }}
                >
                  <span key={tf} className="d8h-pop">
                    {TFS[tf]}
                    <ChevronDown size={12} strokeWidth={2.6} className="ml-1 inline" />
                  </span>
                </button>
              </div>

              {/* 4-column tile grid */}
              <div className="grid grid-cols-4 gap-2">
                {analysisTiles.map((t) => {
                  const on = t.key === emphasized;
                  return (
                    <div
                      key={t.key}
                      className={`${t.cls} relative flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden rounded-[16px] p-2 text-white transition-transform`}
                      style={on ? { transform: "translateY(-2px)" } : undefined}
                    >
                      {on && (
                        <span
                          className="pointer-events-none absolute inset-0 rounded-[16px]"
                          style={{ boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.8), 0 0 16px rgba(255,255,255,0.18)" }}
                          aria-hidden
                        />
                      )}
                      <t.icon size={13} strokeWidth={2.3} style={{ opacity: 0.9 }} />
                      <span className="d8-data text-[18px] font-extrabold leading-none">{t.value}</span>
                      <span className="text-center text-[9px] font-semibold leading-[1.2] opacity-90">{t.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* trend sparkline */}
              <div key={`sp-${tf}`} className="d8-enter flex flex-col gap-1">
                <TrendSparkline
                  points={spark.pts}
                  height={tf === 0 ? 54 : tf === 1 ? 58 : 62}
                  markers={tf === 0 ? 3 : 4}
                />
                <div className="flex items-center justify-between px-0.5" aria-hidden>
                  {spark.labels.map((l) => (
                    <span key={l} className="text-[8.5px] font-extrabold uppercase tracking-wide opacity-55">{l}</span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ============ today strip ============ */}
          <button
            type="button"
            onClick={() => useD8Nav.getState().openSchool("timetable")}
            aria-label="Today's timetable"
            className="d8-hcard d8-press flex min-h-[48px] w-full items-center gap-2.5 px-4 py-2.5 text-left"
            style={{ borderRadius: 18 }}
          >
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full"
              style={{ background: "rgba(124,58,237,0.16)", color: theme === "dark" ? "#C4B5FD" : "#6D28D9" }}
              aria-hidden
            >
              <CalendarClock size={15} strokeWidth={2.3} />
            </span>
            {isLoading ? (
              <Skel className="h-[13px] w-[190px]" />
            ) : (
              <span className="text-[13px] font-bold leading-tight">
                {tt ? (
                  <>
                    {tt.dayLabel}
                    <span className="opacity-40"> · </span>
                    {tt.periods?.length ?? 0} period{(tt.periods?.length ?? 0) === 1 ? "" : "s"}
                    {tt.nowPeriod != null && (
                      <>
                        <span className="opacity-40"> · </span>
                        <span style={{ color: "#F59E0B" }}>now P{tt.nowPeriod + 1}</span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {data?.year?.termLabel || yearLabel || "Today"}
                    <span className="opacity-40"> · </span>
                    No periods scheduled
                  </>
                )}
              </span>
            )}
            <ChevronRight size={16} strokeWidth={2.4} className="ml-auto shrink-0 opacity-40" />
          </button>
        </div>
      </div>

      <QuickSearch open={searchOpen} theme={theme} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
