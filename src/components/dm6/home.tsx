"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Users, GraduationCap, Trophy, ChevronRight, Funnel, ChevronDown,
  SearchX, LineChart, CalendarClock, Clock, Crown,
  type LucideIcon,
} from "lucide-react";
import { useD6, Card, Medal, Shimmer, Zone, pctText, personName, compactName, shortClass, type Zone as Z } from "./kit";
import { useNav } from "@/lib/store";
import { D6Timetable } from "./timetable";
import { Dm6StudentProfile } from "./student-profile";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

/* ============================================================
   HOME — the zero-scroll bento cockpit. The entire school at
   a glance inside one viewport: two asymmetric hero tiles
   (Students emerald · Teachers saffron), the Timetable clay
   tile + the live School Pulse glass chart, and the sculpted
   Rankings banner. Rankings and the Timetable open as full
   views of this same destination.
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

export function D6Home({ user, yearLabel }: { user: SessionUser; yearLabel?: string }) {
  const [view, setView] = useState<"cockpit" | "rankings" | "timetable">("cockpit");

  if (view === "timetable") return <D6Timetable onBack={() => setView("cockpit")} />;
  if (view === "rankings") return <RankingsView onBack={() => setView("cockpit")} />;
  return <Cockpit user={user} yearLabel={yearLabel} onRankings={() => setView("rankings")} onTimetable={() => setView("timetable")} />;
}

/* ============================================================
   THE COCKPIT — zero vertical scroll
   ============================================================ */
