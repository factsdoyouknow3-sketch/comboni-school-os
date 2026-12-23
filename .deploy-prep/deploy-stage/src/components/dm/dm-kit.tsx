"use client";

import * as React from "react";
import { AlertTriangle, Check, ChevronLeft, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import "./dm-os.css";

/* ============================================================
   DM KIT — the shared atoms of the rebuilt Director Mode.
   Every surface derives from dm-os.css zone materials:
   one hue world per screen, clay + glass + 3D buttons.
   Zero prose, compact information, keyboard-first.
   ============================================================ */

export type Zone = "jade" | "teal" | "honey" | "iris" | "coral" | "berry" | "tang" | "sprout" | "plum" | "smoke";
type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number }>;

export const zoneClass = (z: Zone) => `dmv--${z}`;

/* ---------- screen scaffold ---------- */
export function DmScreen({ zone, overline, title, icon: Icon, pills, onBack, backLabel, children, wide }: {
  zone: Zone;
  overline: string;
  title: string;
  icon: IconCmp;
  pills?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn("dmv", zoneClass(zone))}>
      <div className="dmv-screen">
        <div className={cn("dmv-wrap", wide && "!max-w-[1320px]")}>
          <header className="flex items-center gap-3 dmv-rise">
            {onBack ? (
              <button
                onClick={onBack}
                className="dmb dmb--ghost dmb--ico"
                aria-label={backLabel ?? "Back"}
                title={backLabel ?? "Back"}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
              </button>
            ) : (
              <span className="dmg-em"><Icon className="h-[19px] w-[19px]" strokeWidth={2} /></span>
            )}
            <div className="min-w-0 flex-1">
              <p className="dmv-eyebrow">{overline}</p>
              <h1 className="dmv-title truncate text-[19px] leading-tight sm:text-[22px]" title={title}>{title}</h1>
            </div>
            {pills && <div className="hidden sm:flex items-center gap-1.5 shrink-0">{pills}</div>}
          </header>
          {pills && <div className="flex sm:hidden items-center gap-1.5 flex-wrap dmv-rise">{pills}</div>}
          {children}
        </div>
      </div>
    </div>
  );
}

/* ---------- sculpted button ---------- */
export function DmButton({ icon: Icon, children, onClick, variant = "solid", size, type = "button", disabled, busy, className, title, ariaLabel }: {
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
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      title={title}
      aria-label={ariaLabel}
      className={cn(
        "dmb",
        variant === "ghost" && "dmb--ghost",
        variant === "danger" && "dmb--danger",
        size === "sm" && "dmb--sm",
        size === "ico" && "dmb--ico",
        className,
      )}
    >
      {busy ? <Loader2 className="h-[15px] w-[15px] animate-spin" strokeWidth={2.4} /> : Icon && <Icon className="h-[15px] w-[15px]" strokeWidth={2.2} />}
      {children && <span className="whitespace-nowrap">{children}</span>}
    </button>
  );
}

/* ---------- status chip ---------- */
export function DmPill({ children, tone, dot, className, onClick, title }: {
  children: React.ReactNode;
  tone?: "ok" | "warn" | "fix" | "info" | "mute";
  dot?: boolean;
  className?: string;
  onClick?: () => void;
  title?: string;
}) {
  const cls = cn("dmp", tone && `dmp--${tone}`, dot && "dmp--dot", onClick && "cursor-pointer dmv-press", className);
  return onClick ? (
    <button onClick={onClick} className={cls} title={title} type="button">{children}</button>
  ) : (
    <span className={cls} title={title}>{children}</span>
  );
}

/* ---------- icon bezel ---------- */
export function DmGem({ icon: Icon, size = "md", solid, className }: { icon: IconCmp; size?: "sm" | "md" | "lg"; solid?: boolean; className?: string }) {
  return (
    <span className={cn("dmg-em", size !== "md" && `dmg-em--${size}`, solid && "dmg-em--solid", className)}>
      <Icon className={size === "lg" ? "h-[23px] w-[23px]" : size === "sm" ? "h-[15px] w-[15px]" : "h-[18px] w-[18px]"} strokeWidth={2} />
    </span>
  );
}

/* ---------- stat pod ---------- */
export function DmStat({ icon: Icon, value, label, sub, onClick, className, title }: {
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
        <span className="dmg-em dmg-em--sm mb-1">
          <Icon className="h-[15px] w-[15px]" strokeWidth={2.2} />
        </span>
      )}
      <b className="dmv-num text-[19px] leading-none text-[color:var(--dmc-ink)]">{value}</b>
      <span className="text-[9.5px] font-bold uppercase tracking-[0.13em] text-[color:var(--dmc-ink2)]">{label}</span>
      {sub != null && <span className="dmv-num text-[10.5px] leading-tight text-[color:var(--dmc-ink3)]">{sub}</span>}
    </>
  );
  return onClick ? (
    <button onClick={onClick} className={cn("dms", className)} aria-label={`${label}: ${value}`} title={title}>
      {body}
    </button>
  ) : (
    <div className={cn("dms", className)} title={title}>{body}</div>
  );
}

