"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Check, DoorOpen, GraduationCap, KeyRound, Layers, Medal, Newspaper, Phone,
  Plus, ShieldCheck, TrendingUp, User, UserRound, Users, X,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { SubjectIcon } from "@/components/school/atoms";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  PAvatar, PButton, PCard, PChip, PEmpty, PGem, PGlassDialog, PScreen, PSecHead,
  PSkeleton, PSearch, PTabs, PField, PTile, YearPicker, fmtDate, fmtNum, fmtPct,
} from "./kit";

/* ============================================================
   TEACHERS — subject stones → faculty list → the dossier.
   Assignments, homerooms, permissions — everything syncs.
   ============================================================ */

type ListResp = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
  subjects: { id: string; code: string; name: string; color: string; icon: string; teachers: number; classes: number }[];
  teachers: {
    id: string; fullName: string; title: string; subjectTaught: string; email: string; phone: string | null;
    avatarColor: string | null; hasCode: boolean; homeroom: string | null; canPostNews: boolean; canPostGallery: boolean;
    subjects: { id: string; name: string; code: string; color: string }[]; classes: number; sectionIds: string[];
  }[];
  total: number;
};


export function Dm3Teachers({ focus }: { focus?: string }) {
  const nav = useNav();
  const qc = useQueryClient();
  const [yearId, setYearId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [showAdd, setShowAdd] = React.useState(focus === "add");
  const [showAddSubject, setShowAddSubject] = React.useState(false);

  const { data, isLoading } = useQuery<ListResp>({
    queryKey: ["dm-teachers", yearId, q],
    queryFn: () => {
      const p = new URLSearchParams();
      if (yearId) p.set("yearId", yearId);
      if (q.trim()) p.set("q", q.trim());
      return api<ListResp>(`/api/dm/teachers?${p}`);
    },
    staleTime: 10_000,
  });

  const activeYear = yearId || data?.yearId || "";
  const searching = q.trim().length > 0;
  const activeSubject = subjectId ? data?.subjects.find((s) => s.id === subjectId) ?? null : null;

  const rows = React.useMemo(() => {
    let list = data?.teachers ?? [];
    if (subjectId && !searching) list = list.filter((t) => t.subjects.some((s) => s.id === subjectId));
    return list;
  }, [data, subjectId, searching]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["dm-teachers"] });
    qc.invalidateQueries({ queryKey: ["dm-teacher"] });
  };

  return (
    <PScreen
      zone="honey"
      overline="Director · People"
      title="Teachers"
      icon={GraduationCap}
      onBack={subjectId ? () => setSubjectId(null) : undefined}
      backLabel="All subjects"
      pills={
        <>
          <YearPicker yearId={activeYear} onChange={setYearId} zone="honey" />
          <PChip dot>{data ? `${fmtNum(data.total)} faculty` : "…"}</PChip>
          {activeSubject && !searching && <PChip tone="info">{activeSubject.name}</PChip>}
        </>
      }
    >
      {/* ---------- toolbar ---------- */}
      <section className="flex flex-wrap items-center gap-2 pv-rise" aria-label="Search and actions">
        <PSearch value={q} onChange={(v) => { setQ(v); setSubjectId(null); }} placeholder="Search name, code or subject…" className="flex-1 min-w-[180px]" />
        <PButton icon={Plus} onClick={() => setShowAdd(true)}>Add Teacher</PButton>
      </section>

      {/* ---------- subject stones — each wears its own subject color ---------- */}
      {!searching && !subjectId && (
        <section className="grid gap-3 sm:grid-cols-2 pv-rise-2" aria-label="Subjects">
          {isLoading && Array.from({ length: 4 }).map((_, i) => <PSkeleton key={i} h={92} className="rounded-[26px]" />)}
          {(data?.subjects ?? []).map((s) => (
            <div key={s.id} className={cn("pz--honey")} style={{ ["--z" as string]: s.color, ["--z-hi" as string]: s.color, ["--z-deep" as string]: s.color }}>
              <PTile
                zone="honey"
                numeral={s.code}
                label={s.name}
                sub={`${fmtNum(s.teachers)} teacher${s.teachers === 1 ? "" : "s"} · ${s.classes} class${s.classes === 1 ? "" : "es"}`}
                icon={({ className }: { className?: string }) => <SubjectIcon icon={s.icon} className={className} />}
                onClick={() => setSubjectId(s.id)}
                className="pv-rise w-full"
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <PTile zone="slate" add label="Add Subject" icon={Plus} onClick={() => setShowAddSubject(true)} className="w-full" />
          </div>
        </section>
      )}

      {/* ---------- the faculty list ---------- */}
      {(searching || subjectId) && (
        <PCard className="p-2 sm:p-3 pv-rise-2">
          {isLoading ? (
            <div className="space-y-2 p-1">{Array.from({ length: 5 }).map((_, i) => <PSkeleton key={i} h={48} className="!rounded-2xl" />)}</div>
          ) : rows.length === 0 ? (
            <PEmpty icon={Users} title="No teachers here" hint={searching ? "No one matches that search." : `No one teaches ${activeSubject?.name} this year.`} />
          ) : (
            <ul className="pv-scroll max-h-[68vh] overflow-y-auto pr-1">
              {rows.map((t) => (
                <li key={t.id} className="prow">
                  <PAvatar name={t.fullName} color={t.avatarColor} size="sm" />
                  <button onClick={() => nav.navigate("dm-teacher", { teacherId: t.id })} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" type="button" aria-label={`Open ${t.fullName}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold">{t.title} {t.fullName.replace(t.title + " ", "")}</span>
                      <span className="pv-num block truncate text-[10px]" style={{ color: "var(--ink-3)" }}>
                        {t.id} · {t.subjectTaught}{t.classes ? ` · ${t.classes} classes` : ""}
                      </span>
                    </span>
                  </button>
                  {t.homeroom && <PChip tone="info" className="hidden md:inline-flex shrink-0">Homeroom {t.homeroom}</PChip>}
                  <div className="hidden lg:flex items-center gap-1 shrink-0">
                    {t.canPostNews && <PChip tone="ok" className="!px-2" title="May publish news"><Newspaper className="h-3 w-3" /></PChip>}
                    {t.canPostGallery && <PChip tone="ok" className="!px-2" title="May post gallery"><Medal className="h-3 w-3" /></PChip>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {rows.length > 0 && <p className="px-2 pt-2 pv-num text-[10.5px]" style={{ color: "var(--ink-3)" }}>{rows.length} teacher{rows.length === 1 ? "" : "s"}</p>}
        </PCard>
      )}

      {/* ---------- add subject dialog ---------- */}
      <AddSubjectDialog open={showAddSubject} onOpenChange={setShowAddSubject} onDone={invalidate} />

      {/* ---------- add teacher dialog ---------- */}
      <AddTeacherDialog
        open={showAdd}
        onOpenChange={setShowAdd}
        subjects={data?.subjects ?? []}
        onDone={invalidate}
      />
    </PScreen>
  );
}

/* ================= add subject ================= */
function AddSubjectDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; onDone: () => void }) {
  const { toast } = useToast();
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [color, setColor] = React.useState("#7c6ea9");
  const [busy, setBusy] = React.useState(false);

  async function create() {
    if (name.trim().length < 3) { toast({ title: "Subject name is required (3+ chars)", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/subjects", { method: "POST", body: JSON.stringify({ name, code: code || undefined, color }) });
      toast({ title: `${name} added`, description: "Assign it to teachers in a class." });
      setName(""); setCode("");
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast({ title: "Could not add subject", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  const palette = ["#7c6ea9", "#0c9d76", "#d97706", "#e11d48", "#0e8496", "#c026d3", "#ea580c", "#65a30d"];

  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title="Add a subject" icon={Plus} zone="honey">
      <div className="space-y-2.5">
        <div>
          <label className="pf-label" htmlFor="sub-name">Name</label>
          <input id="sub-name" className="pf" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Technical Drawing" autoFocus />
        </div>
        <div>
          <label className="pf-label" htmlFor="sub-code">Code (optional)</label>
          <input id="sub-code" className="pf uppercase" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="TD" />
        </div>
        <div>
          <p className="pf-label">Accent</p>
          <div className="flex flex-wrap gap-2">
            {palette.map((c) => (
              <button key={c} onClick={() => setColor(c)} aria-label={`Color ${c}`} type="button"
                className={cn("h-9 w-9 rounded-[13px] transition-transform")}
                style={{
                  background: c,
                  boxShadow: color === c ? `0 0 0 3px #fff, 0 0 0 5px ${c}` : "inset 0 1px 0 rgba(255,255,255,.35), 0 3px 8px -3px rgba(0,0,0,.4)",
                  transform: color === c ? "scale(1.08)" : undefined,
                }}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={() => onOpenChange(false)}>Cancel</PButton>
        <PButton icon={Check} onClick={create} busy={busy}>Add subject</PButton>
      </div>
    </PGlassDialog>
  );
}

/* ================= add teacher ================= */
function AddTeacherDialog({ open, onOpenChange, subjects, onDone }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  subjects: ListResp["subjects"];
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [fullName, setFullName] = React.useState("");
  const [title, setTitle] = React.useState("Mr.");
  const [subjectTaught, setSubjectTaught] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [created, setCreated] = React.useState<{ id: string; accessCode: string; tempPassword: string } | null>(null);

  async function create() {
    if (fullName.trim().length < 3) { toast({ title: "Full name is required", variant: "destructive" }); return; }
    if (!subjectTaught.trim()) { toast({ title: "Main subject is required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const res = await api<{ created: { id: string; accessCode: string; tempPassword: string }[] }>("/api/admin/people", {
        method: "POST",
        body: JSON.stringify({ kind: "teacher", fullName, subjectTaught, title, phone: phone || undefined }),
      });
      const t = res.created[0];
      setCreated(t);
      setFullName(""); setPhone("");
      onDone();
      toast({ title: `${title} ${fullName} added` });
    } catch (e) {
      toast({ title: "Could not add teacher", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <PGlassDialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setCreated(null); }} title="Add a teacher" icon={Plus} zone="honey">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="pf-label" htmlFor="at-name">Full name</label>
          <input id="at-name" className="pf" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" autoFocus />
        </div>
        <div>
          <label className="pf-label" htmlFor="at-title">Title</label>
          <select id="at-title" className="pf" value={title} onChange={(e) => setTitle(e.target.value)}>
            <option>Mr.</option><option>Sr.</option><option>Ms.</option><option>Mrs.</option><option>Dr.</option>
          </select>
        </div>
        <div>
          <label className="pf-label" htmlFor="at-subject">Main subject</label>
          <input id="at-subject" className="pf" list="subject-list" value={subjectTaught} onChange={(e) => setSubjectTaught(e.target.value)} placeholder="e.g. Physics" />
          <datalist id="subject-list">
            {subjects.map((s) => <option key={s.id} value={s.name} />)}
          </datalist>
        </div>
        <div className="sm:col-span-2">
          <label className="pf-label" htmlFor="at-phone">Phone (optional)</label>
          <input id="at-phone" className="pf" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09…" />
        </div>
      </div>
      {created && (
        <div className="pc pc--tint mt-4 p-3.5">
          <p className="pf-label">Sign-in credentials — share once</p>
          <div className="mt-1 grid grid-cols-3 gap-2">
            <div><p className="pf-label !mb-0.5">Code</p><p className="pv-num text-[14px] font-bold">{created.accessCode}</p></div>
            <div><p className="pf-label !mb-0.5">Temp password</p><p className="pv-num text-[14px] font-bold">{created.tempPassword}</p></div>
            <div><p className="pf-label !mb-0.5">Teacher ID</p><p className="pv-num text-[14px] font-bold">{created.id}</p></div>
          </div>
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={() => onOpenChange(false)}>Close</PButton>
        <PButton icon={Check} onClick={create} busy={busy}>Add teacher</PButton>
      </div>
    </PGlassDialog>
  );
}

/* ============================================================
   TEACHER PROFILE — the faculty dossier.
   ============================================================ */

type TeacherResp = {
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
  portfolio: {
    assignmentId: string;
    subject: { id: string; name: string; code: string; color: string; icon: string };
    section: { id: string; label: string; gradeLevel: number; stream: string };
    avg: number | null; assessed: number; graded: number;
  }[];
  career: { yearId: string; assignments: number; subjects: string[]; sections: string[] }[];
};

export function Dm3TeacherProfile({ teacherId }: { teacherId: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeYear, setActiveYear] = React.useState("");
  const [tab, setTab] = React.useState("personal");
  const [assignOpen, setAssignOpen] = React.useState(false);

  const { data, isLoading, isError, refetch } = useQuery<TeacherResp>({
    queryKey: ["dm-teacher", teacherId, activeYear],
    queryFn: () => api<TeacherResp>(`/api/dm/teachers/${teacherId}${activeYear ? `?yearId=${encodeURIComponent(activeYear)}` : ""}`),
    enabled: !!teacherId,
    staleTime: 10_000,
  });

  const { data: classes } = useQuery<{ grades: { id: string; level: number; name: string; sections: { id: string; label: string }[] }[] }>({
    queryKey: ["dm-students", "", ""],
    queryFn: () => api<{ grades: { id: string; level: number; name: string; sections: { id: string; label: string }[] }[] }>("/api/dm/students"),
    staleTime: 30_000,
  });

  const { data: subjectList } = useQuery<{ subjects: ListResp["subjects"] }>({
    queryKey: ["dm-teachers-subjects"],
    queryFn: () => api<{ subjects: ListResp["subjects"] }>("/api/dm/teachers"),
    staleTime: 30_000,
  });

  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      api(`/api/dm/teachers/${teacherId}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-teacher", teacherId] });
      qc.invalidateQueries({ queryKey: ["dm-teachers"] });
      toast({ title: "Saved" });
    },
    onError: (e: Error) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  const removeAssignment = useMutation({
    mutationFn: (assignmentId: string) => api(`/api/admin/assignments?id=${encodeURIComponent(assignmentId)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-teacher", teacherId] });
      qc.invalidateQueries({ queryKey: ["dm-teachers"] });
      toast({ title: "Assignment removed" });
    },
    onError: (e: Error) => toast({ title: "Could not remove", description: e.message, variant: "destructive" }),
  });

  if (isLoading) {
    return (
      <PScreen zone="honey" overline="Director · Teacher" title="Loading…" icon={UserRound} onBack={() => nav.navigate("dm-teachers")}>
        <div className="space-y-3"><PSkeleton h={110} className="rounded-[28px]" /><PSkeleton h={44} className="!rounded-full" /><PSkeleton h={260} /></div>
      </PScreen>
    );
  }
  if (isError || !data) {
    return (
      <PScreen zone="honey" overline="Director · Teacher" title="Teacher" icon={UserRound} onBack={() => nav.navigate("dm-teachers")}>
        <PCard><PEmpty icon={User} title="Couldn't open this teacher" action={<PButton variant="ghost" size="sm" onClick={() => refetch()}>Retry</PButton>} /></PCard>
      </PScreen>
    );
  }

  const t = data.teacher;
  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["dm-teacher", teacherId] });
    qc.invalidateQueries({ queryKey: ["dm-teachers"] });
  };

  return (
    <PScreen
      zone="honey"
      overline="Director · Teacher"
      title={titledName(t.title, t.fullName)}
      icon={UserRound}
      onBack={() => nav.navigate("dm-teachers")}
      backLabel="All teachers"
      pills={
        <>
          <YearPicker yearId={data.yearId} onChange={setActiveYear} zone="honey" />
          {data.homeroom && <PChip tone="info" dot>Homeroom {data.homeroom.label}</PChip>}
        </>
      }
    >
      {/* ---------- hero ---------- */}
      <section className="pc pc--hero p-5 pv-rise">
        <span className="pc-blob" style={{ width: 170, height: 150, right: "-30px", top: "-50px" }} aria-hidden />
        <div className="relative flex items-center gap-4">
          <PAvatar name={t.fullName} color={t.avatarColor} size="xl" square />
          <div className="min-w-0 flex-1">
            <p className="pv-num text-[11px] font-bold" style={{ color: "var(--ink-2)" }}>{t.id} · {t.subjectTaught}</p>
            <h2 className="pv-title truncate text-[19px] sm:text-[22px] leading-tight">{titledName(t.title, t.fullName)}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {data.homeroom && <PChip tone="info">Homeroom {data.homeroom.label}</PChip>}
              <PChip>{data.portfolio.length} classes this year</PChip>
              {t.canPostNews && <PChip tone="ok">News publisher</PChip>}
              {t.canPostGallery && <PChip tone="ok">Gallery publisher</PChip>}
            </div>
          </div>
        </div>
      </section>

      <PTabs
        className="pv-rise-2"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "personal", label: "Personal", icon: User },
          { key: "classes", label: "Classes", icon: Layers, badge: data.portfolio.length || undefined },
          { key: "homeroom", label: "Homeroom", icon: DoorOpen, badge: data.homeroom?.students.length || undefined },
          { key: "career", label: "Career", icon: TrendingUp },
        ]}
      />

      {/* ---------- personal ---------- */}
      {tab === "personal" && (
        <div className="pv-rise-3 space-y-3">
          <PCard>
            <PSecHead icon={User} title="Identity" hint="tap any field to edit" />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <PField label="Full name" value={t.fullName} onSave={(v) => save.mutate({ fullName: v })} />
              <PField label="Title" value={t.title} type="select" options={["Mr.", "Sr.", "Ms.", "Mrs.", "Dr."].map((x) => ({ value: x, label: x }))} onSave={(v) => save.mutate({ title: v })} />
              <PField label="Main subject" value={t.subjectTaught} onSave={(v) => save.mutate({ subjectTaught: v })} />
              <PField label="Email" value={t.email} onSave={(v) => save.mutate({ email: v })} mono />
              <PField label="Phone" value={t.phone} onSave={(v) => save.mutate({ phone: v || null })} mono placeholder="—" />
              <PField label="Teacher code" value={t.id} disabled mono />
            </div>
          </PCard>
          <PCard tint>
            <PSecHead icon={KeyRound} title="Publishing permissions" hint="granted by you, effective immediately" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <PermToggle
                label="Publish news"
                hint="Write and publish school stories"
                icon={Newspaper}
                on={t.canPostNews}
                onToggle={() => save.mutate({ canPostNews: !t.canPostNews })}
              />
              <PermToggle
                label="Post gallery"
                hint="Upload photos to school albums"
                icon={Medal}
                on={t.canPostGallery}
                onToggle={() => save.mutate({ canPostGallery: !t.canPostGallery })}
              />
            </div>
          </PCard>
          <PCard>
            <PSecHead icon={ShieldCheck} title="Access" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <PField label="Account email" value={t.accountEmail} disabled mono />
              <PField label="Access code" value={t.accessCode} disabled mono />
              <PField label="Joined" value={fmtDate(t.createdAt)} disabled mono />
            </div>
          </PCard>
        </div>
      )}

      {/* ---------- classes ---------- */}
      {tab === "classes" && (
        <div className="pv-rise-3 space-y-3">
          <PCard>
            <PSecHead
              icon={Layers}
              title={`Teaching · ${data.yearId}`}
              hint={`${data.portfolio.length} class-subject assignments`}
              right={<PButton size="sm" icon={Plus} onClick={() => setAssignOpen(true)}>Assign</PButton>}
            />
            {data.portfolio.length === 0 ? (
              <PEmpty icon={Layers} title="No classes yet" hint="Assign this teacher to a subject in a section." action={<PButton icon={Plus} onClick={() => setAssignOpen(true)}>Assign a class</PButton>} />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {data.portfolio.map((p) => (
                  <div key={p.assignmentId} className="pc pc--tray p-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="pgem pgem--sm" style={{ ["--z" as string]: p.subject.color, ["--z-hi" as string]: p.subject.color, ["--z-deep" as string]: p.subject.color }}>
                        <BookOpen className="h-[13px] w-[13px]" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold">{p.subject.name}</p>
                        <p className="pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>{p.section.label} · {p.assessed} assessments</p>
                      </div>
                      <span className="pv-num text-[15px] font-bold">{p.avg != null ? fmtPct(p.avg) : "—"}</span>
                      <button
                        className="pbtn pbtn--ghost pbtn--sm !min-h-[26px]"
                        onClick={() => removeAssignment.mutate(p.assignmentId)}
                        title={`Remove ${p.subject.name} · ${p.section.label}`}
                        type="button"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                      </button>
                    </div>
                    {p.avg != null && (
                      <div className="pmeter mt-2.5"><span style={{ width: `${Math.min(100, p.avg)}%`, ["--z" as string]: p.subject.color }} /></div>
                    )}
                    <p className="mt-1.5 pv-num text-[9.5px]" style={{ color: "var(--ink-3)" }}>class average · published results</p>
                  </div>
                ))}
              </div>
            )}
          </PCard>
          <AssignDialog
            open={assignOpen}
            onOpenChange={setAssignOpen}
            teacherId={t.id}
            teacherName={t.fullName}
            teacherSubjectTaught={t.subjectTaught}
            grades={classes?.grades ?? []}
            subjects={subjectList?.subjects ?? []}
            yearId={data.yearId}
            onDone={invalidateAll}
          />
        </div>
      )}

      {/* ---------- homeroom ---------- */}
      {tab === "homeroom" && (
        <div className="pv-rise-3 space-y-3">
          {data.homeroom ? (
            <>
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="pc pstat"><span className="pgem pgem--sm mb-1.5"><Users className="h-[14px] w-[14px]" strokeWidth={2.2} /></span><b className="pstat-num">{fmtNum(data.homeroom.students.length)}</b><span className="pstat-label">Students</span></div>
                <div className="pc pstat"><span className="pgem pgem--sm mb-1.5"><TrendingUp className="h-[14px] w-[14px]" strokeWidth={2.2} /></span><b className="pstat-num">{data.homeroom.avg != null ? fmtPct(data.homeroom.avg) : "—"}</b><span className="pstat-label">Class average</span></div>
                <div className="pc pstat"><span className="pgem pgem--sm mb-1.5"><DoorOpen className="h-[14px] w-[14px]" strokeWidth={2.2} /></span><b className="pstat-num">{fmtNum(data.homeroom.lateTotal)}</b><span className="pstat-label">Late arrivals</span></div>
                <div className="pc pstat"><span className="pgem pgem--sm mb-1.5"><ShieldCheck className="h-[14px] w-[14px]" strokeWidth={2.2} /></span><b className="pstat-num">{fmtNum(data.homeroom.conductTotal)}</b><span className="pstat-label">Conduct ticks</span></div>
              </section>
              <PCard>
                <PSecHead icon={Users} title={data.homeroom.label} hint="average · late · absent · incidents" />
                <div className="pv-scroll max-h-[440px] overflow-y-auto pr-1">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="pf-label">
                        <th className="pb-2 pl-2">Student</th>
                        <th className="pb-2 text-right">Avg</th>
                        <th className="pb-2 text-right">Late</th>
                        <th className="pb-2 text-right">Absent</th>
                        <th className="pb-2 pr-2 text-right">Incidents</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.homeroom.students.map((st) => (
                        <tr key={st.id} className="prow !rounded-none">
                          <td className="py-1.5 pl-2">
                            <button className="flex items-center gap-2.5 text-left" onClick={() => nav.navigate("dm-student", { studentId: st.id, yearId: data.yearId })} type="button">
                              <PAvatar name={st.name} color={st.avatarColor} size="sm" />
                              <span className="min-w-0"><span className="block truncate text-[12.5px] font-bold">{st.name}</span></span>
                            </button>
                          </td>
                          <td className="pv-num text-right text-[12px] font-bold">{st.avg != null ? fmtPct(st.avg) : "—"}</td>
                          <td className="pv-num text-right text-[12px] font-bold">{st.late || "—"}</td>
                          <td className="pv-num text-right text-[12px] font-bold">{st.absent || "—"}</td>
                          <td className="pv-num text-right text-[12px] font-bold pr-2">{st.conduct || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </PCard>
            </>
          ) : (
            <PCard>
              <PEmpty icon={DoorOpen} title="No homeroom" hint={`${t.title} ${t.fullName} is not a class teacher.`} />
            </PCard>
          )}
          <HomeroomPicker
            teacherId={t.id}
            current={data.homeroom?.sectionId ?? null}
            grades={classes?.grades ?? []}
            onDone={invalidateAll}
          />
        </div>
      )}

      {/* ---------- career ---------- */}
      {tab === "career" && (
        <PCard className="pv-rise-3">
          <PSecHead icon={TrendingUp} title="Every taught year" hint="assignments across academic years" />
          {data.career.length === 0 ? (
            <PEmpty icon={TrendingUp} title="First year" hint="Assignments will build the career record." />
          ) : (
            <div className="space-y-1">
              {data.career.map((y) => (
                <div key={y.yearId} className="prow !py-2">
                  <span className="pgem pgem--sm"><GraduationCap className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                  <span className="pv-num w-[70px] shrink-0 text-[12px] font-bold">{y.yearId}</span>
                  <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold" style={{ color: "var(--ink-2)" }}>
                    {y.subjects.join(" · ")}
                  </span>
                  <PChip tone="mute">{y.assignments} classes</PChip>
                </div>
              ))}
            </div>
          )}
        </PCard>
      )}
    </PScreen>
  );
}

/* full names carry their title — never print it twice */
function titledName(title: string, fullName: string): string {
  return fullName.toLowerCase().startsWith(title.toLowerCase()) ? fullName : `${title} ${fullName}`;
}

/* ---------- permission toggle ---------- */
function PermToggle({ label, hint, icon: Icon, on, onToggle }: {
  label: string; hint: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; on: boolean; onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      role="switch"
      aria-checked={on}
      className="pc pc--tray flex items-center gap-3 p-3.5 text-left pc--hover"
      type="button"
    >
      <span className={cn("pgem pgem--sm", on && "pgem--solid")}>
        <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold">{label}</span>
        <span className="block text-[10.5px] font-semibold" style={{ color: "var(--ink-3)" }}>{hint}</span>
      </span>
      <span
        className="relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full transition-colors"
        style={{
          background: on ? "var(--z)" : "color-mix(in srgb, var(--ink) 16%, transparent)",
          boxShadow: "inset 0 1px 3px rgba(0,0,0,.25)",
        }}
        aria-hidden
      >
        <span
          className="absolute h-[20px] w-[20px] rounded-full bg-white transition-all"
          style={{ left: on ? 23 : 3, boxShadow: "0 2px 5px rgba(0,0,0,.3)" }}
        />
      </span>
    </button>
  );
}

/* ---------- assign dialog ---------- */
function AssignDialog({ open, onOpenChange, teacherId, teacherName, teacherSubjectTaught, grades, subjects, yearId, onDone }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  teacherId: string;
  teacherName: string;
  teacherSubjectTaught: string;
  grades: { id: string; level: number; name: string; sections: { id: string; label: string }[] }[];
  subjects: ListResp["subjects"];
  yearId: string;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [subjectId, setSubjectId] = React.useState(() => subjects.find((s) => s.name.toLowerCase() === teacherSubjectTaught.toLowerCase())?.id ?? "");
  const [sectionId, setSectionId] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [qSec, setQSec] = React.useState("");

  const flatSections = grades.flatMap((g) => g.sections.map((s) => ({ ...s, gradeId: g.id })));
  const filteredSections = qSec ? flatSections.filter((s) => s.label.toLowerCase().includes(qSec.toLowerCase())) : flatSections;

  async function assign() {
    const section = flatSections.find((s) => s.id === sectionId);
    if (!subjectId || !sectionId || !section) { toast({ title: "Pick a subject and a section", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/assignments", {
        method: "POST",
        body: JSON.stringify({ teacherId, subjectId, gradeId: section.gradeId, sectionId, yearId }),
      });
      toast({ title: "Class assigned", description: `${teacherName.replace(/^(Mr|Ms|Mrs|Sr|Dr)\b\.?\s*/i, "").split(" ")[0]} now teaches ${subjects.find((s) => s.id === subjectId)?.name}.` });
      setSectionId("");
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast({ title: "Could not assign", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title={`Assign a class · ${teacherName.replace(/^(Mr|Ms|Mrs|Sr|Dr)\b\.?\s*/i, "").split(" ")[0]}`} icon={Layers} zone="honey">
      <div className="space-y-2.5">
        <div>
          <label className="pf-label" htmlFor="asg-subject">Subject</label>
          <select id="asg-subject" className="pf" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">Select…</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
          </select>
        </div>
        <div>
          <p className="pf-label">Section</p>
          <PSearch value={qSec} onChange={setQSec} placeholder="Search class…" />
          <div className="pv-scroll mt-2 max-h-[220px] space-y-0.5 overflow-y-auto pr-1">
            {filteredSections.map((s) => (
              <button key={s.id} className={cn("prow", sectionId === s.id && "prow-drag")} onClick={() => setSectionId(s.id)} type="button">
                <span className="pv-num flex-1 text-[12.5px] font-bold">{s.label}</span>
                {sectionId === s.id && <Check className="h-4 w-4" style={{ color: "var(--z)" }} strokeWidth={2.6} />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={() => onOpenChange(false)}>Cancel</PButton>
        <PButton icon={Check} onClick={assign} busy={busy}>Assign</PButton>
      </div>
    </PGlassDialog>
  );
}

/* ---------- homeroom picker ---------- */
function HomeroomPicker({ teacherId, current, grades, onDone }: {
  teacherId: string; current: string | null; grades: { id: string; level: number; name: string; sections: { id: string; label: string; classTeacher?: string | null }[] }[]; onDone: () => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  async function setHomeroom(sectionId: string | null) {
    setBusy(true);
    try {
      await api(`/api/dm/teachers/${teacherId}`, { method: "PATCH", body: JSON.stringify({ homeroomSectionId: sectionId }) });
      toast({ title: sectionId ? "Homeroom assigned" : "Homeroom released" });
      setOpen(false);
      onDone();
    } catch (e) {
      toast({ title: "Could not update homeroom", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <PCard tint className="flex items-center gap-3">
        <PGem icon={DoorOpen} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold">Homeroom responsibility</p>
          <p className="text-[11px] font-semibold" style={{ color: "var(--ink-2)" }}>
            {current ? `Currently class teacher of ${grades.flatMap((g) => g.sections).find((s) => s.id === current)?.label ?? current}` : "Not a class teacher"}
          </p>
        </div>
        <PButton size="sm" variant="ghost" onClick={() => setOpen(true)}>Change</PButton>
        {current && <PButton size="sm" variant="ghost" onClick={() => setHomeroom(null)} busy={busy}>Release</PButton>}
      </PCard>
      <PGlassDialog open={open} onOpenChange={setOpen} title="Pick the homeroom class" icon={DoorOpen} zone="honey">
        <p className="mb-3 text-[12px] font-semibold" style={{ color: "var(--ink-2)" }}>One teacher per section — claimed rooms are rejected.</p>
        <div className="pv-scroll max-h-[320px] space-y-0.5 overflow-y-auto pr-1">
          {grades.flatMap((g) => g.sections).map((s) => (
            <button key={s.id} className="prow" onClick={() => setHomeroom(s.id)} type="button">
              <span className="pgem pgem--sm"><DoorOpen className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
              <span className="pv-num flex-1 text-[13px] font-bold">{s.label}</span>
              {s.id === current && <PChip tone="ok">current</PChip>}
              <ChevronHint />
            </button>
          ))}
        </div>
      </PGlassDialog>
    </>
  );
}

function ChevronHint() {
  return <span className="pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>assign</span>;
}
