"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck2, ClipboardCheck, Flame, Search, ShieldAlert, UserSearch, Users,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  DmAvatar, DmButton, DmCard, DmEmpty, DmPill, DmScreen, DmSearch, DmSectionHead, DmSkeleton,
  DmStat, DmTabs, SEVERITY_TONE, fmtDate, fmtNum, fmtPct,
} from "./dm-kit";
import { DmYearPicker } from "./dm-year-picker";

/* ============================================================
   DM CONDUCT — the discipline & register center.
   Two live boards: today's attendance register (every section)
   and the conduct ledger (record, correct, void, history).
   ============================================================ */

type Board = {
  date: string;
  sections: {
    sectionId: string; label: string; gradeLevel: number; classTeacher: string | null;
    roster: number; taken: boolean; present: number; absent: number; late: number; excused: number;
  }[];
};
type Ledger = {
  yearId: string;
  records: {
    id: string; studentId: string; studentName: string; avatarColor: string | null;
    sectionLabel: string; rollNumber: number | null; date: string; severity: string;
    severityLabel: string; reason: string; adminNote: string | null; status: string;
    voidReason: string | null; recordedBy: string; createdAt: string;
  }[];
  rules: { startingScore: number; tiers: { key: string; label: string; weight: number }[] };
};
type ConductBoard = { conduct: { mix: Record<string, number>; total: number; trend: { month: string; count: number }[] } };

