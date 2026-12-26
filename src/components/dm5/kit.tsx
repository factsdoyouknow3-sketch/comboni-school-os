"use client";
import "./os.css";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, X, Check, Copy, Loader2, type LucideIcon } from "lucide-react";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";

/* ============================================================
   AURORA CLAY KIT — shared primitives of Director Mode v5.
   Every surface derives from os.css zone tokens; components
   here are intentionally tiny and composable.
   ============================================================ */

export type Zone = "coral" | "peach" | "mint" | "teal" | "lav" | "turq" | "gold" | "rose";

/** wrap any subtree in a zone accent world */
export function Zone({ z, className, children, style }: { z: Zone; className?: string; children: ReactNode; style?: CSSProperties }) {
  return <div className={cn(`d5-z-${z}`, className)} style={style}>{children}</div>;
}

/* ---------- panels ---------- */
export function ClayPanel({ className, children, style, onClick }: { className?: string; children: ReactNode; style?: CSSProperties; onClick?: () => void }) {
  return (
    <div className={cn("d5-clay", className)} style={style} onClick={onClick}>
      {children}
    </div>
  );
}

/* ---------- the 3D key ---------- */
export function Key({
  children, className, acc, onClick, type = "button", disabled, title, style,
}: { children: ReactNode; className?: string; acc?: boolean; onClick?: (e: React.MouseEvent) => void; type?: "button" | "submit"; disabled?: boolean; title?: string; style?: CSSProperties }) {
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      style={style}
      className={cn("d5-key", acc && "d5-key-acc", disabled && "opacity-50 pointer-events-none", className)}
    >
      {children}
    </button>
  );
}

/* ---------- gem medallion ---------- */
export function Gem({ icon: Icon, size = 46, className }: { icon: LucideIcon; size?: number; className?: string }) {
  return (
    <span className={cn("d5-gem", className)} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.46)} strokeWidth={2.1} />
    </span>
  );
}

/* ---------- the big destination tile ---------- */
export function BigTile({
  gem: Icon, title, meta, className, onClick, compact,
}: { gem: LucideIcon; title: string; meta?: string; className?: string; onClick?: () => void; compact?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn("d5-tile", compact && "py-3", className)}>
      <Gem icon={Icon} size={compact ? 42 : 52} />
      <span className="min-w-0 flex-1">
        <span className={cn("d5-display block truncate", compact ? "text-[1.05rem]" : "text-[1.3rem]")} style={{ color: "var(--a-ink, var(--ink))" }}>{title}</span>
        {meta ? <span className="block truncate text-[0.8rem] font-medium" style={{ color: "var(--ink-2)" }}>{meta}</span> : null}
      </span>
    </button>
  );
}

/* ---------- chip ---------- */
export function Chip({ children, className, plain }: { children: ReactNode; className?: string; plain?: boolean }) {
  return <span className={cn("d5-chip", plain && "d5-chip-plain", className)}>{children}</span>;
}

/* ---------- avatar ---------- */
const AV_COLORS: Record<string, string> = {
  coral: "linear-gradient(160deg,#ff9d6c,#e85d3a)", mint: "linear-gradient(160deg,#8ce6c4,#1f9c7c)",
  lav: "linear-gradient(160deg,#cdb2fa,#7c54d8)", teal: "linear-gradient(160deg,#8fdcd6,#189a94)",
  gold: "linear-gradient(160deg,#f7cf82,#d28f1e)", rose: "linear-gradient(160deg,#f9a9b8,#d84a64)",
  turq: "linear-gradient(160deg,#9adfee,#1f8ba5)", peach: "linear-gradient(160deg,#ffc49b,#e07a2e)",
};
export function Avatar({ name, color, size = 38, className }: { name: string; color?: string | null; size?: number; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className={cn("d5-avatar", className)} style={{ width: size, height: size, fontSize: size * 0.36, background: AV_COLORS[color ?? "coral"] ?? AV_COLORS.coral }}>
      {initials}
    </span>
  );
}

/* ---------- search ---------- */
export function SearchField({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative w-full", className)}>
      <Search size={15} strokeWidth={2.2} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--ink-3)" }} />
      <input
        className="d5-input pl-10"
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
          <X size={14} strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}

