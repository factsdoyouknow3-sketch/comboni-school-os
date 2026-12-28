"use client";

/* ============================================================
   DOWNLOAD GATE — the very first screen of Comboni OS.
   LUXURY ART DECO EDITION · midnight navy + champagne gold.

   A full-bleed dark canvas, mobile-first, nothing clipped:
     base     — deep midnight-navy radial (#0E1B33 heart →
                #050914 edges)
     texture  — dark marble veining (turbulence-displaced
                threads) + fine film-grain noise (kills banding)
     sparkle  — gold dust motes twinkling near the upper-right
                and lower-left corners
     linework — fine metallic gold rays fanning from the four
                corners into a symmetrical Art Deco arch that
                crowns the title; the center stays open navy
     frame    — double-line champagne-gold border, stepped
                ziggurat corners, soft outer dark vignette

   Focal stack (dead center):
     title    — "Comboni OS" in Fraunces serif with a metallic
                champagne gradient (cream → gold → bronze) and
                a crisp dark drop shadow
     CTA      — DOWNLOAD APP: glossy dark-navy pill, top
                specular sheen, double champagne-gold border,
                warm gold outer glow, bare gold tray icon on
                the left (no badge circle), off-white sans label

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

const GOLD_LINE = "rgba(203, 166, 80, 0.72)";
const GOLD_LINE_DIM = "rgba(203, 166, 80, 0.38)";

/* film grain — tiled feTurbulence noise, blended over the canvas */
const GRAIN_URL =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")";

/* ---------- gold dust sparkles (upper-right & lower-left) ---------- */

const SPARKS: { x: string; y: string; s: number; d: number; p: number }[] = [
  { x: "84%", y: "7%", s: 3, d: 0.0, p: 2.3 },
  { x: "90%", y: "12%", s: 2, d: 0.7, p: 2.9 },
  { x: "79%", y: "15%", s: 2.5, d: 1.3, p: 2.6 },
  { x: "93%", y: "5%", s: 2, d: 2.1, p: 3.1 },
  { x: "88%", y: "20%", s: 2, d: 2.8, p: 2.4 },
  { x: "95%", y: "16%", s: 3, d: 1.7, p: 2.8 },
  { x: "7%", y: "86%", s: 3, d: 0.4, p: 2.5 },
  { x: "12%", y: "91%", s: 2, d: 1.1, p: 3.0 },
  { x: "4%", y: "94%", s: 2.5, d: 1.9, p: 2.7 },
  { x: "16%", y: "95%", s: 2, d: 2.5, p: 2.3 },
  { x: "10%", y: "80%", s: 2, d: 3.2, p: 2.9 },
  { x: "3%", y: "88%", s: 2, d: 0.9, p: 2.6 },
];

/* ---------- corner fan ray geometry (module-scope, static) ---------- */

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
}

const FAN_RAYS = Array.from({ length: 8 }, (_, i) => {
  const angle = 7 + i * 8.4; // 7° … 66° sweep
  const len = 62 + 46 * Math.sin(Math.PI * (i / 7)); // longest mid-sweep
  const [x, y] = polar(0, 0, len, angle);
  return { d: `M0 0 L${x.toFixed(1)} ${y.toFixed(1)}`, w: 0.9 + (i % 3) * 0.15, o: 0.28 + (i % 4) * 0.09 };
});
const FAN_ARCS = [66, 84].map((r) => {
  const [x1, y1] = polar(0, 0, r, 12);
  const [x2, y2] = polar(0, 0, r, 58);
  return { d: `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`, o: r === 66 ? 0.4 : 0.3 };
});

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

