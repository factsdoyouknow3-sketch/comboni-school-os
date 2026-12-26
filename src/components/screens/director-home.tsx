"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity, BookOpen, CalendarClock, ChevronRight, Flag, GraduationCap,
  Images, KeyRound, Landmark, Newspaper, PenSquare, ScrollText, Sun,
  Sunrise, Sunset, UserPlus, Users, type LucideIcon,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import {
  CrestMark, ErrorState, SafeImg, SkeletonBlock, titleCaseName,
} from "@/components/school/atoms";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";

/* ============================================================
   COMMAND DECK v9 — the Director's home.
   One ivory clay hero (greeting, the FULL name in giant gold
   relief, a rotating command seal, a live stat capsule) above
   THE BOARD: a bento where every main button is its own shape —
   mega super-ellipse · cathedral arch · circle · stadium ·
   squircles · editorial slab · photo deck · twin pills.
   Real counts from the school tables. One-two-word labels.
   Zero AI. Numbers speak; text whispers.
   ============================================================ */

type HomeData = {
  pulse: {
    students: number;
    teachers: number;
    subjects: number;
    sections: number;
    activeCodes: number;
    pendingSyncs: number;
  };
  pending: { unpublishedAssessments: number; unfinishedSignoffs: number };
};

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

export function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function greetingIcon(d: Date): LucideIcon {
  const h = d.getHours();
  if (h < 12) return Sunrise;
  if (h < 17) return Sun;
  return Sunset;
}

function fmtNum(n: number | undefined | null): string {
  return n == null ? "—" : n.toLocaleString("en-US");
}

/* strip honorifics so the big gold ink is the FULL real name */
function stripHonorific(name: string): string {
  return name.replace(/^(mr|mrs|ms|dr|prof|sr)\.?\s+/i, "");
}

export function DirectorHome({ user }: { user: SessionUser }) {
  const nav = useNav();
  const { yearLabel } = useSchoolYear();
  const home = useQuery<HomeData>({
    queryKey: ["director-home"],
    queryFn: () => api<HomeData>("/api/admin/home"),
    staleTime: 10_000,
  });
  const news = useQuery<NewsData>({
    queryKey: ["cd-news"],
    queryFn: () => api<NewsData>("/api/news"),
    staleTime: 60_000,
  });

  if (home.isLoading) return <DeckSkeleton />;
  if (home.isError) {
    return (
      <div className="p-6">
        <ErrorState message={home.error.message} onRetry={() => home.refetch()} />
      </div>
    );
  }

  const pulse = home.data?.pulse;
  const now = new Date();
  const GIcon = greetingIcon(now);
  const dateStr = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const fullName = stripHonorific(titleCaseName(user.displayName || "Director"));
  const headline = news.data?.articles?.[0] ?? null;

  return (
    <div className="op-acc-gold relative mx-auto w-full max-w-xl px-4 pb-8 pt-4 sm:max-w-2xl">
      {/* ============ THE HERO — the Director's ivory desk ============ */}
      <Hero
        greetingWord={greeting(now)}
        GIcon={GIcon}
        dateStr={dateStr}
        fullName={fullName}
        yearLabel={yearLabel}
        pending={pulse?.pendingSyncs ?? 0}
        onOpenPulse={() => nav.navigate("admin-analytics")}
        onOpenClasses={() => nav.navigate("admin-sections")}
        onOpenSubjects={() => nav.navigate("admin-sections")}
        onOpenCodes={() => nav.navigate("admin-teachers")}
        pulse={pulse}
      />

      {/* ============ THE BOARD — a bento of shapes ============ */}
      <CommandBoard
        pulse={pulse}
        headline={headline}
        onNavigate={(m) => nav.navigate(m)}
      />
    </div>
  );
}

/* ================================================================
   THE HERO — the same pearlescent ivory super-ellipse family as
   the student deck: two translucent 3D ribbon waves, an embossed
   gold date capsule, the FULL NAME inked in bronze-gold relief —
   plus the Director's own signature piece: a rotating, ridged
   COMMAND SEAL with the school crest, and a live stat capsule.
   ================================================================ */
