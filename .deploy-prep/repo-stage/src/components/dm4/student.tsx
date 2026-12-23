"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, CalendarDays, ChevronDown, ClipboardCheck, FileText, Fingerprint, GraduationCap, History,
  IdCard, Image as ImageIcon, KeyRound, Medal, PenSquare, Phone, RefreshCw, ShieldAlert, Trash2, TrendingUp, Users,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  fmtDate, fmtPct, fmtWhen, SEVERITY_LABEL, SEVERITY_TONE, STATUS_LABEL, STATUS_TONE, todayKey,
  TAvatar, TBtn, TChip, TDialog, TEmpty, TErr, TField, TGem, TInline, TSkel, TScreen, TStat, TTabs,
  YearPicker, useYears,
} from "./kit";
import { SCHOOL } from "@/lib/school";

/* ============================================================
   DM4 STUDENT PROFILE — the six-tab dossier.
   Personal · Academics · Records · Conduct & Attendance ·
   Report Card (conduct as a subject) · Media.
   ============================================================ */

type SubjectPerf = {
  subjectId: string; subjectName: string; subjectCode: string; color: string;
  teacherName: string | null; avg: number | null;
  results: { assessmentId: string; name: string; type: string; score: number; max: number; pct: number; date: string; corrected: boolean }[];
};
type Dossier = {
  student: {
    id: string; fullName: string; sex: string; dob: string | null; phone: string | null; emergencyContact: string | null;
    status: string; userId: string | null; email: string | null; avatarColor: string | null; accessCode: string | null;
    guardianName: string | null; guardianPhone: string | null; address: string | null; createdAt: string;
    guardians: { name: string; email: string; relation: string }[];
  };
  enrollment: { yearId: string; sectionId: string; sectionLabel: string; gradeLevel: number; stream: string; rollNumber: number; room: string | null; classTeacher: string | null };
  academics: {
    overall: number | null; band: string | null; resultCount: number;
    subjects: SubjectPerf[];
    previous: { yearId: string; overall: number | null; subjectCount: number } | null;
    history: { yearId: string; sectionLabel: string; overall: number | null; subjects: { name: string; avg: number | null }[] }[];
  };
  attendance: {
    present: number; absent: number; late: number; excused: number; total: number; rate: number;
    ledger: { date: string; status: string; note: string | null; teacher: string | null }[];
  };
  conduct: {
    score: number; band: { label: string; tone: string }; active: number; voided: number;
    records: { id: string; date: string; severity: string; severityLabel: string; weight: number; reason: string; recordedBy: string; createdAt: string }[];
    voidedRecords: { id: string; date: string; severity: string; reason: string; voidReason: string | null; status: string }[];
  };
  media: {
    documents: { id: string; title: string; type: string; accessLevel: string; url: string; createdAt: string }[];
    achievements: { id: string; title: string; description: string; icon: string; tier: string; date: string }[];
  };
  years: { yearId: string; name: string; sectionLabel: string; rollNumber: number; isCurrent: boolean }[];
};

type Tab = "personal" | "academics" | "records" | "conduct" | "report" | "media";

