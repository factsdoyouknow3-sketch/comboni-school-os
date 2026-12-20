"use client";
import { useState } from "react";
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

type NotifsData = { notifications: Notif[]; unread: number };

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

const LINK_MODULES: Module[] = ["subjects", "attendance", "announcements", "events", "chat", "requests"];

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
  const { query: notifsQuery, markRead } = useNotificationsData();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const notifications = notifsQuery.data?.notifications ?? [];
  const unread = notifsQuery.data?.unread ?? notifications.filter((n) => !n.read).length;
  const visible = filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  // group by calendar day, preserving the API's newest-first order
  const dayGroups: { day: string; items: Notif[] }[] = [];
  for (const n of visible) {
    const bucket = dayBucket(n.createdAt);
    const last = dayGroups[dayGroups.length - 1];
    if (last && last.day === bucket) last.items.push(n);
    else dayGroups.push({ day: bucket, items: [n] });
  }

  function open(n: Notif) {
    if (!n.read) markRead.mutate({ ids: [n.id] });
    if (n.link) {
      const [mod, arg] = n.link.split(":");
      if (LINK_MODULES.includes(mod as Module)) {
        const params: NavParams = {};
        if (arg) {
          if (mod === "chat") params.conversationId = arg;
          else if (mod === "subjects") params.subject = arg;
        }
        nav.navigate(mod as Module, params);
      }
    }
  }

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
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {/* filter chips */}
      <div className={cn("flex gap-2 px-1", compact ? "op-rise-1" : "op-rise-1 pt-1")}>
        {(["all", "unread"] as const).map((f) => {
          const on = filter === f;
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn("op-chip", on ? "op-chip-on" : "op-chip-ghost")}
              style={{ fontSize: "11px", padding: compact ? "0.3rem 0.75rem" : undefined }}
              aria-pressed={on}
            >
              {f === "all" ? "All" : "Unread"}
              {f === "unread" && unread > 0 ? ` (${unread})` : ""}
            </button>
          );
        })}
        {/* mark-all lives next to the chips on compact surfaces */}
        {compact && (
          <button
            onClick={markAll}
            disabled={unread === 0 || markRead.isPending}
            aria-label="Mark all read"
            className="ml-auto grid h-7 w-7 place-items-center rounded-full animate-micro active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
            style={{ background: "var(--acc-soft)", color: "var(--acc-deep)" }}
          >
            <CheckCheck className="h-3.5 w-3.5" strokeWidth={2.1} />
          </button>
        )}
      </div>

      {/* feed — op-card rows with gem type icons */}
      {notifsQuery.isLoading ? (
        <NotificationsSkeleton compact={compact} />
      ) : notifsQuery.error ? (
        <ErrorState message={notifsQuery.error.message} onRetry={() => notifsQuery.refetch()} />
      ) : visible.length === 0 ? (
        <AllCaughtUp hasUnread={notifications.length > 0} compact={compact} />
      ) : (
        <div className={compact ? "op-rise-2 space-y-1" : "op-rise-2 space-y-1.5"}>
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
                {group.items.map((n) => (
                  <li key={n.id}>
                    <NotifRow n={n} onOpen={() => open(n)} compact={compact} />
                  </li>
                ))}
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

function AllCaughtUp({ hasUnread, compact }: { hasUnread: boolean; compact?: boolean }) {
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
        <p className="type-h3">{hasUnread ? "Nothing unread" : "All caught up"}</p>
        <p className="type-body-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
          Always more, always better.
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
