"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, AlertTriangle, Loader2, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import "./director-os.css";

/* ============================================================
   DIRECTOR OS KIT — the shared atoms every workspace uses.
   Zone accent + material classes come from director-os.css;
   these components wrap them with strict, clutter-free layout.
   ============================================================ */

export type ZoneKey = "indigo" | "emerald" | "gold" | "cobalt" | "coral" | "plum" | "teal" | "navy";

export const zoneClass = (z: ZoneKey) => `dx-z--${z}`;

type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }>;

/** Screen scaffold: zone canvas + compact header. Zero prose. */
export function ZoneScreen({ zone, overline, title, icon: Icon, pills, children }: {
  zone: ZoneKey;
  overline: string;
  title: string;
  icon: IconCmp;
  pills?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("dx-root", zoneClass(zone))}>
      <div className="dx-screen">
        <div className="dx-wrap">
          <header className="flex items-center gap-3">
            <span className="dx-gem">
              <Icon className="h-[21px] w-[21px]" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="dx-overline">{overline}</p>
              <h1 className="dx-headline truncate text-[19px] leading-tight text-[color:var(--dx-ink)] sm:text-[22px]" title={title}>
                {title}
              </h1>
            </div>
            {pills && <div className="hidden sm:flex items-center gap-1.5">{pills}</div>}
          </header>
          {pills && <div className="flex sm:hidden items-center gap-1.5 flex-wrap">{pills}</div>}
          {children}
        </div>
      </div>
    </div>
  );
}

/** Big sculpted action button with tactile + async states. */
export function Pod({ label, icon: Icon, state = "idle", onClick, soft, disabled, className, type = "button", title }: {
  label: string;
  icon?: IconCmp;
  state?: "idle" | "saving" | "synced" | "error";
  onClick?: () => void;
  soft?: boolean;
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
  title?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || state === "saving"}
      data-state={state}
      title={title ?? label}
      className={cn("dx-pod text-[13px]", soft && "dx-pod--soft", className)}
    >
      {state === "saving" ? (
        <Loader2 className="h-[15px] w-[15px] animate-spin" strokeWidth={2.4} />
      ) : state === "synced" ? (
        <Check className="h-[15px] w-[15px]" strokeWidth={2.6} />
      ) : state === "error" ? (
        <AlertTriangle className="h-[15px] w-[15px]" strokeWidth={2.4} />
      ) : (
        Icon && <Icon className="h-[15px] w-[15px]" strokeWidth={2.2} />
      )}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}

/** Status pill — tone classes from director-os.css. */
export function Pill({ children, tone = "zone", dot, className }: {
  children: React.ReactNode;
  tone?: "zone" | "ok" | "warn" | "fix" | "solid";
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("dx-pill", tone === "zone" ? "" : `dx-pill--${tone}`, dot && "dx-pill--dot", className)}>{children}</span>
  );
}

/** Small accent icon pod (sculpted bezel). */
export function Gem({ icon: Icon, soft, size = "md", className }: { icon: IconCmp; soft?: boolean; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span className={cn("dx-gem", size !== "md" && `dx-gem--${size}`, soft && "dx-gem--soft", className)}>
      <Icon className={cn(size === "lg" ? "h-[26px] w-[26px]" : size === "sm" ? "h-[16px] w-[16px]" : "h-[20px] w-[20px]")} strokeWidth={2} />
    </span>
  );
}

/** Command-home metric pulse pill. */
export function PulsePill({ icon: Icon, value, label, onClick }: {
  icon: IconCmp;
  value: React.ReactNode;
  label: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <span className="dx-gem dx-gem--sm">
        <Icon className="h-4 w-4" strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <b className="dx-num block text-[17px] leading-none text-[color:var(--zx-ink)]">{value}</b>
        <span className="mt-1 block truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">{label}</span>
      </span>
    </>
  );
  return onClick ? (
    <button onClick={onClick} className="dx-pulse w-full text-left" aria-label={label}>
      {inner}
    </button>
  ) : (
    <div className="dx-pulse">{inner}</div>
  );
}

/** Big tactile action tile for the command dock. */
export function ActionTile({ icon: Icon, label, hint, zone, onClick }: {
  icon: IconCmp;
  label: string;
  hint: string;
  zone: ZoneKey;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn("dx-clay dx-clay--sq dx-press dx-sheen group flex flex-col items-start gap-3 p-4 text-left", zoneClass(zone))}
      aria-label={`${label} — ${hint}`}
    >
      <span className="dx-gem">
        <Icon className="h-[20px] w-[20px]" strokeWidth={2.1} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-extrabold text-[color:var(--zx-ink)]">{label}</span>
        <span className="mt-0.5 block truncate text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">{hint}</span>
      </span>
      <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-[color:var(--zx)] opacity-70 transition-transform group-hover:translate-x-0.5" strokeWidth={2.4} />
    </button>
  );
}

/** Empty state — dashed, quiet, honest. */
export function EmptyState({ icon: Icon, title, hint, children }: { icon?: IconCmp; title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="dx-empty">
      {Icon && <Icon className="h-6 w-6 opacity-60" strokeWidth={1.8} />}
      <p className="text-[13px] font-bold text-[color:var(--dx-ink)]">{title}</p>
      {hint && <p className="text-[11.5px] font-medium text-[color:var(--dx-ink-2)]">{hint}</p>}
      {children}
    </div>
  );
}

/** Error state with one-tap retry. */
export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="dx-empty">
      <AlertTriangle className="h-6 w-6 opacity-70" strokeWidth={1.9} />
      <p className="text-[13px] font-bold text-[color:var(--dx-ink)]">Could not reach the school server</p>
      {onRetry && (
        <Pod label="Retry" icon={Loader2} onClick={onRetry} soft />
      )}
    </div>
  );
}

/** Loading skeleton block. */
export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("dx-skeleton h-16 w-full", className)} aria-hidden />;
}

/** Invalidate every client query — the "Sync All Now" action. */
export function useRefreshAll() {
  const qc = useQueryClient();
  return React.useCallback(() => qc.invalidateQueries(), [qc]);
}

/* ---------- tiny formatters ---------- */

export function fmtWhen(iso: string | null | undefined): string {
  if (!iso) return "never";
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  if (diff < 45_000) return "just now";
  if (diff < 3_600_000) return `${Math.max(1, Math.round(diff / 60_000))}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

export function fmtNum(n: number): string {
  return n.toLocaleString("en-US");
}
