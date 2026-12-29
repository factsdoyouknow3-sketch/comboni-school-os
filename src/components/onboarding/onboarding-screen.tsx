"use client";

/* ============================================================
   ONBOARDING SCREEN — the absolute entry point of Comboni OS.
   DUAL-THEME EDITION (light cream / dark violet-charcoal).

   The mode follows the app-wide theme (next-themes, html class)
   and is switched by the SAME jeweled ce-theme chip the login
   screen wears — one shared stylesheet (login-entry.css), so
   the two buttons are pixel-identical by construction.

   Layout (100dvh flex column, never scrolls):
     header — “Welcome to Comboni OS”, “Explore our digital
               ecosystem”.
     deck   — 9:16 3D layered card fan (flex-1, measured, so
               the card ALWAYS fits — no vertical overflow even
               on iPhone SE class devices). Strictly NO text
               under the cards.
     dots   — pagination pills (8px circles / 24px active
               pill in Comboni violet).
     skip   — ivory-glass (light) / night-glass (dark) SKIP
               capsule, safe-area aware.

   CARD FRAMES (bold luminous borders):
     active  — radius 24px, border 3px solid #7C5CF0 (light) /
               #A78BFA (dark), warm shadow + soft luminous glow
     side    — radius 22px, border 2px solid rgba(124,92,240,
               0.55), scale 0.84, rotated outward, warm shadows
     outer   — smoothly fade to opacity 0

   3D FAN MATH (per card, d = index − animated progress):
     d = 0   → x 0,        scale 1,    rotate 0°,   z 10, opacity 1
     |d| = 1 → x ±70%·W,   scale 0.84, rotate ∓8°,  z 5,  opacity 0.75
     |d| ≥ 2 → x ±130%·W,  scale 0.7,  rotate ∓15°, z 1,  opacity 0
   All values are continuous piecewise-linear functions of d,
   so dragging the deck fans the cards around smoothly; the
   position itself is a single spring (mass 1 / stiffness 180 /
   damping 24). Only transform + opacity animate — everything
   runs on the GPU compositor.

   GESTURES (pointer events, one unified state machine):
     • drag > 10px  → horizontal carousel drag (locks out taps)
     • swipe ≥ 50px → commit to next/previous card
     • tap < 5px    → open the fullscreen preview lightbox
     • a transition lock guarantees no double-triggered springs
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { ONBOARDING_CARDS, type OnboardingCard } from "./onboarding-cards";
import { OnboardingLightbox } from "./onboarding-lightbox";
import "@/components/app/login-entry.css";

/* ---------- mandated geometry & physics ---------- */

const SPRING = { type: "spring" as const, mass: 1, stiffness: 180, damping: 24 };
const SWIPE_THRESHOLD_PX = 50; // commit a swipe
const TAP_MAX_MOVE_PX = 5; // a tap must stay this small
const DRAG_LOCK_PX = 10; // beyond this, horizontal drag locks in
const SIDE_X = 0.7; // adjacent cards at 70% of card width (spec: 65–75%)
const OUTER_X = 1.3; // outer cards at 130% of card width
const SIDE_SCALE = 0.84;
const OUTER_SCALE = 0.7;
const SIDE_ROT = 8;
const OUTER_ROT = 15;
const SIDE_OPACITY = 0.75;

/* ---------- dual palette (light cream / dark violet-charcoal) ---------- */

type ObPalette = {
  titleGrad: string;
  titleGlow: string;
  subtitle: string;
  accent: string; // hex — dots / skip border / focus
  accentRGB: string; // "r,g,b" — card borders & glow alphas
  dotInactive: string;
  skipText: string;
  skipBg: string;
  skipShadow: string;
  centerBloom: string;
  topBreath: string;
  cornerBloom: string;
  frameShadow: string; // the card's warm drop shadow
};

