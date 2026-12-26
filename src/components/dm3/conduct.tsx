"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays, Check, ChevronDown, ClipboardCheck, DoorOpen, PenLine, Search, ShieldAlert, UserRound,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  PAvatar, PButton, PCard, PChip, PEmpty, PGem, PGlassDialog, PScreen, PSecHead, PSkeleton,
  PSearch, PTabs, SEVERITY_TONE, YearPicker, fmtDate, fmtNum, fmtPct,
} from "./kit";

/* ============================================================
   CONDUCT & ATTENDANCE — the register board + the incident
   ledger. Record ticks in seconds, audit every correction.
   ============================================================ */

type ConductResp = {
  yearId: string;
  records: {
    id: string; studentId: string; studentName: string; avatarColor: string | null;
    sectionId: string | null; sectionLabel: string; rollNumber: number | null;
    date: string; severity: string; severityLabel: string; reason: string; adminNote: string | null;
    status: string; voidReason: string | null; recordedBy: string; createdAt: string;
  }[];
  rules: { startingScore: number; tiers: { key: string; label: string; weight: number }[] };
};
type BoardResp = {
  date: string;
  sections: { sectionId: string; label: string; gradeLevel: number; classTeacher: string | null; roster: number; taken: boolean; present: number; absent: number; late: number; excused: number }[];
};
type StudentsResp = {
  yearId: string;
  grades: { id: string; level: number; name: string; sections: { id: string; label: string; students: number }[] }[];
  students: { id: string; fullName: string; avatarColor: string | null; sectionId: string; sectionLabel: string; gradeLevel: number }[];
};

