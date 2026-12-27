"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Bell, BookOpen, CalendarClock, CalendarCheck, ChartSpline, ChevronRight,
  FileQuestion, Landmark, LogOut, Newspaper, Settings, Trophy, X,
  Megaphone, type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNav, api, type Module, type NavParams } from "@/lib/store";
import { InitialsAvatar, CrestMark } from "@/components/school/atoms";
import { StudentChat } from "@/components/screens/student-chat";
import { StudentNotifications } from "@/components/screens/student-notifications";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  Scaffold, ScreenHead, Gem, Plate, Pin, Rail, Press, ChipIn,
  type Tone,
} from "@/components/student/kit";

/* ══════════════════════════════════════════════════════════════
   STUDENT HUBS — the three tab worlds beyond Home, composed as
   sculptural constellations rather than menus:
   · StudentSchoolHub — "Around Campus": staggered destination
     objects of mixed geometry floating down the page
   · StudentInbox     — the conversation rail + notification sheet
   · StudentMeHub     — the navy ID monolith + destination stairs
   ══════════════════════════════════════════════════════════════ */

const SPRING = { type: "spring", stiffness: 360, damping: 30 } as const;

/* ================================================================
   THE SCHOOL TAB — Around Campus.
   Destinations as physical objects on a staggered descent:
   a wide flag plate (News) with a small pebble (Notices) riding
   its shoulder, an arched timetable with day sockets, a subjects
   ledger row, a stacked gallery deck, and the gold Top-50 ribbon.
   ================================================================ */
