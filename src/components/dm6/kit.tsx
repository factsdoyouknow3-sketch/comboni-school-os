"use client";
import "./os.css";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, X, Check, Copy, Loader2, type LucideIcon } from "lucide-react";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";

/* ============================================================
   OASIS CLAY KIT — shared primitives of Director Mode v6.
   Sunlit Oasis (light) / Obsidian Lantern (dark).
   Every surface derives from os.css zone tokens.
   ============================================================ */

export type Zone = "emerald" | "gold" | "coral" | "tangerine" | "plum" | "lime" | "teal" | "rose";

/** wrap any subtree in a zone accent world */
export function Zone({ z, className, children, style }: { z: Zone; className?: string; children: ReactNode; style?: CSSProperties }) {
  return <div className={cn(`d6-z-${z}`, className)} style={style}>{children}</div>;
}

/* ---------- the 4-layer sculpted hero tile ----------
   clay gradient body + gloss sweep + watermark icon +
   raised 3D medallion. One word label, count data pill. */
export function HeroTile({
  zone, medallion: Icon, label, count, pill, onClick, radius = "leaf", watermark, className, watermarkSize = 130,
}: {
  zone: Zone; medallion: LucideIcon; label: string; count?: number | string; pill?: string;
  onClick?: () => void; radius?: "leaf" | "mirror" | "chamfer" | "pod" | "stadium"; watermark?: LucideIcon;
  className?: string; watermarkSize?: number;
}) {
  return (
    <Zone z={zone} className={cn("h-full min-h-0 min-w-0", className)}>
      <button type="button" onClick={onClick} className={cn("d6-hero d6-pressable flex flex-col items-start gap-1.5 p-4 sm:p-5", `d6-r-${radius}`)}>
        <span className="d6-sweep" aria-hidden />
        {watermark && <Watermark icon={watermark} size={watermarkSize} className="hidden sm:block" />}
        <span className="d6-medal d6-medal-proud" style={{ width: 42, height: 42 }}>
          <Icon size={20} strokeWidth={2.1} />
        </span>
        <span className="relative z-[2] mt-auto flex w-full items-end justify-between gap-2 pt-2">
          <span className="d6-display block text-[1.05rem] leading-tight sm:text-[1.3rem]">{label}</span>
          {count != null && (
            <span className="d6-data text-[1.15rem] font-bold leading-none sm:text-[1.5rem]">{count}</span>
          )}
          {pill && <span className="d6-chip">{pill}</span>}
        </span>
      </button>
    </Zone>
  );
}

/* ---------- the huge tilted watermark icon ---------- */
export function Watermark({ icon: Icon, size = 130, className }: { icon: LucideIcon; size?: number; className?: string }) {
  return <Icon className={cn("d6-watermark", className)} size={size} strokeWidth={1.4} aria-hidden />;
}

/* ---------- clay panel (plain ivory card) ---------- */
export function Card({ className, children, style, radius }: { className?: string; children: ReactNode; style?: CSSProperties; radius?: "leaf" | "mirror" | "chamfer" | "pod" | "stadium" }) {
  return <div className={cn("d6-card", radius && `d6-r-${radius}`, className)} style={style}>{children}</div>;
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
      className={cn("d6-key", acc && "d6-key-acc", disabled && "opacity-50 pointer-events-none", className)}
    >
      {children}
    </button>
  );
}

/* ---------- raised 3D medallion ---------- */
export function Medal({ icon: Icon, size = 46, className, proud }: { icon: LucideIcon; size?: number; className?: string; proud?: boolean }) {
  return (
    <span className={cn("d6-medal", proud && "d6-medal-proud", className)} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.44)} strokeWidth={2.1} />
    </span>
  );
}

/* ---------- chip ---------- */
export function Chip({ children, className, plain }: { children: ReactNode; className?: string; plain?: boolean }) {
  return <span className={cn("d6-chip", plain && "d6-chip-plain", className)}>{children}</span>;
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
    <span className={cn("d6-avatar", className)} style={{ width: size, height: size, fontSize: size * 0.36, background: AV_GRADIENTS[color ?? "coral"] ?? AV_GRADIENTS.coral }}>
      {initials}
    </span>
  );
}

