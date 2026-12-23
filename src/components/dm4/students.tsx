"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowRight, ArrowUpDown, ChevronsDown, ChevronsUp, Download, Plus, SearchX, UserPlus, Users,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  fmtNum, GripHint, STATUS_LABEL, STATUS_TONE, TAvatar, TBtn, TChip, TDialog, TEmpty, TErr,
  TField, TGem, TSkel, TScreen, TSearch, YearPicker, useYears,
} from "./kit";

/* ============================================================
   DM4 STUDENTS — the year-scoped roster hub.
   Grade slabs → section river → live roster with drag reorder,
   import, transfer, add grade/section/student. All persisted.
   ============================================================ */

type SectionRow = { id: string; name: string; gradeId: string; label: string; room: string | null; classTeacher: string | null; students: number };
type GradeRow = { id: string; level: number; name: string; stream: string; sections: SectionRow[]; students: number };
type StudentRow = {
  id: string; fullName: string; sex: string; status: string; avatarColor: string | null; email: string | null;
  sectionId: string; sectionLabel: string; gradeLevel: number; rollNumber: number; guardianPhone: string | null; guardianName: string | null;
  createdAt?: string;
};
type ListResp = { yearId: string; years: { id: string; name: string; isCurrent: boolean }[]; grades: GradeRow[]; students: StudentRow[]; total: number };

