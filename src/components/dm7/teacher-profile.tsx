"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  GraduationCap, Pencil, X, Mail, Phone, MapPin, KeyRound, Save, BookOpen,
  DoorOpen, Plus, Trash2, Briefcase, Newspaper, Images, Users, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  Zone, Card, GlassCard, HeroCard, Key, GelPod, Chip, Avatar, CodePlate, CopyBtn,
  Field, Empty, Popup, Shimmer, RingGauge, CylinderColumns, useD7, useD7Post,
  pctText, titledName, personName, shortClass,
} from "./kit";
import { cn } from "@/lib/utils";

/* ============================================================
   TEACHER PROFILE (DM7 — Jelly Clay) — identity, contacts,
   sign-in code, main subject (with system-wide auto-relocation),
   the assignments portfolio with per-class averages, homeroom
   roster, posting permissions, and the live assignments editor.
   Every write propagates through the live API graph.
   ============================================================ */

type TeacherProfile = {
  teacher: {
    id: string; fullName: string; title: string; subjectTaught: string;
    email: string | null; accountEmail: string | null; phone: string | null;
    avatarColor: string | null; accessCode: string | null; userId: string | null;
    canPostNews: boolean; canPostGallery: boolean;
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
    subject: { id: string; name: string; code: string; color: string; icon?: string };
    section: { id: string; label: string; gradeLevel: number };
    avg: number | null; assessed: number; graded: number;
  }[];
  career: { yearId: string; assignments: number; subjects: string[]; sections: string[] }[];
  allSections: { id: string; label: string; gradeId: string }[];
  allSubjects: { id: string; name: string; code: string; color: string }[];
};

