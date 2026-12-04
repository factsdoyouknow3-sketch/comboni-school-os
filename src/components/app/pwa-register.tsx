"use client";

import { useEffect } from "react";

/**
 * Registers the Comboni School OS service worker (public/sw.js).
 * Production only — the dev server must never be cached.
 */
export function PWARegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const timer = setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline-first is a progressive enhancement — ignore failures */
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
