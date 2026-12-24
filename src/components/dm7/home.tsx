"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Users, GraduationCap, Trophy, ChevronRight, Funnel, ChevronDown,
  SearchX, CalendarClock, Clock, Crown,
} from "lucide-react";
import {
  Zone, Card, GlassCard, HeroCard, Key, Gel, GelPod, Chip, Shimmer, Empty,
  RingGauge, Watermark, useD7, personName, compactName, shortClass,
} from "./kit";
import { useNav } from "@/lib/store";
import { D7Timetable } from "./timetable";
import { Dm7StudentProfile } from "./student-profile";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

/* ============================================================
   HOME — the zero-scroll JELLY CLAY cockpit. The entire school
   in one viewport: two asymmetric hero tiles (Students emerald ·
   Teachers gold), the plum Timetable glass tile + the teal
   School Pulse (ring gauge + five 3D cylinders), and the
   crimson→apricot Rankings banner. Rankings and the Timetable
   open as full views of this same destination.
   ============================================================ */

type HomePayload = {
  year: { id: string; name: string; termLabel: string };
  counts: { students: number; teachers: number; sections: number; grades: number; subjects?: number };
  schoolAvg: number | null;
  gradeAvgs: { gradeId: string; level: number; avg: number | null; students: number }[];
  timetable: { dayLabel: string; periods: { start: number; end: number; running: number }[]; nowPeriod: number | null } | null;
  ranking: { studentId: string; name: string; avatarColor: string | null; sectionLabel: string; gradeId: string; sectionId: string; avg: number | null }[];
  grades: { id: string; level: number; sections: { id: string; name: string; label: string; students: number }[] }[];
};

export function D7Home({ user, yearLabel }: { user: SessionUser; yearLabel?: string }) {
  const [view, setView] = useState<"cockpit" | "rankings" | "timetable">("cockpit");

  if (view === "timetable") return <D7Timetable onBack={() => setView("cockpit")} />;
  if (view === "rankings") return <RankingsView onBack={() => setView("cockpit")} />;
  return <Cockpit user={user} yearLabel={yearLabel} onRankings={() => setView("rankings")} onTimetable={() => setView("timetable")} />;
}

/* ============================================================
   THE COCKPIT — zero vertical scroll
   ============================================================ */
