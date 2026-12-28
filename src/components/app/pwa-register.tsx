"use client";

import { useEffect } from "react";

/**
 * Registers the Comboni School OS service worker (public/sw.js).
 * The worker is network-first — the live server always answers while
 * online, the cache is only an offline fallback — so registering in
 * development is safe AND required: without an active service worker
 * the browser never arms the native PWA install prompt.
 */
export function PWARegister() {
  useEffect(() => {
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
