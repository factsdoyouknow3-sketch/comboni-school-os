"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, Atom, BookOpen, BookPlus, CalendarDays, CalendarRange, CalendarX, DoorOpen, FlaskConical,
  Globe2, GraduationCap, History, IdCard, KeyRound, Landmark, Languages, Layers, Medal, Monitor,
  Newspaper, Plus, SearchX, ShieldAlert, Sigma, TrendingUp, UserPlus, Users, Volleyball, X,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  fmtDate, fmtNum, fmtPct, TAvatar, TBtn, TChip, TConfirm, TDialog, TEmpty, TErr, TField,
  TGem, TIconBtn, TInline, TMeter, TScreen, TSearch, TSkel, TStat, TTabs, YearPicker, useYears,
} from "./kit";

/* ============================================================
   DM4 TEACHERS — the faculty hub + dossier, TERRA edition.
   Subject slabs lit in their own subject color → stat rail →
   faculty rows. Dossier: personal, classes, homeroom, career.
   ============================================================ */

type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number }>;

type SubjectRow = { id: string; code: string; name: string; color: string; icon: string; teachers: number; classes: number };
type TeacherRow = {
  id: string; fullName: string; title: string; subjectTaught: string; email: string; phone: string | null;
  avatarColor: string | null; hasCode: boolean; homeroom: string | null; canPostNews: boolean; canPostGallery: boolean;
  subjects: { id: string; name: string; code: string; color: string }[]; classes: number;
};
type ListResp = { yearId: string; subjects: SubjectRow[]; teachers: TeacherRow[]; total: number };
type GradeRow = { id: string; level: number; name: string; stream: string; sections: { id: string; name: string; gradeId: string; label: string; room: string | null; classTeacher: string | null; students: number }[] };
type Dossier = {
  teacher: {
    id: string; fullName: string; title: string; subjectTaught: string; email: string; accountEmail: string | null;
    phone: string | null; avatarColor: string | null; accessCode: string | null;
    canPostNews: boolean; canPostGallery: boolean; createdAt: string;
  };
  yearId: string;
  homeroom: {
    sectionId: string; label: string; avg: number | null; lateTotal: number; absentTotal: number; conductTotal: number;
    students: { id: string; name: string; avatarColor: string | null; avg: number | null; late: number; absent: number; conduct: number }[];
  } | null;
  portfolio: { assignmentId: string; subject: { id: string; name: string; code: string; color: string; icon: string }; section: { id: string; label: string; gradeLevel: number; stream: string }; avg: number | null; assessed: number; graded: number }[];
  career: { yearId: string; assignments: number; subjects: string[]; sections: string[] }[];
};
type Homeroom = NonNullable<Dossier["homeroom"]>;
type Portfolio = Dossier["portfolio"][number];
type Tab = "personal" | "classes" | "homeroom" | "career";

const TITLES = ["Mr.", "Sr.", "Ms.", "Mrs.", "Dr."];
const PALETTE = ["#7c6ea9", "#0c9d76", "#d97706", "#e11d48", "#0e8496", "#c026d3", "#ea580c", "#65a30d"];
const SUBJ_ICONS: { name: string; Icon: IconCmp }[] = [
  { name: "BookOpen", Icon: BookOpen }, { name: "Sigma", Icon: Sigma }, { name: "Atom", Icon: Atom },
  { name: "FlaskConical", Icon: FlaskConical }, { name: "Globe2", Icon: Globe2 }, { name: "Landmark", Icon: Landmark },
  { name: "Languages", Icon: Languages }, { name: "Monitor", Icon: Monitor }, { name: "Volleyball", Icon: Volleyball },
];

