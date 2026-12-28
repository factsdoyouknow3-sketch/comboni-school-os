"use client";

/* ============================================================
   DOWNLOAD GATE — the very first screen of Comboni OS.

   Shows BEFORE the onboarding for visitors who haven't
   installed the app yet. Skipped entirely (straight to
   onboarding) when the PWA is already installed — running
   standalone, or remembered in this browser.

   Layout (100dvh flex column, never scrolls):
     wordmark — bold gradient "Comboni OS" title + one-line
                silver subtitle.
     icon     — the real 512px home-screen icon, floating
                gently in a violet halo with layered shadows.
     CTA      — THE star: a very big DOWNLOAD APP button —
                obsidian-black capsule, five-layer shadow
                stack, violet aura, shimmer sweep, breathing
                halo, spring press. Click:
                  • Chrome/Edge (native prompt armed) → the
                    browser install dialog starts the download
                  • iOS Safari / no prompt → the instruction
                    sheet (InstallHelpSheet) opens centered.
     success  — after a real install: emerald DOWNLOADED
                morph, then auto-continue into onboarding.
     link     — "Continue in browser →" quiet escape hatch.
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Download, Loader2 } from "lucide-react";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { InstallHelpSheet } from "./install-help-sheet";

const SPRING = { type: "spring" as const, mass: 1, stiffness: 300, damping: 24 };

/* ---------- obsidian design language ---------- */

const PURPLE = "#8B5CF6";
const SUBTITLE_INK = "#A9A1C0";
const OBSIDIAN =
  "linear-gradient(180deg, #060609 0%, #0A0712 46%, #050508 100%)";

/* THE button — obsidian black with a five-layer shadow stack */
const BLACK_BG =
  "linear-gradient(180deg, #1B1B22 0%, #0D0D12 46%, #060608 100%)";
