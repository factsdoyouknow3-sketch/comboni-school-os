"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Smartphone } from "lucide-react";
import { CrestMark } from "@/components/school/atoms";

/* ============================================================
   PHONE NUDGE — "Please open it on your phone".

   Behaviour (exactly as specified):
   • Detects the device the visitor is actually using.
   • On a PHONE the nudge NEVER appears at all.
   • On anything else (laptop, tablet, smart TV, …):
       – 20 seconds after the app is opened, no matter which
         screen they are on, a clean blocking pop-up appears:
         "Please open it on your phone" with an OK button.
       – They MUST click OK to continue (no outside click,
         no Escape — the dialog is truly modal).
       – They can keep using the laptop; 2 minutes after that
         OK the same pop-up appears exactly once more.
       – Two pop-ups total per app session, then silence.
   • A page reload mid-session never re-nags: the count lives
     in sessionStorage and reloads only resume the schedule.
   ============================================================ */

const STORAGE_KEY = "comboni-phone-nudge-count";
const FIRST_DELAY_MS = 20_000; // 20 s after the app opens
const SECOND_DELAY_MS = 120_000; // 2 min after the first OK

/* ---------- device detection ----------
   A PHONE is a pocket device. Laptops and tablets are NOT
   phones — they do get the nudge (by design).
   1. UA-CH (Chromium family): userAgentData.mobile === true is a
      definitive pocket-device verdict. (mobile === false is NOT
      trusted as the final word — emulators and odd Chromiums can
      report false while the UA is a phone, so a "false" falls
      through to the classic checks below.)
   2. Classic mobile-UA patterns. iPad ("iPad" / desktop-clamped)
      and Android-without-Mobile deliberately do NOT match — a
      tablet is not a phone.
   3. Last-resort physical probe: a coarse pointer (finger, not
      mouse) on a screen whose short side is phone-sized. A
      touch laptop has a big panel, so it stays a laptop. */
function detectPhone(): boolean {
  if (typeof navigator === "undefined") return false;
  const uaData = (navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  }).userAgentData;
  if (uaData?.mobile === true) return true;
  const ua = navigator.userAgent;
  if (/iPhone|iPod|(?:Android.*Mobile)|Windows Phone|BlackBerry|Opera Mini|IEMobile|webOS| HTC /i.test(ua)) {
    return true;
  }
  try {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const shortSide = Math.min(window.screen.width, window.screen.height);
    return coarse && shortSide <= 500;
  } catch {
    return false;
  }
}

/* ---------- the dialog ---------- */
function NudgeDialog({ onOk }: { onOk: () => void }) {
  const okRef = useRef<HTMLButtonElement>(null);

  /* focus lands on OK immediately; Escape is ignored — the user
     must acknowledge the message to continue. */
  useEffect(() => {
    const t = setTimeout(() => okRef.current?.focus(), 60);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-5"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="phone-nudge-title"
      aria-describedby="phone-nudge-body"
    >
      {/* veil — clicks never dismiss (must press OK); theme-tuned scrim
          keeps the blurred app visible for depth instead of a void */}
      <div
        aria-hidden="true"
        className="pn-veil absolute inset-0 backdrop-blur-[6px]"
      />

      {/* card */}
      <motion.div
        initial={{ opacity: 0, y: 26, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        transition={{ type: "spring", mass: 1, stiffness: 320, damping: 26 }}
        className="pn-card relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[26px] px-7 pb-7 pt-8 text-center"
      >
        {/* crest + halo (theme-tuned so the glow reads on ivory too) */}
        <div className="relative mx-auto mb-5 grid h-[74px] w-[74px] place-items-center">
          <span aria-hidden="true" className="pn-halo absolute inset-0 rounded-full" />
          <CrestMark size={58} className="pn-crest relative" />
        </div>

        <p className="mb-1 font-data text-[10px] font-semibold tracking-[0.26em] uppercase text-muted-foreground">
          Comboni School OS
        </p>
        <h2
          id="phone-nudge-title"
          className="font-bricolage text-[22px] font-extrabold leading-tight text-foreground"
        >
          Please open it on your phone
        </h2>
        <p
          id="phone-nudge-body"
          className="pn-body mx-auto mt-3 max-w-[292px] text-[13.5px] leading-relaxed text-foreground/85"
        >
          The School OS lives in your pocket — marks, messages and
          timetables are best on the small screen. You can continue
          here for now.
        </p>

        {/* phone silhouette hint */}
        <div className="mt-4 flex items-center justify-center gap-2 text-foreground/70" aria-hidden="true">
          <Smartphone className="h-4 w-4" strokeWidth={2.2} />
          <span className="pn-hint font-data text-[10px] font-semibold tracking-[0.14em] uppercase">Designed for the small screen</span>
        </div>

        {/* OK — the only way out */}
        <button
          ref={okRef}
          type="button"
          onClick={onOk}
          className="pn-ok relative mt-6 flex h-12 w-[86%] mx-auto items-center justify-center rounded-full text-[15px] font-bold tracking-[0.08em] text-white active:scale-[0.97] transition-transform"
        >
          OK
        </button>
      </motion.div>
    </div>
  );
}

/* ---------- the gate ---------- */
export function PhoneNudge() {
  const [open, setOpen] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const schedule = useCallback((ms: number) => {
    const t = setTimeout(() => setOpen(true), ms);
    timers.current.push(t);
  }, []);

  useEffect(() => {
    /* phones never see the nudge — nothing even schedules */
    if (detectPhone()) return;

    let count = 0;
    try {
      count = Math.min(2, Math.max(0, Number(sessionStorage.getItem(STORAGE_KEY)) || 0));
    } catch {
      /* storage blocked — behave like a fresh session */
    }
    if (count >= 2) return; // both nudges already served this session

    /* first visit → 20 s; a reload after the first OK → the
       remaining nudge lands 2 min into the resumed session */
    schedule(count === 0 ? FIRST_DELAY_MS : SECOND_DELAY_MS);

    return clearTimers;
  }, [schedule, clearTimers]);

  const onOk = useCallback(() => {
    setOpen(false);
    let count = 0;
    try {
      count = Math.min(2, Math.max(0, Number(sessionStorage.getItem(STORAGE_KEY)) || 0));
      sessionStorage.setItem(STORAGE_KEY, String(count + 1));
    } catch {
      /* storage blocked — still honour the in-memory schedule */
    }
    if (count + 1 < 2) schedule(SECOND_DELAY_MS); // second nudge, 2 min later
  }, [schedule]);

  return (
    <AnimatePresence>
      {open && <NudgeDialog key="nudge" onOk={onOk} />}
    </AnimatePresence>
  );
}
