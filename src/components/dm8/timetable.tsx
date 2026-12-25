"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, PenLine, Trash2 } from "lucide-react";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PERIODS, PortalSheet, SheetCTA, SpecWell, Stamp, ZeroState, d8Toast, fmtMinutes } from "./kit";
import { useD8, useD8Refresh, useDmStudents, useDmTeachers } from "./ui";

/* ============================================================
   D8 TIMETABLE — fast inline editing. The P1–P7 grid is the
   canonical school day; tapping a cell in Edit mode opens a
   compact popover with LOCKED period context and a single
   subject decision. Saving patches the canonical slot that
   Student Mode and Teacher Mode both read.
   ============================================================ */

type Lesson = {
  slotId: string;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  room: string;
  subject: { id: string; name: string; color: string; icon: string };
  teacher: { id: string; fullName: string; title: string } | null;
  sectionId: string;
  sectionLabel: string;
};
type TtPayload = {
  section: { id: string; label: string };
  lessons: Lesson[];
  assignments: { id: string; subject: { id: string; name: string; color: string; icon: string }; teacher: { fullName: string; title: string } | null }[];
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export function D8Timetable() {
  const d8 = useD8();
  const studentsQ = useDmStudents();
  const [editing, setEditing] = useState(false);

  const sections = useMemo(
    () => (studentsQ.data?.grades ?? []).flatMap((g) => g.sections.map((s) => ({ ...s, level: g.level }))),
    [studentsQ.data],
  );

  /* default: today (Monday on weekends) + the first section of the largest grade */
  const defaults = useMemo(() => {
    const today = new Date().getDay();
    const dow = Math.min(Math.max(today, 1), 5);
    const largest = [...(studentsQ.data?.grades ?? [])].sort((a, b) => b.students - a.students)[0];
    const sectionId = largest?.sections[0]?.id ?? sections[0]?.id ?? "";
    return { dow, sectionId };
  }, [studentsQ.data, sections]);

  const sel = d8.timetableSel ?? defaults;
  useEffect(() => {
    if (!d8.timetableSel && defaults.sectionId) d8.setTimetableSel(defaults);
  }, [d8, defaults]);

  const tt = useQuery<TtPayload>({
    queryKey: ["dm8-tt", sel.sectionId],
    queryFn: () => api<TtPayload>(`/api/admin/timetable?section=${encodeURIComponent(sel.sectionId)}`),
    enabled: !!sel.sectionId,
    staleTime: 10_000,
    retry: 1,
  });

  if (!sel.sectionId || studentsQ.isLoading) {
    return <div className="d8-card h-[420px]" role="status" aria-label="Loading timetable" />;
  }

  const grade = sections.find((s) => s.id === sel.sectionId);
  const gradeSections = sections.filter((s) => s.level === grade?.level);
  const lessonAt = (p: number): Lesson | undefined =>
    tt.data?.lessons.find((l) => l.dayOfWeek === sel.dow && Math.abs(l.startMinutes - PERIODS[p - 1].start) <= 40);

  return (
    <div className="flex flex-col gap-3">
      {/* ---------------- selector strip ---------------- */}
      <div className="d8-card d8-draft relative flex flex-col gap-3 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="d8-eyebrow d8-eyebrow-accent flex items-center gap-1.5">
            <CalendarClock size={11} strokeWidth={2.4} /> {tt.data?.section.label ?? grade?.label ?? "Class"}
          </p>
          <button
            type="button"
            className="d8-pill"
            data-on={editing || undefined}
            onClick={() => setEditing((e) => !e)}
            aria-pressed={editing}
          >
            <PenLine size={11} strokeWidth={2.6} /> {editing ? "Editing" : "Edit"}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Day">
          {DAYS.map((d, i) => (
            <button key={d} type="button" className="d8-pill" style={{ minHeight: 30, padding: "0 12px" }} data-on={sel.dow === i + 1 || undefined} onClick={() => d8.setTimetableSel({ ...sel, dow: i + 1 })}>
              {d}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Grade">
          {(studentsQ.data?.grades ?? []).map((g) => (
            <button
              key={g.id}
              type="button"
              className="d8-pill"
              style={{ minHeight: 30, padding: "0 12px" }}
              data-on={grade?.level === g.level || undefined}
              onClick={() => {
                const next = sections.find((s) => s.level === g.level);
                if (next) d8.setTimetableSel({ dow: sel.dow, sectionId: next.id });
              }}
            >
              Grade {g.level}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Section">
          {gradeSections.map((s) => (
            <button key={s.id} type="button" className="d8-pill" style={{ minHeight: 30, padding: "0 12px" }} data-on={sel.sectionId === s.id || undefined} onClick={() => d8.setTimetableSel({ dow: sel.dow, sectionId: s.id })}>
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* ---------------- P1–P7 matrix ---------------- */}
      <div className="flex flex-col gap-2">
        {PERIODS.map((p) => {
          const lesson = lessonAt(p.p);
          return (
            <div key={p.p} className="flex items-stretch gap-2">
              <div className="d8-period-rail" aria-label={`Period ${p.p} ${fmtMinutes(p.start)} to ${fmtMinutes(p.end)}`}>
                <span className="d8-title" style={{ fontSize: 14 }}>P{p.p}</span>
                <span className="d8-eyebrow" style={{ fontSize: 7.5, letterSpacing: "0.04em" }}>{fmtMinutes(p.start)}</span>
              </div>
              <button
                type="button"
                className={cn("d8-cell flex-1")}
                data-edit={editing || undefined}
                data-empty={!lesson || undefined}
                disabled={!editing}
                onClick={() => {
                  if (!editing) return;
                  d8.setCellEditor({
                    sectionId: sel.sectionId,
                    sectionLabel: tt.data?.section.label ?? grade?.label ?? "",
                    dow: sel.dow,
                    period: p.p,
                    subjectId: lesson?.subject.id ?? null,
                  });
                }}
                aria-label={`Period ${p.p} ${lesson ? lesson.subject.name : "free"}${editing ? " — tap to edit" : ""}`}
              >
                {lesson ? (
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                    <span className="flex min-w-0 w-full flex-wrap items-center gap-1.5">
                      <span className="d8-title truncate">{lesson.subject.name}</span>
                      <SpecWell>{lesson.subject.id} · {lesson.room || "—"}</SpecWell>
                    </span>
                    <span className="d8-micro truncate">
                      {lesson.teacher ? lesson.teacher.fullName : "Unassigned"}
                    </span>
                  </span>
                ) : (
                  <span className="d8-micro flex-1" style={{ color: editing ? "var(--d8-ink-3)" : "var(--d8-ink-3)" }}>
                    {editing ? "Tap to schedule a subject" : "Free period"}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {tt.data && tt.data.lessons.length === 0 && (
        <ZeroState title="No timetable yet" body="Switch on Edit and tap any period to schedule the first lesson." />
      )}

      {/* the inline cell editor — a portal popover above everything */}
      <CellEditorSheet />
    </div>
  );
}

/* ============================================================
   CELL EDITOR — locked context strip, single subject decision,
   Clear / Save, non-blocking conflict warning.
   ============================================================ */
export function CellEditorSheet() {
  const ctx = useD8((s) => s.cellEditor);
  if (!ctx) return null;
  const k = `${ctx.sectionId}:${ctx.dow}:${ctx.period}`;
  return <CellEditorInner key={k} ctx={ctx} />;
}

function CellEditorInner({ ctx }: { ctx: NonNullable<ReturnType<typeof useD8.getState>["cellEditor"]> }) {
  const d8 = useD8();
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const teachersQ = useDmTeachers();
  const [subjectId, setSubjectId] = useState<string | null>(ctx.subjectId);
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<{ teacherName: string; otherSection: string } | null>(null);

  const subjects = teachersQ.data?.subjects ?? [];
  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    if (!needle) return subjects;
    return subjects.filter((s) => s.name.toLowerCase().includes(needle) || s.id.toLowerCase().includes(needle) || s.code.toLowerCase().includes(needle));
  }, [subjects, term]);
  const p = PERIODS[ctx.period - 1];
  const picked = subjects.find((s) => s.id === subjectId) ?? null;

  const save = async (clear = false) => {
    setBusy(true);
    setConflict(null);
    try {
      const res = await api<{ cell: { subjectName: string; teacherName: string; room: string } | null; conflict: { teacherName: string; otherSection: string } | null }>(
        "/api/timetable/cell",
        {
          method: "PATCH",
          body: JSON.stringify({
            sectionId: ctx.sectionId,
            dayOfWeek: ctx.dow,
            periodNumber: ctx.period,
            ...(clear ? { clear: true } : { subjectId: subjectId }),
          }),
        },
      );
      await qc.invalidateQueries({ queryKey: ["dm8-tt", ctx.sectionId] });
      refresh();
      if (res.conflict) {
        setConflict(res.conflict);
        d8Toast("Saved with a clash", `${res.conflict.teacherName} also teaches ${res.conflict.otherSection} now`, "warn");
      } else {
        d8Toast("Lesson saved", `${picked?.name ?? "Lesson"} synced to Student & Teacher timetables`);
        d8.setCellEditor(null);
      }
    } catch (e) {
      d8Toast("Could not save", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalSheet
      open
      onClose={() => d8.setCellEditor(null)}
      eyebrow="Edit lesson"
      title={`${DAYS[ctx.dow - 1]} · P${ctx.period}`}
      sub={ctx.sectionLabel}
      leading={<span className="d8-cab" data-tone="copper"><PenLine size={18} strokeWidth={2.2} /></span>}
      dock
      footer={
        <>
          <button type="button" className="d8-cta" data-soft="true" onClick={() => save(true)} disabled={busy} style={{ color: "var(--d8-risk)" }}>
            <Trash2 size={14} strokeWidth={2.4} /> Clear
          </button>
          <SheetCTA busy={busy} onClick={() => save(false)}>
            Save Lesson
          </SheetCTA>
        </>
      }
    >
      {/* locked context strip — times can never be re-typed by accident */}
      <div className="d8-lockstrip" aria-label="Locked period context">
        <span>{DAYS[ctx.dow - 1]}</span>
        <span>·</span>
        <span>P{ctx.period}</span>
        <span>·</span>
        <span className="d8-data">{fmtMinutes(p.start)}–{fmtMinutes(p.end)}</span>
        <Stamp tone="amber" >Locked</Stamp>
      </div>

      {/* single subject input + quick-pick chips */}
      <div>
        <label className="d8-field-label" htmlFor="d8-cell-subject">Subject</label>
        <input
          id="d8-cell-subject"
          className="d8-field"
          placeholder="Type to find a subject…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          autoComplete="off"
        />
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Subject quick picks">
        {filtered.slice(0, 12).map((s) => (
          <button
            key={s.id}
            type="button"
            className="d8-pill"
            style={{ minHeight: 32, padding: "0 12px" }}
            data-on={subjectId === s.id || undefined}
            onClick={() => { setSubjectId(s.id); setTerm(""); }}
          >
            {s.id}
          </button>
        ))}
      </div>
      {filtered.length === 0 && <p className="d8-micro">No subject matches — try MAT, ENG, BIO…</p>}

      {picked && (
        <div className="d8-well" style={{ padding: "8px 12px", fontSize: 12.5, color: "var(--d8-ink)" }}>
          {picked.name} → P{ctx.period} · {ctx.sectionLabel}
        </div>
      )}

      {conflict && (
        <div className="d8-well" style={{ padding: "8px 12px", fontSize: 12, color: "var(--d8-warn)", gap: 8 }}>
          <AlertTriangle size={13} strokeWidth={2.4} />
          Double-booked: {conflict.teacherName} also teaches {conflict.otherSection} at this time — saved with override.
        </div>
      )}
    </PortalSheet>
  );
}
