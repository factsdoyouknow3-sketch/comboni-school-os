"use client";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays, Plus, Trash2, X, Clock, DoorOpen, Save, Check,
  AlertTriangle, CalendarClock, type LucideIcon,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { Card, Empty, Field, Medal, Popup, Shimmer, Zone, useD6, fmtTime } from "./kit";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ============================================================
   TIMETABLE — the full-school weekly grid. Browse every grade
   and section; Edit mode taps cells to add, move or remove
   lessons (subjects, teachers, rooms) through the audited
   builder API. Overlaps are blocked server-side (409).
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
  subject: SubjectLite; teacher: { id: string; fullName: string; title: string } | null;
  sectionId: string; sectionLabel: string;
};
type Assignment = { id: string; subject: SubjectLite; teacher: { fullName: string; title: string } | null };
type TimetableData = { section: { id: string; label: string }; lessons: Lesson[]; assignments: Assignment[] };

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

export function D6Timetable({ onBack }: { onBack: () => void }) {
  const nav = useNav();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [gradeLevel, setGradeLevel] = useState<number | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [edit, setEdit] = useState(false);
  const [sheet, setSheet] = useState<null | { kind: "add"; day: number; period: number } | { kind: "slot"; slot: Lesson }>(null);

  const { data: dir, isLoading: dirLoading } = useD6<Directory>("/api/timetable");
  const grades = dir?.grades ?? [];
  const activeGrade = grades.find((g) => g.level === gradeLevel) ?? grades[0] ?? null;
  const activeSection = activeGrade?.sections.find((s) => s.id === sectionId) ?? activeGrade?.sections[0] ?? null;
  const activeId = activeSection?.id ?? null;

  const ttQ = useQuery<TimetableData>({
    queryKey: ["d6-timetable", activeId],
    queryFn: () => api<TimetableData>(`/api/admin/timetable?section=${encodeURIComponent(activeId ?? "")}`),
    enabled: !!activeId,
    staleTime: 10_000,
  });
  const lessons = ttQ.data?.lessons ?? [];
  const assignments = ttQ.data?.assignments ?? [];

  /* lessons bucketed by day+period */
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

  const refresh = () => {
    void ttQ.refetch();
    qc.invalidateQueries({ queryKey: ["d6", "/api/timetable"] });
    qc.invalidateQueries({ queryKey: ["d6", "/api/dm5/home"] });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 px-3 pb-2 pt-1 sm:px-5">
      {/* ---------- header ---------- */}
      <div className="d6-enter flex items-center gap-2.5">
        <button type="button" className="d6-key h-10 w-10 shrink-0" onClick={onBack} aria-label="Back to Home">
          <X size={17} strokeWidth={2.5} />
        </button>
        <Zone z="plum"><Medal icon={CalendarClock} size={40} /></Zone>
        <h2 className="d6-display flex-1 truncate text-[1.25rem] sm:text-[1.5rem]">Timetable</h2>
        <button
          type="button"
          className={cn("d6-key gap-1.5 px-4 py-2 text-[0.8rem]", edit && "d6-key-acc")}
          onClick={() => setEdit((e) => !e)}
          aria-pressed={edit}
        >
          {edit ? <Check size={14} strokeWidth={2.6} /> : <Plus size={14} strokeWidth={2.6} />}
          {edit ? "Editing" : "Edit"}
        </button>
      </div>

      {/* ---------- grade picker ---------- */}
      <div className="d6-fade-x flex gap-1.5 overflow-x-auto pb-1">
        {dirLoading && [1, 2, 3].map((i) => <Shimmer key={i} h={34} className="w-20 shrink-0" />)}
        {grades.map((g) => (
          <button
            key={g.id}
            type="button"
            className={cn("d6-chip shrink-0 cursor-pointer px-3.5 py-1.5 text-[0.78rem]", activeGrade?.id === g.id && "d6-ring")}
            onClick={() => { setGradeLevel(g.level); setSectionId(null); }}
            style={activeGrade?.id === g.id ? { boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--a) 40%, transparent), 0 3px 8px -3px color-mix(in srgb, var(--a) 40%, transparent)" } : undefined}
          >
            Grade {g.level}
          </button>
        ))}
      </div>

      {/* ---------- section picker ---------- */}
      {activeGrade && (
        <div className="d6-fade-x flex gap-1.5 overflow-x-auto pb-1">
          {activeGrade.sections.map((s) => (
            <button
              key={s.id}
              type="button"
              className={cn("d6-key shrink-0 gap-1.5 px-3.5 py-1.5 text-[0.78rem]")}
              onClick={() => setSectionId(s.id)}
              style={activeSection?.id === s.id ? undefined : { background: "var(--key)" }}
              aria-pressed={activeSection?.id === s.id}
            >
              <span className="d6-data">{activeGrade.level}{s.name}</span>
              <span className="d6-data text-[0.66rem] opacity-70">{s.students}</span>
            </button>
          ))}
        </div>
      )}

      {/* ---------- the weekly grid ---------- */}
      <Card className="d6-enter min-h-0 flex-1 overflow-hidden p-2.5 sm:p-4">
        {ttQ.isLoading && <div className="space-y-2 p-2"><Shimmer h={30} /><Shimmer h={54} /><Shimmer h={54} /></div>}
        {!ttQ.isLoading && !activeSection && <Empty icon={DoorOpen} text="No sections yet" />}
        {ttQ.isError && <Empty icon={CalendarDays} text="Timetable unavailable" />}
        {ttQ.data && activeSection && (
          <div className="d6-scroll h-full">
            <div className="min-w-max pb-2">
              {/* period header */}
              <div className="mb-1.5 flex items-center gap-[3px] sm:gap-[4px]">
                <span className="w-[34px] shrink-0 sm:w-[40px]" aria-hidden />
                {PERIODS.map((p) => (
                  <span key={p.n} className="d6-data w-[38px] shrink-0 text-center text-[0.58rem] font-extrabold uppercase sm:w-[52px] sm:text-[0.6rem]" style={{ color: "var(--ink-3)" }} title={`${fmtTime(p.start)}–${fmtTime(p.end)}`}>
                    P{p.n}
                  </span>
                ))}
              </div>
              {/* day rows */}
              {DAYS.map((d) => (
                <div key={d.n} className="mb-[4px] flex items-stretch gap-[3px] sm:gap-[4px]">
                  <span className="d6-data flex w-[34px] shrink-0 items-center justify-center rounded-xl text-[0.58rem] font-extrabold uppercase sm:w-[40px] sm:text-[0.62rem]" style={{ color: "var(--ink-2)", background: "var(--well)", boxShadow: "inset 0 2px 4px -1px var(--well-edge)" }}>
                    {d.label}
                  </span>
                  {PERIODS.map((p) => {
                    const ls = cells.get(`${d.n}-${p.n}`) ?? [];
                    return (
                      <GridCell
                        key={p.n}
                        lessons={ls}
                        edit={edit}
                        day={d.n}
                        period={p}
                        onTap={() => {
                          if (!edit) return;
                          if (ls[0]) setSheet({ kind: "slot", slot: ls[0] });
                          else setSheet({ kind: "add", day: d.n, period: p.n });
                        }}
                      />
                    );
                  })}
                </div>
              ))}
              {/* period times legend */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Clock size={12} strokeWidth={2.2} style={{ color: "var(--ink-3)" }} />
                {PERIODS.map((p) => (
                  <span key={p.n} className="d6-chip d6-chip-plain d6-data text-[0.6rem]">P{p.n} {fmtTime(p.start)}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* ---------- edit sheets ---------- */}
      {sheet?.kind === "add" && (
        <SlotSheet
          key={`add-${sheet.day}-${sheet.period}-${activeId ?? ""}`}
          sectionLabel={activeSection ? `${activeGrade?.level}${activeSection.name}` : ""}
          assignments={assignments}
          initialDay={sheet.day}
          initialPeriod={sheet.period}
          defaultRoom={activeSection?.room ?? ""}
          onClose={() => setSheet(null)}
          onSave={async (v) => {
            const r = await api<{ slot: { id: string } }>("/api/admin/timetable", { method: "POST", body: JSON.stringify(v) })
              .then(() => null).catch((e: Error) => e.message);
            if (r) toast({ title: "Slot not saved", description: r, variant: "destructive" });
            else toast({ title: "Lesson added" });
            refresh();
            setSheet(null);
          }}
        />
      )}
      {sheet?.kind === "slot" && (
        <SlotSheet
          key={`slot-${sheet.slot.slotId}`}
          sectionLabel={sheet.slot.sectionLabel}
          assignments={assignments}
          initialDay={sheet.slot.dayOfWeek}
          initialPeriod={periodOf(sheet.slot.startMinutes).n}
          initialAssignmentId={assignments.find((a) => a.subject.id === sheet.slot.subject.id)?.id}
          initialRoom={sheet.slot.room}
          existing={sheet.slot}
          onClose={() => setSheet(null)}
          onSave={async (v) => {
            const r = await api<{ updated: boolean }>("/api/admin/timetable", { method: "PUT", body: JSON.stringify({ id: sheet.slot.slotId, ...v }) })
              .then(() => null).catch((e: Error) => e.message);
            if (r) toast({ title: "Slot not saved", description: r, variant: "destructive" });
            else toast({ title: "Lesson updated" });
            refresh();
            setSheet(null);
          }}
          onRemove={async () => {
            const r = await api(`/api/admin/timetable?id=${encodeURIComponent(sheet.slot.slotId)}`, { method: "DELETE" })
              .then(() => null).catch((e: Error) => e.message);
            if (r) toast({ title: "Not removed", description: r, variant: "destructive" });
            else toast({ title: "Lesson removed" });
            refresh();
            setSheet(null);
          }}
        />
      )}
    </div>
  );
}

/* ---------------- a single grid cell ---------------- */
function GridCell({ lessons, edit, day, period, onTap }: { lessons: Lesson[]; edit: boolean; day: number; period: { n: number; start: number; end: number }; onTap: () => void }) {
  const l = lessons[0];
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={!edit}
      className={cn(
        "relative flex h-[46px] w-[38px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl transition-all sm:h-[52px] sm:w-[52px]",
        !l && !edit && "cursor-default",
      )}
      style={l ? {
        background: `linear-gradient(165deg, color-mix(in srgb, ${l.subject.color} 26%, var(--card)), color-mix(in srgb, ${l.subject.color} 12%, var(--card)))`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,.4), inset 0 0 0 1px color-mix(in srgb, ${l.subject.color} 34%, transparent), 0 2px 6px -3px color-mix(in srgb, ${l.subject.color} 40%, transparent)`,
      } : {
        background: "var(--well)",
        boxShadow: edit
          ? "inset 0 2px 4px -1px var(--well-edge), inset 0 0 0 1.5px color-mix(in srgb, var(--a) 30%, transparent)"
          : "inset 0 2px 4px -1px var(--well-edge)",
      }}
      aria-label={l ? `${l.subject.name}${l.teacher ? ` · ${l.teacher.fullName}` : ""}` : `Empty · ${dayLabel(day)} P${period.n}`}
    >
      {l ? (
        <>
          <span className="d6-data text-[0.56rem] font-extrabold leading-none sm:text-[0.62rem]" style={{ color: "var(--ink)", whiteSpace: "nowrap" }}>{codeOf(l.subject.name)}</span>
          <span className="hidden max-w-full truncate px-0.5 text-[0.58rem] font-bold leading-none sm:block" style={{ color: "var(--ink-2)" }} title={l.teacher ? `${l.teacher.title ?? ""} ${l.teacher.fullName}`.trim() : ""}>
            {l.teacher ? shortTeacher(l.teacher.fullName) : "—"}
          </span>
          {l.room && <span className="d6-data max-w-full truncate px-0.5 text-[0.54rem] font-bold leading-none sm:text-[0.56rem]" style={{ color: "var(--ink-3)" }}>{shortRoom(l.room)}</span>}
          {lessons.length > 1 && <span className="d6-chip absolute -right-1 -top-1 h-4 min-w-4 px-0.5 text-[0.5rem] font-bold" style={{ background: "var(--danger)", color: "var(--badge-ink)" }}>{lessons.length}</span>}
        </>
      ) : edit ? (
        <Plus size={13} strokeWidth={2.4} style={{ color: "var(--a)", opacity: 0.75 }} />
      ) : null}
    </button>
  );
}

function dayLabel(n: number): string { return DAYS.find((d) => d.n === n)?.label ?? "—"; }
function codeOf(name: string): string { return name.slice(0, 3).toUpperCase(); }
function shortTeacher(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[0].slice(0, 6);
}
/** clean compact room codes — "Biology Lab" → "B-LAB", "Sports Field" → "S-FLD" */
function shortRoom(room: string): string {
  const words = room.trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 6).toUpperCase();
  return `${words[0][0].toUpperCase()}-${words[words.length - 1].slice(0, 3).toUpperCase()}`;
}

/* ---------------- the add / edit slot sheet ---------------- */
function SlotSheet({
  sectionLabel, assignments, initialDay, initialPeriod, initialAssignmentId, initialRoom, defaultRoom, existing, onClose, onSave, onRemove,
}: {
  sectionLabel: string;
  assignments: Assignment[];
  initialDay: number;
  initialPeriod: number;
  initialAssignmentId?: string;
  initialRoom?: string;
  defaultRoom?: string;
  existing?: Lesson;
  onClose: () => void;
  onSave: (v: { assignmentId: string; dayOfWeek: number; startMinutes: number; endMinutes: number; room: string }) => void;
  onRemove?: () => void;
}) {
  const [day, setDay] = useState(initialDay);
  const [periodN, setPeriodN] = useState(initialPeriod);
  const [assignmentId, setAssignmentId] = useState(initialAssignmentId ?? assignments[0]?.id ?? "");
  const [room, setRoom] = useState(initialRoom ?? defaultRoom ?? "");
  const period = PERIODS.find((p) => p.n === periodN) ?? PERIODS[0];

  return (
    <Popup open onClose={onClose} medallion={CalendarDays} zone="plum" title={existing ? "Edit Lesson" : "Add Lesson"} width={430}>
      <div className="space-y-4">
        <p className="d6-label">{sectionLabel}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Day">
            <div className="d6-seg">
              {DAYS.map((d) => (
                <button key={d.n} type="button" className="d6-seg-item" data-on={day === d.n} onClick={() => setDay(d.n)}>{d.label}</button>
              ))}
            </div>
          </Field>
          <Field label="Period">
            <select className="d6-input d6-data" value={periodN} onChange={(e) => setPeriodN(Number(e.target.value))}>
              {PERIODS.map((p) => (
                <option key={p.n} value={p.n}>P{p.n} · {fmtTime(p.start)}–{fmtTime(p.end)}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Subject · Teacher">
          {assignments.length === 0 ? (
            <p className="d6-input flex items-center gap-1.5 text-[0.82rem]" style={{ color: "var(--ink-3)" }}>
              <AlertTriangle size={13} strokeWidth={2.2} style={{ color: "var(--danger)" }} />
              No subjects assigned to this class yet
            </p>
          ) : (
            <select className="d6-input" value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)}>
              {assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.subject.name}{a.teacher ? ` · ${a.teacher.title ?? ""} ${a.teacher.fullName}`.trim() : ""}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Room">
          <input className="d6-input d6-data uppercase" maxLength={12} value={room} placeholder="e.g. B12" onChange={(e) => setRoom(e.target.value.toUpperCase())} />
        </Field>
        <div className="flex items-center justify-between gap-2">
          {onRemove ? (
            <button type="button" className="d6-key gap-1.5 px-4 py-2.5 text-[0.82rem]" style={{ color: "var(--danger)" }} onClick={onRemove}>
              <Trash2 size={14} strokeWidth={2.3} /> Remove
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" className="d6-key px-5 py-2.5 text-[0.82rem]" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="d6-key d6-key-acc gap-1.5 px-5 py-2.5 text-[0.82rem]"
              disabled={!assignmentId}
              onClick={() => onSave({ assignmentId, dayOfWeek: day, startMinutes: period.start, endMinutes: period.end, room })}
            >
              <Save size={13} strokeWidth={2.4} /> Save
            </button>
          </div>
        </div>
      </div>
    </Popup>
  );
}
