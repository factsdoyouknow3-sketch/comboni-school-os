"use client";
import { Fragment, useMemo, useState, type CSSProperties } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, CalendarDays, Check, Clock, DoorOpen, Pencil, Plus, RotateCw, Save, Trash2,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { D8Header, EmptyState, Skel, Spin, fmtTime, useScreenTheme } from "./kit";

/* ============================================================
   TIMETABLE — the Director's control room, rendered inline.
   Browse every grade and section on the weekly 7-period grid;
   "Edit Timetable" turns the grid itself into the builder:
   cells open compact inline selects (never a popup, drawer or
   sheet), edits stage in place and commit through one Save —
   or a Cancel that discards them. Overlaps are refused
   server-side (409); failed saves stay marked "Pending sync"
   until retried, never silently dropped.
   ============================================================ */

type Directory = {
  yearId: string;
  grades: {
    id: string; level: number; name: string; stream: string;
    sections: { id: string; name: string; room: string | null; students: number; subjects: number; slots: number }[];
  }[];
};
type SubjectLite = { id: string; name: string; color: string; icon: string };
type Lesson = {
  slotId: string; dayOfWeek: number; startMinutes: number; endMinutes: number; room: string;
  subject: SubjectLite; teacher: { fullName: string; title: string } | null;
  sectionId: string; sectionLabel: string;
};
type Assignment = { id: string; subject: SubjectLite; teacher: { fullName: string; title: string } | null };
type TimetableData = { section: { id: string; label: string }; lessons: Lesson[]; assignments: Assignment[] };

/* the staged inline edit — one cell at a time, kept until Save or Cancel */
type TtDraft = {
  lesson: Lesson | null;
  assignmentId: string;
  day: number;
  periodN: number;
  room: string;
};

const DAYS: { n: number; label: string }[] = [
  { n: 1, label: "Mon" }, { n: 2, label: "Tue" }, { n: 3, label: "Wed" }, { n: 4, label: "Thu" }, { n: 5, label: "Fri" },
];
/** Mon–Fri, 07:30–15:50 with break + lunch gaps baked in. */
const PERIODS: { n: number; start: number; end: number }[] = [
  { n: 1, start: 450, end: 490 }, { n: 2, start: 500, end: 540 }, { n: 3, start: 550, end: 590 },
  { n: 4, start: 620, end: 660 }, { n: 5, start: 670, end: 710 }, { n: 6, start: 760, end: 840 },
  { n: 7, start: 850, end: 890 },
];

function periodOf(startMinutes: number) {
  return (
    PERIODS.find((p) => startMinutes >= p.start && startMinutes < p.end) ??
    [...PERIODS].reverse().find((p) => p.start <= startMinutes) ??
    PERIODS[0]
  );
}
function dayLabel(n: number): string {
  return DAYS.find((d) => d.n === n)?.label ?? "—";
}
function codeOf(name: string): string {
  return name.slice(0, 3).toUpperCase();
}
function shortTeacher(fullName: string): string {
  return fullName.trim().split(/\s+/)[0].slice(0, 6);
}
/** compact room codes — "Biology Lab" → "B-LAB", "B12" → "B12" */
function shortRoom(room: string): string {
  const words = room.trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 6).toUpperCase();
  return `${words[0][0].toUpperCase()}-${words[words.length - 1].slice(0, 3).toUpperCase()}`;
}

/* ---------- theme-aware inline pieces ---------- */