/* ---------- popup: centered modal, internal scroll, focus-trapped ---------- */
export function Popup({
  open, onClose, title, gem, zone, actions, children, width, bare,
}: { open: boolean; onClose: () => void; title?: ReactNode; gem?: LucideIcon; zone?: Zone; actions?: ReactNode; children: ReactNode; width?: number; bare?: boolean }) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    /* focus the dialog, then keep Tab cycling inside it */
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select, textarea, [href], [tabindex]:not([tabindex="-1"])',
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
    /* the `d5` class carries the full Aurora Clay token world — clay
       cards, keys, wells, edges, shadows. The portal escapes the shell's
       `.d5` root, so the popup must re-mount its own token scope or
       every material inside (cards, inputs, keys, chips) collapses to
       un-themed document defaults. The wrapper itself paints nothing:
       its only child is a fixed overlay that defines the surface. */
    <Zone z={zone ?? "coral"} className="d5 d5-host">
      <div className="d5-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-label={typeof title === "string" ? title : "Dialog"}
          className="d5-popup"
          style={width ? { width: `min(${width}px, 100%)` } : undefined}
        >
          {!bare && (
            <div className="d5-popup-head">
              {gem && <Gem icon={gem} size={44} />}
              <div className="min-w-0 flex-1">
                {typeof title === "string" ? <h2 className="d5-display truncate text-[1.35rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{title}</h2> : title}
              </div>
              {actions}
              <button type="button" onClick={onClose} aria-label="Close" className="d5-key d5-key-round h-10 w-10 shrink-0">
                <X size={17} strokeWidth={2.4} />
              </button>
            </div>
          )}
          <div className="d5-popup-body">{children}</div>
        </div>
      </div>
    </Zone>,
    document.body,
  );
}

/* ---------- data hooks ---------- */
export function useD5<T>(path: string | null) {
  return useQuery<T>({ queryKey: ["d5", path], queryFn: () => api<T>(path as string), enabled: path != null, staleTime: 10_000, retry: 1 });
}

export function useD5Post<T>() {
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
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  return (
    <button
      type="button"
      aria-label="Copy"
      className={cn("d5-key d5-key-round h-9 w-9", className)}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); } catch { /* clipboard unavailable */ }
        setDone(true);
        if (t.current) clearTimeout(t.current);
        t.current = setTimeout(() => setDone(false), 1400);
      }}
    >
      {done ? <Check size={14} strokeWidth={2.6} style={{ color: "var(--a)" }} /> : <Copy size={14} strokeWidth={2.4} />}
    </button>
  );
}

/* ---------- tiny stat ---------- */
export function Stat({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn("d5-well px-3.5 py-2.5", className)}>
      <p className="d5-label mb-0.5">{label}</p>
      <p className="d5-data text-[1.15rem]" style={{ color: "var(--ink)" }}>{value}</p>
    </div>
  );
}

/* ---------- form field ---------- */
export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="d5-label mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

/* ---------- states ---------- */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-14" style={{ color: "var(--ink-3)" }}>
      <Loader2 size={26} className="animate-spin" style={{ color: "var(--a)" }} />
      {label && <p className="text-[0.85rem] font-medium">{label}</p>}
    </div>
  );
}

export function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      <span className="d5-gem" style={{ width: 54, height: 54, filter: "saturate(0.65) opacity(0.8)" }}>
        <Icon size={24} strokeWidth={2} />
      </span>
      <p className="text-[0.9rem] font-medium" style={{ color: "var(--ink-2)" }}>{text}</p>
    </div>
  );
}

export function Shimmer({ h = 14, className }: { h?: number; className?: string }) {
  return <div className={cn("d5-shimmer", className)} style={{ height: h }} />;
}

/* ============================================================
   CHART PRIMITIVES
   ============================================================ */

/** vertical grade bars — the compact school performance graph */
export function GradeBars({ data, h = 132 }: { data: { label: string; value: number | null; hint?: string }[]; h?: number }) {
  const max = Math.max(100, ...data.map((d) => d.value ?? 0));
  return (
    <div className="flex items-end justify-around gap-2.5" style={{ height: h }}>
      {data.map((d, i) => {
        const pctH = d.value == null ? 4 : Math.max(8, (d.value / max) * (h - 34));
        const zones: Zone[] = ["mint", "teal", "lav", "coral", "turq", "gold"];
        return (
          <Zone key={d.label} z={zones[i % zones.length]} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            <span className="d5-data text-[0.72rem]" style={{ color: d.value == null ? "var(--ink-3)" : "var(--ink)" }}>
              {d.value == null ? "—" : `${Math.round(d.value)}%`}
            </span>
            <div
              className="d5-grade-bar"
              style={{ height: pctH, opacity: d.value == null ? 0.35 : 1 }}
              title={d.hint ?? d.label}
              role="img"
              aria-label={`${d.label}: ${d.value == null ? "no results" : `${Math.round(d.value)}%`}`}
            />
            <span className="text-[0.7rem] font-bold" style={{ color: "var(--ink-2)" }}>{d.label}</span>
          </Zone>
        );
      })}
    </div>
  );
}

