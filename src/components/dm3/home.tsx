"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity, Bell, BookOpen, CalendarRange, ChartSpline, ClipboardCheck, Command,
  Flame, GraduationCap, Images, Newspaper, PenSquare, PlusCircle, RefreshCcw,
  ScrollText, ShieldAlert, TrendingUp,
} from "lucide-react";
import {
  Area, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  PButton, PCard, PChip, PGem, PScreen, PSecHead, PSkeleton, PStat, PTile,
  fmtNum, fmtPct, fmtWhen, type Zone,
} from "./kit";

/* ============================================================
   DIRECTOR HOME — the morning deck. One liquid hero with the
   living pulse, a clay stat rail, quick keys, two chart
   windows, and a compact conduct · activity · alerts column.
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

export function Dm3Home() {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery<Overview>({
    queryKey: ["dm-overview"],
    queryFn: () => api<Overview>("/api/dm/overview"),
    staleTime: 15_000,
  });

  /* the display name carries a title — greet by the real first name */
  const rawName = (data?.director.name ?? "Director").replace(/^(Mr|Ms|Mrs|Sr|Dr|Prof)\b\.?\s*/i, "");
  const firstName = rawName.split(/\s+/)[0] || "Director";
  const c = data?.counts;
  const perf = data?.performance;
  const att = data?.attendance;
  const cond = data?.conduct;
  const registerToday = !!att?.register.date && att.register.date.slice(0, 10) === new Date().toISOString().slice(0, 10);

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
  const bestIdx = perf?.bestGrade ? gradeChart.findIndex((g) => g.name === `G${perf.bestGrade!.level}`) : -1;
  /* y-range that uses the resolution — data typically lives in 40–95 */
  const gradeMin = gradeChart.length ? Math.min(...gradeChart.map((g) => g.avg)) : 0;
  const gradeY: [number, number] = [Math.max(0, Math.floor((gradeMin - 14) / 10) * 10), 100];
  const attChart = (att?.trend ?? []).map((t) => ({
    name: new Date(t.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    rate: t.rate ?? 0,
  }));
  const attMin = attChart.length ? Math.min(...attChart.map((t) => t.rate)) : 60;
  const attY: [number, number] = [Math.max(40, Math.floor((attMin - 6) / 10) * 10), 100];
  const attTick = Math.max(1, Math.ceil(attChart.length / 6));

  /* quick keys — each tinted with its destination zone */
  const actions: { label: string; hint: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; zone: Zone; go: () => void }[] = [
    { label: "Add Student", hint: "Enroll", icon: PlusCircle, zone: "teal", go: () => nav.navigate("dm-students", { focus: "add" }) },
    { label: "Record Incident", hint: "Conduct", icon: ShieldAlert, zone: "coral", go: () => nav.navigate("dm-conduct", { tab: "record" }) },
    { label: "Results", hint: "Marks & publishing", icon: PenSquare, zone: "iris", go: () => nav.navigate("dm-academics") },
    { label: "Publish News", hint: "Story · album", icon: Newspaper, zone: "tang", go: () => nav.navigate("dm-news") },
    { label: "New Year", hint: "Calendar spine", icon: CalendarRange, zone: "plum", go: () => nav.navigate("dm-years", { focus: "create" }) },
  ];

  return (
    <PScreen
      zone="jade"
      overline="Director · Home"
      title={`Good day, ${firstName}`}
      icon={Command}
      pills={
        <>
          <PChip dot>{data?.year.id ?? "…"}</PChip>
          {data?.year.term && <PChip tone="info">{data.year.term.name}</PChip>}
          {(perf?.pendingPublish ?? 0) > 0 && (
            <PChip tone="warn" onClick={() => nav.navigate("dm-academics")}>{perf?.pendingPublish} to publish</PChip>
          )}
        </>
      }
    >
      {/* ---------- liquid hero — the living pulse ---------- */}
      <section className="pc pc--hero p-5 sm:p-6 pv-rise" aria-label="School pulse">
        <span className="pc-blob" style={{ width: 210, height: 180, left: "-46px", bottom: "-64px" }} aria-hidden />
        <span className="pc-blob" style={{ width: 120, height: 104, right: "150px", top: "-52px", animationDelay: "-6s" }} aria-hidden />
        <div className="relative flex items-center gap-4">
          <span className="pgem pgem--solid">
            <Activity className="h-[21px] w-[21px]" strokeWidth={2.1} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="pv-eyebrow">Live school</p>
            <p className="pv-num pv-title text-[30px] leading-none sm:text-[40px]">
              {c ? fmtNum(c.students) : "—"}
              <span className="ml-2.5 text-[11px] font-bold tracking-[0.16em]" style={{ color: "var(--ink-2)" }}>STUDENTS</span>
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] font-semibold" style={{ color: "var(--ink-2)" }}>
              {registerToday ? (
                <span className="inline-flex items-center gap-1.5"><span className="pv-live" aria-hidden />live</span>
              ) : (
                <span>as of {att?.register.date ? new Date(att.register.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}</span>
              )}
              <span aria-hidden>·</span>
              <span>{perf?.schoolAvg != null ? `school avg ${fmtPct(perf.schoolAvg)}` : "no published results yet"}</span>
              <span aria-hidden>·</span>
              <span>{c ? `${fmtNum(c.grades)} grades` : "…"}</span>
            </p>
          </div>
          <div className="hidden sm:flex flex-col items-end gap-2">
            <PChip tone={(att?.register.rate ?? 0) >= 90 ? "ok" : "warn"} dot={registerToday}>
              {att?.register.rate != null ? `${fmtPct(att.register.rate)} present${att.register.date ? ` · ${new Date(att.register.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}` : "no register yet"}
            </PChip>
            <PButton variant="ghost" size="sm" icon={RefreshCcw} onClick={resync}>Sync</PButton>
          </div>
        </div>
        <div className="relative mt-3 flex sm:hidden items-center justify-between">
          <PChip tone={(att?.register.rate ?? 0) >= 90 ? "ok" : "warn"} dot>
            {att?.register.rate != null ? `${fmtPct(att.register.rate)} present` : "no register yet"}
          </PChip>
          <PButton variant="ghost" size="sm" icon={RefreshCcw} onClick={resync}>Sync</PButton>
        </div>
      </section>

      {/* ---------- clay stat rail ---------- */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pv-rise-2" aria-label="Key figures">
        {isLoading || !c ? (
          Array.from({ length: 5 }).map((_, i) => <PSkeleton key={i} h={96} className="rounded-[22px]" />)
        ) : (
          <>
            <PStat icon={GraduationCap} value={fmtNum(c.teachers)} label="Teachers" sub={`${c.subjects} subjects`} onClick={() => nav.navigate("dm-teachers")} />
            <PStat icon={BookOpen} value={`${fmtNum(c.grades)} / ${fmtNum(c.sections)}`} label="Grades / sections" onClick={() => nav.navigate("dm-students")} />
            <PStat icon={ChartSpline} value={perf?.schoolAvg != null ? fmtPct(perf.schoolAvg) : "—"} label="School average" sub={perf ? `${fmtNum(perf.resultsCount)} results` : undefined} onClick={() => nav.navigate("dm-analytics")} />
            <PStat icon={ShieldAlert} value={fmtNum(c.conduct)} label="Conduct ticks" sub={cond && cond.last30 < cond.total ? `${cond.last30} in 30d` : undefined} onClick={() => nav.navigate("dm-conduct")} />
            <PStat icon={TrendingUp} value={fmtNum(perf?.enteredResults ?? 0)} label="Marks entered" onClick={() => nav.navigate("dm-academics")} />
          </>
        )}
      </section>

      {/* ---------- quick keys ---------- */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pv-rise-2" aria-label="Quick actions">
        {actions.map((a) => (
          <PTile
            key={a.label}
            zone={a.zone}
            label={a.label}
            sub={a.hint}
            icon={a.icon}
            onClick={a.go}
            className="!min-h-[72px] !rounded-[22px] !py-3"
          />
        ))}
      </section>

      {/* ---------- chart windows ---------- */}
      <section className="grid gap-3 lg:grid-cols-2 pv-rise-3">
        <PCard>
          <PSecHead
            icon={TrendingUp}
            title="Grade performance"
            hint={perf?.bestGrade ? `strongest · Grade ${perf.bestGrade.level} at ${fmtPct(perf.bestGrade.avg)}` : "published results"}
            right={<PChip onClick={() => nav.navigate("dm-analytics")} title="Open analytics">Details</PChip>}
          />
          <div className="h-[168px]">
            {isLoading ? (
              <PSkeleton h={160} />
            ) : gradeChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gradeChart} margin={{ top: 18, right: 4, left: -22, bottom: 0 }} barCategoryGap="30%">
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 24%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={gradeY} tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "color-mix(in srgb, var(--z) 8%, transparent)", radius: 8 }}
                    wrapperClassName="pc-tip"
                    formatter={(v: number) => [`${v}%`, "Average"]}
                  />
                  <Bar dataKey="avg" radius={[7, 7, 3, 3]} maxBarSize={44}
                    stroke="color-mix(in srgb, var(--z-deep) 55%, transparent)" strokeWidth={1}
                  >
                    {gradeChart.map((g, i) => (
                      <Cell key={g.name} fill={i === bestIdx ? "var(--z)" : "color-mix(in srgb, var(--z) 42%, transparent)"} />
                    ))}
                    <LabelList dataKey="avg" position="top" style={{ fill: "var(--ink-2)", fontSize: 9.5, fontWeight: 700, fontFamily: "var(--font-sora)" }} formatter={(v: number) => `${Math.round(Number(v))}%`} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>No published results this year yet</div>
            )}
          </div>
        </PCard>

        <PCard>
          <PSecHead
            icon={ClipboardCheck}
            title="Attendance trend"
            hint={att?.register.rate != null ? `${fmtPct(att.register.rate)} present · ${att.register.absent} absent · ${att.register.late} late` : "daily register"}
            right={<PChip onClick={() => nav.navigate("dm-conduct", { tab: "attendance" })} title="Open the register">Register</PChip>}
          />
          <div className="h-[168px]">
            {isLoading ? (
              <PSkeleton h={160} />
            ) : attChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={attChart} margin={{ top: 8, right: 6, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="color-mix(in srgb, var(--z) 24%, transparent)" />
                  <XAxis dataKey="name" tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} interval={attTick} />
                  <YAxis domain={attY} tick={{ fontSize: 9, fontWeight: 600, fill: "var(--ink-2)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip wrapperClassName="pc-tip" formatter={(v: number) => [`${v}%`, "Present rate"]} />
                  <Line type="monotone" dataKey="rate" stroke="var(--z)" strokeWidth={2.7}
                    dot={{ r: 2.6, fill: "var(--z)", strokeWidth: 0 }} activeDot={{ r: 4.5 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>The register has not been taken yet</div>
            )}
          </div>
        </PCard>
      </section>

      {/* ---------- conduct · activity · alerts ---------- */}
      <section className="grid gap-3 lg:grid-cols-3 pv-rise-3">
        <PCard tint>
          <PSecHead icon={Flame} title="Conduct" hint="active ticks this year" />
          <div className="flex items-end justify-between gap-2">
            <p className="pv-num pv-title text-[30px] leading-none">{cond ? fmtNum(cond.total) : "—"}</p>
            {cond && cond.last30 > 0 && cond.last30 < cond.total && <PChip tone="warn">{cond.last30} in 30d</PChip>}
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {(["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const).map((sev) => (
              <div key={sev} className="pc pc--tray !rounded-[14px] px-2 py-2 text-center">
                <p className="pv-num text-[15px] font-bold leading-none">{cond?.bySeverity[sev] ?? 0}</p>
                <p className="mt-1 text-[8px] font-extrabold uppercase tracking-[0.11em]" style={{ color: "var(--ink-3)" }}>{sev.slice(0, 3)}</p>
              </div>
            ))}
          </div>
          <PButton variant="ghost" size="sm" className="mt-3 !w-full" icon={ShieldAlert} onClick={() => nav.navigate("dm-conduct")}>
            Conduct center
          </PButton>
        </PCard>

        <PCard>
          <PSecHead icon={ScrollText} title="Recent activity" hint="every write, audited" />
          <div className="pv-scroll max-h-[168px] space-y-0.5 overflow-y-auto pr-1">
            {isLoading && Array.from({ length: 5 }).map((_, i) => <PSkeleton key={i} h={30} className="my-1 !rounded-xl" />)}
            {isError && <p className="py-4 text-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>Activity unavailable — retrying.</p>}
            {(data?.recent ?? []).map((r) => (
              <div key={r.id} className="prow !px-2" title={`${r.detail} · ${r.by}`}>
                <span className="pp pp--mute !px-1.5 !text-[8.5px] shrink-0 max-w-[86px] truncate">{r.action.replace(/_/g, " ").toLowerCase()}</span>
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold">{r.detail}</span>
                <span className="pv-num shrink-0 text-[9.5px]" style={{ color: "var(--ink-3)" }}>{fmtWhen(r.when)}</span>
              </div>
            ))}
            {data && data.recent.length === 0 && (
              <p className="py-4 text-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>No changes recorded yet.</p>
            )}
          </div>
        </PCard>

        <PCard>
          <PSecHead
            icon={Bell}
            title="Notifications"
            hint={data ? `${data.notifications.filter((n) => !n.read).length} unread` : undefined}
            right={<PChip onClick={() => nav.navigate("notifications")} title="Open the notifications inbox">All</PChip>}
          />
          <div className="pv-scroll max-h-[168px] space-y-1 overflow-y-auto pr-1">
            {isLoading && Array.from({ length: 4 }).map((_, i) => <PSkeleton key={i} h={34} />)}
            {(data?.notifications ?? []).slice(0, 6).map((n) => (
              <div key={n.id} className="prow !px-2 !py-1.5" title={n.body}>
                <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full")} style={{ background: n.read ? "color-mix(in srgb, var(--ink) 25%, transparent)" : "var(--z)" }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-bold">{n.title}</p>
                  <p className="pv-num text-[9.5px]" style={{ color: "var(--ink-3)" }}>{fmtWhen(n.createdAt)}</p>
                </div>
              </div>
            ))}
            {data && data.notifications.length === 0 && (
              <p className="py-4 text-center text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>All quiet.</p>
            )}
          </div>
        </PCard>
      </section>

      {/* ---------- publishing ribbon ---------- */}
      {perf && perf.pendingPublish > 0 && (
        <button
          onClick={() => nav.navigate("dm-academics")}
          className="pc pc--tint pc--press flex items-center gap-2.5 w-full px-4 py-3 text-left"
          aria-label={`${perf.pendingPublish} assessments awaiting publishing — open Results`}
        >
          <PGem icon={Images} size="sm" />
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold">
            {perf.pendingPublish} assessments awaiting publishing
          </span>
          <span className="pp pp--warn">{perf.enteredResults} marks entered</span>
        </button>
      )}
    </PScreen>
  );
}