export function Dm4Students({ focus, gradeId: initialGrade }: { focus?: string; gradeId?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const years = useYears();
  const [yearId, setYearId] = useState("");
  const [gradeId, setGradeId] = useState<string | null>(initialGrade ?? null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [addOpen, setAddOpen] = useState(focus === "add");
  const [importOpen, setImportOpen] = useState(false);
  const [addGradeOpen, setAddGradeOpen] = useState(false);

  const activeYear = yearId || years.data?.find((y) => y.isCurrent)?.id || "";

  const list = useQuery<ListResp>({
    queryKey: ["dm4-students", activeYear, gradeId, sectionId, q],
    queryFn: () =>
      api<ListResp>(
        `/api/dm/students?yearId=${encodeURIComponent(activeYear)}${gradeId && !q ? `&gradeId=${gradeId}` : ""}${sectionId && !q ? `&sectionId=${sectionId}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`,
      ),
    enabled: years.isSuccess,
    placeholderData: (prev) => prev,
  });

  const grades = list.data?.grades ?? [];
  const selectedGrade = grades.find((g) => g.id === gradeId) ?? null;
  const searching = q.trim().length > 0;
  const activeCount = list.data?.students.filter((s) => s.status === "ACTIVE").length ?? 0;

  function pickGrade(id: string | null) {
    setGradeId(id);
    setSectionId(null);
    if (q) setQ("");
  }

  return (
    <TScreen zone="teal" overline="Director Mode · People" title="Students" icon={Users}
      sub={list.data ? `${fmtNum(activeCount, "0")} enrolled · ${activeYear || "…"}` : undefined}
      pills={
        <>
          <TChip tone="zone">{grades.length} grades</TChip>
          <TBtn size="sm" variant="ghost" icon={Download} onClick={() => setImportOpen(true)}>Import</TBtn>
          <TBtn size="sm" icon={UserPlus} onClick={() => setAddOpen(true)}>Add Student</TBtn>
        </>
      }
    >
      {/* year + search rail */}
      <div className="tcard mt-4 p-3 flex flex-wrap items-center gap-3">
        <div className="w-[180px]">
          <YearPicker years={years.data ?? []} value={activeYear} onChange={(id) => { setYearId(id); }} currentYearId={years.data?.find((y) => y.isCurrent)?.id} compact />
        </div>
        <div className="flex-1 min-w-[200px]">
          <TSearch value={q} onChange={setQ} placeholder="Search every student by name or ID…" />
        </div>
        {searching && <TChip tone="info" onClick={() => setQ("")}>clear</TChip>}
      </div>

      {/* search results mode */}
      {searching ? (
        list.isLoading ? (
          <div className="flex flex-col gap-2 mt-4">{Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={62} />)}</div>
        ) : list.data && list.data.students.length > 0 ? (
          <div className="flex flex-col gap-2 mt-4">
            <p className="tv-eyebrow">{list.data.total} match{list.data.total === 1 ? "" : "es"} across all grades</p>
            {list.data.students.map((s) => (
              <StudentListRow key={s.id} s={s} onClick={() => nav.navigate("dm-student", { studentId: s.id, yearId: activeYear })} />
            ))}
          </div>
        ) : (
          <div className="mt-4"><TEmpty icon={SearchX} cap="No students match" sub={`Nothing found for “${q}”.`} action={<TBtn variant="ghost" size="sm" onClick={() => setQ("")}>Clear search</TBtn>} /></div>
        )
      ) : (
        <>
          {/* grade slabs */}
          <div className="tv-sec">Grades · {activeYear}</div>
          {list.isLoading || !grades.length ? (
            <div className="tgrid tgrid--slabs">{Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={108} />)}</div>
          ) : (
            <div className="tgrid tgrid--slabs">
              {grades.map((g) => (
                <button key={g.id} type="button" className={`tslab ${gradeId === g.id ? "tslab--on" : ""}`} onClick={() => pickGrade(g.id)}
                  aria-pressed={gradeId === g.id} aria-label={`${g.name} — ${g.students} students`}>
                  <span className="num">{g.students}</span>
                  <span className="cap">{g.name}</span>
                  <span className="text-[10px] font-[600] opacity-75">{g.sections.length} class{g.sections.length === 1 ? "" : "es"} · {g.stream}</span>
                </button>
              ))}
              <button type="button" className="tslab tslab--add" onClick={() => setAddGradeOpen(true)} aria-label="Add grade">
                <span className="tgem tgem--soft"><Plus className="h-4 w-4" strokeWidth={2.4} /></span>
                <span className="cap">Add Grade</span>
              </button>
            </div>
          )}

          {/* welcome hint + newest enrollments when no grade picked */}
          {!selectedGrade && list.data && (
            <div className="tgrid tgrid--2 mt-4">
              <div className="tcard p-5 flex flex-col justify-center gap-4">
                <div className="flex items-start gap-3">
                  <span className="tgem"><Users className="h-[18px] w-[18px]" strokeWidth={2.1} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bricolage font-[800] text-[15px]">Pick a grade to open its classes</p>
                    <p className="tv-sub">
                      {fmtNum(activeCount)} students across {grades.length} grades this year — tap a slab above, or search for anyone by name or ID.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <TChip tone="zone">{fmtNum(activeCount)} students</TChip>
                      <TChip tone="mute">{grades.length} grades</TChip>
                      <TChip tone="mute">{grades.reduce((n, g) => n + g.sections.length, 0)} classes</TChip>
                    </div>
                  </div>
                </div>
              </div>
              <div className="tcard p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <p className="font-bricolage font-[800] text-[14px]">Newest enrollments</p>
                  <TChip tone="mute">this year</TChip>
                </div>
                <div className="flex flex-col gap-1">
                  {[...list.data.students]
                    .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
                    .slice(0, 5)
                    .map((s) => (
                      <button key={s.id} type="button" className="trow"
                        onClick={() => nav.navigate("dm-student", { studentId: s.id, yearId: activeYear })}
                        aria-label={`Open ${s.fullName}`}>
                        <TAvatar name={s.fullName} color={s.avatarColor} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-[700]">{s.fullName}</span>
                          <span className="block truncate text-[10.5px] text-[var(--tv-ink-3)]">{s.sectionLabel} · {s.id}</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--tv-ink-3)] shrink-0" strokeWidth={2.2} />
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* section river + roster */}
          {selectedGrade && (
            <>
              <div className="tv-sec">{selectedGrade.name} · classes</div>
              <div className="flex gap-2 flex-wrap items-center">
                <button type="button" className={`tkey ${!sectionId ? "tkey--on" : ""}`} onClick={() => setSectionId(null)} aria-pressed={!sectionId}>
                  All · {selectedGrade.students}
                </button>
                {selectedGrade.sections.map((s) => (
                  <button key={s.id} type="button" className={`tkey ${sectionId === s.id ? "tkey--on" : ""}`} onClick={() => setSectionId(s.id)} aria-pressed={sectionId === s.id}
                    title={s.classTeacher ? `Homeroom · ${s.classTeacher}` : "No homeroom teacher yet"}>
                    {s.name} · {s.students}
                  </button>
                ))}
                <AddSectionKey gradeId={selectedGrade.id} yearId={activeYear} onDone={(id) => setSectionId(id)} />
              </div>

              {sectionId ? (
                <Roster
                  key={sectionId}
                  sectionId={sectionId}
                  label={selectedGrade.sections.find((s) => s.id === sectionId)?.label ?? sectionId}
                  yearId={activeYear}
                  gradeSectionOptions={grades.flatMap((g) => g.sections.map((s) => ({ id: s.id, label: s.label })))}
                />
              ) : (
                <div className="mt-4 flex flex-col gap-2">
                  {list.data && list.data.students.length > 0 ? list.data.students.map((s) => (
                    <StudentListRow key={s.id} s={s} onClick={() => nav.navigate("dm-student", { studentId: s.id, yearId: activeYear })} />
                  )) : (
                    <TEmpty icon={Users} cap="No students in this grade" sub="Add the first one." action={<TBtn size="sm" onClick={() => setAddOpen(true)}>Add Student</TBtn>} />
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      <AddStudentDialog open={addOpen} onOpenChange={setAddOpen} yearId={activeYear} grades={grades} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} yearId={activeYear} grades={grades} />
      <AddGradeDialog open={addGradeOpen} onOpenChange={setAddGradeOpen} />
    </TScreen>
  );
}

/* ---------- one roster row ---------- */
function StudentListRow({ s, onClick }: { s: StudentRow; onClick: () => void }) {
  return (
    <button type="button" className="trow" onClick={onClick}>
      <span className="tv-num text-[11px] w-7 text-center shrink-0 text-[var(--tv-ink-3)]" title={`Roll ${s.rollNumber}`}>{String(s.rollNumber).padStart(2, "0")}</span>
      <TAvatar name={s.fullName} color={s.avatarColor} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-[700] text-[13px]">{s.fullName}</span>
        <span className="block truncate text-[11px] text-[var(--tv-ink-3)]">{s.id} · {s.sectionLabel}</span>
      </span>
      {s.status !== "ACTIVE" && <TChip tone={STATUS_TONE[s.status] ?? "mute"}>{STATUS_LABEL[s.status] ?? s.status}</TChip>}
      <span className="hidden sm:inline-flex text-[11px] font-[700] text-[var(--tv-ink-2)] w-4 shrink-0" title={s.sex === "F" ? "Female" : "Male"}>{s.sex}</span>
      <ArrowRight className="h-4 w-4 text-[var(--tv-ink-3)] shrink-0" strokeWidth={2.2} />
    </button>
  );
}

/* ---------- sortable roster (one section) ---------- */
function SortRow({ s, onOpen, onTransfer }: { s: StudentRow; onOpen: () => void; onTransfer: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.85 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} className={`trow ${isDragging ? "trow--drag" : ""}`} {...attributes}>
      <span className="grip" {...listeners} aria-label={`Reorder ${s.fullName} (drag or use arrow keys)`} role="button" tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (listeners as { onKeyDown?: (e: React.KeyboardEvent) => void }).onKeyDown?.(e as unknown as React.KeyboardEvent); } }}>
        <GripHint />
      </span>
      <button type="button" className="min-w-0 flex-1 flex items-center gap-2.5 text-left" onClick={onOpen}>
        <span className="tv-num text-[11px] w-7 text-center shrink-0 text-[var(--tv-ink-3)]">{String(s.rollNumber).padStart(2, "0")}</span>
        <TAvatar name={s.fullName} color={s.avatarColor} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-[700] text-[13px]">{s.fullName}</span>
          <span className="block truncate text-[11px] text-[var(--tv-ink-3)]">{s.id}{s.guardianPhone ? ` · ☏ ${s.guardianPhone}` : ""}</span>
        </span>
        {s.status !== "ACTIVE" && <TChip tone={STATUS_TONE[s.status] ?? "mute"}>{STATUS_LABEL[s.status] ?? s.status}</TChip>}
      </button>
      <button type="button" className="tbtn tbtn--ghost tbtn--sm tbtn--ico" title="Transfer student to another class" aria-label={`Transfer ${s.fullName} to another class`}
        onClick={() => onTransfer()}><ArrowUpDown className="h-[13px] w-[13px]" strokeWidth={2.2} /></button>
      <ArrowRight className="h-4 w-4 text-[var(--tv-ink-3)] shrink-0" strokeWidth={2.2} />
    </div>
  );
}

function Roster({ sectionId, label, yearId, gradeSectionOptions }: {
  sectionId: string; label: string; yearId: string; gradeSectionOptions: { id: string; label: string }[];
}) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [order, setOrder] = useState<StudentRow[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [transferFor, setTransferFor] = useState<StudentRow | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const roster = useQuery<{ students: StudentRow[] }>({
    queryKey: ["dm4-students", yearId, null, sectionId, ""],
    queryFn: () => api<{ students: StudentRow[] }>(`/api/dm/students?yearId=${encodeURIComponent(yearId)}&sectionId=${sectionId}`),
  });
  const rows = order ?? roster.data?.students ?? [];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const save = useMutation({
    mutationFn: (ordered: StudentRow[]) =>
      api("/api/dm/students", { method: "POST", body: JSON.stringify({ sectionId, orderedIds: ordered.map((r) => r.id) }) }),
    onSuccess: (_d, ordered) => {
      setOrder(ordered.map((r, i) => ({ ...r, rollNumber: i + 1 })));
      setDirty(false);
      toast({ title: "Roster saved", description: `${label} roll numbers rewritten 1–${ordered.length}.` });
    },
    onError: (e) => toast({ title: "Could not save order", description: (e as Error).message, variant: "destructive" }),
  });

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const next = [...rows];
    const from = next.findIndex((r) => r.id === active.id);
    const to = next.findIndex((r) => r.id === over.id);
    if (from < 0 || to < 0) return;
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setOrder(next);
    setDirty(true);
  }
  function nudge(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
    setDirty(true);
  }

  const girls = rows.filter((r) => r.sex === "F").length;

  return (
    <div className="mt-4">
      <div className="tbar mb-3">
        <TGem icon={Users} sm soft />
        <span className="font-[800] font-bricolage text-[14px] truncate">{label}</span>
        <TChip tone="mute">{rows.length} students</TChip>
        <TChip tone="info">{girls} F · {rows.length - girls} M</TChip>
        <span className="flex-1" />
        {dirty && <TBtn size="sm" icon={ChevronsDown} busy={save.isPending} onClick={() => save.mutate(rows)}>Save order</TBtn>}
        {dirty && <TBtn size="sm" variant="ghost" onClick={() => { setOrder(null); setDirty(false); }}>Discard</TBtn>}
      </div>
      <div className="text-[11px] font-[600] text-[var(--tv-ink-3)] mb-2">
        Drag the grip to reorder — or use the ↑ ↓ keys on a row. Order is saved as roll numbers.
      </div>
      <div ref={scrollRef} className="flex flex-col gap-2 max-h-[62vh] overflow-y-auto tv-scroll pr-1">
        {roster.isLoading ? (
          Array.from({ length: 8 }).map((_, i) => <TSkel key={i} h={58} />)
        ) : rows.length ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={onDragEnd}>
            <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
              {rows.map((s, i) => (
                <div key={s.id} className="flex items-center gap-1">
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button type="button" className="tbtn tbtn--ghost tbtn--sm !h-[18px] !w-[24px] !rounded-lg" aria-label={`Move ${s.fullName} up`} disabled={i === 0} onClick={() => nudge(i, -1)}><ChevronsUp className="h-3 w-3" strokeWidth={2.6} /></button>
                    <button type="button" className="tbtn tbtn--ghost tbtn--sm !h-[18px] !w-[24px] !rounded-lg" aria-label={`Move ${s.fullName} down`} disabled={i === rows.length - 1} onClick={() => nudge(i, 1)}><ChevronsDown className="h-3 w-3" strokeWidth={2.6} /></button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <SortRow s={s} onOpen={() => nav.navigate("dm-student", { studentId: s.id, yearId })} onTransfer={() => setTransferFor(s)} />
                  </div>
                </div>
              ))}
            </SortableContext>
          </DndContext>
        ) : (
          <TEmpty icon={Users} cap="Empty class" sub="No students enrolled in this section yet." />
        )}
      </div>
      <TransferDialog student={transferFor} onClose={() => setTransferFor(null)} yearId={yearId} options={gradeSectionOptions.filter((o) => o.id !== sectionId)} />
    </div>
  );
}

/* ---------- transfer between sections ---------- */
function TransferDialog({ student, onClose, yearId, options }: {
  student: StudentRow | null; onClose: () => void; yearId: string; options: { id: string; label: string }[];
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [target, setTarget] = useState("");
  const [prevStudent, setPrevStudent] = useState(student);
  if (student !== prevStudent) {
    setPrevStudent(student);
    setTarget("");
  }
  const go = useMutation({
    mutationFn: () => api("/api/dm/students", { method: "PATCH", body: JSON.stringify({ studentId: student!.id, toSectionId: target, yearId }) }),
    onSuccess: () => {
      toast({ title: "Student transferred", description: `${student!.fullName} moved to ${options.find((o) => o.id === target)?.label}.` });
      qc.invalidateQueries({ queryKey: ["dm4-students"] });
      onClose();
    },
    onError: (e) => toast({ title: "Transfer failed", description: (e as Error).message, variant: "destructive" }),
  });
  return (
    <TDialog open={!!student} onOpenChange={(v) => !v && onClose()} icon={ArrowRight} title={`Transfer ${student?.fullName ?? ""}`} sub={`${student?.sectionLabel ?? ""} · ${yearId}`} zone="teal"
      footer={<>
        <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
        <TBtn disabled={!target} busy={go.isPending} onClick={() => go.mutate()}>Transfer</TBtn>
      </>}>
      {options.length ? (
        <TField label="Destination class" type="select" value={target} onChange={setTarget}
          options={[{ value: "", label: "Choose a class…" }, ...options.map((o) => ({ value: o.id, label: o.label }))]} />
      ) : (
        <TEmpty cap="No other classes" sub="Create another section in this grade first." />
      )}
      <TChip tone="warn">The next free roll number is assigned automatically.</TChip>
    </TDialog>
  );
}

/* ---------- add student (single) ---------- */
function AddStudentDialog({ open, onOpenChange, yearId, grades }: { open: boolean; onOpenChange: (v: boolean) => void; yearId: string; grades: GradeRow[] }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [sex, setSex] = useState("M");
  const [gradeLevel, setGradeLevel] = useState("");
  const [section, setSection] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [made, setMade] = useState<{ name: string; id: string; class: string; accessCode?: string; tempPassword?: string }[]>([]);
  const [prevOpen, setPrevOpen] = useState(false);
  const [prevGrades, setPrevGrades] = useState(grades);
  if ((open && !prevOpen) || (grades !== prevGrades && open)) {
    setPrevOpen(open);
    setPrevGrades(grades);
    setMade([]); setFullName(""); setGuardianName(""); setGuardianPhone(""); setGradeLevel(String(grades[0]?.level ?? "")); setSection(grades[0]?.sections[0]?.id ?? "");
  } else if (prevOpen !== open) {
    setPrevOpen(open);
  }

  const sections = grades.find((g) => String(g.level) === gradeLevel)?.sections ?? [];
  const go = useMutation({
    mutationFn: () =>
      api<{ created: { name: string; id: string; class: string; accessCode?: string; tempPassword?: string }[]; skipped: { name: string; reason: string }[] }>("/api/admin/people", {
        method: "POST",
        body: JSON.stringify({ kind: "students", yearId, students: [{ fullName: fullName.trim(), sex, gradeLevel: Number(gradeLevel), section, guardianName: guardianName || undefined, guardianPhone: guardianPhone || undefined }] }),
      }),
    onSuccess: (res) => {
      setMade(res.created);
      qc.invalidateQueries({ queryKey: ["dm4-students"] });
      qc.invalidateQueries({ queryKey: ["dm4-overview"] });
      if (res.created.length) toast({ title: "Student enrolled", description: `${res.created[0].name} → ${res.created[0].class}.` });
      else toast({ title: "Not enrolled", description: res.skipped[0]?.reason ?? "Check the details.", variant: "destructive" });
    },
    onError: (e) => toast({ title: "Could not enroll", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={UserPlus} title="Add Student" sub={`Enrolls into ${yearId || "the selected year"}`} zone="teal"
      footer={made.length ? <TBtn onClick={() => onOpenChange(false)}>Done</TBtn> : (
        <>
          <TBtn variant="ghost" onClick={() => onOpenChange(false)}>Cancel</TBtn>
          <TBtn disabled={!fullName.trim() || !gradeLevel || !section} busy={go.isPending} onClick={() => go.mutate()}>Enroll</TBtn>
        </>
      )}>
      {made.length ? (
        <div className="flex flex-col gap-3">
          {made.map((m) => (
            <div key={m.id} className="tcard p-4">
              <p className="font-[800] font-bricolage text-[14px]">{m.name}</p>
              <p className="tv-sub">{m.id} · {m.class}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {m.accessCode && <TChip tone="zone" dot>code {m.accessCode}</TChip>}
                {m.tempPassword && <TChip tone="warn">password {m.tempPassword}</TChip>}
              </div>
              <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)] mt-2">Share these once — the student signs in with the school name + access code.</p>
            </div>
          ))}
        </div>
      ) : (
        <>
          <TField label="Full name" value={fullName} onChange={setFullName} placeholder="e.g. Abebe Kebede Tesfaye" />
          <div className="grid grid-cols-2 gap-3">
            <TField label="Sex" type="select" value={sex} onChange={setSex} options={[{ value: "M", label: "Male" }, { value: "F", label: "Female" }]} />
            <TField label="Grade" type="select" value={gradeLevel} onChange={(v) => { setGradeLevel(v); setSection(grades.find((g) => String(g.level) === v)?.sections[0]?.id ?? ""); }}
              options={grades.map((g) => ({ value: String(g.level), label: g.name }))} />
          </div>
          <TField label="Class" type="select" value={section} onChange={setSection}
            options={sections.length ? sections.map((s) => ({ value: s.id, label: s.label })) : [{ value: "", label: "No classes in this grade" }]} />
          <div className="grid grid-cols-2 gap-3">
            <TField label="Guardian name (optional)" value={guardianName} onChange={setGuardianName} />
            <TField label="Guardian phone (optional)" value={guardianPhone} onChange={setGuardianPhone} placeholder="+251…" />
          </div>
        </>
      )}
    </TDialog>
  );
}

/* ---------- bulk import (paste rows) ---------- */
function ImportDialog({ open, onOpenChange, yearId, grades }: { open: boolean; onOpenChange: (v: boolean) => void; yearId: string; grades: GradeRow[] }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [paste, setPaste] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [section, setSection] = useState("");
  const [result, setResult] = useState<{ created: { name: string; id: string; class: string; accessCode?: string; tempPassword?: string }[]; skipped: { name: string; reason: string }[] } | null>(null);
  const [prevOpen, setPrevOpen] = useState(false);
  const [prevGrades, setPrevGrades] = useState(grades);
  if ((open && !prevOpen) || (grades !== prevGrades && open)) {
    setPrevOpen(open);
    setPrevGrades(grades);
    setResult(null); setPaste(""); setGradeLevel(String(grades[0]?.level ?? "")); setSection(grades[0]?.sections[0]?.id ?? "");
  } else if (prevOpen !== open) {
    setPrevOpen(open);
  }
  const sections = grades.find((g) => String(g.level) === gradeLevel)?.sections ?? [];

  /* accepts "Full Name", "Full Name, F", "Full Name , F" per line */
  const parsed = useMemo(() =>
    paste.split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
      const [name, sex = "M"] = line.split(",").map((p) => p.trim());
      return { fullName: name, sex: sex.toUpperCase().startsWith("F") ? "F" : "M" };
    }), [paste]);

  const go = useMutation({
    mutationFn: () =>
      api<{ created: { name: string; id: string; class: string; accessCode?: string; tempPassword?: string }[]; skipped: { name: string; reason: string }[] }>("/api/admin/people", {
        method: "POST",
        body: JSON.stringify({ kind: "students", yearId, students: parsed.map((p) => ({ ...p, gradeLevel: Number(gradeLevel), section })) }),
      }),
    onSuccess: (res) => {
      setResult(res);
      qc.invalidateQueries({ queryKey: ["dm4-students"] });
      qc.invalidateQueries({ queryKey: ["dm4-overview"] });
      toast({ title: `Imported ${res.created.length}`, description: res.skipped.length ? `${res.skipped.length} skipped.` : "All rows enrolled." });
    },
    onError: (e) => toast({ title: "Import failed", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={Download} title="Import Students" sub={`Paste a roster into ${yearId || "the selected year"}`} zone="teal" size="lg"
      footer={result ? <TBtn onClick={() => onOpenChange(false)}>Done</TBtn> : (
        <>
          <TBtn variant="ghost" onClick={() => onOpenChange(false)}>Cancel</TBtn>
          <TBtn disabled={!parsed.length || !section} busy={go.isPending} onClick={() => go.mutate()}>Enroll {parsed.length || ""}</TBtn>
        </>
      )}>
      {result ? (
        <div className="flex flex-col gap-3">
          {result.created.length > 0 && (
            <div className="tcard p-4 flex flex-col gap-2">
              <p className="tv-eyebrow">{result.created.length} enrolled</p>
              {result.created.map((m) => (
                <div key={m.id} className="flex items-center gap-2 flex-wrap">
                  <TChip tone="ok" dot>{m.name}</TChip>
                  <span className="text-[11px] text-[var(--tv-ink-3)]">{m.class}</span>
                  {m.accessCode && <span className="text-[10.5px] font-[700] tv-num">{m.accessCode}</span>}
                  {m.tempPassword && <span className="text-[10.5px] font-[600] text-[var(--tv-ink-3)]">{m.tempPassword}</span>}
                </div>
              ))}
            </div>
          )}
          {result.skipped.length > 0 && (
            <div className="terr">
              <p className="cap">{result.skipped.length} skipped</p>
              {result.skipped.map((s, i) => <p key={i} className="sub">{s.name} — {s.reason}</p>)}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TField label="Grade" type="select" value={gradeLevel} onChange={(v) => { setGradeLevel(v); setSection(grades.find((g) => String(g.level) === v)?.sections[0]?.id ?? ""); }}
              options={grades.map((g) => ({ value: String(g.level), label: g.name }))} />
            <TField label="Class" type="select" value={section} onChange={setSection}
              options={sections.length ? sections.map((s) => ({ value: s.id, label: s.label })) : [{ value: "", label: "No classes" }]} />
          </div>
          <TField label={`Names — one per line (${parsed.length} parsed)`} type="textarea" rows={8} value={paste} onChange={setPaste}
            placeholder={"Abebe Kebede, M\nSelamawit Girma, F\nDawit Haile"} hint={`Optional sex after a comma. All rows enroll into ${section || "the chosen class"} of ${yearId || "the selected year"}.`} />
        </>
      )}
    </TDialog>
  );
}

/* ---------- add grade ---------- */
function AddGradeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [level, setLevel] = useState("");
  const [name, setName] = useState("");
  const [stream, setStream] = useState("General");
  const [prevOpen, setPrevOpen] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) { setLevel(""); setName(""); setStream("General"); }
  }
  const go = useMutation({
    mutationFn: () => api("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: Number(level), name: name.trim() || `Grade ${level}`, stream }) }),
    onSuccess: () => {
      toast({ title: "Grade added", description: `Grade ${level} created.` });
      qc.invalidateQueries({ queryKey: ["dm4-students"] });
      onOpenChange(false);
    },
    onError: (e) => toast({ title: "Could not add grade", description: (e as Error).message, variant: "destructive" }),
  });
  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={Plus} title="Add Grade" sub="A new vertical in the school" zone="teal"
      footer={<>
        <TBtn variant="ghost" onClick={() => onOpenChange(false)}>Cancel</TBtn>
        <TBtn disabled={!level} busy={go.isPending} onClick={() => go.mutate()}>Create</TBtn>
      </>}>
      <TField label="Level (9, 10, 11…)" type="number" value={level} onChange={setLevel} min={1} max={14} />
      <TField label="Display name (optional)" value={name} onChange={setName} placeholder={`Grade ${level || "…"}`} />
      <TField label="Stream" type="select" value={stream} onChange={setStream}
        options={["General", "Natural Science", "Social Science", "Preparatory"].map((s) => ({ value: s, label: s }))} />
    </TDialog>
  );
}

/* ---------- add section key + dialog ---------- */
function AddSectionKey({ gradeId, yearId, onDone }: { gradeId: string; yearId: string; onDone: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="tkey tkey--add" onClick={() => setOpen(true)} aria-label="Add section">+ Add Section</button>
      <AddSectionDialog open={open} onOpenChange={setOpen} gradeId={gradeId} yearId={yearId} onDone={onDone} />
    </>
  );
}
function AddSectionDialog({ open, onOpenChange, gradeId, yearId, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; gradeId: string; yearId: string; onDone: (id: string) => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [prevOpen, setPrevOpen] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setName("");
  }
  const go = useMutation({
    mutationFn: () => api<{ id: string }>("/api/admin/sections", { method: "POST", body: JSON.stringify({ gradeId, name }) }),
    onSuccess: (res) => {
      toast({ title: "Class created", description: `${res.id} is ready for enrollment.` });
      qc.invalidateQueries({ queryKey: ["dm4-students"] });
      onOpenChange(false);
      onDone(res.id);
    },
    onError: (e) => toast({ title: "Could not create class", description: (e as Error).message, variant: "destructive" }),
  });
  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={Plus} title="Add Section" sub={`A new class under this grade · ${yearId}`} zone="teal"
      footer={<>
        <TBtn variant="ghost" onClick={() => onOpenChange(false)}>Cancel</TBtn>
        <TBtn disabled={!/^[A-Za-z]{1,2}$/.test(name.trim())} busy={go.isPending} onClick={() => go.mutate()}>Create</TBtn>
      </>}>
      <TField label="Section letter (A, B, C…)" value={name} onChange={(v) => setName(v.toUpperCase())} placeholder="D" hint="1–2 letters. The class id becomes e.g. 11D." />
    </TDialog>
  );
}
