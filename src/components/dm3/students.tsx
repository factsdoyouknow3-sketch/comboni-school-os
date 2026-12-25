"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpDown, Check, GraduationCap, Grid2x2, Layers, ListOrdered, Plus, Search,
  ArrowRightLeft, Users, X,
} from "lucide-react";
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  PAvatar, PButton, PCard, PChip, PEmpty, PGlassDialog, PScreen, PSkeleton, PSearch,
  STATUS_TONE, PTile, YearPicker, fmtNum,
} from "./kit";

/* ============================================================
   STUDENTS — grade stones → section rail → live roster.
   Drag-drop ordering (keyboard alternative), transfer, add
   grade / section / students — all persisted, all audited.
   ============================================================ */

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

const SECTIONS_PER_ROW = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5";

/* sections inherit their grade's hue family — organized, not rainbow */
function gradeZone(level: number): "teal" | "honey" | "iris" | "coral" | "fuchsia" | "tang" | "lime" | "plum" {
  return (["teal", "honey", "iris", "coral", "fuchsia", "tang", "lime", "plum"] as const)[(level - 1) % 8];
}

export function Dm3Students({ focus }: { focus?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [yearId, setYearId] = React.useState("");
  const [gradeId, setGradeId] = React.useState<string | null>(null);
  const [sectionId, setSectionId] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [reorderIds, setReorderIds] = React.useState<string[] | null>(null);
  const [showAdd, setShowAdd] = React.useState(focus === "add");
  const [xfer, setXfer] = React.useState<ListResp["students"][number] | null>(null);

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

  const activeYear = yearId || data?.yearId || "";
  const searching = q.trim().length > 0;
  const grade = gradeId ? data?.grades.find((g) => g.id === gradeId) ?? null : null;
  const section = sectionId ? grade?.sections.find((s) => s.id === sectionId) ?? null : null;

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
      api("/api/dm/students", { method: "POST", body: JSON.stringify({ sectionId, orderedIds }) }),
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-students"] });
      toast({ title: "Student transferred" });
    },
    onError: (e: Error) => toast({ title: "Transfer failed", description: e.message, variant: "destructive" }),
  });

  const listIds = reorderIds ?? roster.map((s) => s.id);
  const reorderMode = reorderIds != null;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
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

  function keyboardMove(studentId: string, dir: -1 | 1) {
    const idx = listIds.indexOf(studentId);
    const to = idx + dir;
    if (idx < 0 || to < 0 || to >= listIds.length) return;
    setReorderIds(arrayMove(listIds, idx, to));
  }

  function resetFilters() {
    setGradeId(null);
    setSectionId(null);
    setQ("");
    setReorderIds(null);
  }

  return (
    <PScreen
      zone="teal"
      overline="Director · People"
      title="Students"
      icon={Users}
      onBack={searching || gradeId ? resetFilters : undefined}
      backLabel="All grades"
      pills={
        <>
          <YearPicker yearId={activeYear} onChange={(id) => { setYearId(id); setReorderIds(null); }} zone="teal" />
          <PChip dot>{data ? `${fmtNum(yearCount)} enrolled` : "…"}</PChip>
          {grade && !searching && <PChip tone="info">{grade.name}</PChip>}
        </>
      }
    >
      {/* ---------- toolbar ---------- */}
      <section className="flex flex-wrap items-center gap-2 pv-rise" aria-label="Search and actions">
        <PSearch value={q} onChange={(v) => { setQ(v); setReorderIds(null); }} placeholder="Search name or code…" className="flex-1 min-w-[180px]" />
        {section && !searching && (
          <PButton
            variant={reorderMode ? "solid" : "ghost"}
            icon={reorderMode ? Check : ListOrdered}
            onClick={() => (reorderMode ? saveOrder.mutate(listIds) : setReorderIds(roster.map((s) => s.id)))}
            busy={saveOrder.isPending}
          >
            {reorderMode ? "Save order" : "Reorder"}
          </PButton>
        )}
        <PButton icon={Plus} onClick={() => setShowAdd(true)}>Add</PButton>
      </section>

      {reorderMode && (
        <div className="pc pc--tint flex items-center gap-2 px-4 py-2.5 pv-rise">
          <ArrowUpDown className="h-4 w-4 shrink-0" style={{ color: "var(--z)" }} strokeWidth={2.2} />
          <p className="flex-1 text-[11.5px] font-bold">Drag rows · or focus a row and press ↑ / ↓</p>
          <PButton size="sm" variant="ghost" onClick={() => setReorderIds(null)}>Cancel</PButton>
          <PButton size="sm" onClick={() => saveOrder.mutate(listIds)} busy={saveOrder.isPending}>Save</PButton>
        </div>
      )}

      {/* ---------- the grade stones ---------- */}
      {!searching && !gradeId && (
        <section className="grid gap-3 sm:grid-cols-2 pv-rise-2" aria-label="Grades">
          {isLoading && Array.from({ length: 4 }).map((_, i) => <PSkeleton key={i} h={92} className="rounded-[26px]" />)}
          {(data?.grades ?? []).map((g, i) => {
            const zone = (["teal", "honey", "iris", "coral", "fuchsia", "tang", "lime", "plum"] as const)[i % 8];
            return (
              <PTile
                key={g.id}
                zone={zone}
                numeral={g.level}
                label={g.name}
                sub={`${fmtNum(g.students)} students · ${g.sections.length} section${g.sections.length === 1 ? "" : "s"}`}
                icon={Layers}
                onClick={() => { setGradeId(g.id); setSectionId(null); }}
                className="pv-rise"
              />
            );
          })}
          <div className="sm:col-span-2">
            <AddGradeTile onCreated={() => qc.invalidateQueries({ queryKey: ["dm-students"] })} existingLevels={(data?.grades ?? []).map((g) => g.level)} />
          </div>
        </section>
      )}

      {/* ---------- search results (all grades) ---------- */}
      {searching && (
        <PCard className="p-2 sm:p-3 pv-rise-2">
          {isLoading ? (
            <div className="space-y-2 p-1">{Array.from({ length: 6 }).map((_, i) => <PSkeleton key={i} h={44} className="!rounded-2xl" />)}</div>
          ) : roster.length === 0 ? (
            <PEmpty title="No matches" hint="Try a name or a student code like ST-2026-0007." />
          ) : (
            <ul className="pv-scroll max-h-[68vh] overflow-y-auto pr-1">
              {roster.map((st) => (
                <li key={st.id} className="prow">
                  <PAvatar name={st.fullName} color={st.avatarColor} size="sm" />
                  <button onClick={() => nav.navigate("dm-student", { studentId: st.id, yearId: activeYear })} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" type="button" aria-label={`Open ${st.fullName}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold">{st.fullName}</span>
                      <span className="pv-num block truncate text-[10px]" style={{ color: "var(--ink-3)" }}>{st.id} · {st.sectionLabel}</span>
                    </span>
                  </button>
                  <PChip tone={STATUS_TONE[st.status] ?? "mute"} className="hidden sm:inline-flex shrink-0">{st.status}</PChip>
                  <PChip className="shrink-0 !px-2">{st.sex}</PChip>
                </li>
              ))}
            </ul>
          )}
          {roster.length > 0 && <p className="px-2 pt-2 pv-num text-[10.5px]" style={{ color: "var(--ink-3)" }}>{roster.length} match{roster.length === 1 ? "" : "es"}</p>}
        </PCard>
      )}

      {/* ---------- inside a grade: section rail + roster ---------- */}
      {!searching && grade && (
        <>
          <section className={cn(SECTIONS_PER_ROW, "pv-rise-2")} aria-label={`Sections of ${grade.name}`}>
            <button
              onClick={() => setSectionId(null)}
              className={cn("ptile ptile--sm")}
              data-on={sectionId === null}
              aria-pressed={sectionId === null}
            >
              <Grid2x2 className="absolute right-3.5 top-3 h-4 w-4" style={{ color: "var(--z)" }} strokeWidth={2.2} />
              <span className="pv-title text-[14px] leading-tight">All sections</span>
              <span className="pv-num text-[10px] font-semibold" style={{ color: "var(--ink-2)" }}>{fmtNum(grade.students)} students</span>
            </button>
            {grade.sections.map((s, i) => (
              <PTile
                key={s.id}
                zone={gradeZone(grade.level)}
                numeral={s.name}
                label={`${grade.level}${s.name}`}
                sub={`${fmtNum(s.students)}${s.classTeacher ? ` · ${s.classTeacher.split(" ").slice(-1)[0]}` : ""}`}
                onClick={() => { setSectionId(s.id); setReorderIds(null); }}
                className={cn("ptile--sm", sectionId === s.id && "!border-[color-mix(in_srgb,var(--z)_50%,transparent)]")}
              />
            ))}
            <div className="col-span-2 sm:col-span-1">
              <AddSectionTile gradeId={grade.id} gradeLabel={grade.name} onCreated={() => qc.invalidateQueries({ queryKey: ["dm-students"] })} />
            </div>
          </section>

          {/* roster */}
          <PCard className="p-2 sm:p-3 pv-rise-3">
            <div className="flex items-center gap-2 px-2 pb-2 pt-1">
              <span className="pgem pgem--sm"><GraduationCap className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
              <p className="pv-title flex-1 text-[13.5px]">{section ? section.label : grade.name}</p>
              <PChip>{fmtNum(roster.length)} students</PChip>
              {roster.some((r) => r.status !== "ACTIVE") && <PChip tone="mute">{roster.filter((r) => r.status !== "ACTIVE").length} archived</PChip>}
              {section?.room && <PChip tone="mute">Room {section.room}</PChip>}
            </div>
            {isLoading ? (
              <div className="space-y-2 p-1">{Array.from({ length: 6 }).map((_, i) => <PSkeleton key={i} h={44} className="!rounded-2xl" />)}</div>
            ) : roster.length === 0 ? (
              <PEmpty
                icon={Users}
                title="No students here yet"
                hint="Add the first student to this class."
                action={<PButton icon={Plus} onClick={() => setShowAdd(true)}>Add Student</PButton>}
              />
            ) : (
              <ul className="pv-scroll max-h-[64vh] overflow-y-auto pr-1">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} modifiers={[restrictToVerticalAxis, restrictToParentElement]}>
                  <SortableContext items={listIds} strategy={verticalListSortingStrategy}>
                    {listIds.map((id, i) => {
                      const st = roster.find((s) => s.id === id);
                      if (!st) return null;
                      return (
                        <RosterRow
                          key={id}
                          index={i}
                          student={st}
                          reorderMode={reorderMode}
                          onOpen={() => nav.navigate("dm-student", { studentId: st.id, yearId: activeYear })}
                          onKeyboardMove={keyboardMove}
                          onTransfer={() => setXfer(st)}
                        />
                      );
                    })}
                  </SortableContext>
                </DndContext>
              </ul>
            )}
          </PCard>
        </>
      )}

      {/* ---------- transfer dialog ---------- */}
      <PGlassDialog
        open={!!xfer}
        onOpenChange={(v) => !v && setXfer(null)}
        title={xfer ? `Transfer ${xfer.fullName.split(" ").slice(0, 2).join(" ")}` : ""}
        icon={ArrowRightLeft}
        zone="teal"
      >
        <p className="mb-3 text-[12px] font-semibold" style={{ color: "var(--ink-2)" }}>Pick the destination class — roll numbers adjust automatically.</p>
        <div className="pv-scroll max-h-[320px] space-y-1 overflow-y-auto pr-1">
          {(data?.grades ?? []).flatMap((g) => g.sections).filter((s) => s.id !== xfer?.sectionId).map((s) => (
            <button key={s.id} className="prow" onClick={() => { if (xfer) transfer.mutate({ studentId: xfer.id, toSectionId: s.id }); setXfer(null); }}>
              <span className="pgem pgem--sm"><GraduationCap className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
              <span className="flex-1 text-[13px] font-bold">{s.label}</span>
              <PChip tone="mute">{s.students}</PChip>
            </button>
          ))}
        </div>
      </PGlassDialog>

      {/* ---------- add student dialog ---------- */}
      <AddStudentDialog
        open={showAdd}
        onOpenChange={setShowAdd}
        grades={data?.grades ?? []}
        defaultGradeLevel={grade?.level}
        defaultSection={section?.name}
        onDone={() => qc.invalidateQueries({ queryKey: ["dm-students"] })}
      />

      {isError && (
        <PCard className="pv-rise">
          <PEmpty icon={Search} title="Couldn't load the roster" hint="The server did not answer." action={<PButton variant="ghost" size="sm" onClick={() => refetch()}>Retry</PButton>} />
        </PCard>
      )}
    </PScreen>
  );
}

