"use client";

/* ============================================================
   INSTALL APP BUTTON — the corner CTA of the onboarding screen.

   One button, every platform, three states:

     DOWNLOAD APP   luminous violet capsule — shimmer sweep,
                    breathing halo, spring press. Click:
                      • Chrome/Edge (native prompt armed) → the
                        browser install dialog starts the download
                      • iOS Safari / no prompt → an elegant little
                        instruction sheet drops below the button

     DOWNLOADING…   the native dialog is open — spinner state.

     DOWNLOADED     emerald success capsule with a spring pop —
                    the app is installed (standalone now, or
                    installed earlier in this browser).
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Download,
  Loader2,
  Menu,
  MonitorDown,
  MoreVertical,
  Plus,
  Share,
  X,
  type LucideIcon,
} from "lucide-react";
import { usePwaInstall, type InstallPlatform } from "@/hooks/use-pwa-install";

const SPRING = { type: "spring" as const, mass: 1, stiffness: 320, damping: 24 };

/* ---------- obsidian design language ---------- */

const VIOLET_GRADIENT =
  "linear-gradient(135deg, #A78BFA 0%, #8B5CF6 48%, #7C3AED 100%)";
const EMERALD_TEXT = "#A7F3D0";
const POPOVER_TEXT = "#CFC7E2";

/* ---------- per-platform install instructions ---------- */

interface HelpStep {
  icon: LucideIcon;
  text: string;
}

const HELP: Record<InstallPlatform, { title: string; steps: HelpStep[] }> = {
  ios: {
    title: "Add to Home Screen",
    steps: [
      { icon: Share, text: "Tap the Share button in Safari’s toolbar" },
      { icon: Plus, text: "Scroll down and tap “Add to Home Screen”" },
      { icon: Check, text: "Confirm — Comboni OS lands on your Home Screen" },
    ],
  },
  android: {
    title: "Install the app",
    steps: [
      { icon: MoreVertical, text: "Tap the ⋮ menu in Chrome" },
      { icon: Download, text: "Tap “Install app”" },
      { icon: Check, text: "Confirm — Comboni OS lands on your Home Screen" },
    ],
  },
  desktop: {
    title: "Install the app",
    steps: [
      { icon: MonitorDown, text: "Click the install icon at the right end of the address bar" },
      { icon: Menu, text: "Or open the browser menu → “Install Comboni OS”" },
      { icon: Check, text: "The app opens in its own window, like native software" },
    ],
  },
};

/* ============================================================
   COMPONENT
   ============================================================ */

