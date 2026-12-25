"use client";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Home, Users, GraduationCap, ChartPie, LineChart, MessageSquare, Settings,
  Bell, Sun, Moon, LogOut, Check, Landmark, type LucideIcon,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { CrestMark } from "@/components/school/atoms";
import { cn } from "@/lib/utils";
import { ChatScreen } from "@/components/screens/chat";
import { SettingsScreen } from "@/components/screens/settings";
import { Avatar, Zone, type Zone as Z } from "./kit";
import { Dm5Home } from "./home";
import { Dm5Students } from "./students";
import { Dm5Teachers } from "./teachers";
import { Dm5Analysis } from "./analysis";
import { Dm5Charts } from "./charts";

/* ============================================================
   THE DIRECTOR SHELL — exactly seven destinations, each with
   its own accent world. Desktop: sculpted clay rail. Mobile:
   floating glass dock. The zone class on the root repaints
   the whole world instantly on navigation.
   ============================================================ */

type Dest = { key: Module; label: string; icon: LucideIcon; zone: Z; title: string };
const DESTS: Dest[] = [
  { key: "dm5-home", label: "Home", icon: Home, zone: "coral", title: "Home" },
  { key: "dm5-students", label: "Students", icon: Users, zone: "mint", title: "Students" },
  { key: "dm5-teachers", label: "Teachers", icon: GraduationCap, zone: "lav", title: "Teachers" },
  { key: "dm5-analysis", label: "Analysis", icon: ChartPie, zone: "peach", title: "Analysis" },
  { key: "dm5-charts", label: "Chart", icon: LineChart, zone: "turq", title: "Chart" },
  { key: "dm5-chat", label: "Chat", icon: MessageSquare, zone: "teal", title: "Chat" },
  { key: "dm5-settings", label: "Settings", icon: Settings, zone: "gold", title: "Settings" },
];

