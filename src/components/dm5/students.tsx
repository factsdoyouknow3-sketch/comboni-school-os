"use client";
import { useMemo, useState } from "react";
import {
  DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus, Users, GripVertical, Pencil, Check, CalendarPlus,
  GraduationCap, DoorOpen, UserPlus, ChevronLeft, Sparkles,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { useD5, BigTile, ClayPanel, Empty, Field, Popup, SearchField, Shimmer, Spinner, Zone, ethiopianYearOf, useD5Post, fmtDay, personName } from "./kit";
import { Dm5StudentProfile } from "./student-profile";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ============================================================
   STUDENTS — a calm step-by-step walk:
   year (zigzag) → grade → section → roster.
   Every addition is real: years, grades, sections, students,
   roll numbers — all persist through the audited backend.
   ============================================================ */

type YearsPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
  grades: {
    id: string; level: number; name: string; stream: string; students: number;
    sections: { id: string; name: string; label: string; room: string | null; classTeacher: string | null; students: number }[];
  }[];
  students: {
    id: string; fullName: string; sex: string; status: string; avatarColor: string | null;
    sectionId: string; sectionLabel: string; gradeLevel: number; rollNumber: number; guardianPhone: string | null; guardianName: string | null;
  }[];
};

const GRADE_ZONES = ["mint", "teal", "lav", "coral", "turq", "gold", "peach", "rose"] as const;

