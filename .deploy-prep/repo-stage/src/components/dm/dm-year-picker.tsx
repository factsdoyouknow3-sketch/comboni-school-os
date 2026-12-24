"use client";

import * as React from "react";
import { CalendarRange, Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { DmPill } from "./dm-kit";

/* ============================================================
   DM YEAR PICKER — the school-calendar selector used on every
   year-scoped screen. Compact chip → clay popover of years with
   current marker. Value is the plain year id ("2026/27").
   ============================================================ */

export function DmYearPicker({ years, value, onChange, className, disabled }: {
  years: { id: string; name: string; isCurrent: boolean }[];
  value: string;
  onChange: (yearId: string) => void;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const current = years.find((y) => y.id === value) ?? (years.find((y) => y.isCurrent) ?? null);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn("dmp cursor-pointer dmv-press", className)}
          disabled={disabled}
          aria-label={`Academic year: ${current?.id ?? value}. Open to switch.`}
          type="button"
        >
          <CalendarRange className="h-3 w-3" strokeWidth={2.4} aria-hidden />
          {current?.id ?? (value || "Year")}
          <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} strokeWidth={2.6} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="w-56 rounded-[20px] border p-2 z-50"
        style={{
          background: "color-mix(in srgb, var(--dmc-base) 92%, transparent)",
          backdropFilter: "blur(18px)",
          borderColor: "color-mix(in srgb, var(--z) 26%, transparent)",
          boxShadow: "0 22px 44px -18px color-mix(in srgb, var(--z-deep) 48%, transparent), inset 0 1px 0 var(--dmc-hispec)",
        }}
      >
        <div className="dmv-scroll max-h-[290px] space-y-1" role="listbox" aria-label="Academic years">
          {years.map((y) => {
            const on = y.id === value;
            return (
              <button
                key={y.id}
                role="option"
                aria-selected={on}
                onClick={() => { onChange(y.id); setOpen(false); }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-[14px] px-3 py-2.5 text-left transition-colors",
                  on ? "bg-[color:var(--z-soft)]" : "hover:bg-[color:var(--z-soft)]/60",
                )}
                type="button"
              >
                <span className={cn("dmg-em dmg-em--sm shrink-0", on && "dmg-em--solid")}>
                  {on ? <Check className="h-[13px] w-[13px]" strokeWidth={2.8} /> : <CalendarRange className="h-[13px] w-[13px]" strokeWidth={2.2} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="dmv-num block text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{y.id}</span>
                  <span className="block truncate text-[9.5px] font-semibold text-[color:var(--dmc-ink3)]">{y.name}</span>
                </span>
                {y.isCurrent && <DmPill tone="ok" className="!px-1.5 !text-[8.5px]">now</DmPill>}
              </button>
            );
          })}
          {years.length === 0 && (
            <p className="px-3 py-4 text-center text-[11.5px] font-semibold text-[color:var(--dmc-ink3)]">No years yet</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
