"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Award, BarChart3, BookOpen, CalendarX, ChevronRight, ClipboardCheck, Clock, Copy,
  FileText, Filter, GraduationCap, ShieldAlert, TrendingUp, UserCheck, UserX, Users,
  AlertTriangle, Trophy, type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  Avatar, Chip, D8Header, D8Popup, DonutGauge, EmptyState, Gel, KeyBtn, personName, Skel,
  Star4, TrendSparkline, useDebounced, useScreenTheme, ValueRow, copyText, SearchStadium,
  type ThemeT,
} from "./kit";
import "./analysis.css";

/* ============================================================
   ANALYSIS — Director Mode v8 · "obsidian glass bento".
   Landing = editorial hero + a 3-card bento (Result sky,
   Behavior berry-rose, School champagne gold), each a 5-layer
   depth stack. Drill-downs render in-screen (filter chips,
   live search, scroll lists) and the four popups are wired to
   /api/dm5/analysis + the per-student dossier.
   ============================================================ */

type ResultRow = {
  studentId: string; name: string; gradeId: string; sectionId: string;
  sectionLabel: string; avg: number | null;
};
type BehaviorRow = {
  studentId: string; name: string; gradeId: string; sectionId: string;
  sectionLabel: string; score: number; grade: string; late: number; absent: number;
  incidents: number; concern: number;
};
type BoardEntry = { name: string; sectionLabel: string; value: number; sub?: string };

type AnalysisPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
  passMark: number;
  schoolAvg: number | null;
  results: ResultRow[];
  behavior: BehaviorRow[];
  school: {
    topPerformers: BoardEntry[];
    failing: BoardEntry[];
    behavior: BoardEntry[];
    late: BoardEntry[];
    absent: BoardEntry[];
  };
};

type Dossier = {
  student: {
    id: string; fullName: string; status: string; avatarColor: string | null;
    guardianName: string | null; guardianPhone: string | null; emergencyContact: string | null;
  };
  enrollment: {
    sectionLabel: string; stream: string | null; rollNumber: number | null;
    room: string | null; classTeacher: string | null;
  };
  academics: {
    overall: number | null; band: { label: string; tone: string } | null; resultCount: number;
    subjects: { subjectId: string; subjectName: string; color: string; teacherName: string | null; avg: number | null }[];
    history: { yearId: string; sectionLabel: string; overall: number | null }[];
  };
  attendance: { present: number; absent: number; late: number; total: number; rate: number | null };
  conduct: {
    score: number; band: { label: string; tone: string }; active: number; voided: number;
    records: { id: string; date: string; severity: string; severityLabel: string; weight: number; reason: string; recordedBy: string }[];
  };
};

type AnView = "bento" | "result" | "behavior" | "school";
type ResultTab = "all" | "pass" | "fail";
type Tone = { ink: string; bg: string; edge: string };

/* ---------------- formatting helpers (never NaN) ---------------- */
const fmtPct = (v: number | null | undefined, digits = 0): string => {
  if (v == null || !Number.isFinite(v)) return "—";
  const p = 10 ** digits;
  return `${Math.round(v * p) / p}%`;
};
const fmtInt = (v: number | null | undefined): string =>
  v == null || !Number.isFinite(v) ? "—" : String(Math.round(v));
const signed = (v: number): string => `${v > 0 ? "+" : ""}${Math.round(v * 10) / 10}`;
const ordinal = (n: number): string => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};
const fmtDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
const letterOf = (avg: number): string => {
  if (avg >= 90) return "A";
  if (avg >= 85) return "A-";
  if (avg >= 80) return "B+";
  if (avg >= 75) return "B";
  if (avg >= 70) return "B-";
  if (avg >= 65) return "C+";
  if (avg >= 60) return "C";
  if (avg >= 50) return "D";
  return "F";
};
const LETTER_TONE: Record<string, Tone> = {
  A: { ink: "#10B981", bg: "rgba(16,185,129,.12)", edge: "rgba(16,185,129,.35)" },
  B: { ink: "#0EA5E9", bg: "rgba(14,165,233,.12)", edge: "rgba(14,165,233,.35)" },
  C: { ink: "#D97706", bg: "rgba(217,119,6,.12)", edge: "rgba(217,119,6,.35)" },
  D: { ink: "#EA580C", bg: "rgba(234,88,12,.13)", edge: "rgba(234,88,12,.38)" },
  F: { ink: "#E11D48", bg: "rgba(225,29,72,.12)", edge: "rgba(225,29,72,.38)" },
};
const toneOfLetter = (l: string): Tone => LETTER_TONE[l.charAt(0)] ?? LETTER_TONE.F;
const BEHAVIOR_TONE: Record<string, Tone> = {
  A: { ink: "#10B981", bg: "rgba(16,185,129,.12)", edge: "rgba(16,185,129,.35)" },
  B: { ink: "#0EA5E9", bg: "rgba(14,165,233,.12)", edge: "rgba(14,165,233,.35)" },
  C: { ink: "#D97706", bg: "rgba(217,119,6,.12)", edge: "rgba(217,119,6,.35)" },
  D: { ink: "#E11D48", bg: "rgba(225,29,72,.12)", edge: "rgba(225,29,72,.38)" },
};
const SEV_TONE: Record<string, Tone> = {
  MINOR: { ink: "#FBBF24", bg: "rgba(251,191,36,.12)", edge: "rgba(251,191,36,.35)" },
  MODERATE: { ink: "#FB923C", bg: "rgba(251,146,60,.13)", edge: "rgba(251,146,60,.38)" },
  MAJOR: { ink: "#F43F5E", bg: "rgba(244,63,94,.12)", edge: "rgba(244,63,94,.38)" },
  SEVERE: { ink: "#E11D48", bg: "rgba(225,29,72,.14)", edge: "rgba(225,29,72,.42)" },
};

/* ---------------- the shared dossier query ---------------- */
function useDossier(id: string, yearId?: string) {
  return useQuery<Dossier>({
    queryKey: ["d8", "dm-student", id, yearId ?? ""],
    queryFn: () =>
      api<Dossier>(`/api/dm/students/${encodeURIComponent(id)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`),
    staleTime: 30_000,
    retry: 1,
  });
}

/* ============================================================
   THE SCREEN
   ============================================================ */
export function D8Analysis({ onBack, unreadNotifications }: { onBack: () => void; unreadNotifications: number }) {
  const { theme, toggle } = useScreenTheme("analysis", "dark");
  const [view, setView] = useState<AnView>("bento");
  const [tab, setTab] = useState<ResultTab>("all");
  const [studentModal, setStudentModal] = useState<ResultRow | null>(null);
  const [studentView, setStudentView] = useState<"info" | "analysis">("info");
  const [behaviorModal, setBehaviorModal] = useState<BehaviorRow | null>(null);
  const [behaviorInfo, setBehaviorInfo] = useState<BehaviorRow | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  /* reset the scroll container whenever the drill-down view changes */
  useEffect(() => {
    rootRef.current?.scrollTo({ top: 0 });
  }, [view]);

  const { data, isLoading } = useQuery<AnalysisPayload>({
    queryKey: ["d8", "/api/dm5/analysis"],
    queryFn: () => api<AnalysisPayload>("/api/dm5/analysis"),
    staleTime: 30_000,
    retry: 1,
  });

  const passMark = data?.passMark ?? 50;
  const results = useMemo(() => data?.results ?? [], [data]);
  const withAvg = useMemo(() => results.filter((r) => r.avg != null), [results]);

  const rank = useMemo(() => {
    if (!studentModal || studentModal.avg == null) return null;
    const idx = withAvg.findIndex((r) => r.studentId === studentModal.studentId);
    return idx >= 0 ? idx + 1 : null;
  }, [studentModal, withAvg]);

  const percentile = useMemo(() => {
    if (!studentModal || studentModal.avg == null || withAvg.length < 2) return null;
    const below = withAvg.filter((r) => (r.avg as number) < (studentModal.avg as number)).length;
    return Math.max(1, Math.round((below / (withAvg.length - 1)) * 100));
  }, [studentModal, withAvg]);

  const openStudent = (s: ResultRow) => {
    setStudentModal(s);
    setStudentView("info");
  };
  const openBehavior = (s: BehaviorRow) => {
    setBehaviorModal(s);
    setBehaviorInfo(null);
  };

  const subtitle =
    view === "bento" ? "Results · behavior · school"
    : view === "result" ? "Result · student averages"
    : view === "behavior" ? "Behavior · concern watch"
    : "School · Top 10 boards";

  return (
    <div ref={rootRef} className="d8-analysis d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
      <D8Header
        title="Analysis"
        subtitle={subtitle}
        theme={theme}
        onToggleTheme={toggle}
        unreadNotifications={unreadNotifications}
        back={{
          onClick: () => (view === "bento" ? onBack() : setView("bento")),
          label: view === "bento" ? "Back to School hub" : "Back to Analysis",
        }}
      />

      {view === "bento" && (
        <div className="d8-enter">
          <HeroEditorial theme={theme} />
          <div className="grid grid-cols-2 gap-4 px-4">
            <ResultBento theme={theme} count={data?.results.length ?? 418} onClick={() => setView("result")} />
            <BehaviorBento theme={theme} count={data?.behavior.length ?? 418} onClick={() => setView("behavior")} />
          </div>
          <div className="px-4 pt-4">
            <SchoolBento
              theme={theme}
              avgChip={fmtPct(data?.schoolAvg ?? 76.2, 1)}
              onClick={() => setView("school")}
            />
          </div>
        </div>
      )}

      {view === "result" && (
        <ResultView data={data} isLoading={isLoading} tab={tab} setTab={setTab} theme={theme} onOpen={openStudent} />
      )}
      {view === "behavior" && (
        <BehaviorView data={data} isLoading={isLoading} theme={theme} onOpen={openBehavior} />
      )}
      {view === "school" && <SchoolView data={data} isLoading={isLoading} />}

      {/* ---- Modal 1 · Student Info (tab-switchable to Analysis) ---- */}
      {studentModal && studentView === "info" && (
        <StudentInfoModal
          student={studentModal}
          yearId={data?.yearId}
          passMark={passMark}
          context={tab}
          classAvg={data?.schoolAvg ?? null}
          percentile={percentile}
          classSize={results.length}
          theme={theme}
          onClose={() => setStudentModal(null)}
          onAnalysis={() => setStudentView("analysis")}
        />
      )}

      {/* ---- Modal 2 · Student Analysis (wide, 820) ---- */}
      {studentModal && studentView === "analysis" && (
        <StudentAnalysisModal
          student={studentModal}
          yearId={data?.yearId}
          passMark={passMark}
          classAvg={data?.schoolAvg ?? null}
          rank={rank}
          classSize={results.length}
          theme={theme}
          onClose={() => setStudentModal(null)}
          onInfo={() => setStudentView("info")}
        />
      )}

      {/* ---- Modal 3 · Behavior Detail ---- */}
      {behaviorModal && (
        <BehaviorDetailModal
          student={behaviorModal}
          yearId={data?.yearId}
          theme={theme}
          onClose={() => setBehaviorModal(null)}
          onPolicy={() => setBehaviorInfo(behaviorModal)}
        />
      )}

      {/* ---- Modal 4 · Behavior Info (policy & rubric) ---- */}
      {behaviorInfo && (
        <BehaviorInfoModal
          student={behaviorInfo}
          yearId={data?.yearId}
          theme={theme}
          onClose={() => setBehaviorInfo(null)}
          onBack={() => {
            setBehaviorModal(behaviorInfo);
            setBehaviorInfo(null);
          }}
        />
      )}
    </div>
  );
}