/* ---------- big 3D grade/subject tile ---------- */
export function DmTile3D({ zone, top, numeral, label, sub, onClick, disabled, icon: Icon, tail, className }: {
  zone: Zone;
  top?: React.ReactNode;
  numeral?: React.ReactNode;
  label: string;
  sub?: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  icon?: IconCmp;
  tail?: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn("dmg3", zoneClass(zone), className)}
      aria-label={sub ? `${label} — ${typeof sub === "string" ? sub : ""}`.trim() : label}
    >
      <span className="absolute right-3.5 top-3 flex items-center gap-1.5">
        {top}
        {Icon && <Icon className="h-4 w-4 text-[color:var(--z)]" strokeWidth={2.2} />}
        {tail}
      </span>
      {numeral != null && <span className="dmg3-num">{numeral}</span>}
      <span className="dmv-title text-[15px] leading-tight text-[color:var(--dmc-ink)]">{label}</span>
      {sub != null && <span className="dmv-num text-[10px] text-[color:var(--dmc-ink3)]">{sub}</span>}
    </button>
  );
}

/* ---------- search bar ---------- */
export function DmSearch({ value, onChange, placeholder, autoFocus, id }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  id?: string;
}) {
  return (
    <div className="dmq">
      <Search className="h-4 w-4 shrink-0 text-[color:var(--z)]" strokeWidth={2.3} aria-hidden />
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
        <button onClick={() => onChange("")} className="text-[color:var(--dmc-ink3)] hover:text-[color:var(--dmc-ink)] text-[13px] font-bold px-1" aria-label="Clear search" type="button">
          ✕
        </button>
      )}
    </div>
  );
}