export function StudentSchoolHub() {
  const nav = useNav();
  const reduce = useReducedMotion();
  const todayIdx = (new Date().getDay() + 6) % 7;

  return (
    <Scaffold accent="teal" className="pb-10">
      <ScreenHead overline="School life" title="Around Campus" tone="teal" />

      {/* ── 1 · NEWS — the wide flag plate, riding left ── */}
      <Press
        onClick={() => nav.navigate("feed")}
        aria-label="News and events"
        className="sc-in sc-in-2 sc-acc-gold block w-[76%]"
      >
        <Plate shape="flag" className="relative min-h-[112px] p-4 pr-5">
          <div className="flex items-center gap-3.5">
            <Gem icon={Newspaper} size="lg" on style={{ ["--sc-acc" as string]: "var(--sc-gold)" }} />
            <div className="min-w-0">
              <p className="sc-display text-[17px] leading-none text-[color:var(--sc-ink)]">News</p>
              <p className="mt-1 text-[10px] font-semibold text-[color:var(--sc-ink-soft)]">Stories &amp; events</p>
            </div>
          </div>
          <ChevronRight className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--sc-gold)]" strokeWidth={2.4} />
        </Plate>
      </Press>

      {/* ── 2 · NOTICES — the pebble riding News's shoulder ── */}
      <Press
        onClick={() => nav.navigate("announcements")}
        aria-label="Notices and announcements"
        className="sc-in sc-in-3 sc-acc-magenta -mt-6 ml-auto block w-[42%]"
        style={{ position: "relative", zIndex: 2 }}
      >
        <Plate shape="eye" className="flex min-h-[86px] items-center gap-3 p-3.5">
          <Gem icon={Megaphone} size="sm" style={{ color: "var(--sc-magenta)" }} />
          <div className="min-w-0">
            <p className="sc-display text-[13.5px] leading-none text-[color:var(--sc-ink)]">Notices</p>
            <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.12em] text-[color:var(--sc-ink-faint)]">Pinned</p>
          </div>
        </Plate>
      </Press>

      {/* ── 3 · TIMETABLE — the arch with day sockets, riding right ── */}
      <Press
        onClick={() => nav.navigate("timetable")}
        aria-label="Your timetable"
        className="sc-in sc-in-4 sc-acc-teal mt-4 block w-[68%]"
      >
        <Plate shape="arc-t" className="min-h-[128px] p-4 pt-5">
          <div className="flex items-start justify-between">
            <Gem icon={CalendarClock} size="lg" style={{ color: "var(--sc-teal)" }} />
            <ChipIn className="text-[color:var(--sc-ink-faint)]">This week</ChipIn>
          </div>
          <div className="mt-auto pt-4">
            <p className="sc-display text-[16px] leading-none text-[color:var(--sc-ink)]">Timetable</p>
            <div className="mt-2.5 flex items-center gap-1.5" aria-hidden>
              {["M", "T", "W", "T", "F"].map((d, i) => (
                <span
                  key={i}
                  className="sc-emboss h-2.5 w-2.5"
                  style={{
                    borderRadius: 3,
                    background: i === todayIdx ? "var(--sc-teal)" : "var(--sc-well-deep)",
                  }}
                />
              ))}
            </div>
          </div>
        </Plate>
      </Press>

      {/* ── 4 · SUBJECTS — the ledger row, wide, riding left ── */}
      <Press
        onClick={() => nav.navigate("subjects")}
        aria-label="Your subjects"
        className="sc-in sc-in-5 sc-acc-violet mt-4 block w-[86%]"
      >
        <Plate shape="s2" className="flex min-h-[78px] items-center gap-3.5 p-4">
          <Gem icon={BookOpen} size="md" style={{ color: "var(--sc-violet)" }} />
          <p className="sc-display flex-1 text-[16px] leading-none text-[color:var(--sc-ink)]">Subjects</p>
          <span className="sc-well sc-capsule grid h-8 w-11 place-items-center">
            <span className="sc-engrave text-[15px]">8</span>
          </span>
        </Plate>
      </Press>

      {/* ── 5 · GALLERY — the stacked photo deck, riding right ── */}
      <Press
        onClick={() => nav.navigate("gallery")}
        aria-label="Gallery"
        className="sc-in sc-in-6 sc-acc-magenta mt-5 ml-auto block w-[88%]"
      >
        <div className="sc-drop-2 relative h-[150px]" style={{ borderRadius: 22 }}>
          <img src="/school/gallery-31.jpg" alt="" draggable={false} className="sc-cut-both absolute inset-0 h-full w-full object-cover" style={{ transform: "rotate(-4.5deg) translate(-8px, 5px) scale(1.02)", borderRadius: 20 }} />
          <img src="/school/gallery-12.jpg" alt="" draggable={false} className="sc-cut-both absolute inset-0 h-full w-full object-cover" style={{ transform: "rotate(3.5deg) translate(7px, 7px) scale(1.02)", borderRadius: 20 }} />
          <img src="/school/gallery-20.jpg" alt="" draggable={false} className="sc-cut-both absolute inset-0 h-full w-full object-cover" style={{ borderRadius: 20 }} />
          <div
            aria-hidden
            className="sc-cut-both absolute inset-x-0 bottom-0 flex items-end justify-between p-3.5 pt-10"
            style={{ borderRadius: 20, background: "linear-gradient(180deg, transparent, rgba(14,12,20,.72))" }}
          >
            <p className="sc-display text-[16px] leading-none text-[#f6efdd]">Gallery</p>
            <span className="sc-capsule sc-emboss px-2.5 py-1 text-[10px] font-extrabold text-[#2c2410]" style={{ background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold-2))" }}>
              57 photos
            </span>
          </div>
        </div>
      </Press>

      {/* ── 6 · TOP 50 — the gold ribbon with the cut tail, full bleed ── */}
      <Press
        onClick={() => nav.navigate("top50")}
        aria-label="Top 50 students"
        className="sc-in sc-in-7 mt-5 block w-full"
      >
        <div className="sc-drop-2">
          <div
            className="sc-cut-bl flex min-h-[64px] items-center gap-3.5 px-4"
            style={{
              borderRadius: 22,
              background: "linear-gradient(180deg, var(--sc-gold-3) 0%, var(--sc-gold-2) 42%, var(--sc-gold) 100%)",
              boxShadow: "inset 0 1px 1px rgba(255,255,255,.75), inset 0 -1px 0 rgba(106,77,18,.4)",
            }}
          >
            <Gem icon={Trophy} size="md" style={{ background: "rgba(255,255,255,.22)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), inset 0 0 0 1px rgba(255,255,255,.35)", color: "#fff" }} stroke={2} />
            <div className="min-w-0 flex-1">
              <p className="sc-display text-[16px] leading-none text-[#332406] dark:text-[#332406]">Top 50</p>
              <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#6a4d12]">The honour board</p>
            </div>
            <ChevronRight className="h-4 w-4 text-[#6a4d12]" strokeWidth={2.6} />
          </div>
        </div>
      </Press>
    </Scaffold>
  );
}

/* ================================================================
   THE CHAT TAB — StudentInbox.
   The conversation rail lives in StudentChat; this shell adds
   the masthead with the notification bell key and the sculpted
   notification sheet (same focus-param behavior as before).
   ================================================================ */
