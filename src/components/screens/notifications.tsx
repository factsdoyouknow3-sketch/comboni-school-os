"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, Bell, CalendarHeart, CalendarX, CheckCheck, FileQuestion, HeartHandshake, Megaphone,
  MessageSquare, PenLine, Trophy, type LucideIcon,
} from "lucide-react";
import { api, useNav, type Module, type NavParams } from "@/lib/store";
import { ErrorState, SkeletonBlock } from "@/components/school/atoms";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ============================== types ============================== */

type Notif = {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
};

export type NotifsData = { notifications: Notif[]; unread: number };

/* ============================== type → look ============================== */

const KINDS: Record<string, { icon: LucideIcon; color: string }> = {
  RESULT_PUBLISHED: { icon: Award, color: "#d97706" },
  RESULT_CORRECTED: { icon: PenLine, color: "#d97706" },
  ANNOUNCEMENT: { icon: Megaphone, color: "#8b5cf6" },
  EVENT: { icon: CalendarHeart, color: "#ec4899" },
  MESSAGE: { icon: MessageSquare, color: "#10b981" },
  ATTENDANCE: { icon: CalendarX, color: "#84cc16" },
  REQUEST_UPDATE: { icon: FileQuestion, color: "#14b8a6" },
  ACHIEVEMENT: { icon: Trophy, color: "#f59e0b" },
  GUARDIAN_LINK: { icon: HeartHandshake, color: "#fb7185" },
};

const FALLBACK_KIND: { icon: LucideIcon; color: string } = { icon: Bell, color: "#64748b" };

/* role-aware fallbacks: every alert opens a screen its viewer can
   actually open — leadership/guardians land on hubs they own, and bare
   links like "home" or "admin-results" are honored as-is */
function fallbackFor(type: string, role: string): Module | null {
  const leadership = role === "DIRECTOR" || role === "ACADEMIC_ADMIN" || role === "SUPER_ADMIN";
  const guardian = role === "GUARDIAN";
  switch (type) {
    case "RESULT_PUBLISHED":
    case "RESULT_UPDATED":
    case "RESULT_CORRECTED":
      return leadership ? "admin-results" : guardian ? "me-hub" : "report-card";
    case "ANNOUNCEMENT":
      return "announcements";
    case "EVENT":
      return "feed"; // events are woven into the feed river, no standalone screen
    case "MESSAGE":
      return "chat";
    case "ATTENDANCE":
      return leadership ? "admin-attendance" : guardian ? "me-hub" : "attendance";
    case "REQUEST_UPDATE":
      return leadership ? "manage-hub" : guardian ? "me-hub" : "requests";
    case "ACHIEVEMENT":
      return guardian ? "me-hub" : "progress";
    case "GUARDIAN_LINK":
      return "me-hub";
    default:
      return null;
  }
}

/* ============================== helpers ============================== */

function timeAgo(iso: string): string {
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return "now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function dayBucket(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const that = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today.getTime() - that.getTime()) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays === -1) return "Tomorrow";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

/* ============================== shared data hook ============================== */

function useNotificationsData() {
  const qc = useQueryClient();
  const query = useQuery<NotifsData>({
    queryKey: ["notifications"],
    queryFn: () => api<NotifsData>("/api/notifications"),
  });
  const markRead = useMutation<{ success: boolean }, Error, { ids?: string[]; all?: boolean }>({
    mutationFn: (payload) => api<{ success: boolean }>("/api/notifications", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["bootstrap"] });
    },
  });
  return { query, markRead };
}

/* ============================== one alert row ============================== */

