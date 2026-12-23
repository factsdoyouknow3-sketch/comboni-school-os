"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis, restrictToParentElement } from "@dnd-kit/modifiers";
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowUpDown, ChevronRight, GraduationCap, GripVertical, Layers, Plus, Save, UserPlus, Users, X,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DmAvatar, DmButton, DmEmpty, DmError, DmPill, DmScreen, DmSearch, DmSkeleton, DmTile3D,
  STATUS_TONE, fmtNum, type Zone,
} from "./dm-kit";
import { DmYearPicker } from "./dm-year-picker";

/* ============================================================
   DM STUDENTS — the year-scoped roster hub.
   Grades as big 3D buttons → sections as 3D chips → sortable
   roster (drag-drop with keyboard alternative) → profile.
   Add grade / add section / add student / transfer, all live.
   ============================================================ */

type YearsResp = { years: { id: string; name: string; isCurrent: boolean }[] };
type ListResp = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
  grades: {
    id: string; level: number; name: string; stream: string; students: number;
    sections: { id: string; name: string; label: string; room: string | null; classTeacher: string | null; students: number }[];
  }[];
  students: {
    id: string; fullName: string; sex: "M" | "F"; status: string; avatarColor: string | null; email: string | null;
    sectionId: string; sectionLabel: string; gradeLevel: number; rollNumber: number | null;
    guardianPhone: string | null; guardianName: string | null;
  }[];
  total: number;
};

