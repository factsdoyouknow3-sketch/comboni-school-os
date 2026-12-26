"use client";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Home, Users, GraduationCap, ChartPie, MessageSquare, IdCard,
  Bell, Sun, Moon, LogOut, Check, Landmark, Settings, ChevronLeft,
  type LucideIcon,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { CrestMark } from "@/components/school/atoms";
import { cn } from "@/lib/utils";
import { ChatScreen } from "@/components/screens/chat";
import { SettingsScreen } from "@/components/screens/settings";
import { Avatar, Card, Medal, Zone, type Zone as Z } from "./kit";
import { D6Home } from "./home";
import { D6Students } from "./students";
import { D6Teachers } from "./teachers";
import { D6Analysis } from "./analysis";

/* ============================================================
   THE DIRECTOR SHELL — exactly six destinations, each with its
   own accent world. Desktop: sculpted glass rail. Mobile:
   floating carved-glass dock with glowing active cradle.
   The sixth slot is the Profile — the Director Card + Settings,
   mirroring the "Me" tab of Student & Teacher modes.
   ============================================================ */

type Dest = { key: Module; label: string; icon: LucideIcon; zone: Z; title: string };
const DESTS: Dest[] = [
  { key: "dm6-home", label: "Home", icon: Home, zone: "emerald", title: "Home" },
  { key: "dm6-students", label: "Students", icon: Users, zone: "teal", title: "Students" },
  { key: "dm6-teachers", label: "Teachers", icon: GraduationCap, zone: "gold", title: "Teachers" },
  { key: "dm6-analysis", label: "Analysis", icon: ChartPie, zone: "plum", title: "Analysis" },
  { key: "dm6-chat", label: "Chat", icon: MessageSquare, zone: "coral", title: "Chat" },
  { key: "dm6-profile", label: "Profile", icon: IdCard, zone: "gold", title: "Director" },
];

