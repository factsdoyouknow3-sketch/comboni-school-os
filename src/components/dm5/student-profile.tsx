"use client";
import { useState, type CSSProperties } from "react";
import {
  Users, Pencil, Eye, EyeOff, RefreshCw, ShieldAlert, Plus, Trash2, X,
  Mail, Phone, MapPin, CalendarDays, IdCard, KeyRound, BookOpen, History,
  Clock4, UserRound, Save, AlertTriangle,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, ClayPanel, CopyBtn, Field, Key, Popup, Shimmer, Stat, Zone, useD5, useD5Post, pctText, fmtDay, personName } from "./kit";
import { cn } from "@/lib/utils";

/* ============================================================
   STUDENT PROFILE — the complete dossier in one beautiful,
   internally-scrolling pop-up. Edit top-right. Sign-in code
   masked + regenerable. Conduct is recordable, correctable
   and voidable right here — every write goes through the
   audited backend and refreshes the behavior analysis.
   ============================================================ */

type Profile = {
  student: {
    id: string; fullName: string; sex: string; dob: string | null; phone: string | null;
    emergencyContact: string | null; status: string; userId: string | null;
    email: string | null; avatarColor: string | null; accessCode: string | null;
    guardianName: string | null; guardianPhone: string | null; address: string | null;
    emails: string[]; phones: string[];
    guardians: { name: string; email: string | null; relation: string }[];
  };
  enrollment: { yearId: string; sectionLabel: string; gradeLevel: number; rollNumber: number; room: string | null; classTeacher: string | null };
  academics: {
    overall: number | null; band: string | null; resultCount: number;
    subjects: { subjectId: string; subjectName: string; subjectCode: string; color: string; teacherName: string | null; avg: number | null }[];
    previous: { yearId: string; overall: number | null; subjectCount: number } | null;
    history: { yearId: string; sectionLabel: string; overall: number | null; subjects: { name: string; avg: number | null }[] }[];
  };
  attendance: { present: number; absent: number; late: number; excused: number; total: number; rate: number | null; ledger: { date: string; status: string; note: string | null; teacher: string | null }[] };
  conduct: {
    score: number; band: { label: string; tone: string }; active: number; voided: number;
    records: { id: string; date: string; severity: string; severityLabel: string; weight: number; reason: string; recordedBy: string; createdAt: string }[];
  };
  years: { yearId: string; name: string; sectionLabel: string; rollNumber: number }[];
};

