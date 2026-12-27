"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  motion, AnimatePresence, useReducedMotion,
} from "framer-motion";
import {
  CalendarClock, BookOpen, Newspaper, PenSquare, ClipboardCheck, FileQuestion,
  UserPlus, Landmark, Activity, Flag, ScrollText, CalendarCheck, ChartSpline, Grid3x3,
  Settings, LogOut, Bell, CheckCheck, ChevronRight, X, Timer, Users, CalendarDays, Clock, KeyRound,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNav, api, type Module, type NavParams } from "@/lib/store";
import { CrestMark, InitialsAvatar } from "@/components/school/atoms";
import { ChatScreen } from "@/components/screens/chat";
import { NotificationsSheetBody, type NotifsData } from "@/components/screens/notifications";
import { useToast } from "@/hooks/use-toast";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

/* ============================================================
   OPALINE v4 HUBS — five signature compositions, one accent
   world per hub:
   · SchoolHub  — "The Schoolyard": zigzag stepping stones on
     a dashed footpath (petal / arch / row / photo-deck shapes)
   · ClassHub   — "My Classes": asymmetric bento (mesh hero +
     gradient marks tile + four organic squares)
   · ManageHub  — "Run the School": three cluster islands
     (avatars / squircle tiles / pill rows) around an orbit
   · InboxScreen— chat-first rail + rose bell + notif sheet
   · MeHub      — gold passport card (guilloche, tilt) + rows
   ============================================================ */

type NavIcon = React.ComponentType<{ className?: string; strokeWidth?: number }>;
type Acc = "green" | "gold" | "violet" | "coral" | "teal" | "fuchsia" | "rose";

const SPRING = { type: "spring", stiffness: 380, damping: 30 } as const;

/* ---------- dashed zigzag connector — the schoolyard footpath ---------- */
function Zig({ x, tilt }: { x: number; tilt: number }) {
  const rad = (tilt * Math.PI) / 180;
  const dx = Math.sin(rad) * 22;
  const dy = Math.cos(rad) * 22;
  return (
    <div aria-hidden className="relative h-12">
      <span
        className="op-dash-v absolute"
        style={{ left: `${x}%`, top: "50%", height: 44, transform: `translate(-50%, -50%) rotate(${tilt}deg)` }}
      />
      <span
        className="op-step-dot absolute"
        style={{ left: `calc(${x}% + ${dx.toFixed(1)}px)`, top: `calc(50% - ${dy.toFixed(1)}px)`, transform: "translate(-50%, -50%)" }}
      />
      <span
        className="op-step-dot absolute"
        style={{ left: `calc(${x}% - ${dx.toFixed(1)}px)`, top: `calc(50% + ${dy.toFixed(1)}px)`, transform: "translate(-50%, -50%)" }}
      />
    </div>
  );
}

/* ============================================================
   SCHOOL HUB — The Schoolyard: four stepping stones zigzagging
   down a dashed trail. Left · right · left · right, each stone
   a different shape and size. No captions — icons and numbers.
   ============================================================ */
