"use client";

/* ============================================================
   INSTALL HELP SHEET — the fallback for platforms without the
   native install prompt (iOS Safari, browsers without
   beforeinstallprompt). Reached from the DOWNLOAD APP button
   on the Art Deco download gate — styled in the same midnight
   navy + champagne gold language.
   ============================================================ */

import { useEffect } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Download,
  Menu,
  MonitorDown,
  MoreVertical,
  Plus,
  Share,
  type LucideIcon,
} from "lucide-react";
import type { InstallPlatform } from "@/hooks/use-pwa-install";

const SPRING = { type: "spring" as const, mass: 1, stiffness: 320, damping: 26 };

export interface HelpStep {
  icon: LucideIcon;
  text: string;
}

export const INSTALL_HELP: Record<
  InstallPlatform,
  { title: string; caption: string; steps: HelpStep[] }
> = {
  ios: {
    title: "Add to Home Screen",
    caption: "Works like a native app, even offline",
    steps: [
      { icon: Share, text: "Tap the Share button in Safari's toolbar" },
      { icon: Plus, text: "Scroll down and tap “Add to Home Screen”" },
      { icon: Check, text: "Confirm — Comboni OS lands on your Home Screen" },
    ],
  },
  android: {
    title: "Install the app",
    caption: "Works like a native app, even offline",
    steps: [
      { icon: MoreVertical, text: "Tap the ⋮ menu in Chrome" },
      { icon: Download, text: "Tap “Install app”" },
      { icon: Check, text: "Confirm — Comboni OS lands on your Home Screen" },
    ],
  },
  desktop: {
    title: "Install the app",
    caption: "The app opens in its own window, like native software",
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

export function InstallHelpSheet({
  platform,
  onClose,
}: {
  platform: InstallPlatform;
  onClose: () => void;
}) {
  const help = INSTALL_HELP[platform];

  /* Escape closes the sheet */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      key="install-help-sheet"
      role="dialog"
      aria-label={`How to install Comboni OS on ${platform}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-[120] flex items-center justify-center p-6"
      style={{ background: "rgba(2, 5, 11, 0.68)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      onClick={onClose}
    >
      <motion.div
        role="presentation"
        initial={{ opacity: 0, y: 18, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.95 }}
        transition={SPRING}
        className="relative w-full max-w-[330px] overflow-hidden rounded-2xl p-5"
        style={{
          border: "1px solid rgba(203, 166, 80, 0.55)",
          background:
            "radial-gradient(140% 120% at 50% 0%, #101E36 0%, #0A1526 58%, #070F1D 100%)",
          boxShadow:
            "0 36px 72px rgba(0, 0, 0, 0.78), 0 0 36px rgba(212, 175, 94, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.06)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* warm gold light bleed at the top of the card */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-20"
          style={{
            background:
              "radial-gradient(120% 100% at 50% -40%, rgba(212, 175, 94, 0.22), transparent 70%)",
          }}
        />
        {/* fine gold inner line */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-[5px] rounded-xl"
          style={{ border: "0.75px solid rgba(203, 166, 80, 0.28)" }}
        />
        <div className="relative">
          <p className="text-center text-[16px] font-bold" style={{ color: "#F2DFA6" }}>
            {help.title}
          </p>
          <p className="mt-1 text-center text-[12px] font-medium" style={{ color: "#8DA0BC" }}>
            {help.caption}
          </p>
          <ol className="mt-4 flex flex-col gap-3">
            {help.steps.map((step, i) => {
              const Icon = step.icon;
              return (
                <li key={i} className="flex items-center gap-3">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
                    style={{
                      background: "rgba(212, 175, 94, 0.12)",
                      border: "1px solid rgba(203, 166, 80, 0.45)",
                      color: "#E4C87F",
                    }}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2.4} />
                  </span>
                  <span className="text-[13px] leading-snug font-medium" style={{ color: "#C4D0E2" }}>
                    {step.text}
                  </span>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 flex h-11 w-full items-center justify-center rounded-full text-[14px] font-bold tracking-[0.06em] transition-transform active:scale-[0.97]"
            style={{
              color: "#101B2F",
              background: "linear-gradient(180deg, #EED9A0 0%, #D5B065 55%, #C09A47 100%)",
              boxShadow:
                "0 0 26px rgba(212, 175, 94, 0.35), 0 14px 28px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.45)",
            }}
          >
            Got it
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
