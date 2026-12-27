"use client";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  Award, CalendarHeart, ChevronLeft, ChevronRight, Church, MapPin, Megaphone,
  Newspaper, Sparkles, TrendingUp, Trophy, Users, Volleyball, X, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  Scaffold, ScreenHead, Gem, Plate, Well, Press, Rail, Chip, ChipIn, Engrave, Trough,
  ScSkeleton, ScError, ScEmpty,
} from "@/components/student/kit";

/* ================================================================
   NEWS — THE STORY RIVER (student edition, gold world).
   The reading room, recast as an editorial river: a lead story
   as a large cut-corner photograph panel with scrim and display
   headline; then a staggered river of story plates — some with a
   photograph thumb, some with a category gem — with date stamps,
   category colour rails and capacity meters. Upcoming events
   are woven in exactly as the reading room wove them, standing
   out as gold flag plates with engraved date sockets. Tapping a
   headline opens the story in a sculpted reader sheet; tapping a
   photograph opens the sculpted full-screen viewer (swipe, keys
   and buttons). The data contracts are the school's own —
   /api/news and /api/events?scope=upcoming, untouched.
   ================================================================ */

type Article = {
  id: string; title: string; excerpt: string; body: string; category: string;
  coverPhoto: string; photos?: string | null; featured: boolean;
  relatedEventId: string | null; publishedAt: string;
};
type SchoolEvent = {
  id: string; title: string; category: string; location: string;
  startDate: string; coverPhoto: string | null; galleryPhotoIds: string | null;
};

/* the river's card — the reading room's own shape, plus the full
   body text the reader sheet needs */
type Story = {
  id: string;
  kind: "article" | "event";
  title: string;
  summary: string;
  body: string;
  dateISO: string;
  category: string;
  photos: string[];
  featured: boolean;
  location: string | null;
};

/* ── category accents — one accent world per school desk ── */
type AccKey = "violet" | "gold" | "teal" | "green" | "magenta" | "blue";
const CAT_ACC: Record<string, AccKey> = {
  ACADEMIC: "violet",
  FAITH: "gold", ACHIEVEMENT: "gold", AWARD: "gold", EVENT: "gold",
  COMMUNITY: "teal",
  SPORT: "green",
  GENERAL: "magenta", ANNOUNCEMENT: "magenta", CULTURAL: "magenta",
  ADMISSIONS: "blue", TRIP: "blue",
};
const accOf = (c: string): AccKey => CAT_ACC[c] ?? "gold";

const CAT_ICON: Record<string, LucideIcon> = {
  ACHIEVEMENT: Award, AWARD: Trophy, FAITH: Church, SPORT: Volleyball,
  COMMUNITY: Users, ACADEMIC: TrendingUp, ADMISSIONS: Megaphone,
  EVENT: CalendarHeart, CULTURAL: Sparkles, TRIP: MapPin,
};
/* a category's glyph — direct module-level lookup, never minted mid-render */
const CAT_FALLBACK_ICON: LucideIcon = Newspaper;

/* the river carries at most twelve cards — exactly as the
   reading room did */
const MAX_STORIES = 12;

const fmtDay = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDayWeek = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const fmtDayNum = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { day: "numeric", timeZone: "UTC" });
const fmtMonth = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }).toUpperCase();

/* ---------- photos: the cover plus the attached set ---------- */
function parseExtraPhotos(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as unknown[]).filter((p): p is string => typeof p === "string" && p.startsWith("/"));
  } catch {
    return [];
  }
}
function photosOf(a: Article): string[] {
  const out: string[] = [];
  if (a.coverPhoto && a.coverPhoto.startsWith("/")) out.push(a.coverPhoto);
  parseExtraPhotos(a.photos).forEach((p) => { if (!out.includes(p)) out.push(p); });
  return out;
}
function photosOfEvent(e: SchoolEvent): string[] {
  const out: string[] = [];
  if (e.coverPhoto && e.coverPhoto.startsWith("/")) out.push(e.coverPhoto);
  parseExtraPhotos(e.galleryPhotoIds).forEach((p) => { if (!out.includes(p)) out.push(p); });
  return out;
}

