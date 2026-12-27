"use client";

import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import { Bell, Menu, Moon, Sun } from "lucide-react";
import { useNav, type Module } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { CrestMark } from "@/components/school/atoms";
import { GlobalSearch } from "@/components/app/global-search";
import "./director-glass-home.css";

/* ============================================================
   DIRECTOR JEWEL CHROME — the top brand capsule, the four
   glass utility orbs and the floating jewel dock, mounted by
   the shell ONLY while the Director sits on the home deck.
   Every control routes exactly where the standard chrome did:
   menu → console drawer · search → global search · orb → theme
   toggle · bell → notifications · AT pill / dock → navigation.
   ============================================================ */

type NavIcon = React.ComponentType<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }>;
export type DockItem = { key: Module; label: string; icon: NavIcon };

/* ------------------------------------------------------------
   THE BRAND CAPSULE + FOUR GLASS ORBS
   ------------------------------------------------------------ */
export function DirectorTopbar({ user, unread, onOpenDrawer }: {
  user: SessionUser;
  unread: number;
  onOpenDrawer: () => void;
}) {
  const nav = useNav();
  const { resolvedTheme, setTheme } = useTheme();

  const name = (user.displayName ?? "").replace(/^(?:Mr\.|Ms\.|Mrs\.|Dr\.)\s+/i, "").trim() || "AT";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "AT";

  return (
    <header className="dj-topbar" aria-label="Director console bar">
      <div className="dj-topbar-row">
        {/* ---- the brand capsule: crest · wordmark · hairline · AT pill ---- */}
        <div className="dj-brand">
          <span className="dj-brand-crest" aria-hidden>
            <CrestMark size={28} />
          </span>
          <p className="dj-brand-word">COMBONI&nbsp;OS</p>
          <span className="dj-brand-div" aria-hidden />
          <button type="button" className="dj-role" onClick={() => nav.navigate("me-hub")} aria-label="Account" title="Account">
            {initials}
          </button>
        </div>

        {/* ---- the utility cluster — four convex glass orbs ---- */}
        <div className="dj-orbs">
          {/* drawer menu — mobile only (desktop owns the sidebar) */}
          <button type="button" className="dj-orb lg:hidden" onClick={onOpenDrawer} aria-label="Open console menu" aria-haspopup="dialog">
            <Menu strokeWidth={2.1} />
          </button>

          {/* search — the GlobalSearch trigger, promoted to an orb at every width */}
          <GlobalSearch user={user} variant="mobile" />

          {/* theme toggle — the icon pair swaps via CSS (dark: classes),
              identical SSR + client markup so hydration always matches;
              the orb icon rotates and scales on switch */}
          <button
            type="button"
            className="dj-orb"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
            title="Toggle theme"
          >
            <span className="dj-orb-icon">
              <Sun className="hidden dark:block" strokeWidth={2} style={{ color: "#f5b301" }} />
              <Moon className="dark:hidden" strokeWidth={2} style={{ color: "var(--dj-orb-ink)" }} />
            </span>
          </button>

          {/* notification bell — live unread count, badge anchored inside the orb */}
          <button
            type="button"
            className="dj-orb"
            onClick={() => nav.navigate("inbox", { focus: "notifications" })}
            aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ""}`}
          >
            <Bell strokeWidth={1.9} style={{ color: "#e11d48" }} />
            {unread > 0 && (
              <span className="dj-badge" aria-hidden>
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------
   THE FLOATING JEWEL DOCK — glass capsule, amber active pill
   ------------------------------------------------------------ */
export function DirectorDock({ items, active, badge, onNavigate }: {
  items: DockItem[];
  active: Module;
  badge: (key: Module) => number | undefined;
  onNavigate: (key: Module) => void;
}) {
  return (
    <div className="dj-dock lg:hidden">
      <nav className="dj-dock-cap" aria-label="Primary" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const isActive = active === item.key;
          const count = badge(item.key);
          return (
            <button
              key={item.key}
              type="button"
              className="dj-dock-tab"
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onNavigate(item.key)}
            >
              {isActive && (
                <motion.span
                  layoutId="dj-dock-pill"
                  className="dj-dock-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative inline-grid place-items-center">
                <item.icon
                  className="h-5 w-5"
                  strokeWidth={isActive ? 2.2 : 1.9}
                  style={isActive ? { color: "#fff" } : { color: "var(--dj-dock-ink)" }}
                />
                {!!count && count > 0 && (
                  <span className="dj-dock-badge" aria-hidden>
                    {count > 9 ? "9+" : count}
                  </span>
                )}
              </span>
              <span className="dj-dock-tab-label" style={isActive ? { color: "#fff" } : undefined}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