/* ---------- colour maths: re-theme gels, rings and clay tinting
   to a subject's own hue through inline CSS variables ---------- */
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.trim().replace(/^#/, "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}
const clamp255 = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
function bend(hex: string, toward: 0 | 255, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const m = (v: number) => clamp255(v + (toward - v) * amount);
  return `#${[m(r), m(g), m(b)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
function alphaOf(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
function gelVars(color: string | null | undefined): CSSProperties {
  const c = color || "#f59e0b";
  return {
    "--a": c,
    "--a2": bend(c, 0, 0.22),
    "--glow": alphaOf(c, 0.45),
  } as CSSProperties;
}

/* wrappable subject-coloured pill — long subject names are never
   clipped mid-word, they wrap inside the pill instead */
function SubjectPill({ color, children, className }: { color?: string | null; children: ReactNode; className?: string }) {
  const c = color || "var(--a)";
  return (
    <span
      className={cn("inline-block max-w-full min-w-0 rounded-full px-2.5 py-[3px] text-[0.68rem] font-bold leading-[1.4]", className)}
      style={{
        color: `color-mix(in srgb, ${c} 62%, var(--ink))`,
        background: `color-mix(in srgb, ${c} 15%, var(--card))`,
        boxShadow: `inset 0 1px 0 var(--rim-soft), inset 0 0 0 1px color-mix(in srgb, ${c} 32%, transparent), inset 0 -2px 4px color-mix(in srgb, ${c} 14%, transparent)`,
        overflowWrap: "break-word",
      }}
    >
      {children}
    </span>
  );
}

const RADII = ["leaf", "mirror", "squircle"] as const;

export function Dm7TeacherProfile({
  teacherId, yearId, onClose, onChanged,
}: { teacherId: string; yearId?: string; onClose: () => void; onChanged?: () => void }) {
  const qc = useQueryClient();
  const path = `/api/dm/teachers/${encodeURIComponent(teacherId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const { data, isLoading, refetch } = useD7<TeacherProfile>(path);
  const [edit, setEdit] = useState(false);
  const [codeShown, setCodeShown] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  /* every write refreshes this dossier, notifies the caller, and
     re-syncs the whole d7 namespace plus the legacy teachers key —
     so a changed main subject relocates the roster everywhere */
  const refresh = () => {
    void refetch();
    onChanged?.();
    void qc.invalidateQueries({ queryKey: ["d7"] });
    void qc.invalidateQueries({ queryKey: ["/api/dm/teachers"] });
  };
  const shownCode = code ?? data?.teacher.accessCode ?? null;

  return (
    <Popup
      open
      onClose={onClose}
      medallion={GraduationCap}
      zone="gold"
      title={data ? titledName(data.teacher.title, personName(data.teacher.fullName)) : "Teacher"}
      width={760}
      actions={
        <Key
          acc
          className="mr-1 h-10 gap-1.5 px-4 text-[0.82rem]"
          onClick={() => setEdit((e) => !e)}
          ariaLabel={edit ? "Close the editor" : "Edit this teacher"}
        >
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
            <Avatar name={data.teacher.fullName} color={data.teacher.avatarColor} size={56} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <SubjectPill color={mainSubjectColor(data)}>{data.teacher.subjectTaught}</SubjectPill>
                {data.homeroom && (
                  <Chip plain>
                    <DoorOpen size={10} strokeWidth={2.4} />
                    <span className="d7-data">Homeroom · {shortClass(data.homeroom.label)}</span>
                  </Chip>
                )}
                <Chip plain className="d7-data">{data.teacher.id}</Chip>
                {data.teacher.canPostNews && (
                  <Chip plain><Newspaper size={10} strokeWidth={2.4} />News</Chip>
                )}
                {data.teacher.canPostGallery && (
                  <Chip plain><Images size={10} strokeWidth={2.4} />Gallery</Chip>
                )}
              </div>
            </div>
          </div>

          {/* ===== CONTACT — teal satin glass ===== */}
          <Zone z="teal">
            <GlassCard radius="pod" className="space-y-2.5 p-4">
              <p className="d7-label flex items-center gap-1.5"><Mail size={13} strokeWidth={2.2} /> Contact</p>
              {[data.teacher.accountEmail, data.teacher.email, ...data.teacher.emails]
                .filter((v): v is string => Boolean(v))
                .filter((v, i, a) => a.indexOf(v) === i)
                .map((em) => (
                  <div key={em} className="flex items-center gap-2.5">
                    <GelPod size={30}><Mail size={13} strokeWidth={2.3} /></GelPod>
                    <span className="min-w-0 flex-1 truncate text-[0.86rem] font-semibold" title={em}>{em}</span>
                    <CopyBtn text={em} />
                  </div>
                ))}
              {[data.teacher.phone, ...data.teacher.phones]
                .filter((v): v is string => Boolean(v))
                .filter((v, i, a) => a.indexOf(v) === i)
                .map((ph) => (
                  <div key={ph} className="flex items-center gap-2.5">
                    <GelPod size={30}><Phone size={13} strokeWidth={2.3} /></GelPod>
                    <span className="d7-data min-w-0 flex-1 truncate text-[0.86rem] font-semibold" title={ph}>{ph}</span>
                    <CopyBtn text={ph} />
                  </div>
                ))}
              <div className="flex items-center gap-2.5">
                <GelPod size={30}><MapPin size={13} strokeWidth={2.3} /></GelPod>
                <span className="min-w-0 flex-1 text-[0.86rem] font-semibold">{data.teacher.address || "—"}</span>
              </div>
            </GlassCard>
          </Zone>

          {/* ===== SIGN-IN CODE — plum embossed plate ===== */}
          <Zone z="plum">
            <Card radius="pod" className="space-y-2.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="d7-label flex items-center gap-1.5"><KeyRound size={13} strokeWidth={2.2} /> Sign-in code</p>
                {shownCode && <CopyBtn text={shownCode} />}
              </div>
              <RegeneratePlate
                userId={data.teacher.userId}
                code={shownCode}
                hidden={!codeShown}
                onToggle={() => setCodeShown((s) => !s)}
                onDone={(c) => { setCode(c); setCodeShown(true); refresh(); }}
              />
            </Card>
          </Zone>

          {/* ===== MAIN SUBJECT + CREDENTIALS ===== */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Zone z="gold">
              <HeroCard radius="pod" className="flex h-full flex-col items-center justify-center gap-1 overflow-hidden p-4 text-center">
                <span className="d7-sweep" aria-hidden />
                <span className="d7-ribbon" style={{ width: 90, height: 90, top: -26, right: -24, transform: "rotate(20deg)" }} aria-hidden />
                <p className="d7-label relative z-[2]">Main subject</p>
                <p className="d7-display relative z-[2] break-words text-[1.3rem] leading-tight">{data.teacher.subjectTaught}</p>
                <p className="relative z-[2] text-[0.66rem] font-bold opacity-70">changes relocate the roster</p>
              </HeroCard>
            </Zone>
            <Zone z="emerald">
              <Card radius="pod" className="h-full space-y-2.5 p-4">
                <p className="d7-label flex items-center gap-1.5"><Briefcase size={13} strokeWidth={2.2} /> Credentials</p>
                <div className="flex items-center gap-2.5">
                  <GelPod size={30}><GraduationCap size={13} strokeWidth={2.3} /></GelPod>
                  <span className="min-w-0 flex-1 text-[0.86rem] font-semibold">{data.teacher.education || "—"}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <GelPod size={30}><DoorOpen size={13} strokeWidth={2.3} /></GelPod>
                  <span className="min-w-0 flex-1 text-[0.86rem] font-semibold">
                    {data.homeroom ? `Homeroom of ${data.homeroom.label} · ${data.homeroom.students.length}` : "No homeroom"}
                  </span>
                </div>
                {data.career.length > 1 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {data.career.map((c) => (
                      <Chip plain key={c.yearId} className="d7-data">{c.yearId} · {c.assignments}</Chip>
                    ))}
                  </div>
                )}
              </Card>
            </Zone>
          </div>

          {/* ===== PORTFOLIO — assignments with per-class averages ===== */}
          <Card radius="chamfer" className="space-y-3.5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="d7-label flex items-center gap-1.5"><BookOpen size={13} strokeWidth={2.2} /> Portfolio</p>
              <Chip plain className="d7-data">{data.portfolio.length} classes</Chip>
            </div>
            {data.portfolio.length === 0 ? (
              <Empty icon={BookOpen} text="No classes assigned this year" />
            ) : (
              <>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {data.portfolio.map((p, i) => (
                    <Card
                      key={p.assignmentId}
                      radius={RADII[i % RADII.length]}
                      className="relative overflow-hidden p-3.5"
                      style={gelVars(p.subject.color)}
                    >
                      <span className="d7-sweep" aria-hidden />
                      <div className="relative z-[2] flex items-center gap-3">
                        <span
                          className="d7-gel d7-data shrink-0"
                          style={{ width: 42, height: 42, borderRadius: 14, fontSize: "0.58rem" }}
                          aria-hidden
                        >
                          {p.subject.code.slice(0, 3)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="d7-display break-words text-[0.92rem] leading-tight">{p.subject.name}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <Chip plain className="d7-data">{shortClass(p.section.label)}</Chip>
                            <span className="d7-data text-[0.66rem] font-bold" style={{ color: "var(--ink-3)" }}>
                              {p.assessed} assessed · {p.graded} graded
                            </span>
                          </div>
                        </div>
                        <RingGauge value={p.avg} size={56} width={7} digits={1} suffix="%" label="avg" className="shrink-0" />
                      </div>
                    </Card>
                  ))}
                </div>
                {gradedAverages(data).length > 0 && (
                  <div className="d7-well p-3.5">
                    <p className="d7-label mb-2 px-1">Class averages</p>
                    <CylinderColumns
                      data={gradedAverages(data).map((p) => ({ id: p.assignmentId, label: shortClass(p.section.label), value: p.avg ?? 0 }))}
                      colors={gradedAverages(data).map((p) => [bend(p.subject.color, 255, 0.35), p.subject.color] as [string, string])}
                      max={100}
                      suffix="%"
                      height={150}
                      legend={gradedAverages(data).length > 6}
                    />
                  </div>
                )}
              </>
            )}
          </Card>

          {/* ===== HOMEROOM ROSTER ===== */}
          {data.homeroom && (
            <Zone z="teal">
              <Card radius="leaf" className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="d7-label flex items-center gap-1.5"><DoorOpen size={13} strokeWidth={2.2} /> Homeroom · {data.homeroom.label}</p>
                  <div className="flex gap-1.5">
                    <Chip className="d7-data">{pctText(data.homeroom.avg, 1)}</Chip>
                    <Chip plain className="d7-data">{data.homeroom.students.length} students</Chip>
                  </div>
                </div>
                {/* the attendance/conduct pill strip for the totals */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: "Avg", node: pctText(data.homeroom.avg, 0) },
                    { label: "Late", node: String(data.homeroom.lateTotal) },
                    { label: "Absent", node: String(data.homeroom.absentTotal) },
                    { label: "Notes", node: String(data.homeroom.conductTotal) },
                  ].map((s) => (
                    <div key={s.label} className="d7-att-pill">
                      <span className="d7-data text-[0.9rem] font-bold">{s.node}</span>
                      <span className="d7-label">{s.label}</span>
                    </div>
                  ))}
                </div>
                {data.homeroom.students.length === 0 ? (
                  <Empty icon={Users} text="No students enrolled yet" />
                ) : (
                  <div className="d7-scroll max-h-[210px] space-y-1.5 pr-1">
                    {data.homeroom.students.map((s) => (
                      <div key={s.id} className="d7-row" style={{ padding: "8px 10px" }}>
                        <Avatar name={s.name} color={s.avatarColor} size={30} />
                        <span className="min-w-0 flex-1 truncate text-[0.86rem] font-bold" title={s.name}>{personName(s.name)}</span>
                        <span className="d7-data shrink-0 text-[0.82rem] font-bold" style={{ color: "var(--a-ink)" }}>
                          {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Zone>
          )}
        </div>
      )}
    </Popup>
  );
}

/** the subject colour that best matches the teacher's main subject */
function mainSubjectColor(p: TeacherProfile): string | null {
  const needle = p.teacher.subjectTaught.trim().toLowerCase();
  return p.allSubjects.find((s) => s.name.trim().toLowerCase() === needle)?.color ?? null;
}

/** assignments that actually carry a graded average (for the chart) */
function gradedAverages(p: TeacherProfile): TeacherProfile["portfolio"] {
  return p.portfolio.filter((a) => a.avg != null);
}

/* ---------------- regenerate plate — embossed well + spinning
   circular control, the code never wraps ---------------- */
function RegeneratePlate({
  userId, code, hidden, onToggle, onDone,
}: { userId: string | null; code: string | null; hidden: boolean; onToggle: () => void; onDone: (code: string) => void }) {
  const { loading, error, run } = useD7Post<{ code: string }>();
  return (
    <div>
      <CodePlate
        label="Teacher sign-in code"
        code={code}
        hidden={hidden}
        onToggle={onToggle}
        onRegenerate={() => {
          if (userId) {
            void run(() => api<{ code: string }>("/api/admin/codes", {
              method: "PATCH",
              body: JSON.stringify({ userId, action: "rotate" }),
            })).then((r) => { if (r) onDone(r.code); });
          }
        }}
        regenerating={loading}
      />
      {error && <p className="mt-1 px-1 text-[0.72rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
    </div>
  );
}

/* ============================================================
   EDIT MODE — personal info, contacts, main subject, homeroom,
   posting permissions, and the live assignments editor.
   ============================================================ */
function TeacherEdit({ profile, onDone }: { profile: TeacherProfile; onDone: () => void }) {
  const { toast } = useToast();
  const { loading, error, run } = useD7Post<unknown>();
  const t = profile.teacher;
  const [fullName, setFullName] = useState(t.fullName);
  const [title, setTitle] = useState(t.title);
  const [education, setEducation] = useState(t.education ?? "");
  const [address, setAddress] = useState(t.address ?? "");
  const [subjectTaught, setSubjectTaught] = useState(t.subjectTaught);
  const [homeroom, setHomeroom] = useState(profile.homeroom?.sectionId ?? "");
  const [canPostNews, setCanPostNews] = useState(t.canPostNews);
  const [canPostGallery, setCanPostGallery] = useState(t.canPostGallery);
  const [emails, setEmails] = useState<string[]>([t.accountEmail ?? t.email ?? "", ...t.emails].filter(Boolean).length ? [t.accountEmail ?? t.email ?? "", ...t.emails].filter(Boolean) : [""]);
  const [phones, setPhones] = useState<string[]>([t.phone ?? "", ...t.phones].filter(Boolean).length ? [t.phone ?? "", ...t.phones].filter(Boolean) : [""]);

  /* assignment editor state */
  const [newSection, setNewSection] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const upd = (list: string[], set: (v: string[]) => void, i: number, v: string) => set(list.map((x, j) => (j === i ? v : x)));

  /* the exact dm6 PATCH body (personal fields + homeroom
     responsibility) extended with the posting permissions the
     API supports — after it lands, onDone() refreshes everything
     so the teacher relocates in the subject roster system-wide */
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
        canPostNews,
        canPostGallery,
        homeroomSectionId: homeroom || null,
      }),
    })).then((r) => {
      if (r !== null) {
        toast({ title: "Saved", description: `${titledName(title, fullName.trim())} updated — rosters relocated.` });
        onDone();
      }
    });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name">
          <input className="d7-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <div>
          <p className="d7-label mb-1.5 px-1">Title</p>
          <div className="d7-seg" role="group" aria-label="Courtesy title">
            {["Mr.", "Sr.", "Ms."].map((v) => (
              <button
                key={v}
                type="button"
                className="d7-seg-item"
                data-on={title === v}
                aria-pressed={title === v}
                onClick={() => setTitle(v)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Main subject">
          <select className="d7-input" value={subjectTaught} onChange={(e) => setSubjectTaught(e.target.value)}>
            <option value="">— choose —</option>
            {profile.allSubjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            {subjectTaught && !profile.allSubjects.some((s) => s.name === subjectTaught) && <option value={subjectTaught}>{subjectTaught}</option>}
          </select>
        </Field>
        <Field label="Homeroom">
          <select className="d7-input" value={homeroom} onChange={(e) => setHomeroom(e.target.value)}>
            <option value="">— none —</option>
            {profile.allSections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
      </div>

      <Repeat label="Emails" icon={Mail} values={emails} onChange={setEmails} update={(i, v) => upd(emails, setEmails, i, v)} placeholder="email@example.com" />
      <Repeat label="Phones" icon={Phone} values={phones} onChange={setPhones} update={(i, v) => upd(phones, setPhones, i, v)} placeholder="+251 …" />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Education"><input className="d7-input" placeholder="e.g. BSc Physics" value={education} onChange={(e) => setEducation(e.target.value)} /></Field>
        <Field label="Location"><input className="d7-input" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
      </div>

      {/* ---- posting permissions ---- */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <PermissionRow icon={Newspaper} label="Post news" on={canPostNews} toggle={() => setCanPostNews((v) => !v)} />
        <PermissionRow icon={Images} label="Post gallery" on={canPostGallery} toggle={() => setCanPostGallery((v) => !v)} />
      </div>

      {/* ---- assignments editor ---- */}
      <div className="d7-well p-3.5">
        <p className="d7-label mb-2">Teaching assignments</p>
        <div className="space-y-1.5">
          {profile.portfolio.map((p) => (
            <div key={p.assignmentId} className="d7-row" style={{ padding: "8px 10px", ...gelVars(p.subject.color) }}>
              <span
                className="d7-gel d7-data shrink-0"
                style={{ width: 34, height: 34, borderRadius: 12, fontSize: "0.54rem" }}
                aria-hidden
              >
                {p.subject.code.slice(0, 3)}
              </span>
              <span className="min-w-0 flex-1 truncate text-[0.86rem] font-bold" title={p.subject.name}>{p.subject.name}</span>
              <span className="d7-chip d7-chip-plain d7-data shrink-0">{shortClass(p.section.label)}</span>
              <Key
                className="d7-key-round h-8 w-8 shrink-0"
                ariaLabel={`Remove ${p.subject.name} in ${p.section.label}`}
                title="Remove assignment"
                onClick={async () => {
                  try {
                    await api(`/api/admin/assignments?id=${encodeURIComponent(p.assignmentId)}`, { method: "DELETE" });
                    setAssignError(null);
                    toast({ title: "Assignment removed", description: `${p.subject.name} · ${p.section.label}` });
                    onDone();
                  } catch (e) {
                    const msg = e instanceof Error ? e.message : "Could not remove the assignment";
                    setAssignError(msg);
                    toast({ title: "Not removed", description: msg, variant: "destructive" });
                  }
                }}
              >
                <Trash2 size={13} strokeWidth={2.4} />
              </Key>
            </div>
          ))}
          {profile.portfolio.length === 0 && <p className="pb-1 text-[0.82rem]" style={{ color: "var(--ink-3)" }}>No classes yet</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <select className="d7-input w-auto min-w-[130px] flex-1" value={newSection} onChange={(e) => setNewSection(e.target.value)} aria-label="Section">
            <option value="">Section…</option>
            {profile.allSections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <select className="d7-input w-auto min-w-[130px] flex-1" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} aria-label="Subject">
            <option value="">Subject…</option>
            {profile.allSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <Key
            acc
            className="shrink-0 gap-1.5 px-3.5 py-2.5 text-[0.8rem]"
            disabled={!newSection || !newSubject}
            onClick={async () => {
              if (!newSection || !newSubject) return;
              const sec = profile.allSections.find((s) => s.id === newSection);
              if (!sec) return;
              const subj = profile.allSubjects.find((s) => s.id === newSubject);
              try {
                await api("/api/admin/assignments", {
                  method: "POST",
                  body: JSON.stringify({ teacherId: t.id, subjectId: newSubject, gradeId: sec.gradeId, sectionId: sec.id }),
                });
                setAssignError(null);
                setNewSection("");
                setNewSubject("");
                toast({ title: "Class assigned", description: `${subj?.name ?? "Subject"} · ${sec.label}` });
                onDone();
              } catch (e) {
                /* 409 overlap: the teacher already teaches this subject in the section */
                const msg = e instanceof Error ? e.message : "Could not add the class";
                setAssignError(msg);
                toast({ title: "Class not added", description: msg, variant: "destructive" });
              }
            }}
          >
            <Plus size={13} strokeWidth={2.8} /> Assign
          </Key>
        </div>
        {assignError && <p className="mt-2 text-[0.78rem] font-semibold" style={{ color: "var(--danger)" }}>{assignError}</p>}
      </div>

      {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex justify-end gap-2">
        <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onDone}>Done</Key>
        <Key acc className="gap-1.5 px-5 py-2.5 text-[0.86rem]" disabled={loading || fullName.trim().length < 3} onClick={savePersonal}>
          <Save size={14} strokeWidth={2.4} /> {loading ? "Saving…" : "Save changes"}
        </Key>
      </div>
    </div>
  );
}

/* ---------------- a posting permission switch row ---------------- */
function PermissionRow({ icon: Icon, label, on, toggle }: { icon: LucideIcon; label: string; on: boolean; toggle: () => void }) {
  return (
    <div className="d7-well flex items-center justify-between gap-3 p-3">
      <span className="flex min-w-0 items-center gap-2.5">
        <GelPod size={32}><Icon size={14} strokeWidth={2.3} /></GelPod>
        <span className="truncate text-[0.84rem] font-bold">{label}</span>
      </span>
      <button type="button" className="d7-switch" role="switch" aria-checked={on} aria-label={label} data-on={on} onClick={toggle} />
    </div>
  );
}

/* ---------------- repeater (same pattern as the students world) ---------------- */
function Repeat({ label, icon: Icon, values, onChange, update, placeholder }: {
  label: string; icon: typeof Mail; values: string[]; onChange: (v: string[]) => void; update: (i: number, v: string) => void; placeholder: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="d7-label flex items-center gap-1.5"><Icon size={12} strokeWidth={2.3} /> {label}</span>
        <Key className="d7-key-sm h-7 gap-1 px-2.5" onClick={() => onChange([...values, ""])} ariaLabel={`Add another ${label.toLowerCase()}`}>
          <Plus size={12} strokeWidth={2.8} /> Add
        </Key>
      </div>
      <div className="space-y-1.5">
        {values.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="d7-chip d7-chip-plain d7-data shrink-0" style={{ minWidth: 26, justifyContent: "center" }}>{i + 1}</span>
            <input className="d7-input" value={v} placeholder={placeholder} onChange={(e) => update(i, e.target.value)} aria-label={`${label} ${i + 1}`} />
            {values.length > 1 && (
              <Key
                className="d7-key-round h-9 w-9 shrink-0"
                onClick={() => onChange(values.filter((_, j) => j !== i))}
                ariaLabel={`Remove ${label.toLowerCase()} ${i + 1}`}
              >
                <X size={13} strokeWidth={2.6} />
              </Key>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
