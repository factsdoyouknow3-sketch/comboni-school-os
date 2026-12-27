"use client";

import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ══════════════════════════════════════════════════════════════
   COMBONI SCULPT KIT — the Student Mode component family.
   Every student screen composes from these primitives. Materials:
   plate (raised) · well (recessed) · night (navy) · gem (icon
   object) · key (extruded button). Geometry: asymmetric slabs
   (s1–s5), arcs, flags, capsules, cut corners. One accent world
   per screen section, set via <Scaffold accent="teal">.
   ══════════════════════════════════════════════════════════════ */

export type Tone = "teal" | "violet" | "gold" | "coral" | "magenta" | "blue" | "green" | "night";

/** Map an accent tone to its world class. */
export function toneClass(tone: Tone): string {
  return `sc-acc-${tone}`;
}

/** Set an arbitrary hex accent (subject colors) as CSS vars. */
export function accVars(color: string): React.CSSProperties {
  return {
    "--sc-acc": color,
    "--sc-acc-2": `color-mix(in srgb, ${color} 60%, #fff)`,
    "--sc-acc-ink": color,
  } as React.CSSProperties;
}

/* ────────────────────────────────────────────────────────────
   SCAFFOLD — the screen canvas. Mobile-first column, accent world.
   <Scaffold accent="teal">…</Scaffold>
   ──────────────────────────────────────────────────────────── */