/* ---------- search field ---------- */
export function SearchField({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative w-full", className)}>
      <Search size={15} strokeWidth={2.3} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--ink-3)" }} />
      <input
        className="d6-input pl-10"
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

/* ---------- popup: centered bokeh modal, internal scroll, focus-trapped ---------- */
export function Popup({
  open, onClose, title, medallion: Icon, zone, actions, children, width, bare,
}: { open: boolean; onClose: () => void; title?: ReactNode; medallion?: LucideIcon; zone?: Zone; actions?: ReactNode; children: ReactNode; width?: number; bare?: boolean }) {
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
    /* the portal escapes the shell's .d6 root, so the popup must
       re-mount its own token scope or every clay material inside
       collapses to un-themed document defaults */
    <Zone z={zone ?? "emerald"} className="d6 d6-host">
      <div className="d6-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-label={typeof title === "string" ? title : "Dialog"}
          className="d6-popup"
          style={width ? { width: `min(${width}px, 100%)` } : undefined}
        >
          {!bare && (
            <div className="d6-popup-head">
              {Icon && <Medal icon={Icon} size={46} proud />}
              <div className="min-w-0 flex-1">
                {typeof title === "string" ? <h2 className="d6-display truncate text-[1.3rem]">{title}</h2> : title}
              </div>
              {actions}
              <button type="button" onClick={onClose} aria-label="Close" className="d6-key d6-key-round h-10 w-10 shrink-0">
                <X size={17} strokeWidth={2.5} />
              </button>
            </div>
          )}
          <div className="d6-popup-body">{children}</div>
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

/** vertical 3D cylinder chart — per-bar gradient fill, gloss strip,
 *  glow pool, floating tabular value pill */
export function CylinderChart({
  data, h = 190, palettes, showLabels = true, suffix = "", max,
}: {
  data: { label: string; value: number | null; hint?: string }[];
  h?: number;
  /** per-bar gradient [c1, c2] — omit to let palettes fxn apply */
  palettes?: [string, string][];
  showLabels?: boolean;
  suffix?: string;
  max?: number;
}) {
  const n = data.length;
  const top = Math.max(max ?? 0, ...data.map((d) => d.value ?? 0), 1);
  return (
    <div className="flex items-end justify-around gap-1.5 sm:gap-2.5" style={{ height: h }}>
      {data.map((d, i) => {
        const [c1, c2] = palettes?.[i] ?? ["#6ee7b7", "#10b981"];
        const pctH = d.value == null ? 5 : Math.max(14, (d.value / top) * (h - (showLabels ? 44 : 30)));
        return (
          <div key={`${d.label}-${i}`} className="d6-cylwrap h-full min-w-0 flex-1">
            <span className="d6-cyl-pill mb-1.5">{d.value == null ? "—" : `${Math.round(d.value * 10) / 10}${suffix}`}</span>
            <div
              className="d6-cyl"
              style={{ height: pctH, "--c1": c1, "--c2": c2 } as CSSProperties}
              role="img"
              aria-label={`${d.label}: ${d.value == null ? "no data" : d.value}`}
              title={d.hint ?? `${d.label} · ${d.value ?? "—"}${suffix}`}
            />
            <span className="d6-cyl-pool" aria-hidden />
            {showLabels && <span className="mt-1 max-w-full truncate text-[0.66rem] font-extrabold" style={{ color: "var(--ink-2)" }}>{d.label}</span>}
          </div>
        );
      })}
    </div>
  );
}

/** horizontal ranked cylinder list — Top-10 showcase boards */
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
            {showRank && <span className="d6-data w-6 shrink-0 text-center text-[0.76rem] font-bold" style={{ color: i < 3 ? "var(--a)" : "var(--ink-3)" }}>{i + 1}</span>}
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className={cn("truncate text-[0.86rem] font-bold", labelWidth && "flex-none")} style={{ color: "var(--ink)", ...(labelWidth ? { width: labelWidth } : {}) }}>{d.label}</span>
                <span className="d6-data shrink-0 text-[0.8rem] font-bold" style={{ color: "var(--a-ink)" }}>
                  {Math.round(d.value * 10) / 10}{suffix}
                </span>
              </div>
              <div className="d6-hcyl" style={{ "--c1": c1, "--c2": c2, width: `${Math.max(3, (d.value / top) * 100)}%` } as CSSProperties} />
              {d.sub && <p className="mt-0.5 text-[0.66rem] font-semibold" style={{ color: "var(--ink-3)" }}>{d.sub}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** the school-analysis showcase frame: centered underlined title + graph */
export function Showcase({ title, paletteStart, paletteMid, paletteEnd, children }: { title: string; paletteStart: string; paletteMid: string; paletteEnd: string; children: ReactNode }) {
  return (
    <section className="d6-showcase">
      <div className="relative z-[1]">
        <h3 className="d6-display text-center text-[1.1rem] sm:text-[1.25rem]" style={{ color: "var(--ink)" }}>{title}</h3>
        <div className="d6-underline-pill" style={{ "--c1": paletteStart, "--c2": paletteEnd } as CSSProperties} aria-hidden />
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

/* ---------- data hooks ---------- */
export function useD6<T>(path: string | null) {
  return useQuery<T>({ queryKey: ["d6", path], queryFn: () => api<T>(path as string), enabled: path != null, staleTime: 10_000, retry: 1 });
}

export function useD6Post<T>() {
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
      className={cn("d6-key d6-key-round h-9 w-9", className)}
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
    <div className={cn("d6-well px-3.5 py-2.5", className)}>
      <p className="d6-label mb-0.5">{label}</p>
      <p className="d6-data text-[1.15rem] font-bold" style={{ color: "var(--ink)" }}>{value}</p>
    </div>
  );
}

/* ---------- form field ---------- */
export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="d6-label mb-1.5 block">{label}</span>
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
      <span className="d6-medal" style={{ width: 54, height: 54, filter: "saturate(0.6) opacity(0.85)" }}>
        <Icon size={24} strokeWidth={2} />
      </span>
      <p className="text-[0.9rem] font-medium" style={{ color: "var(--ink-2)" }}>{text}</p>
    </div>
  );
}

export function Shimmer({ h = 14, className }: { h?: number; className?: string }) {
  return <div className={cn("d6-shimmer", className)} style={{ height: h }} />;
}

/* ============================================================
   HELPERS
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

/** useId for svg gradients without colons */
export function useSafeId(prefix = "g"): string {
  return useId().replace(/[:]/g, "").replace(/^/, prefix);
}
