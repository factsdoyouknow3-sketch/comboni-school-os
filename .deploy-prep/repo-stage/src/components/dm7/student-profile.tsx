"use client";
import { useState, type CSSProperties } from "react";
import {
  Pencil, ShieldAlert, Plus, Trash2, X,
  Mail, Phone, MapPin, CalendarDays, KeyRound, BookOpen, History,
  Clock4, UserRound, Save, AlertTriangle, Check,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import {
  Avatar, Card, Chip, CodePlate, CopyBtn, CylinderColumns, Empty, Field, GelPod,
  Key, Popup, RingGauge, Shimmer, Zone, useD7, useD7Post,
  pctText, fmtDay, personName, shortClass,
} from "./kit";
import { cn } from "@/lib/utils";

/* ============================================================
   STUDENT PROFILE — the complete dossier in one jelly-clay
   jewel-box pop-up. Color-coded clay sub-cards: teal Contact,
   plum Sign-In Code plate, emerald Academics, saffron
   Attendance, coral Behavior Signature. Edit gold pill in the
   header. Every write goes through the audited backend and
   refreshes everywhere.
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

export function Dm7StudentProfile({ studentId, yearId, onClose, onChanged }: { studentId: string; yearId?: string; onClose: () => void; onChanged?: () => void }) {
  const qc = useQueryClient();
  const path = `/api/dm/students/${encodeURIComponent(studentId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const { data, isLoading, error, refetch } = useD7<Profile>(path);
  const [edit, setEdit] = useState(false);
  const [codeShown, setCodeShown] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [addConduct, setAddConduct] = useState(false);

  const refresh = () => {
    void refetch();
    onChanged?.();
    void qc.invalidateQueries({ queryKey: ["d7", "/api/dm5/analysis"] });
    void qc.invalidateQueries({ queryKey: ["d7", "/api/dm5/home"] });
    void qc.invalidateQueries({ queryKey: ["d7", `/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`] });
  };
  const shownCode = code ?? data?.student.accessCode ?? null;
  const prevYear = data?.academics.previous ?? null;

  /* the subject-average cylinder chart — only subjects with a real
     average become bars, colors straight from each subject's jewel */
  const chartRows = (data?.academics.subjects ?? []).filter((s) => s.avg != null);
  const chartData = chartRows.map((s) => ({ id: s.subjectId, label: s.subjectName, value: s.avg as number }));
  const chartColors = chartRows.map((s) => [`color-mix(in srgb, ${s.color} 62%, #ffffff)`, s.color] as [string, string]);

  return (
    <Popup
      open
      onClose={onClose}
      medallion={UserRound}
      zone="teal"
      title={data ? personName(data.student.fullName) : "Student"}
      width={760}
      actions={
        <Zone z="gold" className="mr-1 flex flex-none">
          <Key
            acc
            className="h-10 gap-1.5 px-4 text-[0.82rem]"
            onClick={() => setEdit((e) => !e)}
            title={edit ? "Cancel editing" : "Edit this student"}
          >
            {edit ? <X size={14} strokeWidth={2.6} /> : <Pencil size={14} strokeWidth={2.4} />}
            {edit ? "Cancel" : "Edit"}
          </Key>
        </Zone>
      }
    >
      {isLoading || !data ? (
        error ? (
          <Empty icon={UserRound} text="Could not load this student" />
        ) : (
          <div className="space-y-3"><Shimmer h={70} /><Shimmer h={120} /><Shimmer h={160} /></div>
        )
      ) : edit ? (
        <StudentEdit profile={data} onDone={() => { setEdit(false); refresh(); }} />
      ) : (
        <div className="space-y-4">
          {/* ---- identity strip: recessed avatar well + chips ---- */}
          <div className="flex flex-wrap items-center gap-3.5">
            <span
              className="grid h-16 w-16 shrink-0 place-items-center rounded-[24px]"
              style={{ background: "var(--well)", boxShadow: "inset 0 3px 8px -2px var(--well-edge), inset 0 0 0 1px var(--edge-soft)" }}
            >
              <Avatar name={data.student.fullName} color={data.student.avatarColor} size={54} />
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
              <Chip>{data.enrollment.sectionLabel}</Chip>
              <Chip plain className="d7-data">Roll {data.enrollment.rollNumber}</Chip>
              <Chip plain>{data.student.sex === "F" ? "Female" : "Male"}</Chip>
              {data.student.status !== "ACTIVE" && <Chip plain>{data.student.status.toLowerCase()}</Chip>}
              {data.enrollment.room && <Chip plain>{data.enrollment.room}</Chip>}
            </div>
            {data.enrollment.classTeacher && (
              <Chip plain className="hidden sm:inline-flex">Homeroom · {personName(data.enrollment.classTeacher)}</Chip>
            )}
          </div>

          {/* ===== CONTACT — teal clay block ===== */}
          <Zone z="teal">
            <Card radius="pod" className="space-y-2.5 p-4">
              <p className="d7-label flex items-center gap-1.5"><Mail size={13} strokeWidth={2.2} /> Contact</p>
              {data.student.emails.length === 0 && data.student.email == null && data.student.phones.length === 0 && data.student.phone == null && (
                <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No contact details on file</p>
              )}
              {(data.student.email ? [data.student.email, ...data.student.emails] : data.student.emails).map((em) => (
                <div key={em} className="flex items-center gap-2">
                  <GelPod size={26}><Mail size={12} strokeWidth={2.3} /></GelPod>
                  <span className="min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{em}</span>
                  <CopyBtn text={em} />
                </div>
              ))}
              {(data.student.phone ? [data.student.phone, ...data.student.phones] : data.student.phones).map((ph) => (
                <div key={ph} className="flex items-center gap-2">
                  <GelPod size={26}><Phone size={12} strokeWidth={2.3} /></GelPod>
                  <span className="d7-data min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{ph}</span>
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
            <Card radius="pod" className="space-y-2.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="d7-label flex items-center gap-1.5"><KeyRound size={13} strokeWidth={2.2} /> Sign-In Code</p>
                {shownCode && <CopyBtn text={shownCode} />}
              </div>
              <RegeneratePlate
                userId={data.student.userId}
                code={shownCode}
                hidden={!codeShown}
                onToggle={() => setCodeShown((s) => !s)}
                onDone={(c) => { setCode(c); setCodeShown(true); refresh(); }}
              />
            </Card>
          </Zone>

          {/* ===== ACADEMICS — emerald jewel averages ===== */}
          <Zone z="emerald">
            <Card radius="pod" className="space-y-3 p-4">
              <p className="d7-label flex items-center gap-1.5"><BookOpen size={13} strokeWidth={2.2} /> Averages · {data.academics.resultCount} results</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="d7-well flex items-center justify-center py-3">
                  <RingGauge
                    value={data.academics.overall}
                    size={108}
                    width={10}
                    label="Current"
                    sub={data.academics.band ?? undefined}
                    digits={1}
                  />
                </div>
                <Zone z="teal">
                  <Card radius="pod" className="relative flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden py-3">
                    <span className="d7-sweep" aria-hidden />
                    <p className="d7-label relative z-[2]">Last Year</p>
                    <p className="d7-data relative z-[2] text-[1.7rem] font-bold leading-tight">{pctText(prevYear?.overall ?? null, 1)}</p>
                    {prevYear?.yearId ? (
                      <Chip plain className="relative z-[2]">{prevYear.yearId}</Chip>
                    ) : (
                      <span className="relative z-[2] text-[0.62rem] font-bold" style={{ color: "var(--ink-3)" }}>no record</span>
                    )}
                  </Card>
                </Zone>
              </div>

              {/* subject tiles — minmax grid, truncate, never bleeds */}
              {data.academics.subjects.length > 0 && (
                <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
                  {data.academics.subjects.map((s) => (
                    <SubjectTile key={s.subjectId} s={s} />
                  ))}
                </div>
              )}
              {data.academics.subjects.length === 0 && (
                <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No subject results yet</p>
              )}

              {/* the cylinder chart of subject averages */}
              {chartData.length > 0 && (
                <div className="pt-1">
                  <CylinderColumns data={chartData} colors={chartColors} max={100} suffix="%" height={150} />
                </div>
              )}

              {data.academics.history.length > 0 && (
                <div>
                  <p className="d7-label mb-1.5 mt-1 flex items-center gap-1.5"><History size={12} strokeWidth={2.2} /> History</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.academics.history.map((h) => (
                      <Chip key={h.yearId} plain className="d7-data">
                        {h.yearId} · {shortClass(h.sectionLabel)} · {h.overall == null ? "—" : `${Math.round(h.overall)}%`}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </Zone>

          {/* ===== ATTENDANCE — saffron pill strip ===== */}
          <Zone z="saffron">
            <Card radius="pod" className="space-y-3 p-4">
              <p className="d7-label flex items-center gap-1.5"><Clock4 size={13} strokeWidth={2.2} /> Attendance</p>
              <div className="grid grid-cols-4 gap-2">
                <AttPill label="Present" value={String(data.attendance.present)} tone="#65a30d" />
                <AttPill label="Late" value={String(data.attendance.late)} tone="#d97706" />
                <AttPill label="Absent" value={String(data.attendance.absent)} tone="#e11d48" />
                <AttPill label="Rate" value={pctText(data.attendance.rate, 1)} tone="#0d9488" />
              </div>
              {data.attendance.ledger.length > 0 && (
                <div className="d7-scroll max-h-[130px] space-y-1 pr-1">
                  {data.attendance.ledger.slice(0, 12).map((l, i) => (
                    <div key={i} className="flex items-center gap-2 text-[0.8rem]">
                      <span className="d7-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(l.date).slice(0, 6)}</span>
                      <span className={cn("d7-chip shrink-0", l.status === "LATE" && "d7-sev-MINOR", l.status === "ABSENT" && "d7-sev-SEVERE", l.status === "EXCUSED" && "d7-sev-MODERATE")}>{l.status.toLowerCase()}</span>
                      <span className="min-w-0 flex-1 truncate text-[0.76rem] font-medium" style={{ color: "var(--ink-2)" }}>{l.note ?? l.teacher ?? ""}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </Zone>

          {/* ===== BEHAVIOR SIGNATURE — coral clay block ===== */}
          <Zone z="coral">
            <Card radius="pod" className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="d7-label flex items-center gap-1.5"><ShieldAlert size={13} strokeWidth={2.2} /> Behavior</p>
                <div className="flex items-center gap-2">
                  <Chip>{data.conduct.band.label}</Chip>
                  <span className="d7-data text-[1.05rem] font-bold" style={{ color: data.conduct.score >= 70 ? "var(--a-ink)" : "var(--danger)" }}>{data.conduct.score}</span>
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
  );
}

/* ---------------- info row ---------------- */
function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  const unset = !value || value === "—";
  return (
    <div className="flex items-center gap-2.5">
      <GelPod size={26}><Icon size={12} strokeWidth={2.3} /></GelPod>
      <span className="w-[64px] shrink-0 text-[0.64rem] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{label}</span>
      {unset ? (
        <span className="min-w-0 flex-1 truncate text-[0.8rem] font-medium italic" style={{ color: "var(--ink-3)" }}>Not set</span>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[0.84rem] font-semibold" style={{ color: "var(--ink)" }} title={value}>{value}</span>
      )}
    </div>
  );
}

/* ---------------- attendance mini-pill ---------------- */
function AttPill({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <span className="d7-att-pill">
      <span className="d7-data text-[1.02rem] font-bold leading-tight" style={{ color: tone }}>{value}</span>
      <span className="d7-label">{label}</span>
    </span>
  );
}

/* ---------------- subject tile — colored mini clay card ---------------- */
function SubjectTile({ s }: { s: Profile["academics"]["subjects"][number] }) {
  return (
    <Card radius="squircle" className="min-w-0 p-2.5">
      <div className="flex items-center gap-2">
        <span
          className="d7-data grid h-7 w-7 shrink-0 place-items-center rounded-[10px] text-[0.54rem] font-extrabold"
          style={{
            background: `color-mix(in srgb, ${s.color} 18%, var(--card))`,
            color: `color-mix(in srgb, ${s.color} 55%, var(--ink))`,
            boxShadow: `inset 0 1px 0 var(--rim-soft), inset 0 0 0 1px color-mix(in srgb, ${s.color} 34%, transparent)`,
          }}
        >
          {s.subjectCode.slice(0, 3)}
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.8rem] font-bold" style={{ color: "var(--ink)" }} title={s.subjectName}>{s.subjectName}</span>
        <span className="d7-data shrink-0 text-[0.78rem] font-bold" style={{ color: "var(--ink-2)" }}>
          {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
        </span>
      </div>
      <div
        className="d7-hcyl mt-2"
        style={{ height: 7, width: `${s.avg == null ? 3 : Math.max(4, s.avg)}%`, "--c1": `color-mix(in srgb, ${s.color} 60%, #ffffff)`, "--c2": s.color } as CSSProperties}
      />
      {s.teacherName && <p className="mt-1.5 truncate text-[0.62rem] font-semibold" style={{ color: "var(--ink-3)" }}>{s.teacherName}</p>}
    </Card>
  );
}

/* ---------------- regenerate plate — embossed well + spinning
   circular control, the code never wraps ---------------- */
function RegeneratePlate({ userId, code, hidden, onToggle, onDone }: { userId: string | null; code: string | null; hidden: boolean; onToggle: () => void; onDone: (code: string) => void }) {
  const { loading, error, run } = useD7Post<{ code: string }>();
  return (
    <div>
      <CodePlate
        label="Student ID"
        code={code}
        hidden={hidden}
        onToggle={onToggle}
        onRegenerate={() => {
          if (userId) {
            void run(() => api<{ code: string }>("/api/admin/codes", { method: "PATCH", body: JSON.stringify({ userId, action: "rotate" }) }))
              .then((r) => { if (r) onDone(r.code); });
          }
        }}
        regenerating={loading}
      />
      {error && <p className="mt-1 px-1 text-[0.72rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
    </div>
  );
}

/* ============================================================
   BEHAVIOR SIGNATURE FORM — tactile tick, severity pills, reason
   ============================================================ */
function SignatureForm({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const { loading, error, run } = useD7Post<unknown>();
  const [severity, setSeverity] = useState<string>("MINOR");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [ticked, setTicked] = useState(false);

  return (
    <div className="d7-well space-y-3 p-3.5">
      {/* the tactile physical-looking tick */}
      <button type="button" className="flex w-full items-center gap-3 px-1 py-1 text-left" onClick={() => setTicked((t) => !t)} aria-pressed={ticked}>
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
        <p className="d7-label mr-1">Severity</p>
        {SEVERITIES.map((s) => (
          <button key={s} type="button" className={cn("d7-chip cursor-pointer", "d7-sev-" + s, severity !== s && "opacity-45 saturate-50")} onClick={() => setSeverity(s)} aria-pressed={severity === s}>
            {sevLabel(s)}
          </button>
        ))}
      </div>

      <Field label="Reason">
        <textarea className="d7-input" rows={2} placeholder="What happened (3–240 characters)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Date" className="w-[150px]">
          <input type="date" className="d7-input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Key
          acc
          className="ml-auto gap-1.5 px-4 py-2 text-[0.82rem]"
          disabled={loading || reason.trim().length < 3 || !ticked}
          onClick={() => {
            void run(() => api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId, date, severity, reason }) }))
              .then((r) => { if (r !== null) onDone(); });
          }}
        >
          <Save size={13} strokeWidth={2.4} /> {loading ? "Saving…" : "Save"}
        </Key>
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
  const { loading, error, run } = useD7Post<unknown>();
  const [reason, setReason] = useState(record.reason);
  const [severity, setSeverity] = useState(record.severity);
  const [auditNote, setAuditNote] = useState("");

  if (!editing) {
    return (
      <div className={cn("d7-row flex-col items-stretch gap-0.5 py-2", "d7-sev-" + record.severity)}>
        <div className="flex w-full items-center gap-2">
          <span className="d7-chip shrink-0">{record.severityLabel}</span>
          <span className="d7-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(record.date)}</span>
          <span className="min-w-0 flex-1" />
          <Key className="d7-key-round h-7 w-7" onClick={() => setEditing(true)} ariaLabel="Correct this record" title="Correct this record">
            <Pencil size={12} strokeWidth={2.4} />
          </Key>
        </div>
        <p className="w-full text-[0.84rem] font-semibold" style={{ color: "var(--ink)" }}>{record.reason}</p>
        <p className="w-full text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>Recorded by {record.recordedBy}</p>
      </div>
    );
  }
  return (
    <div className="d7-well space-y-2.5 p-3">
      <div className="flex flex-wrap gap-1.5">
        {SEVERITIES.map((s) => (
          <button key={s} type="button" className={cn("d7-chip cursor-pointer", "d7-sev-" + s, severity !== s && "opacity-45 saturate-50")} onClick={() => setSeverity(s)} aria-pressed={severity === s}>
            {sevLabel(s)}
          </button>
        ))}
      </div>
      <textarea className="d7-input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Corrected reason" />
      <input className="d7-input" placeholder="Correction note (required for the audit log)" value={auditNote} onChange={(e) => setAuditNote(e.target.value)} aria-label="Audit note" />
      {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Key
          acc
          className="gap-1.5 px-3.5 py-1.5 text-[0.78rem]"
          disabled={loading || auditNote.trim().length < 3}
          onClick={() => {
            void run(() => api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: record.id, action: "edit", severity, reason, auditNote }) }))
              .then((r) => { if (r !== null) { setEditing(false); onDone(); } });
          }}
        >
          <Save size={13} strokeWidth={2.4} /> Save
        </Key>
        <Key
          className="gap-1.5 px-3.5 py-1.5 text-[0.78rem]"
          style={{ color: "var(--danger)" }}
          disabled={loading || auditNote.trim().length < 3}
          title="Void this record (kept struck through in the ledger)"
          onClick={() => {
            void run(() => api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: record.id, action: "void", voidReason: auditNote }) }))
              .then((r) => { if (r !== null) { setEditing(false); onDone(); } });
          }}
        >
          <Trash2 size={13} strokeWidth={2.4} /> Void
        </Key>
        <Key className="ml-auto px-3.5 py-1.5 text-[0.78rem]" onClick={() => setEditing(false)}>Cancel</Key>
      </div>
    </div>
  );
}

/* ============================================================
   EDIT MODE — full dossier edit with repeaters
   ============================================================ */
function StudentEdit({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const { loading, error, run } = useD7Post<unknown>();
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
          <input className="d7-input" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
        </Field>
        <Field label="Sex">
          <div className="d7-seg">
            {(["M", "F"] as const).map((x) => (
              <button key={x} type="button" className="d7-seg-item" data-on={sex === x} onClick={() => setSex(x)}>{x === "M" ? "Male" : "Female"}</button>
            ))}
          </div>
        </Field>
        <Field label="Date of birth">
          <input type="date" className="d7-input" value={dob} onChange={(e) => setDob(e.target.value)} />
        </Field>
        <Field label="Status">
          <div className="d7-seg flex-wrap">
            {STATUS_OPTIONS.map((o) => (
              <button key={o} type="button" className="d7-seg-item" data-on={status === o} style={{ flex: "1 1 30%" }} onClick={() => setStatus(o)}>
                {o[0] + o.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <Repeat label="Emails" icon={Mail} values={emails} onChange={setEmails} update={(i, v) => upd(emails, setEmails, i, v)} placeholder="email@example.com" />
      <Repeat label="Phones" icon={Phone} values={phones} onChange={setPhones} update={(i, v) => upd(phones, setPhones, i, v)} placeholder="+251 …" />

      <Field label="Location">
        <input className="d7-input" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Guardian"><input className="d7-input" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} /></Field>
        <Field label="Guardian phone"><input className="d7-input" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} /></Field>
        <Field label="Emergency"><input className="d7-input" value={emergency} onChange={(e) => setEmergency(e.target.value)} /></Field>
      </div>

      {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex justify-end gap-2">
        <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onDone}>Done</Key>
        <Key
          acc
          className="gap-1.5 px-5 py-2.5 text-[0.86rem]"
          disabled={loading || fullName.trim().length < 3}
          onClick={() => {
            void run(() => api(`/api/dm/students/${encodeURIComponent(s.id)}`, {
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
            })).then((r) => { if (r !== null) onDone(); });
          }}
        >
          <Save size={14} strokeWidth={2.4} /> {loading ? "Saving…" : "Save changes"}
        </Key>
      </div>
    </div>
  );
}

/* ---------------- repeater for emails / phones ---------------- */
function Repeat({ label, icon: Icon, values, onChange, update, placeholder }: {
  label: string; icon: LucideIcon; values: string[]; onChange: (v: string[]) => void; update: (i: number, v: string) => void; placeholder: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="d7-label flex items-center gap-1.5"><Icon size={12} strokeWidth={2.3} /> {label}</span>
        <Key className="d7-key-sm h-7 gap-1" onClick={() => onChange([...values, ""])}>
          <Plus size={12} strokeWidth={2.8} /> Add
        </Key>
      </div>
      <div className="space-y-1.5">
        {values.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="d7-chip d7-chip-plain d7-data shrink-0 justify-center" style={{ minWidth: 26 }}>{i + 1}</span>
            <input className="d7-input" value={v} placeholder={placeholder} onChange={(e) => update(i, e.target.value)} aria-label={`${label} ${i + 1}`} />
            {values.length > 1 && (
              <Key className="d7-key-round h-9 w-9 shrink-0" onClick={() => onChange(values.filter((_, j) => j !== i))} ariaLabel={`Remove ${label.toLowerCase()} ${i + 1}`}>
                <X size={13} strokeWidth={2.6} />
              </Key>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
