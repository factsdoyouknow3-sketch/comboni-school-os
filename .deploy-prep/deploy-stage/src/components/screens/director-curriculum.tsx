"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Atom, BookOpen, BookPlus, Briefcase, Calculator, Check, ChevronRight, Church,
  CircleHelp, Dna, FlaskConical, Globe, Globe2, Landmark, Languages, Leaf, Layers,
  Monitor, Plus, Scale, Search, Sigma, Trash2, TrendingUp, UserRound, Volleyball, X,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, Pill, Pod, SkeletonBlock, ZoneScreen, fmtNum } from "./director-kit";
import "./director-os.css";

/* CURRICULUM MATRIX — zone gold: who teaches what, where. Zero prose;
   every subject keeps its own identity color (clay re-shades via --zx). */

type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number }>;
type SubjectLike = { id: string; name: string; code: string; color: string; icon: string };
type TeacherRef = { id: string; fullName: string; title: string };
type RowRef = { id: string; subject: SubjectLike; teacher: TeacherRef | null };
type SectionCard = { id: string; label: string; stream: string; room: string | null; classTeacher: TeacherRef | null; students: number; subjects: RowRef[] };
type SectionsData = { sections: SectionCard[]; announcements: unknown[] };
type SubjectCard = { id: string; name: string; code: string; color: string; icon: string; description: string | null; classes: number; sectionIds: string[] };
type SubjectsData = { yearId: string; subjects: SubjectCard[] };
type TeacherCard = {
  id: string; fullName: string; title: string; subjectTaught: string; avatarColor: string | null;
  assignments: { id: string; subject: { id: string; name: string; code: string; color: string; icon: string }; sectionLabel: string }[];
};
type TeachersData = { teachers: TeacherCard[] };

type SheetState =
  | { kind: "assign"; sectionId: string; subjectId?: string; teacherId?: string }
  | { kind: "subject" }
  | null;

const SUBJECT_ICONS: Record<string, IconCmp> = {
  Sigma, Atom, FlaskConical, Dna, BookOpen, Scale, Globe2, Landmark, TrendingUp,
  Briefcase, Monitor, Volleyball, Church, Languages, Calculator, Leaf, Globe,
};

/** Section "11A" → grade id "11" (grades are keyed by level string). */
const gradeIdOf = (sectionId: string): string => sectionId.replace(/[A-Za-z]+$/, "");

/** zone vars overridden with a subject's identity color — clay/gem/pod re-shade for free. */
const subjVars = (color: string): React.CSSProperties =>
  ({ ["--zx" as string]: color, ["--zx-deep" as string]: `color-mix(in srgb, ${color} 70%, #000000)` }) as React.CSSProperties;

/** subject chip tint (16% fill · 32% rim) — the subject keeps its own color. */
const chipStyle = (color: string): React.CSSProperties => ({
  background: `color-mix(in srgb, ${color} 16%, transparent)`,
  color,
  borderColor: `color-mix(in srgb, ${color} 32%, transparent)`,
});

/** destructive zone override for the remove pod. */
const DANGER_VARS: React.CSSProperties = {
  ["--zx" as string]: "#b3261e",
  ["--zx-deep" as string]: "#8c1d16",
} as React.CSSProperties;

const CREATE_SWATCHES = ["#4f46e5", "#059669", "#d97706", "#2563eb", "#e0446c", "#a21d74", "#0d9488", "#27417c"];
const CREATE_ICONS: [string, IconCmp][] = [
  ["BookOpen", BookOpen], ["FlaskConical", FlaskConical], ["Calculator", Calculator],
  ["Leaf", Leaf], ["Scale", Scale], ["Globe", Globe],
];
const CREATE_CATEGORIES = ["Core", "Lab", "Elective"] as const;
type Draft = { name: string; code: string; color: string; icon: string; category: "Core" | "Lab" | "Elective"; weight: number };
const CREATE_DEFAULT: Draft = { name: "", code: "", color: "#4f46e5", icon: "BookOpen", category: "Core", weight: 1 };

const initials = (fullName: string): string =>
  fullName.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0] ?? "").join("").toUpperCase();

const clampWeight = (raw: string): number => {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return 1;
  return Math.min(5, Math.max(1, n));
};