function Hero({
  greetingWord, GIcon, dateStr, fullName, yearLabel, pending,
  pulse, onOpenPulse, onOpenClasses, onOpenSubjects, onOpenCodes,
}: {
  greetingWord: string; GIcon: LucideIcon; dateStr: string; fullName: string; yearLabel: string;
  pending: number; pulse: HomeData["pulse"] | undefined;
  onOpenPulse: () => void; onOpenClasses: () => void; onOpenSubjects: () => void; onOpenCodes: () => void;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.04, type: "spring", stiffness: 320, damping: 26 }}
      aria-label="Command deck"
      className="op-rise op-rise-1 relative mt-1.5"
    >
      <div className="relative">
        <div className="pr-hero-v7 relative z-10 overflow-hidden">
          {/* the two translucent 3D ribbon waves */}
          <svg aria-hidden className="pr-hero-waves" viewBox="0 0 400 250" preserveAspectRatio="none">
            <defs>
              <linearGradient id="cdWvA" x1="0" y1="1" x2="0.85" y2="0.05">
                <stop offset="0" style={{ stopColor: "var(--wv-a1)" }} />
                <stop offset="0.6" style={{ stopColor: "var(--wv-a2)" }} />
                <stop offset="1" style={{ stopColor: "var(--wv-a3)" }} />
              </linearGradient>
              <linearGradient id="cdWvB" x1="1" y1="0" x2="0.15" y2="1">
                <stop offset="0" style={{ stopColor: "var(--wv-b1)" }} />
                <stop offset="0.55" style={{ stopColor: "var(--wv-b2)" }} />
                <stop offset="1" style={{ stopColor: "var(--wv-b3)" }} />
              </linearGradient>
            </defs>
            <path className="pr-wv" fill="url(#cdWvB)" d="M400,18 C346,28 300,66 306,112 C310,150 326,186 348,214 C364,232 382,242 400,248 Z" />
            <path fill="none" stroke="var(--wv-edge)" strokeWidth="1.4" opacity=".55" d="M400,18 C346,28 300,66 306,112 C310,150 326,186 348,214 C364,232 382,242 400,248" />
            <path className="pr-wv" fill="url(#cdWvA)" d="M0,146 C30,152 22,196 74,214 C124,231 168,238 212,242 L212,250 L0,250 Z" />
            <path fill="none" stroke="var(--wv-edge)" strokeWidth="1.6" opacity=".65" d="M0,146 C30,152 22,196 74,214 C124,231 168,238 212,242" />
          </svg>

          <div className="relative p-5 pb-6">
            {/* the date rides an embossed metallic-gold capsule */}
            <span className="pr-date-pill-v7 text-[9.5px]">
              <GIcon className="h-3 w-3" strokeWidth={2.2} />
              {dateStr}
              <ChevronRight className="h-2.5 w-2.5" strokeWidth={3.2} aria-hidden />
            </span>

            {/* greeting + the FULL NAME, huge and impossible to miss */}
            <div className="mt-3 min-h-[7.9rem] pr-[78px]">
              <p className="text-[15px] font-extrabold text-foreground/80">{greetingWord},</p>
              <h1 className="pr-name-gold-v7 cd-name font-bricolage text-[clamp(1.85rem,7.6vw,2.55rem)] font-extrabold leading-[1.05] break-words [text-wrap:balance]">
                {fullName}
              </h1>
              <p className="mt-3 text-[9.5px] font-bold tracking-[0.18em]" style={{ color: "var(--acc-deep)" }}>
                DIRECTOR{yearLabel ? ` · ${yearLabel.toUpperCase()}` : ""}
              </p>
            </div>
          </div>
        </div>

        {/* the command seal — a ridged gold coin with the crest, orbiting */}
        <CommandSeal pending={pending} onClick={onOpenPulse} />
      </div>

      {/* —— the live stat capsule — one stadium, three real counts —— */}
      <div className="cd-strip mt-[14px]" role="group" aria-label="Live school counts">
        <StripSeg icon={Landmark} value={fmtNum(pulse?.sections)} label="Classes" onClick={onOpenClasses} delay={0.16} />
        <StripSeg icon={BookOpen} value={fmtNum(pulse?.subjects)} label="Subjects" onClick={onOpenSubjects} delay={0.2} />
        <StripSeg icon={KeyRound} value={fmtNum(pulse?.activeCodes)} label="Codes" onClick={onOpenCodes} delay={0.24} />
      </div>
    </motion.section>
  );
}