export function SchoolHub() {
  const nav = useNav();
  const todayIdx = (new Date().getDay() + 6) % 7;

  /* live counts — shared cache keys with the real screens; a failed
     query (wrong role for the endpoint, etc.) simply hides the chip,
     never shows a wrong number */
  const { data: subjectsData } = useQuery<{ subjects: unknown[] }>({
    queryKey: ["student-subjects"],
    queryFn: () => api<{ subjects: unknown[] }>("/api/student/subjects"),
    staleTime: 60_000,
    retry: false,
  });
  const subjectCount = Array.isArray(subjectsData?.subjects) ? subjectsData.subjects.length : null;

  const { data: galleryData } = useQuery<{ albums: { photos: string[] }[] }>({
    queryKey: ["gallery"],
    queryFn: () => api<{ albums: { photos: string[] }[] }>("/api/gallery"),
    staleTime: 60_000,
    retry: false,
  });
  const galleryCount = galleryData
    ? galleryData.albums.reduce((n, a) => n + (a.photos?.length ?? 0), 0)
    : null;

  return (
    <div className="relative op-acc-teal px-4 pt-7 pb-10 max-w-xl mx-auto">
      <header className="px-2 pb-4 op-rise">
        <p className="op-rail-sub">School life</p>
        <h1 className="font-bricolage text-[clamp(1.9rem,7.4vw,2.5rem)] font-extrabold leading-[1.02] mt-1">
          The Schoolyard
        </h1>
      </header>

      {/* trail head — the dotted path begins */}
      <div aria-hidden className="flex items-center gap-1.5 px-3 pb-4">
        <span className="op-step-dot op-step-dot-on" />
        <span className="op-dash-h w-9" />
        <span className="op-step-dot" />
        <span className="op-dash-h w-9" />
        <span className="op-step-dot" />
      </div>

      {/* the stones */}
      <div className="flex flex-col">
        {/* 1 — News · petal stone, left */}
        <motion.button
          onClick={() => nav.navigate("feed")}
          aria-label="News"
          initial={{ opacity: 0, y: 26, rotate: -2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ delay: 0.05, ...SPRING }}
          whileTap={{ scale: 0.96 }}
          className="op-acc-gold shape-petal op-press relative flex min-h-[118px] w-[74%] flex-col self-start p-5 text-left"
          style={{ background: "var(--card)", border: "1px solid var(--op-edge)", boxShadow: "var(--op-e2)", borderRadius: "64px 14px 64px 14px" }}
        >
          <span className="op-gem"><Newspaper className="h-6 w-6" strokeWidth={2} /></span>
          <span className="mt-auto pt-4 font-bricolage text-[17px] font-extrabold leading-none">News</span>
        </motion.button>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
          <Zig x={57} tilt={-16} />
        </motion.div>

        {/* 2 — Timetable · arch stone, right, week dots */}
        <motion.button
          onClick={() => nav.navigate("timetable")}
          aria-label="Timetable"
          initial={{ opacity: 0, y: 26, rotate: 2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ delay: 0.11, ...SPRING }}
          whileTap={{ scale: 0.96 }}
          className="op-acc-teal shape-arch op-press relative flex min-h-[158px] w-[64%] flex-col self-end p-5 pt-7 text-left"
          style={{ background: "var(--card)", border: "1px solid var(--op-edge)", boxShadow: "var(--op-e2)", borderRadius: "999px 999px 26px 26px" }}
        >
          <span className="op-gem"><CalendarClock className="h-6 w-6" strokeWidth={2} /></span>
          <span className="mt-auto pt-4 font-bricolage text-[17px] font-extrabold leading-none">Timetable</span>
          <span className="mt-2.5 flex items-center gap-1.5" aria-hidden>
            {Array.from({ length: 7 }).map((_, d) => (
              <span key={d} className={cn("op-step-dot", d === todayIdx && "op-step-dot-on")} />
            ))}
          </span>
        </motion.button>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.16 }}>
          <Zig x={52} tilt={16} />
        </motion.div>

        {/* 3 — Subjects · squircle row stone, left, count chip */}
        <motion.button
          onClick={() => nav.navigate("subjects")}
          aria-label={subjectCount != null ? `Subjects, ${subjectCount} courses` : "Subjects"}
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.17, ...SPRING }}
          whileTap={{ scale: 0.96 }}
          className="op-acc-violet op-card op-card-e2 op-press relative flex w-[70%] items-center gap-4 self-start p-4 text-left"
          style={{ minHeight: 86 }}
        >
          <span className="op-gem shrink-0"><BookOpen className="h-6 w-6" strokeWidth={2} /></span>
          <span className="flex-1 font-bricolage text-[17px] font-extrabold leading-none">Subjects</span>
          {subjectCount != null && (
            <span className="op-chip shrink-0"><span className="op-num text-[13px] font-extrabold leading-none">{subjectCount}</span></span>
          )}
        </motion.button>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.22 }}>
          <Zig x={57} tilt={-16} />
        </motion.div>

        {/* 4 — Gallery · photo deck stone, right */}
        <motion.button
          onClick={() => nav.navigate("gallery")}
          aria-label={galleryCount != null ? `Gallery, ${galleryCount} photos` : "Gallery"}
          initial={{ opacity: 0, y: 26, rotate: 1.5 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ delay: 0.23, ...SPRING }}
          whileTap={{ scale: 0.97 }}
          className="op-deck op-acc-rose op-press relative h-[172px] w-[82%] self-end text-left"
          style={{ borderRadius: "1.5rem" }}
        >
          <img
            src="/school/gallery-31.jpg" alt="" draggable={false}
            className="absolute inset-0 h-full w-full rounded-[1.4rem] object-cover"
            style={{ transform: "rotate(-6deg) translate(-10px, 7px)" }}
          />
          <img
            src="/school/gallery-12.jpg" alt="" draggable={false}
            className="absolute inset-0 h-full w-full rounded-[1.4rem] object-cover"
            style={{ transform: "rotate(5deg) translate(9px, 9px)" }}
          />
          <img src="/school/gallery-20.jpg" alt="" draggable={false} className="absolute inset-0 h-full w-full rounded-[1.5rem] object-cover" />
          <span
            className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 rounded-b-[1.5rem] p-3.5"
            style={{ background: "rgba(0,0,0,0.55)" }}
          >
            <span className="font-bricolage text-[16px] font-extrabold leading-none text-white">Gallery</span>
            {galleryCount != null && (
              <span
                className="op-num rounded-full px-2.5 py-1 text-[12px] font-extrabold leading-none"
                style={{ background: "rgba(255,255,255,0.94)", color: "var(--acc-deep)" }}
              >
                {galleryCount}
              </span>
            )}
          </span>
        </motion.button>
      </div>
    </div>
  );
}

