"use client";

import * as React from "react";
import { useState } from "react";
import {
  AlertTriangle, CalendarRange, Check, ChevronDown, ChevronLeft, GripVertical,
  Loader2, Search, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/store";
import "./os.css";

/* ============================================================
   TERRA KIT — Director Mode v4 shared atoms.
   Clay · glass · pressed 3D keys. Every screen derives here.
   ============================================================ */

export type Zone = "jade" | "teal" | "amber" | "violet" | "rose" | "coral" | "fuchsia" | "lime" | "plum" | "slate";
type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number }>;

export const zoneClass = (z: Zone) => `tz--${z}`;

/* ---------- screen scaffold ---------- */
export function TScreen({ zone, overline, title, sub, icon: Icon, pills, onBack, backLabel, children, wide, bar }: {
  zone: Zone;
  overline: string;
  title: string;
  sub?: string;
  icon: IconCmp;
  pills?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  children: React.ReactNode;
  wide?: boolean;
  bar?: React.ReactNode;
}) {
  return (
    <div className={cn("tv tv-stage", zoneClass(zone))}>
      <div className="tv-ribbon" aria-hidden />
      <div className={cn("tv-wrap", wide && "tv-wrap--wide")}>
        <header className="flex items-center gap-3 tv-rise relative z-10">
          {onBack ? (
            <button onClick={onBack} className={cn("tbtn tbtn--ghost tbtn--ico", zoneClass(zone))} aria-label={backLabel ?? "Back"} title={backLabel ?? "Back"}>
              <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
            </button>
          ) : (
            <span className={cn("tgem", zoneClass(zone))}>
              <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="tv-eyebrow">{overline}</p>
            <h1 className="tv-title truncate" title={title}>{title}</h1>
            {sub && <p className="tv-sub mt-0.5 line-clamp-1">{sub}</p>}
          </div>
          {pills && <div className="hidden sm:flex items-center gap-1.5 shrink-0">{pills}</div>}
        </header>
        {pills && <div className="flex sm:hidden items-center gap-1.5 flex-wrap mt-3 tv-rise relative z-10">{pills}</div>}
        {bar && <div className="mt-4 tv-rise-2 relative z-10">{bar}</div>}
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}

/* ---------- pressed 3D button ---------- */
export function TBtn({ icon: Icon, children, onClick, variant = "solid", size, type = "button", disabled, busy, className, title, ariaLabel, full }: {
  icon?: IconCmp;
  children?: React.ReactNode;
  onClick?: (e: React.MouseEvent) => void;
  variant?: "solid" | "ghost" | "danger";
  size?: "sm" | "ico";
  type?: "button" | "submit";
  disabled?: boolean;
  busy?: boolean;
  className?: string;
  title?: string;
  ariaLabel?: string;
  full?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      title={title}
      aria-label={ariaLabel}
      className={cn(
        "tbtn",
        variant === "ghost" && "tbtn--ghost",
        variant === "danger" && "tbtn--danger",
        size === "sm" && "tbtn--sm",
        size === "ico" && "tbtn--ico",
        full && "tbtn--block",
        className,
      )}
    >
      {busy ? <Loader2 className="h-[14px] w-[14px] animate-spin" strokeWidth={2.4} /> : Icon ? <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} /> : null}
      {children && <span className="truncate">{children}</span>}
    </button>
  );
}

/* quiet square key (row hover actions) */
export function TIconBtn({ icon: Icon, onClick, title, danger, className, disabled }: {
  icon: IconCmp; onClick?: (e: React.MouseEvent) => void; title: string; danger?: boolean; className?: string; disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} title={title} aria-label={title} disabled={disabled}
      className={cn("ticonbtn", danger && "ticonbtn--danger", className)}>
      <Icon className="h-[15px] w-[15px]" strokeWidth={2} />
    </button>
  );
}

/* ---------- glass status chip ---------- */
export function TChip({ children, tone, dot, className, onClick, title }: {
  children: React.ReactNode;
  tone?: "ok" | "warn" | "fix" | "info" | "mute" | "zone";
  dot?: boolean;
  className?: string;
  onClick?: () => void;
  title?: string;
}) {
  const cls = cn("tchip", tone === "zone" ? "" : tone && `tchip--${tone}`, dot && "tchip--dot", onClick && "cursor-pointer", className);
  return onClick ? (
    <button onClick={onClick} className={cls} title={title} type="button">{children}</button>
  ) : (
    <span className={cls} title={title}>{children}</span>
  );
}

/* ---------- extruded icon bezel ---------- */
export function TGem({ icon: Icon, className, sm, soft }: { icon: IconCmp; className?: string; sm?: boolean; soft?: boolean }) {
  return (
    <span className={cn("tgem", sm && "tgem--sm", soft && "tgem--soft", className)}>
      <Icon className={sm ? "h-[14px] w-[14px]" : "h-[17px] w-[17px]"} strokeWidth={2.1} />
    </span>
  );
}

/* ---------- clay stat pod ---------- */
export function TStat({ label, value, unit, tone, className, icon: Icon, onClick, hint }: {
  label: string; value: React.ReactNode; unit?: string; tone?: "ok" | "warn" | "fix" | "info" | "mute"; className?: string; icon?: IconCmp; onClick?: () => void; hint?: string;
}) {
  const body = (
    <>
      {Icon && (
        <span className="absolute right-2.5 top-2.5 opacity-70">
          <Icon className={cn("h-[15px] w-[15px]", tone === "ok" && "text-emerald-600 dark:text-emerald-400", tone === "warn" && "text-amber-600 dark:text-amber-400", tone === "fix" && "text-rose-600 dark:text-rose-400", tone === "info" && "text-teal-600 dark:text-teal-400", (!tone || tone === "mute") && "text-[var(--tv-ink-3)]")} strokeWidth={2} />
        </span>
      )}
      <span className="tv-num">{value}{unit && <span className="text-[12px] font-semibold ml-0.5 opacity-70">{unit}</span>}</span>
      <span className="label truncate" title={label}>{label}</span>
      {hint && <span className="text-[9.5px] font-semibold text-[var(--tv-ink-3)] truncate" title={hint}>{hint}</span>}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={cn("tcard--lift tstat text-left", tone === "ok" && "tstat--z", className)} title={label}>{body}</button>
  ) : (
    <div className={cn("tstat", tone === "ok" && "tstat--z", className)}>{body}</div>
  );
}

/* ---------- card ---------- */
export function TCard({ children, className, onClick, lift }: { children: React.ReactNode; className?: string; onClick?: () => void; lift?: boolean }) {
  if (onClick) {
    return <button type="button" onClick={onClick} className={cn("tcard tcard--lift text-left w-full", className)}>{children}</button>;
  }
  return <div className={cn("tcard", lift && "tcard--lift", className)}>{children}</div>;
}

/* ---------- search ---------- */
export function TSearch({ value, onChange, placeholder, className, id }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string; id?: string;
}) {
  return (
    <div className={cn("tsearch", className)}>
      <span className="tv-ico"><Search className="h-[15px] w-[15px]" strokeWidth={2.2} /></span>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "Search…"}
        aria-label={placeholder ?? "Search"}
      />
    </div>
  );
}

