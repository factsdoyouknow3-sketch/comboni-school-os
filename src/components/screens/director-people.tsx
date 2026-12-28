"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity, AlertTriangle, ArrowLeftRight, ArrowRightLeft, ArrowUpDown, Atom, Award, Ban,
  BookOpen, Briefcase, Calculator, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CircleHelp, Church, Copy, Dna, DoorOpen, Eye, EyeOff, FlaskConical, Globe, Globe2,
  GraduationCap, History, Images, KeyRound, Landmark, Languages, Layers, Leaf, Loader2, Medal,
  Monitor, Newspaper, NotebookPen, Phone, Plus, RotateCcw, Save, Scale, Search, ShieldAlert,
  Sigma, TrendingUp, Trash2, UserPlus, Users, Volleyball, X,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ZoneScreen, Pod, Pill, EmptyState, ErrorState, SkeletonBlock, fmtNum, fmtWhen } from "./director-kit";
import "./director-os.css";

/* ============================================================
   PEOPLE & ROSTER STUDIO — emerald zone.
   Two 4-level drill-downs:
     STUDENTS  years → grades → sections → roster → profile
     TEACHERS  subjects → teachers → dossier
   Roster reorder (easy rearrange), batch enroll, access codes,
   multi-year history, live rollups and the auto-stacking
   conduct ledger. Zero prose, 44px targets, no AI anywhere.
   ============================================================ */

type Tab = "students" | "teachers";
type StudentStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED" | "TRANSFERRED" | "GRADUATED" | "INACTIVE";
type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number }>;

type StudentRow = {
  id: string; fullName: string; sex: "M" | "F"; status: StudentStatus;
  avatarColor: string | null; hasCode: boolean; sectionId: string | null; sectionLabel: string;
  gradeLevel: number | null; room: string | null; rollNumber: number | null; guardianPhone: string | null;
};
type TeacherRow = {
  id: string; fullName: string; title: string; subjectTaught: string;
  avatarColor: string | null; hasCode: boolean; classes: number;
  homeroom: string | null; phone: string | null; canPostNews: boolean; canPostGallery: boolean;
};
type SectionRow = {
  id: string; label: string; gradeLevel: number; stream: string;
  room: string | null; classTeacher: string | null; students: number;
};
type PeopleData = {
  yearId: string; students: StudentRow[]; teachers: TeacherRow[]; sections: SectionRow[];
  counts: { students: number; teachers: number; sections: number };
};
type NewStudent = { fullName: string; sex: string; gradeLevel: number; section: string; guardianPhone?: string };
type CreatedStudent = { id: string; name: string; class: string; roll: number; email: string; accessCode: string; tempPassword: string };
type SkippedRow = { name: string; reason: string };
type StudentsResult = { created: CreatedStudent[]; skipped: SkippedRow[] };
type TeacherCreated = { id: string; name: string; subject: string; email: string; accessCode: string; tempPassword: string };

type YearRow = { id: string; name: string; startDate: string; endDate: string; isCurrent: boolean; terms: number; enrollments: number; assignments: number };
type YearsData = { years: YearRow[] };

type GradeSection = { id: string; name: string; label: string; room: string | null; students: number };
type GradeRow = { id: string; level: number; name: string; stream: string; students: number; sections: GradeSection[] };
type GradesData = { grades: GradeRow[] };

type SubjectLike = { id: string; name: string; code: string; color: string; icon: string };
type TeacherRef = { id: string; fullName: string; title: string };
type RowRef = { id: string; subject: SubjectLike; teacher: TeacherRef | null };
type SectionCard = { id: string; label: string; stream: string; room: string | null; classTeacher: TeacherRef | null; students: number; subjects: RowRef[] };
type SectionsData = { sections: SectionCard[] };
type SubjectCard = { id: string; name: string; code: string; color: string; icon: string; description: string | null; classes: number; sectionIds: string[] };
type SubjectsData = { yearId: string; subjects: SubjectCard[] };

type HistoryYear = {
  yearId: string; isCurrent: boolean; gradeLevel: number; sectionId: string; sectionLabel: string;
  rollNumber: number | null; room: string | null; classTeacher: string | null;
  average: number | null; attendanceRate: number | null; conductScore: number | null;
  conductTicks: number; late: number | null; absent: number | null;
};
type Achievement = { id: string; title: string; description: string | null; tier: string; icon: string | null; date: string };
type StudentHistory = {
  student: {
    id: string; fullName: string; firstName: string; sex: "M" | "F"; photo: string | null;
    status: StudentStatus; guardianName: string | null; guardianPhone: string | null;
    address: string | null; email: string | null; avatarColor: string | null;
  };
  access: { code: string | null; status: string; lastUsedAt: string | null; mustResetPassword: boolean; yearBound: string | null };
  current: { sectionId: string; sectionLabel: string; rollNumber: number | null; room: string | null; stream: string; classTeacher: string | null; yearId: string } | null;
  years: HistoryYear[];
  achievements: Achievement[];
  guardians: { relation: string; name: string; email: string }[];
  conductRules: { key: string; label: string; weight: number }[];
};

type ConductRecord = {
  id: string; studentId: string; studentName: string; date: string; severity: string;
  severityLabel: string; reason: string; adminNote: string | null; status: string;
  voidReason: string | null; recordedBy: string; createdAt: string; updatedAt: string;
};
type ConductData = {
  yearId: string;
  records: ConductRecord[];
  summary: { score: number; startingScore: number; active: number; voided: number; lastTick: string | null } | null;
  rules: { startingScore: number; tiers: { key: string; label: string; weight: number }[] };
};

type CodeRow = {
  userId: string; name: string; role: string; code: string | null; status: string;
  scope: string; personId: string | null; yearBound: string | null;
  signedIn: boolean; mustResetPassword: boolean; createdAt: string;
};
type CodesData = { yearId: string; rows: CodeRow[]; counts: Record<string, number> };

type DossierSection = { id: string; label: string; gradeLevel: number; stream: string; room: string | null; roster: number; classTeacher: { id: string; fullName: string } | null };
type PortfolioEntry = {
  assignmentId: string; subject: SubjectLike; section: DossierSection; lessonsPerWeek: number;
  pipeline: { drafts: number; review: number; published: number };
};
type HomeroomCard = { sectionId: string; label: string; room: string | null; rosterSize: number; classAverage: number | null; students: { id: string; fullName: string; rollNumber: number | null; status: string }[] };
type TeacherDossier = {
  teacher: {
    id: string; fullName: string; title: string; subjectTaught: string; userId: string | null;
    canPostGallery: boolean; canPostNews: boolean; email: string | null; phone: string | null;
    avatarColor: string | null; role: string; memberSince: string;
  };
  portfolio: PortfolioEntry[];
  homeroom: HomeroomCard[];
  rollup: {
    overall: { academic: number | null; conduct: number | null; students: number };
    sections: { sectionId: string; label: string; roster: number; academic: number | null; conduct: number | null }[];
  };
  totals: { sections: number; subjects: number; studentsReached: number; weeklyLessons: number; assessments: number; published: number; corrections: number; requestsHandled: number };
};

/* ---------- constants ---------- */

const STUDENT_STATUSES: StudentStatus[] = ["ACTIVE", "SUSPENDED", "ARCHIVED", "TRANSFERRED", "GRADUATED", "INACTIVE"];
const STATUS_FILTERS: { v: "ALL" | StudentStatus; label: string }[] = [
  { v: "ALL", label: "All" },
  { v: "ACTIVE", label: "Active" },
  { v: "SUSPENDED", label: "Suspended" },
  { v: "TRANSFERRED", label: "Transferred" },
  { v: "GRADUATED", label: "Graduated" },
  { v: "INACTIVE", label: "Inactive" },
  { v: "ARCHIVED", label: "Archived" },
];

const SUBJECT_ICONS: Record<string, IconCmp> = {
  Sigma, Atom, FlaskConical, Dna, BookOpen, Scale, Globe2, Landmark, TrendingUp,
  Briefcase, Monitor, Volleyball, Church, Languages, Calculator, Leaf, Globe,
};
const CREATE_SWATCHES = ["#4f46e5", "#059669", "#d97706", "#2563eb", "#e0446c", "#a21d74", "#0d9488", "#27417c"];
const CREATE_ICONS: [string, IconCmp][] = [
  ["BookOpen", BookOpen], ["FlaskConical", FlaskConical], ["Calculator", Calculator],
  ["Leaf", Leaf], ["Scale", Scale], ["Globe", Globe],
];
type SubjectDraft = { name: string; code: string; color: string; icon: string; description: string };
const SUBJECT_DEFAULT: SubjectDraft = { name: "", code: "", color: "#d97706", icon: "BookOpen", description: "" };

const TICK_TEMPLATES = [
  "Uniform worn incorrectly",
  "Late to morning assembly",
  "Phone use in class",
  "Disrespect toward classmate",
  "Skipping study session",
  "Fighting during break",
  "Cheating during a test",
];

const STREAMS = ["General", "Natural Science", "Social Science"];

/** grade tile silhouettes — a 3-cycle so no two adjacent tiles match */
const GRADE_SHAPES = ["dx-clay--hero", "dx-clay--asym", "dx-clay--sq"];
/** grade tile hues — distinct color families so the big stack never repeats */
const GRADE_HUES: [string, string][] = [
  ["#059669", "#047857"], // emerald
  ["#d97706", "#9a5d07"], // amber-gold
  ["#7c3aed", "#5b21b6"], // violet
  ["#e11d48", "#be123c"], // rose
];
/** section tile hues — a 4-cycle of zone accents (adjacent never repeat) */
const SECTION_HUES: [string, string][] = [
  ["#059669", "#047857"],
  ["#0d9488", "#0f766e"],
  ["#d97706", "#9a5d07"],
  ["#2563eb", "#1d4ed8"],
];
const GOLD_VARS: React.CSSProperties = { ["--zx" as string]: "#d97706", ["--zx-deep" as string]: "#9a5d07" } as React.CSSProperties;
const DANGER_VARS: React.CSSProperties = { ["--zx" as string]: "#b3261e", ["--zx-deep" as string]: "#8c1d16" } as React.CSSProperties;
const TIER_VARS: Record<string, React.CSSProperties> = {
  GOLD: { ["--zx" as string]: "#d97706", ["--zx-deep" as string]: "#9a5d07" } as React.CSSProperties,
  SILVER: { ["--zx" as string]: "#64748b", ["--zx-deep" as string]: "#475569" } as React.CSSProperties,
  BRONZE: { ["--zx" as string]: "#92643a", ["--zx-deep" as string]: "#6f4a29" } as React.CSSProperties,
};

const hueVars = (zx: string, deep: string): React.CSSProperties =>
  ({ ["--zx" as string]: zx, ["--zx-deep" as string]: deep }) as React.CSSProperties;

/* ---------- tiny local helpers ---------- */

function initialsOf(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return (((w[0]?.[0] ?? "") + (w[1]?.[0] ?? "")).toUpperCase() || "?");
}

function Avatar({ name, color, size = 30 }: { name: string; color: string | null; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full text-[10px] font-extrabold uppercase text-white"
      style={{ backgroundColor: color || "var(--zx)", width: size, height: size }}
      aria-hidden
    >
      {initialsOf(name)}
    </span>
  );
}

const statusTone = (s: StudentStatus): "ok" | "warn" | "fix" =>
  s === "ACTIVE" ? "ok" : s === "SUSPENDED" || s === "INACTIVE" ? "warn" : "fix";

const sevTone = (key: string): "zone" | "warn" | "fix" =>
  key === "MINOR" ? "zone" : key === "MODERATE" ? "warn" : "fix";

function conductBandOf(score: number, starting: number): { label: string; tone: "ok" | "zone" | "warn" | "fix" } {
  const rel = score / Math.max(1, starting);
  if (rel >= 0.95) return { label: "Exemplary", tone: "ok" };
  if (rel >= 0.85) return { label: "Commendable", tone: "ok" };
  if (rel >= 0.7) return { label: "Good", tone: "zone" };
  if (rel >= 0.5) return { label: "Needs Attention", tone: "warn" };
  return { label: "Serious Concern", tone: "fix" };
}

function fmtDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const todayISO = (): string => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
};

/** Paste-batch parser: `Full Name, M, 11, A[, guardianPhone]` per line. */
function parseBatch(text: string, sections: SectionRow[]): { ok: NewStudent[]; err: { line: number; error: string }[] } {
  const ok: NewStudent[] = [];
  const err: { line: number; error: string }[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const t = raw.trim();
    if (!t) return;
    const line = i + 1;
    const p = t.split(",").map((x) => x.trim());
    const name = p[0] ?? "";
    const sex = (p[1] ?? "").toUpperCase();
    const secRaw = p[3] ?? "";
    if (!name) { err.push({ line, error: "missing name" }); return; }
    if (sex !== "M" && sex !== "F") { err.push({ line, error: "sex must be M or F" }); return; }
    const grade = Number(p[2]);
    if (!Number.isInteger(grade)) { err.push({ line, error: "grade not a number" }); return; }
    const sec = sections.find((x) => x.label.toLowerCase() === secRaw.toLowerCase());
    if (!sec) { err.push({ line, error: `unknown section "${secRaw}"` }); return; }
    if (sec.gradeLevel !== grade) { err.push({ line, error: `grade ${grade} is not ${sec.label}` }); return; }
    ok.push({ fullName: name, sex, gradeLevel: grade, section: sec.label, ...(p[4] ? { guardianPhone: p[4] } : {}) });
  });
  return { ok, err };
}

/* ---------- hydration-safe mounted flag + body scroll lock ---------- */

const subscribeNoop = () => () => {};
function useMounted(): boolean {
  return React.useSyncExternalStore(subscribeNoop, () => true, () => false);
}

let sheetDepth = 0;
function useSheetLock(active = true) {
  React.useEffect(() => {
    if (!active) return;
    sheetDepth += 1;
    document.body.style.overflow = "hidden";
    return () => {
      sheetDepth = Math.max(0, sheetDepth - 1);
      if (sheetDepth === 0) document.body.style.overflow = "";
    };
  }, [active]);
}

function useCopy() {
  const { toast } = useToast();
  return React.useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied" });
    } catch {
      toast({ title: "Copy failed", description: "Clipboard is unavailable here." });
    }
  }, [toast]);
}

/* ---------- micro kit pieces (clay language only) ---------- */