function cellStyle(l: Lesson | undefined, light: boolean): CSSProperties {
  if (!l) {
    return light
      ? { background: "#ffffff", borderColor: "rgba(24,20,31,0.1)", boxShadow: "inset 0 2px 4px rgba(24,20,31,0.05)" }
      : {};
  }
  const base: CSSProperties = { "--tt-c": l.subject.color } as CSSProperties;
  if (!light) return base;
  return {
    ...base,
    background: `linear-gradient(165deg, color-mix(in srgb, ${l.subject.color} 26%, #ffffff), color-mix(in srgb, ${l.subject.color} 10%, #ffffff))`,
    borderColor: `color-mix(in srgb, ${l.subject.color} 35%, transparent)`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.75), 0 3px 8px -3px color-mix(in srgb, ${l.subject.color} 30%, transparent)`,
  };
}

function lightInputStyle(light: boolean): CSSProperties | undefined {
  return light ? { background: "#ffffff", color: "#1e1b2e", borderColor: "rgba(124,58,237,0.45)" } : undefined;
}

/* the accent violet section/target chip */
const ACTIVE_CHIP: CSSProperties = {
  color: "#fff",
  background: "radial-gradient(120% 150% at 16% 6%, rgba(255,255,255,0.24), transparent 44%), linear-gradient(168deg, #7c3aed, #4c1d95)",
  borderColor: "rgba(255,255,255,0.25)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.26), 0 6px 14px -6px rgba(124,58,237,0.65)",
};

/* ============================================================
   THE INLINE EDITOR — compact selects that grow below the
   tapped cell's row, inside the grid itself.
   ============================================================ */

function InlineEditor({ draft, assignments, light, removing, setField, onRemove }: {
  draft: TtDraft;
  assignments: Assignment[];
  light: boolean;
  removing: string | null;
  setField: <K extends keyof TtDraft>(k: K, v: TtDraft[K]) => void;
  onRemove: (lesson: Lesson) => void;
}) {
  const lesson = draft.lesson;
  const input = lightInputStyle(light);
  const mini = { display: "block", marginBottom: 3, opacity: 0.6 } as const;

  return (
    <div style={{ gridColumn: "1 / -1" }}>
      <div
        className="d8-sec"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          gap: "8px 10px",
          background: light ? "rgba(124,58,237,0.07)" : "rgba(124,58,237,0.12)",
          borderColor: light ? "rgba(124,58,237,0.32)" : "rgba(167,139,250,0.42)",
        }}
      >
        <label className="min-w-[150px]" style={{ flex: "2 1 150px" }}>
          <span className="d8-tt-day" style={mini}>Subject · Teacher</span>
          <select
            className="d8-tt-in"
            style={input}
            value={draft.assignmentId}
            disabled={assignments.length === 0}
            onChange={(e) => setField("assignmentId", e.target.value)}
          >
            {assignments.length === 0 && <option value="">No subjects assigned yet</option>}
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.subject.name}{a.teacher ? ` · ${a.teacher.title ? `${a.teacher.title} ` : ""}${a.teacher.fullName}` : " · TBA"}
              </option>
            ))}
          </select>
        </label>
        <label style={{ flex: "1 1 84px" }}>
          <span className="d8-tt-day" style={mini}>Day</span>
          <select className="d8-tt-in" style={input} value={draft.day} onChange={(e) => setField("day", Number(e.target.value))}>
            {DAYS.map((d) => <option key={d.n} value={d.n}>{d.label}</option>)}
          </select>
        </label>
        <label style={{ flex: "1 1 124px" }}>
          <span className="d8-tt-day" style={mini}>Period</span>
          <select className="d8-tt-in" style={input} value={draft.periodN} onChange={(e) => setField("periodN", Number(e.target.value))}>
            {PERIODS.map((p) => <option key={p.n} value={p.n}>{`P${p.n} · ${fmtTime(p.start)}–${fmtTime(p.end)}`}</option>)}
          </select>
        </label>
        <label style={{ flex: "1 1 78px" }}>
          <span className="d8-tt-day" style={mini}>Room</span>
          <input
            className="d8-tt-in"
            style={input}
            value={draft.room}
            maxLength={12}
            placeholder="B12"
            onChange={(e) => setField("room", e.target.value.toUpperCase())}
          />
        </label>
        {lesson && (
          <button
            type="button"
            className="d8-tt-in"
            disabled={removing === lesson.slotId}
            onClick={() => onRemove(lesson)}
            style={{
              color: "#fb7185",
              borderColor: "rgba(244,63,94,0.55)",
              background: light ? "rgba(244,63,94,0.08)" : "rgba(244,63,94,0.12)",
              cursor: "pointer",
              fontWeight: 800,
              flex: "0 0 auto",
            }}
          >
            {removing === lesson.slotId ? <Spin size={11} /> : <Trash2 size={11} strokeWidth={2.4} />} Remove
          </button>
        )}
        {assignments.length === 0 && (
          <span style={{ flex: "1 1 100%", display: "flex", alignItems: "center", gap: 6, fontSize: "0.62rem", fontWeight: 700, color: "#fb7185" }}>
            <AlertTriangle size={11} strokeWidth={2.2} /> No subjects assigned to this class yet — assign teachers first.
          </span>
        )}
        <span className="d8-tt-day" style={{ flex: "1 1 100%", opacity: 0.5, letterSpacing: "0.1em" }}>
          Nothing is written until you tap Save below.
        </span>
      </div>
    </div>
  );
}

/* ============================================================
   THE SCREEN
   ============================================================ */

export function D8Timetable({ onBack, unreadNotifications, yearLabel }: {
  onBack: () => void; unreadNotifications: number; yearLabel?: string;
}) {
  const { theme, toggle } = useScreenTheme("timetable", "dark");
  const qc = useQueryClient();
  const { toast } = useToast();
  const light = theme === "light";

  const [gradeLevel, setGradeLevel] = useState<number | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [isEditingTimetable, setEditing] = useState(false);
  const [draft, setDraft] = useState<TtDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [pendingSync, setPendingSync] = useState(false);

  /* the directory: every grade and its sections */
  const dirQ = useQuery<Directory>({
    queryKey: ["d8", "/api/timetable"],
    queryFn: () => api<Directory>("/api/timetable"),
    staleTime: 30_000,
  });
  const grades = dirQ.data?.grades ?? [];
  const activeGrade = grades.find((g) => g.level === gradeLevel) ?? grades[0] ?? null;
  const activeSection = activeGrade?.sections.find((s) => s.id === sectionId) ?? activeGrade?.sections[0] ?? null;
  const activeId = activeSection?.id ?? null;

  /* one section's lessons + its subject·teacher assignments */
  const ttQ = useQuery<TimetableData>({
    queryKey: ["d8-timetable", activeId],
    queryFn: () => api<TimetableData>(`/api/admin/timetable?section=${encodeURIComponent(activeId ?? "")}`),
    enabled: !!activeId,
    staleTime: 10_000,
  });
  const lessons = ttQ.data?.lessons ?? [];
  const assignments = ttQ.data?.assignments ?? [];

  /* lessons bucketed by day + period */
  const cells = useMemo(() => {
    const m = new Map<string, Lesson[]>();
    for (const l of lessons) {
      const p = periodOf(l.startMinutes);
      const k = `${l.dayOfWeek}-${p.n}`;
      const list = m.get(k) ?? [];
      list.push(l);
      m.set(k, list);
    }
    return m;
  }, [lessons]);

  /* an edit counts as changed when it would write anything new */
  const draftChanged = (d: TtDraft): boolean => {
    const l = d.lesson;
    if (!l) return true;
    const current = assignments.find((a) => a.subject.id === l.subject.id);
    return (
      d.assignmentId !== (current?.id ?? "") ||
      d.day !== l.dayOfWeek ||
      d.periodN !== periodOf(l.startMinutes).n ||
      d.room.trim() !== (l.room ?? "")
    );
  };

  const openCell = (day: number, periodN: number) => {
    const lesson = (cells.get(`${day}-${periodN}`) ?? [])[0] ?? null;
    const preset = lesson ? assignments.find((a) => a.subject.id === lesson.subject.id) : undefined;
    setDraft({
      lesson,
      assignmentId: preset?.id ?? assignments[0]?.id ?? "",
      day,
      periodN,
      room: lesson?.room ?? activeSection?.room ?? "",
    });
    setPendingSync(false);
  };

  const onCellTap = (day: number, periodN: number) => {
    if (!isEditingTimetable) return;
    if (draft && draft.day === day && draft.periodN === periodN) {
      setDraft(null); /* tap the open cell again to collapse the editor */
      return;
    }
    openCell(day, periodN);
  };

  const setField = <K extends keyof TtDraft>(k: K, v: TtDraft[K]) => {
    setDraft((d) => (d ? { ...d, [k]: v } : d));
  };

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["d8-timetable"] });
    await qc.invalidateQueries({ queryKey: ["d8", "/api/timetable"] });
    void qc.invalidateQueries({ queryKey: ["d8", "/api/dm5/home"] });
  };

  const saveDraft = async () => {
    if (!draft || !draft.assignmentId || !activeId) return;
    const lesson = draft.lesson;
    const period = PERIODS.find((p) => p.n === draft.periodN) ?? PERIODS[0];
    setSaving(true);
    try {
      const body = {
        assignmentId: draft.assignmentId,
        dayOfWeek: draft.day,
        startMinutes: period.start,
        endMinutes: period.end,
        room: draft.room.trim(),
      };
      if (lesson) {
        await api("/api/admin/timetable", { method: "PUT", body: JSON.stringify({ id: lesson.slotId, ...body }) });
      } else {
        await api("/api/admin/timetable", { method: "POST", body: JSON.stringify(body) });
      }
      setDraft(null);
      setPendingSync(false);
      setEditing(false);
      toast({ title: "Timetable updated — synced to every mode" });
      await refresh();
    } catch (e) {
      /* keep the edit staged — never silently drop it */
      setPendingSync(true);
      toast({
        title: "Timetable not saved",
        description: e instanceof Error ? e.message : "The school server could not be reached.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const removeLesson = async (lesson: Lesson) => {
    setRemovingId(lesson.slotId);
    try {
      await api(`/api/admin/timetable?id=${encodeURIComponent(lesson.slotId)}`, { method: "DELETE" });
      toast({ title: "Lesson removed", description: `${lesson.subject.name} taken off ${dayLabel(lesson.dayOfWeek)}.` });
      setDraft((d) => (d?.lesson?.slotId === lesson.slotId ? null : d));
      setPendingSync(false);
      await refresh();
    } catch (e) {
      toast({
        title: "Not removed",
        description: e instanceof Error ? e.message : "Try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setRemovingId(null);
    }
  };

  const dropDraft = (notify: boolean) => {
    if (notify && draft && draftChanged(draft)) {
      toast({ title: "Unsaved changes discarded" });
    }
    setDraft(null);
    setPendingSync(false);
  };

  const toggleEdit = () => {
    if (!isEditingTimetable) {
      setEditing(true);
      return;
    }
    dropDraft(true);
    setEditing(false);
  };

  const cancelEdits = () => {
    dropDraft(true);
    setEditing(false);
  };

  const canSave = !!draft && !!draft.assignmentId && draftChanged(draft);

  const editToggle = (
    <button
      type="button"
      onClick={toggleEdit}
      aria-pressed={isEditingTimetable}
      title={isEditingTimetable ? "Finish editing" : "Start editing the timetable"}
      className="d8-key d8-press"
      style={{
        padding: "9px 13px",
        fontSize: "0.7rem",
        color: "#fff",
        whiteSpace: "nowrap",
        border: "1px solid rgba(255,255,255,0.24)",
        background: "radial-gradient(120% 150% at 16% 6%, rgba(255,255,255,0.26), transparent 44%), linear-gradient(168deg, #7c3aed, #4c1d95)",
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.28), 0 10px 20px -8px rgba(124,58,237,0.6)${isEditingTimetable ? ", 0 0 0 2px rgba(167,139,250,0.65)" : ""}`,
      }}
    >
      {isEditingTimetable ? <Check size={13} strokeWidth={2.8} /> : <Pencil size={13} strokeWidth={2.6} />}
      {isEditingTimetable ? "Editing…" : "Edit Timetable"}
    </button>
  );

  return (
    <div className="d8-ttable d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
      <D8Header
        title="Timetable"
        subtitle="The school week · swipe the grid sideways"
        titleSize="1.06rem"
        theme={theme}
        onToggleTheme={toggle}
        unreadNotifications={unreadNotifications}
        back={{ onClick: onBack, label: "Back to School hub" }}
        right={editToggle}
      />

      <div className="d8-stag relative z-[1] space-y-3 px-4 pt-3">
        {isEditingTimetable && (
          <div className="d8-chip" style={{ background: "rgba(124,58,237,0.16)", borderColor: "rgba(124,58,237,0.5)", fontSize: "0.68rem" }}>
            <Pencil size={11} strokeWidth={2.4} /> Editing — pick the class, then tap cells to add or change lessons
          </div>
        )}

        {/* ---------- grade picker ---------- */}
        {dirQ.isLoading ? (
          <div className="flex gap-1.5">
            {[0, 1, 2, 3].map((i) => <Skel key={i} className="h-10 w-[86px]" />)}
          </div>
        ) : (
          <div
            className="d8-seg"
            style={{
              "--ka": "#7c3aed",
              ...(isEditingTimetable
                ? { boxShadow: "inset 0 2px 5px rgba(0,0,0,0.4), 0 0 0 2px rgba(124,58,237,0.55)" }
                : undefined),
            } as CSSProperties}
          >
            {grades.map((g) => (
              <button
                key={g.id}
                type="button"
                className="d8-seg-item"
                data-on={activeGrade?.id === g.id ? "true" : undefined}
                aria-pressed={activeGrade?.id === g.id}
                onClick={() => { setGradeLevel(g.level); setSectionId(null); dropDraft(true); }}
              >
                {`Grade ${g.level}`}
              </button>
            ))}
          </div>
        )}

        {/* ---------- section picker ---------- */}
        {activeGrade && !dirQ.isLoading && (
          <div
            className="d8-noscroll flex gap-1.5 overflow-x-auto pb-0.5"
            style={{
              borderRadius: 14,
              padding: 2,
              ...(isEditingTimetable ? { boxShadow: "0 0 0 2px rgba(124,58,237,0.4)" } : undefined),
            }}
          >
            {activeGrade.sections.map((s) => {
              const on = activeSection?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  className="d8-chip d8-press shrink-0"
                  aria-pressed={on}
                  onClick={() => { setSectionId(s.id); dropDraft(true); }}
                  style={on ? ACTIVE_CHIP : isEditingTimetable ? { boxShadow: "inset 0 0 0 1.5px rgba(124,58,237,0.45)" } : undefined}
                >
                  <span className="d8-data">{`${activeGrade.level}${s.name}`}</span>
                  <span className="d8-data" style={{ fontSize: "0.62rem", opacity: 0.65 }}>{s.students}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* ---------- the weekly grid ---------- */}
        {ttQ.isLoading && activeId ? (
          <div className="d8-sec space-y-2" style={{ padding: 12 }}>
            <Skel className="h-4 w-2/3" />
            {[0, 1, 2, 3, 4].map((i) => <Skel key={i} className="h-[52px]" />)}
          </div>
        ) : !activeSection ? (
          <EmptyState icon={DoorOpen} text="No sections yet" hint="Create classes first — then lay out their week here." />
        ) : ttQ.isError ? (
          <div>
            <EmptyState icon={CalendarDays} text="Timetable unavailable" hint="The class timetable could not be reached just now." />
            <div className="flex justify-center">
              <button type="button" className="d8-key" onClick={() => void ttQ.refetch()}>Try again</button>
            </div>
          </div>
        ) : (
          <div className="d8-sec" style={{ padding: "10px 12px 12px" }}>
            <div className="mb-1.5 flex items-center justify-between px-0.5">
              <span className="d8-label opacity-50">Mon–Fri · P1–P7</span>
              <span className="text-[0.62rem] font-bold opacity-45">swipe for later periods →</span>
            </div>
            <div className="d8-noscroll" style={{ overflowX: "auto", overscrollBehaviorX: "contain" }}>
              <div className="d8-tt-grid" style={{ gridTemplateColumns: "44px repeat(7, 76px)" }}>
                {/* period header */}
                <span aria-hidden />
                {PERIODS.map((p) => (
                  <span
                    key={`h-${p.n}`}
                    className="d8-tt-day d8-data"
                    style={{ textAlign: "center", padding: "2px 0" }}
                    title={`P${p.n} · ${fmtTime(p.start)}–${fmtTime(p.end)}`}
                  >
                    {`P${p.n}`}
                  </span>
                ))}

                {/* day rows */}
                {DAYS.map((d) => (
                  <Fragment key={d.n}>
                    <span className="d8-tt-day d8-data flex items-center justify-center" style={{ opacity: 0.62 }}>{d.label}</span>
                    {PERIODS.map((p) => {
                      const ls = cells.get(`${d.n}-${p.n}`) ?? [];
                      const l = ls[0];
                      const isTarget = !!draft && draft.day === d.n && draft.periodN === p.n;
                      return (
                        <button
                          key={`c-${d.n}-${p.n}`}
                          type="button"
                          className="d8-tt-cell"
                          style={cellStyle(l, light)}
                          data-edit={isEditingTimetable ? "true" : undefined}
                          data-filled={l ? "true" : undefined}
                          data-editing={isTarget ? "true" : undefined}
                          disabled={!isEditingTimetable}
                          onClick={() => onCellTap(d.n, p.n)}
                          aria-label={l
                            ? `${l.subject.name}${l.teacher ? ` · ${l.teacher.fullName}` : ""} · ${dayLabel(d.n)} P${p.n}`
                            : `Empty · ${dayLabel(d.n)} P${p.n}`}
                          title={l
                            ? `${l.subject.name}${l.teacher ? ` · ${l.teacher.title ? `${l.teacher.title} ` : ""}${l.teacher.fullName}` : ""} · ${l.room || "no room"} · ${fmtTime(l.startMinutes)}–${fmtTime(l.endMinutes)}`
                            : isEditingTimetable ? "Tap to add a lesson" : undefined}
                        >
                          {l ? (
                            <>
                              <span className="d8-data" style={{ fontSize: "0.56rem", lineHeight: 1.1, whiteSpace: "nowrap" }}>{codeOf(l.subject.name)}</span>
                              <span style={{ fontSize: "0.54rem", fontWeight: 700, lineHeight: 1.15, opacity: 0.78, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {l.teacher ? shortTeacher(l.teacher.fullName) : "—"}
                              </span>
                              {l.room && (
                                <span className="d8-data" style={{ fontSize: "0.52rem", lineHeight: 1.1, opacity: 0.6, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {shortRoom(l.room)}
                                </span>
                              )}
                              {ls.length > 1 && (
                                <span
                                  className="d8-data absolute right-0.5 top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full px-0.5"
                                  style={{ background: "#e11d48", color: "#fff", fontSize: "0.46rem" }}
                                  aria-label={`${ls.length} lessons in this period`}
                                >
                                  {ls.length}
                                </span>
                              )}
                            </>
                          ) : isEditingTimetable ? (
                            <Plus size={14} strokeWidth={2.5} style={{ color: "#a78bfa", opacity: 0.8 }} />
                          ) : null}
                        </button>
                      );
                    })}

                    {/* the inline editor — an expanded panel growing below its row */}
                    {draft && draft.day === d.n && (
                      <InlineEditor
                        draft={draft}
                        assignments={assignments}
                        light={light}
                        removing={removingId}
                        setField={setField}
                        onRemove={(lesson) => void removeLesson(lesson)}
                      />
                    )}
                  </Fragment>
                ))}
              </div>
            </div>

            {/* period times legend */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5" style={{ borderTop: "1px solid rgba(127,127,150,0.18)", paddingTop: 10 }}>
              <Clock size={12} strokeWidth={2.2} style={{ opacity: 0.55 }} />
              {PERIODS.map((p) => (
                <span key={`lg-${p.n}`} className="d8-chip d8-data" style={{ fontSize: "0.6rem", padding: "3px 8px" }}>
                  {`P${p.n} ${fmtTime(p.start)}`}
                </span>
              ))}
            </div>
            {lessons.length === 0 && !isEditingTimetable && (
              <p className="mt-2 text-center text-[0.74rem] font-semibold opacity-55">
                The week is open — tap Edit Timetable to start laying out lessons.
              </p>
            )}
          </div>
        )}

        {/* ---------- Save / Cancel — the commit bar ---------- */}
        {isEditingTimetable && (
          <div
            className="d8-enter sticky z-20"
            style={{
              bottom: "calc(96px + env(safe-area-inset-bottom))",
              marginTop: 10,
              display: "flex",
              alignItems: "center",
              gap: 10,
              borderRadius: 18,
              padding: "10px 12px",
              background: light ? "rgba(255,255,255,0.94)" : "rgba(13,10,24,0.9)",
              border: `1px solid ${light ? "rgba(124,58,237,0.32)" : "rgba(167,139,250,0.38)"}`,
              backdropFilter: "blur(14px) saturate(1.15)",
              WebkitBackdropFilter: "blur(14px) saturate(1.15)",
              boxShadow: light ? "0 14px 30px rgba(76,29,149,0.16)" : "0 18px 36px rgba(0,0,0,0.6)",
            }}
          >
            {activeSection && activeGrade && (
              <span className="d8-chip d8-data shrink-0" style={ACTIVE_CHIP}>{`${activeGrade.level}${activeSection.name}`}</span>
            )}
            <span className="min-w-0 flex-1 truncate" style={{ fontSize: "0.72rem", fontWeight: 700, opacity: draft ? 0.85 : 0.55 }}>
              {draft
                ? canSave
                  ? draft.lesson
                    ? "Editing an existing lesson — Save writes it to every mode."
                    : "New lesson staged — Save writes it to every mode."
                  : "No changes to save yet."
                : "Tap a cell in the grid to add or change a lesson."}
            </span>
            <button
              type="button"
              className="shrink-0"
              onClick={cancelEdits}
              style={{
                background: "none",
                border: "none",
                padding: "8px 6px",
                fontSize: "0.76rem",
                fontWeight: 800,
                textDecoration: "underline",
                textDecorationThickness: 1.5,
                textUnderlineOffset: 3,
                color: light ? "#6e6684" : "#c9c4dc",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <span className="relative inline-flex shrink-0">
              {pendingSync && (
                <span
                  className="d8-chip absolute"
                  style={{
                    top: -9,
                    left: 10,
                    zIndex: 1,
                    fontSize: "0.56rem",
                    padding: "2px 8px",
                    background: "linear-gradient(168deg, #f59e0b, #b45309)",
                    borderColor: "rgba(255,255,255,0.3)",
                    color: "#fff",
                    boxShadow: "0 4px 10px rgba(0,0,0,0.4)",
                    whiteSpace: "nowrap",
                  }}
                >
                  <Clock size={9} strokeWidth={2.4} /> Pending sync
                </span>
              )}
              <button
                type="button"
                className="d8-key"
                disabled={!canSave || saving}
                onClick={() => void saveDraft()}
                style={{
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.24)",
                  background: "radial-gradient(120% 150% at 16% 6%, rgba(255,255,255,0.26), transparent 44%), linear-gradient(168deg, #7c3aed, #4c1d95)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.28), 0 10px 20px -8px rgba(124,58,237,0.6)",
                }}
              >
                {saving ? <Spin size={14} /> : pendingSync ? <RotateCw size={14} strokeWidth={2.4} /> : <Save size={14} strokeWidth={2.4} />}
                {pendingSync ? "Retry save" : "Save"}
              </button>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
