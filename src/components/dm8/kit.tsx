"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronRight, Copy, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
   DM8 KIT — shared primitives of the Director's Mode hardware
   system. Every list keeps Full-Name-First anatomy; every
   metric uses tabular numerals; every scroll owner is single.
   ============================================================ */

/* ---------------- tiny toast bus ---------------- */
type D8Toast = { id: number; title: string; body?: string; tone?: "ok" | "warn" | "risk" };
let toastListeners: ((t: D8Toast) => void)[] = [];
let toastSeq = 1;

export function d8Toast(title: string, body?: string, tone: D8Toast["tone"] = "ok") {
  const t = { id: toastSeq++, title, body, tone };
  toastListeners.forEach((l) => l(t));
}

export function D8ToastHost() {
  const [items, setItems] = useState<D8Toast[]>([]);
  useEffect(() => {
    const on = (t: D8Toast) => {
      setItems((cur) => [...cur.slice(-2), t]);
      setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== t.id)), 2600);
    };
    toastListeners.push(on);
    return () => { toastListeners = toastListeners.filter((l) => l !== on); };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="d8-toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="d8-toast">
          <span
            className="grid size-6 shrink-0 place-items-center rounded-lg"
            style={{
              background: t.tone === "risk" ? "color-mix(in srgb, var(--d8-risk) 18%, transparent)" : t.tone === "warn" ? "color-mix(in srgb, var(--d8-warn) 18%, transparent)" : "color-mix(in srgb, var(--d8-pass) 16%, transparent)",
              color: t.tone === "risk" ? "var(--d8-risk)" : t.tone === "warn" ? "var(--d8-warn)" : "var(--d8-pass)",
            }}
          >
            <Check size={13} strokeWidth={2.6} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-bold" style={{ color: "var(--d8-ink)" }}>{t.title}</span>
            {t.body && <span className="block truncate text-[11px] font-medium" style={{ color: "var(--d8-ink-3)" }}>{t.body}</span>}
          </span>
        </div>
      ))}
    </div>,
    document.body,
  );
}

/* ---------------- clipboard ---------------- */
export async function copyText(value: string, label = "Copied") {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    d8Toast(label, value.length > 42 ? value.slice(0, 42) + "…" : value);
    return true;
  } catch {
    d8Toast("Copy failed", "Long-press to copy manually", "warn");
    return false;
  }
}

/* ---------------- formatters ---------------- */
export const fmtPct = (n: number | null | undefined, dp = 1): string =>
  n == null || Number.isNaN(n) ? "—" : `${n.toFixed(dp)}%`;

export function fmtMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function stripTitle(name: string): string {
  return name.replace(/^(Mr|Sr|Ms|Mrs|Dr)\.?\s+/i, "").trim();
}

export function initialsOf(name: string): string {
  const clean = stripTitle(name);
  return clean.split(/\s+/).slice(0, 2).map((p) => p[0] ?? "").join("").toUpperCase() || "?";
}

export function timeAgo(iso: string | Date): string {
  const t = typeof iso === "string" ? new Date(iso).getTime() : iso.getTime();
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export const dayName = (dow: number) => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dow] ?? "";

/* canonical P1–P7 period grid (school day: 07:30 → 15:50) */
export const PERIODS: { p: number; start: number; end: number }[] = [
  { p: 1, start: 450, end: 500 },
  { p: 2, start: 510, end: 560 },
  { p: 3, start: 570, end: 620 },
  { p: 4, start: 650, end: 700 },
  { p: 5, start: 710, end: 760 },
  { p: 6, start: 840, end: 890 },
  { p: 7, start: 900, end: 950 },
];

/* ---------------- spec well ---------------- */
export function SpecWell({ icon, children, className, emboss, title }: { icon?: ReactNode; children: ReactNode; className?: string; emboss?: boolean; title?: string }) {
  return (
    <span className={cn("d8-well", className)} data-emboss={emboss || undefined} title={title}>
      {icon}
      {children}
    </span>
  );
}

/* ---------------- hairline ledger strip ---------------- */
export function LedgerStrip({ cells, className }: { cells: { k: string; v: ReactNode }[]; className?: string }) {
  return (
    <div className={cn("d8-ledger", className)} role="group">
      {cells.map((c) => (
        <span key={c.k} className="d8-led-cell">
          <span className="d8-led-k">{c.k}</span>
          <span className="d8-led-v">{c.v}</span>
        </span>
      ))}
    </div>
  );
}

/* ---------------- cabochon medallion ---------------- */
export function Cabochon({ tone = "copper", size, icon, label }: { tone?: "gold" | "copper" | "amber" | "risk" | "silver" | "bronze"; size?: "sm" | "lg"; icon: ReactNode; label?: string }) {
  return (
    <span className="d8-cab" data-tone={tone} data-size={size} role={label ? "img" : undefined} aria-label={label}>
      {icon}
    </span>
  );
}