/* ============================================================
   LANDING — editorial hero + the bento trio
   ============================================================ */
function HeroEditorial({ theme }: { theme: ThemeT }) {
  return (
    <section className="px-4 pb-4 pt-3">
      <p style={{ fontSize: 27, fontWeight: 300, letterSpacing: "-0.01em", opacity: 0.86 }}>Explore Your</p>
      <h1 className="d8-display" style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.025em" }}>
        Performance
      </h1>
      <p style={{ marginTop: 5, fontSize: 13.5, fontWeight: 400, opacity: 0.62 }}>
        Insights. Progress. Success.
      </p>
      <div aria-hidden className="mt-3 flex overflow-hidden" style={{ width: 64, height: 4, borderRadius: 999 }}>
        <span
          style={{
            width: "55%",
            background: "linear-gradient(90deg,#F59E0B,#EA580C)",
            boxShadow: "0 0 12px rgba(245,158,11,.55)",
          }}
        />
        <span
          style={{
            width: "45%",
            background: theme === "dark" ? "rgba(255,255,255,.14)" : "rgba(124,45,18,.16)",
          }}
        />
      </div>
    </section>
  );
}

/* card palettes — dark glass obsidian / light creamy editorial */
type Pal = {
  body: string; rim: string; rimBase: string; glow: string; aura: string; dots: string;
  title: string; sub: string; chipBg: string; chipInk: string;
  ctaRing: string; ctaInk: string; ctaBg: string; waves: string[]; sq: string;
};
const RESULT_PAL: Record<ThemeT, Pal> = {
  dark: {
    body: "linear-gradient(155deg, rgba(28,125,235,0.42), rgba(12,46,102,0.62) 52%, rgba(7,20,44,0.88))",
    rim: "linear-gradient(135deg,#7DD3FC 0%,#0EA5E9 45%,#1D4ED8 100%)",
    rimBase: "rgba(125,211,252,.35)",
    glow: "0 14px 36px rgba(14,165,233,0.28)",
    aura: "rgba(14,165,233,.5)",
    dots: "rgba(125,211,252,.45)",
    title: "#F5FAFF",
    sub: "rgba(226,240,255,.78)",
    chipBg: "rgba(7,26,54,.5)",
    chipInk: "#BAE6FD",
    ctaRing: "rgba(2,132,199,.45)",
    ctaInk: "#FFFFFF",
    ctaBg: "rgba(7,20,44,.55)",
    waves: ["rgba(56,189,248,.30)", "rgba(2,132,199,.24)", "rgba(30,58,138,.36)"],
    sq: "linear-gradient(160deg,#38BDF8,#0EA5E9 52%,#1D4ED8)",
  },
  light: {
    body: "linear-gradient(155deg,#EFF8FF,#DBEAFE 52%,#BAE6FD)",
    rim: "linear-gradient(135deg,#38BDF8,#2563EB)",
    rimBase: "rgba(37,99,235,.3)",
    glow: "0 14px 36px rgba(37,99,235,.16)",
    aura: "rgba(37,99,235,.35)",
    dots: "rgba(37,99,235,.4)",
    title: "#0C2D57",
    sub: "#1E4E8C",
    chipBg: "rgba(255,255,255,.66)",
    chipInk: "#0C4A87",
    ctaRing: "rgba(2,132,199,.45)",
    ctaInk: "#0369A1",
    ctaBg: "rgba(255,255,255,.6)",
    waves: ["rgba(56,189,248,.35)", "rgba(147,197,253,.4)", "rgba(30,64,175,.18)"],
    sq: "linear-gradient(160deg,#60C8FA,#0EA5E9 52%,#1D4ED8)",
  },
};
const BEHAVIOR_PAL: Record<ThemeT, Pal> = {
  dark: {
    body: "linear-gradient(155deg, rgba(219,39,119,0.42), rgba(131,24,67,0.64) 55%, rgba(28,9,24,0.90))",
    rim: "linear-gradient(135deg,#F9A8D4,#EC4899 45%,#9D174D)",
    rimBase: "rgba(249,168,212,.35)",
    glow: "0 14px 36px rgba(236,72,153,0.28)",
    aura: "rgba(236,72,153,.5)",
    dots: "rgba(249,168,212,.5)",
    title: "#FFF5F9",
    sub: "rgba(255,228,240,.78)",
    chipBg: "rgba(59,7,32,.5)",
    chipInk: "#F9A8D4",
    ctaRing: "rgba(159,24,60,.45)",
    ctaInk: "#FFFFFF",
    ctaBg: "rgba(40,5,22,.55)",
    waves: ["rgba(249,168,212,.3)", "rgba(236,72,153,.26)", "rgba(157,23,77,.36)"],
    sq: "linear-gradient(160deg,#F9A8D4,#EC4899 52%,#9D174D)",
  },
  light: {
    body: "linear-gradient(155deg,#FFF5F7,#FCE7F3 55%,#FBCFE8)",
    rim: "linear-gradient(135deg,#F472B6,#DB2777)",
    rimBase: "rgba(219,39,119,.3)",
    glow: "0 14px 36px rgba(219,39,119,.16)",
    aura: "rgba(219,39,119,.32)",
    dots: "rgba(219,39,119,.38)",
    title: "#500724",
    sub: "#9D174D",
    chipBg: "rgba(255,255,255,.66)",
    chipInk: "#9D174D",
    ctaRing: "rgba(159,24,60,.4)",
    ctaInk: "#9D174D",
    ctaBg: "rgba(255,255,255,.6)",
    waves: ["rgba(249,168,212,.4)", "rgba(244,114,182,.32)", "rgba(157,23,77,.2)"],
    sq: "linear-gradient(160deg,#F9A8D4,#EC4899 52%,#9D174D)",
  },
};
const SCHOOL_PAL: Record<ThemeT, Pal> = {
  dark: {
    body: "linear-gradient(135deg, rgba(180,115,28,0.36), rgba(69,44,16,0.68) 48%, rgba(18,15,13,0.92))",
    rim: "linear-gradient(135deg,#FEF08A,#D97706 50%,#78350F)",
    rimBase: "rgba(254,240,138,.35)",
    glow: "0 14px 36px rgba(217,119,6,.24)",
    aura: "rgba(217,119,6,.45)",
    dots: "rgba(253,230,138,.4)",
    title: "#FFF9EC",
    sub: "rgba(253,243,208,.8)",
    chipBg: "rgba(41,26,7,.55)",
    chipInk: "#FDE68A",
    ctaRing: "rgba(217,119,6,.5)",
    ctaInk: "#FFFBEB",
    ctaBg: "rgba(24,15,3,.55)",
    waves: ["rgba(245,196,81,.28)", "rgba(217,119,6,.24)", "rgba(120,53,15,.4)"],
    sq: "linear-gradient(160deg,#F5CE7E,#D97706 52%,#78350F)",
  },
  light: {
    body: "linear-gradient(135deg,#FFFBEB,#FEF3C7 48%,#FDE68A)",
    rim: "linear-gradient(135deg,#F59E0B,#D97706)",
    rimBase: "rgba(217,119,6,.3)",
    glow: "0 14px 36px rgba(217,119,6,.18)",
    aura: "rgba(217,119,6,.35)",
    dots: "rgba(217,119,6,.4)",
    title: "#291806",
    sub: "#78350F",
    chipBg: "rgba(255,255,255,.66)",
    chipInk: "#92400E",
    ctaRing: "rgba(217,119,6,.45)",
    ctaInk: "#92400E",
    ctaBg: "rgba(255,255,255,.6)",
    waves: ["rgba(245,196,81,.4)", "rgba(251,191,36,.3)", "rgba(120,53,15,.16)"],
    sq: "linear-gradient(160deg,#F5CE7E,#D97706 52%,#78350F)",
  },
};