/* full names carry their title — never print it twice */
function titledName(title: string, fullName: string): string {
  return fullName.toLowerCase().startsWith(title.toLowerCase()) ? fullName : `${title} ${fullName}`;
}
function tintHex(hex: string, amt: number, dir: 1 | -1): string {
  const n = parseInt(hex.replace("#", ""), 16);
  if (!Number.isFinite(n)) return hex;
  const f = (c: number) => Math.round(Math.max(0, Math.min(255, dir > 0 ? c + (255 - c) * amt : c * (1 - amt))));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function rgbaOf(hex: string, a: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  if (!Number.isFinite(n)) return hex;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/* light any clay element in a subject's own color — zone vars only, theme-safe */
function zoneVars(color: string): React.CSSProperties {
  return {
    "--z": color,
    "--z-2": tintHex(color, 0.22, 1),
    "--z-deep": tintHex(color, 0.3, -1),
    "--z-soft": rgbaOf(color, 0.12),
    "--z-glow": rgbaOf(color, 0.3),
  } as React.CSSProperties;
}

/* ============================================================
   THE FACULTY HUB
   ============================================================ */

export function Dm4Teachers({ focus }: { focus?: string }) {
  const nav = useNav();
  const years = useYears();
  const [yearId, setYearId] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [addOpen, setAddOpen] = useState(focus === "add");
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);

  const activeYear = yearId || years.data?.find((y) => y.isCurrent)?.id || "";
  const list = useQuery<ListResp>({
    queryKey: ["dm4-teachers", activeYear, q.trim()],
    queryFn: () => api<ListResp>(`/api/dm/teachers?yearId=${encodeURIComponent(activeYear)}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`),
    enabled: years.isSuccess,
    placeholderData: (prev) => prev,
    staleTime: 10_000,
  });

  const subjects = list.data?.subjects ?? [];
  const teachers = list.data?.teachers ?? [];
  const searching = q.trim().length > 0;
  const activeSubject = !searching && subjectId ? subjects.find((s) => s.id === subjectId) ?? null : null;
  const rows = searching || !subjectId ? teachers : teachers.filter((t) => t.subjects.some((s) => s.id === subjectId));
  const classesTaught = activeSubject ? activeSubject.classes : subjects.reduce((a, s) => a + s.classes, 0);
  const homerooms = teachers.filter((t) => t.homeroom).length;

  return (
    <TScreen zone="amber" overline="Director Mode · Faculty" title="Teachers" icon={GraduationCap}
      sub={list.data ? `${fmtNum(list.data.total, "0")} on staff · ${activeYear || "…"}` : undefined}
      pills={<>
        <TBtn size="sm" variant="ghost" icon={BookPlus} onClick={() => setAddSubjectOpen(true)}>Add Subject</TBtn>
        <TBtn size="sm" icon={UserPlus} onClick={() => setAddOpen(true)}>Add Teacher</TBtn>
      </>}
    >
      {/* year + search rail */}
      <div className="tcard mt-4 p-3 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 shrink-0">
          <TGem icon={CalendarRange} sm soft />
          <span className="hidden md:inline tv-eyebrow">Academic year</span>
        </span>
        <div className="w-[150px]">
          <YearPicker years={years.data ?? []} value={activeYear} onChange={setYearId} currentYearId={years.data?.find((y) => y.isCurrent)?.id} compact />
        </div>
        <div className="flex-1 min-w-[200px]">
          <TSearch value={q} onChange={setQ} placeholder="Search every teacher, ID or subject…" />
        </div>
        {list.data && <TChip tone="zone" dot>{fmtNum(list.data.total, "0")} faculty</TChip>}
        {activeSubject && <TChip tone="info" onClick={() => setSubjectId(null)} title="Clear subject filter">{activeSubject.code} · clear</TChip>}
        {searching && <TChip tone="info" onClick={() => setQ("")}>clear</TChip>}
      </div>

      {list.isError ? (
        <div className="mt-4"><TErr msg={(list.error as Error).message} retry={() => list.refetch()} /></div>
      ) : (<>
        {/* subject slabs — each lit in its own subject color */}
        {!searching && (<>
          <div className="tv-sec">Subjects · {activeYear}</div>
          {list.isLoading ? (
            <div className="tgrid tgrid--slabs">{Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={108} />)}</div>
          ) : subjects.length === 0 ? (
            <TEmpty icon={BookOpen} cap="No subjects yet" sub="Add the first subject to build the curriculum."
              action={<TBtn size="sm" icon={BookPlus} onClick={() => setAddSubjectOpen(true)}>Add Subject</TBtn>} />
          ) : (
            <div className="tgrid tgrid--slabs">
              {subjects.map((s) => (
                <button key={s.id} type="button" className={`tslab ${subjectId === s.id ? "tslab--on" : ""}`} style={zoneVars(s.color)}
                  onClick={() => setSubjectId(subjectId === s.id ? null : s.id)} aria-pressed={subjectId === s.id}
                  aria-label={`${s.name} — ${s.teachers} teachers · ${s.classes} classes`}>
                  <span className="num">{s.teachers}</span>
                  <span className="cap">{s.name}</span>
                  <span className="text-[10px] font-[600] opacity-75">{s.classes} class{s.classes === 1 ? "" : "es"} · {s.code}</span>
                </button>
              ))}
              <button type="button" className="tslab tslab--add" onClick={() => setAddSubjectOpen(true)} aria-label="Add subject">
                <span className="tgem tgem--soft"><Plus className="h-4 w-4" strokeWidth={2.4} /></span>
                <span className="cap">Add Subject</span>
              </button>
            </div>
          )}
        </>)}

        {/* faculty stat rail */}
        <div className="tv-sec">{activeSubject ? activeSubject.name : "Faculty"} · {activeYear}</div>
        <div className="tgrid tgrid--stats">
          {list.isLoading ? Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={90} />) : (<>
            <TStat icon={Users} label="Teachers" value={fmtNum(rows.length, "0")} hint={activeSubject ? `teach ${activeSubject.name}` : "on staff"} />
            <TStat icon={BookOpen} label="Subjects" value={fmtNum(subjects.length, "0")} hint="in the curriculum" />
            <TStat icon={Layers} label="Classes staffed" value={fmtNum(classesTaught, "0")} hint="assignments this year" />
            <TStat icon={DoorOpen} label="Homerooms" value={fmtNum(homerooms, "0")} tone={homerooms ? "ok" : "warn"} hint="class teachers" />
          </>)}
        </div>

        {/* the faculty list */}
        <div className="tv-sec">{searching ? "Search results" : activeSubject ? `${activeSubject.name} · faculty` : "All teachers"}</div>
        {list.isLoading ? (
          <div className="flex flex-col gap-2">{Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={62} />)}</div>
        ) : rows.length === 0 ? (
          <TEmpty icon={searching ? SearchX : Users}
            cap={searching ? "No teachers match" : activeSubject ? "Nobody teaches this yet" : "No teachers yet"}
            sub={searching ? `Nothing found for "${q.trim()}".` : activeSubject ? `No ${activeSubject.name} assignments in ${activeYear}.` : "Add the first teacher."}
            action={searching
              ? <TBtn size="sm" variant="ghost" onClick={() => setQ("")}>Clear search</TBtn>
              : <TBtn size="sm" icon={UserPlus} onClick={() => setAddOpen(true)}>Add Teacher</TBtn>} />
        ) : (
          <div className="flex flex-col gap-2 max-h-[64vh] overflow-y-auto tv-scroll pr-1">
            {rows.map((t) => (
              <button key={t.id} type="button" className="trow"
                onClick={() => nav.navigate("dm-teacher", { teacherId: t.id, yearId: activeYear })}
                aria-label={`Open ${titledName(t.title, t.fullName)}`}>
                <TAvatar name={t.fullName} color={t.avatarColor} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-[700] text-[13px]">{titledName(t.title, t.fullName)}</span>
                  <span className="block truncate text-[11px] text-[var(--tv-ink-3)]">
                    {t.id} · {t.subjectTaught}{t.classes ? ` · ${t.classes} class${t.classes === 1 ? "" : "es"}` : ""}
                  </span>
                </span>
                <span className="hidden sm:flex items-center gap-1 shrink-0">
                  {t.subjects.slice(0, 2).map((s) => <span key={s.id} style={zoneVars(s.color)}><TChip tone="zone">{s.code}</TChip></span>)}
                </span>
                {t.homeroom && <TChip tone="info" className="hidden md:inline-flex shrink-0" title="Homeroom class">{t.homeroom}</TChip>}
                <span className="hidden lg:flex items-center gap-1 shrink-0">
                  {t.canPostNews && <TChip tone="ok" className="!px-2" title="May publish news"><Newspaper className="h-3 w-3" strokeWidth={2.2} /></TChip>}
                  {t.canPostGallery && <TChip tone="ok" className="!px-2" title="May post gallery"><Medal className="h-3 w-3" strokeWidth={2.2} /></TChip>}
                  {t.hasCode
                    ? <TChip tone="ok" dot title="Has a sign-in code">access</TChip>
                    : <TChip tone="warn" dot title="No sign-in code yet">no code</TChip>}
                </span>
                <ArrowRight className="h-4 w-4 text-[var(--tv-ink-3)] shrink-0" strokeWidth={2.2} />
              </button>
            ))}
          </div>
        )}
      </>)}

      {addOpen && <AddTeacherDialog onClose={() => setAddOpen(false)} subjects={subjects} />}
      {addSubjectOpen && <AddSubjectDialog onClose={() => setAddSubjectOpen(false)} />}
    </TScreen>
  );
}

