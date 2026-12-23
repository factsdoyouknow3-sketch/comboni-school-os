"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity, Bell, BookOpenCheck, CalendarRange, ChartSpline, ClipboardCheck, Flag,
  GraduationCap, Images, PenSquare, RefreshCw, ShieldAlert, Sparkles, UserPlus, Users,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  fmtNum, fmtPct, fmtWhen, TBtn, TCard, TChip, TEmpty, TErr, TGem, TSkel, TStat, TScreen, YearPicker, useYears,
} from "./kit";
import { SCHOOL } from "@/lib/school";

/* ============================================================
   DM4 HOME — the command deck. Year-scoped live overview:
   welcome hero, stat stones, quick keys, charts, activity tape.
   ============================================================ */

type Overview = {
  director: { name: string; avatarColor: string | null };
  year: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string; term: { name: string } | null; terms: { id: string; name: string; isCurrent: boolean }[] };
  counts: { students: number; teachers: number; grades: number; sections: number; subjects: number; conduct: number };
  performance: {
    schoolAvg: number | null;
    gradeAvgs: { gradeId: string; level: number; name: string; avg: number | null; students: number }[];
    bestGrade: { gradeId: string; level: number | null; avg: number } | null;
    sectionAvgs: { sectionId: string; label: string; avg: number | null; students: number }[];
    resultsCount: number; enteredResults: number; pendingPublish: number;
  };
  attendance: { register: { date: string | null; rate: number | null; absent: number; late: number; taken: number } | null; trend: { date: string; rate: number | null; total: number }[] };
  conduct: { total: number; last30: number; bySeverity: Record<string, number> };
  notifications: { id: string; type: string; title: string; body: string; read: boolean; createdAt: string }[];
  recent: { id: string; action: string; detail: string; by: string; when: string }[];
};

