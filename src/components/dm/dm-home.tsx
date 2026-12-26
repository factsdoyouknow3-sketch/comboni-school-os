"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity, Bell, BookOpen, CalendarRange, ChartSpline, ClipboardCheck, Command,
  Flame, GraduationCap, Images, Newspaper, PenSquare, PlusCircle, RefreshCcw,
  ScrollText, ShieldAlert, TrendingUp, Users,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  DmButton, DmCard, DmGem, DmPill, DmScreen, DmSectionHead, DmSkeleton, DmStat,
  fmtNum, fmtPct, fmtWhen, type Zone,
} from "./dm-kit";

/* ============================================================
   DM HOME — the Director's morning table. One glance: live
   counts, today's register, performance, conduct, quick
   actions and the activity tape. Compact, zero prose.
   ============================================================ */

type Overview = {
  director: { name: string; avatarColor: string | null };
  year: {
    id: string; name: string; isCurrent: boolean;
    term: { id: string; name: string } | null;
    terms: { id: string; name: string; isCurrent: boolean }[];
  };
  counts: { students: number; teachers: number; grades: number; sections: number; subjects: number; conduct: number };
  performance: {
    schoolAvg: number | null;
    gradeAvgs: { gradeId: string; level: number; name: string; avg: number | null; students: number }[];
    bestGrade: { gradeId: string; level: number | null; avg: number } | null;
    sectionAvgs: { sectionId: string; label: string; avg: number | null; students: number }[];
    resultsCount: number;
    enteredResults: number;
    pendingPublish: number;
  };
  attendance: { register: { date: string | null; rate: number | null; absent: number; late: number; taken: number }; trend: { date: string; rate: number | null; total: number }[] };
  conduct: { total: number; last30: number; bySeverity: Record<string, number> };
  notifications: { id: string; type: string; title: string; body: string; read: boolean; createdAt: string }[];
  recent: { id: string; action: string; detail: string; by: string; when: string }[];
};

const ACTIONS: { label: string; hint: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; zone: Zone; go: () => void }[] = [];

