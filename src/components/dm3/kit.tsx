"use client";

import * as React from "react";
import { AlertTriangle, CalendarRange, Check, ChevronDown, ChevronLeft, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/store";
import { Dialog as DialogRoot, DialogPortal, DialogOverlay, DialogContent, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { Popover as PopoverRoot, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import "./prism.css";

/* ============================================================
   PRISM KIT — Director OS v3 shared atoms.
   Clay · glass · liquid. Every screen derives from these.
   ============================================================ */

export type Zone = "jade" | "teal" | "honey" | "iris" | "coral" | "fuchsia" | "tang" | "lime" | "plum" | "slate";
type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }>;

export const zoneClass = (z: Zone) => `pz--${z}`;

/* ---------- screen scaffold ---------- */
export function PScreen({ zone, overline, title, icon: Icon, pills, onBack, backLabel, children, wide, sub }: {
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
}) {
  return (
    <div className={cn("pv pv-stage", zoneClass(zone))}>
      <div className="pv-screen">
        <div className={cn("pv-wrap", wide && "pv-wrap--wide")}>
          <header className="flex items-center gap-3 pv-rise">
            {onBack ? (
              <button
                onClick={onBack}
                className={cn("pbtn pbtn--ghost pbtn--ico", zoneClass(zone))}
                aria-label={backLabel ?? "Back"}
                title={backLabel ?? "Back"}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
              </button>
            ) : (
              <span className={cn("pgem", zoneClass(zone))}>
                <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="pv-eyebrow">{overline}</p>
              <h1 className="pv-title truncate text-[19px] leading-tight sm:text-[22px]" title={title}>{title}</h1>
            </div>
            {pills && <div className="hidden sm:flex items-center gap-1.5 shrink-0">{pills}</div>}
          </header>
          {pills && <div className="flex sm:hidden items-center gap-1.5 flex-wrap pv-rise">{pills}</div>}
          {children}
        </div>
      </div>
    </div>
  );
}

/* ---------- sculpted button ---------- */
export function PButton({ icon: Icon, children, onClick, variant = "solid", size, type = "button", disabled, busy, className, title, ariaLabel, full }: {
  icon?: IconCmp;
  children?: React.ReactNode;
  onClick?: () => void;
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
        "pbtn",
        variant === "ghost" && "pbtn--ghost",
        variant === "danger" && "pbtn--danger",
        size === "sm" && "pbtn--sm",
        size === "ico" && "pbtn--ico",
        full && "pbtn--block",
        className,
      )}
    >
      {busy ? <Loader2 className="h-[14px] w-[14px] animate-spin" strokeWidth={2.4} /> : Icon && <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} />}
      {children && <span className="whitespace-nowrap">{children}</span>}
    </button>
  );
}

/* ---------- status chip ---------- */
export function PChip({ children, tone, dot, className, onClick, title }: {
  children: React.ReactNode;
  tone?: "ok" | "warn" | "fix" | "info" | "mute";
  dot?: boolean;
  className?: string;
  onClick?: () => void;
  title?: string;
}) {
  const cls = cn("pp", tone && `pp--${tone}`, dot && "pp--dot", onClick && "cursor-pointer", className);
  return onClick ? (
    <button onClick={onClick} className={cls} title={title} type="button">{children}</button>
  ) : (
    <span className={cls} title={title}>{children}</span>
  );
}

/* ---------- icon bezel ---------- */
export function PGem({ icon: Icon, size = "md", solid, className }: { icon: IconCmp; size?: "sm" | "md" | "lg"; solid?: boolean; className?: string }) {
  return (
    <span className={cn("pgem", size !== "md" && `pgem--${size}`, solid && "pgem--solid", className)}>
      <Icon className={size === "lg" ? "h-[22px] w-[22px]" : size === "sm" ? "h-[14px] w-[14px]" : "h-[17px] w-[17px]"} strokeWidth={2.1} />
    </span>
  );
}

/* ---------- stat pod ---------- */
export function PStat({ icon: Icon, value, label, sub, onClick, className, title }: {
  icon?: IconCmp;
  value: React.ReactNode;
  label: string;
  sub?: React.ReactNode;
  onClick?: () => void;
  className?: string;
  title?: string;
}) {
  const body = (
    <>
      {Icon && (
        <span className="pgem pgem--sm mb-1.5">
          <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} />
        </span>
      )}
      <b className="pstat-num">{value}</b>
      <span className="pstat-label">{label}</span>
      {sub != null && <span className="pstat-sub">{sub}</span>}
    </>
  );
  return onClick ? (
    <button onClick={onClick} className={cn("pc pstat", className)} aria-label={`${label}: ${value}`} title={title}>
      {body}
    </button>
  ) : (
    <div className={cn("pc pstat", className)} title={title}>{body}</div>
  );
}

