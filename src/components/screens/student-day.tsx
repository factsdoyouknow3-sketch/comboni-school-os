"use client";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Coffee, Radio, Utensils, type LucideIcon } from "lucide-react";
import { api } from "@/lib/store";
import { DAY_LABELS, SubjectIcon } from "@/components/school/atoms";
import type { LessonSlot } from "@/lib/compute";
import { cn } from "@/lib/utils";
import {
  Scaffold, ScreenHead, Plate, Well, Key, Engrave, ChipIn,
  DayStrip, ScSkeleton, ScEmpty, ScError, accVars,
} from "@/components/student/kit";

// ---------- API payload ----------
type TimetableData = { lessons: LessonSlot[]; day: number; minutesNow: number };

// school breaks (minutes from midnight) — 10:20–10:50 Break, 12:40–14:00 Lunch
const BREAKS = [
  { start: 620, end: 650, label: "Break" },
  { start: 760, end: 840, label: "Lunch" },
];

const DAY_NAMES_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SCHOOL_DAYS = [1, 2, 3, 4, 5];

function fmtHourShort(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/* static icon table — recessed break capsules (module-level lookup) */
const BREAK_ICONS: Record<string, LucideIcon> = { Break: Coffee, Lunch: Utensils };

type Entry =
  | { kind: "lesson"; lesson: LessonSlot; start: number; end: number }
  | { kind: "break"; label: string; start: number; end: number };

/* ══════════════════════════════════════════════════════════════
   STUDENT DAY — THE SCULPTED RIVER (teal world).
   The week on a DayStrip of sockets; the chosen day read as a
   vertical river of raised asymmetric plates, each carrying its
   subject's bevelled color rail and a milled gem, times engraved
   on a recessed side rail; the live lesson rises as a gold-keyed
   tile; breaks sit back into the paper as recessed ghost capsules.
   ══════════════════════════════════════════════════════════════ */
export function StudentDay() {
  const [weekDay, setWeekDay] = useState<number | null>(null);
  const { data, isLoading, error, refetch } = useQuery<TimetableData>({
    queryKey: ["timetable", "student"],
    queryFn: () => api<TimetableData>("/api/student/timetable"),
  });

  if (isLoading) return <DaySkeleton />;
  if (error) {
    return (
      <Scaffold accent="teal" className="pt-10">
        <ScError message={error.message} onRetry={refetch} />
      </Scaffold>
    );
  }
  if (!data) return null;

  const todayIsSchoolDay = SCHOOL_DAYS.includes(data.day);
  const defaultWeekDay = todayIsSchoolDay ? data.day : 1;
  const selectedWeekDay = weekDay ?? defaultWeekDay;
  const showNow = selectedWeekDay === data.day;
  const selectedLessons = data.lessons
    .filter((l) => l.dayOfWeek === selectedWeekDay)
    .sort((a, b) => a.startMinutes - b.startMinutes);
  const stripDays = SCHOOL_DAYS.map((d) => ({
    idx: d,
    label: DAY_LABELS[d],
    count: data.lessons.filter((l) => l.dayOfWeek === d).length,
  }));

  const firstStart = selectedLessons.length ? Math.min(...selectedLessons.map((l) => l.startMinutes)) : 0;
  const lastEnd = selectedLessons.length ? Math.max(...selectedLessons.map((l) => l.endMinutes)) : 0;
  const liveLesson = showNow
    ? selectedLessons.find((l) => data.minutesNow >= l.startMinutes && data.minutesNow < l.endMinutes) ?? null
    : null;

  return (
    <Scaffold accent="teal" className="pb-8">
      <ScreenHead
        overline="YOUR WEEK"
        title="Timetable"
        tone="teal"
        action={todayIsSchoolDay && selectedWeekDay !== data.day ? (
          <Key
            variant="gold"
            onClick={() => setWeekDay(data.day)}
            aria-label="Jump back to today"
            className="sc-capsule px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.12em]"
          >
            <CalendarClock className="h-3 w-3" strokeWidth={2.2} />
            Today
          </Key>
        ) : undefined}
      />

      {/* the week — five day sockets; the chosen day rises as a gold key */}
      <div className="sc-in sc-in-2">
        <DayStrip days={stripDays} active={selectedWeekDay} onSelect={setWeekDay} />
      </div>

      {selectedLessons.length === 0 ? (
        <div className="sc-in sc-in-4 mt-4">
          <ScEmpty
            icon={CalendarClock}
            title="Nothing scheduled"
            hint={`No classes on ${DAY_NAMES_FULL[selectedWeekDay]} — a free day.`}
          />
        </div>
      ) : (
        <>
          <DaySummary
            dayName={DAY_NAMES_FULL[selectedWeekDay]}
            isToday={showNow}
            count={selectedLessons.length}
            firstStart={firstStart}
            lastEnd={lastEnd}
            live={!!liveLesson}
          />
          <DayRiver lessons={selectedLessons} minutesNow={data.minutesNow} showNow={showNow} />
        </>
      )}
    </Scaffold>
  );
}

/* ── the day's instrument head — N lessons, first start → last end ── */
function DaySummary({ dayName, isToday, count, firstStart, lastEnd, live }: {
  dayName: string; isToday: boolean; count: number; firstStart: number; lastEnd: number; live: boolean;
}) {
  return (
    <Plate shape="notch" elev="sm" className="sc-in sc-in-3 mt-4 flex items-center gap-3.5 px-4 py-3">
      <div className="flex items-baseline gap-2">
        <Engrave value={count} size="md" className="text-[color:var(--sc-ink)]" />
        <span className="sc-label text-[color:var(--sc-ink-faint)]">lessons</span>
      </div>
      <span aria-hidden className="sc-emboss h-8 w-[3px] shrink-0 rounded-full" style={{ background: "var(--sc-well-deep)" }} />
      <div className="min-w-0 flex-1">
        <p className="sc-label text-[color:var(--sc-ink-faint)]">{dayName}{isToday ? " · today" : ""}</p>
        <p className="sc-data mt-1 text-[11px] font-bold text-[color:var(--sc-ink-soft)]">
          {fmtHourShort(firstStart)} – {fmtHourShort(lastEnd)}
        </p>
      </div>
      {live && (
        <span
          className="sc-capsule inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 text-[8.5px] font-extrabold tracking-[0.14em]"
          style={{
            background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold-2))",
            color: "var(--sc-gold-ink)",
            boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 2px 5px -1px rgba(154,115,34,.5)",
          }}
        >
          <Radio className="h-2.5 w-2.5 animate-pulse" strokeWidth={2.6} />
          NOW
        </span>
      )}
    </Plate>
  );
}

