"use client";
import "./os.css";
import {
  useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore,
  type CSSProperties, type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTheme } from "next-themes";
import { create } from "zustand";
import { Bell, Check, ChevronRight, Loader2, Moon, Search, Sun, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CrestMark } from "@/components/school/atoms";
import { api as apiFetch } from "@/lib/store";

/* ============================================================
   DIRECTOR MODE v8 KIT — shared primitives.
   Per-screen dual themes: every screen root carries data-t
   ("dark" | "light"), persisted per screen in localStorage and
   mirrored to next-themes so shared children (chat, settings,
   shared popovers) follow along instantly.
   ============================================================ */

export type ThemeT = "dark" | "light";

/* ---------------- the per-screen theme hook ---------------- */
const THEME_EVENT = "d8-theme-change";

function readStored(key: string, def: ThemeT): ThemeT {
  try {
    const raw = window.localStorage.getItem(`d8-theme-${key}`);
    if (raw === "dark" || raw === "light") return raw;
  } catch { /* storage unavailable */ }
  return def;
}

export function useScreenTheme(key: string, def: ThemeT = "dark") {
  const { setTheme: setGlobalTheme } = useTheme();
  /* the persisted value is read through useSyncExternalStore so there is
     zero hydration mismatch and zero setState-in-effect */
  const subscribe = useCallback((cb: () => void) => {
    window.addEventListener(THEME_EVENT, cb);
    window.addEventListener("storage", cb);
    return () => {
      window.removeEventListener(THEME_EVENT, cb);
      window.removeEventListener("storage", cb);
    };
  }, []);
  const getSnapshot = useCallback(() => readStored(key, def), [key, def]);
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => def);

  /* mirror the active screen's theme to the global provider so shared
     children (chat, settings, student views) follow along */
  useEffect(() => { setGlobalTheme(theme); }, [theme, setGlobalTheme]);

  const set = useCallback((t: ThemeT) => {
    try { window.localStorage.setItem(`d8-theme-${key}`, t); } catch { /* ignore */ }
    window.dispatchEvent(new Event(THEME_EVENT));
    setGlobalTheme(t);
  }, [key, setGlobalTheme]);

  const toggle = useCallback(() => set(theme === "dark" ? "light" : "dark"), [set, theme]);
  return { theme, setTheme: set, toggle, ready: true, ThemeIcon: theme === "dark" ? Moon : Sun };
}

/* ---------------- navigation store ---------------- */
export type D8Tab = "home" | "school" | "chat" | "profile";
export type D8SchoolView =
  | "hub" | "students" | "teachers" | "analysis"
  | "rankings" | "news" | "gallery" | "timetable";

type D8NavState = {
  tab: D8Tab;
  schoolView: D8SchoolView;
  /** a monotonic id — bump to force drill-down state machines to reset */
  navEpoch: number;
  go: (tab: D8Tab) => void;
  openSchool: (view: D8SchoolView) => void;
  resetSchool: () => void;
};

export const useD8Nav = create<D8NavState>((set, get) => ({
  tab: "home",
  schoolView: "hub",
  navEpoch: 0,
  go: (tab) => {
    if (tab === "school" && get().tab === "school" && get().schoolView !== "hub") {
      /* tapping the already-active School tab pops back to the hub */
      set({ navEpoch: get().navEpoch + 1 });
      return;
    }
    set({ tab });
  },
  openSchool: (view) => set({ tab: "school", schoolView: view, navEpoch: get().navEpoch + 1 }),
  resetSchool: () => set({ schoolView: "hub", navEpoch: get().navEpoch + 1 }),
}));

/* ---------------- theme toggle header button ---------------- */
export function ThemeToggleBtn({ theme, toggle, className }: { theme: ThemeT; toggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      className={cn("d8-hbtn", className)}
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title="Toggle theme"
    >
      {theme === "dark" ? <Moon size={17} strokeWidth={2.1} /> : <Sun size={17} strokeWidth={2.1} />}
    </button>
  );
}

/* ---------------- notification bell (shared) ---------------- */
type Notif = { id: string; type: string; title: string; body: string; read: boolean; createdAt: string };

