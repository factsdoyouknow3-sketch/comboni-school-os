"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, Bell, CalendarHeart, CalendarX, CheckCheck, FileQuestion, HeartHandshake, Loader2, Megaphone,
  MessageSquare, PenLine, Trophy, type LucideIcon,
} from "lucide-react";
import { api, useNav, type Module, type NavParams } from "@/lib/store";
import {
  Gem, Key, Plate, Scaffold, ScEmpty, ScError, ScSkeleton, ScreenHead, Well, type PlateShape,
} from "@/components/student/kit";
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

/* ============================== type → look (icon mapping preserved) ============================== */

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

/* ============================== SCULPT constants ============================== */

/** staggered row shape rotation (module-level lookup, no mid-render minting) */
const ROW_SHAPES: PlateShape[] = ["s1", "s2", "s3", "s4"];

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

/* ============================== screen ============================== */

/* ══════════════════════════════════════════════════════════════
   STUDENT NOTIFICATIONS — the coral world.
   Alerts arrive as staggered sculpted plates down the feed:
   unread ones rise as gold-edged plates with lit type gems;
   read ones sink into quiet engraved sockets. Day rails with
   the gold rule separate the calendar; "mark all read" is a
   champagne key pinned to the masthead.
   ══════════════════════════════════════════════════════════════ */