/* ── the river — lessons and breaks threaded on an engraved rail ── */
function DayRiver({ lessons, minutesNow, showNow }: { lessons: LessonSlot[]; minutesNow: number; showNow: boolean }) {
  const entries = useMemo<Entry[]>(() => {
    const dayStart = Math.min(...lessons.map((l) => l.startMinutes));
    const dayEnd = Math.max(...lessons.map((l) => l.endMinutes));
    const list: Entry[] = lessons.map((l) => ({ kind: "lesson", lesson: l, start: l.startMinutes, end: l.endMinutes }));
    for (const b of BREAKS) {
      if (b.start >= dayStart && b.end <= dayEnd) list.push({ kind: "break", label: b.label, start: b.start, end: b.end });
    }
    return list.sort((a, b) => a.start - b.start);
  }, [lessons]);

  return (
    <ol className="relative mt-5 space-y-2.5" aria-label="Lessons in order">
      {/* the side rail — a recessed trough the whole day is strung on */}
      <span
        aria-hidden
        className="absolute bottom-4 top-4 left-[44px] w-[3px] rounded-full"
        style={{ background: "var(--sc-well-deep)", boxShadow: "inset 0 1px 2px var(--sc-lo), inset 0 0 0 1px var(--sc-lo-soft)" }}
      />
      {entries.map((e, i) =>
        e.kind === "break" ? (
          <BreakRow
            key={`break-${e.label}`}
            label={e.label}
            start={e.start}
            end={e.end}
            past={showNow && e.end < minutesNow}
            delay={280 + i * 45}
          />
        ) : (
          <LessonRow
            key={e.lesson.slotId}
            lesson={e.lesson}
            live={showNow && minutesNow >= e.lesson.startMinutes && minutesNow < e.lesson.endMinutes}
            done={showNow && e.lesson.endMinutes < minutesNow}
            shape={i % 2 === 0 ? "s1" : "s3"}
            narrow={i % 2 === 1}
            delay={280 + i * 45}
          />
        ),
      )}
    </ol>
  );
}