export function DmStudents({ focus }: { focus?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [yearId, setYearId] = React.useState<string>("");
  const [gradeId, setGradeId] = React.useState<string | null>(null);
  const [sectionId, setSectionId] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [reorderIds, setReorderIds] = React.useState<string[] | null>(null);
  const [showAdd, setShowAdd] = React.useState(focus === "add");

  const { data, isLoading, isError, refetch } = useQuery<ListResp>({
    queryKey: ["dm-students", yearId, q],
    queryFn: () => {
      const p = new URLSearchParams();
      if (yearId) p.set("yearId", yearId);
      if (q.trim()) p.set("q", q.trim());
      return api<ListResp>(`/api/dm/students?${p}`);
    },
    staleTime: 10_000,
  });
  const { data: yr } = useQuery<YearsResp>({
    queryKey: ["dm-years-quick"],
    queryFn: () => api<YearsResp>("/api/dm/years"),
    staleTime: 60_000,
  });

  /* effective year: explicit choice, else current from the server */
  const activeYear = yearId || data?.yearId || "";
  const searching = q.trim().length > 0;
  const grade = gradeId ? data?.grades.find((g) => g.id === gradeId) ?? null : null;
  const section = sectionId ? grade?.sections.find((s) => s.id === sectionId) ?? null : null;

  /* the roster in view: search results win, then section, then grade */
  const roster = React.useMemo(() => {
    if (searching) return data?.students ?? [];
    if (sectionId) return (data?.students ?? []).filter((s) => s.sectionId === sectionId);
    if (gradeId) return (data?.students ?? []).filter((s) => s.gradeLevel === Number(gradeId));
    return [];
  }, [data, searching, sectionId, gradeId]);

  const yearCount = (data?.grades ?? []).reduce((n, g) => n + g.students, 0);

  /* ---------- mutations ---------- */
  const saveOrder = useMutation({
    mutationFn: (orderedIds: string[]) =>
      api("/api/dm/students", { method: "POST", body: JSON.stringify({ sectionId: sectionId, orderedIds }) }),
    onSuccess: () => {
      setReorderIds(null);
      qc.invalidateQueries({ queryKey: ["dm-students"] });
      toast({ title: "Roster order saved", description: "Roll numbers updated." });
    },
    onError: (e: Error) => toast({ title: "Could not save order", description: e.message, variant: "destructive" }),
  });

  const transfer = useMutation({
    mutationFn: (v: { studentId: string; toSectionId: string }) =>
      api("/api/dm/students", { method: "PATCH", body: JSON.stringify({ ...v, yearId: activeYear }) }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["dm-students"] });
      toast({ title: "Student transferred", description: `Moved to ${data?.grades.flatMap((g) => g.sections).find((s) => s.id === v.toSectionId)?.label ?? v.toSectionId}.` });
    },
    onError: (e: Error) => toast({ title: "Transfer failed", description: e.message, variant: "destructive" }),
  });

  const listIds = reorderIds ?? roster.map((s) => s.id);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = listIds.indexOf(String(active.id));
    const newIdx = listIds.indexOf(String(over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    setReorderIds(arrayMove(listIds, oldIdx, newIdx));
  }

  /* keyboard-accessible move for the focused row */
  function moveBy(id: string, delta: -1 | 1) {
    const idx = listIds.indexOf(id);
    const to = Math.min(Math.max(idx + delta, 0), listIds.length - 1);
    if (idx === to) return;
    setReorderIds(arrayMove(listIds, idx, to));
  }

  const dirty = reorderIds != null && JSON.stringify(reorderIds) !== JSON.stringify(roster.map((s) => s.id));

  return (
    <DmScreen
      zone="teal"
      overline="Students · Roster"
      title={section ? section.label : grade ? grade.name : "Students"}
      icon={Users}
      onBack={sectionId ? () => setSectionId(null) : gradeId ? () => setGradeId(null) : undefined}
      backLabel={sectionId ? "Back to sections" : "Back to grades"}
      pills={
        <>
          <DmYearPicker years={yr?.years ?? data?.years ?? []} value={activeYear} onChange={(y) => { setYearId(y); setGradeId(null); setSectionId(null); }} />
          {data && <DmPill tone="mute">{fmtNum(searching ? data.total : yearCount)} enrolled</DmPill>}
        </>
      }
    >
      {/* ---------- toolbar: search + add ---------- */}
      <section className="flex gap-2 items-center dmv-rise" aria-label="Roster tools">
        <DmSearch value={q} onChange={(v) => setQ(v)} placeholder="Search name or code…" id="dm-students-search" />
        <DmButton icon={UserPlus} onClick={() => setShowAdd(true)} className="shrink-0" title="Enroll students">Add</DmButton>
      </section>

      {isError && <DmError onRetry={refetch} message="The roster could not load" />}

      {/* ---------- search results (flat) ---------- */}
      {searching && (
        <RosterList
          ids={listIds}
          students={roster}
          onOpen={(id) => nav.navigate("dm-student", { studentId: id, yearId: activeYear })}
          searching
          reorderMode={false}
        />
      )}

      {/* ---------- grade grid ---------- */}
      {!searching && !gradeId && (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 dmv-rise-2" aria-label="Grades">
          {isLoading && Array.from({ length: 4 }).map((_, i) => <DmSkeleton key={i} h={118} />)}
          {data?.grades.map((g) => (
            <DmTile3D
              key={g.id}
              zone={(["teal", "honey", "iris", "coral"] as Zone[])[(g.level - 9 + 4) % 4]}
              numeral={g.level}
              label={g.name}
              sub={`${fmtNum(g.students)} students · ${g.sections.length} section${g.sections.length === 1 ? "" : "s"}`}
              tail={<Layers className="h-4 w-4 text-[color:var(--z)]" strokeWidth={2.2} />}
              onClick={() => setGradeId(g.id)}
            />
          ))}
          <AddGradeTile onCreated={() => qc.invalidateQueries({ queryKey: ["dm-students"] })} existingLevels={(data?.grades ?? []).map((g) => g.level)} />
        </section>
      )}

      {/* ---------- sections of a grade ---------- */}
      {!searching && gradeId && !sectionId && grade && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 dmv-rise-2" aria-label="Sections">
            {grade.sections.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setSectionId(s.id)}
                className={cn("dmg3 dmg3--md dmv-press", `dmv--${(["teal", "honey", "iris", "coral"] as Zone[])[(grade.level - 9) % 4]}`)}
                aria-label={`Section ${s.label} — ${s.students} students`}
              >
                <span className="dmg3-num !text-[30px]">{s.name}</span>
                <span className="dmv-title text-[14px] text-[color:var(--dmc-ink)]">Grade {grade.level}{s.name}</span>
                <span className="text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">
                  {fmtNum(s.students)} students{s.classTeacher ? ` · ${s.classTeacher}` : ""}
                </span>
                <ChevronRight className="absolute right-3 top-3 h-4 w-4 text-[color:var(--z)]" strokeWidth={2.4} />
              </button>
            ))}
            <AddSectionTile
              gradeId={grade.id}
              gradeLabel={grade.name}
              onCreated={() => qc.invalidateQueries({ queryKey: ["dm-students"] })}
            />
          </div>
          <button
            onClick={() => setGradeId(null)}
            className="dmc dmc--flat dmc--pill mx-auto flex items-center gap-1.5 px-4 py-2 text-[11.5px] font-bold text-[color:var(--dmc-ink2)] dmv-press"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.4} /> Close grade
          </button>
        </>
      )}

      {/* ---------- roster of a section ---------- */}
      {!searching && sectionId && section && (
        <>
          <div className="flex flex-wrap items-center gap-2 dmv-rise-2" aria-label="Section meta">
            <DmPill tone="mute" dot>{fmtNum(section.students)} students</DmPill>
            {section.classTeacher && <DmPill tone="info">{section.classTeacher}</DmPill>}
            {section.room && <DmPill>Room {section.room}</DmPill>}
            <div className="min-w-0 flex-1" />
            <DmButton
              variant={reorderIds == null ? "ghost" : "solid"}
              icon={dirty ? Save : ArrowUpDown}
              size="sm"
              onClick={() => {
                if (reorderIds == null) setReorderIds(roster.map((s) => s.id));
                else if (dirty && reorderIds) saveOrder.mutate(reorderIds);
                else setReorderIds(null);
              }}
              busy={saveOrder.isPending}
              title="Reorder the roster (drag rows, or focus a row and use ↑/↓)"
            >
              {reorderIds == null ? "Reorder" : dirty ? "Save order" : "Done"}
            </DmButton>
          </div>

          <div className="dmc p-2 sm:p-3 dmv-rise-2">
            {isLoading ? (
              <div className="space-y-1.5 p-2">{Array.from({ length: 6 }).map((_, i) => <DmSkeleton key={i} h={52} />)}</div>
            ) : roster.length === 0 ? (
              <DmEmpty icon={UserPlus} title="No students here yet" hint="Enroll the first student into this section." action={<DmButton icon={Plus} size="sm" onClick={() => setShowAdd(true)}>Add student</DmButton>} />
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} modifiers={[restrictToVerticalAxis, restrictToParentElement]}>
                <SortableContext items={listIds} strategy={verticalListSortingStrategy}>
                  <ul className="dmv-scroll max-h-[62vh]" aria-label={`${section.label} roster`}>
                    {listIds.map((id, i) => {
                      const st = roster.find((s) => s.id === id);
                      if (!st) return null;
                      return (
                        <RosterRow
                          key={id}
                          student={st}
                          index={reorderIds ? i + 1 : st.rollNumber ?? i + 1}
                          reorderMode={reorderIds != null}
                          sections={(data?.grades ?? []).flatMap((g) => g.sections)}
                          onOpen={() => nav.navigate("dm-student", { studentId: id, yearId: activeYear })}
                          onTransfer={(to) => transfer.mutate({ studentId: id, toSectionId: to })}
                          onMove={reorderIds != null ? (d) => moveBy(id, d) : undefined}
                          transferBusy={transfer.isPending && transfer.variables?.studentId === id}
                        />
                      );
                    })}
                  </ul>
                </SortableContext>
              </DndContext>
            )}
          </div>
          {reorderIds != null && (
            <p className="text-center text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">
              Drag the grip · or focus a row and press ↑ / ↓ · Save writes the new roll numbers
            </p>
          )}
        </>
      )}

      {/* ---------- add student dialog ---------- */}
      <AddStudentDialog
        open={showAdd}
        onOpenChange={setShowAdd}
        grades={data?.grades ?? []}
        yearId={activeYear}
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["dm-students"] });
          qc.invalidateQueries({ queryKey: ["dm-overview"] });
        }}
      />
    </DmScreen>
  );
}

