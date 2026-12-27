"use client";
import "./os.css";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, X, Check, Copy, Loader2, Eye, EyeOff, RotateCw, type LucideIcon } from "lucide-react";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";

/* ============================================================
   JELLY CLAY KIT — shared primitives of Director Mode v7.
   Champagne Pearl (light) / Obsidian Lantern (dark).
   Every surface derives from os.css zone tokens.
   ============================================================ */

export type Zone = "emerald" | "jade" | "teal" | "cyan" | "gold" | "saffron" | "coral" | "apricot" | "tangerine" | "ruby" | "plum" | "orchid" | "rose" | "lime";

/** wrap any subtree in a zone accent world */
export function Zone({ z, className, children, style }: { z: Zone; className?: string; children: ReactNode; style?: CSSProperties }) {
  return <div className={cn(`d7-z-${z}`, className)} style={style}>{children}</div>;
}

/* ---------- the huge tilted watermark icon ---------- */
export function Watermark({ icon: Icon, size = 130, className }: { icon: LucideIcon; size?: number; className?: string }) {
  return <Icon className={cn("d7-watermark", className)} size={size} strokeWidth={1.4} aria-hidden />;
}

/* ---------- wave-cut clay panel ---------- */
export function Card({ className, children, style, radius }: { className?: string; children: ReactNode; style?: CSSProperties; radius?: "leaf" | "mirror" | "chamfer" | "pod" | "squircle" | "stadium" }) {
  return <div className={cn("d7-clay", radius && `d7-r-${radius}`, className)} style={style}>{children}</div>;
}

/* ---------- satin glass panel ---------- */
export function GlassCard({ className, children, style, radius }: { className?: string; children: ReactNode; style?: CSSProperties; radius?: "leaf" | "mirror" | "chamfer" | "pod" | "squircle" | "stadium" }) {
  return <div className={cn("d7-glass", radius && `d7-r-${radius}`, className)} style={style}>{children}</div>;
}

/* ---------- hero jewel dome card ---------- */
export function HeroCard({ className, children, style, radius }: { className?: string; children: ReactNode; style?: CSSProperties; radius?: "leaf" | "mirror" | "chamfer" | "pod" | "squircle" | "stadium" }) {
  return <div className={cn("d7-hero", radius && `d7-r-${radius}`, className)} style={style}>{children}</div>;
}

/* ---------- the 3D key (pill button) ---------- */
export function Key({
  children, className, acc, onClick, type = "button", disabled, title, style, ariaLabel,
}: { children: ReactNode; className?: string; acc?: boolean; onClick?: (e: React.MouseEvent) => void; type?: "button" | "submit"; disabled?: boolean; title?: string; style?: CSSProperties; ariaLabel?: string }) {
  return (
    <button
      type={type}
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      style={style}
      className={cn("d7-key", acc && "d7-key-acc", disabled && "opacity-50 pointer-events-none", className)}
    >
      {children}
    </button>
  );
}

/* ---------- glossy jelly-gel medallion (the dome icon) ---------- */
export function Gel({ icon: Icon, size = 46, className, proud, radius }: { icon: LucideIcon; size?: number; className?: string; proud?: boolean; radius?: number }) {
  return (
    <span
      className={cn("d7-gel", proud && "d7-gel-proud", className)}
      style={{ width: size, height: size, ...(radius != null ? { borderRadius: radius } : {}) }}
    >
      <Icon size={Math.round(size * 0.44)} strokeWidth={2.1} style={{ position: "relative", zIndex: 2 }} />
    </span>
  );
}

/* ---------- gel pod with arbitrary content ---------- */
export function GelPod({ children, size = 42, className, style }: { children: ReactNode; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={cn("d7-gel-pod", className)} style={{ width: size, height: size, ...style }}>
      {children}
    </span>
  );
}

/* ---------- chip ---------- */
export function Chip({ children, className, plain }: { children: ReactNode; className?: string; plain?: boolean }) {
  return <span className={cn("d7-chip", plain && "d7-chip-plain", className)}>{children}</span>;
}

