"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive, ArrowRightLeft, Check, ChevronRight, Copy, GraduationCap, Images, KeyRound,
  Loader2, MoreHorizontal, Newspaper, Plus, Search, Undo2, UserPlus, Users, X,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ZoneScreen, Pod, Pill, EmptyState, ErrorState, SkeletonBlock, fmtNum } from "./director-kit";

/* ============================================================
   PEOPLE & ROSTER STUDIO — emerald zone.
   One fetch → instant client-side search + section chips,
   quick-add sheet with issued credentials, bulk moves.
   Zero prose, tabular numerals, 44px touch targets.
   ============================================================ */

type Tab = "students" | "teachers";
type PickMode = "browse" | "select";
type StudentStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";

type StudentRow = {
  id: string; fullName: string; sex: "M" | "F"; status: StudentStatus;
  avatarColor: string | null; hasCode: boolean; sectionId: string | null; sectionLabel: string;
  gradeLevel: number | null; room: string | null; rollNumber: number | null; guardianPhone: string | null;
};
type TeacherRow = {
  id: string; fullName: string; title: string; subjectTaught: string;
  avatarColor: string | null; hasCode: boolean; classes: number;
  homeroom: string | null; phone: string | null; canPostNews: boolean; canPostGallery: boolean;
};
type SectionRow = {
  id: string; label: string; gradeLevel: number; stream: string;
  room: string | null; classTeacher: string | null; students: number;
};
type PeopleData = {
  yearId: string; students: StudentRow[]; teachers: TeacherRow[]; sections: SectionRow[];
  counts: { students: number; teachers: number; sections: number };
};
type NewStudent = { fullName: string; sex: string; gradeLevel: number; section: string; guardianPhone?: string };
type CreatedStudent = { id: string; name: string; class: string; roll: number; email: string; accessCode: string; tempPassword: string };
type SkippedRow = { name: string; reason: string };
type StudentsResult = { created: CreatedStudent[]; skipped: SkippedRow[] };
type TeacherCreated = { id: string; name: string; subject: string; email: string; accessCode: string; tempPassword: string };

/* ---------- tiny local helpers ---------- */

function initialsOf(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return (((w[0]?.[0] ?? "") + (w[1]?.[0] ?? "")).toUpperCase() || "?");
}

function Avatar({ name, color }: { name: string; color: string | null }) {
  return (
    <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-[10px] font-extrabold uppercase text-white" style={{ backgroundColor: color || "var(--zx)" }}>
      {initialsOf(name)}
    </span>
  );
}

const statusTone = (s: StudentStatus): "ok" | "warn" | "fix" =>
  s === "ACTIVE" ? "ok" : s === "SUSPENDED" ? "warn" : "fix";

/** Paste-batch parser: `Full Name, M, 11, A[, guardianPhone]` per line. */
function parseBatch(text: string, sections: SectionRow[]): { ok: NewStudent[]; err: { line: number; error: string }[] } {
  const ok: NewStudent[] = [];
  const err: { line: number; error: string }[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const t = raw.trim();
    if (!t) return;
    const line = i + 1;
    const p = t.split(",").map((x) => x.trim());
    const name = p[0] ?? "";
    const sex = (p[1] ?? "").toUpperCase();
    const secRaw = p[3] ?? "";
    if (!name) { err.push({ line, error: "missing name" }); return; }
    if (sex !== "M" && sex !== "F") { err.push({ line, error: "sex must be M or F" }); return; }
    const grade = Number(p[2]);
    if (!Number.isInteger(grade)) { err.push({ line, error: "grade not a number" }); return; }
    const sec = sections.find((x) => x.label.toLowerCase() === secRaw.toLowerCase());
    if (!sec) { err.push({ line, error: `unknown section "${secRaw}"` }); return; }
    if (sec.gradeLevel !== grade) { err.push({ line, error: `grade ${grade} is not ${sec.label}` }); return; }
    ok.push({ fullName: name, sex, gradeLevel: grade, section: sec.label, ...(p[4] ? { guardianPhone: p[4] } : {}) });
  });
  return { ok, err };
}

/* ---------- micro kit pieces (clay language only) ---------- */

