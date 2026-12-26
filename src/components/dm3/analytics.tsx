"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, ChartSpline, ClipboardCheck, Flame, GraduationCap, LifeBuoy, ShieldAlert,
  Sigma, TrendingUp, Users,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, useNav } from "@/lib/store";
import {
  PAvatar, PCard, PChip, PEmpty, PScreen, PSecHead, PSkeleton, PStat,
  YearPicker, fmtNum, fmtPct,
} from "./kit";

/* ============================================================
   SCHOOL ANALYTICS — the interactive performance center.
   Totals, comparisons, trends, support lists. Click a
   metric → the students behind it. Objective criteria only.
   ============================================================ */

type Analytics = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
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

const SEV_COLORS: Record<string, string> = { MINOR: "#d97706", MODERATE: "#ea580c", MAJOR: "#e11d48", SEVERE: "#9f1239" };

export function Dm3Analytics() {
  const nav = useNav();
  const [yearId, setYearId] = React.useState("");
  const [gradeId, setGradeId] = React.useState("");
  const [sectionId, setSectionId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");

  const { data: an, isLoading, refetch } = useQuery<Analytics>({
    queryKey: ["dm-analytics", yearId, gradeId, sectionId, subjectId],
    queryFn: () => {
      const p = new URLSearchParams();
      if (yearId) p.set("yearId", yearId);
      if (gradeId) p.set("gradeId", gradeId);
      if (sectionId) p.set("sectionId", sectionId);
      if (subjectId) p.set("subjectId", subjectId);
      return api<Analytics>(`/api/dm/analytics?${p}`);
    },
    staleTime: 15_000,
  });

  const activeYear = yearId || an?.yearId || "";
  const sectionsOfGrade = an?.sections.filter((s) => !gradeId || s.gradeId === gradeId) ?? [];

  const gradeChart = (an?.gradeComparison ?? []).map((g) => ({ name: `G${g.level}`, avg: g.avg ?? 0, students: g.students }));
  const trendChart = (an?.subjectTrend ?? []).map((t) => ({ name: t.month.slice(5), avg: t.avg }));
  const attChart = (an?.attendanceByGrade ?? []).map((g) => ({
    name: `G${g.level}`,
    late: g.latePer100 ?? 0,
    absent: g.absentPer100 ?? 0,
  }));
  const conductChart = (an?.conduct.trend ?? []).map((t) => ({ name: t.month.slice(5), count: t.count }));
  const conductMix = Object.entries(an?.conduct.mix ?? {}).map(([k, v]) => ({ name: k[0] + k.slice(1).toLowerCase(), value: v, key: k }));

  return (
    <PScreen
      zone="fuchsia"
      overline="Director · Insights"
      title="School Analytics"
      icon={ChartSpline}
      pills={
        <>
          <YearPicker yearId={activeYear} onChange={(id) => { setYearId(id); }} zone="fuchsia" />
          {(gradeId || sectionId || subjectId) && (
            <PChip tone="info" onClick={() => { setGradeId(""); setSectionId(""); setSubjectId(""); }}>Clear filters</PChip>
          )}
        </>
      }
    >
      {/* ---------- filters ---------- */}
      <section className="flex flex-wrap items-center gap-2 pv-rise">
        <select className="pf !min-h-[38px] !w-[150px]" value={gradeId} onChange={(e) => { setGradeId(e.target.value); setSectionId(""); }} aria-label="Filter by grade">
          <option value="">All grades</option>
          {(an?.grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <select className="pf !min-h-[38px] !w-[150px]" value={sectionId} onChange={(e) => setSectionId(e.target.value)} disabled={!gradeId} aria-label="Filter by section">
          <option value="">All sections</option>
          {sectionsOfGrade.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <select className="pf !min-h-[38px] !w-[160px]" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Filter by subject">
          <option value="">All subjects</option>
          {(an?.subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </section>

      {/* ---------- totals rail ---------- */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pv-rise-2">
        {isLoading || !an ? Array.from({ length: 6 }).map((_, i) => <PSkeleton key={i} h={96} className="rounded-[22px]" />) : (
          <>
            <PStat icon={Users} value={fmtNum(an.totals.students)} label="Students" />
            <PStat icon={GraduationCap} value={fmtNum(an.totals.teachers)} label="Teachers" />
            <PStat icon={ChartSpline} value={an.schoolAvg != null ? fmtPct(an.schoolAvg) : "—"} label="Average" sub={`${fmtNum(an.totals.results)} results`} />
            <PStat icon={Sigma} value={fmtNum(an.totals.subjectsTaught)} label="Subjects" />
            <PStat icon={ClipboardCheck} value={fmtNum(an.attendanceByGrade.reduce((s, g) => s + g.total, 0))} label="Register days" />
            <PStat icon={Flame} value={fmtNum(an.conduct.total)} label="Conduct ticks" />
          </>
        )}
      </section>

      {/* ---------- grade comparison + trend ---------- */}
      <section className="grid gap-3 lg:grid-cols-2 pv-rise-3">
        <PCard>
          <PSecHead
            icon={TrendingUp}
            title="Grade comparison"
            hint={an?.strongest ? `strongest · G${an.strongest.level} · ${fmtPct(an.strongest.avg)}` : "published averages"}
            right={an?.improved ? <PChip tone="ok">▲ G{an.improved.level} +{an.improved.delta}%</PChip> : undefined}
          />
          <div className="h-[190px]">
            {gradeChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gradeChart} margin={{ top: 8, right: 4, left: -22, bottom: 0 }} barCategoryGap="28%">
                  <CartesianGrid strokeDasharray="3 7" vertical={false} stroke="color-mix(in srgb, var(--z) 17%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "color-mix(in srgb, var(--z) 8%, transparent)", radius: 8 }} wrapperClassName="pc-tip" formatter={(v: number, n: string) => [n === "avg" ? `${v}%` : v, n === "avg" ? "Average" : n]} />
                  <Bar dataKey="avg" radius={[7, 7, 3, 3]} maxBarSize={44} fill="var(--z)" stroke="color-mix(in srgb, var(--z-deep) 55%, transparent)" />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="h-full grid place-items-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>No published results</div>}
          </div>
        </PCard>

        <PCard>
          <PSecHead icon={Activity} title="Monthly performance" hint="school-wide average per month" />
          <div className="h-[190px]">
            {trendChart.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendChart} margin={{ top: 8, right: 6, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pvArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--z)" stopOpacity={0.42} />
                      <stop offset="100%" stopColor="var(--z)" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 7" vertical={false} stroke="color-mix(in srgb, var(--z) 17%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip wrapperClassName="pc-tip" formatter={(v: number) => [`${v}%`, "Average"]} />
                  <Area type="monotone" dataKey="avg" stroke="var(--z)" strokeWidth={2.7} fill="url(#pvArea)" dot={{ r: 2.4, fill: "var(--z)", strokeWidth: 0 }} activeDot={{ r: 4.5 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="h-full grid place-items-center px-6 text-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>Averages fill in as teachers publish each month</div>}
          </div>
        </PCard>
      </section>

      {/* ---------- section ladder ---------- */}
      <PCard className="pv-rise-3">
        <PSecHead icon={Sigma} title="Section ladder" hint="strongest classes first — click a row to open the class" />
        {(() => {
          const secs = (an?.sectionComparison ?? []).filter((s) => s.avg != null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
          if (!secs.length) return <PEmpty icon={Sigma} title="Nothing published yet" />;
          return (
            <div className="space-y-1">
              {secs.map((s, i) => (
                <button key={s.sectionId} className="prow w-full" onClick={() => { setGradeId(s.gradeId); setSectionId(s.sectionId); }} type="button" title={`Filter analytics to ${s.label}`}>
                  <span className="pv-num w-6 text-center text-[11px] font-bold" style={{ color: "var(--ink-3)" }}>{i + 1}</span>
                  <span className="pv-num w-[72px] shrink-0 text-left text-[12px] font-bold">{s.label.replace("Grade ", "")}</span>
                  <div className="pmeter min-w-0 flex-1"><span style={{ width: `${Math.min(100, s.avg ?? 0)}%` }} /></div>
                  <span className="pv-num w-[48px] shrink-0 text-right text-[12.5px] font-bold">{fmtPct(s.avg)}</span>
                  <span className="pv-num hidden sm:block w-[52px] text-right text-[10px]" style={{ color: "var(--ink-3)" }}>{s.students}</span>
                </button>
              ))}
            </div>
          );
        })()}
      </PCard>

      {/* ---------- attendance + conduct ---------- */}
      <section className="grid gap-3 lg:grid-cols-2 pv-rise-3">
        <PCard>
          <PSecHead icon={ClipboardCheck} title="Late & absent by grade" hint="per 100 register days" />
          <div className="h-[190px]">
            {attChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={attChart} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barCategoryGap="24%">
                  <CartesianGrid strokeDasharray="3 7" vertical={false} stroke="color-mix(in srgb, var(--z) 17%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "color-mix(in srgb, var(--z) 8%, transparent)", radius: 8 }} wrapperClassName="pc-tip" />
                  <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700 }} iconSize={8} />
                  <Bar dataKey="late" name="Late" stackId="a" fill="#d97706" radius={[4, 4, 0, 0]} maxBarSize={34} />
                  <Bar dataKey="absent" name="Absent" stackId="a" fill="#e11d48" radius={[4, 4, 0, 0]} maxBarSize={34} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="h-full grid place-items-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>No register data</div>}
          </div>
        </PCard>

        <PCard>
          <PSecHead icon={Flame} title="Conduct trend" hint={`${fmtNum(an?.conduct.total ?? 0)} active ticks · by month`} />
          <div className="h-[190px]">
            {conductChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={conductChart} margin={{ top: 8, right: 6, left: -26, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 7" vertical={false} stroke="color-mix(in srgb, var(--z) 17%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip wrapperClassName="pc-tip" formatter={(v: number) => [v, "Incidents"]} />
                  <Line type="monotone" dataKey="count" stroke="var(--z)" strokeWidth={2.7} dot={{ r: 2.6, fill: "var(--z)", strokeWidth: 0 }} activeDot={{ r: 4.5 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : <div className="h-full grid place-items-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>No conduct records</div>}
          </div>
          {conductMix.some((m) => m.value > 0) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {conductMix.filter((m) => m.value > 0).map((m) => (
                <span key={m.key} className="pp" style={{ background: `color-mix(in srgb, ${SEV_COLORS[m.key]} 12%, transparent)`, color: SEV_COLORS[m.key], boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${SEV_COLORS[m.key]} 28%, transparent)` }}>
                  {m.name} · {m.value}
                </span>
              ))}
            </div>
          )}
        </PCard>
      </section>

      {/* ---------- private support lists (director-only) ---------- */}
      <section className="grid gap-3 lg:grid-cols-2 pv-rise-3">
        <PCard tint>
          <PSecHead icon={LifeBuoy} title="Academic support" hint="below 50% across 3+ published results — private" />
          {(an?.support ?? []).length === 0 ? (
            <PEmpty icon={LifeBuoy} title="No one qualifies" hint="Objective rule: average below 50% on 3+ results." />
          ) : (
            <div className="pv-scroll max-h-[300px] overflow-y-auto pr-1 space-y-0.5">
              {(an?.support ?? []).map((s) => (
                <button key={s.studentId} className="prow w-full" onClick={() => nav.navigate("dm-student", { studentId: s.studentId, yearId: activeYear })} type="button">
                  <PAvatar name={s.name} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold">{s.name}</span>
                    <span className="pv-num block text-[10px]" style={{ color: "var(--ink-3)" }}>{s.sectionLabel} · {s.results} results</span>
                  </span>
                  <span className="pv-num text-[13px] font-bold" style={{ color: "#dc2626" }}>{fmtPct(s.avg)}</span>
                </button>
              ))}
            </div>
          )}
        </PCard>

        <PCard tint>
          <PSecHead icon={ShieldAlert} title="Conduct & attendance follow-up" hint="2+ conduct ticks or 5+ lates/absences — private" />
          {(an?.followUp ?? []).length === 0 ? (
            <PEmpty icon={ShieldAlert} title="No one qualifies" hint="Objective rule: 2+ ticks or 5+ late/absent days." />
          ) : (
            <div className="pv-scroll max-h-[300px] overflow-y-auto pr-1 space-y-0.5">
              {(an?.followUp ?? []).map((s) => (
                <button key={s.studentId} className="prow w-full" onClick={() => nav.navigate("dm-student", { studentId: s.studentId, yearId: activeYear })} type="button">
                  <PAvatar name={s.name} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold">{s.name}</span>
                    <span className="pv-num block text-[10px]" style={{ color: "var(--ink-3)" }}>{s.sectionLabel}</span>
                  </span>
                  {s.conduct > 0 && <PChip tone="fix">{s.conduct} ticks</PChip>}
                  {s.lateAbsent > 0 && <PChip tone="warn">{s.lateAbsent} late/abs</PChip>}
                </button>
              ))}
            </div>
          )}
        </PCard>
      </section>

      {/* ---------- subject ranking ---------- */}
      <PCard className="pv-rise-3">
        <PSecHead icon={Sigma} title="Subject ranking" hint="published averages across the filter" />
        {(() => {
          const subs = (an?.subjectPerf ?? []).filter((s) => s.avg != null);
          if (!subs.length) return <PEmpty icon={Sigma} title="Nothing published yet" />;
          return (
            <div className="space-y-1">
              {subs.map((s) => (
                <button key={s.subjectId} className="prow w-full" onClick={() => setSubjectId(s.subjectId)} type="button" title={`Filter to ${s.name}`}>
                  <span className="pgem pgem--sm shrink-0" style={{ ["--z" as string]: s.color, ["--z-hi" as string]: s.color, ["--z-deep" as string]: s.color }} />
                  <span className="min-w-0 flex-1 truncate text-left text-[12.5px] font-bold">{s.name}</span>
                  <div className="pmeter min-w-0 flex-1 max-w-[180px]"><span style={{ width: `${Math.min(100, s.avg ?? 0)}%`, ["--z" as string]: s.color }} /></div>
                  <span className="pv-num w-[48px] shrink-0 text-right text-[12.5px] font-bold">{fmtPct(s.avg)}</span>
                  <span className="pv-num hidden sm:block w-[52px] text-right text-[10px]" style={{ color: "var(--ink-3)" }}>{s.results} res</span>
                </button>
              ))}
            </div>
          );
        })()}
      </PCard>
    </PScreen>
  );
}