/* ---------- avatar ---------- */
const AV_GRADIENTS: Record<string, string> = {
  coral: "linear-gradient(160deg,#fda4af,#e11d48)", emerald: "linear-gradient(160deg,#6ee7b7,#0d9488)",
  gold: "linear-gradient(160deg,#fcd34d,#d97706)", plum: "linear-gradient(160deg,#d8b4fe,#7c3aed)",
  teal: "linear-gradient(160deg,#5eead4,#14b8a6)", lime: "linear-gradient(160deg,#bef264,#65a30d)",
  rose: "linear-gradient(160deg,#f9a8d4,#be185d)", tangerine: "linear-gradient(160deg,#fdba74,#ea580c)",
};
export function Avatar({ name, color, size = 40, className }: { name: string; color?: string | null; size?: number; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className={cn("d7-avatar", className)} style={{ width: size, height: size, fontSize: size * 0.36, background: AV_GRADIENTS[color ?? "coral"] ?? AV_GRADIENTS.coral }}>
      {initials}
    </span>
  );
}

/* ---------- search field (recessed glass pill) ---------- */
export function SearchField({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative w-full", className)}>
      <Search size={15} strokeWidth={2.3} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--ink-3)" }} />
      <input
        className="d7-input pl-10"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full transition hover:brightness-95"
          style={{ color: "var(--ink-3)" }}
        >
          <X size={14} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}

/* ---------- ring gauge — thick conic ring, glowing cap,
   floating pill callout, theme-aware track ---------- */
export function RingGauge({
  value, max = 100, size = 84, width = 9, label, sub, digits = 0, className, suffix = "%",
}: { value: number | null; max?: number; size?: number; width?: number; label?: ReactNode; sub?: ReactNode; digits?: number; className?: string; suffix?: string }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={cn("relative grid place-items-center", className)} style={{ width: size, height: size }}>
      <span
        className="d7-ring"
        style={{ position: "absolute", inset: 0, "--pct": pct, "--ring-w": `${width}px` } as CSSProperties}
        aria-hidden
      />
      <span className="relative z-[1] flex flex-col items-center leading-none">
        <span className="d7-data font-bold" style={{ fontSize: size * 0.24, color: "var(--ink)" }}>
          {value == null ? "—" : value.toFixed(digits)}{suffix}
        </span>
        {label != null && <span className="d7-label mt-0.5" style={{ fontSize: Math.max(7, size * 0.09) }}>{label}</span>}
        {sub != null && <span style={{ fontSize: Math.max(7, size * 0.1) }} className="font-bold">{sub}</span>}
      </span>
    </div>
  );
}

/* ---------- sparkline footer (embedded trend line) ---------- */
export function Sparkline({ points, className, height = 30 }: { points: number[]; className?: string; height?: number }) {
  const gid = useSafeId("spark");
  if (points.length < 2) return null;
  const W = 120;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(max - min, 0.001);
  const step = W / (points.length - 1);
  const y = (v: number) => height - 3 - ((v - min) / span) * (height - 6);
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"} ${i * step} ${y(p)}`).join(" ");
  const fill = `${d} L ${W} ${height} L 0 ${height} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className={cn("d7-spark", className)} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--a)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--a)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={fill} fill={`url(#${gid})`} className="d7-spark-fill" />
      <path d={d} className="d7-spark-line" />
    </svg>
  );
}

