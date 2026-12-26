"use client";

import { useTheme } from "next-themes";
import { Bell, Crown, Moon, Sun } from "lucide-react";

/* ============================================================
   DIRECTOR MODE v10 — NEBULA GLASS — the top header.
   Brand cluster (real Comboni crest on its violet glass
   pedestal · wordmark · hairline) + the warm-gold Director
   Mode role pill + dark-glass theme toggle and notification
   bell with its coral badge. Single row, zero wrapping,
   sticky above the canvas.
   ============================================================ */
export function DirectorTopHeader({ unreadNotifications, onNotifications }: {
  unreadNotifications: number;
  onNotifications: () => void;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  return (
    <header className="dm-header">
      <div className="dm-header-row">
        {/* the brand cluster — the real Comboni crest on its glass pedestal */}
        <span className="dm-emblem" aria-hidden>
          <span className="dm-emblem-halo" />
          {/* the school's real shield: 449×614 transparent PNG (magenta is hidden chroma-key, never rendered) */}
          <img src="/school/logo.png" alt="" width={21} height={29} draggable={false} className="dm-emblem-crest" />
        </span>
        <p className="dm-wordmark">Comboni OS</p>
        <span className="dm-hairline" aria-hidden />
        <span className="dm-role-pill">
          <Crown className="h-[13px] w-[13px]" strokeWidth={2.3} aria-hidden />
          Director Mode
        </span>

        <div className="min-w-0 flex-1" />

        {/* utility cluster */}
        <button
          type="button"
          className="dm-icon-btn"
          onClick={() => setTheme(dark ? "light" : "dark")}
          aria-label="Toggle theme"
          title="Toggle theme"
        >
          {dark ? (
            <Moon className="h-[17px] w-[17px]" strokeWidth={1.8} style={{ color: "#c4b5fd" }} />
          ) : (
            <Sun className="h-[17px] w-[17px]" strokeWidth={1.8} style={{ color: "#fde68a" }} />
          )}
        </button>
        <button
          type="button"
          className="dm-icon-btn"
          onClick={onNotifications}
          aria-label={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : "Notifications"}
          title="Notifications"
        >
          <Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />
          {unreadNotifications > 0 && (
            <span className="dm-notif-badge">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>
          )}
        </button>
      </div>
    </header>
  );
}