export function Dm3Conduct({ initialTab }: { initialTab?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [yearId, setYearId] = React.useState("");
  const [tab, setTab] = React.useState(initialTab === "attendance" ? "attendance" : "ledger");
  const [q, setQ] = React.useState("");
  const [severity, setSeverity] = React.useState("ALL");
  const [boardDate, setBoardDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [recordOpen, setRecordOpen] = React.useState(initialTab === "record");

  const { data: studentsData } = useQuery<StudentsResp>({
    queryKey: ["dm-students", "", ""],
    queryFn: () => api<StudentsResp>("/api/dm/students"),
    staleTime: 30_000,
  });

  const conductQ = useQuery<ConductResp>({
    queryKey: ["dm-conduct", yearId, severity],
    queryFn: () => {
      const p = new URLSearchParams();
      if (yearId) p.set("yearId", yearId);
      if (severity !== "ALL") p.set("status", severity);
      return api<ConductResp>(`/api/admin/conduct?${p}`);
    },
    staleTime: 10_000,
  });

  const boardQ = useQuery<BoardResp>({
    queryKey: ["dm-attendance-board", boardDate],
    queryFn: () => api<BoardResp>(`/api/admin/attendance?date=${encodeURIComponent(boardDate)}`),
    staleTime: 10_000,
  });

  const activeYear = yearId || conductQ.data?.yearId || "";

  const rows = React.useMemo(() => {
    let list = conductQ.data?.records ?? [];
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      list = list.filter((r) => r.studentName.toLowerCase().includes(needle) || r.reason.toLowerCase().includes(needle) || r.sectionLabel.toLowerCase().includes(needle));
    }
    if (severity !== "ALL") list = list.filter((r) => r.severity === severity);
    return list;
  }, [conductQ.data, q, severity]);

  const bySeverity = React.useMemo(() => {
    const m: Record<string, number> = { MINOR: 0, MODERATE: 0, MAJOR: 0, SEVERE: 0 };
    for (const r of conductQ.data?.records ?? []) if (r.status === "ACTIVE") m[r.severity] = (m[r.severity] ?? 0) + 1;
    return m;
  }, [conductQ.data]);

  const board = boardQ.data?.sections ?? [];
  const boardTaken = board.filter((s) => s.taken);
  const boardTotals = board.reduce((acc, s) => ({ present: acc.present + s.present, absent: acc.absent + s.absent, late: acc.late + s.late, excused: acc.excused + s.excused }), { present: 0, absent: 0, late: 0, excused: 0 });
  const boardRate = boardTaken.length ? Math.round(((boardTotals.present + boardTotals.late * 0.5 + boardTotals.excused * 0.5) / (boardTotals.present + boardTotals.absent + boardTotals.late + boardTotals.excused)) * 1000) / 10 : null;

  return (
    <PScreen
      zone="coral"
      overline="Director · School life"
      title="Conduct & Attendance"
      icon={ShieldAlert}
      pills={
        <>
          <YearPicker yearId={activeYear} onChange={setYearId} zone="coral" />
          <PChip dot>{conductQ.data ? `${fmtNum(conductQ.data.records.filter((r) => r.status === "ACTIVE").length)} active ticks` : "…"}</PChip>
        </>
      }
    >
      {/* ---------- record CTA ---------- */}
      <section className="pc pc--tint flex flex-wrap items-center gap-3 p-4 pv-rise">
        <PGem icon={PenLine} solid />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-bold">Record an incident</p>
          <p className="text-[11px] font-semibold" style={{ color: "var(--ink-2)" }}>Dated · severity-graded · written reason · audited</p>
        </div>
        <PButton icon={PenLine} onClick={() => setRecordOpen(true)}>New incident</PButton>
      </section>

      <PTabs
        className="pv-rise-2"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "ledger", label: "Incidents", icon: ShieldAlert, badge: conductQ.data?.records.filter((r) => r.status === "ACTIVE").length || undefined },
          { key: "attendance", label: "Register board", icon: ClipboardCheck },
        ]}
      />

      {/* ================= LEDGER ================= */}
      {tab === "ledger" && (
        <>
          <section className="grid grid-cols-4 gap-2.5 pv-rise-2">
            {(["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const).map((sev) => {
              const zone = { MINOR: "honey", MODERATE: "tang", MAJOR: "coral", SEVERE: "fuchsia" } as const;
              const label = { MINOR: "Minor", MODERATE: "Moderate", MAJOR: "Major", SEVERE: "Severe" } as const;
              return (
                <button key={sev} className={cn("pc pstat pz--" + zone[sev])} onClick={() => setSeverity(severity === sev ? "ALL" : sev)} aria-pressed={severity === sev}>
                  <b className="pstat-num">{bySeverity[sev] ?? 0}</b>
                  <span className="pstat-label">{label[sev]}</span>
                  {severity === sev && <span className="pstat-sub">filtered</span>}
                </button>
              );
            })}
          </section>

          <section className="flex flex-wrap items-center gap-2 pv-rise-2">
            <PSearch value={q} onChange={setQ} placeholder="Search student, class or reason…" className="flex-1 min-w-[180px]" />
            <PChip tone={severity === "ALL" ? undefined : "info"} onClick={() => setSeverity("ALL")}>
              All severities <ChevronDown className="h-3 w-3" />
            </PChip>
          </section>

          <PCard className="p-2 sm:p-3 pv-rise-3">
            {conductQ.isLoading ? (
              <div className="space-y-2 p-1">{Array.from({ length: 6 }).map((_, i) => <PSkeleton key={i} h={52} className="!rounded-2xl" />)}</div>
            ) : rows.length === 0 ? (
              <PEmpty icon={ShieldAlert} title={q ? "No matches" : "Clean slate"} hint={q ? "Try another search." : "No conduct ticks recorded this year."} />
            ) : (
              <div className="pv-scroll max-h-[62vh] overflow-y-auto pr-1 space-y-0.5">
                {rows.map((r) => (
                  <LedgerRow key={r.id} rec={r} onSaved={() => conductQ.refetch()} />
                ))}
              </div>
            )}
          </PCard>
        </>
      )}

      {/* ================= REGISTER BOARD ================= */}
      {tab === "attendance" && (
        <>
          <section className="flex flex-wrap items-center gap-2 pv-rise-2">
            <PGem icon={CalendarDays} size="sm" />
            <input
              type="date"
              className="pf !w-[160px]"
              value={boardDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setBoardDate(e.target.value)}
              aria-label="Register date"
            />
            <span className="flex-1" />
            {boardTaken.length === 0 ? (
              <PChip tone="mute">No registers taken for this date</PChip>
            ) : (
              <>
                <PChip tone={boardRate != null && boardRate >= 90 ? "ok" : "warn"} dot>{fmtPct(boardRate)} present</PChip>
                <PChip tone="fix">{fmtNum(boardTotals.absent)} absent</PChip>
                <PChip tone="warn">{fmtNum(boardTotals.late)} late</PChip>
              </>
            )}
          </section>

          <PCard className="p-2 sm:p-3 pv-rise-3">
            {boardQ.isLoading ? (
              <div className="space-y-2 p-1">{Array.from({ length: 8 }).map((_, i) => <PSkeleton key={i} h={44} className="!rounded-2xl" />)}</div>
            ) : (
              <div className="pv-scroll max-h-[62vh] overflow-y-auto pr-1 space-y-0.5">
                {board.map((s) => {
                  const rate = s.taken && s.roster ? Math.round(((s.present + s.late * 0.5 + s.excused * 0.5) / Math.max(s.present + s.absent + s.late + s.excused, 1)) * 1000) / 10 : null;
                  return (
                    <div key={s.sectionId} className="prow !py-2">
                      <span className="pgem pgem--sm"><DoorOpen className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                      <span className="pv-num w-[64px] shrink-0 text-[12.5px] font-bold">{s.label.replace("Grade ", "")}</span>
                      <span className="pv-num hidden md:block w-[110px] shrink-0 truncate text-[10px]" style={{ color: "var(--ink-3)" }}>{s.classTeacher ?? "—"}</span>
                      {!s.taken ? (
                        <PChip tone="mute">not taken</PChip>
                      ) : (
                        <>
                          <div className="pmeter min-w-0 flex-1 max-w-[140px]"><span style={{ width: `${Math.min(100, rate ?? 0)}%` }} /></div>
                          <span className="pv-num w-[46px] text-right text-[11.5px] font-bold">{fmtPct(rate)}</span>
                          <span className="pv-num hidden sm:block w-[34px] text-right text-[10.5px]" style={{ color: "var(--ink-3)" }} title="absent">{s.absent}a</span>
                          <span className="pv-num hidden sm:block w-[34px] text-right text-[10.5px]" style={{ color: "var(--ink-3)" }} title="late">{s.late}l</span>
                        </>
                      )}
                      <span className="pv-num shrink-0 text-[10px]" style={{ color: "var(--ink-3)" }}>{s.roster}p</span>
                    </div>
                  );
                })}
              </div>
            )}
          </PCard>
        </>
      )}

      {/* ---------- the quick recorder ---------- */}
      <RecordIncidentDialog
        open={recordOpen}
        onOpenChange={setRecordOpen}
        students={studentsData?.students ?? []}
        onSaved={() => {
          conductQ.refetch();
          qc.invalidateQueries({ queryKey: ["dm-overview"] });
        }}
      />
    </PScreen>
  );
}

