"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Atom, CalendarClock, Check, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, Newspaper, PenSquare, Users } from "lucide-react";
import { DimMotes, SparkleStar } from "@/components/spatial/dimension";
import { api, useNav } from "@/lib/store";
import { ErrorState, SubjectIcon } from "@/components/school/atoms";

type HomeData = {
  teacher: { id: string; fullName: string; subjectTaught: string; email: string };
  today: { dayName: string; lessons: { slotId: string; startMinutes: number; endMinutes: number; room: string; subject: { name: string; color: string; icon: string }; sectionLabel: string }[]; nextLesson: any; inProgress: any; minutesNow: number };
  homeroomAttendance: { sectionId: string; label: string; room: string | null; taken: boolean }[] | null;
  pendingResults: { id: string; name: string; sectionLabel: string; subject: { name: string } }[];
  announcements: { id: string; title: string; publishedAt: string }[];
};
type SectionResults = { section: { id: string; label: string; room: string | null; studentCount: number } | null; subjects: { assignmentId: string; subject: { id: string; name: string; color: string; icon: string }; teacher: string | null; classAverage: number | null; finished: boolean }[] };

/* ── vibrant multi-color clay tone sets — ruby-crimson, golden-amber,
   emerald-jade, teal-cyan, coral, rose, plus gold & lime accents for the
   pulse matrix. No purple/blue dominance. ── */
const CORAL = { "--acc": "#f43f5e", "--acc-2": "#fda4af", "--acc-deep": "#be123c", "--tint": "#fecdd3" } as React.CSSProperties;
const RUBY = { "--acc": "#e11d48", "--acc-2": "#fda4af", "--acc-deep": "#9f1239", "--tint": "#ffe4e6" } as React.CSSProperties;
const AMBER = { "--acc": "#f59e0b", "--acc-2": "#fcd34d", "--acc-deep": "#b45309", "--tint": "#fde68a" } as React.CSSProperties;
const GOLD = { "--acc": "#eab308", "--acc-2": "#fde047", "--acc-deep": "#a16207", "--tint": "#fef08a" } as React.CSSProperties;
const EMERALD = { "--acc": "#10b981", "--acc-2": "#6ee7b7", "--acc-deep": "#047857", "--tint": "#a7f3d0" } as React.CSSProperties;
const TEAL = { "--acc": "#14b8a6", "--acc-2": "#5eead4", "--acc-deep": "#0f766e", "--tint": "#99f6e4" } as React.CSSProperties;
const LIME = { "--acc": "#84cc16", "--acc-2": "#bef264", "--acc-deep": "#4d7c0f", "--tint": "#d9f99d" } as React.CSSProperties;
const ROSE = { "--acc": "#fb7185", "--acc-2": "#fda4af", "--acc-deep": "#e11d48", "--tint": "#fecdd3" } as React.CSSProperties;
/* MENTOR — uniform warm bronze-gold capsule (single-hue, wave-textured) */
const MENTOR = { "--acc": "#d97706", "--acc-2": "#fbbf24", "--acc-deep": "#92400e", "--tint": "#fde68a" } as React.CSSProperties;

/* vibrant per-subject rotation for the homeroom pulse matrix — emerald, coral,
   amber, teal, rose, gold, lime cycling so no two adjacent chips match */
const PULSE_PALETTE = [EMERALD, CORAL, AMBER, TEAL, ROSE, GOLD, LIME];

