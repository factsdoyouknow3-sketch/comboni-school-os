"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, ChevronLeft, DoorOpen, GraduationCap, Home, KeyRound, Mail, Phone,
  Plus, Save, Trash2, TrendingUp, Users, X,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  DmAvatar, DmButton, DmCard, DmEmpty, DmError, DmField, DmGem, DmPill, DmScreen, DmSectionHead,
  DmSkeleton, DmTabs, fmtDate, fmtNum, fmtPct,
} from "./dm-kit";

/* ============================================================
   DM TEACHER PROFILE — the faculty dossier, year-scoped:
   personal (editable), teaching assignments (add/reassign/
   remove with duplicate guards), homeroom (synced to the
   Section row), class performance, homeroom roster with
   attendance + conduct aggregation, permissions, career.
   ============================================================ */

type Profile = {
  teacher: {
    id: string; fullName: string; title: string; subjectTaught: string; email: string;
    accountEmail: string | null; phone: string | null; avatarColor: string | null;
    accessCode: string | null; canPostNews: boolean; canPostGallery: boolean; createdAt: string;
  };
  yearId: string;
  homeroom: {
    sectionId: string; label: string;
    students: { id: string; name: string; avatarColor: string | null; avg: number | null; late: number; absent: number; conduct: number }[];
    avg: number | null; lateTotal: number; absentTotal: number; conductTotal: number;
  } | null;
  portfolio: {
    assignmentId: string;
    subject: { id: string; name: string; code: string; color: string; icon: string };
    section: { id: string; label: string; gradeLevel: number; stream: string };
    avg: number | null; assessed: number; graded: number;
  }[];
  career: { yearId: string; assignments: number; subjects: string[]; sections: string[] }[];
};

type SectionsResp = {
  grades: { id: string; level: number; name: string; sections: { id: string; name: string; gradeId: string; label: string }[] }[];
  subjects: { id: string; name: string; code: string; color: string }[];
};

const TABS = [
  { key: "personal", label: "Personal", icon: Users },
  { key: "classes", label: "Classes", icon: BookOpen },
  { key: "homeroom", label: "Homeroom", icon: Home },
  { key: "career", label: "Career", icon: TrendingUp },
] as const;

