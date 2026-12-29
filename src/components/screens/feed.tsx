"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, animate as fmAnimate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Feather, MoveDiagonal, Newspaper, Pencil, Trash2, X } from "lucide-react";
import { api, useNav } from "@/lib/store";
import { ErrorState, EmptyState } from "@/components/school/atoms";
import { StudentNewsCoverflow } from "@/components/screens/news-coverflow";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ============================================================
   NEWS — THE STORY DECK v2 (boutique editorial).
   One story at a time as a composed card on the plain canvas:
   the current story centred; the NEXT (older) resting behind
   at the lower-right; the PREVIOUS (newer) at the upper-left.
   Newest story first — moving forward walks back through time.
   Each story carries its own accent (a 3px top bar, an edge
   glow and a tinted shadow), a category pill, and a card that
   grows with its writing and its photographs. The deck is
   walked by drag, keys, wheel or the side buttons.

   MANAGE — the current card carries two quiet glass tools for
   the story's author (and for directors, on every story):
   Edit (opens the story in the compose surface) and Delete
   (a confirming door, never an accident). Events carry no
   author, so they stay read-only.
   ============================================================ */

type Article = {
  id: string; title: string; excerpt: string; body: string; category: string;
  coverPhoto: string; photos?: string | null; featured: boolean;
  authorId: string; relatedEventId: string | null; publishedAt: string;
};
type SchoolEvent = {
  id: string; title: string; category: string; location: string;
  startDate: string; coverPhoto: string | null; galleryPhotoIds: string | null;
};
type BootUser = { id: string; role: string; teacher?: { canPostNews?: boolean } | null };

type DeckItem = {
  key: string;
  kind: "article" | "event";
  title: string;
  body: string;
  dateISO: string;
  photos: string[];
  category: string;
  featured: boolean;
  authorId: string | null;
};

const NEWS_CAT: Record<string, string> = {
  ACHIEVEMENT: "#f59e0b", ACADEMIC: "#a78bfa", FAITH: "#34d399",
  COMMUNITY: "#f472b6", ADMISSIONS: "#2dd4bf", SPORT: "#fb7185",
  EVENT: "#5eead4", CULTURAL: "#fbbf24", TRIP: "#38bdf8", AWARD: "#fbbf24",
};
const catColor = (c: string) => NEWS_CAT[c] ?? "#f59e0b";

/* ---------- the five accents — one solid colour per story ---------- */
const THEMES = ["emerald", "paper", "midnight", "aurora", "sunset"] as const;
type ThemeName = (typeof THEMES)[number];
const themeFor = (i: number): ThemeName => THEMES[((i % THEMES.length) + THEMES.length) % THEMES.length];

const THEME_ACCENT: Record<ThemeName, string> = {
  emerald: "#0d9488",
  paper: "#a16207",
  midnight: "#2563eb",
  aurora: "#7c3aed",
  sunset: "#e11d48",
};

const fmtDay = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDayWeek = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** a story's photographs — its own cover plus its attached photos, at most five */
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
  return out.slice(0, 5);
}
function photosOfEvent(e: SchoolEvent): string[] {
  const out: string[] = [];
  if (e.coverPhoto && e.coverPhoto.startsWith("/")) out.push(e.coverPhoto);
  parseExtraPhotos(e.galleryPhotoIds).forEach((p) => { if (!out.includes(p)) out.push(p); });
  return out.slice(0, 5);
}

/** the shared-element id — one per physical photograph frame */
const frameId = (itemKey: string, i: number) => `nd-${itemKey}-${i}`;

const SPRING = { type: "spring" as const, stiffness: 240, damping: 24, mass: 1.02 };
/** displacement (px, velocity-weighted) at which a drag commits */
const COMMIT_PX = 72;

/** the card grows with its content — a two-line quip sits slimmer,
    a five-photo feature fills more of the room (height follows too) */
function deckCardWidth(item: DeckItem): string {
  const words = item.title.length + item.body.length;
  const rich = item.photos.length;
  const w = 400 + Math.min(116, Math.round(words / 4.5)) + Math.min(44, rich * 12);
  return `min(100% - 28px, ${w}px)`;
}
/** the card's height follows its writing and its photographs too —
    a short quip never stretches into a tall empty slab */
function deckCardHeight(item: DeckItem): string {
  const words = item.title.length + item.body.length;
  const rich = item.photos.length;
  const h = 344 + Math.min(96, Math.round(words / 8)) + Math.min(64, rich * 20);
  return `min(calc(100% - 26px), ${h}px)`;
}

const HINT_KEY = "comboni-deck-hint-v1";

export function NewsScreen() {
  /* students see the reading-room coverflow; every other mode keeps the deck */
  const bootQ = useQuery<{ user: BootUser }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ user: BootUser }>("/api/bootstrap"),
    staleTime: 30_000,
  });
  const user = bootQ.data?.user;
  if (user?.role === "STUDENT") return <StudentNewsCoverflow />;
  return <NewsDeck />;
}