function BottomSheet({ open, title, onClose, children }: {
  open: boolean; title: string; onClose: () => void; children: React.ReactNode;
}) {
  if (!open || typeof document === "undefined") return null;
  /* portaled to <body> so the sheet's z-index competes globally with the
     bottom dock (z-40) — rendering inline would trap it inside the
     .spatial-screen isolated stacking context and let the dock paint over it */
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-3 pb-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={onClose} />
      <div className="dx-clay dx-clay--sq relative max-h-[86vh] w-full max-w-[560px] overflow-y-auto p-4">
        <div className="mb-3 flex items-center gap-2">
          <p className="dx-overline min-w-0 flex-1 truncate">{title}</p>
          <button type="button" className="dx-pill dx-press h-11 w-11 justify-center" aria-label="Close sheet" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Seg<T extends string>({ value, options, onChange }: {
  value: T; options: { v: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="dx-seg shrink-0">
      {options.map((o) => (
        <button key={o.v} type="button" className={cn("h-11", value === o.v && "dx-on")} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="dx-overline mb-1 block">{label}</span>
      {children}
    </label>
  );
}

type Credential = { name: string; sub: string; roll: string; email: string; accessCode: string; tempPassword: string };

function CredentialCard({ created, skipped, onCopy }: { created: Credential[]; skipped: SkippedRow[]; onCopy: (t: string) => void }) {
  const line = (c: Credential) =>
    `${c.name} · ${c.sub}${c.roll ? ` · roll ${c.roll}` : ""}\nEmail: ${c.email}\nAccess code: ${c.accessCode}\nTemp password: ${c.tempPassword}`;
  return (
    <div className="dx-glass mt-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="dx-overline">Credentials · <span className="dx-num">{created.length}</span></p>
        {created.length > 0 && <Pod label="Copy all" icon={Copy} soft onClick={() => onCopy(created.map(line).join("\n\n"))} />}
      </div>
      <div className="mt-2 space-y-2">
        {created.map((c) => (
          <div key={c.accessCode} className="dx-radar-row">
            <span className="dx-gem dx-gem--sm shrink-0"><KeyRound className="h-3.5 w-3.5" strokeWidth={2.2} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-extrabold text-[color:var(--dx-ink)]">{c.name}</span>
              <span className="dx-num block truncate text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">{c.sub}{c.roll ? ` · roll ${c.roll}` : ""}</span>
              <span className="block truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]">{c.email}</span>
              <span className="dx-num block truncate font-mono text-[10.5px] font-bold text-[color:var(--zx-ink)]">{c.accessCode} · {c.tempPassword}</span>
            </span>
            <button type="button" className="dx-pill dx-press h-11 w-11 shrink-0 justify-center" aria-label={`Copy credentials for ${c.name}`} onClick={() => onCopy(line(c))}>
              <Copy className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        ))}
        {skipped.map((s, i) => (
          <div key={`${s.name}-${i}`} className="flex items-center gap-1.5">
            <Pill tone="warn" className="max-w-[120px] truncate">{s.name}</Pill>
            <span className="min-w-0 flex-1 truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]">{s.reason}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   SCREEN
   ============================================================ */

export function DirectorPeople({ focus, initialTab }: { focus?: string; initialTab?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();

  /* ---- view state ---- */
  const [tab, setTab] = React.useState<Tab>(initialTab === "teachers" ? "teachers" : "students");
  const [q, setQ] = React.useState("");
  const [sectionFilter, setSectionFilter] = React.useState<string>("all");
  const [mode, setMode] = React.useState<PickMode>("browse");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  /* ---- quick add sheet ---- */
  const [quickOpen, setQuickOpen] = React.useState(focus === "add");
  const [sheetKind, setSheetKind] = React.useState<Tab>("students");
  const [qaName, setQaName] = React.useState("");
  const [qaSex, setQaSex] = React.useState<"M" | "F">("M");
  const [qaGrade, setQaGrade] = React.useState(9);
  const [qaSection, setQaSection] = React.useState("");
  const [batch, setBatch] = React.useState("");
  const [enrollResult, setEnrollResult] = React.useState<StudentsResult | null>(null);
  const [tName, setTName] = React.useState("");
  const [tSubject, setTSubject] = React.useState("");
  const [tTitle, setTTitle] = React.useState("Mr.");
  const [teacherResult, setTeacherResult] = React.useState<TeacherCreated | null>(null);

  /* ---- per-row edit sheets ---- */
  const [studentSheetId, setStudentSheetId] = React.useState<string | null>(null);
  const [draftName, setDraftName] = React.useState("");
  const [draftPhone, setDraftPhone] = React.useState("");
  const [moveTarget, setMoveTarget] = React.useState("");
  const [teacherSheetId, setTeacherSheetId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [editPhone, setEditPhone] = React.useState("");
  const [bulkTarget, setBulkTarget] = React.useState("");

  /* focus="add" → Quick Add opens (mount + prop change), no effect needed */
  const [seenFocus, setSeenFocus] = React.useState(focus);
  if (focus !== seenFocus) {
    setSeenFocus(focus);
    if (focus === "add") setQuickOpen(true);
  }

  const anySheet = quickOpen || studentSheetId !== null || teacherSheetId !== null;
  React.useEffect(() => {
    document.body.style.overflow = anySheet ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [anySheet]);

  /* ---- data ---- */
  const { data, isLoading, isError, refetch } = useQuery<PeopleData>({
    queryKey: ["director-people"],
    queryFn: () => api<PeopleData>("/api/admin/people"),
    staleTime: 15_000,
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["director-people"] });
    void qc.invalidateQueries({ queryKey: ["director-home"] });
    void qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };

  const copy = React.useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied" });
    } catch {
      toast({ title: "Copy failed", description: "Clipboard is unavailable here." });
    }
  }, [toast]);

  /* ---- mutations ---- */
  const enroll = useMutation({
    mutationFn: (students: NewStudent[]) =>
      api<StudentsResult>("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "students", students }) }),
    onSuccess: (r) => {
      setEnrollResult(r); setBatch(""); setQaName(""); invalidateAll();
      toast({ title: `${r.created.length} enrolled`, description: r.skipped.length > 0 ? `${r.skipped.length} skipped — see sheet` : "Credentials issued below." });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const addTeacher = useMutation({
    mutationFn: (v: { fullName: string; subjectTaught: string; title: string }) =>
      api<{ created: TeacherCreated }>("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "teacher", ...v }) }),
    onSuccess: (r) => {
      setTeacherResult(r.created); setTName(""); setTSubject(""); invalidateAll();
      toast({ title: "Teacher added", description: `${r.created.name} · ${r.created.subject}` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const patchStudent = useMutation({
    mutationFn: (v: { id: string; fullName?: string; guardianPhone?: string | null; status?: StudentStatus }) =>
      api<{ done: true }>("/api/admin/people", { method: "PATCH", body: JSON.stringify({ kind: "student", ...v }) }),
    onSuccess: (_r, v) => {
      invalidateAll(); setStudentSheetId(null);
      toast({ title: v.status ? `Status set to ${v.status.toLowerCase()}` : "Student saved" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const patchTeacher = useMutation({
    mutationFn: (v: { id: string; title?: string; phone?: string | null; canPostNews?: boolean; canPostGallery?: boolean }) =>
      api<{ done: true }>("/api/admin/people", { method: "PATCH", body: JSON.stringify({ kind: "teacher", ...v }) }),
    onSuccess: (_r, v) => {
      invalidateAll();
      if (v.title !== undefined) setTeacherSheetId(null);
      toast({ title: "Teacher updated" });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const move = useMutation({
    mutationFn: (v: { studentIds: string[]; toSectionId: string }) =>
      api<{ moved: number; toSectionId: string }>("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "bulk-move", ...v }) }),
    onSuccess: (r) => {
      invalidateAll(); setSelected(new Set()); setBulkTarget(""); setMoveTarget(""); setStudentSheetId(null);
      toast({ title: `${r.moved} moved`, description: "Roster re-read from the live tables." });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---- derived (students by section then roll, teachers by name) ---- */
  const sections = React.useMemo(
    () => [...(data?.sections ?? [])].sort((a, b) => a.gradeLevel - b.gradeLevel || a.label.localeCompare(b.label)),
    [data],
  );

  const students = React.useMemo(() => {
    const q0 = q.trim().toLowerCase();
    return (data?.students ?? [])
      .filter((s) => sectionFilter === "all" || s.sectionId === sectionFilter)
      .filter((s) => !q0 || [s.fullName, s.id, s.sectionLabel, s.room ?? "", String(s.rollNumber ?? "")].some((v) => v.toLowerCase().includes(q0)))
      .sort((a, b) =>
        (a.gradeLevel ?? 0) - (b.gradeLevel ?? 0) ||
        a.sectionLabel.localeCompare(b.sectionLabel) ||
        (a.rollNumber ?? 1e9) - (b.rollNumber ?? 1e9));
  }, [data, q, sectionFilter]);

  const teachers = React.useMemo(() => {
    const q0 = q.trim().toLowerCase();
    return (data?.teachers ?? [])
      .filter((t) => !q0 || [t.fullName, t.title, t.subjectTaught, t.homeroom ?? ""].some((v) => v.toLowerCase().includes(q0)))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [data, q]);

  const grades = React.useMemo(() => Array.from(new Set(sections.map((s) => s.gradeLevel))).sort((a, b) => a - b), [sections]);
  const grade = grades.includes(qaGrade) ? qaGrade : grades[0] ?? qaGrade;
  const secOptions = React.useMemo(() => sections.filter((s) => s.gradeLevel === grade), [sections, grade]);
  const section = secOptions.some((s) => s.label === qaSection) ? qaSection : secOptions[0]?.label ?? "";
  const parsed = React.useMemo(() => parseBatch(batch, sections), [batch, sections]);

  const activeStudent = data?.students.find((s) => s.id === studentSheetId) ?? null;
  const activeTeacher = data?.teachers.find((t) => t.id === teacherSheetId) ?? null;

  /* ---- handlers ---- */
  function openStudentSheet(s: StudentRow) {
    setStudentSheetId(s.id); setDraftName(s.fullName); setDraftPhone(s.guardianPhone ?? ""); setMoveTarget("");
  }
  function openTeacherSheet(t: TeacherRow) {
    setTeacherSheetId(t.id); setEditTitle(t.title); setEditPhone(t.phone ?? "");
  }
  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  }

  const pills = data ? (
    <>
      <Pill dot><span className="dx-num">{fmtNum(data.counts.students)}</span> students</Pill>
      <Pill dot><span className="dx-num">{fmtNum(data.counts.teachers)}</span> teachers</Pill>
      <Pill><span className="dx-num">{fmtNum(data.counts.sections)}</span> sections</Pill>
    </>
  ) : null;

  return (
    <ZoneScreen zone="emerald" overline="Director · People" title="People & Roster" icon={Users} pills={pills}>
      {/* ---------- quick-add bar (always visible) ---------- */}
      <button type="button" className="dx-clay dx-clay--asym dx-press dx-sheen flex w-full items-center gap-3 p-3 text-left" onClick={() => { setEnrollResult(null); setTeacherResult(null); setQuickOpen(true); }}>
        <span className="dx-gem dx-gem--sm"><UserPlus className="h-4 w-4" strokeWidth={2.2} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-extrabold text-[color:var(--zx-ink)]">Quick add</span>
          <span className="block truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">enroll students · add teachers</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--zx)] opacity-70" strokeWidth={2.4} />
      </button>

      {/* ---------- tabs ---------- */}
      <div className="flex items-center justify-between gap-2">
        <Seg value={tab} options={[{ v: "students", label: "Students" }, { v: "teachers", label: "Teachers" }]} onChange={setTab} />
        {data && <Pill className="shrink-0"><span className="dx-num">{fmtNum(tab === "students" ? students.length : teachers.length)}</span> shown</Pill>}
      </div>

      {/* ---------- instant search (client-side) ---------- */}
      <div className="flex items-center gap-2.5">
        <Search className="h-4 w-4 shrink-0 text-[color:var(--dx-ink-2)]" strokeWidth={2.4} />
        <input
          className="dx-input h-11 min-w-0 flex-1"
          placeholder={tab === "students" ? "Search name, ID, class…" : "Search name, subject…"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {/* ---------- section filter chips ---------- */}
      {tab === "students" && sections.length > 0 && (
        <div className="dx-chiprail -mx-1 px-1">
          <button type="button" aria-pressed={sectionFilter === "all"} className={cn("dx-pill dx-press h-11 shrink-0", sectionFilter === "all" && "dx-pill--solid")} onClick={() => setSectionFilter("all")}>
            All
          </button>
          {sections.map((sec) => (
            <button key={sec.id} type="button" aria-pressed={sectionFilter === sec.id} className={cn("dx-pill dx-press h-11 shrink-0", sectionFilter === sec.id && "dx-pill--solid")} onClick={() => setSectionFilter(sec.id)}>
              <span className="dx-num">{sec.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* ---------- roster card ---------- */}
      <section className="dx-clay p-3 sm:p-4" aria-label={tab === "students" ? "Student roster" : "Faculty list"}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="dx-overline min-w-0 truncate">
            {tab === "students" ? "Roster" : "Faculty"} · <span className="dx-num">{fmtNum(tab === "students" ? students.length : teachers.length)}</span>
          </p>
          {tab === "students" && (
            <Seg value={mode} options={[{ v: "browse", label: "Browse" }, { v: "select", label: "Select" }]} onChange={(v) => { setMode(v); setSelected(new Set()); }} />
          )}
        </div>
        {tab === "students" && mode === "select" && selected.size === 0 && (
          <p className="mb-2 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">tap rows to select</p>
        )}

        {isLoading && <div className="space-y-1.5">{Array.from({ length: 6 }).map((_, i) => <SkeletonBlock key={i} />)}</div>}
        {isError && <ErrorState onRetry={() => refetch()} />}

        {!isLoading && !isError && tab === "students" && (
          <div className="dx-scroll space-y-1.5">
            {students.map((s) => {
              const dirty = studentSheetId === s.id && (draftName !== s.fullName || draftPhone !== (s.guardianPhone ?? ""));
              const sel = selected.has(s.id);
              return (
                <div key={s.id} className={cn("dx-radar-row relative", mode === "select" && "cursor-pointer")} onClick={mode === "select" ? () => toggleSelected(s.id) : undefined}>
                  {dirty && <span className="dx-dirty" aria-label="Unsaved changes" />}
                  {mode === "select" ? (
                    <button type="button" className="grid h-11 w-11 shrink-0 place-items-center" aria-label={sel ? `Unselect ${s.fullName}` : `Select ${s.fullName}`} onClick={(e) => { e.stopPropagation(); toggleSelected(s.id); }}>
                      <span className={cn("grid h-[22px] w-[22px] place-items-center rounded-full border-2", sel ? "border-[color:var(--zx)] bg-[color:var(--zx)] text-white" : "border-black/25 dark:border-white/30")}>
                        {sel && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                    </button>
                  ) : (
                    <Avatar name={s.fullName} color={s.avatarColor} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]" title={s.fullName}>{s.fullName}</p>
                    <div className="mt-1 flex min-w-0 items-center gap-1 overflow-hidden">
                      <span className="dx-num shrink-0 text-[9.5px] font-bold text-[color:var(--dx-ink-2)]">{s.id}</span>
                      <Pill className="max-w-[88px] truncate">{s.sectionLabel}</Pill>
                      {s.room && <Pill className="max-w-[76px] truncate">{s.room}</Pill>}
                      {s.rollNumber != null && <Pill className="shrink-0">roll {String(s.rollNumber).padStart(2, "0")}</Pill>}
                    </div>
                  </div>
                  {mode !== "select" && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {s.status !== "ACTIVE" && <Pill tone={statusTone(s.status)}>{s.status.toLowerCase()}</Pill>}
                      <button type="button" className="dx-pill dx-press h-11 w-11 justify-center" aria-label={`Actions for ${s.fullName}`} onClick={() => openStudentSheet(s)}>
                        <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={2.4} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {students.length === 0 && (
              <EmptyState icon={Users} title="No students here" hint="Adjust the search or section filter.">
                {(q || sectionFilter !== "all") && <Pod label="Clear filters" soft onClick={() => { setQ(""); setSectionFilter("all"); }} />}
              </EmptyState>
            )}
            {students.length > 0 && (
              <p className="pt-2 text-center text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">
                showing <span className="dx-num">{fmtNum(students.length)}</span> of <span className="dx-num">{fmtNum(data?.counts.students ?? students.length)}</span> · scroll &amp; search
              </p>
            )}
          </div>
        )}

        {!isLoading && !isError && tab === "teachers" && (
          <div className="dx-scroll space-y-1.5">
            {teachers.map((t) => (
              <div key={t.id} className="dx-radar-row relative">
                <Avatar name={t.fullName} color={t.avatarColor} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <p className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]">{t.fullName}</p>
                    <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dx-ink-2)]">{t.title}</span>
                  </div>
                  <div className="mt-1 flex min-w-0 items-center gap-1 overflow-hidden">
                    <Pill className="max-w-[110px] truncate">{t.subjectTaught}</Pill>
                    <span className="dx-num shrink-0 text-[10px] font-bold text-[color:var(--dx-ink-2)]">{t.classes} cls</span>
                    {t.homeroom && <Pill className="max-w-[84px] truncate">{t.homeroom}</Pill>}
                  </div>
                </div>
                <button type="button" className="dx-pill dx-press h-11 w-11 justify-center" aria-label={`Actions for ${t.fullName}`} onClick={() => openTeacherSheet(t)}>
                  <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={2.4} />
                </button>
              </div>
            ))}
            {teachers.length === 0 && <EmptyState icon={GraduationCap} title="No teachers match" hint="Adjust the search." />}
          </div>
        )}

        {/* ---------- bulk move bar (pinned to the list card, not viewport) ---------- */}
        {tab === "students" && mode === "select" && selected.size > 0 && (
          <div className="dx-glass sticky bottom-1 z-10 mt-3 space-y-2 p-2">
            <div className="flex items-center justify-between gap-2">
              <Pill dot><span className="dx-num">{selected.size}</span> selected</Pill>
              <Pod label="Clear" icon={X} soft onClick={() => setSelected(new Set())} />
            </div>
            <div className="flex items-center gap-2">
              <select className="dx-input h-11 min-w-0 flex-1" value={bulkTarget} onChange={(e) => setBulkTarget(e.target.value)} aria-label="Move to section">
                <option value="">Move to…</option>
                {sections.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
              <Pod label="Move" icon={ArrowRightLeft} state={move.isPending ? "saving" : "idle"} disabled={!bulkTarget} onClick={() => move.mutate({ studentIds: [...selected], toSectionId: bulkTarget })} />
            </div>
          </div>
        )}
      </section>

      {/* ---------- quick add sheet ---------- */}
      <BottomSheet open={quickOpen} title="Quick Add" onClose={() => setQuickOpen(false)}>
        <Seg value={sheetKind} options={[{ v: "students", label: "Students" }, { v: "teachers", label: "Teachers" }]} onChange={setSheetKind} />

        {sheetKind === "students" && (
          <div className="mt-3">
            <div className="flex items-end gap-2">
              <Field label="Full name" className="min-w-0 flex-1">
                <input className="dx-input h-11 w-full" placeholder="Jane Muthi" value={qaName} onChange={(e) => setQaName(e.target.value)} />
              </Field>
              <Seg value={qaSex} options={[{ v: "M", label: "M" }, { v: "F", label: "F" }]} onChange={setQaSex} />
            </div>
            <div className="mt-2 flex items-end gap-2">
              <Field label="Grade" className="min-w-0 flex-1">
                <select className="dx-input h-11 w-full" value={grade} onChange={(e) => setQaGrade(Number(e.target.value))}>
                  {grades.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </Field>
              <Field label="Section" className="min-w-0 flex-1">
                <select className="dx-input h-11 w-full" value={section} onChange={(e) => setQaSection(e.target.value)}>
                  {secOptions.map((x) => <option key={x.id} value={x.label}>{x.label}</option>)}
                </select>
              </Field>
              <Pod label="Add" icon={Plus} soft disabled={!qaName.trim() || !section} onClick={() => { setBatch((b) => (b ? `${b}\n` : "") + `${qaName.trim()}, ${qaSex}, ${grade}, ${section}`); setQaName(""); }} />
            </div>

            <Field label="Paste batch — one per line" className="mt-2">
              <textarea className="dx-input w-full resize-none" rows={5} placeholder="Full Name, M, 11, A[, guardianPhone]" value={batch} onChange={(e) => setBatch(e.target.value)} />
            </Field>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {parsed.ok.length > 0 && <Pill tone="ok" dot><span className="dx-num">{parsed.ok.length}</span> ready</Pill>}
              {parsed.err.map((e) => (
                <Pill key={e.line} tone="warn" className="max-w-[220px] truncate">L<span className="dx-num">{e.line}</span> · {e.error}</Pill>
              ))}
              {sections.length === 0 && <Pill tone="warn">no sections yet</Pill>}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <Pod label="Enroll" icon={UserPlus} state={enroll.isPending ? "saving" : "idle"} disabled={parsed.ok.length === 0} onClick={() => enroll.mutate(parsed.ok)} />
              {batch && <Pod label="Clear batch" soft onClick={() => setBatch("")} />}
            </div>

            {enrollResult && (
              <CredentialCard
                created={enrollResult.created.map((c) => ({ name: c.name, sub: c.class, roll: String(c.roll), email: c.email, accessCode: c.accessCode, tempPassword: c.tempPassword }))}
                skipped={enrollResult.skipped}
                onCopy={copy}
              />
            )}
          </div>
        )}

        {sheetKind === "teachers" && (
          <div className="mt-3">
            <Field label="Full name">
              <input className="dx-input h-11 w-full" placeholder="Grace Kimani" value={tName} onChange={(e) => setTName(e.target.value)} />
            </Field>
            <div className="mt-2 flex items-end gap-2">
              <Field label="Subject" className="min-w-0 flex-1">
                <input className="dx-input h-11 w-full" placeholder="Mathematics" value={tSubject} onChange={(e) => setTSubject(e.target.value)} />
              </Field>
              <Field label="Title" className="w-[96px] shrink-0">
                <select className="dx-input h-11 w-full" value={tTitle} onChange={(e) => setTTitle(e.target.value)}>
                  {["Mr.", "Sr.", "Ms."].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </Field>
            </div>
            <div className="mt-3">
              <Pod label="Add teacher" icon={UserPlus} state={addTeacher.isPending ? "saving" : "idle"} disabled={!tName.trim() || !tSubject.trim()} onClick={() => addTeacher.mutate({ fullName: tName.trim(), subjectTaught: tSubject.trim(), title: tTitle })} />
            </div>
            {teacherResult && (
              <CredentialCard
                created={[{ name: teacherResult.name, sub: teacherResult.subject, roll: "", email: teacherResult.email, accessCode: teacherResult.accessCode, tempPassword: teacherResult.tempPassword }]}
                skipped={[]}
                onCopy={copy}
              />
            )}
          </div>
        )}
      </BottomSheet>

      {/* ---------- student actions sheet ---------- */}
      <BottomSheet open={activeStudent !== null} title="Student" onClose={() => setStudentSheetId(null)}>
        {activeStudent && (() => {
          const s = activeStudent;
          const savePending = patchStudent.isPending && patchStudent.variables?.id === s.id && patchStudent.variables?.status === undefined;
          const statusPending = patchStudent.isPending && patchStudent.variables?.id === s.id && patchStudent.variables?.status !== undefined;
          const movePending = move.isPending && move.variables?.studentIds.includes(s.id) === true;
          const dirty = draftName !== s.fullName || draftPhone !== (s.guardianPhone ?? "");
          return (
            <div>
              <div className="flex items-center gap-2.5">
                <Avatar name={s.fullName} color={s.avatarColor} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-extrabold text-[color:var(--zx-ink)]">{s.fullName}</p>
                  <p className="dx-num truncate text-[10px] font-semibold text-[color:var(--dx-ink-2)]">{s.id} · {s.sectionLabel}</p>
                </div>
                <Pill tone={statusTone(s.status)}>{s.status.toLowerCase()}</Pill>
              </div>

              <hr className="dx-hairline my-3" />

              <div className="space-y-2">
                <Field label="Full name">
                  <input className="dx-input h-11 w-full" value={draftName} onChange={(e) => setDraftName(e.target.value)} />
                </Field>
                <Field label="Guardian phone">
                  <input className="dx-input h-11 w-full" inputMode="tel" placeholder="—" value={draftPhone} onChange={(e) => setDraftPhone(e.target.value)} />
                </Field>
                <div className="flex items-center justify-between gap-2">
                  {dirty && <Pill tone="warn" dot>unsaved</Pill>}
                  <Pod label="Save" icon={Check} state={savePending ? "saving" : "idle"} disabled={!dirty} onClick={() => patchStudent.mutate({ id: s.id, fullName: draftName.trim(), guardianPhone: draftPhone.trim() || null })} />
                </div>
              </div>

              <hr className="dx-hairline my-3" />

              <p className="dx-overline mb-1 block">Move to section</p>
              <div className="flex items-center gap-2">
                <select className="dx-input h-11 min-w-0 flex-1" value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)} aria-label="Target section">
                  <option value="">Target section…</option>
                  {sections.filter((x) => x.id !== s.sectionId).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
                <Pod label="Move" icon={ArrowRightLeft} state={movePending ? "saving" : "idle"} disabled={!moveTarget} onClick={() => move.mutate({ studentIds: [s.id], toSectionId: moveTarget })} />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {s.status === "ARCHIVED" ? (
                  <Pod label="Restore" icon={Undo2} soft state={statusPending ? "saving" : "idle"} onClick={() => patchStudent.mutate({ id: s.id, status: "ACTIVE" })} />
                ) : (
                  <Pod label="Archive" icon={Archive} soft state={statusPending ? "saving" : "idle"} onClick={() => patchStudent.mutate({ id: s.id, status: "ARCHIVED" })} />
                )}
                <Pod label="Dossier" icon={ChevronRight} soft onClick={() => nav.navigate("admin-student", { studentId: s.id })} />
              </div>
            </div>
          );
        })()}
      </BottomSheet>

      {/* ---------- teacher actions sheet ---------- */}
      <BottomSheet open={activeTeacher !== null} title="Teacher" onClose={() => setTeacherSheetId(null)}>
        {activeTeacher && (() => {
          const t = activeTeacher;
          const savePending = patchTeacher.isPending && patchTeacher.variables?.id === t.id && patchTeacher.variables?.title !== undefined;
          const rightsPending = patchTeacher.isPending && patchTeacher.variables?.id === t.id && (patchTeacher.variables?.canPostNews !== undefined || patchTeacher.variables?.canPostGallery !== undefined);
          const dirty = editTitle !== t.title || editPhone !== (t.phone ?? "");
          return (
            <div>
              <div className="flex items-center gap-2.5">
                <Avatar name={t.fullName} color={t.avatarColor} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-extrabold text-[color:var(--zx-ink)]">{t.fullName}</p>
                  <p className="truncate text-[10px] font-semibold text-[color:var(--dx-ink-2)]">{t.title} · {t.subjectTaught}</p>
                </div>
                <Pill><span className="dx-num">{t.classes}</span> cls</Pill>
              </div>

              <hr className="dx-hairline my-3" />

              <div className="space-y-2">
                <Field label="Title">
                  <select className="dx-input h-11 w-full" value={editTitle} onChange={(e) => setEditTitle(e.target.value)}>
                    {["Mr.", "Sr.", "Ms."].map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </Field>
                <Field label="Phone">
                  <input className="dx-input h-11 w-full" inputMode="tel" placeholder="—" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                </Field>
                <div className="flex items-center justify-between gap-2">
                  {dirty && <Pill tone="warn" dot>unsaved</Pill>}
                  <Pod label="Save" icon={Check} state={savePending ? "saving" : "idle"} disabled={!dirty} onClick={() => patchTeacher.mutate({ id: t.id, title: editTitle, phone: editPhone.trim() || null })} />
                </div>
              </div>

              <hr className="dx-hairline my-3" />

              <p className="dx-overline mb-2 block">Publishing rights</p>
              <div className="space-y-2">
                <button type="button" className="dx-radar-row dx-press h-11 w-full" onClick={() => patchTeacher.mutate({ id: t.id, canPostNews: !t.canPostNews })}>
                  <Newspaper className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                  <span className="min-w-0 flex-1 truncate text-left text-[12px] font-bold text-[color:var(--dx-ink)]">Post news</span>
                  {rightsPending
                    ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2.4} />
                    : <Pill tone={t.canPostNews ? "ok" : "warn"} dot>{t.canPostNews ? "allowed" : "blocked"}</Pill>}
                </button>
                <button type="button" className="dx-radar-row dx-press h-11 w-full" onClick={() => patchTeacher.mutate({ id: t.id, canPostGallery: !t.canPostGallery })}>
                  <Images className="h-4 w-4 shrink-0" strokeWidth={2.2} />
                  <span className="min-w-0 flex-1 truncate text-left text-[12px] font-bold text-[color:var(--dx-ink)]">Post gallery</span>
                  {rightsPending
                    ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={2.4} />
                    : <Pill tone={t.canPostGallery ? "ok" : "warn"} dot>{t.canPostGallery ? "allowed" : "blocked"}</Pill>}
                </button>
              </div>

              <div className="mt-3">
                <Pod label="Dossier" icon={ChevronRight} soft onClick={() => nav.navigate("admin-teacher", { teacherId: t.id })} />
              </div>
            </div>
          );
        })()}
      </BottomSheet>
    </ZoneScreen>
  );
}
