"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, animate as fmAnimate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft, ChevronRight, Feather, MoveDiagonal, Newspaper, Pencil, Trash2, X } from "lucide-react";
import { api, useNav } from "@/lib/store";
import { ErrorState, EmptyState } from "@/components/school/atoms";
import { StudentNewsCoverflow } from "@/components/screens/news-coverflow";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ============================================================
   NEWS — THE STORY DECK v3 (the 3D wood stack).
   A physical deck floating in a 1200px perspective theatre:
   the current story stands front and centre, the NEXT rests
   behind at the lower-right, the PREVIOUS at the upper-left —
   tilted, dimmed and veiled, never broken fragments. Every
   card is a slab of bleached oak (light) or smoked walnut
   (dark) under a luminous purple rim; each mode is styled
   independently like a real object.

   MOTION — only transform / opacity / filter ever animate,
   with a spring-like cubic-bezier snap; the walk is circular
   (modulo), so swiping past either end wraps seamlessly and
   the stack can never break or desync. Drag commits past a
   clear threshold or a fast flick; everything else springs
   home. Rapid clicks are debounced inside one 350ms lock.

   MANAGE — the current card carries the author's (and the
   director's) tools in its footer: Edit opens the compose
   surface, Delete is a confirming door, and Read More lays
   the whole story out on a sheet of the same wood.

   Students keep their own reading room (StudentNewsCoverflow)
   — this deck serves teachers, directors and admins.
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
  fullBody: string;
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

const fmtDay = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDayWeek = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** circular index — the deck wraps, so neither end can ever break it */
const mod = (i: number, len: number) => ((i % len) + len) % len;

/** drag commits past this displacement (px)… */
const DRAG_THRESHOLD = 55;
/** …or at this flick velocity (px/ms) */
const FLICK_VELOCITY = 0.5;
/** one walk per lock window — rapid clicks never desync the stack */
const WALK_LOCK_MS = 350;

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