/* the 5-layer bento shell: aura → luminous rim → frosted body → micro-art → content */
function BentoShell({
  pal, onClick, ariaLabel, minHeight, radius = 28, children,
}: {
  pal: Pal; onClick: () => void; ariaLabel: string; minHeight: number; radius?: number; children: ReactNode;
}) {
  return (
    <div className="relative h-full">
      {/* L0 — ambient aura bleeding outside */}
      <span
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          inset: -18,
          borderRadius: radius + 18,
          background: `radial-gradient(closest-side, ${pal.aura}, transparent 76%)`,
          filter: "blur(20px)",
          opacity: 0.5,
        }}
      />
      {/* L1 rim + L2 frosted body */}
      <div
        className="d8-bento d8-an-card h-full"
        style={{
          "--bt-rim": pal.rimBase,
          "--bt-body": pal.body,
          "--bt-glow": pal.glow,
          borderRadius: radius,
          minHeight,
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        } as CSSProperties}
      >
        {/* L1 — gradient rim overlay with top-left specular catchlight */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            borderRadius: "inherit",
            padding: 1.5,
            background: pal.rim,
            WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
            WebkitMaskComposite: "xor",
            mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
            maskComposite: "exclude",
          }}
        />
        {children}
        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel}
          className="absolute inset-0 z-[4] cursor-pointer"
          style={{ background: "transparent", border: "none", borderRadius: "inherit" }}
        />
      </div>
    </div>
  );
}

/* L3 — silk wave ribbons across the lower third */
function WavesSvg({ colors }: { colors: string[] }) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 w-full"
      style={{ height: "46%" }}
      viewBox="0 0 300 120"
      preserveAspectRatio="none"
    >
      <path d="M0 66 C55 36 120 96 180 62 C222 40 262 56 300 46 L300 120 L0 120 Z" fill={colors[0]} />
      <path d="M0 88 C65 58 140 108 210 76 C252 58 282 72 300 64 L300 120 L0 120 Z" fill={colors[1]} />
      <path d="M0 106 C75 86 160 120 300 98 L300 120 L0 120 Z" fill={colors[2]} />
    </svg>
  );
}

/* L4 — the 2.5D extruded squircle medallion */
function SquircleIcon({ gradient, children }: { gradient: string; children: ReactNode }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center"
      style={{
        width: 78,
        height: 78,
        borderRadius: 22,
        background: gradient,
        boxShadow:
          "inset 0 2px 3px rgba(255,255,255,.5), inset 0 -8px 14px rgba(0,0,0,.32), inset 0 0 0 1px rgba(255,255,255,.22), 0 12px 26px -8px rgba(0,0,0,.5)",
      }}
    >
      <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 78 78" fill="none">
        <path d="M11 36 C14 12 40 5 58 12" stroke="rgba(255,255,255,.75)" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      {children}
    </span>
  );
}