function Cockpit({ user, yearLabel, onRankings, onTimetable }: { user: SessionUser; yearLabel?: string; onRankings: () => void; onTimetable: () => void }) {
  const nav = useNav();
  const { data, isLoading } = useD7<HomePayload>("/api/dm5/home");

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const nameWords = user.displayName.replace(/^(Mr|Sr|Ms|Mrs|Dr)\.?\s+/i, "").split(/\s+/);
  const first = nameWords[0] || user.displayName;

  return (
    <Zone z="emerald" className="mx-auto flex h-full min-h-0 w-full max-w-[880px] flex-col gap-2.5 overflow-hidden px-3 py-2 sm:gap-3.5 sm:px-5 sm:py-4">
      {/* ---------- greeting strip ---------- */}
      <div className="d7-enter flex shrink-0 items-center gap-3">
        <h2 className="d7-display min-w-0 truncate text-[1.05rem] leading-tight sm:text-[1.5rem]" suppressHydrationWarning>
          {greet}, <span style={{ color: "var(--a)" }}>{first}</span>
        </h2>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 overflow-hidden">
          <Chip plain className="shrink-0"><Users size={10} strokeWidth={2.4} />{data?.counts.students ?? "…"} students</Chip>
          <Chip plain className="shrink-0"><GraduationCap size={10} strokeWidth={2.4} />{data?.counts.teachers ?? "…"} teachers</Chip>
        </div>
      </div>

      {/* ---------- the fixed bento canvas ---------- */}
      <div className="d7-stag grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1.08fr)_minmax(0,1fr)_auto] gap-2.5 sm:gap-3.5">
        {/* ===== row 1 — the two asymmetric hero tiles ===== */}
        <div className="grid min-h-0 grid-cols-[1.18fr_0.82fr] gap-2.5 sm:gap-3.5">
          {/* Students — jewel leaf */}
          <Zone z="emerald" className="min-h-0">
            <button type="button" className="block h-full w-full text-left" onClick={() => nav.navigate("dm7-students")} aria-label="Open the students directory">
              <HeroCard radius="leaf" className="flex h-full w-full flex-col items-start overflow-hidden p-3.5 sm:p-5">
                <span className="d7-wave" aria-hidden />
                <Watermark icon={Users} size={120} />
                <div className="relative z-[2] flex w-full items-start justify-between gap-2">
                  <Gel icon={Users} size={40} />
                  <Chip plain className="shrink-0">{data?.counts.grades ?? "…"} grades</Chip>
                </div>
                <span className="relative z-[2] my-auto flex w-full items-end gap-2 py-1">
                  <span className="d7-data text-[1.9rem] font-bold leading-none sm:text-[2.5rem]">{data?.counts.students ?? "…"}</span>
                  <span className="d7-display pb-0.5 text-[1rem] leading-tight sm:text-[1.35rem]">Students</span>
                </span>
                {/* four jewel grade bars — heights track each grade's
                    STUDENT count; accent-tinted cylinders with the live
                    number riding above each bar */}
                <span className="relative z-[2] w-full" aria-hidden>
                  <span className="d7-label mb-1 block" style={{ fontSize: "0.5rem" }}>By grade</span>
                  <span className="grid w-full grid-cols-4 gap-1.5">
                    {(data?.grades ?? []).slice(0, 4).map((g) => {
                      /* grade-level count = sum of its sections' counts */
                      const gs = g.sections.reduce((s, x) => s + x.students, 0);
                      const cap = Math.max(...(data?.grades ?? []).map((x) => x.sections.reduce((s, sec) => s + sec.students, 0)), 1);
                      return (
                        <span key={g.id} className="flex flex-col items-center justify-end gap-[3px]" style={{ height: 44 }}>
                          <span className="d7-data text-[0.54rem] font-extrabold leading-none" style={{ color: "var(--hero-ink)", opacity: 0.95 }}>{gs}</span>
                          <span
                            className="d7-cyl w-full"
                            style={{
                              height: Math.max(7, Math.round((gs / cap) * 26)),
                              "--c1": "color-mix(in srgb, var(--a) 72%, #ffffff)",
                              "--c2": "var(--a2)",
                            } as CSSProperties}
                          />
                          <span className="d7-data text-center text-[0.54rem] font-extrabold leading-none" style={{ color: "var(--hero-ink)", opacity: 0.8 }}>{g.level}</span>
                        </span>
                      );
                    })}
                    {!data && [9, 10, 11, 12].map((lv) => (
                      <span key={lv} className="flex flex-col items-center justify-end gap-[3px]" style={{ height: 44 }}>
                        <Shimmer h={9} className="w-full rounded-full" />
                        <span className="d7-data text-center text-[0.54rem] font-extrabold leading-none" style={{ color: "var(--hero-ink)", opacity: 0.5 }}>{lv}</span>
                      </span>
                    ))}
                  </span>
                </span>
              </HeroCard>
            </button>
          </Zone>

          {/* Teachers — mirror-cut gold with ribbon */}
          <Zone z="gold" className="min-h-0">
            <button type="button" className="block h-full w-full text-left" onClick={() => nav.navigate("dm7-teachers")} aria-label="Open the teachers directory">
              <HeroCard radius="mirror" className="flex h-full w-full flex-col items-start overflow-hidden p-3.5 sm:p-4" style={{ boxShadow: "inset 0 1.5px 0 var(--rim), inset 0 0 0 1.5px color-mix(in srgb, var(--a) 34%, var(--rim-soft)), inset 0 -10px 18px color-mix(in srgb, var(--a2) 20%, transparent), 0 16px 32px -14px var(--glow), 0 5px 12px -6px color-mix(in srgb, var(--a) 34%, transparent)" }}>
                <span className="d7-sweep" aria-hidden />
                <span className="d7-ribbon" style={{ width: 110, height: 110, top: -40, right: -34, transform: "rotate(20deg)" }} aria-hidden />
                <div className="relative z-[2] flex w-full items-start">
                  <Gel icon={GraduationCap} size={38} />
                </div>
                <span className="relative z-[2] my-auto flex w-full flex-col items-start gap-0.5 py-1">
                  <span className="d7-data text-[1.5rem] font-bold leading-none sm:text-[2rem]">{data?.counts.teachers ?? "…"}</span>
                  <span className="d7-display text-[0.95rem] leading-tight sm:text-[1.2rem]">Teachers</span>
                </span>
                {/* the faculty bead string — one glossy bead per subject,
                    a real count rendered as a jewel chain */}
                <span className="relative z-[2] mb-1.5 flex w-full items-center gap-2 pr-1" aria-hidden>
                  <span className="d7-label" style={{ fontSize: "0.5rem" }}>Faculty</span>
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-[5px]">
                    {Array.from({ length: Math.min(data?.counts.subjects ?? 12, 12) }).map((_, i) => (
                      <span
                        key={i}
                        className="h-[9px] w-[9px] rounded-full"
                        style={{
                          background: "radial-gradient(circle at 32% 28%, #fff, color-mix(in srgb, var(--a) 82%, #fff) 55%, var(--a2))",
                          boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 2px 4px -1px color-mix(in srgb, var(--a) 55%, transparent)",
                          opacity: 0.55 + (i % 3) * 0.15,
                        }}
                      />
                    ))}
                    {!data && <Shimmer h={9} className="w-2/3" />}
                  </span>
                </span>
                <div className="relative z-[2] flex flex-wrap items-center gap-1.5">
                  <Chip className="shrink-0">{data?.counts.subjects ?? "…"} subj</Chip>
                  <Chip className="shrink-0">{data?.counts.sections ?? "…"} rooms</Chip>
                </div>
              </HeroCard>
            </button>
          </Zone>
        </div>

        {/* ===== row 2 — Timetable glass tile + School Pulse ===== */}
        <div className="grid min-h-0 grid-cols-2 gap-2.5 sm:gap-3.5">
          {/* Timetable — plum satin glass, wave-cut */}
          <Zone z="plum" className="relative min-h-0">
            <button type="button" className="block h-full w-full text-left" onClick={onTimetable} aria-label="Open the school timetable">
              <GlassCard className="relative flex h-full w-full flex-col overflow-hidden p-3.5 sm:p-4">
                <span className="d7-wave" aria-hidden />
                <Watermark icon={CalendarClock} size={104} className="opacity-[0.1]!" />
                <div className="relative z-[2] flex items-center gap-2">
                  <Gel icon={CalendarClock} size={36} />
                  <span className="d7-display min-w-0 flex-1 truncate text-[1.05rem] leading-tight sm:text-[1.3rem]">Timetable</span>
                  <Chip plain className="shrink-0">{data?.timetable ? data.timetable.periods.length : "…"} P</Chip>
                </div>
                <span className="d7-label relative z-[2] block pt-0.5">{data?.timetable?.dayLabel ?? "…"}</span>
                <span className="relative z-[2] my-auto block w-full" aria-hidden>
                  {/* the day's live period rhythm — one clay block per period
                      (height = concurrent classes), the running one lit violet */}
                  <span className="block">
                    <span className="flex items-end gap-[3px]" style={{ height: 26 }}>
                      {(data?.timetable?.periods ?? []).slice(0, 8).map((p, i) => (
                        <span
                          key={i}
                          className="flex-1 rounded-[4px]"
                          style={{
                            height: Math.max(8, Math.min(26, Math.round((p.running / Math.max(...(data?.timetable?.periods ?? [{ running: 1 }]).map((x) => x.running), 1)) * 26))),
                            background: data?.timetable?.nowPeriod === i
                              ? "linear-gradient(180deg, #e9d5ff, #a855f7)"
                              : "linear-gradient(180deg, color-mix(in srgb, var(--a) 34%, var(--card)), color-mix(in srgb, var(--a2) 22%, var(--card)))",
                            boxShadow: data?.timetable?.nowPeriod === i
                              ? "0 0 10px -2px rgba(168,85,247,.7), inset 0 1px 1px rgba(255,255,255,.5)"
                              : "inset 0 1px 1px rgba(255,255,255,.5), 0 1px 3px -1px color-mix(in srgb, var(--a) 40%, transparent)",
                          }}
                        />
                      ))}
                      {!data && [1, 2, 3, 4, 5, 6, 7].map((i) => <Shimmer key={i} h={14} className="flex-1 rounded-[4px]" />)}
                    </span>
                    <span className="mt-[3px] flex gap-[3px]">
                      {(data?.timetable?.periods ?? []).slice(0, 8).map((_, i) => (
                        <span key={i} className="d7-data flex-1 text-center text-[0.48rem] font-extrabold leading-none" style={{ color: "var(--ink-3)" }}>P{i + 1}</span>
                      ))}
                    </span>
                  </span>
                </span>
                <div className="relative z-[2] flex flex-wrap items-center gap-1.5">
                  {data?.timetable?.nowPeriod != null ? (
                    <Chip className="shrink-0"><Clock size={9} strokeWidth={2.6} />P{data.timetable.nowPeriod + 1} now</Chip>
                  ) : (
                    <Chip plain className="shrink-0">{data?.timetable ? data.timetable.periods.reduce((s, p) => s + p.running, 0) : "…"} classes</Chip>
                  )}
                  <Chip plain className="shrink-0">{data?.counts.sections ?? "…"} rooms</Chip>
                </div>
              </GlassCard>
            </button>
            <Zone z="gold" className="absolute right-3 top-3" style={{ zIndex: 3 }}>
              <Key acc onClick={onTimetable} ariaLabel="Edit today's timetable" className="h-10 gap-1 px-3 text-[0.7rem]">Edit</Key>
            </Zone>
          </Zone>

          {/* School Pulse — satin glass with teal zone bloom, ring + cylinders */}
          <Zone z="teal" className="min-h-0">
            <GlassCard className="relative flex h-full w-full flex-col overflow-hidden p-3.5 sm:p-4" style={{ background: "linear-gradient(168deg, color-mix(in srgb, var(--a) 13%, var(--glass)) 0%, var(--glass) 62%)", boxShadow: "inset 0 1px 0 var(--glass-edge), inset 0 0 0 1px color-mix(in srgb, var(--a) 22%, var(--rim-soft)), 0 14px 30px -14px color-mix(in srgb, var(--a) 34%, rgba(92, 64, 51, 0.24))" }}>
              <span className="d7-sweep" aria-hidden />
              <div className="relative z-[1] flex min-h-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex shrink-0 justify-center sm:justify-start">
                  <RingGauge value={data?.schoolAvg ?? null} size={66} width={8} digits={1} label="avg" className="sm:hidden" />
                  <RingGauge value={data?.schoolAvg ?? null} size={86} width={10} digits={1} label="avg" className="hidden sm:grid" />
                </div>
                <PulseBars
                  data={[
                    ...(data?.gradeAvgs ?? []).slice(0, 4).map((g) => ({ label: `G${g.level}`, value: g.avg })),
                    { label: "All", value: data?.schoolAvg ?? null },
                  ]}
                  loading={isLoading}
                />
              </div>
            </GlassCard>
          </Zone>
        </div>

        {/* ===== row 3 — the Rankings banner: crimson→apricot ===== */}
        <Zone z="coral" className="min-h-0">
          <button type="button" className="d7-enter block h-[68px] w-full sm:h-[78px]" onClick={onRankings} aria-label="Open the rankings leaderboard">
            <HeroCard radius="stadium" className="flex h-full w-full items-center gap-3 overflow-hidden px-4 sm:gap-4 sm:px-6">
              <span className="d7-sweep" aria-hidden />
              {/* crimson fading to apricot across the ribbon */}
              <span aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(118deg, rgba(225,29,72,.16) 0%, transparent 32%, transparent 58%, rgba(251,146,60,.22) 100%)" }} />
              {/* blurred gold circular glow riding the right edge */}
              <span aria-hidden style={{
                position: "absolute", right: -30, top: -36, width: 132, height: 132, borderRadius: "50%",
                background: "linear-gradient(135deg, rgba(255,255,255,.38), rgba(253,230,138,.4))",
                filter: "blur(4px)", transform: "rotate(24deg)",
              }} />
              <Zone z="gold" className="relative z-[2] shrink-0">
                <Gel icon={Trophy} size={46} proud />
              </Zone>
              <span className="relative z-[2] flex min-w-0 flex-1 flex-col items-start text-left leading-none">
                <span className="d7-display text-[1.15rem] sm:text-[1.5rem]">Rankings</span>
                {data?.ranking[0] && (
                  <span className="mt-1 flex min-w-0 items-center gap-1.5">
                    <span className="d7-data shrink-0 text-[0.6rem] font-extrabold" style={{ color: "var(--a-ink)" }}>#1</span>
                    <span className="truncate text-[0.68rem] font-bold" style={{ color: "var(--hero-ink)" }}>{compactName(data.ranking[0].name)}</span>
                    <span className="d7-data shrink-0 text-[0.6rem] font-bold" style={{ color: "var(--hero-ink)", opacity: 0.8 }}>
                      {data.ranking[0].avg == null ? "" : `${Math.round(data.ranking[0].avg)}%`}
                    </span>
                  </span>
                )}
              </span>
              <span className="d7-data relative z-[2] hidden shrink-0 text-[0.8rem] font-bold opacity-90 sm:block">{data ? data.ranking.length : "…"} ranked</span>
              {/* the runner-up podium — #2 and #3 chips riding the right side,
                  real leaderboard data filling the banner's tail */}
              <span className="relative z-[2] mr-1 hidden shrink-0 flex-col items-end gap-1 lg:flex">
                {(data?.ranking ?? []).slice(1, 3).map((r, i) => (
                  <span key={r.studentId} className="flex max-w-[150px] items-center gap-1.5 rounded-full px-2.5 py-[3px]"
                    style={{ background: "color-mix(in srgb, var(--a) 14%, var(--card))", boxShadow: "inset 0 1px 0 var(--rim-soft), inset 0 0 0 1px color-mix(in srgb, var(--a) 24%, transparent)" }}>
                    <span className="d7-data text-[0.56rem] font-extrabold" style={{ color: "var(--a-ink)" }}>#{i + 2}</span>
                    <span className="truncate text-[0.6rem] font-bold" style={{ color: "var(--hero-ink)" }}>{compactName(r.name)}</span>
                    <span className="d7-data text-[0.56rem] font-bold" style={{ color: "var(--hero-ink)", opacity: 0.8 }}>{r.avg == null ? "" : `${Math.round(r.avg)}%`}</span>
                  </span>
                ))}
              </span>
              <GelPod
                size={40}
                className="relative z-[2] shrink-0"
                style={{
                  background: "linear-gradient(168deg, #4a2c11 0%, #2c1a08 100%)",
                  color: "#fde68a",
                  boxShadow: "inset 0 1.5px 0 rgba(255,255,255,.22), inset 0 0 0 1px rgba(253,230,138,.32), 0 8px 16px -8px rgba(146,64,14,.55)",
                }}
              >
                <ChevronRight size={18} strokeWidth={2.6} />
              </GelPod>
            </HeroCard>
          </button>
        </Zone>
      </div>
      {yearLabel && <span className="sr-only">Current academic year {yearLabel}</span>}
    </Zone>
  );
}

