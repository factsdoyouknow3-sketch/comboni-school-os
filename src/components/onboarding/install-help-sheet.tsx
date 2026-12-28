"use client";

/* ============================================================
   INSTALL HELP SHEET — the fallback for platforms without the
   native install prompt (iOS Safari, browsers without
   beforeinstallprompt). Reached from the DOWNLOAD APP button
   on the jet-black download gate — styled in the same black
   + ivory monochrome language.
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
      style={{ background: "rgba(0, 0, 0, 0.72)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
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
          border: "1px solid rgba(255, 255, 255, 0.18)",
          background:
            "radial-gradient(140% 120% at 50% 0%, #1A1B1E 0%, #0E0F12 58%, #08090B 100%)",
          boxShadow:
            "0 36px 72px rgba(0, 0, 0, 0.8), 0 0 36px rgba(255, 255, 255, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* soft white light bleed at the top of the card */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-20"
          style={{
            background:
              "radial-gradient(120% 100% at 50% -40%, rgba(255, 255, 255, 0.1), transparent 70%)",
          }}
        />
        {/* fine white inner line */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-[5px] rounded-xl"
          style={{ border: "0.75px solid rgba(255, 255, 255, 0.1)" }}
        />
        <div className="relative">
          <p className="text-center text-[16px] font-bold" style={{ color: "#FFFFFF" }}>
            {help.title}
          </p>
          <p className="mt-1 text-center text-[12px] font-medium" style={{ color: "#9AA0A8" }}>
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
                      background: "rgba(255, 255, 255, 0.08)",
                      border: "1px solid rgba(255, 255, 255, 0.28)",
                      color: "#F4F4F4",
                    }}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2.4} />
                  </span>
                  <span className="text-[13px] leading-snug font-medium" style={{ color: "#C9CDD2" }}>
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
              color: "#0D0D10",
              background: "linear-gradient(180deg, #FFFFFF 0%, #F5F4F1 55%, #E8E6E1 100%)",
              boxShadow:
                "0 0 26px rgba(255, 255, 255, 0.22), 0 14px 28px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
            }}
          >
            Got it
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
