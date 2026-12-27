"use client";

import { ChartColumn, Home, MessageSquare, Settings } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
   DIRECTOR MODE v10 — NEBULA GLASS — the bottom dock.
   A full-width anchored dark-glass dock: Home under its
   glowing violet pill aura, Manage with the bar-chart mark,
   Chat with the coral unread badge, Settings with the gear.
   Respects the iOS safe-area inset. Always visible on the
   immersive home canvas — desktop keeps the same centered
   430px rhythm as the deck above it.
   ============================================================ */

export type DockKey = "home" | "manage" | "chat" | "settings";

const DOCK_ITEMS: { key: DockKey; label: string; icon: LucideIcon }[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "manage", label: "Manage", icon: ChartColumn },
  { key: "chat", label: "Chat", icon: MessageSquare },
  { key: "settings", label: "Settings", icon: Settings },
];

export function DirectorBottomNavDock({ active, chatBadge, onSelect }: {
  active: DockKey;
  chatBadge?: number;
  onSelect: (key: DockKey) => void;
}) {
  return (
    <nav className="dm-dock" aria-label="Primary">
      <div className="dm-dock-row">
        {DOCK_ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              className={cn("dm-dock-item", isActive && "is-active")}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
            >
              {isActive && <span className="dm-dock-pill" aria-hidden />}
              <span className="relative">
                <item.icon className="h-[21px] w-[21px]" strokeWidth={isActive ? 2.3 : 1.9} />
                {item.key === "chat" && !!chatBadge && chatBadge > 0 && (
                  <span className="dm-dock-badge">{chatBadge > 9 ? "9+" : chatBadge}</span>
                )}
              </span>
              <span className="dm-dock-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
