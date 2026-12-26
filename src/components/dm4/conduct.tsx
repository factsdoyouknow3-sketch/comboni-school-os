"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays, CalendarRange, Check, ChevronDown, ClipboardCheck, DoorOpen, PenLine, SearchX, ShieldAlert,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  fmtDate, fmtNum, fmtPct, fmtWhen, SEVERITY_LABEL, SEVERITY_TONE, todayKey,
  TAvatar, TBtn, TCard, TChip, TDialog, TEmpty, TErr, TField, TGem, TMeter, TSkel, TScreen, TSearch,
  TTabs, YearPicker, useYears,
} from "./kit";

/* ============================================================
   DM4 CONDUCT — the incidents ledger + the daily register
   board. Record ticks in seconds; every correction and void
   is audited with a written reason.
   ============================================================ */

type ConductRecord = {
  id: string; studentId: string; studentName: string; avatarColor: string | null; studentStatus: string;
  sectionId: string | null; sectionLabel: string; rollNumber: number | null;
  date: string; severity: string; severityLabel: string; reason: string; adminNote: string | null;
  status: string; voidReason: string | null; recordedBy: string; createdAt: string; updatedAt: string;
};
type ConductResp = {
  yearId: string; records: ConductRecord[];
  rules: { startingScore: number; tiers: { key: string; label: string; weight: number }[] };
};
type BoardSection = {
  sectionId: string; label: string; gradeLevel: number; classTeacher: string | null; roster: number;
  taken: boolean; present: number; absent: number; late: number; excused: number;
};
type BoardResp = { date: string; yearId: string; sections: BoardSection[] };
type PickStudent = { id: string; fullName: string; avatarColor: string | null; sectionId: string; sectionLabel: string; gradeLevel: number };
type Sev = "ALL" | "MINOR" | "MODERATE" | "MAJOR" | "SEVERE";
type Tab = "incidents" | "register";

const SEVS = ["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const;
const SEV_OPTIONS = SEVS.map((k) => ({ value: k, label: SEVERITY_LABEL[k] }));

function invalidateConduct(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["dm4-conduct"] });
  qc.invalidateQueries({ queryKey: ["dm4-overview"] });
  qc.invalidateQueries({ queryKey: ["dm4-student"] });
}