/* document sheet + overlapping circular checkmark badge */
function ResultDocArt() {
  return (
    <>
      <svg width="42" height="48" viewBox="0 0 44 50" fill="none" aria-hidden>
        <path
          d="M8 3h17l11 11v31a3.5 3.5 0 0 1-3.5 3.5h-24.5A3.5 3.5 0 0 1 4.5 45V6.5A3.5 3.5 0 0 1 8 3z"
          fill="#F6FAFF"
          stroke="#3B5F82"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M25 3v7.5a3 3 0 0 0 3 3h8" fill="#D6E9FB" stroke="#3B5F82" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="10" y="22" width="24" height="3.2" rx="1.6" fill="#38BDF8" />
        <rect x="10" y="30" width="24" height="3.2" rx="1.6" fill="#93C5FD" />
        <rect x="10" y="38" width="14" height="3.2" rx="1.6" fill="#93C5FD" />
      </svg>
      <span
        aria-hidden
        className="absolute grid place-items-center"
        style={{
          right: -6,
          bottom: -5,
          width: 27,
          height: 27,
          borderRadius: 999,
          background: "radial-gradient(circle at 30% 26%, #7DD3FC, #0EA5E9 55%, #1D4ED8)",
          boxShadow: "inset 0 1.5px 2px rgba(255,255,255,.6), 0 6px 14px -4px rgba(14,165,233,.75)",
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 13 4 4 10-10" />
        </svg>
      </span>
    </>
  );
}

/* shield silhouette with a bold exclamation mark */
function ShieldArt() {
  return (
    <svg width="40" height="46" viewBox="0 0 24 28" fill="none" aria-hidden>
      <path
        d="M12 1.6 22 5.6v6.9c0 6.4-4.2 11.3-10 13.9-5.8-2.6-10-7.5-10-13.9V5.6z"
        fill="#FFF1F7"
        stroke="#7A1E4B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect x="10.6" y="7.6" width="2.8" height="9.5" rx="1.4" fill="#BE185D" />
      <circle cx="12" cy="20.9" r="1.8" fill="#BE185D" />
    </svg>
  );
}

/* the champagne trophy — laurel branches, recessed star, tiered pedestal */
function TrophyArt({ theme }: { theme: ThemeT }) {
  const uid = useId().replace(/:/g, "");
  const gold = `tg${uid}`;
  const deep = `td${uid}`;
  const ink = theme === "dark" ? "rgba(254,243,199,.45)" : "#78350F";
  const leaf = theme === "dark" ? "rgba(245,196,81,.85)" : "#C48A28";
  return (
    <div className="relative flex items-center justify-center" aria-hidden>
      <svg width="160" height="150" viewBox="0 0 170 150" fill="none">
        <defs>
          <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFE9A8" />
            <stop offset="45%" stopColor="#E9BE62" />
            <stop offset="100%" stopColor="#9C6B19" />
          </linearGradient>
          <linearGradient id={deep} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F5CE7E" />
            <stop offset="52%" stopColor="#C48A28" />
            <stop offset="100%" stopColor="#8A5A10" />
          </linearGradient>
        </defs>
        {/* flanking laurel branches */}
        <g>
          <path d="M30 132 C16 118 14 88 26 66" stroke={leaf} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <ellipse cx="14" cy="74" rx="7" ry="2.6" transform="rotate(-34 14 74)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="13" cy="88" rx="7" ry="2.6" transform="rotate(-16 13 88)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="16" cy="103" rx="7" ry="2.6" transform="rotate(-4 16 103)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="24" cy="118" rx="6.4" ry="2.4" transform="rotate(8 24 118)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="25" cy="80" rx="6.2" ry="2.4" transform="rotate(-52 25 80)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="22" cy="97" rx="6.2" ry="2.4" transform="rotate(-34 22 97)" fill={leaf} stroke={ink} strokeWidth="0.5" />
        </g>
        <g>
          <path d="M140 132 C154 118 156 88 144 66" stroke={leaf} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <ellipse cx="156" cy="74" rx="7" ry="2.6" transform="rotate(34 156 74)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="157" cy="88" rx="7" ry="2.6" transform="rotate(16 157 88)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="154" cy="103" rx="7" ry="2.6" transform="rotate(4 154 103)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="146" cy="118" rx="6.4" ry="2.4" transform="rotate(-8 146 118)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="145" cy="80" rx="6.2" ry="2.4" transform="rotate(52 145 80)" fill={leaf} stroke={ink} strokeWidth="0.5" />
          <ellipse cx="148" cy="97" rx="6.2" ry="2.4" transform="rotate(34 148 97)" fill={leaf} stroke={ink} strokeWidth="0.5" />
        </g>
        {/* curved handles */}
        <path d="M48 36 C31 36 24 56 41 64" stroke={ink} strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M48 36 C31 36 24 56 41 64" stroke={`url(#${gold})`} strokeWidth="6.4" strokeLinecap="round" fill="none" />
        <path d="M122 36 C139 36 146 56 129 64" stroke={ink} strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M122 36 C139 36 146 56 129 64" stroke={`url(#${gold})`} strokeWidth="6.4" strokeLinecap="round" fill="none" />
        {/* bowl + rim */}
        <path
          d="M50 24 h70 v14 c0 22 -13 34 -35 40 -22 -6 -35 -18 -35 -40 z"
          fill={`url(#${gold})`}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="46" y="17" width="78" height="9" rx="4.5" fill={`url(#${deep})`} stroke={ink} strokeWidth="2" />
        {/* recessed star on the bowl */}
        <path
          d="M85 40 l3.6 7.7 8.5 1.1 -6.3 5.8 1.7 8.4 -7.5 -4.3 -7.5 4.3 1.7 -8.4 -6.3 -5.8 8.5 -1.1 z"
          fill="#8A5A10"
          opacity="0.9"
          stroke="rgba(255,244,214,.55)"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* stem + tiered pedestal */}
        <path d="M80 78 L90 78 L87 93 L83 93 Z" fill={`url(#${deep})`} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="70" y="93" width="30" height="9" rx="3" fill={`url(#${gold})`} stroke={ink} strokeWidth="1.8" />
        <rect x="62" y="104" width="46" height="11" rx="4" fill={`url(#${deep})`} stroke={ink} strokeWidth="1.8" />
        <rect x="54" y="117" width="62" height="13" rx="5" fill={`url(#${gold})`} stroke={ink} strokeWidth="2" />
        {/* specular shine */}
        <path d="M58 30 c0 14 5 24 12 30" stroke="rgba(255,255,255,.5)" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      <Star4 size={14} className="absolute left-2 top-4" color="#FDE68A" />
      <Star4 size={10} className="absolute right-3 top-9" color="#F5CE7E" />
      <Star4 size={12} className="absolute bottom-2 right-8" color="#FDE68A" />
    </div>
  );
}

/* ---------------- Card A · Result (sky-azure) ---------------- */
function ResultBento({ theme, count, onClick }: { theme: ThemeT; count: number; onClick: () => void }) {
  const p = RESULT_PAL[theme];
  return (
    <BentoShell pal={p} onClick={onClick} ariaLabel="Open Result analysis" minHeight={258}>
      <span aria-hidden className="d8-dots" style={{ "--dot-c": p.dots, top: 12, right: 12, width: 76, height: 56 } as CSSProperties} />
      <WavesSvg colors={p.waves} />
      <div className="relative z-[2] flex h-full flex-col p-4">
        <SquircleIcon gradient={p.sq}>
          <ResultDocArt />
        </SquircleIcon>
        <div className="mt-auto">
          <p className="d8-display" style={{ fontSize: 22, color: p.title }}>Result</p>
          <p style={{ fontSize: 13, fontWeight: 600, color: p.sub, marginTop: 2 }}>View Students Result</p>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="d8-an-count d8-data" style={{ background: p.chipBg, color: p.chipInk }}>{count}</span>
          <span
            className="d8-an-cta shrink-0"
            style={{
              width: 42,
              height: 42,
              borderRadius: 999,
              border: `1.5px solid ${p.ctaRing}`,
              background: p.ctaBg,
              color: p.ctaInk,
              boxShadow: "inset 0 1px 0 rgba(255,255,255,.18), 0 6px 14px -6px rgba(0,0,0,.4)",
            }}
            aria-hidden
          >
            <ChevronRight size={19} strokeWidth={2.6} />
          </span>
        </div>
      </div>
    </BentoShell>
  );
}

/* ---------------- Card B · Behavior (berry-rose) ---------------- */
function BehaviorBento({ theme, count, onClick }: { theme: ThemeT; count: number; onClick: () => void }) {
  const p = BEHAVIOR_PAL[theme];
  return (
    <BentoShell pal={p} onClick={onClick} ariaLabel="Open Behavior analysis" minHeight={258}>
      <span
        aria-hidden
        className="d8-an-orb absolute"
        style={{
          top: 14,
          right: 14,
          width: 46,
          height: 46,
          borderRadius: 999,
          background: "radial-gradient(circle at 32% 28%, #FDE7F3 0%, #F9A8D4 30%, #EC4899 62%, #500724 100%)",
          boxShadow: "inset 0 2px 3px rgba(255,255,255,.55), inset 0 -6px 10px rgba(80,7,36,.5), 0 8px 18px -6px rgba(236,72,153,.65)",
        }}
      />
      <span aria-hidden className="d8-dots" style={{ "--dot-c": p.dots, bottom: 14, right: 12, width: 62, height: 62 } as CSSProperties} />
      <WavesSvg colors={p.waves} />
      <div className="relative z-[2] flex h-full flex-col p-4">
        <SquircleIcon gradient={p.sq}>
          <ShieldArt />
        </SquircleIcon>
        <div className="mt-auto">
          <p className="d8-display" style={{ fontSize: 22, color: p.title }}>Behavior</p>
          <p style={{ fontSize: 13, fontWeight: 600, color: p.sub, marginTop: 2 }}>Track Behavior</p>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="d8-an-count d8-data" style={{ background: p.chipBg, color: p.chipInk }}>{count}</span>
          <span
            className="d8-an-cta shrink-0"
            style={{
              width: 42,
              height: 42,
              borderRadius: 999,
              border: `1.5px solid ${p.ctaRing}`,
              background: p.ctaBg,
              color: p.ctaInk,
              boxShadow: "inset 0 1px 0 rgba(255,255,255,.18), 0 6px 14px -6px rgba(0,0,0,.4)",
            }}
            aria-hidden
          >
            <ChevronRight size={19} strokeWidth={2.6} />
          </span>
        </div>
      </div>
    </BentoShell>
  );
}

/* ---------------- Card C · School (champagne gold, wide) ---------------- */
function SchoolBento({ theme, avgChip, onClick }: { theme: ThemeT; avgChip: string; onClick: () => void }) {
  const p = SCHOOL_PAL[theme];
  return (
    <BentoShell pal={p} onClick={onClick} ariaLabel="Open School statistics" minHeight={224}>
      {/* micro-art: ellipsis, metallic ribbon, diagonal weave */}
      <span aria-hidden className="absolute" style={{ top: 16, right: 18, display: "flex", gap: 4 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: 4, height: 4, borderRadius: 999, background: "rgba(253,230,138,.75)" }} />
        ))}
      </span>
      <span
        aria-hidden
        className="absolute"
        style={{
          right: -18,
          bottom: 28,
          width: 130,
          height: 13,
          borderRadius: 999,
          transform: "rotate(-18deg)",
          background:
            "linear-gradient(90deg, rgba(254,243,199,0), rgba(254,240,190,.55), rgba(217,119,6,.5), rgba(254,243,199,0))",
          boxShadow: "0 2px 8px rgba(217,119,6,.35)",
        }}
      />
      <span
        aria-hidden
        className="absolute"
        style={{
          right: 0,
          bottom: 0,
          width: 132,
          height: 66,
          borderRadius: "inherit",
          opacity: 0.5,
          background: "repeating-linear-gradient(45deg, rgba(253,230,138,.09) 0 2px, transparent 2px 7px)",
          maskImage: "linear-gradient(240deg, transparent 30%, #000 100%)",
          WebkitMaskImage: "linear-gradient(240deg, transparent 30%, #000 100%)",
        }}
      />
      <div className="relative z-[2] flex h-full items-center gap-1 p-4">
        <div className="relative flex w-[44%] shrink-0 items-center justify-center">
          <TrophyArt theme={theme} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 pl-1">
          <p className="d8-display" style={{ fontSize: 22, color: p.title }}>School</p>
          <p style={{ fontSize: 13, fontWeight: 600, color: p.sub }}>View School Statistics</p>
          <div className="mt-2 flex items-center gap-2.5">
            <span className="d8-an-count d8-data" style={{ background: p.chipBg, color: p.chipInk }}>{avgChip}</span>
            <span
              className="d8-an-cta shrink-0"
              style={{
                width: 42,
                height: 42,
                borderRadius: 999,
                border: `1.5px solid ${p.ctaRing}`,
                background: p.ctaBg,
                color: p.ctaInk,
                boxShadow: "inset 0 1px 0 rgba(255,255,255,.18), 0 6px 14px -6px rgba(0,0,0,.4)",
              }}
              aria-hidden
            >
              <ChevronRight size={19} strokeWidth={2.6} />
            </span>
          </div>
        </div>
      </div>
    </BentoShell>
  );
}

/* ============================================================
   DRILL-DOWN · RESULT — filter chips + live search + roster
   ============================================================ */
function ResultView({
  data, isLoading, tab, setTab, theme, onOpen,
}: {
  data?: AnalysisPayload; isLoading: boolean; tab: ResultTab; setTab: (t: ResultTab) => void;
  theme: ThemeT; onOpen: (s: ResultRow) => void;
}) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 220);
  const passMark = data?.passMark ?? 50;
  const all = data?.results ?? [];
  const passCount = all.filter((s) => s.avg != null && s.avg >= passMark).length;
  const failCount = all.filter((s) => s.avg != null && s.avg < passMark).length;

  const rows = useMemo(() => {
    const base =
      tab === "pass" ? all.filter((s) => s.avg != null && s.avg >= passMark)
      : tab === "fail" ? all.filter((s) => s.avg != null && s.avg < passMark)
      : all;
    const needle = dq.trim().toLowerCase();
    return needle ? base.filter((s) => s.name.toLowerCase().includes(needle)) : base;
  }, [all, tab, dq, passMark]);

  const good = theme === "dark" ? "#4ADE80" : "#059669";
  const bad = theme === "dark" ? "#FB7185" : "#E11D48";

  return (
    <section className="px-4 pb-6 pt-3">
      <div className="pb-3">
        <h2 className="d8-display text-[1.25rem]">Student Results</h2>
        <p className="text-[0.72rem] font-semibold opacity-60">
          Pass mark {passMark}% · {rows.length} of {all.length} students · tap for info
        </p>
      </div>
      <div className="flex flex-wrap gap-2 pb-3">
        <button type="button" className="d8-an-fchip d8-data" data-on={tab === "all"} onClick={() => setTab("all")}>
          All · {all.length}
        </button>
        <button type="button" className="d8-an-fchip d8-data" data-on={tab === "pass"} onClick={() => setTab("pass")}>
          Passing · {passCount}
        </button>
        <button type="button" className="d8-an-fchip d8-data" data-on={tab === "fail"} onClick={() => setTab("fail")}>
          Failing · {failCount}
        </button>
      </div>
      <div className="pb-3">
        <SearchStadium value={q} onChange={setQ} placeholder="Search students…" />
      </div>
      <div className="d8-stag space-y-2">
        {isLoading && [1, 2, 3, 4, 5, 6].map((i) => <Skel key={i} style={{ height: 58, borderRadius: 18 }} />)}
        {!isLoading && rows.length === 0 && (
          <EmptyState icon={Users} text="No students in this view" hint="Try another filter or clear the search." />
        )}
        {!isLoading && rows.map((s, i) => (
          <button
            key={s.studentId}
            type="button"
            className="d8-an-row"
            onClick={() => onOpen(s)}
            aria-label={`Student info · ${personName(s.name)}`}
          >
            <span className="d8-data w-6 shrink-0 text-center text-[0.7rem] font-bold opacity-50">{i + 1}</span>
            <Avatar name={s.name} size={38} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.88rem] font-bold leading-tight">{personName(s.name)}</span>
              <span className="block truncate text-[0.66rem] font-semibold opacity-55">{s.sectionLabel}</span>
            </span>
            <span
              className="d8-an-avg d8-data"
              style={{ color: s.avg == null ? undefined : s.avg < passMark ? bad : good }}
            >
              {fmtPct(s.avg)}
            </span>
            <ChevronRight size={15} strokeWidth={2.5} className="shrink-0 opacity-40" />
          </button>
        ))}
      </div>
    </section>
  );
}