export function Scaffold({ accent = "gold", className, children }: {
  accent?: Tone; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={cn("relative mx-auto w-full max-w-[440px] px-4 pb-8 pt-3", toneClass(accent), className)}>
      {children}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   SCREEN HEAD — the signature page masthead. An offset gold
   rule, an overline whisper, a display title, and a floating
   action key pinned to the top right.
   ──────────────────────────────────────────────────────────── */
export function ScreenHead({ overline, title, action, tone = "gold" }: {
  overline: string; title: string; action?: React.ReactNode; tone?: Tone;
}) {
  return (
    <header className="sc-in sc-in-1 relative mb-5 pt-1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("sc-label", toneClass(tone))} style={{ color: "var(--sc-acc-ink)" }}>{overline}</p>
          <h1 className="sc-display mt-1.5 text-[clamp(1.7rem,7vw,2.1rem)] leading-[1.02] text-[color:var(--sc-ink)]">
            {title}
          </h1>
        </div>
        {action && <div className="shrink-0 pt-1">{action}</div>}
      </div>
      <div className="mt-3 flex items-center gap-2" aria-hidden>
        <span className="sc-rule" />
        <span className="sc-engrave-line flex-1" />
        <span className="sc-emboss" style={{ width: 6, height: 6, borderRadius: 2, background: "var(--sc-acc)" }} />
      </div>
    </header>
  );
}

/* ────────────────────────────────────────────────────────────
   GEM — the 3D icon object. A milled tile with a gloss arc.
   <Gem icon={BookOpen} size="lg" on />
   `on` = colored body; default = ivory body, accent-colored glyph.
   ──────────────────────────────────────────────────────────── */
const GEM_SIZES = {
  xs: 30, sm: 38, md: 46, lg: 54, xl: 64,
} as const;
export type GemSize = keyof typeof GEM_SIZES;

export function Gem({ icon: Icon, size = "md", on = false, className, style, stroke = 1.9 }: {
  icon: LucideIcon; size?: GemSize; on?: boolean; className?: string;
  style?: React.CSSProperties; stroke?: number;
}) {
  const px = GEM_SIZES[size];
  const glyph = Math.round(px * 0.44);
  return (
    <span
      aria-hidden
      className={cn("sc-gem", on && "sc-gem-on", className)}
      style={{ width: px, height: px, ...style }}
    >
      <Icon width={glyph} height={glyph} strokeWidth={stroke} style={{ position: "relative", zIndex: 1 }} />
    </span>
  );
}

/* ────────────────────────────────────────────────────────────
   PLATE — a raised milled surface. Geometry via `shape`.
   <Plate shape="s1" night className="p-4">…
   ──────────────────────────────────────────────────────────── */
export type PlateShape =
  | "s1" | "s2" | "s3" | "s4" | "s5"
  | "arc-t" | "arc-b" | "capsule" | "flag" | "flag-r" | "eye"
  | "cut-tr" | "cut-bl" | "cut-both" | "cut-step" | "notch";

export function Plate({ shape = "s1", night = false, elev = "md", className, style, children, ...rest }: {
  shape?: PlateShape; night?: boolean; elev?: "sm" | "md" | "lg";
  className?: string; style?: React.CSSProperties; children?: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "style" | "children">) {
  const isCut = shape.startsWith("cut-") || shape === "notch";
  return (
    <div
      {...rest}
      className={cn(
        isCut && "sc-drop-2",
        !night && "sc-plate", night && "sc-night",
        elev === "sm" && !night && "sc-plate-sm",
        elev === "lg" && !night && "sc-plate-lg",
        `sc-${shape}`, className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   WELL — a recessed socket. Embed metrics, chips, day-strips.
   ──────────────────────────────────────────────────────────── */
export function Well({ shape = "capsule", shallow = false, className, style, children }: {
  shape?: PlateShape; shallow?: boolean; className?: string; style?: React.CSSProperties; children?: React.ReactNode;
}) {
  return (
    <div
      className={cn("sc-well", shallow && "sc-well-shallow", `sc-${shape}`, className)}
      style={style}
    >
      {children}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   KEY — the physically extruded button. Variants:
   · gold    — champagne primary action
   · night   — navy action on dark panels
   · plate   — ivory secondary
   ──────────────────────────────────────────────────────────── */
export function Key({ variant = "plate", shape = "s1", className, children, ...rest }: {
  variant?: "gold" | "night" | "plate"; shape?: PlateShape;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={cn(
        "sc-key sc-focus relative inline-flex items-center justify-center gap-2 font-semibold",
        variant === "gold" && "sc-key-gold",
        variant === "night" && "sc-key-night",
        `sc-${shape}`, className,
      )}
    >
      {children}
    </button>
  );
}

/* ────────────────────────────────────────────────────────────
   PIN — a detached floating count badge (notifications).
   ──────────────────────────────────────────────────────────── */
export function Pin({ count, className, style }: { count: number; className?: string; style?: React.CSSProperties }) {
  if (count <= 0) return null;
  return <span className={cn("sc-pin", className)} style={style}>{count > 9 ? "9+" : count}</span>;
}

/* ────────────────────────────────────────────────────────────
   CHIPS — extruded (raised) and recessed (quiet) labels.
   ──────────────────────────────────────────────────────────── */
export function Chip({ className, style, children }: {
  className?: string; style?: React.CSSProperties; children: React.ReactNode;
}) {
  return <span className={cn("sc-chip", className)} style={style}>{children}</span>;
}
export function ChipIn({ className, style, children }: {
  className?: string; style?: React.CSSProperties; children: React.ReactNode;
}) {
  return <span className={cn("sc-chip-in sc-label", className)} style={style}>{children}</span>;
}

/* ────────────────────────────────────────────────────────────
   RAIL — an asymmetric section header: gold rule stub,
   display title, optional trailing key.
   ──────────────────────────────────────────────────────────── */
export function Rail({ title, hint, action, className }: {
  title: string; hint?: string; action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("mb-3 mt-6 flex items-end justify-between gap-3", className)}>
      <div className="flex items-center gap-2.5">
        <span className="sc-rule" style={{ width: 18, height: 14 }} aria-hidden />
        <div>
          <h2 className="sc-display text-[16.5px] leading-none text-[color:var(--sc-ink)]">{title}</h2>
          {hint && <p className="sc-data mt-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[color:var(--sc-ink-faint)]">{hint}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   ENGRAVE — the inset numeral. Big engraved numbers live in
   wells; small ones on plates. <Engrave value={92} unit="%" />
   ──────────────────────────────────────────────────────────── */
export function Engrave({ value, unit, size = "lg", className, style }: {
  value: React.ReactNode; unit?: string; size?: "sm" | "md" | "lg" | "xl"; className?: string; style?: React.CSSProperties;
}) {
  const map = { sm: "text-[20px]", md: "text-[28px]", lg: "text-[38px]", xl: "text-[52px]" } as const;
  return (
    <span className={cn("sc-engrave inline-flex items-baseline leading-none", map[size], className)} style={style}>
      {value}
      {unit && <span className="ml-0.5 text-[0.42em] font-bold">{unit}</span>}
    </span>
  );
}

/* ────────────────────────────────────────────────────────────
   DIAL — a circular instrument: recessed socket + raised ring
   + engraved center. <Dial value={93} label="93%" sub="present" />
   ──────────────────────────────────────────────────────────── */
export function Dial({ value, size = 104, stroke = 9, label, sub, className, style, onClick, ariaLabel }: {
  value: number; size?: number; stroke?: number; label?: React.ReactNode; sub?: string;
  className?: string; style?: React.CSSProperties; onClick?: () => void; ariaLabel?: string;
}) {
  const r = (size - stroke * 2) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, value));
  const reduce = useReducedMotion();
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn("relative inline-grid place-items-center", onClick && "sc-press sc-focus", className)}
      style={{ width: size, height: size, ...style }}
    >
      <span className="sc-dial absolute inset-0" aria-hidden />
      <svg width={size} height={size} className="absolute -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sc-well-deep)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="var(--sc-acc)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c}
          style={{
            transition: reduce ? undefined : "stroke-dashoffset 900ms cubic-bezier(.2,.85,.25,1)",
            filter: "drop-shadow(0 1px 1px rgba(35,30,14,.25))",
          }}
        />
      </svg>
      <span className="relative z-10 flex flex-col items-center leading-none">
        {label !== undefined && <span className="sc-engrave text-[22px]">{label}</span>}
        {sub && <span className="sc-label mt-1 text-[7.5px] text-[color:var(--sc-ink-faint)]">{sub}</span>}
      </span>
    </Tag>
  );
}

/* ────────────────────────────────────────────────────────────
   TROUGH — the inset progress gauge with a raised fill.
   <Trough value={68} /> — inherits accent world.
   ──────────────────────────────────────────────────────────── */
export function Trough({ value, height = 8, className, style }: {
  value: number; height?: number; className?: string; style?: React.CSSProperties;
}) {
  const pct = Math.min(100, Math.max(0, value));
  const reduce = useReducedMotion();
  return (
    <div className={cn("sc-trough relative w-full overflow-hidden", className)} style={{ height, ...style }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div
        className="sc-trough-fill h-full"
        style={{
          width: `${pct}%`,
          transition: reduce ? undefined : "width 900ms cubic-bezier(.2,.85,.25,1)",
        }}
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   PRESS — a framer-motion tap wrapper for gem/plate buttons.
   ──────────────────────────────────────────────────────────── */
export function Press({ children, className, ...rest }: {
  children: React.ReactNode; className?: string;
} & Omit<HTMLMotionProps<"button">, "children">) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      whileTap={reduce ? undefined : { scale: 0.97, y: 1 }}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className={cn("sc-press sc-focus text-left", className)}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

/* ────────────────────────────────────────────────────────────
   STATES — loading / empty / error, sculpted.
   ──────────────────────────────────────────────────────────── */
export function ScSkeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={cn("sc-well-shallow animate-pulse rounded-2xl", className)} style={{ background: "var(--sc-well)", ...style }} />;
}

export function ScEmpty({ icon: Icon, title, hint, action }: {
  icon: LucideIcon; title: string; hint?: string; action?: React.ReactNode;
}) {
  return (
    <div className="sc-in flex flex-col items-center gap-3.5 px-6 py-12 text-center">
      <span className="sc-gem" style={{ width: 60, height: 60 }}>
        <Icon className="relative z-10 h-6 w-6 text-[color:var(--sc-ink-faint)]" strokeWidth={1.8} />
      </span>
      <div>
        <p className="sc-display text-[17px] text-[color:var(--sc-ink)]">{title}</p>
        {hint && <p className="mt-1.5 max-w-[26ch] text-[11.5px] font-medium leading-relaxed text-[color:var(--sc-ink-soft)]">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function ScError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="sc-in sc-acc-coral flex flex-col items-center gap-3.5 px-6 py-12 text-center">
      <span className="sc-gem sc-gem-on" style={{ width: 60, height: 60, ["--sc-acc" as string]: "var(--sc-coral)" }}>
        <svg viewBox="0 0 24 24" className="relative z-10 h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
          <path d="M12 8v5M12 16.5v.01M10.3 3.9 2.4 17.4a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        </svg>
      </span>
      <div>
        <p className="sc-display text-[17px] text-[color:var(--sc-ink)]">Something went wrong</p>
        <p className="mt-1.5 text-[11.5px] font-medium text-[color:var(--sc-ink-soft)]">{message}</p>
      </div>
      {onRetry && (
        <Key variant="gold" onClick={onRetry} className="px-5 py-2.5 text-[12.5px]">Try again</Key>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   DAY STRIP — the weekday sockets (timetable + home).
   The selected day rises as a gold key.
   ──────────────────────────────────────────────────────────── */
export function DayStrip({ days, active, onSelect }: {
  days: { idx: number; label: string; count?: number }[]; active: number; onSelect?: (idx: number) => void;
}) {
  return (
    <div className="sc-well sc-capsule flex items-center gap-1 p-1.5">
      {days.map((d) => {
        const on = d.idx === active;
        return (
          <button
            key={d.idx}
            onClick={() => onSelect?.(d.idx)}
            aria-label={`Day ${d.label}`}
            aria-current={on ? "date" : undefined}
            className={cn(
              "sc-focus relative grid h-9 flex-1 place-items-center rounded-full transition-all",
              on ? "text-white dark:text-[#332406]" : "text-[color:var(--sc-ink-faint)]",
            )}
            style={on ? {
              background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold))",
              boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 2px 0 -1px var(--sc-gold-side), 0 3px 8px -2px rgba(154,115,34,.5)",
            } : undefined}
          >
            <span className="sc-data text-[11px] font-bold">{d.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   ORBIT DOCK — the student bottom navigation object.
   A floating milled dock; the active tab rises out of a socket
   as a gold keycap.
   ──────────────────────────────────────────────────────────── */
export type DockItem = {
  key: string; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }>; badge?: number;
};

export function OrbitDock({ items, active, onSelect }: {
  items: DockItem[]; active: string; onSelect: (key: string) => void;
}) {
  const activeIdx = Math.max(0, items.findIndex((i) => i.key === active));
  const colW = 100 / items.length;
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40" style={{ padding: "0 14px max(10px, env(safe-area-inset-bottom))" }} aria-label="Primary">
      <div className="sc-dock relative h-[66px]">
        <span
          aria-hidden
          className="sc-dock-socket"
          style={{ left: `calc(${activeIdx * colW}% + ${colW / 2}% - 28px)` }}
        />
        <div className="relative grid h-full" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((item, i) => {
            const on = i === activeIdx;
            const Icon = item.icon;
            if (on) {
              return (
                <button
                  key={item.key}
                  onClick={() => onSelect(item.key)}
                  aria-label={item.label}
                  aria-current="page"
                  className="sc-focus relative grid place-items-center"
                >
                  <span className="sc-dock-key -translate-y-[7px]">
                    <Icon className="h-[21px] w-[21px]" strokeWidth={2} style={{ position: "relative", zIndex: 1 }} />
                  </span>
                  <span className="sc-data absolute bottom-[9px] text-[8px] font-extrabold uppercase tracking-[0.14em] text-[color:var(--sc-gold)]">
                    {item.label}
                  </span>
                </button>
              );
            }
            return (
              <button
                key={item.key}
                onClick={() => onSelect(item.key)}
                aria-label={item.label}
                className="sc-dock-tab sc-focus relative grid place-items-center"
              >
                <span className="relative grid place-items-center">
                  <Icon className="h-[20px] w-[20px]" strokeWidth={1.9} />
                  <Pin count={item.badge ?? 0} className="absolute -right-2.5 -top-1.5" />
                </span>
                <span className="sc-data absolute bottom-[9px] text-[8px] font-bold uppercase tracking-[0.12em]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