/* ---------- the ridged gold command seal with the school crest ---------- */
function CommandSeal({ pending, onClick }: { pending: number; onClick: () => void }) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      initial={reduce ? false : { opacity: 0, scale: 0.75 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.3, type: "spring", stiffness: 300, damping: 21 }}
      whileTap={reduce ? undefined : { scale: 0.92 }}
      onClick={onClick}
      aria-label={pending > 0
        ? `${pending} surfaces need your sync — open the school pulse`
        : "School pulse is live — open the pulse board"}
      className="absolute -right-2 top-[2.9rem] z-20 grid place-items-center rounded-full"
      style={{ width: 100, height: 100 }}
    >
      {/* the slow-orbiting dashed halo */}
      <motion.span
        aria-hidden
        className="op-orbit-ring absolute -inset-2.5"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={reduce ? undefined : { duration: 80, ease: "linear", repeat: Infinity }}
      />
      <span className="cd-seal grid h-full w-full place-items-center">
        <CrestMark size={34} className="relative z-10" />
      </span>
      {pending > 0 && (
        <span className="cd-seal-alert" aria-hidden>
          {pending > 9 ? "9+" : pending}
        </span>
      )}
    </motion.button>
  );
}

/* ---------- one live count segment inside the stat capsule ---------- */
function StripSeg({ icon: Icon, value, label, onClick, delay }: {
  icon: LucideIcon; value: string; label: string; onClick: () => void; delay: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 340, damping: 26 }}
      whileTap={reduce ? undefined : { scale: 0.96 }}
      onClick={onClick}
      aria-label={`${label}: ${value}`}
      className="cd-seg"
    >
      <span className="cd-seg-gem" aria-hidden>
        <Icon className="h-[15px] w-[15px]" strokeWidth={2.15} />
      </span>
      <span className="flex flex-col items-start leading-none">
        <span className="op-num text-[19px] font-extrabold">{value}</span>
        <span className="cd-seg-label">{label}</span>
      </span>
    </motion.button>
  );
}

/* ================================================================
   THE BOARD — every main button a different shape:
   mega super-ellipse · arch · circle · stadium · squircle pair ·
   editorial slab + photo deck · twin pills. All real counts,
   all one-two-word labels, all spring-loaded clay.
   ================================================================ */
