"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, CalendarRange, ChartSpline, ClipboardCheck, Flame, GraduationCap, LifeBuoy,
  RotateCcw, ShieldAlert, Sigma, TrendingUp, Users,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, useNav } from "@/lib/store";
import {
  fmtNum, fmtPct, SEVERITY_LABEL, SEVERITY_TONE, TAvatar, TBtn, TCard, TChip,
  TDialog, TEmpty, TErr, TGem, TField, TMeter, TSkel, TStat, TScreen, YearPicker, useYears,
} from "./kit";

/* ============================================================
   DM4 ANALYTICS — the interactive performance center.
   Year + grade + class + subject selectors re-scope every
   chart live; the support lists stay the director's alone.
   ============================================================ */

type Analytics = {
  yearId: string;
  filters: { gradeId: string | null; sectionId: string | null; subjectId: string | null };
  grades: { id: string; level: number; name: string }[];
  sections: { id: string; label: string; gradeId: string }[];
  subjects: { id: string; name: string; code: string }[];
  totals: { students: number; teachers: number; grades: number; sections: number; results: number; subjectsTaught: number };
  schoolAvg: number | null;
  gradeComparison: { gradeId: string; level: number; name: string; avg: number | null; students: number; results: number }[];
  gradeSubjectMatrix: { gradeId: string; level: number; subjectId: string; avg: number | null; results: number }[];
  strongest: { gradeId: string; level: number | null; avg: number } | null;
  sectionComparison: { sectionId: string; gradeId: string; gradeLevel: number; label: string; avg: number | null; students: number }[];
  subjectPerf: { subjectId: string; name: string; code: string; color: string; avg: number | null; results: number }[];
  subjectTrend: { month: string; avg: number }[];
  improved: { gradeId: string; level: number; delta: number; now: number; before: number } | null;
  attendanceByGrade: { gradeId: string; level: number; late: number; absent: number; total: number; latePer100: number | null; absentPer100: number | null }[];
  attendanceBySection: { sectionId: string; gradeLevel: number; label: string; late: number; absent: number; total: number; rate: number | null }[];
  conduct: { mix: Record<string, number>; trend: { month: string; count: number }[]; total: number; tiers: { key: string; label: string; weight: number }[] };
  support: { studentId: string; name: string; avatarColor: string | null; sectionLabel: string; avg: number; results: number }[];
  followUp: { studentId: string; name: string; avatarColor: string | null; sectionLabel: string; conduct: number; lateAbsent: number }[];
};

const mon = (m: string): string =>
  `${new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short" })} ${m.slice(2, 4)}`;

const LATE_FILL = "#d97706";
const ABSENT_FILL = "#e11d48";