const SEVERITIES = ["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const;
const STATUS_OPTIONS = ["ACTIVE", "SUSPENDED", "TRANSFERRED", "GRADUATED", "ARCHIVED", "INACTIVE"];

export function Dm5StudentProfile({ studentId, yearId, onClose, onChanged }: { studentId: string; yearId?: string; onClose: () => void; onChanged?: () => void }) {
  const qc = useQueryClient();
  const path = `/api/dm/students/${encodeURIComponent(studentId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const { data, isLoading, refetch } = useD5<Profile>(path);
  const [edit, setEdit] = useState(false);
  const [codeShown, setCodeShown] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [addConduct, setAddConduct] = useState(false);

  const refresh = () => { void refetch(); onChanged?.(); };
  const shownCode = code ?? data?.student.accessCode ?? null;

  return (
    <Zone z="mint">
      <Popup
        open
        onClose={onClose}
        gem={Users}
        title={data ? personName(data.student.fullName) : "Student"}
        width={760}
        actions={
          <Key
            className="mr-1 h-10 gap-1.5 px-4 text-[0.82rem] font-bold"
            onClick={() => setEdit((e) => !e)}
            title={edit ? "Cancel editing" : "Edit this student"}
          >
            {edit ? <X size={14} strokeWidth={2.6} /> : <Pencil size={14} strokeWidth={2.4} />}
            {edit ? "Cancel" : "Edit"}
          </Key>
        }
      >
        {isLoading || !data ? (
          <div className="space-y-3"><Shimmer h={70} /><Shimmer h={120} /><Shimmer h={160} /></div>
        ) : edit ? (
          <StudentEdit profile={data} onDone={() => { setEdit(false); refresh(); }} />
        ) : (
          <div className="space-y-4">
            {/* ---- identity strip ---- */}
            <div className="flex flex-wrap items-center gap-3.5">
              <Avatar name={data.student.fullName} color={data.student.avatarColor} size={62} />
              <div className="min-w-0 flex-1">
                <p className="d5-display truncate text-[1.3rem]" style={{ color: "var(--ink)" }}>{personName(data.student.fullName)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="d5-chip">{data.enrollment.sectionLabel}</span>
                  <span className="d5-chip d5-chip-plain">Roll {data.enrollment.rollNumber}</span>
                  <span className="d5-chip d5-chip-plain">{data.student.sex === "F" ? "Female" : "Male"}</span>
                  {data.enrollment.classTeacher && <span className="d5-chip d5-chip-plain">Homeroom · {data.enrollment.classTeacher}</span>}
                </div>
              </div>
              {data.student.status !== "ACTIVE" && <span className="d5-chip d5-chip-plain">{data.student.status.toLowerCase()}</span>}
            </div>

            {/* ---- identity + contacts ---- */}
            <div className="grid gap-3 sm:grid-cols-2">
              <ClayPanel className="space-y-2.5 p-4">
                <p className="d5-label flex items-center gap-1.5"><IdCard size={13} strokeWidth={2.2} /> Identity</p>
                <InfoRow icon={IdCard} label="Student ID" value={data.student.id} />
                <InfoRow icon={UserRound} label="Guardian" value={data.student.guardianName ? personName(data.student.guardianName) : "—"} />
                <InfoRow icon={Phone} label="Guard. phone" value={data.student.guardianPhone ?? "—"} />
                <InfoRow icon={CalendarDays} label="Born" value={data.student.dob ? fmtDay(data.student.dob) : "—"} />
                {data.student.emergencyContact && <InfoRow icon={AlertTriangle} label="Emergency" value={data.student.emergencyContact} />}
              </ClayPanel>

              <ClayPanel className="space-y-2.5 p-4">
                <p className="d5-label flex items-center gap-1.5"><Mail size={13} strokeWidth={2.2} /> Contact</p>
                {data.student.emails.length === 0 && data.student.email == null && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No email on file</p>}
                {(data.student.email ? [data.student.email, ...data.student.emails] : data.student.emails).map((em) => (
                  <div key={em} className="flex items-center gap-2">
                    <span className="d5-chip d5-chip-plain shrink-0"><Mail size={11} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 truncate text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>{em}</span>
                    <CopyBtn text={em} />
                  </div>
                ))}
                {(data.student.phone ? [data.student.phone, ...data.student.phones] : data.student.phones).map((ph) => (
                  <div key={ph} className="flex items-center gap-2">
                    <span className="d5-chip d5-chip-plain shrink-0"><Phone size={11} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 truncate text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>{ph}</span>
                    <CopyBtn text={ph} />
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <span className="d5-chip d5-chip-plain shrink-0"><MapPin size={11} strokeWidth={2.3} /></span>
                  <span className="min-w-0 flex-1 text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>{data.student.address || "—"}</span>
                </div>
              </ClayPanel>
            </div>

            {/* ---- sign-in code ---- */}
            <ClayPanel className="flex flex-wrap items-center gap-3 p-4">
              <span className="d5-gem shrink-0" style={{ width: 42, height: 42 }}><KeyRound size={19} strokeWidth={2.2} /></span>
              <div className="min-w-0 flex-1">
                <p className="d5-label mb-0.5">Sign-in code</p>
                <p className="d5-data text-[1.2rem] tracking-[0.14em]" style={{ color: "var(--ink)" }}>
                  {shownCode ? (codeShown ? shownCode : shownCode.replace(/./g, "•").slice(0, 8)) : "— no code —"}
                </p>
              </div>
              {shownCode && (
                <>
                  <button type="button" className="d5-key d5-key-round h-9 w-9" onClick={() => setCodeShown((s) => !s)} aria-label={codeShown ? "Hide code" : "Reveal code"}>
                    {codeShown ? <EyeOff size={15} strokeWidth={2.3} /> : <Eye size={15} strokeWidth={2.3} />}
                  </button>
                  <CopyBtn text={shownCode} />
                </>
              )}
              <RegenerateCode
                userId={data.student.userId}
                onDone={(c) => { setCode(c); setCodeShown(true); refresh(); }}
              />
            </ClayPanel>

            {/* ---- academics ---- */}
            <ClayPanel className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="d5-label flex items-center gap-1.5"><BookOpen size={13} strokeWidth={2.2} /> Subjects · {data.academics.resultCount} results</p>
                <div className="flex items-center gap-2">
                  {data.academics.band && <span className="d5-chip">{data.academics.band}</span>}
                  <span className="d5-data text-[1.15rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{pctText(data.academics.overall, 1)}</span>
                </div>
              </div>
              {data.academics.subjects.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No subjects assigned this year</p>}
              {data.academics.subjects.map((s) => (
                <div key={s.subjectId} className="flex items-center gap-2.5" style={{ "--a": s.color, "--a2": s.color, "--a-deep": s.color, "--a-ink": s.color } as CSSProperties}>
                  <span className="d5-gem shrink-0" style={{ width: 30, height: 30, fontSize: "0.62rem", fontWeight: 800 }}>
                    {s.subjectCode.slice(0, 3)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[0.88rem] font-semibold" style={{ color: "var(--ink)" }}>{s.subjectName}</span>
                      <span className="d5-data shrink-0 text-[0.82rem]" style={{ color: "var(--ink-2)" }}>
                        {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                      </span>
                    </div>
                    <div className="d5-bar-track mt-1 h-[8px]">
                      <div className="d5-bar-fill" style={{ width: `${s.avg == null ? 0 : Math.max(2, s.avg)}%` }} />
                    </div>
                    {s.teacherName && <p className="mt-0.5 truncate text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>{s.teacherName}</p>}
                  </div>
                </div>
              ))}
              {/* previous averages */}
              {data.academics.history.length > 0 && (
                <div>
                  <p className="d5-label mb-1.5 mt-2 flex items-center gap-1.5"><History size={12} strokeWidth={2.2} /> Previous years</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.academics.history.map((h) => (
                      <span key={h.yearId} className="d5-chip d5-chip-plain">
                        {h.yearId} · {h.sectionLabel} · {h.overall == null ? "—" : `${Math.round(h.overall)}%`}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </ClayPanel>

            {/* ---- attendance ---- */}
            <ClayPanel className="space-y-3 p-4">
              <p className="d5-label flex items-center gap-1.5"><Clock4 size={13} strokeWidth={2.2} /> Attendance</p>
              <div className="grid grid-cols-4 gap-2">
                <Stat label="Present" value={data.attendance.present} />
                <Stat label="Late" value={data.attendance.late} />
                <Stat label="Absent" value={data.attendance.absent} />
                <Stat label="Rate" value={pctText(data.attendance.rate, 1)} />
              </div>
              {data.attendance.ledger.length > 0 && (
                <div className="d5-scroll max-h-[130px] space-y-1 pr-1">
                  {data.attendance.ledger.slice(0, 12).map((l, i) => (
                    <div key={i} className="flex items-center gap-2 text-[0.8rem]">
                      <span className="d5-data shrink-0" style={{ color: "var(--ink-3)" }}>{fmtDay(l.date).slice(0, 6)}</span>
                      <span className={cn("d5-chip", l.status === "LATE" && "d5-sev-MINOR", l.status === "ABSENT" && "d5-sev-SEVERE", l.status === "EXCUSED" && "d5-sev-MODERATE")}>{l.status.toLowerCase()}</span>
                      <span className="min-w-0 flex-1 truncate text-[0.78rem]" style={{ color: "var(--ink-2)" }}>{l.note ?? l.teacher ?? ""}</span>
                    </div>
                  ))}
                </div>
              )}
            </ClayPanel>

            {/* ---- conduct ---- */}
            <ClayPanel className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="d5-label flex items-center gap-1.5"><ShieldAlert size={13} strokeWidth={2.2} /> Conduct</p>
                <div className="flex items-center gap-2">
                  <span className="d5-chip">{data.conduct.band.label}</span>
                  <span className="d5-data text-[1.1rem]" style={{ color: data.conduct.score >= 70 ? "var(--a-ink, var(--ink))" : "var(--danger)" }}>{data.conduct.score}</span>
                  <Key className="h-9 gap-1 px-3 text-[0.78rem] font-bold" onClick={() => setAddConduct((a) => !a)}>
                    <Plus size={14} strokeWidth={2.6} /> Record
                  </Key>
                </div>
              </div>
              {addConduct && <ConductForm studentId={data.student.id} onDone={() => { setAddConduct(false); refresh(); }} />}
              {data.conduct.records.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No incidents recorded</p>}
              {data.conduct.records.map((r) => (
                <ConductRow key={r.id} record={r} onDone={refresh} />
              ))}
            </ClayPanel>
          </div>
        )}
      </Popup>
    </Zone>
  );
}

/* ---------------- info row ---------------- */
function InfoRow({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="d5-chip d5-chip-plain shrink-0"><Icon size={11} strokeWidth={2.3} /></span>
      <span className="w-[72px] shrink-0 text-[0.68rem] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{label}</span>
      <span className="min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }} title={value}>{value}</span>
    </div>
  );
}

/* ---------------- regenerate code ---------------- */
function RegenerateCode({ userId, onDone }: { userId: string | null; onDone: (code: string) => void }) {
  const { loading, error, run } = useD5Post<{ code: string }>();
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        className="d5-key gap-1.5 px-3.5 py-2 text-[0.78rem] font-bold"
        disabled={loading || !userId}
        title="Issue a new code — the previous one stops working immediately"
        onClick={() =>
          userId && run(() => api<{ code: string }>("/api/admin/codes", { method: "PATCH", body: JSON.stringify({ userId, action: "rotate" }) }))
            ?.then((r) => { if (r) onDone(r.code); })
        }
      >
        <RefreshCw size={13} strokeWidth={2.4} className={loading ? "animate-spin" : undefined} />
        Regenerate
      </button>
      {error && <span className="text-[0.72rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</span>}
    </span>
  );
}

/* ============================================================
   CONDUCT — record / correct / void, all audited
   ============================================================ */
function ConductForm({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const { loading, error, run } = useD5Post<unknown>();
  const [severity, setSeverity] = useState<string>("MINOR");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  return (
    <div className="d5-well space-y-3 p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="d5-label mr-1">Severity</p>
        {SEVERITIES.map((s) => (
          <button key={s} type="button" className={cn("d5-chip cursor-pointer d5-sev-" + s, severity !== s && "opacity-45 saturate-50")} data-on={severity === s} onClick={() => setSeverity(s)}>
            {s[0] + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
      <Field label="Reason">
        <textarea className="d5-input" rows={2} placeholder="What happened (3–240 characters)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Date" className="w-[150px]">
          <input type="date" className="d5-input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <p className="flex-1 pb-2 text-[0.72rem] font-medium" style={{ color: "var(--ink-3)" }}>
          Signed off by the signed-in director on save
        </p>
        <button
          type="button"
          className="d5-key d5-key-acc px-4 py-2 text-[0.82rem] font-bold"
          disabled={loading || reason.trim().length < 3}
          onClick={() =>
            run(() => api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId, date, severity, reason }) }))
              ?.then((r) => { if (r !== null) onDone(); })
          }
        >
          {loading ? "Saving…" : "Save record"}
        </button>
      </div>
      {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
    </div>
  );
}

function ConductRow({ record, onDone }: { record: Profile["conduct"]["records"][number]; onDone: () => void }) {
  const [editing, setEditing] = useState(false);
  const { loading, error, run } = useD5Post<unknown>();
  const [reason, setReason] = useState(record.reason);
  const [severity, setSeverity] = useState(record.severity);
  const [auditNote, setAuditNote] = useState("");

  if (!editing) {
    return (
      <div className={cn("d5-row flex-col items-stretch gap-0.5 py-2", "d5-sev-" + record.severity)}>
        <div className="flex w-full items-center gap-2">
          <span className="d5-chip shrink-0">{record.severityLabel}</span>
          <span className="d5-data shrink-0 text-[0.74rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(record.date)}</span>
          <span className="min-w-0 flex-1" />
          <button type="button" className="d5-key d5-key-round h-7 w-7" onClick={() => setEditing(true)} aria-label="Correct this record" title="Correct this record">
            <Pencil size={12} strokeWidth={2.4} />
          </button>
        </div>
        <p className="w-full text-[0.84rem] font-medium" style={{ color: "var(--ink)" }}>{record.reason}</p>
        <p className="w-full text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>Recorded by {record.recordedBy}</p>
      </div>
    );
  }
  return (
    <div className="d5-well space-y-2.5 p-3">
      <div className="flex flex-wrap gap-1.5">
        {SEVERITIES.map((s) => (
          <button key={s} type="button" className={cn("d5-chip cursor-pointer d5-sev-" + s, severity !== s && "opacity-45 saturate-50")} onClick={() => setSeverity(s)}>
            {s[0] + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
      <textarea className="d5-input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Corrected reason" />
      <input className="d5-input" placeholder="Correction note (required for the audit log)" value={auditNote} onChange={(e) => setAuditNote(e.target.value)} aria-label="Audit note" />
      {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="d5-key d5-key-acc px-3.5 py-1.5 text-[0.78rem] font-bold"
          disabled={loading || auditNote.trim().length < 3}
          onClick={() =>
            run(() => api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: record.id, action: "edit", severity, reason, auditNote }) }))
              ?.then((r) => { if (r !== null) { setEditing(false); onDone(); } })
          }
        >
          <Save size={13} strokeWidth={2.4} /> Save
        </button>
        <button
          type="button"
          className="d5-key gap-1.5 px-3.5 py-1.5 text-[0.78rem] font-bold"
          style={{ color: "var(--danger)" }}
          disabled={loading || auditNote.trim().length < 3}
          title="Void this record (kept struck through in the ledger)"
          onClick={() =>
            run(() => api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: record.id, action: "void", voidReason: auditNote }) }))
              ?.then((r) => { if (r !== null) { setEditing(false); onDone(); } })
          }
        >
          <Trash2 size={13} strokeWidth={2.4} /> Void
        </button>
        <button type="button" className="d5-key ml-auto px-3.5 py-1.5 text-[0.78rem] font-bold" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </div>
  );
}

/* ============================================================
   EDIT MODE — full dossier edit with repeaters
   ============================================================ */
function StudentEdit({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const { loading, error, run } = useD5Post<unknown>();
  const s = profile.student;
  const [fullName, setFullName] = useState(s.fullName);
  const [sex, setSex] = useState(s.sex === "F" ? "F" : "M");
  const [dob, setDob] = useState(s.dob ? s.dob.slice(0, 10) : "");
  const [address, setAddress] = useState(s.address ?? "");
  const [guardianName, setGuardianName] = useState(s.guardianName ?? "");
  const [guardianPhone, setGuardianPhone] = useState(s.guardianPhone ?? "");
  const [emergency, setEmergency] = useState(s.emergencyContact ?? "");
  const [status, setStatus] = useState(s.status);
  const [emails, setEmails] = useState<string[]>([s.email ?? "", ...s.emails].filter(Boolean).length ? [s.email ?? "", ...s.emails].filter(Boolean) : [""]);
  const [phones, setPhones] = useState<string[]>([s.phone ?? "", ...s.phones].filter(Boolean).length ? [s.phone ?? "", ...s.phones].filter(Boolean) : [""]);

  const upd = (list: string[], set: (v: string[]) => void, i: number, v: string) => set(list.map((x, j) => (j === i ? v : x)));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name">
          <input className="d5-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Sex">
          <div className="d5-seg">
            {(["M", "F"] as const).map((x) => (
              <button key={x} type="button" className="d5-seg-item" data-on={sex === x} onClick={() => setSex(x)}>{x === "M" ? "Male" : "Female"}</button>
            ))}
          </div>
        </Field>
        <Field label="Date of birth">
          <input type="date" className="d5-input" value={dob} onChange={(e) => setDob(e.target.value)} />
        </Field>
        <Field label="Status">
          <select className="d5-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o[0] + o.slice(1).toLowerCase()}</option>)}
          </select>
        </Field>
      </div>

      <Repeat label="Emails" icon={Mail} values={emails} onChange={setEmails} update={(i, v) => upd(emails, setEmails, i, v)} placeholder="email@example.com" />
      <Repeat label="Phones" icon={Phone} values={phones} onChange={setPhones} update={(i, v) => upd(phones, setPhones, i, v)} placeholder="+251 …" />

      <Field label="Location">
        <input className="d5-input" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Guardian"><input className="d5-input" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} /></Field>
        <Field label="Guardian phone"><input className="d5-input" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} /></Field>
        <Field label="Emergency"><input className="d5-input" value={emergency} onChange={(e) => setEmergency(e.target.value)} /></Field>
      </div>

      {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onDone}>Done</button>
        <button
          type="button"
          className="d5-key d5-key-acc px-5 py-2.5 text-[0.88rem] font-bold"
          disabled={loading || fullName.trim().length < 3}
          onClick={() =>
            run(() => api(`/api/dm/students/${encodeURIComponent(s.id)}`, {
              method: "PATCH",
              body: JSON.stringify({
                fullName: fullName.trim(),
                sex,
                dob: dob || null,
                email: emails[0]?.trim() || null,
                emails: emails.slice(1).map((e) => e.trim()).filter(Boolean),
                phone: phones[0]?.trim() || null,
                phones: phones.slice(1).map((p) => p.trim()).filter(Boolean),
                address: address || null,
                guardianName: guardianName || null,
                guardianPhone: guardianPhone || null,
                emergencyContact: emergency || null,
                status,
              }),
            }))?.then((r) => { if (r !== null) onDone(); })
          }
        >
          <Save size={14} strokeWidth={2.4} /> {loading ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- repeater for emails / phones ---------------- */
function Repeat({ label, icon: Icon, values, onChange, update, placeholder }: {
  label: string; icon: typeof Mail; values: string[]; onChange: (v: string[]) => void; update: (i: number, v: string) => void; placeholder: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="d5-label flex items-center gap-1.5"><Icon size={12} strokeWidth={2.3} /> {label}</span>
        <button type="button" className="d5-key h-7 gap-1 px-2.5 text-[0.72rem] font-bold" onClick={() => onChange([...values, ""])}>
          <Plus size={12} strokeWidth={2.8} /> Add
        </button>
      </div>
      <div className="space-y-1.5">
        {values.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="d5-chip d5-chip-plain shrink-0" style={{ minWidth: 26, justifyContent: "center" }}>{i + 1}</span>
            <input className="d5-input" value={v} placeholder={placeholder} onChange={(e) => update(i, e.target.value)} aria-label={`${label} ${i + 1}`} />
            {values.length > 1 && (
              <button type="button" className="d5-key d5-key-round h-9 w-9 shrink-0" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}>
                <X size={13} strokeWidth={2.6} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