const BLACK_SHADOWS =
  "0 36px 70px rgba(0, 0, 0, 0.78), " + // deep stage shadow
  "0 18px 36px rgba(0, 0, 0, 0.55), " + // mid contact shadow
  "0 0 48px rgba(139, 92, 246, 0.30), " + // soft violet aura
  "inset 0 1px 0 rgba(255, 255, 255, 0.16), " + // top specular line
  "inset 0 -3px 8px rgba(0, 0, 0, 0.65)"; // bottom depth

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
      style={{ background: OBSIDIAN, WebkitTapHighlightColor: "transparent" }}
      aria-label="Download Comboni OS"
    >
      {/* ---------- ambient background: obsidian + purple light blooms ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2"
          style={{
            top: "40%",
            background:
              "radial-gradient(closest-side, rgba(139, 92, 246, 0.20), rgba(139, 92, 246, 0.06) 52%, transparent 78%)",
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-80"
          style={{
            background:
              "radial-gradient(130% 100% at 50% -25%, rgba(139, 92, 246, 0.15), transparent 62%)",
          }}
        />
        <div
          className="absolute top-[16%] left-[-130px] h-[400px] w-[320px]"
          style={{
            background:
              "radial-gradient(closest-side, rgba(139, 92, 246, 0.12), transparent 72%)",
          }}
        />
        <div
          className="absolute top-[16%] right-[-130px] h-[400px] w-[320px]"
          style={{
            background:
              "radial-gradient(closest-side, rgba(139, 92, 246, 0.12), transparent 72%)",
          }}
        />
      </div>

      {/* ---------- content column ---------- */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col items-center px-6">

        {/* wordmark */}
        <header className="shrink-0 pt-[calc(env(safe-area-inset-top,0px)+9dvh)] text-center [@media(max-height:720px)]:pt-[calc(env(safe-area-inset-top,0px)+6dvh)]">
          <motion.h1
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="font-bricolage font-extrabold tracking-tight"
            style={{
              fontSize: "clamp(1.9rem, 8.5vw, 2.6rem)",
              lineHeight: 1.08,
              backgroundImage: "linear-gradient(180deg, #FFFFFF 20%, #D8C8FF 62%, #A78BFA 100%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter:
                "drop-shadow(0 0 18px rgba(139, 92, 246, 0.45)) drop-shadow(0 2px 10px rgba(0, 0, 0, 0.4))",
            }}
          >
            Comboni OS
          </motion.h1>
          <motion.p
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.55, ease: "easeOut", delay: 0.12 }}
            className="mx-auto mt-2 max-w-[300px] font-medium"
            style={{ color: SUBTITLE_INK, fontSize: "clamp(0.85rem, 3.4vw, 0.95rem)", lineHeight: 1.45 }}
          >
            Your whole school in one beautiful app — install it on your device.
          </motion.p>
        </header>

        {/* the real home-screen icon — centered in the flexible
            middle zone so the vertical rhythm stays balanced on
            every viewport height */}
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <motion.div
            initial={{ y: 26, opacity: 0, scale: 0.82 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            transition={{ ...SPRING, delay: 0.2 }}
            className="relative"
          >
          {/* violet halo pool behind the icon */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 h-[150%] w-[150%] -translate-x-1/2 -translate-y-1/2"
            animate={{ opacity: [0.45, 0.8, 0.45] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            style={{
              background:
                "radial-gradient(closest-side, rgba(139, 92, 246, 0.34), rgba(139, 92, 246, 0.1) 62%, transparent 100%)",
            }}
          />
          {/* gentle levitation */}
          <motion.div
            animate={{ y: [0, -7, 0] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <div
              className="relative overflow-hidden rounded-[2.4rem]"
              style={{
                width: "clamp(112px, 30vw, 148px)",
                height: "clamp(112px, 30vw, 148px)",
                boxShadow:
                  "0 44px 72px rgba(0, 0, 0, 0.8), 0 0 52px rgba(139, 92, 246, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
                border: "1.5px solid rgba(255, 255, 255, 0.12)",
              }}
            >
              <img
                src="/icons/icon-512.png"
                alt="Comboni School OS app icon"
                width={148}
                height={148}
                draggable={false}
                decoding="async"
                className="pointer-events-none h-full w-full select-none object-cover"
              />
              {/* specular sheen gliding across the icon */}
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-y-[-30%] left-0 w-[46%]"
                style={{
                  background:
                    "linear-gradient(105deg, transparent 20%, rgba(255, 255, 255, 0.16) 50%, transparent 80%)",
                }}
                initial={{ x: "-170%" }}
                animate={{ x: ["-170%", "330%"] }}
                transition={{
                  duration: 2.1,
                  ease: "easeInOut",
                  repeat: Infinity,
                  repeatDelay: 3.4,
                }}
              />
            </div>
          </motion.div>
          </motion.div>
        </div>

        {/* ---------- THE DOWNLOAD APP BUTTON ---------- */}
        <div className="relative shrink-0 pb-[calc(env(safe-area-inset-bottom,0px)+18px)] [@media(max-height:720px)]:pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
          {/* breathing halo behind the capsule */}
          <AnimatePresence>
            {!isInstalled && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute -inset-[10px] -z-10 rounded-full"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.4, 0.9, 0.4] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                style={{
                  background:
                    "radial-gradient(closest-side, rgba(139, 92, 246, 0.36), rgba(139, 92, 246, 0.1) 66%, transparent 100%)",
                }}
              />
            )}
          </AnimatePresence>

          <AnimatePresence initial={false} mode="popLayout">
            {isInstalled && !hadApp ? (
              /* ===== DOWNLOADED — emerald success morph ===== */
              <motion.div
                key="installed"
                role="status"
                aria-label="Comboni OS is downloaded"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: [0.7, 1.1, 1], opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
                className="relative flex h-[64px] w-[min(86vw,380px)] items-center justify-center gap-3 overflow-hidden rounded-full border-[1.5px] px-6"
                style={{
                  borderColor: "rgba(110, 231, 183, 0.5)",
                  background:
                    "linear-gradient(180deg, rgba(16, 185, 129, 0.22) 0%, rgba(6, 34, 24, 0.85) 100%)",
                  boxShadow:
                    "0 0 34px rgba(16, 185, 129, 0.26), 0 24px 48px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.1)",
                  backdropFilter: "blur(14px)",
                  WebkitBackdropFilter: "blur(14px)",
                }}
              >
                <span
                  className="grid h-[44px] w-[44px] place-items-center rounded-full"
                  style={{
                    background: "linear-gradient(135deg, #34D399 0%, #059669 100%)",
                    boxShadow: "0 0 18px rgba(52, 211, 153, 0.6)",
                  }}
                >
                  <Check className="h-5 w-5 text-white" strokeWidth={3} />
                </span>
                <span className="text-[17px] font-extrabold tracking-[0.05em]" style={{ color: "#A7F3D0" }}>
                  Downloaded
                </span>
              </motion.div>
            ) : (
              /* ===== DOWNLOAD APP — obsidian-black hero capsule ===== */
              <motion.button
                key="action"
                type="button"
                aria-label="Download the Comboni OS app"
                initial={{ y: 26, opacity: 0, scale: 0.88 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 14, opacity: 0, scale: 0.9 }}
                transition={{ ...SPRING, delay: 0.38 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleClick}
                className="relative flex h-[64px] w-[min(86vw,380px)] touch-manipulation items-center justify-center gap-3 overflow-hidden rounded-full border-[1.5px] pl-[10px] pr-[10px]"
                style={{
                  borderColor: "rgba(255, 255, 255, 0.18)",
                  background: BLACK_BG,
                  boxShadow: BLACK_SHADOWS,
                }}
              >
                {/* icon chip — violet-lit jewel on the black */}
                <span
                  className="relative grid h-[44px] w-[44px] place-items-center rounded-full"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(139, 92, 246, 0.34) 0%, rgba(139, 92, 246, 0.14) 100%)",
                    border: "1px solid rgba(167, 139, 250, 0.42)",
                    boxShadow:
                      "0 0 20px rgba(139, 92, 246, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
                  }}
                >
                  {busy ? (
                    <Loader2 className="h-[22px] w-[22px] animate-spin text-white" strokeWidth={2.5} aria-hidden />
                  ) : (
                    <Download className="h-[22px] w-[22px] text-white" strokeWidth={2.5} aria-hidden />
                  )}
                </span>
                <span className="relative text-[17px] font-extrabold tracking-[0.07em] text-white">
                  {busy ? "Downloading…" : "Download App"}
                </span>
                {/* shimmer sweep — a light ribbon gliding across the capsule */}
                {!busy && (
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-[-45%] left-0 w-[45%]"
                    style={{
                      background:
                        "linear-gradient(105deg, transparent 18%, rgba(255, 255, 255, 0.28) 50%, transparent 82%)",
                    }}
                    initial={{ x: "-160%" }}
                    animate={{ x: ["-160%", "330%"] }}
                    transition={{
                      duration: 1.7,
                      ease: "easeInOut",
                      repeat: Infinity,
                      repeatDelay: 2.6,
                    }}
                  />
                )}
                {/* top specular hairline */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-[14%] top-[3px] h-px"
                  style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.32), transparent)" }}
                />
              </motion.button>
            )}
          </AnimatePresence>

          {/* continue without installing */}
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.75 }}
            whileTap={{ scale: 0.97 }}
            onClick={onContinue}
            className="mx-auto mt-5 flex items-center gap-1.5 pb-1 text-[13.5px] font-semibold transition-colors"
            style={{ color: "rgba(169, 161, 192, 0.85)" }}
            aria-label="Continue in the browser without installing"
          >
            Continue in browser
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
          </motion.button>

          {/* free · offline microcopy */}
          <motion.p
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.9 }}
            className="mt-1.5 text-center text-[11px] font-medium tracking-[0.05em]"
            style={{ color: "rgba(169, 161, 192, 0.5)" }}
          >
            FREE · HOME SCREEN APP · WORKS OFFLINE
          </motion.p>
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