/* ============================================================
   CLASS HUB — My Classes: the teaching deck, rebuilt as smoked
   glass over a charcoal canvas with 3D clay tiles. All routing,
   gating and strings identical to the old bento.
   ============================================================ */

/* clay tones — light → base → dark stops for the 135° gradient */
const CLAY = {
  emerald: { light: "#7ef0c8", base: "#0d9d6b", dark: "#064e3b" },
  gold: { light: "#f7dfa0", base: "#d4a017", dark: "#7c5309" },
  purple: { light: "#c4b5fd", base: "#7c3aed", dark: "#3f1d92" },
  pearl: { light: "#ffffff", base: "#eceaf4", dark: "#b3a7cf" },
} as const;

/** 3D clay icon tile — shiny top-left highlight, deeper shaded
    bottom-right inner bevel, soft shadow underneath, crisp icon. */
function ClayTile({ tone, size = 56, radius = 18, children, className }: {
  tone: keyof typeof CLAY; size?: number; radius?: number; children: React.ReactNode; className?: string;
}) {
  const c = CLAY[tone];
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)} style={{
      width: size, height: size, borderRadius: radius,
      background: `linear-gradient(135deg, ${c.light} 0%, ${c.base} 52%, ${c.dark} 100%)`,
      boxShadow: [
        "inset 0 1.5px 1px rgba(255,255,255,0.5)",
        "inset 3px 4px 8px rgba(255,255,255,0.16)",
        "inset -4px -5px 10px rgba(0,0,0,0.42)",
        "0 9px 18px -6px rgba(0,0,0,0.55)",
      ].join(", "),
      color: tone === "pearl" ? "#6d28d9" : "#fff",
    }}>
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ borderRadius: radius, background: "radial-gradient(130% 100% at 24% 14%, rgba(255,255,255,0.32), rgba(255,255,255,0) 48%)" }} />
      {children}
    </span>
  );
}

/** smoked-glass card — translucent charcoal, blur, crisp 1px top-left
    edge highlight fading into dark bottom edges, soft drop shadow. */
function SmokeCard({ className, children, glow }: {
  className?: string; children: React.ReactNode; glow?: React.CSSProperties;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-[28px]", className)} style={{
      border: "1px solid transparent",
      background: [
        "linear-gradient(rgba(20,22,28,0.78), rgba(20,22,28,0.78)) padding-box",
        "linear-gradient(135deg, rgba(255,255,255,0.35), rgba(255,255,255,0.07) 45%, rgba(6,7,12,0.62)) border-box",
      ].join(", "),
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
      boxShadow: "0 18px 40px -18px rgba(0,0,0,0.68), 0 3px 10px rgba(0,0,0,0.35)",
    }}>
      {glow && <span aria-hidden className="pointer-events-none absolute inset-0" style={glow} />}
      {children}
    </div>
  );
}

/** glossy glass pill — translucent accent chip with a top sheen. */
function GlassPill({ tone, children }: { tone: "emerald" | "purple"; children: React.ReactNode }) {
  const t = tone === "emerald"
    ? { bg: "rgba(16,185,129,0.20)", border: "rgba(110,231,183,0.42)", ink: "#a7f3d0" }
    : { bg: "rgba(124,58,237,0.24)", border: "rgba(167,139,250,0.45)", ink: "#ddd6fe" };
  return (
    <span className="relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold" style={{
      background: t.bg, border: `1px solid ${t.border}`, color: t.ink,
      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 10px -4px rgba(0,0,0,0.5)",
    }}>
      {children}
    </span>
  );
}