/* ---------- big 3D tile (grades / subjects / sections) ---------- */
export function PTile({ zone, numeral, label, sub, onClick, disabled, icon: Icon, top, add, className, tail, ariaLabel }: {
  zone: Zone;
  numeral?: React.ReactNode;
  label: string;
  sub?: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  icon?: IconCmp;
  top?: React.ReactNode;
  add?: boolean;
  className?: string;
  tail?: React.ReactNode;
  ariaLabel?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn("ptile", zoneClass(zone), add && "ptile--add", className)}
      aria-label={ariaLabel ?? (typeof sub === "string" ? `${label} — ${sub}` : label)}
    >
      <span className="absolute right-4 top-4 flex items-center gap-1.5 z-[1]">
        {top}
        {Icon && <Icon className="h-[17px] w-[17px]" style={{ color: "color-mix(in srgb, var(--z-deep) 70%, var(--ink))" }} strokeWidth={2.2} />}
      </span>
      {numeral != null && <span className="ptile-num">{numeral}</span>}
      <span className="pv-title relative z-[1] text-[16px] leading-tight">{label}</span>
      {sub != null && <span className="pv-num relative z-[1] text-[10.5px] font-semibold" style={{ color: "var(--ink-2)" }}>{sub}</span>}
      {tail}
    </button>
  );
}

/* ---------- search bar ---------- */
export function PSearch({ value, onChange, placeholder, autoFocus, id, className }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("psearch", className)}>
      <Search className="h-4 w-4 shrink-0" style={{ color: "var(--z)" }} strokeWidth={2.4} aria-hidden />
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "Search…"}
        autoFocus={autoFocus}
        aria-label={placeholder ?? "Search"}
        spellCheck={false}
      />
      {value && (
        <button onClick={() => onChange("")} style={{ color: "var(--ink-3)" }} className="text-[15px] font-bold px-0.5 hover:opacity-70" aria-label="Clear search" type="button">
          <X className="h-3.5 w-3.5" strokeWidth={2.8} />
        </button>
      )}
    </div>
  );
}