export function TeacherCockpit() {
  const nav = useNav();
  const reduce = useReducedMotion();
  const [pulseOpen, setPulseOpen] = useState(true);
  const { data, isLoading, error, refetch } = useQuery<HomeData>({ queryKey: ["teacher-cockpit"], queryFn: () => api<HomeData>("/api/teacher/home"), staleTime: 10_000, refetchInterval: 15_000 });
  const { data: section } = useQuery<SectionResults>({ queryKey: ["teacher-home-section-results"], queryFn: () => api<SectionResults>("/api/teacher/section-results"), staleTime: 15_000 });
  const { data: alerts } = useQuery<{ unread: number }>({ queryKey: ["teacher-cockpit-unread"], queryFn: () => api<{ unread: number }>("/api/notifications?unread=1"), staleTime: 5_000, refetchInterval: 10_000 });

  const next = useMemo(() => data?.today.inProgress ?? data?.today.nextLesson ?? data?.today.lessons[0] ?? null, [data]);
  if (isLoading) return <div className="mx-auto max-w-5xl p-6 space-y-3.5"><div className="h-36 rounded-[22px] bg-muted animate-pulse" /><div className="h-28 rounded-[22px] bg-muted animate-pulse" /><div className="h-16 rounded-[20px] bg-muted animate-pulse" /></div>;
  if (error) return <div className="p-6"><ErrorState message={error.message} onRetry={refetch} /></div>;
  if (!data) return null;
  const first = data.teacher.fullName.replace(/^(Mr\.?|Ms\.?|Mrs\.?|Sr\.?|Dr\.?)\s*/i, "").split(" ")[0];
  const homeroom = data.homeroomAttendance;
  const hasHomeroom = !!homeroom?.length;
  const attendanceSaved = homeroom?.[0]?.taken ?? false;
  const unread = alerts?.unread ?? 0;
  const totalUpdates = data.announcements.length;

  return <div className="control-v3 tc8-canvas min-h-full px-4 pb-32 pt-4 sm:px-6 lg:px-8">
    <span aria-hidden="true" className="tc8-blob tc8-blob-amber" />
    <span aria-hidden="true" className="tc8-blob tc8-blob-mint" />
    <span aria-hidden="true" className="tc8-blob tc8-blob-rose" />
    <div className="mx-auto max-w-5xl space-y-3">

      {/* ── HERO COCKPIT + QUICK-ACTION BENTO ─────────────────────────────── */}
      <motion.section initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="grid gap-3 lg:grid-cols-[.94fr_1.06fr]">
        <div className="tc8-hero relative flex flex-col justify-center">
          <span aria-hidden="true" className="tc8-nebula" />
          <span aria-hidden="true" className="tc8-chamfer" />
          <svg aria-hidden="true" className="tc8-waves" viewBox="0 0 480 200" preserveAspectRatio="none">
            <path className="tc8-wv-a" d="M0 148 C 88 108 186 172 276 138 S 424 92 480 122 L 480 200 L 0 200 Z" />
            <path className="tc8-wv-b" d="M0 170 C 108 140 208 188 300 158 S 432 128 480 152 L 480 200 L 0 200 Z" />
            <path className="tc8-wv-c" d="M0 138 C 92 100 192 164 282 130 S 422 88 480 116" />
            <path className="tc8-wv-d" d="M0 158 C 110 128 214 176 306 148 S 434 118 480 140" />
          </svg>
          <DimMotes count={5} color="rgba(245, 158, 11, .6)" />
          <SparkleStar size={12} color="#fcd34d" className="right-[9%] top-[14%]" delay={0.4} />
          <SparkleStar size={9} color="#6ee7b7" className="right-[26%] bottom-[16%]" delay={1.3} />
          <SparkleStar size={10} color="#fb7185" className="right-[40%] top-[30%]" delay={2.1} />
          <div className="relative">
            <p className="tc8-overline font-mono uppercase tracking-[0.2em]">
              <span aria-hidden="true" className="tc8-live-dot" />
              Teacher cockpit
            </p>
            <h1 className="tc8-greeting font-bricolage">
              Hello, <span className="tc8-name">{first}<svg className="tc8-swash" viewBox="0 0 110 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 C 28 2, 60 11.5, 108 4.5" /><path className="tc8-swash-echo" d="M16 10 C 42 6.5, 70 10.5, 98 7.5" /></svg></span>.
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="tc8-plate font-mono"><Atom aria-hidden="true" size={12} />{data.teacher.subjectTaught}</span>
              <span className="tc8-day font-mono">{data.today.dayName}</span>
            </div>
            <p className="tc8-sub">Your day, without the digging.</p>
          </div>
        </div>

        <div role="group" aria-label="Quick actions" className="grid grid-cols-2 gap-2.5 self-start">
          <Tile icon={PenSquare} label="Add marks" onClick={() => nav.navigate("teacher-results", { quick: 1 })} tone={RUBY} shape="squircle" />
          <Tile icon={CalendarClock} label="Timetable" onClick={() => nav.navigate("timetable")} tone={EMERALD} shape="diamond" />
          {hasHomeroom
            ? <Tile icon={ClipboardCheck} label="Attendance" done={attendanceSaved} onClick={() => nav.navigate("teacher-attendance")} tone={AMBER} shape="circle" />
            : <Tile icon={Users} label="My classes" onClick={() => nav.navigate("class-hub")} tone={AMBER} shape="circle" />}
          <Tile icon={Newspaper} label="Post news" onClick={() => nav.navigate("news-compose")} tone={TEAL} shape="pill" />
          <button onClick={() => nav.navigate("teacher-ai")} className="tc8-tile tc8-ai" style={MENTOR} aria-label="Ask MENTOR AI">
            <span aria-hidden="true" className="tc8-ai-waves">
              <svg viewBox="0 0 320 58" preserveAspectRatio="none">
                <path d="M0 32 C 60 12 130 44 190 24 S 290 4 320 18" />
                <path d="M0 46 C 70 30 140 56 210 42 S 300 24 320 34" />
              </svg>
            </span>
            <span aria-hidden="true" className="tc8-badge tc8-badge-squircle tc8-ai-badge"><span className="tc8-badge-in">AI</span></span>
            <span className="tc8-ai-text">Ask MENTOR AI</span>
            <ChevronRight aria-hidden="true" size={15} className="tc8-chev ml-auto shrink-0" />
          </button>
        </div>
      </motion.section>

      {/* ── COMPACT KPI STRIP — three distinct sculpted clay pods ─────────── */}
      <section aria-label="Key numbers" className="tc8-strip op-rise op-rise-1 grid grid-cols-3 gap-2.5">
        <Stat icon={Users} label="My classes" value={data.today.lessons.length} tone={TEAL} pod="pod" />
        <Stat icon={PenSquare} label="Needs marks" value={data.pendingResults.length} tone={RUBY} pod="pill" />
        <Stat icon={CheckCircle2} label="Homeroom" value={homeroom?.filter((x) => x.taken).length ?? 0} tone={AMBER} pod="pod" />
      </section>

      {/* ── HOMEROOM PULSE (collapsible, vibrant 2-col matrix) ────────────── */}
      {section?.section && <section className="tc8-card op-rise op-rise-2 rounded-[22px] p-4" style={EMERALD}>
        <header className="flex items-center gap-2">
          <button onClick={() => setPulseOpen((v) => !v)} aria-expanded={pulseOpen} aria-label="Toggle homeroom pulse" className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
            <ChevronDown aria-hidden="true" size={16} className={"tc8-fold shrink-0" + (pulseOpen ? " tc8-fold-open" : "")} />
            <span className="min-w-0">
              <p className="control-kicker">Homeroom pulse</p>
              <h3 className="control-title truncate">{section.section.label}</h3>
            </span>
          </button>
          <button onClick={() => nav.navigate("teacher-section-results")} className="tc8-matrix shrink-0">Full matrix <ArrowRight size={13} /></button>
        </header>
        <AnimatePresence initial={false}>
          {pulseOpen && (
            <motion.div key="pulse" initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: "easeOut" }} className="overflow-hidden">
              <div className="mt-3 grid grid-cols-2 gap-2">
                {section.subjects.slice(0, 8).map((s, i) => { const avg = s.classAverage; return (
                  <div key={s.assignmentId} className="tc8-pulse" style={PULSE_PALETTE[i % PULSE_PALETTE.length]}>
                    <span aria-hidden="true" className="tc8-badge tc8-badge-pulse"><span className="tc8-badge-in"><SubjectIcon icon={s.subject.icon} className="h-3.5 w-3.5" /></span></span>
                    <span className="tc8-pulse-namewrap"><span className="tc8-pulse-name">{s.subject.name}</span></span>
                    <strong className="tc8-pulse-num">{avg == null ? "—" : `${Math.round(avg)}%`}</strong>
                    <span aria-hidden="true" className="tc8-pulse-track"><span className="tc8-pulse-fill" style={{ width: avg == null ? "0%" : `${Math.max(0, Math.min(100, avg))}%` }} /></span>
                  </div>); })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>}

      {/* ── YOUR CLASSES + UPDATES (tight pills, zero filler) ─────────────── */}
      <section className="op-rise op-rise-3 grid gap-3 lg:grid-cols-[1.15fr_.85fr]">
        <div className="tc8-card rounded-[22px] p-3.5" style={TEAL}>
          <header className="flex items-center justify-between px-0.5">
            <p className="control-kicker">Your classes</p>
            <span className="tc8-count" style={EMERALD}>{data.today.lessons.length}</span>
          </header>
          <div className="mt-2.5 grid gap-1.5">
            {data.today.lessons.length
              ? data.today.lessons.slice(0, 6).map((l) => { const live = next?.slotId === l.slotId; return <button key={l.slotId} onClick={() => nav.navigate("teacher-results", { quick: 1 })} data-live={live ? "true" : undefined} className="tc8-lesson" style={{ "--acc": l.subject.color, "--acc-2": l.subject.color, "--acc-deep": l.subject.color } as React.CSSProperties}>
                <span aria-hidden="true" className="tc8-lesson-bar" />
                <span aria-hidden="true" className="tc8-badge tc8-badge-sm"><span className="tc8-badge-in"><SubjectIcon icon={l.subject.icon} className="h-3.5 w-3.5" /></span></span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[11.5px] leading-tight">{l.sectionLabel} · {l.subject.name}</strong>
                  <small className="mt-0.5 block text-[9.5px] leading-tight text-muted-foreground">Room {l.room ?? "—"}</small>
                </span>
                {live && <span className="tc8-live-chip font-mono">Now</span>}
                <ArrowRight aria-hidden="true" size={14} className="tc8-chev shrink-0" />
              </button>; })
              : <p className="tc8-empty">No lessons today.</p>}
          </div>
        </div>
        <div className="tc8-card rounded-[22px] p-3.5" style={AMBER}>
          <header className="flex items-center justify-between px-0.5">
            <p className="control-kicker">Updates</p>
            {unread > 0
              ? <span className="tc8-count" style={ROSE} aria-label={`${unread} unread`}>{unread}</span>
              : totalUpdates > 0 && <span className="tc8-count" style={ROSE} aria-label={`${totalUpdates} updates`}>{totalUpdates}</span>}
          </header>
          <div className="mt-2.5 grid gap-1.5">
            {data.announcements.length
              ? data.announcements.slice(0, 5).map((n) => <button key={n.id} onClick={() => nav.navigate("notifications")} className="tc8-update">
                <span aria-hidden="true" className="control-unread-dot" />
                <span className="min-w-0 flex-1 truncate text-[10.5px] font-semibold">{n.title}</span>
                <ArrowRight aria-hidden="true" size={13} className="tc8-chev ml-auto shrink-0" />
              </button>)
              : <p className="tc8-empty">Nothing new.</p>}
          </div>
        </div>
      </section>
    </div>
  </div>;
}

/* ── tactile clay action tile — varied 3D badge shapes per action ─────── */
function Tile({ icon: Icon, label, done, onClick, tone, shape = "squircle" }: { icon: React.ComponentType<{ size?: number }>; label: string; done?: boolean; onClick: () => void; tone: React.CSSProperties; shape?: "diamond" | "circle" | "squircle" | "pill" }) {
  return (
    <button onClick={onClick} aria-label={label} data-done={done ? "true" : undefined} className={`tc8-tile tc8-geo-${shape}`} style={tone}>
      <span aria-hidden="true" className={`tc8-badge tc8-badge-${shape}`}><span className="tc8-badge-in"><Icon size={shape === "diamond" ? 15 : 18} /></span></span>
      {done && <span className="tc8-done-chip font-mono"><Check aria-hidden="true" size={9} />Saved</span>}
      <strong className="tc8-tile-label">{label}</strong>
    </button>
  );
}

/* ── sleek KPI stat cell — distinct sculpted clay pod shapes ────────────── */
function Stat({ icon: Icon, label, value, tone, pod = "pod" }: { icon: React.ComponentType<{ size?: number }>; label: string; value: number; tone: React.CSSProperties; pod?: "pod" | "pill" }) {
  return (
    <div className={`tc8-stat tc8-stat-${pod}`} style={tone}>
      <span aria-hidden="true" className="tc8-badge tc8-badge-sm"><span className="tc8-badge-in"><Icon size={14} /></span></span>
      <span className="min-w-0">
        <strong className="tc8-stat-num block leading-none">{value}</strong>
        <small className="tc8-stat-label mt-1 block">{label}</small>
      </span>
    </div>
  );
}
