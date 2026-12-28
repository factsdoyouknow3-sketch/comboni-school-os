"use client";

/* ============================================================
   DOWNLOAD GATE — the very first screen of Comboni OS.
   LUXURY ART DECO EDITION · midnight navy + champagne gold.

   A full-bleed dark canvas, mobile-first, nothing clipped:
     base     — deep midnight-navy radial (#0E1B33 heart →
                #050914 edges)
     texture  — dark marble veining (turbulence-displaced
                threads) + fine film-grain noise (kills banding)
     sparkle  — gold dust motes twinkling across the whole
                canvas (denser toward the edges, clear air
                around the focal stack) plus a handful of
                four-point star flares — an attractive level,
                not a snowstorm
     focus    — no linework, no frame: a clean open navy
                field (marble + grain + sparkles only), so
                the crest, wordmark and CTA carry the screen

   Focal stack (crest raised, button beneath the wordmark):
     crest    — the real Comboni school crest (transparent
                PNG, /school/logo.png) floating softly above
                the wordmark — modest in size, breathing
                champagne halo behind it, gentle perpetual
                float
     title    — "Comboni OS" in Fraunces serif with a metallic
                champagne gradient (cream → gold → bronze) and
                a crisp dark drop shadow
     CTA      — DOWNLOAD APP: compact glossy dark-navy pill,
                top specular sheen, double champagne-gold border,
                warm gold outer glow, bare gold tray icon on
                the left (no badge circle), off-white sans
                label — placed directly beneath the wordmark

   Behaviour is unchanged from the previous gate:
     • Chrome/Edge (native prompt armed) → the browser install
       dialog starts the download
     • iOS Safari / no prompt → the instruction sheet opens
     • a real install → gold DOWNLOADED morph, then it hands
       over to the onboarding automatically
     • installed visitors never see this screen at all
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Download, Loader2 } from "lucide-react";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { InstallHelpSheet } from "./install-help-sheet";

const SPRING = { type: "spring" as const, mass: 1, stiffness: 300, damping: 24 };

/* ---------- champagne & navy design language ---------- */

const NAVY_CANVAS =
  "radial-gradient(125% 92% at 50% 42%, #0E1B33 0%, #0A1426 46%, #050914 100%)";

/* metallic champagne text ramp: cream highlight → warm gold → bronze */
const CHAMPAGNE_TEXT =
  "linear-gradient(180deg, #FDF6DF 0%, #F0DCA4 30%, #D9B96A 55%, #A8842F 78%, #7C5F1F 100%)";

/* glossy dark-navy pill for the CTA */
const NAVY_BUTTON_BG =
  "linear-gradient(180deg, #1A2C49 0%, #0F1E38 48%, #0A1526 100%)";

/* film grain — tiled feTurbulence noise, blended over the canvas */
const GRAIN_URL =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")";

/* ---------- gold dust sparkles — canvas-wide, edges dense, focal air clear ---------- */

const SPARKS: { x: string; y: string; s: number; d: number; p: number }[] = [
  /* upper band */
  { x: "8%", y: "7%", s: 2.5, d: 0.0, p: 2.6 },
  { x: "22%", y: "13%", s: 2, d: 1.9, p: 3.2 },
  { x: "37%", y: "5%", s: 2, d: 0.8, p: 2.8 },
  { x: "54%", y: "11%", s: 2.5, d: 2.6, p: 3.4 },
  { x: "68%", y: "4%", s: 2, d: 1.2, p: 2.5 },
  { x: "83%", y: "8%", s: 3, d: 0.5, p: 3.0 },
  { x: "94%", y: "13%", s: 2, d: 2.2, p: 2.7 },
  { x: "14%", y: "22%", s: 2, d: 3.1, p: 2.9 },
  { x: "78%", y: "20%", s: 2.5, d: 1.5, p: 3.3 },
  { x: "91%", y: "17%", s: 2, d: 0.3, p: 2.4 },
  /* flanks of the crest — far enough to keep the focal air clean */
  { x: "13%", y: "33%", s: 2, d: 1.1, p: 3.1 },
  { x: "87%", y: "30%", s: 2, d: 2.0, p: 2.8 },
  /* side rails */
  { x: "5%", y: "46%", s: 2.5, d: 0.6, p: 3.0 },
  { x: "94%", y: "49%", s: 2, d: 2.9, p: 2.6 },
  { x: "9%", y: "60%", s: 2, d: 1.7, p: 3.2 },
  { x: "90%", y: "63%", s: 2.5, d: 0.9, p: 2.9 },
  /* lower band */
  { x: "12%", y: "78%", s: 3, d: 1.3, p: 2.7 },
  { x: "26%", y: "85%", s: 2, d: 0.2, p: 3.1 },
  { x: "41%", y: "80%", s: 2, d: 2.4, p: 2.5 },
  { x: "58%", y: "89%", s: 2.5, d: 1.0, p: 3.3 },
  { x: "73%", y: "83%", s: 2, d: 3.5, p: 2.8 },
  { x: "87%", y: "91%", s: 3, d: 0.7, p: 3.0 },
  { x: "95%", y: "76%", s: 2, d: 2.1, p: 2.6 },
  { x: "19%", y: "93%", s: 2, d: 1.6, p: 3.4 },
  { x: "67%", y: "95%", s: 2, d: 0.4, p: 2.9 },
  /* bottom-balance fillers */
  { x: "50%", y: "93%", s: 2, d: 2.7, p: 3.0 },
  { x: "80%", y: "97%", s: 2.5, d: 1.4, p: 2.8 },
  { x: "93%", y: "86%", s: 2, d: 0.3, p: 3.3 },
  { x: "34%", y: "96%", s: 2, d: 3.0, p: 2.6 },
];