/* ---------- segmented tabs ---------- */
export function TTabs<T extends string>({ items, value, onChange, className, ariaLabel }: {
  items: { key: T; label: string; icon?: IconCmp; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div className={cn("ttabs", className)} role="tablist" aria-label={ariaLabel ?? "Tabs"}>
      {items.map((it) => (
        <button key={it.key} type="button" role="tab" aria-selected={value === it.key}
          className={value === it.key ? "on" : undefined}
          onClick={() => onChange(it.key)}>
          {it.icon && <it.icon className="h-[13px] w-[13px]" strokeWidth={2.2} />}
          {it.label}
          {it.count != null && (
            <span className="tv-num text-[10px] opacity-80">{it.count > 999 ? "999+" : it.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------- gradient-initials avatar ---------- */
const AV_GRADIENTS: [string, string][] = [
  ["#2fc7a2", "#075f47"], ["#f2a83c", "#8a4a02"], ["#a372f8", "#4c1d9d"], ["#2db6c9", "#07505e"],
  ["#f45e7f", "#8f1130"], ["#fb8a3c", "#93370a"], ["#e361ef", "#77137f"], ["#a3c53e", "#3f6608"],
  ["#c069f5", "#5b16a8"], ["#7d8ba0", "#2f3947"],
];
export function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}
export function TAvatar({ name, color, size, onClick, className, title }: {
  name: string; color?: string | null; size?: "sm" | "md" | "lg" | "xl"; onClick?: () => void; className?: string; title?: string;
}) {
  const [a, b] = AV_GRADIENTS[hashOf(name ?? "") % AV_GRADIENTS.length];
  const style: React.CSSProperties = color
    ? { background: `linear-gradient(150deg, ${color}, ${shade(color)})`, color: "#fff" }
    : { background: `linear-gradient(150deg, ${a}, ${b})` };
  const cls = cn("tavatar", size === "sm" && "tavatar--sm", size === "lg" && "tavatar--lg", size === "xl" && "tavatar--xl", className);
  if (onClick) {
    return <button type="button" onClick={onClick} className={cn(cls, "tavatar-btn")} style={style} title={title ?? name} aria-label={title ?? name}>{initialsOf(name)}</button>;
  }
  return <span className={cls} style={style} title={title ?? name} aria-hidden>{initialsOf(name)}</span>;
}
function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0x7fffffff;
  return h;
}
function shade(hex: string): string {
  try {
    const n = parseInt(hex.replace("#", ""), 16);
    const r = Math.max(0, ((n >> 16) & 255) - 74), g = Math.max(0, ((n >> 8) & 255) - 74), b = Math.max(0, (n & 255) - 74);
    return `rgb(${r},${g},${b})`;
  } catch { return "#333"; }
}

/* ---------- labeled field (dialogs & forms) ---------- */
export function TField({ label, type = "text", value, onChange, placeholder, options, rows, className, id, min, max, disabled, hint }: {
  label?: string;
  type?: "text" | "date" | "number" | "select" | "textarea";
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  options?: { value: string; label: string }[];
  rows?: number;
  className?: string;
  id?: string;
  min?: string | number;
  max?: string | number;
  disabled?: boolean;
  hint?: string;
}) {
  const fid = React.useId();
  const id_ = id ?? fid;
  return (
    <div className={cn("min-w-0", className)}>
      {label && <label className="tfield-label" htmlFor={id_}>{label}</label>}
      {type === "select" ? (
        <div className="relative">
          <select id={id_} className="tfield appearance-none pr-9" value={String(value)} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label={label}>
            {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--tv-ink-3)]" strokeWidth={2.2} />
        </div>
      ) : type === "textarea" ? (
        <textarea id={id_} className="tfield resize-none" rows={rows ?? 3} value={String(value)} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} />
      ) : (
        <input id={id_} type={type} className="tfield" value={String(value)} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} min={min} max={max} disabled={disabled} />
      )}
      {hint && <p className="text-[10.5px] font-semibold text-[var(--tv-ink-3)] mt-1">{hint}</p>}
    </div>
  );
}

/* ---------- inline editable field (profiles) ---------- */
export function TInline({ label, value, onSave, type = "text", options, placeholder, empty = "—", multiline, className }: {
  label: string;
  value: string | null;
  onSave: (v: string) => Promise<unknown>;
  type?: "text" | "date" | "select";
  options?: { value: string; label: string }[];
  placeholder?: string;
  empty?: string;
  multiline?: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [busy, setBusy] = useState(false);
  if (editing) {
    return (
      <div className={cn("flex flex-col gap-1.5 min-w-0", className)}>
        <span className="tfield-label">{label}</span>
        <div className="flex gap-1.5 min-w-0">
          {type === "select" ? (
            <select className="tfield" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus aria-label={label}>
              {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : multiline ? (
            <textarea className="tfield resize-none" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus aria-label={label} />
          ) : (
            <input className="tfield" type={type} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus aria-label={label} placeholder={placeholder} />
          )}
          <button type="button" className="tbtn tbtn--ico tbtn--sm shrink-0" disabled={busy} aria-label="Save"
            onClick={async () => {
              setBusy(true);
              try { await onSave(draft); setEditing(false); } finally { setBusy(false); }
            }}>
            {busy ? <Loader2 className="h-[13px] w-[13px] animate-spin" /> : <Check className="h-[13px] w-[13px]" strokeWidth={2.6} />}
          </button>
          <button type="button" className="tbtn tbtn--ghost tbtn--sm tbtn--ico shrink-0" aria-label="Cancel" onClick={() => { setDraft(value ?? ""); setEditing(false); }}>
            <X className="h-[13px] w-[13px]" strokeWidth={2.6} />
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className={cn("flex flex-col gap-1 min-w-0", className)}>
      <span className="tfield-label">{label}</span>
      <button type="button" className="tinline group w-full text-left" onClick={() => { setDraft(value ?? ""); setEditing(true); }} aria-label={`Edit ${label}`}>
        <span className="view" title={value || empty}>
          <span className={cn("truncate", !value && "text-[var(--tv-ink-3)]")}>{value || empty}</span>
          <PencilHint />
        </span>
      </button>
    </div>
  );
}

function PencilHint() {
  return <span className="hint opacity-0 group-hover:opacity-100 transition-opacity font-[600]">tap to edit</span>;
}

/* ---------- glass dialog ---------- */
export function TDialog({ open, onOpenChange, icon: Icon, title, sub, children, footer, size, zone = "jade" }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  icon?: IconCmp;
  title: string;
  sub?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "md" | "lg";
  zone?: Zone;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onOpenChange(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);
  if (!open) return null;
  return (
    <div className={cn("tv", zoneClass(zone))} style={{ position: "fixed", inset: 0, zIndex: 90 }}>
      <div className="tdlg-veil" onMouseDown={(e) => { if (e.target === e.currentTarget) onOpenChange(false); }}>
        <div className={cn("tdlg", size === "lg" && "tdlg--lg")} role="dialog" aria-modal="true" aria-label={title}>
          <div className="tdlg-head">
            {Icon && <span className="tgem"><Icon className="h-[17px] w-[17px]" strokeWidth={2.1} /></span>}
            <div className="grow min-w-0">
              <h2 className="font-[800] text-[15px] leading-tight font-bricolage truncate" title={title}>{title}</h2>
              {sub && <p className="tv-sub truncate" title={sub}>{sub}</p>}
            </div>
            <button type="button" className="ticonbtn" onClick={() => onOpenChange(false)} aria-label="Close dialog">
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
          <div className="tdlg-body tv-scroll">{children}</div>
          {footer && <div className="tdlg-foot">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------- confirm dialog ---------- */
export function TConfirm({ open, onOpenChange, title, body, confirmLabel = "Confirm", danger, busy, onConfirm, icon }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; body: string;
  confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; icon?: IconCmp;
}) {
  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={icon ?? AlertTriangle} title={title} zone={danger ? "rose" : "amber"} size="md"
      footer={
        <>
          <TBtn variant="ghost" onClick={() => onOpenChange(false)}>Cancel</TBtn>
          <TBtn variant={danger ? "danger" : "solid"} busy={busy} onClick={onConfirm}>{confirmLabel}</TBtn>
        </>
      }>
      <p className="tv-sub">{body}</p>
    </TDialog>
  );
}

/* ---------- states ---------- */
export function TEmpty({ icon: Icon, cap, sub, action }: { icon?: IconCmp; cap: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="tempty">
      {Icon && <span className="tgem tgem--soft"><Icon className="h-[17px] w-[17px]" strokeWidth={2} /></span>}
      <p className="cap">{cap}</p>
      {sub && <p className="sub">{sub}</p>}
      {action}
    </div>
  );
}
export function TErr({ msg, retry, cap = "Something went wrong" }: { msg?: string; retry?: () => void; cap?: string }) {
  return (
    <div className="terr" role="alert">
      <AlertTriangle className="h-5 w-5 text-rose-500" strokeWidth={2.1} />
      <p className="cap">{cap}</p>
      {msg && <p className="sub">{msg}</p>}
      {retry && <TBtn variant="ghost" size="sm" onClick={retry}>Retry</TBtn>}
    </div>
  );
}
export function TSkel({ className, h = 84, w }: { className?: string; h?: number; w?: number }) {
  return <div className={cn("tskel", className)} style={{ height: h, ...(w != null ? { width: w } : {}) }} aria-hidden />;
}

/* ---------- meter ---------- */
export function TMeter({ value, max = 100, className, label }: { value: number; max?: number; className?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(max, 1)) * 100));
  return (
    <div className={cn("w-full min-w-0", className)}>
      <div className="tmeter" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ---------- academic year picker + hook ---------- */
export type YearRow = { id: string; name: string; isCurrent: boolean; archived?: boolean; startDate?: string; endDate?: string };
export function useYears() {
  return useQuery<YearRow[]>({
    queryKey: ["dm4-years-lite"],
    queryFn: async () => {
      const res = await api<{ years: YearRow[] }>("/api/dm/years");
      return res.years.filter((y) => !y.archived);
    },
    staleTime: 60_000,
  });
}
export function YearPicker({ years, value, onChange, currentYearId, className, compact }: {
  years: YearRow[]; value: string; onChange: (id: string) => void; currentYearId?: string; className?: string; compact?: boolean;
}) {
  return (
    <div className={cn("relative", className)}>
      <CalendarRange className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-[15px] w-[15px] text-[var(--z)]" strokeWidth={2.2} />
      <select
        className="tfield tfield--year appearance-none font-bold cursor-pointer"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Academic year"
      >
        {years.map((y) => (
          <option key={y.id} value={y.id}>
            {y.id}{compact ? "" : currentYearId === y.id ? " · current" : ""}{compact ? "" : ` — ${y.name}`}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--tv-ink-3)]" strokeWidth={2.2} />
    </div>
  );
}

/* ---------- formatters ---------- */
export const fmtNum = (n: number | null | undefined, fallback = "—"): string =>
  n == null ? fallback : Number.isInteger(n) ? String(n) : n.toFixed(1);
export const fmtPct = (n: number | null | undefined, fallback = "—"): string =>
  n == null ? fallback : `${Math.round(n * 10) / 10}%`;
export const fmtDate = (d: string | Date | null | undefined): string =>
  d == null ? "—" : new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export function fmtWhen(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const t = new Date(d).getTime();
  const diff = Date.now() - t;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return fmtDate(d);
}
export const todayKey = (): string => new Date().toISOString().slice(0, 10);

/* ---------- tone maps ---------- */
export const SEVERITY_TONE: Record<string, "info" | "warn" | "fix"> = { MINOR: "info", MODERATE: "warn", MAJOR: "fix", SEVERE: "fix" };
export const SEVERITY_LABEL: Record<string, string> = { MINOR: "Minor", MODERATE: "Moderate", MAJOR: "Major", SEVERE: "Severe" };
export const STATUS_TONE: Record<string, "ok" | "warn" | "fix" | "info" | "mute"> = {
  ACTIVE: "ok", SUSPENDED: "fix", ARCHIVED: "mute", TRANSFERRED: "info", GRADUATED: "ok", INACTIVE: "mute",
  DRAFT: "mute", REVIEW: "warn", PUBLISHED: "ok", PENDING: "warn", UNDER_REVIEW: "info", APPROVED: "ok", REJECTED: "fix",
  VOIDED: "mute",
};
export const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Active", SUSPENDED: "Suspended", ARCHIVED: "Archived", TRANSFERRED: "Transferred", GRADUATED: "Graduated", INACTIVE: "Inactive",
};

/* ---------- drag helpers (roster reorder) ---------- */
export const GripHint = () => <GripVertical className="grip h-4 w-4" strokeWidth={2} aria-hidden />;