/* ---------- clay tab rail ---------- */
export function DmTabs({ tabs, value, onChange, className }: {
  tabs: { key: string; label: string; icon?: IconCmp; badge?: React.ReactNode }[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("dmtabs", className)} role="tablist" aria-label="Section tabs">
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={on}
            data-on={on}
            onClick={() => onChange(t.key)}
            className="dmtab"
            type="button"
          >
            {t.icon && <t.icon className="h-[14px] w-[14px]" strokeWidth={2.3} />}
            {t.label}
            {t.badge != null && (
              <span className="dmv-num text-[10px] leading-none opacity-80">{t.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- 3D initials avatar ---------- */
export function DmAvatar({ name, color, size = "md", className }: {
  name: string;
  color?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
  const hue = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#6f6a80";
  return (
    <span
      className={cn("dmv-av", size !== "md" && `dmv-av--${size}`, className)}
      style={{ background: `linear-gradient(165deg, ${hue}ee, ${hue}bb 58%, ${hue}dd)` }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}

/* ---------- clay card ---------- */
export function DmCard({ children, className, hero, flat, onClick, style }: {
  children: React.ReactNode;
  className?: string;
  hero?: boolean;
  flat?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const Cls = onClick ? "button" : "div";
  return (
    <Cls
      onClick={onClick}
      style={style}
      className={cn("dmc", hero && "dmc--hero", flat && "dmc--flat", "p-4 sm:p-5 text-left", onClick && "w-full dmv-press", className)}
    >
      {children}
    </Cls>
  );
}

/* ---------- section header inside a card group ---------- */
export function DmSectionHead({ icon: Icon, title, hint, right }: {
  icon?: IconCmp;
  title: string;
  hint?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center gap-3">
      {Icon && (
        <span className="dmg-em dmg-em--sm shrink-0">
          <Icon className="h-[15px] w-[15px]" strokeWidth={2.2} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="dmv-title text-[14px] leading-tight text-[color:var(--dmc-ink)]">{title}</p>
        {hint && <p className="dmv-num text-[10px] text-[color:var(--dmc-ink3)]">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

/* ---------- skeleton / empty / error states ---------- */
export function DmSkeleton({ className, h = 40, w }: { className?: string; h?: number; w?: number }) {
  return <div className={cn("dmv-skel", className)} style={{ height: h, width: w }} aria-hidden />;
}

export function DmEmpty({ icon: Icon = Search, title, hint, action }: {
  icon?: IconCmp;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-3xl px-6 py-10 text-center" style={{ minHeight: 160 }}>
      <span className="dmg-em dmg-em--lg opacity-60"><Icon className="h-6 w-6" strokeWidth={2} /></span>
      <div>
        <p className="dmv-title text-[14.5px] text-[color:var(--dmc-ink)]">{title}</p>
        {hint && <p className="dmv-sub mt-0.5 text-[12px] font-medium">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function DmError({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl px-6 py-10 text-center" style={{ minHeight: 160 }}>
      <span className="dmg-em dmg-em--lg" style={{ color: "#e2574c" }}><AlertTriangle className="h-6 w-6" strokeWidth={2} /></span>
      <p className="dmv-title text-[14.5px] text-[color:var(--dmc-ink)]">{message ?? "Couldn't load"}</p>
      {onRetry && <DmButton variant="ghost" size="sm" onClick={onRetry}>Retry</DmButton>}
    </div>
  );
}

/* ---------- inline editable field (click to edit) ---------- */
export function DmField({ label, value, onSave, placeholder, type = "text", options, className, mono, disabled }: {
  label: string;
  value: string | null | undefined;
  onSave?: (v: string) => void;
  placeholder?: string;
  type?: "text" | "select" | "date";
  options?: { value: string; label: string }[];
  className?: string;
  mono?: boolean;
  disabled?: boolean;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value ?? "");
  const [saving, setSaving] = React.useState(false);
  /* reset the draft when the saved value changes (render-phase adjust —
     the React-endorsed alternative to a syncing effect) */
  const [lastValue, setLastValue] = React.useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value ?? "");
  }

  async function commit() {
    if (!onSave || saving) return;
    const next = draft.trim();
    if (next === (value ?? "")) { setEditing(false); return; }
    setSaving(true);
    try {
      await onSave(next);
      setEditing(false);
    } catch {
      setDraft(value ?? "");
    } finally {
      setSaving(false);
    }
  }

  if (disabled || !onSave) {
    return (
      <div className={cn("dmc dmc--flat dmc--sq px-3.5 py-2.5", className)}>
        <p className="dmf-label !mb-1">{label}</p>
        <p className={cn("truncate text-[13px] font-semibold text-[color:var(--dmc-ink)]", mono && "dmv-num")} title={value ?? ""}>
          {value || <span className="text-[color:var(--dmc-ink3)] font-medium">{placeholder ?? "—"}</span>}
        </p>
      </div>
    );
  }

  if (editing) {
    return (
      <div className={cn("dmc dmc--sq px-3.5 py-2.5 !border-[color:var(--z)]", className)} style={{ borderColor: "color-mix(in srgb, var(--z) 45%, transparent)" }}>
        <label className="dmf-label !mb-1">{label}</label>
        {type === "select" && options ? (
          <select
            className="dmf !min-h-[34px] !py-1 !text-[13px]"
            value={draft}
            autoFocus
            disabled={saving}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(value ?? ""); setEditing(false); } }}
          >
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : (
          <input
            className="dmf !min-h-[34px] !py-1 !text-[13px]"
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
          <DmButton size="sm" onClick={commit} busy={saving} icon={Check} ariaLabel="Save" />
          <DmButton size="sm" variant="ghost" onClick={() => { setDraft(value ?? ""); setEditing(false); }} ariaLabel="Cancel">Cancel</DmButton>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className={cn("dmc dmc--flat dmc--sq px-3.5 py-2.5 text-left dmv-press hover:!border-[color:var(--z)]", className)}
      title={`Edit ${label.toLowerCase()}`}
    >
      <p className="dmf-label !mb-1">{label}</p>
      <p className={cn("truncate text-[13px] font-semibold text-[color:var(--dmc-ink)]", mono && "dmv-num")}>
        {value || <span className="text-[color:var(--dmc-ink3)] font-medium">{placeholder ?? "—"}</span>}
      </p>
    </button>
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

/* ---------- severity / status tone helpers ---------- */
export const SEVERITY_TONE: Record<string, "warn" | "fix" | "info" | "mute"> = {
  MINOR: "warn", MODERATE: "warn", MAJOR: "fix", SEVERE: "fix",
};
export const STATUS_TONE: Record<string, "ok" | "warn" | "fix" | "mute" | "info"> = {
  ACTIVE: "ok", SUSPENDED: "fix", ARCHIVED: "mute", TRANSFERRED: "info", GRADUATED: "info", INACTIVE: "mute",
  PUBLISHED: "ok", REVIEW: "warn", DRAFT: "mute", PENDING: "warn", UNDER_REVIEW: "info",
  APPROVED: "ok", REJECTED: "fix", VOIDED: "mute",
};

/* ---------- year selector popover trigger (compact) ---------- */
export function YearChip({ year, onClick, active }: { year: string; onClick?: () => void; active?: boolean }) {
  return (
    <DmPill tone={active ? undefined : "mute"} dot={active} onClick={onClick} title="Switch academic year">
      {year}
    </DmPill>
  );
}