function CommandBoard({
  pulse, headline, onNavigate,
}: {
  pulse: HomeData["pulse"] | undefined;
  headline: NewsData["articles"][number] | null;
  onNavigate: (m: Module) => void;
}) {
  const reduce = useReducedMotion();
  const today = new Date().getDay(); // 0 Sun … 6 Sat

  /* stagger helper — every card pops in its own turn */
  const pop = (delay: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 16 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { delay, type: "spring" as const, stiffness: 330, damping: 26 },
    whileTap: reduce ? undefined : ({ scale: 0.97 } as const),
  });

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.12, duration: 0.35 }}
      aria-label="Command board"
      className="op-rise op-rise-2 mt-6"
    >
      <div className="mb-2.5 flex items-center gap-2 px-1">
        <span aria-hidden className="cd-dot" />
        <p className="cd-rail">Command board</p>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {/* ============ THE MEGA — Students, super-ellipse ============ */}
        <div className="dim-tilt op-lift col-span-3 row-span-2">
          <motion.button
            {...pop(0.16)}
            onClick={() => onNavigate("admin-students")}
            aria-label={`Students — ${fmtNum(pulse?.students)} enrolled — open the student body`}
            className="cd-clay op-acc-teal op-press relative flex h-full min-h-[10.6rem] w-full flex-col p-4 text-left"
            style={{ borderRadius: 26 }}
          >
            <span className="cd-bloom" aria-hidden />
            <div className="relative flex items-center justify-between">
              <span className="cd-gem" aria-hidden><GraduationCap className="h-[18px] w-[18px]" strokeWidth={2.1} /></span>
              <span className="cd-label">the whole school</span>
            </div>
            <div className="relative mt-2.5 flex items-end gap-3">
              <span className="cd-holo op-num text-[44px] font-extrabold leading-none">
                {fmtNum(pulse?.students)}
              </span>
              {/* the grade coin stack — nine through twelve */}
              <span className="flex -space-x-2 pb-1.5" aria-hidden>
                {["9", "10", "11", "+12"].map((g, i) => (
                  <span key={g} className="cd-coin" style={{ zIndex: 10 - i }}>{g}</span>
                ))}
              </span>
            </div>
            <span className="relative mt-auto flex items-center justify-between">
              <span className="font-bricolage text-[16px] font-extrabold leading-tight">Students</span>
              <span className="cd-chev" aria-hidden><ChevronRight className="h-[15px] w-[15px]" strokeWidth={2.8} /></span>
            </span>
          </motion.button>
        </div>

        {/* ============ THE ARCH — Teachers, a cathedral window ============ */}
        <div className="dim-tilt op-lift col-span-1 row-span-2">
          <motion.button
            {...pop(0.2)}
            onClick={() => onNavigate("admin-teachers")}
            aria-label={`Teachers — ${fmtNum(pulse?.teachers)} on the faculty — open the faculty`}
            className="cd-clay op-acc-gold op-press relative flex h-full min-h-[10.6rem] w-full flex-col items-center justify-between py-4"
            style={{ borderRadius: "999px 999px 22px 22px" }}
          >
            <span className="cd-bloom" aria-hidden />
            <span className="cd-gem relative" aria-hidden><Users className="h-[17px] w-[17px]" strokeWidth={2.1} /></span>
            <span className="cd-holo op-num relative text-[30px] font-extrabold leading-none">
              {fmtNum(pulse?.teachers)}
            </span>
            <span className="relative flex flex-col items-center gap-1.5">
              <span className="font-bricolage text-[12px] font-extrabold leading-none">Teachers</span>
              <span className="cd-label">faculty</span>
              <span className="cd-chev cd-chev--sm" aria-hidden><ChevronRight className="h-[12px] w-[12px]" strokeWidth={2.8} /></span>
            </span>
          </motion.button>
        </div>

        {/* ============ THE CIRCLE — Add, a rose clay coin ============ */}
        <div className="dim-tilt op-lift col-span-1">
          <motion.button
            {...pop(0.24)}
            onClick={() => onNavigate("admin-intake")}
            aria-label="Add a person — open admissions"
            className="cd-clay op-acc-rose op-press relative flex aspect-square w-full flex-col items-center justify-center gap-1"
            style={{ borderRadius: 999 }}
          >
            <span className="cd-bloom" aria-hidden />
            <span className="cd-gem cd-gem--lg relative" aria-hidden>
              <UserPlus className="h-[19px] w-[19px]" strokeWidth={2.2} />
            </span>
            <span className="font-bricolage relative text-[11.5px] font-extrabold leading-none">Add</span>
          </motion.button>
        </div>

        {/* ============ THE STADIUM — Timetable, a wide green pill ============ */}
        <div className="dim-tilt op-lift col-span-3">
          <motion.button
            {...pop(0.28)}
            onClick={() => onNavigate("admin-timetable")}
            aria-label="Timetable — open the weekly plan"
            className="cd-clay op-acc-violet op-press relative flex h-full w-full items-center gap-3 px-4 py-3 text-left"
            style={{ borderRadius: 999 }}
          >
            <span className="cd-bloom" aria-hidden />
            <span className="cd-gem relative shrink-0" aria-hidden><CalendarClock className="h-[17px] w-[17px]" strokeWidth={2.1} /></span>
            <span className="relative min-w-0 flex-1">
              <span className="font-bricolage block text-[14.5px] font-extrabold leading-tight">Timetable</span>
              <span className="cd-label">the week</span>
            </span>
            <span className="relative flex items-center gap-1.5 pr-1" aria-hidden>
              {["M", "T", "W", "T", "F"].map((d, i) => (
                <span key={i} className={cn("cd-day", today >= 1 && today <= 5 && today - 1 === i && "cd-day--on")} />
              ))}
            </span>
            <span className="cd-chev relative shrink-0" aria-hidden><ChevronRight className="h-[15px] w-[15px]" strokeWidth={2.8} /></span>
          </motion.button>
        </div>

        {/* ============ THE SQUIRCLES — Results & Pulse ============ */}
        <div className="dim-tilt op-lift col-span-2">
          <motion.button
            {...pop(0.32)}
            onClick={() => onNavigate("admin-results")}
            aria-label="Results — open the marks board"
            className="cd-clay op-acc-fuchsia op-press relative flex w-full flex-col p-3.5 pb-3 text-left"
            style={{ borderRadius: 24, minHeight: "6.2rem" }}
          >
            <span className="cd-bloom" aria-hidden />
            <span className="relative flex items-center justify-between">
              <span className="cd-gem" aria-hidden><PenSquare className="h-[16px] w-[16px]" strokeWidth={2.1} /></span>
              <span className="cd-chev" aria-hidden><ChevronRight className="h-[13px] w-[13px]" strokeWidth={2.8} /></span>
            </span>
            <span className="relative mt-auto flex items-end justify-between">
              <span className="font-bricolage text-[14.5px] font-extrabold leading-tight">Results</span>
              <span className="flex h-8 items-end gap-1" aria-hidden>
                {[9, 14, 11, 17, 12].map((h, i) => (
                  <span key={i} className="cd-bar" style={{ height: h + 10 }} />
                ))}
              </span>
            </span>
          </motion.button>
        </div>

        <div className="dim-tilt op-lift col-span-2">
          <motion.button
            {...pop(0.36)}
            onClick={() => onNavigate("admin-analytics")}
            aria-label="Pulse — open the live school analytics"
            className="cd-clay op-acc-coral op-press relative flex w-full flex-col p-3.5 pb-3 text-left"
            style={{ borderRadius: 24, minHeight: "6.2rem" }}
          >
            <span className="cd-bloom" aria-hidden />
            <span className="relative flex items-center justify-between">
              <span className="cd-gem" aria-hidden><Activity className="h-[16px] w-[16px]" strokeWidth={2.1} /></span>
              <span className="cd-live" aria-label="live">
                <span className="cd-live-dot" aria-hidden /> LIVE
              </span>
            </span>
            <span className="relative mt-auto flex items-end justify-between gap-2">
              <span className="font-bricolage text-[14.5px] font-extrabold leading-tight">Pulse</span>
              <svg className="cd-spark" viewBox="0 0 84 26" aria-hidden fill="none">
                <path d="M2,20 C10,20 13,8 20,8 C27,8 28,16 35,16 C42,16 45,4 52,4 C59,4 60,12 68,12 C74,12 78,7 82,6" />
              </svg>
            </span>
          </motion.button>
        </div>
      </div>

      {/* ============ DISCOVER — one editorial slab + one photo deck ============ */}
      <div className="mt-2.5 flex items-start gap-2.5">
        {/* the wide one — News, an editorial clay slab */}
        <div className="dim-tilt op-lift flex-[1.6]">
          <motion.button
            {...pop(0.4)}
            onClick={() => onNavigate("news-compose")}
            aria-label={headline ? `Latest story: ${headline.title} — write a new story` : "News — write a story"}
            className="cd-clay op-acc-gold op-press relative flex w-full flex-col p-3.5 text-left"
            style={{ borderRadius: 24, minHeight: "7rem" }}
          >
            <span className="cd-bloom" aria-hidden />
            <div className="relative flex items-center justify-between">
              <span className="cd-gem" aria-hidden><Newspaper className="h-[16px] w-[16px]" strokeWidth={2.1} /></span>
              <span className="cd-chev" aria-hidden><ChevronRight className="h-[13px] w-[13px]" strokeWidth={2.8} /></span>
            </div>
            <p className="relative mt-2.5 line-clamp-2 text-[12px] font-bold leading-snug">
              {headline ? headline.title : "A quiet week at Comboni"}
            </p>
            <span className="cd-chip relative mt-auto self-start">
              <Newspaper className="h-[11px] w-[11px]" strokeWidth={2.3} aria-hidden />
              {headline ? headline.category : "News"}
            </span>
          </motion.button>
        </div>

        {/* the narrow one — Gallery, a photo deck with a peek */}
        <div className="dim-tilt op-lift flex flex-[1]">
          <motion.button
            {...pop(0.44)}
            onClick={() => onNavigate("gallery")}
            aria-label="Gallery — open the photo gallery"
            className="op-press relative block w-full text-left"
            style={{ borderRadius: "1.4rem" }}
          >
            <span className="pr-gal-frame-v8 relative block overflow-hidden rounded-[1.4rem]">
              <SafeImg src="/school/gallery-9.jpg" alt="School life" className="h-[7rem] w-full object-cover" draggable={false} />
              <span aria-hidden className="pr-gal-veil-v8 absolute inset-0" />
              <span className="pr-gal-cap-v9 absolute inset-x-3 bottom-2.5 flex items-center gap-1.5">
                <span className="op-chip op-chip-on pr-gal-chip-v8 py-0.5 px-2 text-[8.5px] gap-1">
                  <Images className="h-3 w-3" strokeWidth={2.2} /> Gallery
                </span>
              </span>
            </span>
            <span
              aria-hidden
              className="pr-gal-peek-v8 absolute -right-2.5 -top-2 z-[-1] h-[4.25rem] w-[3rem] overflow-hidden rounded-[0.9rem] opacity-70"
            >
              <img src="/school/gallery-18.jpg" alt="" className="h-full w-full object-cover" draggable={false} />
            </span>
          </motion.button>
        </div>
      </div>

      {/* ============ THE TWIN PILLS — oversight, side by side ============ */}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <motion.button
          {...pop(0.48)}
          onClick={() => onNavigate("admin-audit")}
          aria-label="Audit — every write, recorded"
          className="cd-pill op-press"
        >
          <span className="cd-gem cd-gem--sm" aria-hidden><ScrollText className="h-[15px] w-[15px]" strokeWidth={2.1} /></span>
          <span className="min-w-0 flex-1 text-left font-bricolage text-[13px] font-extrabold leading-tight">Audit</span>
          <span className="cd-chev shrink-0" aria-hidden><ChevronRight className="h-[13px] w-[13px]" strokeWidth={2.8} /></span>
        </motion.button>
        <motion.button
          {...pop(0.52)}
          onClick={() => onNavigate("admin-promotion")}
          aria-label="Year End — promote the school"
          className="cd-pill op-acc-green op-press"
        >
          <span className="cd-gem cd-gem--sm" aria-hidden><Flag className="h-[15px] w-[15px]" strokeWidth={2.1} /></span>
          <span className="min-w-0 flex-1 text-left font-bricolage text-[13px] font-extrabold leading-tight">Year End</span>
          <span className="cd-chev shrink-0" aria-hidden><ChevronRight className="h-[13px] w-[13px]" strokeWidth={2.8} /></span>
        </motion.button>
      </div>
    </motion.section>
  );
}

