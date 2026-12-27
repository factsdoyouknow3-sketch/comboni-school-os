"use client";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen, ChevronDown, ChevronUp, Church, Megaphone, Pin, ShieldAlert, Trophy, Users2,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { CrestMark } from "@/components/school/atoms";
import { cn } from "@/lib/utils";
import {
  Scaffold, ScreenHead, Gem, Plate, Press, ChipIn, ScSkeleton, ScError, ScEmpty, type Tone,
} from "@/components/student/kit";

/* ================================================================
   NOTICES — THE BOARD (student edition, teal world).
   The registrar's notice board recast as a scholastic
   instrument: the pinned notice stands first as a navy night
   monolith with gold pin hardware and the crest embossed into
   the dark; every other notice is a staggered ivory plate with
   a category colour rail, its body clamped until tapped.
   Published dates are engraved data stamps, and urgency is
   colour-coded at a glance (urgent / notice / FYI).
   ================================================================ */

type Announcement = {
  id: string; title: string; body: string; category: string; audience: string;
  pinned: boolean; publishedAt: string; author: { displayName: string };
};

/* ── category accents — the SCULPT accent worlds ── */
const CATEGORY_META: Record<string, { icon: LucideIcon; tone: Tone; label: string }> = {
  ACADEMIC: { icon: BookOpen, tone: "violet", label: "Academic" },
  FAITH: { icon: Church, tone: "gold", label: "Faith" },
  COMMUNITY: { icon: Users2, tone: "teal", label: "Community" },
  SPORT: { icon: Trophy, tone: "green", label: "Sport" },
  DISCIPLINE: { icon: ShieldAlert, tone: "coral", label: "Discipline" },
  GENERAL: { icon: Megaphone, tone: "magenta", label: "General" },
};
const metaOf = (c: string) => CATEGORY_META[c] ?? CATEGORY_META.GENERAL;

/* colour reads as urgency: pinned or discipline = urgent; the rest = FYI */
type Priority = "high" | "normal" | "low";
const PRIORITY_BY_CATEGORY: Record<string, Priority> = {
  DISCIPLINE: "high", ACADEMIC: "normal", FAITH: "normal", SPORT: "low", GENERAL: "low",
};
const PRIORITY_LABEL: Record<Priority, string> = { high: "Urgent", normal: "Notice", low: "FYI" };
const PRIORITY_COLOR: Record<Priority, string> = {
  high: "var(--sc-coral)", normal: "var(--sc-gold-ink)", low: "var(--sc-teal-ink)",
};
const priorityOf = (n: Announcement): Priority => (n.pinned ? "high" : PRIORITY_BY_CATEGORY[n.category] ?? "low");

const audienceLabel = (aud: string) =>
  aud === "ALL" ? "Whole school" : aud === "SECTION" ? "Your section" : aud === "GRADE" ? "Your grade" : aud;

const fmtLong = (v: string) =>
  new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function StudentNotices() {
  const year = useSchoolYear();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const { data, isLoading, error, refetch } = useQuery<{ announcements: Announcement[] }>({
    queryKey: ["announcements"],
    queryFn: () => api("/api/announcements"),
  });

  const notices = useMemo(() => data?.announcements ?? [], [data]);
  const pinned = useMemo(() => notices.filter((n) => n.pinned), [notices]);
  const rest = useMemo(() => notices.filter((n) => !n.pinned), [notices]);

  if (isLoading) return <NoticesSkeleton />;

  if (error) {
    return (
      <Scaffold accent="teal" className="pb-10">
        <ScreenHead overline="The Board" title="Notices" tone="teal" />
        <ScError message={error instanceof Error ? error.message : "The notice board could not be reached."} onRetry={refetch} />
      </Scaffold>
    );
  }

  return (
    <Scaffold accent="teal" className="pb-10">
      <ScreenHead
        overline="The Board"
        title="Notices"
        tone="teal"
        action={<ChipIn className="text-[color:var(--sc-ink-faint)]">{year.yearId}</ChipIn>}
      />

      {/* the tally — engraved data under the masthead rule */}
      <p className="sc-data sc-in sc-in-2 mb-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[color:var(--sc-ink-faint)]">
        {notices.length} {notices.length === 1 ? "notice" : "notices"} · office of the registrar
      </p>

      {notices.length === 0 ? (
        <ScEmpty
          icon={Megaphone}
          title="No announcements yet"
          hint="School office notices land here."
        />
      ) : (
        <div className="space-y-3.5">
          {/* ---- the pinned notices — night monoliths with gold hardware ---- */}
          {pinned.map((n, i) => (
            <PinnedMonolith key={n.id} notice={n} index={i} />
          ))}

          {/* ---- the rest — staggered plates with category rails ---- */}
          {rest.length > 0 && (
            <section aria-label="Notices" className="space-y-3.5">
              {rest.map((n, i) => (
                <NoticePlate
                  key={n.id}
                  notice={n}
                  index={i}
                  expanded={!!expanded[n.id]}
                  onToggle={() => setExpanded((prev) => ({ ...prev, [n.id]: !prev[n.id] }))}
                />
              ))}
            </section>
          )}
        </div>
      )}
    </Scaffold>
  );
}