export function Dm5Students() {
  const nav = useNav();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [step, setStep] = useState<"year" | "grade" | "section" | "list">("year");
  const [yearId, setYearId] = useState<string | null>(null);
  const [gradeId, setGradeId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pop, setPop] = useState<null | "year" | "grade" | "section" | "student">(null);
  const [profileId, setProfileId] = useState<string | null>(nav.params.studentId ? String(nav.params.studentId) : null);
  const [editingRoll, setEditingRoll] = useState<string | null>(null);

  const { data, isLoading } = useD5<YearsPayload>(`/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`);

  const yearsAsc = useMemo(() => [...(data?.years ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate)), [data]);
  const selectedYear = yearId ?? data?.years.find((y) => y.isCurrent)?.id ?? data?.yearId ?? null;
  const selectedGrade = data?.grades.find((g) => g.id === gradeId) ?? null;
  const selectedSection = selectedGrade?.sections.find((s) => s.id === sectionId) ?? null;

  /* roster of the chosen section (searchable) */
  const roster = useMemo(() => {
    let rows = data?.students ?? [];
    if (sectionId) rows = rows.filter((s) => s.sectionId === sectionId);
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      rows = rows.filter((s) => s.fullName.toLowerCase().includes(needle) || String(s.rollNumber) === needle);
    }
    return [...rows].sort((a, b) => a.rollNumber - b.rollNumber);
  }, [data, sectionId, q]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["d5", `/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`] });
  };
  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-4 p-3.5 sm:p-5">
      {/* ---------- breadcrumb ---------- */}
      <nav className="d5-enter flex flex-wrap items-center gap-1.5" aria-label="Students path">
        <Crumb label="Students" icon={Users} onClick={() => setStep("year")} active={step === "year"} last={step === "year"} />
        {step !== "year" && selectedYear && (
          <Crumb label={selectedYear} onClick={() => setStep("grade")} active={step === "grade"} ec={yearsAsc.find((y) => y.id === selectedYear)?.startDate} last={step === "grade"} />
        )}
        {step !== "year" && step !== "grade" && selectedGrade && (
          <Crumb label={`Grade ${selectedGrade.level}`} onClick={() => setStep("section")} active={step === "section"} last={step === "section"} />
        )}
        {step === "list" && selectedSection && (
          <Crumb label={selectedSection.label} active last />
        )}
      </nav>

      {/* ================= STEP 1 — the zigzag year timeline ================= */}
      {step === "year" && (
        <Zone z="mint" className="d5-enter flex flex-1 flex-col justify-center">
          <p className="d5-label mb-1 px-1">Choose year</p>
          {isLoading ? (
            <div className="flex gap-6 py-10"><Shimmer h={110} className="w-[160px]" /><Shimmer h={110} className="w-[160px]" /></div>
          ) : (
            <div className="relative">
              <div className="d5-zig px-2 pb-10 pt-6">
                {yearsAsc.map((y) => (
                  <div key={y.id} className="d5-zig-item">
                    {yearsAsc.length > 0 && y !== yearsAsc[yearsAsc.length - 1] && <span className="d5-zig-link" aria-hidden />}
                    <button
                      type="button"
                      className="d5-year-card"
                      data-active={y.id === selectedYear}
                      onClick={() => { setYearId(y.id); setStep("grade"); }}
                      aria-label={`Academic year ${y.id}`}
                    >
                      <span className="d5-data text-[1.28rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{y.id}</span>
                      <span className="text-[0.74rem] font-bold" style={{ color: "var(--ink-2)" }}>{ethiopianYearOf(y.startDate)} E.C.</span>
                      <span className="mt-1 flex items-center gap-1">
                        {y.isCurrent && <span className="d5-chip"><Sparkles size={10} strokeWidth={2.6} />Current</span>}
                      </span>
                    </button>
                  </div>
                ))}
                <div className="d5-zig-item">
                  <button type="button" className="d5-year-card d5-year-add" onClick={() => setPop("year")} aria-label="Add academic year">
                    <span className="d5-gem" style={{ width: 40, height: 40, background: "var(--well)", color: "var(--ink-2)", boxShadow: "inset 0 2px 5px -1px var(--well-edge)" }}>
                      <Plus size={19} strokeWidth={2.4} />
                    </span>
                    <span className="d5-display text-[0.95rem]" style={{ color: "var(--ink-2)" }}>Add Year</span>
                  </button>
                </div>
              </div>
              {/* edge fades hint the horizontal timeline continues (mobile) */}
              <div className="pointer-events-none absolute inset-y-0 left-0 w-8 lg:hidden" style={{ background: "linear-gradient(90deg, var(--bg), transparent)" }} aria-hidden />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-10 lg:hidden" style={{ background: "linear-gradient(270deg, var(--bg), transparent)" }} aria-hidden />
            </div>
          )}
        </Zone>
      )}

      {/* ================= STEP 2 — grades ================= */}
      {step === "grade" && (
        <Zone z="mint" className="d5-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-3">
          {(data?.grades ?? []).map((g, i) => (
            <GradeTile key={g.id} level={g.level} zone={GRADE_ZONES[i % GRADE_ZONES.length]} students={g.students} sections={g.sections.length} onClick={() => { setGradeId(g.id); setStep("section"); }} />
          ))}
          <AddTile icon={GraduationCap} label="Add Grade" onClick={() => setPop("grade")} />
          {isLoading && <Spinner label="Loading grades…" />}
        </Zone>
      )}

      {/* ================= STEP 3 — sections ================= */}
      {step === "section" && selectedGrade && (
        <Zone z={GRADE_ZONES[(data?.grades.findIndex((g) => g.id === selectedGrade.id) ?? 0) % GRADE_ZONES.length]} className="d5-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-3">
          {selectedGrade.sections.map((s) => (
            <BigTile
              key={s.id}
              gem={DoorOpen}
              title={s.label}
              meta={[s.classTeacher ? `Homeroom · ${s.classTeacher}` : null, `${s.students} students`, s.room ? `Room ${s.room}` : null].filter(Boolean).join(" · ")}
              onClick={() => { setSectionId(s.id); setStep("list"); }}
            />
          ))}
          <AddTile icon={DoorOpen} label="Add Section" onClick={() => setPop("section")} />
        </Zone>
      )}

      {/* ================= STEP 4 — the roster ================= */}
      {step === "list" && selectedSection && (
        <ClayPanel className="d5-enter flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" className="d5-key h-10 w-10 shrink-0" onClick={() => setStep("section")} aria-label="Back to sections">
              <ChevronLeft size={17} strokeWidth={2.4} />
            </button>
            <SearchField value={q} onChange={setQ} placeholder="Search name or roll…" className="min-w-[180px] flex-1" />
            <span className="d5-chip d5-chip-plain">{roster.length}</span>
          </div>

          <div className="space-y-1">
            {isLoading && [1, 2, 3, 4].map((i) => <Shimmer key={i} h={44} />)}
            {!isLoading && roster.length === 0 && (
              <Empty icon={Users} text={q ? "No matches" : "No students in this section yet"} />
            )}
            <RosterList
              roster={roster}
              frozen={!!q.trim()}
              editingRoll={editingRoll}
              onEditRoll={setEditingRoll}
              onOpen={(id) => setProfileId(id)}
              onReorder={async (orderedIds) => {
                const err = await api("/api/dm/students", {
                  method: "POST",
                  body: JSON.stringify({ sectionId: selectedSection.id, orderedIds, yearId: selectedYear ?? undefined }),
                }).then(() => null).catch((e: Error) => e.message);
                if (err) toast({ title: "Reorder not saved", description: err, variant: "destructive" });
                refresh();
              }}
            />
          </div>

          <button type="button" className="d5-tile border-dashed justify-center py-3" style={{ background: "transparent", boxShadow: "none" }} onClick={() => setPop("student")}>
            <span className="d5-gem" style={{ width: 34, height: 34, background: "var(--well)", color: "var(--ink-2)", boxShadow: "inset 0 2px 5px -1px var(--well-edge)" }}>
              <UserPlus size={16} strokeWidth={2.3} />
            </span>
            <span className="d5-display text-[1rem]" style={{ color: "var(--ink-2)" }}>Add Student</span>
          </button>
        </ClayPanel>
      )}

      {/* ---------- the popups ---------- */}
      <AddYearPop open={pop === "year"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setYearId(id); setStep("grade"); }} />
      <AddGradePop open={pop === "grade"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setGradeId(id); setStep("section"); }} />
      <AddSectionPop open={pop === "section"} grade={selectedGrade} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setSectionId(id); setStep("list"); }} />
      <AddStudentPop open={pop === "student"} section={selectedSection} yearId={selectedYear} onClose={() => setPop(null)} onCreated={() => { setPop(null); refresh(); }} />

      {profileId && (
        <Dm5StudentProfile
          studentId={profileId}
          yearId={selectedYear ?? undefined}
          onClose={() => setProfileId(null)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

/* ---------------- breadcrumb crumb ---------------- */
function Crumb({ label, icon: Icon, onClick, active, ec, last }: { label: string; icon?: typeof Users; onClick?: () => void; active?: boolean; ec?: string; last?: boolean }) {
  return (
    <>
      {onClick && !active && (
        <button type="button" className="d5-chip d5-chip-plain cursor-pointer" onClick={onClick}>
          {Icon && <Icon size={11} strokeWidth={2.4} />}
          {label}
          {ec ? ` · ${ethiopianYearOf(ec)} E.C.` : ""}
        </button>
      )}
      {(active || !onClick) && (
        <span className={cn("d5-chip", active && "d5-ring")}>{label}</span>
      )}
      {!last && <ChevronLeft size={13} strokeWidth={2.4} style={{ color: "var(--ink-3)", transform: "rotate(180deg)" }} aria-hidden />}
    </>
  );
}

/* ---------------- grade tile (numbered gem) ---------------- */
function GradeTile({ level, zone, students, sections, onClick }: { level: number; zone: (typeof GRADE_ZONES)[number]; students: number; sections: number; onClick: () => void }) {
  return (
    <Zone z={zone}>
      <button type="button" className="d5-tile" onClick={onClick}>
        <span className="d5-gem d5-data" style={{ width: 54, height: 54, fontSize: "1.35rem" }}>{level}</span>
        <span className="min-w-0 flex-1">
          <span className="d5-display block text-[1.3rem]" style={{ color: "var(--a-ink, var(--ink))" }}>Grade {level}</span>
          <span className="block truncate text-[0.8rem] font-medium" style={{ color: "var(--ink-2)" }}>{students} students · {sections} sections</span>
        </span>
      </button>
    </Zone>
  );
}

/* ---------------- generic dashed add-tile ---------------- */
function AddTile({ icon: Icon, label, onClick }: { icon: typeof Users; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="d5-tile border-dashed"
      style={{ background: "transparent", boxShadow: "none", borderStyle: "dashed", borderColor: "var(--edge-strong)" }}
      onClick={onClick}
    >
      <span className="d5-gem" style={{ width: 46, height: 46, background: "var(--well)", color: "var(--ink-2)", boxShadow: "inset 0 2px 5px -1px var(--well-edge)" }}>
        <Icon size={20} strokeWidth={2.2} />
      </span>
      <span className="d5-display text-[1.1rem]" style={{ color: "var(--ink-2)" }}>{label}</span>
    </button>
  );
}

/* ============================================================
   THE ROSTER — roll-ordered, drag-reorderable, inline roll edit
   ============================================================ */
function RosterList({
  roster, frozen, editingRoll, onEditRoll, onOpen, onReorder,
}: {
  roster: YearsPayload["students"];
  frozen: boolean;
  editingRoll: string | null;
  onEditRoll: (id: string | null) => void;
  onOpen: (id: string) => void;
  onReorder: (orderedIds: string[]) => Promise<void>;
}) {
  const [order, setOrder] = useState<string[] | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byId = useMemo(() => new Map(roster.map((s) => [s.id, s])), [roster]);
  /* merge any local drag order with the live roster: ids that left the
     roster drop out, fresh arrivals append in roll order — so refetches
     (Add Student, transfers) always show every student */
  const ids = useMemo(() => {
    if (!order) return roster.map((s) => s.id);
    const kept = order.filter((id) => byId.has(id));
    const arrivals = roster.filter((s) => !order.includes(s.id)).map((s) => s.id);
    return [...kept, ...arrivals];
  }, [order, byId, roster]);

  const onDragEnd = (e: DragEndEvent) => {
    if (frozen) return;
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = ids.indexOf(String(active.id));
    const newIdx = ids.indexOf(String(over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    const next = [...ids];
    next.splice(newIdx, 0, ...next.splice(oldIdx, 1));
    setOrder(next);
    void onReorder(next);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {ids.map((id) => {
          const s = byId.get(id);
          if (!s) return null;
          return (
            <RosterRow
              key={s.id}
              student={s}
              roll={ids.indexOf(s.id) + 1}
              editing={editingRoll === s.id}
              frozen={frozen}
              maxRoll={ids.length}
              onEdit={() => onEditRoll(s.id)}
              onCancel={() => onEditRoll(null)}
              onOpen={() => onOpen(s.id)}
              onCommitRoll={async (n) => {
                if (frozen) return;
                const next = [...ids];
                next.splice(next.indexOf(s.id), 1);
                next.splice(Math.max(0, Math.min(next.length, n - 1)), 0, s.id);
                setOrder(next);
                onEditRoll(null);
                await onReorder(next);
              }}
            />
          );
        })}
      </SortableContext>
    </DndContext>
  );
}

function RosterRow({
  student, roll, editing, frozen, maxRoll, onEdit, onCancel, onOpen, onCommitRoll,
}: {
  student: YearsPayload["students"][number]; roll: number; editing: boolean; frozen: boolean; maxRoll: number;
  onEdit: () => void; onCancel: () => void; onOpen: () => void; onCommitRoll: (n: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: student.id });
  const [val, setVal] = useState(String(roll));

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="d5-row group"
      data-dragging={isDragging}
    >
      <button
        type="button"
        className={cn("d5-roll shrink-0 touch-none active:cursor-grabbing", frozen ? "cursor-not-allowed opacity-30" : "cursor-grab")}
        aria-label={`Reorder ${personName(student.fullName)} (drag)`}
        disabled={frozen}
        title={frozen ? "Clear the search to reorder" : "Drag to reorder"}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={13} strokeWidth={2.4} />
      </button>

      {editing ? (
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <input
            className="d5-input d5-data w-[74px] px-2 py-1 text-center"
            type="number"
            min={1}
            max={maxRoll}
            value={editing ? val : String(roll)}
            autoFocus
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitRoll(Math.max(1, Math.min(maxRoll, Number(val) || roll)));
              if (e.key === "Escape") onCancel();
            }}
            aria-label={`Roll number for ${student.fullName}`}
          />
          <button type="button" className="d5-key d5-key-round h-8 w-8" onClick={() => onCommitRoll(Math.max(1, Math.min(maxRoll, Number(val) || roll)))} aria-label="Save roll number">
            <Check size={14} strokeWidth={2.6} />
          </button>
        </span>
      ) : (
        <span className="d5-roll d5-data shrink-0" style={{ minWidth: 34 }}>{roll}</span>
      )}

      <button type="button" className="min-w-0 flex-1 truncate text-left text-[0.95rem] font-semibold" onClick={onOpen} style={{ color: "var(--ink)" }} title={student.fullName}>
        {personName(student.fullName)}
      </button>

      {student.sex === "F" ? <span className="d5-chip d5-chip-plain hidden shrink-0 sm:inline-flex">F</span>
        : student.sex === "M" ? <span className="d5-chip d5-chip-plain hidden shrink-0 sm:inline-flex">M</span> : null}

      <button type="button" className={cn("d5-key d5-key-round h-8 w-8 shrink-0 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100", frozen && "pointer-events-none !opacity-0")} onClick={onEdit} disabled={frozen} aria-label={`Edit roll number of ${personName(student.fullName)}`} title={frozen ? "Clear the search to edit roll numbers" : "Edit roll number"}>
        <Pencil size={13} strokeWidth={2.3} />
      </button>
    </div>
  );
}

/* ============================================================
   ADD POPUPS
   ============================================================ */
function AddYearPop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const thisYear = new Date().getUTCFullYear();
  const { loading, error, run } = useD5Post<{ id: string }>();
  const [start, setStart] = useState(`${thisYear}-09-01`);
  const [end, setEnd] = useState(`${thisYear + 1}-07-30`);
  const [current, setCurrent] = useState(false);
  return (
    <Popup open={open} onClose={onClose} gem={CalendarPlus} zone="mint" title="Add Year" width={430}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <input type="date" className="d5-input" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ends">
            <input type="date" className="d5-input" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center justify-between gap-3 rounded-2 px-1 py-1">
          <span className="text-[0.9rem] font-semibold" style={{ color: "var(--ink)" }}>Set as current</span>
          <button type="button" className="d5-switch" data-on={current} onClick={() => setCurrent((c) => !c)} aria-label="Set as current year" />
        </label>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d5-key d5-key-acc px-5 py-2.5 text-[0.88rem] font-bold"
            disabled={loading}
            onClick={() =>
              run(() => api<{ id: string }>("/api/dm/years", { method: "POST", body: JSON.stringify({ startDate: start, endDate: end, makeCurrent: current }) }))
                ?.then((r) => { if (r) onCreated(r.id); })
            }
          >
            {loading ? "Creating…" : "Create"}
          </button>
        </div>
      </div>
    </Popup>
  );
}

function AddGradePop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD5Post<{ id: string }>();
  const [level, setLevel] = useState("");
  return (
    <Popup open={open} onClose={onClose} gem={GraduationCap} zone="mint" title="Add Grade" width={400}>
      <div className="space-y-4">
        <Field label="Grade level">
          <input
            className="d5-input d5-data"
            type="number" min={1} max={14} placeholder="e.g. 13"
            value={level} onChange={(e) => setLevel(e.target.value)} autoFocus
          />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d5-key d5-key-acc px-5 py-2.5 text-[0.88rem] font-bold"
            disabled={loading || !level}
            onClick={() =>
              run(() => api<{ id: string }>("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: Number(level) }) }))
                ?.then((r) => { if (r) onCreated(r.id); })
            }
          >
            {loading ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </Popup>
  );
}

function AddSectionPop({ open, grade, onClose, onCreated }: { open: boolean; grade: YearsPayload["grades"][number] | null; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD5Post<{ id: string }>();
  const [name, setName] = useState("");
  return (
    <Popup open={open} onClose={onClose} gem={DoorOpen} zone="mint" title={grade ? `Add Section · Grade ${grade.level}` : "Add Section"} width={400}>
      <div className="space-y-4">
        <Field label="Section letter">
          <input
            className="d5-input d5-data uppercase"
            placeholder="e.g. E" maxLength={2}
            value={name} onChange={(e) => setName(e.target.value.toUpperCase())} autoFocus
          />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d5-key d5-key-acc px-5 py-2.5 text-[0.88rem] font-bold"
            disabled={loading || !name || !grade}
            onClick={() =>
              grade && run(() => api<{ id: string }>("/api/admin/sections", { method: "POST", body: JSON.stringify({ gradeId: grade.id, name }) }))
                ?.then((r) => { if (r) onCreated(r.id); })
            }
          >
            {loading ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </Popup>
  );
}

function AddStudentPop({ open, section, yearId, onClose, onCreated }: { open: boolean; section: YearsPayload["grades"][number]["sections"][number] | null; yearId: string | null; onClose: () => void; onCreated: () => void }) {
  const { loading, error, run } = useD5Post<{ id: string }>();
  const [fullName, setFullName] = useState("");
  const [sex, setSex] = useState<"M" | "F">("M");
  const [guardianPhone, setGuardianPhone] = useState("");
  return (
    <Popup open={open} onClose={onClose} gem={UserPlus} zone="mint" title={section ? `Add Student · ${section.label}` : "Add Student"} width={440}>
      <div className="space-y-4">
        <Field label="Full name">
          <input className="d5-input" placeholder="e.g. Abesalom Tesfaye" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
        </Field>
        <Field label="Sex">
          <div className="d5-seg">
            {(["M", "F"] as const).map((s) => (
              <button key={s} type="button" className="d5-seg-item" data-on={sex === s} onClick={() => setSex(s)}>{s === "M" ? "Male" : "Female"}</button>
            ))}
          </div>
        </Field>
        <Field label="Guardian phone">
          <input className="d5-input" placeholder="Optional" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d5-key d5-key-acc px-5 py-2.5 text-[0.88rem] font-bold"
            disabled={loading || fullName.trim().length < 3 || !section}
            onClick={() =>
              section && run(() => api<{ id: string }>("/api/dm5/enroll", {
                method: "POST",
                body: JSON.stringify({ sectionId: section.id, yearId: yearId ?? undefined, fullName, sex, guardianPhone: guardianPhone || undefined }),
              }))?.then((r) => { if (r) { onCreated(); setFullName(""); setGuardianPhone(""); } })
            }
          >
            {loading ? "Enrolling…" : "Enroll"}
          </button>
        </div>
        <p className="text-center text-[0.7rem] font-medium" style={{ color: "var(--ink-3)" }}>
          A sign-in code is issued automatically · created {fmtDay(new Date())}
        </p>
      </div>
    </Popup>
  );
}