/* ============ skeleton ============ */
function DeckSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-4 pb-8" aria-busy>
      <SkeletonBlock className="h-[13.6rem] rounded-[28px]" />
      <SkeletonBlock className="mt-[14px] h-[60px] rounded-full" />
      <div className="mt-6 grid grid-cols-4 gap-2.5">
        <SkeletonBlock className="col-span-3 min-h-[10.6rem] rounded-[26px]" />
        <SkeletonBlock className="min-h-[10.6rem] rounded-t-full rounded-b-[22px]" />
        <SkeletonBlock className="aspect-square rounded-full" />
        <SkeletonBlock className="col-span-3 h-[5.4rem] rounded-full" />
        <SkeletonBlock className="col-span-2 h-[6.2rem] rounded-[24px]" />
        <SkeletonBlock className="col-span-2 h-[6.2rem] rounded-[24px]" />
      </div>
      <div className="mt-2.5 flex gap-2.5">
        <SkeletonBlock className="h-[7rem] flex-[1.6] rounded-[24px]" />
        <SkeletonBlock className="h-[7rem] flex-1 rounded-[1.4rem]" />
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <SkeletonBlock className="h-[52px] rounded-full" />
        <SkeletonBlock className="h-[52px] rounded-full" />
      </div>
    </div>
  );
}