/* ---------- the live pulse: five glowing 3D cylinders,
   flex-proportional. Values render at 2 decimals so grade
   averages never read as identical clones; heights span the
   min–max band with a floor offset, so genuinely close
   averages still breathe at visibly different lengths. ---------- */
const PULSE_PALETTES: [string, string][] = [
  ["#6ee7b7", "#10b981"], ["#fcd34d", "#f59e0b"], ["#5eead4", "#14b8a6"], ["#fda4af", "#e11d48"], ["#e9d5ff", "#a855f7"],
];
function PulseBars({ data, loading }: { data: { label: string; value: number | null }[]; loading?: boolean }) {
  const vals = data.map((d) => d.value).filter((v): v is number => v != null);
  const top = vals.length ? Math.max(...vals) : 1;
  const floor = vals.length ? Math.max(0, Math.min(...vals) - 1.5) : 0;
  return (
    <div className="flex min-h-0 flex-1 items-end justify-around gap-1.5 pt-1 sm:gap-2.5" role="img" aria-label="School performance by grade">
      {loading && [0, 1, 2, 3, 4].map((i) => <Shimmer key={i} h={70} className="w-full flex-1" />)}
      {!loading && data.map((d, i) => {
        const [c1, c2] = PULSE_PALETTES[i % PULSE_PALETTES.length];
        /* span the bar across the min–max band with a floor offset —
           distinct real averages produce distinct visible heights */
        const span = Math.max(top - floor, 0.5);
        const frac = d.value == null ? 0.16 : Math.max(0.22, Math.min(1, (d.value - floor) / span));
        return (
          <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="d7-data text-[0.58rem] font-extrabold sm:text-[0.6rem]" style={{ color: d.value == null ? "var(--ink-3)" : "var(--ink)" }}>
              {d.value == null ? "—" : d.value.toFixed(2)}
            </span>
            <div
              className="d7-cyl w-full"
              style={{
                flexGrow: Math.max(frac * 100, 14),
                flexShrink: 1,
                flexBasis: 0,
                "--c1": c1,
                "--c2": c2,
                opacity: d.value == null ? 0.35 : 1,
              } as CSSProperties}
            />
            <span className="d7-cyl-pool" aria-hidden />
            <span className="max-w-full truncate text-[0.6rem] font-extrabold" style={{ color: "var(--ink-2)" }}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================
   RANKINGS — the full-school leaderboard river
   rows: rank medal · name · section chip · average, with the
   tactile clay filter sheet (All · one section · whole grade ·
   combined pairs). Rows open the student profile popup.
   ============================================================ */
function RankingsView({ onBack }: { onBack: () => void }) {
  const { data, isLoading } = useD7<HomePayload>("/api/dm5/home");
  const [filterOpen, setFilterOpen] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  /* filter: null = all; { gradeIds } = whole/combined grades; { sectionId } = one section */
  const [filter, setFilter] = useState<{ gradeIds: string[] | null; sectionId: string | null }>({ gradeIds: null, sectionId: null });

  useEffect(() => {
    if (!filterOpen) return;
    const onDoc = (e: MouseEvent) => { if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFilterOpen(false); };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); window.removeEventListener("keydown", onKey); };
  }, [filterOpen]);

  const grades = data?.grades ?? [];
  const activeGradeIds = filter.gradeIds ?? null;
  const filterLabel = filter.sectionId
    ? grades.flatMap((g) => g.sections).find((s) => s.id === filter.sectionId)?.name
      ? `${grades.find((g) => g.sections.some((s) => s.id === filter.sectionId))?.level ?? ""}${grades.flatMap((g) => g.sections).find((s) => s.id === filter.sectionId)?.name ?? ""}`
      : "Section"
    : activeGradeIds
      ? activeGradeIds.length === 1
        ? `All ${grades.find((g) => g.id === activeGradeIds[0])?.level ?? ""}s`
        : `${grades.find((g) => g.id === activeGradeIds[0])?.level ?? ""} & ${grades.find((g) => g.id === activeGradeIds[1])?.level ?? ""}`
      : "All";

  const rows = useMemo(() => {
    let r = data?.ranking ?? [];
    if (filter.sectionId) r = r.filter((s) => s.sectionId === filter.sectionId);
    else if (filter.gradeIds) r = r.filter((s) => filter.gradeIds!.includes(s.gradeId));
    return r;
  }, [data, filter]);

  /* combined-grade quick pills (adjacent levels, e.g. 11 & 12) */
  const pairs = useMemo(() => {
    const out: { a: string; b: string; label: string }[] = [];
    for (let i = 0; i < grades.length - 1; i++) {
      out.push({ a: grades[i].id, b: grades[i + 1].id, label: `${grades[i].level} & ${grades[i + 1].level}` });
    }
    return out;
  }, [grades]);

  const RANK_MEDALS = ["d7-rank-1", "d7-rank-2", "d7-rank-3"];

  return (
    <Zone z="coral" className="flex h-full min-h-0 flex-col gap-2.5 px-3 py-2 sm:px-5 sm:py-4">
      {/* ---------- header ---------- */}
      <div className="d7-enter relative z-50 flex shrink-0 items-center gap-2.5">
        <Key onClick={onBack} ariaLabel="Back to Home" className="d7-key-round h-10 w-10 shrink-0">
          <ChevronDown size={17} strokeWidth={2.5} className="rotate-90" />
        </Key>
        <Gel icon={Crown} size={40} />
        <h2 className="d7-display min-w-0 flex-1 truncate text-[1.25rem] sm:text-[1.5rem]">Rankings</h2>
        <div className="relative z-50" ref={filterRef}>
          <button
            type="button"
            className="d7-key min-h-[40px] gap-1.5 px-3.5 text-[0.78rem]"
            onClick={() => setFilterOpen((o) => !o)}
            aria-haspopup="true"
            aria-expanded={filterOpen}
            aria-label="Filter rankings"
          >
            <Funnel size={13} strokeWidth={2.4} />
            <span className="max-w-[86px] truncate">{filterLabel}</span>
            <ChevronDown size={13} strokeWidth={2.6} className={cn("transition-transform", filterOpen && "rotate-180")} />
          </button>

          {/* ---------- the tactile clay filter sheet ---------- */}
          {filterOpen && (
            <div className="d7-pop-float right-0 top-[calc(100%+10px)] w-[262px]">
              <button
                type="button"
                className={cn("d7-row", !filter.gradeIds && !filter.sectionId && "d7-ring-select")}
                onClick={() => { setFilter({ gradeIds: null, sectionId: null }); setFilterOpen(false); }}
              >
                <Users size={15} strokeWidth={2.2} style={{ color: "var(--a)" }} />
                <span className="flex-1 text-[0.86rem] font-bold">All</span>
                <span className="d7-data text-[0.7rem]" style={{ color: "var(--ink-3)" }}>{data?.ranking.length ?? "…"}</span>
              </button>

              {grades.map((g) => (
                <div key={g.id} className="mb-1.5">
                  <button
                    type="button"
                    className={cn("d7-row", filter.gradeIds?.[0] === g.id && filter.gradeIds.length === 1 && "d7-ring-select")}
                    onClick={() => { setFilter({ gradeIds: [g.id], sectionId: null }); setFilterOpen(false); }}
                  >
                    <span className="d7-data w-6 text-center text-[0.8rem] font-bold" style={{ color: "var(--a)" }}>{g.level}</span>
                    <span className="flex-1 text-[0.86rem] font-bold">All {g.level}s</span>
                    <span className="d7-data text-[0.7rem]" style={{ color: "var(--ink-3)" }}>
                      {data?.ranking.filter((s) => s.gradeId === g.id).length ?? "…"}
                    </span>
                  </button>
                  <div className="mt-1 flex flex-wrap gap-1 pl-10">
                    {g.sections.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={cn("d7-chip", filter.sectionId === s.id && "d7-ring-select")}
                        onClick={() => { setFilter({ gradeIds: [g.id], sectionId: s.id }); setFilterOpen(false); }}
                      >
                        {g.level}{s.name}
                        <span style={{ opacity: 0.6 }}>{s.students}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {pairs.length > 0 && (
                <>
                  <div className="my-1.5 h-px" style={{ background: "var(--edge)" }} />
                  <div className="flex flex-wrap gap-1.5 px-1 pb-1">
                    {pairs.map((p) => (
                      <button
                        key={`${p.a}-${p.b}`}
                        type="button"
                        className={cn("d7-chip", filter.gradeIds?.length === 2 && filter.gradeIds[0] === p.a && filter.gradeIds[1] === p.b && "d7-ring-select")}
                        onClick={() => { setFilter({ gradeIds: [p.a, p.b], sectionId: null }); setFilterOpen(false); }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ---------- the leaderboard river ---------- */}
      <Card radius="leaf" className="flex min-h-0 flex-1 flex-col overflow-hidden p-2.5 sm:p-4">
        <div className="relative min-h-0 flex-1">
          <div className="d7-scroll h-full space-y-1 pr-1">
            {isLoading && [1, 2, 3, 4, 5, 6].map((i) => <Shimmer key={i} h={40} className="mb-1" />)}
            {!isLoading && rows.length === 0 && <Empty icon={SearchX} text="No students found" />}
            {rows.map((s, i) => (
              <button
                key={s.studentId}
                type="button"
                className="d7-row group"
                onClick={() => setProfileId(s.studentId)}
                title={`${personName(s.name)} — open profile`}
              >
                <span
                  className={cn(
                    "d7-data grid h-7 w-7 shrink-0 place-items-center rounded-full text-[0.7rem] font-extrabold",
                    i < 3 && RANK_MEDALS[i],
                  )}
                  style={i >= 3 ? { background: "var(--well)", color: "var(--ink-3)", boxShadow: "inset 0 2px 4px -1px var(--well-edge)" } : undefined}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[0.88rem] font-bold sm:text-[0.94rem]">{compactName(s.name)}</span>
                <span className="shrink-0" title={s.sectionLabel}>
                  <Chip plain>{shortClass(s.sectionLabel)}</Chip>
                </span>
                <span className="d7-data w-[48px] shrink-0 text-right text-[0.86rem] font-bold" style={{ color: s.avg == null ? "var(--danger)" : "var(--a-ink)" }}>
                  {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                </span>
              </button>
            ))}
          </div>
          {/* soft melt so partially scrolled rows fade */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
        </div>
        <p className="d7-well mt-2 shrink-0 rounded-full px-3 py-1.5 text-center text-[0.64rem] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--ink-3)" }}>
          {rows.length} ranked
        </p>
      </Card>

      {profileId && (
        <Dm7StudentProfile studentId={profileId} yearId={data?.year.id} onClose={() => setProfileId(null)} />
      )}
    </Zone>
  );
}