/* ================= roster row (sortable) ================= */
function RosterRow({ student, index, reorderMode, onOpen, onKeyboardMove, onTransfer }: {
  student: ListResp["students"][number];
  index: number;
  reorderMode: boolean;
  onOpen: () => void;
  onKeyboardMove: (id: string, dir: -1 | 1) => void;
  onTransfer: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: student.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("prow", isDragging && "prow-drag z-10")}
    >
      {reorderMode && (
        <>
          <span className="pv-num w-6 shrink-0 text-center text-[11px] font-bold" style={{ color: "var(--ink-3)" }}>{index + 1}</span>
          <button
            {...attributes}
            {...listeners}
            className="pgem pgem--sm cursor-grab active:cursor-grabbing shrink-0"
            aria-label={`Reorder ${student.fullName} (drag, or use arrow keys)`}
            type="button"
          >
            <ArrowUpDown className="h-[13px] w-[13px]" strokeWidth={2.2} />
          </button>
          <span className="flex flex-col gap-0.5 shrink-0">
            <button className="pbtn pbtn--ghost !min-h-[17px] !w-[22px] !rounded-lg" onClick={() => onKeyboardMove(student.id, -1)} aria-label={`Move ${student.fullName} up`} type="button">
              <span className="text-[8px]">▲</span>
            </button>
            <button className="pbtn pbtn--ghost !min-h-[17px] !w-[22px] !rounded-lg" onClick={() => onKeyboardMove(student.id, 1)} aria-label={`Move ${student.fullName} down`} type="button">
              <span className="text-[8px]">▼</span>
            </button>
          </span>
        </>
      )}
      {!reorderMode && student.rollNumber != null && (
        <span className="pv-num w-7 shrink-0 text-center text-[11px] font-bold" style={{ color: "var(--ink-3)" }}>{String(student.rollNumber).padStart(2, "0")}</span>
      )}
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" type="button" aria-label={`Open ${student.fullName}`}>
        <PAvatar name={student.fullName} color={student.avatarColor} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold">{student.fullName}</span>
          <span className="pv-num block truncate text-[10px]" style={{ color: "var(--ink-3)" }}>{student.id}{!studentGuardiansEmpty(student) ? "" : ""}</span>
        </span>
      </button>
      {reorderMode ? (
        <span className="pv-num shrink-0 text-[11px] font-bold" style={{ color: "var(--z)" }}>#{index + 1}</span>
      ) : (
        <>
          <PChip tone={STATUS_TONE[student.status] ?? "mute"} className="hidden sm:inline-flex shrink-0">{student.status}</PChip>
          <PChip className="shrink-0 !px-2">{student.sex === "F" ? "F" : "M"}</PChip>
          <button className="pbtn pbtn--ghost pbtn--ico !min-h-[30px] !w-[30px] shrink-0" onClick={onTransfer} aria-label={`Transfer ${student.fullName}`} title="Transfer" type="button">
            <ArrowRightLeft className="h-[13px] w-[13px]" strokeWidth={2.2} />
          </button>
        </>
      )}
    </li>
  );
}
function studentGuardiansEmpty(s: ListResp["students"][number]) { return s.guardianName == null && s.guardianPhone == null; }