/* ---------- 34px subject tile (icon in the subject's own color) ---------- */
function SubjectTile({ subject }: { subject: SubjectLike }) {
  const Icon = SUBJECT_ICONS[subject.icon] ?? CircleHelp;
  return (
    <span className="dx-gem dx-gem--sm" style={subjVars(subject.color)} aria-hidden>
      <Icon className="h-[17px] w-[17px]" strokeWidth={2.1} />
    </span>
  );
}

/* ---------- bottom sheet (portaled, liquid glass, zone gold) ---------- */
function Sheet({ icon: Icon, iconStyle, title, sub, onClose, children }: {
  icon: IconCmp; iconStyle?: React.CSSProperties; title: string; sub?: string;
  onClose: () => void; children: React.ReactNode;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/55" />
      <div className="dx-root dx-z--gold absolute inset-x-0 bottom-0 w-full">
        <div className="dx-glass mx-auto flex max-h-[84vh] w-full max-w-[560px] flex-col gap-3 rounded-t-[28px] p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3">
            <span className="dx-gem dx-gem--sm" style={iconStyle}>
              <Icon className="h-[17px] w-[17px]" strokeWidth={2.1} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14.5px] font-extrabold text-[color:var(--zx-ink)]">{title}</p>
              {sub ? <p className="truncate text-[11px] font-semibold text-[color:var(--dx-ink-2)]">{sub}</p> : null}
            </div>
            <button type="button" onClick={onClose} aria-label="Close sheet" className="dx-pod dx-pod--soft h-[44px] w-[44px]">
              <X className="h-[16px] w-[16px]" strokeWidth={2.4} />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ================================================================== */
export function DirectorCurriculum({ focus }: { focus?: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [grade, setGrade] = React.useState("all");
  const [sectionId, setSectionId] = React.useState<string | null>(null);
  const [sheet, setSheet] = React.useState<SheetState>(null);
  const [autoDone, setAutoDone] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [draft, setDraft] = React.useState<Draft>(CREATE_DEFAULT);
  const [hint, setHint] = React.useState<SubjectLike | null>(null);

  const sectionsQ = useQuery<SectionsData>({
    queryKey: ["admin-sections"],
    queryFn: () => api<SectionsData>("/api/admin/sections"),
    staleTime: 15_000,
  });
  const subjectsQ = useQuery<SubjectsData>({
    queryKey: ["admin-subjects"],
    queryFn: () => api<SubjectsData>("/api/admin/subjects"),
    staleTime: 15_000,
  });

  const sections = sectionsQ.data?.sections ?? [];
  const subjects = subjectsQ.data?.subjects ?? [];

  /* focus="assign" → auto-open the assign sheet for the first section's
     first unassigned subject — derived during render (no effect), retired
     the moment the user acts on any sheet. */
  const autoSection = !autoDone && sheet === null && focus === "assign" && sections.length > 0
    ? sections[0]
    : undefined;
  const effSheet: SheetState = sheet ?? (autoSection
    ? { kind: "assign", sectionId: autoSection.id, subjectId: autoSection.subjects.find((r) => !r.teacher)?.subject.id }
    : null);

  const assignOpen = effSheet?.kind === "assign";
  const teachersQ = useQuery<TeachersData>({
    queryKey: ["admin-teachers"],
    queryFn: () => api<TeachersData>("/api/admin/teachers"),
    enabled: assignOpen,
    staleTime: 15_000,
  });
  const teachers = teachersQ.data?.teachers ?? [];

  const grades = Array.from(new Set(sections.map((s) => gradeIdOf(s.id)))).sort((a, b) => Number(a) - Number(b));
  const view = grade === "all" ? sections : sections.filter((s) => gradeIdOf(s.id) === grade);
  const selected = view.find((s) => s.id === sectionId) ?? view[0] ?? null;

  const totalAssignments = sections.reduce((n, s) => n + s.subjects.length, 0);
  const unassignedTotal = sections.reduce((n, s) => n + s.subjects.filter((r) => !r.teacher).length, 0);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["admin-sections"] });
    void qc.invalidateQueries({ queryKey: ["admin-subjects"] });
    void qc.invalidateQueries({ queryKey: ["admin-teachers"] });
    void qc.invalidateQueries({ queryKey: ["director-home"] });
    void qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };

  /* ---------------- mutations ---------------- */
  const assignMut = useMutation({
    mutationFn: (v: { teacherId: string; subjectId: string; sectionId: string }) =>
      api("/api/admin/assignments", {
        method: "POST",
        body: JSON.stringify({ teacherId: v.teacherId, subjectId: v.subjectId, gradeId: gradeIdOf(v.sectionId), sectionId: v.sectionId }),
      }),
    onSuccess: (_r, v) => {
      invalidateAll();
      applySheet(null);
      if (hint?.id === v.subjectId) setHint(null);
      toast({ title: "Subject assigned", description: `${subjectLabel(v.subjectId)} · ${sectionLabel(v.sectionId)} → ${teacherLabel(v.teacherId)}` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const reassignMut = useMutation({
    mutationFn: (v: { id: string; teacherId: string }) =>
      api("/api/admin/assignments", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      invalidateAll();
      applySheet(null);
      const sec = sections.find((s) => s.subjects.some((r) => r.id === v.id));
      const row = sec?.subjects.find((r) => r.id === v.id);
      toast({ title: "Teacher changed", description: `${row?.subject.name ?? "Subject"} · ${sec?.label ?? ""} → ${teacherLabel(v.teacherId)}` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const removeMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/assignments?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: (_r, id) => {
      invalidateAll();
      const sec = sections.find((s) => s.subjects.some((r) => r.id === id));
      const row = sec?.subjects.find((r) => r.id === id);
      toast({ title: "Assignment removed", description: `${row?.subject.name ?? "Subject"} no longer runs in ${sec?.label ?? "this class"}.` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const createMut = useMutation({
    mutationFn: (v: { name: string; code?: string; color: string; icon: string; category: string; weight: number }) =>
      api<{ subject: SubjectLike }>("/api/admin/subjects", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (r) => {
      invalidateAll();
      applySheet(null);
      setHint(r.subject);
      toast({ title: "Subject created", description: `${r.subject.name} (${r.subject.code || "no code"}) joined the registry.` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const subjectLabel = (id: string): string =>
    (hint?.id === id ? hint.name : undefined)
    ?? subjects.find((s) => s.id === id)?.name
    ?? sections.flatMap((s) => s.subjects).find((r) => r.subject.id === id)?.subject.name
    ?? id;
  const sectionLabel = (id: string): string => sections.find((s) => s.id === id)?.label ?? id;
  const teacherLabel = (id: string): string => teachers.find((t) => t.id === id)?.fullName ?? id;

  /* ---------------- sheet intents ---------------- */
  function applySheet(s: SheetState) {
    setAutoDone(true);
    setSheet(s);
  }
  const openAssign = (secId: string, subjectId?: string) => { setQ(""); applySheet({ kind: "assign", sectionId: secId, subjectId }); };
  const openSubjectSheet = () => { setDraft(CREATE_DEFAULT); applySheet({ kind: "subject" }); };
  const closeSheet = () => applySheet(null);
  const pickSubject = (id: string) => {
    if (effSheet?.kind !== "assign") return;
    applySheet({ kind: "assign", sectionId: effSheet.sectionId, subjectId: id });
  };
  const pickTeacher = (id: string) => {
    if (effSheet?.kind !== "assign") return;
    applySheet({ kind: "assign", sectionId: effSheet.sectionId, subjectId: effSheet.subjectId, teacherId: id });
  };

  function confirmAssign() {
    const c = assignCtx;
    if (!c || !c.section || !c.sheet || c.sheet.kind !== "assign" || !c.sheet.subjectId || !c.sheet.teacherId) return;
    if (c.row) reassignMut.mutate({ id: c.row.id, teacherId: c.sheet.teacherId });
    else assignMut.mutate({ teacherId: c.sheet.teacherId, subjectId: c.sheet.subjectId, sectionId: c.section.id });
  }

  function submitSubject() {
    const name = draft.name.trim();
    if (!name || createMut.isPending) return;
    createMut.mutate({ name, code: draft.code.trim() || undefined, color: draft.color, icon: draft.icon, category: draft.category, weight: clampWeight(String(draft.weight)) });
  }

  /* lock body scroll while a sheet is up (DOM sync only) */
  const sheetShown = effSheet !== null;
  React.useEffect(() => {
    if (!sheetShown) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [sheetShown]);

  /* live context for the assign sheet */
  const assignCtx = effSheet?.kind === "assign" ? (() => {
    const section = sections.find((x) => x.id === effSheet.sectionId) ?? null;
    const subject = subjects.find((x) => x.id === effSheet.subjectId) ?? null;
    const row = section?.subjects.find((r) => r.subject.id === effSheet.subjectId) ?? null;
    const picked = effSheet.teacherId ? teachers.find((t) => t.id === effSheet.teacherId) ?? null : null;
    return { sheet: effSheet, section, subject: subject ?? row?.subject ?? null, row, picked };
  })() : null;
  const pickedId = assignCtx?.sheet?.kind === "assign" ? assignCtx.sheet.teacherId : undefined;
  const gradebooks = assignCtx?.picked && assignCtx.section
    ? assignCtx.picked.assignments.length + (assignCtx.row?.teacher?.id === assignCtx.picked.id ? 0 : 1)
    : 0;

  const needle = q.trim().toLowerCase();
  const filteredTeachers = teachers.filter((t) =>
    !needle || t.fullName.toLowerCase().includes(needle) || t.subjectTaught.toLowerCase().includes(needle));

  /* ---------------- render ---------------- */
  const head = { zone: "gold" as const, overline: "Director · Curriculum", title: "Curriculum Matrix", icon: BookOpen };
  if (sectionsQ.isLoading) {
    return (
      <ZoneScreen {...head}>
        <SkeletonBlock className="h-11" />
        <SkeletonBlock className="h-12" />
        <div className="dx-grid dx-grid--tiles">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonBlock key={i} className="h-24" />)}
        </div>
      </ZoneScreen>
    );
  }
  if (sectionsQ.isError) {
    return (
      <ZoneScreen {...head}>
        <ErrorState onRetry={() => void sectionsQ.refetch()} />
      </ZoneScreen>
    );
  }

  return (
    <ZoneScreen
      {...head}
      pills={sections.length > 0 ? (
        <>
          <Pill dot><span className="dx-num">{fmtNum(sections.length)}</span> classes</Pill>
          <Pill dot><span className="dx-num">{fmtNum(subjects.length)}</span> subjects</Pill>
          <Pill dot><span className="dx-num">{fmtNum(totalAssignments)}</span> assignments</Pill>
          {unassignedTotal > 0 && <Pill tone="warn" dot><span className="dx-num">{fmtNum(unassignedTotal)}</span> unassigned</Pill>}
        </>
      ) : undefined}
    >
      {/* ---------- grade rail + section chips ---------- */}
      <section aria-label="Class focus">
        <div className="dx-seg max-w-full overflow-x-auto" role="group" aria-label="Grade filter">
          <button type="button" className={cn("min-h-[44px]", grade === "all" && "dx-on")}
            onClick={() => setGrade("all")} aria-pressed={grade === "all"}>
            All
          </button>
          {grades.map((g) => (
            <button key={g} type="button" className={cn("min-h-[44px]", grade === g && "dx-on")}
              onClick={() => setGrade(g)} aria-pressed={grade === g}>
              <span className="dx-num">{g}</span>
            </button>
          ))}
        </div>
        <div className="dx-chiprail mt-2" aria-label="Sections">
          {view.map((s) => (
            <button key={s.id} type="button" onClick={() => setSectionId(s.id)}
              className={cn("dx-pill dx-press min-h-[44px] px-4!", s.id === selected?.id && "dx-pill--solid")}
              aria-pressed={s.id === selected?.id}>
              <span className="dx-num text-[12px] font-extrabold">{s.id}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="lg:grid lg:grid-cols-[1.4fr_1fr] lg:items-start lg:gap-4">
        {/* ---------- selected section matrix ---------- */}
        <section className="dx-clay p-3.5 sm:p-4 lg:col-start-1" aria-label="Subject matrix">
          {selected ? (
            <>
              <header className="flex items-center gap-2.5">
                <span className="dx-gem dx-gem--sm">
                  <BookOpen className="h-4 w-4" strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-extrabold text-[color:var(--zx-ink)]">{selected.label}</p>
                  <p className="dx-num text-[10.5px] font-bold text-[color:var(--dx-ink-2)]">{fmtNum(selected.subjects.length)} subjects</p>
                </div>
              </header>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Pill>{selected.stream}</Pill>
                <Pill>{selected.room ?? "no room"}</Pill>
                <Pill dot><span className="dx-num">{fmtNum(selected.students)}</span> students</Pill>
                <Pill className="max-w-[160px]">
                  <span className="truncate">{selected.classTeacher ? `CT · ${selected.classTeacher.fullName}` : "no class teacher"}</span>
                </Pill>
              </div>
              {selected.subjects.length === 0 ? (
                <EmptyState icon={BookOpen} title="No subjects in this class" hint="tap a registry tile to wire the first one" />
              ) : (
                <div className="dx-scroll mt-2.5">
                  {selected.subjects.map((row, i) => (
                    <React.Fragment key={row.id}>
                      {i > 0 && <div className="dx-hairline" />}
                      <div className="flex items-center gap-3 py-2.5">
                        <SubjectTile subject={row.subject} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]">
                            {row.subject.name}
                            <span className="dx-num ml-1.5 text-[10px] font-bold text-[color:var(--dx-ink-2)]">{row.subject.code}</span>
                          </p>
                          {row.teacher ? (
                            <p className="mt-0.5 flex min-w-0 items-center gap-1 truncate text-[11px] font-bold text-[color:var(--zx-ink)]">
                              <UserRound className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                              <span className="truncate">{row.teacher.fullName}</span>
                            </p>
                          ) : (
                            <Pill tone="warn" dot className="mt-1">unassigned</Pill>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <Pod soft label="Teacher" icon={UserRound} onClick={() => openAssign(selected.id, row.subject.id)} className="min-h-[44px] px-3!" />
                          <span style={DANGER_VARS} className="inline-flex">
                            <Pod soft label="Remove" icon={Trash2} title="Remove this assignment" state={removeMut.isPending && removeMut.variables === row.id ? "saving" : "idle"}
                              onClick={() => removeMut.mutate(row.id)} className="min-h-[44px] px-3!" />
                          </span>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </>
          ) : (
            <EmptyState icon={BookOpen} title="No classes in this grade" hint="switch back to All to see every section" />
          )}
        </section>

        {/* ---------- add subject (feature tile) ---------- */}
        <section className="lg:col-start-1" aria-label="Add subject">
          <div className="dx-clay dx-clay--asym dx-sheen flex items-center gap-3 p-3.5 sm:p-4">
            <span className="dx-gem">
              <BookPlus className="h-[20px] w-[20px]" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Add subject</p>
              <p className="text-[11px] font-semibold text-[color:var(--dx-ink-2)]">custom curriculum · registry</p>
            </div>
            <Pod soft label="New" icon={Plus} onClick={openSubjectSheet} className="min-h-[44px] px-3!" />
          </div>
          {hint && selected && (
            <button type="button" onClick={() => openAssign(selected.id, hint.id)}
              className="dx-pill dx-pill--ok dx-press mt-2 min-h-[44px] px-4!">
              <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
              <span className="truncate">Now assign it to a section</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          )}
        </section>

        {/* ---------- subject registry rail ---------- */}
        <section className="dx-clay p-3.5 sm:p-4 lg:col-start-2 lg:row-span-2" aria-label="Subject registry">
          <header className="flex items-center gap-2.5">
            <span className="dx-gem dx-gem--sm">
              <Layers className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Subject registry</p>
              <p className="dx-num text-[10.5px] font-bold text-[color:var(--dx-ink-2)]">{fmtNum(subjects.length)} subjects · school-wide</p>
            </div>
          </header>
          {subjectsQ.isLoading ? (
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <SkeletonBlock key={i} className="h-[76px]" />)}
            </div>
          ) : subjectsQ.isError ? (
            <div className="mt-2.5"><ErrorState onRetry={() => void subjectsQ.refetch()} /></div>
          ) : subjects.length === 0 ? (
            <EmptyState icon={Layers} title="Registry empty" hint="create the first custom subject">
              <Pod soft label="New subject" icon={Plus} onClick={openSubjectSheet} className="min-h-[44px] px-3!" />
            </EmptyState>
          ) : (
            <div className="dx-scroll mt-2.5">
              <div className="dx-grid grid-cols-2 gap-2.5! sm:grid-cols-3 lg:grid-cols-2">
                {subjects.map((s) => (
                  <button key={s.id} type="button" onClick={() => selected && openAssign(selected.id, s.id)}
                    aria-label={`${s.name} — assign to ${selected?.label ?? "a section"}`}
                    className="dx-clay dx-clay--sq dx-press flex min-h-[76px] flex-col items-start justify-center gap-1 p-2.5 text-left"
                    style={subjVars(s.color)}>
                    <span className="flex w-full items-center gap-2">
                      <span className="grid h-[26px] min-w-[36px] shrink-0 place-items-center rounded-[9px] px-1.5 text-[10.5px] font-extrabold uppercase text-white"
                        style={{ background: s.color }}>
                        {s.code}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[12px] font-extrabold text-[color:var(--zx-ink)]">{s.name}</span>
                    </span>
                    <span className="flex w-full items-center justify-between gap-1">
                      <span className="dx-num text-[10px] font-bold text-[color:var(--dx-ink-2)]">×{fmtNum(s.classes)} classes</span>
                      {s.classes === 0 && <Pill tone="warn">not taught</Pill>}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ---------- assign sheet (subject step → teacher step) ---------- */}
      {assignCtx?.section && assignCtx.sheet?.kind === "assign" && (
        <Sheet
          icon={assignCtx.subject ? SUBJECT_ICONS[assignCtx.subject.icon] ?? CircleHelp : UserRound}
          iconStyle={assignCtx.subject ? subjVars(assignCtx.subject.color) : undefined}
          title={assignCtx.sheet.subjectId ? "Assign teacher" : "Pick subject"}
          sub={`${assignCtx.section.label}${assignCtx.subject ? ` · ${assignCtx.subject.name}` : ""}`}
          onClose={closeSheet}
        >
          {!assignCtx.sheet.subjectId ? (
            <>
              <p className="dx-overline">Pick subject · {assignCtx.section.label}</p>
              {assignCtx.section.subjects.length === 0 ? (
                <EmptyState icon={BookOpen} title="No subjects here yet" hint="add one, then wire a teacher" />
              ) : (
                <div className="dx-scroll">
                  {assignCtx.section.subjects.map((r, i) => (
                    <React.Fragment key={r.id}>
                      {i > 0 && <div className="dx-hairline" />}
                      <button type="button" onClick={() => pickSubject(r.subject.id)}
                        className="dx-press flex min-h-[56px] w-full items-center gap-3 py-1 text-left">
                        <SubjectTile subject={r.subject} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]">{r.subject.name}</span>
                          <span className="mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                            style={chipStyle(r.subject.color)}>
                            {r.subject.code}
                          </span>
                        </span>
                        {r.teacher ? (
                          <Pill className="max-w-[120px]"><span className="truncate">{r.teacher.fullName}</span></Pill>
                        ) : (
                          <Pill tone="warn" dot>unassigned</Pill>
                        )}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {assignCtx.subject && (
                  <span className="dx-pill max-w-[180px]" style={chipStyle(assignCtx.subject.color)}>
                    <span className="truncate">{assignCtx.subject.name}</span>
                  </span>
                )}
                <Pill>{assignCtx.section.label}</Pill>
                {assignCtx.row?.teacher ? (
                  <Pill className="max-w-[150px]">
                    <span className="truncate">now · {assignCtx.row.teacher.fullName}</span>
                  </Pill>
                ) : assignCtx.row ? (
                  <Pill tone="warn" dot>unassigned</Pill>
                ) : (
                  <Pill tone="ok" dot>new for this class</Pill>
                )}
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--dx-ink-2)]"
                  strokeWidth={2.2} aria-hidden />
                <input className="dx-input pl-9!" type="search" value={q}
                  onChange={(e) => setQ(e.target.value)} placeholder="Search teachers" aria-label="Search teachers" />
              </div>
              {teachersQ.isLoading ? (
                <div className="space-y-1.5">
                  {Array.from({ length: 5 }).map((_, i) => <SkeletonBlock key={i} className="h-[56px]" />)}
                </div>
              ) : teachersQ.isError ? (
                <ErrorState onRetry={() => void teachersQ.refetch()} />
              ) : (
                <div className="dx-scroll space-y-1">
                  {filteredTeachers.map((t) => (
                    <button key={t.id} type="button" onClick={() => pickTeacher(t.id)}
                      className="dx-press flex min-h-[56px] w-full items-center gap-2.5 rounded-2xl px-2 py-1.5 text-left"
                      style={t.id === pickedId ? { background: "color-mix(in srgb, var(--zx) 12%, transparent)" } : undefined}>
                      <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full text-[12px] font-extrabold text-white"
                        style={{ background: t.avatarColor ?? "var(--zx)" }} aria-hidden>
                        {initials(t.fullName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]">{t.fullName}</span>
                        <span className="block truncate text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">{t.title} · teaches {t.subjectTaught}</span>
                      </span>
                      {t.id === pickedId ? <Pill tone="ok" dot>picked</Pill>
                        : <Pill><span className="dx-num">{fmtNum(t.assignments.length)}</span> classes</Pill>}
                    </button>
                  ))}
                  {filteredTeachers.length === 0 && (
                    <EmptyState icon={UserRound} title="No teachers match" hint="try another name" />
                  )}
                </div>
              )}
              {/* IMPACT PREVIEW BADGE — live, computed client-side */}
              {assignCtx.picked && (
                <div className="space-y-2">
                  <Pill tone="solid" className="w-full justify-center">
                    <span className="truncate">
                      affects <span className="dx-num">{fmtNum(assignCtx.section.students)}</span> students ·{" "}
                      <span className="dx-num">{fmtNum(gradebooks)}</span> teacher gradebooks
                    </span>
                  </Pill>
                  <Pod
                    label={assignCtx.row ? "Save teacher" : "Assign teacher"}
                    icon={Check}
                    state={assignMut.isPending || reassignMut.isPending ? "saving" : "idle"}
                    onClick={confirmAssign}
                    className="min-h-[44px] w-full"
                  />
                </div>
              )}
            </>
          )}
        </Sheet>
      )}

      {/* ---------- new subject sheet ---------- */}
      {effSheet?.kind === "subject" && (
        <Sheet icon={BookPlus} title="New subject" sub="custom curriculum entry" onClose={closeSheet}>
          <div className="grid grid-cols-[1.7fr_1fr] gap-2">
            <label className="min-w-0">
              <span className="dx-overline mb-1 block">Name</span>
              <input className="dx-input" value={draft.name} maxLength={40} placeholder="Subject name"
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            </label>
            <label className="min-w-0">
              <span className="dx-overline mb-1 block">Code · opt.</span>
              <input className="dx-input dx-num uppercase" value={draft.code} maxLength={6} placeholder="MAT"
                onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") }))} />
            </label>
          </div>
          <div>
            <span className="dx-overline mb-1.5 block">Colour</span>
            <div className="flex gap-1.5">
              {CREATE_SWATCHES.map((c) => (
                <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={draft.color === c}
                  onClick={() => setDraft((d) => ({ ...d, color: c }))}
                  className="dx-press grid h-[34px] w-[34px] place-items-center rounded-full"
                  style={{ background: c, boxShadow: draft.color === c ? `0 0 0 2px var(--dx-canvas), 0 0 0 4px ${c}` : undefined }}>
                  {draft.color === c && <Check className="h-4 w-4 text-white" strokeWidth={2.6} />}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="dx-overline mb-1.5 block">Icon</span>
            <div className="dx-seg max-w-full overflow-x-auto" role="group" aria-label="Icon">
              {CREATE_ICONS.map(([name, Ico]) => (
                <button key={name} type="button" aria-label={name} aria-pressed={draft.icon === name}
                  onClick={() => setDraft((d) => ({ ...d, icon: name }))}
                  className={cn("min-h-[44px] px-2.5!", draft.icon === name && "dx-on")}>
                  <Ico className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <span className="dx-overline mb-1.5 block">Category</span>
              <div className="dx-seg max-w-full overflow-x-auto" role="group" aria-label="Category">
                {CREATE_CATEGORIES.map((c) => (
                  <button key={c} type="button" aria-pressed={draft.category === c}
                    onClick={() => setDraft((d) => ({ ...d, category: c }))}
                    className={cn("min-h-[44px]", draft.category === c && "dx-on")}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <label className="w-[86px] shrink-0">
              <span className="dx-overline mb-1 block">Weight</span>
              <input type="number" min={1} max={5} className="dx-input dx-num" value={draft.weight}
                onChange={(e) => setDraft((d) => ({ ...d, weight: clampWeight(e.target.value) }))} />
            </label>
          </div>
          <Pod label="Create subject" icon={Plus} onClick={submitSubject} disabled={!draft.name.trim()}
            state={createMut.isPending ? "saving" : "idle"} className="min-h-[44px] w-full" />
        </Sheet>
      )}
    </ZoneScreen>
  );
}
