"use client";
import "./students.css";
import {
  useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, CalendarCheck, CalendarDays, Check, ChevronDown, ChevronRight,
  Copy, FileText, GraduationCap, KeyRound, Mail, Phone, Plus, ShieldAlert,
  SlidersHorizontal, UserPlus, Users, X, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  Avatar, Chip, D8Header, D8Popup, DonutGauge, EmptyState, FieldRow, Gel, KeyBtn,
  SearchStadium, Skel, Star4, ValueRow, copyText, personName, useScreenTheme, type ThemeT,
} from "./kit";

/* ============================================================
   STUDENTS — the 4-level drill-down walk (spec 5):
   L1 academic-year spine → L2 grade capsules → L3 claymorphic
   section cards → L4 roll-locked roster → the green double-
   border dossier popup. One theme for the whole flow (default
   LIGHT), persisted per screen. Every mutation is real and
   audited through the backend.
   ============================================================ */

/* ---------------- data contracts ---------------- */
type YearRow = {
  id: string; name: string; isCurrent: boolean; archived: boolean;
  counts: { enrollments: number; terms: number; assignments: number; conduct: number };
};
type SectionRow = {
  id: string; name: string; gradeId: string; label: string;
  room: string | null; classTeacher: string | null; students: number;
};
type GradeRow = {
  id: string; level: number; name: string; stream: string;
  sections: SectionRow[]; students: number;
};
type StudentRow = {
  id: string; fullName: string; sex: string; status: string;
  avatarColor: string | null; email: string | null; sectionId: string; sectionLabel: string;
  gradeLevel: number; rollNumber: number; guardianPhone: string | null;
  guardianName: string | null; createdAt: string;
};
type RosterPayload = {
  yearId: string; years: { id: string; name: string; isCurrent: boolean }[];
  grades: GradeRow[]; students: StudentRow[]; total: number;
};
type HomePayload = {
  gradeAvgs: { gradeId: string; level: number; avg: number | null; students: number }[];
  schoolAvg: number | null;
};
type DetailPayload = {
  student: {
    id: string; fullName: string; sex: string; dob: string | null; phone: string | null;
    emergencyContact: string | null; status: string; userId: string | null; email: string | null;
    avatarColor: string | null; accessCode: string | null; guardianName: string | null;
    guardianPhone: string | null; address: string | null; emails: string[]; phones: string[];
    createdAt: string; guardians: { name: string; email: string | null; relation: string }[];
  };
  enrollment: {
    yearId: string; sectionId: string; sectionLabel: string; gradeLevel: number;
    stream: string; rollNumber: number; room: string | null; classTeacher: string | null;
  };
  academics: {
    overall: number | null; band: string | null; resultCount: number;
    subjects: { subjectId: string; subjectName: string; subjectCode: string; color: string; teacherName: string | null; avg: number | null }[];
    previous: { yearId: string; overall: number | null; subjectCount: number } | null;
    history: { yearId: string; sectionLabel: string; overall: number | null }[];
  };
  attendance: { present: number; absent: number; late: number; excused: number; total: number; rate: number | null };
  conduct: {
    score: number; band: { label: string; tone: string } | null; active: number; voided: number;
    records: { id: string; date: string; severity: string; severityLabel: string; reason: string; recordedBy: string }[];
  };
  media: {
    documents: { id: string; title: string; type: string; url: string }[];
    achievements: { id: string; title: string; tier: string; date: string }[];
  };
  years: { yearId: string; name: string; sectionLabel: string; rollNumber: number; isCurrent: boolean }[];
};

/* ---------------- helpers ---------------- */