/* ---------------- stamped square badge ---------------- */
export function SquareBadge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("d8-sq d8-data", className)}>{children}</span>;
}

/* ---------------- status pill ---------------- */
export function Stamp({ tone = "amber", children }: { tone?: "pass" | "risk" | "warn" | "amber" | "copper"; children: ReactNode }) {
  return <span className={cn("d8-stamp", `d8-stamp-${tone}`)} data-tone={tone}>{children}</span>;
}

/* ---------------- name-first row anatomy ---------------- */
/* Line 1: FULL name (min-w-0, wraps to 2 lines before any ellipsis)
   Line 2: middot specs · Right rail: ONE metric + single chevron.
   Banned: two side-by-side icon buttons on a name row.          */
export function NameFirstRow({
  leading, name, specs, metric, metricTone, chevron = true, onClick, className, flat,
}: {
  leading?: ReactNode;
  name: string;
  specs?: ReactNode;
  metric?: ReactNode;
  metricTone?: "pass" | "risk" | "warn" | "amber" | "copper";
  chevron?: boolean;
  onClick?: () => void;
  className?: string;
  flat?: boolean;
}) {
  const flatStr = flat || undefined;
  const inner = (
    <>
      {leading}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="d8-name d8-eth line-clamp-2 w-full text-left leading-snug">{name}</span>
        {specs != null && <span className="d8-sub w-full truncate text-left">{specs}</span>}
      </span>
      {metric != null && (
        <span className="shrink-0">
          {metricTone ? (
            <Stamp tone={metricTone}>{metric}</Stamp>
          ) : (
            <span className="d8-data text-[15px] font-bold" style={{ color: "var(--d8-ink)" }}>{metric}</span>
          )}
        </span>
      )}
      {chevron && onClick && (
        <ChevronRight size={16} strokeWidth={2.6} className="shrink-0" style={{ color: "var(--d8-ink-3)" }} aria-hidden />
      )}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn("d8-row", className)} data-flat={flatStr}>
        {inner}
      </button>
    );
  }
  return (
    <div className={cn("d8-row", className)} data-flat={flatStr}>
      {inner}
    </div>
  );
}

/* ---------------- chart frame (centered, underlined title) ---------------- */
export function ChartFrame({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <figure className="d8-chart-frame">
      <div className="d8-chart-title">
        <h3>{title}</h3>
        <i aria-hidden />
      </div>
      {children}
      {footer != null && <figcaption className="mt-3">{footer}</figcaption>}
    </figure>
  );
}

/* ---------------- ring gauge ---------------- */
export function RingGauge({ value, size = 88, stroke = 7, children, title }: { value: number | null; size?: number; stroke?: number; children?: ReactNode; title?: string }) {
  const gid = useId();
  const r = (size - stroke * 2) / 2;
  const c = 2 * Math.PI * r;
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  const cap = { x: size / 2 + r * Math.cos((pct / 100) * 2 * Math.PI - Math.PI / 2), y: size / 2 + r * Math.sin((pct / 100) * 2 * Math.PI - Math.PI / 2) };
  return (
    <span className="d8-ring" style={{ width: size, height: size }} role="img" aria-label={title ?? `${pct.toFixed(1)} percent`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EA580C" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#FDE68A" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--d8-well)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} style={{ transition: "stroke-dasharray .6s cubic-bezier(.22,1,.36,1)" }} />
        {pct > 2 && <circle cx={cap.x} cy={cap.y} r={stroke * 0.62} fill="#FDE68A" stroke="var(--d8-surface-2)" strokeWidth="1.5" style={{ filter: "drop-shadow(0 0 4px rgba(253,230,138,.9))" }} />}
      </svg>
      <span className="d8-ring-center">{children}</span>
    </span>
  );
}

/* ---------------- beveled pulse bars (G9..G12, All) ---------------- */
export function PulseBars({ data, height = 92 }: { data: { label: string; value: number | null }[]; height?: number }) {
  const vals = data.map((d) => d.value).filter((v): v is number => v != null);
  if (!vals.length) return <div className="d8-zero"><p>No published results yet</p></div>;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(6, max - min); // guaranteed variance
  const hiIdx = data.findIndex((d) => d.value === max);
  return (
    <div className="flex items-end gap-2" style={{ height }} role="img" aria-label="Grade averages chart">
      {data.map((d, i) => {
        const h = d.value == null ? 10 : 18 + Math.round(((d.value - min) / span) * 82);
        return (
          <span key={d.label} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            <span className="d8-vbar-cap">{d.value == null ? "—" : d.value.toFixed(1)}</span>
            <span className="d8-vbar w-full" data-hi={i === hiIdx || undefined} style={{ height: h }} />
            <span className="d8-eyebrow" style={{ fontSize: 9 }}>{d.label}</span>
          </span>
        );
      })}
    </div>
  );
}