function Cockpit({ user, yearLabel, onRankings, onTimetable }: { user: SessionUser; yearLabel?: string; onRankings: () => void; onTimetable: () => void }) {
  const nav = useNav();
  const { data, isLoading } = useD6<HomePayload>("/api/dm5/home");

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const nameWords = user.displayName.replace(/^(Mr|Sr|Ms|Mrs|Dr)\.?\s+/i, "").split(/\s+/);
  const first = nameWords[0] || user.displayName;

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[880px] flex-col gap-2.5 overflow-hidden px-3 py-2 sm:gap-3.5 sm:px-5 sm:py-4">
      {/* ---------- greeting strip ---------- */}
      <div className="d6-enter flex items-center gap-3">
        <h2 className="d6-display shrink-0 text-[1.05rem] leading-tight sm:text-[1.5rem]" suppressHydrationWarning>
          {greet}, <span style={{ color: "var(--a)" }}>{first}</span>
        </h2>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 overflow-hidden">
          <span className="d6-chip d6-chip-plain shrink-0"><Users size={10} strokeWidth={2.4} />{data?.counts.students ?? "…"}</span>
          <span className="d6-chip d6-chip-plain shrink-0"><GraduationCap size={10} strokeWidth={2.4} />{data?.counts.teachers ?? "…"}</span>
        </div>
      </div>

      {/* ---------- the fixed bento canvas ---------- */}
      <div className="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1.08fr)_minmax(0,1fr)_auto] gap-2.5 sm:gap-3.5">
        {/* ===== row A — the two asymmetric hero tiles ===== */}
        <div className="grid min-h-0 grid-cols-[1.18fr_0.82fr] gap-2.5 sm:gap-3.5">
          <Zone z="emerald" className="min-h-0">
            <button type="button" className="d6-hero d6-r-leaf flex h-full w-full flex-col items-start p-3.5 sm:p-5" onClick={() => nav.navigate("dm6-students")}>
              <span className="d6-sweep" aria-hidden />
              <GraduationCap className="d6-watermark" size={120} strokeWidth={1.2} aria-hidden />
              <div className="relative z-[2] flex w-full items-start justify-between">
                <span className="d6-medal d6-medal-proud" style={{ width: 40, height: 40 }}><Users size={19} strokeWidth={2.2} /></span>
                <span className="d6-chip d6-chip-plain d6-data shrink-0 text-[0.56rem]">{data?.counts.grades ?? "—"} grades</span>
              </div>
              <span className="relative z-[2] my-auto flex w-full items-end gap-2 py-1">
                <span className="d6-data text-[1.9rem] font-bold leading-none sm:text-[2.5rem]">{data?.counts.students ?? "—"}</span>
                <span className="d6-display pb-0.5 text-[1rem] leading-tight sm:text-[1.35rem]">Students</span>
              </span>
              <span className="relative z-[2] w-full" aria-hidden>
                <span className="grid w-full grid-cols-4 gap-1">
                  {(data?.grades ?? []).slice(0, 4).map((g) => {
                    const cap = Math.max(...(data?.grades ?? []).map((x) => x.sections.length), 1);
                    return (
                      <span key={g.id} className="flex flex-col justify-end gap-0.5" style={{ height: 22 }}>
                        <span className="w-full rounded-full" style={{ height: Math.max(4, Math.round((g.sections.length / cap) * 22)), background: "linear-gradient(180deg, rgba(255,255,255,.65), rgba(255,255,255,.18))", boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 2px 4px -2px rgba(4,71,63,.25)" }} />
                        <span className="d6-data text-center text-[0.5rem] font-extrabold leading-none" style={{ color: "var(--hero-ink)", opacity: 0.75 }}>{g.level}</span>
                      </span>
                    );
                  })}
                </span>
              </span>
            </button>
          </Zone>
          <Zone z="gold" className="min-h-0">
            <button type="button" className="d6-hero d6-r-mirror flex h-full w-full flex-col items-start p-3.5 sm:p-4" onClick={() => nav.navigate("dm6-teachers")}>
              <span className="d6-sweep" aria-hidden />
              <span className="d6-ribbon" style={{ width: 110, height: 110, top: -40, right: -34, transform: "rotate(20deg)" }} aria-hidden />
              <div className="relative z-[2] flex w-full items-start justify-between">
                <span className="d6-medal d6-medal-proud" style={{ width: 38, height: 38 }}><GraduationCap size={18} strokeWidth={2.2} /></span>
                <span className="d6-chip d6-chip-plain d6-data shrink-0 text-[0.56rem]">{data?.counts.subjects ?? "—"} subj</span>
              </div>
              <span className="relative z-[2] my-auto flex w-full flex-col items-start gap-0.5 py-1">
                <span className="d6-data text-[1.5rem] font-bold leading-none sm:text-[2rem]">{data?.counts.teachers ?? "—"}</span>
                <span className="d6-display text-[0.95rem] leading-tight sm:text-[1.2rem]">Teachers</span>
              </span>
              <span className="d6-chip d6-chip-plain d6-data relative z-[2] !px-2 !py-0.5 text-[0.56rem]">{data?.counts.sections ?? 0} homerooms</span>
            </button>
          </Zone>
        </div>

        {/* ===== row B — Timetable glass tile + School Pulse glass chart ===== */}
        <div className="grid min-h-0 grid-cols-2 gap-2.5 sm:gap-3.5">
          {/* the Timetable tile — true frosted plum glass */}
          <Zone z="plum" className="relative min-h-0">
            <button type="button" className="d6-glass-plum flex h-full w-full flex-col p-3.5 text-left sm:p-4" onClick={onTimetable}>
              <CalendarClock className="d6-watermark !opacity-[0.1]" size={104} strokeWidth={1.2} aria-hidden />
              <div className="relative z-[2] flex items-center gap-2">
                <span className="d6-medal" style={{ width: 36, height: 36 }}><CalendarClock size={17} strokeWidth={2.2} /></span>
                <span className="d6-chip d6-chip-plain d6-data shrink-0 text-[0.6rem]">{data?.timetable?.periods.length ?? 0} P</span>
              </div>
              <span className="relative z-[2] my-auto w-full py-1">
                <span className="d6-display block text-[1.05rem] leading-tight sm:text-[1.3rem]">Timetable</span>
                <span className="d6-label block pt-0.5">{data?.timetable?.dayLabel ?? "—"}</span>
              </span>
              <div className="relative z-[2] flex flex-wrap items-center gap-1.5">
                {data?.timetable?.nowPeriod != null ? (
                  <span className="d6-chip d6-data shrink-0 gap-1 text-[0.58rem]" style={{ background: "color-mix(in srgb, #a78bfa 22%, transparent)" }}>
                    <Clock size={9} strokeWidth={2.6} />P{data.timetable.nowPeriod + 1} now
                  </span>
                ) : (
                  <span className="d6-chip d6-chip-plain d6-data shrink-0 text-[0.58rem]">
                    {data?.timetable ? data.timetable.periods.reduce((s, p) => s + p.running, 0) : "—"} classes
                  </span>
                )}
                <span className="d6-chip d6-chip-plain d6-data shrink-0 text-[0.58rem]">{data?.counts.sections ?? 0} rooms</span>
              </div>
            </button>
            <button type="button" className="d6-key d6-key-acc absolute right-3 top-3 h-7 gap-1 px-2.5 text-[0.62rem]" style={{ zIndex: 3 }} onClick={onTimetable} aria-label="Edit today's timetable">
              Edit
            </button>
          </Zone>

          {/* the School Pulse — frosted glass with 5 glowing cylinders */}
          <Zone z="teal" className="min-h-0">
            <div className="d6-glass flex h-full w-full flex-col p-3.5 sm:p-4">
              <div className="relative z-[1] mb-1 flex items-center gap-2">
                <span className="d6-medal" style={{ width: 36, height: 36 }}><LineChart size={17} strokeWidth={2.2} /></span>
                <span className="d6-chip d6-data shrink-0 text-[0.62rem]">{data ? pctText(data.schoolAvg, 1) : "…"}</span>
              </div>
              <PulseBars
                data={[
                  ...(data?.gradeAvgs ?? []).slice(0, 4).map((g) => ({ label: `G${g.level}`, value: g.avg })),
                  { label: "All", value: data?.schoolAvg ?? null },
                ]}
                loading={isLoading}
              />
            </div>
          </Zone>
        </div>

        {/* ===== row C — the Rankings banner (coral zone, theme-aware) ===== */}
        <Zone z="coral" className="min-h-0">
          <button
            type="button"
            className="d6-enter d6-hero d6-r-stadium relative flex h-[68px] w-full items-center gap-3 overflow-hidden px-4 sm:h-[78px] sm:gap-4 sm:px-6"
            onClick={onRankings}
          >
            <span className="d6-sweep" aria-hidden />
            {/* golden diagonal ribbon sweep across the right end */}
            <span aria-hidden style={{
              position: "absolute", right: "-34px", top: "-34px", width: 130, height: 130, borderRadius: "50%",
              background: "linear-gradient(135deg, rgba(255,255,255,.38), rgba(253,230,138,.34))", filter: "blur(3px)", transform: "rotate(24deg)",
            }} />
            <span className="d6-medal d6-medal-proud" style={{ width: 46, height: 46, background: "linear-gradient(145deg,#fde68a,#f59e0b 60%,#b45309)", color: "#57320a" }}>
              <Trophy size={21} strokeWidth={2.1} />
            </span>
            <span className="relative z-[2] flex min-w-0 flex-1 flex-col items-start text-left leading-none">
              <span className="d6-display text-[1.15rem] sm:text-[1.5rem]">Rankings</span>
              {data?.ranking[0] && (
                <span className="mt-1 flex min-w-0 items-center gap-1.5">
                  <span className="d6-data shrink-0 text-[0.6rem] font-extrabold" style={{ color: "#92400e" }}>#1</span>
                  <span className="truncate text-[0.68rem] font-bold" style={{ color: "var(--hero-ink)" }}>{personName(data.ranking[0].name)}</span>
                  <span className="d6-data shrink-0 text-[0.6rem] font-bold" style={{ color: "var(--hero-ink)", opacity: 0.8 }}>
                    {data.ranking[0].avg == null ? "" : `${Math.round(data.ranking[0].avg)}%`}
                  </span>
                </span>
              )}
            </span>
            <span className="d6-data relative z-[2] hidden text-[0.8rem] font-bold opacity-90 sm:block">{data?.ranking.length ?? 0} ranked</span>
            <span className="d6-key relative z-[2] h-10 w-10 shrink-0" aria-hidden>
              <ChevronRight size={18} strokeWidth={2.6} />
            </span>
          </button>
        </Zone>
      </div>
      {yearLabel && <span className="sr-only">Current academic year {yearLabel}</span>}
    </div>
  );
}

/* ---------- the live pulse: 5 glowing cylinders, flex-proportional.
   Values render with a decimal so grade averages never read as
   identical clones; heights span the min–max band so the bars
   always breathe at visibly different lengths. ---------- */
const PULSE_PALETTES: [string, string][] = [
  ["#6ee7b7", "#10b981"], ["#fcd34d", "#f59e0b"], ["#5eead4", "#14b8a6"], ["#fda4af", "#e11d48"], ["#e9d5ff", "#a855f7"],
];
function PulseBars({ data, loading }: { data: { label: string; value: number | null }[]; loading?: boolean }) {
  const vals = data.map((d) => d.value).filter((v): v is number => v != null);
  const top = vals.length ? Math.max(...vals) : 1;
  const floor = vals.length ? Math.max(0, Math.min(...vals) - 1.5) : 0;
  return (
    <div className="relative z-[1] flex min-h-0 flex-1 items-end justify-around gap-1.5 pt-1 sm:gap-2.5" role="img" aria-label="School performance by grade">
      {loading && [0, 1, 2, 3, 4].map((i) => <Shimmer key={i} h={70} className="w-full flex-1" />)}
      {!loading && data.map((d, i) => {
        const [c1, c2] = PULSE_PALETTES[i % PULSE_PALETTES.length];
        /* span the bar across the min–max band with a floor offset —
           distinct real averages produce distinct visible heights */
        const span = Math.max(top - floor, 0.5);
        const frac = d.value == null ? 0.16 : Math.max(0.22, Math.min(1, (d.value - floor) / span));
        return (
          <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="d6-data text-[0.58rem] font-extrabold sm:text-[0.6rem]" style={{ color: d.value == null ? "var(--ink-3)" : "var(--ink)", textShadow: "0 1px 2px rgba(0,0,0,.18)" }}>
              {d.value == null ? "—" : d.value.toFixed(2)}
            </span>
            <div
              className="d6-cyl w-full"
              style={{
                flexGrow: Math.max(frac * 100, 14),
                flexShrink: 1,
                flexBasis: 0,
                "--c1": c1, "--c2": c2,
                opacity: d.value == null ? 0.35 : 1,
              } as CSSProperties}
            />
            <span className="d6-cyl-pool !mt-0" aria-hidden />
            <span className="max-w-full truncate text-[0.6rem] font-extrabold" style={{ color: "var(--ink-2)" }}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================
   RANKINGS — the full-school leaderboard
   rows: Name | Grade/Section | Average, with the tactile clay
   filter sheet (All · one section · whole grade · combined)
   ============================================================ */
function RankingsView({ onBack }: { onBack: () => void }) {
  const { data, isLoading } = useD6<HomePayload>("/api/dm5/home");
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

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 px-3 py-2 sm:px-5 sm:py-4">
      {/* ---------- header ---------- */}
      <div className="d6-enter relative z-50 flex shrink-0 items-center gap-2.5">
        <button type="button" className="d6-key d6-key-round h-10 w-10 shrink-0" onClick={onBack} aria-label="Back to Home">
          <ChevronDown size={17} strokeWidth={2.5} className="rotate-90" />
        </button>
        <Zone z="coral"><Medal icon={Crown} size={40} /></Zone>
        <h2 className="d6-display flex-1 truncate text-[1.25rem] sm:text-[1.5rem]">Rankings</h2>
        <div className="relative z-50" ref={filterRef}>
          <button
            type="button"
            className="d6-key gap-1.5 px-3.5 py-2 text-[0.78rem]"
            onClick={() => setFilterOpen((o) => !o)}
            aria-haspopup="true"
            aria-expanded={filterOpen}
          >
            <Funnel size={13} strokeWidth={2.4} />
            <span className="max-w-[86px] truncate">{filterLabel}</span>
            <ChevronDown size={13} strokeWidth={2.6} className={cn("transition-transform", filterOpen && "rotate-180")} />
          </button>

          {/* ---------- the tactile clay filter sheet ---------- */}
          {filterOpen && (
            <Zone z="coral" className="d6-pop right-0 top-[calc(100%+10px)] w-[262px]">
              <button
                type="button"
                className={cn("d6-row", !filter.gradeIds && !filter.sectionId && "d6-ring")}
                onClick={() => { setFilter({ gradeIds: null, sectionId: null }); setFilterOpen(false); }}
              >
                <Users size={15} strokeWidth={2.2} style={{ color: "var(--a)" }} />
                <span className="flex-1 text-[0.86rem] font-bold">All</span>
                <span className="d6-data text-[0.7rem]" style={{ color: "var(--ink-3)" }}>{data?.ranking.length ?? 0}</span>
              </button>

              {grades.map((g) => (
                <div key={g.id} className="mb-1.5">
                  <button
                    type="button"
                    className={cn("d6-row", filter.gradeIds?.[0] === g.id && filter.gradeIds.length === 1 && "d6-ring")}
                    onClick={() => { setFilter({ gradeIds: [g.id], sectionId: null }); setFilterOpen(false); }}
                  >
                    <span className="d6-data w-6 text-center text-[0.8rem] font-bold" style={{ color: "var(--a)" }}>{g.level}</span>
                    <span className="flex-1 text-[0.86rem] font-bold">All {g.level}s</span>
                    <span className="d6-data text-[0.7rem]" style={{ color: "var(--ink-3)" }}>
                      {data?.ranking.filter((s) => s.gradeId === g.id).length ?? 0}
                    </span>
                  </button>
                  <div className="mt-1 flex flex-wrap gap-1 pl-10">
                    {g.sections.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={cn("d6-chip", filter.sectionId === s.id && "d6-ring")}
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
                        className={cn("d6-chip", filter.gradeIds?.length === 2 && filter.gradeIds[0] === p.a && filter.gradeIds[1] === p.b && "d6-ring")}
                        onClick={() => { setFilter({ gradeIds: [p.a, p.b], sectionId: null }); setFilterOpen(false); }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </Zone>
          )}
        </div>
      </div>

      {/* ---------- the leaderboard river ---------- */}
      <Zone z="coral" className="relative flex min-h-0 flex-1 flex-col">
        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden p-2.5 sm:p-4" radius="leaf">
          <div className="relative min-h-0 flex-1">
            <div className="d6-scroll h-full space-y-1 pr-1">
              {isLoading && [1, 2, 3, 4, 5, 6].map((i) => <Shimmer key={i} h={40} className="mb-1" />)}
              {!isLoading && rows.length === 0 && (
                <div className="grid h-full place-items-center pb-6">
                  <div className="flex flex-col items-center gap-2" style={{ color: "var(--ink-3)" }}>
                    <SearchX size={26} strokeWidth={1.8} />
                    <p className="text-[0.85rem] font-medium">No students found</p>
                  </div>
                </div>
              )}
              {rows.map((s, i) => (
                <button
                  key={s.studentId}
                  type="button"
                  className="d6-row group"
                  onClick={() => setProfileId(s.studentId)}
                  title={`${personName(s.name)} — open profile`}
                >
                  <span
                    className={cn("d6-data grid h-7 w-7 shrink-0 place-items-center rounded-full text-[0.7rem] font-extrabold")}
                    style={i < 3 ? {
                      background: "linear-gradient(150deg,#fde68a,#f59e0b 60%,#b45309)",
                      color: "#57320a",
                      boxShadow: "0 3px 7px -2px rgba(217,119,6,.45), inset 0 1px 1px rgba(255,255,255,.5)",
                    } : { background: "var(--well)", color: "var(--ink-3)", boxShadow: "inset 0 2px 4px -1px var(--well-edge)" }}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[0.88rem] font-bold sm:text-[0.94rem]">{compactName(s.name)}</span>
                  <span className="d6-chip d6-chip-plain d6-data shrink-0" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                  <span className="d6-data w-[48px] shrink-0 text-right text-[0.86rem] font-bold" style={{ color: "var(--a-ink)" }}>
                    {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                  </span>
                </button>
              ))}
            </div>
            {/* soft melt so partially scrolled rows fade */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
          </div>
          <p className="d6-well mt-2 shrink-0 rounded-full px-3 py-1.5 text-center text-[0.64rem] font-bold uppercase tracking-[0.08em]" style={{ color: "var(--ink-3)" }}>
            {rows.length} ranked
          </p>
        </Card>
      </Zone>

      {profileId && (
        <Dm6StudentProfile studentId={profileId} yearId={data?.year.id} onClose={() => setProfileId(null)} />
      )}
    </div>
  );
}