export function D6DirectorShell({
  user, yearLabel, unreadChat, unreadNotifications, logout,
}: { user: SessionUser; yearLabel?: string; unreadChat: number; unreadNotifications: number; logout: () => void }) {
  const nav = useNav();
  /* legacy or foreign module keys always land on the Director's
     own Home — the six destinations are the whole world here */
  const current: Module = DESTS.some((d) => d.key === nav.module) ? nav.module : "dm6-home";
  const active = DESTS.find((d) => d.key === current) ?? DESTS[0];
  const zone = active.zone;
  const onProfile = current === "dm6-profile";

  return (
    <div className={cn("d6", `d6-z-${zone}`)}>
      <div className="d6-shell">
        {/* ---------------- desktop rail ---------------- */}
        <aside className="d6-rail hidden lg:flex" aria-label="Director navigation">
          <button type="button" onClick={() => nav.navigate("dm6-home")} className="flex items-center gap-3 px-2 pb-4 pt-1 text-left" aria-label="Comboni School — Director home">
            <CrestMark size={42} />
            <span className="min-w-0">
              <span className="d6-display block truncate text-[0.98rem]" style={{ color: "var(--ink)" }}>COMBONI</span>
              <span className="d6-label block truncate">Director</span>
            </span>
          </button>
          <div className="mx-2 mb-2 h-px" style={{ background: "var(--edge)" }} />
          <nav className="d6-scroll flex-1 py-1">
            {DESTS.map((d) => (
              <button
                key={d.key}
                type="button"
                className={cn("d6-rail-item", `d6-z-${d.zone}`)}
                data-active={current === d.key}
                aria-current={current === d.key ? "page" : undefined}
                onClick={() => nav.navigate(d.key)}
              >
                <span className="d6-rail-gem"><d.icon size={17} strokeWidth={2.2} /></span>
                <span className="truncate">{d.label}</span>
                {d.key === "dm6-chat" && unreadChat > 0 && (
                  <span className="d6-chip ml-auto px-1.5 py-0" style={{ minWidth: 22 }}>{unreadChat > 9 ? "9+" : unreadChat}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="mx-2 my-2 h-px" style={{ background: "var(--edge)" }} />
          <button type="button" className={cn("d6-rail-item", "d6-z-coral")} onClick={logout}>
            <span className="d6-rail-gem"><LogOut size={16} strokeWidth={2.2} /></span>
            <span>Sign out</span>
          </button>
        </aside>

        {/* ---------------- main column ---------------- */}
        <div className="d6-main">
          <header className="d6-topbar">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="lg:hidden"><CrestMark size={34} /></span>
              <div className="min-w-0">
                <h1 className="d6-display truncate text-[1.4rem] leading-tight sm:text-[1.7rem]">{active.title}</h1>
                <p className="hidden text-[0.72rem] font-medium sm:block" suppressHydrationWarning style={{ color: "var(--ink-3)" }}>
                  {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
                </p>
              </div>
            </div>
            {yearLabel && (
              <span className="d6-chip hidden sm:inline-flex" title="Current academic year">
                <Landmark size={12} strokeWidth={2.2} />{yearLabel}
              </span>
            )}
            <NotifBell initialUnread={unreadNotifications} />
            <ThemeToggle />
            <button type="button" onClick={() => nav.navigate("dm6-profile")} aria-label="Director profile" className="active:scale-90 transition-transform">
              <Avatar name={user.displayName} color={user.avatarColor} size={38} />
            </button>
          </header>

          {/* the screen — Home and Chat lock the viewport; everything
              else scrolls within main; Profile scrolls to hold Settings */}
          <main
            className={cn(
              "min-h-0 flex-1",
              current === "dm6-home" || current === "dm6-chat"
                ? "overflow-hidden pb-[calc(84px+env(safe-area-inset-bottom))] lg:pb-0"
                : "d6-scroll overscroll-contain pb-[calc(92px+env(safe-area-inset-bottom))] lg:pb-8",
            )}
          >
            {current === "dm6-home" && <D6Home user={user} yearLabel={yearLabel} />}
            {current === "dm6-students" && <D6Students />}
            {current === "dm6-teachers" && <D6Teachers />}
            {current === "dm6-analysis" && <D6Analysis />}
            {current === "dm6-chat" && (
              <div className="mx-auto h-full w-full max-w-3xl px-2 lg:px-4">
                <ChatScreen embedded />
              </div>
            )}
            {onProfile && <D6Profile user={user} yearLabel={yearLabel} logout={logout} />}
          </main>
        </div>
      </div>

      {/* ---------------- mobile dock — 6 carved-glass slots ---------------- */}
      <nav className="d6-dock-wrap lg:hidden" aria-label="Director navigation">
        <div className="d6-dock w-full max-w-[440px]" style={{ gridTemplateColumns: "repeat(6, minmax(0,1fr))" }}>
          {DESTS.map((d) => (
            <button
              key={d.key}
              type="button"
              className={cn("d6-dock-item", `d6-z-${d.zone}`)}
              data-active={current === d.key}
              aria-current={current === d.key ? "page" : undefined}
              onClick={() => nav.navigate(d.key)}
              aria-label={d.label}
            >
              {current === d.key && <span className="d6-dock-cradle" aria-hidden />}
              <span className="d6-dock-ico relative">
                <d.icon size={17} strokeWidth={2.2} />
                {d.key === "dm6-chat" && unreadChat > 0 && (
                  <span className="absolute -right-1.5 -top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full px-[3px] text-[9px] font-bold" style={{ background: "var(--danger)", color: "var(--badge-ink)" }}>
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

/* ============================================================
   PROFILE — the Director Card + Settings, mirroring the "Me"
   destination of Student & Teacher modes.
   ============================================================ */
function D6Profile({ user, yearLabel, logout }: { user: SessionUser; yearLabel?: string; logout: () => void }) {
  const [view, setView] = useState<"card" | "settings">("card");
  const { resolvedTheme, setTheme } = useTheme();
  const { data } = useQuery<{ counts: { students: number; teachers: number; sections: number } }>({
    queryKey: ["d6", "/api/dm5/home"],
    queryFn: () => api("/api/dm5/home"),
    staleTime: 60_000,
    retry: 1,
  });

  if (view === "settings") {
    return (
      <div className="mx-auto w-full max-w-3xl px-3 pb-4 pt-1 lg:px-6">
        <button type="button" className="d6-key mb-3 gap-1.5 px-4 py-2 text-[0.82rem]" onClick={() => setView("card")}>
          <ChevronLeft size={14} strokeWidth={2.6} /> Director
        </button>
        <Card className="p-2 sm:p-3">
          <SettingsScreen />
        </Card>
      </div>
    );
  }

  return (
    <div className="d6-enter mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pb-6 pt-2">
      {/* ---- the Director Card ---- */}
      <Zone z="gold" className="d6-r-leaf">
        <div className="d6-hero d6-card relative flex flex-col items-center gap-2 overflow-hidden p-6 pt-7">
          <span className="d6-sweep" aria-hidden />
          <span className="d6-ribbon" style={{ width: 150, height: 150, top: -60, right: -46, transform: "rotate(18deg)" }} aria-hidden />
          <span className="d6-medal d6-medal-proud" style={{ width: 84, height: 84, fontSize: "1.6rem", background: "linear-gradient(145deg,#fde68a,#f59e0b 60%,#92400e)" }}>
            <Avatar name={user.displayName} color={user.avatarColor} size={74} />
          </span>
          <p className="d6-display relative z-[2] mt-1 text-center text-[1.5rem] leading-tight">{personNameCard(user.displayName)}</p>
          <span className="d6-chip relative z-[2]"><Landmark size={11} strokeWidth={2.4} />Director</span>
          <div className="relative z-[2] mt-1 flex flex-wrap items-center justify-center gap-1.5">
            {yearLabel && <span className="d6-chip d6-chip-plain">{yearLabel}</span>}
            <span className="d6-chip d6-chip-plain">Comboni · Hawassa</span>
          </div>
          {/* live school stats strip — the school at a glance */}
          <div className="relative z-[2] mt-2 grid w-full grid-cols-3 gap-2">
            {[
              { label: "Students", value: data?.counts.students },
              { label: "Teachers", value: data?.counts.teachers },
              { label: "Sections", value: data?.counts.sections },
            ].map((s) => (
              <div key={s.label} className="flex flex-col items-center gap-0.5 rounded-2 px-2 py-2" style={{ background: "color-mix(in srgb, #f59e0b 12%, transparent)", boxShadow: "inset 0 0 0 1px color-mix(in srgb, #f59e0b 24%, transparent), inset 0 1px 0 rgba(255,255,255,.4)" }}>
                <span className="d6-data text-[1.1rem] font-bold" style={{ color: "var(--hero-ink)" }}>{s.value ?? "—"}</span>
                <span className="text-[0.58rem] font-bold uppercase tracking-wide" style={{ color: "var(--hero-ink)", opacity: 0.8 }}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </Zone>

      {/* ---- actions ---- */}
      <div className="d6-stag flex flex-col gap-2.5">
        <button type="button" className="d6-row py-3.5" onClick={() => setView("settings")}>
          <span className="d6-rail-gem d6-z-gold"><Settings size={17} strokeWidth={2.2} /></span>
          <span className="d6-display flex-1 text-[1.05rem]">Settings</span>
          <ChevronLeft size={16} strokeWidth={2.4} style={{ color: "var(--ink-3)", transform: "rotate(180deg)" }} />
        </button>

        <button type="button" className="d6-row py-3.5" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <span className="d6-rail-gem d6-z-teal">
            <Sun className="dark:hidden" size={17} strokeWidth={2.2} />
            <Moon className="hidden dark:block" size={17} strokeWidth={2.2} />
          </span>
          <span className="d6-display flex-1 text-[1.05rem]">{resolvedTheme === "dark" ? "Dark" : "Light"} Mode</span>
          <span className="d6-switch" data-on={resolvedTheme === "dark"} aria-hidden />
        </button>
      </div>

      {/* ---- sign out: quarantined in its own danger field ---- */}
      <button
        type="button"
        className="d6-card relative flex items-center gap-3 rounded-[24px 14px 24px 16px] py-3.5 pl-4 pr-5 transition-transform active:scale-[0.98]"
        style={{
          background: "color-mix(in srgb, var(--danger) 8%, var(--card))",
          boxShadow: "inset 0 0 0 1.5px color-mix(in srgb, var(--danger) 30%, transparent), inset 0 2px 3px rgba(255,255,255,.5), 0 8px 18px -10px color-mix(in srgb, var(--danger) 45%, transparent)",
        }}
        onClick={logout}
      >
        <span className="d6-rail-gem" style={{ background: "linear-gradient(150deg, color-mix(in srgb, var(--danger) 55%, var(--card)), color-mix(in srgb, var(--danger) 22%, var(--card)))", color: "var(--danger)" }}>
          <LogOut size={17} strokeWidth={2.2} />
        </span>
        <span className="d6-display flex-1 text-left text-[1.05rem]" style={{ color: "var(--danger)" }}>Sign Out</span>
      </button>
    </div>
  );
}

function personNameCard(name: string): string {
  return name.replace(/^(Mr|Sr|Ms|Mrs|Dr)\.?\s+/i, "").trim();
}

/* ---------------- theme toggle ---------------- */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      className="d6-key d6-key-round h-11 w-11 shrink-0"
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
    queryKey: ["d6-notifs"],
    queryFn: () => api("/api/notifications"),
    initialData: { notifications: [], unread: initialUnread },
    staleTime: 5_000,
  });
  const unread = data?.unread ?? initialUnread;

  /* the drawer must never show a stale list: opening it always
     refetches (initialData is fresh for staleTime, so without an
     explicit invalidation the popup could render "No unread" while
     the badge shows a live count) */
  const toggle = () => {
    setOpen((o) => {
      if (!o) qc.invalidateQueries({ queryKey: ["d6-notifs"] });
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
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["d6-notifs"] });
    qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };
  const markOne = async (id: string) => {
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ ids: [id] }) }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["d6-notifs"] });
    qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="d6-key d6-key-round relative h-11 w-11 shrink-0"
        onClick={toggle}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Bell size={17} strokeWidth={2.1} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full px-1 text-[9.5px] font-bold" style={{ background: "var(--danger)", color: "var(--badge-ink)", boxShadow: "0 2px 5px -1px rgba(232,93,117,.6)" }}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <Zone z="coral" className="d6-pop right-0 top-[calc(100%+10px)] w-[320px]">
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="d6-display text-[1rem]" style={{ color: "var(--ink)" }}>Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="flex items-center gap-1 text-[0.72rem] font-bold" style={{ color: "var(--a)" }}>
                <Check size={12} strokeWidth={2.6} /> All read
              </button>
            )}
          </div>
          <div className="d6-scroll max-h-[320px] space-y-1.5 pr-1">
            {(data?.notifications ?? []).length === 0 && (
              <p className="py-8 text-center text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No unread notifications</p>
            )}
            {(data?.notifications ?? []).map((n) => (
              <button key={n.id} type="button" onClick={() => markOne(n.id)} className="d6-row flex-col items-start gap-0.5 text-left">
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