/* ================================================================
   THE PINNED MONOLITH — the notice that stands above the rest.
   A navy slab, the crest embossed into the dark, a gold pin
   badge, a stamped PINNED capsule, the body in full.
   ================================================================ */
function PinnedMonolith({ notice, index }: { notice: Announcement; index: number }) {
  const meta = metaOf(notice.category);
  return (
    <article
      className={cn("sc-in", index === 0 ? "sc-in-2" : "sc-in-3", index > 0 && "mt-1")}
      aria-label={`Pinned notice — ${notice.title}`}
    >
      <Plate shape="s5" night className="relative overflow-hidden p-5">
        {/* the crest, embossed into the dark */}
        <CrestMark size={126} className="pointer-events-none absolute -right-5 -top-7 opacity-[0.09] contrast-[1.4] brightness-[3]" />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-20 -left-14 h-48 w-48 rounded-full"
          style={{ background: "radial-gradient(circle, var(--sc-teal-2) 0%, transparent 65%)", opacity: 0.1 }}
        />

        <div className="relative">
          {/* hardware row — the gold pin badge + the stamped capsule */}
          <div className="flex items-start justify-between gap-3.5">
            <span
              className="sc-gem sc-gem-on grid shrink-0 place-items-center"
              style={{ ["--sc-acc" as string]: "var(--sc-gold)", width: 46, height: 46 }}
            >
              <Pin className="relative z-10 h-[18px] w-[18px]" strokeWidth={2.1} />
            </span>
            <div className="flex flex-col items-end gap-1.5">
              <span
                className="sc-capsule px-2.5 py-1 text-[8px] font-extrabold tracking-[0.18em] text-[#332406]"
                style={{
                  background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold-2))",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,.65), 0 1px 2px rgba(0,0,0,.5)",
                }}
              >
                PINNED · {meta.label.toUpperCase()}
              </span>
              <span className="sc-data text-[9px] font-bold uppercase tracking-[0.16em] text-[color:var(--sc-night-soft)]">
                {fmtLong(notice.publishedAt)}
              </span>
            </div>
          </div>

          <h2 className="sc-display mt-4 text-[clamp(1.2rem,5.2vw,1.5rem)] leading-[1.1] text-[color:var(--sc-night-ink)]">
            {notice.title}
          </h2>
          <p className="mt-2.5 text-[12.5px] leading-[1.6] text-[color:var(--sc-night-ink)] opacity-90">
            {notice.body}
          </p>

          <div className="mt-4 h-px w-full" style={{ background: "var(--sc-night-line)" }} aria-hidden />
          <p className="sc-data mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[8.5px] font-bold uppercase tracking-[0.16em] text-[color:var(--sc-night-soft)]">
            <span className="inline-flex items-center gap-1.5">
              <Users2 className="h-3 w-3" strokeWidth={1.75} /> {audienceLabel(notice.audience)}
            </span>
            <span>{notice.author?.displayName ?? "School Office"}</span>
          </p>
        </div>
      </Plate>
    </article>
  );
}

/* ================================================================
   THE NOTICE PLATE — one staggered strip of the board. Category
   colour rail on its left edge, a gem by category, the body
   clamped to three lines until the plate is tapped open.
   ================================================================ */