/** the full story, set in comfortable reading paragraphs */
function storyParagraphs(raw: string): string[] {
  const paras = raw.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of paras) {
    if (p.length <= 340) { out.push(p); continue; }
    const sentences = p.match(/[^.!?]+[.!?]+["'”’)]?\s*/g) ?? [p];
    let buf = "";
    for (const s of sentences) {
      if (buf && (buf + s).length > 340) { out.push(buf.trim()); buf = s; }
      else buf += s;
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out;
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
  const [readMore, setReadMore] = useState<DeckItem | null>(null);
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
      (a, b) => new Date(a.startDate).getTime() - new Date(a.startDate).getTime(),
    );
    const items: DeckItem[] = [];
    const eventCard = (e: SchoolEvent): DeckItem => ({
      key: e.id, kind: "event", title: e.title,
      body: `${fmtDayWeek(e.startDate)} · ${e.location}`.slice(0, 150),
      fullBody: `${fmtDayWeek(e.startDate)} · ${e.location}`,
      dateISO: e.startDate, photos: photosOfEvent(e), category: e.category, featured: false,
      authorId: null,
    });
    let ei = 0;
    articles.forEach((a, ai) => {
      const text = (a.excerpt || a.body || "").replace(/\s+/g, " ").trim();
      items.push({
        key: a.id, kind: "article", title: a.title,
        body: text.length > 150 ? `${text.slice(0, 149)}…` : text,
        fullBody: (a.body || a.excerpt || "").replace(/\s+/g, " ").trim(),
        dateISO: a.publishedAt, photos: photosOf(a), category: a.category, featured: a.featured,
        authorId: a.authorId ?? null,
      });
      if ((ai - 1) % 3 === 0 && ei < events.length) items.push(eventCard(events[ei++]));
    });
    while (ei < events.length) items.push(eventCard(events[ei++]));
    return items;
  }, [newsQ.data, eventsQ.data]);

  /* the single source of truth — always valid, whatever the deck does */
  const index = deck.length ? mod(indexRaw, deck.length) : 0;

  /* the mounted window: current, both peeks and both parked edges.
     The same DOM nodes walk between the roles, so every step is one
     smooth transition with no unmount flashes; duplicates (tiny
     decks) collapse by item key, near roles first. */
  const windowCards = useMemo(() => {
    if (!deck.length) return [] as { item: DeckItem; i: number; role: DeckRole }[];
    const len = deck.length;
    const wanted: [number, DeckRole][] = [
      [0, "active"], [1, "next"], [-1, "prev"], [2, "far-next"], [-2, "far-prev"],
    ];
    const seen = new Set<string>();
    const out: { item: DeckItem; i: number; role: DeckRole }[] = [];
    for (const [off, role] of wanted) {
      if (len < 2 && off !== 0) continue;
      const i = mod(index + off, len);
      const item = deck[i];
      if (!item || seen.has(item.key)) continue;
      seen.add(item.key);
      out.push({ item, i, role });
    }
    return out;
  }, [deck, index]);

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

  /* the one walking path — debounced through a 350ms lock so rapid
     arrows, keys, wheels or clicks can never desync the stack. A
     committed drag (force) may pass straight through. */
  const walkLock = useRef(0);
  const go = useCallback((dir: 1 | -1, force = false) => {
    if (showHint) dismissHint();
    const now = performance.now();
    if (!force && now < walkLock.current) return;
    walkLock.current = now + WALK_LOCK_MS;
    setIndex((i) => i + dir);
  }, [showHint, dismissHint]);

  /* the room never scrolls while the deck is up */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  /* keyboard — arrows walk the deck */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (viewer || confirmDelete || readMore) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(-1);
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, confirmDelete, readMore, go]);

  /* the wheel / trackpad walks too — a nudge accumulates until it
     overflows into a step, then the deck rests a moment */
  const wheel = useRef({ acc: 0, until: 0 });
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (viewer || readMore) return;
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
  }, [viewer, readMore, go]);

  /* preload the photographs of every card in the mounted window */
  useEffect(() => {
    if (typeof window === "undefined") return;
    windowCards.forEach(({ item }) => {
      item.photos.forEach((src) => { const img = new window.Image(); img.src = src; });
    });
  }, [windowCards]);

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

      {/* ============ THE DECK — the 3D wood stack ============ */}
      <div className="wdeck-space relative z-10 flex-1">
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
            {/* five cards are ever mounted — the window that walks */}
            {windowCards.map(({ item, i, role }) => (
              <DeckCard
                key={item.key}
                item={item}
                deckIndex={i}
                role={role}
                reduce={reduce}
                isViewerOpen={!!viewer || !!readMore}
                manageable={role === "active" && canManage(item)}
                onCommit={go}
                onDragStart={() => { if (showHint) dismissHint(); }}
                onPhotoTap={(photoIndex) => setViewer({ itemKey: item.key, photos: item.photos, originIndex: photoIndex })}
                onEdit={() => nav.navigate("news-compose", { articleId: item.key })}
                onDelete={() => setConfirmDelete(item)}
                onReadMore={() => setReadMore(item)}
              />
            ))}

            {/* the one-time pull hint — teaches the deck's gesture */}
            <AnimatePresence>
              {showHint && <PullHint reduce={reduce} />}
            </AnimatePresence>

            {/* the side arrows — vertically centred, always walking (the deck wraps) */}
            {deck.length > 1 && (
              <>
                <WalkButton side="left" onClick={() => go(-1)} />
                <WalkButton side="right" onClick={() => go(1)} />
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

      {/* Read More — the whole story laid out on a sheet of the same wood */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {readMore && (
            <ReadMoreOverlay
              key="deck-read-more"
              item={readMore}
              reduce={reduce}
              onClose={() => setReadMore(null)}
              onPhotoTap={(photoIndex) => setViewer({ itemKey: readMore.key, photos: readMore.photos, originIndex: photoIndex })}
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
   THE CARD — one wooden slab in the 3D stack. Its role class owns
   its pose (CSS transitions do all the movement); the active card
   is draggable through pointer events that write an inline
   transform while the drag lives, then hand control back to the
   class pose — one source of truth, zero desync.

   Drag rules: horizontal intent captures the gesture (touch-action
   pan-y keeps vertical page scrolls native); a commit needs 55px
   of travel or a fast flick; anything else springs home.
   ================================================================ */
type DeckRole = "active" | "next" | "prev" | "far-next" | "far-prev";
const ROLE_CLASS: Record<DeckRole, string> = {
  "active": "is-active", "next": "is-next", "prev": "is-prev",
  "far-next": "is-far-next", "far-prev": "is-far-prev",
};

function DeckCard({
  item, deckIndex, role, reduce, isViewerOpen, manageable, onCommit, onDragStart, onPhotoTap, onEdit, onDelete, onReadMore,
}: {
  item: DeckItem; deckIndex: number; role: DeckRole;
  reduce: boolean; isViewerOpen: boolean; manageable: boolean;
  onCommit: (dir: 1 | -1, force?: boolean) => void;
  onDragStart: () => void;
  onPhotoTap: (photoIndex: number) => void;
  onEdit: () => void; onDelete: () => void; onReadMore: () => void;
}) {
  const isCurrent = role === "active";
  const isPeek = role === "next" || role === "prev";
  const isFar = role === "far-next" || role === "far-prev";
  const cardRef = useRef<HTMLDivElement>(null);

  /* the live drag — pointer state only; the DOM carries the offsets */
  const drag = useRef({ id: -1, startX: 0, startY: 0, t0: 0, active: false });
  const wasDrag = useRef(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCurrent || isViewerOpen || reduce) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    /* taps meant for the card's own controls stay with them; photo
       frames do NOT bail — a drag over a photograph must remain the
       deck's gesture, and a clean tap still opens the viewer */
    const t = e.target as HTMLElement;
    if (t.closest(".wdeck-foot, .wdeck-walk, .wdeck-tool, .wdeck-read, a")) return;
    const d = drag.current;
    d.id = e.pointerId; d.startX = e.clientX; d.startY = e.clientY;
    d.t0 = performance.now(); d.active = false;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!isCurrent || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.active) {
      /* horizontal intent only — vertical stays with the page */
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        d.active = true;
        wasDrag.current = true;
        onDragStart();
        const el = cardRef.current;
        if (el) {
          el.style.transition = "none";
          el.classList.add("is-dragging");
          try { el.setPointerCapture(e.pointerId); } catch {}
        }
      } else if (Math.abs(dy) > 12) {
        d.id = -1; /* let it scroll — not ours */
        return;
      } else return;
    }
    const el = cardRef.current;
    if (!el) return;
    /* proportional travel with soft resistance at the extremes */
    const resist = (v: number) => {
      const a = Math.abs(v);
      return a <= 140 ? v : Math.sign(v) * (140 + (a - 140) * 0.4);
    };
    const rx = resist(dx);
    const ry = resist(dy) * 0.32;
    const rot = Math.max(-4, Math.min(4, dx * 0.022));
    el.style.transform = `translate3d(${Math.round(rx)}px, ${Math.round(ry)}px, 0) rotate(${rot.toFixed(2)}deg)`;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    if (!d.active) return;
    d.active = false;
    /* hand the pose back to the class system — the CSS transition
       then animates smoothly from wherever the finger left it */
    const el = cardRef.current;
    if (el) {
      el.classList.remove("is-dragging");
      el.style.transition = "";
      el.style.transform = "";
    }
    const dx = e.clientX - d.startX;
    const dt = Math.max(1, performance.now() - d.t0);
    const vx = dx / dt;
    if (dx < -DRAG_THRESHOLD || vx < -FLICK_VELOCITY) onCommit(1, true);
    else if (dx > DRAG_THRESHOLD || vx > FLICK_VELOCITY) onCommit(-1, true);
    /* otherwise it springs home on its own */
  };

  /* a tap on a peeked card brings it forward */
  const onPeekClick = () => {
    if (wasDrag.current) { wasDrag.current = false; return; }
    if (role === "next") onCommit(1);
    else if (role === "prev") onCommit(-1);
  };
  const onActiveClick = () => {
    if (wasDrag.current) wasDrag.current = false;
  };

  const title = item.title.replace(/\s+/g, " ").trim();
  const body = item.body.replace(/\s+/g, " ").trim();

  return (
    <div
      ref={cardRef}
      className={cn("wdeck-card", ROLE_CLASS[role])}
      role={isCurrent ? "group" : isPeek ? "button" : undefined}
      tabIndex={isPeek ? 0 : -1}
      aria-hidden={isFar ? true : undefined}
      aria-label={
        isFar ? undefined
        : isCurrent ? `${item.kind === "event" ? "Event" : "Story"}: ${title}`
        : `${item.kind === "event" ? "Event" : "Story"}: ${title} — bring forward`
      }
      onKeyDown={isPeek ? (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onCommit(role === "next" ? 1 : -1); }
      } : undefined}
      onPointerDown={isCurrent ? onPointerDown : undefined}
      onPointerMove={isCurrent ? onPointerMove : undefined}
      onPointerUp={isCurrent ? endDrag : undefined}
      onPointerCancel={isCurrent ? endDrag : undefined}
      onClick={isCurrent ? onActiveClick : isPeek ? onPeekClick : undefined}
    >
      {/* the meta row — category pill left, date right */}
      <div className="relative z-[2] flex items-start justify-between gap-3">
        <span className="deck-cat" aria-label={`Category: ${item.category.toLowerCase()}`}>
          <span className="deck-cat-dot" style={{ background: catColor(item.category) }} aria-hidden />
          {item.kind === "event" ? "Event" : item.category.toLowerCase()}
        </span>
        <span className={cn("op-num wdeck-date flex items-center gap-1.5 text-[10px] font-bold tracking-[0.08em]")}>
          {item.featured && <span aria-label="Featured story" style={{ color: "var(--gold-600, #d97706)", fontSize: 8 }}>★</span>}
          {fmtDay(item.dateISO)}
        </span>
      </div>

      {/* the writing — headline, then a few short lines */}
      <h2 className={cn("wdeck-title line-clamp-2 relative z-[2]", !item.photos.length && "text-[clamp(20px,6vw,26px)]")}>
        {title}
      </h2>
      <p className={cn("wdeck-text relative z-[2]", item.photos.length ? "line-clamp-3" : "line-clamp-5")}>
        {body}
      </p>

      {/* the photographs — none reserved when there are none */}
      {item.photos.length > 0 && (
        <PhotoGrid
          photos={item.photos}
          itemKey={item.key}
          title={title}
          onPhotoTap={isCurrent ? onPhotoTap : undefined}
        />
      )}

      {/* the footer row — the author's tools left, Read More right */}
      {(isCurrent || manageable) && (
        <footer className="wdeck-foot">
          {manageable && (
            <div className="wdeck-tools">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                className="wdeck-tool"
                aria-label={`Edit this story: ${title}`}
              >
                <Pencil className="h-[15px] w-[15px]" strokeWidth={2.3} />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                className="wdeck-tool wdeck-tool-danger"
                aria-label={`Delete this story: ${title}`}
              >
                <Trash2 className="h-[15px] w-[15px]" strokeWidth={2.3} />
              </button>
            </div>
          )}
          {isCurrent && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onReadMore(); }}
              className="wdeck-read"
              aria-label={`Read the whole story: ${title}`}
            >
              Read More
              <ArrowRight className="h-[14px] w-[14px]" strokeWidth={2.4} />
            </button>
          )}
        </footer>
      )}
    </div>
  );
}

