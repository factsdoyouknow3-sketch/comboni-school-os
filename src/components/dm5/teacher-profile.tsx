"use client";
import { useState, type CSSProperties } from "react";
import {
  GraduationCap, Pencil, X, Mail, Phone, MapPin, KeyRound, Save,
  BookOpen, DoorOpen, Plus, Trash2, Eye, EyeOff, Briefcase,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, ClayPanel, CopyBtn, Field, Key, Popup, Shimmer, Zone, useD5, useD5Post, pctText, titledName, personName } from "./kit";

/* ============================================================
   TEACHER PROFILE — identity, contacts, sign-in code, teaching
   assignments and homeroom. Editing the main subject or a
   homeroom propagates everywhere through the live API graph.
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

export function Dm5TeacherProfile({ teacherId, onClose, onChanged }: { teacherId: string; onClose: () => void; onChanged?: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading, refetch } = useD5<TeacherProfile>(`/api/dm/teachers/${encodeURIComponent(teacherId)}`);
  const [edit, setEdit] = useState(false);
  const [codeShown, setCodeShown] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const refresh = () => { void refetch(); onChanged?.(); };
  const shownCode = code ?? data?.teacher.accessCode ?? null;

  return (
    <Zone z="lav">
      <Popup
        open
        onClose={onClose}
        gem={GraduationCap}
        title={data ? titledName(data.teacher.title, data.teacher.fullName) : "Teacher"}
        width={760}
        actions={
          <Key className="mr-1 h-10 gap-1.5 px-4 text-[0.82rem] font-bold" onClick={() => setEdit((e) => !e)}>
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
            {/* identity strip */}
            <div className="flex flex-wrap items-center gap-3.5">
              <Avatar name={data.teacher.fullName} color={data.teacher.avatarColor} size={62} />
              <div className="min-w-0 flex-1">
                <p className="d5-display truncate text-[1.3rem]" style={{ color: "var(--ink)" }}>
                  {titledName(data.teacher.title, data.teacher.fullName)}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="d5-chip">{data.teacher.subjectTaught}</span>
                  <span className="d5-chip d5-chip-plain">{data.teacher.id}</span>
                  {data.homeroom && <span className="d5-chip d5-chip-plain">Homeroom · {data.homeroom.label}</span>}
                </div>
              </div>
            </div>

            {/* contacts */}
            <div className="grid gap-3 sm:grid-cols-2">
              <ClayPanel className="space-y-2.5 p-4">
                <p className="d5-label flex items-center gap-1.5"><Mail size={13} strokeWidth={2.2} /> Contact</p>
                {[data.teacher.accountEmail, data.teacher.email, ...data.teacher.emails].filter((v): v is string => Boolean(v)).filter((v, i, a) => a.indexOf(v) === i).map((em) => (
                  <div key={em} className="flex items-center gap-2">
                    <span className="d5-chip d5-chip-plain shrink-0"><Mail size={11} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 truncate text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>{em}</span>
                    <CopyBtn text={em} />
                  </div>
                ))}
                {[data.teacher.phone, ...data.teacher.phones].filter((v): v is string => Boolean(v)).map((ph) => (
                  <div key={ph} className="flex items-center gap-2">
                    <span className="d5-chip d5-chip-plain shrink-0"><Phone size={11} strokeWidth={2.3} /></span>
                    <span className="min-w-0 flex-1 truncate text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>{ph}</span>
                    <CopyBtn text={ph} />
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <span className="d5-chip d5-chip-plain shrink-0"><MapPin size={11} strokeWidth={2.3} /></span>
                  <span className="min-w-0 flex-1 text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>{data.teacher.address || "—"}</span>
                </div>
              </ClayPanel>

              <ClayPanel className="space-y-2.5 p-4">
                <p className="d5-label flex items-center gap-1.5"><Briefcase size={13} strokeWidth={2.2} /> Credentials</p>
                <div className="flex items-center gap-2">
                  <span className="d5-chip d5-chip-plain shrink-0"><GraduationCap size={11} strokeWidth={2.3} /></span>
                  <span className="min-w-0 flex-1 text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>{data.teacher.education || "—"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="d5-chip d5-chip-plain shrink-0"><DoorOpen size={11} strokeWidth={2.3} /></span>
                  <span className="min-w-0 flex-1 text-[0.86rem] font-medium" style={{ color: "var(--ink)" }}>
                    {data.homeroom ? `Homeroom of ${data.homeroom.label} · ${data.homeroom.students.length} students` : "No homeroom"}
                  </span>
                </div>
                {data.career.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {data.career.map((c) => (
                      <span key={c.yearId} className="d5-chip d5-chip-plain">{c.yearId} · {c.assignments} classes</span>
                    ))}
                  </div>
                )}
              </ClayPanel>
            </div>

            {/* sign-in code */}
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
                  <button
                    type="button"
                    className="d5-key gap-1.5 px-3.5 py-2 text-[0.78rem] font-bold"
                    onClick={async () => {
                      if (!data.teacher.userId) return;
                      const r = await api<{ code: string }>("/api/admin/codes", {
                        method: "PATCH",
                        body: JSON.stringify({ userId: data.teacher.userId, action: "rotate" }),
                      }).catch(() => null);
                      if (r) { setCode(r.code); setCodeShown(true); refresh(); }
                    }}
                  >
                    Regenerate
                  </button>
                </>
              )}
            </ClayPanel>

            {/* teaching assignments */}
            <ClayPanel className="space-y-2.5 p-4">
              <p className="d5-label flex items-center gap-1.5"><BookOpen size={13} strokeWidth={2.2} /> Teaching · {data.portfolio.length} classes</p>
              {data.portfolio.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No classes assigned this year</p>}
              {data.portfolio.map((p) => (
                <div key={p.assignmentId} className="flex items-center gap-2.5" style={{ "--a": p.subject.color, "--a2": p.subject.color, "--a-deep": p.subject.color } as CSSProperties}>
                  <span className="d5-gem d5-data shrink-0" style={{ width: 34, height: 34, fontSize: "0.62rem" }}>{p.subject.code.slice(0, 3)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9rem] font-semibold" style={{ color: "var(--ink)" }}>
                      {p.subject.name} · {p.section.label}
                    </span>
                    <span className="block text-[0.7rem] font-medium" style={{ color: "var(--ink-3)" }}>
                      {p.assessed} assessments · {p.graded} graded
                    </span>
                  </span>
                  <span className="d5-data shrink-0 text-[0.88rem]" style={{ color: "var(--ink)" }}>{pctText(p.avg, 1)}</span>
                </div>
              ))}
            </ClayPanel>

            {/* homeroom roster */}
            {data.homeroom && (
              <ClayPanel className="space-y-2.5 p-4">
                <div className="flex items-center justify-between">
                  <p className="d5-label flex items-center gap-1.5"><DoorOpen size={13} strokeWidth={2.2} /> {data.homeroom.label}</p>
                  <div className="flex gap-1.5">
                    <span className="d5-chip d5-chip-plain">{pctText(data.homeroom.avg, 1)}</span>
                    <span className="d5-chip d5-chip-plain">{data.homeroom.lateTotal} late</span>
                    <span className="d5-chip d5-chip-plain">{data.homeroom.absentTotal} absent</span>
                  </div>
                </div>
                <div className="d5-scroll max-h-[190px] space-y-0.5 pr-1">
                  {data.homeroom.students.map((s) => (
                    <div key={s.id} className="d5-row py-1.5">
                      <Avatar name={s.name} color={s.avatarColor} size={30} />
                      <span className="min-w-0 flex-1 truncate text-[0.88rem] font-semibold" style={{ color: "var(--ink)" }} title={s.name}>{personName(s.name)}</span>
                      <span className="d5-data text-[0.82rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{s.avg == null ? "—" : `${Math.round(s.avg)}%`}</span>
                    </div>
                  ))}
                </div>
              </ClayPanel>
            )}
          </div>
        )}
      </Popup>
    </Zone>
  );
}