/** one quarter-fan of gold rays — placed at each viewport corner */
function CornerFan({ className, flip }: { className: string; flip: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute h-[110px] w-[110px] ${className}`}
      style={{ transform: flip }}
    >
      <svg viewBox="-4 -4 118 118" className="h-full w-full overflow-visible">
        <g stroke="#D4AF5E" fill="none" strokeLinecap="round">
          {FAN_RAYS.map((r, i) => (
            <path key={i} d={r.d} strokeWidth={r.w} opacity={r.o} />
          ))}
          {FAN_ARCS.map((a, i) => (
            <path key={i} d={a.d} strokeWidth={0.8} opacity={a.o} />
          ))}
        </g>
      </svg>
    </div>
  );
}

/** symmetrical Art Deco arch — three fine arcs with stepped plinths */
function DecoArch() {
  return (
    <div aria-hidden className="pointer-events-none w-[min(74vw,330px)]">
      <svg viewBox="0 0 360 240" className="h-auto w-full overflow-visible">
        <g stroke="#D4AF5E" fill="none" strokeLinecap="round">
          {/* three concentric arcs */}
          <path d="M30 235 A 150 150 0 0 1 330 235" strokeWidth="1.2" opacity="0.55" />
          <path d="M45 235 A 135 135 0 0 1 315 235" strokeWidth="0.9" opacity="0.4" />
          <path d="M60 235 A 120 120 0 0 1 300 235" strokeWidth="0.6" opacity="0.28" />
          {/* stepped plinths at the springing points */}
          <path d="M30 235 V224 M330 235 V224 M45 235 V228 M315 235 V228" strokeWidth="1" opacity="0.45" />
          {/* keystone accents at the crown */}
          <path d="M180 74 V60 M172 66 H188" strokeWidth="0.9" opacity="0.5" />
        </g>
      </svg>
    </div>
  );
}

/** the double-line gold frame with stepped ziggurat corners */
function DecoFrame() {
  const corner = (pos: string, flip: string) => (
    <div
      aria-hidden
      className={`pointer-events-none absolute h-[44px] w-[44px] ${pos}`}
      style={{ transform: flip }}
    >
      <svg viewBox="0 0 44 44" className="h-full w-full overflow-visible">
        <path
          d="M0.75 44 V28 H7.5 V21 H14.5 V14 H21.5 V7 H28.5 V0.75 H44"
          stroke={GOLD_LINE}
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M6.75 38 V29 H12.75 V23 H18.75 V17 H24.75 V11 H30.75 V6.75 H40"
          stroke={GOLD_LINE_DIM}
          strokeWidth="0.75"
          fill="none"
        />
      </svg>
    </div>
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[6]">
      {/* outer rail — 1.5px champagne line at 12px inset */}
      <div className="absolute top-[12px] right-[56px] left-[56px] h-[1.5px]" style={{ background: GOLD_LINE }} />
      <div className="absolute right-[12px] bottom-[12px] left-[12px] h-[1.5px]" style={{ background: GOLD_LINE }} />
      <div className="absolute top-[56px] bottom-[56px] left-[12px] w-[1.5px]" style={{ background: GOLD_LINE }} />
      <div className="absolute top-[56px] right-[12px] bottom-[56px] w-[1.5px]" style={{ background: GOLD_LINE }} />
      {/* inner rail — fine line at 18px inset */}
      <div className="absolute top-[18.4px] right-[58px] left-[58px] h-[0.75px]" style={{ background: GOLD_LINE_DIM }} />
      <div className="absolute right-[18.4px] bottom-[18.4px] left-[18.4px] h-[0.75px]" style={{ background: GOLD_LINE_DIM }} />
      <div className="absolute top-[58px] bottom-[58px] left-[18.4px] w-[0.75px]" style={{ background: GOLD_LINE_DIM }} />
      <div className="absolute top-[58px] right-[18.4px] bottom-[58px] w-[0.75px]" style={{ background: GOLD_LINE_DIM }} />
      {/* stepped ziggurat corners */}
      {corner("top-[12px] left-[12px]", "none")}
      {corner("top-[12px] right-[12px]", "scaleX(-1)")}
      {corner("right-[12px] bottom-[12px]", "scale(-1, -1)")}
      {corner("bottom-[12px] left-[12px]", "scaleY(-1)")}
    </div>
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

      {/* ---------- L3 · gold dust sparkles ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[3]">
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

      {/* ---------- L4 · corner fans (gold linework) ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[4]">
        <CornerFan className="top-[26px] left-[26px]" flip="none" />
        <CornerFan className="top-[26px] right-[26px]" flip="scaleX(-1)" />
        <CornerFan className="right-[26px] bottom-[26px]" flip="scale(-1, -1)" />
        <CornerFan className="bottom-[26px] left-[26px]" flip="scaleY(-1)" />
      </div>

      {/* ---------- L5 · film grain (kills banding) ---------- */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{ backgroundImage: GRAIN_URL, opacity: 0.06, mixBlendMode: "overlay" }}
      />

      {/* ---------- L6 · double-line champagne frame ---------- */}
      <DecoFrame />

      {/* ---------- focal stack · arch + title + CTA ---------- */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col items-center justify-center px-8">
        {/* the arch crowns the title — center stays open navy */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="relative -mb-14"
        >
          <DecoArch />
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

        {/* ---------- THE DOWNLOAD APP BUTTON ---------- */}
        <div className="relative mt-11">
          {/* breathing warm gold halo behind the capsule */}
          <AnimatePresence>
            {!isInstalled && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute -inset-[12px] -z-10 rounded-full"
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
                className="relative flex h-[62px] w-[min(86vw,360px)] items-center justify-center gap-3 overflow-hidden rounded-full"
                style={{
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
                <Check className="h-6 w-6" strokeWidth={2.4} style={{ color: "#E4C87F" }} aria-hidden />
                <span className="text-[17px] font-bold tracking-[0.08em]" style={{ color: "#F2DFA6" }}>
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
                className="relative flex h-[62px] w-[min(86vw,360px)] touch-manipulation items-center justify-center gap-3 overflow-hidden rounded-full"
                style={{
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
                  <Loader2 className="relative h-[24px] w-[24px] animate-spin" strokeWidth={2.2} style={{ color: "#E4C87F" }} aria-hidden />
                ) : (
                  <Download className="relative h-[24px] w-[24px]" strokeWidth={2.2} style={{ color: "#E4C87F" }} aria-hidden />
                )}
                <span className="relative text-[17px] font-bold tracking-[0.08em]" style={{ color: "#F5F2E9" }}>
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