/* ---------- popup: centered bokeh modal, internal scroll, focus-trapped ---------- */
export function Popup({
  open, onClose, title, medallion: Icon, zone, actions, children, width, bare, gelSize = 46,
}: { open: boolean; onClose: () => void; title?: ReactNode; medallion?: LucideIcon; zone?: Zone; actions?: ReactNode; children: ReactNode; width?: number; bare?: boolean; gelSize?: number }) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    /* the portal escapes the shell's .d7 root, so the popup must
       re-mount its own token scope or every clay material inside
       collapses to un-themed document defaults */
    <Zone z={zone ?? "emerald"} className="d7 d7-host">
      <div className="d7-pop-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-label={typeof title === "string" ? title : "Dialog"}
          className="d7-pop"
          style={width ? { width: `min(${width}px, 100%)` } : undefined}
        >
          {!bare && (
            <div className="d7-popup-head">
              {Icon && <Gel icon={Icon} size={gelSize} proud />}
              <div className="min-w-0 flex-1">
                {typeof title === "string" ? <h2 className="d7-display break-words text-[1.02rem] leading-tight sm:text-[1.3rem]">{title}</h2> : title}
              </div>
              {actions}
              <button type="button" onClick={onClose} aria-label="Close" className="d7-key d7-key-round h-10 w-10 shrink-0">
                <X size={17} strokeWidth={2.5} />
              </button>
            </div>
          )}
          <div className="d7-popup-body">{children}</div>
        </div>
      </div>
    </Zone>,
    document.body,
  );
}

/* ============================================================
   CHART PRIMITIVES — colorful 3D physics
   ============================================================ */