function NotifRow({ n, onOpen, compact }: { n: Notif; onOpen: () => void; compact?: boolean }) {
  const kind = KINDS[n.type] ?? FALLBACK_KIND;

  return (
    <button
      onClick={onOpen}
      className="op-card op-lift relative flex w-full items-start gap-3 text-left"
      style={{
        borderRadius: compact ? "1rem" : "1.25rem",
        padding: compact ? "0.7rem 0.85rem 0.7rem 1.05rem" : "0.875rem 0.9rem 0.875rem 1.15rem",
      }}
    >
      {/* unread — a quiet accent bar on the left edge (no heavy ring) */}
      {!n.read && (
        <span
          className="absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-full"
          style={{ height: "56%", background: kind.color, opacity: 0.85 }}
          aria-hidden
        />
      )}
      {/* the type gem — 3D, coloured per alert kind */}
      <span className="relative shrink-0" style={{ opacity: n.read ? 0.72 : 1 }}>
        <span className="op-gem-sm" style={{ "--acc": kind.color, "--acc-2": `color-mix(in srgb, ${kind.color} 55%, #ffffff)`, "--acc-deep": `color-mix(in srgb, ${kind.color} 72%, #000000)` } as React.CSSProperties}>
          <kind.icon className={compact ? "h-[15px] w-[15px]" : "h-[17px] w-[17px]"} strokeWidth={1.9} />
        </span>
        {!n.read && <span className="op-dot" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1 pt-0.5">
        <span className="flex items-baseline justify-between gap-3">
          <span
            className={cn("font-bold leading-snug line-clamp-2-x", compact ? "text-[12.5px]" : "text-[13px]")}
            style={{ color: n.read ? "var(--muted-foreground)" : "var(--foreground)" }}
          >
            {n.title}
          </span>
          <span className="op-num shrink-0" style={{ fontSize: "9.5px", color: "var(--muted-foreground)" }}>
            {timeAgo(n.createdAt)}
          </span>
        </span>
        <span
          className={cn("mt-0.5 block leading-relaxed line-clamp-2-x", compact ? "text-[12px]" : "text-[12.5px]")}
          style={{ color: "var(--muted-foreground)" }}
        >
          {n.body}
        </span>
      </span>
      {!n.read && <span className="sr-only">(unread)</span>}
    </button>
  );
}

/* ============================== shared feed (page + sheet) ============================== */

function NotificationsFeed({ compact = false }: { compact?: boolean }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { query: notifsQuery, markRead } = useNotificationsData();

  /* the list IS the unread queue — the API no longer returns read alerts,
     so opening one makes it vanish from every surface (sheet + page) */
  const notifications = notifsQuery.data?.notifications ?? [];
  const unread = notifsQuery.data?.unread ?? notifications.length;

  // group by calendar day, preserving the API's newest-first order
  const dayGroups: { day: string; items: Notif[] }[] = [];
  for (const n of notifications) {
    const bucket = dayBucket(n.createdAt);
    const last = dayGroups[dayGroups.length - 1];
    if (last && last.day === bucket) last.items.push(n);
    else dayGroups.push({ day: bucket, items: [n] });
  }

  function open(n: Notif) {
    // read = gone: lift the alert out of the queue instantly (optimistic),
    // drop the bell badge, then persist the read flag in the background
    qc.setQueryData<NotifsData>(["notifications"], (old) =>
      old
        ? {
            notifications: old.notifications.filter((x) => x.id !== n.id),
            unread: Math.max(0, old.unread - 1),
          }
        : old,
    );
    qc.setQueryData<{ unreadNotifications: number }>(["bootstrap"], (old) =>
      old ? { ...old, unreadNotifications: Math.max(0, (old.unreadNotifications ?? 0) - 1) } : old,
    );
    markRead.mutate({ ids: [n.id] });

    // tap-through: honor the stored link (bare "home" included), otherwise
    // fall back to the screen that shows this alert type's info for THIS viewer
    const viewerRole =
      qc.getQueryData<{ user?: { role?: string } }>(["bootstrap"])?.user?.role ?? "STUDENT";
    const [mod, arg] = (n.link ?? "").split(":");
    const target = n.link ? (mod as Module) : fallbackFor(n.type, viewerRole);
    if (target) {
      const params: NavParams = {};
      if (arg) {
        if (mod === "chat") params.conversationId = arg;
        else if (mod === "subjects") params.subject = arg;
      }
      nav.navigate(target, params);
    }
  }

  function markAll() {
    qc.setQueryData<NotifsData>(["notifications"], (old) =>
      old ? { notifications: [], unread: 0 } : old,
    );
    qc.setQueryData<{ unreadNotifications: number }>(["bootstrap"], (old) =>
      old ? { ...old, unreadNotifications: 0 } : old,
    );
    markRead.mutate(
      { all: true },
      {
        onSuccess: () =>
          toast({ title: "All caught up", description: "Everything is marked read." }),
      },
    );
  }

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {/* feed — op-card rows with gem type icons */}
      {notifsQuery.isLoading ? (
        <NotificationsSkeleton compact={compact} />
      ) : notifsQuery.error ? (
        <ErrorState message={notifsQuery.error.message} onRetry={() => notifsQuery.refetch()} />
      ) : notifications.length === 0 ? (
        <AllCaughtUp compact={compact} />
      ) : (
        <div className="op-rise-2">
          {dayGroups.map((group) => (
            <section key={group.day} aria-label={group.day}>
              <div className={cn("flex items-center gap-3", compact ? "pt-2.5 pb-1.5" : "pt-4 pb-2")}>
                <p className="op-rail-sub" style={{ color: "var(--acc-deep)" }}>
                  {group.day}
                </p>
                <span className="op-divider flex-1" aria-hidden />
                <span className="op-num" style={{ fontSize: "9.5px", color: "var(--muted-foreground)" }}>
                  {String(group.items.length).padStart(2, "0")}
                </span>
              </div>
              <ol className={compact ? "space-y-1.5" : "space-y-2"}>
                <AnimatePresence initial={false}>
                  {group.items.map((n) => (
                    <motion.li
                      key={n.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { type: "spring", stiffness: 420, damping: 34 },
                      }}
                      exit={{
                        opacity: 0,
                        height: 0,
                        overflow: "hidden",
                        transition: { duration: 0.24, ease: [0.4, 0, 0.2, 1] },
                      }}
                    >
                      <NotifRow n={n} onOpen={() => open(n)} compact={compact} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================== full page screen ============================== */

export function NotificationsScreen() {
  const { toast } = useToast();
  const { query: notifsQuery, markRead } = useNotificationsData();
  const unread = notifsQuery.data?.unread ?? 0;

  function markAll() {
    markRead.mutate(
      { all: true },
      {
        onSuccess: () =>
          toast({ title: "All caught up", description: "Everything is marked read." }),
      },
    );
  }

  return (
    <div className="op-acc-coral mx-auto w-full max-w-xl px-4 pt-4 pb-6 space-y-4">
      {/* header */}
      <header className="op-rise flex items-end justify-between gap-3 px-1 pb-1">
        <div className="min-w-0">
          <p className="op-rail-sub">Inbox</p>
          <h1 className="font-bricolage mt-1 font-extrabold leading-none text-[clamp(1.7rem,6vw,2.2rem)]">
            Your Alerts
          </h1>
        </div>
        <button
          onClick={markAll}
          disabled={unread === 0 || markRead.isPending}
          className="op-btn shrink-0 disabled:cursor-not-allowed disabled:opacity-45"
          style={{ padding: "0.6rem 1.1rem", fontSize: "12px" }}
        >
          <CheckCheck className="h-4 w-4" strokeWidth={2} />
          <span className="hidden sm:inline">Mark all read</span>
          <span className="sm:hidden">All read</span>
        </button>
      </header>

      <NotificationsFeed />
    </div>
  );
}

/* ============================== sheet body ============================== */

export function NotificationsSheetBody() {
  return <NotificationsFeed compact />;
}

/* ============================== empty state ============================== */

function AllCaughtUp({ compact }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        compact ? "px-6 py-10" : "px-6 py-16",
      )}
    >
      <span className="op-gem-lg">
        <Bell className="h-6 w-6" strokeWidth={1.9} />
      </span>
      <div>
        <p className="type-h3">All caught up</p>
        <p className="type-body-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
          Read alerts leave the list — new ones land here.
        </p>
      </div>
    </div>
  );
}

/* ============================== skeleton ============================== */

function NotificationsSkeleton({ compact }: { compact?: boolean }) {
  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"} aria-hidden>
      {[0, 1, 2].map((g) => (
        <div key={g}>
          <div className={cn("flex items-center gap-3", compact ? "pt-2.5 pb-1.5" : "pt-4 pb-2")}>
            <SkeletonBlock className="h-3 w-20 rounded" />
            <SkeletonBlock className="h-px flex-1 rounded" />
          </div>
          <div className={compact ? "space-y-1.5" : "space-y-2"}>
            {[0, 1].map((i) => (
              <div
                key={i}
                className="op-card flex items-start gap-3.5"
                style={{ borderRadius: "1.25rem", padding: compact ? "0.7rem 0.85rem" : "0.875rem 0.9rem" }}
              >
                <SkeletonBlock className={compact ? "h-8 w-8 rounded-[36%]" : "h-9 w-9 rounded-[36%]"} />
                <div className="flex-1 space-y-2 pt-1">
                  <SkeletonBlock className="h-3.5 w-2/3 rounded" />
                  <SkeletonBlock className="h-3 w-5/6 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
