"use client";

import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeftRight, CalendarClock, CalendarDays, Check, Clock, DoorOpen, MapPin, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ZoneScreen, Pod, Pill, Gem, EmptyState, ErrorState, SkeletonBlock, fmtNum } from "./director-kit";
import "./director-os.css";

/* ============================================================
   DIRECTOR OS · TIMETABLE & ROOMS (zone coral)
   Weekly 5×7 clay matrix + homeroom registry. One class at a
   time; in-class overlaps are blocked server-side (409) and
   checked live before a move. Shared homerooms are flagged —
   honest labels, no cross-class clash math.
   ============================================================ */

type Ico = ComponentType<{ className?: string; strokeWidth?: number }>;
type SubjectLite = { id: string; name: string; color: string; icon: string };
type Lesson = {
  slotId: string; dayOfWeek: number; startMinutes: number; endMinutes: number; room: string;
  subject: SubjectLite; teacher: { id: string; fullName: string; title: string } | null;
  sectionId: string; sectionLabel: string;
};
type Assignment = { id: string; subject: SubjectLite; teacher: { fullName: string; title: string } | null };
type SectionRow = {
  id: string; label: string; stream: string; room: string | null; classTeacher: { fullName?: string; title?: string } | null;
  students: number;
  subjects: { id: string; subject: { id: string; name: string; code?: string; color: string; icon: string }; teacher: { fullName?: string; title?: string } | null }[];
};
type SectionsData = { sections: SectionRow[]; announcements: unknown[] };
type TimetableData = { section: { id: string; label: string }; lessons: Lesson[]; assignments: Assignment[] };
type PeriodDef = { n: number; start: number; end: number };

const DAYS: { n: number; label: string }[] = [
  { n: 1, label: "Mon" }, { n: 2, label: "Tue" }, { n: 3, label: "Wed" }, { n: 4, label: "Thu" }, { n: 5, label: "Fri" },
];

/** Mon–Fri, 07:30–15:50 with break + lunch gaps baked in. */
const PERIODS: PeriodDef[] = [
  { n: 1, start: 450, end: 490 }, { n: 2, start: 500, end: 540 }, { n: 3, start: 550, end: 590 },
  { n: 4, start: 620, end: 660 }, { n: 5, start: 670, end: 710 }, { n: 6, start: 760, end: 840 },
  { n: 7, start: 850, end: 890 },
];

const ROOM_RE = /^[-A-Z0-9 ]{1,12}$/;
const OVERLAP_RE = /overlap/i;
const fmtMin = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dayLabel = (n: number): string => DAYS.find((d) => d.n === n)?.label ?? "—";

/** Period whose range contains the lesson start (nearest earlier period otherwise). */
function periodOf(startMinutes: number): PeriodDef {
  return (
    PERIODS.find((p) => startMinutes >= p.start && startMinutes < p.end) ??
    [...PERIODS].reverse().find((p) => p.start <= startMinutes) ??
    PERIODS[0]
  );
}

/* ---------------- shared little pieces ---------------- */

