"use client";
import { useState } from "react";
import {
  GraduationCap, Pencil, X, Mail, Phone, MapPin, KeyRound, Save,
  BookOpen, DoorOpen, Plus, Trash2, Eye, EyeOff, Briefcase, Check, RefreshCw,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, Card, CopyBtn, Field, Key, Medal, Popup, Shimmer, Zone, useD6, useD6Post, pctText, titledName, personName, type Zone as Z } from "./kit";
import { cn } from "@/lib/utils";

/* ============================================================
   TEACHER PROFILE — identity, contacts, sign-in code, main
   subject (with system-wide auto-relocation), classes taught,
   homeroom and credentials. All writes propagate through the
   live API graph.
   ============================================================ */

type TeacherProfile = {
  teacher: {
    id: string; fullName: string; title: string; subjectTaught: string;
    email: string | null; accountEmail: string | null; phone: string | null;
    avatarColor: string | null; accessCode: string | null; userId: string | null;
    education: string | null; address: string | null;
    emails: string[]; phones: string[];
  };
  yearId: string;
  homeroom: {
    sectionId: string; label: string; avg: number | null; lateTotal: number; absentTotal: number; conductTotal: number;
    students: { id: string; name: string; avatarColor: string | null; avg: number | null; late: number; absent: number; conduct: number }[];
  } | null;
  portfolio: {
    assignmentId: string;
    subject: { id: string; name: string; code: string; color: string };
    section: { id: string; label: string; gradeLevel: number };
    avg: number | null; assessed: number; graded: number;
  }[];
  career: { yearId: string; assignments: number; subjects: string[]; sections: string[] }[];
  allSections: { id: string; label: string; gradeId: string }[];
  allSubjects: { id: string; name: string; code: string; color: string }[];
};