/* ── one lesson — a raised asymmetric plate with subject hardware ── */
function LessonRow({ lesson, live, done, shape, narrow, delay }: {
  lesson: LessonSlot; live: boolean; done: boolean; shape: "s1" | "s3"; narrow: boolean; delay: number;
}) {
  const color = lesson.subject.color;
  const surname = (lesson.teacher?.fullName ?? "Teacher TBA").split(" ").slice(-1)[0];
  return (
    <li
      className="sc-in relative pl-[64px]"
      style={{ animationDelay: `${Math.min(delay, 700)}ms` }}
      title={`${lesson.subject.name} · ${lesson.teacher?.fullName ?? "TBA"} · ${lesson.room} · ${fmtHourShort(lesson.startMinutes)}–${fmtHourShort(lesson.endMinutes)}`}
    >
      {/* start time — engraved beside the rail */}
      <span
        className="sc-engrave absolute left-0 top-1/2 w-[34px] -translate-y-1/2 text-right text-[10.5px]"
        style={live ? { color: "var(--sc-gold)" } : undefined}
      >
        {fmtHourShort(lesson.startMinutes)}
      </span>
      {/* rail node — gold and pulsing while the lesson is live */}
      <span
        aria-hidden
        className={cn("absolute left-[40px] top-1/2 z-10 h-3 w-3 -translate-y-1/2 rounded-full", live && "animate-pulse")}
        style={{
          background: live ? "var(--sc-gold)" : done ? "color-mix(in srgb, var(--sc-ink-faint) 55%, transparent)" : color,
          border: "2.5px solid var(--sc-page)",
          boxShadow: live
            ? "0 0 0 3px color-mix(in srgb, var(--sc-gold) 28%, transparent), 0 1px 3px rgba(35,30,14,.3)"
            : "0 1px 2px rgba(35,30,14,.25)",
        }}
      />
      {/* the plate — lifts and glows gold while in session */}
      <Plate
        shape={shape}
        elev={live ? "lg" : "md"}
        className={cn("relative flex items-center gap-3 overflow-hidden p-3 pl-4", narrow ? "mr-5" : "mr-1.5", done && "opacity-[.55]")}
        style={live ? {
          transform: "translateY(-3px)",
          boxShadow:
            "inset 0 1px 0 var(--sc-hi), inset 0 0 0 1px var(--sc-lo-soft), 0 0 0 1.5px color-mix(in srgb, var(--sc-gold) 55%, transparent), 0 12px 26px -10px rgba(154,115,34,.5)",
        } : undefined}
      >
        {/* the subject's bevelled color rail — gold hardware when live */}
        <span
          aria-hidden
          className="absolute inset-y-2 left-0 w-[5px]"
          style={{
            borderRadius: 99,
            background: live
              ? "linear-gradient(180deg, var(--sc-gold-2), var(--sc-gold-side))"
              : `linear-gradient(180deg, ${color}, color-mix(in srgb, ${color} 55%, #000))`,
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.4)",
          }}
        />
        {/* the subject gem — a milled tile keyed to the subject's color */}
        <span className="sc-gem sc-gem-on grid h-11 w-11 shrink-0 place-items-center" style={accVars(color)} aria-hidden>
          <SubjectIcon icon={lesson.subject.icon} className="relative z-10 h-[19px] w-[19px] text-white" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="sc-display truncate text-[14px] leading-tight text-[color:var(--sc-ink)]">{lesson.subject.name}</p>
            {live && (
              <span className="sc-key sc-key-gold sc-capsule inline-flex shrink-0 items-center gap-1 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.12em]">
                <Radio className="h-2.5 w-2.5 animate-pulse" strokeWidth={2.6} />
                Now
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="truncate text-[9px] font-bold uppercase tracking-[0.14em] text-[color:var(--sc-ink-faint)]">{surname}</span>
            <ChipIn className="shrink-0 text-[color:var(--sc-ink-faint)]">{lesson.room}</ChipIn>
          </div>
        </div>
        {/* end time — engraved on the plate */}
        <span className="sc-engrave shrink-0 text-[12.5px]">{fmtHourShort(lesson.endMinutes)}</span>
      </Plate>
    </li>
  );
}

/* ── a break — recessed ghost capsule bridging two lessons ── */
function BreakRow({ label, start, end, past, delay }: {
  label: string; start: number; end: number; past: boolean; delay: number;
}) {
  const Icon = BREAK_ICONS[label] ?? Coffee;
  return (
    <li className="sc-in relative pl-[64px]" style={{ animationDelay: `${Math.min(delay, 700)}ms` }}>
      <span
        className="sc-engrave absolute left-0 top-1/2 w-[34px] -translate-y-1/2 text-right text-[9.5px]"
        style={{ color: "var(--sc-ink-faint)" }}
      >
        {fmtHourShort(start)}
      </span>
      <Well shape="capsule" shallow className={cn("ml-1 mr-6 flex items-center gap-2.5 px-3.5 py-2", past && "opacity-50")}>
        <Icon className="h-3.5 w-3.5 shrink-0 text-[color:var(--sc-ink-faint)]" strokeWidth={1.75} />
        <span className="sc-label text-[color:var(--sc-ink-faint)]">{label}</span>
        <span aria-hidden className="h-0 flex-1 border-t border-dashed" style={{ borderColor: "var(--sc-line-strong)" }} />
        <span className="sc-data shrink-0 text-[9px] font-semibold text-[color:var(--sc-ink-faint)]">
          {fmtHourShort(start)}–{fmtHourShort(end)}
        </span>
      </Well>
    </li>
  );
}

/* ── loading — the river's ghosts, same architecture ── */
function DaySkeleton() {
  return (
    <Scaffold accent="teal">
      <ScSkeleton className="h-2.5 w-20" style={{ borderRadius: 99 }} />
      <ScSkeleton className="mt-2.5 h-9 w-40" style={{ borderRadius: 14 }} />
      <ScSkeleton className="mt-4 h-10 w-full" style={{ borderRadius: 999 }} />
      <ScSkeleton className="mt-4 h-[58px] w-full" style={{ borderRadius: 18 }} />
      <div className="mt-5 space-y-2.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <ScSkeleton className="h-3 w-[34px]" style={{ borderRadius: 4 }} />
            <ScSkeleton
              className={cn("h-[60px] flex-1", i % 2 === 1 && "mr-5")}
              style={{ borderRadius: i % 2 === 0 ? "22px 22px 22px 8px" : "22px 8px 22px 22px" }}
            />
          </div>
        ))}
      </div>
    </Scaffold>
  );
}
