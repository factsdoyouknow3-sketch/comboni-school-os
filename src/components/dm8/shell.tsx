"use client";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Home, Landmark, MessageSquare, IdCard as ProfileIcon, LogOut, Settings, Moon, Sun,
  ChevronLeft, type LucideIcon,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ChatScreen } from "@/components/screens/chat";
import { SettingsScreen } from "@/components/screens/settings";
import { CrestMark } from "@/components/school/atoms";
import { useToast } from "@/hooks/use-toast";
import {
  useD8Nav, useScreenTheme, Gel, Avatar, Chip, type D8Tab,
} from "./kit";
import { D8Home } from "./home";
import { D8School } from "./school";

/* ============================================================
   THE DIRECTOR SHELL v8 — strictly four dock destinations:
   Home · School · Chat · Profile. Every sub-world (Students,
   Teachers, Analysis, Rankings, News, Gallery, Timetable) lives
   inside the School tab as a drill-down with breadcrumbs.
   Chat is the exact same ChatScreen the Students and Teachers
   modes use — 100% identical, only permissions differ.
   ============================================================ */

type Dest = { key: D8Tab; label: string; icon: LucideIcon };
const DESTS: Dest[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "school", label: "School", icon: Landmark },
  { key: "chat", label: "Chat", icon: MessageSquare },
  { key: "profile", label: "Profile", icon: ProfileIcon },
];