function NoticePlate({ notice, index, expanded, onToggle }: {
  notice: Announcement; index: number; expanded: boolean; onToggle: () => void;
}) {
  const meta = metaOf(notice.category);
  const priority = priorityOf(notice);
  const slot = (index % 6) + 2;
  const w = index % 4;

  return (
    <Press
      onClick={onToggle}
      aria-expanded={expanded}
      aria-label={`${notice.title} — ${expanded ? "fold" : "tap to read the full notice"}`}
      className={cn(
        "sc-in", `sc-in-${Math.min(slot, 8)}`,
        w === 1 && "ml-auto w-[88%]",
        w === 2 && "w-[95%]",
        w === 3 && "w-[86%]",
        w === 0 && "w-full",
      )}
    >
      <Plate
        shape={w % 2 === 0 ? "s1" : "s3"}
        elev="sm"
        className={cn("relative overflow-hidden p-4 pl-5", `sc-acc-${meta.tone}`)}
      >
        {/* the category colour rail */}
        <span
          aria-hidden
          className="absolute inset-y-2.5 left-0 w-[5px]"
          style={{
            borderRadius: 99,
            background: "linear-gradient(180deg, var(--sc-acc-2), var(--sc-acc))",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.35)",
          }}
        />

        <div className="flex items-start gap-3.5">
          <Gem icon={meta.icon} size="sm" className="shrink-0" style={{ color: "var(--sc-acc-ink)" }} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="sc-label" style={{ color: "var(--sc-acc-ink)" }}>{meta.label}</span>
              <ChipIn style={{ color: PRIORITY_COLOR[priority] }}>{PRIORITY_LABEL[priority]}</ChipIn>
              <span className="sc-data ml-auto text-[8.5px] font-bold uppercase tracking-[0.12em] text-[color:var(--sc-ink-faint)]">
                {fmtLong(notice.publishedAt)}
              </span>
            </div>

            <p className="sc-display mt-1.5 text-[15.5px] leading-[1.18] text-[color:var(--sc-ink)]">
              {notice.title}
            </p>

            <p
              className={cn(
                "mt-1.5 text-[12px] leading-[1.55] text-[color:var(--sc-ink-soft)]",
                !expanded && "line-clamp-3",
              )}
            >
              {notice.body}
            </p>

            <div className="mt-2.5 flex items-center justify-between gap-3">
              <p className="sc-data flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[8px] font-bold uppercase tracking-[0.14em] text-[color:var(--sc-ink-faint)]">
                <span className="inline-flex items-center gap-1.5">
                  <Users2 className="h-3 w-3" strokeWidth={1.75} /> {audienceLabel(notice.audience)}
                </span>
                <span className="truncate">{notice.author?.displayName ?? "School Office"}</span>
              </p>
              <span
                className="inline-flex shrink-0 items-center gap-1 text-[8.5px] font-extrabold uppercase tracking-[0.14em]"
                style={{ color: "var(--sc-acc-ink)" }}
              >
                {expanded ? "Fold" : "Read"}
                {expanded
                  ? <ChevronUp className="h-3 w-3" strokeWidth={2.4} />
                  : <ChevronDown className="h-3 w-3" strokeWidth={2.4} />}
              </span>
            </div>
          </div>
        </div>
      </Plate>
    </Press>
  );
}

/* ---------------- loading — the board's ghosts ---------------- */
function NoticesSkeleton() {
  return (
    <Scaffold accent="teal" className="pb-10">
      <div className="mb-5 pt-1">
        <ScSkeleton className="h-2.5 w-24" />
        <ScSkeleton className="mt-2.5 h-8 w-32" style={{ borderRadius: 16 }} />
      </div>
      <ScSkeleton className="h-[216px] w-full" style={{ borderRadius: 26, background: "var(--sc-night-2)" }} />
      <ScSkeleton className="mt-3.5 h-[128px] w-full" style={{ borderRadius: 22 }} />
      <ScSkeleton className="mt-3.5 ml-auto h-[118px] w-[88%]" style={{ borderRadius: "8px 22px 22px 22px" }} />
      <ScSkeleton className="mt-3.5 h-[124px] w-[95%]" style={{ borderRadius: 22 }} />
    </Scaffold>
  );
}