/* a capacity / deadline / seat line for the story, when the words
   carry one — admissions and announcements keep their meter */
function seatInfo(text: string): { label: string; pct: number } | null {
  const m = text.match(/(\d+)\s*(?:of|\/)\s*(\d+)\s*(seats?|places?|slots?|students?)/i);
  if (m) return { label: `${m[1]} of ${m[2]} ${m[3].toLowerCase()}`, pct: Math.min(1, +m[1] / +m[2]) };
  const d = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}\b/i);
  if (d) return { label: `Deadline ${d[0]}`, pct: 1 };
  const s = text.match(/(\d+)\s*(seats?|places?|slots?)/i);
  if (s) return { label: `${s[1]} ${s[2].toLowerCase()} left`, pct: 1 };
  return null;
}
const meterOf = (s: Story) =>
  s.kind === "article" && (s.category === "ADMISSIONS" || s.category === "ANNOUNCEMENT")
    ? seatInfo(`${s.title} ${s.summary}`)
    : null;

type ViewerState = { photos: string[]; start: number; caption: string };

/* ================================================================
   THE SCREEN
   ================================================================ */
export function StudentNews() {
  const [reader, setReader] = useState<Story | null>(null);
  const [viewer, setViewer] = useState<ViewerState | null>(null);

  const newsQ = useQuery<{ articles: Article[] }>({ queryKey: ["feed-news"], queryFn: () => api("/api/news") });
  const eventsQ = useQuery<{ events: SchoolEvent[] }>({
    queryKey: ["feed-events"],
    queryFn: () => api("/api/events?scope=upcoming"),
  });

  /* the river: articles by recency, upcoming events woven in —
     exactly the room the students already know, capped at twelve */
  const deck = useMemo<Story[]>(() => {
    const articles = [...(newsQ.data?.articles ?? [])].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );
    const events = [...(eventsQ.data?.events ?? [])].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    );
    const eventStory = (e: SchoolEvent): Story => ({
      id: e.id, kind: "event", title: e.title,
      summary: `${fmtDayWeek(e.startDate)} · ${e.location}`.slice(0, 140),
      body: `${fmtDayWeek(e.startDate)} · ${e.location}`,
      dateISO: e.startDate, category: e.category, photos: photosOfEvent(e),
      featured: false, location: e.location,
    });
    const items: Story[] = [];
    let ei = 0;
    articles.forEach((a, ai) => {
      const text = (a.excerpt || a.body || "").replace(/\s+/g, " ").trim();
      items.push({
        id: a.id, kind: "article", title: a.title,
        summary: text.length > 140 ? `${text.slice(0, 139)}…` : text,
        body: (a.body || a.excerpt || text).trim(),
        dateISO: a.publishedAt, category: a.category, photos: photosOf(a),
        featured: a.featured, location: null,
      });
      if ((ai - 1) % 3 === 0 && ei < events.length) items.push(eventStory(events[ei++]));
    });
    while (ei < events.length) items.push(eventStory(events[ei++]));
    return items.slice(0, MAX_STORIES);
  }, [newsQ.data, eventsQ.data]);

  const loading = newsQ.isLoading;
  const error = newsQ.error;
  const lead = deck[0] ?? null;
  const river = deck.slice(1);

  /* the page rests while a sheet or the viewer is up */
  useEffect(() => {
    if (!reader && !viewer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [reader, viewer]);

  /* Escape seats the reader — the viewer owns the keys while open */
  useEffect(() => {
    if (!reader || viewer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setReader(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reader, viewer]);

  const retry = () => { void newsQ.refetch(); void eventsQ.refetch(); };

  if (error) {
    return (
      <Scaffold accent="gold" className="pb-10">
        <ScreenHead overline="School stories" title="News" tone="gold" />
        <ScError message="Could not load the news." onRetry={retry} />
      </Scaffold>
    );
  }
  if (loading) return <NewsSkeleton />;

  return (
    <Scaffold accent="gold" className="pb-10">
      <ScreenHead
        overline="School stories"
        title="News"
        tone="gold"
        action={<ChipIn className="text-[color:var(--sc-ink-faint)]">{deck.length} {deck.length === 1 ? "story" : "stories"}</ChipIn>}
      />

      {deck.length === 0 ? (
        <ScEmpty
          icon={Newspaper}
          title="No stories yet"
          hint="Stories appear here as the school publishes them — achievements, campus life, results and events."
        />
      ) : (
        <>
          {/* ============ THE LEAD ============ */}
          {lead && (
            <LeadPanel
              story={lead}
              onRead={() => setReader(lead)}
              onOpenPhoto={(i) => setViewer({ photos: lead.photos, start: i, caption: lead.title })}
            />
          )}

          {/* ============ THE RIVER ============ */}
          {river.length > 0 && <Rail title="The river" hint="Stories & upcoming events" className="mt-7" />}
          <div className="space-y-3.5">
            {river.map((s, i) => s.kind === "event" ? (
              <EventFlag key={s.id} story={s} index={i} onRead={() => setReader(s)} />
            ) : (
              <StoryPlate
                key={s.id}
                story={s}
                index={i}
                onRead={() => setReader(s)}
                onOpenPhoto={(pi) => setViewer({ photos: s.photos, start: pi, caption: s.title })}
              />
            ))}
          </div>
        </>
      )}

      {/* the story reader — a sculpted sheet seated at the foot of the page */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {reader && (
            <ReaderSheet
              key="news-reader"
              story={reader}
              onClose={() => setReader(null)}
              onOpenPhoto={(i) => setViewer({ photos: reader.photos, start: i, caption: reader.title })}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* the photograph, alone, full-screen */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {viewer && (
            <ScPhotoViewer
              key="news-photo-viewer"
              photos={viewer.photos}
              start={viewer.start}
              caption={viewer.caption}
              onClose={() => setViewer(null)}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </Scaffold>
  );
}

/* ================================================================
   THE DATE SOCKET — an engraved calendar well for event plates.
   ================================================================ */
function DateSocket({ dateISO, daySize = 17 }: { dateISO: string; daySize?: number }) {
  return (
    <Well className="flex h-[52px] w-[48px] shrink-0 flex-col items-center justify-center">
      <span className="sc-engrave leading-none text-[color:var(--sc-ink)]" style={{ fontSize: daySize }}>
        {fmtDayNum(dateISO)}
      </span>
      <span className="sc-label mt-1 text-[6.5px] text-[color:var(--sc-ink-faint)]">{fmtMonth(dateISO)}</span>
    </Well>
  );
}

/* ================================================================
   THE LEAD — the newest story, given the front page. With a
   photograph: a large cut-corner panel, scrim, floating category
   hardware and a display headline; the photograph opens the
   viewer, the headline opens the reader. Without one: a navy
   monolith. An event leads only when no story exists yet.
   ================================================================ */
function LeadPanel({ story, onRead, onOpenPhoto }: {
  story: Story; onRead: () => void; onOpenPhoto: (index: number) => void;
}) {
  const acc = accOf(story.category);
  const CatIcon: LucideIcon = CAT_ICON[story.category] ?? CAT_FALLBACK_ICON;

  if (story.kind === "event") {
    return (
      <Press
        onClick={onRead}
        aria-label={`Open event — ${story.title}`}
        className="sc-in sc-in-2 block w-full"
      >
        <Plate shape="flag" elev="lg" className="relative flex min-h-[104px] items-center gap-4 p-4 pr-5">
          <DateSocket dateISO={story.dateISO} daySize={19} />
          <div className="min-w-0 flex-1">
            <p className="sc-label text-[color:var(--sc-ink-faint)]">Upcoming event</p>
            <p className="sc-display mt-1.5 line-clamp-2 text-[16.5px] leading-[1.12] text-[color:var(--sc-ink)]">{story.title}</p>
            {story.location && (
              <span className="mt-2 inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-[color:var(--sc-gold-ink)]">
                <MapPin className="h-3 w-3" strokeWidth={2.2} /> {story.location}
              </span>
            )}
          </div>
          {story.photos[0] && (
            <img
              src={story.photos[0]} alt="" draggable={false} decoding="async"
              className="sc-cut-tr h-[76px] w-[76px] shrink-0 object-cover" style={{ borderRadius: 16 }}
            />
          )}
        </Plate>
      </Press>
    );
  }

  /* with a photograph — the front page */
  if (story.photos.length > 0) {
    return (
      <div className="sc-in sc-in-2 sc-drop-2">
        <div className="sc-cut-tr relative h-[205px] overflow-hidden" style={{ borderRadius: 24 }}>
          <button
            type="button"
            onClick={() => onOpenPhoto(0)}
            aria-label={`Open the lead photograph of ${story.title}`}
            className="sc-focus absolute inset-0 h-full w-full p-0"
          >
            <img
              src={story.photos[0]} alt={story.title} draggable={false} decoding="async"
              className="h-full w-full select-none object-cover"
            />
            <span
              aria-hidden
              className="absolute inset-0"
              style={{ background: "linear-gradient(190deg, rgba(18,15,10,.05) 30%, rgba(16,13,9,.82))" }}
            />
          </button>

          {/* floating hardware — category chip, featured mark */}
          <div className="pointer-events-none absolute left-3.5 top-3.5 z-[2] flex items-center gap-2">
            <Chip className={cn(`sc-acc-${acc}`, "gap-1.5")}>
              <CatIcon className="h-3 w-3" strokeWidth={2.2} style={{ color: "var(--sc-acc-ink)" }} />
              <span className="sc-label" style={{ color: "var(--sc-acc-ink)" }}>{story.category}</span>
            </Chip>
            {story.featured && (
              <Chip className="gap-1" style={{ background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold-2))" }}>
                <Sparkles className="h-3 w-3 text-[#6a4d12]" strokeWidth={2.2} />
                <span className="sc-label text-[#6a4d12]">Featured</span>
              </Chip>
            )}
          </div>

          {/* the headline zone — opens the reader */}
          <button
            type="button"
            onClick={onRead}
            aria-label={`Read the story — ${story.title}`}
            className="sc-focus absolute inset-x-0 bottom-0 z-[3] p-4 pt-12 text-left"
          >
            <p className="sc-display text-[clamp(1.3rem,5.8vw,1.6rem)] leading-[1.05] text-[#f7f1e2]">{story.title}</p>
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <span className="sc-data text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#f7f1e2]/85">
                {fmtDayWeek(story.dateISO)}
              </span>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#f7f1e2]">
                Read the story <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.4} />
              </span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  /* without a photograph — the navy monolith */
  return (
    <Press
      onClick={onRead}
      aria-label={`Read the story — ${story.title}`}
      className={cn("sc-in sc-in-2 block w-full", `sc-acc-${acc}`)}
    >
      <Plate shape="s5" night className="relative overflow-hidden p-5">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full"
          style={{ background: "radial-gradient(circle, var(--sc-gold-2) 0%, transparent 65%)", opacity: 0.14 }}
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-3.5">
            <Gem icon={CatIcon} size="lg" on />
            <div className="flex flex-col items-end gap-1.5">
              <span className="sc-chip sc-acc-gold gap-1.5">
                <CatIcon className="h-3 w-3" strokeWidth={2.2} style={{ color: "var(--sc-acc-ink)" }} />
                <span className="sc-label" style={{ color: "var(--sc-acc-ink)" }}>{story.category}</span>
              </span>
              <span className="sc-data text-[9px] font-bold uppercase tracking-[0.16em] text-[color:var(--sc-night-soft)]">
                {fmtDayWeek(story.dateISO)}
              </span>
            </div>
          </div>
          <p className="sc-display mt-4 pr-6 text-[clamp(1.35rem,6vw,1.7rem)] leading-[1.04] text-[color:var(--sc-night-ink)]">
            {story.title}
          </p>
          {story.summary && (
            <p className="mt-2.5 line-clamp-2 pr-6 text-[12px] leading-[1.55] text-[color:var(--sc-night-soft)]">
              {story.summary}
            </p>
          )}
          <span className="mt-3.5 inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[color:var(--sc-gold-2)]">
            Read the story <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.4} />
          </span>
        </div>
      </Plate>
    </Press>
  );
}

/* ================================================================
   THE STORY PLATE — one river stone. The photograph thumb opens
   the viewer; the text opens the reader. A plate without a
   photograph carries a category gem instead.
   ================================================================ */
function StoryPlate({ story, index, onRead, onOpenPhoto }: {
  story: Story; index: number; onRead: () => void; onOpenPhoto: (index: number) => void;
}) {
  const acc = accOf(story.category);
  const meter = meterOf(story);
  const slot = Math.min((index % 6) + 3, 8);
  const w = index % 4;

  return (
    <div
      className={cn(
        "sc-in", `sc-in-${slot}`,
        w === 0 && "w-full",
        w === 1 && "ml-auto w-[88%]",
        w === 2 && "w-[95%]",
        w === 3 && "w-[86%]",
      )}
    >
      <Plate
        shape={w % 2 === 0 ? "s1" : "s2"}
        elev="sm"
        className={cn("relative overflow-hidden", `sc-acc-${acc}`)}
      >
        {/* the category colour rail */}
        <span
          aria-hidden
          className="absolute inset-y-2.5 left-0 z-[2] w-[5px]"
          style={{
            borderRadius: 99,
            background: "linear-gradient(180deg, var(--sc-acc-2), var(--sc-acc))",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.35)",
          }}
        />

        {story.photos.length > 0 ? (
          <div className="flex items-stretch gap-3 p-3">
            <button
              type="button"
              onClick={() => onOpenPhoto(0)}
              aria-label={`Open the photograph of ${story.title}`}
              className="sc-focus sc-press sc-drop-1 h-[78px] w-[78px] shrink-0 overflow-hidden p-0"
              style={{ borderRadius: 18 }}
            >
              <div className="sc-cut-tr h-full w-full">
                <img
                  src={story.photos[0]} alt="" draggable={false} loading="lazy" decoding="async"
                  className="h-full w-full select-none object-cover"
                />
              </div>
            </button>
            <button
              type="button"
              onClick={onRead}
              aria-label={`Read — ${story.title}`}
              className="sc-focus sc-press min-w-0 flex-1 py-0.5 pr-1 text-left"
            >
              <PlateText story={story} meter={meter} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRead}
            aria-label={`Read — ${story.title}`}
            className="sc-focus sc-press flex w-full items-start gap-3 p-3.5 text-left"
          >
            <Gem icon={CAT_ICON[story.category] ?? CAT_FALLBACK_ICON} size="sm" className="shrink-0" style={{ color: "var(--sc-acc-ink)" }} />
            <span className="min-w-0 flex-1">
              <PlateText story={story} meter={meter} />
            </span>
          </button>
        )}
      </Plate>
    </div>
  );
}

/* the writing of a river plate — title, clamp of summary, stamps */
function PlateText({ story, meter }: { story: Story; meter: { label: string; pct: number } | null }) {
  return (
    <span className="block min-w-0">
      <span className="flex items-baseline justify-between gap-2">
        <span className="sc-label shrink-0" style={{ color: "var(--sc-acc-ink)" }}>{story.category}</span>
        <span className="sc-data shrink-0 text-[9px] font-bold uppercase tracking-[0.1em] text-[color:var(--sc-ink-faint)]">
          {fmtDay(story.dateISO)}
        </span>
      </span>
      <span className="sc-display mt-1.5 block line-clamp-2 text-[14.5px] leading-[1.16] text-[color:var(--sc-ink)]">
        {story.title}
      </span>
      {story.summary && (
        <span className="mt-1 block line-clamp-2 text-[11px] leading-[1.5] text-[color:var(--sc-ink-soft)]">
          {story.summary}
        </span>
      )}
      {meter && (
        <span className="mt-2 block">
          <Trough value={Math.round(meter.pct * 100)} height={5} />
          <span className="sc-data mt-1 block text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--sc-ink-faint)]">
            {meter.label}
          </span>
        </span>
      )}
    </span>
  );
}

/* ================================================================
   THE EVENT FLAG — one woven event as its own object: a gold
   flag plate with an engraved date socket and a location line.
   ================================================================ */
function EventFlag({ story, index, onRead }: { story: Story; index: number; onRead: () => void }) {
  const slot = Math.min((index % 6) + 3, 8);
  const left = index % 2 === 0;
  return (
    <div className={cn("sc-in", `sc-in-${slot}`, left ? "w-[96%]" : "ml-auto w-[90%]")}>
      <button
        type="button"
        onClick={onRead}
        aria-label={`Open event — ${story.title}`}
        className="sc-focus sc-press block w-full text-left"
      >
        <Plate shape="flag" elev="sm" className="flex min-h-[66px] items-center gap-3.5 p-3 pr-4">
          <DateSocket dateISO={story.dateISO} />
          <span className="min-w-0 flex-1">
            <span className="sc-label block text-[color:var(--sc-gold-ink)]">Event</span>
            <span className="sc-display mt-1.5 block line-clamp-2 text-[14px] leading-[1.15] text-[color:var(--sc-ink)]">
              {story.title}
            </span>
            {story.location && (
              <span className="mt-1.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--sc-ink-soft)]">
                <MapPin className="h-2.5 w-2.5" strokeWidth={2.2} /> {story.location}
              </span>
            )}
          </span>
          {story.photos[0] && (
            <img
              src={story.photos[0]} alt="" draggable={false} loading="lazy" decoding="async"
              className="h-[54px] w-[54px] shrink-0 object-cover" style={{ borderRadius: 14 }}
            />
          )}
        </Plate>
      </button>
    </div>
  );
}

/* ================================================================
   THE READER SHEET — the whole story, seated at the foot of the
   page. Category hardware, the display headline, the full body
   in set paragraphs, and the story's photographs as cut-corner
   tiles that open the viewer.
   ================================================================ */
function ReaderSheet({ story, onClose, onOpenPhoto }: {
  story: Story; onClose: () => void; onOpenPhoto: (index: number) => void;
}) {
  const reduce = !!useReducedMotion();
  const acc = accOf(story.category);
  const CatIcon: LucideIcon = CAT_ICON[story.category] ?? CAT_FALLBACK_ICON;
  const meter = meterOf(story);
  const paragraphs = story.kind === "article"
    ? story.body.split(/\n+/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean)
    : [];

  return (
    <>
      <motion.div
        key="reader-backdrop"
        className="fixed inset-0 z-[60] bg-black/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        key="reader-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Story — ${story.title}`}
        className="fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-[440px] px-3"
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
        initial={{ y: "104%" }}
        animate={{ y: 0 }}
        exit={{ y: "104%" }}
        transition={reduce ? { duration: 0.18 } : { type: "spring", stiffness: 380, damping: 40 }}
      >
        <Plate shape="s1" className={cn("flex max-h-[84dvh] flex-col overflow-hidden p-3", `sc-acc-${acc}`)}>
          <div className="mb-2 flex items-center justify-between px-2 pt-1">
            <span className="sc-sheet-grab" aria-hidden />
            <button
              onClick={onClose}
              aria-label="Close the story"
              className="sc-chip sc-focus grid h-9 w-9 place-items-center"
            >
              <X className="h-4 w-4 text-[color:var(--sc-ink-soft)]" strokeWidth={2.4} />
            </button>
          </div>

          <div className="sc-scroll flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
            {/* hardware row */}
            <div className="flex flex-wrap items-center gap-2">
              <Chip className={cn(`sc-acc-${acc}`, "gap-1.5")}>
                <CatIcon className="h-3 w-3" strokeWidth={2.2} style={{ color: "var(--sc-acc-ink)" }} />
                <span className="sc-label" style={{ color: "var(--sc-acc-ink)" }}>
                  {story.kind === "event" ? "Event" : story.category}
                </span>
              </Chip>
              {story.featured && (
                <Chip className="gap-1" style={{ background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold-2))" }}>
                  <Sparkles className="h-3 w-3 text-[#6a4d12]" strokeWidth={2.2} />
                  <span className="sc-label text-[#6a4d12]">Featured</span>
                </Chip>
              )}
              <ChipIn className="ml-auto text-[color:var(--sc-ink-faint)]">{fmtDayWeek(story.dateISO)}</ChipIn>
            </div>

            <h2 className="sc-display mt-3.5 pr-2 text-[clamp(1.35rem,6vw,1.7rem)] leading-[1.05] text-[color:var(--sc-ink)]">
              {story.title}
            </h2>

            {/* events carry their when & where as hardware */}
            {story.kind === "event" && (
              <div className="mt-4 flex items-center gap-3.5">
                <DateSocket dateISO={story.dateISO} daySize={19} />
                <div className="min-w-0">
                  <p className="sc-label text-[color:var(--sc-ink-faint)]">When &amp; where</p>
                  <p className="mt-1.5 text-[12.5px] font-semibold leading-snug text-[color:var(--sc-ink-soft)]">
                    {story.body}
                  </p>
                </div>
              </div>
            )}

            {meter && (
              <div className="mt-4">
                <Trough value={Math.round(meter.pct * 100)} height={7} />
                <p className="sc-data mt-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--sc-ink-faint)]">
                  {meter.label}
                </p>
              </div>
            )}

            {/* the story itself */}
            {paragraphs.map((p, i) => (
              <p key={i} className="mt-3.5 pr-1 text-[13px] leading-[1.68] text-[color:var(--sc-ink-soft)]">
                {p}
              </p>
            ))}

            {/* the story's photographs */}
            {story.photos.length > 0 && (
              <div className="mt-4" aria-label={`${story.photos.length} photographs`}>
                <p className="sc-label mb-2 text-[color:var(--sc-ink-faint)]">Photographs</p>
                <div className="grid grid-cols-4 gap-2">
                  {story.photos.map((src, i) => (
                    <button
                      key={`${src}-${i}`}
                      type="button"
                      onClick={() => onOpenPhoto(i)}
                      aria-label={`Open photograph ${i + 1} of ${story.photos.length}`}
                      className={cn(
                        "sc-focus sc-press sc-drop-1 aspect-square overflow-hidden p-0",
                        i % 2 === 0 ? "sc-cut-tr" : "sc-cut-bl",
                      )}
                      style={{ borderRadius: 14 }}
                    >
                      <img
                        src={src} alt="" draggable={false} loading="lazy" decoding="async"
                        className="h-full w-full select-none object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Plate>
      </motion.div>
    </>
  );
}

/* ================================================================
   THE SCULPTED VIEWER — one photograph alone on the night. The
   frame hugs the photograph's own aspect; swipe, keys or the
   side keys walk the set; the caption rides an ivory plate with
   the counter engraved beside it.
   ================================================================ */
function ScPhotoViewer({ photos, start, caption, onClose }: {
  photos: string[]; start: number; caption: string; onClose: () => void;
}) {
  const reduce = !!useReducedMotion();
  const [cur, setCur] = useState(Math.min(Math.max(start, 0), photos.length - 1));
  const [dir, setDir] = useState(1);
  /* the frame hugs each photograph's own aspect */
  const [ratio, setRatio] = useState(1.33);

  const step = (d: number) => {
    const nx = Math.min(Math.max(cur + d, 0), photos.length - 1);
    if (nx !== cur) { setDir(d); setCur(nx); }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <motion.div
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-4 px-4"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 30%, color-mix(in srgb, var(--sc-night-2) 88%, #fff 6%) 0%, var(--sc-night) 68%)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Photograph viewer"
    >
      {/* the close key — gold hardware */}
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="sc-key sc-key-gold sc-focus absolute right-3 top-[max(0.9rem,env(safe-area-inset-top))] z-10 grid h-11 w-11 place-items-center"
        style={{ borderRadius: 15 }}
        aria-label="Close photograph"
      >
        <X className="h-[18px] w-[18px]" strokeWidth={2.2} />
      </button>

      {/* the photograph — swipeable, aspect-hugging */}
      <motion.div
        className="relative"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.22}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60 || info.velocity.x < -420) step(1);
          else if (info.offset.x > 60 || info.velocity.x > 420) step(-1);
        }}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: `min(94vw, 620px, calc(78dvh * ${ratio.toFixed(4)}))`,
          aspectRatio: String(ratio.toFixed(4)),
          cursor: "grab",
        }}
      >
        <AnimatePresence initial={false}>
          <motion.img
            key={cur}
            src={photos[cur]}
            alt={caption}
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth && img.naturalHeight) {
                setRatio((r) => (Math.abs(r - img.naturalWidth / img.naturalHeight) < 0.01 ? r : img.naturalWidth / img.naturalHeight));
              }
            }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir > 0 ? 64 : -64 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir > 0 ? -64 : 64 }}
            transition={reduce ? { duration: 0.12 } : { type: "spring", stiffness: 330, damping: 34 }}
            className="sc-cut-both absolute inset-0 h-full w-full select-none object-contain"
            style={{ borderRadius: 18, background: "#0c0d13" }}
          />
        </AnimatePresence>
      </motion.div>

      {/* the caption plate — milled ivory, the counter engraved beside it */}
      <div className="flex max-w-[94vw] items-center gap-2.5 px-1" onClick={(e) => e.stopPropagation()}>
        <Plate shape="flag" elev="sm" className="flex items-center gap-3 px-4 py-2.5">
          <p className="sc-display max-w-[44vw] truncate text-[13px] leading-none text-[color:var(--sc-ink)]">{caption}</p>
          {photos.length > 1 && (
            <Well shape="capsule" shallow className="grid shrink-0 place-items-center px-2.5 py-1.5">
              <span className="flex items-baseline gap-1">
                <Engrave value={cur + 1} size="sm" className="leading-none text-[color:var(--sc-ink)]" />
                <span className="sc-data text-[10px] font-bold text-[color:var(--sc-ink-faint)]">/ {photos.length}</span>
              </span>
            </Well>
          )}
        </Plate>
      </div>

      {/* the walking keys — night hardware flanking the photograph */}
      {photos.length > 1 && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); step(-1); }}
            className="sc-key sc-key-night sc-focus absolute left-3 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center"
            style={{ borderRadius: 15 }}
            aria-label="Previous photograph"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.25} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); step(1); }}
            className="sc-key sc-key-night sc-focus absolute right-3 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center"
            style={{ borderRadius: 15 }}
            aria-label="Next photograph"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2.25} />
          </button>
        </>
      )}
    </motion.div>
  );
}

/* ---------------- loading — the river's ghosts ---------------- */
function NewsSkeleton() {
  return (
    <Scaffold accent="gold" className="pb-10">
      <div className="mb-5 pt-1">
        <ScSkeleton className="h-2.5 w-28" />
        <ScSkeleton className="mt-2.5 h-8 w-28" style={{ borderRadius: 16 }} />
      </div>
      <ScSkeleton className="h-[205px] w-full" style={{ borderRadius: 24 }} />
      <ScSkeleton className="mt-4 h-[104px] w-full" style={{ borderRadius: "22px 22px 22px 8px" }} />
      <ScSkeleton className="mt-3.5 ml-auto h-[104px] w-[88%]" style={{ borderRadius: "8px 22px 22px 22px" }} />
      <ScSkeleton className="mt-3.5 h-[104px] w-[95%]" style={{ borderRadius: "22px 8px 22px 22px" }} />
      <ScSkeleton className="mt-3.5 h-[70px] w-[90%]" style={{ borderRadius: "999px 12px 12px 999px" }} />
    </Scaffold>
  );
}