/* ---------- four-point star flares — a select few, placed away from the copy ---------- */

const STARS: { x: string; y: string; s: number; d: number; p: number }[] = [
  { x: "17%", y: "11%", s: 9, d: 0.6, p: 3.4 },
  { x: "84%", y: "14%", s: 11, d: 1.8, p: 3.8 },
  { x: "26%", y: "30%", s: 8, d: 0.9, p: 3.1 },
  { x: "73%", y: "26%", s: 9, d: 2.3, p: 3.5 },
  { x: "82%", y: "62%", s: 8, d: 1.2, p: 3.2 },
  { x: "11%", y: "71%", s: 8, d: 2.7, p: 3.6 },
  { x: "69%", y: "90%", s: 9, d: 0.8, p: 3.3 },
];

/* ============================================================
   DECORATIVE LAYERS
   ============================================================ */

/** dark marble veining — thin threads warped by turbulence */
function MarbleVeins() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 390 844"
      preserveAspectRatio="none"
    >
      <defs>
        <filter id="mv-warp" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.09" numOctaves="3" seed="11" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="52" />
          <feGaussianBlur stdDeviation="0.7" />
        </filter>
      </defs>
      <g filter="url(#mv-warp)" fill="none">
        {/* lighter navy threads */}
        <g stroke="#2A4568" opacity="0.5">
          <path d="M-40 300 C 120 250, 250 350, 430 270" strokeWidth="1.15" />
          <path d="M-30 560 C 140 610, 260 520, 430 600" strokeWidth="1" />
          <path d="M60 -40 C 40 140, 120 260, 90 420" strokeWidth="0.9" />
          <path d="M330 -40 C 360 150, 280 320, 330 480" strokeWidth="1" />
        </g>
        {/* darker navy threads */}
        <g stroke="#07101F" opacity="0.6">
          <path d="M-40 140 C 130 190, 240 110, 430 180" strokeWidth="1.3" />
          <path d="M-40 720 C 120 660, 270 760, 430 690" strokeWidth="1.1" />
          <path d="M160 -40 C 200 180, 130 420, 190 880" strokeWidth="0.9" />
        </g>
      </g>
    </svg>
  );
}

/** four-point gold star flare — thin crossing needles + a bright core */
function StarSpark({ x, y, s, d, p }: { x: string; y: string; s: number; d: number; p: number }) {
  return (
    <motion.span
      aria-hidden
      className="absolute"
      style={{ left: x, top: y, width: s, height: s }}
      animate={{ opacity: [0.1, 0.95, 0.1], scale: [0.6, 1.05, 0.6] }}
      transition={{ duration: p, repeat: Infinity, ease: "easeInOut", delay: d }}
    >
      {/* vertical needle */}
      <span
        className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2"
        style={{ background: "linear-gradient(180deg, transparent, #F6E6B6 45%, #F6E6B6 55%, transparent)" }}
      />
      {/* horizontal needle */}
      <span
        className="absolute top-1/2 right-0 left-0 h-px -translate-y-1/2"
        style={{ background: "linear-gradient(90deg, transparent, #F6E6B6 45%, #F6E6B6 55%, transparent)" }}
      />
      {/* bright core */}
      <span
        className="absolute inset-[36%] rounded-full"
        style={{ background: "#F6E6B6", boxShadow: "0 0 7px rgba(240, 222, 170, 0.95)" }}
      />
    </motion.span>
  );
}