/* ================= ledger row ================= */
function LedgerRow({ rec, onSaved }: { rec: ConductResp["records"][number]; onSaved: () => void }) {
  const nav = useNav();
  const { toast } = useToast();
  const [editOpen, setEditOpen] = React.useState(false);
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [reason, setReason] = React.useState(rec.reason);
  const [severity, setSeverity] = React.useState(rec.severity);
  const [date, setDate] = React.useState(rec.date.slice(0, 10));
  const [auditNote, setAuditNote] = React.useState("");
  const [voidReason, setVoidReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function saveEdit() {
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: rec.id, action: "edit", date, severity, reason, auditNote }) });
      toast({ title: "Incident corrected" });
      setEditOpen(false);
      onSaved();
    } catch (e) {
      toast({ title: "Correction failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }
  async function doVoid() {
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: rec.id, action: "void", voidReason }) });
      toast({ title: "Incident voided" });
      setVoidOpen(false);
      onSaved();
    } catch (e) {
      toast({ title: "Void failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <div className={cn("prow", rec.status === "VOIDED" && "opacity-55")}>
        <PAvatar name={rec.studentName} color={rec.avatarColor} size="sm" />
        <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => nav.navigate("dm-student", { studentId: rec.studentId })} type="button" aria-label={`Open ${rec.studentName}`}>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-bold">{rec.studentName}</span>
            <span className="pv-num block truncate text-[10px]" style={{ color: "var(--ink-3)" }}>{rec.sectionLabel}{rec.reason ? ` · ${rec.reason}` : ""}</span>
          </span>
        </button>
        <span className="pv-num w-[78px] shrink-0 text-right text-[10px] font-bold" style={{ color: "var(--ink-2)" }}>{fmtDate(rec.date).slice(0, 6)}</span>
        <span className={cn("pp !h-[20px] !text-[9px] shrink-0", SEVERITY_TONE[rec.severity] === "fix" ? "pp--fix" : "pp--warn")}>{rec.severityLabel}</span>
        {rec.status === "VOIDED" ? (
          <PChip tone="mute">voided</PChip>
        ) : (
          <>
            <button className="pbtn pbtn--ghost pbtn--sm !min-h-[26px]" onClick={() => setEditOpen(true)} type="button">Edit</button>
            <button className="pbtn pbtn--ghost pbtn--sm !min-h-[26px]" onClick={() => setVoidOpen(true)} type="button" style={{ color: "#dc2626" }}>Void</button>
          </>
        )}
      </div>

      <PGlassDialog open={editOpen} onOpenChange={setEditOpen} title={`Correct · ${rec.studentName.split(" ")[0]}`} icon={PenLine} zone="honey">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="pf-label" htmlFor="le-date">Date</label>
            <input id="le-date" className="pf" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="pf-label" htmlFor="le-sev">Severity</label>
            <select id="le-sev" className="pf" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="MINOR">Minor</option><option value="MODERATE">Moderate</option>
              <option value="MAJOR">Major</option><option value="SEVERE">Severe</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="pf-label" htmlFor="le-reason">Reason</label>
            <input id="le-reason" className="pf" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="pf-label" htmlFor="le-note">Audit note (required)</label>
            <input id="le-note" className="pf" value={auditNote} onChange={(e) => setAuditNote(e.target.value)} placeholder="Why is this being corrected?" />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <PButton variant="ghost" onClick={() => setEditOpen(false)}>Cancel</PButton>
          <PButton onClick={saveEdit} busy={busy}>Save correction</PButton>
        </div>
      </PGlassDialog>

      <PGlassDialog open={voidOpen} onOpenChange={setVoidOpen} title={`Void · ${rec.studentName.split(" ")[0]}?`} icon={ShieldAlert} zone="coral">
        <p className="mb-3 text-[12.5px] font-semibold" style={{ color: "var(--ink-2)" }}>Voiding keeps the audit trail but removes the tick from the score. A reason is mandatory.</p>
        <label className="pf-label" htmlFor="lv-input">Void reason (required)</label>
        <input id="lv-input" className="pf" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Recorded in the audit log" />
        <div className="mt-4 flex justify-end gap-2">
          <PButton variant="ghost" onClick={() => setVoidOpen(false)}>Cancel</PButton>
          <PButton variant="danger" onClick={doVoid} busy={busy}>Void incident</PButton>
        </div>
      </PGlassDialog>
    </>
  );
}