/* ============================================================
   DRILL-DOWN · BEHAVIOR — concern board
   ============================================================ */
function BehaviorView({
  data, isLoading, theme, onOpen,
}: { data?: AnalysisPayload; isLoading: boolean; theme: ThemeT; onOpen: (s: BehaviorRow) => void }) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 220);
  const rows = useMemo(() => {
    const base = data?.behavior ?? [];
    const needle = dq.trim().toLowerCase();
    return needle ? base.filter((s) => s.name.toLowerCase().includes(needle)) : base;
  }, [data, dq]);

  return (
    <section className="px-4 pb-6 pt-3">
      <div className="flex flex-wrap items-end justify-between gap-2 pb-3">
        <div>
          <h2 className="d8-display text-[1.25rem]">Behavior Records</h2>
          <p className="text-[0.72rem] font-semibold opacity-60">Concern · highest first · {rows.length} students</p>
        </div>
        <div className="flex items-center gap-1.5">
          {(["A", "B", "C", "D"] as const).map((g) => (
            <span
              key={g}
              className="d8-an-grade d8-data"
              style={{ color: BEHAVIOR_TONE[g].ink, background: BEHAVIOR_TONE[g].bg, boxShadow: `inset 0 0 0 1px ${BEHAVIOR_TONE[g].edge}` }}
            >
              {g}
            </span>
          ))}
        </div>
      </div>
      <div className="pb-3">
        <SearchStadium value={q} onChange={setQ} placeholder="Search students…" />
      </div>
      <div className="d8-stag space-y-2" style={{ ["--row-hover" as string]: "rgba(249,168,212,.45)" }}>
        {isLoading && [1, 2, 3, 4, 5, 6].map((i) => <Skel key={i} style={{ height: 64, borderRadius: 18 }} />)}
        {!isLoading && rows.length === 0 && (
          <EmptyState icon={ShieldAlert} text="No behavior records" hint="The concern board fills as incidents, lates and absences are recorded." />
        )}
        {!isLoading && rows.map((s) => (
          <button
            key={s.studentId}
            type="button"
            className="d8-an-row"
            onClick={() => onOpen(s)}
            aria-label={`Behavior detail · ${personName(s.name)}`}
          >
            <Avatar name={s.name} size={38} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.88rem] font-bold leading-tight">{personName(s.name)}</span>
              <span className="block truncate text-[0.66rem] font-semibold opacity-55">{s.sectionLabel}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="flex items-center gap-1">
                <span className="d8-an-mini d8-data" style={{ color: "#D97706", background: "rgba(217,119,6,.13)" }}>
                  <ShieldAlert size={10} strokeWidth={2.5} /> {fmtInt(s.incidents)}
                </span>
                <span className="d8-an-mini d8-data" style={{ color: "#FBBF24", background: "rgba(251,191,36,.13)" }}>
                  <Clock size={10} strokeWidth={2.5} /> {fmtInt(s.late)}
                </span>
                <span className="d8-an-mini d8-data" style={{ color: "#E11D48", background: "rgba(225,29,72,.12)" }}>
                  <CalendarX size={10} strokeWidth={2.5} /> {fmtInt(s.absent)}
                </span>
              </span>
              <span className="d8-data pr-0.5 text-[0.62rem] font-bold opacity-50">
                concern index {fmtInt(s.concern)}
              </span>
            </span>
            <span
              className="d8-an-grade d8-data shrink-0"
              style={{
                color: (BEHAVIOR_TONE[s.grade] ?? BEHAVIOR_TONE.D).ink,
                background: (BEHAVIOR_TONE[s.grade] ?? BEHAVIOR_TONE.D).bg,
                boxShadow: `inset 0 0 0 1px ${(BEHAVIOR_TONE[s.grade] ?? BEHAVIOR_TONE.D).edge}`,
              }}
            >
              {s.grade}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ============================================================
   DRILL-DOWN · SCHOOL — the five Top-10 boards
   ============================================================ */
function SchoolView({ data, isLoading }: { data?: AnalysisPayload; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="space-y-3.5 px-4 pt-3">
        {[1, 2, 3, 4, 5].map((i) => <Skel key={i} style={{ height: 210, borderRadius: 16 }} />)}
      </div>
    );
  }
  if (!data) {
    return (
      <div className="px-4 pt-6">
        <EmptyState icon={Trophy} text="No analysis yet" hint="Boards appear once results and conduct records exist." />
      </div>
    );
  }
  const boards: { key: string; title: string; icon: LucideIcon; tint: string; rows: BoardEntry[]; fmt: (v: number) => string }[] = [
    { key: "top", title: "Top 10 Scoring Students", icon: Award, tint: "#10B981", rows: data.school.topPerformers, fmt: (v) => fmtPct(v) },
    { key: "fail", title: "Top 10 Failing Students", icon: UserX, tint: "#E11D48", rows: data.school.failing, fmt: (v) => fmtPct(v) },
    { key: "behavior", title: "Top 10 Bad Behavior", icon: ShieldAlert, tint: "#DB2777", rows: data.school.behavior, fmt: (v) => `${Math.round(v)} pts` },
    { key: "late", title: "Top 10 Late Coming", icon: Clock, tint: "#D97706", rows: data.school.late, fmt: (v) => fmtInt(v) },
    { key: "absent", title: "Top 10 Absent", icon: CalendarX, tint: "#7C3AED", rows: data.school.absent, fmt: (v) => fmtInt(v) },
  ];
  return (
    <div className="d8-stag space-y-3.5 px-4 pb-6 pt-3">
      <div>
        <h2 className="d8-display text-[1.25rem]">School Statistics</h2>
        <p className="text-[0.72rem] font-semibold opacity-60">
          Five live Top-10 boards · school average {fmtPct(data.schoolAvg, 1)} · pass mark {data.passMark}%
        </p>
      </div>
      {boards.map((b) => (
        <SchoolBoard key={b.key} title={b.title} icon={b.icon} tint={b.tint} rows={b.rows} fmt={b.fmt} />
      ))}
    </div>
  );
}

function SchoolBoard({
  title, icon: Icon, tint, rows, fmt,
}: {
  title: string; icon: LucideIcon; tint: string; rows: BoardEntry[]; fmt: (v: number) => string;
}) {
  return (
    <section className="d8-sec" style={{ padding: 14 }}>
      <header className="mb-2 flex items-center gap-2.5">
        <span
          className="grid shrink-0 place-items-center"
          style={{
            width: 30,
            height: 30,
            borderRadius: 10,
            color: tint,
            background: `color-mix(in srgb, ${tint} 15%, transparent)`,
            boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tint} 32%, transparent)`,
          }}
        >
          <Icon size={15} strokeWidth={2.3} />
        </span>
        <h3 className="d8-display min-w-0 flex-1 truncate text-[0.92rem]">{title}</h3>
        <span className="d8-data text-[0.7rem] opacity-50">{rows.length}</span>
      </header>
      {rows.length === 0 ? (
        <p className="py-5 text-center text-[0.78rem] font-semibold opacity-45">No entries yet</p>
      ) : (
        <ol className="space-y-0.5">
          {rows.map((r, i) => (
            <li
              key={`${r.name}-${i}`}
              className="flex items-center gap-2.5 rounded-[12px] px-1.5 py-[7px]"
              style={{ background: i % 2 === 0 ? "rgba(127,127,150,.05)" : "transparent" }}
            >
              <span className="d8-data w-6 shrink-0 text-center text-[0.7rem] font-bold" style={{ color: tint, opacity: 0.85 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.82rem] font-bold">{personName(r.name)}</span>
                <span className="block truncate text-[0.62rem] font-semibold opacity-50">{r.sub ?? r.sectionLabel}</span>
              </span>
              <span className="d8-data shrink-0 text-[0.8rem] font-bold" style={{ color: tint }}>{fmt(r.value)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ============================================================
   MODAL 1 · STUDENT INFO — identity + quick summary (maxW 760)
   ============================================================ */
function Kpi({ icon: Icon, tint, label, value }: { icon: LucideIcon; tint: string; label: string; value: string | null }) {
  return (
    <div className="d8-an-kpi">
      <div className="flex items-center gap-2">
        <span className="grid place-items-center" style={{ color: tint }}>
          <Icon size={14} strokeWidth={2.3} />
        </span>
        <span className="d8-label" style={{ opacity: 0.6 }}>{label}</span>
      </div>
      {value == null ? (
        <Skel style={{ height: 24, width: 76, marginTop: 8 }} />
      ) : (
        <p className="d8-data mt-1.5" style={{ fontSize: 22, fontWeight: 800, color: tint }}>{value}</p>
      )}
    </div>
  );
}

function StudentInfoModal({
  student, yearId, passMark, context, classAvg, percentile, classSize, theme, onClose, onAnalysis,
}: {
  student: ResultRow; yearId: string | undefined; passMark: number; context: ResultTab;
  classAvg: number | null; percentile: number | null; classSize: number; theme: ThemeT;
  onClose: () => void; onAnalysis: () => void;
}) {
  const { data: doss, isLoading } = useDossier(student.studentId, yearId);
  const dark = theme === "dark";
  const passing = student.avg != null && student.avg >= passMark;
  const overall = doss?.academics.overall ?? student.avg;
  const heroInk = overall == null ? undefined : overall >= passMark ? (dark ? "#67E8F9" : "#0369A1") : (dark ? "#FDA4AF" : "#BE123C");
  const contextLabel = context === "pass" ? "Passing" : context === "fail" ? "Failing" : "All students";

  return (
    <D8Popup
      open
      onClose={onClose}
      variant="analysis"
      accent="#0EA5E9"
      accentDeep="#1D4ED8"
      title={personName(student.name)}
      subtitle={student.sectionLabel}
      medallion={
        <Gel size={44} color="#0EA5E9" color2="#1D4ED8" glow="rgba(14,165,233,.55)">
          <FileText size={19} strokeWidth={2.2} />
        </Gel>
      }
      maxW={760}
      minH={72}
      tabs={[{ key: "info", label: "Info" }, { key: "analysis", label: "Analysis" }]}
      activeTab="info"
      onTab={(k) => { if (k === "analysis") onAnalysis(); }}
      footer={
        <>
          <KeyBtn onClick={onClose}>Close</KeyBtn>
          <KeyBtn acc style={{ "--ka": "#0EA5E9", "--kglow": "rgba(14,165,233,.6)" } as CSSProperties} onClick={onAnalysis}>
            <BarChart3 size={14} strokeWidth={2.4} /> View Analysis
          </KeyBtn>
        </>
      }
    >
      <div className="d8-apop" data-t={theme}>
        {/* identity banner — cyan/sapphire glass rim */}
        <div
          className="relative mb-3.5 overflow-hidden rounded-[20px] p-4"
          style={{
            border: `1.5px solid ${dark ? "rgba(125,211,252,.42)" : "rgba(37,99,235,.35)"}`,
            background: dark
              ? "linear-gradient(150deg, rgba(14,165,233,.16), rgba(29,78,216,.15) 55%, rgba(7,20,44,.55))"
              : "linear-gradient(150deg,#EAF6FF,#DDEBFD 58%,#D3E4FD)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.22)",
          }}
        >
          <div className="flex items-center gap-3.5">
            <Avatar name={student.name} color={doss?.student.avatarColor ?? null} size={54} />
            <div className="min-w-0 flex-1">
              <p className="d8-display text-[1.12rem] leading-tight" style={{ overflowWrap: "anywhere" }}>{personName(student.name)}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="d8-chip d8-data" style={{ fontSize: "0.62rem", padding: "4px 9px" }}>
                  ID · {student.studentId.slice(-8).toUpperCase()}
                </span>
                <span className="d8-chip" style={{ fontSize: "0.62rem", padding: "4px 9px" }}>{student.sectionLabel}</span>
                <span
                  className="d8-chip"
                  style={{
                    fontSize: "0.62rem",
                    padding: "4px 9px",
                    color: passing ? "#10B981" : "#E11D48",
                    borderColor: passing ? "rgba(16,185,129,.4)" : "rgba(225,29,72,.4)",
                    background: passing ? "rgba(16,185,129,.1)" : "rgba(225,29,72,.1)",
                  }}
                >
                  {student.avg == null ? "No results" : passing ? "Passing" : "Failing"}
                </span>
              </div>
            </div>
            <span className="d8-data shrink-0" style={{ fontSize: 26, fontWeight: 800, color: heroInk }}>
              {fmtPct(overall, 1)}
            </span>
          </div>
        </div>

        {/* quick summary cards — 2-col KPI grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <Kpi icon={BarChart3} tint="#0EA5E9" label="Overall Average" value={fmtPct(overall, 1)} />
          <Kpi icon={TrendingUp} tint="#8B5CF6" label="Percentile in Class" value={percentile != null ? ordinal(percentile) : "—"} />
          <Kpi icon={BookOpen} tint="#D97706" label="Subjects Enrolled" value={isLoading ? null : String(doss?.academics.subjects.length ?? 0)} />
          <Kpi icon={ClipboardCheck} tint="#10B981" label="Published Results" value={isLoading ? null : String(doss?.academics.resultCount ?? 0)} />
        </div>

        {/* filter context pills */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Chip><Filter size={11} strokeWidth={2.5} /> {contextLabel}</Chip>
          <Chip><Users size={11} strokeWidth={2.5} /> {fmtInt(classSize)} in view</Chip>
          <Chip>Class average · {fmtPct(classAvg, 1)}</Chip>
        </div>

        {/* identity & enrollment */}
        <div className="d8-sec mt-3">
          <p className="d8-label mb-1 px-1 opacity-60">Identity &amp; Enrollment</p>
          {isLoading && [1, 2, 3, 4].map((i) => <Skel key={i} style={{ height: 22, marginTop: 8 }} />)}
          {!isLoading && doss && (
            <>
              <ValueRow label="Student ID" value={doss.student.id} copyable={doss.student.id} mono />
              <ValueRow label="Grade / Class" value={doss.enrollment.sectionLabel} />
              <ValueRow label="Roll No." value={doss.enrollment.rollNumber != null ? `#${doss.enrollment.rollNumber}` : null} />
              <ValueRow label="Stream / Room" value={[doss.enrollment.stream, doss.enrollment.room].filter(Boolean).join(" · ") || null} />
              <ValueRow label="Guardian" value={doss.student.guardianName} />
              <ValueRow
                label="Guardian Contact"
                value={[doss.student.guardianPhone, doss.student.emergencyContact].filter(Boolean).join(" · ") || null}
                copyable={doss.student.guardianPhone ?? undefined}
              />
              <ValueRow
                label="Attendance"
                value={
                  doss.attendance.rate != null
                    ? `${fmtInt(doss.attendance.present)} present · ${fmtInt(doss.attendance.late)} late · ${fmtInt(doss.attendance.absent)} absent (${fmtPct(doss.attendance.rate, 1)})`
                    : "No records"
                }
              />
              <ValueRow
                label="Status"
                value={doss.student.status ? doss.student.status.charAt(0) + doss.student.status.slice(1).toLowerCase() : null}
              />
            </>
          )}
        </div>
      </div>
    </D8Popup>
  );
}