/* ---------- add teacher (with credentials reveal) ---------- */
function AddTeacherDialog({ onClose, subjects }: { onClose: () => void; subjects: SubjectRow[] }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("Mr.");
  const [subjectTaught, setSubjectTaught] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [made, setMade] = useState<{ id: string; name: string; subject: string; email: string; accessCode: string; tempPassword: string } | null>(null);

  const go = useMutation({
    mutationFn: () => api<{ created: { id: string; name: string; subject: string; email: string; accessCode: string; tempPassword: string } }>("/api/admin/people", {
      method: "POST",
      body: JSON.stringify({ kind: "teacher", fullName: fullName.trim(), subjectTaught: subjectTaught.trim(), title, email: email.trim() || undefined, phone: phone.trim() || undefined }),
    }),
    onSuccess: (res) => {
      setMade(res.created);
      qc.invalidateQueries({ queryKey: ["dm4-teachers"] });
      qc.invalidateQueries({ queryKey: ["dm4-overview"] });
      toast({ title: "Teacher added", description: `${res.created.name} → ${res.created.subject}.` });
    },
    onError: (e) => toast({ title: "Could not add teacher", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <TDialog open onOpenChange={(v) => { if (!v) onClose(); }} icon={UserPlus}
      title="Add Teacher" sub="Registers a staff account with a sign-in code" zone="amber"
      footer={made
        ? <TBtn onClick={onClose}>Done</TBtn>
        : (<>
          <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
          <TBtn disabled={fullName.trim().length < 3 || !subjectTaught.trim()} busy={go.isPending} onClick={() => go.mutate()}>Add Teacher</TBtn>
        </>)}>
      {made ? (
        <div className="tcard p-4 flex flex-col gap-2">
          <p className="font-[800] font-bricolage text-[14px]">{made.name}</p>
          <p className="tv-sub">{made.id} · {made.email}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <TChip tone="zone" dot>code {made.accessCode}</TChip>
            <TChip tone="warn">password {made.tempPassword}</TChip>
          </div>
          <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)] mt-1">Share these once — the teacher signs in with the school name + access code.</p>
        </div>
      ) : (<>
        <TField label="Full name" value={fullName} onChange={setFullName} placeholder="e.g. Abebe Kebede Tesfaye" />
        <div className="grid grid-cols-2 gap-3">
          <TField label="Title" type="select" value={title} onChange={setTitle} options={TITLES.map((x) => ({ value: x, label: x }))} />
          <TField label="Main subject" value={subjectTaught} onChange={setSubjectTaught} placeholder="e.g. Physics" />
        </div>
        {subjects.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {subjects.slice(0, 10).map((s) => (
              <button key={s.id} type="button" className={`tkey !h-[30px] !text-[11px] ${subjectTaught === s.name ? "tkey--on" : ""}`}
                onClick={() => setSubjectTaught(s.name)} aria-pressed={subjectTaught === s.name}>{s.name}</button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <TField label="Email (optional)" value={email} onChange={setEmail} placeholder="auto if blank" />
          <TField label="Phone (optional)" value={phone} onChange={setPhone} placeholder="09…" />
        </div>
      </>)}
    </TDialog>
  );
}

/* ---------- add subject (name, code, accent, icon) ---------- */
function AddSubjectDialog({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [color, setColor] = useState(PALETTE[1]);
  const [icon, setIcon] = useState("BookOpen");

  const go = useMutation({
    mutationFn: () => api("/api/admin/subjects", {
      method: "POST",
      body: JSON.stringify({ name: name.trim(), code: code.trim() || undefined, color, icon }),
    }),
    onSuccess: () => {
      toast({ title: "Subject added", description: `${name.trim()} is ready to assign.` });
      qc.invalidateQueries({ queryKey: ["dm4-teachers"] });
      qc.invalidateQueries({ queryKey: ["dm4-teacher-subjects"] });
      onClose();
    },
    onError: (e) => toast({ title: "Could not add subject", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <TDialog open onOpenChange={(v) => { if (!v) onClose(); }} icon={BookPlus} title="Add Subject" sub="A new line in the curriculum" zone="amber"
      footer={<>
        <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
        <TBtn disabled={name.trim().length < 3} busy={go.isPending} onClick={() => go.mutate()}>Create</TBtn>
      </>}>
      <TField label="Name" value={name} onChange={setName} placeholder="e.g. Technical Drawing" />
      <TField label="Code (optional)" value={code} onChange={(v) => setCode(v.toUpperCase())} placeholder="TD" hint="1–6 letters — derived from the name if blank." />
      <div>
        <p className="tfield-label">Accent</p>
        <div className="flex flex-wrap gap-2">
          {PALETTE.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Accent ${c}`} aria-pressed={color === c}
              className="h-9 w-9 rounded-[13px] transition-transform"
              style={{
                background: c,
                transform: color === c ? "scale(1.08)" : undefined,
                boxShadow: color === c ? `0 0 0 3px var(--tv-card), 0 0 0 5px ${c}` : "inset 0 1px 0 rgba(255,255,255,.35), 0 3px 8px -3px rgba(0,0,0,.4)",
              }} />
          ))}
        </div>
      </div>
      <div>
        <p className="tfield-label">Icon (optional)</p>
        <div className="flex flex-wrap gap-1.5">
          {SUBJ_ICONS.map(({ name: n, Icon: I }) => (
            <button key={n} type="button" onClick={() => setIcon(n)} aria-pressed={icon === n} aria-label={`Icon ${n}`}
              className={`tkey !w-[42px] !h-[36px] !px-0 ${icon === n ? "tkey--on" : ""}`}>
              <I className="h-[14px] w-[14px]" strokeWidth={2.1} />
            </button>
          ))}
        </div>
      </div>
    </TDialog>
  );
}

/* ============================================================
   THE FACULTY DOSSIER
   ============================================================ */

export function Dm4TeacherProfile({ teacherId, yearId: initialYear }: { teacherId: string; yearId?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const years = useYears();
  const [yearId, setYearId] = useState(initialYear || "");
  const activeYear = yearId || years.data?.find((y) => y.isCurrent)?.id || "";
  const [tab, setTab] = useState<Tab>("personal");
  const [assignOpen, setAssignOpen] = useState(false);
  const [removeFor, setRemoveFor] = useState<Portfolio | null>(null);

  const d = useQuery<Dossier>({
    queryKey: ["dm4-teacher", teacherId, activeYear],
    queryFn: () => api<Dossier>(`/api/dm/teachers/${encodeURIComponent(teacherId)}?yearId=${encodeURIComponent(activeYear)}`),
    enabled: !!teacherId && !!activeYear,
    staleTime: 10_000,
  });
  const org = useQuery<{ grades: GradeRow[] }>({
    queryKey: ["dm4-teacher-org", activeYear],
    queryFn: () => api<{ grades: GradeRow[] }>(`/api/dm/students?yearId=${encodeURIComponent(activeYear)}`),
    enabled: !!activeYear,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
  const subjects = useQuery<{ subjects: SubjectRow[] }>({
    queryKey: ["dm4-teacher-subjects", activeYear],
    queryFn: () => api<{ subjects: SubjectRow[] }>(`/api/dm/teachers?yearId=${encodeURIComponent(activeYear)}`),
    enabled: !!activeYear,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) => api(`/api/dm/teachers/${encodeURIComponent(teacherId)}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: () => {
      toast({ title: "Saved", description: "The change is live." });
      qc.invalidateQueries({ queryKey: ["dm4-teacher", teacherId] });
      qc.invalidateQueries({ queryKey: ["dm4-teachers"] });
    },
    onError: (e) => toast({ title: "Could not save", description: (e as Error).message, variant: "destructive" }),
  });
  const removeAssignment = useMutation({
    mutationFn: (assignmentId: string) => api(`/api/admin/assignments?id=${encodeURIComponent(assignmentId)}`, { method: "DELETE" }),
    onSuccess: () => {
      toast({ title: "Assignment removed", description: "The class no longer has this teacher." });
      qc.invalidateQueries({ queryKey: ["dm4-teacher", teacherId] });
      qc.invalidateQueries({ queryKey: ["dm4-teachers"] });
      qc.invalidateQueries({ queryKey: ["dm4-teacher-subjects"] });
      setRemoveFor(null);
    },
    onError: (e) => {
      toast({ title: "Could not remove", description: (e as Error).message, variant: "destructive" });
      setRemoveFor(null);
    },
  });

  if (!teacherId) {
    return <TScreen zone="amber" overline="Director Mode · Faculty" title="Teacher" icon={GraduationCap}><TErr cap="No teacher selected" /></TScreen>;
  }
  if (d.isError) {
    return (
      <TScreen zone="amber" overline="Director Mode · Faculty" title="Teacher" icon={GraduationCap} onBack={() => nav.navigate("dm-teachers")} backLabel="All teachers">
        <TErr msg={(d.error as Error).message} retry={() => d.refetch()} />
      </TScreen>
    );
  }

  const t = d.data?.teacher;
  const portfolio = d.data?.portfolio ?? [];
  const subjectCount = new Set(portfolio.map((p) => p.subject.id)).size;
  const avgVals = portfolio.map((p) => p.avg).filter((a): a is number => a != null);
  const portfolioAvg = avgVals.length ? Math.round((avgVals.reduce((a, b) => a + b, 0) / avgVals.length) * 10) / 10 : null;

  return (
    <TScreen zone="amber" overline="Director Mode · Faculty" title={t ? titledName(t.title, t.fullName) : "Loading…"}
      sub={t ? `${t.id} · ${t.subjectTaught}` : undefined} icon={GraduationCap}
      onBack={() => nav.navigate("dm-teachers")} backLabel="All teachers"
      pills={t && d.data ? (<>
        {d.data.homeroom && <TChip tone="info" dot>{d.data.homeroom.label}</TChip>}
        <TChip tone="zone">{portfolio.length} class{portfolio.length === 1 ? "" : "es"}</TChip>
      </>) : undefined}
    >
      {/* identity plate */}
      <div className="tcard tcard--hero mt-4 p-4 sm:p-5 relative overflow-hidden">
        <span className="tv-blob" style={{ width: 240, height: 240, left: -70, bottom: -110 }} aria-hidden />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            {t ? <TAvatar name={t.fullName} color={t.avatarColor} size="xl" /> : <TSkel h={76} className="w-[76px] !rounded-[25px]" />}
            <div className="min-w-0 flex-1">
              {d.isLoading ? <div className="flex flex-col gap-2"><TSkel h={20} /><TSkel h={14} /></div> : (<>
                <p className="tv-eyebrow truncate">{t!.id} · {t!.subjectTaught}</p>
                <h2 className="font-bricolage font-[800] text-[18px] sm:text-[21px] truncate leading-tight">{titledName(t!.title, t!.fullName)}</h2>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {d.data!.homeroom && <TChip tone="info">Homeroom {d.data!.homeroom.label}</TChip>}
                  {t!.canPostNews && <TChip tone="ok" dot>news publisher</TChip>}
                  {t!.canPostGallery && <TChip tone="ok" dot>gallery publisher</TChip>}
                </div>
              </>)}
            </div>
          </div>
          <div className="w-full sm:w-[190px] shrink-0">
            <YearPicker years={years.data ?? []} value={activeYear} onChange={setYearId} currentYearId={years.data?.find((y) => y.isCurrent)?.id} compact />
          </div>
        </div>
      </div>

      {/* stats rail */}
      <div className="tgrid tgrid--stats mt-4">
        {d.isLoading || !d.data ? Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={90} />) : (<>
          <TStat icon={Layers} label="Classes" value={fmtNum(portfolio.length, "0")} hint={`in ${activeYear}`} />
          <TStat icon={BookOpen} label="Subjects" value={fmtNum(subjectCount, "0")} hint="taught this year" />
          <TStat icon={DoorOpen} label="Homeroom" value={<span className="text-[14px]">{d.data.homeroom?.label ?? "—"}</span>} hint={d.data.homeroom ? `${d.data.homeroom.students.length} students` : "not a class teacher"} />
          <TStat icon={TrendingUp} label="Portfolio avg" value={fmtPct(portfolioAvg)} tone="ok" hint="published results" />
        </>)}
      </div>

      <div className="mt-4 overflow-x-auto tv-scroll pb-1">
        <TTabs value={tab} onChange={setTab} ariaLabel="Teacher sections" items={[
          { key: "personal", label: "Personal", icon: IdCard },
          { key: "classes", label: "Classes", icon: Layers, count: portfolio.length },
          { key: "homeroom", label: "Homeroom", icon: DoorOpen, count: d.data?.homeroom?.students.length },
          { key: "career", label: "Career", icon: History },
        ]} />
      </div>

      <div className="mt-4">
        {d.isLoading || !d.data ? (
          <div className="flex flex-col gap-2">{Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={84} />)}</div>
        ) : (<>
          {tab === "personal" && <PersonalTab t={d.data.teacher} onPatch={(patch) => save.mutateAsync(patch)} />}
          {tab === "classes" && (
            <ClassesTab portfolio={d.data.portfolio} yearId={activeYear} onAssign={() => setAssignOpen(true)} onRemove={setRemoveFor} />
          )}
          {tab === "homeroom" && (
            <HomeroomTab t={d.data.teacher} homeroom={d.data.homeroom} yearId={activeYear} teacherId={teacherId}
              grades={org.data?.grades ?? []} gradesLoading={org.isLoading} />
          )}
          {tab === "career" && <CareerTab career={d.data.career} />}
        </>)}
      </div>

      {assignOpen && d.data && (
        <AssignDialog onClose={() => setAssignOpen(false)} teacherId={d.data.teacher.id} teacherName={d.data.teacher.fullName}
          subjectTaught={d.data.teacher.subjectTaught} subjects={subjects.data?.subjects ?? []} grades={org.data?.grades ?? []} yearId={activeYear} />
      )}

      <TConfirm open={!!removeFor} onOpenChange={(v) => { if (!v) setRemoveFor(null); }} title="Remove assignment"
        body={removeFor ? `${removeFor.subject.name} · ${removeFor.section.label} loses this teacher. Blocked while assessments or timetable slots exist.` : ""}
        confirmLabel="Remove" danger busy={removeAssignment.isPending}
        onConfirm={() => { if (removeFor) removeAssignment.mutate(removeFor.assignmentId); }} />
    </TScreen>
  );
}

/* ---------- personal: identity + permissions + access ---------- */
function PersonalTab({ t, onPatch }: { t: Dossier["teacher"]; onPatch: (patch: Record<string, unknown>) => Promise<unknown> }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Identity · tap any field</p>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
          <TInline label="Full name" value={t.fullName} onSave={(v) => onPatch({ fullName: v })} />
          <TInline label="Title" value={t.title} type="select" options={TITLES.map((x) => ({ value: x, label: x }))} onSave={(v) => onPatch({ title: v })} />
          <TInline label="Main subject" value={t.subjectTaught} onSave={(v) => onPatch({ subjectTaught: v })} placeholder="e.g. Physics" />
          <TInline label="Email" value={t.email || null} onSave={(v) => onPatch({ email: v || null })} placeholder="name@school" />
          <TInline label="Phone" value={t.phone} onSave={(v) => onPatch({ phone: v || null })} placeholder="09…" />
          <Well icon={IdCard} label="Teacher code" value={t.id} />
        </div>
      </div>
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Publishing permissions</p>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <PermKey icon={Newspaper} label="Publish news" hint="Write and publish school stories" on={t.canPostNews} onToggle={() => { void onPatch({ canPostNews: !t.canPostNews }); }} />
          <PermKey icon={Medal} label="Post gallery" hint="Upload photos to school albums" on={t.canPostGallery} onToggle={() => { void onPatch({ canPostGallery: !t.canPostGallery }); }} />
        </div>
      </div>
      <div className="tcard p-4">
        <p className="tv-eyebrow mb-3">Access</p>
        <div className="flex flex-col gap-2.5">
          <Well icon={KeyRound} label="Access code" value={t.accessCode ?? "—"} />
          <Well icon={Users} label="Account email" value={t.accountEmail ?? "—"} />
          <Well icon={CalendarDays} label="Joined the school" value={fmtDate(t.createdAt)} />
        </div>
      </div>
    </div>
  );
}

/* pressed 3D permission key — ON / OFF */
function PermKey({ icon: Icon, label, hint, on, onToggle }: { icon: IconCmp; label: string; hint: string; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`tkey !h-[44px] w-full ${on ? "tkey--on" : ""}`} aria-pressed={on} title={hint} onClick={onToggle}>
      <Icon className="h-[14px] w-[14px] shrink-0" strokeWidth={2.1} />
      <span className="min-w-0 flex-1 text-left truncate">{label}</span>
      <span className="tv-num text-[10px] opacity-80 shrink-0">{on ? "ON" : "OFF"}</span>
    </button>
  );
}

/* ---------- classes: the portfolio of assignments ---------- */
function ClassesTab({ portfolio, yearId, onAssign, onRemove }: {
  portfolio: Portfolio[]; yearId: string; onAssign: () => void; onRemove: (p: Portfolio) => void;
}) {
  if (portfolio.length === 0) {
    return <TEmpty icon={Layers} cap="No classes yet" sub="Assign this teacher to a subject in a section."
      action={<TBtn size="sm" icon={Plus} onClick={onAssign}>Assign a class</TBtn>} />;
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="tbar">
        <TGem icon={Layers} sm soft />
        <span className="font-[800] font-bricolage text-[14px] truncate">Teaching · {yearId}</span>
        <TChip tone="mute">{portfolio.length} assignment{portfolio.length === 1 ? "" : "s"}</TChip>
        <span className="flex-1" />
        <TBtn size="sm" icon={Plus} onClick={onAssign}>Assign</TBtn>
      </div>
      <div className="grid sm:grid-cols-2 gap-2.5">
        {portfolio.map((p) => (
          <div key={p.assignmentId} className="tcard p-3.5" style={zoneVars(p.subject.color)}>
            <div className="flex items-center gap-2.5">
              <TGem icon={BookOpen} sm />
              <div className="min-w-0 flex-1">
                <p className="truncate font-[700] text-[13px]">{p.subject.name}</p>
                <p className="truncate text-[10.5px] text-[var(--tv-ink-3)]">{p.section.label} · {p.assessed} assessed · {p.graded} graded</p>
              </div>
              <span className="tv-num text-[15px] shrink-0">{fmtPct(p.avg)}</span>
              <TIconBtn icon={X} danger title={`Remove ${p.subject.name} · ${p.section.label}`} onClick={() => onRemove(p)} />
            </div>
            <div className="mt-2.5">
              <TMeter value={p.avg ?? 0} label={`${p.subject.name} · ${p.section.label} average`} />
              <p className="mt-1.5 text-[9.5px] font-[600] text-[var(--tv-ink-3)]">class average · published results</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- homeroom: summary + roster + picker ---------- */
function HomeroomTab({ t, homeroom, yearId, teacherId, grades, gradesLoading }: {
  t: Dossier["teacher"]; homeroom: Homeroom | null; yearId: string; teacherId: string; grades: GradeRow[]; gradesLoading: boolean;
}) {
  const nav = useNav();
  return (
    <div className="flex flex-col gap-3">
      {homeroom ? (<>
        <div className="tgrid tgrid--stats">
          <TStat icon={Users} label="Students" value={fmtNum(homeroom.students.length, "0")} />
          <TStat icon={TrendingUp} label="Class average" value={fmtPct(homeroom.avg)} tone="ok" />
          <TStat icon={CalendarDays} label="Late" value={fmtNum(homeroom.lateTotal)} tone={homeroom.lateTotal ? "warn" : "ok"} />
          <TStat icon={CalendarX} label="Absent" value={fmtNum(homeroom.absentTotal)} tone={homeroom.absentTotal ? "fix" : "ok"} />
          <TStat icon={ShieldAlert} label="Conduct" value={fmtNum(homeroom.conductTotal)} tone={homeroom.conductTotal ? "warn" : "ok"} />
        </div>
        <div className="tcard p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-[800] font-bricolage text-[14px]">{homeroom.label}</p>
            <TChip tone="mute">homeroom · {yearId}</TChip>
          </div>
          <TMeter value={homeroom.avg ?? 0} label="Homeroom average" />
          <p className="mt-1.5 text-[10px] font-[600] text-[var(--tv-ink-3)]">average of published results</p>
        </div>
        <div className="flex flex-col gap-2 max-h-[44vh] overflow-y-auto tv-scroll pr-1">
          {homeroom.students.length === 0 ? <TEmpty icon={Users} cap="Empty homeroom" sub="No active students enrolled in this class." /> : homeroom.students.map((st) => (
            <button key={st.id} type="button" className="trow" onClick={() => nav.navigate("dm-student", { studentId: st.id, yearId })} aria-label={`Open ${st.name}`}>
              <TAvatar name={st.name} color={st.avatarColor} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-[700] text-[13px]">{st.name}</span>
                <span className="block truncate text-[10.5px] text-[var(--tv-ink-3)]">{st.id}</span>
              </span>
              <TChip tone={st.avg == null ? "mute" : st.avg >= 75 ? "ok" : st.avg >= 50 ? "warn" : "fix"} className="w-[62px] justify-center">{fmtPct(st.avg)}</TChip>
              <TChip tone={st.late ? "warn" : "mute"} className="hidden sm:inline-flex">{st.late} late</TChip>
              <TChip tone={st.absent ? "fix" : "mute"} className="hidden md:inline-flex">{st.absent} abs</TChip>
              <TChip tone={st.conduct ? "fix" : "mute"} className="hidden md:inline-flex">{st.conduct} cond</TChip>
            </button>
          ))}
        </div>
      </>) : (
        <TEmpty icon={DoorOpen} cap="No homeroom" sub={`${t.title} ${t.fullName} is not a class teacher yet.`} />
      )}
      <HomeroomPicker teacherId={teacherId} current={homeroom?.sectionId ?? null} grades={grades} loading={gradesLoading} />
    </div>
  );
}

/* claim / release a section as homeroom (server rejects conflicts) */
function HomeroomPicker({ teacherId, current, grades, loading }: {
  teacherId: string; current: string | null; grades: GradeRow[]; loading: boolean;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const flat = useMemo(() => grades.flatMap((g) => g.sections), [grades]);

  const set = useMutation({
    mutationFn: (sectionId: string | null) => api(`/api/dm/teachers/${encodeURIComponent(teacherId)}`, {
      method: "PATCH",
      body: JSON.stringify({ homeroomSectionId: sectionId }),
    }),
    onSuccess: (_res, sectionId) => {
      toast({
        title: sectionId ? "Homeroom claimed" : "Homeroom released",
        description: sectionId ? flat.find((s) => s.id === sectionId)?.label : "The section is free again.",
      });
      qc.invalidateQueries({ queryKey: ["dm4-teacher", teacherId] });
      qc.invalidateQueries({ queryKey: ["dm4-teachers"] });
      qc.invalidateQueries({ queryKey: ["dm4-teacher-org"] });
      qc.invalidateQueries({ queryKey: ["dm4-students"] });
      setOpen(false);
    },
    onError: (e) => toast({ title: "Homeroom not changed", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <>
      <div className="tcard p-4 flex flex-wrap items-center gap-3">
        <TGem icon={DoorOpen} sm soft />
        <div className="min-w-0 flex-1">
          <p className="font-[700] text-[13px]">Homeroom responsibility</p>
          <p className="text-[11px] text-[var(--tv-ink-3)] truncate">
            {current ? `Class teacher of ${flat.find((s) => s.id === current)?.label ?? current}` : "Not a class teacher — claim a section"}
          </p>
        </div>
        <TBtn size="sm" variant="ghost" onClick={() => setOpen(true)}>Change</TBtn>
        {current && <TBtn size="sm" variant="danger" busy={set.isPending} onClick={() => set.mutate(null)}>Release</TBtn>}
      </div>
      <TDialog open={open} onOpenChange={setOpen} icon={DoorOpen} title="Pick the homeroom class" sub="One teacher per section" zone="amber">
        <p className="tv-sub">Claimed rooms are rejected — each row shows its class teacher.</p>
        {loading ? (
          <div className="flex flex-col gap-1.5">{Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={46} />)}</div>
        ) : flat.length === 0 ? (
          <TEmpty cap="No classes yet" sub="Create sections in the Students module first." />
        ) : (
          <div className="flex flex-col gap-1.5 max-h-[46vh] overflow-y-auto tv-scroll pr-1">
            {flat.map((s) => {
              const mine = s.id === current;
              const taken = !mine && !!s.classTeacher;
              return (
                <button key={s.id} type="button" className="trow" disabled={taken || set.isPending}
                  style={taken ? { cursor: "not-allowed", opacity: 0.55 } : undefined}
                  onClick={() => set.mutate(s.id)} aria-label={`Claim ${s.label} as homeroom`}>
                  <span className="tv-num text-[13px] font-[800] flex-1 text-left">{s.label}</span>
                  {mine && <TChip tone="ok" dot>current</TChip>}
                  {taken && <TChip tone="warn" title="Already claimed by another teacher">{s.classTeacher}</TChip>}
                  {!mine && !taken && <span className="text-[10px] font-[600] text-[var(--tv-ink-3)]">claim</span>}
                </button>
              );
            })}
          </div>
        )}
      </TDialog>
    </>
  );
}

/* ---------- assign a class (subject × grade × section) ---------- */
function AssignDialog({ onClose, teacherId, teacherName, subjectTaught, subjects, grades, yearId }: {
  onClose: () => void; teacherId: string; teacherName: string; subjectTaught: string; subjects: SubjectRow[]; grades: GradeRow[]; yearId: string;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [subjectId, setSubjectId] = useState(() => subjects.find((s) => s.name.toLowerCase() === subjectTaught.trim().toLowerCase())?.id ?? "");
  const [gradeId, setGradeId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const sections = grades.find((g) => g.id === gradeId)?.sections ?? [];
  const first = teacherName.replace(/^(Mr|Ms|Mrs|Sr|Dr)\b\.?\s*/i, "").split(/\s+/)[0] || teacherName;

  const go = useMutation({
    mutationFn: () => api("/api/admin/assignments", {
      method: "POST",
      body: JSON.stringify({ teacherId, subjectId, gradeId, sectionId, yearId }),
    }),
    onSuccess: () => {
      toast({
        title: "Class assigned",
        description: `${first} now teaches ${subjects.find((s) => s.id === subjectId)?.name ?? "the subject"} · ${sections.find((s) => s.id === sectionId)?.label ?? ""}.`,
      });
      qc.invalidateQueries({ queryKey: ["dm4-teacher", teacherId] });
      qc.invalidateQueries({ queryKey: ["dm4-teachers"] });
      qc.invalidateQueries({ queryKey: ["dm4-teacher-subjects"] });
      onClose();
    },
    onError: (e) => toast({ title: "Could not assign", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <TDialog open onOpenChange={(v) => { if (!v) onClose(); }} icon={Layers} title="Assign a class" sub={`${first} · ${yearId}`} zone="amber"
      footer={<>
        <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
        <TBtn disabled={!subjectId || !gradeId || !sectionId} busy={go.isPending} onClick={() => go.mutate()}>Assign</TBtn>
      </>}>
      <TField label="Subject" type="select" value={subjectId} onChange={setSubjectId}
        options={[{ value: "", label: "Choose a subject…" }, ...subjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))]} />
      <div className="grid grid-cols-2 gap-3">
        <TField label="Grade" type="select" value={gradeId} onChange={(v) => { setGradeId(v); setSectionId(""); }}
          options={[{ value: "", label: "Grade…" }, ...grades.map((g) => ({ value: g.id, label: g.name }))]} />
        <TField label="Class" type="select" value={sectionId} onChange={setSectionId} disabled={!gradeId}
          options={sections.length ? sections.map((s) => ({ value: s.id, label: s.label })) : [{ value: "", label: "Pick a grade first" }]} />
      </div>
      <TChip tone="warn">Duplicates are rejected — same teacher, subject and class.</TChip>
    </TDialog>
  );
}

/* ---------- career: every taught year ---------- */
function CareerTab({ career }: { career: Dossier["career"] }) {
  if (career.length === 0) return <TEmpty icon={History} cap="First year here" sub="Assignments will build the career record." />;
  return (
    <div className="flex flex-col gap-2">
      {career.map((y) => (
        <div key={y.yearId} className="tcard p-3.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <TGem icon={GraduationCap} sm soft />
            <span className="tv-num text-[13px] font-[800]">{y.yearId}</span>
            <TChip tone="mute">{y.assignments} class{y.assignments === 1 ? "" : "es"}</TChip>
            <span className="flex-1" />
          </div>
          {y.subjects.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">{y.subjects.map((s) => <TChip key={s} tone="zone">{s}</TChip>)}</div>
          )}
          {y.sections.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">{y.sections.map((s) => <TChip key={s} tone="mute">{s}</TChip>)}</div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- recessed label/value row ---------- */
function Well({ icon: Icon, label, value }: { icon: IconCmp; label: string; value: string }) {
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