function NewsDeck() {
  const nav = useNav();
  const reduce = !!useReducedMotion();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [indexRaw, setIndex] = useState(0);
  const [viewer, setViewer] = useState<{ itemKey: string; photos: string[]; originIndex: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DeckItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const newsQ = useQuery<{ articles: Article[] }>({ queryKey: ["feed-news"], queryFn: () => api("/api/news") });
  const eventsQ = useQuery<{ events: SchoolEvent[] }>({
    queryKey: ["feed-events"],
    queryFn: () => api("/api/events?scope=upcoming"),
  });
  const bootQ = useQuery<{ user: BootUser }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ user: BootUser }>("/api/bootstrap"),
    staleTime: 30_000,
  });
  const user = bootQ.data?.user;
  const isAdmin =
    !!user && (user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR");
  const canCompose = isAdmin || !!user?.teacher?.canPostNews;
  /* the author of a story may manage it; directors manage them all */
  const canManage = useCallback(
    (item: DeckItem) => item.kind === "article" && !!user && (isAdmin || item.authorId === user.id),
    [user, isAdmin],
  );

  /* the deck: articles strictly by recency (newest first), upcoming
     events woven in as their own cards — one after the lead, then
     one every three stories, soonest first. Events are written as
     compact what / when / where cards in the same short body. */
  const deck = useMemo<DeckItem[]>(() => {
    const articles = [...(newsQ.data?.articles ?? [])].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );
    const events = [...(eventsQ.data?.events ?? [])].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    );
    const items: DeckItem[] = [];
    const eventCard = (e: SchoolEvent): DeckItem => ({
      key: e.id, kind: "event", title: e.title,
      body: `${fmtDayWeek(e.startDate)} · ${e.location}`.slice(0, 150),
      dateISO: e.startDate, photos: photosOfEvent(e), category: e.category, featured: false,
      authorId: null,
    });
    let ei = 0;
    articles.forEach((a, ai) => {
      const text = (a.excerpt || a.body || "").replace(/\s+/g, " ").trim();
      items.push({
        key: a.id, kind: "article", title: a.title,
        body: text.length > 150 ? `${text.slice(0, 149)}…` : text,
        dateISO: a.publishedAt, photos: photosOf(a), category: a.category, featured: a.featured,
        authorId: a.authorId ?? null,
      });
      if ((ai - 1) % 3 === 0 && ei < events.length) items.push(eventCard(events[ei++]));
    });
    while (ei < events.length) items.push(eventCard(events[ei++]));
    return items;
  }, [newsQ.data, eventsQ.data]);

  /* keep the position valid as the deck grows or shrinks — clamped
     while rendering instead of patched in an effect, so a shrinking
     deck can never flash an out-of-range card */
  const index = Math.min(indexRaw, Math.max(0, deck.length - 1));

  /* the one-time pull hint — seen once, dismissed by any walk, by its
     own timer, or by the first drag. "Seen" is read once from storage
     at mount; the timer arms only while the hint is showing. */
  const [hintSeen, setHintSeen] = useState(() => {
    try { return window.localStorage.getItem(HINT_KEY) === "1"; } catch { return false; }
  });
  const showHint = !hintSeen && deck.length > 1 && !reduce;
  const dismissHint = useCallback(() => {
    setHintSeen(true);
    try { window.localStorage.setItem(HINT_KEY, "1"); } catch {}
  }, []);
  useEffect(() => {
    if (!showHint) return;
    const t = window.setTimeout(dismissHint, 6500);
    return () => window.clearTimeout(t);
  }, [showHint, dismissHint]);

  const go = (dir: 1 | -1) => {
    if (showHint) dismissHint();
    setIndex((i) => Math.min(Math.max(i + dir, 0), Math.max(deck.length - 1, 0)));
  };

  /* the room never scrolls while the deck is up */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  /* keyboard — arrows walk the deck */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (viewer || confirmDelete) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(-1);
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, confirmDelete, deck.length, showHint]);

  /* the wheel / trackpad walks too — a nudge accumulates until it
     overflows into a step, then the deck rests a moment */
  const wheel = useRef({ acc: 0, until: 0 });
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (viewer) return;
      const now = performance.now();
      if (now < wheel.current.until) { e.preventDefault(); return; }
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 2) return;
      wheel.current.acc += d;
      if (Math.abs(wheel.current.acc) > 60) {
        go(wheel.current.acc > 0 ? 1 : -1);
        wheel.current.acc = 0;
        wheel.current.until = now + 420;
        e.preventDefault();
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [viewer, deck.length, showHint]);

  /* preload the photographs of the neighbours — and of the card
     that will appear behind at the lower-right when moving on */
  useEffect(() => {
    if (typeof window === "undefined") return;
    [index - 1, index, index + 1, index + 2].forEach((i) => {
      const item = deck[i];
      if (!item) return;
      item.photos.forEach((src) => { const img = new window.Image(); img.src = src; });
    });
  }, [index, deck]);

  const current = deck[index] ?? null;

  const error = newsQ.error;
  const loading = newsQ.isLoading;

  async function removeStory(item: DeckItem) {
    if (deleting) return;
    setDeleting(true);
    try {
      await api(`/api/dm/news?id=${encodeURIComponent(item.key)}`, { method: "DELETE" });
      toast({ title: "Story deleted", description: `"${item.title}" has left the deck.` });
      void queryClient.invalidateQueries({ queryKey: ["news"] });
      void queryClient.invalidateQueries({ queryKey: ["feed-news"] });
      setConfirmDelete(null);
    } catch (e) {
      toast({ title: "The story stayed", description: e instanceof Error ? e.message : "It could not be deleted just now." });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section
      className="deck-stage deck-no-touch relative mx-auto flex h-[calc(100dvh-166px)] w-full max-w-3xl flex-col overflow-hidden lg:h-[calc(100dvh-140px)]"
      aria-label="News — the story deck"
    >
      {/* ============ the masthead — brand, progress, the pen ============ */}
      <header className="relative z-10 flex items-center justify-between px-5 pb-1 pt-3.5">
        <p className="op-num flex items-center gap-2 text-[10px] font-bold tracking-[0.34em] text-muted-foreground">
          <span className="deck-brand-dot" aria-hidden />
          NEWS
        </p>
        <div className="flex items-center gap-3">
          {deck.length > 1 && <DeckProgress index={index} total={deck.length} />}
          {canCompose && (
            <button
              onClick={() => nav.navigate("news-compose")}
              className="op-press grid h-8 w-8 place-items-center rounded-full"
              style={{ background: "var(--card)", border: "1px solid var(--op-edge)", color: "var(--primary)" }}
              aria-label="Write a news story"
            >
              <Feather className="h-[15px] w-[15px]" strokeWidth={2.1} />
            </button>
          )}
        </div>
      </header>

      {/* ============ THE DECK ============ */}
      <div className="relative z-10 flex-1">
        {error ? (
          <div className="flex h-full items-center justify-center px-6">
            <ErrorState message="Could not load the news." onRetry={() => { void newsQ.refetch(); void eventsQ.refetch(); }} />
          </div>
        ) : loading ? (
          <DeckSkeleton />
        ) : deck.length === 0 ? (
          <div className="flex h-full items-center justify-center px-6">
            <EmptyState icon={Newspaper} title="No stories yet" hint="News appears as it is published." />
          </div>
        ) : (
          <>
            {/* only three cards are ever mounted — fast by design */}
            {[-1, 1, 0].map((offset) => {
              const i = index + offset;
              const item = deck[i];
              if (!item) return null;
              const role = offset === 0 ? "current" : offset === 1 ? "next" : "prev";
              return (
                <DeckCard
                  key={item.key}
                  item={item}
                  deckIndex={i}
                  role={role}
                  reduce={reduce}
                  isViewerOpen={!!viewer}
                  manageable={role === "current" && canManage(item)}
                  onCommit={go}
                  onPhotoTap={(photoIndex) => setViewer({ itemKey: item.key, photos: item.photos, originIndex: photoIndex })}
                  onEdit={() => nav.navigate("news-compose", { articleId: item.key })}
                  onDelete={() => setConfirmDelete(item)}
                />
              );
            })}

            {/* the one-time pull hint — teaches the deck's gesture */}
            <AnimatePresence>
              {showHint && <PullHint reduce={reduce} />}
            </AnimatePresence>

            {/* tiny, subtle walking buttons — the accessibility fallback */}
            {deck.length > 1 && (
              <>
                <WalkButton side="left" disabled={index === 0} onClick={() => go(-1)} />
                <WalkButton side="right" disabled={index === deck.length - 1} onClick={() => go(1)} />
              </>
            )}
          </>
        )}
      </div>

      {/* the photograph itself — grown from its exact frame, image only */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {viewer && (
            <PhotoViewer
              key="deck-photo-viewer"
              photos={viewer.photos}
              originIndex={viewer.originIndex}
              itemKey={viewer.itemKey}
              onClose={() => setViewer(null)}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* delete confirmation — a quiet glass door, never an accident */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {confirmDelete && (
            <motion.div
              key="deck-delete"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.18 }}
              className="fixed inset-0 z-[90] flex items-center justify-center px-6"
              style={{ background: "rgba(10,11,14,.55)", backdropFilter: "blur(6px)" }}
              onClick={() => setConfirmDelete(null)}
              role="dialog"
              aria-modal="true"
              aria-label="Delete this story?"
            >
              <motion.div
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 380, damping: 28 }}
                onClick={(e) => e.stopPropagation()}
                className="op-card op-wash w-full max-w-sm p-5"
              >
                <div className="flex items-center gap-3">
                  <span className="op-gem" style={{ background: "color-mix(in srgb, #e11d48 16%, var(--card))", borderColor: "color-mix(in srgb, #e11d48 40%, transparent)" }}>
                    <Trash2 className="h-[16px] w-[16px]" strokeWidth={2.1} style={{ color: "#e11d48" }} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold">Delete this story?</p>
                    <p className="mt-0.5 truncate text-[11.5px] font-semibold text-muted-foreground">
                      {confirmDelete.title} — it leaves the deck for everyone.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex gap-2.5">
                  <button type="button" onClick={() => setConfirmDelete(null)} className="op-btn h-11 flex-1 text-[13px]" style={{ background: "var(--card)", border: "1px solid var(--op-edge-strong)", boxShadow: "none" }}>
                    Keep it
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeStory(confirmDelete)}
                    disabled={deleting}
                    className="op-btn h-11 flex-1 text-[13px]"
                    style={{ background: "#e11d48", color: "#fff" }}
                  >
                    {deleting ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}

/* ================================================================
   THE CARD — a composed editorial slab, absolutely centred in the
   deck area. The current card can be dragged in both axes; a
   velocity-weighted score decides whether it commits (left/up =
   next, right/down = previous) or springs home. Pose changes
   animate with one weighty spring — only transform + opacity
   ever animate. Peeking cards sit along the diagonal: the NEXT
   rests at the lower-right, the PREVIOUS at the upper-left.
   The current card carries the author's (or the director's)
   tools — Edit opens the compose surface with the story loaded.
   ================================================================ */
function DeckCard({
  item, deckIndex, role, reduce, isViewerOpen, manageable, onCommit, onPhotoTap, onEdit, onDelete,
}: {
  item: DeckItem; deckIndex: number; role: "current" | "next" | "prev";
  reduce: boolean; isViewerOpen: boolean; manageable: boolean;
  onCommit: (dir: 1 | -1) => void; onPhotoTap: (photoIndex: number) => void;
  onEdit: () => void; onDelete: () => void;
}) {
  const isCurrent = role === "current";
  const theme = themeFor(deckIndex);
  const accent = THEME_ACCENT[theme];

  const cardRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(0.9);
  const opacity = useMotionValue(0);
  const rotate = useMotionValue(0);
  const mounted = useRef(false);

  /* measure the card so poses resolve in real pixels */
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const measure = () => setDims({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* the three poses, in pixels, from the measured card —
     next: lower-right, gently tilted forward;
     prev: upper-left, tilted back, dimmer. */
  const pose = useMemo(() => {
    if (!dims.w) return null;
    if (isCurrent) return { x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 };
    /* the peeks sit on the diagonal — a whisker wider and a veil on
       their faces (deck-peek) so they read as cards resting behind,
       never as broken text fragments */
    if (role === "next") return { x: dims.w * 0.17, y: dims.h * 0.06, scale: 0.93, opacity: 0.68, rotate: 2 };
    return { x: -dims.w * 0.17, y: -dims.h * 0.06, scale: 0.93, opacity: 0.52, rotate: -2 };
  }, [dims, isCurrent, role]);

  useEffect(() => {
    if (!pose) return;
    if (!mounted.current) {
      /* the entrance: a fresh card slides in from beyond its corner */
      mounted.current = true;
      const ex = isCurrent ? 0 : pose.x * 1.9;
      const ey = isCurrent ? 30 : pose.y * 1.9;
      x.set(ex); y.set(ey); scale.set(pose.scale * 0.94); rotate.set(pose.rotate * 2.2);
    }
    if (reduce) {
      x.set(pose.x); y.set(pose.y); scale.set(pose.scale); rotate.set(pose.rotate);
      const c = fmAnimate(opacity, pose.opacity, { duration: 0.18 });
      return () => c.stop();
    }
    const controls = [
      fmAnimate(x, pose.x, SPRING),
      fmAnimate(y, pose.y, SPRING),
      fmAnimate(scale, pose.scale, SPRING),
      fmAnimate(rotate, pose.rotate, SPRING),
      fmAnimate(opacity, pose.opacity, { type: "spring", stiffness: 300, damping: 30 }),
    ];
    return () => controls.forEach((c) => c.stop());
  }, [pose, reduce]);

  /* the commit decision — displacement and velocity both vote,
     velocity weighted; left or up = next, right or down = previous */
  function decideAndCommit(info: { offset: { x: number; y: number }; velocity: { x: number; y: number } }) {
    const { offset, velocity } = info;
    const score = offset.x + offset.y + (velocity.x + velocity.y) * 0.14;
    if (score < -COMMIT_PX) {
      onCommit(1);
    } else if (score > COMMIT_PX) {
      onCommit(-1);
    } else {
      void fmAnimate(x, 0, SPRING);
      void fmAnimate(y, 0, SPRING);
      void fmAnimate(scale, 1, SPRING);
      void fmAnimate(rotate, 0, SPRING);
    }
  }

  const dragged = useRef(false);
  const faceClass = cn(
    "deck-slab",
    theme === "emerald" && "deck-emerald",
    theme === "paper" && "deck-paper",
    theme === "midnight" && "deck-midnight",
    theme === "aurora" && "deck-aurora",
    theme === "sunset" && "deck-sunset",
    !isCurrent && "deck-peek",
  );

  return (
    <motion.div
      ref={cardRef}
      className="pointer-events-auto absolute"
      style={{
        x, y, scale, opacity, rotate,
        zIndex: isCurrent ? 30 : role === "next" ? 20 : 10,
        inset: 0,
        margin: "auto",
        width: deckCardWidth(item),
        height: deckCardHeight(item),
        cursor: isCurrent ? "grab" : "pointer",
      }}
      drag={isCurrent && !reduce && !isViewerOpen}
      dragMomentum={false}
      dragElastic={0.24}
      onDrag={(_, info) => {
        if (Math.abs(info.offset.x) + Math.abs(info.offset.y) > 6) dragged.current = true;
        /* the card leans into the pull, a whisker, then springs home */
        if (isCurrent) rotate.set(Math.max(-3, Math.min(3, info.offset.x * 0.018)));
      }}
      onDragEnd={(_, info) => decideAndCommit(info)}
      onClick={() => {
        if (dragged.current) { dragged.current = false; return; }
        if (!isCurrent) onCommit(role === "next" ? 1 : -1);
      }}
      role={isCurrent ? "group" : "button"}
      tabIndex={isCurrent ? -1 : 0}
      aria-label={isCurrent
        ? `${item.kind === "event" ? "Event" : "Story"}: ${item.title}`
        : `${item.kind === "event" ? "Event" : "Story"}: ${item.title} — bring forward`}
      onKeyDown={(e) => {
        if (!isCurrent && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onCommit(role === "next" ? 1 : -1); }
      }}
    >
      <div className={faceClass} style={{ height: "100%", width: "100%", borderTop: `3px solid ${accent}` }}>
        <div className="deck-face">
          <CardWriting item={item} />
          {item.photos.length > 0 ? (
            <PhotoCluster item={item} onPhotoTap={onPhotoTap} />
          ) : (
            <Ornament item={item} />
          )}
        </div>
      </div>

      {/* the author's tools — edit + delete, on the current card only.
          pointerdown is stopped so the drag never steals the tap. */}
      {manageable && (
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: reduce ? 0 : 0.32, type: "spring", stiffness: 340, damping: 26 }}
          className="deck-tools absolute bottom-5 left-5 z-[6] sm:bottom-6 sm:left-6"
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="deck-tool"
            style={{ borderColor: `color-mix(in srgb, ${accent} 42%, transparent)` }}
            aria-label={`Edit this story: ${item.title}`}
          >
            <Pencil className="h-[14px] w-[14px]" strokeWidth={2.3} />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="deck-tool"
            style={{ borderColor: "color-mix(in srgb, #e11d48 36%, transparent)", color: "#e11d48" }}
            aria-label={`Delete this story: ${item.title}`}
          >
            <Trash2 className="h-[14px] w-[14px]" strokeWidth={2.3} />
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}

/* ================================================================
   THE WRITING — headline + a few short lines, top-left. Auto-fit
   (length-bucketed) and clamped; when a body must yield to the
   zone it fades out softly at its last line, never chopped
   mid-word. The category rides as a tiny pill with its own dot;
   the date sits tiny in the upper-right corner, with a star only
   if the story is featured.
   ================================================================ */
function CardWriting({ item }: { item: DeckItem }) {
  const title = item.title.replace(/\s+/g, " ").trim();
  const body = item.body.replace(/\s+/g, " ").trim();
  const hSize =
    title.length > 54 ? "clamp(15px, 4vw, 17px)"
    : title.length > 36 ? "clamp(16px, 4.6vw, 19px)"
    : "clamp(18px, 5.4vw, 23px)";
  /* body auto-fit — most bodies then fit their three lines outright */
  const bSize =
    body.length > 112 ? "clamp(10.5px, 2.7vw, 12px)"
    : body.length > 88 ? "clamp(11px, 2.8vw, 12.5px)"
    : "clamp(11.5px, 3vw, 13px)";
  /* and only the genuinely long ones fade */
  const bFades = body.length > 88;
  return (
    <div className="absolute inset-0 z-[4] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        {/* the category — a tiny pill with its accent dot */}
        <span className="deck-cat" aria-label={`Category: ${item.category.toLowerCase()}`}>
          <span className="deck-cat-dot" style={{ background: catColor(item.category) }} aria-hidden />
          {item.kind === "event" ? "Event" : item.category.toLowerCase()}
        </span>
        {/* the date — small and quiet, upper-right */}
        <span className="op-num flex items-center gap-1.5 text-[10px] font-bold tracking-[0.08em]" style={{ color: "var(--muted-foreground)" }}>
          {item.featured && <span aria-label="Featured story" style={{ color: "var(--gold-600, #d97706)", fontSize: 8 }}>★</span>}
          {fmtDay(item.dateISO)}
        </span>
      </div>

      <h2
        className="font-bricolage mt-4 line-clamp-2 font-extrabold leading-[1.07] tracking-[-0.018em]"
        style={{ fontSize: hSize, color: "var(--foreground)", maxWidth: "82%" }}
      >
        {title}
      </h2>
      <p
        className={cn("mt-2.5 font-semibold leading-[1.42]", bFades && "deck-body-fade")}
        style={{
          fontSize: bSize, color: "var(--muted-foreground)", maxWidth: "66%",
          maxHeight: bFades ? "4.35em" : undefined,
          overflow: bFades ? "hidden" : undefined,
        }}
      >
        {body}
      </p>
    </div>
  );
}

/* ================================================================
   THE PHOTO CLUSTER — one composed group of flat frames
   anchored in the bottom-right corner (~45% of the card). The
   writing lives above and to the left; the zones never meet.
   1 photo = one confident frame · 2 = a tidy pair · 3+ = the
   trio plus a small "+N" chip. Every frame is square to the
   card — hairline border, no tilt, no shadow theatre.
   ================================================================ */
function ClusterFrame({
  i, photos, itemKey, title, onPhotoTap, className, style,
}: {
  i: number; photos: string[]; itemKey: string; title: string;
  onPhotoTap: (i: number) => void; className?: string; style?: React.CSSProperties;
}) {
  return (
    <motion.button
      type="button"
      layoutId={frameId(itemKey, i)}
      onClick={(e) => { e.stopPropagation(); onPhotoTap(i); }}
      aria-label={`Open photograph ${i + 1} of ${photos.length}`}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.96 }}
      className={cn("frame-glass absolute overflow-hidden bg-black/25 p-0", className)}
      style={{ borderRadius: 7, ...style }}
    >
      <BlurUpImg src={photos[i]} alt={title} />
    </motion.button>
  );
}
function PhotoCluster({
  item, onPhotoTap,
}: {
  item: DeckItem; onPhotoTap: (i: number) => void;
}) {
  const photos = item.photos;
  const count = photos.length;

  return (
    <div
      className="absolute bottom-3.5 right-3.5 z-[5] h-[44%] w-[52%] sm:bottom-4 sm:right-4"
      style={count === 1 ? { height: "48%", width: "56%" } : undefined}
      aria-label={`${count} photograph${count === 1 ? "" : "s"}`}
    >
      <div className="absolute inset-0">
        {count === 1 && (
          <ClusterFrame i={0} photos={photos} itemKey={item.key} title={item.title} onPhotoTap={onPhotoTap} className="h-[96%] w-[92%]" style={{ left: "3%", bottom: "1%" }} />
        )}
        {count === 2 && (
          <>
            <ClusterFrame i={0} photos={photos} itemKey={item.key} title={item.title} onPhotoTap={onPhotoTap} className="h-[80%] w-[48%]" style={{ left: 0, top: "4%", zIndex: 1 }} />
            <ClusterFrame i={1} photos={photos} itemKey={item.key} title={item.title} onPhotoTap={onPhotoTap} className="h-[80%] w-[48%]" style={{ right: 0, top: "14%", zIndex: 2 }} />
          </>
        )}
        {count >= 3 && (
          <>
            <ClusterFrame i={0} photos={photos} itemKey={item.key} title={item.title} onPhotoTap={onPhotoTap} className="h-[74%] w-[50%]" style={{ left: 0, top: "8%", zIndex: 1 }} />
            <ClusterFrame i={1} photos={photos} itemKey={item.key} title={item.title} onPhotoTap={onPhotoTap} className="h-[76%] w-[52%]" style={{ right: 0, top: "4%", zIndex: 1 }} />
            <ClusterFrame i={2} photos={photos} itemKey={item.key} title={item.title} onPhotoTap={onPhotoTap} className="h-[70%] w-[46%]" style={{ left: "27%", bottom: 0, zIndex: 3 }} />
            {count > 3 && (
              <span
                className="op-num absolute grid min-w-[30px] place-items-center rounded-full px-2 py-[3px] text-[10px] font-extrabold text-white"
                style={{
                  right: "-2%", bottom: "-3%", zIndex: 6,
                  background: "rgba(16,18,24,.85)",
                  border: "1px solid var(--op-edge)",
                }}
              >
                +{count - 3}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* an image that arrives over a quiet tint and fades in */
function BlurUpImg({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className="relative block h-full w-full overflow-hidden" style={{ background: "color-mix(in srgb, var(--muted-foreground) 16%, transparent)" }}>
      <img
        src={src}
        alt={alt}
        draggable={false}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={(e) => {
          const el = e.currentTarget;
          if (el.dataset.fallbackApplied) return;
          el.dataset.fallbackApplied = "1";
          el.src = "/school/gallery-1.jpg";
        }}
        className="h-full w-full select-none object-cover transition-opacity duration-500"
        style={{ opacity: loaded ? 1 : 0 }}
      />
    </span>
  );
}

/* ================================================================
   THE ORNAMENT — a card without photographs is finished with a
   bold oversized letterform, never left empty.
   ================================================================ */
function Ornament({ item }: { item: DeckItem }) {
  const letter = item.category.charAt(0).toUpperCase() || "N";
  return (
    <div className="pointer-events-none absolute bottom-0 right-0 z-[3] h-[48%] w-[54%]" aria-hidden>
      <span
        className="font-bricolage absolute select-none font-extrabold leading-[0.72]"
        style={{ right: "4%", bottom: 0, fontSize: "min(150px, 34vw)", color: "color-mix(in srgb, var(--muted-foreground) 24%, transparent)", letterSpacing: "-0.04em" }}
      >
        {letter}
      </span>
    </div>
  );
}

/* ================================================================
   THE PROGRESS STRIP — a quiet segmented line in the header; the
   active segment carries the light and stretches a little. The
   fraction itself stays, screen-reader only.
   ================================================================ */
function DeckProgress({ index, total }: { index: number; total: number }) {
  const shown = Math.min(total, 14);
  const activeSeg = Math.min(shown - 1, Math.floor((index / Math.max(total, 1)) * shown));
  return (
    <div className="flex items-center" aria-hidden>
      <span className="sr-only" aria-live="polite">{`Story ${index + 1} of ${total}`}</span>
      <div className="flex items-center gap-[3px]">
        {Array.from({ length: shown }, (_, s) => (
          <span
            key={s}
            className="h-[3.5px] rounded-full transition-all duration-300"
            style={{
              width: s === activeSeg ? 16 : 5,
              background: s === activeSeg ? "var(--foreground)" : s < activeSeg ? "color-mix(in srgb, var(--foreground) 42%, transparent)" : "color-mix(in srgb, var(--foreground) 26%, transparent)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ================================================================
   THE PULL HINT — one small chip, once, that teaches the deck's
   own gesture. It bobs gently, points along the pull diagonal,
   never takes a pointer, and leaves after the first walk.
   ================================================================ */
function PullHint({ reduce }: { reduce: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: reduce ? 0 : [0, -4, 0] }}
      exit={{ opacity: 0, y: 6 }}
      transition={reduce
        ? { duration: 0.25 }
        : { y: { duration: 2.1, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: 0.3 } }}
      className="pointer-events-none absolute bottom-2 left-1/2 z-40 -translate-x-1/2"
    >
      <div
        className="op-num flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[9.5px] font-bold tracking-[0.14em]"
        style={{ background: "var(--card)", border: "1px solid var(--op-edge)", color: "var(--muted-foreground)" }}
      >
        <MoveDiagonal className="h-3 w-3" strokeWidth={2.4} style={{ transform: "rotate(-45deg)" }} />
        PULL THE DECK
      </div>
    </motion.div>
  );
}

/* ================================================================
   THE WALK BUTTONS — tiny, subtle, outside the card. A fallback
   for anyone who cannot (or prefers not to) swipe.
   ================================================================ */
function WalkButton({ side, disabled, onClick }: { side: "left" | "right"; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === "left" ? "Previous story" : "Next story"}
      className="op-press absolute top-1/2 z-40 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full transition-opacity"
      style={{
        ...(side === "left" ? { left: "max(6px, env(safe-area-inset-left))" } : { right: "max(6px, env(safe-area-inset-right))" }),
        background: "var(--card)",
        border: "1px solid var(--op-edge-strong)",
        color: "var(--foreground)",
        opacity: disabled ? 0.35 : 1,
        pointerEvents: disabled ? "none" : "auto",
      }}
    >
      {side === "left" ? <ChevronLeft className="h-5 w-5" strokeWidth={2.4} /> : <ChevronRight className="h-5 w-5" strokeWidth={2.4} />}
    </button>
  );
}

/* ================================================================
   THE PHOTO VIEWER — one photograph alone, full-screen, grown
   from exactly where it sits in the cluster. No caption, no
   chrome beyond a small close control. Swipe to move between
   that story's photographs; tap outside to seat it back. A
   double-tap zooms into the photograph right where you touched
   it, and a zoomed photograph pans under the finger.
   ================================================================ */
function PhotoViewer({
  photos, originIndex, itemKey, onClose,
}: {
  photos: string[]; originIndex: number; itemKey: string; onClose: () => void;
}) {
  const reduce = !!useReducedMotion();
  const [cur, setCur] = useState(originIndex);
  const [dir, setDir] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [pan, setPan] = useState({ x: 120, y: 100 });

  const wrapRef = useRef<HTMLButtonElement>(null);
  const originX = useMotionValue(0.5);
  const originY = useMotionValue(0.5);
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const lastTap = useRef(0);

  const step = (delta: number) => {
    const next = Math.min(Math.max(cur + delta, 0), photos.length - 1);
    if (next !== cur) { setDir(delta); setCur(next); setZoom(false); }
  };

  /* the pan bounds follow the zoom — how far the enlarged print
     may travel before the elastic reins it in */
  useEffect(() => {
    if (!zoom) {
      void fmAnimate(panX, 0, { type: "spring", stiffness: 260, damping: 26 });
      void fmAnimate(panY, 0, { type: "spring", stiffness: 260, damping: 26 });
      return;
    }
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPan({ x: Math.round(r.width * 0.56), y: Math.round(r.height * 0.52) });
  }, [zoom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cur, photos.length, zoom]);

  function onTap(e: React.MouseEvent) {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTap.current < 320) {
      lastTap.current = 0;
      if (zoom) setZoom(false);
      else {
        const el = wrapRef.current;
        if (el) {
          const r = el.getBoundingClientRect();
          originX.set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
          originY.set(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
        }
        setZoom(true);
      }
    } else {
      lastTap.current = now;
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }}
      className="fixed inset-0 z-[95] flex items-center justify-center"
      style={{ background: "rgba(10, 11, 14, 0.96)" }}
      onClick={onClose}
      role="dialog" aria-modal="true" aria-label="Photograph"
    >
      <motion.button
        ref={wrapRef}
        type="button"
        layoutId={frameId(itemKey, originIndex)}
        drag={!zoom}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.22}
        onDragEnd={(_, info) => {
          if (zoom) return;
          if (info.offset.x < -60 || info.velocity.x < -420) step(1);
          else if (info.offset.x > 60 || info.velocity.x > 420) step(-1);
        }}
        onClick={onTap}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 330, damping: 34 }}
        className="relative overflow-hidden p-0"
        style={{
          width: "min(92vw, 560px)",
          height: "min(78dvh, 640px)",
          borderRadius: 12,
          border: "1px solid rgba(255, 255, 255, 0.12)",
          background: "#15161a",
          cursor: zoom ? "move" : "grab",
        }}
        aria-label={zoom
          ? "Photograph, zoomed — drag to pan, double-tap to reset"
          : "Photograph — swipe to see more, double-tap to zoom, tap outside to close"}
      >
        <motion.img
          key={`${itemKey}-${cur}`}
          src={photos[cur]}
          alt=""
          draggable={false}
          drag={zoom && !reduce}
          dragConstraints={zoom ? { left: -pan.x, right: pan.x, top: -pan.y, bottom: pan.y } : undefined}
          dragElastic={0.16}
          dragMomentum={false}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir >= 0 ? 46 : -46 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir >= 0 ? -46 : 46 }}
          transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          style={{
            x: panX, y: panY, originX, originY,
            scale: zoom ? 2.2 : 1,
            cursor: zoom ? "move" : undefined,
          }}
          className="absolute inset-0 h-full w-full select-none object-contain"
        />
      </motion.button>

      {/* the only chrome — a small close control */}
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute right-3 top-[max(0.9rem,env(safe-area-inset-top))] z-10 grid h-11 w-11 place-items-center rounded-full text-white transition-colors hover:bg-white/25"
        style={{ background: "rgba(255, 255, 255, 0.12)" }}
        aria-label="Close photograph"
      >
        <X className="h-[18px] w-[18px]" strokeWidth={2} />
      </button>

      {!zoom && photos.length > 1 && (
        <div className="op-num absolute bottom-[max(0.9rem,env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 gap-1.5" aria-label={`Photograph ${cur + 1} of ${photos.length}`}>
          {photos.map((_, i) => (
            <span
              key={i}
              className="h-1.5 rounded-full transition-all"
              style={{ width: i === cur ? 16 : 6, background: i === cur ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.28)" }}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
}

/* ---------- skeleton — three quiet slabs settling into their poses ---------- */
function DeckSkeleton() {
  return (
    <div className="relative h-full w-full" aria-busy>
      {[
        { x: "-14%", y: "-3%", scale: 0.93, opacity: 0.32 },
        { x: "14%", y: "3%", scale: 0.93, opacity: 0.5 },
        { x: 0, y: 0, scale: 1, opacity: 0.9 },
      ].map((p, i) => (
        <motion.div
          key={i}
          className="absolute left-[15px] right-[15px]"
          style={{
            top: "13px", bottom: "13px",
            x: p.x, y: p.y, scale: p.scale,
            background: "var(--surface-flat)",
            border: "1px solid var(--op-edge)",
            borderRadius: 22,
            zIndex: i === 2 ? 30 : 20 - i * 10,
          }}
          animate={{ opacity: [p.opacity * 0.65, p.opacity, p.opacity * 0.65] }}
          transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.18 }}
        >
          <div className="absolute left-5 top-6 h-5 w-52 rounded-md" style={{ background: "color-mix(in srgb, var(--muted-foreground) 12%, transparent)" }} />
          <div className="absolute left-5 top-12 h-3 w-36 rounded-md" style={{ background: "color-mix(in srgb, var(--muted-foreground) 10%, transparent)" }} />
          {i === 2 && (
            <div className="absolute bottom-4 right-4 h-[36%] w-[47%] rounded-lg" style={{ background: "color-mix(in srgb, var(--muted-foreground) 10%, transparent)" }} />
          )}
        </motion.div>
      ))}
    </div>
  );
}
