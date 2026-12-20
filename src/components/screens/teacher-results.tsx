"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle, ArrowLeft, BookOpenCheck, ChartColumn, Check, ChevronRight, ClipboardCheck, ClipboardPaste,
  FlaskConical, GraduationCap, Loader2, Lock, Megaphone, Microscope, PenSquare, Plus, SlidersHorizontal, Stamp,
  Trash2, Upload, UserX, Users, X, Zap,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import {
  EmptyState, ErrorState, SkeletonBlock, SubjectIcon, titleCaseName,
} from "@/components/school/atoms";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToastAction } from "@/components/ui/toast";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ---------- exact API payload shapes (verified against routes) ---------- */
type Subject = { id: string; name: string; color: string; icon: string };
type AssessmentSummary = {
  id: string; name: string; type: string; maxScore: number; date: string; status: string;
  publishedAt: string | null; subject: Subject; sectionLabel: string; sectionId: string;
  completed: number; roster: number;
};
type AssignmentOption = { id: string; subject: Subject; sectionLabel: string; sectionId: string };
type AssessmentsData = { assessments: AssessmentSummary[]; assignments: AssignmentOption[] };
type SectionResultsData = {
  section: { id: string; label: string; room: string | null; studentCount: number } | null;
  termId: string;
  subjects: {
    assignmentId: string;
    subject: { id: string; name: string; code: string; color: string; icon: string };
    teacher: string | null;
    classAverage: number | null;
    finished: boolean;
    finishedAt: string | null;
    finishedBy: string | null;
  }[];
  students: { id: string; fullName: string; rollNumber: number; scores: (number | null)[]; average: number | null }[];
};
type AssessmentDetail = {
  assessment: {
    id: string; name: string; type: string; maxScore: number; date: string; status: string;
    subject: Subject; sectionLabel: string; teacher: { fullName: string } | null;
  };
  students: { studentId: string; rollNumber: number; fullName: string; score: number | null; originalScore: number | null; comment: string | null }[];
};

const ASSESSMENT_TYPES = ["TEST", "QUIZ", "ASSIGNMENT", "MIDTERM", "FINAL", "PRACTICAL", "PROJECT"] as const;
type StatusFilter = "ALL" | "DRAFT" | "REVIEW" | "PUBLISHED";
const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "DRAFT", label: "Draft" },
  { key: "REVIEW", label: "Review" },
  { key: "PUBLISHED", label: "Published" },
];

/* ---------- the ledger inks ---------- */
const INK_LIME = "var(--ink-lime)";
const INK_AMBER = "var(--ink-amber)";
const INK_ROSE = "var(--ink-rose)";

/** status → dot + badge colors (REVIEW amber, PUBLISHED lime) */
const STATUS_STYLE: Record<string, { dot: string; bg: string; fg: string; label: string }> = {
  DRAFT: { dot: "#a8a29e", bg: "color-mix(in srgb, var(--muted-foreground) 13%, transparent)", fg: "var(--muted-foreground)", label: "Draft" },
  REVIEW: { dot: INK_AMBER, bg: "var(--warning-soft)", fg: INK_AMBER, label: "In review" },
  PUBLISHED: { dot: INK_LIME, bg: "color-mix(in srgb, var(--success) 15%, transparent)", fg: INK_LIME, label: "Published" },
};

