"use client";

import { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "next-themes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell, ChartPie, Check, GraduationCap, Home, IdCard, Images, Landmark,
  MessageSquare, Moon, Sun, Trophy, Users, X,
  ClipboardCheck, RefreshCcw, Megaphone, Stamp, KeyRound, Award, FileQuestion, type LucideIcon,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { CrestMark } from "@/components/school/atoms";
import { cn } from "@/lib/utils";
import "./os.css";
import {
  D8ToastHost, PortalSheet, timeAgo,
} from "./kit";
import {
  useD8, useD8Notifications, useD8Home, useDmStudents, useDmTeachers,
} from "./ui";
import { D8Home } from "./home";
import { D8Students } from "./students";
import { D8Teachers } from "./teachers";
import { D8Timetable } from "./timetable";
import { D8Analysis } from "./analysis";
import { D8Rankings } from "./rankings";
import { D8Chat } from "./chat";
import { D8Profile } from "./profile";
import { StudentDossierHost } from "./dossier-student";
import { TeacherDossierHost } from "./dossier-teacher";
import { ComposerHost } from "./composers";
import { AnalysisSheetHost } from "./analysis-sheets";
import { CrudSheetHost } from "./crud-sheets";

/* ============================================================
   THE DIRECTOR SHELL — Carbon & Copper cockpit. Six dock slots,
   one scroll owner, every overlay in top-level portals above
   the dock (z-60 scrim / z-70 dialog).
   ============================================================ */

type Dest = { key: Module; label: string; icon: LucideIcon; title: string };
const DESTS: Dest[] = [
  { key: "dm8-home", label: "Home", icon: Home, title: "Home" },
  { key: "dm8-students", label: "Students", icon: Users, title: "Students" },
  { key: "dm8-teachers", label: "Teachers", icon: GraduationCap, title: "Teachers" },
  { key: "dm8-analysis", label: "Analysis", icon: ChartPie, title: "Analysis" },
  { key: "dm8-chat", label: "Chat", icon: MessageSquare, title: "Chat" },
  { key: "dm8-profile", label: "Profile", icon: IdCard, title: "Profile" },
];
const EXTRA_TITLES: Record<string, string> = { "dm8-timetable": "Timetable", "dm8-rankings": "Rankings" };

export function D8DirectorShell({
  user, yearLabel, unreadChat, unreadNotifications, logout,
}: { user: SessionUser; yearLabel?: string; unreadChat: number; unreadNotifications: number; logout: () => void }) {
  const nav = useNav();
  const { resolvedTheme, setTheme } = useTheme();

  const isD8 = nav.module.startsWith("dm8-");
  const current: Module = isD8 ? nav.module : "dm8-home";
  const dest = DESTS.find((d) => d.key === current);
  const title = dest?.title ?? EXTRA_TITLES[current] ?? "Home";
  const onChat = current === "dm8-chat";

  /* first visit of the cockpit defaults to the Carbon dark polarity */
  useEffect(() => {
    try {
      if (!localStorage.getItem("theme")) setTheme("dark");
    } catch { /* private mode */ }
  }, [setTheme]);

  /* mirror the theme onto data-theme for the token system */
  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme === "light" ? "light" : "dark";
  }, [resolvedTheme]);

  /* every screen switch starts at the top of the scroll owner —
     a retained deep scroll must never clip the next screen's hero */
  const mainRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [current]);

  /* per-screen theme overrides (Profile → Settings): when enabled, each
     console remembers its own polarity and applies it on entry */
  useEffect(() => {
    try {
      const raw = localStorage.getItem("dm8-screen-themes");
      if (!raw) return;
      const prefs = JSON.parse(raw) as { enabled: boolean; map: Record<string, string> };
      if (prefs.enabled && prefs.map?.[current]) setTheme(prefs.map[current]);
    } catch { /* fresh */ }
  }, [current, setTheme]);

  /* ---- live school badge data for the chrome ---- */
  const home = useD8Home();
  const notif = useD8Notifications();
  const unread = notif.data?.unread ?? unreadNotifications;

  return (
    <div className="dm8">
      <div className="dm8-grain" aria-hidden />
      <div className="dm8-stage">
        {/* ---------------- TOP CHROME ---------------- */}
        <header className="d8-topbar">
          <CrestMark size={36} />
          <div className="min-w-0 flex-1">
            <h1 className="d8-topbar-title leading-none">{title}</h1>
            <p className="d8-eyebrow mt-1 truncate" suppressHydrationWarning>
              {new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
              {yearLabel ? ` · ${yearLabel.split(" · ")[0]}` : ""}
            </p>
          </div>
          <button type="button" className="d8-pod" onClick={() => useD8.getState().setNotifOpen(true)} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-haspopup="dialog">
            <Bell size={17} strokeWidth={2.1} />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 grid h-[17px] min-w-[17px] place-items-center rounded-full px-1 text-[9.5px] font-bold text-white" style={{ background: "var(--d8-risk)", boxShadow: "0 2px 6px -1px rgba(244,63,94,.55)" }}>
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>
          <button
            type="button"
            className="d8-pod"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle light and dark theme"
            title="Carbon / Alabaster"
          >
            <Moon className="hidden dark:block" size={17} strokeWidth={2.1} />
            <Sun className="dark:hidden" size={17} strokeWidth={2.1} />
          </button>
          <button type="button" className="d8-pod" onClick={() => nav.navigate("dm8-profile")} aria-label="Director profile" title={user.displayName}>
            <span className="text-[12px] font-extrabold tracking-tight" style={{ color: "var(--d8-amber)" }}>
              {user.displayName.replace(/^(Mr|Sr|Ms|Mrs|Dr)\.?\s+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
            </span>
          </button>
        </header>

        {/* ---------------- BREADCRUMB RAIL ---------------- */}
        <BreadcrumbRail current={current} />

        {/* ---------------- SCREEN (one scroll owner) ---------------- */}
        <main ref={mainRef} className={cn("d8-main", !onChat && "d8-main-pad")} aria-label={`${title} screen`}>
          {current === "dm8-home" && <D8Home user={user} yearLabel={yearLabel} />}
          {current === "dm8-students" && <D8Students />}
          {current === "dm8-teachers" && <D8Teachers />}
          {current === "dm8-timetable" && <D8Timetable />}
          {current === "dm8-analysis" && <D8Analysis />}
          {current === "dm8-rankings" && <D8Rankings />}
          {current === "dm8-chat" && <D8Chat user={user} />}
          {current === "dm8-profile" && <D8Profile user={user} logout={logout} yearLabel={yearLabel} home={home.data} />}
        </main>

        {/* ---------------- 6-SLOT DOCK ---------------- */}
        <nav className="d8-dock" aria-label="Director navigation">
          {DESTS.map((d) => (
            <button
              key={d.key}
              type="button"
              className="d8-dock-item"
              data-active={current === d.key || undefined}
              aria-current={current === d.key ? "page" : undefined}
              onClick={() => nav.navigate(d.key)}
              aria-label={d.label}
            >
              <d.icon size={20} strokeWidth={2.2} aria-hidden />
              <span>{d.label}</span>
              {d.key === "dm8-chat" && unreadChat > 0 && <span className="d8-dock-badge">{unreadChat > 9 ? "9+" : unreadChat}</span>}
            </button>
          ))}
        </nav>
      </div>

      {/* ---------------- SHELL-LEVEL PORTAL OVERLAYS ---------------- */}
      <NotificationsDrawer />
      <BroadcastSheet />
      <StudentDossierHost />
      <TeacherDossierHost />
      <ComposerHost />
      <AnalysisSheetHost />
      <CrudSheetHost />
      <D8ToastHost />
    </div>
  );
}

/* ============================================================
   BREADCRUMB RAIL — single-line horizontally scrollable spec
   chips; never wraps onto three lines.
   ============================================================ */
function BreadcrumbRail({ current }: { current: Module }) {
  const nav = useNav();
  const d8 = useD8();
  const studentsQ = useDmStudents();
  const teachersQ = useDmTeachers();

  const chips = useMemo<{ label: string; onClick?: () => void; current?: boolean }[]>(() => {
    const gradeOf = (gid: string) => studentsQ.data?.grades.find((g) => g.id === gid);
    const secOf = (sid: string) => studentsQ.data?.grades.flatMap((g) => g.sections).find((s) => s.id === sid);

    if (current === "dm8-students") {
      const s = d8.students;
      const out: { label: string; onClick?: () => void; current?: boolean }[] = [
        { label: "Students", onClick: () => d8.setStudents({ level: "years" }) },
      ];
      if (s.level === "grades") {
        out.push({ label: s.yearId, current: true });
      } else if (s.level === "sections") {
        out.push({ label: s.yearId, onClick: () => d8.setStudents({ level: "grades", yearId: s.yearId }) });
        out.push({ label: `Grade ${gradeOf(s.gradeId)?.level ?? ""}`, current: true });
      } else if (s.level === "roster") {
        out.push({ label: s.yearId, onClick: () => d8.setStudents({ level: "grades", yearId: s.yearId }) });
        out.push({ label: `Grade ${gradeOf(s.gradeId)?.level ?? ""}`, onClick: () => d8.setStudents({ level: "sections", yearId: s.yearId, gradeId: s.gradeId }) });
        out.push({ label: secOf(s.sectionId)?.label.replace("Grade ", "") ?? "Section", current: true });
      }
      return out;
    }
    if (current === "dm8-teachers") {
      if (!d8.teachersSubject) return [{ label: "All Faculty", current: true }];
      if (d8.teachersSubject === "all") return [{ label: "Teachers", onClick: () => d8.setTeachersSubject(null) }, { label: "All Faculty", current: true }];
      const subj = teachersQ.data?.subjects.find((s) => s.id === d8.teachersSubject);
      return [{ label: "Teachers", onClick: () => d8.setTeachersSubject(null) }, { label: subj?.name ?? "Subject", current: true }];
    }
    if (current === "dm8-timetable") {
      const sel = d8.timetableSel;
      return [
        { label: "Home", onClick: () => nav.navigate("dm8-home") },
        { label: "Timetable" },
        ...(sel ? [{ label: `${["Mon", "Tue", "Wed", "Thu", "Fri"][sel.dow - 1]} · ${sel.sectionId}`, current: true }] : []),
      ];
    }
    if (current === "dm8-analysis") {
      const lvl = d8.analysis.level;
      const names: Record<string, string> = { result: "Result", behavior: "Behavior", school: "School" };
      return lvl === "hub"
        ? [{ label: "Analysis", current: true }]
        : [{ label: "Analysis", onClick: () => d8.setAnalysis({ level: "hub" }) }, { label: names[lvl] ?? "", current: true }];
    }
    if (current === "dm8-rankings") {
      return [{ label: "Rankings", current: true }];
    }
    if (current === "dm8-chat") {
      return d8.chatConv
        ? [{ label: "Chat", onClick: () => d8.setChatConv(null) }, { label: "Conversation", current: true }]
        : [{ label: "Chat", current: true }];
    }
    return [{ label: "Comboni · Hawassa", current: true }];
  }, [current, d8, studentsQ.data, teachersQ.data, nav]);

  return (
    <nav className="d8-crumb" aria-label="Breadcrumb">
      {chips.map((c, i) => (
        <span key={i} className="flex flex-none items-center gap-1.5">
          {i > 0 && <span className="d8-crumb-sep" aria-hidden>›</span>}
          <button type="button" className="d8-crumb-chip" data-current={c.current || undefined} onClick={c.onClick} disabled={!c.onClick}>
            {c.label}
          </button>
        </span>
      ))}
    </nav>
  );
}

/* ============================================================
   NOTIFICATIONS DRAWER — full-height portal above the dock.
   ============================================================ */
const NOTIF_GROUPS: { type: string; label: string; icon: LucideIcon; tone: string }[] = [
  { type: "RESULT_PUBLISHED", label: "Marks Submitted", icon: ClipboardCheck, tone: "var(--d8-pass)" },
  { type: "RESULT_CORRECTED", label: "Resubmitted", icon: RefreshCcw, tone: "var(--d8-amber)" },
  { type: "ANNOUNCEMENT", label: "Announcements", icon: Megaphone, tone: "var(--d8-amber)" },
  { type: "EVENT", label: "Events", icon: Landmark, tone: "var(--d8-accent)" },
  { type: "MESSAGE", label: "Messages", icon: MessageSquare, tone: "var(--d8-accent)" },
  { type: "CONDUCT", label: "Conduct", icon: Stamp, tone: "var(--d8-risk)" },
  { type: "ACHIEVEMENT", label: "Achievements", icon: Award, tone: "var(--d8-gold)" },
  { type: "REQUEST_UPDATE", label: "Requests", icon: FileQuestion, tone: "var(--d8-warn)" },
];

function NotificationsDrawer() {
  const d8 = useD8();
  const qc = useQueryClient();
  const { data } = useD8Notifications();
  const open = d8.notifOpen;
  const items = data?.notifications ?? [];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") d8.setNotifOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, d8]);

  if (!open || typeof document === "undefined") return null;

  const markAll = async () => {
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["dm8-notifs"] });
    qc.invalidateQueries({ queryKey: ["bootstrap"] });
  };
  const tapItem = async (id: string) => {
    await api("/api/notifications", { method: "POST", body: JSON.stringify({ ids: [id] }) }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["dm8-notifs"] });
    qc.invalidateQueries({ queryKey: ["bootstrap"] });
    d8.setNotifOpen(false);
  };

  const groups = NOTIF_GROUPS
    .map((g) => ({ ...g, rows: items.filter((n) => n.type === g.type) }))
    .filter((g) => g.rows.length > 0);
  const others = items.filter((n) => !NOTIF_GROUPS.some((g) => g.type === n.type));

  return createPortal(
    <>
      <div className="d8-scrim" onClick={() => d8.setNotifOpen(false)} aria-hidden />
      <div className="d8-drawer" role="dialog" aria-modal="true" aria-label="Notifications">
        <div className="d8-drawer-panel">
          <header className="d8-sheet-head">
            <span className="d8-cab" data-tone="copper"><Bell size={18} strokeWidth={2.2} /></span>
            <div className="d8-sheet-head-titles">
              <p className="d8-eyebrow d8-eyebrow-accent">Action queue</p>
              <h2 className="d8-title" style={{ fontSize: 16 }}>Notifications</h2>
            </div>
            {items.length > 0 && (
              <button type="button" className="d8-pill" onClick={markAll}>
                <Check size={12} strokeWidth={2.6} /> All read
              </button>
            )}
            <button type="button" className="d8-pod" onClick={() => d8.setNotifOpen(false)} aria-label="Close notifications">
              <X size={16} strokeWidth={2.4} />
            </button>
          </header>
          <div className="d8-sheet-body d8-scroll">
            {items.length === 0 && (
              <div className="d8-zero">
                <Trophy size={20} strokeWidth={2} />
                <p className="text-[13px] font-bold" style={{ color: "var(--d8-ink-2)" }}>All clear</p>
                <p className="text-[11.5px]">No unread alerts — the school is running smoothly.</p>
              </div>
            )}
            {groups.map((g) => (
              <section key={g.type} aria-label={g.label}>
                <p className="d8-eyebrow mb-1.5 flex items-center gap-1.5">
                  <g.icon size={11} strokeWidth={2.4} style={{ color: g.tone }} /> {g.label}
                </p>
                <div className="flex flex-col gap-1.5">
                  {g.rows.map((n) => (
                    <button key={n.id} type="button" className="d8-row" onClick={() => tapItem(n.id)}>
                      <span className="min-w-0 flex-1">
                        <span className="d8-title block truncate">{n.title}</span>
                        <span className="d8-sub line-clamp-2">{n.body}</span>
                      </span>
                      <span className="d8-micro flex-none" style={{ fontSize: 10 }}>{timeAgo(n.createdAt)}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {others.length > 0 && (
              <section>
                <p className="d8-eyebrow mb-1.5">Other</p>
                <div className="flex flex-col gap-1.5">
                  {others.map((n) => (
                    <button key={n.id} type="button" className="d8-row" onClick={() => tapItem(n.id)}>
                      <span className="min-w-0 flex-1">
                        <span className="d8-title block truncate">{n.title}</span>
                        <span className="d8-sub line-clamp-2">{n.body}</span>
                      </span>
                      <span className="d8-micro flex-none" style={{ fontSize: 10 }}>{timeAgo(n.createdAt)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}

/* ============================================================
   BROADCAST SHEET — the latest News / Gallery story from Home's
   ticker, opened in a portal card.
   ============================================================ */
type NewsArticle = { id: string; title: string; excerpt: string; body: string; category: string; coverPhoto: string; photos: string[]; author: string; publishedAt: string };
type GalleryAlbum = { id: string; title: string; description: string; category: string; coverPhoto: string; photos: string[]; createdAt: string };

function BroadcastSheet() {
  const d8 = useD8();
  const b = d8.broadcast;
  const open = !!b;
  const newsQ = useQuery<{ articles: NewsArticle[] }>({
    queryKey: ["dm8-news"],
    queryFn: () => api<{ articles: NewsArticle[] }>("/api/dm/news"),
    enabled: open && b?.kind === "news",
    staleTime: 30_000,
  });
  const galleryQ = useQuery<{ albums: GalleryAlbum[] }>({
    queryKey: ["dm8-gallery"],
    queryFn: () => api<{ albums: GalleryAlbum[] }>("/api/dm/gallery"),
    enabled: open && b?.kind === "gallery",
    staleTime: 30_000,
  });

  if (!open || !b) return null;
  const article = b.kind === "news" ? newsQ.data?.articles.find((a) => a.id === b.id) : null;
  const album = b.kind === "gallery" ? galleryQ.data?.albums.find((a) => a.id === b.id) : null;
  const photos = article ? [article.coverPhoto, ...article.photos].filter(Boolean) : album ? album.photos : [];
  const heading = article?.title ?? album?.title ?? "Latest broadcast";
  const meta = article
    ? `${article.category} · ${article.author} · ${timeAgo(article.publishedAt)}`
    : album
      ? `Gallery · ${album.category} · ${timeAgo(album.createdAt)}`
      : "";

  return (
    <PortalSheet open={open} onClose={() => d8.setBroadcast(null)} eyebrow="Latest broadcast" title={heading} sub={meta}
      leading={<span className="d8-cab" data-tone={b.kind === "news" ? "copper" : "gold"}>{b.kind === "news" ? <Megaphone size={18} strokeWidth={2.2} /> : <Images size={18} strokeWidth={2.2} />}</span>}
    >
      {(article?.excerpt || article?.body || album?.description) && (
        <p className="d8-sub" style={{ fontSize: 13.5 }}>{article?.body || article?.excerpt || album?.description}</p>
      )}
      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 overflow-x-hidden sm:grid-cols-3">
          {photos.slice(0, 9).map((p) => (
            <img key={p} src={p} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" style={{ border: "1px solid var(--d8-hairline)" }} />
          ))}
        </div>
      ) : (
        <div className="d8-zero"><p>Typographic story — no photographs attached.</p></div>
      )}
      <div className="flex flex-wrap gap-2">
        <span className="d8-well">{photos.length} photo{photos.length === 1 ? "" : "s"}</span>
        {article && <span className="d8-well"><KeyRound size={11} /> Published by {article.author}</span>}
      </div>
    </PortalSheet>
  );
}