export function InstallAppButton() {
  const { canInstall, isInstalled, platform, promptInstall } = usePwaInstall();
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const handleClick = useCallback(async () => {
    if (helpOpen) {
      setHelpOpen(false);
      return;
    }
    if (canInstall) {
      setBusy(true);
      const outcome = await promptInstall(); // resolves after the user answers
      setBusy(false);
      // the prompt vanished mid-flight (rare) — show the manual steps
      if (outcome === "unavailable") setHelpOpen(true);
      return;
    }
    setHelpOpen(true); // no native prompt on this platform — teach the gesture
  }, [canInstall, helpOpen, promptInstall]);

  /* Escape closes the instruction sheet */
  useEffect(() => {
    if (!helpOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHelpOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [helpOpen]);

  const help = HELP[platform];

  return (
    <div className="relative">
      {/* ---------- the button itself ---------- */}
      <AnimatePresence initial={false} mode="popLayout">
        {isInstalled ? (
          /* ===== DOWNLOADED — calm emerald success capsule ===== */
          <motion.div
            key="installed"
            role="status"
            aria-label="Comboni OS is downloaded"
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: [0.65, 1.12, 1], opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="flex h-11 items-center gap-2 rounded-full border-[1.5px] pl-[7px] pr-[18px]"
            style={{
              borderColor: "rgba(110, 231, 183, 0.45)",
              background:
                "linear-gradient(135deg, rgba(16, 185, 129, 0.18) 0%, rgba(6, 34, 24, 0.72) 100%)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              boxShadow:
                "0 0 22px rgba(16, 185, 129, 0.22), 0 10px 26px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
            }}
          >
            <span
              className="grid h-[32px] w-[32px] place-items-center rounded-full"
              style={{
                background: "linear-gradient(135deg, #34D399 0%, #059669 100%)",
                boxShadow: "0 0 14px rgba(52, 211, 153, 0.55)",
              }}
            >
              <Check className="h-4 w-4 text-white" strokeWidth={3} />
            </span>
            <span
              className="text-[13.5px] font-bold tracking-[0.04em]"
              style={{ color: EMERALD_TEXT }}
            >
              Downloaded
            </span>
          </motion.div>
        ) : (
          /* ===== DOWNLOAD APP — luminous violet capsule ===== */
          <motion.button
            key="action"
            type="button"
            aria-label="Download the Comboni OS app"
            initial={{ y: -22, opacity: 0, scale: 0.85 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -14, opacity: 0, scale: 0.85 }}
            transition={{ ...SPRING, delay: 0.35 }}
            whileTap={{ scale: 0.93 }}
            onClick={handleClick}
            className="relative flex h-11 touch-manipulation items-center gap-2 overflow-hidden rounded-full border-[1.5px] pl-[7px] pr-[18px]"
            style={{
              borderColor: "rgba(221, 214, 254, 0.6)",
              background: VIOLET_GRADIENT,
              boxShadow:
                "0 0 26px rgba(139, 92, 246, 0.55), 0 12px 28px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.3)",
            }}
          >
            {/* icon chip */}
            <span
              className="relative grid h-[32px] w-[32px] place-items-center rounded-full"
              style={{
                background: "rgba(255, 255, 255, 0.2)",
                boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.32)",
              }}
            >
              {busy ? (
                <Loader2
                  className="h-4 w-4 animate-spin text-white"
                  strokeWidth={2.5}
                  aria-hidden
                />
              ) : (
                <Download className="h-4 w-4 text-white" strokeWidth={2.5} aria-hidden />
              )}
            </span>
            <span className="relative text-[13.5px] font-bold tracking-[0.04em] text-white">
              {busy ? "Downloading…" : "Download App"}
            </span>
            {/* shimmer sweep — a light ribbon gliding across the capsule */}
            {!busy && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-y-[-40%] left-0 w-[45%]"
                style={{
                  background:
                    "linear-gradient(105deg, transparent 18%, rgba(255, 255, 255, 0.42) 50%, transparent 82%)",
                }}
                initial={{ x: "-160%" }}
                animate={{ x: ["-160%", "340%"] }}
                transition={{
                  duration: 1.6,
                  ease: "easeInOut",
                  repeat: Infinity,
                  repeatDelay: 2.4,
                }}
              />
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {/* ---------- breathing halo behind the action button ---------- */}
      <AnimatePresence>
        {!isInstalled && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute -inset-[7px] -z-10 rounded-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.35, 0.85, 0.35] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
            style={{
              background:
                "radial-gradient(closest-side, rgba(139, 92, 246, 0.38), rgba(139, 92, 246, 0.1) 68%, transparent 100%)",
            }}
          />
        )}
      </AnimatePresence>

      {/* ---------- fallback instruction sheet ---------- */}
      <AnimatePresence>
        {helpOpen && !isInstalled && (
          <>
            {/* click-away layer */}
            <div
              aria-hidden
              className="fixed inset-0 z-[100] cursor-default"
              onClick={() => setHelpOpen(false)}
            />
            <motion.div
              role="dialog"
              aria-label="How to install Comboni OS"
              initial={{ opacity: 0, y: -10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.94 }}
              transition={SPRING}
              className="absolute right-0 top-[calc(100%+12px)] z-[110] w-[280px] origin-top-right overflow-hidden rounded-2xl border p-4 pb-4"
              style={{
                borderColor: "rgba(139, 92, 246, 0.45)",
                background: "rgba(17, 13, 27, 0.97)",
                backdropFilter: "blur(18px)",
                WebkitBackdropFilter: "blur(18px)",
                boxShadow:
                  "0 28px 56px rgba(0, 0, 0, 0.72), 0 0 28px rgba(139, 92, 246, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.07)",
              }}
            >
              {/* violet light bleed at the top of the sheet */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-16"
                style={{
                  background:
                    "radial-gradient(120% 100% at 50% -40%, rgba(139, 92, 246, 0.28), transparent 70%)",
                }}
              />
              <div className="relative flex items-start justify-between gap-2">
                <div>
                  <p
                    className="text-[14px] font-bold"
                    style={{ color: "#F3EFFF" }}
                  >
                    {help.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] font-medium" style={{ color: "#8F84AD" }}>
                    Works like a native app, even offline
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close install instructions"
                  onClick={() => setHelpOpen(false)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors"
                  style={{ background: "rgba(139, 92, 246, 0.14)", color: "#C4B5FD" }}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
              </div>
              <ol className="relative mt-3.5 flex flex-col gap-2.5">
                {help.steps.map((step, i) => {
                  const Icon = step.icon;
                  return (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-full"
                        style={{
                          background: "rgba(139, 92, 246, 0.2)",
                          border: "1px solid rgba(139, 92, 246, 0.38)",
                          color: "#C4B5FD",
                        }}
                      >
                        <Icon className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                      <span
                        className="text-[12.5px] leading-snug font-medium"
                        style={{ color: POPOVER_TEXT }}
                      >
                        {step.text}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