const PALETTE_LIGHT: ObPalette = {
  titleGrad: "linear-gradient(180deg, #3B2F1E 18%, #5C4526 58%, #8B6F3A 100%)",
  titleGlow:
    "drop-shadow(0 1px 14px rgba(178, 132, 62, 0.35)) drop-shadow(0 2px 6px rgba(122, 86, 40, 0.22))",
  subtitle: "#7A6B52",
  accent: "#7C5CF0",
  accentRGB: "124, 92, 240",
  dotInactive: "rgba(124, 92, 240, 0.34)",
  skipText: "#33291B",
  skipBg: "rgba(255, 252, 246, 0.92)",
  skipShadow:
    "0 0 26px rgba(124, 92, 240, 0.25), 0 14px 32px rgba(122, 86, 40, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
  centerBloom:
    "radial-gradient(closest-side, rgba(124, 92, 240, 0.16), rgba(124, 92, 240, 0.05) 52%, transparent 78%)",
  topBreath:
    "radial-gradient(130% 100% at 50% -25%, rgba(214, 178, 110, 0.22), transparent 62%)",
  cornerBloom: "radial-gradient(closest-side, rgba(124, 92, 240, 0.12), transparent 72%)",
  frameShadow: "0 24px 48px rgba(122, 86, 40, 0.32), 0 8px 20px rgba(122, 86, 40, 0.24)",
};

const PALETTE_DARK: ObPalette = {
  titleGrad: "linear-gradient(180deg, #F3E7CD 12%, #DBB870 58%, #B3904C 100%)",
  titleGlow:
    "drop-shadow(0 1px 16px rgba(0, 0, 0, 0.55)) drop-shadow(0 2px 8px rgba(217, 179, 106, 0.28))",
  subtitle: "#A89A83",
  accent: "#A78BFA",
  accentRGB: "167, 139, 250",
  dotInactive: "rgba(167, 139, 250, 0.30)",
  skipText: "#F2EBD9",
  skipBg: "rgba(24, 18, 38, 0.88)",
  skipShadow:
    "0 0 26px rgba(124, 92, 240, 0.32), 0 14px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 235, 190, 0.14)",
  centerBloom:
    "radial-gradient(closest-side, rgba(139, 92, 246, 0.22), rgba(139, 92, 246, 0.07) 52%, transparent 78%)",
  topBreath:
    "radial-gradient(130% 100% at 50% -25%, rgba(214, 178, 110, 0.10), transparent 62%)",
  cornerBloom: "radial-gradient(closest-side, rgba(139, 92, 246, 0.16), transparent 72%)",
  frameShadow: "0 24px 48px rgba(0, 0, 0, 0.55), 0 8px 20px rgba(0, 0, 0, 0.4)",
};

/* the theme chip — EXACTLY the login screen's jeweled ce-theme chip
   (same classes, same shared stylesheet; only the corner placement
   differs, set in login-entry.css under .onb-root). */
function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      className="ce-theme"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      <Sun className="ce-theme-sun" strokeWidth={2} aria-hidden />
      <Moon className="ce-theme-moon" strokeWidth={2} aria-hidden />
    </button>
  );
}

/* ---------- continuous fan math ---------- */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function xFor(d: number, w: number) {
  const ad = Math.abs(d);
  if (ad <= 1) return SIDE_X * w * d;
  const s = Math.sign(d);
  return s * lerp(SIDE_X * w, OUTER_X * w, Math.min(ad - 1, 1));
}
function scaleFor(d: number) {
  const ad = Math.abs(d);
  if (ad <= 1) return lerp(1, SIDE_SCALE, ad);
  return lerp(SIDE_SCALE, OUTER_SCALE, Math.min(ad - 1, 1));
}
function rotateFor(d: number) {
  const ad = Math.abs(d);
  const s = Math.sign(d);
  if (ad <= 1) return s * SIDE_ROT * ad;
  return s * lerp(SIDE_ROT, OUTER_ROT, Math.min(ad - 1, 1));
}
function opacityFor(d: number) {
  const ad = Math.abs(d);
  if (ad <= 1) return lerp(1, SIDE_OPACITY, ad);
  return lerp(SIDE_OPACITY, 0, Math.min(ad - 1, 1));
}

/* ============================================================
   SCREEN
   ============================================================ */