export function Dm4StudentProfile({ studentId, yearId: initialYear }: { studentId: string; yearId?: string }) {
  const nav = useNav();
  const years = useYears();
  const [yearId, setYearId] = useState(initialYear || "");
  const activeYear = yearId || years.data?.find((y) => y.isCurrent)?.id || "";
  const [tab, setTab] = useState<Tab>("personal");

  const q = useQuery<Dossier>({
    queryKey: ["dm4-student", studentId, activeYear],
    queryFn: () => api<Dossier>(`/api/dm/students/${studentId}?yearId=${encodeURIComponent(activeYear)}`),
    enabled: !!studentId && !!activeYear,
  });

  if (!studentId) return <TScreen zone="teal" overline="Director Mode" title="Student" icon={Users}><TErr cap="No student selected" /></TScreen>;
  if (q.isError) return <TScreen zone="teal" overline="Director Mode" title="Student" icon={Users}><TErr msg={(q.error as Error).message} retry={() => q.refetch()} /></TScreen>;

  const s = q.data?.student;
  const e = q.data?.enrollment;

  return (
    <TScreen zone="teal" overline={`Student · ${activeYear}`} title={s?.fullName ?? "Loading…"} icon={Users}
      onBack={() => nav.navigate("dm-students", { yearId: activeYear })} backLabel="Back to students"
      sub={s ? `${s.id} · ${e?.sectionLabel ?? "—"} · Roll ${String(e?.rollNumber ?? 0).padStart(2, "0")}` : undefined}
      pills={s ? (<>
        <TChip tone={STATUS_TONE[s.status] ?? "mute"} dot>{STATUS_LABEL[s.status] ?? s.status}</TChip>
        <TChip tone="info">{s.sex === "F" ? "Female" : "Male"}</TChip>
      </>) : undefined}
    >
      {/* identity plate */}
      <div className="tcard tcard--hero mt-4 p-4 sm:p-5 relative overflow-hidden">
        <span className="tv-blob" style={{ width: 240, height: 240, left: -70, bottom: -110 }} aria-hidden />
        <div className="relative flex items-center gap-4">
          {s ? <TAvatar name={s.fullName} color={s.avatarColor} size="xl" /> : <TSkel h={76} w={76} className="!h-[76px] !w-[76px] rounded-[25px]" />}
          <div className="min-w-0 flex-1">
            {q.isLoading ? <div className="flex flex-col gap-2"><TSkel h={20} w={200} /><TSkel h={14} w={260} /></div> : (
              <>
                <h2 className="font-bricolage font-[800] text-[18px] sm:text-[21px] truncate leading-tight">{s!.fullName}</h2>
                <p className="tv-sub truncate">
                  {e?.sectionLabel} · {e?.stream} · homeroom {e?.classTeacher ?? "unassigned"}
                  {e?.room ? ` · Room ${e.room}` : ""}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <TChip tone="zone">joined {fmtDate(s!.createdAt)}</TChip>
                  {q.data!.academics.overall != null && <TChip tone="ok">avg {fmtPct(q.data!.academics.overall)}</TChip>}
                  <TChip tone={q.data!.conduct.band.tone === "danger" ? "fix" : q.data!.conduct.band.tone === "warning" ? "warn" : q.data!.conduct.band.tone === "info" ? "info" : "ok"}>
                    conduct {q.data!.conduct.score} · {q.data!.conduct.band.label}
                  </TChip>
                </div>
              </>
            )}
          </div>
          <div className="hidden sm:block w-[190px]">
            <YearPicker years={years.data ?? []} value={activeYear} onChange={setYearId} currentYearId={years.data?.find((y) => y.isCurrent)?.id} compact />
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto tv-scroll pb-1">
        <TTabs value={tab} onChange={setTab} ariaLabel="Student sections" items={[
          { key: "personal", label: "Personal", icon: IdCard },
          { key: "academics", label: "Academics", icon: TrendingUp },
          { key: "records", label: "Records", icon: Fingerprint },
          { key: "conduct", label: "Conduct & Attendance", icon: ClipboardCheck },
          { key: "report", label: "Report Card", icon: GraduationCap },
          { key: "media", label: "Media", icon: ImageIcon },
        ]} />
      </div>

      <div className="mt-4">
        {q.isLoading ? <div className="tgrid tgrid--stats">{Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={90} />)}</div> : q.data ? (
          <>
            {tab === "personal" && <PersonalTab d={q.data} yearId={activeYear} />}
            {tab === "academics" && <AcademicsTab d={q.data} />}
            {tab === "records" && <RecordsTab d={q.data} />}
            {tab === "conduct" && <ConductTab d={q.data} studentId={studentId} yearId={activeYear} />}
            {tab === "report" && <ReportCardTab d={q.data} />}
            {tab === "media" && <MediaTab d={q.data} />}
          </>
        ) : null}
      </div>
    </TScreen>
  );
}

