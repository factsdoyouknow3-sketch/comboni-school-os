"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Users, GraduationCap, LineChart, Funnel, CalendarClock, Clock,
  Sparkles, ChevronDown, SearchX, type LucideIcon,
} from "lucide-react";
import { useD5, ClayPanel, GradeBars, Shimmer, Zone, pctText, fmtTime, personName, shortClass } from "./kit";
import { useNav } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

/* ============================================================
   HOME — the whole school at a glance. The page never scrolls:
   only the ranking river inside its panel scrolls. Desktop is
   a three-column canvas; mobile is a compact vertical rhythm
   (3-up quick row · graph · timetable strip · ranking river).
   ============================================================ */

type HomePayload = {
  year: { id: string; name: string; termLabel: string };
  counts: { students: number; teachers: number; sections: number; grades: number };
  schoolAvg: number | null;
  gradeAvgs: { gradeId: string; level: number; avg: number | null; students: number }[];
  timetable: { dayLabel: string; periods: { start: number; end: number; running: number }[]; nowPeriod: number | null } | null;
  ranking: { studentId: string; name: string; sectionLabel: string; gradeId: string; sectionId: string; avg: number | null }[];
  grades: { id: string; level: number; sections: { id: string; name: string; label: string; students: number }[] }[];
};

export function Dm5Home({ user, yearLabel }: { user: SessionUser; yearLabel?: string }) {
  const nav = useNav();
  const { data, isLoading } = useD5<HomePayload>("/api/dm5/home");
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  /* filter: null = all students; { gradeId } = whole grade; { sectionId } = one section */
  const [filter, setFilter] = useState<{ gradeId: string | null; sectionId: string | null }>({ gradeId: null, sectionId: null });

  /* click-away + Escape close the filter popover */
  useEffect(() => {
    if (!filterOpen) return;
    const onDoc = (e: MouseEvent) => { if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFilterOpen(false); };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); window.removeEventListener("keydown", onKey); };
  }, [filterOpen]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  /* skip courtesy titles so the greeting shows a real name, never "Mr." */
  const nameWords = user.displayName.replace(/^(Mr|Sr|Ms|Mrs|Dr)\.?\s+/i, "").split(/\s+/);
  const first = nameWords[0] || user.displayName;

  const filterGrades = data?.grades ?? [];
  const activeGrade = filter.gradeId ? filterGrades.find((g) => g.id === filter.gradeId) : null;
  const filterLabel = filter.sectionId
    ? filterGrades.flatMap((g) => g.sections).find((s) => s.id === filter.sectionId)?.label ?? "Section"
    : activeGrade
      ? `Grade ${activeGrade.level}`
      : "All students";

  const rows = useMemo(() => {
    let r = data?.ranking ?? [];
    if (filter.sectionId) r = r.filter((s) => s.sectionId === filter.sectionId);
    else if (filter.gradeId) r = r.filter((s) => s.gradeId === filter.gradeId);
    return r;
  }, [data, filter]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-3 sm:gap-3.5 sm:p-5">
      {/* ---------- welcome strip ---------- */}
      <div className="d5-enter flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <h2 className="d5-display text-[1.25rem] leading-tight sm:text-[1.8rem]" style={{ color: "var(--ink)" }}>
          {greet}, <span style={{ color: "var(--a)" }}>{first}</span>
        </h2>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="d5-chip d5-chip-plain"><Users size={11} strokeWidth={2.4} />{data?.counts.students ?? "…"} students</span>
          <span className="d5-chip d5-chip-plain"><GraduationCap size={11} strokeWidth={2.4} />{data?.counts.teachers ?? "…"} teachers</span>
          <span className="d5-chip"><Sparkles size={11} strokeWidth={2.4} />{data ? pctText(data.schoolAvg, 1) : "…"} average</span>
        </div>
      </div>

      {/* ---------- the fixed canvas ---------- */}
      <div className="grid min-h-0 min-w-0 flex-1 grid-rows-[auto_auto_minmax(0,1fr)] gap-3 sm:gap-3.5 lg:grid-cols-[220px_minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_400px]">
        {/* ===== row A — quick access (3-up on mobile, equal column on desktop) ===== */}
        <div className="d5-stag grid min-h-0 min-w-0 grid-cols-3 gap-2.5 lg:flex lg:flex-1 lg:flex-col lg:gap-3.5">
          <QuickTile icon={Users} title="Students" count={data?.counts.students} zone="mint" onClick={() => nav.navigate("dm5-students")} className="lg:flex-1" />
          <QuickTile icon={GraduationCap} title="Teachers" count={data?.counts.teachers} unit="faculty" zone="lav" onClick={() => nav.navigate("dm5-teachers")} className="lg:flex-1" />
          <QuickTile icon={LineChart} title="Chart" zone="turq" metric={data ? pctText(data.schoolAvg, 1) : undefined} metricLabel="average" onClick={() => nav.navigate("dm5-charts")} className="lg:flex-1" />
        </div>

        {/* ===== row B — performance + timetable ===== */}
        <div className="flex min-h-0 min-w-0 flex-col gap-3 sm:gap-3.5">
          <ClayPanel className="shrink-0 p-3.5 sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="d5-label">School performance</p>
              {data?.year.termLabel && <span className="d5-chip">{data.year.termLabel}</span>}
            </div>
            {isLoading || !data ? (
              <div className="flex h-[104px] items-end justify-around gap-3">
                {[0, 1, 2, 3].map((i) => <Shimmer key={i} h={60 + i * 10} className="w-full" />)}
              </div>
            ) : (
              <GradeBars data={data.gradeAvgs.map((g) => ({ label: `G${g.level}`, value: g.avg, hint: `Grade ${g.level} · ${g.students} students` }))} h={112} />
            )}
          </ClayPanel>

          {/* timetable — a horizontal strip on mobile, a vertical ledger on desktop */}
          <ClayPanel className="shrink-0 p-3.5 sm:p-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
            <div className="mb-2 flex items-center gap-2">
              <CalendarClock size={14} strokeWidth={2.2} style={{ color: "var(--a)" }} />
              <p className="d5-label flex-1">Timetable · {data?.timetable?.dayLabel ?? "—"}</p>
              {data?.timetable?.nowPeriod != null && <span className="d5-chip"><Clock size={10} strokeWidth={2.4} />Now</span>}
            </div>
            {/* the mobile strip fades at its edge so the horizontal
                scroll is discoverable without a scrollbar */}
            <div className="relative">
              <div className="d5-scroll flex gap-1.5 overflow-x-auto pr-1 lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1.5 lg:overflow-x-visible lg:pr-1">
              {isLoading && [1, 2, 3].map((i) => <Shimmer key={i} h={32} className="w-28 shrink-0 lg:w-full" />)}
              {data && (data.timetable?.periods.length ?? 0) === 0 && (
                <p className="py-3 text-center text-[0.8rem] font-medium" style={{ color: "var(--ink-3)" }}>No periods scheduled</p>
              )}
              {data?.timetable?.periods.map((p, i) => {
                const live = data.timetable?.nowPeriod === i;
                return (
                  <div
                    key={`${p.start}-${p.end}`}
                    className={cn("d5-well flex shrink-0 items-center gap-2.5 px-3 py-1.5 lg:w-full lg:py-2", live && "d5-ring")}
                    style={live ? { background: "color-mix(in srgb, var(--a) 12%, var(--well))" } : undefined}
                  >
                    <span className="d5-data shrink-0 text-[0.72rem] lg:text-[0.78rem]" style={{ color: live ? "var(--a-ink, var(--ink))" : "var(--ink-2)" }}>
                      {fmtTime(p.start)}–{fmtTime(p.end)}
                    </span>
                    <span className="hidden h-3.5 w-px lg:block" style={{ background: "var(--edge)" }} aria-hidden />
                    <span className="hidden min-w-0 flex-1 truncate text-[0.82rem] font-semibold lg:block" style={{ color: live ? "var(--a-ink, var(--ink))" : "var(--ink)" }}>
                      {live ? "In session now" : `Period ${i + 1} · ${p.running} classes`}
                    </span>
                    <span className="d5-chip shrink-0 !px-2 !py-0.5 !text-[0.66rem] lg:!px-2.5 lg:!py-0.5 lg:!text-[0.72rem]" title={`${p.running} classes running`}>{p.running}</span>
                  </div>
                );
              })}
              </div>
              {/* right-edge fade hints the strip continues (mobile only) */}
              <div className="pointer-events-none absolute inset-y-1 right-0 w-8 lg:hidden" style={{ background: "linear-gradient(90deg, transparent, var(--card))" }} aria-hidden />
            </div>
          </ClayPanel>
        </div>

        {/* ===== row C — the ranking river ===== */}
        <ClayPanel className="relative flex min-h-0 min-w-0 flex-col p-3.5 sm:p-4">
          <div className="mb-2 flex items-center gap-2">
            <p className="d5-label flex-1">Student ranking</p>
            <div className="relative" ref={filterRef}>
              <button
                type="button"
                className={cn("d5-key gap-1.5 px-3 py-1.5 text-[0.78rem] font-bold")}
                onClick={() => setFilterOpen((o) => !o)}
                aria-haspopup="true"
                aria-expanded={filterOpen}
              >
                <Funnel size={13} strokeWidth={2.4} />
                <span className="max-w-[110px] truncate">{filterLabel}</span>
                <ChevronDown size={13} strokeWidth={2.6} className={cn("transition", filterOpen && "rotate-180")} />
              </button>
              {filterOpen && (
                <Zone z="mint" className="d5-pop right-0 top-[calc(100%+8px)] w-[230px]">
                  <button
                    type="button"
                    className={cn("d5-row", !filter.gradeId && !filter.sectionId && "d5-ring")}
                    onClick={() => { setFilter({ gradeId: null, sectionId: null }); setFilterOpen(false); }}
                  >
                    <Users size={15} strokeWidth={2.2} style={{ color: "var(--a)" }} />
                    <span className="flex-1 text-[0.88rem] font-bold">All students</span>
                    <span className="d5-data text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{data?.ranking.length ?? 0}</span>
                  </button>
                  <div className="d5-divider my-1.5" />
                  {filterGrades.map((g) => (
                    <div key={g.id} className="mb-1">
                      <button
                        type="button"
                        className={cn("d5-row", filter.gradeId === g.id && !filter.sectionId && "d5-ring")}
                        onClick={() => { setFilter({ gradeId: g.id, sectionId: null }); setFilterOpen(false); }}
                      >
                        <span className="d5-data w-6 text-center text-[0.8rem]" style={{ color: "var(--a)" }}>{g.level}</span>
                        <span className="flex-1 text-[0.88rem] font-bold">Grade {g.level}</span>
                        <span className="text-[0.66rem] font-semibold" style={{ color: "var(--ink-3)" }}>all sections</span>
                      </button>
                      <div className="mt-1 flex flex-wrap gap-1 pl-11">
                        {g.sections.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className={cn("d5-chip", filter.sectionId === s.id && "d5-ring")}
                            onClick={() => { setFilter({ gradeId: g.id, sectionId: s.id }); setFilterOpen(false); }}
                          >
                            {s.label}
                            <span style={{ opacity: 0.6 }}>{s.students}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </Zone>
              )}
            </div>
          </div>

          <div className="relative min-h-0 flex-1">
            <div className="d5-scroll h-full space-y-0.5 pb-4 pr-1">
            {isLoading && [1, 2, 3, 4, 5, 6].map((i) => <Shimmer key={i} h={36} className="mb-1.5" />)}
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
                className="d5-row group"
                onClick={() => nav.navigate("dm5-students", { studentId: s.studentId })}
                title={`${personName(s.name)} — open profile`}
              >
                <span className="d5-data w-6 shrink-0 text-center text-[0.72rem] sm:w-7" style={{ color: i < 3 ? "var(--a)" : "var(--ink-3)" }}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[0.88rem] font-semibold sm:text-[0.92rem]" style={{ color: "var(--ink)" }}>{personName(s.name)}</span>
                <span className="d5-chip d5-chip-plain hidden shrink-0 sm:inline-flex" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                <span className="d5-data w-[46px] shrink-0 text-right text-[0.84rem] sm:w-[52px] sm:text-[0.88rem]" style={{ color: "var(--a-ink, var(--ink))" }}>
                  {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                </span>
              </button>
            ))}
            </div>
            {/* soft melt so a partially scrolled row fades instead of clipping */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-9" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
          </div>
          <p className="d5-well shrink-0 rounded-2 px-3 py-1.5 text-center text-[0.66rem] font-bold uppercase tracking-[0.08em] sm:text-[0.68rem]" style={{ color: "var(--ink-3)" }}>
            {rows.length} ranked by average
          </p>
        </ClayPanel>
      </div>
    </div>
  );
}

/* ---------- quick-access tile: 3-up mini on mobile, big clay on desktop ---------- */
function QuickTile({ icon: Icon, title, count, metric, metricLabel, unit, zone, onClick, className }: { icon: LucideIcon; title: string; count?: number; metric?: string; metricLabel?: string; unit?: string; zone: "mint" | "lav" | "turq"; onClick: () => void; className?: string }) {
  return (
    <Zone z={zone} className={cn("min-h-0 min-w-0", className)}>
      <button
        type="button"
        onClick={onClick}
        className="d5-tile flex h-full min-h-[74px] w-full flex-col items-center justify-center gap-1 p-2.5 lg:min-h-[96px] lg:flex-row lg:items-center lg:justify-start lg:gap-3.5 lg:p-5"
      >
        <span className="d5-gem lg:hidden" style={{ width: 34, height: 34 }}><Icon size={16} strokeWidth={2.2} /></span>
        <span className="d5-gem hidden lg:grid" style={{ width: 46, height: 46 }}><Icon size={21} strokeWidth={2.1} /></span>
        <span className="flex min-w-0 flex-col items-center text-center lg:items-start lg:text-left">
          <span className="d5-display block truncate text-[0.92rem] leading-tight lg:text-[1.25rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{title}</span>
          <span className="d5-data text-[1.3rem] leading-tight lg:text-[2rem]" style={{ color: "var(--a-ink, var(--ink))" }}>
            {count != null ? count : metric != null ? metric : "—"}
          </span>
          {(count != null || metric != null) && <span className="d5-label hidden lg:block">{metricLabel ?? unit ?? "enrolled"}</span>}
        </span>
      </button>
    </Zone>
  );
}