/* date input with label — needs min/max as yyyy-mm-dd strings */
function DateField({ id, label, value, onChange, min, max }: {
  id: string; label: string; value: string; onChange: (v: string) => void; min?: string; max?: string;
}) {
  return (
    <div className="min-w-0">
      <label className="tfield-label" htmlFor={id}>{label}</label>
      <input id={id} type="date" className="tfield" value={value} min={min} max={max}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Dm4Conduct({ initialTab, record }: { initialTab?: string; record?: number }) {
  const years = useYears();
  const currentYearId = years.data?.find((y) => y.isCurrent)?.id;
  const [yearId, setYearId] = useState("");
  const activeYear = yearId || currentYearId || "";
  const [tab, setTab] = useState<Tab>(initialTab === "register" ? "register" : "incidents");
  const [recordOpen, setRecordOpen] = useState(!!record);
  const [sev, setSev] = useState<Sev>("ALL");
  const [q, setQ] = useState("");
  const [boardDate, setBoardDate] = useState<string>(() => todayKey());

  const conductQ = useQuery<ConductResp>({
    queryKey: ["dm4-conduct", activeYear],
    queryFn: () => api<ConductResp>(`/api/admin/conduct?yearId=${encodeURIComponent(activeYear)}&limit=300`),
    enabled: years.isSuccess,
    staleTime: 10_000,
  });
  const boardQ = useQuery<BoardResp>({
    queryKey: ["dm4-register", activeYear, boardDate],
    queryFn: () => api<BoardResp>(`/api/admin/attendance?date=${encodeURIComponent(boardDate)}&yearId=${encodeURIComponent(activeYear)}`),
    enabled: years.isSuccess && tab === "register",
    staleTime: 10_000,
  });

  const rows = useMemo(() => {
    let list = conductQ.data?.records ?? [];
    if (sev !== "ALL") list = list.filter((r) => r.severity === sev);
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      list = list.filter((r) => r.studentName.toLowerCase().includes(needle) || r.reason.toLowerCase().includes(needle) || r.sectionLabel.toLowerCase().includes(needle));
    }
    return list;
  }, [conductQ.data, sev, q]);

  const bySeverity = useMemo(() => {
    const m: Record<string, number> = { MINOR: 0, MODERATE: 0, MAJOR: 0, SEVERE: 0 };
    for (const r of conductQ.data?.records ?? []) if (r.status === "ACTIVE") m[r.severity] = (m[r.severity] ?? 0) + 1;
    return m;
  }, [conductQ.data]);
  const activeCount = (conductQ.data?.records ?? []).filter((r) => r.status === "ACTIVE").length;
  const voidedCount = (conductQ.data?.records ?? []).length - activeCount;

  const board = boardQ.data?.sections ?? [];
  const boardTaken = board.filter((s) => s.taken);
  const boardTotals = board.reduce(
    (acc, s) => ({ present: acc.present + s.present, absent: acc.absent + s.absent, late: acc.late + s.late, excused: acc.excused + s.excused }),
    { present: 0, absent: 0, late: 0, excused: 0 },
  );
  const boardMarks = boardTotals.present + boardTotals.absent + boardTotals.late + boardTotals.excused;
  const boardRate = boardTaken.length && boardMarks
    ? Math.round(((boardTotals.present + boardTotals.late * 0.5 + boardTotals.excused * 0.5) / boardMarks) * 1000) / 10
    : null;
  const yearStart = years.data?.find((y) => y.id === activeYear)?.startDate?.slice(0, 10);

  return (
    <TScreen zone="coral" overline="Director Mode · Conduct" title="Conduct & Attendance" icon={ClipboardCheck}
      sub={conductQ.data ? `${activeCount} active ticks · ${voidedCount} voided · ${activeYear}` : undefined}
      pills={
        <>
          <TChip tone={activeCount > 0 ? "warn" : "ok"} dot>{activeCount} active</TChip>
          <TBtn size="sm" icon={PenLine} onClick={() => setRecordOpen(true)}>Record</TBtn>
        </>
      }
    >
      {/* year rail */}
      <div className="tcard mt-4 p-3 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 min-w-0">
          <TGem icon={CalendarRange} sm soft />
          <span className="tv-eyebrow">Academic year</span>
        </span>
        <div className="w-[160px]">
          <YearPicker years={years.data ?? []} value={activeYear} onChange={setYearId} currentYearId={currentYearId} compact />
        </div>
        {activeYear && (
          <TChip tone={activeYear === currentYearId ? "ok" : "info"} dot>
            {activeYear === currentYearId ? "live school year" : "viewing history"}
          </TChip>
        )}
      </div>

      {/* the quick recorder CTA */}
      <div className="tcard mt-3 p-4 flex flex-wrap items-center gap-3">
        <TGem icon={PenLine} />
        <div className="min-w-0 flex-1">
          <p className="font-bricolage font-[800] text-[14px] leading-tight">Record an incident</p>
          <p className="tv-sub">Dated · severity-graded · written reason · audited</p>
        </div>
        <TBtn icon={PenLine} onClick={() => setRecordOpen(true)}>New incident</TBtn>
      </div>

      {/* tabs */}
      <div className="mt-4 overflow-x-auto tv-scroll pb-1">
        <TTabs value={tab} onChange={setTab} ariaLabel="Conduct sections" items={[
          { key: "incidents", label: "Incidents", icon: ShieldAlert, count: activeCount || undefined },
          { key: "register", label: "Register board", icon: ClipboardCheck },
        ]} />
      </div>

      {/* ================= INCIDENTS ================= */}
      {tab === "incidents" && (
        <>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by severity">
            <button type="button" className={`tkey ${sev === "ALL" ? "tkey--on" : ""}`} onClick={() => setSev("ALL")} aria-pressed={sev === "ALL"}>
              All · {conductQ.data?.records.length ?? 0}
            </button>
            {SEVS.map((k) => (
              <button key={k} type="button" className={`tkey ${sev === k ? "tkey--on" : ""}`}
                onClick={() => setSev(sev === k ? "ALL" : k)} aria-pressed={sev === k}>
                {SEVERITY_LABEL[k]} · {bySeverity[k] ?? 0}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[200px]">
              <TSearch value={q} onChange={setQ} placeholder="Search student, class or reason…" />
            </div>
            {(sev !== "ALL" || q) && <TChip tone="info" onClick={() => { setSev("ALL"); setQ(""); }}>clear filters</TChip>}
          </div>

          {conductQ.isLoading ? (
            <div className="mt-3 flex flex-col gap-2">{Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={62} />)}</div>
          ) : conductQ.isError ? (
            <div className="mt-3"><TErr msg={(conductQ.error as Error).message} retry={() => conductQ.refetch()} /></div>
          ) : rows.length === 0 ? (
            <div className="mt-3">
              <TEmpty icon={q || sev !== "ALL" ? SearchX : ShieldAlert}
                cap={q || sev !== "ALL" ? "No matches" : "Clean slate"}
                sub={q || sev !== "ALL" ? "Try another search or severity." : "No conduct ticks recorded this year."}
                action={q || sev !== "ALL" ? <TBtn size="sm" variant="ghost" onClick={() => { setQ(""); setSev("ALL"); }}>Clear</TBtn> : undefined} />
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-2 max-h-[62vh] overflow-y-auto tv-scroll pr-1">
              {rows.map((r) => <LedgerRow key={r.id} rec={r} yearId={activeYear} />)}
            </div>
          )}
        </>
      )}

      {/* ================= REGISTER BOARD ================= */}
      {tab === "register" && (
        <>
          <div className="tbar mt-4">
            <TGem icon={CalendarDays} sm soft />
            <input type="date" className="tfield !w-[150px]" value={boardDate} min={yearStart} max={todayKey()}
              onChange={(e) => setBoardDate(e.target.value)} aria-label="Register date" />
            <span className="flex-1" />
            {boardQ.data && (boardTaken.length === 0 ? (
              <TChip tone="mute" dot>no registers taken</TChip>
            ) : (
              <>
                <TChip tone={boardRate != null && boardRate >= 90 ? "ok" : "warn"} dot>{fmtPct(boardRate)} present</TChip>
                <TChip tone="fix">{fmtNum(boardTotals.absent)} absent</TChip>
                <TChip tone="warn">{fmtNum(boardTotals.late)} late</TChip>
              </>
            ))}
          </div>

          {boardQ.isLoading ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={150} />)}</div>
          ) : boardQ.isError ? (
            <div className="mt-3"><TErr msg={(boardQ.error as Error).message} retry={() => boardQ.refetch()} /></div>
          ) : board.length === 0 ? (
            <div className="mt-3"><TEmpty icon={DoorOpen} cap="No classes" sub="No sections exist for this year yet." /></div>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {board.map((s) => <RegisterCard key={s.sectionId} s={s} />)}
            </div>
          )}
        </>
      )}

      {recordOpen && <RecordDialog onClose={() => setRecordOpen(false)} yearId={activeYear} />}
    </TScreen>
  );
}