export function D5DirectorShell({
  user, yearLabel, unreadChat, unreadNotifications, logout,
}: { user: SessionUser; yearLabel?: string; unreadChat: number; unreadNotifications: number; logout: () => void }) {
  const nav = useNav();
  /* legacy or foreign module keys (e.g. the fresh-login "home") always
     land on the Director's own Home — the seven destinations are the
     whole world here */
  const current: Module = DESTS.some((d) => d.key === nav.module) ? nav.module : "dm5-home";
  const active = DESTS.find((d) => d.key === current) ?? DESTS[0];
  const zone = active.zone;

  return (
    <div className={cn("d5", `d5-z-${zone}`)}>
      <div className="d5-shell">
        {/* ---------------- desktop rail ---------------- */}
        <aside className="d5-rail hidden lg:flex" aria-label="Director navigation">
          <button type="button" onClick={() => nav.navigate("dm5-home")} className="flex items-center gap-3 px-2 pb-4 pt-1 text-left" aria-label="Comboni School — Director home">
            <CrestMark size={42} />
            <span className="min-w-0">
              <span className="d5-display block truncate text-[0.98rem]" style={{ color: "var(--ink)" }}>COMBONI</span>
              <span className="d5-label block truncate">Director</span>
            </span>
          </button>
          <div className="d5-divider mx-1 mb-2" />
          <nav className="d5-rail-scroll">
            {DESTS.map((d) => (
              <button
                key={d.key}
                type="button"
                className={cn("d5-nav", `d5-z-${d.zone}`)}
                data-active={current === d.key}
                aria-current={current === d.key ? "page" : undefined}
                onClick={() => nav.navigate(d.key)}
              >
                <span className="d5-nav-gem"><d.icon size={17} strokeWidth={2.2} /></span>
                <span className="truncate">{d.label}</span>
                {d.key === "dm5-chat" && unreadChat > 0 && (
                  <span className="d5-chip ml-auto px-1.5 py-0 text-[0.64rem]" style={{ minWidth: 22, justifyContent: "center", color: "var(--badge-ink, #fff)" }}>{unreadChat > 9 ? "9+" : unreadChat}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="d5-divider mx-1 my-2" />
          <button type="button" className="d5-nav d5-z-rose" onClick={logout}>
            <span className="d5-nav-gem"><LogOut size={16} strokeWidth={2.2} /></span>
            <span>Sign out</span>
          </button>
        </aside>

        {/* ---------------- main column ---------------- */}
        {/* the whole shell is locked to the viewport; every screen lives
            inside <main> — Home and Chat are fixed-height with internal
            rivers, everything else scrolls within main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="d5-topbar">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="lg:hidden"><CrestMark size={34} /></span>
              <div className="min-w-0">
                <h1 className="d5-display truncate text-[1.5rem] leading-tight sm:text-[1.75rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{active.title}</h1>
                <p className="hidden text-[0.72rem] font-medium sm:block" suppressHydrationWarning style={{ color: "var(--ink-3)" }}>
                  {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
                </p>
              </div>
            </div>
            {yearLabel && (
              <span className="d5-chip hidden sm:inline-flex" title="Current academic year">
                <Landmark size={12} strokeWidth={2.2} />{yearLabel}
              </span>
            )}
            <NotifBell initialUnread={unreadNotifications} />
            <ThemeToggle />
            <button type="button" onClick={() => nav.navigate("dm5-settings")} aria-label="Account" className="animate-micro active:scale-90">
              <Avatar name={user.displayName} color={user.avatarColor} size={38} />
            </button>
          </header>

          {/* the screen — Home and Chat never scroll the page;
              the other destinations scroll inside main */}
          <main
            className={cn(
              "min-h-0 flex-1",
              current === "dm5-home"
                ? "overflow-hidden pb-[calc(86px+env(safe-area-inset-bottom))] lg:pb-0"
                : current === "dm5-chat"
                  ? "overflow-hidden pb-[calc(86px+env(safe-area-inset-bottom))] lg:pb-0"
                  : "overflow-y-auto overscroll-contain pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-8",
            )}
          >
            {current === "dm5-home" && <Dm5Home user={user} yearLabel={yearLabel} />}
            {current === "dm5-students" && <Dm5Students />}
            {current === "dm5-teachers" && <Dm5Teachers />}
            {current === "dm5-analysis" && <Dm5Analysis />}
            {current === "dm5-charts" && <Dm5Charts />}
            {current === "dm5-chat" && (
              <div className="mx-auto h-full w-full max-w-3xl px-2 lg:px-4">
                <ChatScreen embedded />
              </div>
            )}
            {current === "dm5-settings" && (
              <div className="mx-auto w-full max-w-3xl px-3 lg:px-6">
                <SettingsScreen />
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ---------------- mobile dock ---------------- */}
      <nav className="d5-dock-wrap lg:hidden" aria-label="Director navigation">
        <div className="d5-dock" style={{ gridTemplateColumns: "repeat(7, minmax(0,1fr))" }}>
          {DESTS.map((d) => (
            <button
              key={d.key}
              type="button"
              className={cn("d5-nav", "d5-nav-dock", `d5-z-${d.zone}`)}
              data-active={current === d.key}
              aria-current={current === d.key ? "page" : undefined}
              onClick={() => nav.navigate(d.key)}
              aria-label={d.label}
            >
              <span className="d5-nav-gem relative">
                <d.icon size={16} strokeWidth={2.2} />
                {d.key === "dm5-chat" && unreadChat > 0 && (
                  <span className="absolute -right-1 -top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full px-[3px] text-[9px] font-bold" style={{ background: "var(--danger)", color: "var(--badge-ink, #fff)" }}>
                    {unreadChat > 9 ? "9+" : unreadChat}
                  </span>
                )}
              </span>
              <span className="w-full truncate text-center">{d.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

/* ---------------- theme toggle ---------------- */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      className="d5-key d5-key-round h-11 w-11 shrink-0"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle light and dark theme"
      title="Toggle theme"
    >
      {/* CSS-driven icon swap — theme flips instantly everywhere,
          open pop-ups and charts included, with zero hydration flicker */}
      <Moon className="hidden dark:block" size={17} strokeWidth={2.1} />
      <Sun className="dark:hidden" size={17} strokeWidth={2.1} />
    </button>
  );
}

/* ---------------- notification bell + popup ---------------- */
type Notif = { id: string; type: string; title: string; body: string; read: boolean; createdAt: string };

export function NotifBell({ initialUnread }: { initialUnread: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const { data } = useQuery<{ notifications: Notif[]; unread: number }>({
    queryKey: ["d5-notifs"],
    queryFn: () => api("/api/notifications"),
    initialData: { notifications: [], unread: initialUnread },
    staleTime: 5_000,
  });
  const unread = data?.unread ?? initialUnread;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); window.removeEventListener("keydown", onKey); };
  }, [open]);

  const markAll = async () => {
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["d5-notifs"] });
    qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };
  const markOne = async (id: string) => {
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ ids: [id] }) }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["d5-notifs"] });
    qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="d5-key d5-key-round relative h-11 w-11 shrink-0"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Bell size={17} strokeWidth={2.1} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full px-1 text-[9.5px] font-bold" style={{ background: "var(--danger)", color: "var(--badge-ink, #fff)", boxShadow: "0 2px 5px -1px rgba(232,93,117,.6)" }}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <Zone z="coral" className="d5-pop right-0 top-[calc(100%+10px)] w-[320px]">
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="d5-display text-[1rem]" style={{ color: "var(--ink)" }}>Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="flex items-center gap-1 text-[0.72rem] font-bold" style={{ color: "var(--a)" }}>
                <Check size={12} strokeWidth={2.6} /> All read
              </button>
            )}
          </div>
          <div className="d5-scroll max-h-[320px] space-y-1.5 pr-1">
            {(data?.notifications ?? []).length === 0 && (
              <p className="py-8 text-center text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No unread notifications</p>
            )}
            {(data?.notifications ?? []).map((n) => (
              <button key={n.id} type="button" onClick={() => markOne(n.id)} className="d5-row flex-col items-start gap-0.5 text-left">
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-[0.85rem] font-bold" style={{ color: "var(--ink)" }}>{n.title}</span>
                  <span className="shrink-0 text-[0.66rem] font-medium" style={{ color: "var(--ink-3)" }}>
                    {new Date(n.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </span>
                <span className="line-clamp-2 w-full text-[0.78rem] leading-snug" style={{ color: "var(--ink-2)" }}>{n.body}</span>
              </button>
            ))}
          </div>
        </Zone>
      )}
    </div>
  );
}