/* ================= roster row (sortable) ================= */
function RosterRow({ student, index, reorderMode, onOpen, onTransfer, onMove, sections, transferBusy }: {
  student: ListResp["students"][number];
  index: number;
  reorderMode: boolean;
  sections: { id: string; label: string }[];
  onOpen: () => void;
  onTransfer: (toSectionId: string) => void;
  onMove?: (delta: -1 | 1) => void;
  transferBusy?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: student.id });
  const [xfer, setXfer] = React.useState(false);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("dmr", isDragging && "z-20 opacity-60")}
    >
      {reorderMode ? (
        <button
          className="dmg-em dmg-em--sm shrink-0 cursor-grab touch-none active:cursor-grabbing"
          aria-label={`Reorder ${student.fullName}`}
          {...attributes}
          {...listeners}
          type="button"
        >
          <GripVertical className="h-[14px] w-[14px]" strokeWidth={2.2} />
        </button>
      ) : (
        <span className="dmv-num w-7 shrink-0 text-center text-[11px] font-bold text-[color:var(--dmc-ink3)]">{index}</span>
      )}
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" type="button" aria-label={`Open ${student.fullName}`}>
        <DmAvatar name={student.fullName} color={student.avatarColor} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-[color:var(--dmc-ink)]">{student.fullName}</span>
          <span className="dmv-num block truncate text-[10px] text-[color:var(--dmc-ink3)]">
            {student.id} · {student.sectionLabel}
          </span>
        </span>
      </button>
      <DmPill tone={STATUS_TONE[student.status] ?? "mute"} className="hidden sm:inline-flex shrink-0">{student.status}</DmPill>
      <DmPill className="shrink-0 !px-2">{student.sex}</DmPill>
      {onMove && (
        <span className="flex flex-col gap-0.5 shrink-0">
          <button className="dmb dmb--ghost dmb--ico !min-h-[18px] !w-[22px] !min-w-[22px] !rounded-md" onClick={() => onMove(-1)} aria-label={`Move ${student.fullName} up`} type="button">
            <span className="text-[9px]">▲</span>
          </button>
          <button className="dmb dmb--ghost dmb--ico !min-h-[18px] !w-[22px] !min-w-[22px] !rounded-md" onClick={() => onMove(1)} aria-label={`Move ${student.fullName} down`} type="button">
            <span className="text-[9px]">▼</span>
          </button>
        </span>
      )}
      {reorderMode ? (
        <span className="dmv-num shrink-0 text-[11px] font-bold text-[color:var(--z)]">#{index}</span>
      ) : (
        <button
          className="dmb dmb--ghost dmb--ico shrink-0"
          onClick={() => setXfer(true)}
          aria-label={`Transfer ${student.fullName}`}
          title="Transfer to another section"
          type="button"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={2.2} />
        </button>
      )}

      <AlertDialog open={xfer} onOpenChange={setXfer}>
        <AlertDialogContent className="rounded-[24px] border p-0 overflow-hidden"
          style={{ background: "var(--dmc-base)", borderColor: "color-mix(in srgb, #0e9488 30%, transparent)" }}
        >
          <AlertDialogHeader className="p-4 pb-2">
            <AlertDialogTitle className="dmv-title text-[16px]">Transfer {student.fullName}</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px] text-[color:var(--dmc-ink2)]">
              Moves the student now; roll numbers adjust automatically. {transferBusy ? "Working…" : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="dmv-scroll max-h-[320px] overflow-y-auto px-4 pb-2">
            {sections.filter((s) => s.id !== student.sectionId).map((s) => (
              <button
                key={s.id}
                className="dmr"
                onClick={() => { onTransfer(s.id); setXfer(false); }}
                type="button"
              >
                <span className="dmg-em dmg-em--sm"><GraduationCap className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
                <span className="flex-1 text-[13px] font-bold text-[color:var(--dmc-ink)]">{s.label}</span>
                <ChevronRight className="h-4 w-4 text-[color:var(--dmc-ink3)]" strokeWidth={2.2} />
              </button>
            ))}
          </div>
          <AlertDialogFooter className="p-3 pt-0">
            <AlertDialogCancel className="rounded-[14px]">Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

/* ================= plain list (search results) ================= */
function RosterList({ ids, students, onOpen, searching, reorderMode }: {
  ids: string[]; students: ListResp["students"][number][]; onOpen: (id: string) => void; searching: boolean; reorderMode: boolean;
}) {
  if (searching && students.length === 0) {
    return <DmEmpty title="No matches" hint="Try a name or a student code like ST-2026-0007." />;
  }
  return (
    <div className="dmc p-2 sm:p-3 dmv-rise-2">
      <ul className="dmv-scroll max-h-[68vh]">
        {ids.map((id, i) => {
          const st = students.find((s) => s.id === id);
          if (!st) return null;
          return (
            <li key={id} className="dmr">
              <span className="dmv-num w-7 shrink-0 text-center text-[11px] font-bold text-[color:var(--dmc-ink3)]">{i + 1}</span>
              <button onClick={() => onOpen(id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" type="button">
                <DmAvatar name={st.fullName} color={st.avatarColor} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-[color:var(--dmc-ink)]">{st.fullName}</span>
                  <span className="dmv-num block truncate text-[10px] text-[color:var(--dmc-ink3)]">{st.id} · {st.sectionLabel}</span>
                </span>
              </button>
              <DmPill tone={STATUS_TONE[st.status] ?? "mute"} className="hidden sm:inline-flex shrink-0">{st.status}</DmPill>
              <DmPill className="shrink-0 !px-2">{st.sex}</DmPill>
            </li>
          );
        })}
      </ul>
      {!reorderMode && <p className="px-2 pt-2 text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">{students.length} match{students.length === 1 ? "" : "es"}</p>}
    </div>
  );
}

/* ================= add grade tile ================= */
function AddGradeTile({ onCreated, existingLevels }: { onCreated: () => void; existingLevels: number[] }) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [level, setLevel] = React.useState("");
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function create() {
    const lv = Number(level);
    if (!Number.isInteger(lv) || lv < 1 || lv > 14) { toast({ title: "Level must be 1–14", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: lv, name: name || undefined }) });
      toast({ title: `Grade ${lv} added`, description: "It is now available everywhere." });
      setOpen(false); setLevel(""); setName("");
      onCreated();
    } catch (e) {
      toast({ title: "Could not add grade", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="dmg3 !items-center !justify-center !min-h-[86px] dmv--smoke" aria-label="Add a grade" type="button">
        <span className="dmg-em"><Plus className="h-[18px] w-[18px]" strokeWidth={2.4} /></span>
        <span className="dmv-title text-[14px] text-[color:var(--dmc-ink)]">Add Grade</span>
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="rounded-[24px] border p-0 overflow-hidden" style={{ background: "var(--dmc-base)", borderColor: "color-mix(in srgb, #6f6a80 30%, transparent)" }}>
          <AlertDialogHeader className="p-4 pb-2">
            <AlertDialogTitle className="dmv-title text-[16px]">Add a grade</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px] text-[color:var(--dmc-ink2)]">A new level for the school (e.g. Grade 13 for a bridging year).</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2.5 px-4 pb-3 sm:grid-cols-2">
            <div>
              <label className="dmf-label" htmlFor="ng-level">Level</label>
              <input id="ng-level" className="dmf" type="number" min={1} max={14} value={level} onChange={(e) => setLevel(e.target.value)} placeholder="13" />
            </div>
            <div>
              <label className="dmf-label" htmlFor="ng-name">Name (optional)</label>
              <input id="ng-name" className="dmf" value={name} onChange={(e) => setName(e.target.value)} placeholder="Grade 13" />
            </div>
          </div>
          {existingLevels.length > 0 && <p className="px-4 pb-2 text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">Existing: {existingLevels.join(", ")}</p>}
          <AlertDialogFooter className="flex-row gap-2 p-3 pt-0">
            <AlertDialogCancel className="rounded-[14px]">Cancel</AlertDialogCancel>
            <AlertDialogAction className="rounded-[14px]" onClick={create} disabled={busy}>{busy ? "Adding…" : "Add grade"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/* ================= add section tile ================= */
function AddSectionTile({ gradeId, gradeLabel, onCreated }: { gradeId: string; gradeLabel: string; onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function create() {
    const n = name.trim().toUpperCase();
    if (!/^[A-Z]{1,2}$/.test(n)) { toast({ title: "Section name must be 1–2 letters (A, B, C…)", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/sections", { method: "POST", body: JSON.stringify({ gradeId, name: n }) });
      toast({ title: `${gradeLabel}${n} added`, description: "The section is live everywhere." });
      setOpen(false); setName("");
      onCreated();
    } catch (e) {
      toast({ title: "Could not add section", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="dmg3 dmg3--md !items-center !justify-center dmv--smoke" aria-label="Add a section" type="button">
        <span className="dmg-em"><Plus className="h-[16px] w-[16px]" strokeWidth={2.4} /></span>
        <span className="dmv-title text-[14px] text-[color:var(--dmc-ink)]">Add Section</span>
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="rounded-[24px] border p-0 overflow-hidden" style={{ background: "var(--dmc-base)", borderColor: "color-mix(in srgb, #6f6a80 30%, transparent)" }}>
          <AlertDialogHeader className="p-4 pb-2">
            <AlertDialogTitle className="dmv-title text-[16px]">Add a section to {gradeLabel}</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px] text-[color:var(--dmc-ink2)]">One or two letters, like A or B.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="px-4 pb-3">
            <label className="dmf-label" htmlFor="ns-name">Section letter</label>
            <input id="ns-name" className="dmf uppercase" maxLength={2} value={name} onChange={(e) => setName(e.target.value.toUpperCase())} placeholder="C" />
          </div>
          <AlertDialogFooter className="flex-row gap-2 p-3 pt-0">
            <AlertDialogCancel className="rounded-[14px]">Cancel</AlertDialogCancel>
            <AlertDialogAction className="rounded-[14px]" onClick={create} disabled={busy}>{busy ? "Adding…" : "Add section"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/* ================= add student dialog (single + batch paste) ================= */
function AddStudentDialog({ open, onOpenChange, grades, yearId, onDone }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  grades: ListResp["grades"];
  yearId: string;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [mode, setMode] = React.useState<"one" | "many">("one");
  const [form, setForm] = React.useState({ fullName: "", sex: "M", gradeLevel: "", section: "", guardianName: "", guardianPhone: "", address: "" });
  const [batch, setBatch] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<{ created: { name: string; id: string; code?: string }[]; skipped: { name: string; reason: string }[] } | null>(null);

  const gradeOpts = grades.map((g) => ({ value: String(g.level), label: g.name }));
  const sectionOpts = React.useMemo(() => {
    const g = grades.find((x) => String(x.level) === form.gradeLevel);
    return (g?.sections ?? []).map((s) => ({ value: s.name, label: s.label }));
  }, [grades, form.gradeLevel]);

  async function submit() {
    setBusy(true);
    setResult(null);
    try {
      let students: Record<string, string>[];
      if (mode === "one") {
        if (!form.fullName.trim() || !form.gradeLevel || !form.section) throw new Error("Name, grade and section are required");
        students = [{ ...form }];
      } else {
        /* paste format: Full Name, M|F, gradeLevel, section — one per line */
        students = batch.trim().split("\n").map((line) => {
          const [fullName = "", sex = "M", gradeLevel = "", section = ""] = line.split(",").map((p) => p.trim());
          return { fullName, sex, gradeLevel, section };
        }).filter((s) => s.fullName);
        if (!students.length) throw new Error("Paste at least one line: Name, M, 9, A");
      }
      const res = await api<{ created: { name: string; id: string }[]; skipped: { name: string; reason: string }[] }>(
        "/api/admin/people",
        { method: "POST", body: JSON.stringify({ kind: "students", students }) },
      );
      setResult(res);
      onDone();
      if (mode === "one" && res.created.length === 1) {
        setForm({ fullName: "", sex: "M", gradeLevel: "", section: "", guardianName: "", guardianPhone: "", address: "" });
      }
      toast({ title: `${res.created.length} enrolled`, description: res.skipped.length ? `${res.skipped.length} skipped` : "All set." });
    } catch (e) {
      toast({ title: "Enrollment failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <AlertDialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setResult(null); }}>
      <AlertDialogContent className="max-w-[560px] rounded-[26px] border p-0 overflow-hidden max-h-[88vh]"
        style={{ background: "var(--dmc-base)", borderColor: "color-mix(in srgb, #0e9488 30%, transparent)" }}
      >
        <AlertDialogHeader className="p-4 pb-2">
          <AlertDialogTitle className="dmv-title text-[17px]">Enroll students · {yearId}</AlertDialogTitle>
          <AlertDialogDescription className="text-[12px] text-[color:var(--dmc-ink2)]">
            Accounts, codes and roll numbers are issued automatically.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="px-4">
          <div className="dmtabs dmv--teal" role="tablist">
            <button className="dmtab" role="tab" aria-selected={mode === "one"} data-on={mode === "one"} onClick={() => setMode("one")} type="button">One student</button>
            <button className="dmtab" role="tab" aria-selected={mode === "many"} data-on={mode === "many"} onClick={() => setMode("many")} type="button">Paste list</button>
          </div>
        </div>

        {mode === "one" ? (
          <div className="dmv-scroll grid gap-2.5 overflow-y-auto px-4 py-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="dmf-label" htmlFor="as-name">Full name</label>
              <input id="as-name" className="dmf" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Abel Tesfaye Girma" />
            </div>
            <div>
              <label className="dmf-label" htmlFor="as-sex">Sex</label>
              <select id="as-sex" className="dmf" value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}>
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </div>
            <div>
              <label className="dmf-label" htmlFor="as-grade">Grade</label>
              <select id="as-grade" className="dmf" value={form.gradeLevel} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value, section: "" })}>
                <option value="">Select…</option>
                {gradeOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="dmf-label" htmlFor="as-section">Section</label>
              <select id="as-section" className="dmf" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} disabled={!form.gradeLevel}>
                <option value="">Select…</option>
                {sectionOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="dmf-label" htmlFor="as-gname">Guardian</label>
              <input id="as-gname" className="dmf" value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} placeholder="Mother / father" />
            </div>
            <div>
              <label className="dmf-label" htmlFor="as-gphone">Guardian phone</label>
              <input id="as-gphone" className="dmf" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} placeholder="+251…" />
            </div>
            <div className="sm:col-span-2">
              <label className="dmf-label" htmlFor="as-address">Address</label>
              <input id="as-address" className="dmf" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Neighbourhood, city" />
            </div>
          </div>
        ) : (
          <div className="px-4 py-3">
            <label className="dmf-label" htmlFor="as-batch">One per line: Name, M, 9, A</label>
            <textarea id="as-batch" className="dmf !min-h-[140px] font-mono !text-[12px]" value={batch}
              onChange={(e) => setBatch(e.target.value)}
              placeholder={"Kebede Tolera, M, 9, A\nMarta Alemu, F, 9, B"} />
            <p className="mt-1.5 text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">
              Rolls continue automatically · duplicates are skipped and reported.
            </p>
          </div>
        )}

        {result && (
          <div className="mx-4 mb-3 rounded-[16px] p-3 dmc dmc--flat dmc--sq">
            {result.created.length > 0 && (
              <p className="text-[11.5px] font-bold text-[color:var(--dmc-ink)]">
                Enrolled: {result.created.map((c) => `${c.name} (${c.id})`).slice(0, 3).join(" · ")}
                {result.created.length > 3 ? ` +${result.created.length - 3} more` : ""}
              </p>
            )}
            {result.skipped.map((s) => (
              <p key={s.name + s.reason} className="text-[11px] font-semibold text-[color:var(--dmc-ink2)]">Skipped {s.name}: {s.reason}</p>
            ))}
          </div>
        )}

        <AlertDialogFooter className="flex-row gap-2 p-3 pt-0">
          <AlertDialogCancel className="rounded-[14px]">Close</AlertDialogCancel>
          <AlertDialogAction className="rounded-[14px]" onClick={(e) => { e.preventDefault(); submit(); }} disabled={busy}>
            {busy ? "Enrolling…" : mode === "one" ? "Enroll student" : `Enroll ${batch.trim() ? batch.trim().split("\n").length : 0}`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
