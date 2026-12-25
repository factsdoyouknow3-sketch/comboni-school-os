"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, ArrowUpRight, GraduationCap, HandHeart, LineChart as LineIcon, School, ShieldAlert, Sigma, TrendingUp, Users,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, useNav } from "@/lib/store";
import {
  DmCard, DmPill, DmScreen, DmSectionHead, DmSkeleton, DmStat, DmTabs, fmtNum, fmtPct,
} from "./dm-kit";
import { DmYearPicker } from "./dm-year-picker";
import { DmAvatar } from "./dm-kit";
import { cn } from "@/lib/utils";

/* ============================================================
   DM ANALYTICS — the school's performance center.
   Four selectors (year · grade · section · subject) refilter
   every number live. Charts drill into underlying records.
   Academic achievement and conduct stay separate — never a
   public shaming board.
   ============================================================ */

type Analytics = {
  years: { id: string; name: string; isCurrent: boolean }[];
  filters: { gradeId: string | null; sectionId: string | null; subjectId: string | null };
  grades: { id: string; level: number; name: string }[];
  sections: { id: string; label: string; gradeId: string }[];
  subjects: { id: string; name: string; code: string }[];
  totals: { students: number; teachers: number; grades: number; sections: number; results: number; subjectsTaught: number };
  schoolAvg: number | null;
  gradeComparison: { gradeId: string; level: number; name: string; avg: number | null; students: number; results: number }[];
  strongest: { gradeId: string; level: number | null; avg: number } | null;
  sectionComparison: { sectionId: string; gradeLevel: number; label: string; avg: number | null; students: number }[];
  subjectPerf: { subjectId: string; name: string; code: string; color: string; avg: number | null; results: number }[];
  subjectTrend: { month: string; avg: number }[];
  improved: { gradeId: string; level: number; delta: number; now: number; before: number } | null;
  attendanceByGrade: { gradeId: string; level: number; late: number; absent: number; total: number; latePer100: number | null; absentPer100: number | null }[];
  attendanceBySection: { sectionId: string; gradeLevel: number; label: string; late: number; absent: number; total: number; rate: number | null }[];
  conduct: { mix: Record<string, number>; trend: { month: string; count: number }[]; total: number; tiers: { key: string; label: string; weight: number }[] };
  support: { studentId: string; name: string; avatarColor: string | null; sectionLabel: string; avg: number; results: number }[];
  followUp: { studentId: string; name: string; avatarColor: string | null; sectionLabel: string; conduct: number; lateAbsent: number }[];
};

const SEV_COLORS: Record<string, string> = { MINOR: "#c68a21", MODERATE: "#e0741f", MAJOR: "#e2574c", SEVERE: "#a32a5c" };

