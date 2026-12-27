"use client";

/* ============================================================
   ONBOARDING LIGHTBOX — fullscreen preview of a card artwork.

   Interactions (all real, no placeholders):
   • Pinch-to-zoom (two pointers) with a proper focal-point
     anchor — the image point under the fingers stays there.
   • One-finger panning while zoomed in (bounds-clamped).
   • Double-tap to zoom to 2.5x at the tap point / reset.
   • Mouse wheel zoom toward the cursor (desktop parity).
   • Backdrop tap / Esc / 48×48 close button to dismiss.

   Rendering is driven by three motion values (x, y, scale)
   updated imperatively at gesture speed — no per-frame React
   re-renders, everything stays on the GPU compositor.
   ============================================================ */

import { useEffect, useRef } from "react";
import {
  animate,
  motion,
  useMotionValue,
  type MotionValue,
} from "framer-motion";
import { X } from "lucide-react";
import type { OnboardingCard } from "./onboarding-cards";

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const SPRING = { type: "spring" as const, mass: 1, stiffness: 260, damping: 26 };

interface PointerPt {
  x: number;
  y: number;
}

export function OnboardingLightbox({
  card,
  onClose,
}: {
  card: OnboardingCard;
  onClose: () => void;
}) {
  const scale = useMotionValue(1);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  /** active touch pointers for the pinch/pan gesture */
  const pointers = useRef(new Map<number, PointerPt>());

  /** snapshot of the gesture baseline (start of pan or pinch) */
  const base = useRef({
    mode: "idle" as "idle" | "pan" | "pinch",
    scale: 1,
    x: 0,
    y: 0,
    // pinch anchors
    dist: 0,
    midX: 0,
    midY: 0,
    // pan anchor
    startX: 0,
    startY: 0,
    // tap bookkeeping
    tapX: 0,
    tapY: 0,
    tapTime: 0,
    moved: false,
  });

  const lastTap = useRef<{ t: number; x: number; y: number }>({ t: 0, x: 0, y: 0 });

  /* ---------- helpers ---------- */

  const clampPan = (s: number, px: number, py: number) => {
    const el = imgRef.current;
    if (!el) return { x: px, y: py };
    const maxX = Math.max(0, ((s - 1) * el.offsetWidth) / 2);
    const maxY = Math.max(0, ((s - 1) * el.offsetHeight) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, px)),
      y: Math.min(maxY, Math.max(-maxY, py)),
    };
  };

  /** keep the image point under (clientX, clientY) fixed while scaling to s */
  const zoomToFocal = (target: number, clientX: number, clientY: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const r = wrap.getBoundingClientRect();
    const cx = clientX - (r.left + r.width / 2);
    const cy = clientY - (r.top + r.height / 2);
    const s0 = scale.get();
    const t = clampPan(
      target,
      cx - ((cx - x.get()) * target) / s0,
      cy - ((cy - y.get()) * target) / s0,
    );
    animate(x, t.x, SPRING);
    animate(y, t.y, SPRING);
    animate(scale, target, SPRING);
  };

  const resetZoom = () => {
    animate(x, 0, SPRING);
    animate(y, 0, SPRING);
    animate(scale, 1, SPRING);
  };

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /* ---------- desktop wheel zoom (non-passive so we can preventDefault) ---------- */

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s0 = scale.get();
      const factor = Math.exp(-e.deltaY * 0.0016);
      const target = Math.min(MAX_SCALE, Math.max(MIN_SCALE, s0 * factor));
      if (target === s0) return;
      const r = el.getBoundingClientRect();
      const cx = e.clientX - (r.left + r.width / 2);
      const cy = e.clientY - (r.top + r.height / 2);
      if (target <= 1) {
        scale.set(1);
        x.set(0);
        y.set(0);
        return;
      }
      const nx = cx - ((cx - x.get()) * target) / s0;
      const ny = cy - ((cy - y.get()) * target) / s0;
      const t = clampPan(target, nx, ny);
      scale.set(target);
      x.set(t.x);
      y.set(t.y);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scale, x, y]);

  /* ---------- pointer gestures ---------- */

  const capture = (e: React.PointerEvent) => {
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* capture is best-effort; handlers still work without it */
    }
  };

  const midpoint = (): PointerPt & { dist: number } => {
    const [a, b] = [...pointers.current.values()];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    return { x: mx, y: my, dist: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  /** client coords relative to the centered image (its rest center) */
  const relCenter = (px: number, py: number) => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return { x: px - (r.left + r.width / 2), y: py - (r.top + r.height / 2) };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (pointers.current.size >= 2) return; // two fingers is the max we track
    capture(e);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const b = base.current;
    if (pointers.current.size === 1) {
      b.mode = "idle";
      b.moved = false;
      b.tapX = e.clientX;
      b.tapY = e.clientY;
      b.tapTime = performance.now();
      b.startX = e.clientX;
      b.startY = e.clientY;
      b.scale = scale.get();
      b.x = x.get();
      b.y = y.get();
    } else {
      // second finger lands → start a pinch from the current state
      const mid = midpoint();
      b.mode = "pinch";
      b.scale = scale.get();
      b.x = x.get();
      b.y = y.get();
      b.dist = mid.dist;
      const rel = relCenter(mid.x, mid.y);
      b.midX = rel.x;
      b.midY = rel.y;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointers.current.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const b = base.current;

    if (pointers.current.size === 2 && b.mode === "pinch") {
      // ---- pinch: scale around the moving midpoint ----
      const mid = midpoint();
      const k = b.dist > 0 ? mid.dist / b.dist : 1;
      const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, b.scale * k));
      const rel = relCenter(mid.x, mid.y);
      const nx = rel.x - b.midX * (s / b.scale) + b.x;
      const ny = rel.y - b.midY * (s / b.scale) + b.y;
      const t = clampPan(s, nx, ny);
      scale.set(s);
      x.set(t.x);
      y.set(t.y);
      b.moved = true;
      return;
    }

    if (pointers.current.size === 1) {
      const dxTotal = Math.abs(e.clientX - b.startX);
      const dyTotal = Math.abs(e.clientY - b.startY);
      if (b.mode === "idle") {
        // only classify as a pan once the finger really moves
        if (Math.hypot(dxTotal, dyTotal) > 6) {
          if (scale.get() > 1.02) {
            b.mode = "pan";
            b.x = x.get();
            b.y = y.get();
          } else {
            b.moved = true; // zoomed-out single finger = no-op, but kills tap
          }
        }
      }
      if (b.mode === "pan") {
        const t = clampPan(
          scale.get(),
          b.x + (e.clientX - b.startX),
          b.y + (e.clientY - b.startY),
        );
        x.set(t.x);
        y.set(t.y);
        b.moved = true;
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const b = base.current;
    pointers.current.delete(e.pointerId);

    if (pointers.current.size === 1 && b.mode === "pinch") {
      // pinch → one finger: hand over to a pan anchored at the survivor
      const [survivor] = [...pointers.current.values()];
      b.mode = scale.get() > 1.02 ? "pan" : "idle";
      b.startX = survivor.x;
      b.startY = survivor.y;
      b.x = x.get();
      b.y = y.get();
      return;
    }

    if (pointers.current.size === 0) {
      if (b.mode === "pinch") {
        // pinch released — settle
        if (scale.get() <= 1.04) resetZoom();
        else {
          const t = clampPan(scale.get(), x.get(), y.get());
          animate(x, t.x, SPRING);
          animate(y, t.y, SPRING);
        }
        b.mode = "idle";
        return;
      }

      // tap? (short, small movement, single finger from the start)
      const dt = performance.now() - b.tapTime;
      const dist = Math.hypot(e.clientX - b.tapX, e.clientY - b.tapY);
      if (!b.moved && dist < 8 && dt < 300) {
        const now = performance.now();
        const prev = lastTap.current;
        const isDouble =
          now - prev.t < 320 &&
          Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 48;
        if (isDouble) {
          lastTap.current = { t: 0, x: 0, y: 0 };
          if (scale.get() > 1.05) resetZoom();
          else zoomToFocal(DOUBLE_TAP_SCALE, e.clientX, e.clientY);
        } else {
          lastTap.current = { t: now, x: e.clientX, y: e.clientY };
        }
      } else if (scale.get() <= 1.02) {
        // any aborted gesture at rest zoom snaps the image home
        resetZoom();
      }
      b.mode = "idle";
    }
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      base.current.mode = "idle";
      if (scale.get() <= 1.02) resetZoom();
    }
  };

  /* ---------- render ---------- */

  return (
    <motion.div
      className="fixed inset-0 z-[120] flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview — ${card.title}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      style={{
        background: "rgba(15, 10, 25, 0.92)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
      }}
      onClick={(e) => {
        // tap the dimmed area (not the image) to dismiss
        if (e.target === wrapRef.current) onClose();
      }}
    >
      {/* gesture surface: the whole square is the anchor for coords */}
      <div
        ref={wrapRef}
        className="flex h-full w-full touch-none items-center justify-center select-none"
      >
        <motion.img
          ref={imgRef}
          src={card.image}
          alt={card.alt}
          draggable={false}
          decoding="async"
          className="max-h-[86dvh] max-w-[92vw] rounded-xl shadow-[0_40px_90px_rgba(0,0,0,0.55)]"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          style={{ x: x as MotionValue<number>, y: y as MotionValue<number>, scale }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>

      {/* close button — 48×48 hit area, blurred pill, top-right */}
      <button
        type="button"
        autoFocus
        onClick={onClose}
        aria-label="Close preview"
        className="absolute right-4 flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20 active:bg-white/25"
        style={{ top: "calc(env(safe-area-inset-top, 0px) + 16px)" }}
      >
        <X className="h-5 w-5" strokeWidth={2.4} aria-hidden />
      </button>

      {/* caption — the artwork title, quiet and centered at the bottom */}
      <p
        aria-hidden
        className="pointer-events-none absolute inset-x-0 text-center text-[13px] font-medium tracking-wide text-white/60"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 22px)" }}
      >
        {card.title}
      </p>
    </motion.div>
  );
}