export function Dm4Analytics() {
  const nav = useNav();
  const years = useYears();
  const [yearId, setYearId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [cell, setCell] = useState<{ grade: string; subject: string; avg: number | null; results: number } | null>(null);

  const activeYear = yearId || years.data?.find((y) => y.isCurrent)?.id || "";
  const filtersOn = !!(gradeId || sectionId || subjectId);

  const q = useQuery<Analytics>({
    queryKey: ["dm4-analytics", activeYear, gradeId, sectionId, subjectId],
    queryFn: () => {
      const p = new URLSearchParams();
      if (activeYear) p.set("yearId", activeYear);
      if (gradeId) p.set("gradeId", gradeId);
      if (sectionId) p.set("sectionId", sectionId);
      if (subjectId) p.set("subjectId", subjectId);
      return api<Analytics>(`/api/dm/analytics?${p.toString()}`);
    },
    staleTime: 15_000,
    placeholderData: (prev) => prev,
  });

  const an = q.data;
  const sectionsOfGrade = an?.sections.filter((s) => !gradeId || s.gradeId === gradeId) ?? [];
  const registerDays = (an?.attendanceByGrade ?? []).reduce((s, g) => s + g.total, 0);

  const gradeChart = useMemo(() => (an?.gradeComparison ?? []).map((g) => ({
    name: `G${g.level}`, full: g.name, avg: g.avg ?? 0, students: g.students, results: g.results, gradeId: g.gradeId,
  })), [an]);
  const trendChart = useMemo(() => (an?.subjectTrend ?? []).map((t) => ({ label: mon(t.month), avg: t.avg })), [an]);
  const attChart = useMemo(() => (an?.attendanceByGrade ?? []).map((g) => ({
    name: `G${g.level}`, late: g.latePer100 ?? 0, absent: g.absentPer100 ?? 0,
  })), [an]);
  const conductChart = useMemo(() => (an?.conduct.trend ?? []).map((t) => ({ label: mon(t.month), count: t.count })), [an]);
  const ladder = useMemo(() => (an?.sectionComparison ?? []).filter((s) => s.avg != null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)), [an]);
  const subs = useMemo(() => (an?.subjectPerf ?? []).filter((s) => s.avg != null), [an]);
  const heatCols = useMemo(() => {
    const rows = an?.gradeSubjectMatrix ?? [];
    const withData = new Set(rows.filter((r) => r.avg != null).map((r) => r.subjectId));
    return (an?.subjects ?? []).filter((s) => withData.has(s.id));
  }, [an]);
  const heatRows = useMemo(() => {
    const rows = an?.gradeSubjectMatrix ?? [];
    const byGrade = new Map<string, { level: number; cells: Map<string, { avg: number | null; results: number }> }>();
    for (const r of rows) {
      const g = byGrade.get(r.gradeId) ?? { level: r.level, cells: new Map<string, { avg: number | null; results: number }>() };
      g.cells.set(r.subjectId, { avg: r.avg, results: r.results });
      byGrade.set(r.gradeId, g);
    }
    return [...byGrade.values()].sort((a, b) => a.level - b.level);
  }, [an]);
  const strongId = an?.strongest?.gradeId ?? null;

  if (q.isError) {
    return (
      <TScreen zone="fuchsia" overline="Director Mode · Insights" title="Analytics" icon={ChartSpline}>
        <TErr msg={(q.error as Error).message} retry={() => q.refetch()} />
      </TScreen>
    );
  }

  return (
    <TScreen zone="fuchsia" overline="Director Mode · Insights" title="Analytics" wide icon={ChartSpline}
      sub={an ? `${fmtNum(an.totals.students)} students · ${fmtNum(an.totals.results)} published results` : undefined}
      pills={
        <>
          {an && <TChip tone="zone" dot>avg {fmtPct(an.schoolAvg)}</TChip>}
          {filtersOn && (
            <TBtn size="sm" variant="ghost" icon={RotateCcw}
              onClick={() => { setGradeId(""); setSectionId(""); setSubjectId(""); }}>Reset</TBtn>
          )}
        </>
      }
    >
      {/* ---------- scope rail: year + grade + class + subject ---------- */}
      <div className="tcard mt-4 p-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 min-w-0">
            <TGem icon={CalendarRange} sm soft />
            <span className="tv-eyebrow">Scope</span>
          </span>
          <div className="w-[160px]">
            <YearPicker years={years.data ?? []} value={activeYear} onChange={setYearId}
              currentYearId={years.data?.find((y) => y.isCurrent)?.id} compact />
          </div>
          {an && (
            <TChip tone="zone">
              {[gradeId ? an.grades.find((g) => g.id === gradeId)?.name : null,
                sectionId ? an.sections.find((s) => s.id === sectionId)?.label : null,
                subjectId ? an.subjects.find((s) => s.id === subjectId)?.name : null,
              ].filter(Boolean).join(" · ") || "whole school"}
            </TChip>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-[190px]">
            <TField label="Grade" type="select" value={gradeId} onChange={(v) => { setGradeId(v); setSectionId(""); }}
              options={[{ value: "", label: "All grades" }, ...(an?.grades ?? []).map((g) => ({ value: g.id, label: g.name }))]} />
          </div>
          <div className="w-[190px]">
            <TField label="Class" type="select" value={sectionId} onChange={setSectionId} disabled={!gradeId}
              options={[{ value: "", label: gradeId ? "All classes" : "Pick a grade" }, ...sectionsOfGrade.map((s) => ({ value: s.id, label: s.label }))]} />
          </div>
          <div className="w-[210px]">
            <TField label="Subject" type="select" value={subjectId} onChange={setSubjectId}
              options={[{ value: "", label: "All subjects" }, ...(an?.subjects ?? []).map((s) => ({ value: s.id, label: s.name }))]} />
          </div>
          {filtersOn && <TChip tone="info" onClick={() => { setGradeId(""); setSectionId(""); setSubjectId(""); }}>clear</TChip>}
        </div>
      </div>

      {/* ---------- stat stones ---------- */}
      <div className="tv-sec">The year in numbers</div>
      <div className="tgrid tgrid--stats">
        {q.isLoading || !an ? Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={86} />) : (
          <>
            <TStat icon={Users} label="Students" value={fmtNum(an.totals.students)} hint={`${an.totals.grades} grades · ${an.totals.sections} classes`} />
            <TStat icon={GraduationCap} label="Teachers" value={fmtNum(an.totals.teachers)} hint="on staff" />
            <TStat icon={ClipboardCheck} label="Register marks" value={fmtNum(registerDays)} hint="this year" />
            <TStat icon={TrendingUp} label="School average" value={fmtPct(an.schoolAvg)} tone="ok" hint={`${fmtNum(an.totals.results)} results · ${fmtNum(an.totals.subjectsTaught)} subjects`} />
            <TStat icon={Flame} label="Strongest grade" value={an.strongest ? `G${an.strongest.level}` : "—"} tone={an.strongest ? "ok" : "mute"} hint={an.strongest ? fmtPct(an.strongest.avg) : "nothing published"} />
            <TStat icon={Sigma} label="Most improved" value={an.improved ? `G${an.improved.level}` : "—"} tone={an.improved ? "info" : "mute"} hint={an.improved ? `${an.improved.delta > 0 ? "+" : ""}${fmtNum(an.improved.delta)}% vs last year` : "no comparable year"} />
          </>
        )}
      </div>

      {/* ---------- charts ---------- */}
      <div className="tv-sec">Performance</div>
      <div className="tgrid tgrid--2">
        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Grade comparison</p>
            {an?.improved && <TChip tone="ok">G{an.improved.level} {an.improved.delta > 0 ? "+" : ""}{fmtNum(an.improved.delta)}%</TChip>}
          </div>
          {gradeChart.length === 0 ? (
            <TEmpty icon={ChartSpline} cap="No published results" sub="Averages appear once teachers publish assessments." />
          ) : (
            <div className="h-[210px] -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gradeChart} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--tv-edge)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700, fill: "var(--tv-ink-2)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip cursor={{ fill: "var(--z-soft)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof gradeChart)[0];
                      return (
                        <div className="tv-tip">
                          <p className="font-[700] text-[12px]">{d.full}</p>
                          <p className="tv-num">{fmtPct(d.avg || null)}</p>
                          <p className="opacity-70">{d.students} students · {d.results} results</p>
                        </div>
                      );
                    }} />
                  <Bar dataKey="avg" radius={[8, 8, 3, 3]} maxBarSize={46} className="cursor-pointer"
                    onClick={(d: unknown) => {
                      const row = d as { payload?: { gradeId?: string } };
                      if (row?.payload?.gradeId) { setGradeId(row.payload.gradeId); setSectionId(""); }
                    }}
                    label={{ position: "top", fontSize: 10.5, fontWeight: 800, fontFamily: "var(--font-sora), monospace", fill: "var(--tv-ink-2)", formatter: (v: number) => `${Math.round(v)}%` }}>
                    {gradeChart.map((g) => (
                      <Cell key={g.gradeId} fill={g.gradeId === strongId ? "var(--z)" : "color-mix(in srgb, var(--z) 42%, var(--tv-well))"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-1 text-[10.5px] font-[600] text-[var(--tv-ink-3)]">Tap a bar to scope every chart to that grade.</p>
        </TCard>

        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Monthly performance</p>
            <TChip tone="mute">school-wide</TChip>
          </div>
          {trendChart.length === 0 ? (
            <TEmpty icon={Activity} cap="No months yet" sub="Averages fill in as teachers publish." />
          ) : (
            <div className="h-[210px] -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendChart} margin={{ top: 14, right: 10, bottom: 0, left: -18 }}>
                  <defs>
                    <linearGradient id="dm4aArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--z)" stopOpacity={0.42} />
                      <stop offset="100%" stopColor="var(--z)" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--tv-edge)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fontWeight: 600, fill: "var(--tv-ink-3)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--tv-ink-3)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ stroke: "var(--z)", strokeDasharray: "3 4" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof trendChart)[0];
                      return (
                        <div className="tv-tip">
                          <p className="font-[700] text-[12px]">{d.label}</p>
                          <p className="tv-num">{fmtPct(d.avg)}</p>
                        </div>
                      );
                    }} />
                  <Area type="monotone" dataKey="avg" stroke="var(--z)" strokeWidth={3} fill="url(#dm4aArea)"
                    dot={{ r: 4, fill: "var(--z)", strokeWidth: 0 }} activeDot={{ r: 5, fill: "var(--z)", stroke: "#fff", strokeWidth: 2 }}
                    label={{ position: "top", fontSize: 10, fontWeight: 800, fontFamily: "var(--font-sora), monospace", fill: "var(--tv-ink-2)", formatter: (v: number) => `${Math.round(v)}%` }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </TCard>

        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Subject ranking</p>
            <TChip tone="mute">{subs.length} with data</TChip>
          </div>
          {subs.length === 0 ? (
            <TEmpty icon={Sigma} cap="Nothing published yet" sub="Subject averages appear after the first publish." />
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto tv-scroll pr-1">
              {subs.map((s) => (
                <button key={s.subjectId} type="button" className="trow" onClick={() => setSubjectId(s.subjectId)}
                  title={`Scope to ${s.name}`}>
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: s.color }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-[700]">{s.name}</span>
                  <span className="flex-1 max-w-[170px] min-w-[56px]" style={{ "--z": s.color, "--z-2": s.color } as CSSProperties}>
                    <TMeter value={s.avg ?? 0} label={`${s.name} average`} />
                  </span>
                  <span className="tv-num w-[48px] shrink-0 text-right text-[12.5px]">{fmtPct(s.avg)}</span>
                  <span className="tv-num hidden sm:block w-[56px] text-right text-[10px] text-[var(--tv-ink-3)]">{s.results} res</span>
                </button>
              ))}
            </div>
          )}
        </TCard>

        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Class ladder</p>
            <TChip tone="mute">{ladder.length} ranked</TChip>
          </div>
          {ladder.length === 0 ? (
            <TEmpty icon={Sigma} cap="No class averages yet" sub="The ladder fills as results publish." />
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto tv-scroll pr-1">
              {ladder.map((s, i) => (
                <button key={s.sectionId} type="button" className="trow" onClick={() => { setGradeId(s.gradeId); setSectionId(s.sectionId); }}
                  title={`Scope to ${s.label}`}>
                  <span className="tv-num w-5 text-center text-[11px] text-[var(--tv-ink-3)]">{i + 1}</span>
                  <span className="tv-num w-[76px] shrink-0 text-[12px]">{s.label.replace("Grade ", "")}</span>
                  <span className="flex-1 min-w-[56px]"><TMeter value={s.avg ?? 0} label={`${s.label} average`} /></span>
                  <span className="tv-num w-[48px] shrink-0 text-right text-[12.5px]">{fmtPct(s.avg)}</span>
                  <span className="tv-num hidden sm:block w-[52px] text-right text-[10px] text-[var(--tv-ink-3)]">{s.students} st</span>
                </button>
              ))}
            </div>
          )}
        </TCard>
      </div>

      {/* ---------- attendance + conduct ---------- */}
      <div className="tv-sec">Attendance & conduct</div>
      <div className="tgrid tgrid--2">
        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Late & absent by grade</p>
            <TChip tone="mute">per 100 marks</TChip>
          </div>
          {attChart.length === 0 ? (
            <TEmpty icon={ClipboardCheck} cap="No register data" sub="Homeroom teachers take the daily register." />
          ) : (
            <>
              <div className="h-[190px] -mx-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attChart} margin={{ top: 16, right: 8, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 6" stroke="var(--tv-edge)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700, fill: "var(--tv-ink-2)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--tv-ink-3)" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "var(--z-soft)" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload as (typeof attChart)[0];
                        return (
                          <div className="tv-tip">
                            <p className="font-[700] text-[12px]">{d.name}</p>
                            <p className="tv-num text-amber-600 dark:text-amber-400">{d.late} late / 100</p>
                            <p className="tv-num text-rose-600 dark:text-rose-400">{d.absent} absent / 100</p>
                          </div>
                        );
                      }} />
                    <Bar dataKey="late" stackId="a" fill={LATE_FILL} radius={[6, 6, 0, 0]} maxBarSize={34}
                      label={{ position: "top", fontSize: 10, fontWeight: 800, fontFamily: "var(--font-sora), monospace", fill: "var(--tv-ink-2)", formatter: (v: number) => (v > 0 ? v : "") }} />
                    <Bar dataKey="absent" stackId="a" fill={ABSENT_FILL} radius={[6, 6, 0, 0]} maxBarSize={34} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 flex gap-1.5">
                <TChip tone="warn" dot>late</TChip>
                <TChip tone="fix" dot>absent</TChip>
              </div>
            </>
          )}
        </TCard>

        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Conduct trend</p>
            <TChip tone={an && an.conduct.total > 0 ? "warn" : "ok"}>{fmtNum(an?.conduct.total ?? 0)} active ticks</TChip>
          </div>
          {conductChart.length === 0 ? (
            <TEmpty icon={ShieldAlert} cap="No conduct records" sub="A calm year so far." />
          ) : (
            <div className="h-[190px] -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={conductChart} margin={{ top: 14, right: 10, bottom: 0, left: -26 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--tv-edge)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fontWeight: 600, fill: "var(--tv-ink-3)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--tv-ink-3)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ stroke: "var(--z)", strokeDasharray: "3 4" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof conductChart)[0];
                      return (
                        <div className="tv-tip">
                          <p className="font-[700] text-[12px]">{d.label}</p>
                          <p className="tv-num">{d.count} incidents</p>
                        </div>
                      );
                    }} />
                  <Line type="monotone" dataKey="count" stroke="var(--z)" strokeWidth={3}
                    dot={{ r: 3.5, fill: "var(--z)", strokeWidth: 0 }} activeDot={{ r: 5, fill: "var(--z)", stroke: "#fff", strokeWidth: 2 }}
                    label={{ position: "top", fontSize: 10, fontWeight: 800, fontFamily: "var(--font-sora), monospace", fill: "var(--tv-ink-2)" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {an && Object.values(an.conduct.mix).some((n) => n > 0) && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {Object.entries(an.conduct.mix).filter(([, n]) => n > 0).map(([k, n]) => (
                <TChip key={k} tone={SEVERITY_TONE[k] ?? "info"}>{SEVERITY_LABEL[k] ?? k} · {n}</TChip>
              ))}
            </div>
          )}
        </TCard>
      </div>

      {/* ---------- heat matrix ---------- */}
      <div className="tv-sec">Grade × subject heat</div>
      <TCard className="p-4">
        {heatCols.length === 0 ? (
          <TEmpty icon={ChartSpline} cap="No matrix yet" sub="Cells light up as results publish per grade and subject." />
        ) : (
          <>
            <div className="overflow-x-auto tv-scroll pb-1">
              <div className="grid gap-1.5"
                style={{ gridTemplateColumns: `44px repeat(${heatCols.length}, minmax(58px, 1fr))`, minWidth: 44 + heatCols.length * 64 }}>
                <span />
                {heatCols.map((s) => (
                  <span key={s.id} className="text-center text-[10px] font-[700] text-[var(--tv-ink-3)] truncate" title={s.name}>{s.code}</span>
                ))}
                {heatRows.map((g) => (
                  <div key={`r${g.level}`} className="contents">
                    <span className="tv-num self-center text-[11px] text-[var(--tv-ink-2)]" title={`Grade ${g.level}`}>G{g.level}</span>
                    {heatCols.map((s) => {
                      const c = g.cells.get(s.id) ?? null;
                      const v = c?.avg ?? null;
                      return (
                        <button key={`${g.level}:${s.id}`} type="button" className="theat theat--btn"
                          data-v={v == null ? undefined : v < 50 ? 1 : v < 65 ? 2 : v < 80 ? 3 : 4}
                          onClick={() => setCell({ grade: `Grade ${g.level}`, subject: s.name, avg: v, results: c?.results ?? 0 })}
                          aria-label={`Grade ${g.level} ${s.name}: ${v == null ? "no data" : fmtPct(v)}`}>
                          {v == null ? "·" : Math.round(v)}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-[700] text-[var(--tv-ink-3)]">cool</span>
              {[1, 2, 3, 4].map((v) => <span key={v} className="theat !min-h-[18px] !w-9 !text-[9px]" data-v={v}>{v}</span>)}
              <span className="text-[10px] font-[700] text-[var(--tv-ink-3)]">hot · tap a cell for detail</span>
            </div>
          </>
        )}
      </TCard>

      {/* ---------- private support lists ---------- */}
      <div className="tv-sec">Private lists — for the director's eyes</div>
      <div className="tgrid tgrid--2">
        <TCard className="p-4">
          <div className="flex items-center gap-2 mb-1">
            <TGem icon={LifeBuoy} sm soft />
            <p className="font-[800] font-bricolage text-[14px]">Academic support</p>
            <span className="flex-1" />
            <TChip tone="mute">{(an?.support ?? []).length}</TChip>
          </div>
          <p className="tv-sub mb-2">Below 50% across 3+ published results — support, never shaming.</p>
          {(an?.support ?? []).length === 0 ? (
            <TEmpty icon={LifeBuoy} cap="No one qualifies" sub="Objective rule: average below 50% on 3+ results." />
          ) : (
            <div className="flex flex-col gap-1.5 max-h-80 overflow-y-auto tv-scroll pr-1">
              {(an?.support ?? []).map((s) => (
                <button key={s.studentId} type="button" className="trow"
                  onClick={() => nav.navigate("dm-student", { studentId: s.studentId, yearId: activeYear })}>
                  <TAvatar name={s.name} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-[700]">{s.name}</span>
                    <span className="block truncate text-[10.5px] text-[var(--tv-ink-3)]">{s.sectionLabel} · {s.results} results</span>
                  </span>
                  <span className="tv-num text-[13px] text-rose-600 dark:text-rose-400">{fmtPct(s.avg)}</span>
                </button>
              ))}
            </div>
          )}
        </TCard>

        <TCard className="p-4">
          <div className="flex items-center gap-2 mb-1">
            <TGem icon={ShieldAlert} sm soft />
            <p className="font-[800] font-bricolage text-[14px]">Follow-up</p>
            <span className="flex-1" />
            <TChip tone="mute">{(an?.followUp ?? []).length}</TChip>
          </div>
          <p className="tv-sub mb-2">2+ conduct ticks or 5+ lates & absences — a quiet check-in.</p>
          {(an?.followUp ?? []).length === 0 ? (
            <TEmpty icon={ShieldAlert} cap="No one qualifies" sub="Objective rule: 2+ ticks or 5+ late/absent days." />
          ) : (
            <div className="flex flex-col gap-1.5 max-h-80 overflow-y-auto tv-scroll pr-1">
              {(an?.followUp ?? []).map((s) => (
                <button key={s.studentId} type="button" className="trow"
                  onClick={() => nav.navigate("dm-student", { studentId: s.studentId, yearId: activeYear })}>
                  <TAvatar name={s.name} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-[700]">{s.name}</span>
                    <span className="block truncate text-[10.5px] text-[var(--tv-ink-3)]">{s.sectionLabel}</span>
                  </span>
                  {s.conduct > 0 && <TChip tone="fix">{s.conduct} ticks</TChip>}
                  {s.lateAbsent > 0 && <TChip tone="warn">{s.lateAbsent} late/abs</TChip>}
                </button>
              ))}
            </div>
          )}
        </TCard>
      </div>

      {/* ---------- heat drill dialog ---------- */}
      <TDialog open={!!cell} onOpenChange={(v) => !v && setCell(null)} icon={Sigma} zone="fuchsia"
        title={cell ? `${cell.grade} · ${cell.subject}` : ""} sub="heat cell">
        {cell && (
          <div className="tgrid tgrid--stats !grid-cols-2">
            <TStat label="Average" value={cell.avg != null ? fmtPct(cell.avg) : "—"} tone={cell.avg != null && cell.avg < 50 ? "fix" : "ok"} />
            <TStat label="Published results" value={cell.results} />
          </div>
        )}
      </TDialog>
    </TScreen>
  );
}