/* ============================================================
   EDIT MODE — personal info, contacts, main subject, homeroom,
   and the live assignments editor.
   ============================================================ */
function TeacherEdit({ profile, onDone }: { profile: TeacherProfile; onDone: () => void }) {
  const { loading, error, run } = useD5Post<unknown>();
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
            <select className="d5-input" value={title} onChange={(e) => setTitle(e.target.value)}>
              <option>Mr.</option><option>Sr.</option><option>Ms.</option>
            </select>
          </Field>
          <Field label="Full name">
            <input className="d5-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
        </div>
        <Field label="Main subject">
          <select className="d5-input" value={subjectTaught} onChange={(e) => setSubjectTaught(e.target.value)}>
            <option value="">— choose —</option>
            {profile.allSubjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            {subjectTaught && !profile.allSubjects.some((s) => s.name === subjectTaught) && <option value={subjectTaught}>{subjectTaught}</option>}
          </select>
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Education level">
          <input className="d5-input" placeholder="e.g. MSc Physics, AAU" value={education} onChange={(e) => setEducation(e.target.value)} />
        </Field>
        <Field label="Location">
          <input className="d5-input" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
      </div>

      <Repeat label="Emails" icon={Mail} values={emails} onChange={setEmails} update={(i, v) => upd(emails, setEmails, i, v)} placeholder="email@example.com" />
      <Repeat label="Phones" icon={Phone} values={phones} onChange={setPhones} update={(i, v) => upd(phones, setPhones, i, v)} placeholder="+251 …" />

      <Field label="Homeroom">
        <select className="d5-input" value={homeroom} onChange={(e) => setHomeroom(e.target.value)}>
          <option value="">— none —</option>
          {profile.allSections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </Field>

      {/* ---- assignments editor ---- */}
      <div className="d5-well p-3.5">
        <p className="d5-label mb-2">Teaching assignments</p>
        <div className="space-y-1.5">
          {profile.portfolio.map((p) => (
            <div key={p.assignmentId} className="flex items-center gap-2">
              <span className="d5-chip d5-chip-plain shrink-0">{p.section.label}</span>
              <span className="min-w-0 flex-1 truncate text-[0.86rem] font-semibold" style={{ color: "var(--ink)" }}>{p.subject.name}</span>
              <button
                type="button"
                className="d5-key d5-key-round h-8 w-8 shrink-0"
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
          <select className="d5-input w-auto min-w-[130px] flex-1" value={newSection} onChange={(e) => setNewSection(e.target.value)} aria-label="Section">
            <option value="">Section…</option>
            {profile.allSections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <select className="d5-input w-auto min-w-[130px] flex-1" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} aria-label="Subject">
            <option value="">Subject…</option>
            {profile.allSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button
            type="button"
            className="d5-key d5-key-acc shrink-0 gap-1 px-3.5 py-2 text-[0.8rem] font-bold"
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
        <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onDone}>Done</button>
        <button type="button" className="d5-key d5-key-acc gap-1.5 px-5 py-2.5 text-[0.88rem] font-bold" disabled={loading || fullName.trim().length < 3} onClick={savePersonal}>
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
