"use client";
import { useState, type CSSProperties } from "react";
import {
  Users, Pencil, Eye, EyeOff, RefreshCw, ShieldAlert, Plus, Trash2, X,
  Mail, Phone, MapPin, CalendarDays, IdCard, KeyRound, BookOpen, History,
  Clock4, UserRound, Save, AlertTriangle, Check,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, Card, CopyBtn, Field, Key, Medal, Popup, Shimmer, Zone, useD6, useD6Post, pctText, fmtDay, personName, type Zone as Z } from "./kit";
import { cn } from "@/lib/utils";

/* ============================================================
   STUDENT PROFILE — the complete dossier in one jewel-box
   pop-up. Color-coded clay sub-cards: teal Contact, plum
   Sign-In Code plate, emerald Averages, saffron Attendance,
   coral Behavior Signature. Edit top-right. Every write goes
   through the audited backend and refreshes everywhere.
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

export function Dm6StudentProfile({ studentId, yearId, onClose, onChanged }: { studentId: string; yearId?: string; onClose: () => void; onChanged?: () => void }) {
  const qc = useQueryClient();
  const path = `/api/dm/students/${encodeURIComponent(studentId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const { data, isLoading, refetch } = useD6<Profile>(path);
  const [edit, setEdit] = useState(false);
  const [codeShown, setCodeShown] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [addConduct, setAddConduct] = useState(false);

  const refresh = () => {
    void refetch();
    onChanged?.();
    qc.invalidateQueries({ queryKey: ["d6", "/api/dm5/analysis"] });
    qc.invalidateQueries({ queryKey: ["d6", "/api/dm5/home"] });
  };
  const shownCode = code ?? data?.student.accessCode ?? null;
  const prevYear = data?.academics.previous ?? null;

  return (
    <Zone z="emerald">
      <Popup
        open
        onClose={onClose}
        medallion={Users}
        title={data ? personName(data.student.fullName) : "Student"}
        width={760}
        actions={
          <Key
            className="mr-1 h-10 gap-1.5 px-4 text-[0.82rem]"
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
            {/* ---- identity strip: recessed glowing avatar ring + chips ---- */}
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="d6-medal" style={{ width: 64, height: 64, borderRadius: "42%" }}>
                <Avatar name={data.student.fullName} color={data.student.avatarColor} size={56} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="d6-display truncate text-[1.3rem]">{personName(data.student.fullName)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="d6-chip">{data.enrollment.sectionLabel}</span>
                  <span className="d6-chip d6-chip-plain d6-data">Roll {data.enrollment.rollNumber}</span>
                  <span className="d6-chip d6-chip-plain">{data.student.sex === "F" ? "Female" : "Male"}</span>
                  {data.student.status !== "ACTIVE" && <span className="d6-chip d6-chip-plain">{data.student.status.toLowerCase()}</span>}
                </div>
              </div>
              {data.enrollment.classTeacher && (
                <span className="d6-chip d6-chip-plain hidden sm:inline-flex">Homeroom · {personName(data.enrollment.classTeacher)}</span>
              )}
            </div>

            {/* ===== CONTACT — teal-tinted glass block ===== */}
            <Zone z="teal">
              <Card className="d6-r-pod space-y-2.5 p-4">
                <p className="d6-label flex items-center gap-1.5"><Mail size={13} strokeWidth={2.2} /> Contact</p>
                {data.student.emails.length === 0 && data.student.email == null && data.student.phones.length === 0 && data.student.phone == null && (
                  <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No contact details on file</p>
                )}
                {(data.student.email ? [data.student.email, ...data.student.emails] : data.student.emails).map((em) => (
                  <div key={em} className="flex items-center gap-2">
                    <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><Mail size={12} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{em}</span>
                    <CopyBtn text={em} />
                  </div>
                ))}
                {(data.student.phone ? [data.student.phone, ...data.student.phones] : data.student.phones).map((ph) => (
                  <div key={ph} className="flex items-center gap-2">
                    <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><Phone size={12} strokeWidth={2.3} /></span>
                    <span className="d6-data min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{ph}</span>
                    <CopyBtn text={ph} />
                  </div>
                ))}
                <InfoRow icon={MapPin} label="Location" value={data.student.address || "—"} />
                <InfoRow icon={UserRound} label="Guardian" value={data.student.guardianName ? `${personName(data.student.guardianName)}${data.student.guardianPhone ? ` · ${data.student.guardianPhone}` : ""}` : "—"} />
                <InfoRow icon={CalendarDays} label="Born" value={data.student.dob ? fmtDay(data.student.dob) : "—"} />
                {data.student.emergencyContact && <InfoRow icon={AlertTriangle} label="Emergency" value={data.student.emergencyContact} />}
              </Card>
            </Zone>

            {/* ===== SIGN-IN CODE — plum embossed security plate ===== */}
            <Zone z="plum">
              <div className="d6-plate flex flex-wrap items-center gap-3 p-4">
                <span className="d6-medal" style={{ width: 44, height: 44 }}><KeyRound size={19} strokeWidth={2.2} /></span>
                <div className="min-w-0 flex-1">
                  <p className="d6-label mb-0.5 flex items-center gap-1"><IdCard size={11} strokeWidth={2.3} /> Student ID · Sign-In Code</p>
                  <p className="d6-plate-code text-[1.18rem]">
                    {shownCode ? (codeShown ? shownCode : shownCode.replace(/./g, "•").slice(0, 8)) : "— no code —"}
                  </p>
                </div>
                {shownCode && (
                  <>
                    <button type="button" className="d6-key d6-key-round h-9 w-9" onClick={() => setCodeShown((s) => !s)} aria-label={codeShown ? "Hide code" : "Reveal code"}>
                      {codeShown ? <EyeOff size={15} strokeWidth={2.3} /> : <Eye size={15} strokeWidth={2.3} />}
                    </button>
                    <CopyBtn text={shownCode} />
                  </>
                )}
                <RegenerateCode
                  userId={data.student.userId}
                  onDone={(c) => { setCode(c); setCodeShown(true); refresh(); }}
                />
              </div>
            </Zone>

            {/* ===== AVERAGES — emerald jewel score tiles ===== */}
            <Zone z="emerald">
              <Card className="d6-r-pod space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="d6-label flex items-center gap-1.5"><BookOpen size={13} strokeWidth={2.2} /> Averages · {data.academics.resultCount} results</p>
                  <div className="flex items-center gap-2">
                    {data.academics.band && <span className="d6-chip">{data.academics.band}</span>}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <ScoreTile label="Current" value={data.academics.overall} zone="emerald" />
                  <ScoreTile label="Last Year" value={prevYear?.overall ?? null} hint={prevYear?.yearId ?? undefined} zone="teal" />
                </div>
                {/* subject cylinders */}
                {data.academics.subjects.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {data.academics.subjects.map((s) => (
                      <div key={s.subjectId} className="flex items-center gap-2.5">
                        <span className="d6-medal d6-data" style={{ width: 30, height: 30, borderRadius: "40%", fontSize: "0.58rem", "--a": s.color, "--a2": s.color, "--a-deep": s.color, "--a-ink": s.color } as CSSProperties}>
                          {s.subjectCode.slice(0, 3)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[0.86rem] font-bold" style={{ color: "var(--ink)" }}>{s.subjectName}</span>
                            <span className="d6-data shrink-0 text-[0.8rem] font-bold" style={{ color: "var(--ink-2)" }}>
                              {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                            </span>
                          </div>
                          <div className="d6-hcyl mt-1" style={{ width: `${s.avg == null ? 2 : Math.max(3, s.avg)}%`, "--c1": s.color, "--c2": `color-mix(in srgb, ${s.color} 55%, #ffffff)` } as CSSProperties} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {data.academics.history.length > 0 && (
                  <div>
                    <p className="d6-label mb-1.5 mt-1 flex items-center gap-1.5"><History size={12} strokeWidth={2.2} /> History</p>
                    <div className="flex flex-wrap gap-1.5">
                      {data.academics.history.map((h) => (
                        <span key={h.yearId} className="d6-chip d6-chip-plain d6-data">
                          {h.yearId} · {shortClassOf(h.sectionLabel)} · {h.overall == null ? "—" : `${Math.round(h.overall)}%`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </Zone>

            {/* ===== ATTENDANCE — saffron pill metrics ===== */}
            <Zone z="gold">
              <Card className="d6-r-pod space-y-3 p-4">
                <p className="d6-label flex items-center gap-1.5"><Clock4 size={13} strokeWidth={2.2} /> Attendance</p>
                <div className="grid grid-cols-4 gap-2">
                  <PillStat label="Present" value={data.attendance.present} tone="#65a30d" />
                  <PillStat label="Late" value={data.attendance.late} tone="#d97706" />
                  <PillStat label="Absent" value={data.attendance.absent} tone="#e11d48" />
                  <PillStat label="Rate" value={pctText(data.attendance.rate, 1)} tone="#0d9488" isText />
                </div>
                {data.attendance.ledger.length > 0 && (
                  <div className="d6-scroll max-h-[130px] space-y-1 pr-1">
                    {data.attendance.ledger.slice(0, 12).map((l, i) => (
                      <div key={i} className="flex items-center gap-2 text-[0.8rem]">
                        <span className="d6-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(l.date).slice(0, 6)}</span>
                        <span className={cn("d6-chip", l.status === "LATE" && "d6-sev-MINOR", l.status === "ABSENT" && "d6-sev-SEVERE", l.status === "EXCUSED" && "d6-sev-MODERATE")}>{l.status.toLowerCase()}</span>
                        <span className="min-w-0 flex-1 truncate text-[0.76rem] font-medium" style={{ color: "var(--ink-2)" }}>{l.note ?? l.teacher ?? ""}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Zone>

            {/* ===== BEHAVIOR SIGNATURE — coral clay block ===== */}
            <Zone z="coral">
              <Card className="d6-r-pod space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="d6-label flex items-center gap-1.5"><ShieldAlert size={13} strokeWidth={2.2} /> Behavior</p>
                  <div className="flex items-center gap-2">
                    <span className="d6-chip">{data.conduct.band.label}</span>
                    <span className="d6-data text-[1.05rem] font-bold" style={{ color: data.conduct.score >= 70 ? "var(--a-ink)" : "var(--danger)" }}>{data.conduct.score}</span>
                    <Key className="h-9 gap-1 px-3 text-[0.76rem]" onClick={() => setAddConduct((a) => !a)}>
                      <Plus size={13} strokeWidth={2.6} /> Record
                    </Key>
                  </div>
                </div>
                {addConduct && <SignatureForm studentId={data.student.id} onDone={() => { setAddConduct(false); refresh(); }} />}
                {data.conduct.records.length === 0 && !addConduct && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No incidents recorded</p>}
                {data.conduct.records.map((r) => (
                  <ConductRow key={r.id} record={r} onDone={refresh} />
                ))}
              </Card>
            </Zone>
          </div>
        )}
      </Popup>
    </Zone>
  );
}

function shortClassOf(label: string): string { return label.replace(/^Grade\s+/i, ""); }

/* ---------------- info row ---------------- */
function InfoRow({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><Icon size={12} strokeWidth={2.3} /></span>
      <span className="w-[64px] shrink-0 text-[0.64rem] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{label}</span>
      <span className="min-w-0 flex-1 truncate text-[0.84rem] font-semibold" style={{ color: "var(--ink)" }} title={value}>{value}</span>
    </div>
  );
}

/* ---------------- the jewel score tile ---------------- */
function ScoreTile({ label, value, hint, zone }: { label: string; value: number | null; hint?: string; zone: Z }) {
  return (
    <Zone z={zone}>
      <div className="d6-hero d6-r-pod flex flex-col items-center justify-center gap-0.5 py-4">
        <span className="d6-sweep" aria-hidden />
        <p className="d6-label relative z-[2]">{label}</p>
        <p className="d6-data relative z-[2] text-[1.7rem] font-bold leading-tight">{pctText(value, 1)}</p>
        {hint && <span className="d6-chip d6-chip-plain d6-data relative z-[2] text-[0.6rem]">{hint}</span>}
      </div>
    </Zone>
  );
}

/* ---------------- colored pill metric ---------------- */
function PillStat({ label, value, tone, isText }: { label: string; value: number | string; tone: string; isText?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-2 px-2 py-2.5" style={{ background: `color-mix(in srgb, ${tone} 13%, var(--card))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 26%, transparent), inset 0 1px 0 rgba(255,255,255,.4)` }}>
      <span className="d6-data text-[1.05rem] font-bold" style={{ color: tone }}>{value}</span>
      <span className="text-[0.6rem] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{label}</span>
      {!isText && <span className="sr-only">{` ${label} count`}</span>}
    </div>
  );
}

/* ---------------- regenerate code (spinning icon) ---------------- */
function RegenerateCode({ userId, onDone }: { userId: string | null; onDone: (code: string) => void }) {
  const { loading, error, run } = useD6Post<{ code: string }>();
  const [spin, setSpin] = useState(false);
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        className="d6-key gap-1.5 px-3.5 py-2 text-[0.78rem]"
        disabled={loading || !userId}
        title="Issue a new code — the previous one stops working immediately"
        onClick={() => {
          setSpin(true);
          setTimeout(() => setSpin(false), 460);
          if (userId) {
            run(() => api<{ code: string }>("/api/admin/codes", { method: "PATCH", body: JSON.stringify({ userId, action: "rotate" }) }))
              ?.then((r) => { if (r) onDone(r.code); });
          }
        }}
      >
        <RefreshCw size={13} strokeWidth={2.4} className={cn(loading || spin ? "d6-spin" : undefined)} />
        Regenerate
      </button>
      {error && <span className="text-[0.72rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</span>}
    </span>
  );
}

/* ============================================================
   BEHAVIOR SIGNATURE FORM — tactile tick, severity pills, reason
   ============================================================ */
function SignatureForm({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const { loading, error, run } = useD6Post<unknown>();
  const [severity, setSeverity] = useState<string>("MINOR");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [ticked, setTicked] = useState(false);

  return (
    <div className="d6-well space-y-3 p-3.5">
      {/* the tactile physical-looking tick */}
      <button type="button" className="flex w-full items-center gap-3 rounded-2 px-1 py-1 text-left" onClick={() => setTicked((t) => !t)} aria-pressed={ticked}>
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-all"
          style={{
            background: ticked ? "linear-gradient(150deg, #fda4af, #e11d48)" : "var(--card)",
            boxShadow: ticked
              ? "0 4px 10px -3px rgba(225,29,72,.5), inset 0 1px 1px rgba(255,255,255,.4)"
              : "inset 0 2px 5px -1px var(--well-edge), inset 0 0 0 1.5px var(--edge-strong)",
            color: ticked ? "#fff" : "var(--ink-3)",
          }}
          aria-hidden
        >
          {ticked ? <Check size={17} strokeWidth={3} /> : <ShieldAlert size={16} strokeWidth={2.2} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.88rem] font-bold" style={{ color: "var(--ink)" }}>Record a mistake tick</span>
          <span className="block text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>Signed by the signed-in director</span>
        </span>
      </button>

      {/* severity pill chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <p className="d6-label mr-1">Severity</p>
        {SEVERITIES.map((s) => (
          <button key={s} type="button" className={cn("d6-chip cursor-pointer d6-sev-" + s, severity !== s && "opacity-45 saturate-50")} onClick={() => setSeverity(s)}>
            {sevLabel(s)}
          </button>
        ))}
      </div>

      <Field label="Reason">
        <textarea className="d6-input" rows={2} placeholder="What happened (3–240 characters)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Date" className="w-[150px]">
          <input type="date" className="d6-input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <button
          type="button"
          className="d6-key d6-key-acc ml-auto gap-1.5 px-4 py-2 text-[0.82rem]"
          disabled={loading || reason.trim().length < 3 || !ticked}
          onClick={() =>
            run(() => api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId, date, severity, reason }) }))
              ?.then((r) => { if (r !== null) onDone(); })
          }
        >
          <Save size={13} strokeWidth={2.4} /> {loading ? "Saving…" : "Save"}
        </button>
      </div>
      {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
    </div>
  );
}

function sevLabel(s: string): string {
  return s === "MINOR" ? "Low" : s === "MODERATE" ? "Med" : s === "MAJOR" ? "High" : "Severe";
}

/* ---------------- conduct record row (editable) ---------------- */
function ConductRow({ record, onDone }: { record: Profile["conduct"]["records"][number]; onDone: () => void }) {
  const [editing, setEditing] = useState(false);
  const { loading, error, run } = useD6Post<unknown>();
  const [reason, setReason] = useState(record.reason);
  const [severity, setSeverity] = useState(record.severity);
  const [auditNote, setAuditNote] = useState("");

  if (!editing) {
    return (
      <div className={cn("d6-row flex-col items-stretch gap-0.5 py-2", "d6-sev-" + record.severity)}>
        <div className="flex w-full items-center gap-2">
          <span className="d6-chip shrink-0">{record.severityLabel}</span>
          <span className="d6-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(record.date)}</span>
          <span className="min-w-0 flex-1" />
          <button type="button" className="d6-key d6-key-round h-7 w-7" onClick={() => setEditing(true)} aria-label="Correct this record" title="Correct this record">
            <Pencil size={12} strokeWidth={2.4} />
          </button>
        </div>
        <p className="w-full text-[0.84rem] font-semibold" style={{ color: "var(--ink)" }}>{record.reason}</p>
        <p className="w-full text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>Recorded by {record.recordedBy}</p>
      </div>
    );
  }
  return (
    <div className="d6-well space-y-2.5 p-3">
      <div className="flex flex-wrap gap-1.5">
        {SEVERITIES.map((s) => (
          <button key={s} type="button" className={cn("d6-chip cursor-pointer d6-sev-" + s, severity !== s && "opacity-45 saturate-50")} onClick={() => setSeverity(s)}>
            {sevLabel(s)}
          </button>
        ))}
      </div>
      <textarea className="d6-input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Corrected reason" />
      <input className="d6-input" placeholder="Correction note (required for the audit log)" value={auditNote} onChange={(e) => setAuditNote(e.target.value)} aria-label="Audit note" />
      {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="d6-key d6-key-acc gap-1.5 px-3.5 py-1.5 text-[0.78rem]"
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
          className="d6-key gap-1.5 px-3.5 py-1.5 text-[0.78rem]"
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
        <button type="button" className="d6-key ml-auto px-3.5 py-1.5 text-[0.78rem]" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </div>
  );
}

/* ============================================================
   EDIT MODE — full dossier edit with repeaters
   ============================================================ */
function StudentEdit({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const { loading, error, run } = useD6Post<unknown>();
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
          <input className="d6-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Sex">
          <div className="d6-seg">
            {(["M", "F"] as const).map((x) => (
              <button key={x} type="button" className="d6-seg-item" data-on={sex === x} onClick={() => setSex(x)}>{x === "M" ? "Male" : "Female"}</button>
            ))}
          </div>
        </Field>
        <Field label="Date of birth">
          <input type="date" className="d6-input" value={dob} onChange={(e) => setDob(e.target.value)} />
        </Field>
        <Field label="Status">
          <select className="d6-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o[0] + o.slice(1).toLowerCase()}</option>)}
          </select>
        </Field>
      </div>

      <Repeat label="Emails" icon={Mail} values={emails} onChange={setEmails} update={(i, v) => upd(emails, setEmails, i, v)} placeholder="email@example.com" />
      <Repeat label="Phones" icon={Phone} values={phones} onChange={setPhones} update={(i, v) => upd(phones, setPhones, i, v)} placeholder="+251 …" />

      <Field label="Location">
        <input className="d6-input" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Guardian"><input className="d6-input" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} /></Field>
        <Field label="Guardian phone"><input className="d6-input" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} /></Field>
        <Field label="Emergency"><input className="d6-input" value={emergency} onChange={(e) => setEmergency(e.target.value)} /></Field>
      </div>

      {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onDone}>Done</button>
        <button
          type="button"
          className="d6-key d6-key-acc gap-1.5 px-5 py-2.5 text-[0.86rem]"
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
        <span className="d6-label flex items-center gap-1.5"><Icon size={12} strokeWidth={2.3} /> {label}</span>
        <button type="button" className="d6-key h-7 gap-1 px-2.5 text-[0.72rem]" onClick={() => onChange([...values, ""])}>
          <Plus size={12} strokeWidth={2.8} /> Add
        </button>
      </div>
      <div className="space-y-1.5">
        {values.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="d6-chip d6-chip-plain d6-data shrink-0" style={{ minWidth: 26, justifyContent: "center" }}>{i + 1}</span>
            <input className="d6-input" value={v} placeholder={placeholder} onChange={(e) => update(i, e.target.value)} aria-label={`${label} ${i + 1}`} />
            {values.length > 1 && (
              <button type="button" className="d6-key d6-key-round h-9 w-9 shrink-0" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}>
                <X size={13} strokeWidth={2.6} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