export function DmAnalytics() {
  const nav = useNav();
  const [yearId, setYearId] = React.useState("");
  const [gradeId, setGradeId] = React.useState("");
  const [sectionId, setSectionId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [tab, setTab] = React.useState<string>("overview");

  /* years come from a light query so the main fetch can depend on the year */
  const { data: yearsData } = useQuery<{ years: { id: string; name: string; isCurrent: boolean }[] }>({
    queryKey: ["dm-years-quick"],
    queryFn: () => api("/api/dm/years"),
    staleTime: 60_000,
  });
  const activeYear = yearId || yearsData?.years.find((y) => y.isCurrent)?.id || yearsData?.years[0]?.id || "";

  const { data, isLoading } = useQuery<Analytics>({
    queryKey: ["dm-analytics", activeYear, gradeId, sectionId, subjectId],
    queryFn: () => {
      const p = new URLSearchParams();
      if (activeYear) p.set("yearId", activeYear);
      if (gradeId) p.set("gradeId", gradeId);
      if (sectionId) p.set("sectionId", sectionId);
      if (subjectId) p.set("subjectId", subjectId);
      return api<Analytics>(`/api/dm/analytics?${p}`);
    },
    staleTime: 15_000,
  });

  const gradeOptions = data?.grades ?? [];
  const sectionOptions = (data?.sections ?? []).filter((s) => !gradeId || s.gradeId === gradeId);
  const subjectOptions = data?.subjects ?? [];

  const monthLabel = (m: string) => {
    const [y, mo] = m.split("-");
    return new Date(Number(y), Number(mo) - 1).toLocaleDateString("en-GB", { month: "short" });
  };

  return (
    <DmScreen
      zone="berry"
      overline="Insights · Analytics"
      title="School Analytics"
      icon={Activity}
      wide
      pills={
        <>
          <DmYearPicker years={yearsData?.years ?? []} value={activeYear} onChange={(y) => { setYearId(y); setGradeId(""); setSectionId(""); }} />
          {data?.schoolAvg != null && <DmPill tone="ok" dot>avg {fmtPct(data.schoolAvg)}</DmPill>}
        </>
      }
    >
      {/* ---------- filter rail ---------- */}
      <section className="dmg flex flex-wrap items-center gap-2 p-2.5 dmv-rise" aria-label="Filters">
        <select className="dmf !min-h-[34px] !py-1 max-w-[150px] !text-[11.5px]" value={gradeId} onChange={(e) => { setGradeId(e.target.value); setSectionId(""); }} aria-label="Filter by grade">
          <option value="">All grades</option>
          {gradeOptions.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <select className="dmf !min-h-[34px] !py-1 max-w-[150px] !text-[11.5px]" value={sectionId} onChange={(e) => setSectionId(e.target.value)} disabled={!gradeOptions.length} aria-label="Filter by section">
          <option value="">All sections</option>
          {sectionOptions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <select className="dmf !min-h-[34px] !py-1 max-w-[170px] !text-[11.5px]" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Filter by subject">
          <option value="">All subjects</option>
          {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {(gradeId || sectionId || subjectId) && (
          <button className="dmp dmp--mute cursor-pointer dmv-press" onClick={() => { setGradeId(""); setSectionId(""); setSubjectId(""); }} type="button">clear</button>
        )}
        <span className="min-w-0 flex-1" />
        <DmPill tone="mute">{fmtNum(data?.totals.results ?? 0)} results in view</DmPill>
      </section>

      {/* ---------- totals ---------- */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 dmv-rise-2" aria-label="Totals">
        <DmStat icon={Users} value={fmtNum(data?.totals.students ?? 0)} label="Students" onClick={() => nav.navigate("dm-students")} />
        <DmStat icon={GraduationCap} value={fmtNum(data?.totals.teachers ?? 0)} label="Teachers" onClick={() => nav.navigate("dm-teachers")} />
        <DmStat icon={School} value={`${data?.totals.grades ?? 0}·${data?.totals.sections ?? 0}`} label="Grades·Sections" />
        <DmStat icon={Sigma} value={fmtNum(data?.totals.results ?? 0)} label="Results" />
        <DmStat icon={TrendingUp} value={data?.schoolAvg != null ? fmtPct(data.schoolAvg) : "—"} label="Average" />
        <DmStat icon={ShieldAlert} value={fmtNum(data?.conduct.total ?? 0)} label="Conduct ticks" onClick={() => setTab("conduct")} />
      </section>

      <DmTabs
        tabs={[
          { key: "overview", label: "Overview", icon: TrendingUp },
          { key: "attendance", label: "Attendance", icon: Activity },
          { key: "conduct", label: "Conduct", icon: ShieldAlert },
          { key: "care", label: "Care lists", icon: HandHeart },
        ]}
        value={tab}
        onChange={setTab}
        className="dmv-rise-2"
      />

      {isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <DmSkeleton key={i} h={200} />)}</div>}

      {/* ============ OVERVIEW ============ */}
      {tab === "overview" && data && (
        <section className="grid gap-3 dmv-rise-2 lg:grid-cols-2">
          <DmCard>
            <DmSectionHead icon={TrendingUp} title="Grade comparison" hint={data.strongest ? `strongest: Grade ${data.strongest.level}` : "published results"} />
            <div className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.gradeComparison.map((g) => ({ name: `G${g.level}`, avg: g.avg ?? 0, students: g.students }))} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 16%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--dmc-ink2)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "var(--dmc-ink3)" }} axisLine={false} tickLine={false} />
                  <Tooltip wrapperClassName="dmv-chart-tip" cursor={{ fill: "color-mix(in srgb, var(--z) 8%, transparent)" }} formatter={(v: number) => [`${v}%`, "average"]} />
                  <Bar dataKey="avg" radius={[9, 9, 3, 3]} maxBarSize={54}>
                    {data.gradeComparison.map((g) => (
                      <Cell key={g.gradeId} fill={g.avg != null && g.avg === Math.max(...data.gradeComparison.filter((x) => x.avg != null).map((x) => x.avg as number)) ? "var(--z)" : "color-mix(in srgb, var(--z) 55%, transparent)"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            {data.improved && (
              <div className="mt-1 flex items-center gap-2 rounded-[14px] px-3 py-2" style={{ background: "color-mix(in srgb, var(--z) 8%, transparent)" }}>
                <ArrowUpRight className="h-4 w-4 text-[color:var(--z)]" strokeWidth={2.4} />
                <p className="min-w-0 flex-1 text-[11.5px] font-bold text-[color:var(--dmc-ink)]">
                  Most improved: Grade {data.improved.level} (+{data.improved.delta} pts)
                </p>
                <span className="dmv-num text-[10px] text-[color:var(--dmc-ink3)]">{data.improved.before}% → {data.improved.now}%</span>
              </div>
            )}
          </DmCard>

          <DmCard>
            <DmSectionHead icon={School} title="Section comparison" hint="click a bar's section in the list" />
            <div className="dmv-scroll max-h-[240px] space-y-1.5">
              {data.sectionComparison
                .filter((s) => s.avg != null)
                .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
                .slice(0, 14)
                .map((s, i) => (
                  <button key={s.sectionId} className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[color:var(--z-soft)]" type="button"
                    onClick={() => nav.navigate("dm-students")}>
                    <span className="dmv-num w-5 text-center text-[10px] font-bold text-[color:var(--dmc-ink3)]">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[color:var(--dmc-ink)]">{s.label}</span>
                    <span className="h-2 w-[86px] shrink-0 overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--z) 10%, transparent)" }} aria-hidden>
                      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, s.avg ?? 0)}%`, background: i === 0 ? "var(--z)" : "color-mix(in srgb, var(--z) 60%, transparent)" }} />
                    </span>
                    <span className="dmv-num w-12 text-right text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{s.avg != null ? `${s.avg}%` : "—"}</span>
                  </button>
                ))}
              {data.sectionComparison.every((s) => s.avg == null) && (
                <p className="py-6 text-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No published results for this view.</p>
              )}
            </div>
          </DmCard>

          <DmCard>
            <DmSectionHead icon={LineIcon} title="Results trend" hint="monthly average of published marks" />
            <div className="h-[180px]">
              {data.subjectTrend.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.subjectTrend.map((t) => ({ name: monthLabel(t.month), avg: t.avg }))} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dm-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--z)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="var(--z)" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 16%, transparent)" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: "var(--dmc-ink2)", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[40, 100]} tick={{ fontSize: 9, fill: "var(--dmc-ink3)" }} axisLine={false} tickLine={false} />
                    <Tooltip wrapperClassName="dmv-chart-tip" formatter={(v: number) => [`${v}%`, "average"]} />
                    <Area type="monotone" dataKey="avg" stroke="var(--z)" strokeWidth={2.4} fill="url(#dm-grad)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No published results yet</div>
              )}
            </div>
          </DmCard>

          <DmCard>
            <DmSectionHead icon={Sigma} title="Subject standing" hint="strongest → weakest" />
            <div className="dmv-scroll max-h-[180px] space-y-1">
              {data.subjectPerf.slice(0, 12).map((s) => (
                <div key={s.subjectId} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[8px] font-extrabold text-white" style={{ background: s.color }}>{s.code}</span>
                  <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-[color:var(--dmc-ink)]">{s.name}</span>
                  <span className="dmv-num text-[12px] font-bold text-[color:var(--dmc-ink)]">{s.avg != null ? `${s.avg}%` : "—"}</span>
                </div>
              ))}
            </div>
          </DmCard>
        </section>
      )}

      {/* ============ ATTENDANCE ============ */}
      {tab === "attendance" && data && (
        <section className="grid gap-3 dmv-rise-2 lg:grid-cols-2">
          <DmCard>
            <DmSectionHead icon={Activity} title="Late arrivals" hint="per 100 register days" />
            <div className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.attendanceByGrade.map((g) => ({ name: `G${g.level}`, late: g.latePer100 ?? 0 }))} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 16%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--dmc-ink2)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: "var(--dmc-ink3)" }} axisLine={false} tickLine={false} />
                  <Tooltip wrapperClassName="dmv-chart-tip" formatter={(v: number) => [`${v} / 100`, "late"]} />
                  <Bar dataKey="late" radius={[9, 9, 3, 3]} maxBarSize={54} fill="var(--z)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </DmCard>
          <DmCard>
            <DmSectionHead icon={ShieldAlert} title="Absences" hint="per 100 register days" />
            <div className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.attendanceByGrade.map((g) => ({ name: `G${g.level}`, absent: g.absentPer100 ?? 0 }))} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 16%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--dmc-ink2)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: "var(--dmc-ink3)" }} axisLine={false} tickLine={false} />
                  <Tooltip wrapperClassName="dmv-chart-tip" formatter={(v: number) => [`${v} / 100`, "absent"]} />
                  <Bar dataKey="absent" radius={[9, 9, 3, 3]} maxBarSize={54} fill="color-mix(in srgb, var(--z) 62%, #000 10%)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </DmCard>

          <DmCard className="lg:col-span-2">
            <DmSectionHead icon={School} title="Section attendance rate" hint="present + half credit for late/excused" />
            <div className="dmv-scroll max-h-[240px] space-y-1">
              {data.attendanceBySection.filter((s) => s.total > 0).sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0)).map((s) => (
                <div key={s.sectionId} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[color:var(--dmc-ink)]">{s.label}</span>
                  <span className="h-2 w-[110px] shrink-0 overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--z) 10%, transparent)" }} aria-hidden>
                    <span className="block h-full rounded-full" style={{ width: `${Math.min(100, s.rate ?? 0)}%`, background: (s.rate ?? 0) < 85 ? "#e2574c" : (s.rate ?? 0) < 92 ? "#c68a21" : "var(--z)" }} />
                  </span>
                  <span className="dmv-num w-12 text-right text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{s.rate != null ? `${s.rate}%` : "—"}</span>
                  <span className="dmv-num hidden sm:block w-20 text-right text-[9.5px] text-[color:var(--dmc-ink3)]">{s.late}L · {s.absent}A</span>
                </div>
              ))}
            </div>
          </DmCard>
        </section>
      )}

      {/* ============ CONDUCT ============ */}
      {tab === "conduct" && data && (
        <section className="grid gap-3 dmv-rise-2 lg:grid-cols-2">
          <DmCard>
            <DmSectionHead icon={ShieldAlert} title="Severity mix" hint={`${data.conduct.total} active ticks`} />
            <div className="h-[220px]">
              {data.conduct.total > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={Object.entries(data.conduct.mix).filter(([, v]) => v > 0).map(([k, v]) => ({ name: k, value: v, fill: SEV_COLORS[k] ?? "#6f6a80" }))}
                      dataKey="value" nameKey="name" innerRadius="58%" outerRadius="86%" paddingAngle={3} cornerRadius={8}
                    >
                      {Object.entries(data.conduct.mix).filter(([, v]) => v > 0).map(([k]) => (
                        <Cell key={k} fill={SEV_COLORS[k] ?? "#6f6a80"} />
                      ))}
                    </Pie>
                    <Tooltip wrapperClassName="dmv-chart-tip" formatter={(v: number, n: string) => [`${v} tick${v === 1 ? "" : "s"}`, n]} />
                    <Legend
                      verticalAlign="bottom" iconType="circle" iconSize={8}
                      formatter={(v) => <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--dmc-ink2)" }}>{v}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No active conduct records.</div>
              )}
            </div>
          </DmCard>
          <DmCard>
            <DmSectionHead icon={LineIcon} title="Conduct trend" hint="incidents per month" />
            <div className="h-[220px]">
              {data.conduct.trend.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.conduct.trend.map((t) => ({ name: monthLabel(t.month), count: t.count }))} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 16%, transparent)" />
                    <XAxis dataKey="name" tick={{ fontSize: 9.5, fill: "var(--dmc-ink2)", fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: "var(--dmc-ink3)" }} axisLine={false} tickLine={false} />
                    <Tooltip wrapperClassName="dmv-chart-tip" formatter={(v: number) => [`${v} incident${v === 1 ? "" : "s"}`, ""]} />
                    <Line type="monotone" dataKey="count" stroke="var(--z)" strokeWidth={2.6} dot={{ r: 3, fill: "var(--z)", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No incidents this year.</div>
              )}
            </div>
          </DmCard>
        </section>
      )}

      {/* ============ CARE LISTS (private) ============ */}
      {tab === "care" && data && (
        <section className="grid gap-3 dmv-rise-2 lg:grid-cols-2">
          <DmCard flat>
            <DmSectionHead icon={Sigma} title="Academic support" hint="private · below 50% across 3+ published results" />
            <div className="dmv-scroll max-h-[360px] space-y-0.5">
              {data.support.length === 0 && <p className="py-6 text-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No student meets the threshold — good news.</p>}
              {data.support.map((s, i) => (
                <button key={s.studentId} className="dmr" onClick={() => nav.navigate("dm-student", { studentId: s.studentId, yearId: activeYear })} type="button">
                  <span className="dmv-num w-5 text-center text-[10px] font-bold text-[color:var(--dmc-ink3)]">{i + 1}</span>
                  <DmAvatar name={s.name} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold text-[color:var(--dmc-ink)]">{s.name}</span>
                    <span className="dmv-num block text-[9.5px] text-[color:var(--dmc-ink3)]">{s.sectionLabel}</span>
                  </span>
                  <span className="dmv-num text-[13px] font-bold text-[color:var(--dmc-ink)]">{s.avg}%</span>
                </button>
              ))}
            </div>
          </DmCard>

          <DmCard flat>
            <DmSectionHead icon={HandHeart} title="Follow-up list" hint="private · 2+ conduct ticks or 5+ late/absent" />
            <div className="dmv-scroll max-h-[360px] space-y-0.5">
              {data.followUp.length === 0 && <p className="py-6 text-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No student meets the threshold — good news.</p>}
              {data.followUp.map((s) => (
                <button key={s.studentId} className="dmr" onClick={() => nav.navigate("dm-student", { studentId: s.studentId, yearId: activeYear })} type="button">
                  <DmAvatar name={s.name} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold text-[color:var(--dmc-ink)]">{s.name}</span>
                    <span className="dmv-num block text-[9.5px] text-[color:var(--dmc-ink3)]">{s.sectionLabel}</span>
                  </span>
                  {s.conduct > 0 && <DmPill tone="fix" className="shrink-0">{s.conduct} tick{s.conduct === 1 ? "" : "s"}</DmPill>}
                  {s.lateAbsent > 0 && <DmPill tone="warn" className="shrink-0">{s.lateAbsent} late/abs</DmPill>}
                </button>
              ))}
            </div>
          </DmCard>
        </section>
      )}
    </DmScreen>
  );
}
