"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Atom, BookOpen, CalendarClock, CalendarDays, Check, CheckCircle2, ChevronDown, ClipboardCheck, Images, Newspaper, PenSquare, Users } from "lucide-react";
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

/* ── vibrant multi-color clay tone sets — rose-coral, golden-amber,
   emerald-jade, teal, gold & lime accents for the pulse matrix.
   No purple/blue dominance. ── */
const CORAL = { "--acc": "#f43f5e", "--acc-2": "#fda4af", "--acc-deep": "#be123c", "--tint": "#fecdd3" } as React.CSSProperties;
const AMBER = { "--acc": "#f59e0b", "--acc-2": "#fcd34d", "--acc-deep": "#b45309", "--tint": "#fde68a" } as React.CSSProperties;
const EMERALD = { "--acc": "#10b981", "--acc-2": "#6ee7b7", "--acc-deep": "#047857", "--tint": "#a7f3d0" } as React.CSSProperties;
const TEAL = { "--acc": "#14b8a6", "--acc-2": "#5eead4", "--acc-deep": "#0f766e", "--tint": "#99f6e4" } as React.CSSProperties;
const LIME = { "--acc": "#84cc16", "--acc-2": "#bef264", "--acc-deep": "#4d7c0f", "--tint": "#d9f99d" } as React.CSSProperties;
const ROSE = { "--acc": "#fb7185", "--acc-2": "#fda4af", "--acc-deep": "#e11d48", "--tint": "#fecdd3" } as React.CSSProperties;
const GOLD = { "--acc": "#eab308", "--acc-2": "#fde047", "--acc-deep": "#a16207", "--tint": "#fef08a" } as React.CSSProperties;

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
        {/* teacher cockpit — ivory-champagne / deep forest-emerald clay, right-edge emerald+gold wave ribbons */}
        <div className="tc8-hero relative flex flex-col justify-center">
          <svg aria-hidden="true" className="tc8-waves" viewBox="0 0 480 240" preserveAspectRatio="none">
            <path className="tc8-wv-a" d="M480 74 C 452 100 424 132 398 160 C 372 190 344 210 326 240 L 480 240 Z" />
            <path className="tc8-wv-b" d="M480 108 C 462 132 446 158 428 182 C 414 200 402 220 394 238 L 480 240 Z" />
            <path className="tc8-wv-c" d="M480 86 C 452 112 426 144 400 172 C 374 196 350 218 330 240" />
            <path className="tc8-wv-d" d="M480 122 C 464 144 448 168 430 192 C 414 210 404 226 396 238" />
          </svg>
          <DimMotes count={5} color="rgba(217, 170, 85, .5)" />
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
              <span className="tc8-day font-mono"><CalendarDays aria-hidden="true" size={12} />{data.today.dayName}</span>
            </div>
            <p className="tc8-sub">Your day, without the digging.</p>
          </div>
        </div>

        {/* 2×2 asymmetric sculpted pill-wave action tiles with right go-circles */}
        <div role="group" aria-label="Quick actions" className="grid grid-cols-2 gap-2.5 self-start">
          <Tile icon={PenSquare} label="Add marks" sub="Manage marks" onClick={() => nav.navigate("teacher-results", { quick: 1 })} variant="gold" shape="squircle" />
          <Tile icon={CalendarClock} label="Timetable" sub="View schedule" onClick={() => nav.navigate("timetable")} variant="jade" shape="diamond" />
          {hasHomeroom
            ? <Tile icon={ClipboardCheck} label="Attendance" sub="Track attendance" done={attendanceSaved} onClick={() => nav.navigate("teacher-attendance")} variant="mint" shape="pill" />
            : <Tile icon={Users} label="My classes" sub="All sections" onClick={() => nav.navigate("class-hub")} variant="mint" shape="pill" />}
          <Tile icon={Newspaper} label="Post news" sub="Share updates" onClick={() => nav.navigate("news-compose")} variant="gold" shape="circle" />
          {/* the shared reading rooms — the same story deck and photo wall every mode reads */}
          <div className="col-span-2 grid grid-cols-2 gap-2.5">
            <Tile icon={BookOpen} label="Read news" sub="Story deck" onClick={() => nav.navigate("news")} variant="gold" shape="pill" />
            <Tile icon={Images} label="Gallery" sub="Photo albums" onClick={() => nav.navigate("gallery")} variant="jade" shape="pill" />
          </div>
        </div>
      </motion.section>

      {/* ── ASK MENTOR AI — full-width emerald-jade spotlight capsule ──────── */}
      <button onClick={() => nav.navigate("teacher-ai")} className="tc8-ai" aria-label="Ask MENTOR AI">
        <span aria-hidden="true" className="tc8-ai-waves">
          <svg viewBox="0 0 320 58" preserveAspectRatio="none">
            <path d="M62 52 C 112 48 164 55 214 49 S 272 49 320 53" />
            <path d="M68 56 C 118 52 170 58 222 53 S 282 53 320 56" />
          </svg>
        </span>
        <span aria-hidden="true" className="tc8-badge tc8-badge-squircle tc8-ai-badge">
          <span className="tc8-badge-in">AI</span>
          <SparkleStar size={12} color="#E2BE76" className="-top-2 -right-2" delay={0.2} />
          <SparkleStar size={9} color="#75E8C5" className="-bottom-1.5 -left-2.5" delay={1.4} />
          <SparkleStar size={6} color="#D4AF6C" className="-top-1 right-[70%]" delay={2.2} />
        </span>
        <span aria-hidden="true" className="tc8-ai-divider" />
        <span className="tc8-ai-copy">
          <strong className="tc8-ai-title">Ask MENTOR AI</strong>
          <small className="tc8-ai-sub">Your smart assistant</small>
        </span>
        <span aria-hidden="true" className="tc8-go"><ArrowRight size={14} strokeWidth={2.4} /></span>
      </button>

      {/* ── COMPACT KPI STRIP — three distinct sculpted clay pods ─────────── */}
      <section aria-label="Key numbers" className="tc8-strip op-rise op-rise-1 grid grid-cols-3 gap-2.5">
        <Stat icon={Users} lines={["My", "Classes"]} value={data.today.lessons.length} toneClass="tc8-stat-classes" pod="pod" />
        <Stat icon={PenSquare} lines={["Needs", "Marks"]} value={data.pendingResults.length} toneClass="tc8-stat-marks" pod="pill" />
        <Stat icon={CheckCircle2} lines={["Homeroom"]} value={homeroom?.filter((x) => x.taken).length ?? 0} toneClass="tc8-stat-homeroom" pod="pod" />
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