/* ================= PERSONAL ================= */
function PersonalTab({ d, yearId }: { d: Dossier; yearId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const patch = (fields: Record<string, unknown>) =>
    api(`/api/dm/students/${d.student.id}`, { method: "PATCH", body: JSON.stringify(fields) });
  const save = (label: string) => ({
    onSuccess: () => {
      toast({ title: "Saved", description: `${label} updated.` });
      qc.invalidateQueries({ queryKey: ["dm4-student", d.student.id] });
      qc.invalidateQueries({ queryKey: ["dm4-students"] });
    },
    onError: (e: Error) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Identity</p>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
          <TInline label="Full name" value={d.student.fullName} onSave={async (v) => { const m = save("Name"); await patch({ fullName: v }).then(m.onSuccess, m.onError); }} />
          <TInline label="Sex" value={d.student.sex === "F" ? "Female" : "Male"} type="select" options={[{ value: "M", label: "Male" }, { value: "F", label: "Female" }]}
            onSave={async (v) => { const m = save("Sex"); await patch({ sex: v }).then(m.onSuccess, m.onError); }} />
          <TInline label="Date of birth" type="date" value={d.student.dob ? d.student.dob.slice(0, 10) : null}
            onSave={async (v) => { const m = save("Date of birth"); await patch({ dob: v || null }).then(m.onSuccess, m.onError); }} />
          <TInline label="Phone" value={d.student.phone} placeholder="+251…"
            onSave={async (v) => { const m = save("Phone"); await patch({ phone: v }).then(m.onSuccess, m.onError); }} />
          <TInline label="Emergency contact" value={d.student.emergencyContact} placeholder="Name + phone"
            onSave={async (v) => { const m = save("Emergency contact"); await patch({ emergencyContact: v }).then(m.onSuccess, m.onError); }} />
          <TInline label="Account status" value={STATUS_LABEL[d.student.status] ?? d.student.status} type="select"
            options={Object.entries(STATUS_LABEL).map(([k, v]) => ({ value: k, label: v }))}
            onSave={async (v) => { const m = save("Status"); await patch({ status: v }).then(m.onSuccess, m.onError); }} />
        </div>
      </div>

      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Family & home</p>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
          <TInline label="Guardian name" value={d.student.guardianName}
            onSave={async (v) => { const m = save("Guardian"); await patch({ guardianName: v }).then(m.onSuccess, m.onError); }} />
          <TInline label="Guardian phone" value={d.student.guardianPhone} placeholder="+251…"
            onSave={async (v) => { const m = save("Guardian phone"); await patch({ guardianPhone: v }).then(m.onSuccess, m.onError); }} />
          <TInline label="Home address" value={d.student.address} className="sm:col-span-2"
            onSave={async (v) => { const m = save("Address"); await patch({ address: v }).then(m.onSuccess, m.onError); }} />
        </div>
        {d.student.guardians.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {d.student.guardians.map((g, i) => <TChip key={i} tone="info">{g.relation} · {g.name}</TChip>)}
          </div>
        )}
      </div>

      <div className="tcard p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="tv-eyebrow">Enrollment · {yearId}</p>
          <TChip tone="zone">{d.enrollment.sectionLabel}</TChip>
        </div>
        <div className="tgrid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))" }}>
          <TStat label="Grade level" value={d.enrollment.gradeLevel} />
          <TStat label="Roll number" value={d.enrollment.rollNumber} />
          <TStat label="Room" value={d.enrollment.room ?? "—"} />
          <TStat label="Homeroom" value={<span className="text-[14px]">{d.enrollment.classTeacher ?? "Unassigned"}</span>} />
        </div>
      </div>
    </div>
  );
}

