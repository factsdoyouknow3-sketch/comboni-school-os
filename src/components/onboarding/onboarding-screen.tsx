"use client";

/* ============================================================
   ONBOARDING SCREEN — the absolute entry point of Comboni OS.
   DARK OBSIDIAN EDITION.

   Layout (100dvh flex column, never scrolls):
     install — DOWNLOAD APP capsule pinned to the top-right
               corner (luminous violet, shimmer sweep; morphs to
               a calm emerald DOWNLOADED badge once installed).
     header — bold WHITE "Comboni OS" wordmark (strictly NO
               logo icon), then "Welcome to Comboni OS" in
               crisp white and "Explore our digital ecosystem"
               in muted silver/lavender-gray.
     deck   — 9:16 3D layered card fan (flex-1, measured, so
               the card ALWAYS fits — no vertical overflow even
               on iPhone SE class devices). Strictly NO text
               under the cards.
     dots   — pagination pills (8px circles / 24px active
               pill in bright Comboni violet).
     skip   — dark-glass SKIP → capsule, safe-area aware.

   CARD FRAMES (bold luminous borders):
     active  — radius 24px, border 3px solid #8B5CF6, deep
               shadow 0 24px 48px rgba(0,0,0,0.85) + soft
               luminous glow 0 0 32px rgba(139,92,246,0.4)
     side    — radius 22px, border 2px solid rgba(139,92,246,
               0.65), scale 0.84, rotated outward, deep dark
               drop shadows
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
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ONBOARDING_CARDS, type OnboardingCard } from "./onboarding-cards";
import { OnboardingLightbox } from "./onboarding-lightbox";
import { InstallAppButton } from "./install-app-button";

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

/* ---------- dark obsidian palette ---------- */

const PURPLE = "#8B5CF6"; // bright Comboni OS violet
const SUBTITLE_INK = "#A9A1C0"; // muted silver / lavender-gray
const DOT_INACTIVE = "rgba(167, 139, 250, 0.3)";
const OBSIDIAN =
  "linear-gradient(180deg, #060609 0%, #0A0712 46%, #050508 100%)";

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
      className="relative h-dvh w-full touch-none overflow-hidden select-none"
      style={{
        background: OBSIDIAN,
        WebkitTapHighlightColor: "transparent",
      }}
      aria-label="Welcome to Comboni OS"
    >
      {/* ---------- ambient background: obsidian + purple light blooms ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* soft radial purple bloom glowing behind the center card */}
        <div
          className="absolute left-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2"
          style={{
            top: "42%",
            background:
              "radial-gradient(closest-side, rgba(139, 92, 246, 0.22), rgba(139, 92, 246, 0.07) 52%, transparent 78%)",
          }}
        />
        {/* violet light bleeding in from the upper edge */}
        <div
          className="absolute inset-x-0 top-0 h-80"
          style={{
            background:
              "radial-gradient(130% 100% at 50% -25%, rgba(139, 92, 246, 0.16), transparent 62%)",
          }}
        />
        {/* subtle side-edge bleeds */}
        <div
          className="absolute top-[20%] left-[-130px] h-[400px] w-[320px]"
          style={{
            background:
              "radial-gradient(closest-side, rgba(139, 92, 246, 0.13), transparent 72%)",
          }}
        />
        <div
          className="absolute top-[20%] right-[-130px] h-[400px] w-[320px]"
          style={{
            background:
              "radial-gradient(closest-side, rgba(139, 92, 246, 0.13), transparent 72%)",
          }}
        />
      </div>

      {/* ---------- content column ---------- */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col px-6">
        {/* corner — DOWNLOAD APP capsule (top-right, safe-area aware) */}
        <div className="flex shrink-0 justify-end pt-[calc(env(safe-area-inset-top,0px)+10px)] [@media(max-height:720px)]:pt-[calc(env(safe-area-inset-top,0px)+6px)]">
          <InstallAppButton />
        </div>

        {/* header — only the welcome title, no wordmark, no logo */}
        <header className="shrink-0 pt-[max(20px,3dvh)] text-center [@media(max-height:720px)]:pt-[14px]">
          <h1
            className="rise-in font-bricolage font-extrabold tracking-tight"
            style={{
              fontSize: "clamp(1.55rem, 7vw, 2.15rem)",
              lineHeight: 1.1,
              backgroundImage: "linear-gradient(180deg, #FFFFFF 20%, #D8C8FF 62%, #A78BFA 100%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter:
                "drop-shadow(0 0 18px rgba(139, 92, 246, 0.45)) drop-shadow(0 2px 10px rgba(0, 0, 0, 0.4))",
            }}
          >
            Welcome to Comboni OS
          </h1>
          <p
            className="rise-in-1 mt-1.5 font-medium [@media(max-height:720px)]:mt-1"
            style={{ color: SUBTITLE_INK, fontSize: "clamp(0.85rem, 3.4vw, 0.95rem)" }}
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
                style={{ outlineColor: PURPLE }}
              >
                <motion.span
                  className="block rounded-full"
                  animate={{
                    width: i === active ? 24 : 8,
                    height: 8,
                    backgroundColor: i === active ? PURPLE : DOT_INACTIVE,
                  }}
                  transition={SPRING}
                />
              </button>
            ))}
          </div>
        </nav>

        {/* skip — dark-glass capsule, safe-area aware */}
        <div className="shrink-0 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] pt-1 [@media(max-height:720px)]:pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", mass: 1, stiffness: 400, damping: 17 }}
            onClick={onFinish}
            className="mx-auto flex h-[54px] w-[85%] max-w-[360px] items-center justify-center rounded-full border-[1.5px] text-[15px] font-bold tracking-[0.08em] text-white"
            style={{
              borderColor: PURPLE,
              background: "rgba(18, 14, 28, 0.85)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              boxShadow:
                "0 0 26px rgba(139, 92, 246, 0.32), 0 12px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06)",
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
     1. luminous glow layer  — box-shadow 0 0 32px violet,
        opacity fades 1 → 0 as the card leaves the center
     2. frame                — deep dark drop shadow + the
        9:16 artwork (object-cover, overflow hidden)
     3. border overlay       — 3px #8B5CF6 at the center,
        2px rgba(139,92,246,0.65) on the sides, radius 24→22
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

  /* bold luminous border — 3px #8B5CF6 centered, 2px α0.65 on the sides */
  const edge = useTransform(dist, (d) => Math.min(Math.abs(d), 1));
  const borderWidth = useTransform(edge, (a) => `${(3 - a).toFixed(2)}px`);
  const borderColor = useTransform(
    edge,
    (a) => `rgba(139, 92, 246, ${(1 - 0.35 * a).toFixed(3)})`,
  );
  const radius = useTransform(edge, (a) => `${(24 - 2 * a).toFixed(2)}px`);
  /* the center card's soft purple glow (fades out toward the sides) */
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
      {/* 1 — soft luminous purple glow behind the card (center only) */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: glow,
          borderRadius: radius,
          boxShadow: "0 0 32px rgba(139, 92, 246, 0.4)",
        }}
      />
      {/* 2 — the 9:16 frame with the artwork */}
      <motion.div
        className="relative h-full w-full overflow-hidden"
        style={{
          borderRadius: radius,
          boxShadow:
            "0 24px 48px rgba(0, 0, 0, 0.85), 0 8px 20px rgba(0, 0, 0, 0.55)",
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
          style={{ WebkitUserDrag: "none" }}
        />
        {/* subtle top-edge highlight above the artwork */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.14)",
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