export function Dm4Home() {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const years = useYears();
  const [yearId, setYearId] = useState<string>("");

  const q = useQuery<Overview>({
    queryKey: ["dm4-overview", yearId],
    queryFn: () => api<Overview>(`/api/dm/overview${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`),
  });

  const sync = useMutation({
    mutationFn: async () => {
      await qc.invalidateQueries({ queryKey: ["dm4-overview"] });
      await qc.invalidateQueries({ queryKey: ["dm4-students"] });
    },
    onSuccess: () => toast({ title: "Deck synced", description: "Every number is fresh." }),
  });

  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = q.data?.director.name.split(/\s+/).slice(-1)[0] ?? "Director";

  const trendData = useMemo(
    () => (q.data?.attendance.trend ?? []).map((t) => ({
      label: new Date(t.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      rate: t.rate ?? 0,
      total: t.total,
    })),
    [q.data],
  );
  const gradeData = useMemo(
    () => (q.data?.performance.gradeAvgs ?? []).map((g) => ({
      name: `G${g.level}`,
      full: g.name,
      avg: g.avg ?? 0,
      students: g.students,
      gradeId: g.gradeId,
    })),
    [q.data],
  );
  const bestAvg = Math.max(...gradeData.map((g) => g.avg), 1);

  if (q.isError) return <TScreen zone="jade" overline="Director" title="Home" icon={Sparkles}><TErr msg={(q.error as Error).message} retry={() => q.refetch()} /></TScreen>;

  return (
    <TScreen zone="jade" overline="Director Mode · Home" title={`${hello}, ${first}`} sub={q.data ? `${q.data.year.name}${q.data.year.term ? ` · ${q.data.year.term.name}` : ""}` : SCHOOL.short} icon={Sparkles}
      pills={
        <>
          {q.data && <TChip tone="zone" dot>{q.data.year.id}{q.data.year.isCurrent ? " · live" : " · viewing"}</TChip>}
          <TBtn size="sm" variant="ghost" icon={RefreshCw} busy={sync.isPending} onClick={() => sync.mutate()}>Sync</TBtn>
        </>
      }
    >
      {/* year selector rail */}
      <div className="tcard mt-4 p-3 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 min-w-0">
          <TGem icon={CalendarRange} sm soft />
          <span className="tv-eyebrow">Academic year</span>
        </span>
        <div className="w-[160px]">
          <YearPicker
            years={years.data ?? []}
            value={yearId || years.data?.find((y) => y.isCurrent)?.id || ""}
            onChange={(id) => setYearId(id)}
            currentYearId={years.data?.find((y) => y.isCurrent)?.id}
            compact
          />
        </div>
        {q.data && (
          <TChip tone={q.data.year.isCurrent ? "ok" : "info"} dot>
            {q.data.year.isCurrent ? "live school year" : "viewing history"}
          </TChip>
        )}
      </div>

      {/* hero — liquid glass panel */}
      {q.isLoading ? (
        <TSkel h={172} className="mt-4" />
      ) : q.data ? (
        <div className="tcard tcard--hero mt-4 p-5 sm:p-6 tv-rise-2 relative overflow-hidden">
          <span className="tv-blob" style={{ width: 340, height: 340, right: -80, top: -100 }} aria-hidden />
          <div className="relative flex flex-col gap-4 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <p className="tv-eyebrow">The school at a glance</p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="tv-num text-[34px] sm:text-[38px] leading-none bg-gradient-to-br from-[var(--z-2)] to-[var(--z-deep)] bg-clip-text text-transparent">
                  {q.data.counts.students}
                </span>
                <span className="font-[700] text-[14px]">students</span>
                <span className="font-[700] text-[14px] text-[var(--tv-ink-3)]">· {q.data.counts.teachers} teachers</span>
              </div>
              <p className="tv-sub mt-2 max-w-[520px]">
                {q.data.counts.grades} grades · {q.data.counts.sections} classes · {q.data.counts.subjects} subjects
                {q.data.performance.pendingPublish > 0 ? ` · ${q.data.performance.pendingPublish} assessments awaiting publish` : " · results pipeline clear"}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <TChip tone="ok" dot>avg {fmtPct(q.data.performance.schoolAvg)}</TChip>
                <TChip tone={q.data.attendance.register?.rate != null && q.data.attendance.register.rate >= 90 ? "ok" : "warn"}>
                  register {fmtPct(q.data.attendance.register?.rate)}
                </TChip>
                <TChip tone={q.data.conduct.last30 > 0 ? "warn" : "ok"}>{q.data.conduct.last30} incidents · 30d</TChip>
              </div>
            </div>
            <div className="tcard p-4 shrink-0 md:w-[240px] bg-transparent" style={{ boxShadow: "inset 0 0 0 1px var(--tv-edge)", border: "none" }}>
              <p className="tv-eyebrow">Now running</p>
              <p className="font-[800] font-bricolage text-[16px] mt-1.5 leading-tight">{q.data.year.term?.name ?? "Semester"}</p>
              <p className="tv-sub mt-1">{new Date(q.data.year.startDate).toLocaleDateString("en-GB", { month: "short", year: "numeric" })} — {new Date(q.data.year.endDate).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</p>
              <p className="mt-2.5 text-[10.5px] font-[600] text-[var(--tv-ink-3)]">{fmtNum(q.data.performance.enteredResults)} results entered · {fmtNum(q.data.performance.resultsCount)} published</p>
            </div>
          </div>
        </div>
      ) : null}

      {/* quick keys */}
      <div className="tv-sec">Quick actions</div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {[
          { icon: UserPlus, label: "Add Student", zone: "teal" as const, go: () => nav.navigate("dm-students", { focus: "add" }) },
          { icon: ShieldAlert, label: "Record Incident", zone: "coral" as const, go: () => nav.navigate("dm-conduct", { record: 1 }) },
          { icon: PenSquare, label: "Results", zone: "violet" as const, go: () => nav.navigate("dm-academics") },
          { icon: Images, label: "Publish News", zone: "rose" as const, go: () => nav.navigate("dm-news", { compose: 1 }) },
          { icon: Flag, label: "New Year", zone: "amber" as const, go: () => nav.navigate("dm-years", { focus: "create" }) },
        ].map((k) => (
          <button key={k.label} type="button" onClick={k.go}
            className={`tv tz--${k.zone} tcard tcard--lift tkeycard p-4 flex items-center gap-3`}
            aria-label={k.label}>
            <span className="tgem"><k.icon className="h-[16px] w-[16px]" strokeWidth={2.1} /></span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block font-[700] text-[13px] leading-tight line-clamp-2">{k.label}</span>
            </span>
          </button>
        ))}
      </div>

      {/* stat stones */}
      <div className="tv-sec">This year in numbers</div>
      <div className="tgrid tgrid--stats">
        {q.isLoading
          ? Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={86} />)
          : q.data ? (
            <>
              <TStat icon={BookOpenCheck} label="School average" value={fmtPct(q.data.performance.schoolAvg)} tone="ok" hint={`${fmtNum(q.data.performance.resultsCount)} published results`} />
              <TStat icon={ClipboardCheck} label="Register rate" value={fmtPct(q.data.attendance.register?.rate)} hint={`${q.data.attendance.register?.taken ?? 0} marks recorded`} />
              <TStat icon={Activity} label="Classes" value={q.data.counts.sections} hint={`${q.data.counts.grades} grades`} />
              <TStat icon={BookOpenCheck} label="Subjects" value={q.data.counts.subjects} hint="taught this year" />
              <TStat icon={ShieldAlert} label="Conduct ticks" value={q.data.conduct.total} tone={q.data.conduct.last30 > 0 ? "warn" : "ok"} hint={`${q.data.conduct.bySeverity.SEVERE ?? 0} severe this year`} />
              <TStat icon={PenSquare} label="Awaiting publish" value={q.data.performance.pendingPublish} tone={q.data.performance.pendingPublish ? "warn" : "ok"} hint="teachers finish first" />
            </>
          ) : null}
      </div>

      {/* charts + tape */}
      <div className="tgrid tgrid--2 mt-1">
        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Grade performance</p>
            <TChip tone="mute">{q.data?.performance.bestGrade ? `best · G${q.data.performance.bestGrade.level}` : "no data yet"}</TChip>
          </div>
          {gradeData.length === 0 ? (
            <TEmpty icon={ChartSpline} cap="No published results" sub="Averages appear once teachers publish assessments." />
          ) : (
            <div className="h-[210px] -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gradeData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--tv-edge)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700, fill: "var(--tv-ink-2)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip
                    cursor={{ fill: "var(--z-soft)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof gradeData)[0];
                      return (
                        <div className="tv-tip">
                          <p className="font-[700] text-[12px]">{d.full}</p>
                          <p className="tv-num">{fmtPct(d.avg || null)}</p>
                          <p className="opacity-70">{d.students} students</p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="avg" radius={[8, 8, 3, 3]} maxBarSize={46}
                    onClick={(d: unknown) => {
                      const row = d as { payload?: { gradeId?: string } };
                      if (row?.payload?.gradeId) nav.navigate("dm-students", { gradeId: row.payload.gradeId });
                    }}
                    className="cursor-pointer">
                    {gradeData.map((g) => (
                      <Cell key={g.gradeId} fill={g.avg >= bestAvg - 0.01 ? "var(--z)" : "color-mix(in srgb, var(--z) 42%, var(--tv-well))"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </TCard>

        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">Attendance trend</p>
            <TChip tone="mute">last 14 school days</TChip>
          </div>
          {trendData.length === 0 ? (
            <TEmpty icon={ClipboardCheck} cap="No register days yet" sub="Homeroom teachers take the daily register." />
          ) : (
            <div className="h-[210px] -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 8, right: 10, bottom: 0, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--tv-edge)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fontWeight: 600, fill: "var(--tv-ink-3)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis domain={[60, 100]} tick={{ fontSize: 10, fill: "var(--tv-ink-3)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof trendData)[0];
                      return (
                        <div className="tv-tip">
                          <p className="font-[700] text-[12px]">{d.label}</p>
                          <p className="tv-num">{d.rate}%</p>
                          <p className="opacity-70">{d.total} marks</p>
                        </div>
                      );
                    }}
                  />
                  <Line type="monotone" dataKey="rate" stroke="var(--z)" strokeWidth={3} dot={{ r: 3, fill: "var(--z)", strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: "var(--z)", stroke: "#fff", strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </TCard>
      </div>

      {/* activity + notifications */}
      <div className="tgrid tgrid--2">
        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="font-[800] font-bricolage text-[14px]">Activity tape</p>
            <TBtn size="sm" variant="ghost" onClick={() => nav.navigate("admin-audit")}>Audit log</TBtn>
          </div>
          <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto tv-scroll pr-1">
            {q.data?.recent.length ? q.data.recent.map((r) => (
              <div key={r.id} className="trow !cursor-default" style={{ pointerEvents: "none" }}>
                <span className="tdot" style={{ background: "var(--tv-ink-3)", boxShadow: "none" }} />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-[600] truncate" title={r.detail}>{r.detail}</p>
                  <p className="text-[10.5px] text-[var(--tv-ink-3)]">{r.by} · {fmtWhen(r.when)}</p>
                </div>
              </div>
            )) : (
              <TEmpty cap="No recent activity" sub="Every director write lands here." />
            )}
          </div>
        </TCard>

        <TCard className="p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="font-[800] font-bricolage text-[14px]">Notifications</p>
            <TBtn size="sm" variant="ghost" onClick={() => nav.navigate("notifications")}>All</TBtn>
          </div>
          <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto tv-scroll pr-1">
            {q.data?.notifications.length ? q.data.notifications.map((n) => (
              <div key={n.id} className="trow !cursor-default" style={{ pointerEvents: "none" }}>
                <Bell className={`h-4 w-4 shrink-0 ${n.read ? "text-[var(--tv-ink-3)]" : "text-[var(--z)]"}`} strokeWidth={2} />
                <div className="min-w-0 flex-1">
                  <p className={`text-[12.5px] truncate ${n.read ? "text-[var(--tv-ink-2)]" : "font-[700]"}`} title={n.title}>{n.title}</p>
                  <p className="text-[10.5px] text-[var(--tv-ink-3)] truncate" title={n.body}>{n.body}</p>
                </div>
                <span className="text-[10px] font-[600] text-[var(--tv-ink-3)] shrink-0">{fmtWhen(n.createdAt)}</span>
              </div>
            )) : (
              <TEmpty cap="All clear" sub="No unread notifications." />
            )}
          </div>
        </TCard>
      </div>
    </TScreen>
  );
}