/* ================= add grade stone ================= */
function AddGradeTile({ onCreated, existingLevels }: { onCreated: () => void; existingLevels: number[] }) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [level, setLevel] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function create() {
    const lv = Number(level);
    if (!Number.isInteger(lv) || lv < 1 || lv > 14) { toast({ title: "Level must be 1–14", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: lv }) });
      toast({ title: `Grade ${lv} added`, description: "It is now available everywhere." });
      setOpen(false); setLevel("");
      onCreated();
    } catch (e) {
      toast({ title: "Could not add grade", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <PTile zone="slate" add label="Add Grade" icon={Plus} onClick={() => setOpen(true)} />
      <PGlassDialog open={open} onOpenChange={setOpen} title="Add a grade" icon={Plus} zone="slate">
        <p className="mb-3 text-[12px] font-semibold" style={{ color: "var(--ink-2)" }}>A new level for the school (e.g. Grade 13).</p>
        <label className="pf-label" htmlFor="ng-level">Level</label>
        <input id="ng-level" className="pf mb-2" type="number" min={1} max={14} value={level} onChange={(e) => setLevel(e.target.value)} placeholder="13" />
        {existingLevels.length > 0 && <p className="mt-2 pv-num text-[10.5px]" style={{ color: "var(--ink-3)" }}>Existing: {existingLevels.join(", ")}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <PButton variant="ghost" onClick={() => setOpen(false)}>Cancel</PButton>
          <PButton onClick={create} busy={busy}>Add grade</PButton>
        </div>
      </PGlassDialog>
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
      toast({ title: `${gradeLabel} ${n} added`, description: "The section is live everywhere." });
      setOpen(false); setName("");
      onCreated();
    } catch (e) {
      toast({ title: "Could not add section", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <PTile zone="slate" add label="Add Section" icon={Plus} onClick={() => setOpen(true)} className="ptile--sm" />
      <PGlassDialog open={open} onOpenChange={setOpen} title={`Add a section to ${gradeLabel}`} icon={Plus} zone="slate">
        <label className="pf-label" htmlFor="ns-name">Section letter</label>
        <input id="ns-name" className="pf uppercase" maxLength={2} value={name} onChange={(e) => setName(e.target.value.toUpperCase())} placeholder="C" />
        <div className="mt-4 flex justify-end gap-2">
          <PButton variant="ghost" onClick={() => setOpen(false)}>Cancel</PButton>
          <PButton onClick={create} busy={busy}>Add section</PButton>
        </div>
      </PGlassDialog>
    </>
  );
}

/* ================= add student dialog (single + paste) ================= */
function AddStudentDialog({ open, onOpenChange, grades, defaultGradeLevel, defaultSection, onDone }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  grades: ListResp["grades"];
  defaultGradeLevel?: number;
  defaultSection?: string;
  onDone: () => void;
}) {
  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title="Enroll students" icon={Plus} zone="teal" wide>
      {open && (
        <AddStudentForm
          key={`${defaultGradeLevel ?? "all"}-${defaultSection ?? ""}`}
          grades={grades}
          defaultGradeLevel={defaultGradeLevel}
          defaultSection={defaultSection}
          onDone={onDone}
          onClose={() => onOpenChange(false)}
        />
      )}
    </PGlassDialog>
  );
}

function AddStudentForm({ grades, defaultGradeLevel, defaultSection, onDone, onClose }: {
  grades: ListResp["grades"];
  defaultGradeLevel?: number;
  defaultSection?: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [mode, setMode] = React.useState<"one" | "many">("one");
  const [form, setForm] = React.useState({
    fullName: "", sex: "M",
    gradeLevel: defaultGradeLevel ? String(defaultGradeLevel) : "",
    section: defaultSection ?? "",
    guardianName: "", guardianPhone: "", address: "",
  });
  const [batch, setBatch] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [result, setResult] = React.useState<{ created: { name: string; id: string; class?: string }[]; skipped: { name: string; reason: string }[] } | null>(null);

  const gradeOptions = grades.map((g) => ({ value: String(g.level), label: g.name }));
  const sectionOptions = (grades.find((g) => String(g.level) === form.gradeLevel)?.sections ?? []).map((s) => ({ value: s.name, label: `${g2(grades, form.gradeLevel)}${s.name}` }));

  async function submitOne() {
    if (form.fullName.trim().length < 3) { setErr("Full legal name is required (3+ characters)."); return; }
    if (!form.gradeLevel) { setErr("Pick the grade."); return; }
    if (!form.section) { setErr("Pick the section."); return; }
    setErr("");
    setBusy(true);
    try {
      const res = await api<{ created: { name: string; id: string; class: string }[]; skipped: { name: string; reason: string }[] }>("/api/admin/people", {
        method: "POST",
        body: JSON.stringify({
          kind: "students",
          students: [{
            fullName: form.fullName, sex: form.sex, gradeLevel: Number(form.gradeLevel), section: form.section,
            guardianName: form.guardianName || undefined, guardianPhone: form.guardianPhone || undefined, address: form.address || undefined,
          }],
        }),
      });
      setResult(res);
      onDone();
      if (res.created.length) {
        setForm({ fullName: "", sex: "M", gradeLevel: form.gradeLevel, section: form.section, guardianName: "", guardianPhone: "", address: "" });
        toast({ title: `${res.created[0].name} enrolled`, description: `${res.created[0].id} · ${res.created[0].class}` });
      } else if (res.skipped.length) {
        toast({ title: "Skipped", description: res.skipped[0].reason, variant: "destructive" });
      }
    } catch (e) {
      setErr((e as Error).message);
      toast({ title: "Could not enroll", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function submitMany() {
    setErr("");
    const rows = batch.split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
      const [fullName, sex, cls, guardian, phone] = line.split(/\s*[|;]\s*/);
      return {
        fullName: fullName ?? "",
        sex: (sex ?? "M").trim(),
        gradeLevel: gradeLevelFromLabel(cls ?? "", grades),
        section: sectionFromLabel(cls ?? ""),
        guardianName: guardian || undefined,
        guardianPhone: phone || undefined,
      };
    }).filter((r) => r.fullName.length >= 3);
    if (!rows.length) { setErr("Nothing to import — paste one student per line: Name | M | 11A | Guardian | 09…"); return; }
    setBusy(true);
    try {
      const res = await api<{ created: { name: string; id: string }[]; skipped: { name: string; reason: string }[] }>("/api/admin/people", {
        method: "POST",
        body: JSON.stringify({ kind: "students", students: rows }),
      });
      setResult(res);
      onDone();
      toast({ title: `${res.created.length} enrolled`, description: res.skipped.length ? `${res.skipped.length} skipped` : "All rows imported." });
    } catch (e) {
      toast({ title: "Import failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="ptabs mb-4">
        <button className="ptab" data-on={mode === "one"} onClick={() => setMode("one")} type="button">Single</button>
        <button className="ptab" data-on={mode === "many"} onClick={() => setMode("many")} type="button">Paste list</button>
      </div>
      {err && (
        <p role="alert" className="pp pp--fix !h-auto w-full mb-3 !justify-start" style={{ whiteSpace: "normal" }}>{err}</p>
      )}

      {mode === "one" ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="pf-label" htmlFor="as-name">Full name</label>
            <input id="as-name" className="pf" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Full legal name" autoFocus />
          </div>
          <div>
            <label className="pf-label" htmlFor="as-sex">Sex</label>
            <select id="as-sex" className="pf" value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}>
              <option value="M">Male</option>
              <option value="F">Female</option>
            </select>
          </div>
          <div>
            <label className="pf-label" htmlFor="as-grade">Grade</label>
            <select id="as-grade" className="pf" value={form.gradeLevel} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value, section: "" })}>
              <option value="">Select…</option>
              {gradeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="pf-label" htmlFor="as-section">Section</label>
            <select id="as-section" className="pf" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} disabled={!form.gradeLevel}>
              <option value="">Select…</option>
              {sectionOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="pf-label" htmlFor="as-gname">Guardian (optional)</label>
            <input id="as-gname" className="pf" value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} placeholder="Name" />
          </div>
          <div>
            <label className="pf-label" htmlFor="as-gphone">Guardian phone (optional)</label>
            <input id="as-gphone" className="pf" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} placeholder="09…" />
          </div>
          <div className="sm:col-span-2">
            <label className="pf-label" htmlFor="as-address">Address (optional)</label>
            <input id="as-address" className="pf" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Kebele, city" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 mt-1">
            <PButton variant="ghost" onClick={onClose}>Close</PButton>
            <PButton icon={Check} onClick={submitOne} busy={busy}>Enroll</PButton>
          </div>
        </div>
      ) : (
        <div>
          <label className="pf-label" htmlFor="as-batch">One student per line</label>
          <textarea
            id="as-batch"
            className="pf"
            rows={7}
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            placeholder={"Abebe Kebede | M | 11A | Tesfaye | 0911223344\nChaltu Tolera | F | 9B | Genet | 0922334455"}
          />
          <p className="mt-1.5 text-[10.5px] font-semibold" style={{ color: "var(--ink-3)" }}>Format: Name | M/F | Grade+Section | Guardian | Phone — guardian and phone optional.</p>
          <div className="mt-4 flex justify-end gap-2">
            <PButton variant="ghost" onClick={onClose}>Close</PButton>
            <PButton icon={Check} onClick={submitMany} busy={busy}>Import</PButton>
          </div>
        </div>
      )}

      {result && (result.created.length > 0 || result.skipped.length > 0) && (
        <div className="pc pc--tray mt-4 p-3">
          {result.created.length > 0 && (
            <p className="mb-1.5 text-[12px] font-bold" style={{ color: "var(--z-deep)" }}>
              <Check className="mr-1 inline h-3.5 w-3.5" strokeWidth={2.6} />{result.created.length} enrolled
            </p>
          )}
          <ul className="pv-scroll max-h-[140px] overflow-y-auto space-y-0.5">
            {result.created.map((c) => (
              <li key={c.id} className="pv-num text-[11px] font-semibold">{c.id} · {c.name}{c.class ? ` · ${c.class}` : ""}</li>
            ))}
            {result.skipped.map((s, i) => (
              <li key={i} className="text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}><X className="mr-1 inline h-3 w-3" strokeWidth={2.6} />{s.name} — {s.reason}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function g2(grades: ListResp["grades"], level: string) {
  return grades.find((g) => String(g.level) === level)?.level ?? "";
}
function gradeLevelFromLabel(cls: string, grades: ListResp["grades"]): number {
  const digits = cls.replace(/[^0-9]/g, "");
  const lv = Number(digits);
  if (grades.some((g) => g.level === lv)) return lv;
  return grades[0]?.level ?? 9;
}
function sectionFromLabel(cls: string): string {
  const m = cls.trim().match(/([A-Za-z]{1,2})\s*$/);
  return m ? m[1].toUpperCase() : "A";
}
