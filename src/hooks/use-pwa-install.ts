"use client";

/* ============================================================
   PWA INSTALL — module-level singleton store.

   Chrome & Edge (Android + desktop) expose the install flow via
   the beforeinstallprompt event; iOS Safari instead requires the
   Share → “Add to Home Screen” gesture, which no web API can
   trigger. This hook unifies every signal into one state:

     canInstall   — the native install prompt is armed & ready
     isInstalled  — running standalone, or installed earlier in
                    this browser (persisted), or the user just
                    accepted the native install dialog
     promptInstall() — consume the native prompt; returns the
                    user's choice, or "unavailable"
     platform     — "ios" | "android" | "desktop" (drives the
                    fallback instruction sheet)
   ============================================================ */

import { useCallback, useEffect, useState } from "react";

export type InstallOutcome = "accepted" | "dismissed" | "unavailable";
export type InstallPlatform = "ios" | "android" | "desktop";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/** localStorage flag — remembers the install across sessions. */
const INSTALLED_FLAG = "comboni-os-installed";

const listeners = new Set<() => void>();

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let captured = false; // store initialised on the client?

function notify() {
  for (const l of listeners) l();
}

/** true when the app is running as an installed PWA */
function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

/** coarse platform detection for the fallback instruction sheet */
function detectPlatform(): InstallPlatform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  // iPadOS reports as Macintosh with touch points
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua))) {
    return "ios";
  }
  return "desktop";
}

function markInstalled() {
  installed = true;
  deferredPrompt = null;
  try {
    localStorage.setItem(INSTALLED_FLAG, "1");
  } catch {
    /* storage blocked — the in-memory flag still works */
  }
  notify();
}

function capture() {
  if (captured || typeof window === "undefined") return;
  captured = true;

  // already running as the installed app?
  if (isStandalone()) installed = true;
  // installed earlier in this browser?
  try {
    if (localStorage.getItem(INSTALLED_FLAG) === "1") installed = true;
  } catch {
    /* storage blocked */
  }

  // Chrome/Edge arm the native install prompt
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we decide when the dialog appears
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  // the browser finished installing the app
  window.addEventListener("appinstalled", () => markInstalled());
}

/* Attach the listeners the moment this module is evaluated on
   the client — beforeinstallprompt can fire as early as a few
   seconds after load, long before the onboarding screen mounts. */
if (typeof window !== "undefined") capture();

/** imperative, hook-free read — true when the visitor already has
 *  the app (running standalone, or installed earlier in this
 *  browser). Used to freeze gate decisions at first render. */
export function isAppInstalled(): boolean {
  if (typeof window === "undefined") return false;
  if (isStandalone()) return true;
  try {
    return localStorage.getItem(INSTALLED_FLAG) === "1";
  } catch {
    return false;
  }
}

export function usePwaInstall() {
  const [, setTick] = useState(0);

  /* re-render on every store change */
  useEffect(() => {
    const l = () => setTick((t) => t + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  /** consume the native prompt and report the user's choice */
  const promptInstall = useCallback(async (): Promise<InstallOutcome> => {
    if (!deferredPrompt) return "unavailable";
    const ev = deferredPrompt;
    deferredPrompt = null;
    notify();
    try {
      await ev.prompt();
      const choice = await ev.userChoice;
      if (choice.outcome === "accepted") {
        markInstalled(); // appinstalled will follow, but be instant
        return "accepted";
      }
      notify();
      return "dismissed";
    } catch {
      notify();
      return "unavailable";
    }
  }, []);

  return {
    canInstall: deferredPrompt !== null,
    isInstalled: installed,
    platform: detectPlatform(),
    promptInstall,
  };
}