export function D8DirectorShell({
  user, yearLabel, unreadChat, unreadNotifications, logout,
}: {
  user: SessionUser; yearLabel?: string; unreadChat: number; unreadNotifications: number; logout: () => void;
}) {
  const nav = useD8Nav();
  /* the dock + shared screens follow the global mirrored theme */
  const { resolvedTheme } = useTheme();
  const shellT = resolvedTheme === "light" ? "light" : "dark";

  /* chat keeps the unread badge fresh */
  const qc = useQueryClient();
  useEffect(() => {
    const t = setInterval(() => { qc.invalidateQueries({ queryKey: ["bootstrap"] }); }, 60_000);
    return () => clearInterval(t);
  }, [qc]);

  return (
    <div className={cn("d8x")} data-t={shellT} suppressHydrationWarning>
      <div className="d8-frame">
        <main className="relative min-h-0 flex-1">
          {nav.tab === "home" && <D8Home user={user} yearLabel={yearLabel} unreadNotifications={unreadNotifications} />}
          {nav.tab === "school" && <D8School unreadNotifications={unreadNotifications} yearLabel={yearLabel} />}
          {nav.tab === "chat" && (
            <div className="d8-scroll absolute inset-0 pb-[calc(96px+env(safe-area-inset-bottom))]">
              <ChatScreen embedded />
            </div>
          )}
          {nav.tab === "profile" && <D8Profile user={user} yearLabel={yearLabel} logout={logout} />}
        </main>

        {/* ---------------- the floating 4-tab dock ---------------- */}
        <nav className="d8-dock-wrap" aria-label="Director navigation">
          <div className="d8-dock">
            {DESTS.map((d) => (
              <button
                key={d.key}
                type="button"
                className="d8-dock-item"
                data-active={nav.tab === d.key}
                aria-current={nav.tab === d.key ? "page" : undefined}
                onClick={() => nav.go(d.key)}
                aria-label={d.label}
              >
                <span className="relative flex items-center justify-center">
                  <d.icon size={19} strokeWidth={2.1} />
                  {d.key === "chat" && unreadChat > 0 && <span className="d8-dot-chat" aria-label={`${unreadChat} unread`} />}
                </span>
                <span>{d.label}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}

/* ============================================================
   PROFILE — the Director card, settings + sign out.
   ============================================================ */
function D8Profile({ user, yearLabel, logout }: {
  user: SessionUser; yearLabel?: string; logout: () => void;
}) {
  const [view, setView] = useState<"card" | "settings">("card");
  const { theme, toggle } = useScreenTheme("profile", "dark");
  const { data } = useQuery<{ counts: { students: number; teachers: number; sections: number } }>({
    queryKey: ["d8", "/api/dm5/home"],
    queryFn: () => api("/api/dm5/home"),
    staleTime: 60_000,
    retry: 1,
  });

  return (
    <div className="d8-profile d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
      {/* header */}
      <header className="d8-head">
        {view === "settings" && (
          <button type="button" className="d8-hbtn" onClick={() => setView("card")} aria-label="Back to profile">
            <ChevronLeft size={17} strokeWidth={2.6} />
          </button>
        )}
        <CrestMark size={40} />
        <div className="min-w-0 flex-1">
          <h1 className="d8-display truncate text-[1.4rem]">{view === "settings" ? "Settings" : "Profile"}</h1>
          <p className="truncate text-[0.72rem] font-semibold opacity-60">Director · Comboni Hawassa</p>
        </div>
      </header>

      {view === "settings" ? (
        <div className="d8-enter mx-auto w-full max-w-xl px-4 pb-6 pt-3">
          <div className="d8-card overflow-hidden p-2" style={{ borderRadius: 24 }}>
            <SettingsScreen />
          </div>
        </div>
      ) : (
        <div className="d8-stag mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pb-8 pt-3">
          {/* ---- the Director Card (gold sovereign vault) ---- */}
          <div
            className="relative overflow-hidden rounded-[26px] border p-6 pt-7"
            style={{
              borderColor: "rgba(245, 158, 11, 0.4)",
              background:
                "radial-gradient(120% 150% at 16% -4%, rgba(255, 244, 214, 0.16), transparent 44%), linear-gradient(165deg, #22190b, #171008 58%, #0e0a06)",
              boxShadow: "inset 0 1.5px 0 rgba(255, 230, 170, 0.22), 0 22px 44px -14px rgba(245, 158, 11, 0.35)",
            }}
          >
            <div
              className="absolute -right-10 -top-12 h-40 w-40 rounded-[32px] opacity-60 blur-[2px]"
              style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.14), rgba(245,158,11,0.3))", transform: "rotate(18deg)" }}
              aria-hidden
            />
            <div className="relative z-[2] flex flex-col items-center gap-2">
              <Gel size={84} color="#f59e0b" color2="#92400e" glow="rgba(245,158,11,0.55)">
                <Avatar name={user.displayName} color={user.avatarColor} size={66} />
              </Gel>
              <p className="d8-display mt-1 text-center text-[1.5rem]">{user.displayName.replace(/^(Mr|Sr|Ms|Mrs|Dr|Fr)\.?\s+/i, "")}</p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                <Chip><Landmark size={11} strokeWidth={2.4} /> Director</Chip>
                {yearLabel && <Chip>{yearLabel}</Chip>}
              </div>
              {/* live school stats strip */}
              <div className="mt-2 grid w-full grid-cols-3 gap-2">
                {[
                  { label: "Students", value: data?.counts.students },
                  { label: "Teachers", value: data?.counts.teachers },
                  { label: "Sections", value: data?.counts.sections },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="flex flex-col items-center gap-0.5 rounded-[16px] border border-white/10 bg-black/30 px-2 py-2.5"
                    style={{ boxShadow: "inset 0 2px 5px rgba(0,0,0,0.4)" }}
                  >
                    <span className="d8-data text-[1.05rem] font-extrabold text-amber-200">{s.value ?? "—"}</span>
                    <span className="text-[0.56rem] font-extrabold uppercase tracking-wider opacity-70">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ---- actions ---- */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              className="d8-card d8-press flex items-center gap-3 rounded-[20px] p-4 text-left"
              onClick={() => setView("settings")}
            >
              <Gel size={40} color="#7c3aed" color2="#4c1d95" glow="rgba(124,58,237,0.5)"><Settings size={18} strokeWidth={2.2} /></Gel>
              <span className="d8-display flex-1 text-[1.02rem]">Settings</span>
              <ChevronLeft size={16} strokeWidth={2.4} className="opacity-40" style={{ transform: "rotate(180deg)" }} />
            </button>

            <button
              type="button"
              className="d8-card d8-press flex items-center gap-3 rounded-[20px] p-4 text-left"
              onClick={toggle}
            >
              <Gel size={40} color={theme === "dark" ? "#7c3aed" : "#f59e0b"} color2={theme === "dark" ? "#4c1d95" : "#b45309"} glow={theme === "dark" ? "rgba(124,58,237,0.5)" : "rgba(245,158,11,0.5)"}>
                {theme === "dark" ? <Moon size={18} strokeWidth={2.2} /> : <Sun size={18} strokeWidth={2.2} />}
              </Gel>
              <span className="d8-display flex-1 text-[1.02rem]">{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
              <span className="d8-switch" data-on={theme === "dark"} aria-hidden />
            </button>
          </div>

          {/* ---- sign out ---- */}
          <button
            type="button"
            className="relative flex items-center gap-3 rounded-[20px] border p-4 transition-transform active:scale-[0.98]"
            style={{
              borderColor: "rgba(225, 29, 72, 0.4)",
              background: "linear-gradient(160deg, rgba(225,29,72,0.14), rgba(159,18,54,0.1))",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 14px 30px -12px rgba(225,29,72,0.45)",
            }}
            onClick={logout}
          >
            <Gel size={40} color="#e11d48" color2="#9f1239" glow="rgba(225,29,72,0.55)"><LogOut size={18} strokeWidth={2.2} /></Gel>
            <span className="d8-display flex-1 text-left text-[1.02rem] text-rose-400">Sign Out</span>
          </button>

        </div>
      )}
    </div>
  );
}