export function OnboardingScreen({ onFinish }: { onFinish: () => void }) {
  const total = ONBOARDING_CARDS.length;
  const [active, setActive] = useState(0);
  const [preview, setPreview] = useState<OnboardingCard | null>(null);

  /* the mode — the app-wide theme (html class); resolvedTheme only
     exists after mount, so paint light first and let the mount effect
     settle the palette (the canvas itself is CSS-driven, no flash). */
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  const pal = dark ? PALETTE_DARK : PALETTE_LIGHT;

  /** animated carousel position: `active` at rest, continuous while dragged */
  const progress = useMotionValue(0);

  /** transition lock — no new gesture/spring until the current one settles */
  const locked = useRef(false);

  const goTo = useCallback(
    (target: number) => {
      const t = Math.max(0, Math.min(total - 1, target));
      setActive(t);
      locked.current = true;
      animate(progress, t, SPRING).then(() => {
        locked.current = false;
      });
    },
    [progress, total],
  );

  const next = useCallback(() => goTo(active + 1), [active, goTo]);
  const prev = useCallback(() => goTo(active - 1), [active, goTo]);

  /* ---------- deck geometry (fits ANY viewport, never overflows) ---------- */

  const deckRef = useRef<HTMLDivElement>(null);
  const [cardW, setCardW] = useState(0); // 0 = not yet measured
  const cardH = Math.round((cardW * 16) / 9);

  useEffect(() => {
    const el = deckRef.current;
    if (!el) return;
    const measure = () => {
      const availW = el.clientWidth;
      const availH = el.clientHeight;
      if (availW <= 0 || availH <= 0) return;
      // spec: 240–280px wide depending on screen width…
      let w = Math.min(280, Math.max(240, availW * 0.66));
      // …but a 9:16 card must always fit the remaining height (SE-class too)
      if ((w * 16) / 9 > availH) w = (availH * 9) / 16;
      setCardW(Math.round(w));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------- preload the remaining artwork once mounted ---------- */

  useEffect(() => {
    for (const c of ONBOARDING_CARDS) {
      const img = new Image();
      img.decoding = "async";
      img.src = c.image;
    }
  }, []);

  /* ---------- keyboard accessibility ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (preview) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, preview]);

  return (
    <div
      className="onb-root relative h-dvh w-full touch-none overflow-hidden select-none"
      style={{
        WebkitTapHighlightColor: "transparent",
      }}
      aria-label="Welcome to Comboni OS"
    >
      {/* the login screen's own theme chip — identical by shared stylesheet */}
      <ThemeToggle />

      {/* ---------- ambient background: violet & gold light blooms ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* soft violet bloom glowing behind the center card */}
        <div
          className="absolute left-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2"
          style={{
            top: "42%",
            background: pal.centerBloom,
          }}
        />
        {/* a warm gold breath drifting in from the upper edge */}
        <div
          className="absolute inset-x-0 top-0 h-80"
          style={{
            background: pal.topBreath,
          }}
        />
        {/* violet light bleeding in from the upper corners */}
        <div
          className="absolute top-[20%] left-[-130px] h-[400px] w-[320px]"
          style={{
            background: pal.cornerBloom,
          }}
        />
        <div
          className="absolute top-[20%] right-[-130px] h-[400px] w-[320px]"
          style={{
            background: pal.cornerBloom,
          }}
        />
      </div>

      {/* ---------- content column ---------- */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col px-6">
        {/* header — only the welcome title, no wordmark, no logo,
            safe-area aware (the corner install capsule is gone —
            installation now happens on the download gate before
            this screen) */}
        <header className="shrink-0 pt-[calc(env(safe-area-inset-top,0px)+max(20px,3dvh))] text-center [@media(max-height:720px)]:pt-[calc(env(safe-area-inset-top,0px)+14px)]">
          <h1
            className="rise-in font-bricolage font-extrabold tracking-tight"
            style={{
              fontSize: "clamp(1.55rem, 7vw, 2.15rem)",
              lineHeight: 1.1,
              backgroundImage: pal.titleGrad,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: pal.titleGlow,
            }}
          >
            Welcome to Comboni OS
          </h1>
          <p
            className="rise-in-1 mt-1.5 font-medium [@media(max-height:720px)]:mt-1"
            style={{ color: pal.subtitle, fontSize: "clamp(0.85rem, 3.4vw, 0.95rem)" }}
          >
            Explore our digital ecosystem
          </p>
        </header>

        {/* 3D card deck — strictly no text beneath the cards */}
        <main className="relative min-h-0 w-full flex-1">
          <div
            ref={deckRef}
            role="region"
            aria-roledescription="carousel"
            aria-label="Onboarding highlights"
            tabIndex={0}
            className="relative h-full w-full rounded-3xl outline-none"
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") {
                e.preventDefault();
                next();
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                prev();
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {cardW > 0 &&
              ONBOARDING_CARDS.map((card, i) => (
                <DeckCard
                  key={card.id}
                  card={card}
                  index={i}
                  progress={progress}
                  cardW={cardW}
                  cardH={cardH}
                  isActive={i === active}
                  lockedRef={locked}
                  activeRef={active}
                  previewOpen={preview !== null}
                  accentRGB={pal.accentRGB}
                  frameShadow={pal.frameShadow}
                  onOpenPreview={() => setPreview(card)}
                  onCommit={goTo}
                />
              ))}
          </div>
        </main>

        {/* pagination dots */}
        <nav
          aria-label="Onboarding slides"
          className="flex shrink-0 items-center justify-center"
        >
          <div className="flex items-center gap-1 py-2.5 [@media(max-height:720px)]:py-1.5">
            {ONBOARDING_CARDS.map((c, i) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Go to slide ${i + 1}: ${c.title}`}
                aria-current={i === active ? "true" : undefined}
                onClick={() => goTo(i)}
                className="flex h-10 min-w-9 flex-1 items-center justify-center rounded-full transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ outlineColor: pal.accent }}
              >
                <motion.span
                  className="block rounded-full"
                  animate={{
                    width: i === active ? 24 : 8,
                    height: 8,
                    backgroundColor: i === active ? pal.accent : pal.dotInactive,
                  }}
                  transition={SPRING}
                />
              </button>
            ))}
          </div>
        </nav>

        {/* skip — ivory-glass capsule, safe-area aware */}
        <div className="shrink-0 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] pt-1 [@media(max-height:720px)]:pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", mass: 1, stiffness: 400, damping: 17 }}
            onClick={onFinish}
            className="mx-auto flex h-[54px] w-[85%] max-w-[360px] items-center justify-center rounded-full border-[1.5px] text-[15px] font-bold tracking-[0.08em]"
            style={{
              borderColor: pal.accent,
              color: pal.skipText,
              background: pal.skipBg,
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              boxShadow: pal.skipShadow,
            }}
          >
            SKIP →
          </motion.button>
        </div>
      </div>

      {/* ---------- fullscreen preview ---------- */}
      <AnimatePresence>
        {preview && (
          <OnboardingLightbox card={preview} onClose={() => setPreview(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================================================
   ONE CARD — transform derivation + gesture surface

   Frame layers (inner → outer), all inside one transformed
   wrapper so everything moves together on the GPU:
     1. luminous glow layer  — box-shadow 0 0 34px violet,
        opacity fades 1 → 0 as the card leaves the center
     2. frame                — warm cream drop shadow + the
        9:16 artwork (object-cover, overflow hidden)
     3. border overlay       — 3px #7C5CF0 at the center,
        2px rgba(124,92,240,0.55) on the sides, radius 24→22
   ============================================================ */

function DeckCard({
  card,
  index,
  progress,
  cardW,
  cardH,
  isActive,
  lockedRef,
  activeRef,
  previewOpen,
  accentRGB,
  frameShadow,
  onOpenPreview,
  onCommit,
}: {
  card: OnboardingCard;
  index: number;
  progress: MotionValue<number>;
  cardW: number;
  cardH: number;
  isActive: boolean;
  lockedRef: React.RefObject<boolean>;
  activeRef: number;
  previewOpen: boolean;
  accentRGB: string;
  frameShadow: string;
  onOpenPreview: () => void;
  onCommit: (target: number) => void;
}) {
  const gesture = useRef<{
    id: number;
    startX: number;
    startY: number;
    startTime: number;
    horizontal: boolean | null; // null = undecided
  } | null>(null);

  const dist = useTransform(progress, (p) => index - p);

  /* fan transforms — GPU compositor only */
  const x = useTransform(dist, (d) => xFor(d, cardW));
  const scale = useTransform(dist, scaleFor);
  const rotate = useTransform(dist, rotateFor);
  const opacity = useTransform(dist, opacityFor);
  const zIndex = useTransform(dist, (d) =>
    Math.abs(d) < 0.5 ? 10 : Math.abs(d) < 1.5 ? 5 : 1,
  );

  /* bold luminous border — 3px accent centered, 2px α0.55 on the sides */
  const edge = useTransform(dist, (d) => Math.min(Math.abs(d), 1));
  const borderWidth = useTransform(edge, (a) => `${(3 - a).toFixed(2)}px`);
  const borderColor = useTransform(
    edge,
    (a) => `rgba(${accentRGB}, ${(1 - 0.45 * a).toFixed(3)})`,
  );
  const radius = useTransform(edge, (a) => `${(24 - 2 * a).toFixed(2)}px`);
  /* the center card's soft violet glow (fades out toward the sides) */
  const glow = useTransform(edge, (a) => Math.max(0, 1 - a * 1.2));

  const onPointerDown = (e: React.PointerEvent) => {
    if (!isActive || lockedRef.current || previewOpen) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* best-effort capture */
    }
    gesture.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      horizontal: null,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.horizontal === null) {
      if (Math.abs(dx) >= DRAG_LOCK_PX || Math.abs(dy) >= DRAG_LOCK_PX) {
        g.horizontal = Math.abs(dx) > Math.abs(dy);
      }
    }
    if (!g.horizontal) return; // vertical movement is ignored (page never scrolls)

    // live drag → continuous progress with rubber-band at the deck edges
    const total = ONBOARDING_CARDS.length;
    const a = activeRef;
    let p = a + dx / cardW;
    if (p < 0) p *= 0.35;
    else if (p > total - 1) p = total - 1 + (p - (total - 1)) * 0.35;
    progress.set(p);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    gesture.current = null;

    if (g.horizontal) {
      const dx = e.clientX - g.startX;
      if (dx <= -SWIPE_THRESHOLD_PX) onCommit(activeRef + 1);
      else if (dx >= SWIPE_THRESHOLD_PX) onCommit(activeRef - 1);
      else onCommit(activeRef); // spring back home
      return;
    }

    // tap → fullscreen preview (spec: < 5px, quick)
    const moved = Math.hypot(e.clientX - g.startX, e.clientY - g.startY);
    const dt = performance.now() - g.startTime;
    if (g.horizontal === null && moved < TAP_MAX_MOVE_PX && dt < 450 && !previewOpen) {
      onOpenPreview();
    }
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    gesture.current = null;
    if (g.horizontal) onCommit(activeRef); // abort cleanly back to rest
  };

  return (
    <motion.div
      className="absolute will-change-transform"
      style={{
        left: `calc(50% - ${cardW / 2}px)`,
        top: `calc(50% - ${cardH / 2}px)`,
        width: cardW,
        height: cardH,
        x,
        scale,
        rotate,
        opacity,
        zIndex,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      {/* 1 — soft luminous violet glow behind the card (center only) */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: glow,
          borderRadius: radius,
          boxShadow: `0 0 34px rgba(${accentRGB}, 0.38)`,
        }}
      />
      {/* 2 — the 9:16 frame with the artwork */}
      <motion.div
        className="relative h-full w-full overflow-hidden"
        style={{
          borderRadius: radius,
          boxShadow: frameShadow,
        }}
      >
        <img
          src={card.image}
          alt={card.alt}
          width={720}
          height={1279}
          draggable={false}
          loading={index === 0 ? "eager" : "lazy"}
          decoding="async"
          className="pointer-events-none h-full w-full select-none object-cover"
          style={{ WebkitUserDrag: "none" } as React.CSSProperties}
        />
        {/* subtle top-edge highlight above the artwork */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.5)",
          }}
        />
      </motion.div>
      {/* 3 — bold luminous border overlay (3px center / 2px sides) */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: radius,
          borderStyle: "solid",
          borderWidth,
          borderColor,
        }}
      />
    </motion.div>
  );
}
