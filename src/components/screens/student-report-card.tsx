"use client";
import { Fragment, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Archive, ArrowRight, Atom, Award, BarChart3, BookOpen, Briefcase, Calculator, CalendarCheck,
  CalendarDays, ChevronDown, Church, Download, FlaskConical, Globe2, GraduationCap, Landmark,
  Languages, Leaf, Medal, Monitor, Music, Palette, Scale, ShieldCheck, Star, TrendingUp, Trophy,
  UserRound, Volleyball, X, type LucideIcon,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { CrestMark, titleCaseName } from "@/components/school/atoms";
import { cn } from "@/lib/utils";
import "./student-report-card.css";

/* ---------- exact API payload shape (verified against route) ---------- */
type ConductRecordDto = { id: string; date: string; severity: string; reason: string };

type ReportData = {
  school: { name: string; short: string; city: string; motto: string; principal: string };
  student: { id: string; fullName: string; sex: string; guardianName: string | null; avatarColor: string | null };
  enrollment: {
    academicYear: string; term: string; sectionLabel: string; stream: string | null;
    rollNumber: number; room: string | null;
    classTeacher: { fullName: string; subjectTaught: string } | null;
  };
  subjects: {
    subject: { id: string; name: string; code: string; color: string; icon: string };
    teacher: { fullName: string } | null;
    assessments: { name: string; score: number; max: number; date: string }[];
    average: number | null;
    band: string | null;
  }[];
  average: number | null;
  band: string | null;
  rank: { position: number; total: number; percentile: number } | null;
  attendance: { present: number; absent: number; late: number; excused: number; total: number; rate: number };
  /* conduct + exact LATE/ABSENT school-day dates — optional on older cached payloads */
  conduct?: {
    score: number;
    band: { label: string; tone: "success" | "info" | "warning" | "danger" };
    counts: { minor: number; moderate: number; major: number; severe: number; total: number };
    records: ConductRecordDto[];
  };
  attendanceDates?: { lateDates: string[]; absentDates: string[] };
  achievements: { title: string; tier: string; date: string }[];
  terms: { id: string; name: string; isCurrent: boolean }[];
  activeTermId: string | null;
  archived: { isArchived: boolean; archivedOn: string | null; teachers: string[] };
  years: { id: string; enrollmentId: string | null; isCurrent: boolean; label: string }[];
  remark: string;
  generatedAt: string;
};

/* theme-locked ink tokens — mirror the CSS custom properties (print letterhead · YearMenu glyphs) */
const INK = {
  main: "#1E1938",  /* deep indigo primary ink   */
  muted: "#635B78", /* muted slate-violet second */
  gold: "#9E7218",  /* rich antique gold         */
  faint: "#8B8267", /* aged olive-grey           */
};

/* ============================================================
   DYNAMIC SUBJECT STYLE RESOLVER — luxury tactile clay sets
   Each subject resolves to a Lucide icon plus a 5-token clay
   hue recipe: hi (tile gloss highlight / bar top) · base (tile
   body / bar bottom) · deep (tile shadow endpoint + pill text
   & border) · shadow (outer bevel glow) · tint (pastel score
   capsule / pill fill). Any custom subject a Director adds
   falls back deterministically (djb2 hash of the name) to one
   of 8 curated muted academic clay sets with the default
   BookOpen icon — custom subjects look native, never break.
   ============================================================ */
export type SubjectStyle = {
  icon: LucideIcon;
  hi: string;     /* tile gloss highlight · progress-bar top    */
  base: string;   /* tile body · progress-bar bottom            */
  deep: string;   /* tile shadow endpoint · pill text & border  */
  shadow: string; /* outer bevel glow (rgba)                    */
  tint: string;   /* pastel score-capsule / pill fill           */
};

type ClayTile = { hi: string; base: string; deep: string; shadow: string };
type ClayHue = ClayTile & { tint: string };

const CURATED_FALLBACK: ClayHue[] = [
  { hi: "#9AA6CC", base: "#55628F", deep: "#3F4A6E", shadow: "rgba(63,74,110,.4)", tint: "#DEE2EF" }, /* slate-indigo */
  { hi: "#B49ACB", base: "#6E5A8A", deep: "#544466", shadow: "rgba(84,68,102,.4)", tint: "#E5DEEF" }, /* plum          */
  { hi: "#8CCB9B", base: "#4A8A68", deep: "#376B50", shadow: "rgba(55,107,80,.4)", tint: "#DDEEDF" }, /* emerald       */
  { hi: "#D68C97", base: "#92414E", deep: "#70303A", shadow: "rgba(112,48,58,.4)", tint: "#F0DCDF" }, /* burgundy      */
  { hi: "#82C6CA", base: "#3E7A7A", deep: "#2E5F5F", shadow: "rgba(46,95,95,.4)", tint: "#DBEAEA" },  /* teal          */
  { hi: "#D2A476", base: "#96623E", deep: "#744C30", shadow: "rgba(116,76,48,.4)", tint: "#EEDFCB" }, /* bronze        */
  { hi: "#E9CD82", base: "#A8823A", deep: "#84662C", shadow: "rgba(132,102,44,.4)", tint: "#F3E8CB" }, /* antique gold  */
  { hi: "#B7BD7A", base: "#737A44", deep: "#585D34", shadow: "rgba(88,93,52,.4)", tint: "#E7E9CE" },  /* olive         */
];

const SUBJECT_RULES: { match: RegExp; style: SubjectStyle }[] = [
  /* Mathematics — antique-gold clay (Calculator replaces Sigma) */
  { match: /math|calc|algeb|geometr|arith|trig|statist|quantit/i, style: { icon: Calculator, hi: "#F2C860", base: "#D69A2D", deep: "#B4831F", shadow: "rgba(180,131,31,.4)", tint: "#F3DFAA" } },
  /* Physics — terracotta clay */
  { match: /physic|mechanic|astronom|robotic/i, style: { icon: Atom, hi: "#DE8A4E", base: "#C2622E", deep: "#9A4E22", shadow: "rgba(154,78,34,.4)", tint: "#F0DCC8" } },
  /* Chemistry — amethyst clay */
  { match: /chem/i, style: { icon: FlaskConical, hi: "#B9A0E8", base: "#7C5CBF", deep: "#5D4496", shadow: "rgba(93,68,150,.4)", tint: "#E1D5F6" } },
  /* Biology — emerald clay */
  { match: /biolog|botan|zoolog|ecolog|anatom|genet|agricultur/i, style: { icon: Leaf, hi: "#6FCF8E", base: "#3E8E5A", deep: "#2E6B44", shadow: "rgba(46,107,68,.4)", tint: "#D5E9CE" } },
  /* English — garnet clay */
  { match: /english|literat|literac|composit|reading|writing/i, style: { icon: BookOpen, hi: "#D96C7A", base: "#B03A48", deep: "#8C2E39", shadow: "rgba(140,46,57,.4)", tint: "#F0D9DC" } },
  /* Languages — gold-plum clay (champagne gloss over plum body) */
  { match: /amharic|afaan|orom|sidam|tigrin|gurag|kiswahili|swahili|french|arabic|german|italian|language|linguist/i, style: { icon: Languages, hi: "#D9C589", base: "#7E6287", deep: "#5F4A66", shadow: "rgba(95,74,102,.4)", tint: "#E9DEE7" } },
  /* Civics & Ethical Education — royal-blue clay */
  { match: /civic|ethic|moral|citizen|social stud|character/i, style: { icon: Scale, hi: "#6B8CCB", base: "#3D5A9E", deep: "#2C4478", shadow: "rgba(44,68,120,.4)", tint: "#D5DEF0" } },
  /* Geography — olive clay */
  { match: /geograph|geolog|earth ?scien|environment/i, style: { icon: Globe2, hi: "#B3C77E", base: "#77824D", deep: "#5A6438", shadow: "rgba(90,100,56,.4)", tint: "#E6EBCF" } },
  /* History — bronze clay */
  { match: /histor|archae|heritage|pastoral/i, style: { icon: Landmark, hi: "#D0A078", base: "#8A5A38", deep: "#6B432A", shadow: "rgba(107,67,42,.4)", tint: "#F0E1D2" } },
  /* Economics — mauve clay */
  { match: /econom|commerce|develop(ment)? stud/i, style: { icon: TrendingUp, hi: "#C990A4", base: "#8A5A6E", deep: "#6B4354", shadow: "rgba(107,67,84,.4)", tint: "#EFDDE4" } },
  /* Business — slate-blue clay */
  { match: /business|account|entrepreneur|market|hotel|tourism|coop/i, style: { icon: Briefcase, hi: "#93ACCB", base: "#5B7A8A", deep: "#44606E", shadow: "rgba(68,96,110,.4)", tint: "#DEE8EE" } },
  /* ICT — indigo-slate clay */
  { match: /\bict\b|information|computer|technolog|digital|coding|program|software|data/i, style: { icon: Monitor, hi: "#A0A8CB", base: "#5B5D78", deep: "#44465E", shadow: "rgba(68,70,94,.4)", tint: "#E0E2EC" } },
  /* Physical Education — jade clay */
  { match: /physical|p\.?e\.?|sport|athlet|health|games|fitness|gym/i, style: { icon: Volleyball, hi: "#57B3A5", base: "#2F8A7A", deep: "#236B5E", shadow: "rgba(35,107,94,.4)", tint: "#D5E9CE" } },
  /* Religious Education — cathedral gold clay */
  { match: /relig|theolog|bible|christian|islam|church|scriptur|catech|faith/i, style: { icon: Church, hi: "#E8C468", base: "#B08A2E", deep: "#8F6F24", shadow: "rgba(143,111,36,.4)", tint: "#F3E3B8" } },
  /* Art — rose clay */
  { match: /\b(art|arts|drawing|painting|design|craft|sculpture|calligraph)\b/i, style: { icon: Palette, hi: "#E89AB4", base: "#B25A7E", deep: "#8C4460", shadow: "rgba(140,68,96,.4)", tint: "#F7DCE6" } },
  /* Music — orchid clay */
  { match: /music|band|choir|instrum|piano|drum|singing/i, style: { icon: Music, hi: "#D4A8D9", base: "#8A5FA0", deep: "#6B4A7A", shadow: "rgba(107,74,122,.4)", tint: "#EEDDF1" } },
];

function hashName(name: string): number {
  let h = 5381;
  for (let i = 0; i < name.length; i++) h = ((h << 5) + h + name.charCodeAt(i)) >>> 0;
  return h;
}

export function getSubjectStyle(subjectName: string): SubjectStyle {
  const hit = SUBJECT_RULES.find((r) => r.match.test(subjectName));
  if (hit) return hit.style;
  return { icon: BookOpen, ...CURATED_FALLBACK[hashName(subjectName) % CURATED_FALLBACK.length] };
}

/* inline styles carry ONLY hue custom-property hooks (never paint) */
function tileVars(t: ClayTile): React.CSSProperties {
  return { "--c-hi": t.hi, "--c": t.base, "--c-deep": t.deep, "--c-shadow": t.shadow } as React.CSSProperties;
}
function pillVars(p: { deep: string; tint: string }): React.CSSProperties {
  return { "--c-deep": p.deep, "--c-tint": p.tint } as React.CSSProperties;
}
function rowVars(s: SubjectStyle): React.CSSProperties {
  return {
    "--c-hi": s.hi, "--c": s.base, "--c-deep": s.deep, "--c-shadow": s.shadow, "--c-tint": s.tint,
  } as React.CSSProperties;
}

/* letter grade → pastel clay pill hue (plum when ungraded) */
function bandPillHue(letter: string | null): { deep: string; tint: string } {
  switch (letter) {
    case "A": return { deep: "#2E6B44", tint: "#D5E9CE" };
    case "B": return { deep: "#236B5E", tint: "#D5E9CE" };
    case "C": return { deep: "#B4831F", tint: "#F3DFAA" };
    case "D": return { deep: "#9A4E22", tint: "#F0DCC8" };
    case "E": return { deep: "#8C2E39", tint: "#F0D9DC" };
    default: return { deep: "#5D4496", tint: "#E1D5F6" };
  }
}

/* shared clay tiles — gold foil · amber · emerald · silver · bronze */
const GOLD_TILE: ClayTile = { hi: "#F2D98A", base: "#DFAD3F", deep: "#B4831F", shadow: "rgba(168,120,32,.4)" };
const AMBER_TILE: ClayTile = { hi: "#F2C860", base: "#D69A2D", deep: "#B4831F", shadow: "rgba(180,131,31,.4)" };
const EMERALD_TILE: ClayTile = { hi: "#6FCF8E", base: "#3E8E5A", deep: "#2E6B44", shadow: "rgba(46,107,68,.4)" };
const SILVER_TILE: ClayTile = { hi: "#DCE1E9", base: "#9AA3B0", deep: "#6F7A86", shadow: "rgba(111,122,134,.4)" };
const BRONZE_TILE: ClayTile = { hi: "#D2A476", base: "#96623E", deep: "#744C30", shadow: "rgba(116,76,48,.4)" };

/* commendation tiers → clay tiles (gold foil · silver · bronze) */
const TIER_META: Record<string, { icon: LucideIcon; tile: ClayTile }> = {
  GOLD: { icon: Trophy, tile: GOLD_TILE },
  SILVER: { icon: Medal, tile: SILVER_TILE },
  BRONZE: { icon: Award, tile: BRONZE_TILE },
};
const TIER_FALLBACK: { icon: LucideIcon; tile: ClayTile } = { icon: Award, tile: SILVER_TILE };

type StatVariant = "gold" | "lilac" | "mint";
const STAT_VARIANT: Record<StatVariant, { card: string; kicker: string }> = {
  gold: { card: "rc-card--gold", kicker: "#9E7218" },
  lilac: { card: "rc-card--lilac", kicker: "#5D4496" },
  mint: { card: "rc-card--mint", kicker: "#2E6B44" },
};

/* ============================================================
   CONDUCT — a first-class ledger row in its own muted sage clay
   (distinct from every SUBJECT_RULES hue) + counts chips + the
   stationery pop-up lists beneath the ledger
   ============================================================ */
const CONDUCT_STYLE: SubjectStyle = {
  icon: ShieldCheck,
  hi: "#A9BC93",   /* sage gloss                          */
  base: "#6E7F5A", /* muted sage body                     */
  deep: "#53613F", /* shadow endpoint · pill text/border  */
  shadow: "rgba(83,97,63,.4)",
  tint: "#E6ECDA", /* pastel score capsule                */
};

/* counts chips — amber (late) · rose (absent) · plum (problems) */
const LATE_CHIP: { deep: string; tint: string } = { deep: "#8F6F24", tint: "#F3E3B8" };
const ABSENT_CHIP: { deep: string; tint: string } = { deep: "#8C2E39", tint: "#F0D9DC" };
const PROBLEM_CHIP: { deep: string; tint: string } = { deep: "#5F4A66", tint: "#E9DEE7" };

/* severity key → clay pill hue (Minor sage · Moderate amber · Major/Severe
   rose); Director-defined tier keys fall back to rose + a title-cased label */
function severityMeta(key: string): { label: string; deep: string; tint: string } {
  const k = key.toUpperCase();
  if (k === "MINOR") return { label: "Minor", deep: "#53613F", tint: "#E6ECDA" };
  if (k === "MODERATE") return { label: "Moderate", deep: "#8F6F24", tint: "#F3E3B8" };
  if (k === "MAJOR") return { label: "Major", deep: "#8C2E39", tint: "#F0D9DC" };
  if (k === "SEVERE") return { label: "Severe", deep: "#8C2E39", tint: "#F0D9DC" };
  const label = key.trim() ? key.charAt(0).toUpperCase() + key.slice(1).toLowerCase() : "Note";
  return { label, deep: "#8C2E39", tint: "#F0D9DC" };
}

/* band tone → secondary-line ink hue hook (sage · royal-blue · amber · garnet) */
function conductToneHue(tone: string): string {
  switch (tone) {
    case "info": return "#2C4478";
    case "warning": return "#8F6F24";
    case "danger": return "#8C2E39";
    default: return "#53613F"; /* success — the conduct sage */
  }
}

/* date-only values arrive as 00:00 UTC instants — formatting is pinned to UTC
   so the calendar day never shifts with the viewer's timezone */
const DOW_FMT = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const DAY_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const MONTH_FMT = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

function parseDay(value: string): Date | null {
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

// ============================================================
// SCREEN — REPORT CARD · luxury tactile clay-stationery
// Parchment canvas with cotton grain and swirl fiber, a crest
// identity card with laurel accents and a graduation-cap
// watermark, three tinted clay stat medallions, a gold-foil
// semester rail, the master subject ledger with glossy clay
// tiles and pastel score capsules, twin closing cards and a
// gold-foil download action — theme-locked, identical in
// light and dark mode.
// ============================================================
export function StudentReportCard({ studentId }: { studentId?: string }) {
  const nav = useNav();
  const [termId, setTermId] = useState<string | null>(null);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"late" | "absent" | "notes" | null>(null);
  // role-aware navigation (shared query cache — no extra fetch in practice)
  const { data: boot } = useQuery<{ user: SessionUser }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ user: SessionUser }>("/api/bootstrap"),
    staleTime: 60_000,
  });
  const { data, isLoading, error, refetch } = useQuery<ReportData>({
    queryKey: ["report-card", studentId ?? "self", termId ?? "current", enrollmentId ?? "live"],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (studentId) sp.set("studentId", studentId);
      if (termId && !enrollmentId) sp.set("termId", termId);
      if (enrollmentId) sp.set("enrollmentId", enrollmentId);
      const qs = sp.toString();
      return api<ReportData>(`/api/student/report-card${qs ? `?${qs}` : ""}`);
    },
  });

  if (isLoading) return <ReportSkeleton />;
  if (error) return <ReportError message={error.message} onRetry={refetch} />;
  if (!data) return null;

  const isArchived = data.archived?.isArchived === true;
  const hasResults = data.subjects.some((s) => s.assessments.length > 0 || (isArchived && s.average !== null));
  const isGuardianViewer = boot?.user?.role === "GUARDIAN";
  const isSelf = !studentId;
  const terms = isArchived ? [] : data.terms ?? [];
  const bandLetter = data.band ? data.band.split(" ")[0] : null;
  const bandWord = data.band ? data.band.split(" — ")[1] ?? data.band.split(" — ")[0] : null;

  /* conduct + attendance detail — safe defaults for older cached payloads
     (score 100 · Exemplary · empty arrays), never a crash */
  const conductScore = Math.max(0, Math.min(100, data.conduct?.score ?? 100));
  const conductBand = data.conduct?.band?.label ?? "Exemplary";
  const conductTone = data.conduct?.band?.tone ?? "success";
  const conductNotes = data.conduct?.records ?? [];
  const notesCount = data.conduct?.counts?.total ?? 0;
  const lateDates = data.attendanceDates?.lateDates ?? [];
  const absentDates = data.attendanceDates?.absentDates ?? [];
  const countsAllClear = lateDates.length === 0 && absentDates.length === 0 && notesCount === 0;
  const closeSheet = () => setSheet(null);

  function switchYear(enrId: string | null) {
    setEnrollmentId(enrId);
    setTermId(null);
  }
  function goProfile() {
    if (isGuardianViewer) { nav.navigate("home"); return; }
    if (studentId) { nav.navigate("admin-student", { studentId }); return; }
    nav.navigate("me-hub");
  }

  return (
    <div className="rc-root rc-screen w-full flex-1 flex flex-col">
      <div className="mx-auto w-full max-w-xl px-3.5 pt-4 pb-24 space-y-3 lg:pb-12">

        {/* ---------- letterhead (print only) ---------- */}
        <header className="rc-print-only flex items-center justify-between gap-3 pb-2" style={{ borderBottom: "1px solid rgba(198,152,62,.45)" }}>
          <div className="flex items-center gap-2.5">
            <CrestMark size={24} />
            <div>
              <p className="font-fraunces text-[12px] font-bold leading-tight" style={{ color: INK.main }}>{data.school.name}</p>
              <p className="font-data text-[7.5px] font-bold uppercase tracking-[.16em]" style={{ color: INK.gold }}>{data.school.city}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-data text-[8px] font-bold uppercase tracking-[.2em]" style={{ color: INK.muted }}>Report card</p>
            <p className="font-data text-[10px] font-bold" style={{ color: INK.main }}>{data.enrollment.term} · {data.enrollment.academicYear}</p>
            <p className="font-data mt-0.5 text-[7.5px]" style={{ color: INK.faint }}>
              Issued {new Date(data.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
        </header>

        {/* ---------- year switcher (screen only) ---------- */}
        {(data.years?.length ?? 0) > 1 && (
          <div className="rc-no-print flex items-center gap-2">
            <YearMenu years={data.years} value={enrollmentId} onChange={switchYear} />
          </div>
        )}

        {/* ---------- A · student identity card ---------- */}
        <section className="rc-card p-3.5 relative overflow-hidden" aria-label="Student identity">
          <span className="rc-capmark" aria-hidden="true">
            <GraduationCap size={130} strokeWidth={1.2} />
          </span>
          <div className="relative z-[1] flex items-center gap-3">
            <div className="relative shrink-0">
              <span className="rc-crest" aria-hidden="true">
                <CrestMark size={27} />
              </span>
              <span className="rc-laurel" aria-hidden="true" style={{ left: "-7px", bottom: "1px", transform: "rotate(-32deg)" }}>
                <Leaf size={13} strokeWidth={2.2} />
              </span>
              <span className="rc-laurel" aria-hidden="true" style={{ right: "-7px", bottom: "1px", transform: "rotate(32deg)" }}>
                <Leaf size={13} strokeWidth={2.2} />
              </span>
            </div>
            <span className="rc-divider-v self-stretch" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h1 className="rc-name break-words">{titleCaseName(data.student.fullName)}</h1>
              <div className="rc-meta flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                <span className="font-medium">{data.student.id}</span>
                <span className="rc-sep" aria-hidden="true">·</span>
                <span className="font-medium">{data.enrollment.sectionLabel}</span>
                <span className="rc-sep" aria-hidden="true">·</span>
                <span className="font-medium">Roll {String(data.enrollment.rollNumber).padStart(2, "0")}</span>
                {isArchived && (
                  <span className="rc-arch-chip">
                    <Archive size={10} strokeWidth={2.2} />
                    Archived
                  </span>
                )}
              </div>
            </div>
            <span className="rc-room" title={`Room ${data.enrollment.room ?? "—"}`}>
              <span className="rc-room-cap">Room</span>
              <span className="rc-room-val">{data.enrollment.room ?? "—"}</span>
            </span>
          </div>
        </section>

        {/* ---------- B · tinted clay stat row ---------- */}
        <section className="grid grid-cols-3 gap-2.5" aria-label="Semester summary">
          <StatCard
            icon={Star}
            variant="gold"
            tileHue={GOLD_TILE}
            kicker="Average"
            value={data.average !== null ? data.average.toFixed(1) : "—"}
            unit={data.average !== null ? "%" : ""}
            pill={bandWord ?? "Pending"}
            pillHue={bandPillHue(bandLetter)}
          />
          <StatCard
            icon={Trophy}
            variant="lilac"
            tileHue={AMBER_TILE}
            kicker="Rank"
            value={data.rank ? String(data.rank.position) : "—"}
            unit={data.rank ? `/ ${data.rank.total}` : ""}
            pill={data.rank ? `Top ${100 - data.rank.percentile}%` : "Pending"}
            pillHue={{ deep: "#5D4496", tint: "#E1D5F6" }}
          />
          <StatCard
            icon={CalendarCheck}
            variant="mint"
            tileHue={EMERALD_TILE}
            kicker="Attendance"
            value={data.attendance.rate ? data.attendance.rate.toFixed(1) : "—"}
            unit={data.attendance.rate ? "%" : ""}
            pill={`${data.attendance.present}/${data.attendance.total} present`}
            pillHue={{ deep: "#2E6B44", tint: "#D5E9CE" }}
          />
        </section>

        {/* ---------- C · semester & profile segmented bar ---------- */}
        <nav className="rc-card rc-segbar rc-no-print" aria-label="Choose semester">
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${terms.length + 1}, minmax(0, 1fr))` }}
          >
            {terms.length > 0 ? terms.map((t) => {
              const active = data.activeTermId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTermId(t.id)}
                  aria-pressed={active}
                  className={cn("rc-seg", active && "rc-seg-on")}
                >
                  <span className="w-full">{t.name}</span>
                  {t.isCurrent && !active && <span className="rc-dot-live" aria-label="current semester" />}
                </button>
              );
            }) : (
              <span className="rc-seg rc-seg-on rc-seg-static">
                <span className="w-full">{data.enrollment.term}</span>
              </span>
            )}
            <button className="rc-seg" onClick={goProfile}>
              <UserRound size={14} strokeWidth={1.9} />
              <span className="w-full">{isSelf ? "Profile" : "Back"}</span>
            </button>
          </div>
        </nav>

        {/* ---------- D · master subject results card — all subjects, natural page scroll.
              rc-card--ledger: in print this tall card may span pages; only rows are unbreakable ---------- */}
        <section className="rc-card rc-card--ledger p-3.5" aria-label="Subject results">
          <header className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="rc-head-ico" aria-hidden="true" style={tileVars(GOLD_TILE)}>
                <BarChart3 size={13} strokeWidth={2.2} />
              </span>
              <h2 className="rc-h2 truncate">Subject Results</h2>
            </div>
            <span className="rc-count">
              {data.subjects.length} {data.subjects.length === 1 ? "SUBJECT" : "SUBJECTS"}
            </span>
          </header>

          {!hasResults && (
            <p className="rc-empty">
              {isArchived
                ? "No results were recorded in this year's snapshot."
                : "No published results this semester yet — the ledger fills in as teachers publish assessments."}
            </p>
          )}
          <ul className="rc-ledger">
            {hasResults && data.subjects.map((s) => {
              const st = getSubjectStyle(s.subject.name);
              const SubIcon = st.icon;
              return (
                <li key={s.subject.id} style={rowVars(st)}>
                  <span className="rc-sub-ico" aria-hidden="true">
                    <SubIcon size={17} strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2.5">
                      <h3 className="rc-sub-name" title={s.subject.name}>{s.subject.name}</h3>
                      <span className="rc-score-pill">{s.average !== null ? s.average.toFixed(1) : "—"}</span>
                    </div>
                    <div
                      className="rc-bar"
                      role="img"
                      aria-label={`${s.subject.name}: ${s.average !== null ? s.average.toFixed(1) : 0} out of 100`}
                    >
                      <i style={{ width: `${Math.min(100, s.average ?? 0)}%` }} />
                    </div>
                    {!isArchived && s.assessments.length > 0 && (
                      <p className="rc-assess">
                        {s.assessments.map((a) => `${a.name} ${a.score}/${a.max}`).join("  ·  ")}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
            {/* Conduct — a first-class ledger row + slim counts sub-row, one unbreakable <li> */}
            <li className="rc-conduct" style={rowVars(CONDUCT_STYLE)}>
              <div className="rc-conduct-main">
                <span className="rc-sub-ico" aria-hidden="true">
                  <ShieldCheck size={17} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2.5">
                    <h3 className="rc-sub-name">Conduct</h3>
                    <span className="rc-score-pill">{conductScore}</span>
                  </div>
                  <div
                    className="rc-bar"
                    role="img"
                    aria-label={`Conduct score ${conductScore} of 100`}
                  >
                    <i style={{ width: `${Math.min(100, conductScore)}%` }} />
                  </div>
                  <p
                    className="rc-conduct-band"
                    style={{ "--c-deep": conductToneHue(conductTone) } as React.CSSProperties}
                  >
                    {conductBand}
                  </p>
                </div>
              </div>
              {countsAllClear ? (
                <p className="rc-chips-quiet">
                  Punctual <span className="rc-sep" aria-hidden="true">·</span> Present <span className="rc-sep" aria-hidden="true">·</span> No conduct notes this semester
                </p>
              ) : (
                <div className="rc-chips">
                  <button type="button" className="rc-chip" style={pillVars(LATE_CHIP)} aria-haspopup="dialog" onClick={() => setSheet("late")}>
                    <span className="rc-chip-label">Late</span>
                    <span className="rc-chip-num">{lateDates.length}</span>
                  </button>
                  <button type="button" className="rc-chip" style={pillVars(ABSENT_CHIP)} aria-haspopup="dialog" onClick={() => setSheet("absent")}>
                    <span className="rc-chip-label">Absent</span>
                    <span className="rc-chip-num">{absentDates.length}</span>
                  </button>
                  <button type="button" className="rc-chip" style={pillVars(PROBLEM_CHIP)} aria-haspopup="dialog" onClick={() => setSheet("notes")}>
                    <span className="rc-chip-label">Problems</span>
                    <span className="rc-chip-num">{notesCount}</span>
                  </button>
                </div>
              )}
            </li>
            {isArchived && data.archived.teachers.length > 0 && (
              <li className="rc-taught">
                <b>Taught by </b>
                {data.archived.teachers.map((t) => titleCaseName(t)).join(" · ")}
              </li>
            )}
          </ul>
        </section>

        {/* ---------- E · bottom dual cards ---------- */}
        <div className="grid grid-cols-2 gap-2.5 items-stretch">
          <section className="rc-card p-3" aria-label="Commendations">
            <header className="flex items-center gap-1.5">
              <span className="rc-ach-ico" aria-hidden="true" style={tileVars(GOLD_TILE)}>
                <Trophy size={14} strokeWidth={2.2} />
              </span>
              <h2 className="rc-h3">Commendations</h2>
              <span className="rc-arrow-badge" aria-hidden="true">
                <ArrowRight size={13} strokeWidth={2.4} />
              </span>
            </header>
            {data.achievements.length === 0 ? (
              <p className="rc-empty !py-4">No commendations recorded this year.</p>
            ) : (
              <ul className="mt-2.5 space-y-2.5">
                {data.achievements.map((a, i) => {
                  const meta = TIER_META[a.tier] ?? TIER_FALLBACK;
                  const Icon = meta.icon;
                  return (
                    <li key={i} className="flex items-start gap-2">
                      <span className="rc-ach-ico" aria-hidden="true" style={tileVars(meta.tile)}>
                        <Icon size={14} strokeWidth={2.2} />
                      </span>
                      <p className="rc-ach-title">{a.title}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rc-card p-3" aria-label="Class teacher's remark">
            <header className="flex items-center gap-1.5">
              <h2 className="rc-h3">Teacher&apos;s Remark</h2>
              <span className="rc-arrow-badge" aria-hidden="true">
                <ArrowRight size={13} strokeWidth={2.4} />
              </span>
            </header>
            <span className="rc-quotemark" aria-hidden="true">&ldquo;</span>
            <p className="rc-remark">&ldquo;{data.remark}&rdquo;</p>
            <p className="rc-remark-by">
              {data.enrollment.classTeacher ? titleCaseName(data.enrollment.classTeacher.fullName) : "Class teacher"}
            </p>
            <p className="rc-remark-role">
              Class teacher{data.enrollment.classTeacher?.subjectTaught ? ` · ${data.enrollment.classTeacher.subjectTaught}` : ""}
            </p>
          </section>
        </div>

        {/* ---------- colophon + download action ---------- */}
        <footer className="rc-no-print pt-1 text-center">
          <p className="rc-motto">&ldquo;{data.school.motto}&rdquo;</p>
          <p className="rc-colo">
            <span>{data.school.short}</span>
            <span className="rc-sep" aria-hidden="true">·</span>
            <span>{data.school.city}</span>
            <span className="rc-sep" aria-hidden="true">·</span>
            <span>{data.enrollment.academicYear}</span>
          </p>
        </footer>

        <div className="rc-no-print pt-1">
          <button className="rc-cta" onClick={() => window.print()}>
            <Download size={16} strokeWidth={2.2} />
            Download Report
          </button>
        </div>
      </div>

      {/* ---------- conduct / attendance pop-ups (stationery sheets) ---------- */}
      <RcSheet open={sheet === "late"} onClose={closeSheet} title="Late Arrivals" count={lateDates.length}>
        <RcDateList dates={lateDates} empty="No late arrivals this semester." />
      </RcSheet>
      <RcSheet open={sheet === "absent"} onClose={closeSheet} title="Absences" count={absentDates.length}>
        <RcDateList dates={absentDates} empty="No absences this semester." />
      </RcSheet>
      <RcSheet open={sheet === "notes"} onClose={closeSheet} title="Conduct Notes" count={notesCount}>
        <RcNoteList records={conductNotes} />
      </RcSheet>
    </div>
  );
}

// ---------- one tinted clay stat medallion ----------
function StatCard({ icon: Icon, kicker, value, unit, pill, pillHue, tileHue, variant, pillIcon: PillIcon }: {
  icon: LucideIcon;
  kicker: string;
  value: string;
  unit?: string;
  pill: string;
  pillHue: { deep: string; tint: string };
  tileHue: ClayTile;
  variant: StatVariant;
  pillIcon?: LucideIcon;
}) {
  const v = STAT_VARIANT[variant];
  return (
    <section
      className={cn("rc-card p-3 text-center", v.card)}
      style={{ "--rc-k": v.kicker } as React.CSSProperties}
    >
      <span className="rc-stat-ico" aria-hidden="true" style={tileVars(tileHue)}>
        <Icon size={17} strokeWidth={2.2} />
      </span>
      <p className="rc-kicker mt-2">{kicker}</p>
      <p className="rc-num mt-1.5">
        {value}
        {unit ? <span className="rc-unit">{unit}</span> : null}
      </p>
      <div className="mt-2.5">
        <span className="rc-pill" style={pillVars(pillHue)}>
          {PillIcon ? <PillIcon size={10} strokeWidth={2.2} aria-hidden="true" /> : null}
          {pill}
        </span>
      </div>
    </section>
  );
}

// ---------- academic year menu (clay-styled) ----------
function YearMenu({ years, value, onChange }: {
  years: ReportData["years"]; value: string | null; onChange: (v: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = years.find((y) => (y.enrollmentId ?? "CURRENT") === (value ?? "CURRENT")) ?? years[0];
  return (
    <div className="relative min-w-0 max-w-[250px]">
      <button
        className="rc-year-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <CalendarDays size={12} strokeWidth={2} style={{ color: INK.gold }} />
        <span className="max-w-[160px] truncate">{active.label}</span>
        <ChevronDown size={12} strokeWidth={2} className={cn("shrink-0 transition-transform", open && "rotate-180")} style={{ color: INK.gold }} />
      </button>
      {open && (
        <>
          <span className="fixed inset-0 z-40" aria-hidden="true" onClick={() => setOpen(false)} />
          <div className="rc-year-pop" role="listbox" aria-label="Choose academic year">
            {years.map((y) => {
              const v = y.enrollmentId ?? "CURRENT";
              const on = (value ?? "CURRENT") === v;
              return (
                <button
                  key={y.id}
                  role="option"
                  aria-selected={on}
                  className={cn("rc-year-item", on && "rc-year-item-on")}
                  onClick={() => { setOpen(false); onChange(y.enrollmentId); }}
                >
                  {y.label}
                  {y.isCurrent && <span className="rc-year-cur">current</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- reusable stationery bottom-sheet / centered dialog ----------
function RcSheet({ open, onClose, title, count, children }: {
  open: boolean; onClose: () => void; title: string; count: number; children: React.ReactNode;
}) {
  /* Portaled to <body>: the parchment canvas (.rc-screen) is an isolated
     stacking context, so a fixed sheet inside it would slide beneath the
     app's floating docks — the portal floats above everything (the same
     trick the app's own sheets use). The sheet stays mounted and is
     revealed by the .rc-sheet-on class, so CSS transitions play on both
     open and close. Renders null on the server. */
  const [portalHost] = useState(() => (typeof document === "undefined" ? null : document.body));

  /* Escape closes; so do the backdrop click and the 44px close button */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!portalHost) return null;
  return createPortal(
    <div className={cn("rc-sheet", open && "rc-sheet-on")} role="dialog" aria-modal="true" aria-label={title}>
      <div className="rc-sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="rc-sheet-card">
        <span className="rc-sheet-grab" aria-hidden="true" />
        <header className="rc-sheet-head">
          <h3 className="rc-sheet-title">{title}</h3>
          <span className="rc-sheet-count">{count}</span>
        </header>
        <button type="button" className="rc-sheet-close" onClick={onClose} aria-label="Close">
          <X size={17} strokeWidth={2.2} />
        </button>
        <div className="rc-sheet-body">{children}</div>
      </div>
    </div>,
    portalHost,
  );
}

// ---------- date list (late arrivals / absences) ----------
function RcDateList({ dates, empty }: { dates: string[]; empty: string }) {
  const days = dates
    .map(parseDay)
    .filter((d): d is Date => d !== null)
    .sort((a, b) => b.getTime() - a.getTime()); /* newest first */
  if (days.length === 0) return <p className="rc-empty">{empty}</p>;
  const grouped = days.length > 8; /* subtle month separators once the list runs long */
  return (
    <ul className="rc-date-list">
      {days.map((dt, i) => {
        const key = dt.getUTCFullYear() * 12 + dt.getUTCMonth();
        const prev = i > 0 ? days[i - 1].getUTCFullYear() * 12 + days[i - 1].getUTCMonth() : null;
        const newMonth = grouped && prev !== key;
        return (
          <Fragment key={dt.toISOString()}>
            {newMonth && <li className="rc-date-group">{MONTH_FMT.format(dt)}</li>}
            <li className="rc-date-item">
              <span className="rc-date-dow">{DOW_FMT.format(dt)}</span>
              <span className="rc-sep" aria-hidden="true">·</span>
              <span>{DAY_FMT.format(dt)}</span>
            </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

// ---------- conduct notes list (date line · severity pill · written reason) ----------
function RcNoteList({ records }: { records: ConductRecordDto[] }) {
  const notes = records
    .map((r) => ({ r, dt: parseDay(r.date) }))
    .filter((x): x is { r: ConductRecordDto; dt: Date } => x.dt !== null)
    .sort((a, b) => b.dt.getTime() - a.dt.getTime()); /* newest first */
  if (notes.length === 0) return <p className="rc-empty">No conduct notes this semester.</p>;
  return (
    <ul className="rc-note-list">
      {notes.map(({ r, dt }) => {
        const meta = severityMeta(r.severity);
        return (
          <li key={r.id} className="rc-note">
            <div className="rc-note-top">
              <span className="rc-note-date">
                {DOW_FMT.format(dt)} <span className="rc-sep" aria-hidden="true">·</span> {DAY_FMT.format(dt)}
              </span>
              <span className="rc-pill" style={pillVars(meta)}>{meta.label}</span>
            </div>
            {r.reason ? <p className="rc-note-reason">{r.reason}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- error ----------
function ReportError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rc-root rc-screen w-full flex-1" role="alert">
      <div className="mx-auto w-full max-w-sm px-3.5 pt-16">
        <div className="rc-card p-5 text-center">
          <p className="rc-kicker">Report card</p>
          <p className="rc-name mt-2">Something went wrong</p>
          <p className="rc-empty mt-2 !py-0">{message}</p>
          <button className="rc-cta mx-auto mt-4" style={{ minWidth: 120, height: 38 }} onClick={onRetry}>
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- skeleton ----------
function ReportSkeleton() {
  return (
    <div className="rc-root rc-screen w-full flex-1" aria-busy="true" aria-label="Loading report card">
      <div className="mx-auto w-full max-w-xl px-3.5 pt-4 pb-24 space-y-3">
        {/* identity card row */}
        <div className="rc-card p-3.5">
          <div className="flex items-center gap-3">
            <div className="rc-sk h-11 w-11 animate-pulse rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="rc-sk h-4 w-40 animate-pulse" />
              <div className="rc-sk h-2.5 w-56 animate-pulse" />
            </div>
            <div className="rc-sk h-11 w-14 animate-pulse rounded-full" />
          </div>
        </div>
        {/* three tinted clay stat tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          {["rc-card--gold", "rc-card--lilac", "rc-card--mint"].map((v) => (
            <div key={v} className={cn("rc-card p-3 text-center", v)}>
              <div className="rc-sk mx-auto h-9 w-9 animate-pulse rounded-[13px]" />
              <div className="rc-sk mx-auto mt-2 h-2.5 w-12 animate-pulse rounded-full" />
              <div className="rc-sk mx-auto mt-2 h-5 w-14 animate-pulse" />
              <div className="rc-sk mx-auto mt-2.5 h-[18px] w-16 animate-pulse rounded-full" />
            </div>
          ))}
        </div>
        {/* semester segmented rail */}
        <div className="rc-card rc-segbar">
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => <div key={i} className="rc-sk h-9 animate-pulse rounded-[11px]" />)}
          </div>
        </div>
        {/* master subject ledger */}
        <div className="rc-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="rc-sk h-[26px] w-[26px] animate-pulse rounded-[9px]" />
              <div className="rc-sk h-3 w-36 animate-pulse" />
            </div>
            <div className="rc-sk h-5 w-20 animate-pulse rounded-full" />
          </div>
          <div className="mt-4 space-y-3.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-2.5">
                <div className="rc-sk h-9 w-9 animate-pulse rounded-[13px]" />
                <div className="flex-1 space-y-1.5">
                  <div className="rc-sk h-3 w-2/3 animate-pulse" />
                  <div className="rc-sk h-2 w-full animate-pulse rounded-full" />
                </div>
                <div className="rc-sk h-[26px] w-14 animate-pulse rounded-full" />
              </div>
            ))}
          </div>
        </div>
        {/* bottom dual cards */}
        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1].map((i) => (
            <div key={i} className="rc-card p-3">
              <div className="flex items-center gap-1.5">
                <div className="rc-sk h-[30px] w-[30px] animate-pulse rounded-[11px]" />
                <div className="rc-sk h-3 w-24 animate-pulse" />
              </div>
              <div className="rc-sk mt-2.5 h-4 w-full animate-pulse" />
              <div className="rc-sk mt-2 h-4 w-2/3 animate-pulse" />
              <div className="rc-sk mt-3 h-2.5 w-20 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