/* ---------- clay tab rail ---------- */
export function PTabs({ tabs, value, onChange, className }: {
  tabs: { key: string; label: string; icon?: IconCmp; badge?: React.ReactNode }[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("ptabs", className)} role="tablist" aria-label="Section tabs">
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={on}
            data-on={on}
            onClick={() => onChange(t.key)}
            className="ptab"
            type="button"
          >
            {t.icon && <t.icon className="h-[14px] w-[14px]" strokeWidth={2.3} />}
            {t.label}
            {t.badge != null && (
              <span className="pv-num text-[10px] leading-none opacity-75">{t.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- 3D initials avatar ---------- */
export function PAvatar({ name, color, size = "md", square, className }: {
  name: string;
  color?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  square?: boolean;
  className?: string;
}) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
  const hue = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#7a7468";
  return (
    <span
      className={cn("pav", size !== "md" && `pav--${size}`, square && "pav--sq", className)}
      style={{ background: `linear-gradient(160deg, ${hue}f2, ${hue}c8 55%, ${hue}e6)` }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}

/* ---------- clay card ---------- */
export function PCard({ children, className, hero, tint, tray, onClick, style }: {
  children: React.ReactNode;
  className?: string;
  hero?: boolean;
  tint?: boolean;
  tray?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const Cls = onClick ? "button" : "div";
  return (
    <Cls
      onClick={onClick}
      style={style}
      className={cn(
        "pc text-left",
        hero && "pc--hero",
        tint && "pc--tint",
        tray && "pc--tray",
        "p-4 sm:p-5",
        onClick && "w-full pc--press pc--hover",
        className,
      )}
    >
      {children}
    </Cls>
  );
}

/* ---------- section head ---------- */
export function PSecHead({ icon: Icon, title, hint, right }: {
  icon?: IconCmp;
  title: string;
  hint?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="psec-head">
      {Icon && (
        <span className="pgem pgem--sm shrink-0">
          <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="pv-title text-[14.5px] leading-tight">{title}</p>
        {hint && <p className="pv-num text-[10px] font-semibold" style={{ color: "var(--ink-3)" }}>{hint}</p>}
      </div>
      {right}
    </div>
  );
}

/* ---------- skeleton / empty / error ---------- */
export function PSkeleton({ className, h = 40, w }: { className?: string; h?: number; w?: number }) {
  return <div className={cn("pskel", className)} style={{ height: h, width: w }} aria-hidden />;
}

export function PEmpty({ icon: Icon = Search, title, hint, action }: {
  icon?: IconCmp;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-3xl px-6 py-10 text-center" style={{ minHeight: 160 }}>
      <span className="pgem pgem--lg opacity-70"><Icon className="h-[22px] w-[22px]" strokeWidth={2} /></span>
      <div>
        <p className="pv-title text-[14.5px]">{title}</p>
        {hint && <p className="mt-0.5 text-[12px] font-medium" style={{ color: "var(--ink-2)" }}>{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function PError({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl px-6 py-10 text-center" style={{ minHeight: 160 }}>
      <span className="pgem pgem--lg" style={{ color: "#dc2626" }}><AlertTriangle className="h-[22px] w-[22px]" strokeWidth={2} /></span>
      <p className="pv-title text-[14.5px]">{message ?? "Couldn't load"}</p>
      {onRetry && <PButton variant="ghost" size="sm" onClick={onRetry}>Retry</PButton>}
    </div>
  );
}

/* ---------- inline editable field ---------- */
export function PField({ label, value, onSave, placeholder, type = "text", options, className, mono, disabled, rows }: {
  label: string;
  value: string | null | undefined;
  onSave?: (v: string) => void;
  placeholder?: string;
  type?: "text" | "select" | "date" | "textarea";
  options?: { value: string; label: string }[];
  className?: string;
  mono?: boolean;
  disabled?: boolean;
  rows?: number;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value ?? "");
  const [saving, setSaving] = React.useState(false);
  const [lastValue, setLastValue] = React.useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value ?? "");
  }

  function commit() {
    if (!onSave || saving) return;
    const next = draft.trim();
    if (next === (value ?? "")) { setEditing(false); return; }
    setSaving(true);
    Promise.resolve(onSave(next))
      .then(() => setEditing(false))
      .catch(() => setDraft(value ?? ""))
      .finally(() => setSaving(false));
  }

  if (disabled || !onSave) {
    return (
      <div className={cn("pc pc--field px-3.5 py-2.5", className)}>
        <p className="pf-label !mb-1">{label}</p>
        <p className={cn("truncate text-[13px] font-semibold", mono && "pv-num")} title={value ?? ""}>
          {value || <span style={{ color: "var(--ink-3)" }} className="font-medium italic">{placeholder ?? "Not set"}</span>}
        </p>
      </div>
    );
  }

  if (editing) {
    return (
      <div className={cn("pc pc--tint px-3.5 py-2.5", className)}>
        <label className="pf-label !mb-1.5">{label}</label>
        {type === "select" && options ? (
          <select
            className="pf !min-h-[36px] !py-1 !text-[13px]"
            value={draft}
            autoFocus
            disabled={saving}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(value ?? ""); setEditing(false); } }}
          >
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : type === "textarea" ? (
          <textarea
            className="pf !min-h-[76px] !py-2 !text-[13px]"
            value={draft}
            rows={rows ?? 3}
            autoFocus
            disabled={saving}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") { setDraft(value ?? ""); setEditing(false); } }}
          />
        ) : (
          <input
            className="pf !min-h-[36px] !py-1 !text-[13px]"
            type={type === "date" ? "date" : "text"}
            value={draft}
            autoFocus
            disabled={saving}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(value ?? ""); setEditing(false); } }}
          />
        )}
        <div className="mt-2 flex items-center gap-1.5">
          <PButton size="sm" onClick={commit} busy={saving} icon={Check} ariaLabel="Save" />
          <PButton size="sm" variant="ghost" onClick={() => { setDraft(value ?? ""); setEditing(false); }}>Cancel</PButton>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className={cn("pc pc--field px-3.5 py-2.5 text-left", className)}
      title={`Edit ${label.toLowerCase()}`}
    >
      <p className="pf-label !mb-1">{label}</p>
      <p className={cn("truncate text-[13px] font-semibold", mono && "pv-num")}>
        {value || <span style={{ color: "var(--ink-3)" }} className="font-medium italic">{placeholder ?? "Not set"}</span>}
      </p>
    </button>
  );
}

/* ---------- glass dialog shell ---------- */
export function PGlassDialog({ open, onOpenChange, title, icon: Icon, zone, children, wide, footer }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  icon?: IconCmp;
  zone: Zone;
  children: React.ReactNode;
  wide?: boolean;
  footer?: React.ReactNode;
}) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[3px] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogContent
          className={cn(
            "pglass fixed left-1/2 top-1/2 z-50 w-[calc(100vw-28px)] -translate-x-1/2 -translate-y-1/2 focus:outline-none",
            "max-h-[86dvh] overflow-y-auto pv-scroll data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
            wide ? "max-w-[720px]" : "max-w-[480px]",
            zoneClass(zone),
          )}
        >
          <div className="pglass-head sticky top-0 z-10 flex items-center gap-3 px-5 pt-4 pb-3">
            <span className="pgem pgem--sm shrink-0">
              {Icon && <Icon className="h-[15px] w-[15px]" strokeWidth={2.2} />}
            </span>
            <DialogTitle className="pv-title flex-1 text-[16px]">{title}</DialogTitle>
            <DialogClose className="pbtn pbtn--ghost pbtn--ico !min-h-[32px] !w-[32px]" aria-label="Close">
              <X className="h-4 w-4" strokeWidth={2.4} />
            </DialogClose>
          </div>
          <div className="px-5 pb-5">{children}</div>
          {footer && <div className="pglass-foot sticky bottom-0 px-5 pb-4 pt-2">{footer}</div>}
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  );
}

/* ---------- confirm dialog ---------- */
export function PConfirm({ open, onOpenChange, title, message, confirmLabel = "Confirm", danger, zone = "coral", onConfirm, busy }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  zone?: Zone;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title={title} zone={danger ? "coral" : zone} icon={danger ? AlertTriangle : Check}>
      <p className="text-[13px] leading-relaxed font-medium" style={{ color: "var(--ink-2)" }}>{message}</p>
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={() => onOpenChange(false)}>Cancel</PButton>
        <PButton variant={danger ? "danger" : "solid"} onClick={onConfirm} busy={busy}>{confirmLabel}</PButton>
      </div>
    </PGlassDialog>
  );
}

/* ---------- formatters ---------- */
export function fmtNum(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString("en-US");
}
export function fmtWhen(iso: string | null | undefined): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Date.now() - t;
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
export function fmtPct(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return `${Math.round(n * 10) / 10}%`;
}

/* ---------- tone helpers ---------- */
export const SEVERITY_TONE: Record<string, "warn" | "fix" | "info" | "mute"> = {
  MINOR: "warn", MODERATE: "warn", MAJOR: "fix", SEVERE: "fix",
};
export const STATUS_TONE: Record<string, "ok" | "warn" | "fix" | "mute" | "info"> = {
  ACTIVE: "ok", SUSPENDED: "fix", ARCHIVED: "mute", TRANSFERRED: "info", GRADUATED: "info", INACTIVE: "mute",
  PUBLISHED: "ok", REVIEW: "warn", DRAFT: "mute", PENDING: "warn", UNDER_REVIEW: "info",
  APPROVED: "ok", REJECTED: "fix", VOIDED: "mute",
};

/* ============================================================
   YEAR PICKER — the shared academic-year selector popover.
   One source of truth: /api/dm/years. Current year marked.
   ============================================================ */
type YearRow = { id: string; name: string; isCurrent: boolean; archived: boolean; terms: { id: string; name: string; isCurrent: boolean }[] };

export function useYears() {
  return useQuery<{ years: YearRow[] }>({
    queryKey: ["dm3-years"],
    queryFn: () => api<{ years: YearRow[] }>("/api/dm/years"),
    staleTime: 60_000,
  });
}

export function YearPicker({ yearId, onChange, zone = "slate", compact }: {
  yearId: string;
  onChange: (id: string) => void;
  zone?: Zone;
  compact?: boolean;
}) {
  const { data } = useYears();
  const [open, setOpen] = React.useState(false);
  const years = data?.years ?? [];
  const active = years.find((y) => y.id === yearId);

  return (
    <PopoverRoot open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className={cn("pychip", zoneClass(zone))} data-on={!!active?.isCurrent} aria-label="Switch academic year" title={active ? `${active.name}${active.isCurrent ? " · current" : ""}` : "Academic year"}>
          <CalendarRange className="h-3.5 w-3.5" strokeWidth={2.3} />
          {active?.id ?? "Year"}
          {active?.isCurrent && <span className="pychip-sub hidden sm:inline">current</span>}
          <ChevronDown className="h-3.5 w-3.5 opacity-60" strokeWidth={2.5} />
        </button>
      </PopoverTrigger>
              <PopoverContent
          sideOffset={8}
          align="end"
          className={cn("pmenu z-50 w-[240px]", zoneClass(zone))}
          style={{ color: "var(--ink)" }}
        >
          <p className="pf-label px-2.5 pt-1.5 pb-1">Academic year</p>
          <div className="max-h-[264px] overflow-y-auto pv-scroll">
            {years.length === 0 && <p className="px-3 py-3 text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>No years yet</p>}
            {years.map((y) => (
              <button
                key={y.id}
                className="pmenu-item"
                data-on={y.id === yearId}
                onClick={() => { onChange(y.id); setOpen(false); }}
                style={y.id === yearId ? { background: "color-mix(in srgb, var(--z) 12%, transparent)" } : undefined}
              >
                <span className="pv-num flex-1">{y.id}</span>
                {y.isCurrent && <span className="pp pp--ok !h-[18px] !text-[9px]">current</span>}
                {y.archived && <span className="pp pp--mute !h-[18px] !text-[9px]">archived</span>}
                {y.id === yearId && <Check className="h-3.5 w-3.5" style={{ color: "var(--z)" }} strokeWidth={2.6} />}
              </button>
            ))}
          </div>
        </PopoverContent>
          </PopoverRoot>
  );
}