/* ================= one ledger row ================= */
function LedgerRow({ rec, yearId }: { rec: ConductRecord; yearId: string }) {
  const nav = useNav();
  const [open, setOpen] = useState(false);
  const [editFor, setEditFor] = useState<ConductRecord | null>(null);
  const [voidFor, setVoidFor] = useState<ConductRecord | null>(null);
  const voided = rec.status === "VOIDED";
  const openProfile = () => nav.navigate("dm-student", { studentId: rec.studentId, yearId });
  return (
    <div className={`tcard p-3 ${voided ? "opacity-[0.85]" : ""}`}>
      <div role="button" tabIndex={0} aria-expanded={open} aria-label={`Incident details — ${rec.studentName}`}
        className="flex items-center gap-2.5 cursor-pointer"
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(!open); } }}>
        <TAvatar name={rec.studentName} color={rec.avatarColor} size="sm" onClick={openProfile} title={`Open ${rec.studentName}`} />
        <span className="min-w-0 flex-1">
          <button type="button" onClick={(e) => { e.stopPropagation(); openProfile(); }}
            className={`block max-w-full truncate font-[700] text-[13px] text-left hover:underline ${voided ? "line-through" : ""}`}
            aria-label={`Open ${rec.studentName}`}>
            {rec.studentName}
          </button>
          <span className="block truncate text-[11px] text-[var(--tv-ink-3)]"
            title={voided ? `Voided — ${rec.voidReason ?? ""}` : rec.reason}>
            {rec.sectionLabel}{voided ? " · voided" : rec.reason ? ` · ${rec.reason}` : ""}
          </span>
        </span>
        <span className="tv-num text-[10px] font-[700] text-[var(--tv-ink-2)] shrink-0 hidden sm:block" title={fmtDate(rec.date)}>{fmtDate(rec.date).slice(0, 6)}</span>
        <TChip tone={SEVERITY_TONE[rec.severity] ?? "info"}>{rec.severityLabel}</TChip>
        <ChevronDown className={`h-4 w-4 text-[var(--tv-ink-3)] shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`} strokeWidth={2.2} aria-hidden />
      </div>

      {open && (
        <div className="mt-3 pt-3 border-t border-[var(--tv-edge)] flex flex-col gap-2.5">
          <div>
            <p className="tv-eyebrow mb-1">Reason</p>
            <p className="text-[12.5px] text-[var(--tv-ink-2)] leading-relaxed">{rec.reason}</p>
          </div>
          {rec.adminNote && (
            <div>
              <p className="tv-eyebrow mb-1">Internal note</p>
              <p className="text-[12.5px] text-[var(--tv-ink-2)] leading-relaxed">{rec.adminNote}</p>
            </div>
          )}
          {voided && (
            <div>
              <p className="tv-eyebrow mb-1">Void reason</p>
              <p className="text-[12.5px] text-[var(--tv-ink-2)] leading-relaxed">{rec.voidReason ?? "—"}</p>
            </div>
          )}
          <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)]">Recorded by {rec.recordedBy} · updated {fmtWhen(rec.updatedAt)}</p>
          {!voided && (
            <div className="flex justify-end gap-2">
              <TBtn size="sm" variant="ghost" icon={PenLine} onClick={() => setEditFor(rec)}>Edit</TBtn>
              <TBtn size="sm" variant="danger" icon={ShieldAlert} onClick={() => setVoidFor(rec)}>Void</TBtn>
            </div>
          )}
        </div>
      )}

      {editFor && <EditDialog key={editFor.id} rec={editFor} onClose={() => setEditFor(null)} />}
      {voidFor && <VoidDialog key={voidFor.id} rec={voidFor} onClose={() => setVoidFor(null)} />}
    </div>
  );
}