/** per-cell heat ink: share of maximum → lime / amber / rose */
function heatInk(score: number, maxScore: number): string {
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (pct >= 80) return INK_LIME;
  if (pct >= 60) return INK_AMBER;
  return INK_ROSE;
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ---------- session-local caches shared across entry views ----------
   (term-completion toggles survive in-app navigation) */
const termDone = new Map<string, { finished: boolean; completedAt: string | null }>();

function gemVars(color: string): React.CSSProperties {
  return {
    "--acc": color,
    "--acc-2": color,
    "--acc-deep": color,
    "--acc-soft": `color-mix(in srgb, ${color} 12%, transparent)`,
  } as React.CSSProperties;
}

type ScoreState = { value: number | null; empty: boolean; invalid: boolean; reason: string | null };
function scoreState(raw: string | undefined, maxScore: number): ScoreState {
  const t = (raw ?? "").trim();
  if (t === "") return { value: null, empty: true, invalid: false, reason: null };
  const n = Number(t);
  if (!Number.isFinite(n)) return { value: null, empty: false, invalid: true, reason: "Not a number" };
  if (n > maxScore) return { value: null, empty: false, invalid: true, reason: `Above maximum (${maxScore})` };
  if (n < 0) return { value: null, empty: false, invalid: true, reason: "Below zero" };
  return { value: n, empty: false, invalid: false, reason: null };
}

/* ---------- lightweight bottom sheet (op-sheet) ---------- */
function BottomSheet({ onClose, label, children }: { onClose: () => void; label: string; children: React.ReactNode }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  /* PORTAL — the shell's animated <main> keeps a transform after the screen-enter
     animation, making it the containing block for fixed children: in-tree sheets
     hang ~33px below the viewport and clip their last rows. Rendering into
     document.body restores true viewport anchoring (see worklog 4-c). */
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <motion.div
        className="absolute inset-0"
        style={{ background: "color-mix(in srgb, #0f1214 45%, transparent)" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="op-sheet relative z-10 mx-auto w-full max-w-xl"
        initial={{ y: 140 }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
      >
        {children}
      </motion.div>
    </div>,
    document.body,
  );
}

/* ============================================================
   ROOT — routes between quick picker, list view and entry view
   ============================================================ */
export function TeacherResults({ readOnly = false, quick = false }: { readOnly?: boolean; quick?: boolean }) {
  const assessmentId = useNav((s) => (s.params.assessmentId != null ? String(s.params.assessmentId) : null));
  const hub = useNav((s) => (s.params.hub != null ? String(s.params.hub) : null));
  if (assessmentId) return <EntryView key={assessmentId} id={assessmentId} readOnly={readOnly} quick={quick} />;
  if (hub && !readOnly) return <AssessmentHub key={hub} assignmentId={hub} />;
  if (quick && !readOnly) return <QuickPicker />;
  return <ListView />;
}

/* ============================================================
   QUICK PICKER — marks in 3 taps (class → checklist → publish)
   ============================================================ */
function QuickPicker() {
  const nav = useNav();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pickedSection, setPickedSection] = useState<string | null>(null);
  const { data, isLoading, error, refetch } = useQuery<AssessmentsData>({
    queryKey: ["teacher-assessments"],
    queryFn: () => api<AssessmentsData>("/api/teacher/assessments"),
  });

  /* assessments that belong to one class+subject */
  function priorFor(assignment: AssignmentOption): AssessmentSummary[] {
    return (data?.assessments ?? []).filter(
      (a) => a.sectionId === assignment.sectionId && a.subject.id === assignment.subject.id,
    );
  }

  /* marks-overhaul: tapping a class now opens its Assessment Hub —
     every prior assessment of that class lives on the hub board, and
     new tests are created from there (never a silent auto-create) */
  function openAssignment(assignment: AssignmentOption) {
    nav.navigate("teacher-results", { quick: 1, hub: assignment.id, section: assignment.sectionId });
  }

  const rosterBySection = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of data?.assessments ?? []) if (!m.has(a.sectionId)) m.set(a.sectionId, a.roster);
    return m;
  }, [data]);

  /* one tile per Grade+Section — a subject step only appears when this
     teacher teaches more than one subject in that section (auto-skip otherwise) */
  const sections = useMemo(() => {
    const map = new Map<string, { sectionId: string; sectionLabel: string; subjects: AssignmentOption[] }>();
    for (const a of data?.assignments ?? []) {
      const s = map.get(a.sectionId) ?? { sectionId: a.sectionId, sectionLabel: a.sectionLabel, subjects: [] };
      s.subjects.push(a);
      map.set(a.sectionId, s);
    }
    return [...map.values()];
  }, [data]);

  if (isLoading) return <ListSkeleton />;
  if (error) return <div className="op-acc-violet mx-auto w-full max-w-xl p-6"><ErrorState message={error.message} onRetry={refetch} /></div>;

  const unpublished = (data?.assessments ?? []).filter((a) => a.status !== "PUBLISHED");
  const picked = pickedSection ? sections.find((s) => s.sectionId === pickedSection) ?? null : null;

  return (
    <div className="op-acc-violet relative mx-auto w-full max-w-xl px-4 pb-6 pt-7">
      {/* ============ masthead ============ */}
      <header className="op-rise relative overflow-hidden px-1 pb-5">
        <div className="op-rail relative">
          <div className="min-w-0">
            <p className="op-rail-sub">Marks</p>
            <h1 className="font-bricolage mt-1 text-[clamp(1.9rem,7.4vw,2.5rem)] font-extrabold leading-[1.02]">
              {picked ? "Pick subject" : "Pick class"}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => (picked ? setPickedSection(null) : nav.navigate("home"))}
              className="op-chip-ghost op-chip grid place-items-center"
              style={{ width: 36, height: 36, padding: 0 }}
              aria-label={picked ? "Back to classes" : "Back to home"}
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
            <button
              onClick={() => setSheetOpen(true)}
              className="op-chip-ghost op-chip grid place-items-center"
              style={{ width: 36, height: 36, padding: 0 }}
              aria-label="Assessment options"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </div>
        </div>
        {picked && (
          <p className="op-num mt-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {picked.sectionLabel}
          </p>
        )}
      </header>

      {/* ============ the large class tiles ============ */}
      {sections.length === 0 ? (
        <div className="op-card op-rise-2 p-2">
          <EmptyState icon={Users} title="No classes assigned" hint="You have no classes to mark yet." />
        </div>
      ) : picked ? (
        /* ---- subject step (only when a section has several subjects) ---- */
        <ul className="space-y-3">
          {picked.subjects.map((a, idx) => {
            const roster = rosterBySection.get(a.sectionId);
            const priors = priorFor(a);
            return (
              <motion.li
                key={a.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.3), type: "spring", stiffness: 340, damping: 28 }}
              >
                <button
                  onClick={() => openAssignment(a)}
                  className="op-bevel op-press-flat flex w-full items-center gap-4 p-5 text-left"
                  aria-label={`Add marks for ${a.sectionLabel} ${a.subject.name}`}
                >
                  <span className="op-gem shrink-0" style={gemVars(a.subject.color)}>
                    <SubjectIcon icon={a.subject.icon} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bricolage truncate text-[17px] font-extrabold leading-tight">{a.subject.name}</p>
                    <p className="op-num mt-0.5 truncate text-[10px] font-bold text-muted-foreground">
                      {a.sectionLabel.replace("Grade ", "")} · {priors.length} assessment{priors.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {roster != null ? (
                      <>
                        <p className="op-num text-[24px] font-extrabold leading-none">{roster}</p>
                        <p className="op-num mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">students</p>
                      </>
                    ) : (
                      <p className="op-num text-[12px] text-muted-foreground">—</p>
                    )}
                  </div>
                </button>
              </motion.li>
            );
          })}
        </ul>
      ) : (
        /* ---- section tiles — roster in one tap when the subject is unique ---- */
        <ul className="space-y-3">
          {sections.map((s, idx) => {
            const roster = rosterBySection.get(s.sectionId);
            const only = s.subjects.length === 1 ? s.subjects[0] : null;
            const priors = only ? priorFor(only) : [];
            const multi = s.subjects.length > 1;
            return (
              <motion.li
                key={s.sectionId}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.3), type: "spring", stiffness: 340, damping: 28 }}
              >
                <button
                  onClick={() => (only ? openAssignment(only) : setPickedSection(s.sectionId))}
                  className="op-bevel op-press-flat flex w-full items-center gap-4 p-5 text-left"
                  aria-label={
                    multi
                      ? `Pick a subject in ${s.sectionLabel}`
                      : `Add marks for ${s.sectionLabel} ${only?.subject.name}`
                  }
                >
                  <span className="op-gem shrink-0" style={gemVars(s.subjects[0].subject.color)}>
                    <SubjectIcon icon={s.subjects[0].subject.icon} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bricolage truncate text-[17px] font-extrabold leading-tight">
                      {s.sectionLabel.replace("Grade ", "")}
                    </p>
                    <p className="truncate text-[12.5px] font-semibold text-muted-foreground">
                      {multi ? `${s.subjects[0].subject.name} +${s.subjects.length - 1}` : only?.subject.name}
                    </p>
                    {only && (
                      <p className="op-num mt-0.5 truncate text-[10px] font-bold text-muted-foreground">
                        {priors.length} assessment{priors.length === 1 ? "" : "s"}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    {roster != null ? (
                      <>
                        <p className="op-num text-[24px] font-extrabold leading-none">{roster}</p>
                        <p className="op-num mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">students</p>
                      </>
                    ) : (
                      <p className="op-num text-[12px] text-muted-foreground">—</p>
                    )}
                  </div>
                  {multi ? (
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={2.4} aria-hidden />
                  ) : null}
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}

      {/* ============ power-user options sheet ============ */}
      {sheetOpen && (
        <BottomSheet onClose={() => setSheetOpen(false)} label="Assessment options">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bricolage text-[16px] font-bold">Assessment options</p>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="op-chip-ghost op-chip grid place-items-center"
                style={{ width: 32, height: 32, padding: 0 }}
                aria-label="Close options"
              >
                <X className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
            <p className="mt-2 text-[11.5px] text-muted-foreground">
              Pick a class to see its assessment board — every test, quiz and
              assignment for that class in one scrollable list.
            </p>

            {unpublished.length > 0 && (
              <>
                <p className="op-rail-sub mt-5">Open assessments</p>
                <ul className="mt-2 space-y-2">
                  {unpublished.slice(0, 6).map((a) => (
                    <li key={a.id}>
                      <button
                        onClick={() => nav.navigate("teacher-results", { assessmentId: a.id, quick: 1 })}
                        className="op-press flex w-full items-center gap-3 rounded-2xl border p-3 text-left"
                        style={{ borderColor: "var(--op-edge)" }}
                      >
                        <span className="op-gem-sm shrink-0" style={gemVars(a.subject.color)}>
                          <SubjectIcon icon={a.subject.icon} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-bold">{a.name}</p>
                          <p className="op-num mt-0.5 truncate text-[10px] text-muted-foreground">
                            {a.sectionLabel} · {a.completed}/{a.roster} · max {a.maxScore}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={2.4} />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

/* ============================================================
   LIST VIEW — the violet ledger of medallion rows (default)
   ============================================================ */
function ListView() {
  const nav = useNav();
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [newOpen, setNewOpen] = useState(false);
  const [newSeq, setNewSeq] = useState(0); // remounts the dialog form → fresh fields each open
  function openNew() {
    setNewSeq((s) => s + 1);
    setNewOpen(true);
  }
  const { data, isLoading, error, refetch } = useQuery<AssessmentsData>({
    queryKey: ["teacher-assessments"],
    queryFn: () => api<AssessmentsData>("/api/teacher/assessments"),
  });

  if (isLoading) return <ListSkeleton />;
  if (error) return <div className="op-acc-violet mx-auto w-full max-w-xl p-6"><ErrorState message={error.message} onRetry={refetch} /></div>;

  const all = data?.assessments ?? [];
  const canNew = !!data && data.assignments.length > 0;
  const counts: Record<StatusFilter, number> = {
    ALL: all.length,
    DRAFT: all.filter((a) => a.status === "DRAFT").length,
    REVIEW: all.filter((a) => a.status === "REVIEW").length,
    PUBLISHED: all.filter((a) => a.status === "PUBLISHED").length,
  };
  const visible = filter === "ALL" ? all : all.filter((a) => a.status === filter);

  return (
    <div className="op-acc-violet relative mx-auto w-full max-w-xl px-4 pb-6 pt-7">
      {/* ============ masthead ============ */}
      <header className="op-rise relative overflow-hidden px-1 pb-5">
        <div className="op-rail relative">
          <div className="min-w-0">
            <p className="op-rail-sub">Marks</p>
            <h1 className="font-bricolage mt-1 text-[clamp(1.9rem,7.4vw,2.5rem)] font-extrabold leading-[1.02]">
              Results{" "}
              <span className="op-num op-text-grad ml-1 align-middle text-[1.7rem]">{all.length}</span>
            </h1>
          </div>
          {canNew && (
            <button
              onClick={openNew}
              className="op-chip-ghost op-chip grid place-items-center"
              style={{ width: 40, height: 40, padding: 0 }}
              aria-label="New assessment"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
            </button>
          )}
        </div>
      </header>

      {/* ============ filter rail — violet chip pills ============ */}
      {all.length > 0 && (
        <div className="op-rise-1 -mx-1 overflow-x-auto scroll-x-hidden" role="tablist" aria-label="Filter assessments">
          <div className="flex w-max gap-2 px-1 pb-1">
            {FILTERS.map((f) => {
              const on = filter === f.key;
              return (
                <button
                  key={f.key}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setFilter(f.key)}
                  className={cn("op-chip op-press whitespace-nowrap", on ? "op-chip-on" : "op-chip-ghost")}
                >
                  {f.label}
                  <span className={cn("op-num text-[10px]", on ? "text-white/80" : "text-muted-foreground")}>
                    {counts[f.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ============ the medallion rows ============ */}
      {all.length === 0 ? (
        <div className="op-card op-rise-2 p-2">
          <EmptyState
            icon={PenSquare}
            title="No assessments yet"
            hint="Create one, add marks, publish."
            action={canNew ? (
              <button onClick={openNew} className="op-btn h-11 px-5 text-[13px]">
                <Plus className="h-4 w-4" strokeWidth={2.5} /> New assessment
              </button>
            ) : undefined}
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="op-card op-rise-2 p-2">
          <EmptyState icon={Check} title={`No ${FILTERS.find((f) => f.key === filter)?.label.toLowerCase()} assessments`} hint="Try another filter." />
        </div>
      ) : (
        <ul className="space-y-3.5">
          {visible.map((a, idx) => {
            const pctDone = a.roster > 0 ? Math.round((a.completed / a.roster) * 100) : 0;
            const published = a.status === "PUBLISHED";
            const ss = STATUS_STYLE[a.status] ?? STATUS_STYLE.DRAFT;
            return (
              <motion.li
                key={a.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.3), type: "spring", stiffness: 340, damping: 28 }}
              >
                <button
                  onClick={() => nav.navigate("teacher-results", { assessmentId: a.id })}
                  className="op-bevel op-press-flat flex w-full items-center gap-3.5 p-4 text-left"
                  aria-label={`Open ${a.name} for ${a.sectionLabel}`}
                >
                  {/* the medallion — 3D gem + status dot */}
                  <span className="relative shrink-0">
                    <span className="op-gem" style={gemVars(a.subject.color)}>
                      <SubjectIcon icon={a.subject.icon} className="h-[18px] w-[18px]" />
                    </span>
                    <span
                      className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[3px] bg-card"
                      style={{ borderColor: ss.dot }}
                      aria-hidden
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-bricolage truncate text-[14.5px] font-bold">{a.name}</p>
                      <span
                        className="op-num shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em]"
                        style={{ background: `color-mix(in srgb, ${a.subject.color} 10%, transparent)`, color: a.subject.color }}
                      >
                        {a.type}
                      </span>
                    </div>
                    <p className="op-num mt-0.5 truncate text-[10px] text-muted-foreground">
                      {a.sectionLabel.replace("Grade ", "")} · {new Date(a.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · max {a.maxScore}
                    </p>
                    {/* the slider rail */}
                    <div className="mt-2 flex items-center gap-2.5">
                      <div className="h-[5px] flex-1 overflow-hidden rounded-full" style={{ background: "var(--op-edge)" }} aria-hidden>
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pctDone}%`,
                            background: published ? "var(--success)" : "var(--acc)",
                          }}
                        />
                      </div>
                      <span className="op-num shrink-0 text-[11px] font-bold">
                        <span style={{ color: published ? INK_LIME : "var(--foreground)" }}>{a.completed}</span>
                        <span className="text-muted-foreground">/{a.roster}</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wide"
                      style={{ background: ss.bg, color: ss.fg }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: ss.dot }} />
                      {ss.label}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" strokeWidth={2.4} />
                  </div>
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}

      <NewAssessmentDialog
        key={newSeq}
        open={newOpen}
        onOpenChange={setNewOpen}
        assignments={data?.assignments ?? []}
        onCreated={(id) => nav.navigate("teacher-results", { assessmentId: id })}
      />
    </div>
  );
}

/* ============================================================
   NEW ASSESSMENT DIALOG — opaline accents on porcelain (power users)
   ============================================================ */
function NewAssessmentDialog({
  open, onOpenChange, assignments, onCreated,
}: {
  open: boolean; onOpenChange: (o: boolean) => void;
  assignments: AssignmentOption[]; onCreated: (id: string) => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [assignmentId, setAssignmentId] = useState(assignments[0]?.id ?? "");
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("TEST");
  const [maxScore, setMaxScore] = useState("20");
  const [date, setDate] = useState(todayISO());
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () =>
      api<{ assessment: { id: string; name: string } }>("/api/teacher/assessments", {
        method: "POST",
        body: JSON.stringify({ assignmentId, name: name.trim(), type, maxScore: Number(maxScore), date }),
      }),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["teacher-assessments"] });
      toast({ title: `${d.assessment.name} created`, description: "The entry grid is ready — add the scores next." });
      onOpenChange(false);
      onCreated(d.assessment.id);
    },
    onError: (e: Error) => setFormError(e.message),
  });

  function submit() {
    if (!assignmentId) return setFormError("Choose the class this assessment belongs to.");
    if (!name.trim()) return setFormError("Give the assessment a name (e.g. Test 2).");
    const max = Number(maxScore);
    if (!Number.isFinite(max) || max <= 0 || max > 500) return setFormError("Maximum score must be between 1 and 500.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setFormError("Pick a valid date.");
    setFormError(null);
    createMutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="op-acc-violet sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-bricolage tracking-[-0.01em]">New assessment</DialogTitle>
          <DialogDescription>Created as a draft — marks go in on the next screen.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="asg-select" className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Class
            </Label>
            <Select value={assignmentId} onValueChange={setAssignmentId}>
              <SelectTrigger id="asg-select" className="w-full">
                <SelectValue placeholder="Choose class" />
              </SelectTrigger>
              <SelectContent>
                {assignments.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.sectionLabel} — {a.subject.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="asg-name">Name</Label>
            <Input id="asg-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Test 2" maxLength={60} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="asg-type">Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="asg-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSESSMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="asg-max">Maximum score</Label>
              <Input id="asg-max" type="number" inputMode="numeric" min={1} max={500} value={maxScore} onChange={(e) => setMaxScore(e.target.value)} className="op-num" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="asg-date">Date</Label>
            <Input id="asg-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          {formError && (
            <p className="flex items-start gap-2 text-[13px] font-semibold" style={{ color: "var(--danger)" }}>
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} /> {formError}
            </p>
          )}
        </div>
        <DialogFooter>
          <button type="button" onClick={() => onOpenChange(false)} className="op-chip-ghost op-chip h-10 px-4 text-[13px] font-bold">Cancel</button>
          <button
            type="button"
            onClick={submit}
            disabled={createMutation.isPending}
            className="op-btn h-10 px-5 text-[13px] disabled:opacity-50 disabled:pointer-events-none"
          >
            {createMutation.isPending ? "Creating…" : "Create assessment"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================
   MARKS OVERHAUL — types, helpers and the unified grading
   workspace (create & edit in one tactile clay/glass canvas)
   ============================================================ */
type HubAssessment = {
  id: string; name: string; type: string; maxScore: number; date: string; status: string;
  publishedAt: string | null; updatedAt: string; version: number;
  subject: Subject | null; graded: number; roster: number;
};
type HubData = {
  roster: number; sectionLabel: string;
  subjects: { id: string; subject: Subject }[];
  assessments: HubAssessment[];
};
type MarksDetail = {
  assessment: {
    id: string; name: string; type: string; maxScore: number; date: string; status: string;
    publishedAt: string | null; updatedAt: string; version: number;
    subject: Subject; sectionLabel: string; sectionId: string; teacher: { fullName: string } | null;
  };
  students: { studentId: string; rollNumber: number; fullName: string; score: number | null; originalScore: number | null }[];
};
type PublishResult = {
  published: boolean; resubmitted: boolean; version: number;
  graded: number; roster: number; capped: number; average: number | null;
};

const HUB_TYPES: { key: string; label: string }[] = [
  { key: "QUIZ", label: "Quiz" },
  { key: "TEST", label: "Test" },
  { key: "ASSIGNMENT", label: "Assignment" },
  { key: "EXAM", label: "Exam" },
];
const MORE_TYPES = ["MIDTERM", "FINAL", "PRACTICAL", "PROJECT"];
const MAX_CHIPS = [10, 20, 25, 30, 50, 100];

/** live %/letter preview ink — A lime, B amber, C/D rose */
function gradePreview(score: number, max: number): { pct: number; letter: string; tone: string } {
  const pct = max > 0 ? Math.round((score / max) * 100) : 0;
  if (pct >= 80) return { pct, letter: "A", tone: INK_LIME };
  if (pct >= 60) return { pct, letter: "B", tone: INK_AMBER };
  if (pct >= 40) return { pct, letter: "C", tone: INK_ROSE };
  return { pct, letter: "D", tone: INK_ROSE };
}

/** the status tag for hub cards + workspace chips */
function mkTag(status: string, version: number): { cls: string; label: string } {
  if (status === "PUBLISHED") {
    return version > 1 ? { cls: "mk-tag mk-tag-edit", label: `Updated · v${version}` } : { cls: "mk-tag mk-tag-pub", label: "Published" };
  }
  if (status === "REVIEW") return { cls: "mk-tag mk-tag-draft", label: "In review" };
  return { cls: "mk-tag mk-tag-draft", label: "Draft" };
}

function EntryView({ id, readOnly = false, quick = false }: { id: string; readOnly?: boolean; quick?: boolean }) {
  const nav = useNav();
  const qc = useQueryClient();
  const { toast } = useToast();
  const hubAssignmentId = useNav((s) => (s.params.hub != null ? String(s.params.hub) : null));
  const hubSectionId = useNav((s) => (s.params.section != null ? String(s.params.section) : null));

  const { data, isLoading, error, refetch } = useQuery<MarksDetail>({
    queryKey: ["assessment-marks", id],
    queryFn: () => api<MarksDetail>(`/api/assessments/${id}/marks`),
  });

  /* owning assignment — hub param first, then the assignments cache */
  const assignmentsQuery = useQuery<AssessmentsData>({
    queryKey: ["teacher-assessments"],
    queryFn: () => api<AssessmentsData>("/api/teacher/assessments"),
    enabled: !readOnly,
  });
  const myAssignment = useMemo(() => {
    const list = assignmentsQuery.data;
    if (!list) return null;
    if (hubAssignmentId) {
      const hit = list.assignments.find((x) => x.id === hubAssignmentId);
      if (hit) return hit;
    }
    const mine = list.assessments.find((x) => x.id === id);
    if (!mine) return null;
    return list.assignments.find((x) => x.sectionId === mine.sectionId && x.subject.id === mine.subject.id) ?? null;
  }, [assignmentsQuery.data, id, hubAssignmentId]);

  /* ---------- local state ---------- */
  const [title, setTitle] = useState("");
  const [maxInput, setMaxInput] = useState("");
  const [metaSeeded, setMetaSeeded] = useState(false);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [absent, setAbsent] = useState<Record<string, boolean>>({});
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState(1);
  const [done, setDone] = useState<PublishResult | null>(null);
  const [savedTick, setSavedTick] = useState(0);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  /* seed editable meta once per load */
  useEffect(() => {
    if (!data || metaSeeded) return;
    setTitle(data.assessment.name);
    setMaxInput(String(data.assessment.maxScore));
    setMetaSeeded(true);
  }, [data, metaSeeded]);

  const a = data?.assessment;
  const serverMax = a?.maxScore ?? 0;
  const parsedMax = Number(maxInput);
  const maxValid = Number.isFinite(parsedMax) && parsedMax >= 1 && parsedMax <= 500;
  const newMax = maxValid ? parsedMax : serverMax;
  const isPublished = a?.status === "PUBLISHED";
  const locked = readOnly;
  const titleTrim = title.trim();

  const rows = useMemo(() => {
    if (!data) return [];
    return data.students.map((s) => ({
      ...s,
      st: scoreState(
        absent[s.studentId]
          ? undefined
          : s.studentId in scores
            ? scores[s.studentId]
            : s.score != null
              ? String(s.score)
              : undefined,
        newMax,
      ),
    }));
  }, [data, scores, absent, newMax]);

  const entered = rows.filter((r) => !r.st.empty && !r.st.invalid).length;
  const invalidCount = rows.filter((r) => r.st.invalid).length;
  const missing = rows.length - entered - invalidCount;
  const average = entered > 0 ? rows.reduce((acc, r) => acc + (r.st.value ?? 0), 0) / entered : null;

  /* rescale guardrail — server-stored scores that tower over the new max */
  const overMax = useMemo(() => {
    if (!data || !maxValid || newMax >= serverMax) return [];
    return data.students
      .filter((s) => s.score != null && (s.score as number) > newMax)
      .map((s) => ({ fullName: s.fullName, score: s.score as number }));
  }, [data, newMax, serverMax, maxValid]);

  /* ---------- silent draft autosave (pure score entry, draft only) ---------- */
  const saveDraft = useMutation({
    mutationFn: (payload: { scores: { studentId: string; score: number | null }[] }) =>
      api(`/api/teacher/assessments/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status: "DRAFT", scores: payload.scores, name: titleTrim || a?.name }),
      }),
    onSuccess: () => setSavedTick(Date.now()),
    onError: () => { /* silent — the submit is the real save */ },
  });
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef(false);
  useEffect(() => {
    pendingRef.current = saveDraft.isPending;
  }, [saveDraft.isPending]);
  useEffect(() => () => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
  }, []);
  function scheduleAutosave() {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      autosaveTimer.current = null;
      // meta edits are NOT autosaved — they ride along with the submit instead
      if (locked || isPublished || !maxValid || newMax !== serverMax) return;
      if (invalidCount > 0 || entered === 0 || pendingRef.current) return;
      saveDraft.mutate({
        scores: rows.map((r) => ({ studentId: r.studentId, score: absent[r.studentId] ? null : r.st.value })),
      });
    }, 1400);
  }

  /* ---------- the ONE atomic submit / resubmit ---------- */
  const submitMutation = useMutation({
    mutationFn: (confirmRescale: boolean) =>
      api<PublishResult>(`/api/assessments/${id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({
          name: (titleTrim || a?.name || "").slice(0, 80),
          maxScore: newMax,
          scores: rows.map((r) => ({ studentId: r.studentId, score: absent[r.studentId] ? null : r.st.value })),
          confirmRescale,
        }),
      }),
    onSuccess: (res) => {
      setDone(res);
      setConfirmOpen(false);
      qc.invalidateQueries({ queryKey: ["assessment-marks", id] });
      qc.invalidateQueries({ queryKey: ["hub-assessments"] });
      qc.invalidateQueries({ queryKey: ["teacher-assessments"] });
      qc.invalidateQueries({ queryKey: ["teacher-home"] });
      qc.invalidateQueries({ queryKey: ["teacher-section-results"] });
    },
    onError: (e: Error) => setConfirmError(e.message),
  });

  /* celebration → auto-return to the hub (or picker) */
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => {
      setDone(null);
      if (hubAssignmentId && hubSectionId) nav.navigate("teacher-results", { quick: 1, hub: hubAssignmentId, section: hubSectionId });
      else if (quick) nav.navigate("teacher-results", { quick: 1 });
      else nav.navigate("teacher-results", {});
    }, 2700);
    return () => clearTimeout(t);
  }, [done, nav, quick, hubAssignmentId, hubSectionId]);

  /* ---------- guarded delete ---------- */
  const deleteMutation = useMutation({
    mutationFn: () => api(`/api/teacher/assessments/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast({
        title: "Assessment deleted",
        description: `${titleTrim || a?.name} and its marks were removed.`,
      });
      qc.invalidateQueries({ queryKey: ["hub-assessments"] });
      qc.invalidateQueries({ queryKey: ["teacher-assessments"] });
      qc.invalidateQueries({ queryKey: ["teacher-home"] });
      if (hubAssignmentId && hubSectionId) nav.navigate("teacher-results", { quick: 1, hub: hubAssignmentId, section: hubSectionId });
      else if (quick) nav.navigate("teacher-results", { quick: 1 });
      else nav.navigate("teacher-results", {});
    },
    onError: (e: Error) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  /* ---------- keyboard navigation ---------- */
  function focusStudent(index: number) {
    if (!rows[index]) return;
    const el = inputRefs.current[rows[index].studentId];
    if (el) {
      el.focus();
      el.select();
    }
  }

  /* ---------- bulk paste ---------- */
  function applyPasted() {
    if (!data) return;
    const lines = pasteText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return setPasteError("Paste at least one number first.");
    const cells = lines.map((line) => line.split(/[\t,;]+|\s{2,}/).map((c) => c.trim()).filter(Boolean));
    const numeric = cells.map((cs) => cs.map((c) => Number(c)));
    const pairMode =
      cells.length > 0 &&
      cells.every((cs) => cs.length >= 2) &&
      numeric.every((ns) => ns.length >= 2 && ns.every((n) => Number.isFinite(n)));

    const next: Record<string, string> = { ...scores };
    const errors: string[] = [];
    if (pairMode) {
      let matched = 0;
      for (const ns of numeric) {
        const [roll, score] = ns;
        const student = data.students.find((s) => s.rollNumber === roll);
        if (!student) {
          errors.push(`No student with roll ${roll}`);
          continue;
        }
        if (score < 0 || score > newMax) {
          errors.push(`Roll ${roll}: ${score} is outside 0–${newMax}`);
          continue;
        }
        next[student.studentId] = String(score);
        matched++;
      }
      if (matched === 0) errors.push("No rows matched — check the roll numbers.");
      setScores(next);
      setAbsent({});
      setPasteError(errors.length ? errors.slice(0, 3).join(" · ") + (errors.length > 3 ? ` +${errors.length - 3} more` : "") : null);
      if (matched > 0) {
        toast({ title: `Filled ${matched} scores`, description: errors.length ? `${errors.length} row${errors.length > 1 ? "s" : ""} skipped — see the note.` : "Matched by roll number." });
        setPasteOpen(false);
        scheduleAutosave();
      }
    } else {
      const values = numeric.map((ns) => ns[0]).filter((n) => Number.isFinite(n));
      if (values.length > data.students.length) {
        return setPasteError(`${values.length} values for ${data.students.length} students — paste at most one value per student.`);
      }
      let outOfRange = 0;
      values.forEach((v, i) => {
        if (v < 0 || v > newMax) {
          outOfRange++;
          return;
        }
        next[data.students[i].studentId] = String(v);
      });
      setScores(next);
      const filled = values.length - outOfRange;
      if (outOfRange > 0) setPasteError(`${outOfRange} value${outOfRange > 1 ? "s are" : " is"} outside 0–${newMax} — skipped.`);
      else setPasteError(null);
      if (filled > 0) {
        toast({ title: `Filled ${filled} scores`, description: "Filled in roster order — adjust any row inline." });
        setPasteOpen(false);
        scheduleAutosave();
      }
    }
  }

  function importCsv(text: string) {
    if (!data) return;
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const next: Record<string, string> = { ...scores };
    let matched = 0;
    let skipped = 0;
    for (const line of lines) {
      const parts = line.split(/[\t,;]+/).map((c) => c.trim());
      if (parts.length < 2) {
        skipped++;
        continue;
      }
      const roll = Number(parts[0]);
      const score = Number(parts[1]);
      if (!Number.isFinite(roll) || !Number.isFinite(score)) {
        skipped++;
        continue;
      }
      const student = data.students.find((s) => s.rollNumber === roll);
      if (!student || score < 0 || score > newMax) {
        skipped++;
        continue;
      }
      next[student.studentId] = String(score);
      matched++;
    }
    setScores(next);
    toast({
      title: matched > 0 ? `Imported ${matched} scores` : "Nothing imported",
      description: matched > 0 ? `${skipped} row${skipped === 1 ? "" : "s"} skipped (unmatched rolls, headers or out-of-range values).` : "Expected two columns: roll number, score.",
      variant: matched > 0 ? undefined : "destructive",
    });
    if (matched > 0) scheduleAutosave();
  }

  if (isLoading) return <EntrySkeleton />;
  if (error) return <div className="op-acc-violet mx-auto w-full max-w-xl p-6"><ErrorState message={error.message} onRetry={refetch} /></div>;
  if (!data || !a) return null;

  const tag = mkTag(a.status, a.version);
  const canSubmit =
    !locked && !submitMutation.isPending && maxValid && titleTrim !== "" && invalidCount === 0 && entered > 0;
  const absentTotal = rows.filter((r) => absent[r.studentId]).length;

  function openSubmit() {
    if (!maxValid) return toast({ title: "Fix the maximum", description: "Out of must be between 1 and 500.", variant: "destructive" });
    if (titleTrim === "") return toast({ title: "Name it first", description: "Give the assessment a title before submitting.", variant: "destructive" });
    if (invalidCount > 0) return toast({ title: "Fix the scores", description: `${invalidCount} value${invalidCount > 1 ? "s are" : " is"} outside 0–${newMax}.`, variant: "destructive" });
    setConfirmError(null);
    submitMutation.reset();
    setConfirmOpen(true);
  }

  return (
    <div className="op-acc-violet relative mx-auto w-full max-w-xl space-y-4 px-4 pb-10 pt-5">
      {/* ============ liquid-glass header — live-editable meta ============ */}
      <header
        className="mk-glass op-rise p-4"
        style={{ "--mk-focus": a.subject.color } as React.CSSProperties}
      >
        <div className="relative flex items-center justify-between gap-2">
          <button
            onClick={() => {
              if (hubAssignmentId && hubSectionId) nav.navigate("teacher-results", { quick: 1, hub: hubAssignmentId, section: hubSectionId });
              else if (readOnly) nav.navigate("admin-results");
              else nav.navigate("teacher-results", quick ? { quick: 1 } : {});
            }}
            className="op-chip-ghost op-chip inline-flex py-1.5 px-3 text-[10px] font-bold"
          >
            <ArrowLeft className="h-3 w-3" strokeWidth={2.5} />
            {hubAssignmentId ? "Class hub" : readOnly ? "All results" : quick ? "Classes" : "All assessments"}
          </button>
          {!locked && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasteError(null);
                  setPasteOpen(true);
                }}
                className="op-chip-ghost op-chip grid place-items-center"
                style={{ width: 32, height: 32, padding: 0 }}
                aria-label="Paste or import scores"
                title="Paste / import"
              >
                <ClipboardPaste className="h-4 w-4" strokeWidth={2.25} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteStep(1);
                  setDeleteOpen(true);
                }}
                className="op-chip-ghost op-chip grid place-items-center"
                style={{ width: 32, height: 32, padding: 0, color: "var(--danger)" }}
                aria-label="Delete assessment"
                title="Delete assessment"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2.25} />
              </button>
            </div>
          )}
        </div>

        <div className="relative mt-3 flex items-center gap-3.5">
          <span className="op-gem shrink-0" style={gemVars(a.subject.color)}>
            <SubjectIcon icon={a.subject.icon} className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            {locked ? (
              <h1 className="font-bricolage min-w-0 truncate text-[19px] font-extrabold leading-tight">{title || a.name}</h1>
            ) : (
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                aria-label="Assessment title"
                placeholder="Assessment title"
                className="mk-meta-input font-bricolage h-11 w-full px-3 text-[17px] font-extrabold leading-tight"
              />
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className={`mk-pill mk-type-${a.type}`}>{a.type}</span>
              <span className={tag.cls}>{tag.label}</span>
              <span className="op-num text-[9.5px] font-semibold text-muted-foreground">
                {a.sectionLabel.replace("Grade ", "")} · {a.subject.name} · {new Date(a.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </span>
            </div>
          </div>
          {!locked ? (
            <label className="flex shrink-0 flex-col items-center gap-0.5">
              <span className="op-num text-[7.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Out of</span>
              <input
                value={maxInput}
                onChange={(e) => setMaxInput(e.target.value.replace(/[^\d.]/g, "").slice(0, 5))}
                inputMode="decimal"
                aria-label="Maximum score"
                className={cn("mk-meta-input op-num h-10 w-[74px] text-center text-[19px] font-extrabold", !maxValid && "text-[color:var(--danger)]")}
                style={{ borderColor: !maxValid ? "var(--danger)" : undefined }}
              />
            </label>
          ) : (
            <span className="op-num shrink-0 text-[18px] font-extrabold text-muted-foreground">/{a.maxScore}</span>
          )}
        </div>

        {/* rescale guardrail — inline, live, impossible to miss */}
        {overMax.length > 0 && !locked && (
          <div className="mk-guard mt-3 flex items-start gap-2.5 p-3" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} style={{ color: "#b45309" }} aria-hidden />
            <p className="text-[11.5px] font-semibold leading-relaxed">
              {overMax.length} saved score{overMax.length > 1 ? "s" : ""} sit above the new maximum of {newMax}
              {" "}({overMax.slice(0, 3).map((o) => `${titleCaseName(o.fullName)} ${o.score}`).join(", ")}
              {overMax.length > 3 ? ` +${overMax.length - 3}` : ""}). On submit they will be{" "}
              <strong>capped at {newMax}</strong> — you will confirm first.
            </p>
          </div>
        )}
        {!maxValid && !locked && (
          <p className="mt-2 flex items-center gap-1.5 text-[11.5px] font-bold" style={{ color: "var(--danger)" }}>
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden /> Maximum must be a number between 1 and 500.
          </p>
        )}
      </header>

      {/* ============ fast roster — one clay field per student ============ */}
      <section className="mk-clay op-rise-1 overflow-hidden" aria-label="Marks roster">
        <div
          className="relative flex items-center justify-between border-b px-4 py-2.5"
          style={{ background: "var(--acc-soft)", borderColor: "var(--op-edge)" }}
        >
          <span className="op-num text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: "var(--acc-deep)" }}>
            {rows.length} students
          </span>
          <span className="op-num text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Enter → next
          </span>
        </div>
        <ul className="relative z-[1] max-h-[62vh] overflow-y-auto scroll-slim">
          {rows.map((r, i) => {
            const gp = !r.st.empty && !r.st.invalid && r.st.value != null ? gradePreview(r.st.value, newMax) : null;
            const isAbsent = !!absent[r.studentId];
            return (
              <li
                key={r.studentId}
                className="border-b px-4 py-3 last:border-b-0"
                style={{ borderColor: "var(--op-edge)" }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="op-num grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-bold"
                    style={{
                      background: isAbsent ? "color-mix(in srgb, var(--danger) 10%, transparent)" : "color-mix(in srgb, var(--acc) 10%, transparent)",
                      color: isAbsent ? "var(--danger)" : "var(--acc-deep)",
                    }}
                    aria-label={`Roll number ${r.rollNumber}`}
                  >
                    {String(r.rollNumber).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-[14px] font-bold", isAbsent && "opacity-60")}>{titleCaseName(r.fullName)}</p>
                    <p className="op-num mt-0.5 truncate text-[10px] text-muted-foreground">
                      {isAbsent
                        ? "Absent · ungraded"
                        : r.st.invalid && r.st.reason
                          ? r.st.reason
                          : !r.st.empty && r.originalScore != null && r.st.value !== r.originalScore
                            ? `was ${r.originalScore}`
                            : gp
                              ? `${gp.pct}%`
                              : "\u00A0"}
                    </p>
                  </div>
                  {/* live grade preview */}
                  {gp && (
                    <span
                      className="op-num grid h-9 w-11 shrink-0 place-items-center rounded-xl text-[13px] font-extrabold"
                      style={{ background: `color-mix(in srgb, ${gp.tone} 12%, transparent)`, color: gp.tone }}
                      aria-label={`${gp.pct} percent, grade ${gp.letter}`}
                    >
                      {gp.letter}
                    </span>
                  )}
                  {/* absent toggle */}
                  {!locked && (
                    <button
                      type="button"
                      onClick={() => {
                        setAbsent((prev) => ({ ...prev, [r.studentId]: !isAbsent }));
                        if (!isAbsent) setScores((prev) => {
                          const next = { ...prev };
                          delete next[r.studentId];
                          return next;
                        });
                      }}
                      aria-label={isAbsent ? `Mark ${titleCaseName(r.fullName)} as present` : `Mark ${titleCaseName(r.fullName)} absent (clears the score)`}
                      aria-pressed={isAbsent}
                      className="op-chip-ghost op-chip grid shrink-0 place-items-center"
                      style={{ width: 34, height: 34, padding: 0, ...(isAbsent ? { color: "var(--danger)", borderColor: "color-mix(in srgb, var(--danger) 45%, transparent)" } : {}) }}
                      title={isAbsent ? "Present" : "Absent"}
                    >
                      <UserX className="h-4 w-4" strokeWidth={2.25} />
                    </button>
                  )}
                  {locked ? (
                    <span
                      className="op-num flex h-12 w-[88px] shrink-0 items-center justify-center rounded-2xl text-[20px] font-bold"
                      style={{
                        background: gp ? `color-mix(in srgb, ${gp.tone} 13%, transparent)` : "color-mix(in srgb, var(--foreground) 4%, transparent)",
                        color: gp?.tone ?? "var(--muted-foreground)",
                      }}
                      aria-label={`Score for ${titleCaseName(r.fullName)}, out of ${a.maxScore}`}
                    >
                      {isAbsent ? "—" : r.score != null ? r.score : "—"}
                    </span>
                  ) : (
                    <input
                      ref={(el) => {
                        inputRefs.current[r.studentId] = el;
                      }}
                      value={isAbsent ? "" : r.studentId in scores ? scores[r.studentId] : r.score != null ? String(r.score) : ""}
                      onChange={(e) => {
                        setScores((prev) => ({ ...prev, [r.studentId]: e.target.value }));
                        if (absent[r.studentId]) setAbsent((prev) => ({ ...prev, [r.studentId]: false }));
                        scheduleAutosave();
                      }}
                      onFocus={(e) => e.currentTarget.select()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "ArrowDown" || e.key === "Tab") {
                          e.preventDefault();
                          focusStudent(i + 1);
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          focusStudent(i - 1);
                        }
                      }}
                      inputMode="decimal"
                      type="text"
                      placeholder="—"
                      aria-label={`Score for ${titleCaseName(r.fullName)}, out of ${newMax}`}
                      aria-invalid={r.st.invalid}
                      className="mk-score op-num h-12 w-[88px] shrink-0 text-center text-[22px] font-bold"
                      style={{
                        "--mk-focus": a.subject.color,
                        ...(r.st.invalid
                          ? { color: "var(--danger)", borderColor: "var(--danger)" }
                          : gp
                            ? { color: gp.tone }
                            : {}),
                        ...(isAbsent ? { opacity: 0.5 } : {}),
                      } as React.CSSProperties}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ============ live distribution analytics ============ */}
      <DistributionPanel rows={rows} maxScore={newMax} subjectColor={a.subject.color} entered={entered} />

      {/* ============ finish semester — term sign-off ============ */}
      {!readOnly && myAssignment && (
        <FinishSemesterBar assignmentId={myAssignment.id} sectionLabel={a.sectionLabel} subject={a.subject} />
      )}

      {/* ============ sticky summary + the ONE submit action ============ */}
      <div className="sticky bottom-4 z-20">
        <div className="op-card op-card-e2 flex flex-wrap items-center gap-x-4 gap-y-2.5 p-3.5">
          <div className="shrink-0">
            <p className="op-num text-[8.5px] font-bold uppercase tracking-[0.24em]" style={{ color: "var(--acc-deep)" }}>Avg</p>
            <p className="op-num mt-0.5 text-[1.5rem] leading-none font-extrabold">
              {average !== null ? (
                <span style={{ color: average / newMax >= 0.6 ? INK_LIME : average / newMax >= 0.4 ? INK_AMBER : INK_ROSE }}>
                  {(Math.round(average * 10) / 10).toFixed(1)}
                </span>
              ) : (
                <span style={{ color: "var(--muted-foreground)" }}>—</span>
              )}
              <span className="ml-0.5 text-[11px] font-bold text-muted-foreground">/{newMax}</span>
            </p>
          </div>
          <div className="w-px self-stretch" style={{ background: "var(--op-edge-strong)" }} aria-hidden />
          <div className="op-num text-[12.5px] font-bold leading-snug">
            <p>
              <span style={{ color: entered === rows.length && rows.length > 0 ? INK_LIME : "var(--acc-deep)" }}>{entered}</span>
              <span className="text-muted-foreground">/{rows.length}</span>
            </p>
            {savedTick > 0 && !saveDraft.isPending && !isPublished && (
              <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <Check className="h-3 w-3" strokeWidth={2.5} /> draft saved
              </p>
            )}
            {missing > 0 && <p style={{ color: INK_AMBER }} className="text-[11px]">{missing} missing</p>}
            {invalidCount > 0 && <p style={{ color: INK_ROSE }} className="text-[11px]">{invalidCount} invalid</p>}
          </div>

          {locked ? (
            <p className="ml-auto max-w-[190px] text-right text-[10px] leading-relaxed text-muted-foreground">
              Director view — read-only oversight of the published marks.
            </p>
          ) : (
            <button
              type="button"
              onClick={openSubmit}
              disabled={!canSubmit}
              className="mk-cta mk-submit ml-auto flex h-12 items-center gap-2 px-5 text-[13px] font-extrabold disabled:opacity-50 disabled:pointer-events-none"
              aria-label={isPublished ? "Save changes and re-notify" : "Submit results to students, teachers and directors"}
            >
              {submitMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : isPublished ? (
                <Stamp className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              ) : (
                <Megaphone className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              )}
              {submitMutation.isPending ? "Submitting…" : isPublished ? "Save Changes" : "Submit Results"}
              {isPublished && !submitMutation.isPending && (
                <span className="op-num rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold">v{a.version + 1}</span>
              )}
            </button>
          )}
        </div>
        {invalidCount > 0 && !locked && (
          <p className="mt-1.5 flex items-center gap-1.5 px-1 text-[12px] font-semibold" style={{ color: "var(--danger)" }}>
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
            Fix {invalidCount} invalid value{invalidCount > 1 ? "s" : ""} — scores must be 0–{newMax}.
          </p>
        )}
      </div>

      {/* ============ paste / CSV sheet ============ */}
      {pasteOpen && !locked && (
        <BottomSheet onClose={() => setPasteOpen(false)} label="Paste scores">
          <div className="op-acc-violet p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bricolage text-[16px] font-bold">Paste scores</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => csvInputRef.current?.click()}
                  className="op-chip-ghost op-chip grid place-items-center"
                  style={{ width: 32, height: 32, padding: 0 }}
                  aria-label="Import scores from CSV file"
                  title="Import CSV"
                >
                  <Upload className="h-4 w-4" strokeWidth={2.25} />
                </button>
                <button
                  type="button"
                  onClick={() => setPasteOpen(false)}
                  className="op-chip-ghost op-chip grid place-items-center"
                  style={{ width: 32, height: 32, padding: 0 }}
                  aria-label="Close paste sheet"
                >
                  <X className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">
              One score per line — or two columns of <span className="op-num font-bold">roll&nbsp;&nbsp;score</span>.
            </p>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              aria-label="Import scores from CSV file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => importCsv(String(reader.result ?? ""));
                reader.onerror = () => toast({ title: "Could not read the file", variant: "destructive" });
                reader.readAsText(file);
                e.target.value = "";
              }}
            />
            <Textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"12\n14.5\n9\n\n07\t15\n08\t12.5"}
              className="op-num mt-3 rounded-xl"
              aria-label="Pasted scores"
              spellCheck={false}
            />
            {pasteError && (
              <p className="mt-2 flex items-start gap-2 text-[13px] font-semibold" style={{ color: "var(--danger)" }}>
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} /> {pasteError}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={applyPasted}
                disabled={!pasteText.trim()}
                className="op-btn h-10 px-5 text-[12.5px] disabled:opacity-50 disabled:pointer-events-none"
              >
                Fill scores
              </button>
              <button
                type="button"
                onClick={() => { setPasteText(""); setPasteError(null); }}
                className="op-chip-ghost op-chip h-10 px-4 text-[12px] font-bold"
              >
                Clear
              </button>
            </div>
          </div>
        </BottomSheet>
      )}

      {/* ============ submit / resubmit confirm — with the rescale guardrail ============ */}
      <Dialog open={confirmOpen} onOpenChange={(o) => { if (!submitMutation.isPending && !done) setConfirmOpen(o); }}>
        <DialogContent className="op-acc-violet sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-bricolage tracking-[-0.01em]">
              {overMax.length > 0 ? "Rescale the maximum?" : isPublished ? "Save changes & re-notify?" : "Submit results?"}
            </DialogTitle>
            <DialogDescription>
              {overMax.length > 0
                ? `${overMax.length} saved score${overMax.length > 1 ? "s" : ""} exceed the new maximum of ${newMax}.`
                : isPublished
                  ? "The existing assessment is updated in place — no duplicate is created."
                  : "The assessment publishes to students, teachers and directors."}
            </DialogDescription>
          </DialogHeader>

          {overMax.length > 0 && (
            <div className="mk-guard p-3">
              <p className="text-[12px] font-bold" style={{ color: "#b45309" }}>
                These will be capped at {newMax}:
              </p>
              <ul className="op-num mt-1.5 space-y-1">
                {overMax.slice(0, 6).map((o) => (
                  <li key={o.fullName} className="flex items-center justify-between text-[12px] font-semibold">
                    <span>{titleCaseName(o.fullName)}</span>
                    <span>
                      {o.score} → <strong>{newMax}</strong>
                    </span>
                  </li>
                ))}
                {overMax.length > 6 && <li className="text-[11px] text-muted-foreground">+{overMax.length - 6} more</li>}
              </ul>
            </div>
          )}

          <div className="op-card p-3">
            <p className="op-num text-[12.5px] font-bold leading-relaxed">
              {titleTrim || a.name} · {a.sectionLabel.replace("Grade ", "")} · out of {newMax}
            </p>
            <p className="op-num mt-1 text-[11px] text-muted-foreground">
              {entered} graded
              {missing > 0 ? ` · ${missing} ungraded` : " · full roster"}
              {absentTotal > 0 ? ` · ${absentTotal} absent` : ""}
              {isPublished ? ` · resubmit as v${a.version + 1}` : ""}
            </p>
          </div>

          {confirmError && (
            <p className="flex items-start gap-2 text-[13px] font-semibold" style={{ color: "var(--danger)" }}>
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} /> {confirmError}
            </p>
          )}

          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              disabled={submitMutation.isPending}
              className="op-chip-ghost op-chip h-11 px-4 text-[13px] font-bold"
            >
              Not yet
            </button>
            <button
              type="button"
              disabled={submitMutation.isPending}
              onClick={() => submitMutation.mutate(overMax.length > 0)}
              className="mk-cta mk-submit flex h-11 flex-1 items-center justify-center gap-2 px-5 text-[13px] font-extrabold disabled:opacity-60 disabled:pointer-events-none"
            >
              {submitMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : overMax.length > 0 ? (
                <AlertTriangle className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              ) : (
                <Megaphone className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              )}
              {submitMutation.isPending
                ? "Submitting…"
                : overMax.length > 0
                  ? `Cap at ${newMax} & submit`
                  : isPublished
                    ? "Save & re-notify"
                    : "Submit Results"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ two-step delete ============ */}
      <Dialog open={deleteOpen} onOpenChange={(o) => { if (!deleteMutation.isPending) setDeleteOpen(o); }}>
        <DialogContent className="op-acc-rose sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-bricolage tracking-[-0.01em]">
              {deleteStep === 1 ? "Delete this assessment?" : "Permanent — are you sure?"}
            </DialogTitle>
            <DialogDescription>
              {deleteStep === 1
                ? `${titleTrim || a.name} (out of ${a.maxScore}) and every mark inside it will be removed.`
                : `This deletes ${entered} saved mark${entered === 1 ? "" : "s"} for ${a.sectionLabel.replace("Grade ", "")}. There is no undo.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            {deleteStep === 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setDeleteOpen(false)}
                  className="op-chip-ghost op-chip h-11 px-4 text-[13px] font-bold"
                >
                  Keep it
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteStep(2)}
                  className="op-chip h-11 px-4 text-[13px] font-bold"
                  style={{ color: "var(--danger)", borderColor: "color-mix(in srgb, var(--danger) 40%, transparent)" }}
                >
                  Continue
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setDeleteOpen(false)}
                  disabled={deleteMutation.isPending}
                  className="op-chip-ghost op-chip h-11 px-4 text-[13px] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  className="mk-cta mk-danger flex h-11 items-center gap-2 px-5 text-[13px] font-extrabold disabled:opacity-60 disabled:pointer-events-none"
                >
                  {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" strokeWidth={2.25} aria-hidden />}
                  {deleteMutation.isPending ? "Deleting…" : "Delete permanently"}
                </button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ the celebration ============ */}
      {done && (
        <BottomSheet
          onClose={() => {
            /* auto-dismisses on return */
          }}
          label="Results distributed"
        >
          <PublishCelebration count={done.graded} name={titleTrim || a.name} result={done} />
        </BottomSheet>
      )}
    </div>
  );
}
/* ============================================================
   CLASS ASSESSMENT HUB — the per-class assessment board
   (marks-overhaul: opens from the class-selection screen)
   ============================================================ */
function AssessmentHub({ assignmentId }: { assignmentId: string }) {
  const nav = useNav();
  const sectionParam = useNav((s) => (s.params.section != null ? String(s.params.section) : null));
  const [newOpen, setNewOpen] = useState(false);
  const [newSeq, setNewSeq] = useState(0);

  const assignmentsQuery = useQuery<AssessmentsData>({
    queryKey: ["teacher-assessments"],
    queryFn: () => api<AssessmentsData>("/api/teacher/assessments"),
  });
  const current = assignmentsQuery.data?.assignments.find((x) => x.id === assignmentId) ?? null;
  const sectionId = sectionParam ?? current?.sectionId ?? null;

  const { data, isLoading, error, refetch } = useQuery<HubData>({
    queryKey: ["hub-assessments", assignmentId],
    queryFn: () =>
      api<HubData>(`/api/classes/${encodeURIComponent(sectionId ?? "_")}/assessments?assignmentId=${encodeURIComponent(assignmentId)}`),
    enabled: !!sectionId,
  });

  if (isLoading || (assignmentsQuery.isLoading && !sectionParam)) return <ListSkeleton />;
  if (error) return (
    <div className="op-acc-violet mx-auto w-full max-w-xl p-6">
      <ErrorState message={error.message} onRetry={refetch} />
    </div>
  );
  if (!sectionId) return (
    <div className="op-acc-violet mx-auto w-full max-w-xl p-6">
      <ErrorState message="Class not found." onRetry={() => nav.navigate("teacher-results", { quick: 1 })} />
    </div>
  );

  const assessments = data?.assessments ?? [];
  const roster = data?.roster ?? 0;
  const classLabel = (data?.sectionLabel ?? current?.sectionLabel ?? "Class").replace("Grade ", "");
  const subject = current?.subject ?? data?.subjects.find((s) => s.id === assignmentId)?.subject ?? null;
  const totalGraded = assessments.reduce((s, x) => s + x.graded, 0);
  const completion = assessments.length > 0 && roster > 0 ? Math.round((totalGraded / (assessments.length * roster)) * 100) : 0;
  const publishedCount = assessments.filter((x) => x.status === "PUBLISHED").length;

  function openAssessment(a: HubAssessment) {
    nav.navigate("teacher-results", { assessmentId: a.id, quick: 1, hub: assignmentId, section: sectionId ?? undefined });
  }

  return (
    <div className="op-acc-violet relative mx-auto w-full max-w-xl px-4 pb-8 pt-5">
      {/* ============ the hub top bar — liquid glass ============ */}
      <header className="mk-glass op-rise relative p-4">
        <div className="relative flex items-center justify-between gap-2">
          <button
            onClick={() => nav.navigate("teacher-results", { quick: 1 })}
            className="op-chip-ghost op-chip inline-flex py-1.5 px-3 text-[10px] font-bold"
            aria-label="Back to classes"
          >
            <ArrowLeft className="h-3 w-3" strokeWidth={2.5} /> Back to Classes
          </button>
          {/* summary pill — assessments + graded progress ring */}
          <span className="mk-summary" aria-label={`${assessments.length} assessments, ${completion}% of marks graded`}>
            <span className="mk-ring" style={{ "--mk-fill": `${completion}%`, "--mk-ring-acc": subject?.color ?? "var(--acc)" } as React.CSSProperties}>
              <span className="op-num relative z-[1] text-[8.5px] font-extrabold">{completion}%</span>
            </span>
            <span className="op-num text-[11px] font-bold">
              {assessments.length} assessment{assessments.length === 1 ? "" : "s"}
            </span>
          </span>
        </div>

        <div className="mt-3 flex items-center gap-3.5">
          <span className="op-gem shrink-0" style={gemVars(subject?.color ?? "#10b981")}>
            <SubjectIcon icon={subject?.icon ?? "book"} className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-bricolage text-[clamp(1.6rem,6.4vw,2.1rem)] font-extrabold leading-[1.05]">{classLabel}</h1>
            <p className="op-num mt-0.5 truncate text-[11px] font-semibold text-muted-foreground">
              {subject?.name ?? "Subject"} · {publishedCount}/{assessments.length} published · {roster} students
            </p>
          </div>
        </div>
      </header>

      {/* ============ the scrollable assessment card board ============ */}
      {assessments.length === 0 ? (
        <div className="mk-clay op-rise-2 mt-4 p-2">
          <EmptyState
            icon={PenSquare}
            title="No assessments yet"
            hint="Create the first test for this class below."
            action={
              <button
                onClick={() => {
                  setNewSeq((s) => s + 1);
                  setNewOpen(true);
                }}
                className="op-btn h-11 px-5 text-[13px]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} /> New test
              </button>
            }
          />
        </div>
      ) : (
        <ul className="mt-4 space-y-3.5" aria-label="Assessments">
          {assessments.map((a, idx) => {
            const tag = mkTag(a.status, a.version);
            const pct = a.roster > 0 ? Math.round((a.graded / a.roster) * 100) : 0;
            return (
              <motion.li
                key={a.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.35), type: "spring", stiffness: 340, damping: 28 }}
              >
                <button
                  onClick={() => openAssessment(a)}
                  className={cn("mk-clay mk-clay-tint mk-assess-card op-press-flat w-full p-4 text-left")}
                  style={{ "--mk-acc": subject?.color ?? "#10b981" } as React.CSSProperties}
                  aria-label={`Open ${a.name} — ${a.graded} of ${a.roster} graded`}
                >
                  <span className="mk-sheen" aria-hidden />
                  <span className="relative z-[1] flex items-center gap-3.5">
                    {/* the type medallion — tinted clay gem */}
                    <span className={cn("mk-pill mk-type-" + a.type, "shrink-0 self-start")}>
                      <TypeIcon type={a.type} />
                      {a.type}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-bricolage block truncate text-[16px] font-extrabold leading-tight">{a.name}</span>
                      <span className="op-num mt-0.5 block truncate text-[10.5px] font-semibold text-muted-foreground">
                        out of {a.maxScore} · {new Date(a.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      </span>
                      {/* graded progress */}
                      <span className="mt-2 flex items-center gap-2.5">
                        <span className="h-[5px] flex-1 overflow-hidden rounded-full" style={{ background: "var(--op-edge)" }} aria-hidden>
                          <span
                            className="block h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, background: a.status === "PUBLISHED" ? "var(--success)" : "var(--acc)" }}
                          />
                        </span>
                        <span className="op-num shrink-0 text-[11px] font-bold">
                          <span style={{ color: a.status === "PUBLISHED" ? INK_LIME : "var(--acc-deep)" }}>{a.graded}</span>
                          <span className="text-muted-foreground">/{a.roster}</span>
                          <span className="ml-1 text-[9.5px] font-semibold text-muted-foreground">graded</span>
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className={tag.cls}>{tag.label}</span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" strokeWidth={2.4} aria-hidden />
                    </span>
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}

      {/* ============ the Add New Test CTA ============ */}
      <motion.button
        onClick={() => {
          setNewSeq((s) => s + 1);
          setNewOpen(true);
        }}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12, type: "spring", stiffness: 320, damping: 26 }}
        whileTap={{ scale: 0.97 }}
        className="mk-cta mt-4 flex w-full items-center gap-4 p-4 text-left"
        aria-label="Add new test"
      >
        <span
          className="grid h-14 w-14 shrink-0 place-items-center rounded-[38%] border"
          style={{ background: "rgba(255,255,255,0.16)", borderColor: "rgba(255,255,255,0.3)" }}
        >
          <Plus className="h-7 w-7" strokeWidth={2.4} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="font-bricolage block text-[19px] font-extrabold leading-tight">Add New Test</span>
          <span className="op-num mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.14em] opacity-80">
            Name it · set the max · enter marks
          </span>
        </span>
      </motion.button>

      {/* ============ the Add New Test modal ============ */}
      <AddTestDialog
        key={newSeq}
        open={newOpen}
        onOpenChange={setNewOpen}
        assignmentId={assignmentId}
        sectionId={sectionId}
        suggestion={suggestNext(assessments)}
      />
    </div>
  );
}

/** the type glyph inside a hub pill */
function TypeIcon({ type }: { type: string }) {
  if (type === "QUIZ") return <Zap className="h-3 w-3" strokeWidth={2.5} aria-hidden />;
  if (type === "TEST") return <FlaskConical className="h-3 w-3" strokeWidth={2.5} aria-hidden />;
  if (type === "ASSIGNMENT") return <BookOpenCheck className="h-3 w-3" strokeWidth={2.5} aria-hidden />;
  if (type === "EXAM" || type === "MIDTERM" || type === "FINAL") return <GraduationCap className="h-3 w-3" strokeWidth={2.5} aria-hidden />;
  if (type === "PRACTICAL") return <Microscope className="h-3 w-3" strokeWidth={2.5} aria-hidden />;
  return <ClipboardCheck className="h-3 w-3" strokeWidth={2.5} aria-hidden />;
}

/** smart next-in-series suggestion for the Add New Test modal */
function suggestNext(list: HubAssessment[]): { name: string; type: string; maxScore: number } {
  type Rec = { count: number; maxN: number; recent: HubAssessment };
  const bases = new Map<string, Rec>();
  for (const a of list) {
    const m = a.name.trim().match(/^(.*?)\s(\d+)$/);
    const base = (m ? m[1] : a.name).trim().toLowerCase();
    if (!base) continue;
    const rec = bases.get(base);
    if (rec) {
      rec.count++;
      if (m) rec.maxN = Math.max(rec.maxN, Number(m[2]));
    } else {
      bases.set(base, { count: 1, maxN: m ? Number(m[2]) : 0, recent: a });
    }
  }
  let best: Rec | null = null;
  for (const rec of bases.values()) {
    if (rec.maxN < 1) continue;
    if (!best || rec.count > best.count) best = rec;
  }
  if (best) {
    const baseName = best.recent.name.trim().replace(/\s\d+$/, "");
    return {
      name: `${baseName} ${best.maxN + 1}`,
      type: best.recent.type,
      maxScore: best.recent.maxScore,
    };
  }
  const last = list[0];
  return last
    ? { name: "Test 1", type: last.type, maxScore: last.maxScore }
    : { name: "Test 1", type: "TEST", maxScore: 20 };
}

/* ============================================================
   ADD NEW TEST — the pop-up (name · max · type · Add Marks)
   ============================================================ */
function AddTestDialog({
  open, onOpenChange, assignmentId, sectionId, suggestion,
}: {
  open: boolean; onOpenChange: (o: boolean) => void;
  assignmentId: string; sectionId: string;
  suggestion: { name: string; type: string; maxScore: number };
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState(suggestion.name);
  const [maxScore, setMaxScore] = useState(String(suggestion.maxScore));
  const [type, setType] = useState<string>(suggestion.type);
  const [formError, setFormError] = useState<string | null>(null);

  const parsedMax = Number(maxScore);
  const maxOk = Number.isFinite(parsedMax) && parsedMax >= 1 && parsedMax <= 500;

  const createMutation = useMutation({
    mutationFn: () =>
      api<{ assessment: { id: string; name: string } }>(`/api/classes/${encodeURIComponent(sectionId)}/assessments`, {
        method: "POST",
        body: JSON.stringify({ assignmentId, name: name.trim(), type, maxScore: parsedMax, date: todayISO() }),
      }),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["hub-assessments"] });
      qc.invalidateQueries({ queryKey: ["teacher-assessments"] });
      qc.invalidateQueries({ queryKey: ["teacher-home"] });
      onOpenChange(false);
      // straight into the roster entry screen for this fresh draft
      useNav.getState().navigate("teacher-results", { assessmentId: d.assessment.id, quick: 1, hub: assignmentId, section: sectionId });
    },
    onError: (e: Error) => setFormError(e.message),
  });

  function submit() {
    if (!name.trim()) return setFormError("Give it a name (e.g. Quiz 1).");
    if (!maxOk) return setFormError("Out of must be between 1 and 500.");
    setFormError(null);
    createMutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="op-acc-violet sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-bricolage tracking-[-0.01em]">Add New Test</DialogTitle>
          <DialogDescription>The roster screen opens next — scores go in there.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {/* name */}
          <div className="space-y-1.5">
            <Label htmlFor="nt-name" className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Assessment name
            </Label>
            <Input
              id="nt-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Quiz 1, Test 3"
              maxLength={60}
              autoFocus
            />
          </div>

          {/* max score + quick chips */}
          <div className="space-y-1.5">
            <Label htmlFor="nt-max" className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Max score · out of
            </Label>
            <div className="flex items-center gap-2.5">
              <Input
                id="nt-max"
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value.replace(/[^\d.]/g, "").slice(0, 5))}
                className={cn("op-num w-[96px] text-center text-[18px] font-extrabold", !maxOk && "text-[color:var(--danger)]")}
              />
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick max-score presets">
                {MAX_CHIPS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="mk-chip"
                    data-on={parsedMax === m}
                    onClick={() => setMaxScore(String(m))}
                    aria-pressed={parsedMax === m}
                  >
                    /{m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* type chips */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Type</span>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Assessment type">
              {HUB_TYPES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className="mk-chip"
                  data-on={type === t.key}
                  onClick={() => setType(t.key)}
                  aria-pressed={type === t.key}
                >
                  {t.label}
                </button>
              ))}
              <Select value={MORE_TYPES.includes(type) ? type : ""} onValueChange={(v) => v && setType(v)}>
                <SelectTrigger className="h-9 w-[122px] rounded-full text-[11.5px] font-bold" aria-label="More types">
                  <SelectValue placeholder="More…" />
                </SelectTrigger>
                <SelectContent>
                  {MORE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {formError && (
            <p className="flex items-start gap-2 text-[13px] font-semibold" style={{ color: "var(--danger)" }}>
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} /> {formError}
            </p>
          )}
        </div>
        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="op-chip-ghost op-chip h-11 px-4 text-[13px] font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={createMutation.isPending || !name.trim() || !maxOk}
            className="mk-cta mk-submit flex h-11 items-center gap-2 px-6 text-[13px] font-extrabold disabled:opacity-60 disabled:pointer-events-none"
          >
            {createMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <PenSquare className="h-4 w-4" strokeWidth={2.25} aria-hidden />
            )}
            {createMutation.isPending ? "Creating…" : "Add Marks"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
/* ============================================================
   FINISH SEMESTER — the class+subject term sign-off (U2G)
   There is no teacher-side GET for one's own completions, so the
   state lives in the module cache after each toggle (idempotent
   server-side) and homeroom teachers get their OWN section's
   subjects seeded from /api/teacher/section-results. Unknown = open.
   ============================================================ */
function FinishSemesterBar({ assignmentId, sectionLabel, subject }: {
  assignmentId: string; sectionLabel: string; subject: Subject;
}) {
  const { toast } = useToast();
  const reduce = useReducedMotion();
  const [state, setState] = useState<{ finished: boolean; completedAt: string | null } | null>(
    () => termDone.get(assignmentId) ?? null,
  );

  /* homeroom seed — the server truth for the teacher's own section (empty
     payload for everyone else). A local toggle always wins over the seed;
     unknown = open until toggled. Derived at render, no effect needed. */
  const seed = useQuery<SectionResultsData>({
    queryKey: ["teacher-section-results"],
    queryFn: () => api<SectionResultsData>("/api/teacher/section-results"),
    staleTime: 15_000,
    retry: false,
  });
  const seeded = seed.data?.subjects.find((s) => s.assignmentId === assignmentId) ?? null;

  const finishMutation = useMutation({
    mutationFn: () =>
      api<{ done: boolean; completedAt: string }>("/api/teacher/term-completion", {
        method: "POST",
        body: JSON.stringify({ subjectAssignmentId: assignmentId }),
      }),
    onSuccess: (d) => {
      const next = { finished: true, completedAt: d.completedAt };
      termDone.set(assignmentId, next);
      setState(next);
      toast({ title: "Semester finished ✓", description: `${subject.name} · ${sectionLabel.replace("Grade ", "")}` });
    },
    onError: (e: Error) => toast({ title: "Could not finish", description: e.message, variant: "destructive" }),
  });

  const reopenMutation = useMutation({
    mutationFn: () =>
      api<{ done: boolean; reopened: boolean }>(
        `/api/teacher/term-completion?subjectAssignmentId=${encodeURIComponent(assignmentId)}`,
        { method: "DELETE" },
      ),
    onSuccess: () => {
      const next = { finished: false, completedAt: null };
      termDone.set(assignmentId, next);
      setState(next);
      toast({
        title: "Reopened",
        description: `${subject.name} marks can change again.`,
        action: (
          <ToastAction altText="Undo the reopen" onClick={() => finishMutation.mutate()}>
            Undo
          </ToastAction>
        ),
      });
    },
    onError: (e: Error) => toast({ title: "Could not reopen", description: e.message, variant: "destructive" }),
  });

  const effective = state ?? (seeded ? { finished: seeded.finished, completedAt: seeded.finishedAt } : null);
  const finished = effective?.finished ?? false; // unknown = open until toggled
  const busy = finishMutation.isPending || reopenMutation.isPending;
  const when = effective?.completedAt
    ? new Date(effective.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : null;

  return (
    <section className="op-rise-2" aria-label="Finish semester">
      {finished ? (
        /* the sealed state — unmissable green, checked + locked, tap to reopen */
        <button
          type="button"
          onClick={() => reopenMutation.mutate()}
          disabled={busy}
          className="op-acc-green op-press-flat flex w-full items-center gap-4 rounded-[1.75rem] border p-4 text-left disabled:opacity-70"
          style={{
            borderColor: "color-mix(in srgb, var(--success) 45%, transparent)",
            background: "color-mix(in srgb, var(--success) 10%, var(--card))",
            boxShadow: "var(--op-e1)",
          }}
          aria-label={`Semester finished for ${subject.name}, ${sectionLabel}. Tap to reopen.`}
        >
          <motion.span
            className="op-gem shrink-0"
            initial={reduce ? false : { scale: 0.55, rotate: -16 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 15 }}
          >
            <Check className="h-[18px] w-[18px]" strokeWidth={2.5} />
          </motion.span>
          <span className="min-w-0 flex-1">
            <span className="font-bricolage block truncate text-[16.5px] font-extrabold leading-tight" style={{ color: "var(--acc-deep)" }}>
              Finished ✓
            </span>
            <span className="op-num mt-0.5 block truncate text-[10px] text-muted-foreground">
              {subject.name} · {sectionLabel.replace("Grade ", "")}
              {when ? ` · ${when}` : ""} · tap to reopen
            </span>
          </span>
          {busy ? (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden />
          ) : (
            <Lock className="h-[18px] w-[18px] shrink-0" strokeWidth={2.25} style={{ color: "var(--acc-deep)" }} aria-hidden />
          )}
        </button>
      ) : (
        /* the open state — a gold seal waiting to be stamped */
        <button
          type="button"
          onClick={() => finishMutation.mutate()}
          disabled={busy}
          className="op-acc-gold op-bevel op-press-flat flex w-full items-center gap-4 p-4 text-left disabled:opacity-70"
          aria-label={`Finish semester for ${subject.name}, ${sectionLabel}`}
        >
          <span className="op-gem shrink-0">
            {busy ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <Stamp className="h-[18px] w-[18px]" strokeWidth={2} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-bricolage block truncate text-[16.5px] font-extrabold leading-tight">Finish semester</span>
            <span className="op-num mt-0.5 block truncate text-[10px] text-muted-foreground">
              {subject.name} · {sectionLabel.replace("Grade ", "")} · seals this semester
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={2.4} aria-hidden />
        </button>
      )}
    </section>
  );
}

/* ============================================================
   PUBLISH CELEBRATION — the confirmation moment
   ============================================================ */
function PublishCelebration({ count, name, result }: { count: number; name: string; result?: PublishResult }) {
  const resub = result?.resubmitted;
  return (
    <div className="flex flex-col items-center overflow-hidden px-5 py-6 text-center">
      <div className="relative flex h-28 w-28 items-center justify-center">
        {/* the green seal — celebrate pop */}
        <span className={cn("op-gem-lg op-pop", resub ? "op-acc-amber" : "op-acc-green")}>
          {resub ? <Stamp className="h-10 w-10" strokeWidth={2} /> : <Check className="h-11 w-11" strokeWidth={2.25} />}
        </span>
      </div>
      <motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.45, ease: [0.34, 1.56, 0.64, 1] }}
        className="font-bricolage mt-2 text-2xl font-bold tracking-[-0.01em]"
      >
        {resub ? "Results updated" : `${name} is live`}
      </motion.h2>
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.28, duration: 0.45, ease: [0.34, 1.56, 0.64, 1] }}
        className="mt-1 text-[14px]"
      >
        {resub ? (
          <>
            <span className="op-num font-bold" style={{ color: "var(--success)" }}>v{result?.version}</span>
            {" "}· {result?.capped ? `${result.capped} score${result.capped === 1 ? "" : "s"} capped · ` : ""}
            {count} marks re-synced
          </>
        ) : (
          <>
            <span className="op-num font-bold" style={{ color: "var(--success)" }}>{count}</span> results out
          </>
        )}
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.42, duration: 0.45 }}
        className="op-num mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
      >
        {resub ? "students · teachers · directors re-notified" : "students · teachers · directors notified"}
      </motion.p>
    </div>
  );
}

/* ---------- live distribution analytics (score-entry companion) ---------- */
function DistributionPanel({ rows, maxScore, subjectColor, entered }: {
  rows: { studentId: string; rollNumber: number; fullName: string; score: number | null; st: ScoreState }[];
  maxScore: number; subjectColor: string; entered: number;
}) {
  // entered, valid values only
  const values = rows.filter((r) => !r.st.empty && !r.st.invalid).map((r) => r.st.value as number);
  if (values.length === 0) {
    return (
      <section className="op-card op-rise-2 flex items-center gap-3 p-4" aria-label="Score distribution">
        <span className="op-gem-sm">
          <ChartColumn className="h-4 w-4" strokeWidth={2} />
        </span>
        <p className="text-[13px] text-muted-foreground">
          Enter scores to see the distribution.
        </p>
      </section>
    );
  }

  // ---- stats ----
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const high = sorted[n - 1];
  const low = sorted[0];
  const passPct = values.filter((v) => v / maxScore >= 0.5).length / n;
  const spread = Math.round((high - low) / maxScore * 100);

  // ---- 10 bands histogram (as % of max) ----
  const BANDS = 10;
  const counts = new Array(BANDS).fill(0);
  for (const v of values) {
    let band = Math.floor((v / maxScore) * BANDS);
    if (v === maxScore) band = BANDS - 1;
    counts[Math.min(band, BANDS - 1)]++;
  }
  const peak = Math.max(...counts);
  const bandTone = (i: number) => (i >= 8 ? "var(--ink-lime)" : i >= 6 ? "var(--ink-lime)" : i >= 4 ? INK_AMBER : INK_ROSE);

  const fmt = (v: number) => (Math.round(v * 10) / 10).toString();

  return (
    <section className="op-card op-rise-2 overflow-hidden" aria-label="Score distribution">
      <div className="op-rail flex-wrap border-b px-5 pb-3 pt-4" style={{ borderColor: "var(--op-edge)" }}>
        <div>
          <p className="op-rail-sub flex items-center gap-1.5">
            <ChartColumn className="h-3 w-3" strokeWidth={2.4} style={{ color: subjectColor }} /> Distribution
          </p>
          <h3 className="font-bricolage mt-1 text-[15px] font-bold">How the class is scoring</h3>
        </div>
        <span className="op-num text-[9.5px] text-muted-foreground">{entered} of {rows.length} · live</span>
      </div>
      <div className="grid grid-cols-1 items-end gap-5 p-5 sm:grid-cols-[1fr_auto]">
        {/* histogram */}
        <div>
          <div className="flex h-[104px] items-end gap-1.5" role="img" aria-label={`Score histogram: ${counts.join(", ")}`}>
            {counts.map((c, i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${i * 10}–${(i + 1) * 10}% of max: ${c} student${c === 1 ? "" : "s"}`}>
                {c > 0 && (
                  <span className="op-num text-[10px] leading-none" style={{ color: bandTone(i) }}>{c}</span>
                )}
                <div
                  className="w-full rounded-t-[5px] transition-[height] duration-300"
                  style={{
                    height: c > 0 ? `${Math.max(10, (c / peak) * 78)}px` : "3px",
                    background: c > 0
                      ? bandTone(i)
                      : "color-mix(in srgb, var(--muted-foreground) 22%, transparent)",
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-1.5">
            {counts.map((_, i) => (
              <span key={i} className="op-num flex-1 text-center text-[8px] font-bold text-muted-foreground">
                {i === 0 || i === 5 || i === 9 ? `${i * 10}%` : ""}
              </span>
            ))}
          </div>
        </div>

        {/* stats rail */}
        <dl className="grid grid-cols-3 gap-x-5 gap-y-2 pb-0.5 sm:text-right">
          {[
            { label: "Mean", value: `${fmt(mean)}/${maxScore}` },
            { label: "Median", value: `${fmt(median)}/${maxScore}` },
            { label: "Range", value: `${fmt(low)}–${fmt(high)}` },
            { label: "Pass rate", value: `${Math.round(passPct * 100)}%`, tone: passPct >= 0.8 ? "var(--success)" : passPct >= 0.6 ? "var(--warning)" : "var(--danger)" },
            { label: "Spread", value: `${spread} pts`, tone: spread <= 30 ? "var(--success)" : spread <= 60 ? "var(--warning)" : "var(--danger)" },
            { label: "Entered", value: `${entered}/${rows.length}` },
          ].map((s) => (
            <div key={s.label}>
              <dt className="op-num text-[8px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{s.label}</dt>
              <dd className="op-num mt-0.5 text-[14px] font-bold" style={s.tone ? { color: s.tone } : undefined}>{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ---------- skeletons ---------- */
function ListSkeleton() {
  return (
    <div className="relative mx-auto w-full max-w-xl space-y-5 px-4 pb-6 pt-7" aria-busy="true" aria-label="Loading assessments">
      <SkeletonBlock className="h-16 rounded-2xl" />
      <div className="relative flex gap-2">
        {[...Array(4)].map((_, i) => <SkeletonBlock key={i} className="h-9 w-24 rounded-full" />)}
      </div>
      {[...Array(5)].map((_, i) => <SkeletonBlock key={i} className="relative h-[86px] rounded-[1.75rem]" />)}
    </div>
  );
}

function EntrySkeleton() {
  return (
    <div className="relative mx-auto w-full max-w-xl space-y-4 px-4 pb-6 pt-5" aria-busy="true" aria-label="Loading assessment">
      <SkeletonBlock className="relative h-36 rounded-[1.5rem]" />
      <SkeletonBlock className="relative h-[52vh] rounded-[1.5rem]" />
      {[...Array(6)].map((_, i) => <SkeletonBlock key={i} className="relative h-12 rounded-xl" />)}
    </div>
  );
}