/* ── tactile clay action tile — asymmetric pill-wave card + go-circle ──── */
function Tile({ icon: Icon, label, sub, done, onClick, variant, shape = "squircle" }: { icon: React.ComponentType<{ size?: number }>; label: string; sub: string; done?: boolean; onClick: () => void; variant: "gold" | "jade" | "mint"; shape?: "diamond" | "circle" | "squircle" | "pill" }) {
  /* subtle per-shape surface character — the Post-news circle sweeps a
     slightly higher arc so its champagne surface reads distinct from Add-marks */
  const waveFill = shape === "circle"
    ? "M0 76 C 42 56 92 84 134 62 S 186 42 200 48 L 200 120 L 0 120 Z"
    : "M0 84 C 44 60 92 92 136 68 S 186 44 200 52 L 200 120 L 0 120 Z";
  return (
    <button onClick={onClick} aria-label={label} data-done={done ? "true" : undefined} className={`tc8-tile tc8-tile-${variant} tc8-geo-${shape}`}>
      <span aria-hidden="true" className="tc8-tile-wave">
        <svg viewBox="0 0 200 120" preserveAspectRatio="none">
          <path d={waveFill} />
          <path className="tc8-tile-wave-echo" d="M120 108 C 142 101 164 112 180 104 S 194 100 200 102" />
        </svg>
      </span>
      <span aria-hidden="true" className={`tc8-badge tc8-badge-${shape}`}><span className="tc8-badge-in"><Icon size={shape === "diamond" ? 15 : 18} /></span></span>
      {done && <span className="tc8-done-chip font-mono"><Check aria-hidden="true" size={9} />Saved</span>}
      <span className="tc8-tile-copy">
        <strong className="tc8-tile-label">{label}</strong>
        <small className="tc8-tile-sub">{sub}</small>
      </span>
      <span aria-hidden="true" className="tc8-go"><ArrowRight size={14} strokeWidth={2.4} /></span>
    </button>
  );
}

/* ── sleek KPI stat cell — distinct sculpted clay pod shapes ────────────── */
function Stat({ icon: Icon, lines, value, toneClass, pod = "pod" }: { icon: React.ComponentType<{ size?: number }>; lines: string[]; value: number; toneClass: string; pod?: "pod" | "pill" }) {
  return (
    <div className={`tc8-stat tc8-stat-${pod} ${toneClass}`}>
      <span aria-hidden="true" className="tc8-badge tc8-badge-sm"><span className="tc8-badge-in"><Icon size={14} /></span></span>
      <span className="min-w-0">
        <strong className="tc8-stat-num block leading-none">{value}</strong>
        <small className="tc8-stat-label mt-1 block">{lines.map((l) => <span key={l} className="block">{l.toUpperCase()}</span>)}</small>
      </span>
    </div>
  );
}