export function NotifBell({ initialUnread }: { initialUnread: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<{ notifications: Notif[]; unread: number } | null>(null);
  const unread = data?.unread ?? initialUnread;

  const load = useCallback(async () => {
    try { setData(await apiFetch("/api/notifications")); } catch { /* keep last */ }
  }, []);

  const toggle = () => {
    setOpen((o) => {
      if (!o) void load();
      return !o;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); window.removeEventListener("keydown", onKey); };
  }, [open]);

  const markAll = async () => {
    try {
      await apiFetch("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) });
      await load();
    } catch { /* ignore */ }
  };
  const markOne = async (id: string) => {
    try {
      await apiFetch("/api/notifications", { method: "POST", body: JSON.stringify({ ids: [id] }) });
      await load();
    } catch { /* ignore */ }
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="d8-hbtn relative" onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-haspopup="dialog" aria-expanded={open}>
        <Bell size={17} strokeWidth={2.1} />
        {unread > 0 && <span className="d8-nbadge">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div
          className="absolute right-0 top-[calc(100%+10px)] z-[70] w-[300px] rounded-[20px] border p-3"
          style={{
            background: "linear-gradient(170deg, rgba(20,17,30,0.97), rgba(12,10,20,0.97))",
            borderColor: "rgba(255,255,255,0.12)",
            boxShadow: "0 24px 60px rgba(0,0,0,0.7)",
            backdropFilter: "blur(16px)",
          }}
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-[0.9rem] font-extrabold">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="flex items-center gap-1 text-[0.7rem] font-extrabold text-emerald-300">
                <Check size={12} strokeWidth={2.6} /> All read
              </button>
            )}
          </div>
          <div className="d8-scroll max-h-[300px] space-y-1.5 overflow-y-auto pr-1">
            {(data?.notifications ?? []).length === 0 && (
              <p className="py-7 text-center text-[0.82rem] opacity-60">No unread notifications</p>
            )}
            {(data?.notifications ?? []).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => markOne(n.id)}
                className="flex w-full flex-col items-start gap-0.5 rounded-[14px] border border-white/8 bg-white/4 p-2.5 text-left transition hover:bg-white/8"
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-[0.82rem] font-bold">{n.title}</span>
                  <span className="shrink-0 text-[0.64rem] font-medium opacity-60">
                    {new Date(n.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </span>
                <span className="line-clamp-2 w-full text-[0.75rem] leading-snug opacity-75">{n.body}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   PRIMITIVES
   ============================================================ */

/* glossy gel medallion */
export function Gel({ size = 44, color = "#7c3aed", color2, glow, children, className, style }: {
  size?: number; color?: string; color2?: string; glow?: string; children?: ReactNode; className?: string; style?: CSSProperties;
}) {
  return (
    <span
      className={cn("d8-gel", className)}
      style={{ width: size, height: size, "--ga": color, "--ga2": color2 ?? color, "--gglow": glow ?? `${color}55`, ...style } as CSSProperties}
    >
      {children}
    </span>
  );
}

/* pill button */
export function KeyBtn({ children, className, acc, onClick, type = "button", disabled, title, style, ariaLabel }: {
  children: ReactNode; className?: string; acc?: boolean; onClick?: (e: React.MouseEvent) => void;
  type?: "button" | "submit"; disabled?: boolean; title?: string; style?: CSSProperties; ariaLabel?: string;
}) {
  return (
    <button
      type={type} title={title} aria-label={ariaLabel} disabled={disabled} onClick={onClick} style={style}
      className={cn("d8-key", acc && "d8-key-acc", className)}
    >
      {children}
    </button>
  );
}

/* chip */
export function Chip({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <span className={cn("d8-chip", className)} style={style}>{children}</span>;
}

/* avatar orb */
export function Avatar({ name, color, size = 40, className, style }: { name: string; color?: string | null; size?: number; className?: string; style?: CSSProperties }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className={cn("d8-avatar", className)} style={{ width: size, height: size, fontSize: size * 0.34, background: color ?? "linear-gradient(160deg,#a78bfa,#6d28d9)", ...style }}>
      {initials}
    </span>
  );
}

/* skeleton */
export function Skel({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cn("d8-skel", className)} style={style} aria-hidden />;
}

/* empty state */
export function EmptyState({ icon: Icon, text, hint }: { icon?: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>; text: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
      {Icon && <Icon size={34} strokeWidth={1.6} className="opacity-40" />}
      <p className="text-[0.92rem] font-bold opacity-70">{text}</p>
      {hint && <p className="max-w-[280px] text-[0.78rem] font-medium opacity-50">{hint}</p>}
    </div>
  );
}

/* spinner */
export function Spin({ size = 16 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin" aria-hidden />;
}

/* ---------------- the flexible screen header ---------------- */
export function D8Header({
  title, subtitle, theme, onToggleTheme, unreadNotifications = 0,
  back, right, accentRule, crestDivider, titleSize = "1.5rem", compact,
}: {
  title: ReactNode; subtitle?: ReactNode; theme: ThemeT; onToggleTheme: () => void;
  unreadNotifications?: number; back?: { onClick: () => void; label: string };
  right?: ReactNode; accentRule?: string; crestDivider?: boolean; titleSize?: string; compact?: boolean;
}) {
  return (
    <header className="d8-head" style={compact ? { minHeight: 56 } : undefined}>
      {back && (
        <button
          type="button"
          onClick={back.onClick}
          aria-label={back.label}
          className="d8-hbtn"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        </button>
      )}
      <CrestMark size={compact ? 34 : 40} />
      {crestDivider && <span className="d8-crest-div" aria-hidden />}
      <div className="min-w-0 flex-1">
        <h1 className="d8-display truncate" style={{ fontSize: titleSize }}>{title}</h1>
        {subtitle && <p className="truncate text-[0.72rem] font-semibold opacity-60">{subtitle}</p>}
        {accentRule && <span className="mt-1 block h-[3px] w-[60px] rounded-full" style={{ background: accentRule }} aria-hidden />}
      </div>
      {right}
      <NotifBell initialUnread={unreadNotifications} />
      <ThemeToggleBtn theme={theme} toggle={onToggleTheme} />
    </header>
  );
}

/* ============================================================
   MODALS — the double-border popup system
   ============================================================ */

export type PopupVariant = "default" | "green" | "analysis";

export function D8Popup({
  open, onClose, title, subtitle, medallion, variant = "default",
  maxW = 560, minH, maxH, footer, children, accent = "#7c3aed", accentDeep, tabs, activeTab, onTab,
  dirty, ariaLabel,
}: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode;
  medallion?: ReactNode; variant?: PopupVariant; maxW?: number; minH?: number; maxH?: number;
  footer?: ReactNode; children: ReactNode; accent?: string; accentDeep?: string;
  tabs?: { key: string; label: string }[]; activeTab?: string; onTab?: (k: string) => void;
  dirty?: boolean; ariaLabel?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
    <div
      className={cn("d8-pop-backdrop", variant === "green" && "d8-pop-green")}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !dirty) onClose(); }}
      style={variant === "analysis" ? ({ "--ap-accent": accent, "--ap-accent-deep": accentDeep ?? accent } as CSSProperties) : undefined}
    >
      <div
        className="d8-pop-frame"
        style={{
          "--pop-w": `${maxW}px`,
          ...(minH ? { "--pop-min-h": `${minH}dvh` } : {}),
          ...(maxH ? { "--pop-max-h": `${maxH}dvh` } : {}),
        } as CSSProperties}
      >
        <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1} aria-label={ariaLabel ?? (typeof title === "string" ? title : "Dialog")} className="d8-pop">
          <div className="d8-pop-head">
            {medallion}
            <div className="min-w-0 flex-1">
              <h2 className="d8-display truncate text-[1.02rem]">{title}</h2>
              {subtitle && <p className="truncate text-[0.72rem] font-semibold opacity-60">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="d8-hbtn !h-9 !w-9">
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
          {tabs && tabs.length > 1 && (
            <div className="flex gap-2 overflow-x-auto px-4 pb-3 pt-3">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onTab?.(t.key)}
                  className={cn("shrink-0 rounded-full border px-4 py-2 text-[0.74rem] font-extrabold transition-all")}
                  style={activeTab === t.key
                    ? { color: "#fff", background: `linear-gradient(168deg, ${accent}, ${accentDeep ?? accent})`, borderColor: "rgba(255,255,255,0.25)", boxShadow: `0 6px 16px -6px ${accent}88` }
                    : { color: "inherit", borderColor: "rgba(127,127,150,0.3)", background: "rgba(127,127,150,0.08)" }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
          <div className="d8-pop-body">{children}</div>
          {footer && <div className="d8-pop-foot">{footer}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ============================================================
   DECOR — sparkles, waves, dot-matrix, sparkline, donut gauge
   ============================================================ */

/** four-point star glint */
export function Star4({ size = 14, color = "#FDE68A", className, style }: { size?: number; color?: string; className?: string; style?: CSSProperties }) {
  const id = useId().replace(/[:]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={cn("d8-spark", className)} style={{ color, ...style }} aria-hidden>
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="100%" stopColor={color} stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <path d="M12 1.5 C12.7 7.5, 16.5 11.3, 22.5 12 C16.5 12.7, 12.7 16.5, 12 22.5 C11.3 16.5, 7.5 12.7, 1.5 12 C7.5 11.3, 11.3 7.5, 12 1.5 Z" fill={`url(#${id})`} />
      <path d="M12 1.5 C12.7 7.5, 16.5 11.3, 22.5 12 C16.5 12.7, 12.7 16.5, 12 22.5 C11.3 16.5, 7.5 12.7, 1.5 12 C7.5 11.3, 11.3 7.5, 12 1.5 Z" fill="none" stroke={color} strokeOpacity="0.55" strokeWidth="0.7" />
    </svg>
  );
}

/** silk wave ribbon (bezier dune) — pass a viewBox-fitting path */
export function WaveRibbon({ d, fill, stroke, opacity = 0.3, className, style }: { d: string; fill: string; stroke?: string; opacity?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} viewBox="0 0 400 200" preserveAspectRatio="none" style={style} aria-hidden>
      <path d={d} fill={fill} opacity={opacity} />
      {stroke && <path d={d} fill="none" stroke={stroke} strokeWidth="1.6" opacity={Math.min(1, opacity + 0.25)} />}
    </svg>
  );
}

/** donut gauge with AVG label (SVG, per spec 2) */
export function DonutGauge({
  value, size = 62, width = 6, trackClass = "d8-ring-track", arcClass = "d8-ring-arc",
  label = "AVG", ink, sub,
}: { value: number | null; size?: number; width?: number; trackClass?: string; arcClass?: string; label?: string; ink?: string; sub?: string }) {
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={width} strokeLinecap="round" className={trackClass} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={width} strokeLinecap="round"
          className={arcClass} strokeDasharray={`${(pct / 100) * c} ${c}`}
          style={{ transition: "stroke-dasharray 600ms cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="d8-data" style={{ fontSize: 13.5, fontWeight: 800, color: ink }}>{value == null ? "—" : `${value}%`}</span>
        <span className="text-[8.5px] font-extrabold uppercase tracking-[0.08em]" style={{ color: ink, opacity: 0.65 }}>{label}</span>
        {sub}
      </span>
    </div>
  );
}

/** sparkline with gradient stroke + node markers + arrowhead (home analysis) */
export function TrendSparkline({ points, height = 56, markers = 4 }: { points: number[]; height?: number; markers?: number }) {
  const id = useId().replace(/[:]/g, "");
  if (points.length < 2) return null;
  const W = 320;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(max - min, 0.001);
  const step = W / (points.length - 1);
  const y = (v: number) => height - 6 - ((v - min) / span) * (height - 16);
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"} ${(i * step).toFixed(1)} ${y(p).toFixed(1)}`).join(" ");
  const fill = `${d} L ${W} ${height} L 0 ${height} Z`;
  const lastX = W;
  const lastY = y(points[points.length - 1]);
  const nodeIdx = Array.from({ length: Math.min(markers, points.length) }, (_, i) => Math.round((i * (points.length - 1)) / Math.max(1, Math.min(markers, points.length) - 1)));
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" style={{ height }} aria-hidden>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="38%" stopColor="#EC4899" />
          <stop offset="72%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id={`a-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={fill} fill={`url(#a-${id})`} />
      <path d={d} fill="none" stroke={`url(#g-${id})`} strokeWidth="2.6" strokeLinecap="round" />
      {nodeIdx.map((i) => (
        <circle key={i} cx={i * step} cy={y(points[i])} r="3.6" fill="#FDE68A" stroke="#B45309" strokeWidth="1" />
      ))}
      <path d={`M ${lastX - 10} ${lastY + 7} L ${lastX - 1} ${lastY} L ${lastX - 10} ${lastY - 7} Z`} fill="#FBBF24" />
    </svg>
  );
}

/* ============================================================
   MISC HELPERS
   ============================================================ */

export function fmtTime(m: number): string {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h.toString().padStart(2, "0")}:${mm.toString().padStart(2, "0")}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

/** initials-of-name for orb avatars */
export function initialsOf(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

/** strip honorific for card display */
export function personName(name: string): string {
  return name.replace(/^(Mr|Sr|Ms|Mrs|Dr|Fr)\.?\s+/i, "").trim();
}

/** short class label: "Grade 12B" → "12B" */
export function shortClass(gradeLevel: number | string, sectionName: string): string {
  return `${gradeLevel}${sectionName}`;
}

/** search field — stadium style */
export function SearchStadium({ value, onChange, placeholder, right }: { value: string; onChange: (v: string) => void; placeholder?: string; right?: ReactNode }) {
  return (
    <div className="d8-searchbar">
      <Search size={16} strokeWidth={2.3} className="shrink-0 opacity-50" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? "Search…"} aria-label={placeholder ?? "Search"} />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="shrink-0 opacity-60 transition hover:opacity-100">
          <X size={15} strokeWidth={2.5} />
        </button>
      )}
      {right}
    </div>
  );
}

/** a simple row for labeled fields in popups */
export function FieldRow({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="d8-label mb-1.5 block opacity-60">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[0.68rem] font-medium opacity-50">{hint}</span>}
    </label>
  );
}

/** labeled read-only value chip row */
export function ValueRow({ label, value, copyable, mono }: { label: string; value: ReactNode; copyable?: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  const onCopy = copyable
    ? async () => {
        const ok = await copyText(copyable);
        if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1400); }
      }
    : undefined;
  const text = value == null || value === "" || (typeof value === "string" && /^undefined$|^NaN$|^null$/i.test(value.trim())) ? "Not provided" : value;
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="shrink-0 text-[0.78rem] font-bold opacity-55">{label}</span>
      <span className={cn("flex min-w-0 items-center gap-1.5 text-right text-[0.84rem] font-bold", mono && "d8-data")} title={typeof text === "string" ? text : undefined}>
        <span className="truncate">{text}</span>
        {onCopy && (
          <button type="button" onClick={onCopy} aria-label={`Copy ${label}`} className="shrink-0 rounded-full p-1.5 transition hover:bg-white/10 active:scale-90">
            {copied ? <Check size={13} strokeWidth={2.6} className="text-emerald-400" /> : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>}
          </button>
        )}
      </span>
    </div>
  );
}

/** object-URL image picker with preview + remove + revoke */
export type PickedImage = { id: string; url: string; file: File };
export function useImagePicker() {
  const [images, setImages] = useState<PickedImage[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const revoke = useCallback((list: PickedImage[]) => {
    list.forEach((img) => URL.revokeObjectURL(img.url));
  }, []);

  useEffect(() => () => revoke(images), [images, revoke]);

  const pick = useCallback((files: FileList | null, opts?: { limit?: number }) => {
    if (!files) return;
    const limit = opts?.limit ?? 8;
    const incoming: PickedImage[] = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/")) continue;
      if (f.size > 6 * 1024 * 1024) continue;
      incoming.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, url: URL.createObjectURL(f), file: f });
    }
    setImages((prev) => {
      const next = [...prev, ...incoming].slice(0, limit);
      if (next.length === limit && prev.length + incoming.length > limit) {
        revoke(incoming.slice(limit - prev.length));
      }
      return next;
    });
  }, [revoke]);

  const remove = useCallback((id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const clear = useCallback(() => {
    setImages((prev) => { revoke(prev); return []; });
  }, [revoke]);

  return { images, pick, remove, clear, inputRef };
}

/** upload picked images to the server; returns public paths */
export async function uploadImages(images: PickedImage[]): Promise<string[]> {
  const paths: string[] = [];
  for (const img of images) {
    const fd = new FormData();
    fd.append("file", img.file);
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const json = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !json.id) throw new Error(json.error ?? "Image upload failed");
    paths.push(`/api/files/${json.id}`);
  }
  return paths;
}

/* debounce */
export function useDebounced<T>(value: T, ms = 220): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/* safe number formatter */
export function safeNum(v: unknown, fallback: number | null = null): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return fallback;
}