/** "2026/27" → "2019 E.C." (Ethiopian calendar = start year − 7) */
function ecOf(yearId: string | null | undefined): string {
  const m = /^(\d{4})\//.exec(yearId ?? "");
  if (!m) return "—";
  return `${Number(m[1]) - 7} E.C.`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function fmtPct(n: number | null | undefined): string {
  return typeof n === "number" && Number.isFinite(n) ? `${Math.round(n * 10) / 10}%` : "—";
}

function sexLabel(s: string | null | undefined): string {
  if (s === "M") return "Male";
  if (s === "F") return "Female";
  if (s === "O") return "Other";
  return s && s.trim() ? s : "—";
}

/** fallback grade averages (spec) when /api/dm5/home has no result yet */
const AVG_FALLBACK: Record<number, number> = { 9: 76.3, 10: 75.5, 11: 76.2, 12: 76.2 };

/* ---------------- palettes ---------------- */

type YearSkin = {
  node: string;
  dark: { body: string; wave: string; rim: string; shadow: string };
  light: { body: string; wave: string; rim: string; shadow: string; ink: string };
};
const YEAR_SKINS: YearSkin[] = [
  {
    node: "#8B5CF6",
    dark: {
      body: "linear-gradient(168deg,#2E1065,#4C1D95 55%,#6D28D9)",
      wave: "linear-gradient(180deg,#7C3AED,#A855F7)",
      rim: "rgba(196,181,253,0.5)", shadow: "0 16px 34px -8px rgba(124,58,237,0.55)",
    },
    light: {
      body: "linear-gradient(168deg,#F5F0FF,#DDD0FE)",
      wave: "linear-gradient(180deg,#DDD0FE,#C4B5FD)",
      rim: "rgba(139,92,246,0.45)", shadow: "0 14px 30px -10px rgba(139,92,246,0.35)", ink: "#2E1065",
    },
  },
  {
    node: "#F59E0B",
    dark: {
      body: "linear-gradient(168deg,#451A03,#78350F 55%,#B45309)",
      wave: "linear-gradient(180deg,#D97706,#F59E0B)",
      rim: "rgba(253,230,138,0.5)", shadow: "0 16px 34px -8px rgba(217,119,6,0.5)",
    },
    light: {
      body: "linear-gradient(168deg,#FFFBEB,#FDE68A)",
      wave: "linear-gradient(180deg,#FDE68A,#FBBF24)",
      rim: "rgba(217,119,6,0.45)", shadow: "0 14px 30px -10px rgba(217,119,6,0.35)", ink: "#451A03",
    },
  },
  {
    node: "#EC4899",
    dark: {
      body: "linear-gradient(168deg,#500724,#9D174D 55%,#DB2777)",
      wave: "linear-gradient(180deg,#EC4899,#F472B6)",
      rim: "rgba(251,207,232,0.5)", shadow: "0 16px 34px -8px rgba(219,39,119,0.55)",
    },
    light: {
      body: "linear-gradient(168deg,#FFF1F2,#FECDD3)",
      wave: "linear-gradient(180deg,#FECDD3,#FDA4AF)",
      rim: "rgba(219,39,119,0.45)", shadow: "0 14px 30px -10px rgba(219,39,119,0.35)", ink: "#4C0519",
    },
  },
];

type GradeSkin = {
  mc1: string; mc2: string;
  dark: { body: string; rim: string; fill: string; track: string; shadow: string; t1: string; t2: string };
  light: { body: string; rim: string; fill: string; track: string; shadow: string; t1: string; t2: string };
};
const G9: GradeSkin = {
  mc1: "#F59E0B", mc2: "#B45309",
  light: { body: "linear-gradient(168deg,#FFFDF8,#FDF2DC 52%,#F4DCA9)", rim: "#D99B26", fill: "#D98A1C", track: "#EFE0C2", shadow: "rgba(217,155,38,0.22)", t1: "#2B1D07", t2: "#6D4F1D" },
  dark: { body: "linear-gradient(168deg,#221A0E,#3A2C12)", rim: "rgba(217,155,38,0.5)", fill: "#F59E0B", track: "rgba(217,155,38,0.18)", shadow: "rgba(217,155,38,0.32)", t1: "#F7EDD8", t2: "#CBAA76" },
};
const G10: GradeSkin = {
  mc1: "#8B5CF6", mc2: "#6D28D9",
  light: { body: "linear-gradient(168deg,#FFFDFF,#F3ECFF 52%,#DFCEFF)", rim: "#7C3AED", fill: "#7C3AED", track: "#E4D9FA", shadow: "rgba(124,58,237,0.22)", t1: "#221242", t2: "#5A408A" },
  dark: { body: "linear-gradient(168deg,#150F24,#241640)", rim: "rgba(139,92,246,0.5)", fill: "#8B5CF6", track: "rgba(139,92,246,0.2)", shadow: "rgba(124,58,237,0.35)", t1: "#EFE9FD", t2: "#B9A8E8" },
};
const G11: GradeSkin = {
  mc1: "#EC4899", mc2: "#9D174D",
  light: { body: "linear-gradient(168deg,#FFFDFD,#FFEAF2 52%,#F8C4DA)", rim: "#DB2777", fill: "#DB2777", track: "#F7D6E5", shadow: "rgba(219,39,119,0.22)", t1: "#3A0C22", t2: "#872756" },
  dark: { body: "linear-gradient(168deg,#1D0B16,#3A1225)", rim: "rgba(236,72,153,0.5)", fill: "#EC4899", track: "rgba(236,72,153,0.2)", shadow: "rgba(219,39,119,0.35)", t1: "#FBE4F0", t2: "#DCA3C2" },
};
const G12: GradeSkin = {
  mc1: "#10B981", mc2: "#047857",
  light: { body: "linear-gradient(168deg,#FCFFFE,#E6FAF2 52%,#B6ECD5)", rim: "#059669", fill: "#059669", track: "#CFF0E2", shadow: "rgba(5,150,105,0.22)", t1: "#092D21", t2: "#1D684F" },
  dark: { body: "linear-gradient(168deg,#0A1712,#123022)", rim: "rgba(16,185,129,0.5)", fill: "#10B981", track: "rgba(16,185,129,0.2)", shadow: "rgba(5,150,105,0.35)", t1: "#E2F8EE", t2: "#9FCBBA" },
};
const GC: GradeSkin = {
  mc1: "#3B82F6", mc2: "#1D4ED8",
  light: { body: "linear-gradient(168deg,#FDFEFF,#E5EEFF 52%,#C6D8FE)", rim: "#2563EB", fill: "#2563EB", track: "#DBE7FE", shadow: "rgba(37,99,235,0.22)", t1: "#0E1E4A", t2: "#3E548F" },
  dark: { body: "linear-gradient(168deg,#0D1220,#1B2A4A)", rim: "rgba(59,130,246,0.5)", fill: "#3B82F6", track: "rgba(59,130,246,0.2)", shadow: "rgba(37,99,235,0.35)", t1: "#E3ECFE", t2: "#A9C0EA" },
};
const GRADE_SKINS: Record<number, GradeSkin> = { 9: G9, 10: G10, 11: G11, 12: G12 };
const GRADE_CYCLE: GradeSkin[] = [G9, G10, G11, G12, GC];
function gradeSkin(level: number): GradeSkin {
  return GRADE_SKINS[level] ?? GRADE_CYCLE[(level - 1 + GRADE_CYCLE.length * 8) % GRADE_CYCLE.length];
}

type SecSkin = {
  dark: { rim: string; body: string; wave: string; glow: string; wellbg: string; ringgrad: string; chevEdge: string; accent: string };
  light: { rim: string; body: string; wave: string; glow: string; wellbg: string; ringgrad: string; chevEdge: string; accent: string };
};
const SEC_SKINS: SecSkin[] = [
  { /* gold */
    dark: { rim: "linear-gradient(135deg,#FFFBEB,#FBBF24,#B45309)", body: "linear-gradient(160deg,#1B140C,#3A250B)", wave: "linear-gradient(180deg,#F59E0B,#FDE047)", glow: "rgba(245,158,11,0.36)", wellbg: "#17110C", ringgrad: "linear-gradient(135deg,#FDE68A,#F59E0B,#92400E)", chevEdge: "rgba(251,191,36,0.3)", accent: "#FBBF24" },
    light: { rim: "linear-gradient(135deg,#FDE68A,#F59E0B,#D97706)", body: "linear-gradient(160deg,#FFFDF7,#FEF3C7)", wave: "linear-gradient(180deg,#FDE68A,#FBBF24)", glow: "rgba(217,119,6,0.2)", wellbg: "#FFFCF2", ringgrad: "linear-gradient(135deg,#FDE68A,#F59E0B,#B45309)", chevEdge: "rgba(217,119,6,0.28)", accent: "#B45309" },
  },
  { /* violet */
    dark: { rim: "linear-gradient(135deg,#F5D0FE,#A855F7,#6B21A8)", body: "linear-gradient(160deg,#160D24,#3B1764)", wave: "linear-gradient(180deg,#C084FC,#A855F7)", glow: "rgba(168,85,247,0.4)", wellbg: "#120C1E", ringgrad: "linear-gradient(135deg,#E9D5FF,#A855F7,#6B21A8)", chevEdge: "rgba(192,132,252,0.3)", accent: "#C084FC" },
    light: { rim: "linear-gradient(135deg,#E9D5FF,#A855F7,#7C3AED)", body: "linear-gradient(160deg,#FCFCFF,#EDE4FE)", wave: "linear-gradient(180deg,#C4B5FD,#A78BFA)", glow: "rgba(124,58,237,0.18)", wellbg: "#FBF9FF", ringgrad: "linear-gradient(135deg,#DDD6FE,#8B5CF6,#6D28D9)", chevEdge: "rgba(124,58,237,0.25)", accent: "#7C3AED" },
  },
  { /* magenta */
    dark: { rim: "linear-gradient(135deg,#FCE7F3,#EC4899,#9D174D)", body: "linear-gradient(160deg,#1D0B16,#561336)", wave: "linear-gradient(180deg,#F472B6,#EC4899)", glow: "rgba(236,72,153,0.4)", wellbg: "#180A12", ringgrad: "linear-gradient(135deg,#FBCFE8,#EC4899,#9D174D)", chevEdge: "rgba(244,114,182,0.3)", accent: "#F472B6" },
    light: { rim: "linear-gradient(135deg,#FCE7F3,#F472B6,#DB2777)", body: "linear-gradient(160deg,#FFFDFD,#FFE4E6)", wave: "linear-gradient(180deg,#FDA4AF,#FB7185)", glow: "rgba(225,29,72,0.18)", wellbg: "#FFF8F9", ringgrad: "linear-gradient(135deg,#FECDD3,#FB7185,#E11D48)", chevEdge: "rgba(225,29,72,0.25)", accent: "#E11D48" },
  },
  { /* emerald */
    dark: { rim: "linear-gradient(135deg,#FFFFFF,#10B981,#047857)", body: "linear-gradient(160deg,#0A1712,#0E3A26)", wave: "linear-gradient(180deg,#34D399,#10B981)", glow: "rgba(16,185,129,0.38)", wellbg: "#0A1410", ringgrad: "linear-gradient(135deg,#D1FAE5,#10B981,#047857)", chevEdge: "rgba(52,211,153,0.3)", accent: "#34D399" },
    light: { rim: "linear-gradient(135deg,#D1FAE5,#10B981,#047857)", body: "linear-gradient(160deg,#FCFFFD,#D1FAE5)", wave: "linear-gradient(180deg,#6EE7B7,#34D399)", glow: "rgba(4,120,87,0.18)", wellbg: "#F7FFFB", ringgrad: "linear-gradient(135deg,#A7F3D0,#10B981,#047857)", chevEdge: "rgba(5,150,105,0.25)", accent: "#047857" },
  },
  { /* cobalt */
    dark: { rim: "linear-gradient(135deg,#DBEAFE,#3B82F6,#1E3A8A)", body: "linear-gradient(160deg,#0D1220,#1B2A4A)", wave: "linear-gradient(180deg,#60A5FA,#3B82F6)", glow: "rgba(59,130,246,0.38)", wellbg: "#0C1120", ringgrad: "linear-gradient(135deg,#DBEAFE,#3B82F6,#1E3A8A)", chevEdge: "rgba(96,165,250,0.3)", accent: "#60A5FA" },
    light: { rim: "linear-gradient(135deg,#DBEAFE,#3B82F6,#2563EB)", body: "linear-gradient(160deg,#FDFFFF,#DBEAFE)", wave: "linear-gradient(180deg,#93C5FD,#60A5FA)", glow: "rgba(37,99,235,0.18)", wellbg: "#F7FAFF", ringgrad: "linear-gradient(135deg,#BFDBFE,#3B82F6,#1D4ED8)", chevEdge: "rgba(37,99,235,0.25)", accent: "#2563EB" },
  },
];

/* ============================================================
   SMALL SHARED UI (flow-local)
   ============================================================ */

/** the graduation-cap-over-open-book medallion glyph (white strokes) */
function CapBookIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden>
      <path d="M14 3.2 25 8.1 14 13 3 8.1Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M19.6 10.4V15" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M25 8.1V14.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="25" cy="16.7" r="1.35" fill="currentColor" />
      <path d="M3.8 18.4C7.6 16.4 11.4 16.6 14 18.6V24.8C11.4 22.8 7.6 22.6 3.8 24.6Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M24.2 18.4C20.4 16.4 16.6 16.6 14 18.6V24.8C16.6 22.8 20.4 22.6 24.2 24.6Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}

/** filter-capsule pill (renders inside the level token scope) */
function Pill({ children, onClick, open, icon }: {
  children: ReactNode; onClick: () => void; open: boolean; icon?: ReactNode;
}) {
  return (
    <button
      type="button" onClick={onClick} aria-haspopup="menu" aria-expanded={open}
      className="d8-press inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[0.72rem] font-extrabold tracking-[0.02em]"
      style={{
        border: "1px solid var(--pill-edge, rgba(255,255,255,0.14))",
        background: "var(--pill-bg, linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.03)))",
        color: "var(--ink)",
        boxShadow: "inset 0 1px 0 var(--pill-inset, rgba(255,255,255,0.14)), 0 6px 16px var(--pill-shadow, rgba(0,0,0,0.35))",
        backdropFilter: "blur(8px)",
      }}
    >
      {icon}
      {children}
      <ChevronDown size={13} strokeWidth={2.6} className="transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : undefined }} aria-hidden />
    </button>
  );
}

/** themed pill tokens per level scope — set on the level root inline */
function pillVars(theme: ThemeT): CSSProperties {
  return theme === "light"
    ? ({
      "--pill-edge": "rgba(24,20,31,0.13)",
      "--pill-bg": "linear-gradient(180deg,#ffffff,#f7f3ec)",
      "--pill-inset": "#ffffff",
      "--pill-shadow": "rgba(24,20,31,0.09)",
    } as CSSProperties)
    : ({
      "--pill-edge": "rgba(255,255,255,0.14)",
      "--pill-bg": "linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.03))",
      "--pill-inset": "rgba(255,255,255,0.14)",
      "--pill-shadow": "rgba(0,0,0,0.35)",
    } as CSSProperties);
}

/** dropdown panel anchored under a pill (Esc + outside click) */
function Drop({ open, onClose, theme, w = 240, align = "left", children }: {
  open: boolean; onClose: () => void; theme: ThemeT; w?: number; align?: "left" | "right"; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  if (!open) return null;
  const light = theme === "light";
  return (
    <div
      ref={ref} role="menu" className="d8-drop absolute z-50 rounded-[18px] p-1.5"
      style={{
        top: "calc(100% + 8px)",
        left: align === "left" ? 0 : undefined,
        right: align === "right" ? 0 : undefined,
        width: w,
        border: `1px solid ${light ? "rgba(24,20,31,0.12)" : "rgba(255,255,255,0.12)"}`,
        background: light ? "linear-gradient(170deg,#ffffff,#fbf8f1)" : "linear-gradient(170deg,rgba(22,18,32,0.97),rgba(12,10,20,0.97))",
        boxShadow: light
          ? "0 18px 40px rgba(24,20,31,0.18), inset 0 1px 0 #ffffff"
          : "0 18px 44px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)",
        backdropFilter: "blur(14px)",
        color: light ? "#241f31" : "#f2f1f8",
      }}
    >
      {children}
    </div>
  );
}

function DropLabel({ children }: { children: ReactNode }) {
  return <p className="px-3 pb-1 pt-2 text-[0.6rem] font-extrabold uppercase tracking-[0.14em] opacity-50">{children}</p>;
}

function DropRow({ children, onClick, active, count }: {
  children: ReactNode; onClick: () => void; active?: boolean; count?: number;
}) {
  return (
    <button
      type="button" role="menuitem" onClick={onClick}
      className="flex w-full items-center gap-2 rounded-[12px] px-3 py-2.5 text-left text-[0.78rem] font-bold transition hover:bg-white/10"
      style={{ background: active ? "rgba(127,127,150,0.14)" : undefined }}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count != null && <span className="d8-data shrink-0 text-[0.7rem] font-extrabold opacity-55">{count}</span>}
      {active
        ? <Check size={14} strokeWidth={2.6} className="shrink-0 text-emerald-400" aria-hidden />
        : <span className="w-[14px] shrink-0" aria-hidden />}
    </button>
  );
}

/** breadcrumb strip (chips + chevrons, horizontal scroll) */
function Crumbs({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <nav className="d8-noscroll flex items-center gap-1 overflow-x-auto px-4 pt-3" aria-label="Students path">
      {items.map((c, i) => (
        <span key={`${c.label}-${i}`} className="flex shrink-0 items-center gap-1">
          {c.onClick ? (
            <button type="button" className="d8-chip d8-press cursor-pointer" onClick={c.onClick}>{c.label}</button>
          ) : (
            <span className="d8-chip" style={{ opacity: 0.72 }}>{c.label}</span>
          )}
          {i < items.length - 1 && <ChevronRight size={13} strokeWidth={2.4} className="shrink-0 opacity-40" aria-hidden />}
        </span>
      ))}
    </nav>
  );
}

/** the 3D bottom sheet (L1 year picker) — portaled so level
    transition transforms can never trap its fixed positioning */
function YearSheet({ open, onClose, years, theme, onPick }: {
  open: boolean; onClose: () => void; theme: ThemeT; years: YearRow[]; onPick: (y: YearRow) => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const light = theme === "light";
  const rowBorder = light ? "rgba(24,20,31,0.09)" : "rgba(255,255,255,0.09)";
  return createPortal(
    <div className="fixed inset-0 z-[86]" role="dialog" aria-modal="true" aria-label="Choose academic year">
      <div
        className="absolute inset-0"
        style={{ background: light ? "rgba(28,20,36,0.42)" : "rgba(3,3,8,0.68)", backdropFilter: "blur(10px)", animation: "d8-fade 220ms ease both" }}
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        aria-hidden
      />
      <div
        className="d8-sheet absolute inset-x-0 bottom-0 mx-auto w-full max-w-[480px] overflow-hidden rounded-t-[30px] px-4 pb-[calc(18px+env(safe-area-inset-bottom))] pt-3"
        style={{
          border: `1px solid ${light ? "rgba(24,20,31,0.1)" : "rgba(255,255,255,0.1)"}`,
          borderBottom: "none",
          background: light ? "linear-gradient(180deg,#ffffff,#f7f3ea)" : "linear-gradient(180deg,#191424,#0d0a14)",
          boxShadow: "0 -22px 60px rgba(0,0,0,0.55), inset 0 1.5px 0 rgba(255,255,255,0.14)",
          color: light ? "#241f31" : "#f2f1f8",
        }}
      >
        <div className="mx-auto mb-2 h-[5px] w-12 rounded-full" style={{ background: light ? "rgba(24,20,31,0.18)" : "rgba(255,255,255,0.18)" }} aria-hidden />
        <p className="d8-display px-2 pb-2 pt-1 text-[1.05rem]">Choose Academic Year</p>
        <div className="d8-scroll max-h-[54dvh] space-y-1.5 overflow-y-auto px-1 pb-2">
          {years.length === 0 && <p className="py-8 text-center text-[0.85rem] font-bold opacity-55">No academic years yet</p>}
          {years.map((y) => (
            <button
              key={y.id} type="button" onClick={() => onPick(y)}
              className="flex w-full items-center gap-3 rounded-[18px] px-3.5 py-3 text-left transition hover:bg-white/10 active:scale-[0.985]"
              style={{ border: `1px solid ${rowBorder}`, background: light ? "#ffffff" : "rgba(255,255,255,0.04)" }}
            >
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
                style={{
                  background: y.isCurrent ? "linear-gradient(160deg,#7c3aed,#4c1d95)" : (light ? "rgba(124,58,237,0.1)" : "rgba(255,255,255,0.07)"),
                  color: y.isCurrent ? "#fff" : "inherit",
                  boxShadow: y.isCurrent ? "0 6px 14px -6px rgba(124,58,237,0.7)" : undefined,
                }}
                aria-hidden
              >
                <CalendarDays size={17} strokeWidth={2.2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="d8-display flex flex-wrap items-center gap-2 text-[0.95rem]">
                  {y.id}
                  {y.isCurrent && (
                    <span className="rounded-full px-2 py-0.5 text-[0.56rem] font-extrabold uppercase tracking-wider" style={{ background: "rgba(236,72,153,0.16)", color: "#F472B6" }}>Current</span>
                  )}
                  {y.archived && (
                    <span className="rounded-full px-2 py-0.5 text-[0.56rem] font-extrabold uppercase tracking-wider" style={{ background: "rgba(127,127,150,0.16)", color: light ? "#6e6880" : "#b8b2c6" }}>Archived</span>
                  )}
                </span>
                <span className="d8-data mt-0.5 block text-[0.72rem] font-bold opacity-60">
                  {ecOf(y.id)} · {y.counts.enrollments} students · {y.counts.terms} terms
                </span>
              </span>
              <ChevronRight size={16} strokeWidth={2.5} className="shrink-0 opacity-40" aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** tiny copy button (used by contact rows) */
function CopyBtn({ text, label }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="shrink-0 rounded-full p-1.5 transition hover:bg-white/10 active:scale-90"
      aria-label={`Copy ${label ?? text}`}
      onClick={async () => {
        if (await copyText(text)) { setOk(true); setTimeout(() => setOk(false), 1400); }
      }}
    >
      {ok
        ? <Check size={13} strokeWidth={2.6} className="text-emerald-400" />
        : <Copy size={13} strokeWidth={2.2} className="opacity-70" />}
    </button>
  );
}

/** status flag tick with tooltip legend */
function Tick({ ok, label, tip }: { ok: boolean; label: string; tip: string }) {
  return (
    <span
      title={tip}
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[0.66rem] font-extrabold"
      style={{
        color: ok ? "#34d399" : "var(--ink3)",
        background: ok ? "rgba(52,211,153,0.12)" : "rgba(127,127,150,0.1)",
        border: `1px solid ${ok ? "rgba(52,211,153,0.32)" : "var(--sec-edge)"}`,
      }}
    >
      {ok ? <Check size={11} strokeWidth={3} /> : <X size={11} strokeWidth={3} />}
      {label}
    </span>
  );
}

/** dossier section card header */
function SecHead({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="d8-label mb-2 flex items-center gap-1.5" style={{ color: "#15803d" }}>
      <Icon size={13} strokeWidth={2.3} />
      {children}
    </p>
  );
}

/* ============================================================
   LEVEL PIECES
   ============================================================ */

/** L1 — one year card + its spine node */
function YearCard({ y, i, theme, active, onPick }: {
  y: YearRow; i: number; theme: ThemeT; active: boolean; onPick: () => void;
}) {
  const skin = YEAR_SKINS[i % YEAR_SKINS.length];
  const light = theme === "light";
  const s = light ? skin.light : skin.dark;
  const left = i % 2 === 0;
  return (
    <div className="relative h-[124px]">
      <span
        className="d8-spine-node"
        style={{ "--node": skin.node, top: "50%" } as CSSProperties}
        aria-hidden
      />
      <button
        type="button"
        onClick={onPick}
        className={`d8-yearcard d8-press absolute top-0 h-[124px] w-[46%] p-4 text-left ${left ? "left-0" : "right-0"}`}
        style={{
          "--yc-body": s.body,
          "--yc-wave": s.wave,
          "--yc-rim": s.rim,
          "--yc-shadow": s.shadow,
          color: light ? skin.light.ink : "#ffffff",
          ...(active ? { outline: "2px solid rgba(34,197,94,0.7)", outlineOffset: 3 } : {}),
        } as CSSProperties}
        aria-label={`Academic year ${y.id}, ${y.counts.enrollments} students${y.isCurrent ? ", current" : ""}`}
      >
        <span className="d8-yc-wave" aria-hidden />
        <span className="relative z-[1] flex h-full flex-col">
          <span className="flex items-start justify-between gap-2">
            <span className="d8-display text-[20px] leading-none">{y.id}</span>
            {y.isCurrent && (
              <span className="flex shrink-0 items-center gap-1.5 text-[10.5px] font-extrabold" style={{ color: light ? "#DB2777" : "#F9A8D4" }}>
                <span className="h-2 w-2 rounded-full" style={{ background: light ? "#DB2777" : "#F472B6", boxShadow: `0 0 8px ${light ? "#F9A8D4" : "#F472B6"}` }} aria-hidden />
                Current
              </span>
            )}
          </span>
          <span className="mt-1 text-[12.5px] font-bold opacity-80">{ecOf(y.id)}</span>
          <span className="mt-auto flex items-end justify-between gap-2 pt-2">
            <span className="d8-data flex items-center gap-1.5 text-[13px] font-bold opacity-90">
              <Users size={14} strokeWidth={2.4} aria-hidden />
              {y.counts.enrollments} students
            </span>
            <span className="d8-yc-glass-btn grid place-items-center" style={{ color: light ? skin.light.ink : "#ffffff" }} aria-hidden>
              <ChevronRight size={16} strokeWidth={2.6} />
            </span>
          </span>
        </span>
      </button>
    </div>
  );
}

/** L2 — one grade capsule card */
function GradeCard({ g, theme, avg, active, onClick }: {
  g: GradeRow; theme: ThemeT; avg: number | null; active: boolean; onClick: () => void;
}) {
  const skin = gradeSkin(g.level);
  const s = theme === "light" ? skin.light : skin.dark;
  return (
    <button
      type="button"
      onClick={onClick}
      className="d8-gcard w-full text-left"
      style={{
        "--gc-rim": s.rim,
        "--gc-body": s.body,
        "--gc-shadow": s.shadow,
        "--gc-track": s.track,
        "--gc-fill": s.fill,
        ...(active ? { outline: "2px solid rgba(34,197,94,0.7)", outlineOffset: 3 } : {}),
      } as CSSProperties}
      aria-label={`Grade ${g.level}: ${g.students} students, ${g.sections.length} sections, average ${avg ?? "not available"}`}
    >
      <span className="d8-medal shrink-0" style={{ "--mc1": skin.mc1, "--mc2": skin.mc2 } as CSSProperties} aria-hidden>
        <span className="d8-medal-well" />
        <CapBookIcon size={28} />
      </span>
      <span className="h-[46px] w-px shrink-0" style={{ background: `linear-gradient(180deg, transparent, ${theme === "light" ? s.rim : "rgba(255,255,255,0.28)"}, transparent)` }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="d8-display block truncate text-[19px]" style={{ color: s.t1 }}>Grade {g.level}</span>
        <span className="d8-data mt-1 flex items-center gap-1.5 text-[13px] font-medium" style={{ color: s.t2 }}>
          <Users size={14} strokeWidth={2.4} aria-hidden />
          {g.students} students
        </span>
      </span>
      <DonutGauge value={avg} size={62} width={6} ink={s.t1} />
      <span className="d8-chevwell" style={{ color: s.t1 }} aria-hidden>
        <ChevronRight size={18} strokeWidth={2.4} />
      </span>
    </button>
  );
}

/** L3 — one claymorphic section card */
function SectionCard({ s, gradeLevel, avg, skin, theme, active, onClick }: {
  s: SectionRow; gradeLevel: number; avg: number | null; skin: SecSkin; theme: ThemeT;
  active: boolean; onClick: () => void;
}) {
  const sc = theme === "light" ? skin.light : skin.dark;
  return (
    <button
      type="button"
      onClick={onClick}
      className="d8-seccard w-full text-left"
      style={{
        "--sc-rim": sc.rim,
        "--sc-body": sc.body,
        "--sc-glow": sc.glow,
        "--sc-wave": sc.wave,
        "--sc-wellbg": sc.wellbg,
        "--sc-ringgrad": sc.ringgrad,
        "--sc-chev-edge": sc.chevEdge,
        ...(active ? { outline: "2px solid rgba(34,197,94,0.7)", outlineOffset: 3 } : {}),
      } as CSSProperties}
      aria-label={`${s.label}: ${s.students} students`}
    >
      <span className="d8-sc-wave" aria-hidden />
      {/* bokeh micro-particles + sparkles — right zone only, never over text */}
      <span className="pointer-events-none absolute inset-0 z-[1]" aria-hidden>
        <span className="d8-bokeh absolute rounded-full" style={{ right: 66, top: 15, width: 3, height: 3, background: sc.accent, opacity: 0.4, boxShadow: `0 0 6px ${sc.accent}` }} />
        <span className="d8-bokeh absolute rounded-full" style={{ right: 132, bottom: 15, width: 2.5, height: 2.5, background: sc.accent, opacity: 0.32, animationDelay: "-1.4s" }} />
        <span className="d8-bokeh absolute rounded-full" style={{ right: 44, bottom: 24, width: 2, height: 2, background: sc.accent, opacity: 0.3, animationDelay: "-2.3s" }} />
      </span>
      <span className="relative z-[2] flex min-w-0 flex-1 flex-col">
        <span className="d8-display block truncate text-[19px]" style={{ color: "var(--ink)" }}>
          Grade {gradeLevel}<span style={{ color: sc.accent }}>{s.name}</span>
        </span>
        <span className="d8-data mt-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: "var(--ink2)" }}>
          <Users size={16} strokeWidth={2.3} aria-hidden />
          {s.students} students
        </span>
      </span>
      <span className="relative z-[2] h-[46px] w-px shrink-0" style={{ background: "linear-gradient(180deg, transparent, rgba(127,127,150,0.4), transparent)" }} aria-hidden />
      <span className="d8-orbit relative z-[2] shrink-0">
        <Star4 size={12} className="absolute -right-1.5 -top-1.5" style={{ color: sc.accent }} />
        <span className="flex flex-col items-center leading-none" style={{ color: "var(--ink)" }}>
          <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] opacity-65">AVG</span>
          <span className="d8-data mt-0.5 text-[14.5px] font-extrabold">{fmtPct(avg)}</span>
        </span>
      </span>
      <span className="d8-chevwell relative z-[2]" aria-hidden>
        <ChevronRight size={17} strokeWidth={2.5} />
      </span>
    </button>
  );
}

/** L4 — one roster stadium row */
function RosterRow({ s, roll, onClick }: { s: StudentRow; roll: number; onClick: () => void }) {
  const inactive = s.status && s.status !== "ACTIVE";
  return (
    <button
      type="button"
      onClick={onClick}
      className="d8-srow group w-full text-left"
      style={{ gap: 12 }}
      title={`${personName(s.fullName)} — open dossier`}
      aria-label={`${personName(s.fullName)}, roll ${roll}. Open dossier`}
    >
      <span className="d8-roll d8-data shrink-0">{roll}</span>
      <span className="h-6 w-[1.5px] shrink-0" style={{ background: "linear-gradient(180deg, transparent, rgba(244,63,94,0.55), transparent)" }} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-[16.5px] font-semibold" style={{ color: "var(--ink)" }}>{personName(s.fullName)}</span>
      {inactive && (
        <span
          className="d8-data shrink-0 rounded-full px-2 py-[2px] text-[9.5px] font-extrabold uppercase tracking-wider"
          style={{ background: "rgba(148,163,184,0.16)", color: "var(--ink2)", border: "1px solid rgba(148,163,184,0.28)" }}
        >
          {s.status.toLowerCase()}
        </span>
      )}
      <ChevronRight size={20} strokeWidth={2.4} className="shrink-0 opacity-45 transition-transform duration-200 group-hover:translate-x-[3px]" aria-hidden />
    </button>
  );
}

/* ============================================================
   ADD-POPUPS (default variant — dark chrome both themes)
   ============================================================ */

function AddGradeModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [level, setLevel] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const submit = async () => {
    const n = Number(level);
    if (!Number.isInteger(n) || n < 1 || n > 14) { setErr("Grade level must be a whole number 1–14"); return; }
    setBusy(true); setErr(null);
    try {
      await api("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: n }) });
      toast({ title: `Grade ${n} created` });
      setLevel("");
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not create the grade");
    } finally {
      setBusy(false);
    }
  };

  return (
    <D8Popup
      open={open} onClose={onClose} maxW={420}
      title="Add Grade" subtitle="Levels 1–14 · one per school"
      accent="#7C3AED"
      medallion={<Gel size={40} color="#7c3aed" color2="#4c1d95" glow="rgba(124,58,237,0.5)"><GraduationCap size={19} strokeWidth={2.3} /></Gel>}
    >
      <div className="space-y-4">
        <FieldRow label="Grade level" hint="The next unused level, e.g. 13">
          <input
            className="d8-input d8-data" type="number" min={1} max={14} placeholder="e.g. 13"
            value={level} onChange={(e) => setLevel(e.target.value)} autoFocus
            aria-label="Grade level"
          />
        </FieldRow>
        {err && <p className="text-[0.8rem] font-bold" style={{ color: "#fb7185" }}>{err}</p>}
        <div className="flex justify-end gap-2">
          <KeyBtn onClick={onClose}>Cancel</KeyBtn>
          <KeyBtn
            acc disabled={busy || level.trim() === ""} onClick={() => void submit()}
            style={{ "--ka": "#7C3AED", "--kglow": "rgba(124,58,237,0.5)" } as CSSProperties}
          >
            {busy ? "Adding…" : "Add"}
          </KeyBtn>
        </div>
      </div>
    </D8Popup>
  );
}

function AddSectionModal({ grade, open, onClose, onDone }: {
  grade: GradeRow | null; open: boolean; onClose: () => void; onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const submit = async () => {
    const letter = name.trim().toUpperCase();
    if (!/^[A-Z]{1,2}$/.test(letter)) { setErr("Section letter must be 1–2 letters (A–Z)"); return; }
    if (!grade) { setErr("Choose a grade first"); return; }
    setBusy(true); setErr(null);
    try {
      await api("/api/admin/sections", { method: "POST", body: JSON.stringify({ gradeId: grade.id, name: letter }) });
      toast({ title: `Section ${grade.level}${letter} created` });
      setName("");
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not create the section");
    } finally {
      setBusy(false);
    }
  };

  return (
    <D8Popup
      open={open} onClose={onClose} maxW={420}
      title="Add Section" subtitle={grade ? `Under Grade ${grade.level} · ${grade.stream}` : "Under the chosen grade"}
      accent="#A855F7"
      medallion={<Gel size={40} color="#a855f7" color2="#6b21a8" glow="rgba(168,85,247,0.5)"><Plus size={19} strokeWidth={2.5} /></Gel>}
    >
      <div className="space-y-4">
        <FieldRow label="Section letter" hint="One or two capital letters, e.g. F">
          <input
            className="d8-input d8-data uppercase" placeholder="e.g. F" maxLength={2}
            value={name} onChange={(e) => setName(e.target.value.toUpperCase())} autoFocus
            aria-label="Section letter"
          />
        </FieldRow>
        {err && <p className="text-[0.8rem] font-bold" style={{ color: "#fb7185" }}>{err}</p>}
        <div className="flex justify-end gap-2">
          <KeyBtn onClick={onClose}>Cancel</KeyBtn>
          <KeyBtn
            acc disabled={busy || name.trim() === ""} onClick={() => void submit()}
            style={{ "--ka": "#A855F7", "--kglow": "rgba(168,85,247,0.5)" } as CSSProperties}
          >
            {busy ? "Adding…" : "Add"}
          </KeyBtn>
        </div>
      </div>
    </D8Popup>
  );
}

function AddStudentModal({ section, yearId, open, onClose, onDone }: {
  section: SectionRow | null; yearId: string | null; open: boolean; onClose: () => void; onDone: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [sex, setSex] = useState<"M" | "F" | "O">("M");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const submit = async () => {
    const name = fullName.trim().replace(/\s+/g, " ");
    if (name.length < 3) { setErr("Full name must be at least 3 characters"); return; }
    if (!section || !yearId) { setErr("Choose a section first"); return; }
    setBusy(true); setErr(null);
    try {
      await api("/api/dm5/enroll", {
        method: "POST",
        body: JSON.stringify({ sectionId: section.id, yearId, fullName: name, sex, guardianPhone: guardianPhone.trim() || undefined }),
      });
      toast({ title: "Student enrolled", description: `${name} joined ${section.label}` });
      setFullName(""); setGuardianPhone("");
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not enroll this student");
    } finally {
      setBusy(false);
    }
  };

  return (
    <D8Popup
      open={open} onClose={onClose} maxW={460}
      title="Add Student" subtitle={section ? `${section.label} · ${yearId ?? ""}` : "Choose a section first"}
      accent="#E11D48"
      medallion={<Gel size={40} color="#e11d48" color2="#9f1239" glow="rgba(225,29,72,0.5)"><UserPlus size={19} strokeWidth={2.3} /></Gel>}
    >
      <div className="space-y-4">
        <FieldRow label="Full name" hint="As it should appear on every report card">
          <input
            className="d8-input" placeholder="e.g. Abesalom Tesfaye"
            value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus
            aria-label="Full name"
          />
        </FieldRow>
        <FieldRow label="Sex">
          <div className="d8-seg" style={{ "--ka": "#E11D48", "--kglow": "rgba(225,29,72,0.5)" } as CSSProperties}>
            {(["M", "F", "O"] as const).map((sx) => (
              <button key={sx} type="button" className="d8-seg-item" data-on={sex === sx} onClick={() => setSex(sx)}>
                {sx === "M" ? "Male" : sx === "F" ? "Female" : "Other"}
              </button>
            ))}
          </div>
        </FieldRow>
        <FieldRow label="Guardian phone" hint="Optional">
          <input
            className="d8-input d8-data" placeholder="Optional"
            value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)}
            aria-label="Guardian phone"
          />
        </FieldRow>
        {err && <p className="text-[0.8rem] font-bold" style={{ color: "#fb7185" }}>{err}</p>}
        <div className="flex justify-end gap-2">
          <KeyBtn onClick={onClose}>Cancel</KeyBtn>
          <KeyBtn
            acc disabled={busy || fullName.trim().length < 3} onClick={() => void submit()}
            style={{ "--ka": "#E11D48", "--kglow": "rgba(225,29,72,0.5)" } as CSSProperties}
          >
            {busy ? "Enrolling…" : "Enroll"}
          </KeyBtn>
        </div>
      </div>
    </D8Popup>
  );
}

/* ============================================================
   THE GREEN DOUBLE-BORDER DOSSIER (spec 5 part 3)
   ============================================================ */

function GreenDossier({ d, yearId }: { d: DetailPayload; yearId: string }) {
  const st = d.student;
  const emails = Array.from(new Set([st.email, ...st.emails].filter((e): e is string => !!e && e.trim() !== "")));
  const phones = Array.from(new Set([st.phone, ...st.phones].filter((p): p is string => !!p && p.trim() !== "")));
  const att = d.attendance;
  const active = st.status === "ACTIVE";

  return (
    <div className="space-y-3.5">
      {/* identity chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="d8-chip d8-data" style={{ borderColor: "rgba(34,197,94,0.35)" }}>Roll {d.enrollment.rollNumber}</span>
        <span className="d8-chip">{d.enrollment.sectionLabel}</span>
        <span className="d8-chip">{yearId}</span>
        <span className="d8-chip">{sexLabel(st.sex)}</span>
        <span
          className="d8-chip"
          style={active
            ? { borderColor: "rgba(52,211,153,0.4)", color: "#34d399" }
            : { borderColor: "rgba(251,191,36,0.4)", color: "#fbbf24" }}
        >
          {st.status}
        </span>
      </div>

      {/* status ticks + legend */}
      <div className="d8-sec">
        <div className="flex flex-wrap gap-1.5">
          <Tick ok={active} label="Active" tip={`Registry status is ${st.status}`} />
          <Tick ok={!!st.userId} label="Account" tip={st.userId ? "A student login account exists" : "No login account is linked yet"} />
          <Tick ok={emails.length > 0} label="Email" tip={emails.length > 0 ? `${emails.length} email address(es) on file` : "No email address on file"} />
          <Tick ok={!!(st.guardianPhone || st.guardianName || st.guardians.length > 0)} label="Guardian" tip="A reachable guardian contact is on file" />
          <Tick ok={att.total > 0} label="Attendance" tip={att.total > 0 ? `${att.total} register days recorded` : "No attendance recorded this year"} />
          <Tick ok={d.media.documents.length > 0} label="Documents" tip={`${d.media.documents.length} document(s) in the vault`} />
        </div>
        <p className="mt-2 text-[0.64rem] font-semibold opacity-50">Flags summarise what is on file — hover any flag for detail.</p>
      </div>

      {/* contact */}
      <div className="d8-sec">
        <SecHead icon={Mail}>Contact</SecHead>
        <div className="space-y-1">
          {emails.length === 0 && phones.length === 0 && (
            <p className="py-1.5 text-[0.82rem] font-semibold opacity-50">No contact details on file</p>
          )}
          {emails.map((em) => (
            <div key={em} className="flex items-center gap-2">
              <Mail size={13} strokeWidth={2.3} className="shrink-0 opacity-60" aria-hidden />
              <span className="d8-data min-w-0 flex-1 truncate text-[0.82rem] font-bold">{em}</span>
              {/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) && (
                <a href={`mailto:${em}`} className="shrink-0 rounded-full p-1.5 transition hover:bg-white/10 active:scale-90" aria-label={`Email ${em}`} style={{ color: "var(--ink2)" }}>
                  <Mail size={13} strokeWidth={2.4} />
                </a>
              )}
              <CopyBtn text={em} label="email" />
            </div>
          ))}
          {phones.map((ph) => (
            <div key={ph} className="flex items-center gap-2">
              <Phone size={13} strokeWidth={2.3} className="shrink-0 opacity-60" aria-hidden />
              <span className="d8-data min-w-0 flex-1 truncate text-[0.82rem] font-bold">{ph}</span>
              {/^[+\d][\d\s()-]{5,}$/.test(ph) && (
                <a href={`tel:${ph.replace(/[^\d+]/g, "")}`} className="shrink-0 rounded-full p-1.5 transition hover:bg-white/10 active:scale-90" aria-label={`Call ${ph}`} style={{ color: "var(--ink2)" }}>
                  <Phone size={13} strokeWidth={2.4} />
                </a>
              )}
              <CopyBtn text={ph} label="phone number" />
            </div>
          ))}
        </div>
        <div className="mt-1.5">
          <ValueRow label="Guardian" value={st.guardianName ? personName(st.guardianName) : null} />
          <ValueRow label="Guardian phone" value={st.guardianPhone} copyable={st.guardianPhone ?? undefined} mono />
          <ValueRow label="Guardian links" value={st.guardians.length > 0 ? st.guardians.map((g) => `${personName(g.name)} (${g.relation})`).join(", ") : null} />
          <ValueRow label="Emergency" value={st.emergencyContact} />
          <ValueRow label="Address" value={st.address} />
          <ValueRow label="Born" value={fmtDate(st.dob) || null} />
        </div>
      </div>

      {/* codes */}
      <div className="d8-sec">
        <SecHead icon={KeyRound}>Codes &amp; identity</SecHead>
        <ValueRow label="Student ID" value={st.id} copyable={st.id} mono />
        <ValueRow label="Access code" value={st.accessCode} copyable={st.accessCode ?? undefined} mono />
        <ValueRow label="Roll number" value={`#${d.enrollment.rollNumber}`} mono />
        <ValueRow label="Enrolled since" value={fmtDate(st.createdAt) || null} />
      </div>

      {/* academics */}
      <div className="d8-sec">
        <SecHead icon={BookOpen}>Academics · {d.academics.resultCount} results</SecHead>
        <ValueRow label="Overall average" value={fmtPct(d.academics.overall)} mono />
        <ValueRow label="Band" value={d.academics.band} />
        {d.academics.previous && (
          <ValueRow label={`Previous year (${d.academics.previous.yearId})`} value={`${fmtPct(d.academics.previous.overall)} · ${d.academics.previous.subjectCount} subjects`} mono />
        )}
        {d.academics.subjects.length > 0 ? (
          <div className="mt-1.5 space-y-0.5">
            {d.academics.subjects.map((sub) => (
              <div key={sub.subjectId} className="flex items-center gap-2 py-1">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: sub.color || "#22c55e" }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[0.78rem] font-bold">{sub.subjectName}</span>
                {sub.teacherName && <span className="hidden max-w-[92px] truncate text-[0.66rem] font-semibold opacity-50 sm:inline">{personName(sub.teacherName)}</span>}
                <span className="d8-data shrink-0 text-[0.8rem] font-extrabold">{fmtPct(sub.avg)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-1.5 text-[0.8rem] font-semibold opacity-50">No subject results published yet</p>
        )}
        {d.academics.history.length > 0 && (
          <div className="mt-1.5 border-t pt-1.5" style={{ borderColor: "var(--sec-edge)" }}>
            {d.academics.history.map((h) => (
              <ValueRow key={h.yearId} label={`${h.yearId} · ${h.sectionLabel}`} value={fmtPct(h.overall)} mono />
            ))}
          </div>
        )}
      </div>

      {/* attendance */}
      <div className="d8-sec">
        <SecHead icon={CalendarCheck}>Attendance</SecHead>
        <div className="grid grid-cols-5 gap-1.5 pb-1">
          {[
            { k: "Rate", v: fmtPct(att.rate) },
            { k: "Present", v: att.present },
            { k: "Absent", v: att.absent },
            { k: "Late", v: att.late },
            { k: "Excused", v: att.excused },
          ].map((m) => (
            <div
              key={m.k}
              className="flex flex-col items-center gap-0.5 rounded-[14px] px-1 py-2"
              style={{ background: "rgba(34,197,94,0.07)", border: "1px solid var(--sec-edge)" }}
            >
              <span className="d8-data text-[0.86rem] font-extrabold">{m.v}</span>
              <span className="text-[0.55rem] font-extrabold uppercase tracking-wider opacity-60">{m.k}</span>
            </div>
          ))}
        </div>
        <ValueRow label="Register days" value={att.total} mono />
      </div>

      {/* conduct */}
      <div className="d8-sec">
        <SecHead icon={ShieldAlert}>Conduct</SecHead>
        <ValueRow label="Score" value={`${d.conduct.score} / 100`} mono />
        <ValueRow label="Band" value={d.conduct.band ? d.conduct.band.label : null} />
        <ValueRow label="Records" value={`${d.conduct.active} active · ${d.conduct.voided} voided`} mono />
        {d.conduct.records.length > 0 ? (
          <div className="mt-1.5 space-y-0.5">
            {d.conduct.records.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-baseline gap-2 py-0.5">
                <span className="d8-data shrink-0 text-[0.66rem] font-bold opacity-60">{fmtDate(r.date)}</span>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[0.58rem] font-extrabold uppercase tracking-wide"
                  style={{
                    background: r.severity === "MINOR" ? "rgba(52,211,153,0.14)" : r.severity === "MODERATE" ? "rgba(251,191,36,0.15)" : "rgba(244,63,94,0.15)",
                    color: r.severity === "MINOR" ? "#34d399" : r.severity === "MODERATE" ? "#fbbf24" : "#fb7185",
                  }}
                >
                  {r.severityLabel}
                </span>
                <span className="min-w-0 flex-1 truncate text-[0.74rem] font-semibold">{r.reason || "—"}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-1.5 text-[0.8rem] font-semibold opacity-50">No active conduct records — clean slate</p>
        )}
      </div>

      {/* enrollment */}
      <div className="d8-sec">
        <SecHead icon={GraduationCap}>Enrollment</SecHead>
        <ValueRow label="Class" value={d.enrollment.sectionLabel} />
        <ValueRow label="Stream" value={d.enrollment.stream} />
        <ValueRow label="Room" value={d.enrollment.room} />
        <ValueRow label="Homeroom teacher" value={d.enrollment.classTeacher ? personName(d.enrollment.classTeacher) : null} />
        <div className="mt-1.5 border-t pt-1.5" style={{ borderColor: "var(--sec-edge)" }}>
          {d.years.map((y) => (
            <ValueRow
              key={y.yearId}
              label={`${y.yearId}${y.isCurrent ? " · current" : ""}`}
              value={`${y.sectionLabel} · Roll ${y.rollNumber}`}
            />
          ))}
        </div>
      </div>

      {/* media */}
      <div className="d8-sec">
        <SecHead icon={FileText}>Documents &amp; achievements</SecHead>
        {d.media.documents.length > 0 ? (
          <div className="space-y-0.5">
            {d.media.documents.map((doc) => (
              <div key={doc.id} className="flex items-center gap-2 py-1">
                <FileText size={13} strokeWidth={2.3} className="shrink-0 opacity-60" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[0.78rem] font-bold">{doc.title}</span>
                <span className="shrink-0 rounded-full px-2 py-0.5 text-[0.56rem] font-extrabold uppercase tracking-wider" style={{ background: "rgba(127,127,150,0.14)", opacity: 0.8 }}>{doc.type.replace(/_/g, " ")}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-1 text-[0.8rem] font-semibold opacity-50">No documents in the vault</p>
        )}
        {d.media.achievements.length > 0 && (
          <div className="mt-1.5 space-y-0.5 border-t pt-1.5" style={{ borderColor: "var(--sec-edge)" }}>
            {d.media.achievements.map((a) => (
              <div key={a.id} className="flex items-center gap-2 py-1">
                <Award size={13} strokeWidth={2.3} className="shrink-0 opacity-60" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[0.78rem] font-bold">{a.title}</span>
                <span className="d8-data shrink-0 text-[0.66rem] font-bold opacity-60">{a.tier} · {fmtDate(a.date)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="pb-1 pt-0.5 text-center text-[0.66rem] font-semibold opacity-45">
        Read-only dossier · tap any copy icon to copy
      </p>
    </div>
  );
}

/* ============================================================
   THE FLOW — 4-level state machine
   ============================================================ */

type Pop = null | "yearpick" | "range" | "gradepick" | "secsort" | "secswitch" | "sort";
type SortMode = "roll-asc" | "roll-desc" | "az" | "za";
type SecSort = "letter" | "most" | "fewest";

export function D8Students({ onBack, unreadNotifications }: { onBack: () => void; unreadNotifications: number }) {
  const { theme, toggle } = useScreenTheme("students", "light");
  const qc = useQueryClient();
  const { toast } = useToast();

  /* ---- the state machine ---- */
  const [level, setLevel] = useState<1 | 2 | 3 | 4>(1);
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [yearId, setYearId] = useState<string | null>(null);
  const [grade, setGrade] = useState<GradeRow | null>(null);
  const [section, setSection] = useState<SectionRow | null>(null);

  /* ---- level-local UI state ---- */
  const [range, setRange] = useState<0 | 3 | 5>(3);
  const [pop, setPop] = useState<Pop>(null);
  const [modal, setModal] = useState<null | "grade" | "section" | "student">(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortMode>("roll-asc");
  const [missingOnly, setMissingOnly] = useState(false);
  const [activeOnly, setActiveOnly] = useState(false);
  const [secSort, setSecSort] = useState<SecSort>("letter");

  const go = useCallback((next: 1 | 2 | 3 | 4) => {
    setDir(next < level ? "back" : "fwd");
    setPop(null);
    setLevel(next);
  }, [level]);

  const togglePop = useCallback((p: Exclude<Pop, null>) => {
    setPop((cur) => (cur === p ? null : p));
  }, []);

  /* ---- data ---- */
  const yearsQ = useQuery<{ years: YearRow[] }>({
    queryKey: ["d8", "/api/dm/years"],
    queryFn: () => api<{ years: YearRow[] }>("/api/dm/years"),
    staleTime: 60_000, retry: 1,
  });

  const rosterPath = `/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const rosterQ = useQuery<RosterPayload>({
    queryKey: ["d8", rosterPath],
    queryFn: () => api<RosterPayload>(rosterPath),
    enabled: !!yearId,
    staleTime: 30_000, retry: 1,
  });

  const homeQ = useQuery<HomePayload>({
    queryKey: ["d8", "/api/dm5/home"],
    queryFn: () => api<HomePayload>("/api/dm5/home"),
    staleTime: 60_000, retry: 1,
  });

  /* per-section live averages (L3 orbital rings) from the analysis feed */
  const analysisQ = useQuery<{ results: { sectionId: string; avg: number | null }[] }>({
    queryKey: ["d8", "/api/dm5/analysis"],
    queryFn: () => api<{ results: { sectionId: string; avg: number | null }[] }>("/api/dm5/analysis"),
    staleTime: 60_000, retry: 1,
  });

  const detailPath = detailId && yearId
    ? `/api/dm/students/${encodeURIComponent(detailId)}?yearId=${encodeURIComponent(yearId)}`
    : null;
  const detailQ = useQuery<DetailPayload>({
    queryKey: ["d8", detailPath],
    queryFn: () => api<DetailPayload>(detailPath as string),
    enabled: !!detailPath,
    retry: 1,
  });

  /* ---- derived data ---- */
  const yearsAsc = useMemo(() => [...(yearsQ.data?.years ?? [])].reverse(), [yearsQ.data]);
  const shownYears = useMemo(
    () => (range === 0 ? yearsAsc : yearsAsc.slice(-range)),
    [yearsAsc, range],
  );

  const liveGrade = useMemo(
    () => (grade ? (rosterQ.data?.grades.find((g) => g.id === grade.id) ?? grade) : null),
    [rosterQ.data, grade],
  );
  const liveSection = useMemo(
    () => (liveGrade && section ? (liveGrade.sections.find((s) => s.id === section.id) ?? section) : section),
    [liveGrade, section],
  );

  const gradeAvgOf = useCallback((lvl: number): number | null => {
    const live = homeQ.data?.gradeAvgs.find((a) => a.level === lvl)?.avg;
    if (typeof live === "number" && Number.isFinite(live)) return Math.round(live * 10) / 10;
    return AVG_FALLBACK[lvl] ?? null;
  }, [homeQ.data]);

  const sectionAvgOf = useCallback((sectionId: string): number | null => {
    const rows = (analysisQ.data?.results ?? []).filter(
      (r) => r.sectionId === sectionId && typeof r.avg === "number" && Number.isFinite(r.avg),
    );
    if (!rows.length) return null;
    return Math.round((rows.reduce((n, r) => n + (r.avg as number), 0) / rows.length) * 10) / 10;
  }, [analysisQ.data]);

  const grades = useMemo(() => rosterQ.data?.grades ?? [], [rosterQ.data]);
  const yearStudents = useMemo(() => grades.reduce((n, g) => n + g.students, 0), [grades]);

  const sectionsSorted = useMemo(() => {
    const list = [...(liveGrade?.sections ?? [])];
    if (secSort === "most") list.sort((a, b) => b.students - a.students || a.name.localeCompare(b.name));
    else if (secSort === "fewest") list.sort((a, b) => a.students - b.students || a.name.localeCompare(b.name));
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [liveGrade, secSort]);

  /* the L4 roster — roll-locked, searchable, sortable, filterable;
     duplicate rolls are healed by re-indexing the filtered view */
  const roster = useMemo(() => {
    if (!liveSection) return [] as { s: StudentRow; roll: number }[];
    let rows = (rosterQ.data?.students ?? []).filter((s) => s.sectionId === liveSection.id);
    if (activeOnly) rows = rows.filter((s) => s.status === "ACTIVE");
    if (missingOnly) rows = rows.filter((s) => !s.email && !s.guardianPhone);
    const needle = q.trim().toLowerCase();
    if (needle) rows = rows.filter((s) => s.fullName.toLowerCase().includes(needle) || String(s.rollNumber) === needle);
    const sorted = [...rows];
    if (sort === "roll-desc") sorted.sort((a, b) => b.rollNumber - a.rollNumber);
    else if (sort === "az") sorted.sort((a, b) => a.fullName.localeCompare(b.fullName));
    else if (sort === "za") sorted.sort((a, b) => b.fullName.localeCompare(a.fullName));
    else sorted.sort((a, b) => a.rollNumber - b.rollNumber);
    const seen = new Set<number>();
    const hasDup = sorted.some((r) => (seen.has(r.rollNumber) ? true : (seen.add(r.rollNumber), false)));
    return sorted.map((s, i) => ({ s, roll: hasDup ? i + 1 : s.rollNumber }));
  }, [rosterQ.data, liveSection, activeOnly, missingOnly, q, sort]);

  const filtersActive = activeOnly || missingOnly || sort !== "roll-asc";

  const invalidateAll = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["d8"] });
  }, [qc]);

  const pickYear = useCallback((y: YearRow) => {
    setYearId(y.id);
    setGrade(null);
    setSection(null);
    setQ("");
    setPop(null);
    setDir("fwd");
    setLevel(2);
  }, []);

  const openGrade = useCallback((g: GradeRow) => {
    setGrade(g);
    setSection(null);
    setQ("");
    setPop(null);
    setDir("fwd");
    setLevel(3);
  }, []);

  const openSection = useCallback((s: SectionRow) => {
    setSection(s);
    setQ("");
    setPop(null);
    setDir("fwd");
    setLevel(4);
  }, []);

  const detail = detailQ.data;
  const pills = pillVars(theme);
  const levelCls = "d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))] d8-lvl";

  return (
    <>
      {/* ================= L1 — ACADEMIC YEARS (the spine) ================= */}
      {level === 1 && (
        <div key="l1" className={`d8-years ${levelCls}`} data-t={theme} data-dir={dir} style={pills}>
          <D8Header
            title="Students"
            subtitle="Choose Year"
            theme={theme}
            onToggleTheme={toggle}
            unreadNotifications={unreadNotifications}
            back={{ onClick: onBack, label: "Back to School hub" }}
          />

          <div className="flex flex-wrap items-center gap-2 px-4 pb-1 pt-3">
            <div className="relative">
              <Pill open={pop === "yearpick"} onClick={() => togglePop("yearpick")} icon={<CalendarDays size={13} strokeWidth={2.4} />}>
                CHOOSE YEAR
              </Pill>
              <YearSheet
                open={pop === "yearpick"}
                onClose={() => setPop(null)}
                years={[...yearsAsc].reverse()}
                theme={theme}
                onPick={pickYear}
              />
            </div>
            <div className="relative">
              <Pill open={pop === "range"} onClick={() => togglePop("range")}>
                {range === 0 ? "All years" : `${range} years`}
              </Pill>
              <Drop open={pop === "range"} onClose={() => setPop(null)} theme={theme} w={210}>
                <DropLabel>Time range</DropLabel>
                <DropRow active={range === 0} count={yearsAsc.length} onClick={() => { setRange(0); setPop(null); }}>All years</DropRow>
                <DropRow active={range === 3} count={Math.min(3, yearsAsc.length)} onClick={() => { setRange(3); setPop(null); }}>3 years</DropRow>
                <DropRow active={range === 5} count={Math.min(5, yearsAsc.length)} onClick={() => { setRange(5); setPop(null); }}>5 years</DropRow>
              </Drop>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl px-4 pb-10 pt-4">
            <span className="d8-spine" aria-hidden />
            {yearsQ.isLoading ? (
              <div className="flex flex-col" style={{ gap: 48 }}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="relative h-[124px]">
                    <Skel className="absolute top-0 h-[124px] w-[46%] rounded-[26px]" style={i % 2 === 0 ? { left: 0 } : { right: 0 }} />
                  </div>
                ))}
              </div>
            ) : shownYears.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                text="No academic years yet"
                hint="Years appear on the spine as soon as the registrar opens one."
              />
            ) : (
              <div key={range} className="d8-stag relative flex flex-col" style={{ gap: 48 }}>
                {shownYears.map((y, i) => (
                  <YearCard
                    key={y.id} y={y} i={i} theme={theme}
                    active={y.id === yearId}
                    onPick={() => pickYear(y)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= L2 — GRADES ================= */}
      {level === 2 && yearId && (
        <div key="l2" className={`d8-grades ${levelCls}`} data-t={theme} data-dir={dir} style={pills}>
          <D8Header
            back={{ onClick: () => go(1), label: "Back to years" }}
            title="Grades"
            subtitle={`${yearId} · ${ecOf(yearId)}`}
            theme={theme}
            onToggleTheme={toggle}
            unreadNotifications={unreadNotifications}
          />
          <Crumbs items={[
            { label: "Students", onClick: () => go(1) },
            { label: `${yearId} (${ecOf(yearId)})` },
          ]} />

          <div className="flex flex-wrap items-center gap-2 px-4 pb-1 pt-3">
            <div className="relative">
              <Pill open={pop === "gradepick"} onClick={() => togglePop("gradepick")} icon={<GraduationCap size={13} strokeWidth={2.4} />}>
                ALL GRADES
              </Pill>
              <Drop open={pop === "gradepick"} onClose={() => setPop(null)} theme={theme} w={236}>
                <DropLabel>Jump to grade</DropLabel>
                {grades.length === 0 && <p className="px-3 py-3 text-[0.78rem] font-bold opacity-55">No grades yet</p>}
                {grades.map((g) => (
                  <DropRow
                    key={g.id} active={g.id === liveGrade?.id} count={g.students}
                    onClick={() => { openGrade(g); setPop(null); }}
                  >
                    Grade {g.level}
                  </DropRow>
                ))}
              </Drop>
            </div>
            <Chip className="d8-data">{yearStudents} students</Chip>
          </div>

          <div className="d8-stag mx-auto flex w-full max-w-xl flex-col gap-3 px-4 pb-6 pt-3">
            {rosterQ.isLoading
              ? [1, 2, 3, 4].map((i) => <Skel key={i} className="h-[98px] w-full rounded-[28px]" />)
              : grades.map((g) => (
                <GradeCard
                  key={g.id} g={g} theme={theme}
                  avg={gradeAvgOf(g.level)}
                  active={g.id === liveGrade?.id}
                  onClick={() => openGrade(g)}
                />
              ))}
            {!rosterQ.isLoading && grades.length === 0 && (
              <EmptyState icon={GraduationCap} text="No grades yet" hint="Add the first grade level below to start building the school." />
            )}

            {/* Add Grade capsule */}
            <button type="button" className="d8-add-grade d8-press" onClick={() => setModal("grade")} aria-label="Add a grade">
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
                style={{
                  background: "linear-gradient(160deg,#8B5CF6,#6D28D9)",
                  color: "#fff",
                  boxShadow: "inset 0 1.5px 2px rgba(255,255,255,0.45), 0 6px 14px -4px rgba(124,58,237,0.65)",
                }}
                aria-hidden
              >
                <Plus size={17} strokeWidth={2.6} />
              </span>
              <span className="h-6 w-px shrink-0" style={{ background: "rgba(127,127,150,0.35)" }} aria-hidden />
              <span className="flex-1 text-center text-[16px] font-bold" style={{ color: "var(--ink)" }}>Add Grade</span>
              <span className="d8-data shrink-0 text-[15px] font-extrabold" style={{ color: "#F59E0B" }} aria-hidden>&raquo;</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= L3 — SECTIONS ================= */}
      {level === 3 && yearId && liveGrade && (
        <div key="l3" className={`d8-sections ${levelCls}`} data-t={theme} data-dir={dir} style={pills}>
          <D8Header
            back={{ onClick: () => go(2), label: "Back to grades" }}
            title="Sections"
            subtitle={`${yearId} · Grade ${liveGrade.level}`}
            theme={theme}
            onToggleTheme={toggle}
            unreadNotifications={unreadNotifications}
          />
          <Crumbs items={[
            { label: "Students", onClick: () => go(1) },
            { label: yearId, onClick: () => go(2) },
            { label: `Grade ${liveGrade.level}` },
          ]} />

          <div className="flex flex-wrap items-center gap-2 px-4 pb-1 pt-3">
            <div className="relative">
              <Pill open={pop === "secsort"} onClick={() => togglePop("secsort")} icon={<Users size={13} strokeWidth={2.4} />}>
                SORT / FILTER
              </Pill>
              <Drop open={pop === "secsort"} onClose={() => setPop(null)} theme={theme} w={228}>
                <DropLabel>Sort sections</DropLabel>
                <DropRow active={secSort === "letter"} onClick={() => { setSecSort("letter"); setPop(null); }}>Section letter A–Z</DropRow>
                <DropRow active={secSort === "most"} onClick={() => { setSecSort("most"); setPop(null); }}>Most students</DropRow>
                <DropRow active={secSort === "fewest"} onClick={() => { setSecSort("fewest"); setPop(null); }}>Fewest students</DropRow>
              </Drop>
            </div>
            <Chip className="d8-data">{liveGrade.sections.length} sections</Chip>
          </div>

          {/* the obsidian-charcoal clay Sections badge */}
          <div className="flex justify-center pt-1">
            <div
              className="rounded-full p-[1.5px]"
              style={{ background: theme === "light" ? "linear-gradient(135deg,#F59E0B,#D97706)" : "linear-gradient(135deg,#FFFBEB,#F59E0B,#92400E)" }}
            >
              <div
                className="flex items-center gap-2.5 rounded-full px-5 py-2"
                style={{
                  background: theme === "light" ? "linear-gradient(135deg,#FFFDF7,#FEF3C7)" : "linear-gradient(135deg,#161224,#0E0B18)",
                  color: theme === "light" ? "#4A2E07" : "#FDE68A",
                  boxShadow: theme === "light"
                    ? "inset 0 1px 0 rgba(255,255,255,0.85), 0 10px 22px rgba(217,119,6,0.16)"
                    : "inset 0 1px 0 rgba(255,255,255,0.08), 0 12px 26px rgba(0,0,0,0.55), 0 0 22px -6px rgba(245,158,11,0.4)",
                }}
              >
                <Users size={15} strokeWidth={2.4} style={{ color: theme === "light" ? "#D97706" : "#FBBF24" }} aria-hidden />
                <span className="d8-label">Sections</span>
                <span className="d8-data text-[13px]">{liveGrade.sections.length}</span>
              </div>
            </div>
          </div>

          <div className="d8-stag mx-auto flex w-full max-w-xl flex-col gap-3 px-4 pb-6 pt-3">
            {rosterQ.isLoading
              ? [1, 2, 3].map((i) => <Skel key={i} className="h-[92px] w-full rounded-[32px]" />)
              : sectionsSorted.map((s, i) => (
                <SectionCard
                  key={s.id} s={s} gradeLevel={liveGrade.level}
                  avg={sectionAvgOf(s.id) ?? gradeAvgOf(liveGrade.level)}
                  skin={SEC_SKINS[i % SEC_SKINS.length]}
                  theme={theme}
                  active={s.id === liveSection?.id}
                  onClick={() => openSection(s)}
                />
              ))}
            {!rosterQ.isLoading && liveGrade.sections.length === 0 && (
              <EmptyState icon={Users} text="No sections yet" hint="Add the first section below to open a classroom." />
            )}

            {/* Add Section bar — violet→gold dual-tone rim */}
            <button type="button" className="d8-add-sec d8-press" onClick={() => setModal("section")} aria-label="Add a section">
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
                style={{
                  background: "linear-gradient(160deg,#A855F7,#7C3AED)",
                  color: "#fff",
                  boxShadow: "0 0 16px -2px rgba(168,85,247,0.75), inset 0 1.5px 2px rgba(255,255,255,0.45)",
                }}
                aria-hidden
              >
                <Plus size={17} strokeWidth={2.6} />
              </span>
              <span className="h-6 w-px shrink-0" style={{ background: "rgba(127,127,150,0.35)" }} aria-hidden />
              <span className="flex-1 text-center text-[16px] font-bold">Add Section</span>
              <span className="d8-data shrink-0 text-[15px] font-extrabold" style={{ color: "#F59E0B" }} aria-hidden>&raquo;</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= L4 — THE ROSTER ================= */}
      {level === 4 && yearId && liveGrade && liveSection && (
        <div key="l4" className={`d8-roster ${levelCls}`} data-t={theme} data-dir={dir} style={pills}>
          <D8Header
            back={{ onClick: () => go(3), label: "Back to sections" }}
            title={`${liveGrade.level}${liveSection.name} Students`}
            titleSize="1.35rem"
            subtitle="Manage Your Class"
            theme={theme}
            onToggleTheme={toggle}
            unreadNotifications={unreadNotifications}
            accentRule="linear-gradient(90deg,#E11D48,#881337)"
          />

          <div className="d8-noscroll flex items-center gap-1 overflow-x-auto px-4 pt-3" aria-label="Students path">
            <button type="button" className="d8-chip d8-press shrink-0 cursor-pointer" onClick={() => go(1)}>Students</button>
            <ChevronRight size={13} strokeWidth={2.4} className="shrink-0 opacity-40" aria-hidden />
            <button type="button" className="d8-chip d8-press shrink-0 cursor-pointer" onClick={() => go(2)}>{yearId} · {ecOf(yearId)}</button>
            <ChevronRight size={13} strokeWidth={2.4} className="shrink-0 opacity-40" aria-hidden />
            <span className="d8-chip shrink-0" style={{ opacity: 0.72 }}>Grade {liveGrade.level}</span>
          </div>

          {/* the crimson section dropdown pill */}
          <div className="px-4 pt-3">
            <div className="relative inline-block">
              <button type="button" className="d8-sec-pill d8-press" onClick={() => togglePop("secswitch")} aria-haspopup="menu" aria-expanded={pop === "secswitch"}>
                <GraduationCap size={15} strokeWidth={2.3} aria-hidden />
                Grade {liveGrade.level}{liveSection.name}
                <ChevronDown size={14} strokeWidth={2.6} className="transition-transform duration-200" style={{ transform: pop === "secswitch" ? "rotate(180deg)" : undefined }} aria-hidden />
              </button>
              <Drop open={pop === "secswitch"} onClose={() => setPop(null)} theme={theme} w={244}>
                <DropLabel>Switch section</DropLabel>
                {liveGrade.sections.map((s) => (
                  <DropRow
                    key={s.id} active={s.id === liveSection.id} count={s.students}
                    onClick={() => { setSection(s); setQ(""); setPop(null); }}
                  >
                    Grade {liveGrade.level}{s.name}
                  </DropRow>
                ))}
              </Drop>
            </div>
          </div>

          {/* search + sort/filter */}
          <div className="px-4 pt-3">
            <SearchStadium
              value={q}
              onChange={setQ}
              placeholder="Search name or roll…"
              right={
                <>
                  <span className="h-6 w-px shrink-0" style={{ background: "rgba(127,127,150,0.4)" }} aria-hidden />
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePop("sort")}
                      className="relative grid h-8 w-8 place-items-center rounded-full transition hover:bg-white/10 active:scale-90"
                      aria-label="Sort and filter the roster"
                      aria-haspopup="menu"
                      aria-expanded={pop === "sort"}
                    >
                      <SlidersHorizontal size={16} strokeWidth={2.3} />
                      {filtersActive && (
                        <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full" style={{ background: "#F43F5E", boxShadow: "0 0 6px rgba(244,63,94,0.8)" }} aria-hidden />
                      )}
                    </button>
                    <Drop open={pop === "sort"} onClose={() => setPop(null)} theme={theme} w={256} align="right">
                      <DropLabel>Sort by</DropLabel>
                      <DropRow active={sort === "roll-asc"} onClick={() => setSort("roll-asc")}>Roll · ascending</DropRow>
                      <DropRow active={sort === "roll-desc"} onClick={() => setSort("roll-desc")}>Roll · descending</DropRow>
                      <DropRow active={sort === "az"} onClick={() => setSort("az")}>Name · A–Z</DropRow>
                      <DropRow active={sort === "za"} onClick={() => setSort("za")}>Name · Z–A</DropRow>
                      <DropLabel>Filters</DropLabel>
                      <DropRow active={missingOnly} onClick={() => setMissingOnly((v) => !v)}>Missing contact info</DropRow>
                      <DropRow active={activeOnly} onClick={() => setActiveOnly((v) => !v)}>Active only</DropRow>
                    </Drop>
                  </div>
                </>
              }
            />
          </div>

          {/* the roll-locked roster */}
          <div className="d8-stag mx-auto flex w-full max-w-xl flex-col gap-2 px-4 pb-6 pt-4">
            {rosterQ.isLoading
              ? [1, 2, 3, 4, 5, 6].map((i) => <Skel key={i} className="h-[62px] w-full rounded-full" />)
              : roster.map(({ s, roll }) => (
                <RosterRow key={s.id} s={s} roll={roll} onClick={() => setDetailId(s.id)} />
              ))}
            {!rosterQ.isLoading && roster.length === 0 && (
              <EmptyState
                icon={Users}
                text={q.trim() || missingOnly ? "No students match" : "No students in this section yet"}
                hint={q.trim() || missingOnly ? "Try clearing the search or filters." : "Enroll the first student below."}
              />
            )}

            {/* Add Student — bottom of the scrollable list */}
            <button type="button" className="d8-add-student" onClick={() => setModal("student")} aria-label="Add a student">
              <UserPlus size={19} strokeWidth={2.3} aria-hidden />
              <span className="flex-1 text-center text-[16px] font-extrabold tracking-[0.02em]">Add Student</span>
              <ChevronRight size={20} strokeWidth={2.5} aria-hidden />
            </button>
          </div>
        </div>
      )}

      {/* ============ THE GREEN DOUBLE-BORDER DOSSIER POPUP ============ */}
      <D8Popup
        open={!!detailId}
        onClose={() => setDetailId(null)}
        variant="green"
        maxW={520}
        maxH={82}
        title={<span style={{ color: "#ffffff" }}>{detail ? personName(detail.student.fullName) : detailQ.isLoading ? "Loading…" : "Student"}</span>}
        subtitle={
          detail ? (
            <span style={{ color: "rgba(255,255,255,0.66)" }}>
              Roll {detail.enrollment.rollNumber} · {detail.enrollment.sectionLabel} · {detailQ.isSuccess ? yearId : ""}
            </span>
          ) : (
            <span style={{ color: "rgba(255,255,255,0.66)" }}>Dossier</span>
          )
        }
        medallion={
          <Gel size={40} color="#22c55e" color2="#15803d" glow="rgba(34,197,94,0.5)">
            {detail ? <Avatar name={detail.student.fullName} color={detail.student.avatarColor} size={30} /> : <Users size={18} strokeWidth={2.3} />}
          </Gel>
        }
        ariaLabel="Student dossier"
      >
        <div
          className="d8-green-scope"
          data-t={theme}
          style={{
            background: "var(--pop-bg)",
            border: "1px solid var(--pop-edge)",
            borderRadius: 18,
            padding: 16,
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.18), 0 10px 26px rgba(0,0,0,0.22)",
          }}
        >
          {detailQ.isLoading || !detail ? (
            detailQ.isError ? (
              <EmptyState icon={Users} text="Could not load this student" hint="The dossier service did not answer. Close and try again." />
            ) : (
              <div className="space-y-3">
                <Skel className="h-9 w-full rounded-full" />
                <Skel className="h-24 w-full rounded-2xl" />
                <Skel className="h-40 w-full rounded-2xl" />
                <Skel className="h-32 w-full rounded-2xl" />
              </div>
            )
          ) : (
            <GreenDossier d={detail} yearId={detail.enrollment.yearId} />
          )}
        </div>
      </D8Popup>

      {/* ============ ADD POPUPS ============ */}
      <AddGradeModal
        open={modal === "grade"}
        onClose={() => setModal(null)}
        onDone={() => { setModal(null); invalidateAll(); }}
      />
      <AddSectionModal
        grade={liveGrade}
        open={modal === "section"}
        onClose={() => setModal(null)}
        onDone={() => { setModal(null); invalidateAll(); }}
      />
      <AddStudentModal
        section={liveSection}
        yearId={yearId}
        open={modal === "student"}
        onClose={() => setModal(null)}
        onDone={() => { setModal(null); invalidateAll(); }}
      />
    </>
  );
}