export function Dm6TeacherProfile({ teacherId, onClose, onChanged }: { teacherId: string; onClose: () => void; onChanged?: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading, refetch } = useD6<TeacherProfile>(`/api/dm/teachers/${encodeURIComponent(teacherId)}`);
  const [edit, setEdit] = useState(false);
  const [codeShown, setCodeShown] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const refresh = () => {
    void refetch();
    onChanged?.();
    qc.invalidateQueries({ queryKey: ["d6", "/api/dm/teachers"] });
  };
  const shownCode = code ?? data?.teacher.accessCode ?? null;

  return (
    <Zone z="gold">
      <Popup
        open
        onClose={onClose}
        medallion={GraduationCap}
        title={data ? titledName(data.teacher.title, data.teacher.fullName) : "Teacher"}
        width={760}
        actions={
          <Key className="mr-1 h-10 gap-1.5 px-4 text-[0.82rem]" onClick={() => setEdit((e) => !e)}>
            {edit ? <X size={14} strokeWidth={2.6} /> : <Pencil size={14} strokeWidth={2.4} />}
            {edit ? "Cancel" : "Edit"}
          </Key>
        }
      >
        {isLoading || !data ? (
          <div className="space-y-3"><Shimmer h={70} /><Shimmer h={120} /><Shimmer h={160} /></div>
        ) : edit ? (
          <TeacherEdit profile={data} onDone={() => { setEdit(false); refresh(); }} />
        ) : (
          <div className="space-y-4">
            {/* ---- identity strip ---- */}
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="d6-medal" style={{ width: 64, height: 64, borderRadius: "42%" }}>
                <Avatar name={data.teacher.fullName} color={data.teacher.avatarColor} size={56} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="d6-display truncate text-[1.3rem]">{titledName(data.teacher.title, data.teacher.fullName)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="d6-chip">{data.teacher.subjectTaught}</span>
                  {data.homeroom && <span className="d6-chip d6-chip-plain">Homeroom · {data.homeroom.label}</span>}
                  <span className="d6-chip d6-chip-plain d6-data">{data.teacher.id}</span>
                </div>
              </div>
            </div>

            {/* ===== CONTACT — teal glass block ===== */}
            <Zone z="teal">
              <Card className="d6-r-pod space-y-2.5 p-4">
                <p className="d6-label flex items-center gap-1.5"><Mail size={13} strokeWidth={2.2} /> Contact</p>
                {[data.teacher.accountEmail, data.teacher.email, ...data.teacher.emails].filter((v): v is string => Boolean(v)).filter((v, i, a) => a.indexOf(v) === i).map((em) => (
                  <div key={em} className="flex items-center gap-2">
                    <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><Mail size={12} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{em}</span>
                    <CopyBtn text={em} />
                  </div>
                ))}
                {[data.teacher.phone, ...data.teacher.phones].filter((v): v is string => Boolean(v)).map((ph) => (
                  <div key={ph} className="flex items-center gap-2">
                    <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><Phone size={12} strokeWidth={2.3} /></span>
                    <span className="d6-data min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{ph}</span>
                    <CopyBtn text={ph} />
                  </div>
                ))}
                <div className="flex items-center gap-2.5">
                  <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><MapPin size={12} strokeWidth={2.3} /></span>
                  <span className="min-w-0 flex-1 text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{data.teacher.address || "—"}</span>
                </div>
              </Card>
            </Zone>

            {/* ===== SIGN-IN CODE — plum embossed plate ===== */}
            <Zone z="plum">
              <div className="d6-plate flex flex-wrap items-center gap-3 p-4">
                <span className="d6-medal" style={{ width: 44, height: 44 }}><KeyRound size={19} strokeWidth={2.2} /></span>
                <div className="min-w-0 flex-1">
                  <p className="d6-label mb-0.5">Teacher ID · Sign-In Code</p>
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
                  userId={data.teacher.userId}
                  onDone={(c) => { setCode(c); setCodeShown(true); refresh(); }}
                />
              </div>
            </Zone>

            {/* ===== MAIN SUBJECT + CREDENTIALS ===== */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Zone z="gold">
                <div className="d6-hero d6-r-pod flex h-full flex-col items-center justify-center gap-1 p-4">
                  <span className="d6-sweep" aria-hidden />
                  <p className="d6-label relative z-[2]">Main Subject</p>
                  <p className="d6-display relative z-[2] text-center text-[1.35rem] leading-tight">{data.teacher.subjectTaught}</p>
                  <p className="relative z-[2] text-[0.66rem] font-bold opacity-70">changes relocate the roster</p>
                </div>
              </Zone>
              <Zone z="emerald">
                <Card className="d6-r-pod h-full space-y-2.5 p-4">
                  <p className="d6-label flex items-center gap-1.5"><Briefcase size={13} strokeWidth={2.2} /> Credentials</p>
                  <div className="flex items-center gap-2.5">
                    <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><GraduationCap size={12} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{data.teacher.education || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="d6-medal" style={{ width: 26, height: 26, borderRadius: "40%" }}><DoorOpen size={12} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>
                      {data.homeroom ? `Homeroom of ${data.homeroom.label} · ${data.homeroom.students.length}` : "No homeroom"}
                    </span>
                  </div>
                </Card>
              </Zone>
            </div>

            {/* ===== CLASSES TAUGHT ===== */}
            <Card className="space-y-2.5 p-4">
              <p className="d6-label flex items-center gap-1.5"><BookOpen size={13} strokeWidth={2.2} /> Classes · {data.portfolio.length}</p>
              {data.portfolio.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No classes assigned this year</p>}
              {data.portfolio.map((p) => (
                <div key={p.assignmentId} className="d6-row" style={{ "--a": p.subject.color, "--a-ink": p.subject.color } as React.CSSProperties}>
                  <span className="d6-chip d6-data shrink-0">{p.section.label}</span>
                  <span className="min-w-0 flex-1 truncate text-[0.86rem] font-bold">{p.subject.name}</span>
                  <span className="d6-data shrink-0 text-[0.86rem] font-bold" style={{ color: "var(--a-ink)" }}>{pctText(p.avg, 1)}</span>
                </div>
              ))}
              {data.career.length > 1 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {data.career.map((c) => (
                    <span key={c.yearId} className="d6-chip d6-chip-plain d6-data">{c.yearId} · {c.assignments}</span>
                  ))}
                </div>
              )}
            </Card>

            {/* ===== HOMEROOM ROSTER ===== */}
            {data.homeroom && (
              <Zone z="teal">
                <Card className="d6-r-pod space-y-2.5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="d6-label flex items-center gap-1.5"><DoorOpen size={13} strokeWidth={2.2} /> {data.homeroom.label}</p>
                    <div className="flex gap-1.5">
                      <span className="d6-chip d6-chip-plain d6-data">{pctText(data.homeroom.avg, 1)}</span>
                      <span className="d6-chip d6-sev-MINOR d6-data">{data.homeroom.lateTotal} late</span>
                      <span className="d6-chip d6-sev-SEVERE d6-data">{data.homeroom.absentTotal} abs</span>
                    </div>
                  </div>
                  <div className="d6-scroll max-h-[190px] space-y-1 pr-1">
                    {data.homeroom.students.map((s) => (
                      <div key={s.id} className="d6-row py-1.5">
                        <Avatar name={s.name} color={s.avatarColor} size={30} />
                        <span className="min-w-0 flex-1 truncate text-[0.88rem] font-bold" title={s.name}>{personName(s.name)}</span>
                        <span className="d6-data text-[0.82rem] font-bold" style={{ color: "var(--a-ink)" }}>{s.avg == null ? "—" : `${Math.round(s.avg)}%`}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </Zone>
            )}
          </div>
        )}
      </Popup>
    </Zone>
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
   EDIT MODE — personal info, contacts, main subject, homeroom,
   and the live assignments editor.
   ============================================================ */
function TeacherEdit({ profile, onDone }: { profile: TeacherProfile; onDone: () => void }) {
  const { loading, error, run } = useD6Post<unknown>();
  const t = profile.teacher;
  const [fullName, setFullName] = useState(t.fullName);
  const [title, setTitle] = useState(t.title);
  const [education, setEducation] = useState(t.education ?? "");
  const [address, setAddress] = useState(t.address ?? "");
  const [subjectTaught, setSubjectTaught] = useState(t.subjectTaught);
  const [homeroom, setHomeroom] = useState(profile.homeroom?.sectionId ?? "");
  const [emails, setEmails] = useState<string[]>([t.accountEmail ?? t.email ?? "", ...t.emails].filter(Boolean).length ? [t.accountEmail ?? t.email ?? "", ...t.emails].filter(Boolean) : [""]);
  const [phones, setPhones] = useState<string[]>([t.phone ?? "", ...t.phones].filter(Boolean).length ? [t.phone ?? "", ...t.phones].filter(Boolean) : [""]);

  /* assignment editor state */
  const [newSection, setNewSection] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const upd = (list: string[], set: (v: string[]) => void, i: number, v: string) => set(list.map((x, j) => (j === i ? v : x)));

  const savePersonal = () =>
    run(() => api(`/api/dm/teachers/${encodeURIComponent(t.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        fullName: fullName.trim(),
        title,
        subjectTaught: subjectTaught.trim(),
        education: education || null,
        address: address || null,
        email: emails[0]?.trim() || null,
        emails: emails.slice(1).map((e) => e.trim()).filter(Boolean),
        phone: phones[0]?.trim() || null,
        phones: phones.slice(1).map((p) => p.trim()).filter(Boolean),
        homeroomSectionId: homeroom || null,
      }),
    }))?.then((r) => { if (r !== null) onDone(); });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-3">
          <Field label="Title">
            <select className="d6-input" value={title} onChange={(e) => setTitle(e.target.value)}>
              <option>Mr.</option><option>Sr.</option><option>Ms.</option>
            </select>
          </Field>
          <Field label="Full name">
            <input className="d6-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
        </div>
        <Field label="Main subject">
          <select className="d6-input" value={subjectTaught} onChange={(e) => setSubjectTaught(e.target.value)}>
            <option value="">— choose —</option>
            {profile.allSubjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
        </Field>
      </div>

      <Repeat label="Emails" icon={Mail} values={emails} onChange={setEmails} update={(i, v) => upd(emails, setEmails, i, v)} placeholder="email@example.com" />
      <Repeat label="Phones" icon={Phone} values={phones} onChange={setPhones} update={(i, v) => upd(phones, setPhones, i, v)} placeholder="+251 …" />

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Location"><input className="d6-input" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
        <Field label="Education"><input className="d6-input" placeholder="e.g. BSc Physics" value={education} onChange={(e) => setEducation(e.target.value)} /></Field>
        <Field label="Homeroom">
          <select className="d6-input" value={homeroom} onChange={(e) => setHomeroom(e.target.value)}>
            <option value="">— none —</option>
            {profile.allSections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
      </div>

      {/* ---- assignments editor ---- */}
      <div className="d6-well p-3.5">
        <p className="d6-label mb-2">Teaching assignments</p>
        <div className="space-y-1.5">
          {profile.portfolio.map((p) => (
            <div key={p.assignmentId} className="flex items-center gap-2">
              <span className="d6-chip d6-data shrink-0">{p.section.label}</span>
              <span className="min-w-0 flex-1 truncate text-[0.86rem] font-bold" style={{ color: "var(--ink)" }}>{p.subject.name}</span>
              <button
                type="button"
                className="d6-key d6-key-round h-8 w-8 shrink-0"
                aria-label={`Remove ${p.subject.name} in ${p.section.label}`}
                title="Remove assignment"
                onClick={async () => {
                  const ok = await api(`/api/admin/assignments?id=${encodeURIComponent(p.assignmentId)}`, { method: "DELETE" }).catch((e: Error) => {
                    setAssignError(e.message);
                    return null;
                  });
                  if (ok) { setAssignError(null); onDone(); }
                }}
              >
                <Trash2 size={13} strokeWidth={2.4} />
              </button>
            </div>
          ))}
          {profile.portfolio.length === 0 && <p className="pb-1 text-[0.82rem]" style={{ color: "var(--ink-3)" }}>No classes yet</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <select className="d6-input w-auto min-w-[130px] flex-1" value={newSection} onChange={(e) => setNewSection(e.target.value)} aria-label="Section">
            <option value="">Section…</option>
            {profile.allSections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <select className="d6-input w-auto min-w-[130px] flex-1" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} aria-label="Subject">
            <option value="">Subject…</option>
            {profile.allSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button
            type="button"
            className="d6-key d6-key-acc shrink-0 gap-1.5 px-3.5 py-2 text-[0.8rem]"
            disabled={!newSection || !newSubject}
            onClick={async () => {
              if (!newSection || !newSubject) return;
              const sec = profile.allSections.find((s) => s.id === newSection);
              if (!sec) return;
              const ok = await api("/api/admin/assignments", {
                method: "POST",
                body: JSON.stringify({ teacherId: t.id, subjectId: newSubject, gradeId: sec.gradeId, sectionId: sec.id }),
              }).catch((e: Error) => {
                setAssignError(e.message);
                return null;
              });
              if (ok) { setAssignError(null); setNewSection(""); setNewSubject(""); onDone(); }
            }}
          >
            <Plus size={13} strokeWidth={2.8} /> Assign
          </button>
        </div>
        {assignError && <p className="mt-2 text-[0.78rem] font-semibold" style={{ color: "var(--danger)" }}>{assignError}</p>}
      </div>

      {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onDone}>Done</button>
        <button type="button" className="d6-key d6-key-acc gap-1.5 px-5 py-2.5 text-[0.86rem]" disabled={loading || fullName.trim().length < 3} onClick={savePersonal}>
          <Save size={14} strokeWidth={2.4} /> {loading ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- repeater (same pattern as students) ---------------- */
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