/* ============================================================
   MODAL 2 · STUDENT ANALYSIS — wide analytical layout (maxW 820)
   ============================================================ */
function StudentAnalysisModal({
  student, yearId, passMark, classAvg, rank, classSize, theme, onClose, onInfo,
}: {
  student: ResultRow; yearId: string | undefined; passMark: number; classAvg: number | null;
  rank: number | null; classSize: number; theme: ThemeT;
  onClose: () => void; onInfo: () => void;
}) {
  const { data: doss, isLoading } = useDossier(student.studentId, yearId);
  const { toast } = useToast();
  const dark = theme === "dark";
  const overall = doss?.academics.overall ?? student.avg;
  const passing = overall != null && overall >= passMark;
  const delta = overall != null && classAvg != null ? overall - classAvg : null;
  const heroInk = overall == null ? undefined : overall >= passMark ? (dark ? "#67E8F9" : "#0369A1") : (dark ? "#FDA4AF" : "#BE123C");

  const scored = useMemo(
    () =>
      (doss?.academics.subjects ?? [])
        .filter((s) => s.avg != null)
        .map((s) => ({ ...s, avg: s.avg as number }))
        .sort((a, b) => b.avg - a.avg),
    [doss],
  );
  const weak = scored.filter((s) => s.avg < passMark);
  const strong = scored.filter((s) => s.avg >= passMark).slice(0, 3);

  const trend = useMemo(() => {
    if (!doss) return null;
    const hist = [...doss.academics.history]
      .reverse()
      .map((h) => h.overall)
      .filter((v): v is number => v != null);
    if (hist.length >= 2) return { pts: hist, label: "Progression · overall average by year" };
    if (scored.length >= 2) {
      return { pts: [...scored].reverse().map((s) => s.avg), label: "Distribution · subject averages" };
    }
    return null;
  }, [doss, scored]);

  const copySummary = async () => {
    const lines = [
      `${personName(student.name)} — Result Analysis`,
      `Overall: ${fmtPct(overall, 1)} (${passing ? "Passing" : "Failing"})`,
      rank != null ? `Class rank: ${rank} of ${classSize}` : null,
      delta != null ? `vs class average: ${signed(delta)} pts` : null,
      scored.length ? `Subjects: ${scored.map((s) => `${s.subjectName} ${fmtPct(s.avg)} (${letterOf(s.avg)})`).join(", ")}` : null,
    ]
      .filter(Boolean)
      .join("\n");
    const ok = await copyText(lines);
    if (ok) toast({ title: "Summary copied", description: `${personName(student.name)} · result snapshot` });
  };

  return (
    <D8Popup
      open
      onClose={onClose}
      variant="analysis"
      accent="#0EA5E9"
      accentDeep="#1D4ED8"
      title={`${personName(student.name)} · Analysis`}
      subtitle={student.sectionLabel}
      medallion={
        <Gel size={44} color="#0EA5E9" color2="#1D4ED8" glow="rgba(14,165,233,.55)">
          <BarChart3 size={19} strokeWidth={2.2} />
        </Gel>
      }
      maxW={820}
      minH={72}
      tabs={[{ key: "info", label: "Info" }, { key: "analysis", label: "Analysis" }]}
      activeTab="analysis"
      onTab={(k) => { if (k === "info") onInfo(); }}
      footer={
        <>
          <KeyBtn onClick={() => void copySummary()}>
            <Copy size={14} strokeWidth={2.4} /> Copy summary
          </KeyBtn>
          <KeyBtn acc style={{ "--ka": "#0EA5E9", "--kglow": "rgba(14,165,233,.6)" } as CSSProperties} onClick={onClose}>
            Close
          </KeyBtn>
        </>
      }
    >
      <div className="d8-apop" data-t={theme}>
        {/* performance hero metric */}
        <div
          className="relative mb-3.5 overflow-hidden rounded-[20px] p-4"
          style={{
            border: `1.5px solid ${dark ? "rgba(125,211,252,.42)" : "rgba(37,99,235,.35)"}`,
            background: dark
              ? "linear-gradient(150deg, rgba(14,165,233,.16), rgba(29,78,216,.15) 55%, rgba(7,20,44,.55))"
              : "linear-gradient(150deg,#EAF6FF,#DDEBFD 58%,#D3E4FD)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.22)",
          }}
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="min-w-[132px]">
              <span className="d8-label" style={{ opacity: 0.6 }}>Overall average</span>
              <p className="d8-data" style={{ fontSize: 42, fontWeight: 800, lineHeight: 1.04, color: heroInk }}>
                {fmtPct(overall, 1)}
              </p>
              <span
                className="d8-chip"
                style={{
                  fontSize: "0.64rem",
                  padding: "4px 10px",
                  color: passing ? "#10B981" : "#E11D48",
                  borderColor: passing ? "rgba(16,185,129,.4)" : "rgba(225,29,72,.4)",
                  background: passing ? "rgba(16,185,129,.1)" : "rgba(225,29,72,.1)",
                }}
              >
                {passing ? <UserCheck size={11} strokeWidth={2.6} /> : <UserX size={11} strokeWidth={2.6} />}
                {passing ? "Passing standing" : "Below pass mark"}
              </span>
            </div>
            <div className="min-w-[190px] flex-1">
              <ValueRow label="Class rank" value={rank != null ? `${rank} of ${fmtInt(classSize)}` : "—"} />
              <ValueRow
                label="vs class average"
                value={
                  delta == null ? (
                    "—"
                  ) : (
                    <span style={{ color: delta >= 0 ? (dark ? "#4ADE80" : "#059669") : dark ? "#FB7185" : "#E11D48", fontWeight: 800 }}>
                      {signed(delta)} pts
                    </span>
                  )
                }
              />
              <ValueRow label="Grading band" value={doss?.academics.band?.label ?? "—"} />
            </div>
          </div>
        </div>

        {/* subject-by-subject breakdown */}
        <div className="d8-sec">
          <p className="d8-label mb-2 px-1 opacity-60">Subject by Subject</p>
          {isLoading && [1, 2, 3, 4].map((i) => <Skel key={i} style={{ height: 24, marginTop: 10 }} />)}
          {!isLoading && scored.length === 0 && (
            <p className="py-3 text-center text-[0.8rem] font-semibold opacity-45">No published results yet</p>
          )}
          {scored.map((s) => {
            const letter = letterOf(s.avg);
            const tone = toneOfLetter(letter);
            const barColor = s.avg < passMark ? "#F43F5E" : s.color;
            return (
              <div key={s.subjectId} className="d8-an-subj" style={{ minHeight: 44 }}>
                <span className="w-[92px] shrink-0 truncate text-[0.8rem] font-bold" title={s.subjectName}>
                  {s.subjectName}
                </span>
                <div className="d8-an-bar-track min-w-0 flex-1">
                  <div
                    className="d8-an-bar-fill"
                    style={{ width: `${Math.max(3, Math.min(100, s.avg))}%`, background: barColor, boxShadow: `0 0 8px ${barColor}55` }}
                  />
                </div>
                <span className="d8-an-letter d8-data" style={{ color: tone.ink, background: tone.bg, boxShadow: `inset 0 0 0 1px ${tone.edge}` }}>
                  {letter}
                </span>
                <span
                  className="d8-data w-[48px] shrink-0 text-right text-[0.84rem] font-bold"
                  style={{ color: s.avg < passMark ? "#FB7185" : undefined }}
                >
                  {fmtPct(s.avg)}
                </span>
              </div>
            );
          })}
        </div>

        {/* trend / distribution visual */}
        {trend && (
          <div className="d8-sec mt-3">
            <p className="d8-label mb-2 px-1 opacity-60">{trend.label}</p>
            <TrendSparkline points={trend.pts} height={64} />
          </div>
        )}

        {/* strengths & risk flags */}
        {isLoading ? (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <Skel style={{ height: 96, borderRadius: 16 }} />
            <Skel style={{ height: 96, borderRadius: 16 }} />
          </div>
        ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="d8-an-flag" style={{ borderColor: "rgba(16,185,129,.25)", background: "rgba(16,185,129,.07)" }}>
            <p className="flex items-center gap-1.5 text-[0.7rem] font-extrabold" style={{ color: "#10B981" }}>
              <Award size={13} strokeWidth={2.4} /> Strengths
            </p>
            {strong.length === 0 ? (
              <p className="mt-1.5 text-[0.74rem] font-semibold opacity-50">No subjects at or above the pass mark yet</p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {strong.map((s) => (
                  <li key={s.subjectId} className="flex items-baseline justify-between gap-2 text-[0.76rem] font-bold">
                    <span className="min-w-0 truncate">{s.subjectName}</span>
                    <span className="d8-data shrink-0" style={{ color: "#10B981" }}>{fmtPct(s.avg)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="d8-an-flag" style={{ borderColor: "rgba(244,63,94,.25)", background: "rgba(244,63,94,.07)" }}>
            <p className="flex items-center gap-1.5 text-[0.7rem] font-extrabold" style={{ color: "#F43F5E" }}>
              <AlertTriangle size={13} strokeWidth={2.4} /> Risk flags
            </p>
            {weak.length === 0 && (doss?.attendance.absent ?? 0) < 8 ? (
              <p className="mt-1.5 text-[0.74rem] font-semibold opacity-50">No risk flags — every subject clears the pass mark</p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {weak.slice(0, 3).map((s) => (
                  <li key={s.subjectId} className="flex items-baseline justify-between gap-2 text-[0.76rem] font-bold">
                    <span className="min-w-0 truncate">{s.subjectName}</span>
                    <span className="d8-data shrink-0" style={{ color: "#F43F5E" }}>{fmtPct(s.avg)}</span>
                  </li>
                ))}
                {(doss?.attendance.absent ?? 0) >= 8 && (
                  <li className="flex items-baseline justify-between gap-2 text-[0.76rem] font-bold">
                    <span className="min-w-0 truncate">Attendance</span>
                    <span className="d8-data shrink-0" style={{ color: "#F43F5E" }}>{fmtInt(doss?.attendance.absent ?? 0)} absences</span>
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
        )}
      </div>
    </D8Popup>
  );
}

/* ============================================================
   MODAL 3 · BEHAVIOR DETAIL — gauge + chronological log (760)
   ============================================================ */
function IncidentCard({ r }: { r: Dossier["conduct"]["records"][number] }) {
  const tone = SEV_TONE[r.severity] ?? SEV_TONE.MAJOR;
  return (
    <div className="d8-an-incident">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="d8-chip d8-data"
          style={{ fontSize: "0.62rem", padding: "3px 9px", color: tone.ink, borderColor: tone.edge, background: tone.bg }}
        >
          {r.severityLabel}
        </span>
        <span className="d8-data text-[0.7rem] font-bold opacity-55">{fmtDate(r.date)}</span>
        <span className="d8-data ml-auto text-[0.78rem] font-extrabold" style={{ color: "#FB7185" }}>
          −{fmtInt(r.weight)}
        </span>
      </div>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-[0.84rem] font-semibold leading-relaxed">
        {r.reason?.trim() || "No description recorded"}
      </p>
      <p className="mt-1 text-[0.68rem] font-medium opacity-55">Recorded by {r.recordedBy}</p>
    </div>
  );
}

function BehaviorDetailModal({
  student, yearId, theme, onClose, onPolicy,
}: {
  student: BehaviorRow; yearId: string | undefined; theme: ThemeT;
  onClose: () => void; onPolicy: () => void;
}) {
  const { data: doss, isLoading } = useDossier(student.studentId, yearId);
  const dark = theme === "dark";
  const tone = BEHAVIOR_TONE[student.grade] ?? BEHAVIOR_TONE.D;
  const records = useMemo(
    () => [...(doss?.conduct.records ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    [doss],
  );
  const score = doss?.conduct.score ?? student.score;

  return (
    <D8Popup
      open
      onClose={onClose}
      variant="analysis"
      accent="#EC4899"
      accentDeep="#9D174D"
      title={personName(student.name)}
      subtitle={student.sectionLabel}
      medallion={
        <Gel size={44} color="#EC4899" color2="#9D174D" glow="rgba(236,72,153,.55)">
          <ShieldAlert size={19} strokeWidth={2.2} />
        </Gel>
      }
      maxW={760}
      minH={72}
      footer={
        <>
          <KeyBtn onClick={onClose}>Close</KeyBtn>
          <KeyBtn acc style={{ "--ka": "#EC4899", "--kglow": "rgba(236,72,153,.6)" } as CSSProperties} onClick={onPolicy}>
            <BookOpen size={14} strokeWidth={2.4} /> Behavior policy
          </KeyBtn>
        </>
      }
    >
      <div className="d8-apop" data-t={theme}>
        {/* identity banner — magenta/rose glass rim */}
        <div
          className="relative mb-3.5 overflow-hidden rounded-[20px] p-4"
          style={{
            border: `1.5px solid ${dark ? "rgba(249,168,212,.4)" : "rgba(219,39,119,.35)"}`,
            background: dark
              ? "linear-gradient(150deg, rgba(236,72,153,.16), rgba(157,23,77,.18) 55%, rgba(28,9,24,.6))"
              : "linear-gradient(150deg,#FDF2F8,#FCE7F3 58%,#FBCFE8)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.22)",
          }}
        >
          <div className="flex items-center gap-3.5">
            <Avatar name={student.name} color={doss?.student.avatarColor ?? null} size={54} />
            <div className="min-w-0 flex-1">
              <p className="d8-display text-[1.12rem] leading-tight" style={{ overflowWrap: "anywhere" }}>{personName(student.name)}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="d8-chip" style={{ fontSize: "0.62rem", padding: "4px 9px" }}>{student.sectionLabel}</span>
                <span
                  className="d8-chip d8-data"
                  style={{ fontSize: "0.62rem", padding: "4px 9px", color: tone.ink, borderColor: tone.edge, background: tone.bg }}
                >
                  Conduct {student.grade}
                </span>
                <span className="d8-chip" style={{ fontSize: "0.62rem", padding: "4px 9px" }}>
                  {doss?.conduct.band.label ?? "—"}
                </span>
              </div>
            </div>
            <DonutGauge value={score} size={64} width={6.5} label="SCORE" ink={dark ? "#F9A8D4" : "#9D174D"} />
          </div>
        </div>

        {/* severity / conduct summary */}
        <div className="mb-3.5 flex flex-wrap items-center gap-2">
          <Chip><ClipboardCheck size={11} strokeWidth={2.5} /> {fmtInt(student.incidents)} incidents</Chip>
          <Chip><Clock size={11} strokeWidth={2.5} /> {fmtInt(student.late)} late</Chip>
          <Chip><CalendarX size={11} strokeWidth={2.5} /> {fmtInt(student.absent)} absent</Chip>
          <Chip>Concern index · {fmtInt(student.concern)}</Chip>
        </div>

        {/* chronological behavior log */}
        <div className="d8-sec">
          <p className="d8-label mb-2 px-1 opacity-60">Chronological Behavior Log</p>
          {isLoading && [1, 2].map((i) => <Skel key={i} style={{ height: 84, marginTop: 8 }} />)}
          {!isLoading && records.length === 0 && (
            <p className="py-4 text-center text-[0.8rem] font-semibold opacity-45">No incidents on file — clean record</p>
          )}
          <div className="space-y-2">
            {records.map((r) => <IncidentCard key={r.id} r={r} />)}
          </div>
        </div>

        {/* action / resolution status */}
        <div className="d8-sec mt-3">
          <p className="d8-label mb-2 px-1 opacity-60">Action &amp; Resolution Status</p>
          <div className="flex flex-wrap gap-2">
            <Chip
              style={{
                color: "#10B981",
                borderColor: "rgba(16,185,129,.35)",
                background: "rgba(16,185,129,.09)",
              }}
            >
              <ClipboardCheck size={11} strokeWidth={2.5} /> {fmtInt(doss?.conduct.active ?? student.incidents)} active on ledger
            </Chip>
            <Chip>{fmtInt(doss?.conduct.voided ?? 0)} voided</Chip>
            <Chip>Advisor · {doss?.enrollment.classTeacher ?? "Not assigned"}</Chip>
          </div>
          <p className="mt-2 text-[0.78rem] font-medium leading-relaxed opacity-65">
            Incidents remain active until the discipline committee voids them with an audit note. The conduct score
            recalculates instantly with every ledger change.
          </p>
        </div>
      </div>
    </D8Popup>
  );
}

/* ============================================================
   MODAL 4 · BEHAVIOR INFO — policy, rubric, advisor (760)
   ============================================================ */
function BehaviorInfoModal({
  student, yearId, theme, onClose, onBack,
}: {
  student: BehaviorRow; yearId: string | undefined; theme: ThemeT;
  onClose: () => void; onBack: () => void;
}) {
  const { data: doss } = useDossier(student.studentId, yearId);
  const THRESH: ({ g: string; range: string; desc: string } & Tone)[] = [
    { g: "A", range: "≥ 95%", desc: "Exemplary conduct", ink: "#10B981", bg: "rgba(16,185,129,.09)", edge: "rgba(16,185,129,.3)" },
    { g: "B", range: "≥ 85%", desc: "Commendable conduct", ink: "#0EA5E9", bg: "rgba(14,165,233,.09)", edge: "rgba(14,165,233,.3)" },
    { g: "C", range: "≥ 70%", desc: "Good — monitor closely", ink: "#D97706", bg: "rgba(217,119,6,.09)", edge: "rgba(217,119,6,.3)" },
    { g: "D", range: "below 70%", desc: "Serious concern", ink: "#E11D48", bg: "rgba(225,29,72,.09)", edge: "rgba(225,29,72,.3)" },
  ];
  const noteText = doss
    ? `Standing: ${doss.conduct.band.label.toLowerCase()} at ${fmtInt(doss.conduct.score)} points with ${fmtInt(doss.conduct.active)} active incident${doss.conduct.active === 1 ? "" : "s"}, ${fmtInt(student.late)} late arrivals and ${fmtInt(student.absent)} absences this year. ${
        doss.conduct.active > 0
          ? "A guardian conversation is recommended before the next review cycle."
          : "No follow-up required — keep monitoring."
      }`
    : "Advisor notes appear once the dossier loads.";

  return (
    <D8Popup
      open
      onClose={onClose}
      variant="analysis"
      accent="#EC4899"
      accentDeep="#9D174D"
      title={`${personName(student.name)} · Behavior Info`}
      subtitle="Policy, rubric & advisor notes"
      medallion={
        <Gel size={44} color="#EC4899" color2="#9D174D" glow="rgba(236,72,153,.55)">
          <BookOpen size={19} strokeWidth={2.2} />
        </Gel>
      }
      maxW={760}
      minH={68}
      footer={
        <>
          <KeyBtn onClick={onClose}>Close</KeyBtn>
          <KeyBtn acc style={{ "--ka": "#EC4899", "--kglow": "rgba(236,72,153,.6)" } as CSSProperties} onClick={onBack}>
            <ShieldAlert size={14} strokeWidth={2.4} /> Back to detail
          </KeyBtn>
        </>
      }
    >
      <div className="d8-apop" data-t={theme}>
        {/* policy & rubric reference */}
        <div className="d8-sec">
          <p className="d8-label mb-2 px-1 opacity-60">Policy &amp; Rubric Reference</p>
          <p className="text-[0.82rem] font-medium leading-relaxed opacity-80">
            Every student starts the year with a conduct score of 100. Recorded incidents deduct points weighted by
            severity, while late arrivals and absences compound the concern index. The letter grade on the behavior
            board reads the same evidence: A from 95%, B from 85%, C from 70% and D below 70%.
          </p>
        </div>

        {/* point thresholds — labeled scale cards */}
        <div className="mt-3">
          <p className="d8-label mb-2 px-1 opacity-60">Point Thresholds</p>
          <div className="grid grid-cols-2 gap-2.5">
            {THRESH.map((t) => (
              <div key={t.g} className="d8-an-thr" style={{ borderColor: t.edge, background: t.bg }}>
                <span className="d8-an-letter-lg d8-data" style={{ color: t.ink }}>{t.g}</span>
                <div className="min-w-0">
                  <p className="d8-data text-[0.9rem] font-extrabold" style={{ color: t.ink }}>{t.range}</p>
                  <p className="truncate text-[0.66rem] font-bold opacity-60">{t.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* counselor / advisor notes */}
        <div className="d8-sec mt-3">
          <p className="d8-label mb-2 px-1 opacity-60">Counselor / Advisor Notes</p>
          <div className="flex items-center gap-3">
            <Gel size={40} color="#EC4899" color2="#9D174D" glow="rgba(236,72,153,.45)">
              <GraduationCap size={17} strokeWidth={2.2} />
            </Gel>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.86rem] font-bold">{doss?.enrollment.classTeacher ?? "Advisor not assigned"}</p>
              <p className="text-[0.68rem] font-semibold opacity-55">
                Class teacher{doss?.enrollment.room ? ` · Room ${doss.enrollment.room}` : ""}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-[0.8rem] font-medium leading-relaxed opacity-70">{noteText}</p>
        </div>

        {/* related academic cross-reference */}
        <div className="d8-sec mt-3">
          <p className="d8-label mb-1 px-1 opacity-60">Related Academic Cross-Reference</p>
          <ValueRow label="Overall average" value={fmtPct(doss?.academics.overall ?? null, 1)} />
          <ValueRow label="Grading band" value={doss?.academics.band?.label ?? null} />
          <ValueRow label="Attendance rate" value={fmtPct(doss?.attendance.rate ?? null, 1)} />
          <ValueRow label="Guardian" value={doss?.student.guardianName ?? null} />
        </div>
      </div>
    </D8Popup>
  );
}