export function StudentNotifications() {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const notifsQuery = useQuery<NotifsData>({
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
    <Scaffold accent="coral" className="pb-5">
      <ScreenHead
        overline="Inbox"
        title="Your Alerts"
        tone="coral"
        action={
          <Key
            variant="gold"
            onClick={markAll}
            disabled={unread === 0 || markRead.isPending}
            aria-label="Mark all notifications read"
            className="shrink-0 px-3.5 py-2.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {markRead.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <CheckCheck className="h-4 w-4" strokeWidth={2.2} />
            )}
            All read
          </Key>
        }
      />

      {/* filter rail — recessed capsule, the active filter rises as a gold key */}
      <div className="sc-in sc-in-2 sc-well sc-capsule flex items-center gap-1 p-1.5">
        {(["all", "unread"] as const).map((f) => {
          const on = filter === f;
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={on}
              className={cn(
                "sc-focus relative grid h-8 flex-1 place-items-center rounded-full transition-all",
                on ? "text-white dark:text-[#332406]" : "text-[color:var(--sc-ink-faint)]",
              )}
              style={on ? {
                background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold))",
                boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 2px 0 -1px var(--sc-gold-side), 0 3px 8px -2px rgba(154,115,34,.5)",
              } : undefined}
            >
              <span className="sc-data text-[10.5px] font-bold">
                {f === "all" ? "All" : "Unread"}
                {f === "unread" && unread > 0 ? ` ${unread}` : ""}
              </span>
            </button>
          );
        })}
      </div>

      {/* the feed — staggered alert plates */}
      {notifsQuery.isLoading ? (
        <NotificationsSkeleton />
      ) : notifsQuery.error ? (
        <ScError message={notifsQuery.error.message} onRetry={() => notifsQuery.refetch()} />
      ) : visible.length === 0 ? (
        <AllCaughtUp hasUnread={notifications.length > 0} />
      ) : (
        <div className="sc-in sc-in-3">
          {dayGroups.map((group) => (
            <section key={group.day} aria-label={group.day}>
              <div className="flex items-center gap-2.5 px-1 pb-2.5 pt-5">
                <span className="sc-rule" style={{ width: 16, height: 12 }} aria-hidden />
                <p className="sc-label text-[color:var(--sc-coral-ink)]">{group.day}</p>
                <span className="sc-engrave-line flex-1" aria-hidden />
                <span className="sc-data text-[9px] text-[color:var(--sc-ink-faint)]">
                  {String(group.items.length).padStart(2, "0")}
                </span>
              </div>
              <ol className="space-y-2.5">
                {group.items.map((n, i) => (
                  <li key={n.id}>
                    <NotifRow n={n} idx={i} onOpen={() => open(n)} />
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </Scaffold>
  );
}

/* ============================== one alert row ============================== */

/** unread = raised gold-edged plate + lit type gem + gold bead;
    read = quiet engraved socket, gem unlit */
function NotifRow({ n, idx, onOpen }: { n: Notif; idx: number; onOpen: () => void }) {
  const kind = KINDS[n.type] ?? FALLBACK_KIND;
  const shape = ROW_SHAPES[idx % 4];
  const staggered = idx % 2 === 1;

  return (
    <button
      onClick={onOpen}
      aria-label={`${n.title}${n.read ? "" : " (unread)"}`}
      className={cn("sc-press sc-focus block text-left", staggered ? "ml-3" : "")}
      style={{ width: staggered ? "calc(100% - 12px)" : "100%" }}
    >
      {n.read ? (
        <Well shape={shape} shallow className="flex items-start gap-3.5 p-3">
          <Gem icon={kind.icon} size="sm" style={{ color: kind.color, opacity: 0.75 }} />
          <span className="min-w-0 flex-1 pt-0.5">
            <span className="flex items-baseline justify-between gap-3">
              <span className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-[color:var(--sc-ink-soft)]">
                {n.title}
              </span>
              <span className="sc-data shrink-0 text-[9.5px] text-[color:var(--sc-ink-faint)]">
                {timeAgo(n.createdAt)}
              </span>
            </span>
            <span className="mt-0.5 block text-[12px] font-medium leading-relaxed line-clamp-2 text-[color:var(--sc-ink-faint)]">
              {n.body}
            </span>
          </span>
        </Well>
      ) : (
        <Plate
          shape={shape}
          elev="sm"
          className="relative flex items-start gap-3.5 p-3.5"
          style={{ boxShadow: "inset 0 1px 0 var(--sc-hi), inset 0 0 0 1.5px color-mix(in srgb, var(--sc-gold) 62%, transparent), var(--sc-sh-2)" }}
        >
          {/* the gold bead — a detached hardware dot marking the fresh alert */}
          <span
            aria-hidden
            className="absolute right-3.5 top-3.5 h-2.5 w-2.5 rounded-full"
            style={{
              background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold))",
              boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 1px 3px rgba(154,115,34,.5)",
            }}
          />
          <Gem icon={kind.icon} size="sm" on style={{ ["--sc-acc" as string]: kind.color }} />
          <span className="min-w-0 flex-1 pr-4 pt-0.5">
            <span className="flex items-baseline justify-between gap-3">
              <span className="line-clamp-2 text-[13px] font-bold leading-snug text-[color:var(--sc-ink)]">
                {n.title}
              </span>
              <span className="sc-data shrink-0 text-[9.5px] text-[color:var(--sc-coral-ink)]">
                {timeAgo(n.createdAt)}
              </span>
            </span>
            <span className="mt-0.5 block text-[12.5px] font-medium leading-relaxed line-clamp-2 text-[color:var(--sc-ink-soft)]">
              {n.body}
            </span>
          </span>
        </Plate>
      )}
    </button>
  );
}

/* ============================== empty state ============================== */

function AllCaughtUp({ hasUnread }: { hasUnread: boolean }) {
  return (
    <ScEmpty icon={Bell} title={hasUnread ? "Nothing unread" : "All caught up"} hint="Always more, always better." />
  );
}

/* ============================== skeleton ============================== */

function NotificationsSkeleton() {
  return (
    <div className="space-y-1" aria-hidden>
      {[0, 1, 2].map((g) => (
        <div key={g}>
          <div className="flex items-center gap-2.5 px-1 pb-2.5 pt-5">
            <ScSkeleton className="h-3 w-20" style={{ borderRadius: 4 }} />
            <ScSkeleton className="h-px flex-1" />
          </div>
          <div className="space-y-2.5">
            {[0, 1].map((i) => (
              <div key={i} className={cn("sc-plate", `sc-${ROW_SHAPES[i % 4]}`)} style={{ padding: "0.85rem" }}>
                <div className="flex items-start gap-3.5">
                  <ScSkeleton className="h-[38px] w-[38px]" style={{ borderRadius: "34%" }} />
                  <div className="flex-1 space-y-2 pt-1">
                    <ScSkeleton className="h-3.5 w-2/3" />
                    <ScSkeleton className="h-3 w-5/6" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