/* ================= edit with mandatory audit note ================= */
function EditDialog({ rec, onClose }: { rec: ConductRecord; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [date, setDate] = useState(rec.date.slice(0, 10));
  const [severity, setSeverity] = useState(rec.severity);
  const [reason, setReason] = useState(rec.reason);
  const [adminNote, setAdminNote] = useState(rec.adminNote ?? "");
  const [auditNote, setAuditNote] = useState("");

  const save = useMutation({
    mutationFn: () => api("/api/admin/conduct", {
      method: "PATCH",
      body: JSON.stringify({ id: rec.id, action: "edit", date, severity, reason: reason.trim(), adminNote: adminNote.trim(), auditNote: auditNote.trim() }),
    }),
    onSuccess: () => {
      invalidateConduct(qc);
      toast({ title: "Correction saved", description: "The audit note is on file." });
      onClose();
    },
    onError: (e) => toast({ title: "Correction failed", description: (e as Error).message, variant: "destructive" }),
  });
  const valid = !!date && auditNote.trim().length >= 3 && reason.trim().length >= 3 && reason.trim().length <= 240;

  return (
    <TDialog open onOpenChange={(v) => !v && onClose()} icon={PenLine} zone="amber" size="lg"
      title={`Correct · ${rec.studentName.split(" ")[0]}`} sub="Every correction needs an audit note"
      footer={
        <>
          <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
          <TBtn icon={PenLine} disabled={!valid} busy={save.isPending} onClick={() => save.mutate()}>Save correction</TBtn>
        </>
      }>
      <div className="grid gap-3 sm:grid-cols-2">
        <DateField id="cc-date" label="Date" value={date} onChange={setDate} max={todayKey()} />
        <TField label="Severity" type="select" value={severity} onChange={setSeverity} options={SEV_OPTIONS} />
        <TField className="sm:col-span-2" label="Written reason" type="textarea" rows={2} value={reason} onChange={setReason}
          hint="3–240 characters · shown on the report card" />
        <TField className="sm:col-span-2" label="Internal note" type="textarea" rows={2} value={adminNote} onChange={setAdminNote}
          hint="Optional · never shown to students or guardians" />
        <TField className="sm:col-span-2" label="Audit note (required)" type="textarea" rows={2} value={auditNote} onChange={setAuditNote}
          placeholder="Why is this being corrected?" hint="Mandatory — written to the audit log" />
      </div>
    </TDialog>
  );
}

/* ================= void with mandatory reason ================= */
function VoidDialog({ rec, onClose }: { rec: ConductRecord; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [voidReason, setVoidReason] = useState("");

  const go = useMutation({
    mutationFn: () => api("/api/admin/conduct", {
      method: "PATCH",
      body: JSON.stringify({ id: rec.id, action: "void", voidReason: voidReason.trim() }),
    }),
    onSuccess: () => {
      invalidateConduct(qc);
      toast({ title: "Incident voided", description: "The tick stops counting; the audit trail stays." });
      onClose();
    },
    onError: (e) => toast({ title: "Void failed", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <TDialog open onOpenChange={(v) => !v && onClose()} icon={ShieldAlert} zone="rose"
      title={`Void · ${rec.studentName.split(" ")[0]}?`} sub="Kept in the audit trail — removed from the conduct score"
      footer={
        <>
          <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
          <TBtn variant="danger" icon={ShieldAlert} disabled={voidReason.trim().length < 3} busy={go.isPending} onClick={() => go.mutate()}>Void incident</TBtn>
        </>
      }>
      <TField label="Void reason (required)" type="textarea" rows={3} value={voidReason} onChange={setVoidReason}
        placeholder="Recorded in the audit log" hint="3–240 characters · mandatory" />
    </TDialog>
  );
}

/* ================= the quick recorder (global) ================= */
function RecordDialog({ onClose, yearId }: { onClose: () => void; yearId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [lookup, setLookup] = useState("");
  const [debounced, setDebounced] = useState("");
  const [picked, setPicked] = useState<PickStudent | null>(null);
  const [date, setDate] = useState(todayKey());
  const [severity, setSeverity] = useState("MINOR");
  const [reason, setReason] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(lookup.trim()), 250);
    return () => clearTimeout(t);
  }, [lookup]);

  const found = useQuery<{ students: PickStudent[] }>({
    queryKey: ["dm4-conduct-picker", yearId, debounced],
    queryFn: () => api<{ students: PickStudent[] }>(`/api/dm/students?yearId=${encodeURIComponent(yearId)}&q=${encodeURIComponent(debounced)}`),
    enabled: !picked && debounced.length > 0,
    staleTime: 15_000,
  });

  const save = useMutation({
    mutationFn: () => api("/api/admin/conduct", {
      method: "POST",
      body: JSON.stringify({ studentId: picked!.id, date, severity, reason: reason.trim(), adminNote: adminNote.trim() || undefined }),
    }),
    onSuccess: () => {
      invalidateConduct(qc);
      toast({ title: "Incident recorded", description: `${picked!.fullName.split(" ")[0]} · ${SEVERITY_LABEL[severity] ?? severity.toLowerCase()}` });
      onClose();
    },
    onError: (e) => toast({ title: "Could not record", description: (e as Error).message, variant: "destructive" }),
  });

  function submit() {
    if (!picked) { setErr("Pick the student first."); return; }
    if (reason.trim().length < 3 || reason.trim().length > 240) { setErr("A written reason is required (3–240 characters)."); return; }
    if (!date || date > todayKey()) { setErr("The date cannot be in the future."); return; }
    setErr("");
    save.mutate();
  }

  const candidates = (found.data?.students ?? []).slice(0, 6);

  return (
    <TDialog open onOpenChange={(v) => !v && onClose()} icon={ShieldAlert} zone="coral" size="lg"
      title="Record an incident" sub={`Dated · severity-graded · audited · ${yearId || "…"}`}
      footer={
        <>
          <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
          <TBtn icon={PenLine} disabled={!picked || reason.trim().length < 3} busy={save.isPending} onClick={submit}>Record</TBtn>
        </>
      }>
      {picked ? (
        <div className="tcard p-3 flex items-center gap-2.5 mb-3">
          <TAvatar name={picked.fullName} color={picked.avatarColor} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-[700] text-[13px]">{picked.fullName}</p>
            <p className="tv-num text-[10px] text-[var(--tv-ink-3)] truncate">{picked.id} · {picked.sectionLabel}</p>
          </div>
          <TBtn size="sm" variant="ghost" onClick={() => { setPicked(null); setLookup(""); }}>Change</TBtn>
        </div>
      ) : (
        <div className="mb-3">
          <TField label="Find the student" value={lookup} onChange={setLookup} placeholder="Type a name or ID…" />
          {found.isFetching ? (
            <div className="mt-2 flex flex-col gap-1.5">{Array.from({ length: 2 }).map((_, i) => <TSkel key={i} h={50} />)}</div>
          ) : candidates.length > 0 ? (
            <div className="mt-2 flex flex-col gap-1.5">
              {candidates.map((s) => (
                <button key={s.id} type="button" className="trow" onClick={() => { setPicked(s); setLookup(""); setErr(""); }}
                  aria-label={`Pick ${s.fullName}`}>
                  <TAvatar name={s.fullName} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-[700] text-[12.5px]">{s.fullName}</span>
                    <span className="tv-num block truncate text-[10px] text-[var(--tv-ink-3)]">{s.id} · {s.sectionLabel}</span>
                  </span>
                  <Check className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden />
                </button>
              ))}
            </div>
          ) : debounced.length > 0 ? (
            <p className="mt-2 text-[11px] font-[600] text-[var(--tv-ink-3)]">No students match “{debounced}”.</p>
          ) : null}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <DateField id="rc-date" label="Date" value={date} onChange={setDate} max={todayKey()} />
        <TField label="Severity" type="select" value={severity} onChange={setSeverity} options={SEV_OPTIONS} />
        <TField className="sm:col-span-2" label="Written reason (required)" type="textarea" rows={3} value={reason} onChange={setReason}
          placeholder="What happened — shown on the report card" hint="3–240 characters" />
        <TField className="sm:col-span-2" label="Internal note (optional)" type="textarea" rows={2} value={adminNote} onChange={setAdminNote}
          placeholder="Never shown to students or guardians" />
      </div>
      {err && <p role="alert" className="mt-3 text-[11.5px] font-[700] text-rose-600 dark:text-rose-400">{err}</p>}
    </TDialog>
  );
}

/* ================= one register tile ================= */
function RegisterCard({ s }: { s: BoardSection }) {
  const marks = s.present + s.absent + s.late + s.excused;
  const rate = s.taken && marks > 0 ? Math.round(((s.present + s.late * 0.5 + s.excused * 0.5) / marks) * 1000) / 10 : null;
  return (
    <TCard className="p-4">
      <div className="flex items-center gap-2.5 mb-3">
        <span className="tgem tgem--sm tgem--soft"><DoorOpen className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-bricolage font-[800] text-[13.5px] truncate">{s.label.replace("Grade ", "")}</p>
          <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)] truncate" title={s.classTeacher ?? "Homeroom unassigned"}>
            {s.classTeacher ?? "homeroom unassigned"}
          </p>
        </div>
        <TChip tone="mute" title={`${s.roster} on roster`}>{s.roster}p</TChip>
      </div>
      {!s.classTeacher && <div className="mb-2"><TChip tone="warn" dot>no homeroom teacher</TChip></div>}
      {!s.taken ? (
        <TChip tone="mute" dot>register not taken</TChip>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            <TChip tone="ok">{s.present} present</TChip>
            <TChip tone="warn">{s.late} late</TChip>
            <TChip tone="fix">{s.absent} absent</TChip>
            <TChip tone="info">{s.excused} excused</TChip>
          </div>
          <div className="flex items-center gap-2.5">
            <TMeter value={rate ?? 0} label={`Present rate — ${s.label}`} className="flex-1" />
            <span className="tv-num text-[12px] w-[46px] text-right shrink-0" title="Present rate">{fmtPct(rate)}</span>
          </div>
        </div>
      )}
    </TCard>
  );
}