export function ClassHub() {
  const nav = useNav();
  /* shared bootstrap cache — homeroom gate for the Section Results room */
  const { data: boot } = useQuery<{ user: SessionUser }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ user: SessionUser }>("/api/bootstrap"),
  });
  const homeroom = boot?.user.teacher?.homeroomSectionId ?? null;

  return (
    <div
      className="relative mx-auto w-full max-w-xl px-4 pt-7 pb-10 min-h-[calc(100dvh-176px)] lg:min-h-[calc(100dvh-110px)]"
      style={{ background: "#090a0f" }}
    >
      {/* twin light ribbons — muted purple + champagne gold, behind the deck title */}
      <span aria-hidden className="pointer-events-none absolute left-[-90px] top-2 h-[86px] w-[340px]" style={{ background: "linear-gradient(90deg, transparent, rgba(150,112,225,0.22) 35%, rgba(150,112,225,0.05) 70%, transparent)", borderRadius: 999, filter: "blur(26px)", transform: "rotate(-7deg)" }} />
      <span aria-hidden className="pointer-events-none absolute right-[-70px] top-[74px] h-[64px] w-[300px]" style={{ background: "linear-gradient(90deg, transparent, rgba(214,178,106,0.2) 40%, transparent 85%)", borderRadius: 999, filter: "blur(22px)", transform: "rotate(5deg)" }} />

      {/* ---- deck title block ---- */}
      <header className="relative z-10 px-2 pb-6 op-rise">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.34em] text-white/40">Teaching deck</p>
        <h1
          className="mt-1.5 font-bricolage text-[clamp(1.9rem,7.4vw,2.5rem)] font-extrabold leading-[1.02]"
          style={{
            background: "linear-gradient(92deg, #ffffff 30%, #f5e6bb 58%, #e9bd52 80%, #d99a26 96%)",
            WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent",
          }}
        >
          My Classes
        </h1>
        {/* thin tapered gold shimmer line tucked under the title */}
        <span aria-hidden className="pointer-events-none mt-2.5 block h-[2px] w-[68%] rounded-full" style={{ background: "linear-gradient(90deg, rgba(227,176,75,0.85), rgba(245,212,137,0.32) 45%, transparent 88%)" }} />
      </header>

      <div className="relative z-10 space-y-4">
        {/* HERO — Attendance (the daily register, homeroom teachers only):
            tall smoked glass with an emerald glow bottom-left and a faint
            purple sheen on the right. Hidden — never disabled — for teachers
            without a homeroom. */}
        {homeroom && (
        <motion.button
          onClick={() => nav.navigate("teacher-attendance")}
          aria-label="Attendance, daily register"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04, ...SPRING }}
          whileTap={{ scale: 0.98 }}
          className="block w-full text-left"
        >
          <SmokeCard
            glow={{ background: "radial-gradient(85% 70% at 16% 92%, rgba(16,185,129,0.26), transparent 62%), linear-gradient(270deg, rgba(139,92,246,0.13), transparent 42%)" }}
            className="flex min-h-[204px] flex-col p-5"
          >
            <ClipboardCheck aria-hidden className="pointer-events-none absolute -bottom-9 -right-7 h-44 w-44 opacity-[0.10]" strokeWidth={1.1} color="#ffffff" />
            <ClayTile tone="emerald"><ClipboardCheck className="h-7 w-7" strokeWidth={1.9} /></ClayTile>
            <div className="mt-auto flex items-end justify-between gap-3 pt-6">
              <span className="font-bricolage text-[26px] font-extrabold leading-none text-white">Attendance</span>
              <GlassPill tone="emerald"><Timer className="h-3.5 w-3.5" strokeWidth={2.2} />Takes 30s</GlassPill>
            </div>
          </SmokeCard>
        </motion.button>
        )}

        {/* ADD MARKS — champagne-gold metallic clay bar → quick mode */}
        <motion.button
          onClick={() => nav.navigate("teacher-results", { quick: 1 })}
          aria-label="Add marks"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, ...SPRING }}
          whileTap={{ scale: 0.98 }}
          className="relative block w-full overflow-hidden text-left"
          style={{
            borderRadius: 28,
            background: "linear-gradient(158deg, #f6d98d 0%, #e7b750 26%, #c9931f 58%, #96690e 100%)",
            boxShadow: "inset 0 1.5px 0 rgba(255,255,255,0.55), inset 0 -4px 8px rgba(107,66,4,0.5), 0 16px 30px -10px rgba(212,160,23,0.48), 0 3px 8px rgba(0,0,0,0.4)",
          }}
        >
          {/* glossy curved shine across the top */}
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[54%]" style={{ background: "radial-gradient(75% 100% at 50% -18%, rgba(255,255,255,0.45), rgba(255,255,255,0.07) 55%, transparent 70%)" }} />
          <div className="relative flex min-h-[92px] items-center gap-4 p-4">
            <ClayTile tone="gold"><PenSquare className="h-7 w-7" strokeWidth={1.9} /></ClayTile>
            <span className="flex-1 font-bricolage text-[19px] font-extrabold leading-tight text-white">Add Marks</span>
            <ChevronRight className="h-5 w-5 shrink-0 text-white/85" strokeWidth={2.25} />
          </div>
        </motion.button>

        {/* MY SECTION — homeroom matrix (omitted entirely for non-homeroom teachers) */}
        {homeroom && (
          <motion.button
            onClick={() => nav.navigate("teacher-section-results")}
            aria-label={`Section results, homeroom ${homeroom}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.13, ...SPRING }}
            whileTap={{ scale: 0.98 }}
            className="block w-full text-left"
          >
            <SmokeCard
              glow={{ background: "radial-gradient(70% 90% at 88% 100%, rgba(124,58,237,0.22), transparent 58%)" }}
              className="flex min-h-[84px] items-center gap-4 p-4"
            >
              <ClayTile tone="purple" size={52}><Grid3x3 className="h-6 w-6" strokeWidth={2} /></ClayTile>
              <span className="min-w-0 flex-1">
                <span className="block font-bricolage text-[16px] font-bold leading-tight text-white">Section Results</span>
                <span className="mt-0.5 block text-[10.5px] font-semibold text-white/55">Homeroom · every subject, one matrix</span>
              </span>
              <GlassPill tone="purple">{homeroom}</GlassPill>
            </SmokeCard>
          </motion.button>
        )}

        {/* bottom row — two equal squares */}
        <div className="grid grid-cols-2 gap-4">
          {/* families */}
          <motion.button
            onClick={() => nav.navigate("teacher-family")}
            aria-label="Families"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16, ...SPRING }}
            whileTap={{ scale: 0.98 }}
            className="block text-left"
          >
            <SmokeCard
              glow={{ background: "radial-gradient(90% 80% at 12% 96%, rgba(16,185,129,0.2), transparent 60%)" }}
              className="flex h-full min-h-[128px] flex-col p-4"
            >
              <ClayTile tone="emerald" size={46} radius={14}><Users className="h-[22px] w-[22px]" strokeWidth={2} /></ClayTile>
              <span className="mt-auto flex items-center justify-between pt-4">
                <span className="font-bricolage text-[15px] font-bold leading-tight text-white">Families</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-white/45" strokeWidth={2.2} />
              </span>
            </SmokeCard>
          </motion.button>

          {/* timetables — pearl-and-purple calendar with clock badge */}
          <motion.button
            onClick={() => nav.navigate("timetables")}
            aria-label="Timetables"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.19, ...SPRING }}
            whileTap={{ scale: 0.98 }}
            className="block text-left"
          >
            <SmokeCard
              glow={{ background: "radial-gradient(80% 75% at 14% 96%, rgba(214,178,106,0.18), transparent 58%), linear-gradient(270deg, rgba(139,92,246,0.12), transparent 45%)" }}
              className="flex h-full min-h-[128px] flex-col p-4"
            >
              <span className="font-bricolage text-[15px] font-bold leading-none text-white">Timetables</span>
              <span className="relative mx-auto my-auto block">
                <ClayTile tone="pearl" size={52}><CalendarDays className="h-6 w-6" strokeWidth={2} /></ClayTile>
                <span
                  aria-hidden
                  className="absolute -bottom-1.5 -right-1.5 grid h-[22px] w-[22px] place-items-center rounded-full"
                  style={{
                    background: "linear-gradient(135deg, #a78bfa, #6d28d9)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4), 0 4px 8px -2px rgba(0,0,0,0.6)",
                  }}
                >
                  <Clock className="h-3 w-3 text-white" strokeWidth={2.4} />
                </span>
              </span>
            </SmokeCard>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   MANAGE HUB — Run the School: mission control as three
   cluster islands. People (avatars + counts) · Academics
   (squircle tiles) · Operations (compact pills). An orbit ring
   sweeps behind the People cluster.
   ============================================================ */
export function ManageHub() {
  const nav = useNav();
  const reduce = useReducedMotion();

  /* the real student-body total — same cache entry as the Students screen's
     unfiltered query; on failure the count is simply omitted (never wrong) */
  const { data: studentsData } = useQuery<{ total: number }>({
    queryKey: ["admin-students", ""],
    queryFn: () => api<{ total: number }>("/api/admin/students"),
    staleTime: 60_000,
    retry: false,
  });

  const people: { key: Module; label: string; name: string; count?: number }[] = [
    { key: "admin-students", label: "Students", name: "Student Body", count: studentsData?.total },
    { key: "admin-teachers", label: "Teachers", name: "The Faculty" },
    { key: "admin-intake", label: "Admissions", name: "" },
  ];

  const academics: { key: Module; label: string; icon: NavIcon; tile?: boolean }[] = [
    { key: "admin-results", label: "Results", icon: PenSquare, tile: true },
    { key: "admin-term-progress", label: "Semester", icon: ChartSpline },
    { key: "admin-sections", label: "Classes", icon: Landmark },
    { key: "admin-timetable", label: "Timetable", icon: CalendarClock },
  ];

  const ops: { key: Module; label: string; icon: NavIcon }[] = [
    { key: "admin-analytics", label: "Pulse", icon: Activity },
    { key: "admin-promotion", label: "Year End", icon: Flag },
    { key: "admin-audit", label: "Audit", icon: ScrollText },
    { key: "director-codes", label: "Access Codes", icon: KeyRound },
  ];

  return (
    <div className="relative op-acc-violet px-4 pt-7 pb-9 max-w-xl mx-auto">
      <header className="px-2 pb-6 op-rise">
        <p className="op-rail-sub">Control room</p>
        <h1 className="font-bricolage text-[clamp(1.9rem,7.4vw,2.5rem)] font-extrabold leading-[1.02] mt-1 op-text-grad">
          Run the School
        </h1>
      </header>

      <div className="space-y-5">
        {/* ---- island: People (avatar-forward) ---- */}
        <motion.section
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, ...SPRING }}
          className="relative"
        >
          <motion.span
            aria-hidden
            className="op-orbit-ring pointer-events-none absolute -top-8 -right-8 h-40 w-40"
            animate={reduce ? undefined : { rotate: 360 }}
            transition={reduce ? undefined : { duration: 90, ease: "linear", repeat: Infinity }}
          />
          <div className="op-bevel op-acc-gold p-4">
            <p className="op-rail-sub">People</p>
            <div className="op-dash-h mt-2 w-16" />
            <div className="mt-2">
              {people.map((r, i) => (
                <button
                  key={r.key}
                  onClick={() => nav.navigate(r.key)}
                  aria-label={r.label}
                  className="op-press flex w-full items-center gap-4 rounded-2xl p-2.5 text-left"
                  style={{ minHeight: 62, borderBottom: i < people.length - 1 ? "1px solid var(--op-edge)" : undefined }}
                >
                  {r.key === "admin-intake" ? (
                    <span
                      className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full text-white"
                      style={{ background: "var(--acc)" }}
                    >
                      <UserPlus className="h-6 w-6" strokeWidth={1.9} />
                    </span>
                  ) : (
                    <InitialsAvatar name={r.name} color="var(--acc)" size={52} />
                  )}
                  <span className="flex-1 font-bricolage text-[16px] font-bold leading-tight">{r.label}</span>
                  {r.count !== undefined && (
                    <span className="op-num text-[26px] font-extrabold leading-none" style={{ color: "var(--acc-deep)" }}>
                      {r.count}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        </motion.section>

        {/* ---- island: Academics (tile-forward) ---- */}
        <motion.section
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, ...SPRING }}
          className="relative"
        >
          <div className="op-bevel op-acc-teal p-4">
            <p className="op-rail-sub">Academics</p>
            <div className="op-dash-h mt-2 w-16" />
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {academics.map((t, i) => (
                <motion.button
                  key={t.key}
                  onClick={() => nav.navigate(t.key)}
                  aria-label={t.label}
                  initial={{ opacity: 0, scale: 0.82 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.16 + 0.05 * i, ...SPRING }}
                  whileTap={{ scale: 0.94 }}
                  className={
                    t.tile
                      ? "op-tile gap-2"
                      : "op-card op-press flex min-h-[96px] flex-col items-center justify-center gap-2.5 p-3"
                  }
                  style={t.tile ? { minHeight: 96 } : undefined}
                >
                  {t.tile ? (
                    <>
                      <t.icon className="h-6 w-6" strokeWidth={1.9} />
                      <span className="text-[11.5px] font-bold tracking-wide">{t.label}</span>
                    </>
                  ) : (
                    <>
                      <span className="op-gem-sm"><t.icon className="h-[18px] w-[18px]" strokeWidth={2} /></span>
                      <span className="font-bricolage text-[11.5px] font-bold">{t.label}</span>
                    </>
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        </motion.section>

        {/* ---- island: Operations (icon-forward pills) ---- */}
        <motion.section
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.19, ...SPRING }}
          className="relative"
        >
          <div className="op-bevel op-acc-fuchsia p-4">
            <p className="op-rail-sub">Operations</p>
            <div className="op-dash-h mt-2 w-16" />
            <div className="mt-3 space-y-2">
              {ops.map((o) => (
                <button
                  key={o.key}
                  onClick={() => nav.navigate(o.key)}
                  aria-label={o.label}
                  className="op-card op-press flex w-full items-center gap-3 px-4 py-3 text-left"
                  style={{ borderRadius: 999, minHeight: 52 }}
                >
                  <span className="op-gem-sm"><o.icon className="h-[17px] w-[17px]" strokeWidth={2} /></span>
                  <span className="flex-1 font-bricolage text-[13.5px] font-bold leading-tight">{o.label}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}

/* ============================================================
   INBOX — the Chat tab: compact gradient rail + rose bell
   (unread from the shared bootstrap query), ChatScreen as the
   body, notifications as a slide-over bottom sheet.
   ============================================================ */
export function InboxScreen() {
  const params = useNav((s) => s.params);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: boot } = useQuery<{ unreadNotifications: number }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ unreadNotifications: number }>("/api/bootstrap"),
  });
  const unread = boot?.unreadNotifications ?? 0;

  const markAllRead = useMutation<{ success: boolean }, Error>({
    mutationFn: () => api<{ success: boolean }>("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) }),
    onMutate: () => {
      // read = gone: clear the queue and the badge instantly, persist after
      qc.setQueryData<NotifsData>(["notifications"], (old) =>
        old ? { notifications: [], unread: 0 } : old,
      );
      qc.setQueryData<{ unreadNotifications: number }>(["bootstrap"], (old) =>
        old ? { ...old, unreadNotifications: 0 } : old,
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["bootstrap"] });
      toast({ title: "All caught up", description: "Everything is marked read." });
    },
  });

  /* sheet-open state is derived, never set in an effect: the topbar bell
     arrives as { focus: "notifications" } — every navigate() mints a fresh
     params object, so a NEW params with focus opens the sheet, while
     `closedAt` remembers the exact params object the user dismissed (so a
     stale focus param doesn't re-open). The in-screen bell uses bellOpened. */
  const [bellOpened, setBellOpened] = useState(false);
  const [closedAt, setClosedAt] = useState<NavParams | null>(null);
  const focusNotifs = params?.focus === "notifications";
  const sheet = (focusNotifs && params !== closedAt) || bellOpened;

  function closeSheet() {
    setBellOpened(false);
    if (focusNotifs) setClosedAt(params);
  }

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  /* the sheet portals to <body>: the app shell's animated <main> keeps a
     transform (screen-enter fill) and therefore its own stacking context —
     any fixed sheet inside it would paint BELOW the fixed bottom dock
     (z-40), leaving the last alerts covered by the navigation buttons.
     Portaled to the body the backdrop (z-60) dims the whole screen —
     dock included — and the sheet (z-70) floats above everything. */
  const [portalHost] = useState(() => (typeof document === "undefined" ? null : document.body));

  return (
    <div className="relative op-acc-green">
      <div className="px-4 pt-6 pb-2 max-w-xl mx-auto">
        <header className="op-rise flex items-center justify-between gap-3 px-1 pb-2">
          <div className="min-w-0">
            <p className="op-rail-sub">Messages</p>
            <h1 className="font-bricolage text-[clamp(1.8rem,7vw,2.3rem)] font-extrabold leading-none mt-1 op-text-grad">
              Chat
            </h1>
          </div>
          <button
            onClick={() => setBellOpened(true)}
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            className="op-acc-rose relative shrink-0 rounded-2xl p-1.5 animate-micro active:scale-90"
          >
            <span className="op-gem-sm"><Bell className="h-[18px] w-[18px]" strokeWidth={2} /></span>
            {unread > 0 && <span className="op-dot">{unread > 9 ? "9+" : unread}</span>}
          </button>
        </header>
      </div>

      <ChatScreen embedded />

      {portalHost && createPortal(
        <AnimatePresence>
          {sheet && (
            <>
              <motion.div
                key="notif-backdrop"
                className="fixed inset-0 z-[60] bg-black/50"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={closeSheet}
                aria-hidden
              />
              <motion.div
                key="notif-sheet"
                role="dialog"
                aria-modal="true"
                aria-label="Notifications"
                className="fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-xl"
                initial={{ y: "104%" }}
                animate={{ y: 0 }}
                exit={{ y: "104%" }}
                transition={{ type: "spring", stiffness: 380, damping: 40 }}
              >
                <div className="op-sheet flex max-h-[72dvh] flex-col overflow-hidden">
                  {/* grab handle */}
                  <div
                    className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full"
                    style={{ background: "var(--op-edge)" }}
                    aria-hidden
                  />
                  {/* clean header — title + unread line, quiet actions */}
                  <div className="op-acc-coral flex items-center gap-3 px-5 pt-2 pb-3">
                    <span className="op-gem-sm shrink-0">
                      <Bell className="h-[16px] w-[16px]" strokeWidth={2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-bold leading-tight">Notifications</p>
                      <p className="mt-0.5 text-[11px]" style={{ color: "var(--muted-foreground)" }}>
                        {unread > 0 ? `${unread} unread · tap one to open it` : "All caught up"}
                      </p>
                    </div>
                    <button
                      onClick={() => markAllRead.mutate()}
                      disabled={unread === 0 || markAllRead.isPending}
                      aria-label="Mark all read"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full animate-micro active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
                      style={{ background: "var(--acc-soft)", color: "var(--acc-deep)" }}
                    >
                      <CheckCheck className="h-4 w-4" strokeWidth={2.1} />
                    </button>
                    <button
                      onClick={closeSheet}
                      aria-label="Close notifications"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full animate-micro active:scale-90"
                      style={{ background: "var(--acc-soft)", color: "var(--acc-deep)" }}
                    >
                      <X className="h-4 w-4" strokeWidth={2.25} />
                    </button>
                  </div>
                  <div className="h-px shrink-0" style={{ background: "var(--op-edge)" }} aria-hidden />
                  {/* feed — bottom padding keeps the last alert clear of the
                      iOS home indicator even when the sheet is fully open */}
                  <div className="scroll-slim flex-1 overflow-y-auto overscroll-contain">
                    <div className="op-acc-coral px-4 pt-3 pb-[calc(18px+env(safe-area-inset-bottom))]">
                      <NotificationsSheetBody />
                    </div>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        portalHost
      )}
    </div>
  );
}

/* ============================================================
   ME HUB — the passport: crest watermark + gold hairline edge,
   hairline destination rows and the coral sign-out.
   ============================================================ */
export function MeHub({ user, onLogout }: { user: SessionUser; onLogout: () => void }) {
  const nav = useNav();
  const reduce = useReducedMotion();
  const isStudent = user.role === "STUDENT";
  const detail = user.student
    ? `Grade ${user.student.gradeId}${user.student.sectionId.slice(-1)} · Roll ${String(user.student.rollNumber).padStart(2, "0")}`
    : user.guardian
      ? `Guardian · ${user.guardian.children.length} ${user.guardian.children.length === 1 ? "child" : "children"}`
      : user.role.replace("_", " ");
  const roleWord = user.role.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

  const rows: { key: Module; label: string; icon: NavIcon; acc: Acc }[] = isStudent
    ? [
        { key: "attendance", label: "Attendance", icon: CalendarCheck, acc: "green" },
        { key: "progress", label: "Progress", icon: ChartSpline, acc: "violet" },
        { key: "requests", label: "Requests", icon: FileQuestion, acc: "coral" },
        { key: "settings", label: "Settings", icon: Settings, acc: "teal" },
      ]
    : [{ key: "settings", label: "Settings", icon: Settings, acc: "teal" }];

  return (
    <div className="relative op-acc-gold px-4 pt-7 pb-8 max-w-xl mx-auto">
      <header className="px-2 pb-5 op-rise">
        <p className="op-rail-sub">Personal</p>
        <h1 className="font-bricolage text-[clamp(1.8rem,7vw,2.3rem)] font-extrabold mt-1 op-text-grad">Me</h1>
      </header>

      {/* the passport */}
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.05, ...SPRING }}
        whileHover={reduce ? undefined : { scale: 1.015, transition: SPRING }}
        className="op-card op-passport-edge relative"
      >
        <div aria-hidden className="guilloche pointer-events-none absolute inset-0 rounded-[1.5rem] opacity-80" />
        <div aria-hidden className="crest-watermark pointer-events-none absolute inset-0 rounded-[1.5rem]" />
        <div className="relative p-5">
          <div className="flex items-center justify-between gap-3 pb-4">
            <p className="text-[9.5px] font-bold tracking-[0.3em] uppercase text-muted-foreground">School Passport</p>
            <p className="op-num text-[10px] font-bold tracking-[0.22em]" style={{ color: "var(--acc-deep)" }}>EST. 1991</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <InitialsAvatar name={user.displayName} color={user.avatarColor} size={70} rounded="xl" className="ring-2 ring-white" />
              <span
                className="absolute -bottom-1.5 -right-1.5 grid h-7 w-7 place-items-center rounded-full bg-card"
                style={{ border: "1px solid var(--op-edge)" }}
              >
                <CrestMark size={14} />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bricolage text-[19px] font-extrabold leading-tight truncate">{user.displayName}</p>
              <p className="op-num mt-1 text-[11px] font-semibold tracking-[0.06em] truncate" style={{ color: "var(--acc-deep)" }}>
                {detail}
              </p>
              <p className="mt-0.5 text-[11px] truncate text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-4">
            <span className="op-chip">{roleWord}</span>
            <span className="op-chip">CSSS</span>
          </div>
          <div className="op-divider mt-4" />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-[9px] font-bold tracking-[0.26em] uppercase text-muted-foreground">Hawassa · Sidama · Ethiopia</p>
            <span className="op-dash-h w-10" aria-hidden />
          </div>
        </div>
      </motion.div>

      {/* destination rows — hairline list */}
      <div className="op-card mt-5 overflow-hidden">
        {rows.map((r, i) => (
          <motion.button
            key={r.key}
            onClick={() => nav.navigate(r.key)}
            aria-label={r.label}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.08 * i + 0.12, ...SPRING }}
            whileTap={{ scale: 0.99 }}
            className="op-press-flat flex w-full items-center gap-3.5 px-4 py-3.5 text-left"
            style={{ minHeight: 58, borderBottom: i < rows.length - 1 ? "1px solid var(--op-edge)" : undefined }}
          >
            <span className={cn("op-gem-sm", "op-acc-" + r.acc)}>
              <r.icon className="h-[17px] w-[17px]" strokeWidth={2} />
            </span>
            <span className="flex-1 font-bricolage text-[14px] font-bold leading-tight">{r.label}</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </motion.button>
        ))}
      </div>

      {/* sign out */}
      <button onClick={onLogout} className="op-acc-coral op-btn op-btn-soft mt-5 w-full">
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </div>
  );
}