export function DmHome() {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery<Overview>({
    queryKey: ["dm-overview"],
    queryFn: () => api<Overview>("/api/dm/overview"),
    staleTime: 15_000,
  });

  const firstName = (data?.director.name ?? "Director").split(/\s+/).slice(0, 2).join(" ");
  const c = data?.counts;
  const perf = data?.performance;
  const att = data?.attendance;
  const cond = data?.conduct;

  async function resync() {
    try {
      await qc.invalidateQueries();
      await refetch();
      toast({ title: "Re-synced", description: "Every surface reads the live school state." });
    } catch {
      toast({ title: "Sync failed", description: "The server did not answer. Try again." });
    }
  }

  const gradeChart = (perf?.gradeAvgs ?? []).map((g) => ({ name: `G${g.level}`, avg: g.avg ?? 0, students: g.students }));
  const attChart = (att?.trend ?? []).map((t) => ({
    name: new Date(t.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    rate: t.rate ?? 0,
  }));

  const actions: typeof ACTIONS = [
    { label: "Add Student", hint: "Enroll", icon: PlusCircle, zone: "teal", go: () => nav.navigate("dm-students", { focus: "add" }) },
    { label: "Record Incident", hint: "Conduct", icon: ShieldAlert, zone: "coral", go: () => nav.navigate("dm-conduct", { tab: "record" }) },
    { label: "Results", hint: "Marks & publishing", icon: PenSquare, zone: "iris", go: () => nav.navigate("dm-academics") },
    { label: "Publish News", hint: "Story · album", icon: Newspaper, zone: "tang", go: () => nav.navigate("dm-news") },
    { label: "New Year", hint: "Calendar spine", icon: CalendarRange, zone: "plum", go: () => nav.navigate("dm-years", { focus: "create" }) },
  ];

  return (
    <DmScreen
      zone="jade"
      overline="Director · Home"
      title={`Good day, ${firstName}`}
      icon={Command}
      pills={
        <>
          <DmPill dot>{data?.year.id ?? "…"}</DmPill>
          {data?.year.term && <DmPill tone="info">{data.year.term.name}</DmPill>}
          {(perf?.pendingPublish ?? 0) > 0 && (
            <DmPill tone="warn" onClick={() => nav.navigate("dm-academics")}>{perf?.pendingPublish} to publish</DmPill>
          )}
        </>
      }
    >
      {/* ---------- hero pulse ---------- */}
      <section className="dmc dmc--hero p-4 sm:p-5 dmv-rise" aria-label="School pulse">
        <div className="flex items-center gap-3.5">
          <DmGem icon={Activity} size="lg" solid />
          <div className="min-w-0 flex-1">
            <p className="dmv-eyebrow">Live school</p>
            <p className="dmv-num dmv-title text-[26px] leading-none sm:text-[34px] text-[color:var(--dmc-ink)]">
              {c ? fmtNum(c.students) : "—"}
              <span className="ml-2 text-[11px] font-bold tracking-[0.16em] text-[color:var(--dmc-ink2)]">STUDENTS</span>
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 text-[11px] font-semibold text-[color:var(--dmc-ink2)]">
              <span className="inline-flex items-center gap-1.5"><span className="dmv-live" aria-hidden />live</span>
              <span>·</span>
              <span>{c ? `${fmtNum(c.sections)} classes` : "…"}</span>
              <span>·</span>
              <span>{perf?.schoolAvg != null ? `school avg ${fmtPct(perf.schoolAvg)}` : "no published results yet"}</span>
            </p>
          </div>
          <div className="hidden sm:flex flex-col items-end gap-2">
            <DmPill tone="ok" dot>{att?.register.rate != null ? `${fmtPct(att.register.rate)} present${att.register.date ? ` · ${new Date(att.register.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}` : "no register yet"}</DmPill>
            <DmButton variant="ghost" size="sm" icon={RefreshCcw} onClick={resync}>Sync</DmButton>
          </div>
        </div>
        <div className="mt-3 sm:hidden flex items-center justify-between">
          <DmPill tone={(att?.register.rate ?? 0) >= 90 ? "ok" : "warn"} dot>
            {att?.register.rate != null ? `${fmtPct(att.register.rate)} present` : "no register yet"}
          </DmPill>
          <DmButton variant="ghost" size="sm" icon={RefreshCcw} onClick={resync}>Sync</DmButton>
        </div>
      </section>

      {/* ---------- stat strip ---------- */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 dmv-rise-2" aria-label="Key figures">
        {isLoading || !c ? (
          Array.from({ length: 5 }).map((_, i) => <DmSkeleton key={i} h={74} />)
        ) : (
          <>
            <DmStat icon={Users} value={fmtNum(c.students)} label="Students" onClick={() => nav.navigate("dm-students")} />
            <DmStat icon={GraduationCap} value={fmtNum(c.teachers)} label="Teachers" onClick={() => nav.navigate("dm-teachers")} />
            <DmStat icon={BookOpen} value={fmtNum(c.grades)} label={`Grades · ${c.sections} sections`} onClick={() => nav.navigate("dm-students")} />
            <DmStat icon={ChartSpline} value={perf?.schoolAvg != null ? fmtPct(perf.schoolAvg) : "—"} label="School average" sub={perf ? `${fmtNum(perf.resultsCount)} results` : undefined} onClick={() => nav.navigate("dm-analytics")} />
            <DmStat icon={ShieldAlert} value={fmtNum(c.conduct)} label="Conduct ticks" sub={cond ? `${cond.last30} in 30d` : undefined} onClick={() => nav.navigate("dm-conduct")} />
          </>
        )}
      </section>

      {/* ---------- quick actions ---------- */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 dmv-rise-2" aria-label="Quick actions">
        {actions.map((a) => (
          <button
            key={a.label}
            onClick={a.go}
            className={cn("dmg3 dmg3--md", `dmv--${a.zone}`)}
            aria-label={`${a.label} — ${a.hint}`}
          >
            <span className="absolute right-3 top-3"><a.icon className="h-4 w-4 text-[color:var(--z)]" strokeWidth={2.2} /></span>
            <span className="dmv-title text-[14px] leading-tight text-[color:var(--dmc-ink)]">{a.label}</span>
            <span className="text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">{a.hint}</span>
          </button>
        ))}
      </section>

      {/* ---------- performance + attendance ---------- */}
      <section className="grid gap-3 lg:grid-cols-2 dmv-rise-3">
        <DmCard>
          <DmSectionHead
            icon={TrendingUp}
            title="Grade performance"
            hint={perf?.bestGrade ? `strongest: Grade ${perf.bestGrade.level} · ${fmtPct(perf.bestGrade.avg)}` : "published results"}
            right={<DmPill onClick={() => nav.navigate("dm-analytics")} title="Open analytics">Details</DmPill>}
          />
          <div className="h-[168px]">
            {isLoading ? (
              <DmSkeleton h={160} />
            ) : gradeChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gradeChart} margin={{ top: 8, right: 4, left: -22, bottom: 0 }} barCategoryGap="28%">
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 18%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--dmc-ink2)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 9, fontWeight: 600, fill: "var(--dmc-ink2)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "color-mix(in srgb, var(--z) 8%, transparent)", radius: 8 }}
                    contentStyle={{}} wrapperClassName="dmv-chart-tip"
                    formatter={(v: number) => [`${v}%`, "Average"]}
                  />
                  <Bar dataKey="avg" radius={[8, 8, 3, 3]} maxBarSize={46}
                    fill="var(--z)"
                    stroke="color-mix(in srgb, var(--z-deep) 55%, transparent)" strokeWidth={1}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No published results in this year yet</div>
            )}
          </div>
        </DmCard>

        <DmCard>
          <DmSectionHead
            icon={ClipboardCheck}
            title="Attendance trend"
            hint={att?.register.rate != null ? `${fmtPct(att.register.rate)} present · ${att.register.absent} absent · ${att.register.late} late` : "daily register"}
            right={<DmPill onClick={() => nav.navigate("dm-conduct", { tab: "attendance" })} title="Open the register">Register</DmPill>}
          />
          <div className="h-[168px]">
            {isLoading ? (
              <DmSkeleton h={160} />
            ) : attChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={attChart} margin={{ top: 8, right: 6, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 18%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: "var(--dmc-ink2)", fontWeight: 600 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis domain={[60, 100]} tick={{ fontSize: 9, fontWeight: 600, fill: "var(--dmc-ink2)" }} axisLine={false} tickLine={false} />
                  <Tooltip wrapperClassName="dmv-chart-tip" formatter={(v: number) => [`${v}%`, "Present rate"]} />
                  <Line type="monotone" dataKey="rate" stroke="var(--z)" strokeWidth={2.6}
                    dot={{ r: 2.6, fill: "var(--z)", strokeWidth: 0 }} activeDot={{ r: 4.5 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">The register has not been taken yet</div>
            )}
          </div>
        </DmCard>
      </section>

      {/* ---------- conduct + activity + notifications ---------- */}
      <section className="grid gap-3 lg:grid-cols-3 dmv-rise-3">
        <DmCard>
          <DmSectionHead icon={Flame} title="Conduct" hint="active ticks this year" />
          <div className="flex items-end justify-between gap-2">
            <p className="dmv-num dmv-title text-[28px] leading-none text-[color:var(--dmc-ink)]">{cond ? fmtNum(cond.total) : "—"}</p>
            {cond && cond.last30 > 0 && <DmPill tone="warn">{cond.last30} in 30d</DmPill>}
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {(["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const).map((sev) => (
              <div key={sev} className="dmc dmc--flat dmc--sq !rounded-xl px-2 py-2 text-center">
                <p className="dmv-num text-[15px] leading-none text-[color:var(--dmc-ink)]">{cond?.bySeverity[sev] ?? 0}</p>
                <p className="mt-1 text-[8px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">{sev.slice(0, 3)}</p>
              </div>
            ))}
          </div>
          <DmButton variant="ghost" size="sm" className="mt-3 w-full" icon={ShieldAlert} onClick={() => nav.navigate("dm-conduct")}>
            Conduct center
          </DmButton>
        </DmCard>

        <DmCard>
          <DmSectionHead icon={ScrollText} title="Recent activity" hint="every write, audited" />
          <div className="dmv-scroll max-h-[168px] space-y-0.5">
            {isLoading && Array.from({ length: 5 }).map((_, i) => <DmSkeleton key={i} h={30} className="my-1" />)}
            {isError && <p className="py-4 text-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">Activity unavailable — retrying.</p>}
            {(data?.recent ?? []).map((r) => (
              <div key={r.id} className="flex items-center gap-2 rounded-xl px-1.5 py-1.5" title={`${r.detail} · ${r.by}`}>
                <span className="dmp dmp--mute shrink-0 !px-1.5 !text-[8.5px] max-w-[88px] truncate">{r.action.replace(/_/g, " ").toLowerCase()}</span>
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-[color:var(--dmc-ink)]">{r.detail}</span>
                <span className="dmv-num shrink-0 text-[9.5px] text-[color:var(--dmc-ink3)]">{fmtWhen(r.when)}</span>
              </div>
            ))}
            {data && data.recent.length === 0 && (
              <p className="py-4 text-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No changes recorded yet.</p>
            )}
          </div>
        </DmCard>

        <DmCard>
          <DmSectionHead
            icon={Bell}
            title="Notifications"
            hint={data ? `${data.notifications.filter((n) => !n.read).length} unread` : undefined}
            right={<DmPill onClick={() => nav.navigate("dm-messages")} title="Open messages">All</DmPill>}
          />
          <div className="dmv-scroll max-h-[168px] space-y-1.5">
            {isLoading && Array.from({ length: 4 }).map((_, i) => <DmSkeleton key={i} h={34} />)}
            {(data?.notifications ?? []).slice(0, 5).map((n) => (
              <div key={n.id} className="flex items-start gap-2 rounded-xl px-1.5 py-1" title={n.body}>
                <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-[color:var(--dmc-ink3)]/40" : "bg-[color:var(--z)]")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-bold text-[color:var(--dmc-ink)]">{n.title}</p>
                  <p className="dmv-num text-[9.5px] text-[color:var(--dmc-ink3)]">{fmtWhen(n.createdAt)}</p>
                </div>
              </div>
            ))}
            {data && data.notifications.length === 0 && (
              <p className="py-4 text-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">All quiet.</p>
            )}
          </div>
        </DmCard>
      </section>

      {/* ---------- publishing strip ---------- */}
      {perf && perf.pendingPublish > 0 && (
        <button
          onClick={() => nav.navigate("dm-academics")}
          className="dmc dmc--flat dmc--pill flex items-center gap-2.5 w-full px-4 py-2.5 text-left dmv-press"
          aria-label={`${perf.pendingPublish} assessments awaiting publishing — open Results`}
        >
          <Images className="h-4 w-4 shrink-0 text-[color:var(--z)]" strokeWidth={2.2} />
          <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[color:var(--dmc-ink)]">
            {perf.pendingPublish} assessments awaiting publishing
          </span>
          <span className="dmp dmp--warn">{perf.enteredResults} marks entered</span>
        </button>
      )}
    </DmScreen>
  );
}