/* ============================================================
   SCREEN
   ============================================================ */

export function DownloadGate({ onContinue }: { onContinue: () => void }) {
  const { canInstall, isInstalled, platform, promptInstall } = usePwaInstall();
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  /* frozen at mount: had the app already when this screen opened? */
  const [hadApp] = useState(() => isInstalled);

  const handleClick = useCallback(async () => {
    if (canInstall) {
      setBusy(true);
      const outcome = await promptInstall(); // resolves after the user answers
      setBusy(false);
      // the prompt vanished mid-flight (rare) — show the manual steps
      if (outcome === "unavailable") setHelpOpen(true);
      return;
    }
    setHelpOpen(true); // no native prompt on this platform — teach the gesture
  }, [canInstall, promptInstall]);

  /* a real install completed while this screen is open (native
     prompt accepted, or appinstalled fired) — celebrate briefly,
     then continue straight into the onboarding. */
  useEffect(() => {
    if (!isInstalled || hadApp || busy) return;
    const t = setTimeout(onContinue, 1400);
    return () => clearTimeout(t);
  }, [isInstalled, hadApp, busy, onContinue]);

  return (
    <div
      className="relative h-dvh w-full touch-none overflow-hidden select-none"
      style={{ background: "#050914", WebkitTapHighlightColor: "transparent" }}
      aria-label="Download Comboni OS"
    >
      {/* ---------- L0 · midnight-navy canvas ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0" style={{ background: NAVY_CANVAS }} />

      {/* ---------- L1 · marble veining ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]">
        <MarbleVeins />
      </div>

      {/* ---------- L2 · soft outer dark vignette ---------- */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[2]"
        style={{
          background:
            "radial-gradient(120% 100% at 50% 45%, transparent 52%, rgba(2, 6, 12, 0.5) 100%)",
          boxShadow: "inset 0 0 110px rgba(1, 4, 9, 0.5)",
        }}
      />

      {/* ---------- L3 · gold dust sparkles + star flares ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[3]">
        {STARS.map((t, i) => (
          <StarSpark key={`star-${i}`} {...t} />
        ))}
        {SPARKS.map((s, i) => (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{
              left: s.x,
              top: s.y,
              width: s.s,
              height: s.s,
              background: "#F2DFA6",
              boxShadow: `0 0 ${s.s * 2.5}px rgba(240, 220, 160, 0.9), 0 0 ${s.s * 6}px rgba(212, 175, 94, 0.45)`,
            }}
            animate={{ opacity: [0.12, 0.95, 0.12], scale: [0.7, 1.2, 0.7] }}
            transition={{ duration: s.p, repeat: Infinity, ease: "easeInOut", delay: s.d }}
          />
        ))}
      </div>

      {/* ---------- L4 · film grain (kills banding) ---------- */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{ backgroundImage: GRAIN_URL, opacity: 0.06, mixBlendMode: "overlay" }}
      />

      {/* ---------- focal stack · crest + wordmark + CTA, optically centered ---------- */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col items-center justify-center px-8 pb-20 md:pb-16">

        {/* crest — the real Comboni shield floating softly above the
            wordmark. Modest on purpose: its height rides ~12dvh so it
            stays proportional to the title on every phone. A warm
            champagne halo breathes behind it; the crest itself never
            stops its gentle drift. */}
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, ease: "easeOut", delay: 0.05 }}
          className="relative mb-6"
        >
          {/* breathing champagne halo behind the shield */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 rounded-full"
            style={{
              width: "230%",
              height: "135%",
              transform: "translate(-50%, -50%)",
              background:
                "radial-gradient(closest-side, rgba(212, 175, 94, 0.26), rgba(212, 175, 94, 0.06) 55%, transparent 100%)",
              filter: "blur(2px)",
            }}
            animate={{ opacity: [0.5, 0.95, 0.5] }}
            transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
          />
          {/* the crest itself — plain img: static public asset, no optimizer needed */}
          <motion.img
            src="/school/logo.png"
            alt="Comboni school crest"
            draggable={false}
            className="relative block select-none"
            style={{
              height: "clamp(96px, 13.5dvh, 124px)",
              width: "auto",
              filter:
                "drop-shadow(0 14px 30px rgba(1, 4, 10, 0.78)) drop-shadow(0 2px 10px rgba(212, 175, 94, 0.2))",
            }}
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 5.6, repeat: Infinity, ease: "easeInOut", delay: 1.1 }}
          />
        </motion.div>

        {/* title — serif, metallic champagne gradient, crisp dark shadow.
            NOTE: font-family is set inline via the next/font variable —
            the .font-fraunces helper resolves --font-serif, which lives
            in Tailwind's @theme inline and is never emitted as a real
            custom property, so it silently falls back to sans. */}
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: "easeOut", delay: 0.15 }}
          className="text-center font-bold"
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontSize: "clamp(2.6rem, 11vw, 3.4rem)",
            lineHeight: 1.05,
            letterSpacing: "0.015em",
            backgroundImage: CHAMPAGNE_TEXT,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            WebkitTextFillColor: "transparent",
            filter: "drop-shadow(0 3px 5px rgba(2, 5, 10, 0.75))",
          }}
        >
          Comboni OS
        </motion.h1>

        {/* ---------- THE DOWNLOAD APP BUTTON — compact, right under the wordmark ---------- */}
        <div className="relative mt-9">
          {/* breathing warm gold halo behind the capsule */}
          <AnimatePresence>
            {!isInstalled && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute -inset-[10px] -z-10 rounded-full"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.35, 0.8, 0.35] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
                style={{
                  background:
                    "radial-gradient(closest-side, rgba(212, 175, 94, 0.30), rgba(212, 175, 94, 0.08) 64%, transparent 100%)",
                }}
              />
            )}
          </AnimatePresence>

          <AnimatePresence initial={false} mode="popLayout">
            {isInstalled && !hadApp ? (
              /* ===== DOWNLOADED — champagne success morph ===== */
              <motion.div
                key="installed"
                role="status"
                aria-label="Comboni OS is downloaded"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: [0.7, 1.08, 1], opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
                className="relative flex h-[54px] items-center justify-center gap-2.5 overflow-hidden rounded-full"
                style={{
                  width: "min(64vw, 240px)",
                  border: "1.5px solid rgba(203, 166, 80, 0.8)",
                  background: NAVY_BUTTON_BG,
                  boxShadow:
                    "0 0 40px rgba(212, 175, 94, 0.32), 0 22px 44px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
                }}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-[4px] rounded-full"
                  style={{ border: "1px solid rgba(203, 166, 80, 0.45)" }}
                />
                <Check className="h-5 w-5" strokeWidth={2.4} style={{ color: "#E4C87F" }} aria-hidden />
                <span className="text-[15px] font-bold tracking-[0.08em]" style={{ color: "#F2DFA6" }}>
                  Downloaded
                </span>
              </motion.div>
            ) : (
              /* ===== DOWNLOAD APP — glossy navy, double gold border ===== */
              <motion.button
                key="action"
                type="button"
                aria-label="Download the Comboni OS app"
                initial={{ y: 24, opacity: 0, scale: 0.9 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 12, opacity: 0, scale: 0.92 }}
                transition={{ ...SPRING, delay: 0.4 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleClick}
                className="relative flex h-[54px] touch-manipulation items-center justify-center gap-2.5 overflow-hidden rounded-full"
                style={{
                  width: "min(64vw, 240px)",
                  border: "1.5px solid rgba(203, 166, 80, 0.85)",
                  background: NAVY_BUTTON_BG,
                  boxShadow:
                    "0 0 44px rgba(212, 175, 94, 0.30), 0 0 96px rgba(212, 175, 94, 0.14), 0 22px 44px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 -10px 18px rgba(2, 6, 14, 0.5)",
                }}
              >
                {/* inner champagne line — the double border */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-[4px] rounded-full"
                  style={{ border: "1px solid rgba(203, 166, 80, 0.5)" }}
                />
                {/* top specular sheen */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-[4px] right-[16%] left-[16%] h-[34%] rounded-full"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0.03) 70%, transparent 100%)",
                    filter: "blur(0.4px)",
                  }}
                />
                {/* champagne gold tray icon — bare, no badge circle */}
                {busy ? (
                  <Loader2 className="relative h-5 w-5 animate-spin" strokeWidth={2.2} style={{ color: "#E4C87F" }} aria-hidden />
                ) : (
                  <Download className="relative h-5 w-5" strokeWidth={2.2} style={{ color: "#E4C87F" }} aria-hidden />
                )}
                <span className="relative text-[15px] font-bold tracking-[0.08em]" style={{ color: "#F5F2E9" }}>
                  {busy ? "Downloading…" : "Download App"}
                </span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ---------- fallback instruction sheet ---------- */}
      <AnimatePresence>
        {helpOpen && !isInstalled && (
          <InstallHelpSheet platform={platform} onClose={() => setHelpOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