/** horizontal ranked bars — Top-10 lists and section charts */
export function RankBars({
  data, zone = "coral", suffix = "", max, showRank = true,
}: { data: { label: string; value: number; sub?: string }[]; zone?: Zone; suffix?: string; max?: number; showRank?: boolean }) {
  const top = Math.max(max ?? 0, ...data.map((d) => d.value), 1);
  return (
    <Zone z={zone} className="space-y-2">
      {data.length === 0 && <p className="py-6 text-center text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No records yet</p>}
      {data.map((d, i) => (
        <div key={`${d.label}-${i}`} className="flex items-center gap-2.5">
          {showRank && <span className="d5-data w-6 shrink-0 text-center text-[0.78rem]" style={{ color: "var(--ink-3)" }}>{i + 1}</span>}
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="truncate text-[0.85rem] font-semibold" style={{ color: "var(--ink)" }}>{d.label}</span>
              <span className="d5-data shrink-0 text-[0.8rem]" style={{ color: "var(--a-ink, var(--ink))" }}>
                {Math.round(d.value * 10) / 10}{suffix}
              </span>
            </div>
            <div className="d5-bar-track h-[10px]">
              <div className="d5-bar-fill" style={{ width: `${Math.max(2, (d.value / top) * 100)}%` }} />
            </div>
            {d.sub && <p className="mt-0.5 text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>{d.sub}</p>}
          </div>
        </div>
      ))}
    </Zone>
  );
}

/** line trend (SVG) — attendance / score over time */
export function LineTrend({ points, h = 90, label }: { points: { x: string; y: number }[]; h?: number; label?: string }) {
  const gid = useId().replace(/[:]/g, "");
  const n = points.length;
  if (n < 2) return <p className="py-6 text-center text-[0.85rem]" style={{ color: "var(--ink-3)" }}>Not enough data yet</p>;
  const W = 300, H = 100;
  const xs = (i: number) => (i / (n - 1)) * W;
  const ys = (v: number) => H - (v / 100) * (H - 12) - 6;
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${xs(i).toFixed(1)},${ys(p.y).toFixed(1)}`).join(" ");
  const area = `${path} L${W},${H} L0,${H} Z`;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: h }} role="img" aria-label={label ?? "Trend"}>
        <defs>
          <linearGradient id={`g${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--a)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--a)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((v) => (
          <line key={v} x1="0" y1={ys(v)} x2={W} y2={ys(v)} stroke="var(--edge-soft)" strokeWidth="1" strokeDasharray="3 5" />
        ))}
        <path d={area} fill={`url(#g${gid})`} />
        <path d={path} fill="none" stroke="var(--a)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={p.x + i} cx={xs(i)} cy={ys(p.y)} r={i === n - 1 ? 4.4 : 3} fill="var(--card)" stroke="var(--a)" strokeWidth="2.4" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[0.66rem] font-semibold" style={{ color: "var(--ink-3)" }}>
        <span>{points[0].x}</span>
        <span>{points[n - 1].x}</span>
      </div>
    </div>
  );
}

/** donut — conduct mix etc. */
export function Donut({ segments, size = 120, center, label }: { segments: { label: string; value: number; color: string }[]; size?: number; center?: ReactNode; label?: string }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const R = 42, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? "Chart"}>
      <svg viewBox="0 0 100 100" className="d5-donut" style={{ width: size, height: size }} aria-hidden>
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--well)" strokeWidth="13" />
        {total > 0 && segments.map((s) => {
          const frac = s.value / total;
          const dash = `${(frac * C).toFixed(2)} ${(C - frac * C).toFixed(2)}`;
          const el = <circle key={s.label} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="13" strokeDasharray={dash} strokeDashoffset={(-acc * C).toFixed(2)} strokeLinecap="round" />;
          acc += frac;
          return el;
        })}
      </svg>
      {center && <div className="absolute grid place-items-center text-center">{center}</div>}
    </div>
  );
}

/* ---------- helpers ---------- */
export function pctText(n: number | null | undefined, digits = 0): string {
  if (n == null || Number.isNaN(n)) return "—";
  return `${n.toFixed(digits)}%`;
}

/** Display name for people. Legacy rows are stored with SCREAMING-CAPS
 *  words ("Mr. TESFAYE WONDIMU") — render them in Title Case without
 *  ever mutating the database. Words that already carry mixed case are
 *  left exactly as typed. */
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

/** Compact class label for tight rows: "Grade 12B" → "12B". */
export function shortClass(label: string): string {
  return label.replace(/^Grade\s+/i, "");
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

/** Ethiopian-calendar year for a Gregorian date (academic years start ~September). */
export function ethiopianYearOf(startISO: string): number {
  const d = new Date(startISO);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1; // 1..12
  // Ethiopian new year falls on Sep 11/12; academic years that start
  // from September onward belong to the Ethiopian year y-7.
  return m >= 9 ? y - 7 : y - 8;
}

/** Title + name without ever doubling the courtesy title. */
export function titledName(title: string | null | undefined, fullName: string): string {
  if (!title) return fullName;
  if (fullName.toLowerCase().startsWith(title.toLowerCase())) return fullName;
  return `${title} ${fullName}`;
}