/* ================= ACADEMICS ================= */
function AcademicsTab({ d }: { d: Dossier }) {
  const [openSubject, setOpenSubject] = useState<string | null>(null);
  const a = d.academics;
  const delta = a.overall != null && a.previous?.overall != null ? Math.round((a.overall - a.previous.overall) * 10) / 10 : null;
  return (
    <div className="flex flex-col gap-4">
      <div className="tgrid tgrid--stats">
        <TStat label="Overall average" value={fmtPct(a.overall)} tone="ok" />
        <TStat label="Band" value={<span className="text-[15px]">{a.band ?? "—"}</span>} />
        <TStat label="Published results" value={a.resultCount} />
        <TStat label="Subjects graded" value={a.subjects.filter((s) => s.results.length > 0).length} hint={`${a.subjects.length} taken`} />
        <TStat label="Previous year" value={a.previous ? fmtPct(a.previous.overall) : "first year"} hint={a.previous?.yearId ?? "no earlier record"} />
        <TStat label="Change" value={delta == null ? "—" : `${delta > 0 ? "+" : ""}${delta}`} tone={delta == null ? "mute" : delta >= 0 ? "ok" : "warn"} unit={delta == null ? undefined : "pts"} />
      </div>

      <div className="tv-sec">Subjects · this year</div>
      {a.subjects.length === 0 ? <TEmpty icon={TrendingUp} cap="No subjects yet" sub="No assignments cover this class this year." /> : (
        <div className="flex flex-col gap-2">
          {a.subjects.map((s) => (
            <div key={s.subjectId} className="tcard p-0 overflow-hidden">
              <button type="button" className="w-full flex items-center gap-3 p-3.5 text-left"
                onClick={() => setOpenSubject(openSubject === s.subjectId ? null : s.subjectId)}
                aria-expanded={openSubject === s.subjectId}>
                <span className="tgem tgem--sm" style={{ background: `linear-gradient(160deg, ${s.color}, ${shadeDown(s.color)})`, boxShadow: "none" }}>
                  <span className="font-[800] text-[10px]">{s.subjectCode.slice(0, 2)}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-[700] text-[13px] truncate">{s.subjectName}</span>
                  <span className="block text-[10.5px] text-[var(--tv-ink-3)] truncate">{s.teacherName ?? "unassigned"} · {s.results.length} results</span>
                </span>
                <span className="tv-num text-[15px]" style={{ color: (s.avg ?? 0) >= 50 ? "var(--z)" : "#dc2d3f" }}>{fmtPct(s.avg)}</span>
                <ChevronDown className={`h-4 w-4 text-[var(--tv-ink-3)] transition-transform ${openSubject === s.subjectId ? "rotate-180" : ""}`} strokeWidth={2.2} />
              </button>
              {openSubject === s.subjectId && (
                <div className="px-3.5 pb-3.5 flex flex-col gap-1.5">
                  {s.results.length === 0 ? <p className="tv-sub">No published results yet.</p> : s.results.map((r) => (
                    <div key={r.assessmentId} className="twell flex items-center gap-3 px-3 py-2">
                      <span className="tv-num text-[12px] w-11 shrink-0" style={{ color: r.pct >= 50 ? "var(--z)" : "#dc2d3f" }}>{fmtPct(r.pct)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] font-[600] truncate">{r.name}{r.corrected ? " · corrected" : ""}</span>
                        <span className="block text-[10px] text-[var(--tv-ink-3)]">{r.type} · {fmtDate(r.date)}</span>
                      </span>
                      <span className="tv-num text-[11px] text-[var(--tv-ink-3)] shrink-0">{r.score}/{r.max}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="tv-sec">Year-on-year history</div>
      {a.history.length === 0 ? <TEmpty icon={History} cap="First year at the school" sub="History builds as years complete." /> : (
        <div className="flex flex-col gap-2">
          {[...a.history].sort((x, y) => y.yearId.localeCompare(x.yearId)).map((h) => (
            <div key={h.yearId} className="tcard p-4">
              <div className="flex items-center gap-3">
                <TGem icon={History} sm soft />
                <span className="font-[800] font-bricolage text-[13px]">{h.yearId}</span>
                <TChip tone="mute">{h.sectionLabel}</TChip>
                <span className="flex-1" />
                <span className="tv-num text-[15px]" style={{ color: (h.overall ?? 0) >= 50 ? "var(--z)" : "#dc2d3f" }}>{fmtPct(h.overall)}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {h.subjects.filter((x) => x.avg != null).map((x) => (
                  <TChip key={x.name} tone={(x.avg ?? 0) >= 50 ? "ok" : "warn"}>{x.name} {fmtPct(x.avg)}</TChip>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
function shadeDown(hex: string): string {
  try {
    const n = parseInt(hex.replace("#", ""), 16);
    return `rgb(${Math.max(0, ((n >> 16) & 255) - 70)},${Math.max(0, ((n >> 8) & 255) - 70)},${Math.max(0, (n & 255) - 70)})`;
  } catch { return "#333"; }
}

/* ================= RECORDS ================= */
function RecordsTab({ d }: { d: Dossier }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [rotating, setRotating] = useState(false);
  const rotate = async () => {
    if (!d.student.userId) return;
    setRotating(true);
    try {
      await api("/api/admin/codes", { method: "PATCH", body: JSON.stringify({ userId: d.student.userId, action: "rotate" }) });
      toast({ title: "Code rotated", description: "The old code no longer signs in." });
      qc.invalidateQueries({ queryKey: ["dm4-student", d.student.id] });
    } catch (e) {
      toast({ title: "Could not rotate", description: (e as Error).message, variant: "destructive" });
    } finally { setRotating(false); }
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Identifiers</p>
        <div className="flex flex-col gap-2.5">
          <Well icon={IdCard} label="Student ID" value={d.student.id} />
          <Well icon={Phone} label="Account email" value={d.student.email ?? "no account email"} />
          <div className="twell flex items-center gap-3 px-3.5 py-2.5">
            <KeyRound className="h-4 w-4 text-[var(--z)] shrink-0" strokeWidth={2.1} />
            <span className="min-w-0 flex-1">
              <span className="block text-[9.5px] font-[700] uppercase tracking-[0.12em] text-[var(--tv-ink-3)]">Access code</span>
              <span className="tv-num text-[14px] tracking-[0.18em]">{d.student.accessCode ?? "—"}</span>
            </span>
            {d.student.userId && (
              <TBtn size="sm" variant="ghost" icon={RefreshCw} busy={rotating} onClick={rotate}>Rotate</TBtn>
            )}
          </div>
          <Well icon={CalendarDays} label="Joined the school" value={fmtDate(d.student.createdAt)} />
        </div>
      </div>

      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Enrollment ledger</p>
        <div className="flex flex-col gap-2">
          {d.years.map((y) => (
            <div key={y.yearId} className="twell flex items-center gap-3 px-3.5 py-2.5">
              <span className="tv-num text-[12.5px] font-[800] w-[64px] shrink-0">{y.yearId}</span>
              <span className="min-w-0 flex-1 text-[12px] font-[600] truncate">{y.sectionLabel} · roll {y.rollNumber}</span>
              {y.isCurrent && <TChip tone="ok" dot>current</TChip>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function Well({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: string; value: string }) {
  return (
    <div className="twell flex items-center gap-3 px-3.5 py-2.5">
      <Icon className="h-4 w-4 text-[var(--z)] shrink-0" strokeWidth={2.1} />
      <span className="min-w-0 flex-1">
        <span className="block text-[9.5px] font-[700] uppercase tracking-[0.12em] text-[var(--tv-ink-3)]">{label}</span>
        <span className="block text-[12.5px] font-[600] truncate" title={value}>{value}</span>
      </span>
    </div>
  );
}

/* ================= CONDUCT & ATTENDANCE ================= */
function ConductTab({ d, studentId, yearId }: { d: Dossier; studentId: string; yearId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["dm4-student", studentId] });
    qc.invalidateQueries({ queryKey: ["dm4-conduct"] });
  };
  const [severity, setSeverity] = useState("MINOR");
  const [date, setDate] = useState(todayKey());
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<Dossier["conduct"]["records"][number] | null>(null);
  const [voiding, setVoiding] = useState<Dossier["conduct"]["records"][number] | null>(null);
  const [editAudit, setEditAudit] = useState("");

  const quickAdd = useMutation({
    mutationFn: () => api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId, date, severity, reason: reason.trim(), adminNote: note.trim() || undefined }) }),
    onSuccess: () => {
      toast({ title: "Incident recorded", description: `${SEVERITY_LABEL[severity]} · ${d.student.fullName}.` });
      setReason(""); setNote(""); invalidate();
    },
    onError: (e) => toast({ title: "Could not record", description: (e as Error).message, variant: "destructive" }),
  });
  const editGo = useMutation({
    mutationFn: () => api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: editing!.id, action: "edit", severity: editing!.severity, reason: editing!.reason, date: editing!.date.slice(0, 10), auditNote: editAudit.trim() }) }),
    onSuccess: () => { toast({ title: "Incident edited", description: "The audit trail records why." }); setEditing(null); invalidate(); },
    onError: (e) => toast({ title: "Could not edit", description: (e as Error).message, variant: "destructive" }),
  });
  const voidGo = useMutation({
    mutationFn: (why: string) => api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: voiding!.id, action: "void", voidReason: why }) }),
    onSuccess: () => { toast({ title: "Incident voided", description: "Struck through — never erased." }); setVoiding(null); invalidate(); },
    onError: (e) => toast({ title: "Could not void", description: (e as Error).message, variant: "destructive" }),
  });

  const c = d.conduct;
  return (
    <div className="flex flex-col gap-4">
      {/* quick record */}
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Quick incident</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <TField label="Severity" type="select" value={severity} onChange={setSeverity}
            options={Object.entries(SEVERITY_LABEL).map(([k, v]) => ({ value: k, label: v }))} />
          <TField label="Date of incident" type="date" value={date} onChange={setDate} max={todayKey()} />
          <TField label="Written reason (student-visible)" className="sm:col-span-2" type="textarea" rows={2} value={reason} onChange={setReason} placeholder="What happened, in plain words…" />
          <TField label="Internal note (optional — staff only)" className="sm:col-span-2" type="textarea" rows={2} value={note} onChange={setNote} placeholder="Context the family never sees…" />
        </div>
        <div className="mt-3 flex justify-end">
          <TBtn icon={ShieldAlert} busy={quickAdd.isPending} disabled={reason.trim().length < 3} onClick={() => quickAdd.mutate()}>Record incident</TBtn>
        </div>
      </div>

      {/* status pods */}
      <div className="tgrid tgrid--stats">
        <TStat label="Conduct score" value={c.score} tone={c.score >= 85 ? "ok" : c.score >= 70 ? "info" : c.score >= 50 ? "warn" : "fix"} hint={c.band.label} />
        <TStat label="Active ticks" value={c.active} tone={c.active ? "warn" : "ok"} hint={`${c.voided} voided on file`} />
        <TStat label="Attendance rate" value={fmtPct(d.attendance.rate)} tone={d.attendance.rate >= 90 ? "ok" : "warn"} />
        <TStat label="Absences" value={d.attendance.absent} hint={`${d.attendance.late} late · ${d.attendance.excused} excused`} />
        <TStat label="Present marks" value={d.attendance.present} hint={`${d.attendance.total} school days`} />
      </div>

      {/* incident history */}
      <div className="tv-sec">Incidents · {yearId}</div>
      {c.records.length === 0 && c.voidedRecords.length === 0 ? <TEmpty icon={ShieldAlert} cap="Clean record" sub="No incidents on file for this year." /> : (
        <div className="flex flex-col gap-2">
          {c.records.map((r) => (
            <div key={r.id} className="tcard p-3.5">
              <div className="flex items-center gap-3">
                <TChip tone={SEVERITY_TONE[r.severity] ?? "info"} dot>{r.severityLabel}</TChip>
                <span className="tv-num text-[11px] text-[var(--tv-ink-3)]">{fmtDate(r.date)}</span>
                <span className="flex-1" />
                <TBtn size="sm" variant="ghost" icon={PenSquare} onClick={() => { setEditing(r); setEditAudit(""); }}>Edit</TBtn>
                <TBtn size="sm" variant="danger" icon={Trash2} onClick={() => setVoiding(r)}>Void</TBtn>
              </div>
              <p className="mt-2 text-[12.5px] font-[600] leading-snug">{r.reason}</p>
              <p className="mt-1 text-[10.5px] text-[var(--tv-ink-3)]">−{r.weight} pts · recorded by {r.recordedBy} · {fmtWhen(r.createdAt)}</p>
            </div>
          ))}
          {c.voidedRecords.map((r) => (
            <div key={r.id} className="tcard p-3.5 opacity-60" style={{ borderStyle: "dashed" }}>
              <div className="flex items-center gap-3">
                <TChip tone="mute">voided {SEVERITY_LABEL[r.severity] ?? r.severity}</TChip>
                <span className="tv-num text-[11px] text-[var(--tv-ink-3)]">{fmtDate(r.date)}</span>
              </div>
              <p className="mt-2 text-[12px] line-through">{r.reason}</p>
              {r.voidReason && <p className="mt-1 text-[10.5px] text-[var(--tv-ink-3)]">Reason for voiding: {r.voidReason}</p>}
            </div>
          ))}
        </div>
      )}

      {/* attendance ledger */}
      <div className="tv-sec">Attendance ledger</div>
      {d.attendance.ledger.length === 0 ? <TEmpty icon={ClipboardCheck} cap="No register days" sub="Nothing recorded this year." /> : (
        <div className="tcard p-4 flex flex-col gap-1.5 max-h-[340px] overflow-y-auto tv-scroll">
          {d.attendance.ledger.map((a, i) => (
            <div key={i} className="twell flex items-center gap-3 px-3.5 py-2">
              <span className="tv-num text-[11px] w-[92px] shrink-0 text-[var(--tv-ink-3)]">{fmtDate(a.date)}</span>
              <TChip tone={a.status === "PRESENT" ? "ok" : a.status === "LATE" ? "warn" : a.status === "ABSENT" ? "fix" : "info"}>{a.status.toLowerCase()}</TChip>
              <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--tv-ink-3)]">{a.note ?? (a.teacher ? `by ${a.teacher}` : "")}</span>
            </div>
          ))}
        </div>
      )}

      {/* edit dialog */}
      <TDialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)} icon={PenSquare} title="Edit incident" sub="An audit note is mandatory" zone="coral"
        footer={<>
          <TBtn variant="ghost" onClick={() => setEditing(null)}>Cancel</TBtn>
          <TBtn busy={editGo.isPending} disabled={editAudit.trim().length < 3} onClick={() => editGo.mutate()}>Save with note</TBtn>
        </>}>
        {editing && (
          <>
            <TField label="Severity" type="select" value={editing.severity} onChange={(v) => setEditing({ ...editing, severity: v })}
              options={Object.entries(SEVERITY_LABEL).map(([k, v]) => ({ value: k, label: v }))} />
            <TField label="Date" type="date" value={editing.date.slice(0, 10)} onChange={(v) => setEditing({ ...editing, date: v })} max={todayKey()} />
            <TField label="Reason" type="textarea" rows={2} value={editing.reason} onChange={(v) => setEditing({ ...editing, reason: v })} />
            <TField label="Why are you editing? (audit note)" type="textarea" rows={2} value={editAudit} onChange={setEditAudit} />
          </>
        )}
      </TDialog>

      {/* void dialog */}
      <TDialog open={!!voiding} onOpenChange={(v) => !v && setVoiding(null)} icon={Trash2} title="Void incident" sub="Conduct history is never erased silently" zone="rose"
        footer={<VoidFooter onVoid={(why) => voidGo.mutate(why)} busy={voidGo.isPending} />}>
        {voiding && <p className="tv-sub">“{voiding.reason}” — {voiding.severityLabel}, {fmtDate(voiding.date)}.</p>}
      </TDialog>
    </div>
  );
}
function VoidFooter({ onVoid, busy }: { onVoid: (why: string) => void; busy: boolean }) {
  const [why, setWhy] = useState("");
  return (
    <>
      <TBtn variant="ghost" onClick={() => setWhy("")}>Cancel</TBtn>
      <TBtn variant="danger" busy={busy} disabled={why.trim().length < 3} onClick={() => onVoid(why.trim())}>Void</TBtn>
      <TField className="order-first w-full" value={why} onChange={setWhy} placeholder="Reason for voiding (required)…" />
    </>
  );
}

/* ================= REPORT CARD (conduct as a subject) ================= */
function ReportCardTab({ d }: { d: Dossier }) {
  const graded = d.academics.subjects.filter((s) => s.results.length > 0 || s.avg != null);
  const rows = graded.map((s) => ({ kind: "subject" as const, name: s.subjectName, avg: s.avg }));
  const conductAvg = d.conduct.score;
  rows.push({ kind: "subject" as const, name: "Conduct", avg: conductAvg });
  const overallAvg = (() => {
    const vals = [...graded.map((s) => s.avg).filter((x): x is number => x != null), conductAvg];
    return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  })();
  const band = d.academics.band; // school grading rules from the Director's settings
  const pass = overallAvg != null && overallAvg >= 50;

  return (
    <div className="flex flex-col gap-4">
      <div className="trc">
        <div className="trc-head">
          <div className="min-w-0 flex-1">
            <p className="sch">{SCHOOL.short}</p>
            <p className="yr">Semester report card · {d.enrollment.yearId}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="sch">{d.student.fullName}</p>
            <p className="yr">{d.enrollment.sectionLabel} · roll {d.enrollment.rollNumber}</p>
          </div>
        </div>
        <div>
          {rows.map((r, i) => (
            <div key={i} className={`trc-row ${r.name === "Conduct" ? "trc-row--conduct" : ""}`}>
              <span className="nm truncate">{r.name}</span>
              <span className="pc">{fmtPct(r.avg)}</span>
              <span className="bd">{bandLabel(r.avg)}</span>
            </div>
          ))}
        </div>
        <div className="trc-foot flex flex-wrap items-center gap-x-5 gap-y-1">
          <span>Overall · <b className="tv-num">{fmtPct(overallAvg)}</b> {band ? `(${band.split("—")[0].trim()})` : ""}</span>
          <span>Attendance · <b className="tv-num">{fmtPct(d.attendance.rate)}</b></span>
          <span>Conduct · <b>{d.conduct.band.label}</b></span>
          <span className="ml-auto font-[700]" style={{ color: pass ? "#0f9d76" : "#dc2d3f" }}>{pass ? "PASSED" : "NEEDS SUPPORT"}</span>
        </div>
      </div>
      <p className="tv-sub px-1">
        Conduct is graded as its own subject — {d.conduct.score}/100 by the school&apos;s severity weights, the same engine
        every student report card reads. Bands follow the Director&apos;s grading rules.
      </p>
    </div>
  );
}
function bandLabel(avg: number | null): string {
  if (avg == null) return "—";
  if (avg >= 90) return "A — Excellent";
  if (avg >= 80) return "B — Very good";
  if (avg >= 70) return "C — Good";
  if (avg >= 60) return "D — Satisfactory";
  if (avg >= 50) return "E — Pass";
  return "F — Needs support";
}

/* ================= MEDIA ================= */
function MediaTab({ d }: { d: Dossier }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Achievements</p>
        {d.media.achievements.length === 0 ? <TEmpty icon={Medal} cap="No achievements yet" sub="Director commendations land here." /> : (
          <div className="grid sm:grid-cols-2 gap-2.5">
            {d.media.achievements.map((a) => (
              <div key={a.id} className="twell flex items-center gap-3 p-3">
                <TGem icon={a.tier === "GOLD" ? Award : Medal} sm soft />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-[700] truncate">{a.title}</span>
                  <span className="block text-[10.5px] text-[var(--tv-ink-3)] truncate">{a.description || a.tier.toLowerCase()} · {fmtDate(a.date)}</span>
                </span>
                <TChip tone={a.tier === "GOLD" ? "warn" : a.tier === "SILVER" ? "info" : "mute"}>{a.tier.toLowerCase()}</TChip>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Documents</p>
        {d.media.documents.length === 0 ? <TEmpty icon={FileText} cap="No documents" sub="Transcripts and certificates appear here." /> : (
          <div className="flex flex-col gap-2">
            {d.media.documents.map((doc) => (
              <a key={doc.id} href={doc.url} className="twell flex items-center gap-3 px-3.5 py-2.5 no-underline" target="_blank" rel="noreferrer">
                <FileText className="h-4 w-4 text-[var(--z)] shrink-0" strokeWidth={2.1} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-[600] truncate">{doc.title}</span>
                  <span className="block text-[10px] text-[var(--tv-ink-3)]">{doc.type.toLowerCase()} · {doc.accessLevel.toLowerCase()} · {fmtDate(doc.createdAt)}</span>
                </span>
                <ChevronDown className="h-4 w-4 -rotate-90 text-[var(--tv-ink-3)]" strokeWidth={2.2} />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