export function StudentInbox() {
  const params = useNav((s) => s.params);

  const { data: boot } = useQuery<{ unreadNotifications: number }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ unreadNotifications: number }>("/api/bootstrap"),
  });
  const unread = boot?.unreadNotifications ?? 0;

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

  return (
    <div className="sc-acc-blue relative">
      <div className="mx-auto w-full max-w-[440px] px-4 pb-2 pt-3">
        <div className="mb-3 flex items-center justify-between gap-3 pt-1">
          <div className="min-w-0">
            <p className="sc-label" style={{ color: "var(--sc-blue-ink)" }}>Messages</p>
            <h1 className="sc-display mt-1.5 text-[clamp(1.6rem,6.4vw,1.95rem)] leading-none text-[color:var(--sc-ink)]">Conversations</h1>
          </div>
          <button
            onClick={() => setBellOpened(true)}
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            className="sc-key sc-key-gold sc-focus relative grid h-11 w-11 shrink-0 place-items-center"
            style={{ borderRadius: 15 }}
          >
            <Bell className="h-[19px] w-[19px]" strokeWidth={2.1} />
            <Pin count={unread} className="absolute -right-1.5 -top-1.5" />
          </button>
        </div>
      </div>

      <StudentChat embedded />

      <AnimatePresence>
        {sheet && (
          <>
            <motion.div
              key="notif-backdrop"
              className="fixed inset-0 z-[60] bg-black/45"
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
              className="fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-[440px] px-4"
              style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
              initial={{ y: "104%" }}
              animate={{ y: 0 }}
              exit={{ y: "104%" }}
              transition={{ type: "spring", stiffness: 380, damping: 40 }}
            >
              <div className="sc-plate sc-s1 flex max-h-[72dvh] flex-col overflow-hidden p-3">
                <div className="mb-2 flex items-center justify-between px-2 pt-1">
                  <div className="flex items-center gap-2.5">
                    <span className="sc-rule" style={{ width: 16, height: 12 }} aria-hidden />
                    <p className="sc-display text-[15px] text-[color:var(--sc-ink)]">Notifications</p>
                  </div>
                  <button
                    onClick={closeSheet}
                    aria-label="Close notifications"
                    className="sc-chip sc-focus grid h-9 w-9 place-items-center"
                  >
                    <X className="h-4 w-4 text-[color:var(--sc-ink-soft)]" strokeWidth={2.4} />
                  </button>
                </div>
                <div className="sc-scroll flex-1 overflow-y-auto overscroll-contain">
                  <StudentNotifications />
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ================================================================
   THE ME TAB — StudentMeHub.
   The navy ID monolith: engraved identity, gold hardware, the
   crest watermark, chips stamped into the dark surface. Below,
   the destination stairs — each row a small plate offset from
   the last — closing with the coral sign-out key.
   ================================================================ */
export function StudentMeHub({ user, onLogout }: { user: SessionUser; onLogout: () => void }) {
  const nav = useNav();
  const reduce = useReducedMotion();
  const detail = user.student
    ? `Grade ${user.student.gradeId}${user.student.sectionId.slice(-1)} · Roll ${String(user.student.rollNumber).padStart(2, "0")}`
    : "Student";
  const rows: { key: Module; label: string; hint: string; icon: LucideIcon; tone: Tone }[] = [
    { key: "attendance", label: "Attendance", hint: "Your register", icon: CalendarCheck, tone: "green" },
    { key: "progress", label: "My Progress", hint: "Results & average", icon: ChartSpline, tone: "violet" },
    { key: "report-card", label: "Report Card", hint: "The term sheet", icon: Landmark, tone: "gold" },
    { key: "requests", label: "Requests", hint: "Ask the school", icon: FileQuestion, tone: "coral" },
    { key: "settings", label: "Settings", hint: "Preferences", icon: Settings, tone: "teal" },
  ];

  return (
    <Scaffold accent="violet" className="pb-10">
      <ScreenHead overline="Personal" title="Me" tone="violet" />

      {/* ── the ID monolith ── */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 22, rotate: -1.2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ delay: 0.05, ...SPRING }}
        whileTap={reduce ? undefined : { scale: 0.985 }}
        className="sc-in sc-in-2 relative"
      >
        <Plate shape="s5" night className="relative overflow-hidden p-5">
          {/* crest watermark + guilloché arc on the dark surface */}
          <CrestMark size={150} className="pointer-events-none absolute -right-8 -top-10 opacity-[0.08] contrast-[1.4] brightness-[3]" />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -right-10 h-52 w-52 rounded-full"
            style={{ background: "conic-gradient(from 200deg, transparent 0deg, var(--sc-gold-2) 40deg, transparent 80deg, transparent 200deg, var(--sc-gold) 240deg, transparent 290deg)", opacity: 0.12, filter: "blur(0.5px)" }}
          />
          <div className="relative">
            <div className="flex items-center justify-between pb-4">
              <p className="sc-label text-[color:var(--sc-night-soft)]">Student ID</p>
              <p className="sc-data text-[9.5px] font-bold tracking-[0.22em] text-[color:var(--sc-gold-2)]">EST. 1991</p>
            </div>
            <div className="flex items-center gap-4">
              {/* the identity token — gold hardware frame */}
              <div className="relative shrink-0">
                <span
                  aria-hidden
                  className="absolute -inset-[5px]"
                  style={{
                    borderRadius: 18,
                    background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold))",
                    boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 3px 8px -2px rgba(0,0,0,.6)",
                  }}
                />
                <InitialsAvatar name={user.displayName} color={user.avatarColor} size={64} rounded="xl" className="relative ring-0" />
                <span
                  className="sc-capsule absolute -bottom-1.5 -right-1.5 grid h-6 w-6 place-items-center"
                  style={{ background: "linear-gradient(180deg, var(--sc-night-2), var(--sc-night))", boxShadow: "inset 0 1px 0 rgba(255,255,255,.15), 0 2px 5px rgba(0,0,0,.5)" }}
                >
                  <CrestMark size={12} className="brightness-[2.2] contrast-[1.2]" />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="sc-display truncate text-[19px] leading-tight text-[color:var(--sc-night-ink)]">{user.displayName}</p>
                <p className="sc-data mt-1.5 truncate text-[10.5px] font-semibold tracking-[0.08em] text-[color:var(--sc-gold-2)]">{detail}</p>
                <p className="mt-1 truncate text-[10.5px] text-[color:var(--sc-night-soft)]">{user.email}</p>
              </div>
            </div>
            {/* stamped chips */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {["CSSS", "STUDENT", "2026/27"].map((c) => (
                <span
                  key={c}
                  className="sc-capsule px-2.5 py-1 text-[8.5px] font-extrabold tracking-[0.16em] text-[color:var(--sc-night-soft)]"
                  style={{ background: "rgba(255,255,255,.05)", boxShadow: "inset 0 1px 1px rgba(0,0,0,.5), inset 0 -1px 0 rgba(255,255,255,.08)" }}
                >
                  {c}
                </span>
              ))}
            </div>
            <div className="mt-4 h-px w-full" style={{ background: "var(--sc-night-line)" }} />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[8px] font-bold tracking-[0.26em] text-[color:var(--sc-night-soft)]">HAWASSA · SIDAMA · ETHIOPIA</p>
              <span className="sc-rule" style={{ width: 14, height: 3 }} aria-hidden />
            </div>
          </div>
        </Plate>
      </motion.div>

      {/* ── the destination stairs — each plate offset from the last ── */}
      <Rail title="Your desk" className="mt-6" />
      <div className="space-y-2.5">
        {rows.map((r, i) => (
          <motion.button
            key={r.key}
            onClick={() => nav.navigate(r.key)}
            aria-label={`${r.label} — ${r.hint}`}
            initial={reduce ? false : { opacity: 0, x: i % 2 === 0 ? -16 : 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.05, ...SPRING }}
            whileTap={reduce ? undefined : { scale: 0.98 }}
            className={cn("sc-focus block w-full", `sc-acc-${r.tone}`)}
            style={{ marginLeft: i % 2 === 0 ? 0 : 14, width: i % 2 === 0 ? "100%" : "calc(100% - 14px)" }}
          >
            <Plate shape={i % 2 === 0 ? "s1" : "s3"} elev="sm" className="flex min-h-[60px] items-center gap-3.5 p-3">
              <Gem icon={r.icon} size="sm" style={{ color: "var(--sc-acc-ink)" }} />
              <span className="min-w-0 flex-1">
                <span className="sc-display block text-[14.5px] leading-none text-[color:var(--sc-ink)]">{r.label}</span>
                <span className="mt-1 block text-[9.5px] font-semibold text-[color:var(--sc-ink-faint)]">{r.hint}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--sc-acc)]" strokeWidth={2.4} />
            </Plate>
          </motion.button>
        ))}
      </div>

      {/* ── sign out — the coral key ── */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, ...SPRING }}
        className="sc-in sc-in-7 mt-6"
      >
        <button
          onClick={onLogout}
          className="sc-focus block w-full"
          style={{ filter: "drop-shadow(0 2px 4px rgba(120,20,30,.2))" }}
        >
          <span
            className="sc-cut-tr flex min-h-[52px] items-center justify-center gap-2.5"
            style={{
              borderRadius: 18,
              color: "#fff",
              background: "linear-gradient(180deg, #ff9a94 0%, var(--sc-coral) 55%, var(--sc-coral-ink) 100%)",
              boxShadow: "inset 0 1px 1px rgba(255,255,255,.6), inset 0 -1px 0 rgba(120,20,30,.4)",
              textShadow: "0 1px 1px rgba(120,20,30,.35)",
            }}
          >
            <LogOut className="h-4 w-4" strokeWidth={2.2} />
            <span className="sc-display text-[14px]">Sign out</span>
          </span>
        </button>
      </motion.div>
    </Scaffold>
  );
}