/** interpolate two hex colors */
function lerpHex(a: string, b: string, t: number): string {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** 3-stop palette interpolation for a set of N bars */
export function palette3(start: string, mid: string, end: string, n: number, i: number): [string, string] {
  const t = n <= 1 ? 0 : i / (n - 1);
  if (t <= 0.5) return [lerpHex(start, mid, t * 2), lerpHex(lerpHex(start, mid, t * 2), mid, Math.max(0, t * 2 - 0.18))];
  return [lerpHex(mid, end, (t - 0.5) * 2), lerpHex(mid, lerpHex(mid, end, (t - 0.5) * 2), (t - 0.5) * 2 + 0.18)];
}

/** horizontal ranked cylinder list — compact boards */
export function RankCylinders({
  data, palette, suffix = "", max, showRank = true, labelWidth,
}: {
  data: { label: string; value: number; sub?: string; id?: string }[];
  palette: [string, string][] | { start: string; mid: string; end: string };
  suffix?: string;
  max?: number;
  showRank?: boolean;
  labelWidth?: number;
}) {
  const n = data.length;
  const top = Math.max(max ?? 0, ...data.map((d) => d.value), 1);
  return (
    <div className="space-y-2.5">
      {data.length === 0 && <p className="py-6 text-center text-[0.85rem] font-medium" style={{ color: "var(--ink-3)" }}>No records yet</p>}
      {data.map((d, i) => {
        const [c1, c2] = Array.isArray(palette)
          ? palette[i % palette.length]
          : palette3(palette.start, palette.mid, palette.end, Math.max(n, 2), i);
        return (
          <div key={`${d.id ?? d.label}-${i}`} className="flex items-center gap-2.5">
            {showRank && <span className="d7-data w-6 shrink-0 text-center text-[0.76rem] font-bold" style={{ color: i < 3 ? "var(--a-ink)" : "var(--ink-3)" }}>{i + 1}</span>}
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className={cn("truncate text-[0.86rem] font-bold", labelWidth && "flex-none")} style={{ color: "var(--ink)", ...(labelWidth ? { width: labelWidth } : {}) }}>{d.label}</span>
                <span className="d7-data shrink-0 text-[0.8rem] font-bold" style={{ color: "var(--a-ink)" }}>
                  {Math.round(d.value * 10) / 10}{suffix}
                </span>
              </div>
              <div className="d7-hcyl" style={{ "--c1": c1, "--c2": c2, width: `${Math.max(3, (d.value / top) * 100)}%` } as CSSProperties} />
              {d.sub && <p className="mt-0.5 text-[0.66rem] font-semibold" style={{ color: "var(--ink-3)" }}>{d.sub}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** the school-analysis showcase frame: glass frame, centered underlined title */
export function Showcase({ title, paletteStart, paletteMid, paletteEnd, children }: { title: string; paletteStart: string; paletteMid: string; paletteEnd: string; children: ReactNode }) {
  return (
    <section className="d7-showcase">
      <div className="relative z-[1]">
        <h3 className="d7-display text-center text-[1.1rem] sm:text-[1.25rem]" style={{ color: "var(--ink)" }}>{title}</h3>
        <div className="d7-underline-pill" style={{ "--c1": paletteStart, "--c2": paletteEnd } as CSSProperties} aria-hidden />
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

/* ============================================================
   FIVE DISTINCT CHART STYLES — School Analysis showcase.
   Each board is a genuinely different data-viz language:
   cylinder columns · lollipop dot-stems · segmented pill
   gauges · stepped ribbon-area · radial arc rings.
   ============================================================ */

type ChartRow = { label: string; value: number; sub?: string; id?: string };

/** 1 — VERTICAL 3D CYLINDER COLUMNS (emerald → gold). */
export function CylinderColumns({ data, max, suffix = "", height = 190, colors, legend }: { data: ChartRow[]; max?: number; suffix?: string; height?: number; colors?: [string, string][]; legend?: boolean }) {
  const n = data.length;
  const top = Math.max(max ?? 0, ...data.map((d) => d.value), 1);
  if (n === 0) return <p className="py-6 text-center text-[0.85rem] font-medium" style={{ color: "var(--ink-3)" }}>No records yet</p>;
  const pillMode = n <= 6 && !legend;
  return (
    <div role="img" aria-label="Ranked cylinder columns">
      <div className="flex items-end justify-between gap-1.5 sm:gap-2" style={{ height }}>
        {data.map((d, i) => {
          const [c1, c2] = colors?.[i] ?? palette3("#6ee7b7", "#a3e635", "#fbbf24", Math.max(n, 2), i);
          const h = Math.max(10, (d.value / top) * 100);
          return (
            <div key={`${d.id ?? d.label}-${i}`} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              {pillMode && (
                <span className="d7-cyl-pill pointer-events-none absolute z-[3] -translate-x-1/2 left-1/2 whitespace-nowrap" style={{ bottom: `calc(${h}% + 26px)` }}>
                  {Math.round(d.value * 10) / 10}{suffix}
                </span>
              )}
              {!pillMode && (
                <span className="d7-data mb-1 whitespace-nowrap text-[0.6rem] font-extrabold" style={{ color: "var(--ink)" }}>
                  {Math.round(d.value)}{suffix}
                </span>
              )}
              <div
                className="d7-cyl w-full"
                style={{ height: `${h}%`, "--c1": c1, "--c2": c2 } as CSSProperties}
              />
              <span className="d7-cyl-pool !mt-0" aria-hidden />
              <span className={cn("mt-1.5 text-center font-extrabold leading-tight", legend ? "d7-data w-full text-[0.6rem]" : "mt-1.5 w-full truncate text-[0.58rem] sm:text-[0.66rem]")} style={{ color: "var(--ink-2)" }}>
                {legend ? i + 1 : d.label}
              </span>
            </div>
          );
        })}
      </div>
      {legend && <ChartLegend data={data} suffix={suffix} accent="#059669" />}
    </div>
  );
}

/** compact ranked legend grid shared by the column charts */
function ChartLegend({ data, suffix, accent }: { data: ChartRow[]; suffix?: string; accent: string }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3">
      {data.map((d, i) => (
        <div key={`${d.id ?? d.label}-${i}`} className="flex items-baseline justify-between gap-1.5">
          <span className="flex min-w-0 items-baseline gap-1">
            <span className="d7-data shrink-0 text-[0.62rem] font-bold" style={{ color: accent }}>{i + 1}</span>
            <span className="truncate text-[0.74rem] font-bold" style={{ color: "var(--ink)" }}>{d.label}</span>
          </span>
          <span className="d7-data shrink-0 text-[0.7rem] font-bold" style={{ color: "var(--a-ink)" }}>{Math.round(d.value * 10) / 10}{suffix}</span>
        </div>
      ))}
    </div>
  );
}

/** 2 — LOLLIPOP DOT-STEM (coral → crimson). */
export function LollipopChart({ data, max, suffix = "", legend }: { data: ChartRow[]; max?: number; suffix?: string; legend?: boolean }) {
  const n = data.length;
  const top = Math.max(max ?? 0, ...data.map((d) => d.value), 1);
  if (n === 0) return <p className="py-6 text-center text-[0.85rem] font-medium" style={{ color: "var(--ink-3)" }}>No records yet</p>;
  return (
    <div role="img" aria-label="Lollipop dot-stem chart">
      <div className="flex items-end justify-between gap-1.5 sm:gap-2.5" style={{ height: 170 }}>
        {data.map((d, i) => {
          const [c1, c2] = palette3("#fda4af", "#f43f5e", "#9f1239", Math.max(n, 2), i);
          const h = Math.max(6, (d.value / top) * 100);
          return (
            <div key={`${d.id ?? d.label}-${i}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              <span className="d7-cyl-pill pointer-events-none z-[3] mb-1.5 whitespace-nowrap">{Math.round(d.value * 10) / 10}{suffix}</span>
              <span className="d7-lolli-bead" style={{ "--c1": c1, "--c2": c2 } as CSSProperties} aria-hidden />
              <span className="d7-lolli-stem" style={{ height: `calc(${h}% - 22px)`, "--c2": c2 } as CSSProperties} aria-hidden />
              <span className={cn("mt-1.5 text-center font-extrabold leading-tight", legend ? "d7-data w-full text-[0.6rem]" : "w-full truncate text-[0.58rem] sm:text-[0.66rem]")} style={{ color: "var(--ink-2)" }}>
                {legend ? i + 1 : d.label}
              </span>
            </div>
          );
        })}
      </div>
      {legend && <ChartLegend data={data} suffix={suffix} accent="#e11d48" />}
    </div>
  );
}

/** 3 — SEGMENTED PILL GAUGES (ruby → plum). */
export function PillGauges({ data, max, suffix = "" }: { data: ChartRow[]; max?: number; suffix?: string }) {
  const n = data.length;
  const top = Math.max(max ?? 0, ...data.map((d) => d.value), 1);
  const SEGS = 10;
  if (n === 0) return <p className="py-6 text-center text-[0.85rem] font-medium" style={{ color: "var(--ink-3)" }}>No records yet</p>;
  return (
    <div className="space-y-2.5" role="img" aria-label="Segmented pill gauges">
      {data.map((d, i) => {
        const [c1, c2] = palette3("#f43f5e", "#e879f9", "#7c3aed", Math.max(n, 2), i);
        const filled = Math.round((d.value / top) * SEGS);
        return (
          <div key={`${d.id ?? d.label}-${i}`} className="flex items-center gap-2.5">
            <span className="d7-data w-5 shrink-0 text-center text-[0.72rem] font-bold" style={{ color: i < 3 ? "var(--a-ink)" : "var(--ink-3)" }}>{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="truncate text-[0.84rem] font-bold" style={{ color: "var(--ink)" }}>{d.label}</span>
                <span className="d7-data shrink-0 text-[0.78rem] font-bold" style={{ color: "var(--a-ink)" }}>{Math.round(d.value * 10) / 10}{suffix}</span>
              </div>
              <div className="d7-gauge" style={{ "--c1": c1, "--c2": c2 } as CSSProperties}>
                {Array.from({ length: SEGS }).map((_, s) => (
                  <span key={s} className="d7-gauge-seg" data-on={s < filled} style={{ "--c1": c1, "--c2": c2 } as CSSProperties} />
                ))}
              </div>
              {d.sub && <p className="mt-0.5 text-[0.64rem] font-semibold" style={{ color: "var(--ink-3)" }}>{d.sub}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** 4 — STEPPED RIBBON-AREA (saffron → tangerine). */
export function RibbonArea({ data, max, suffix = "" }: { data: ChartRow[]; max?: number; suffix?: string }) {
  const gid = useSafeId("ribbon");
  const n = data.length;
  const top = Math.max(max ?? 0, ...data.map((d) => d.value), 1);
  if (n === 0) return <p className="py-6 text-center text-[0.85rem] font-medium" style={{ color: "var(--ink-3)" }}>No records yet</p>;
  const W = 600, H = 150, PAD = 8;
  const stepW = (W - PAD * 2) / n;
  const ys = data.map((d) => H - PAD - (Math.max(d.value, 0.5) / top) * (H - PAD * 2));
  let path = `M ${PAD} ${H - PAD}`;
  ys.forEach((y, i) => {
    const x = PAD + stepW * (i + 0.5);
    path += ` L ${x - stepW / 2} ${ys[i - 1] ?? H - PAD}` + ` L ${x - stepW / 2} ${y}` + ` L ${x + stepW / 2} ${y}`;
  });
  path += ` L ${W - PAD} ${ys[ys.length - 1] ?? H - PAD} L ${W - PAD} ${H - PAD} Z`;
  return (
    <div role="img" aria-label="Stepped ribbon area chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="d7-ribbon-svg" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <path d={path} fill={`url(#${gid})`} />
        <path d={path} fill="none" stroke="#ea580c" strokeWidth="2.5" strokeLinejoin="round" style={{ filter: "drop-shadow(0 2px 4px rgba(234,88,12,.45))" }} />
        {data.map((d, i) => {
          const x = PAD + stepW * (i + 0.5);
          return <circle key={i} cx={x} cy={ys[i]} r="4.5" fill="#fde68a" stroke="#c2410c" strokeWidth="1.6" />;
        })}
      </svg>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3">
        {data.map((d, i) => (
          <div key={`${d.id ?? d.label}-${i}`} className="flex items-baseline justify-between gap-1.5">
            <span className="flex min-w-0 items-baseline gap-1">
              <span className="d7-data shrink-0 text-[0.62rem] font-bold" style={{ color: "#ea580c" }}>{i + 1}</span>
              <span className="truncate text-[0.74rem] font-bold" style={{ color: "var(--ink)" }}>{d.label}</span>
            </span>
            <span className="d7-data shrink-0 text-[0.7rem] font-bold" style={{ color: "var(--a-ink)" }}>{Math.round(d.value * 10) / 10}{suffix}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 5 — RADIAL SEGMENTED DONUT (orchid → rose). */
export function RingChart({ data, max, suffix = "" }: { data: ChartRow[]; max?: number; suffix?: string }) {
  const gid = useSafeId("ring");
  const n = data.length;
  if (n === 0) return <p className="py-6 text-center text-[0.85rem] font-medium" style={{ color: "var(--ink-3)" }}>No records yet</p>;
  const SIZE = 250;
  const C = SIZE / 2;
  const R_OUT = 100, R_IN = 68;
  const weights = data.map((d) => Math.max(d.value, 0.6));
  const cum: number[] = [];
  weights.forEach((w, i) => cum.push((cum[i - 1] ?? 0) + w));
  const total = cum[cum.length - 1] || 1;
  const startOf = (i: number) => -Math.PI / 2 + ((cum[i - 1] ?? 0) / total) * Math.PI * 2;
  const items = data.map((d, i) => {
    const sweep = (weights[i] / total) * Math.PI * 2;
    const a0 = startOf(i);
    const a1 = a0 + sweep - 0.028;
    const mid = a0 + sweep / 2;
    const large = sweep > Math.PI ? 1 : 0;
    const x0 = C + R_OUT * Math.cos(a0), y0 = C + R_OUT * Math.sin(a0);
    const x1 = C + R_OUT * Math.cos(a1), y1 = C + R_OUT * Math.sin(a1);
    const x2 = C + R_IN * Math.cos(a1), y2 = C + R_IN * Math.sin(a1);
    const x3 = C + R_IN * Math.cos(a0), y3 = C + R_IN * Math.sin(a0);
    const path = `M ${x0} ${y0} A ${R_OUT} ${R_OUT} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${R_IN} ${R_IN} 0 ${large} 0 ${x3} ${y3} Z`;
    return { path, mid };
  });
  const totalAbs = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-2" role="img" aria-label="Radial segmented donut chart">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={230} height={230} className="d7-ring-svg">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c084fc" />
            <stop offset="100%" stopColor="#f472b6" />
          </linearGradient>
        </defs>
        {items.map((it, i) => {
          const [c1] = palette3("#c084fc", "#f472b6", "#6b21a8", Math.max(n, 2), i);
          return (
            <path
              key={`${data[i].id ?? data[i].label}-${i}`}
              d={it.path}
              fill={i === 0 ? `url(#${gid})` : c1}
              opacity={i === 0 ? 1 : 0.88 - i * 0.02}
              stroke="var(--card)"
              strokeWidth="1.5"
              style={{ filter: "drop-shadow(0 2px 5px rgba(192,132,252,.35))" }}
            />
          );
        })}
        <circle cx={C} cy={C} r={R_IN - 12} fill="var(--card)" />
        <text x={C} y={C - 8} textAnchor="middle" className="d7-data" fontSize="26" fontWeight="800" fill="var(--ink)">
          {Math.round(totalAbs * 10) / 10}{suffix}
        </text>
        <text x={C} y={C + 14} textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--ink-3)">TOTAL</text>
        {items.map((it, i) => {
          const rr = (R_OUT + R_IN) / 2;
          return (
            <text
              key={`k-${i}`}
              x={C + rr * Math.cos(it.mid)}
              y={C + rr * Math.sin(it.mid) + 3.5}
              textAnchor="middle"
              className="d7-data"
              fontSize="9"
              fontWeight="800"
              fill="#fff"
              style={{ paintOrder: "stroke", stroke: "rgba(76,29,149,.35)", strokeWidth: 2.5 }}
            >
              {i + 1}
            </text>
          );
        })}
      </svg>
      <div className="grid w-full grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3">
        {data.map((d, i) => (
          <div key={`${d.id ?? d.label}-${i}`} className="flex items-baseline justify-between gap-1.5">
            <span className="flex min-w-0 items-baseline gap-1">
              <span className="d7-data shrink-0 text-[0.62rem] font-bold" style={{ color: "#9333ea" }}>{i + 1}</span>
              <span className="truncate text-[0.74rem] font-bold" style={{ color: "var(--ink)" }}>{d.label}</span>
            </span>
            <span className="d7-data shrink-0 text-[0.7rem] font-bold" style={{ color: "var(--a-ink)" }}>{Math.round(d.value * 10) / 10}{suffix}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   THE SIGN-IN CODE PLATE — embossed security well with a
   flush circular Regenerate control. The code never wraps.
   ============================================================ */
export function CodePlate({
  label, code, hidden, onToggle, onRegenerate, regenerating,
}: { label: string; code: string | null; hidden?: boolean; onToggle?: () => void; onRegenerate?: () => void; regenerating?: boolean }) {
  const display = code ? (hidden ? "• • • • • • • •" : code) : "no code";
  return (
    <div className="d7-plate">
      <p className="d7-label mb-2 px-1">{label}</p>
      <div className="d7-plate-well">
        <span className="d7-plate-code">{display}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {onToggle && code && (
            <button type="button" className="d7-key d7-key-round h-9 w-9" onClick={onToggle} aria-label={hidden ? "Reveal code" : "Hide code"}>
              {hidden ? <Eye size={14} strokeWidth={2.4} /> : <EyeOff size={14} strokeWidth={2.4} />}
            </button>
          )}
          {onRegenerate && (
            <button type="button" className={cn("d7-key d7-key-round d7-regen h-9 w-9", regenerating && "d7-regen-spin")} onClick={onRegenerate} aria-label="Regenerate code" disabled={regenerating}>
              <RotateCw size={14} strokeWidth={2.5} />
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

/* ---------- data hooks ---------- */
export function useD7<T>(path: string | null) {
  return useQuery<T>({ queryKey: ["d7", path], queryFn: () => api<T>(path as string), enabled: path != null, staleTime: 10_000, retry: 1 });
}

export function useD7Post<T>() {
  const [state, setState] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null });
  const run = async (fn: () => Promise<T>): Promise<T | null> => {
    setState({ loading: true, error: null });
    try {
      const out = await fn();
      setState({ loading: false, error: null });
      return out;
    } catch (e) {
      setState({ loading: false, error: e instanceof Error ? e.message : "Something went wrong" });
      return null;
    }
  };
  return { ...state, run };
}

/* ---------- copy button ---------- */
export function CopyBtn({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={cn("d7-key d7-key-sm h-8 gap-1.5", className)}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        });
      }}
      aria-label={`Copy ${text}`}
    >
      {copied ? <Check size={12} strokeWidth={2.6} /> : <Copy size={12} strokeWidth={2.6} />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/* ---------- form field ---------- */
export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="d7-label mb-1.5 block px-1">{label}</span>
      {children}
    </label>
  );
}

/* ---------- spinner ---------- */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10" role="status">
      <Loader2 size={22} strokeWidth={2.4} className="animate-spin" style={{ color: "var(--a-ink)" }} />
      {label && <p className="d7-label">{label}</p>}
    </div>
  );
}

/* ---------- empty state ---------- */
export function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="grid place-items-center py-10" style={{ color: "var(--ink-3)" }}>
      <div className="flex flex-col items-center gap-2">
        <span className="d7-well grid h-14 w-14 place-items-center rounded-full">
          <Icon size={22} strokeWidth={1.9} />
        </span>
        <p className="text-[0.85rem] font-medium">{text}</p>
      </div>
    </div>
  );
}

/* ---------- skeleton ---------- */
export function Shimmer({ h = 14, className }: { h?: number; className?: string }) {
  return <div className={cn("d7-shimmer", className)} style={{ height: h }} />;
}

/* ============================================================
   TEXT HELPERS
   ============================================================ */
export function pctText(n: number | null | undefined, digits = 0): string {
  if (n == null || Number.isNaN(n)) return "—";
  return `${n.toFixed(digits)}%`;
}

/** Title-cases SCREAMING-CAPS names without mutating the database. */
export function personName(raw: string | null | undefined): string {
  const t = (raw ?? "").trim();
  if (!t) return t;
  const titleWord = (w: string) =>
    w.toLowerCase().replace(/(^|['’\-])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase());
  return t
    .split(/\s+/)
    .map((w) => (w.length >= 2 && w === w.toUpperCase() && /[A-ZÀ-Ý]/.test(w) ? titleWord(w) : w))
    .join(" ");
}

/** Compact class label: "Grade 12B" → "12B". */
export function shortClass(label: string): string {
  return label.replace(/^Grade\s+/i, "");
}

/** Compact person label: "Wubet Hailu Bekalu" → "Wubet Bekalu". */
export function compactName(raw: string | null | undefined): string {
  const t = personName(raw);
  const words = t.split(/\s+/);
  if (words.length <= 2) return t;
  return `${words[0]} ${words[words.length - 1]}`;
}

export function fmtDay(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtTime(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

/** Ethiopian-calendar year for a Gregorian academic-year start date. */
export function ethiopianYearOf(startISO: string): number {
  const d = new Date(startISO);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  return m >= 9 ? y - 7 : y - 8;
}

/** Title + name without ever doubling the courtesy title. */
export function titledName(title: string | null | undefined, fullName: string): string {
  if (!title) return fullName;
  if (fullName.toLowerCase().startsWith(title.toLowerCase())) return fullName;
  return `${title} ${fullName}`;
}

/** Safe unique id for SVG gradient/clip references. */
export function useSafeId(prefix = "g"): string {
  const raw = useId();
  return `${prefix}-${raw.replace(/[^a-zA-Z0-9]/g, "")}`;
}