function BottomSheet({ open, title, onClose, children }: {
  open: boolean; title: string; onClose: () => void; children: React.ReactNode;
}) {
  const mounted = useMounted();
  useSheetLock(open);
  if (!open || !mounted) return null;
  /* portaled to <body> so the sheet's z-index competes globally with the
     bottom dock (z-40) — rendering inline would trap it inside the
     .spatial-screen isolated stacking context and let the dock paint over it */
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-3 pb-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={onClose} />
      <div className="dx-clay dx-clay--sq relative max-h-[86vh] w-full max-w-[560px] overflow-y-auto p-4">
        <div className="mb-3 flex items-center gap-2">
          <p className="dx-overline min-w-0 flex-1 truncate">{title}</p>
          <button type="button" className="dx-pill dx-press h-11 w-11 justify-center" aria-label="Close sheet" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Full-screen portal sheet (student & teacher dossiers) — max-w-2xl, full height. */
function PortalSheet({ header, onClose, children }: {
  header: React.ReactNode; onClose: () => void; children: React.ReactNode;
}) {
  const mounted = useMounted();
  useSheetLock();
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex justify-center bg-black/55 sm:p-4" role="dialog" aria-modal="true" aria-label="Profile">
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={onClose} />
      <div className="dx-root dx-z--emerald relative flex h-full w-full max-w-2xl flex-col sm:h-[min(94dvh,940px)]">
        <div className="dx-clay flex h-full min-h-0 flex-col overflow-hidden rounded-none! sm:rounded-[28px]!">
          <div className="dx-glass z-10 shrink-0 rounded-none! border-x-0 border-t-0 p-3!">
            {header}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 pb-[calc(18px+env(safe-area-inset-bottom,0px))]">
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Seg<T extends string>({ value, options, onChange }: {
  value: T; options: { v: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="dx-seg shrink-0">
      {options.map((o) => (
        <button key={o.v} type="button" className={cn("h-11", value === o.v && "dx-on")} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="dx-overline mb-1 block">{label}</span>
      {children}
    </label>
  );
}

/** A clay card with the small overline title used across the profile sheets. */
function SheetCard({ title, icon: Icon, children }: { title: string; icon?: IconCmp; children: React.ReactNode }) {
  return (
    <section className="dx-clay dx-clay--sq p-3 sm:p-4">
      <div className="mb-2.5 flex items-center gap-2">
        {Icon && (
          <span className="dx-gem dx-gem--sm">
            <Icon className="h-4 w-4" strokeWidth={2.2} />
          </span>
        )}
        <p className="dx-overline min-w-0 flex-1 truncate">{title}</p>
      </div>
      {children}
    </section>
  );
}

function Confirm({ open, title, body, confirmLabel, destructive, onOpenChange, onConfirm }: {
  open: boolean; title: string; body: string; confirmLabel: string;
  destructive?: boolean; onOpenChange: (o: boolean) => void; onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="z-[90]">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11">Not yet</AlertDialogCancel>
          <AlertDialogAction
            className={cn("h-11", destructive && "border-destructive bg-destructive text-white hover:bg-destructive/90")}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** 44px tactile switch rail (news / gallery permissions). */
function TactileSwitch({ on, busy, onToggle, icon: Icon, label }: {
  on: boolean; busy?: boolean; onToggle: () => void; icon: IconCmp; label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="dx-radar-row dx-press h-11 w-full"
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={2.2} />
      <span className="min-w-0 flex-1 truncate text-left text-[12px] font-bold text-[color:var(--dx-ink)]">{label}</span>
      {busy ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2.4} />
      ) : (
        <span
          className={cn("relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors", on ? "bg-[color:var(--zx)]" : "bg-black/20 dark:bg-white/25")}
          aria-hidden
        >
          <span className={cn("absolute top-[3px] h-5 w-5 rounded-full bg-white shadow-md transition-all", on ? "left-[23px]" : "left-[3px]")} />
        </span>
      )}
    </button>
  );
}

/** Mini inline SVG sparkline — stroke currentColor, no libs. */
function Sparkline({ values }: { values: number[] }) {
  const w = 128;
  const h = 36;
  const pad = 4;
  if (values.length < 2) {
    return <span className="self-center text-[10px] font-bold uppercase tracking-[0.12em] text-[color:var(--dx-ink-2)]">needs 2+ years</span>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [
    pad + (i * (w - 2 * pad)) / (values.length - 1),
    h - pad - ((v - min) / span) * (h - 2 * pad),
  ]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-32 shrink-0 text-[color:var(--zx)]" aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={2.4} fill="currentColor" />
      ))}
    </svg>
  );
}

type Credential = { name: string; sub: string; roll: string; email: string; accessCode: string; tempPassword: string };

function CredentialCard({ created, skipped, onCopy }: { created: Credential[]; skipped: SkippedRow[]; onCopy: (t: string) => void }) {
  const line = (c: Credential) =>
    `${c.name} · ${c.sub}${c.roll ? ` · roll ${c.roll}` : ""}\nEmail: ${c.email}\nAccess code: ${c.accessCode}\nTemp password: ${c.tempPassword}`;
  return (
    <div className="dx-glass mt-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="dx-overline">Credentials · <span className="dx-num">{created.length}</span></p>
        {created.length > 0 && <Pod label="Copy all" icon={Copy} soft onClick={() => onCopy(created.map(line).join("\n\n"))} />}
      </div>
      <div className="mt-2 space-y-2">
        {created.map((c) => (
          <div key={c.accessCode} className="dx-radar-row">
            <span className="dx-gem dx-gem--sm shrink-0"><KeyRound className="h-3.5 w-3.5" strokeWidth={2.2} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-extrabold text-[color:var(--dx-ink)]">{c.name}</span>
              <span className="dx-num block truncate text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">{c.sub}{c.roll ? ` · roll ${c.roll}` : ""}</span>
              <span className="block truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]">{c.email}</span>
              <span className="dx-num block truncate font-mono text-[10.5px] font-bold text-[color:var(--zx-ink)]">{c.accessCode} · {c.tempPassword}</span>
            </span>
            <button type="button" className="dx-pill dx-press h-11 w-11 shrink-0 justify-center" aria-label={`Copy credentials for ${c.name}`} onClick={() => onCopy(line(c))}>
              <Copy className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        ))}
        {skipped.map((s, i) => (
          <div key={`${s.name}-${i}`} className="flex items-center gap-1.5">
            <Pill tone="warn" className="max-w-[120px] truncate">{s.name}</Pill>
            <span className="min-w-0 flex-1 truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]">{s.reason}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   STUDENT PROFILE — Level 3 full-screen portal.
   Identity · access code · multi-year history · news & gallery ·
   the auto-stacking conduct ledger.
   ============================================================ */

function StudentProfile({ student, onClose }: { student: StudentRow; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const copy = useCopy();
  const studentId = student.id;
  const name12 = student.fullName.slice(0, 12);

  /* ---- data ---- */
  const historyQ = useQuery<StudentHistory>({
    queryKey: ["student-history", studentId],
    queryFn: () => api<StudentHistory>(`/api/admin/students/${encodeURIComponent(studentId)}/history`),
    staleTime: 15_000,
  });
  const conductQ = useQuery<ConductData>({
    queryKey: ["conduct", "student", studentId],
    queryFn: () => api<ConductData>(`/api/admin/conduct?studentId=${encodeURIComponent(studentId)}`),
    staleTime: 10_000,
  });
  /* the vault has no person filter — find the student's user row by name,
     falling back to the student id as the needle (personId match decides) */
  const codesQ = useQuery<CodeRow | null>({
    queryKey: ["codes", "student", studentId, name12],
    queryFn: async (): Promise<CodeRow | null> => {
      const first = await api<CodesData>(`/api/admin/codes?role=STUDENT&q=${encodeURIComponent(name12)}`);
      const hit = first.rows.find((r) => r.personId === studentId);
      if (hit) return hit;
      const second = await api<CodesData>(`/api/admin/codes?role=STUDENT&q=${encodeURIComponent(studentId)}`);
      return second.rows.find((r) => r.personId === studentId) ?? null;
    },
    staleTime: 15_000,
  });

  const st = historyQ.data?.student ?? null;
  const codeRow = codesQ.data ?? null;
  const access = historyQ.data?.access ?? null;
  const rules = conductQ.data?.rules ?? null;
  const tiers = rules?.tiers ?? [];
  const summary = conductQ.data?.summary ?? null;

  const invalidateStudent = () => {
    void qc.invalidateQueries({ queryKey: ["student-history", studentId] });
    void qc.invalidateQueries({ queryKey: ["conduct", "student", studentId] });
    void qc.invalidateQueries({ queryKey: ["codes", "student", studentId, name12] });
    void qc.invalidateQueries({ queryKey: ["director-people"] });
    void qc.invalidateQueries({ queryKey: ["director-home"] });
  };

  /* ---- 1. identity draft (derived during render — keyed mount, no effect) ---- */
  const [ident, setIdent] = React.useState<{ fullName: string; sex: string; guardianName: string; guardianPhone: string; address: string } | null>(null);
  const [identSeeded, setIdentSeeded] = React.useState(false);
  if (st && !identSeeded) {
    setIdentSeeded(true);
    setIdent({
      fullName: st.fullName, sex: st.sex,
      guardianName: st.guardianName ?? "", guardianPhone: st.guardianPhone ?? "", address: st.address ?? "",
    });
  }

  const identDirty = !!st && !!ident && (
    ident.fullName !== st.fullName ||
    ident.sex !== st.sex ||
    ident.guardianName !== (st.guardianName ?? "") ||
    ident.guardianPhone !== (st.guardianPhone ?? "") ||
    ident.address !== (st.address ?? "")
  );

  const saveIdent = useMutation({
    mutationFn: (v: { fullName?: string; sex?: string; guardianName?: string | null; guardianPhone?: string | null; address?: string | null }) =>
      api<{ done: boolean }>("/api/admin/people", { method: "PATCH", body: JSON.stringify({ kind: "student", id: studentId, ...v }) }),
    onSuccess: () => { invalidateStudent(); toast({ title: "Student saved" }); },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  function submitIdent() {
    if (!st || !ident) return;
    const v: { fullName?: string; sex?: string; guardianName?: string | null; guardianPhone?: string | null; address?: string | null } = {};
    if (ident.fullName !== st.fullName) v.fullName = ident.fullName.trim();
    if (ident.sex !== st.sex) v.sex = ident.sex;
    if (ident.guardianName !== (st.guardianName ?? "")) v.guardianName = ident.guardianName.trim() || null;
    if (ident.guardianPhone !== (st.guardianPhone ?? "")) v.guardianPhone = ident.guardianPhone.trim() || null;
    if (ident.address !== (st.address ?? "")) v.address = ident.address.trim() || null;
    if (Object.keys(v).length === 0) return;
    saveIdent.mutate(v);
  }

  /* ---- status (confirm when it removes the student from live averages) ---- */
  const [confirmStatus, setConfirmStatus] = React.useState<StudentStatus | null>(null);
  const statusMut = useMutation({
    mutationFn: (v: { status: StudentStatus }) =>
      api<{ done: boolean }>("/api/admin/people", { method: "PATCH", body: JSON.stringify({ kind: "student", id: studentId, status: v.status }) }),
    onSuccess: (_r, v) => {
      invalidateStudent(); setConfirmStatus(null);
      toast({ title: `Status set to ${v.status.toLowerCase()}` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- 2. access code ---- */
  const [codeShown, setCodeShown] = React.useState(false);
  const [codeConfirm, setCodeConfirm] = React.useState<"rotate" | "revoke" | null>(null);
  const codeMut = useMutation({
    mutationFn: (v: { userId: string; action: "rotate" | "revoke" }) =>
      api<{ done: boolean; code?: string }>("/api/admin/codes", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      invalidateStudent(); setCodeConfirm(null);
      toast({ title: v.action === "rotate" ? "Access code rotated" : "Access code revoked" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- 3. multi-year history ---- */
  const years = historyQ.data?.years ?? [];
  const [histYearId, setHistYearId] = React.useState("");
  const histSel = years.find((y) => y.yearId === histYearId) ?? years[0] ?? null;
  const sparkVals = [...years]
    .sort((a, b) => a.yearId.localeCompare(b.yearId))
    .map((y) => y.average)
    .filter((v): v is number => v != null);

  /* ---- 4. news & gallery (commendations) ---- */
  const delAch = useMutation({
    mutationFn: (id: string) => api<{ done: boolean }>(`/api/admin/commendations?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["student-history", studentId] });
      void qc.invalidateQueries({ queryKey: ["director-home"] });
      toast({ title: "Commendation removed" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- 5. conduct ledger — the auto-stacking tick composer ---- */
  const [optimisticTicks, setOptimisticTicks] = React.useState<ConductRecord[]>([]);
  const serverRecords = conductQ.data?.records ?? [];
  const conductRecords = React.useMemo(() => {
    const serverIds = new Set(serverRecords.map((r) => r.id));
    return [...optimisticTicks.filter((r) => !serverIds.has(r.id)), ...serverRecords]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [optimisticTicks, serverRecords]);

  const [tickDate, setTickDate] = React.useState(todayISO());
  const [tickSeverity, setTickSeverity] = React.useState("");
  const [tickReason, setTickReason] = React.useState("");
  const [tickNote, setTickNote] = React.useState("");
  const [tickNoteOpen, setTickNoteOpen] = React.useState(false);
  const [tickError, setTickError] = React.useState("");
  const [slotNonce, setSlotNonce] = React.useState(0);

  const tickMut = useMutation({
    mutationFn: (v: { date: string; severity: string; reason: string; adminNote?: string }) =>
      api<{ record: { id: string; date: string; severity: string; reason: string } }>("/api/admin/conduct", {
        method: "POST",
        body: JSON.stringify({ studentId, ...v }),
      }),
    onSuccess: (r, v) => {
      const label = tiers.find((t) => t.key === v.severity)?.label ?? v.severity;
      setOptimisticTicks((prev) => [...prev, {
        id: r.record.id, studentId, studentName: student.fullName, date: r.record.date,
        severity: r.record.severity, severityLabel: label, reason: r.record.reason,
        adminNote: v.adminNote ?? null, status: "ACTIVE", voidReason: null,
        recordedBy: "Director", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      }]);
      setTickSeverity(""); setTickReason(""); setTickNote(""); setTickNoteOpen(false); setTickError("");
      setSlotNonce((n) => n + 1); /* remount the slot → autoFocus the next reason input */
      invalidateStudent();
      toast({ title: "Conduct tick recorded" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  function submitTick() {
    if (!tickSeverity) { setTickError("pick a severity"); return; }
    if (tickReason.trim().length < 3) { setTickError("reason must be 3–240 characters"); return; }
    setTickError("");
    tickMut.mutate({ date: tickDate, severity: tickSeverity, reason: tickReason.trim(), adminNote: tickNote.trim() || undefined });
  }

  /* conduct edit (audit note mandatory) */
  const [editId, setEditId] = React.useState<string | null>(null);
  const [editDate, setEditDate] = React.useState("");
  const [editSeverity, setEditSeverity] = React.useState("");
  const [editReason, setEditReason] = React.useState("");
  const [editNote, setEditNote] = React.useState("");
  const [editAudit, setEditAudit] = React.useState("");
  const [editError, setEditError] = React.useState("");

  const editMut = useMutation({
    mutationFn: (v: { id: string; date: string; severity: string; reason: string; adminNote: string | null; auditNote: string }) =>
      api<{ done: boolean }>("/api/admin/conduct", {
        method: "PATCH",
        body: JSON.stringify({ id: v.id, action: "edit", date: v.date, severity: v.severity, reason: v.reason, adminNote: v.adminNote, auditNote: v.auditNote }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["conduct", "student", studentId] });
      void qc.invalidateQueries({ queryKey: ["student-history", studentId] });
      setEditId(null); setEditError("");
      toast({ title: "Conduct record edited" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  function openEdit(r: ConductRecord) {
    setEditId(r.id);
    setEditDate(r.date.slice(0, 10));
    setEditSeverity(r.severity);
    setEditReason(r.reason);
    setEditNote(r.adminNote ?? "");
    setEditAudit("");
    setEditError("");
  }

  function submitEdit() {
    if (editReason.trim().length < 3) { setEditError("reason must be 3–240 characters"); return; }
    if (editAudit.trim().length < 3) { setEditError("audit note is mandatory (3+ characters)"); return; }
    setEditError("");
    editMut.mutate({ id: editId!, date: editDate, severity: editSeverity, reason: editReason.trim(), adminNote: editNote.trim() || null, auditNote: editAudit.trim() });
  }

  /* conduct void (void reason mandatory) */
  const [voidId, setVoidId] = React.useState<string | null>(null);
  const [voidReason, setVoidReason] = React.useState("");
  const voidRec = conductRecords.find((r) => r.id === voidId) ?? null;
  const voidMut = useMutation({
    mutationFn: () =>
      api<{ done: boolean }>("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: voidId, action: "void", voidReason: voidReason.trim() }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["conduct", "student", studentId] });
      void qc.invalidateQueries({ queryKey: ["student-history", studentId] });
      setVoidId(null); setVoidReason("");
      toast({ title: "Conduct record voided" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const liveStatus: StudentStatus = st?.status ?? student.status;
  const configLine = tiers.length ? tiers.map((t) => `${t.label} −${t.weight}`).join(" · ") : "";
  const band = summary ? conductBandOf(summary.score, summary.startingScore) : null;

  return (
    <PortalSheet
      onClose={onClose}
      header={
        <div className="flex items-center gap-2.5">
          <Avatar name={student.fullName} color={student.avatarColor} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-extrabold text-[color:var(--zx-ink)]" title={student.fullName}>{student.fullName}</p>
            <p className="dx-num truncate text-[10px] font-semibold text-[color:var(--dx-ink-2)]">
              {studentId} · {student.sectionLabel}{student.rollNumber != null ? ` · roll ${String(student.rollNumber).padStart(2, "0")}` : ""}{student.room ? ` · ${student.room}` : ""}
            </p>
          </div>
          <Pill tone={statusTone(liveStatus)}>{liveStatus.toLowerCase()}</Pill>
          <button type="button" className="dx-pill dx-press h-11 w-11 shrink-0 justify-center" aria-label="Close profile" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {/* ---- 1. identity ---- */}
        <SheetCard title="Identity" icon={Users}>
          {historyQ.isLoading ? (
            <div className="space-y-1.5">{[0, 1, 2].map((i) => <SkeletonBlock key={i} className="h-11" />)}</div>
          ) : !st || !ident ? (
            <EmptyState icon={Users} title="Record unavailable" />
          ) : (
            <div className="relative space-y-2">
              {identDirty && <span className="dx-dirty" aria-label="Unsaved changes" />}
              <Field label="Full name">
                <input className="dx-input h-11 w-full" value={ident.fullName} onChange={(e) => setIdent({ ...ident, fullName: e.target.value })} title={ident.fullName} />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Sex">
                  <select className="dx-input h-11 w-full" value={ident.sex} onChange={(e) => setIdent({ ...ident, sex: e.target.value })}>
                    <option value="M">M</option>
                    <option value="F">F</option>
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    className="dx-input h-11 w-full"
                    value={liveStatus}
                    aria-label="Student status"
                    onChange={(e) => {
                      const v = e.target.value as StudentStatus;
                      if (v === "ACTIVE") statusMut.mutate({ status: "ACTIVE" });
                      else setConfirmStatus(v);
                    }}
                  >
                    {STUDENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Guardian name">
                <input className="dx-input h-11 w-full" placeholder="—" value={ident.guardianName} onChange={(e) => setIdent({ ...ident, guardianName: e.target.value })} />
              </Field>
              <Field label="Guardian phone">
                <input className="dx-input h-11 w-full" inputMode="tel" placeholder="—" value={ident.guardianPhone} onChange={(e) => setIdent({ ...ident, guardianPhone: e.target.value })} />
              </Field>
              <Field label="Address">
                <input className="dx-input h-11 w-full" placeholder="—" value={ident.address} onChange={(e) => setIdent({ ...ident, address: e.target.value })} />
              </Field>
              <div className="flex items-center justify-between gap-2">
                {identDirty ? <Pill tone="warn" dot>unsaved</Pill> : <span />}
                <Pod
                  label="Save"
                  icon={Check}
                  state={saveIdent.isPending ? "saving" : "idle"}
                  disabled={!identDirty}
                  onClick={submitIdent}
                />
              </div>
            </div>
          )}
        </SheetCard>

        {/* ---- 2. access & login ---- */}
        <SheetCard title="Access & login" icon={KeyRound}>
          {codesQ.isLoading || historyQ.isLoading ? (
            <div className="space-y-1.5">{[0, 1].map((i) => <SkeletonBlock key={i} className="h-11" />)}</div>
          ) : (
            <div className="space-y-2">
              <div className="dx-radar-row">
                <span className="dx-num min-w-0 flex-1 truncate font-mono text-[14px] font-bold tracking-[0.12em] text-[color:var(--zx-ink)]" title={codeRow?.code ?? access?.code ?? "—"}>
                  {codeRow?.code || access?.code
                    ? codeShown
                      ? codeRow?.code ?? access?.code
                      : `•••• •• ${(codeRow?.code ?? access?.code ?? "").slice(-3)}`
                    : "— no code —"}
                </span>
                <button type="button" className="dx-pill dx-press h-11 w-11 shrink-0 justify-center" aria-label={codeShown ? "Hide code" : "Reveal code"} onClick={() => setCodeShown(!codeShown)}>
                  {codeShown ? <EyeOff className="h-4 w-4" strokeWidth={2.2} /> : <Eye className="h-4 w-4" strokeWidth={2.2} />}
                </button>
                <button
                  type="button"
                  className="dx-pill dx-press h-11 w-11 shrink-0 justify-center"
                  aria-label="Copy code"
                  disabled={!(codeRow?.code ?? access?.code)}
                  onClick={() => copy(codeRow?.code ?? access?.code ?? "")}
                >
                  <Copy className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Pill tone={codeRow?.status === "ACTIVE" || access?.status === "ACTIVE" ? "ok" : codeRow?.status === "NO CODE" || access?.status === "REVOKED" ? "fix" : "warn"} dot>
                  {codeRow?.status === "NO CODE" ? "REVOKED" : (codeRow?.status ?? access?.status ?? "—").toLowerCase()}
                </Pill>
                <Pill>last used {fmtWhen(access?.lastUsedAt)}</Pill>
                {codeRow?.yearBound && <Pill>bound {codeRow.yearBound}</Pill>}
                {(codeRow?.mustResetPassword ?? access?.mustResetPassword) ? <Pill tone="warn">must reset password</Pill> : null}
              </div>
              {codeRow ? (
                <div className="flex items-center justify-end gap-2">
                  <Pod label="Rotate" icon={RotateCcw} soft state={codeMut.isPending && codeConfirm === "rotate" ? "saving" : "idle"} onClick={() => setCodeConfirm("rotate")} />
                  <span style={DANGER_VARS} className="inline-flex">
                    <Pod label="Revoke" icon={Ban} soft state={codeMut.isPending && codeConfirm === "revoke" ? "saving" : "idle"} onClick={() => setCodeConfirm("revoke")} />
                  </span>
                </div>
              ) : (
                <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">no user account linked to this student</p>
              )}
            </div>
          )}
        </SheetCard>

        {/* ---- 3. multi-year history ---- */}
        <SheetCard title="Multi-year history" icon={History}>
          {historyQ.isLoading ? (
            <div className="space-y-1.5">{[0, 1].map((i) => <SkeletonBlock key={i} className="h-11" />)}</div>
          ) : years.length === 0 ? (
            <EmptyState icon={History} title="No enrollment history yet" />
          ) : (
            <div className="space-y-2">
              <div className="dx-chiprail">
                {years.map((y) => (
                  <button
                    key={y.yearId}
                    type="button"
                    aria-pressed={histSel?.yearId === y.yearId}
                    className={cn("dx-pill dx-press h-11 shrink-0", histSel?.yearId === y.yearId && "dx-pill--solid")}
                    onClick={() => setHistYearId(y.yearId)}
                  >
                    <span className="dx-num">{y.yearId}{y.isCurrent ? " · now" : ""}</span>
                  </button>
                ))}
              </div>
              <div className="dx-radar-row">
                <span className="min-w-0 flex-1">
                  <span className="dx-overline block">Averages across years</span>
                  <span className="dx-num block text-[11px] font-bold text-[color:var(--dx-ink-2)]">
                    {sparkVals.length ? `${sparkVals[0]} → ${sparkVals[sparkVals.length - 1]}` : "one year on record"}
                  </span>
                </span>
                <Sparkline values={sparkVals} />
              </div>
              {histSel ? (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="dx-radar-row flex-col items-start gap-0.5">
                      <TrendingUp className="h-4 w-4 text-[color:var(--zx)]" strokeWidth={2.2} />
                      <b className="dx-num text-[17px] leading-none text-[color:var(--zx-ink)]">{histSel.average != null ? histSel.average : "—"}</b>
                      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">average</span>
                    </div>
                    <div className="dx-radar-row flex-col items-start gap-0.5">
                      <Activity className="h-4 w-4 text-[color:var(--zx)]" strokeWidth={2.2} />
                      <b className="dx-num text-[17px] leading-none text-[color:var(--zx-ink)]">{histSel.attendanceRate != null ? `${histSel.attendanceRate}%` : "—"}</b>
                      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">attendance</span>
                    </div>
                    <div className="dx-radar-row flex-col items-start gap-0.5">
                      <ShieldAlert className="h-4 w-4 text-[color:var(--zx)]" strokeWidth={2.2} />
                      <b className="dx-num text-[17px] leading-none text-[color:var(--zx-ink)]">{histSel.conductScore ?? "—"}</b>
                      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">conduct</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill>{histSel.sectionLabel}</Pill>
                    {histSel.rollNumber != null && <Pill>roll {histSel.rollNumber}</Pill>}
                    {histSel.room && <Pill>{histSel.room}</Pill>}
                    {histSel.conductTicks > 0 && <Pill tone="warn"><span className="dx-num">{histSel.conductTicks}</span> ticks</Pill>}
                    {histSel.late != null && <Pill tone="warn"><span className="dx-num">{histSel.late}</span> late</Pill>}
                    {histSel.absent != null && <Pill tone="fix"><span className="dx-num">{histSel.absent}</span> absent</Pill>}
                  </div>
                </>
              ) : null}
            </div>
          )}
        </SheetCard>

        {/* ---- 4. news & gallery ---- */}
        <SheetCard title="News & gallery — commendations" icon={Award}>
          {historyQ.isLoading ? (
            <SkeletonBlock className="h-11" />
          ) : (historyQ.data?.achievements ?? []).length === 0 ? (
            <EmptyState icon={Award} title="No commendations yet" hint="the gold-ribbon feed is empty for this student" />
          ) : (
            <div className="space-y-1.5">
              {(historyQ.data?.achievements ?? []).map((a) => (
                <div key={a.id} className="dx-radar-row">
                  <span className="dx-gem dx-gem--sm shrink-0" style={TIER_VARS[a.tier] ?? TIER_VARS.GOLD}>
                    <Medal className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-extrabold text-[color:var(--dx-ink)]" title={a.title}>{a.title}</span>
                    <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.1em] text-[color:var(--dx-ink-2)]">
                      {a.tier} · {fmtDay(a.date)}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="dx-pill dx-press h-11 w-11 shrink-0 justify-center"
                    aria-label={`Remove ${a.title}`}
                    onClick={() => delAch.mutate(a.id)}
                    disabled={delAch.isPending && delAch.variables === a.id}
                  >
                    {delAch.isPending && delAch.variables === a.id ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.4} /> : <Trash2 className="h-4 w-4" strokeWidth={2.2} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </SheetCard>

        {/* ---- 5. conduct report (auto-stacking) ---- */}
        <SheetCard title="Conduct report — auto-stacking ledger" icon={ShieldAlert}>
          {conductQ.isLoading ? (
            <div className="space-y-1.5">{[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-12" />)}</div>
          ) : (
            <div className="space-y-2">
              {summary && band ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone={band.tone} dot className="text-[12px]! px-3! py-1.5!">
                      Conduct <span className="dx-num">{summary.score}</span> / <span className="dx-num">{summary.startingScore}</span>
                    </Pill>
                    <Pill>{band.label}</Pill>
                    <Pill><span className="dx-num">{summary.active}</span> active</Pill>
                    <Pill><span className="dx-num">{summary.voided}</span> voided</Pill>
                  </div>
                  {configLine && (
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">{configLine}</p>
                  )}
                </>
              ) : (
                <Pill dot>no records this year</Pill>
              )}

              <hr className="dx-hairline" />

              {/* record rows — newest first */}
              <div className="space-y-1.5">
                {conductRecords.length === 0 && (
                  <p className="px-1 py-2 text-[11.5px] font-semibold text-[color:var(--dx-ink-2)]">No ticks yet — the slot below records the first one.</p>
                )}
                <AnimatePresence initial={false}>
                  {conductRecords.map((r) => {
                    const voided = r.status === "VOIDED";
                    const editing = editId === r.id;
                    return (
                      <motion.div
                        layout
                        key={r.id}
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className={cn("dx-radar-row items-start!", voided && "opacity-60")}
                      >
                        <Pill tone={sevTone(r.severity)} className="shrink-0">{r.severityLabel}</Pill>
                        <div className="min-w-0 flex-1">
                          <p className={cn("text-[12px] font-bold text-[color:var(--dx-ink)]", voided && "line-through")} title={r.reason}>{r.reason}</p>
                          <p className="dx-num mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-[color:var(--dx-ink-2)]">
                            {fmtDay(r.date)} · by {r.recordedBy}
                          </p>
                          {r.adminNote && (
                            <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[10.5px] font-medium italic text-[color:var(--dx-ink-2)]" title={r.adminNote}>
                              <NotebookPen className="h-3 w-3 shrink-0" strokeWidth={2} />
                              <span className="truncate">internal · {r.adminNote}</span>
                            </p>
                          )}
                          {voided && r.voidReason && (
                            <Pill tone="fix" className="mt-1 max-w-full"><span className="truncate">voided · {r.voidReason}</span></Pill>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button type="button" className="dx-pill dx-press h-11 w-11 justify-center" aria-label={`Edit record ${r.reason}`} onClick={() => (editing ? setEditId(null) : openEdit(r))}>
                            {editing ? <ChevronDown className="h-4 w-4" strokeWidth={2.4} /> : <ChevronRight className="h-4 w-4" strokeWidth={2.4} />}
                          </button>
                          <button
                            type="button"
                            className="dx-pill dx-press h-11 w-11 justify-center"
                            aria-label={`Void record ${r.reason}`}
                            onClick={() => { setVoidId(r.id); setVoidReason(""); }}
                          >
                            <Ban className="h-4 w-4" strokeWidth={2.2} />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              {/* the auto-stack slot — one blank tick always ready */}
              <div className="dx-clay dx-clay--flat p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="dx-overline">New tick</p>
                  {tickError ? <Pill tone="fix" dot>{tickError}</Pill> : <Pill>date · severity · reason</Pill>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    className="dx-input dx-num h-11 w-[150px]! shrink-0"
                    value={tickDate}
                    max={todayISO()}
                    aria-label="Tick date"
                    onChange={(e) => setTickDate(e.target.value)}
                  />
                  <div className="dx-seg min-w-0 max-w-full overflow-x-auto" role="group" aria-label="Severity">
                    {tiers.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        aria-pressed={tickSeverity === t.key}
                        className={cn("h-11 shrink-0", tickSeverity === t.key && "dx-on")}
                        onClick={() => setTickSeverity(t.key)}
                      >
                        {t.label} <span className="dx-num">−{t.weight}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="dx-chiprail mt-2" aria-label="Reason templates">
                  {TICK_TEMPLATES.map((tp) => (
                    <button key={tp} type="button" className="dx-pill dx-press h-11 shrink-0" onClick={() => { setTickReason(tp); setTickError(""); }}>
                      {tp}
                    </button>
                  ))}
                </div>
                <input
                  key={`tick-reason-${slotNonce}`}
                  autoFocus
                  className="dx-input mt-2 h-11 w-full"
                  placeholder="Written reason…"
                  maxLength={240}
                  value={tickReason}
                  aria-label="Reason"
                  onChange={(e) => { setTickReason(e.target.value); setTickError(""); }}
                />
                <button
                  type="button"
                  className="dx-pill dx-press mt-2 h-11 shrink-0"
                  aria-expanded={tickNoteOpen}
                  onClick={() => setTickNoteOpen(!tickNoteOpen)}
                >
                  internal note (optional)
                </button>
                {tickNoteOpen && (
                  <textarea
                    className="dx-input mt-1.5 w-full resize-none"
                    rows={2}
                    placeholder="Visible to staff only…"
                    maxLength={240}
                    value={tickNote}
                    onChange={(e) => setTickNote(e.target.value)}
                  />
                )}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">notifies the student</span>
                  <Pod label="Tick" icon={Check} state={tickMut.isPending ? "saving" : "idle"} onClick={submitTick} />
                </div>
              </div>

              {/* inline edit panel */}
              {editId && (() => {
                const rec = conductRecords.find((r) => r.id === editId);
                if (!rec) return null;
                return (
                  <div className="dx-glass p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="dx-overline min-w-0 flex-1 truncate">Edit tick · {fmtDay(rec.date)}</p>
                      <button type="button" className="dx-pill dx-press h-11 w-11 shrink-0 justify-center" aria-label="Cancel edit" onClick={() => setEditId(null)}>
                        <X className="h-4 w-4" strokeWidth={2.4} />
                      </button>
                    </div>
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input type="date" className="dx-input dx-num h-11 w-[150px]! shrink-0" value={editDate} max={todayISO()} aria-label="Edit date" onChange={(e) => setEditDate(e.target.value)} />
                        <div className="dx-seg min-w-0 max-w-full overflow-x-auto" role="group" aria-label="Edit severity">
                          {tiers.map((t) => (
                            <button key={t.key} type="button" aria-pressed={editSeverity === t.key} className={cn("h-11 shrink-0", editSeverity === t.key && "dx-on")} onClick={() => setEditSeverity(t.key)}>
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <Field label="Reason">
                        <input className="dx-input h-11 w-full" maxLength={240} value={editReason} onChange={(e) => setEditReason(e.target.value)} />
                      </Field>
                      <Field label="Internal note">
                        <input className="dx-input h-11 w-full" maxLength={240} placeholder="—" value={editNote} onChange={(e) => setEditNote(e.target.value)} />
                      </Field>
                      <Field label="Audit note — mandatory">
                        <input className="dx-input h-11 w-full" maxLength={240} placeholder="Why is this record being edited?" value={editAudit} onChange={(e) => setEditAudit(e.target.value)} />
                      </Field>
                      <div className="flex items-center justify-between gap-2">
                        {editError ? <Pill tone="fix" dot>{editError}</Pill> : <span />}
                        <Pod label="Save edit" icon={Check} state={editMut.isPending ? "saving" : "idle"} onClick={submitEdit} />
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </SheetCard>
      </div>

      {/* ---- confirm dialogs ---- */}
      <Confirm
        open={confirmStatus !== null}
        title={`Set status to ${confirmStatus?.toLowerCase() ?? ""}?`}
        body="This student leaves the live averages — attendance, conduct and academic rollups stop counting them until they return to ACTIVE."
        confirmLabel="Change status"
        destructive
        onOpenChange={(o) => { if (!o) setConfirmStatus(null); }}
        onConfirm={() => confirmStatus && statusMut.mutate({ status: confirmStatus })}
      />
      <Confirm
        open={codeConfirm === "rotate"}
        title="Rotate the access code?"
        body="The previous code stops working immediately. Share the new one with the student."
        confirmLabel="Rotate"
        onOpenChange={(o) => { if (!o) setCodeConfirm(null); }}
        onConfirm={() => codeRow && codeMut.mutate({ userId: codeRow.userId, action: "rotate" })}
      />
      <Confirm
        open={codeConfirm === "revoke"}
        title="Revoke the access code?"
        body="The student loses sign-in until a new code is issued. Their account and records stay intact."
        confirmLabel="Revoke"
        destructive
        onOpenChange={(o) => { if (!o) setCodeConfirm(null); }}
        onConfirm={() => codeRow && codeMut.mutate({ userId: codeRow.userId, action: "revoke" })}
      />

      {/* ---- void confirm sheet ---- */}
      <BottomSheet open={voidId !== null} title="Void conduct record" onClose={() => { setVoidId(null); setVoidReason(""); }}>
        {voidRec && (
          <div>
            <div className="dx-radar-row">
              <Pill tone={sevTone(voidRec.severity)} className="shrink-0">{voidRec.severityLabel}</Pill>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-bold text-[color:var(--dx-ink)]" title={voidRec.reason}>{voidRec.reason}</span>
                <span className="dx-num block text-[10px] font-semibold text-[color:var(--dx-ink-2)]">{fmtDay(voidRec.date)}</span>
              </span>
            </div>
            <p className="mt-2 text-[11px] font-semibold text-[color:var(--dx-ink-2)]">Rows are never deleted — voided ticks stay visible, struck through.</p>
            <Field label="Void reason — mandatory" className="mt-2">
              <textarea
                className="dx-input w-full resize-none"
                rows={3}
                placeholder="Why is this record being voided?"
                maxLength={240}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
              />
            </Field>
            <div className="mt-3 flex justify-end">
              <span style={DANGER_VARS} className="inline-flex">
                <Pod label="Void record" icon={Ban} state={voidMut.isPending ? "saving" : "idle"} disabled={voidReason.trim().length < 3} onClick={() => voidMut.mutate()} />
              </span>
            </div>
          </div>
        )}
      </BottomSheet>
    </PortalSheet>
  );
}

/* ============================================================
   TEACHER PROFILE — Level 2 full-screen portal.
   Contact · access code · homeroom · assigned classes ·
   publishing permissions · live rollups.
   ============================================================ */

function TeacherProfile({ teacherId, peopleSections, onClose }: {
  teacherId: string; peopleSections: SectionRow[]; onClose: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const copy = useCopy();

  const dossierQ = useQuery<TeacherDossier>({
    queryKey: ["teacher-dossier", teacherId],
    queryFn: () => api<TeacherDossier>(`/api/admin/teachers/${encodeURIComponent(teacherId)}`),
    staleTime: 15_000,
  });
  const t = dossierQ.data?.teacher ?? null;
  const teacherUserId = t?.userId ?? null;

  const codesQ = useQuery<CodeRow | null>({
    queryKey: ["codes", "user", teacherUserId ?? ""],
    queryFn: async (): Promise<CodeRow | null> => {
      if (!teacherUserId) return null;
      const r = await api<CodesData>(`/api/admin/codes?userId=${encodeURIComponent(teacherUserId)}`);
      return r.rows[0] ?? null;
    },
    enabled: !!teacherUserId,
    staleTime: 15_000,
  });
  const codeRow = codesQ.data ?? null;

  const invalidateTeacher = () => {
    void qc.invalidateQueries({ queryKey: ["teacher-dossier", teacherId] });
    void qc.invalidateQueries({ queryKey: ["codes", "user", teacherUserId ?? ""] });
    void qc.invalidateQueries({ queryKey: ["director-people"] });
    void qc.invalidateQueries({ queryKey: ["admin-sections"] });
    void qc.invalidateQueries({ queryKey: ["director-grades"] });
    void qc.invalidateQueries({ queryKey: ["director-home"] });
  };

  /* ---- 1. contact (derived during render — keyed mount, no effect) ---- */
  const [contact, setContact] = React.useState<{ title: string; phone: string; subjectTaught: string } | null>(null);
  const [contactSeeded, setContactSeeded] = React.useState(false);
  if (t && !contactSeeded) {
    setContactSeeded(true);
    setContact({ title: t.title, phone: t.phone ?? "", subjectTaught: t.subjectTaught });
  }

  const contactDirty = !!t && !!contact && (
    contact.title !== t.title || contact.phone !== (t.phone ?? "") || contact.subjectTaught !== t.subjectTaught
  );

  const saveTeacher = useMutation({
    mutationFn: (v: { title?: string; phone?: string | null; subjectTaught?: string; canPostNews?: boolean; canPostGallery?: boolean }) =>
      api<{ done: boolean }>("/api/admin/people", { method: "PATCH", body: JSON.stringify({ kind: "teacher", id: teacherId, ...v }) }),
    onSuccess: (_r, v) => {
      invalidateTeacher();
      toast({ title: v.canPostNews !== undefined || v.canPostGallery !== undefined ? "Permissions updated" : "Teacher saved" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  function submitContact() {
    if (!t || !contact) return;
    const v: { title?: string; phone?: string | null; subjectTaught?: string } = {};
    if (contact.title !== t.title) v.title = contact.title;
    if (contact.phone !== (t.phone ?? "")) v.phone = contact.phone.trim() || null;
    if (contact.subjectTaught !== t.subjectTaught) v.subjectTaught = contact.subjectTaught.trim();
    if (Object.keys(v).length === 0) return;
    saveTeacher.mutate(v);
  }

  /* ---- 2. access code ---- */
  const [codeShown, setCodeShown] = React.useState(false);
  const [codeConfirm, setCodeConfirm] = React.useState<"rotate" | "revoke" | null>(null);
  const codeMut = useMutation({
    mutationFn: (v: { userId: string; action: "rotate" | "revoke" }) =>
      api<{ done: boolean; code?: string }>("/api/admin/codes", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      invalidateTeacher(); setCodeConfirm(null);
      toast({ title: v.action === "rotate" ? "Access code rotated" : "Access code revoked" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- 3. homeroom ---- */
  const [homeroomSheet, setHomeroomSheet] = React.useState(false);
  const [homeroomTarget, setHomeroomTarget] = React.useState("");
  const setHomeroom = useMutation({
    mutationFn: (v: { sectionId: string; classTeacherId: string | null }) =>
      api<{ done: boolean }>("/api/admin/sections", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      invalidateTeacher(); setHomeroomSheet(false); setHomeroomTarget("");
      toast({ title: v.classTeacherId ? "Homeroom set" : "Homeroom cleared" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const homerooms = dossierQ.data?.homeroom ?? [];
  const currentHomeroomId = homerooms[0]?.sectionId ?? null;

  return (
    <PortalSheet
      onClose={onClose}
      header={
        <div className="flex items-center gap-2.5">
          <Avatar name={t?.fullName ?? teacherId} color={t?.avatarColor ?? null} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-extrabold text-[color:var(--zx-ink)]" title={t?.fullName ?? teacherId}>
              {t ? t.fullName : teacherId}
            </p>
            <p className="dx-num truncate text-[10px] font-semibold text-[color:var(--dx-ink-2)]">
              {teacherId}{t?.subjectTaught ? ` · ${t.subjectTaught}` : ""}
            </p>
          </div>
          {t && <Pill>{t.role.replace("_", " ").toLowerCase()}</Pill>}
          <button type="button" className="dx-pill dx-press h-11 w-11 shrink-0 justify-center" aria-label="Close profile" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>
      }
    >
      {dossierQ.isLoading ? (
        <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <SkeletonBlock key={i} className="h-24" />)}</div>
      ) : dossierQ.isError ? (
        <ErrorState onRetry={() => void dossierQ.refetch()} />
      ) : !t ? null : (
        <div className="space-y-3">
          {/* ---- 1. contact ---- */}
          <SheetCard title="Contact" icon={Phone}>
            <div className="relative space-y-2">
              {contactDirty && <span className="dx-dirty" aria-label="Unsaved changes" />}
              <div className="grid grid-cols-2 gap-2">
                <Field label="Title">
                  <select className="dx-input h-11 w-full" value={contact?.title ?? "Mr."} onChange={(e) => contact && setContact({ ...contact, title: e.target.value })}>
                    {["Mr.", "Sr.", "Ms."].map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </Field>
                <Field label="Phone">
                  <input className="dx-input h-11 w-full" inputMode="tel" placeholder="—" value={contact?.phone ?? ""} onChange={(e) => contact && setContact({ ...contact, phone: e.target.value })} />
                </Field>
              </div>
              <Field label="Subject taught">
                <input className="dx-input h-11 w-full" value={contact?.subjectTaught ?? ""} onChange={(e) => contact && setContact({ ...contact, subjectTaught: e.target.value })} />
              </Field>
              <div className="dx-radar-row">
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-[color:var(--dx-ink)]" title={t.email ?? "—"}>{t.email ?? "— no email —"}</span>
                <Pill>email · read-only</Pill>
              </div>
              <div className="flex items-center justify-between gap-2">
                {contactDirty ? <Pill tone="warn" dot>unsaved</Pill> : <span />}
                <Pod
                  label="Save"
                  icon={Check}
                  state={saveTeacher.isPending && saveTeacher.variables?.canPostNews === undefined && saveTeacher.variables?.canPostGallery === undefined ? "saving" : "idle"}
                  disabled={!contactDirty}
                  onClick={submitContact}
                />
              </div>
            </div>
          </SheetCard>

          {/* ---- 2. access code ---- */}
          <SheetCard title="Access code" icon={KeyRound}>
            {teacherUserId === null ? (
              <EmptyState icon={KeyRound} title="No user account linked" />
            ) : codesQ.isLoading ? (
              <SkeletonBlock className="h-11" />
            ) : (
              <div className="space-y-2">
                <div className="dx-radar-row">
                  <span className="dx-num min-w-0 flex-1 truncate font-mono text-[14px] font-bold tracking-[0.12em] text-[color:var(--zx-ink)]" title={codeRow?.code ?? "—"}>
                    {codeRow?.code ? (codeShown ? codeRow.code : `•••• •• ${codeRow.code.slice(-3)}`) : "— no code —"}
                  </span>
                  <button type="button" className="dx-pill dx-press h-11 w-11 shrink-0 justify-center" aria-label={codeShown ? "Hide code" : "Reveal code"} onClick={() => setCodeShown(!codeShown)}>
                    {codeShown ? <EyeOff className="h-4 w-4" strokeWidth={2.2} /> : <Eye className="h-4 w-4" strokeWidth={2.2} />}
                  </button>
                  <button
                    type="button"
                    className="dx-pill dx-press h-11 w-11 shrink-0 justify-center"
                    aria-label="Copy code"
                    disabled={!codeRow?.code}
                    onClick={() => copy(codeRow?.code ?? "")}
                  >
                    <Copy className="h-4 w-4" strokeWidth={2.2} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone={codeRow?.status === "ACTIVE" ? "ok" : codeRow?.status === "NO CODE" ? "fix" : "warn"} dot>{(codeRow?.status ?? "—").toLowerCase()}</Pill>
                  <Pill>signed in {codeRow?.signedIn ? "yes" : "never"}</Pill>
                  {codeRow?.mustResetPassword ? <Pill tone="warn">must reset password</Pill> : null}
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Pod label="Rotate" icon={RotateCcw} soft state={codeMut.isPending && codeConfirm === "rotate" ? "saving" : "idle"} onClick={() => setCodeConfirm("rotate")} />
                  <span style={DANGER_VARS} className="inline-flex">
                    <Pod label="Revoke" icon={Ban} soft state={codeMut.isPending && codeConfirm === "revoke" ? "saving" : "idle"} onClick={() => setCodeConfirm("revoke")} />
                  </span>
                </div>
              </div>
            )}
          </SheetCard>

          {/* ---- 3. homeroom ---- */}
          <SheetCard title="Homeroom" icon={DoorOpen}>
            <div className="space-y-2">
              {homerooms.length === 0 ? (
                <EmptyState icon={DoorOpen} title="No homeroom yet" hint="assign a section below" />
              ) : homerooms.map((h) => (
                <div key={h.sectionId} className="dx-radar-row">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-extrabold text-[color:var(--dx-ink)]">{h.label}</span>
                    <span className="dx-num block truncate text-[10px] font-semibold text-[color:var(--dx-ink-2)]">
                      {h.room ?? "no room"} · <span className="dx-num">{h.rosterSize}</span> students
                    </span>
                  </span>
                  <Pill tone={h.classAverage != null ? "ok" : "zone"}>
                    avg <span className="dx-num">{h.classAverage != null ? h.classAverage : "—"}</span>
                  </Pill>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-2">
                <Pod label="Set homeroom" icon={DoorOpen} soft onClick={() => { setHomeroomTarget(""); setHomeroomSheet(true); }} />
                {currentHomeroomId && (
                  <span style={DANGER_VARS} className="inline-flex">
                    <Pod
                      label="Clear homeroom"
                      icon={X}
                      soft
                      state={setHomeroom.isPending && setHomeroom.variables?.classTeacherId === null ? "saving" : "idle"}
                      onClick={() => setHomeroom.mutate({ sectionId: currentHomeroomId, classTeacherId: null })}
                    />
                  </span>
                )}
              </div>
            </div>
          </SheetCard>

          {/* ---- 4. assigned classes ---- */}
          <SheetCard title="Assigned classes" icon={Layers}>
            {dossierQ.data!.portfolio.length === 0 ? (
              <EmptyState icon={Layers} title="No assignments this year" hint="wire them via the curriculum matrix" />
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {dossierQ.data!.portfolio.map((p) => (
                  <span
                    key={p.assignmentId}
                    className="dx-pill max-w-full"
                    style={{ ["--zx" as string]: p.subject.color, ["--zx-deep" as string]: `color-mix(in srgb, ${p.subject.color} 70%, #000000)` } as React.CSSProperties}
                    title={`${p.subject.name} · ${p.section.label}`}
                  >
                    <span className="truncate">{p.subject.name} · {p.section.label}</span>
                    <span className="dx-num opacity-70">×{p.lessonsPerWeek}/wk</span>
                  </span>
                ))}
              </div>
            )}
          </SheetCard>

          {/* ---- 5. news & gallery permissions ---- */}
          <SheetCard title="News & gallery permissions" icon={Newspaper}>
            <div className="space-y-2">
              <TactileSwitch
                icon={Newspaper}
                label="Post news"
                on={t.canPostNews}
                busy={saveTeacher.isPending && saveTeacher.variables?.canPostNews !== undefined}
                onToggle={() => saveTeacher.mutate({ canPostNews: !t.canPostNews })}
              />
              <TactileSwitch
                icon={Images}
                label="Post gallery"
                on={t.canPostGallery}
                busy={saveTeacher.isPending && saveTeacher.variables?.canPostGallery !== undefined}
                onToggle={() => saveTeacher.mutate({ canPostGallery: !t.canPostGallery })}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <Pill tone={t.canPostNews ? "ok" : "warn"} dot>{t.canPostNews ? "news allowed" : "news blocked"}</Pill>
                <Pill tone={t.canPostGallery ? "ok" : "warn"} dot>{t.canPostGallery ? "gallery allowed" : "gallery blocked"}</Pill>
              </div>
            </div>
          </SheetCard>

          {/* ---- 6. live rollups ---- */}
          <SheetCard title="Live rollups — their students" icon={Activity}>
            <div className="grid grid-cols-3 gap-2">
              <div className="dx-radar-row flex-col items-start gap-0.5">
                <TrendingUp className="h-4 w-4 text-[color:var(--zx)]" strokeWidth={2.2} />
                <b className="dx-num text-[17px] leading-none text-[color:var(--zx-ink)]">{dossierQ.data!.rollup.overall.academic ?? "—"}</b>
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">academic</span>
              </div>
              <div className="dx-radar-row flex-col items-start gap-0.5">
                <ShieldAlert className="h-4 w-4 text-[color:var(--zx)]" strokeWidth={2.2} />
                <b className="dx-num text-[17px] leading-none text-[color:var(--zx-ink)]">{dossierQ.data!.rollup.overall.conduct ?? "—"}</b>
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">conduct</span>
              </div>
              <div className="dx-radar-row flex-col items-start gap-0.5">
                <Users className="h-4 w-4 text-[color:var(--zx)]" strokeWidth={2.2} />
                <b className="dx-num text-[17px] leading-none text-[color:var(--zx-ink)]">{fmtNum(dossierQ.data!.rollup.overall.students)}</b>
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">students</span>
              </div>
            </div>
            <div className="dx-scroll mt-2 space-y-1.5">
              {dossierQ.data!.rollup.sections.map((s) => (
                <div key={s.sectionId} className="dx-radar-row">
                  <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[color:var(--dx-ink)]" title={s.label}>{s.label}</span>
                  <Pill><span className="dx-num">{s.roster}</span> std</Pill>
                  <Pill tone={s.academic != null ? "ok" : "zone"}>acad <span className="dx-num">{s.academic ?? "—"}</span></Pill>
                  <Pill tone={s.conduct != null ? "ok" : "warn"}>cond <span className="dx-num">{s.conduct ?? "—"}</span></Pill>
                </div>
              ))}
              {dossierQ.data!.rollup.sections.length === 0 && (
                <p className="px-1 py-2 text-[11.5px] font-semibold text-[color:var(--dx-ink-2)]">No sections taught this year.</p>
              )}
            </div>
          </SheetCard>
        </div>
      )}

      {/* ---- confirms + homeroom sheet ---- */}
      <Confirm
        open={codeConfirm === "rotate"}
        title="Rotate the access code?"
        body="The previous code stops working immediately. Share the new one with the teacher."
        confirmLabel="Rotate"
        onOpenChange={(o) => { if (!o) setCodeConfirm(null); }}
        onConfirm={() => teacherUserId && codeRow && codeMut.mutate({ userId: teacherUserId, action: "rotate" })}
      />
      <Confirm
        open={codeConfirm === "revoke"}
        title="Revoke the access code?"
        body="The teacher loses sign-in until a new code is issued. Their account and records stay intact."
        confirmLabel="Revoke"
        destructive
        onOpenChange={(o) => { if (!o) setCodeConfirm(null); }}
        onConfirm={() => teacherUserId && codeRow && codeMut.mutate({ userId: teacherUserId, action: "revoke" })}
      />

      <BottomSheet open={homeroomSheet} title="Set homeroom" onClose={() => { setHomeroomSheet(false); setHomeroomTarget(""); }}>
        <div className="space-y-1.5">
          {peopleSections.map((s) => {
            const isMine = s.id === currentHomeroomId;
            const takenByOther = !!s.classTeacher && !isMine;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={homeroomTarget === s.id}
                onClick={() => setHomeroomTarget(homeroomTarget === s.id ? "" : s.id)}
                style={homeroomTarget === s.id ? { background: "color-mix(in srgb, var(--zx) 12%, transparent)" } : undefined}
                className="dx-radar-row dx-press w-full text-left"
              >
                <span className="dx-num min-w-0 flex-1 truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]">{s.label}</span>
                {isMine ? (
                  <Pill tone="ok" dot>current</Pill>
                ) : takenByOther ? (
                  <Pill tone="warn" className="max-w-[150px]"><span className="truncate">CT · {s.classTeacher}</span></Pill>
                ) : (
                  <Pill dot>open</Pill>
                )}
              </button>
            );
          })}
          {peopleSections.length === 0 && <EmptyState icon={DoorOpen} title="No sections yet" />}
        </div>
        <div className="mt-3 flex items-center justify-end gap-2">
          <Pod
            label="Save homeroom"
            icon={Check}
            state={setHomeroom.isPending ? "saving" : "idle"}
            disabled={!homeroomTarget}
            onClick={() => setHomeroom.mutate({ sectionId: homeroomTarget, classTeacherId: teacherId })}
          />
        </div>
      </BottomSheet>
    </PortalSheet>
  );
}

/* ============================================================
   SCREEN
   ============================================================ */

export function DirectorPeople({ focus, initialTab }: { focus?: string; initialTab?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const copy = useCopy();
  const reduce = useReducedMotion();

  /* ---- view state ---- */
  const [tab, setTab] = React.useState<Tab>(initialTab === "teachers" ? "teachers" : "students");
  const [navDir, setNavDir] = React.useState(1);
  const [yearSel, setYearSel] = React.useState("");

  /* students drill-down */
  const [sGradeId, setSGradeId] = React.useState<string | null>(null);
  const [sSectionId, setSSectionId] = React.useState<string | null>(null);

  /* teachers drill-down */
  const [tSubjectId, setTSubjectId] = React.useState<string | null>(null);

  /* profiles */
  const [profileStudent, setProfileStudent] = React.useState<StudentRow | null>(null);
  const [profileTeacherId, setProfileTeacherId] = React.useState<string | null>(null);

  /* roster */
  const [q, setQ] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | StudentStatus>("ALL");
  const [reorder, setReorder] = React.useState(false);
  const [orderOverride, setOrderOverride] = React.useState<string[] | null>(null);
  const [moveFor, setMoveFor] = React.useState<StudentRow | null>(null);
  const [moveTarget, setMoveTarget] = React.useState("");

  /* sheets */
  const [yearSheet, setYearSheet] = React.useState(false);
  const [gradeSheet, setGradeSheet] = React.useState(false);
  const [sectionSheet, setSectionSheet] = React.useState(false);
  const [enrollSheet, setEnrollSheet] = React.useState(focus === "add");
  const [subjectSheet, setSubjectSheet] = React.useState(false);

  /* ---- enroll sheet state (preserved from the roster studio) ---- */
  const [sheetKind, setSheetKind] = React.useState<Tab>("students");
  const [qaName, setQaName] = React.useState("");
  const [qaSex, setQaSex] = React.useState<"M" | "F">("M");
  const [qaGrade, setQaGrade] = React.useState(9);
  const [qaSection, setQaSection] = React.useState("");
  const [batch, setBatch] = React.useState("");
  const [enrollResult, setEnrollResult] = React.useState<StudentsResult | null>(null);
  const [tName, setTName] = React.useState("");
  const [tSubject, setTSubject] = React.useState("");
  const [tTitle, setTTitle] = React.useState("Mr.");
  const [teacherResult, setTeacherResult] = React.useState<TeacherCreated | null>(null);

  /* focus="add" → the batch enroll sheet opens (mount + prop change) */
  const [seenFocus, setSeenFocus] = React.useState(focus);
  if (focus !== seenFocus) {
    setSeenFocus(focus);
    if (focus === "add") { setEnrollResult(null); setTeacherResult(null); setEnrollSheet(true); }
  }

  /* ---- add-year sheet state ---- */
  const [yrStart, setYrStart] = React.useState("");
  const [yrEnd, setYrEnd] = React.useState("");
  const [yrName, setYrName] = React.useState("");
  const [yrCurrent, setYrCurrent] = React.useState(false);
  const [yrCarry, setYrCarry] = React.useState("");

  /* ---- add-grade / add-section sheet state ---- */
  const [gLevel, setGLevel] = React.useState("");
  const [gName, setGName] = React.useState("");
  const [gStream, setGStream] = React.useState("General");
  const [secLetter, setSecLetter] = React.useState("");

  /* ---- create-subject sheet state ---- */
  const [subDraft, setSubDraft] = React.useState<SubjectDraft>(SUBJECT_DEFAULT);

  /* search debounce (~250ms) */
  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 250);
    return () => window.clearTimeout(t);
  }, [q]);

  /* ---- data ---- */
  const yearsQ = useQuery<YearsData>({
    queryKey: ["director-years"],
    queryFn: () => api<YearsData>("/api/admin/years"),
    staleTime: 30_000,
  });
  const gradesQ = useQuery<GradesData>({
    queryKey: ["director-grades"],
    queryFn: () => api<GradesData>("/api/admin/grades"),
    staleTime: 30_000,
  });
  const peopleQ = useQuery<PeopleData>({
    queryKey: ["director-people"],
    queryFn: () => api<PeopleData>("/api/admin/people"),
    staleTime: 15_000,
  });
  const sectionsQ = useQuery<SectionsData>({
    queryKey: ["admin-sections"],
    queryFn: () => api<SectionsData>("/api/admin/sections"),
    enabled: tab === "teachers",
    staleTime: 15_000,
  });
  const subjectsQ = useQuery<SubjectsData>({
    queryKey: ["admin-subjects"],
    queryFn: () => api<SubjectsData>("/api/admin/subjects"),
    enabled: tab === "teachers",
    staleTime: 15_000,
  });

  const years = yearsQ.data?.years ?? [];
  const currentYear = years.find((y) => y.isCurrent) ?? years[0] ?? null;
  const yearId = yearSel || currentYear?.id || "";
  const yearIsCurrent = years.find((y) => y.id === yearId)?.isCurrent ?? true;

  const grades = gradesQ.data?.grades ?? [];
  const sGrade = grades.find((g) => g.id === sGradeId) ?? null;

  const peopleSections = React.useMemo(
    () => [...(peopleQ.data?.sections ?? [])].sort((a, b) => a.gradeLevel - b.gradeLevel || a.label.localeCompare(b.label)),
    [peopleQ.data],
  );
  const classTeacherBySection = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const s of peopleSections) m.set(s.id, s.classTeacher ?? "");
    return m;
  }, [peopleSections]);

  const sectionsCard = sectionsQ.data?.sections ?? [];
  const subjects = subjectsQ.data?.subjects ?? [];

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["director-people"] });
    void qc.invalidateQueries({ queryKey: ["director-grades"] });
    void qc.invalidateQueries({ queryKey: ["director-years"] });
    void qc.invalidateQueries({ queryKey: ["director-home"] });
    void qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };

  /* ---- mutations: years / grades / sections ---- */
  const addYear = useMutation({
    mutationFn: (v: { id: string; name?: string; startDate: string; endDate: string; makeCurrent: boolean; carryFrom?: string }) =>
      api<{ id: string; name: string; carried: number; isCurrent: boolean }>("/api/admin/years", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (r) => {
      invalidateAll();
      setYearSheet(false);
      setYrStart(""); setYrEnd(""); setYrName(""); setYrCurrent(false); setYrCarry("");
      if (r.isCurrent) setYearSel(r.id);
      toast({ title: `${r.id} created`, description: r.carried > 0 ? `${r.carried} student(s) carried forward.` : "Two terms ready." });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const addGrade = useMutation({
    mutationFn: (v: { level: number; name?: string; stream: string }) =>
      api<{ id: string; level: number; name: string }>("/api/admin/grades", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (r) => {
      invalidateAll();
      setGradeSheet(false);
      setGLevel(""); setGName(""); setGStream("General");
      toast({ title: `${r.name} added`, description: `Level ${r.level} joined the stack.` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const addSection = useMutation({
    mutationFn: (v: { gradeId: string; name: string }) =>
      api<{ id: string; label: string }>("/api/admin/sections", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (r) => {
      invalidateAll();
      void qc.invalidateQueries({ queryKey: ["admin-sections"] });
      setSectionSheet(false);
      setSecLetter("");
      toast({ title: `Section ${r.label} added` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- enroll / add teacher (preserved) ---- */
  const enroll = useMutation({
    mutationFn: (students: NewStudent[]) =>
      api<StudentsResult>("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "students", students }) }),
    onSuccess: (r) => {
      setEnrollResult(r); setBatch(""); setQaName(""); invalidateAll();
      toast({ title: `${r.created.length} enrolled`, description: r.skipped.length > 0 ? `${r.skipped.length} skipped — see sheet` : "Credentials issued below." });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const addTeacher = useMutation({
    mutationFn: (v: { fullName: string; subjectTaught: string; title: string }) =>
      api<{ created: TeacherCreated }>("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "teacher", ...v }) }),
    onSuccess: (r) => {
      setTeacherResult(r.created); setTName(""); setTSubject(""); invalidateAll();
      toast({ title: "Teacher added", description: `${r.created.name} · ${r.created.subject}` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- roster: move + reorder ---- */
  const move = useMutation({
    mutationFn: (v: { studentIds: string[]; toSectionId: string }) =>
      api<{ moved: number; toSectionId: string }>("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "bulk-move", ...v }) }),
    onSuccess: (r) => {
      invalidateAll(); setMoveFor(null); setMoveTarget("");
      toast({ title: `${r.moved} moved`, description: "Roster re-read from the live tables." });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const reorderMut = useMutation({
    mutationFn: (v: { sectionId: string; orderedIds: string[] }) =>
      api<{ changed: number; sectionId: string }>("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "reorder", ...v }) }),
    onSuccess: (r) => {
      invalidateAll();
      setReorder(false); setOrderOverride(null);
      toast({ title: "Roster order saved", description: `${r.changed} roll(s) changed.` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- create subject (ported from the curriculum sheet) ---- */
  const createSubject = useMutation({
    mutationFn: (v: { name: string; code?: string; color: string; icon: string; description?: string }) =>
      api<{ subject: SubjectLike }>("/api/admin/subjects", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["admin-subjects"] });
      void qc.invalidateQueries({ queryKey: ["admin-sections"] });
      void qc.invalidateQueries({ queryKey: ["director-home"] });
      setSubjectSheet(false);
      setSubDraft(SUBJECT_DEFAULT);
      toast({ title: "Subject created", description: `${r.subject.name} (${r.subject.code || "no code"}) joined the registry.` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- roster (students of the open section, roll order) ---- */
  const rosterAll = React.useMemo(() => {
    const list = (peopleQ.data?.students ?? []).filter((s) => s.sectionId === sSectionId);
    return [...list].sort((a, b) => (a.rollNumber ?? 1e9) - (b.rollNumber ?? 1e9));
  }, [peopleQ.data, sSectionId]);

  const rosterView = React.useMemo(() => {
    if (reorder && orderOverride) {
      const map = new Map(rosterAll.map((s) => [s.id, s]));
      const ordered = orderOverride.map((id) => map.get(id)).filter((x): x is StudentRow => !!x);
      for (const s of rosterAll) if (!orderOverride.includes(s.id)) ordered.push(s);
      return ordered;
    }
    const q0 = debouncedQ.trim().toLowerCase();
    return rosterAll
      .filter((s) => statusFilter === "ALL" || s.status === statusFilter)
      .filter((s) => !q0 || [s.fullName, s.id, s.sectionLabel, s.room ?? "", String(s.rollNumber ?? ""), s.guardianPhone ?? ""].some((v) => v.toLowerCase().includes(q0)));
  }, [rosterAll, reorder, orderOverride, statusFilter, debouncedQ]);

  const baseOrder = rosterAll.map((s) => s.id);
  const orderChanged = reorder && !!orderOverride && (orderOverride.length !== baseOrder.length || orderOverride.some((id, i) => id !== baseOrder[i]));

  function moveRow(i: number, dir: -1 | 1) {
    setOrderOverride((prev) => {
      const base = prev ?? baseOrder;
      const next = [...base];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  /* ---- teachers of the open subject (cross-referenced) ---- */
  const subjectTeachers = React.useMemo(() => {
    if (!tSubjectId) return [];
    const map = new Map<string, { teacher: TeacherRef; count: number }>();
    for (const sec of sectionsCard) {
      for (const row of sec.subjects) {
        if (row.subject.id !== tSubjectId || !row.teacher) continue;
        const e = map.get(row.teacher.id);
        if (e) e.count += 1;
        else map.set(row.teacher.id, { teacher: row.teacher, count: 1 });
      }
    }
    return [...map.values()].sort((a, b) => a.teacher.fullName.localeCompare(b.teacher.fullName));
  }, [sectionsCard, tSubjectId]);

  /* ---- enroll sheet helpers (preserved) ---- */
  const gradeLevels = Array.from(new Set(peopleSections.map((s) => s.gradeLevel))).sort((a, b) => a - b);
  const pickGrade = gradeLevels.includes(qaGrade) ? qaGrade : gradeLevels[0] ?? qaGrade;
  const secOptions = peopleSections.filter((s) => s.gradeLevel === pickGrade);
  const pickSection = secOptions.some((s) => s.label === qaSection) ? qaSection : secOptions[0]?.label ?? "";
  const parsed = React.useMemo(() => parseBatch(batch, peopleSections), [batch, peopleSections]);

  /* ---- year id preview (mirrors the server's derivation) ---- */
  const yrIdPreview = React.useMemo(() => {
    if (!yrStart || !yrEnd) return "";
    const a = new Date(`${yrStart}T00:00:00Z`).getUTCFullYear();
    const b = new Date(`${yrEnd}T00:00:00Z`).getUTCFullYear();
    return b > a ? `${a}/${String(b).slice(2)}` : `${a}/${String(a + 1).slice(2)}`;
  }, [yrStart, yrEnd]);

  /* ---- level keys + transitions ---- */
  const sLevel = sSectionId ? 2 : sGradeId ? 1 : 0;
  const tLevel = tSubjectId ? 1 : 0;
  const levelKey = tab === "students" ? `s-${sLevel}` : `t-${tLevel}`;

  function drillStudents(gradeId: string | null, sectionId: string | null) {
    setNavDir(1);
    setSGradeId(gradeId);
    setSSectionId(sectionId);
    setReorder(false);
    setOrderOverride(null);
    setStatusFilter("ALL");
    setQ("");
  }
  function backStudents(to: 0 | 1) {
    setNavDir(-1);
    if (to === 0) { setSGradeId(null); setSSectionId(null); }
    else setSSectionId(null);
    setReorder(false);
    setOrderOverride(null);
  }

  const pills = peopleQ.data ? (
    <>
      <Pill dot><span className="dx-num">{fmtNum(peopleQ.data.counts.students)}</span> students</Pill>
      <Pill dot><span className="dx-num">{fmtNum(peopleQ.data.counts.teachers)}</span> teachers</Pill>
      <Pill><span className="dx-num">{fmtNum(peopleQ.data.counts.sections)}</span> sections</Pill>
    </>
  ) : null;

  /* ---------------- students: level 0 (grades stack) ---------------- */
  const gradesLevel = (
    <div className="space-y-3">
      {/* year bar */}
      <div className="dx-chiprail items-center">
        <select
          className="dx-input h-11 min-w-[160px]! shrink-0"
          value={yearId}
          aria-label="Academic year"
          onChange={(e) => setYearSel(e.target.value)}
        >
          {years.map((y) => (
            <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? " · current" : ""}</option>
          ))}
          {years.length === 0 && <option value="">—</option>}
        </select>
        {!yearIsCurrent && <Pill tone="warn" dot className="shrink-0">Archive view</Pill>}
        <Pod label="Add Year" icon={Plus} soft onClick={() => setYearSheet(true)} className="shrink-0" />
        <button
          type="button"
          className="dx-pill dx-press h-11 shrink-0"
          onClick={() => nav.navigate("admin-promotion")}
          title="Open the promotion desk"
        >
          Promote <ChevronRight className="h-3 w-3" strokeWidth={2.6} />
        </button>
      </div>

      {/* the big clay grade stack */}
      {gradesQ.isLoading ? (
        <div className="space-y-2.5">{[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-20" />)}</div>
      ) : gradesQ.isError ? (
        <ErrorState onRetry={() => void gradesQ.refetch()} />
      ) : (
        <div className="space-y-2.5">
          {grades.map((g, i) => (
            <button
              key={g.id}
              type="button"
              onClick={() => drillStudents(g.id, null)}
              style={hueVars(...GRADE_HUES[i % GRADE_HUES.length])}
              className={cn("dx-clay dx-press dx-sheen flex w-full items-center gap-4 p-4 text-left", GRADE_SHAPES[i % GRADE_SHAPES.length])}
              aria-label={`${g.name} — ${g.sections.length} sections, ${g.students} students`}
            >
              <span className="dx-num dx-headline shrink-0 text-[32px] leading-none text-[color:var(--zx-ink)]">{g.level}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-extrabold text-[color:var(--zx-ink)]" title={g.name}>{g.name}</span>
                <span className="block truncate text-[11px] font-semibold text-[color:var(--dx-ink-2)]" title={g.stream}>{g.stream}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <Pill tone="solid" className="!text-white"><span className="dx-num">{g.sections.length}</span> sections</Pill>
                <Pill tone="solid" className="!text-white"><span className="dx-num">{fmtNum(g.students)}</span> students</Pill>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-[color:var(--zx)] opacity-70" strokeWidth={2.4} />
            </button>
          ))}
          {grades.length === 0 && <EmptyState icon={Users} title="No grades yet" hint="add the first grade below" />}

          {/* add-grade tile */}
          <button
            type="button"
            onClick={() => setGradeSheet(true)}
            className="dx-clay dx-clay--sq dx-press flex w-full items-center gap-3 p-3.5 text-left"
          >
            <span className="dx-gem dx-gem--sm"><Plus className="h-4 w-4" strokeWidth={2.4} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-extrabold text-[color:var(--zx-ink)]">Add grade</span>
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">levels 1–14 · stream</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );

  /* ---------------- students: level 1 (sections) ---------------- */
  const sectionsLevel = sGrade ? (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="dx-pill dx-press h-11 shrink-0"
          aria-label="Back to grades"
          onClick={() => backStudents(0)}
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.4} /> Grades
        </button>
        <p className="dx-overline min-w-0 flex-1 truncate">{sGrade.name}</p>
        <Pill dot className="shrink-0"><span className="dx-num">{fmtNum(sGrade.students)}</span> students</Pill>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {sGrade.sections.map((sec, i) => {
          const ct = classTeacherBySection.get(sec.id) ?? "";
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => drillStudents(sGrade.id, sec.id)}
              style={hueVars(...SECTION_HUES[i % SECTION_HUES.length])}
              className="dx-clay dx-clay--sq dx-press flex min-h-[116px] flex-col items-start justify-between gap-1.5 p-3 text-left"
              aria-label={`Section ${sec.label} — ${sec.students} students`}
            >
              <span className="dx-num dx-headline text-[26px] leading-none text-[color:var(--zx-ink)]">{sec.label}</span>
              <span className="flex w-full flex-col items-start gap-1.5">
                <span className="flex w-full flex-wrap items-center gap-1">
                  <Pill>{sec.room ?? "no room"}</Pill>
                  <Pill dot><span className="dx-num">{sec.students}</span> students</Pill>
                </span>
                {ct ? (
                  <span className="line-clamp-2 w-full text-[10px] font-bold leading-tight uppercase tracking-[0.1em] text-[color:var(--dx-ink-2)]" title={ct}>CT · {ct}</span>
                ) : (
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[color:var(--dx-ink-2)]">no class teacher</span>
                )}
              </span>
            </button>
          );
        })}
        {sGrade.sections.length === 0 && (
          <div className="col-span-full"><EmptyState icon={Users} title="No sections in this grade" hint="add the first section below" /></div>
        )}

        {/* add-section tile */}
        <button
          type="button"
          onClick={() => setSectionSheet(true)}
          className="dx-clay dx-clay--sq dx-press flex min-h-[108px] flex-col items-start justify-center gap-2 p-3 text-left"
        >
          <span className="dx-gem dx-gem--sm"><Plus className="h-4 w-4" strokeWidth={2.4} /></span>
          <span className="text-[12.5px] font-extrabold text-[color:var(--zx-ink)]">Add section</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">A–Z · under {sGrade.name}</span>
        </button>
      </div>
    </div>
  ) : <SkeletonBlock className="h-24" />;

  /* ---------------- students: level 2 (roster) ---------------- */
  const rosterLevel = (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="dx-pill dx-press h-11 shrink-0"
          aria-label="Back to sections"
          onClick={() => backStudents(1)}
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.4} /> {sGrade?.name ?? "Grade"}
        </button>
        <p className="dx-overline min-w-0 flex-1 truncate">
          {sSectionId ? `${sSectionId.toUpperCase()} · Roster` : "Roster"}
        </p>
        <Pod
          label={reorder ? "Done" : "Reorder"}
          icon={reorder ? Check : ArrowUpDown}
          soft
          onClick={() => {
            if (!reorder) { setOrderOverride(baseOrder); setStatusFilter("ALL"); setQ(""); }
            else setOrderOverride(null);
            setReorder(!reorder);
          }}
          className="shrink-0"
        />
      </div>

      {!yearIsCurrent && (
        <div className="dx-radar-row">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[color:var(--zx)]" strokeWidth={2.2} />
          <span className="min-w-0 flex-1 text-[11px] font-bold text-[color:var(--dx-ink-2)]">
            Historical year — roster shown for current enrollment
          </span>
          <Pill tone="warn" className="shrink-0">{yearId}</Pill>
        </div>
      )}

      {!reorder ? (
        <>
          <div className="flex items-center gap-2.5">
            <Search className="h-4 w-4 shrink-0 text-[color:var(--dx-ink-2)]" strokeWidth={2.4} />
            <input
              className="dx-input h-11 min-w-0 flex-1"
              placeholder="Search name, ID, phone…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="dx-chiprail" aria-label="Status filter">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.v}
                type="button"
                aria-pressed={statusFilter === f.v}
                className={cn("dx-pill dx-press h-11 shrink-0", statusFilter === f.v && "dx-pill--solid")}
                onClick={() => setStatusFilter(f.v)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="dx-radar-row">
          <ArrowUpDown className="h-4 w-4 shrink-0 text-[color:var(--zx)]" strokeWidth={2.2} />
          <span className="min-w-0 flex-1 text-[11px] font-bold text-[color:var(--dx-ink-2)]">
            Easy rearrange — swap rows, then save the new roll order
          </span>
        </div>
      )}

      {/* enroll tile */}
      <button
        type="button"
        className="dx-clay dx-clay--asym dx-press dx-sheen flex w-full items-center gap-3 p-3 text-left"
        onClick={() => { setEnrollResult(null); setTeacherResult(null); setEnrollSheet(true); }}
      >
        <span className="dx-gem dx-gem--sm"><UserPlus className="h-4 w-4" strokeWidth={2.2} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-extrabold text-[color:var(--zx-ink)]">Enroll students</span>
          <span className="block truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">batch paste · credentials issued</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--zx)] opacity-70" strokeWidth={2.4} />
      </button>

      {/* roster card */}
      <section className="dx-clay p-3 sm:p-4" aria-label="Section roster">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="dx-overline min-w-0 truncate">
            Roster · <span className="dx-num">{fmtNum(rosterView.length)}</span>
          </p>
          <Pill className="shrink-0">roll order</Pill>
        </div>

        {peopleQ.isLoading ? (
          <div className="space-y-1.5">{[0, 1, 2, 3, 4, 5].map((i) => <SkeletonBlock key={i} />)}</div>
        ) : peopleQ.isError ? (
          <ErrorState onRetry={() => void peopleQ.refetch()} />
        ) : (
          <div className="dx-scroll space-y-1.5">
            {rosterView.map((s, i) => {
              const idx = reorder && orderOverride ? orderOverride.indexOf(s.id) : i;
              return (
                <motion.div
                  layout={reorder}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  key={s.id}
                  className="dx-radar-row"
                >
                  {reorder ? (
                    <>
                      <button
                        type="button"
                        className="dx-pill dx-press h-11 w-11 shrink-0 justify-center"
                        aria-label={`Move ${s.fullName} up`}
                        disabled={idx <= 0}
                        onClick={() => moveRow(idx, -1)}
                      >
                        <ChevronUp className="h-4 w-4" strokeWidth={2.4} />
                      </button>
                      <button
                        type="button"
                        className="dx-pill dx-press h-11 w-11 shrink-0 justify-center"
                        aria-label={`Move ${s.fullName} down`}
                        disabled={idx >= (orderOverride?.length ?? 0) - 1}
                        onClick={() => moveRow(idx, 1)}
                      >
                        <ChevronDown className="h-4 w-4" strokeWidth={2.4} />
                      </button>
                      <Avatar name={s.fullName} color={s.avatarColor} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]" title={s.fullName}>{s.fullName}</p>
                        <p className="dx-num text-[10px] font-bold text-[color:var(--dx-ink-2)]">roll {String(s.rollNumber ?? idx + 1).padStart(2, "0")}</p>
                      </div>
                      <button
                        type="button"
                        className="dx-pill dx-press h-11 w-11 shrink-0 justify-center"
                        aria-label={`Move ${s.fullName} to another section`}
                        onClick={() => { setMoveFor(s); setMoveTarget(""); }}
                      >
                        <ArrowLeftRight className="h-4 w-4" strokeWidth={2.2} />
                      </button>
                    </>
                  ) : (
                    <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => setProfileStudent(s)}>
                      <span className="dx-num w-[26px] shrink-0 text-[11px] font-extrabold text-[color:var(--dx-ink-2)]">
                        {s.rollNumber != null ? String(s.rollNumber).padStart(2, "0") : "—"}
                      </span>
                      <Avatar name={s.fullName} color={s.avatarColor} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]" title={s.fullName}>{s.fullName}</span>
                        <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
                          {s.status !== "ACTIVE" && <Pill tone={statusTone(s.status)}>{s.status.toLowerCase()}</Pill>}
                          {s.guardianPhone && (
                            <span className="dx-num flex min-w-0 items-center gap-1 text-[10px] font-bold text-[color:var(--dx-ink-2)]" title={s.guardianPhone}>
                              <Phone className="h-3 w-3 shrink-0" strokeWidth={2.2} />
                              <span className="truncate">{s.guardianPhone}</span>
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  )}
                </motion.div>
              );
            })}
            {rosterView.length === 0 && (
              <EmptyState icon={Users} title="No students here" hint="Adjust the filters, or enroll below.">
                {(debouncedQ || statusFilter !== "ALL") && <Pod label="Clear filters" soft onClick={() => { setQ(""); setStatusFilter("ALL"); }} />}
              </EmptyState>
            )}
            {rosterView.length > 0 && !reorder && (
              <p className="pt-2 text-center text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">
                showing <span className="dx-num">{fmtNum(rosterView.length)}</span> of <span className="dx-num">{fmtNum(rosterAll.length)}</span> · tap a row for the dossier
              </p>
            )}
          </div>
        )}

        {/* sticky save-order bar (reorder mode) */}
        {reorder && orderChanged && (
          <div className="dx-glass sticky bottom-1 z-10 mt-3 flex items-center justify-between gap-2 p-2">
            <Pill dot><span className="dx-num">{rosterAll.length}</span> in section</Pill>
            <div className="flex items-center gap-2">
              <Pod label="Cancel" icon={X} soft onClick={() => { setReorder(false); setOrderOverride(null); }} />
              <Pod
                label="Save order"
                icon={Save}
                state={reorderMut.isPending ? "saving" : "idle"}
                onClick={() => orderOverride && sSectionId && reorderMut.mutate({ sectionId: sSectionId, orderedIds: orderOverride })}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );

  /* ---------------- teachers: level 0 (subjects stack) ---------------- */
  const subjectsLevel = (
    <div className="space-y-2.5">
      {subjectsQ.isLoading ? (
        <>{[0, 1, 2, 3, 4].map((i) => <SkeletonBlock key={i} className="h-16" />)}</>
      ) : subjectsQ.isError ? (
        <ErrorState onRetry={() => void subjectsQ.refetch()} />
      ) : (
        <>
          {subjects.map((sub, i) => {
            const Icon = SUBJECT_ICONS[sub.icon] ?? CircleHelp;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => { setNavDir(1); setTSubjectId(sub.id); }}
                style={GOLD_VARS}
                className={cn("dx-clay dx-press dx-sheen flex w-full items-center gap-3 p-3.5 text-left", i % 3 === 1 ? "dx-clay--asym" : "dx-clay--hero")}
                aria-label={`${sub.name} — ${sub.classes} classes`}
              >
                <span className="dx-gem"><Icon className="h-[19px] w-[19px]" strokeWidth={2.1} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-extrabold text-[color:var(--zx-ink)]" title={sub.name}>{sub.name}</span>
                  <span className="dx-num block truncate text-[10.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dx-ink-2)]">{sub.code || "—"}</span>
                </span>
                <Pill dot className="shrink-0"><span className="dx-num">{fmtNum(sub.classes)}</span> classes</Pill>
                <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--zx)] opacity-70" strokeWidth={2.4} />
              </button>
            );
          })}
          {subjects.length === 0 && <EmptyState icon={Layers} title="Registry empty" hint="create the first subject below" />}

          <button
            type="button"
            onClick={() => setSubjectSheet(true)}
            style={GOLD_VARS}
            className="dx-clay dx-clay--sq dx-press flex w-full items-center gap-3 p-3.5 text-left"
          >
            <span className="dx-gem dx-gem--sm"><Plus className="h-4 w-4" strokeWidth={2.4} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-extrabold text-[color:var(--zx-ink)]">Add subject</span>
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">name · code · colour · icon</span>
            </span>
          </button>
        </>
      )}
    </div>
  );

  /* ---------------- teachers: level 1 (teachers of subject) ---------------- */
  const subjectName = subjects.find((s) => s.id === tSubjectId)?.name ?? tSubjectId ?? "";
  const teachersLevel = (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="dx-pill dx-press h-11 shrink-0"
          aria-label="Back to subjects"
          onClick={() => { setNavDir(-1); setTSubjectId(null); }}
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.4} /> Subjects
        </button>
        <p className="dx-overline min-w-0 flex-1 truncate" title={subjectName}>{subjectName}</p>
      </div>

      {sectionsQ.isLoading ? (
        <>{[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-16" />)}</>
      ) : sectionsQ.isError ? (
        <ErrorState onRetry={() => void sectionsQ.refetch()} />
      ) : (
        <div className="space-y-1.5">
          {subjectTeachers.map(({ teacher, count }) => {
            const person = peopleQ.data?.teachers.find((x) => x.id === teacher.id) ?? null;
            const homeroomLabel = person?.homeroom
              ? peopleSections.find((x) => x.id === person.homeroom)?.label ?? person.homeroom
              : null;
            return (
              <button
                key={teacher.id}
                type="button"
                className="dx-radar-row dx-press w-full text-left"
                onClick={() => setProfileTeacherId(teacher.id)}
              >
                <Avatar name={teacher.fullName} color={person?.avatarColor ?? null} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]" title={teacher.fullName}>
                    {teacher.fullName}
                  </span>
                  <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
                    <Pill className="shrink-0"><span className="dx-num">{count}</span> classes</Pill>
                    {person?.subjectTaught && <Pill className="max-w-[120px]"><span className="truncate">{person.subjectTaught}</span></Pill>}
                    {homeroomLabel && <Pill tone="ok" className="max-w-[92px]"><span className="truncate">CT · {homeroomLabel}</span></Pill>}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--zx)] opacity-70" strokeWidth={2.4} />
              </button>
            );
          })}
          {subjectTeachers.length === 0 && (
            <EmptyState icon={GraduationCap} title="No teachers on this subject" hint="assign one via the curriculum matrix" />
          )}
        </div>
      )}
    </div>
  );

  /* ---------------- render ---------------- */
  return (
    <ZoneScreen zone="emerald" overline="Director · People" title="People & Roster" icon={Users} pills={pills}>
      {/* ---------- tabs ---------- */}
      <div className="flex items-center justify-between gap-2">
        <Seg
          value={tab}
          options={[{ v: "students", label: "Students" }, { v: "teachers", label: "Teachers" }]}
          onChange={(v) => { setTab(v); setNavDir(1); }}
        />
        {tab === "students" && sGrade && (
          <Pill className="shrink-0" dot>
            <span className="truncate">{sSectionId ? `${sSectionId.toUpperCase()}` : sGrade.name}</span>
          </Pill>
        )}
        {tab === "teachers" && tSubjectId && (
          <Pill className="shrink-0" dot><span className="truncate">{subjectName}</span></Pill>
        )}
      </div>

      {/* ---------- levels (slide/fade 220ms) ---------- */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={levelKey}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: 26 * navDir }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -26 * navDir }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          {tab === "students"
            ? (sLevel === 0 ? gradesLevel : sLevel === 1 ? sectionsLevel : rosterLevel)
            : (tLevel === 0 ? subjectsLevel : teachersLevel)}
        </motion.div>
      </AnimatePresence>

      {/* ---------- add academic year sheet ---------- */}
      <BottomSheet open={yearSheet} title="Add academic year" onClose={() => setYearSheet(false)}>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Start date">
              <input type="date" className="dx-input dx-num h-11 w-full" value={yrStart} onChange={(e) => setYrStart(e.target.value)} />
            </Field>
            <Field label="End date">
              <input type="date" className="dx-input dx-num h-11 w-full" value={yrEnd} onChange={(e) => setYrEnd(e.target.value)} />
            </Field>
          </div>
          <div className="dx-radar-row">
            <span className="min-w-0 flex-1 text-[11.5px] font-semibold text-[color:var(--dx-ink-2)]">Year id · auto-derived from the dates</span>
            <Pill tone="ok" className="dx-num shrink-0">{yrIdPreview || "—"}</Pill>
          </div>
          <Field label="Name — optional (defaults to the id)">
            <input className="dx-input h-11 w-full" placeholder={yrIdPreview || "2027/28"} maxLength={40} value={yrName} onChange={(e) => setYrName(e.target.value)} />
          </Field>
          <Field label="Carry ACTIVE students forward (same grade)">
            <select className="dx-input h-11 w-full" value={yrCarry} onChange={(e) => setYrCarry(e.target.value)}>
              <option value="">Don't carry forward</option>
              {years.map((y) => <option key={y.id} value={y.id}>{y.name} · {y.enrollments} enrolled</option>)}
            </select>
          </Field>
          <TactileSwitch
            icon={Check}
            label="Make this the current year"
            on={yrCurrent}
            onToggle={() => setYrCurrent(!yrCurrent)}
          />
          <div className="flex justify-end">
            <Pod
              label="Create year"
              icon={Plus}
              state={addYear.isPending ? "saving" : "idle"}
              disabled={!yrStart || !yrEnd}
              onClick={() => yrIdPreview && addYear.mutate({
                id: yrIdPreview,
                name: yrName.trim() || undefined,
                startDate: yrStart,
                endDate: yrEnd,
                makeCurrent: yrCurrent,
                carryFrom: yrCarry || undefined,
              })}
            />
          </div>
        </div>
      </BottomSheet>

      {/* ---------- add grade sheet ---------- */}
      <BottomSheet open={gradeSheet} title="Add grade" onClose={() => setGradeSheet(false)}>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Level · 1–14">
              <input
                type="number"
                min={1}
                max={14}
                className="dx-input dx-num h-11 w-full"
                value={gLevel}
                onChange={(e) => setGLevel(e.target.value)}
              />
            </Field>
            <Field label="Stream">
              <select className="dx-input h-11 w-full" value={gStream} onChange={(e) => setGStream(e.target.value)}>
                {STREAMS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Name — optional (defaults to Grade N)">
            <input className="dx-input h-11 w-full" placeholder={gLevel ? `Grade ${gLevel}` : "Grade N"} maxLength={24} value={gName} onChange={(e) => setGName(e.target.value)} />
          </Field>
          <div className="flex justify-end">
            <Pod
              label="Add grade"
              icon={Plus}
              state={addGrade.isPending ? "saving" : "idle"}
              disabled={!gLevel || Number(gLevel) < 1 || Number(gLevel) > 14}
              onClick={() => addGrade.mutate({ level: Number(gLevel), name: gName.trim() || undefined, stream: gStream })}
            />
          </div>
        </div>
      </BottomSheet>

      {/* ---------- add section sheet ---------- */}
      <BottomSheet open={sectionSheet} title={`Add section — ${sGrade?.name ?? "grade"}`} onClose={() => setSectionSheet(false)}>
        <div className="space-y-2">
          <Field label="Letter · A–Z, 1–2 characters">
            <input
              className="dx-input dx-num h-11 w-full uppercase"
              placeholder="A"
              maxLength={2}
              value={secLetter}
              onChange={(e) => setSecLetter(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
            />
          </Field>
          <div className="dx-radar-row">
            <span className="min-w-0 flex-1 text-[11.5px] font-semibold text-[color:var(--dx-ink-2)]">Section id preview</span>
            <Pill tone="ok" className="dx-num shrink-0">{sGrade && secLetter ? `${sGrade.level}${secLetter}` : "—"}</Pill>
          </div>
          <div className="flex justify-end">
            <Pod
              label="Add section"
              icon={Plus}
              state={addSection.isPending ? "saving" : "idle"}
              disabled={!/^[A-Z]{1,2}$/.test(secLetter) || !sGrade}
              onClick={() => sGrade && addSection.mutate({ gradeId: sGrade.id, name: secLetter })}
            />
          </div>
        </div>
      </BottomSheet>

      {/* ---------- batch enroll sheet (preserved) ---------- */}
      <BottomSheet open={enrollSheet} title="Enroll" onClose={() => setEnrollSheet(false)}>
        <Seg value={sheetKind} options={[{ v: "students", label: "Students" }, { v: "teachers", label: "Teachers" }]} onChange={setSheetKind} />

        {sheetKind === "students" && (
          <div className="mt-3">
            <div className="flex items-end gap-2">
              <Field label="Full name" className="min-w-0 flex-1">
                <input className="dx-input h-11 w-full" placeholder="Jane Muthi" value={qaName} onChange={(e) => setQaName(e.target.value)} />
              </Field>
              <Seg value={qaSex} options={[{ v: "M", label: "M" }, { v: "F", label: "F" }]} onChange={setQaSex} />
            </div>
            <div className="mt-2 flex items-end gap-2">
              <Field label="Grade" className="min-w-0 flex-1">
                <select className="dx-input h-11 w-full" value={pickGrade} onChange={(e) => setQaGrade(Number(e.target.value))}>
                  {gradeLevels.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </Field>
              <Field label="Section" className="min-w-0 flex-1">
                <select className="dx-input h-11 w-full" value={pickSection} onChange={(e) => setQaSection(e.target.value)}>
                  {secOptions.map((x) => <option key={x.id} value={x.label}>{x.label}</option>)}
                </select>
              </Field>
              <Pod label="Add" icon={Plus} soft disabled={!qaName.trim() || !pickSection} onClick={() => { setBatch((b) => (b ? `${b}\n` : "") + `${qaName.trim()}, ${qaSex}, ${pickGrade}, ${pickSection}`); setQaName(""); }} />
            </div>

            <Field label="Paste batch — one per line" className="mt-2">
              <textarea className="dx-input w-full resize-none" rows={5} placeholder="Full Name, M, 11, A[, guardianPhone]" value={batch} onChange={(e) => setBatch(e.target.value)} />
            </Field>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {parsed.ok.length > 0 && <Pill tone="ok" dot><span className="dx-num">{parsed.ok.length}</span> ready</Pill>}
              {parsed.err.map((e) => (
                <Pill key={e.line} tone="warn" className="max-w-[220px] truncate">L<span className="dx-num">{e.line}</span> · {e.error}</Pill>
              ))}
              {peopleSections.length === 0 && <Pill tone="warn">no sections yet</Pill>}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <Pod label="Enroll" icon={UserPlus} state={enroll.isPending ? "saving" : "idle"} disabled={parsed.ok.length === 0} onClick={() => enroll.mutate(parsed.ok)} />
              {batch && <Pod label="Clear batch" soft onClick={() => setBatch("")} />}
            </div>

            {enrollResult && (
              <CredentialCard
                created={enrollResult.created.map((c) => ({ name: c.name, sub: c.class, roll: String(c.roll), email: c.email, accessCode: c.accessCode, tempPassword: c.tempPassword }))}
                skipped={enrollResult.skipped}
                onCopy={copy}
              />
            )}
          </div>
        )}

        {sheetKind === "teachers" && (
          <div className="mt-3">
            <Field label="Full name">
              <input className="dx-input h-11 w-full" placeholder="Grace Kimani" value={tName} onChange={(e) => setTName(e.target.value)} />
            </Field>
            <div className="mt-2 flex items-end gap-2">
              <Field label="Subject" className="min-w-0 flex-1">
                <input className="dx-input h-11 w-full" placeholder="Mathematics" value={tSubject} onChange={(e) => setTSubject(e.target.value)} />
              </Field>
              <Field label="Title" className="w-[96px] shrink-0">
                <select className="dx-input h-11 w-full" value={tTitle} onChange={(e) => setTTitle(e.target.value)}>
                  {["Mr.", "Sr.", "Ms."].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </Field>
            </div>
            <div className="mt-3">
              <Pod label="Add teacher" icon={UserPlus} state={addTeacher.isPending ? "saving" : "idle"} disabled={!tName.trim() || !tSubject.trim()} onClick={() => addTeacher.mutate({ fullName: tName.trim(), subjectTaught: tSubject.trim(), title: tTitle })} />
            </div>
            {teacherResult && (
              <CredentialCard
                created={[{ name: teacherResult.name, sub: teacherResult.subject, roll: "", email: teacherResult.email, accessCode: teacherResult.accessCode, tempPassword: teacherResult.tempPassword }]}
                skipped={[]}
                onCopy={copy}
              />
            )}
          </div>
        )}
      </BottomSheet>

      {/* ---------- create subject sheet (ported) ---------- */}
      <BottomSheet open={subjectSheet} title="Add subject" onClose={() => setSubjectSheet(false)}>
        <div className="space-y-2.5">
          <div className="grid grid-cols-[1.7fr_1fr] gap-2">
            <Field label="Name">
              <input className="dx-input h-11 w-full" maxLength={40} placeholder="Subject name" value={subDraft.name} onChange={(e) => setSubDraft({ ...subDraft, name: e.target.value })} />
            </Field>
            <Field label="Code · opt.">
              <input
                className="dx-input dx-num h-11 w-full uppercase"
                maxLength={6}
                placeholder="MAT"
                value={subDraft.code}
                onChange={(e) => setSubDraft({ ...subDraft, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
              />
            </Field>
          </div>
          <div>
            <span className="dx-overline mb-1.5 block">Colour</span>
            <div className="flex flex-wrap gap-1.5">
              {CREATE_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  aria-pressed={subDraft.color === c}
                  onClick={() => setSubDraft({ ...subDraft, color: c })}
                  className="dx-press grid h-[34px] w-[34px] place-items-center rounded-full"
                  style={{ background: c, boxShadow: subDraft.color === c ? `0 0 0 2px var(--dx-canvas), 0 0 0 4px ${c}` : undefined }}
                >
                  {subDraft.color === c && <Check className="h-4 w-4 text-white" strokeWidth={2.6} />}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="dx-overline mb-1.5 block">Icon</span>
            <div className="dx-seg max-w-full overflow-x-auto" role="group" aria-label="Icon">
              {CREATE_ICONS.map(([name, Ico]) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  aria-pressed={subDraft.icon === name}
                  onClick={() => setSubDraft({ ...subDraft, icon: name })}
                  className={cn("h-11 shrink-0", subDraft.icon === name && "dx-on")}
                >
                  <Ico className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </button>
              ))}
            </div>
          </div>
          <Field label="Description — optional">
            <textarea
              className="dx-input w-full resize-none"
              rows={2}
              maxLength={120}
              placeholder="Shown in the curriculum matrix"
              value={subDraft.description}
              onChange={(e) => setSubDraft({ ...subDraft, description: e.target.value })}
            />
          </Field>
          <div className="flex justify-end">
            <Pod
              label="Create subject"
              icon={Plus}
              state={createSubject.isPending ? "saving" : "idle"}
              disabled={subDraft.name.trim().length < 3}
              onClick={() => createSubject.mutate({
                name: subDraft.name.trim(),
                code: subDraft.code.trim() || undefined,
                color: subDraft.color,
                icon: subDraft.icon,
                description: subDraft.description.trim() || undefined,
              })}
            />
          </div>
        </div>
      </BottomSheet>

      {/* ---------- move-student sheet ---------- */}
      <BottomSheet open={moveFor !== null} title="Move student" onClose={() => { setMoveFor(null); setMoveTarget(""); }}>
        {moveFor && (
          <div>
            <div className="dx-radar-row">
              <Avatar name={moveFor.fullName} color={moveFor.avatarColor} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]" title={moveFor.fullName}>{moveFor.fullName}</span>
                <span className="dx-num block truncate text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">{moveFor.id} · {moveFor.sectionLabel}</span>
              </span>
            </div>
            <Field label="Target section" className="mt-2">
              <select className="dx-input h-11 w-full" value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)} aria-label="Target section">
                <option value="">Target section…</option>
                {peopleSections.filter((x) => x.id !== moveFor.sectionId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </Field>
            <div className="mt-3 flex justify-end">
              <Pod
                label="Move"
                icon={ArrowRightLeft}
                state={move.isPending ? "saving" : "idle"}
                disabled={!moveTarget}
                onClick={() => move.mutate({ studentIds: [moveFor.id], toSectionId: moveTarget })}
              />
            </div>
          </div>
        )}
      </BottomSheet>

      {/* ---------- profile portals ---------- */}
      {profileStudent && (
        <StudentProfile
          key={profileStudent.id}
          student={profileStudent}
          onClose={() => setProfileStudent(null)}
        />
      )}
      {profileTeacherId && (
        <TeacherProfile
          key={profileTeacherId}
          teacherId={profileTeacherId}
          peopleSections={peopleSections}
          onClose={() => setProfileTeacherId(null)}
        />
      )}
    </ZoneScreen>
  );
}