export function DmConduct({ initialTab }: { initialTab?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState<string>(initialTab === "attendance" ? "attendance" : initialTab === "record" ? "record" : "ledger");
  const [yearId, setYearId] = React.useState("");
  const [q, setQ] = React.useState("");
  const [date, setDate] = React.useState(new Date().toISOString().slice(0, 10));

  const { data: yearsData } = useQuery<{ years: { id: string; name: string; isCurrent: boolean }[] }>({
    queryKey: ["dm-years-quick"],
    queryFn: () => api("/api/dm/years"),
    staleTime: 60_000,
  });
  const activeYear = yearId || yearsData?.years.find((y) => y.isCurrent)?.id || yearsData?.years[0]?.id || "";

  const { data: board, isLoading: boardLoading } = useQuery<Board>({
    queryKey: ["dm-board", date],
    queryFn: () => api<Board>(`/api/admin/attendance?date=${date}`),
    staleTime: 10_000,
    enabled: tab === "attendance",
  });

  const { data: ledger, isLoading: ledgerLoading } = useQuery<Ledger>({
    queryKey: ["dm-conduct", activeYear],
    queryFn: () => api<Ledger>(`/api/admin/conduct?yearId=${encodeURIComponent(activeYear)}&limit=400`),
    staleTime: 10_000,
    enabled: !!activeYear,
  });

  const filtered = React.useMemo(() => {
    let rows = ledger?.records ?? [];
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter((r) => r.studentName.toLowerCase().includes(needle) || r.reason.toLowerCase().includes(needle) || r.studentId.toLowerCase().includes(needle));
    }
    return rows;
  }, [ledger, q]);

  const boardTotals = React.useMemo(() => {
    const secs = board?.sections ?? [];
    return {
      taken: secs.filter((s) => s.taken).length,
      total: secs.length,
      absent: secs.reduce((n, s) => n + s.absent, 0),
      late: secs.reduce((n, s) => n + s.late, 0),
      present: secs.reduce((n, s) => n + s.present, 0),
    };
  }, [board]);

  const voidRecord = useMutation({
    mutationFn: async (id: string) => {
      const voidReason = window.prompt("Why is this record being voided? (mandatory)");
      if (!voidReason || voidReason.trim().length < 3) throw new Error("Void reason is mandatory");
      return api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id, action: "void", voidReason }) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-conduct"] });
      qc.invalidateQueries({ queryKey: ["dm-overview"] });
      toast({ title: "Record voided", description: "History keeps the original entry." });
    },
    onError: (e: Error) => toast({ title: "Could not void", description: e.message, variant: "destructive" }),
  });

  const severityCounts = React.useMemo(() => {
    const mix: Record<string, number> = { MINOR: 0, MODERATE: 0, MAJOR: 0, SEVERE: 0 };
    for (const r of ledger?.records ?? []) if (r.status === "ACTIVE") mix[r.severity] = (mix[r.severity] ?? 0) + 1;
    return mix;
  }, [ledger]);

  return (
    <DmScreen
      zone="coral"
      overline="Conduct · Attendance"
      title={tab === "attendance" ? "Daily Register" : tab === "record" ? "Record Incident" : "Conduct Ledger"}
      icon={ClipboardCheck}
      pills={
        <>
          <DmYearPicker years={yearsData?.years ?? []} value={activeYear} onChange={setYearId} />
          <DmPill tone="mute">{fmtNum(ledger?.records.filter((r) => r.status === "ACTIVE").length ?? 0)} active ticks</DmPill>
        </>
      }
    >
      <DmTabs
        tabs={[
          { key: "ledger", label: "Ledger", icon: Flame },
          { key: "attendance", label: "Register", icon: CalendarCheck2 },
          { key: "record", label: "Quick record", icon: ShieldAlert },
        ]}
        value={tab}
        onChange={setTab}
        className="dmv-rise"
      />

      {/* ============ LEDGER ============ */}
      {tab === "ledger" && (
        <section className="space-y-3 dmv-rise-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const).map((sev) => (
              <div key={sev} className="dmc dmc--flat dmc--sq !rounded-xl px-3 py-2.5 text-center">
                <p className="dmv-num text-[18px] leading-none text-[color:var(--dmc-ink)]">{severityCounts[sev]}</p>
                <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">{sev}</p>
              </div>
            ))}
          </div>

          <DmSearch value={q} onChange={setQ} placeholder="Search student, code or reason…" id="dm-conduct-search" />

          <DmCard flat className="!p-2 sm:!p-3">
            {ledgerLoading ? (
              <div className="space-y-1.5 p-2">{Array.from({ length: 8 }).map((_, i) => <DmSkeleton key={i} h={54} />)}</div>
            ) : filtered.length === 0 ? (
              <DmEmpty icon={ShieldAlert} title="No conduct records" hint="A clean ledger — or record the first incident." />
            ) : (
              <ul className="dmv-scroll max-h-[64vh]">
                {filtered.slice(0, 200).map((r) => (
                  <li key={r.id} className={cn("dmr", r.status !== "ACTIVE" && "opacity-55")}>
                    <button onClick={() => nav.navigate("dm-student", { studentId: r.studentId, yearId: activeYear })} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" type="button">
                      <DmAvatar name={r.studentName} color={r.avatarColor} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{r.studentName}</span>
                        <span className="dmv-num block truncate text-[9.5px] text-[color:var(--dmc-ink3)]">{r.sectionLabel} · #{r.rollNumber}</span>
                      </span>
                    </button>
                    <DmPill tone={SEVERITY_TONE[r.severity] ?? "mute"} className="shrink-0">{r.severityLabel}</DmPill>
                    <span className="hidden md:block min-w-0 max-w-[280px] flex-1 truncate text-[11px] font-semibold text-[color:var(--dmc-ink2)]" title={`${r.reason} — by ${r.recordedBy}`}>{r.reason}</span>
                    <span className="dmv-num shrink-0 text-[10px] text-[color:var(--dmc-ink3)]">{fmtDate(r.date)}</span>
                    {r.status === "ACTIVE" ? (
                      <button className="dmp dmp--fix cursor-pointer dmv-press shrink-0" onClick={() => voidRecord.mutate(r.id)} type="button" title="Void (needs a reason)">void</button>
                    ) : (
                      <DmPill tone="mute" className="shrink-0">voided</DmPill>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </DmCard>
        </section>
      )}

      {/* ============ ATTENDANCE BOARD ============ */}
      {tab === "attendance" && (
        <section className="space-y-3 dmv-rise-2">
          <div className="flex flex-wrap items-center gap-2">
            <input className="dmf max-w-[170px]" type="date" value={date} max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setDate(e.target.value)} aria-label="Register date" />
            <span className="min-w-0 flex-1" />
            <DmPill tone={boardTotals.taken === boardTotals.total && boardTotals.total > 0 ? "ok" : "warn"} dot>
              {boardTotals.taken}/{boardTotals.total} sections taken
            </DmPill>
            <DmPill tone="fix">{fmtNum(boardTotals.absent)} absent</DmPill>
            <DmPill tone="warn">{fmtNum(boardTotals.late)} late</DmPill>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <DmStat icon={CalendarCheck2} value={boardTotals.taken} label="Registers in" sub={`of ${boardTotals.total}`} />
            <DmStat icon={Users} value={fmtNum(boardTotals.present)} label="Present" />
            <DmStat icon={Flame} value={fmtNum(boardTotals.late)} label="Late" />
            <DmStat icon={ShieldAlert} value={fmtNum(boardTotals.absent)} label="Absent" />
          </div>

          {boardLoading ? (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <DmSkeleton key={i} h={96} />)}</div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {(board?.sections ?? []).map((s) => {
                const rate = s.taken ? Math.round(((s.present + s.late * 0.5 + s.excused * 0.5) / s.roster) * 1000) / 10 : null;
                return (
                  <div key={s.sectionId} className="dmc dmc--sq !p-3.5">
                    <div className="flex items-center gap-2">
                      <p className="dmv-title min-w-0 flex-1 truncate text-[13.5px] text-[color:var(--dmc-ink)]">{s.label}</p>
                      <DmPill tone={s.taken ? "ok" : "warn"} dot>{s.taken ? "taken" : "open"}</DmPill>
                    </div>
                    {s.classTeacher && <p className="mt-0.5 truncate text-[10px] font-semibold text-[color:var(--dmc-ink3)]">{s.classTeacher}</p>}
                    {s.taken ? (
                      <>
                        <div className="mt-2.5 flex items-end justify-between">
                          <span className="dmv-num text-[22px] font-bold leading-none text-[color:var(--dmc-ink)]">{rate != null ? fmtPct(rate) : "—"}</span>
                          <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--dmc-ink3)]">{s.roster} students</span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--z) 10%, transparent)" }}>
                          <div className="h-full rounded-full" style={{ width: `${Math.min(100, rate ?? 0)}%`, background: "var(--z)" }} />
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <DmPill tone="ok">{s.present}P</DmPill>
                          <DmPill tone="warn">{s.late}L</DmPill>
                          <DmPill tone="fix">{s.absent}A</DmPill>
                          <DmPill tone="mute">{s.excused}E</DmPill>
                        </div>
                      </>
                    ) : (
                      <p className="mt-3 text-[11px] font-semibold text-[color:var(--dmc-ink3)]">
                        The homeroom register has not been taken{s.classTeacher ? ` — ${s.classTeacher}` : ""}.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ============ QUICK RECORD ============ */}
      {tab === "record" && <QuickRecorder yearId={activeYear} />}
    </DmScreen>
  );
}

/* ================= quick recorder: pick student → record ================= */
function QuickRecorder({ yearId }: { yearId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const nav = useNav();
  const [q, setQ] = React.useState("");
  const [picked, setPicked] = React.useState<{ id: string; fullName: string; avatarColor: string | null } | null>(null);
  const [severity, setSeverity] = React.useState("MINOR");
  const [reason, setReason] = React.useState("");
  const [date, setDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = React.useState(false);

  const { data: roster } = useQuery<{ students: { id: string; fullName: string; avatarColor: string | null; sectionLabel: string }[] }>({
    queryKey: ["dm-students", yearId, q],
    queryFn: () => api(`/api/dm/students?yearId=${encodeURIComponent(yearId)}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`),
    staleTime: 10_000,
  });

  async function record() {
    if (!picked) { toast({ title: "Pick a student first", variant: "destructive" }); return; }
    if (reason.trim().length < 3) { toast({ title: "A written reason is required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId: picked.id, date, severity, reason }) });
      toast({ title: `Recorded for ${picked.fullName.split(" ")[0]}`, description: "Ready for the next entry." });
      setReason("");
      setPicked(null);
      setQ("");
      qc.invalidateQueries({ queryKey: ["dm-conduct"] });
      qc.invalidateQueries({ queryKey: ["dm-overview"] });
    } catch (e) {
      toast({ title: "Could not record", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <section className="grid gap-3 dmv-rise-2 lg:grid-cols-2">
      <DmCard>
        <DmSectionHead icon={UserSearch} title={picked ? picked.fullName : "1 · Pick the student"} hint={picked ? "tap to change" : "search the roster"} />
        {picked ? (
          <div className="flex items-center gap-3 rounded-2xl p-2.5" style={{ background: "color-mix(in srgb, var(--z) 8%, transparent)" }}>
            <DmAvatar name={picked.fullName} color={picked.avatarColor} />
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-[color:var(--dmc-ink)]">{picked.fullName}</span>
            <button className="dmp dmp--mute cursor-pointer" onClick={() => setPicked(null)} type="button">change</button>
          </div>
        ) : (
          <>
            <DmSearch value={q} onChange={setQ} placeholder="Search name or code…" id="dm-record-search" />
            <div className="dmv-scroll mt-2 max-h-[300px] space-y-0.5">
              {(roster?.students ?? []).slice(0, 30).map((s) => (
                <button key={s.id} className="dmr" onClick={() => setPicked(s)} type="button">
                  <DmAvatar name={s.fullName} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold text-[color:var(--dmc-ink)]">{s.fullName}</span>
                    <span className="dmv-num block truncate text-[9.5px] text-[color:var(--dmc-ink3)]">{s.id}</span>
                  </span>
                  <DmPill tone="mute">{s.sectionLabel}</DmPill>
                </button>
              ))}
              {roster && roster.students.length === 0 && (
                <p className="py-4 text-center text-[11.5px] font-semibold text-[color:var(--dmc-ink3)]">No match.</p>
              )}
            </div>
          </>
        )}
      </DmCard>

      <DmCard>
        <DmSectionHead icon={ShieldAlert} title="2 · The incident" hint="stays ready for the next" />
        <div className="space-y-2.5">
          <div>
            <label className="dmf-label">Severity</label>
            <div className="grid grid-cols-4 gap-1.5">
              {(["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const).map((sev) => (
                <button
                  key={sev}
                  onClick={() => setSeverity(sev)}
                  className={cn("dmp justify-center !py-2 cursor-pointer", severity === sev && "!border-[color:var(--z)] font-extrabold")}
                  style={severity === sev ? { background: "color-mix(in srgb, var(--z) 16%, var(--dmc-base))" } : undefined}
                  type="button"
                  aria-pressed={severity === sev}
                >
                  {sev.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="dmf-label" htmlFor="qr-date">Date</label>
            <input id="qr-date" className="dmf" type="date" max={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="dmf-label" htmlFor="qr-reason">Written reason</label>
            <textarea id="qr-reason" className="dmf !min-h-[80px]" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What happened…" />
          </div>
          <DmButton className="w-full" icon={ShieldAlert} onClick={record} busy={busy} disabled={!picked}>Record incident</DmButton>
          <p className="text-center text-[10px] font-semibold text-[color:var(--dmc-ink3)]">
            The student is notified and the record shows on their report card instantly.
          </p>
        </div>
      </DmCard>
    </section>
  );
}