function Seg({ options, value, onChange }: { options: { v: number; label: string }[]; value: number; onChange: (v: number) => void }) {
  return (
    <div className="dx-seg">
      {options.map((o) => (
        <button key={o.v} type="button" className={cn(o.v === value && "dx-on")} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

function Overline({ icon: Icon, children }: { icon?: Ico; children: ReactNode }) {
  return (
    <p className="mb-1.5 flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">
      {Icon && <Icon className="h-3 w-3" strokeWidth={2.2} />}
      <span className="min-w-0 truncate">{children}</span>
    </p>
  );
}

/** Warn pill used inside sheets — server 409 / occupied cells / validation. */
function WarnPill({ msg }: { msg: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-[12px] px-2 py-1.5" style={{ background: "color-mix(in srgb, #d97706 15%, var(--dx-canvas))" }}>
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} style={{ color: "color-mix(in srgb, #b45309 85%, var(--dx-ink))" }} />
      <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-[color:var(--dx-ink)]">{msg}</span>
    </div>
  );
}

/** Bottom sheet — clay panel over a blurred scrim, escape-closable.
    Portaled to <body> so it stacks globally above the bottom dock. */
function Sheet({ icon: Icon, title, onClose, children }: { icon: Ico; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" />
      <div className="dx-clay dx-clay--hero relative m-2.5 max-h-[88vh] w-full max-w-[560px] overflow-y-auto p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <Gem icon={Icon} />
          <p className="min-w-0 flex-1 truncate text-[14.5px] font-extrabold text-[color:var(--zx-ink)]">{title}</p>
          <button type="button" onClick={onClose} aria-label="Close sheet" className="dx-pod dx-pod--soft dx-press shrink-0" style={{ width: 44, height: 44, padding: 0 }}>
            <X className="h-[18px] w-[18px]" strokeWidth={2.4} />
          </button>
        </div>
        <div className="mt-3 space-y-3">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------------- grid cell ---------------- */

function GridCell({ day, period, ls, codeOf, onTap }: {
  day: string; period: PeriodDef; ls: Lesson[]; codeOf: (subjectId: string, name: string) => string; onTap: () => void;
}) {
  if (ls.length === 0) {
    return (
      <button type="button" onClick={onTap} aria-label={`${day} P${period.n} — empty, add lesson`} className="dx-press h-[54px] w-[46px] shrink-0 overflow-hidden rounded-[12px]"
        style={{ background: "color-mix(in srgb, var(--zx) 4%, transparent)", boxShadow: "inset 0 1.5px 3px var(--dx-deboss)" }} />
    );
  }
  const l = ls[0];
  const c = l.subject.color;
  return (
    <button type="button" onClick={onTap} aria-label={`${day} P${period.n} — ${l.subject.name} ${l.room}`}
      className="dx-press flex h-[54px] w-[46px] shrink-0 flex-col items-center justify-center gap-[3px] overflow-hidden rounded-[12px] border"
      style={{ background: `color-mix(in srgb, ${c} 22%, transparent)`, borderColor: `color-mix(in srgb, ${c} 45%, transparent)`, color: c }}>
      <span className="dx-num w-full truncate px-[3px] font-mono text-[10px] font-extrabold uppercase leading-none">{codeOf(l.subject.id, l.subject.name)}</span>
      {ls.length > 1 ? (
        <span className="dx-num text-[8.5px] font-bold leading-none text-[color:var(--dx-ink-2)]">+{ls.length - 1}</span>
      ) : (
        <span className="dx-num w-full truncate px-[3px] text-[8.5px] font-bold leading-none text-[color:var(--dx-ink-2)]">{l.room || "—"}</span>
      )}
    </button>
  );
}

/* ---------------- add-lesson sheet ---------------- */

function AddSheet({ sectionLabel, assignments, lessons, initialDay, initialPeriod, defaultRoom, codeOf, onSubmit, onClose }: {
  sectionLabel: string; assignments: Assignment[]; lessons: Lesson[]; initialDay: number; initialPeriod: number; defaultRoom: string;
  codeOf: (subjectId: string, name: string) => string;
  onSubmit: (v: { assignmentId: string; dayOfWeek: number; startMinutes: number; endMinutes: number; room: string }) => Promise<unknown>;
  onClose: () => void;
}) {
  const [assignId, setAssignId] = useState<string | null>(assignments[0]?.id ?? null);
  const [day, setDay] = useState(initialDay);
  const [period, setPeriod] = useState(initialPeriod);
  const [room, setRoom] = useState(defaultRoom);
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState<string | null>(null);
  const periodDef = PERIODS[period - 1];
  const clash = lessons.find((l) => l.dayOfWeek === day && l.startMinutes < periodDef.end && l.endMinutes > periodDef.start) ?? null;

  async function submit() {
    if (!assignId || clash || busy) return;
    setBusy(true); setWarn(null);
    try {
      await onSubmit({ assignmentId: assignId, dayOfWeek: day, startMinutes: periodDef.start, endMinutes: periodDef.end, room: room.trim() });
    } catch (e) {
      setWarn((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <Sheet icon={Plus} title="Add lesson" onClose={onClose}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill dot className="min-w-0 max-w-[170px] truncate">{sectionLabel}</Pill>
        <Pill>{dayLabel(day)} · P{period} · {fmtMin(periodDef.start)}</Pill>
      </div>

      {assignments.length === 0 ? (
        <EmptyState icon={Plus} title="No subjects assigned yet" hint="Assign subjects to this class in Curriculum first" />
      ) : (
        <div className="dx-scroll" style={{ maxHeight: 208 }}>
          {assignments.map((a) => {
            const on = a.id === assignId;
            const c = a.subject.color;
            return (
              <button key={a.id} type="button" onClick={() => setAssignId(a.id)} aria-pressed={on}
                className="dx-press mb-1.5 flex w-full items-center gap-2.5 rounded-[14px] border p-2 text-left last:mb-0"
                style={{
                  minHeight: 44,
                  background: on ? `color-mix(in srgb, ${c} 16%, var(--dx-canvas))` : "color-mix(in srgb, var(--dx-canvas) 62%, transparent)",
                  borderColor: on ? `color-mix(in srgb, ${c} 45%, transparent)` : "color-mix(in srgb, var(--zx) 12%, transparent)",
                }}>
                <span className="dx-num grid h-8 w-8 shrink-0 place-items-center rounded-[10px] font-mono text-[9.5px] font-extrabold uppercase"
                  style={{ background: `color-mix(in srgb, ${c} 26%, transparent)`, color: c, border: `1px solid color-mix(in srgb, ${c} 40%, transparent)` }}>
                  {codeOf(a.subject.id, a.subject.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-[color:var(--dx-ink)]">{a.subject.name}</span>
                  <span className="block truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]">{a.teacher ? a.teacher.fullName : "no teacher yet"}</span>
                </span>
                {on && <Check className="h-4 w-4 shrink-0" strokeWidth={2.6} style={{ color: c }} />}
              </button>
            );
          })}
        </div>
      )}

      <div>
        <Overline>Day</Overline>
        <Seg options={DAYS.map((d) => ({ v: d.n, label: d.label }))} value={day} onChange={setDay} />
      </div>
      <div>
        <Overline icon={Clock}>Period</Overline>
        <Seg options={PERIODS.map((p) => ({ v: p.n, label: `P${p.n}` }))} value={period} onChange={setPeriod} />
      </div>
      <div>
        <Overline icon={MapPin}>Room</Overline>
        <input className="dx-input font-mono text-[13px] font-bold uppercase" value={room} onChange={(e) => setRoom(e.target.value)} maxLength={12} placeholder="R-201" aria-label="Room" />
      </div>
      {clash && <WarnPill msg={`occupied — ${codeOf(clash.subject.id, clash.subject.name)} ${clash.room}`} />}
      {warn && <WarnPill msg={warn} />}
      <Pod label="Add lesson" icon={Plus} state={busy ? "saving" : "idle"} disabled={!assignId || !!clash} onClick={submit} />
    </Sheet>
  );
}

/* ---------------- slot sheet (view / move / room / remove) ---------------- */

function SlotSheet({ slot, lessons, codeOf, onMove, onSetRoom, onRemove, onClose }: {
  slot: Lesson; lessons: Lesson[]; codeOf: (subjectId: string, name: string) => string;
  onMove: (v: { id: string; dayOfWeek: number; startMinutes: number; endMinutes: number }) => Promise<unknown>;
  onSetRoom: (v: { id: string; room: string }) => Promise<unknown>;
  onRemove: (id: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const [day, setDay] = useState(slot.dayOfWeek);
  const [period, setPeriod] = useState(periodOf(slot.startMinutes).n);
  const [room, setRoom] = useState(slot.room);
  const [moveBusy, setMoveBusy] = useState(false);
  const [roomState, setRoomState] = useState<"idle" | "saving" | "synced" | "error">("idle");
  const [removeBusy, setRemoveBusy] = useState(false);
  const [warn, setWarn] = useState<string | null>(null);

  const periodDef = PERIODS[period - 1];
  const duration = slot.endMinutes - slot.startMinutes; /* duration preserved on move */
  const newStart = periodDef.start;
  const newEnd = newStart + duration;
  const clash = lessons.find((l) => l.slotId !== slot.slotId && l.dayOfWeek === day && l.startMinutes < newEnd && l.endMinutes > newStart) ?? null;
  const unchanged = day === slot.dayOfWeek && newStart === slot.startMinutes;
  const c = slot.subject.color;

  async function saveMove() {
    if (unchanged || clash || moveBusy) return;
    setMoveBusy(true); setWarn(null);
    try {
      await onMove({ id: slot.slotId, dayOfWeek: day, startMinutes: newStart, endMinutes: newEnd });
    } catch (e) {
      setWarn((e as Error).message);
    }
    setMoveBusy(false);
  }

  async function saveRoom() {
    const v = room.trim().toUpperCase();
    if (!v) { setWarn("Room required — e.g. R-201"); setRoomState("error"); return; }
    if (!ROOM_RE.test(v)) { setWarn("Room must be 1–12 letters/digits (e.g. R-201)"); setRoomState("error"); return; }
    setWarn(null); setRoomState("saving");
    try {
      await onSetRoom({ id: slot.slotId, room: v });
      setRoomState("synced");
      setTimeout(() => setRoomState("idle"), 1500);
    } catch (e) {
      setRoomState("error");
      setWarn((e as Error).message);
    }
  }

  async function removeSlot() {
    if (removeBusy) return;
    setRemoveBusy(true); setWarn(null);
    try {
      await onRemove(slot.slotId);
    } catch (e) {
      setWarn((e as Error).message);
      setRemoveBusy(false);
    }
  }

  return (
    <Sheet icon={CalendarDays} title={slot.subject.name} onClose={onClose}>
      <div className="flex items-center gap-2.5">
        <span className="dx-num grid h-11 w-11 shrink-0 place-items-center rounded-[14px] font-mono text-[10px] font-extrabold uppercase text-white"
          style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${c} 72%, #fff), color-mix(in srgb, ${c} 96%, #000))` }}>
          {codeOf(slot.subject.id, slot.subject.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-extrabold text-[color:var(--zx-ink)]">{slot.subject.name}</p>
          <p className="truncate text-[11px] font-semibold text-[color:var(--dx-ink-2)]">{slot.teacher ? slot.teacher.fullName : "no teacher yet"}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Pill dot>{slot.teacher ? slot.teacher.fullName : "no teacher"}</Pill>
        <Pill><Clock className="h-3 w-3" strokeWidth={2.2} />{dayLabel(slot.dayOfWeek)} · {fmtMin(slot.startMinutes)}–{fmtMin(slot.endMinutes)}</Pill>
        <Pill>P{periodOf(slot.startMinutes).n}</Pill>
        <Pill><MapPin className="h-3 w-3" strokeWidth={2.2} /><span className="dx-num font-mono">{slot.room || "—"}</span></Pill>
      </div>

      <hr className="dx-hairline" />

      <div>
        <Overline icon={ArrowLeftRight}>Move to cell</Overline>
        <Seg options={DAYS.map((d) => ({ v: d.n, label: d.label }))} value={day} onChange={setDay} />
        <div className="mt-2"><Seg options={PERIODS.map((p) => ({ v: p.n, label: `P${p.n}` }))} value={period} onChange={setPeriod} /></div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Pill>{dayLabel(day)} · P{period} · {fmtMin(newStart)}–{fmtMin(newEnd)}</Pill>
        </div>
        {clash && <div className="mt-2"><WarnPill msg={`occupied — ${codeOf(clash.subject.id, clash.subject.name)} ${clash.room}`} /></div>}
        <div className="mt-2.5">
          <Pod label={unchanged ? "No change" : "Save move"} icon={ArrowLeftRight} state={moveBusy ? "saving" : "idle"} disabled={unchanged || !!clash} onClick={saveMove} />
        </div>
      </div>

      <hr className="dx-hairline" />

      <div>
        <Overline icon={MapPin}>Change room</Overline>
        <div className="flex items-center gap-2">
          <input className="dx-input min-w-0 flex-1 font-mono text-[13px] font-bold uppercase" value={room}
            onChange={(e) => { setRoom(e.target.value); setRoomState("idle"); setWarn(null); }} maxLength={12} placeholder="R-201" aria-label="Room" />
          <Pod label="Save" icon={Check} state={roomState} onClick={saveRoom} soft className="shrink-0" />
        </div>
        {roomState === "synced" && <div className="mt-1.5"><Pill tone="ok">room set · {room.trim().toUpperCase()}</Pill></div>}
      </div>

      <hr className="dx-hairline" />

      <Pod label="Remove slot" icon={Trash2} state={removeBusy ? "saving" : "idle"} onClick={removeSlot} soft />
      {warn && <WarnPill msg={warn} />}
    </Sheet>
  );
}

/* ---------------- registry row (one room, its owning classes) ---------------- */

function RegistryRoom({ code, prefill, warnLabel, owners, onSetRoom }: {
  code: string; prefill?: string; warnLabel?: string; owners: SectionRow[];
  onSetRoom: (sectionId: string, room: string) => Promise<unknown>;
}) {
  const [target, setTarget] = useState(owners[0]?.id ?? "");
  const [val, setVal] = useState<string>(prefill ?? "");
  const [state, setState] = useState<"idle" | "saving" | "synced" | "error">("idle");
  const [err, setErr] = useState<string | null>(null);
  const [savedRoom, setSavedRoom] = useState<string | null | undefined>(undefined);
  const shared = owners.length > 1;
  const targetRow = owners.find((o) => o.id === target) ?? owners[0];

  function chooseTarget(id: string) {
    const o = owners.find((x) => x.id === id);
    setTarget(id);
    setVal(o?.room ?? "");
    setErr(null); setSavedRoom(undefined); setState("idle");
  }

  async function save() {
    const v = val.trim().toUpperCase();
    if (!target) return;
    if (v && !ROOM_RE.test(v)) { setErr("1–12 letters/digits (e.g. R-201)"); setState("error"); return; }
    setErr(null); setState("saving");
    try {
      await onSetRoom(target, v);
      setSavedRoom(v || null);
      setState("synced");
      setTimeout(() => setState("idle"), 1400);
      setTimeout(() => setSavedRoom(undefined), 5200);
    } catch (e) {
      setState("error");
      setErr((e as Error).message);
    }
  }

  return (
    <div className="rounded-[18px] p-2.5" style={{ background: "color-mix(in srgb, var(--dx-canvas) 62%, transparent)", border: "1px solid color-mix(in srgb, var(--zx) 13%, transparent)" }}>
      <div className="flex items-center gap-2">
        <span className="dx-num shrink-0 font-mono text-[16px] font-extrabold text-[color:var(--zx-ink)]" style={{ minWidth: 58 }}>{code}</span>
        {shared && <Pill tone="warn" className="shrink-0">shared</Pill>}
        {warnLabel && <Pill tone="warn" className="shrink-0">{warnLabel}</Pill>}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1">
          {owners.map((o) => (
            <span key={o.id} className="flex items-center gap-1">
              <button type="button" onClick={() => chooseTarget(o.id)} disabled={!shared} aria-pressed={target === o.id}
                className={cn("dx-pill", target === o.id && "dx-pill--solid")} style={{ minHeight: shared ? 44 : undefined }} title={o.label}>
                <span className="dx-num min-w-0 truncate font-bold">{o.id}</span>
              </button>
              <span className="dx-num inline-flex h-[22px] shrink-0 items-center rounded-full px-2 text-[10px] font-bold text-[color:var(--dx-ink-2)]"
                style={{ background: "color-mix(in srgb, var(--zx) 10%, transparent)" }}>{fmtNum(o.students)}</span>
            </span>
          ))}
        </div>
      </div>

      <p className="mb-1.5 mt-2 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">set {targetRow?.id ?? "—"} homeroom</p>
      <div className="flex items-center gap-2">
        <input className="dx-input min-w-0 flex-1 font-mono text-[13px] font-bold uppercase" value={val}
          onChange={(e) => { setVal(e.target.value); setErr(null); setSavedRoom(undefined); setState("idle"); }}
          maxLength={12} placeholder="R-201" aria-label={`Room of ${targetRow?.label ?? "class"}`} />
        <Pod label="Save" icon={Check} state={state} onClick={save} soft className="shrink-0" />
      </div>
      <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1.5">
        {savedRoom !== undefined && <Pill tone="ok">{savedRoom ? `room set · ${savedRoom}` : "room cleared"}</Pill>}
        {err && <Pill tone="warn">{err}</Pill>}
      </div>
    </div>
  );
}

/* ============================================================
   THE SCREEN
   ============================================================ */

type SheetState = { kind: "add"; day: number; period: number } | { kind: "slot"; slot: Lesson };

export function DirectorTimetable({ focus }: { focus?: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const roomFirst = focus === "room";

  /* focus="room" → registry leads and pulses a ring once */
  const [ringOn, setRingOn] = useState(roomFirst);
  useEffect(() => {
    if (!roomFirst) return;
    const t = setTimeout(() => setRingOn(false), 1900);
    return () => clearTimeout(t);
  }, [roomFirst]);

  const sectionsQ = useQuery<SectionsData>({
    queryKey: ["director-timetable", "sections"],
    queryFn: () => api<SectionsData>("/api/admin/sections"),
    staleTime: 15_000,
  });
  const [picked, setPicked] = useState<string | null>(null);
  const sections = useMemo(() => sectionsQ.data?.sections ?? [], [sectionsQ.data]);
  const activeId = picked ?? sections[0]?.id ?? null;
  const active = sections.find((s) => s.id === activeId) ?? null;

  const ttQ = useQuery<TimetableData>({
    queryKey: ["director-timetable", "grid", activeId],
    queryFn: () => api<TimetableData>(`/api/admin/timetable?section=${encodeURIComponent(activeId ?? "")}`),
    enabled: !!activeId,
    staleTime: 5_000,
  });
  const lessons = ttQ.data?.lessons ?? [];
  const assignments = ttQ.data?.assignments ?? [];

  const [sheet, setSheet] = useState<SheetState | null>(null);

  /* subject codes come from the sections directory (timetable omits them) */
  const codeMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of sections) for (const sa of s.subjects) {
      if (!m.has(sa.subject.id)) m.set(sa.subject.id, (sa.subject.code ?? "").trim() || sa.subject.name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase());
    }
    return m;
  }, [sections]);
  const codeOf = (subjectId: string, name: string): string => {
    const fb = name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
    return (codeMap.get(subjectId) ?? fb) || "?";
  };

  const cells = useMemo(() => {
    const m = new Map<string, Lesson[]>();
    for (const l of lessons) {
      const key = `${l.dayOfWeek}-${periodOf(l.startMinutes).n}`;
      const arr = m.get(key);
      if (arr) arr.push(l); else m.set(key, [l]);
    }
    return m;
  }, [lessons]);

  const roomGroups = useMemo(() => {
    const m = new Map<string, { room: string; owners: SectionRow[] }>();
    for (const s of sections) {
      const r = (s.room ?? "").trim().toUpperCase();
      if (!r) continue;
      const g = m.get(r);
      if (g) g.owners.push(s); else m.set(r, { room: r, owners: [s] });
    }
    return [...m.values()].sort((a, b) => a.room.localeCompare(b.room));
  }, [sections]);
  const unassigned = useMemo(() => sections.filter((s) => !(s.room ?? "").trim()), [sections]);

  function invalidateAll() {
    void qc.invalidateQueries({ queryKey: ["director-timetable"] });
    void qc.invalidateQueries({ queryKey: ["director-home"] });
    void qc.invalidateQueries({ queryKey: ["bootstrap"] });
  }

  const createMut = useMutation({
    mutationFn: (v: { assignmentId: string; dayOfWeek: number; startMinutes: number; endMinutes: number; room: string }) =>
      api<{ slot: { id: string } }>("/api/admin/timetable", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      invalidateAll();
      toast({ title: "Lesson added", description: `${dayLabel(v.dayOfWeek)} · P${periodOf(v.startMinutes).n} · ${v.room || "—"}` });
      setSheet(null);
    },
    onError: (e) => {
      const msg = (e as Error).message;
      toast({ title: OVERLAP_RE.test(msg) ? "That time overlaps another lesson in this class" : "Failed", description: msg });
    },
  });
  const moveMut = useMutation({
    mutationFn: (v: { id: string; dayOfWeek: number; startMinutes: number; endMinutes: number }) =>
      api<{ updated: boolean }>("/api/admin/timetable", { method: "PUT", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      invalidateAll();
      toast({ title: "Slot moved", description: `${dayLabel(v.dayOfWeek)} · ${fmtMin(v.startMinutes)}` });
      setSheet(null);
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });
  const slotRoomMut = useMutation({
    mutationFn: (v: { id: string; room: string }) => api<{ updated: boolean }>("/api/admin/timetable", { method: "PUT", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      invalidateAll();
      toast({ title: "Room updated", description: v.room });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });
  const removeMut = useMutation({
    mutationFn: (id: string) => api<{ deleted: boolean }>(`/api/admin/timetable?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidateAll();
      toast({ title: "Slot removed" });
      setSheet(null);
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });
  const setRoomMut = useMutation({
    mutationFn: (v: { sectionId: string; room: string }) => api<{ done: boolean; room: string | null }>("/api/admin/sections", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (d, v) => {
      invalidateAll();
      toast({ title: "Homeroom updated", description: `${v.sectionId} → ${d.room ?? "no room"}` });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  function pick(id: string) {
    setPicked(id);
    setSheet(null);
  }
  function openCell(day: number, period: number, ls: Lesson[]) {
    setSheet(ls[0] ? { kind: "slot", slot: ls[0] } : { kind: "add", day, period });
  }

  /* ---------- registry card (asym clay) ---------- */
  const registryCard = (
    <section className={cn("dx-clay dx-clay--asym p-4", roomFirst && "transition-[outline-color] duration-700")}
      style={{ outline: "3px solid transparent", outlineOffset: "3px", ...(ringOn ? { outlineColor: "color-mix(in srgb, var(--zx) 65%, transparent)" } : {}) }}
      aria-label="Room registry">
      <div className="mb-3 flex items-center gap-2.5">
        <Gem icon={DoorOpen} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-extrabold text-[color:var(--zx-ink)]">Room registry</p>
          <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">homerooms · shared flagged · no cross-class scan</p>
        </div>
        <Pill className="shrink-0">{fmtNum(roomGroups.length)} rooms</Pill>
      </div>
      <div className="dx-scroll space-y-2">
        {roomGroups.map((g) => (
          <RegistryRoom key={g.room} code={g.room} prefill={g.room} owners={g.owners} onSetRoom={(sId, room) => setRoomMut.mutateAsync({ sectionId: sId, room })} />
        ))}
        {unassigned.length > 0 && (
          <RegistryRoom code="—" prefill="" warnLabel="no room" owners={unassigned} onSetRoom={(sId, room) => setRoomMut.mutateAsync({ sectionId: sId, room })} />
        )}
        {roomGroups.length === 0 && unassigned.length === 0 && <EmptyState icon={DoorOpen} title="No classes yet" hint="Rooms appear once sections are created" />}
      </div>
    </section>
  );

  /* ---------- weekly grid card ---------- */
  const gridMatrix = (
    <div className="dx-fade-r">
      <div className="overflow-x-auto overscroll-x-contain pb-0.5">
      <div className="min-w-max">
        <div className="flex items-center gap-[3px] pb-[5px]">
          <span className="sticky left-0 z-[5] w-[44px] shrink-0 rounded-[10px]" style={{ background: "var(--dx-mid)" }} aria-hidden />
          {PERIODS.map((p) => (
            <span key={p.n} className="dx-num w-[46px] shrink-0 text-center text-[9.5px] font-extrabold uppercase text-[color:var(--zx-ink)]">P{p.n}</span>
          ))}
        </div>
        {DAYS.map((d) => (
          <div key={d.n} className="flex items-stretch gap-[3px] pb-[3px]">
            <span className="dx-num sticky left-0 z-[5] flex w-[44px] shrink-0 items-center justify-center rounded-[10px] text-[10px] font-extrabold uppercase text-[color:var(--zx-ink)]"
              style={{ background: "var(--dx-mid)" }}>{d.label}</span>
            {PERIODS.map((p) => {
              const ls = cells.get(`${d.n}-${p.n}`) ?? [];
              return <GridCell key={p.n} day={d.label} period={p} ls={ls} codeOf={codeOf} onTap={() => openCell(d.n, p.n, ls)} />;
            })}
          </div>
        ))}
      </div>
      </div>
    </div>
  );

  const gridCard = (
    <section className="dx-clay p-3 sm:p-4" aria-label="Weekly grid">
      <div className="mb-2.5 flex items-center gap-2.5">
        <Gem icon={CalendarDays} size="sm" />
        <p className="min-w-0 flex-1 truncate text-[13.5px] font-extrabold text-[color:var(--zx-ink)]">Weekly grid</p>
        <Pill className="shrink-0">{fmtNum(lessons.length)} slots</Pill>
        <Pill tone="ok" className="shrink-0">overlaps blocked</Pill>
      </div>

      {(sectionsQ.isLoading || ttQ.isLoading) && <SkeletonBlock className="h-44" />}
      {sectionsQ.data && !activeId && <EmptyState icon={CalendarDays} title="No classes yet" hint="Sections appear once grades are created" />}
      {ttQ.isError && <ErrorState onRetry={() => void ttQ.refetch()} />}
      {ttQ.data && lessons.length === 0 && (
        <EmptyState icon={Plus} title="No lessons yet for this class — add the first slot"
          hint={assignments.length > 0 ? "Tap any empty cell in the week below" : "Assign subjects to this class in Curriculum first"} />
      )}
      {ttQ.data && assignments.length > 0 && gridMatrix}
    </section>
  );

  const legendRow = (
  <div className="dx-fade-r">
    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="Period times">
      <Gem icon={Clock} size="sm" />
      {PERIODS.map((p) => (
        <span key={p.n} className="dx-pill dx-num shrink-0">P{p.n} {fmtMin(p.start)}</span>
      ))}
    </div>
    </div>
  );

  return (
    <ZoneScreen zone="coral" overline="Director · Schedule" title="Timetable & Rooms" icon={CalendarClock}
      pills={
        <>
          {sectionsQ.data && <Pill dot>{fmtNum(sections.length)} classes</Pill>}
          {sectionsQ.data && <Pill dot>{fmtNum(roomGroups.length)} rooms</Pill>}
        </>
      }>
      {sectionsQ.isError && <ErrorState onRetry={() => void sectionsQ.refetch()} />}
      {sectionsQ.isLoading && <SkeletonBlock className="h-11 w-full rounded-full" />}

      {sectionsQ.data && (
        <div className="dx-fade-r">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {sections.map((s) => (
            <button key={s.id} type="button" onClick={() => pick(s.id)} aria-pressed={s.id === activeId}
              className={cn("dx-pill dx-press shrink-0", s.id === activeId && "dx-pill--solid")} style={{ minHeight: 44 }} title={s.label}>
              <span className="dx-num font-bold">{s.id}</span>
              <span className="dx-num text-[9.5px] opacity-80">{fmtNum(s.students)}</span>
            </button>
          ))}
        </div>
        </div>
      )}

      {active && (
        <div className="dx-glass flex items-center gap-2 px-3 py-2">
          <Pill dot className="min-w-0 max-w-[46%] truncate">{active.label}</Pill>
          <span className="dx-num shrink-0 text-[11px] font-bold text-[color:var(--dx-ink)]">{fmtNum(active.students)} students</span>
          {active.room
            ? <Pill className="ml-auto shrink-0"><MapPin className="h-3 w-3" strokeWidth={2.2} /><span className="dx-num font-mono">{active.room}</span></Pill>
            : <Pill tone="warn" className="ml-auto shrink-0">no room</Pill>}
        </div>
      )}

      {roomFirst ? registryCard : null}
      {gridCard}
      {roomFirst ? null : registryCard}
      {legendRow}

      {sheet?.kind === "add" && (
        <AddSheet key={`add-${sheet.day}-${sheet.period}-${activeId ?? ""}`} sectionLabel={active?.label ?? activeId ?? ""}
          assignments={assignments} lessons={lessons} initialDay={sheet.day} initialPeriod={sheet.period} defaultRoom={active?.room ?? ""}
          codeOf={codeOf} onSubmit={(v) => createMut.mutateAsync(v)} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === "slot" && (
        <SlotSheet key={`slot-${sheet.slot.slotId}`} slot={sheet.slot} lessons={lessons} codeOf={codeOf}
          onMove={(v) => moveMut.mutateAsync(v)} onSetRoom={(v) => slotRoomMut.mutateAsync(v)} onRemove={(id) => removeMut.mutateAsync(id)}
          onClose={() => setSheet(null)} />
      )}
    </ZoneScreen>
  );
}