export function DmTeacherProfile({ teacherId }: { teacherId: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState<string>("personal");
  const [yearId, setYearId] = React.useState("");

  const { data, isLoading, isError, refetch } = useQuery<Profile>({
    queryKey: ["dm-teacher", teacherId, yearId],
    queryFn: () => api<Profile>(`/api/dm/teachers/${teacherId}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`),
    staleTime: 10_000,
  });

  const { data: yearsData } = useQuery<{ years: { id: string; name: string; isCurrent: boolean }[] }>({
    queryKey: ["dm-years-quick"],
    queryFn: () => api("/api/dm/years"),
    staleTime: 60_000,
  });

  const { data: catalog } = useQuery<SectionsResp>({
    queryKey: ["dm-students-catalog"],
    queryFn: () => api<SectionsResp>("/api/dm/students"),
    staleTime: 30_000,
    select: (d: SectionsResp & Record<string, unknown>) => ({ grades: d.grades, subjects: [] }),
  });
  const { data: subjectsCatalog } = useQuery<{ subjects: { id: string; name: string; code: string; color: string }[] }>({
    queryKey: ["dm-teachers-catalog"],
    queryFn: () => api("/api/dm/teachers"),
    staleTime: 30_000,
    select: (d: { subjects: { id: string; name: string; code: string; color: string }[] }) => ({ subjects: d.subjects }),
  });



  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      api(`/api/dm/teachers/${teacherId}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: (_d, patch) => {
      qc.invalidateQueries({ queryKey: ["dm-teacher", teacherId] });
      qc.invalidateQueries({ queryKey: ["dm-teachers"] });
      qc.invalidateQueries({ queryKey: ["dm-students"] });
      toast({ title: "Saved", description: `${Object.keys(patch).filter((k) => k !== "homeroomSectionId").join(", ") || "homeroom"} updated.` });
    },
    onError: (e: Error) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  if (isError) {
    return (
      <DmScreen zone="honey" overline="Teachers" title="Teacher" icon={GraduationCap} onBack={() => nav.navigate("dm-teachers")}>
        <DmError onRetry={refetch} />
      </DmScreen>
    );
  }

  const t = data?.teacher;
  const activeYear = yearId || data?.yearId || "";

  return (
    <DmScreen
      zone="honey"
      overline="Teachers · Faculty"
      title={t ? `${t.title} ${t.fullName}` : "Teacher"}
      icon={GraduationCap}
      onBack={() => nav.navigate("dm-teachers")}
      backLabel="Back to faculty"
      pills={
        <>
          <DmPill dot>{activeYear || "…"}</DmPill>
          {data?.homeroom && <DmPill tone="info">{data.homeroom.label}</DmPill>}
          {t && <DmPill tone="mute">{fmtNum(data?.portfolio.length ?? 0)} classes</DmPill>}
        </>
      }
    >
      {/* identity hero */}
      <section className="dmc dmc--hero flex items-center gap-4 p-4 sm:p-5 dmv-rise">
        {isLoading ? <DmSkeleton h={56} w={56} className="!rounded-[20px]" /> : <DmAvatar name={t?.fullName ?? "?"} color={t?.avatarColor} size="lg" />}
        <div className="min-w-0 flex-1">
          <p className="dmv-num text-[10px] font-bold tracking-[0.14em] text-[color:var(--dmc-ink3)]">{t?.id ?? "…"}</p>
          <h2 className="dmv-title truncate text-[19px] leading-tight text-[color:var(--dmc-ink)] sm:text-[22px]">{t ? `${t.title} ${t.fullName}` : "…"}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <DmPill>{t?.subjectTaught || "—"}</DmPill>
            {data?.homeroom && <DmPill tone="info">Homeroom {data.homeroom.label}</DmPill>}
            {t?.canPostNews && <DmPill tone="ok">news</DmPill>}
            {t?.canPostGallery && <DmPill tone="ok">gallery</DmPill>}
          </div>
        </div>
        <div className="hidden sm:flex flex-col items-end gap-2">
          <DmPill tone="mute">since {fmtDate(t?.createdAt)}</DmPill>
        </div>
      </section>

      <DmTabs tabs={TABS.map((x) => ({ key: x.key, label: x.label, icon: x.icon }))} value={tab} onChange={setTab} className="dmv-rise-2" />

      {isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <DmSkeleton key={i} h={92} />)}</div>}

      {/* ============ PERSONAL ============ */}
      {tab === "personal" && t && (
        <section className="grid gap-3 dmv-rise-2">
          <DmCard>
            <DmSectionHead icon={Users} title="Identity" hint="tap any field to edit" />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <DmField label="Full name" value={t.fullName} onSave={(v) => save.mutate({ fullName: v })} />
              <DmField label="Title" value={t.title} type="select"
                options={["Mr.", "Ms.", "Mrs.", "Sr.", "Fr.", "Dr."].map((x) => ({ value: x, label: x }))}
                onSave={(v) => save.mutate({ title: v })} />
              <DmField label="Main subject" value={t.subjectTaught} onSave={(v) => save.mutate({ subjectTaught: v })} />
              <DmField label="Email" value={t.email} onSave={(v) => save.mutate({ email: v })} />
              <DmField label="Phone" value={t.phone} placeholder="Add phone" onSave={(v) => save.mutate({ phone: v })} />
              <DmField label="Access code" value={t.accessCode ?? "—"} disabled mono />
            </div>
          </DmCard>

          <DmCard>
            <DmSectionHead icon={KeyRound} title="Publishing permissions" hint="granted by the director" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <PermToggle label="Post news" desc="Can write school news stories" on={t.canPostNews} onToggle={(v) => save.mutate({ canPostNews: v })} />
              <PermToggle label="Post gallery" desc="Can create photo albums" on={t.canPostGallery} onToggle={(v) => save.mutate({ canPostGallery: v })} />
            </div>
          </DmCard>
        </section>
      )}

      {/* ============ CLASSES (assignments) ============ */}
      {tab === "classes" && data && (
        <ClassesTab teacherId={teacherId} teacherName={t?.fullName ?? ""} data={data}
          sections={(catalog?.grades ?? []).flatMap((g) => g.sections)}
          subjects={subjectsCatalog?.subjects ?? []}
          yearId={activeYear}
          onChanged={() => {
            qc.invalidateQueries({ queryKey: ["dm-teacher", teacherId] });
            qc.invalidateQueries({ queryKey: ["dm-teachers"] });
          }}
        />
      )}

      {/* ============ HOMEROOM ============ */}
      {tab === "homeroom" && data && (
        <HomeroomTab data={data} sections={(catalog?.grades ?? []).flatMap((g) => g.sections)} onHomeroom={(sectionId) => save.mutate({ homeroomSectionId: sectionId })} saving={save.isPending} />
      )}

      {/* ============ CAREER ============ */}
      {tab === "career" && data && (
        <section className="grid gap-3 dmv-rise-2">
          {data.career.length === 0 && <DmEmpty icon={TrendingUp} title="First year on record" hint="Assignments appear here as years pass." />}
          {data.career.map((y) => (
            <DmCard key={y.yearId}>
              <div className="mb-2 flex items-center gap-2">
                <DmPill tone={y.yearId === activeYear ? "ok" : "mute"} dot={y.yearId === activeYear}>{y.yearId}</DmPill>
                <span className="min-w-0 flex-1" />
                <DmPill tone="mute">{y.assignments} assignment{y.assignments === 1 ? "" : "s"}</DmPill>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {y.subjects.map((s) => <DmPill key={s}>{s}</DmPill>)}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {y.sections.map((s) => <DmPill key={s} tone="mute">{s}</DmPill>)}
              </div>
            </DmCard>
          ))}
        </section>
      )}
    </DmScreen>
  );
}

/* ================= permission toggle ================= */
function PermToggle({ label, desc, on, onToggle }: { label: string; desc: string; on: boolean; onToggle: (v: boolean) => void }) {
  return (
    <button
      className={cn("dmc dmc--sq flex items-center gap-3 p-3.5 text-left dmv-press")}
      onClick={() => onToggle(!on)}
      role="switch"
      aria-checked={on}
      type="button"
      style={on ? { borderColor: "color-mix(in srgb, var(--z) 45%, transparent)" } : undefined}
    >
      <span className={cn("dmg-em", on && "dmg-em--solid")}><KeyRound className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{label}</span>
        <span className="block truncate text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">{desc}</span>
      </span>
      <DmPill tone={on ? "ok" : "mute"}>{on ? "ON" : "OFF"}</DmPill>
    </button>
  );
}

/* ================= classes tab ================= */
function ClassesTab({ teacherId, teacherName, data, sections, subjects, yearId, onChanged }: {
  teacherId: string; teacherName: string; data: Profile;
  sections: { id: string; gradeId: string; label: string }[];
  subjects: { id: string; name: string; code: string; color: string }[];
  yearId: string;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [adding, setAdding] = React.useState(false);
  const [pick, setPick] = React.useState({ subjectId: "", sectionId: "" });
  const [busy, setBusy] = React.useState(false);

  async function assign() {
    if (!pick.subjectId || !pick.sectionId) { toast({ title: "Pick a subject and a class", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const section = sections.find((s) => s.id === pick.sectionId);
      await api("/api/admin/assignments", {
        method: "POST",
        body: JSON.stringify({ teacherId, subjectId: pick.subjectId, gradeId: section?.gradeId ?? "", sectionId: pick.sectionId, yearId: yearId || undefined }),
      });
      toast({ title: "Assigned", description: `${teacherName} now teaches ${subjects.find((s) => s.id === pick.subjectId)?.name}.` });
      setPick({ subjectId: "", sectionId: "" });
      setAdding(false);
      onChanged();
    } catch (e) {
      toast({ title: "Could not assign", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function remove(assignmentId: string) {
    setBusy(true);
    try {
      await api(`/api/admin/assignments?id=${assignmentId}`, { method: "DELETE" });
      toast({ title: "Assignment removed" });
      onChanged();
    } catch (e) {
      toast({ title: "Could not remove", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <section className="grid gap-3 dmv-rise-2">
      <div className="flex items-center gap-2">
        <DmButton icon={Plus} onClick={() => setAdding(!adding)}>{adding ? "Close" : "Assign class"}</DmButton>
        <span className="min-w-0 flex-1" />
        <DmPill tone="mute">{data.portfolio.length} classes · {yearId}</DmPill>
      </div>

      {adding && (
        <DmCard flat className="dmv-rise">
          <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <label className="dmf-label" htmlFor="asg-subject">Subject</label>
              <select id="asg-subject" className="dmf" value={pick.subjectId} onChange={(e) => setPick({ ...pick, subjectId: e.target.value })}>
                <option value="">Select…</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="dmf-label" htmlFor="asg-section">Class</label>
              <select id="asg-section" className="dmf" value={pick.sectionId} onChange={(e) => setPick({ ...pick, sectionId: e.target.value })}>
                <option value="">Select…</option>
                {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <DmButton icon={Plus} onClick={assign} busy={busy} className="w-full">Assign</DmButton>
            </div>
          </div>
          <p className="mt-2 text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">
            Duplicate and invalid assignments are rejected by the server.
          </p>
        </DmCard>
      )}

      {data.portfolio.length === 0 && <DmEmpty icon={BookOpen} title="No classes this year" hint="Assign a subject + class to get started." />}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {data.portfolio.map((p) => (
          <DmCard key={p.assignmentId} flat className="!p-3.5">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] text-[10px] font-extrabold text-white" style={{ background: p.subject.color }}>
                {p.subject.code}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-[color:var(--dmc-ink)]">{p.subject.name}</p>
                <p className="dmv-num text-[10px] text-[color:var(--dmc-ink3)]">{p.section.label} · {p.assessed} assessments</p>
              </div>
              <div className="text-right">
                <p className="dmv-num text-[16px] font-bold text-[color:var(--dmc-ink)]">{p.avg != null ? fmtPct(p.avg) : "—"}</p>
                <p className="text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">avg</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <DmPill tone={p.avg != null && p.avg >= 75 ? "ok" : p.avg != null && p.avg < 55 ? "fix" : "mute"} className="shrink-0">
                {p.graded} marks
              </DmPill>
              <span className="min-w-0 flex-1" />
              <button className="dmp dmp--fix cursor-pointer dmv-press shrink-0" onClick={() => remove(p.assignmentId)} disabled={busy} type="button">
                <span className="inline-flex items-center gap-1"><Trash2 className="h-3 w-3" strokeWidth={2.4} />Remove</span>
              </button>
            </div>
          </DmCard>
        ))}
      </div>
    </section>
  );
}

/* ================= homeroom tab ================= */
function HomeroomTab({ data, sections, onHomeroom, saving }: {
  data: Profile;
  sections: { id: string; label: string }[];
  onHomeroom: (sectionId: string | null) => void;
  saving: boolean;
}) {
  const [pick, setPick] = React.useState("");

  return (
    <section className="grid gap-3 dmv-rise-2">
      <DmCard>
        <DmSectionHead icon={DoorOpen} title="Homeroom responsibility" hint="synced to the section everywhere" />
        <div className="flex flex-wrap items-center gap-2">
          {data.homeroom ? (
            <>
              <DmPill tone="ok" dot>{data.homeroom.label}</DmPill>
              <DmPill tone="mute">{data.homeroom.students.length} students</DmPill>
              <span className="min-w-0 flex-1" />
              <DmButton size="sm" variant="danger" icon={X} onClick={() => onHomeroom(null)} busy={saving}>Release</DmButton>
            </>
          ) : (
            <>
              <select className="dmf max-w-[220px]" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Pick homeroom section">
                <option value="">Pick a section…</option>
                {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <DmButton size="sm" icon={Save} disabled={!pick} onClick={() => onHomeroom(pick)} busy={saving}>Assign homeroom</DmButton>
              <p className="w-full text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">A section owned by another teacher is rejected.</p>
            </>
          )}
        </div>
      </DmCard>

      {data.homeroom && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="dms text-center justify-center">
              <b className="dmv-num text-[20px] leading-none text-[color:var(--dmc-ink)]">{data.homeroom.avg != null ? fmtPct(data.homeroom.avg) : "—"}</b>
              <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--dmc-ink2)]">roster avg</span>
            </div>
            <div className="dms text-center justify-center">
              <b className="dmv-num text-[20px] leading-none text-[color:var(--dmc-ink)]">{fmtNum(data.homeroom.lateTotal)}</b>
              <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--dmc-ink2)]">late</span>
            </div>
            <div className="dms text-center justify-center">
              <b className="dmv-num text-[20px] leading-none text-[color:var(--dmc-ink)]">{fmtNum(data.homeroom.absentTotal)}</b>
              <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--dmc-ink2)]">absent</span>
            </div>
            <div className="dms text-center justify-center">
              <b className="dmv-num text-[20px] leading-none text-[color:var(--dmc-ink)]">{fmtNum(data.homeroom.conductTotal)}</b>
              <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--dmc-ink2)]">conduct</span>
            </div>
          </div>

          <DmCard flat className="!p-2 sm:!p-3">
            <ul className="dmv-scroll max-h-[52vh]">
              {data.homeroom.students.map((s) => (
                <li key={s.id} className="dmr">
                  <span className="dmv-num w-6 shrink-0 text-center text-[10px] font-bold text-[color:var(--dmc-ink3)]">{data.homeroom!.students.indexOf(s) + 1}</span>
                  <DmAvatar name={s.name} color={s.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{s.name}</span>
                  </span>
                  {s.conduct > 0 && <DmPill tone="fix" className="shrink-0">{s.conduct}</DmPill>}
                  {s.absent > 0 && <DmPill tone="warn" className="shrink-0">{s.absent}A</DmPill>}
                  {s.late > 0 && <DmPill tone="warn" className="shrink-0">{s.late}L</DmPill>}
                  <span className="dmv-num shrink-0 text-[13px] font-bold text-[color:var(--dmc-ink)]">{s.avg != null ? `${s.avg}%` : "—"}</span>
                </li>
              ))}
            </ul>
          </DmCard>
        </>
      )}
    </section>
  );
}