/* ================================================================
   THE PHOTO GRID — the photographs arrange themselves by their
   number, full-width for a confident single, a balanced pair
   side by side, a hero with a tidy row of thumbs for the rest
   (a +N tile when more sit behind). Frames carry a bevel so
   they sit IN the wood, never pasted on it.
   ================================================================ */
function PhotoGrid({
  photos, itemKey, title, onPhotoTap,
}: {
  photos: string[]; itemKey: string; title: string;
  onPhotoTap?: (i: number) => void;
}) {
  const n = photos.length;
  const tap = onPhotoTap ?? (() => {});
  return (
    <div className="wdeck-media" aria-label={`${n} photograph${n === 1 ? "" : "s"}`}>
      {n === 1 && (
        <Frame i={0} photos={photos} itemKey={itemKey} title={title} onPhotoTap={tap} className="wdeck-ph wdeck-ph-one" />
      )}
      {n === 2 && (
        <div className="wdeck-media-2">
          <Frame i={0} photos={photos} itemKey={itemKey} title={title} onPhotoTap={tap} className="wdeck-ph" />
          <Frame i={1} photos={photos} itemKey={itemKey} title={title} onPhotoTap={tap} className="wdeck-ph" />
        </div>
      )}
      {n >= 3 && (
        <>
          <Frame i={0} photos={photos} itemKey={itemKey} title={title} onPhotoTap={tap} className="wdeck-ph wdeck-ph-hero" />
          <div className="wdeck-media-row">
            {photos.slice(1, 4).map((_, k) => {
              const gi = k + 1;
              const isLastShown = gi === Math.min(n, 4) - 1;
              return (
                <Frame
                  key={gi}
                  i={gi}
                  photos={photos}
                  itemKey={itemKey}
                  title={title}
                  onPhotoTap={tap}
                  className="wdeck-ph"
                  chip={n > 4 && isLastShown ? n - 4 : 0}
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function Frame({
  i, photos, itemKey, title, onPhotoTap, className, chip,
}: {
  i: number; photos: string[]; itemKey: string; title: string;
  onPhotoTap: (i: number) => void; className: string; chip?: number;
}) {
  return (
    <motion.button
      type="button"
      layoutId={frameId(itemKey, i)}
      onClick={(e) => { e.stopPropagation(); onPhotoTap(i); }}
      aria-label={`Open photograph ${i + 1} of ${photos.length}`}
      whileTap={{ scale: 0.97 }}
      className={className}
    >
      <BlurUpImg src={photos[i]} alt={title} />
      {chip ? <span className="wdeck-more" aria-hidden>+{chip}</span> : null}
    </motion.button>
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
   READ MORE — the whole story laid out on a sheet of the same
   wood: pill and date, the full headline, every photograph, and
   the complete text in comfortable reading paragraphs. A tap on
   any photograph opens it in the shared viewer.
   ================================================================ */
function ReadMoreOverlay({
  item, reduce, onClose, onPhotoTap,
}: {
  item: DeckItem; reduce: boolean; onClose: () => void;
  onPhotoTap: (i: number) => void;
}) {
  const paragraphs = useMemo(() => storyParagraphs(item.fullBody), [item.fullBody]);
  const title = item.title.replace(/\s+/g, " ").trim();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.2 }}
      className="fixed inset-0 z-[92] flex items-center justify-center px-5"
      style={{ background: "rgba(12, 10, 14, 0.58)", backdropFilter: "blur(7px)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Full story: ${title}`}
    >
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="wdeck-sheet"
      >
        <div className="relative z-[2] flex items-start justify-between gap-3">
          <span className="deck-cat" aria-label={`Category: ${item.category.toLowerCase()}`}>
            <span className="deck-cat-dot" style={{ background: catColor(item.category) }} aria-hidden />
            {item.kind === "event" ? "Event" : item.category.toLowerCase()}
          </span>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="wdeck-tool shrink-0"
            style={{ width: 34, height: 34 }}
            aria-label="Close the full story"
          >
            <X className="h-[15px] w-[15px]" strokeWidth={2.3} />
          </button>
        </div>

        <h2 className="wdeck-sheet-title relative z-[2] mt-4">
          {title}
        </h2>
        <p className="op-num wdeck-date relative z-[2] mt-2 text-[10px] font-bold tracking-[0.08em]">
          {item.featured && <span aria-label="Featured story" style={{ color: "var(--gold-600, #d97706)" }}>★ </span>}
          {fmtDay(item.dateISO)}
        </p>

        {item.photos.length > 0 && (
          <div className="wdeck-sheet-media relative z-[2] mt-4">
            <Frame i={0} photos={item.photos} itemKey={item.key} title={title} onPhotoTap={onPhotoTap} className="wdeck-ph wdeck-ph-one" />
            {item.photos.slice(1).map((_, k) => (
              <Frame key={k + 1} i={k + 1} photos={item.photos} itemKey={item.key} title={title} onPhotoTap={onPhotoTap} className="wdeck-ph" />
            ))}
          </div>
        )}

        <div className="wdeck-sheet-body relative z-[2] mt-4">
          {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ================================================================
   THE PROGRESS DOTS — a quiet pill bar in the masthead; the
   active dot stretches into a lit pill. The fraction itself
   stays, screen-reader only.
   ================================================================ */
function DeckProgress({ index, total }: { index: number; total: number }) {
  const shown = Math.min(total, 14);
  const activeSeg = Math.min(shown - 1, Math.floor((index / Math.max(total, 1)) * shown));
  return (
    <div className="flex items-center" aria-hidden>
      <span className="sr-only" aria-live="polite">{`Story ${index + 1} of ${total}`}</span>
      <div className="wdeck-dots">
        {Array.from({ length: shown }, (_, s) => (
          <span
            key={s}
            className={s === activeSeg ? "on" : s < activeSeg ? "past" : undefined}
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
   THE WALK BUTTONS — translucent circular arrows, vertically
   centred on the stack's edges. The deck wraps, so they never
   dead-end; the shared walk lock debounces rapid clicks.
   ================================================================ */
function WalkButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous story" : "Next story"}
      className={cn("wdeck-walk", side === "left" ? "wdeck-walk-left" : "wdeck-walk-right")}
    >
      {side === "left" ? <ChevronLeft className="h-5 w-5" strokeWidth={2.4} /> : <ChevronRight className="h-5 w-5" strokeWidth={2.4} />}
    </button>
  );
}

/* ================================================================
   THE PHOTO VIEWER — one photograph alone, full-screen, grown
   from exactly where it sits in the grid. No caption, no chrome
   beyond a small close control. Swipe to move between that
   story's photographs; tap outside to seat it back. A double-tap
   zooms into the photograph right where you touched it, and a
   zoomed photograph pans under the finger.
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

/* ---------- skeleton — quiet wooden slabs settling into their poses ---------- */
function DeckSkeleton() {
  return (
    <div className="relative h-full w-full" aria-busy>
      {[
        { cls: "is-prev", opacity: 0.4 },
        { cls: "is-next", opacity: 0.5 },
        { cls: "is-active", opacity: 0.85 },
      ].map((p, i) => (
        <div
          key={i}
          className={cn("wdeck-card", p.cls)}
          style={{
            background: "var(--surface-flat)",
            boxShadow: "inset 0 0 0 1px var(--op-edge)",
            opacity: p.opacity,
            transition: "none",
          }}
        >
          <div className="absolute left-5 top-6 h-4 w-24 rounded-full" style={{ background: "color-mix(in srgb, var(--muted-foreground) 14%, transparent)" }} />
          <div className="absolute left-5 top-12 h-5 w-56 rounded-md" style={{ background: "color-mix(in srgb, var(--muted-foreground) 12%, transparent)" }} />
          <div className="absolute left-5 top-20 h-3 w-40 rounded-md" style={{ background: "color-mix(in srgb, var(--muted-foreground) 10%, transparent)" }} />
          {i === 2 && (
            <div className="absolute bottom-4 left-4 right-4 h-[30%] rounded-xl" style={{ background: "color-mix(in srgb, var(--muted-foreground) 9%, transparent)" }} />
          )}
        </div>
      ))}
    </div>
  );
}