/* ================= the quick recorder (global) ================= */
function RecordIncidentDialog({ open, onOpenChange, students, onSaved }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  students: StudentsResp["students"];
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [studentQ, setStudentQ] = React.useState("");
  const [picked, setPicked] = React.useState<StudentsResp["students"][number] | null>(null);
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [severity, setSeverity] = React.useState("MINOR");
  const [reason, setReason] = React.useState("");
  const [adminNote, setAdminNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");

  const filtered = React.useMemo(() => {
    if (!studentQ.trim()) return [];
    const needle = studentQ.trim().toLowerCase();
    return students.filter((s) => s.fullName.toLowerCase().includes(needle) || s.id.toLowerCase().includes(needle)).slice(0, 6);
  }, [students, studentQ]);

  async function record() {
    if (!picked) { setErr("Pick the student first."); return; }
    if (reason.trim().length < 3) { setErr("A written reason is required (3–240 characters)."); return; }
    setErr("");
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId: picked.id, date, severity, reason, adminNote: adminNote || undefined }) });
      toast({ title: "Incident recorded", description: `${picked.fullName.split(" ")[0]} · ${severity.toLowerCase()}` });
      setReason(""); setAdminNote(""); setPicked(null); setStudentQ("");
      onSaved();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not record", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title="Record an incident" icon={ShieldAlert} zone="coral">
      {/* the student finder */}
      {picked ? (
        <div className="pc pc--tint flex items-center gap-2.5 p-3 mb-3">
          <PAvatar name={picked.fullName} color={picked.avatarColor} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold">{picked.fullName}</p>
            <p className="pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>{picked.id} · {picked.sectionLabel}</p>
          </div>
          <PButton size="sm" variant="ghost" onClick={() => { setPicked(null); setStudentQ(""); }}>Change</PButton>
        </div>
      ) : (
        <div className="mb-3">
          <label className="pf-label" htmlFor="ri-student">Find the student</label>
          <PSearch value={studentQ} onChange={setStudentQ} placeholder="Type a name or code…" autoFocus />
          {filtered.length > 0 && (
            <div className="pc pc--tray mt-2 p-1.5 space-y-0.5">
              {filtered.map((s) => (
                <button key={s.id} className="prow" onClick={() => { setPicked(s); setStudentQ(""); }} type="button">
                  <PAvatar name={s.fullName} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold">{s.fullName}</span>
                    <span className="pv-num block text-[10px]" style={{ color: "var(--ink-3)" }}>{s.id} · {s.sectionLabel}</span>
                  </span>
                  <Check className="h-3.5 w-3.5" style={{ color: "var(--z)" }} strokeWidth={2.6} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        <div>
          <label className="pf-label" htmlFor="ri-date">Date</label>
          <input id="ri-date" className="pf" type="date" max={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="pf-label" htmlFor="ri-sev">Severity</label>
          <select id="ri-sev" className="pf" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="MINOR">Minor</option><option value="MODERATE">Moderate</option>
            <option value="MAJOR">Major</option><option value="SEVERE">Severe</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="pf-label" htmlFor="ri-reason">Written reason (required)</label>
          <input id="ri-reason" className="pf" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What happened — shown on the report card" />
        </div>
        <div className="sm:col-span-2">
          <label className="pf-label" htmlFor="ri-note">Internal note (optional)</label>
          <input id="ri-note" className="pf" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Never shown to students or guardians" />
        </div>
      </div>
      {err && <p role="alert" className="pp pp--fix !h-auto w-full mt-3 !justify-start" style={{ whiteSpace: "normal" }}>{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={() => onOpenChange(false)}>Cancel</PButton>
        <PButton icon={ShieldAlert} onClick={record} busy={busy} disabled={!picked}>Record</PButton>
      </div>
    </PGlassDialog>
  );
}