/* ---------------- stepped sparkline with glowing nodes ---------------- */
export function Sparkline({ points, width = 300, height = 40, label }: { points: number[]; width?: number; height?: number; label?: string }) {
  const gid = useId();
  if (points.length < 2) return <div className="d8-zero" style={{ padding: 14 }}><p className="text-[11px]">Not enough data yet</p></div>;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1e-6, max - min);
  const stepX = width / (points.length - 1);
  const y = (v: number) => height - 4 - ((v - min) / span) * (height - 10);
  const nodes = points.map((v, i) => ({ x: i * stepX, y: y(v), v }));
  const path = nodes.map((n, i) => (i === 0 ? `M${n.x},${n.y}` : `H${n.x - stepX / 2} V${n.y} H${n.x}`)).join(" ");
  const area = `${path} L${width},${height} L0,${height} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label={label ?? "trend"}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EA580C" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={path} className="d8-spark-line" vectorEffect="non-scaling-stroke" />
      {nodes.map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r="2.6" className="d8-spark-node" />
      ))}
    </svg>
  );
}

/* ---------------- capacity meter ---------------- */
export function Meter({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span className={cn("d8-capbar block", className)} role="img" aria-label={`${value} of ${max}`}>
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

/* ---------------- dot matrix motif ---------------- */
export function DotMatrix({ lit = 4, total = 12 }: { lit?: number; total?: number }) {
  return (
    <span className="d8-dots" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-lit={i < lit || undefined} />
      ))}
    </span>
  );
}

/* ---------------- zero state plate ---------------- */
export function ZeroState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="d8-zero">
      {icon}
      <p className="text-[13px] font-bold" style={{ color: "var(--d8-ink-2)" }}>{title}</p>
      {body && <p className="text-[11.5px]">{body}</p>}
      {action}
    </div>
  );
}

/* ============================================================
   PORTAL SHEET — the universal pop-up contract.
   Top-level portal above the dock: z-[60] scrim, z-[70] dialog,
   pinned header, single scroll body, pinned footer with safe
   area. Never nested inside transformed/clipped cards.
   ============================================================ */
export function PortalSheet({
  open, onClose, eyebrow, title, sub, leading, actions, footer, children, dock, wide,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: ReactNode;
  sub?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  dock?: boolean;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <>
      <div className="d8-scrim" onClick={onClose} aria-hidden />
      <div className="d8-sheet-wrap" data-dock={dock || undefined} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "dialog"}>
        <section className="d8-sheet" style={wide ? { maxWidth: min94(720) } : undefined}>
          <header className="d8-sheet-head">
            {leading}
            <div className="d8-sheet-head-titles">
              {eyebrow && <p className="d8-eyebrow d8-eyebrow-accent">{eyebrow}</p>}
              <h2 className="d8-title d8-eth line-clamp-2 leading-snug" style={{ fontSize: 16 }}>{title}</h2>
              {sub && <p className="d8-sub truncate">{sub}</p>}
            </div>
            {actions}
            <button type="button" className="d8-pod" onClick={onClose} aria-label="Close">
              <X size={16} strokeWidth={2.4} />
            </button>
          </header>
          <div className="d8-sheet-body d8-scroll">{children}</div>
          {footer && <footer className="d8-sheet-foot">{footer}</footer>}
        </section>
      </div>
    </>,
    document.body,
  );
}

function min94(px: number) {
  return typeof window !== "undefined" ? `min(94vw, ${px}px)` : `${px}px`;
}

/* ---------------- shared sheet buttons ---------------- */
export function SheetCTA({ busy, children, onClick, soft, block }: { busy?: boolean; children: ReactNode; onClick?: () => void; soft?: boolean; block?: boolean }) {
  return (
    <button type="button" className="d8-cta" data-soft={soft || undefined} data-block={block || undefined} disabled={busy} onClick={onClick}>
      {busy && <Loader2 size={15} className="d8-spin" />}
      {children}
    </button>
  );
}

export function CopyChip({ value, label }: { value: string; label?: string }) {
  return (
    <button type="button" className="d8-pill" onClick={() => copyText(value, label ?? "Copied")}>
      <Copy size={12} strokeWidth={2.4} /> Copy
    </button>
  );
}

/* ---------------- auto-scroll helper (chat) ---------------- */
export function useAutoScroll<T extends HTMLElement>(dep: unknown) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [dep]);
  return ref;
}
