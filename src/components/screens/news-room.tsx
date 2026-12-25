"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence, animate, motion, useMotionValue, useReducedMotion,
  useTransform, type MotionValue,
} from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  Award, Bell, BookOpen, Calendar, CalendarHeart, ChevronLeft, ChevronRight,
  Church, GraduationCap, Heart, Megaphone, Microscope, Newspaper, PlusCircle,
  Sparkles, Trophy, Users, Volleyball, X, type LucideIcon,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { ErrorState, SkeletonBlock } from "@/components/school/atoms";
import { cn } from "@/lib/utils";

/* ============================================================
   PRISM v7.0 — THE NEWSROOM.
   The school's luxury-academic news lounge, one shared room for
   every mode — students walk in from their bottom nav, teachers
   and directors from the claymorphic News button in the ☰ drawer.

   · strict chronology: the latest story is card 0 at the far left;
     a drag walks forward through time toward older stories, never
     backwards past index 0 (an elastic bounce holds the line)
   · a 3D perspective carousel: the active story centred, its
     neighbours partially visible, scaled down with depth falloff
   · Variant A — photo-led cards: one hero photograph, a thumbnail
     strip (four thumbs + a "+N" tile), and a compact gallery bar
     with arrows and a live "1 / 5" counter; taps switch the photo
     inside the card, never the card itself
   · Variant B — illustrated cards: a high-craft 3D clay still-life
     composed per category, at home in dark and light alike
   · "Read More" opens the Blackboard — the full-article view with
     a chalk-white headline, warm chalk-yellow metadata, a large
     main photograph over four supporting thumbs, and the whole
     story in comfortable, scrollable chalk typography
   ============================================================ */

type Article = {
  id: string; title: string; excerpt: string; body: string; category: string;
  coverPhoto: string; photos?: string | null; featured: boolean; illustrated: boolean;
  publishedAt: string;
  author: { displayName: string; role: string };
};
type BootUser = {
  role: string;
  teacher?: { canPostNews?: boolean } | null;
  student?: { canUploadNews?: boolean } | null;
};

type RoomCard = {
  id: string;
  title: string;
  summary: string;
  body: string;
  date: string;
  category: string;
  images: string[];
  illustrated: boolean;
  featured: boolean;
  latest: boolean;
  author: { name: string; role: string };
};

/* ---------- category furniture ---------- */
const CAT_LABEL: Record<string, string> = {
  ACHIEVEMENT: "Achievement", FAITH: "Faith", SPORT: "Sports",
  ACADEMIC: "Academic", COMMUNITY: "Community", ADMISSIONS: "Announcements",
  EVENT: "Events", CULTURAL: "Cultural", TRIP: "Trip", AWARD: "Award",
};
const catLabel = (c: string) => CAT_LABEL[c] ?? "School News";

const CAT_ICON: Record<string, LucideIcon> = {
  ACHIEVEMENT: Trophy, AWARD: Trophy, SPORT: Volleyball, FAITH: Church,
  ACADEMIC: GraduationCap, COMMUNITY: Users, ADMISSIONS: Megaphone,
  EVENT: CalendarHeart, CULTURAL: Sparkles,
};

const AUTHOR_ROLE: Record<string, string> = {
  DIRECTOR: "Director", TEACHER: "Teacher", CLASS_TEACHER: "Teacher",
  STUDENT: "Student", ACADEMIC_ADMIN: "School Office", SUPER_ADMIN: "School Office",
  GUARDIAN: "Guardian",
};
const authorRole = (r: string) => AUTHOR_ROLE[r] ?? "School Office";

/* ---------- geometry ---------- */
const CARD_W = 560;
const SNAP = { type: "spring" as const, stiffness: 220, damping: 26, mass: 1.04 };
/** px of track travel per index — a card's width plus a gutter */
const spacingFor = (w: number) => Math.max(250, Math.min(w * 0.76, CARD_W + 44));

const fmtDate = (v: string | Date) =>
  new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/* ---------- photographs: the cover plus its attached set ---------- */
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
  return out.slice(0, 9);
}

/* ---------- the gold emphasis — the last words of the headline gleam ---------- */
function splitTitle(title: string): { head: string; gold: string } {
  const words = title.replace(/\s+/g, " ").trim().split(" ");
  const take = words.length <= 3 ? 1 : 2;
  if (words.length <= 1) return { head: "", gold: title };
  return {
    head: words.slice(0, words.length - take).join(" "),
    gold: words.slice(words.length - take).join(" "),
  };
}

/* ================================================================
   THE ROOM
   ================================================================ */
export function NewsroomScreen() {
  const reduce = !!useReducedMotion();
  const nav = useNav();

  const [cur, setCur] = useState(0);            /* the rounded index — rail, dots */
  const [base, setBase] = useState(0);          /* the mounted-set anchor */
  const [openId, setOpenId] = useState<string | null>(null);

  const stageRef = useRef<HTMLElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const guardRef = useRef(false);               /* one swallowed click after a drag */

  const pos = useMotionValue(0);                /* continuous carousel position, index units */
  const stageWMV = useMotionValue(360);

  const newsQ = useQuery<{ articles: Article[] }>({
    queryKey: ["feed-news"],
    queryFn: () => api("/api/news"),
  });
  const bootQ = useQuery<{ user: BootUser }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ user: BootUser }>("/api/bootstrap"),
    staleTime: 30_000,
  });
  const user = bootQ.data?.user;
  const canPost =
    !!user && (
      user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR" ||
      user.teacher?.canPostNews === true || user.student?.canUploadNews === true
    );

  /* the deck — articles only, strictly newest first; card 0 is the
     latest story and the carousel begins exactly there */
  const deck = useMemo<RoomCard[]>(() => {
    const articles = [...(newsQ.data?.articles ?? [])].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );
    return articles.map((a, i) => ({
      id: a.id,
      title: a.title.replace(/\s+/g, " ").trim(),
      summary: (a.excerpt || a.body || "").replace(/\s+/g, " ").trim(),
      body: a.body || "",
      date: a.publishedAt,
      category: a.category,
      images: photosOf(a),
      illustrated: a.illustrated || !(a.coverPhoto || "").startsWith("/"),
      featured: a.featured,
      latest: i === 0,
      author: { name: a.author?.displayName ?? "Comboni School", role: authorRole(a.author?.role ?? "") },
    }));
  }, [newsQ.data]);

  const n = deck.length;
  const loading = newsQ.isLoading;
  const error = newsQ.error;

  /* the position feeds two quiet states — the rounded index and
     the mounted-set anchor, which drifts ahead of the motion */
  useEffect(() => {
    if (n < 1) return;
    const unsub = pos.on("change", (p) => {
      const r = Math.min(Math.max(Math.round(p), 0), n - 1);
      setCur((c) => (c === r ? c : r));
      setBase((b) => (Math.abs(p - b) > 0.55 ? r : b));
    });
    return () => unsub();
  }, [pos, n]);

  /* keep the position valid as the deck changes size — the position
     itself is a motion value; the subscription above carries the
     rounded index and anchor along with it */
  useEffect(() => {
    if (n < 1 || pos.get() <= n - 1) return;
    pos.set(n - 1);
  }, [n, pos]);

  const pendingRef = useRef<number | null>(null);
  const snapTo = useCallback((target: number) => {
    const t = Math.min(Math.max(target, 0), Math.max(n - 1, 0));
    pendingRef.current = t;
    const ctrl = reduce ? animate(pos, t, { duration: 0.16, ease: "easeOut" }) : animate(pos, t, SNAP);
    void ctrl.then(() => { if (pendingRef.current === t) pendingRef.current = null; }).catch(() => {});
  }, [n, pos, reduce]);
  const anchor = useCallback(() => pendingRef.current ?? Math.round(pos.get()), [pos]);

  const go = useCallback((dir: 1 | -1) => {
    if (n < 2) return;
    snapTo(anchor() + dir);
  }, [n, snapTo, anchor]);

  /* the room never scrolls while the reader is up */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  /* keyboard — arrows walk the stories */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (openId) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(-1);
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openId, go]);

  /* the wheel / trackpad walks too — a nudge accumulates into a step */
  const wheel = useRef({ acc: 0, until: 0 });
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (openId) return;
      const now = performance.now();
      if (now < wheel.current.until) { e.preventDefault(); return; }
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 2) return;
      wheel.current.acc += d;
      if (Math.abs(wheel.current.acc) > 52) {
        go(wheel.current.acc > 0 ? 1 : -1);
        wheel.current.acc = 0;
        wheel.current.until = now + 380;
        e.preventDefault();
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [openId, go]);

  /* the stage's width, measured — the track's own unit */
  useEffect(() => {
    const el = flowRef.current;
    if (!el) return;
    const measure = () => stageWMV.set(Math.max(el.offsetWidth, 220));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stageWMV]);

  /* the pan — the whole stage is the handle; the track follows the
     finger one card width per card width of travel. At index 0 the
     line holds: dragging further left meets elastic resistance and
     springs home — never a card before the latest story. */
  const pan = useRef({ active: false, start: 0, moved: 0 });
  const spacingPx = useCallback(() => spacingFor(stageWMV.get()), [stageWMV]);
  const onPanStart = useCallback(() => {
    if (openId) return;
    pan.current = { active: true, start: pos.get(), moved: 0 };
  }, [openId, pos]);
  const onPan = useCallback((_e: unknown, info: { offset: { x: number; y: number } }) => {
    if (!pan.current.active || openId) return;
    pan.current.moved = Math.max(pan.current.moved, Math.abs(info.offset.x) + Math.abs(info.offset.y));
    const raw = pan.current.start - info.offset.x / spacingPx();
    const hi = Math.max(n - 1, 0);
    /* rubber-band resistance beyond either end of the timeline */
    if (raw < 0) pos.set(raw * 0.16);
    else if (raw > hi) pos.set(hi + (raw - hi) * 0.16);
    else pos.set(raw);
  }, [openId, n, pos, spacingPx]);
  const onPanEnd = useCallback((_e: unknown, info: { velocity: { x: number } }) => {
    if (!pan.current.active) return;
    pan.current.active = false;
    guardRef.current = pan.current.moved >= 8;
    if (openId || pan.current.moved < 8) return;
    const flick = Math.max(-1.4, Math.min(1.4, (-info.velocity.x / spacingPx()) * 0.5));
    snapTo(anchor() + Math.round(Math.max(-1.4, Math.min(1.4, flick))));
  }, [openId, snapTo, anchor, spacingPx]);

  /* preload the photographs of the neighbours */
  useEffect(() => {
    if (typeof window === "undefined" || n < 1) return;
    [cur - 1, cur, cur + 1].forEach((k) => {
      const card = deck[k];
      if (card) card.images.forEach((src) => { const img = new window.Image(); img.src = src; });
    });
  }, [cur, deck, n]);

  /* the mounted set — only the cards near the centre exist (never i < 0:
     nothing may sit to the left of the latest story on first opening) */
  const mounted = useMemo(() => {
    if (n < 1) return [] as number[];
    const out: number[] = [];
    for (const k of [base, base + 1, base - 1, base + 2, base - 2]) {
      if (k >= 0 && k < n && !out.includes(k)) out.push(k);
      if (out.length >= Math.min(n, 5)) break;
    }
    return out;
  }, [base, n]);

  const open = openId ? deck.find((c) => c.id === openId) ?? null : null;

  return (
    <section
      ref={stageRef}
      className="nr-stage relative mx-auto flex h-[calc(100dvh-166px)] w-full max-w-3xl flex-col overflow-hidden lg:h-[calc(100dvh-140px)]"
      role="region"
      aria-roledescription="carousel"
      aria-label="News and updates"
    >
      {/* ============ the masthead — News & Updates ============ */}
      <header className="nr-head relative z-10 flex items-end justify-between gap-3 px-5 pb-1.5 pt-3.5">
        <div className="flex items-end gap-3">
          {/* the vertical glowing gold pill bar */}
          <span aria-hidden className="nr-head-bar" />
          <div>
            <h2 className="font-bricolage text-[21px] font-extrabold leading-none tracking-tight">
              News <span className="nr-head-gold">&amp; Updates</span>
            </h2>
            <p className="mt-1.5 text-[11px] font-semibold text-muted-foreground">
              Stay informed with the latest from our school
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {canPost && (
            <button type="button" onClick={() => nav.navigate("news-compose")} className="nr-create op-press" aria-label="Create a news story">
              <PlusCircle className="h-4 w-4" strokeWidth={2.4} aria-hidden />
              <span className="text-[11px] font-extrabold tracking-wide">Create</span>
            </button>
          )}
          {/* the stylised 3D gold megaphone, sound waves rolling out */}
          <span aria-hidden className="nr-megaphone">
            <span className="nr-megaphone-gloss" />
            <Megaphone className="h-[17px] w-[17px]" strokeWidth={2.2} />
            <span aria-hidden className="nr-mega-waves">
              <i className="nr-mega-wave nr-mega-wave-1" />
              <i className="nr-mega-wave nr-mega-wave-2" />
            </span>
          </span>
        </div>
      </header>

      {/* ============ THE FLOOR — the 3D carousel ============ */}
      <motion.div
        ref={flowRef}
        className="nr-flow relative z-10 flex-1"
        onPanStart={onPanStart}
        onPan={onPan}
        onPanEnd={onPanEnd}
        aria-busy={loading}
      >
        {error ? (
          <div className="flex h-full items-center justify-center px-6">
            <ErrorState message="Could not load the news." onRetry={() => { void newsQ.refetch(); }} />
          </div>
        ) : loading ? (
          <RoomSkeleton />
        ) : n === 0 ? (
          <div className="nr-empty">
            <span aria-hidden className="nr-megaphone nr-megaphone-lg">
              <span className="nr-megaphone-gloss" />
              <Megaphone className="h-6 w-6" strokeWidth={2.2} />
              <span aria-hidden className="nr-mega-waves">
                <i className="nr-mega-wave nr-mega-wave-1" />
                <i className="nr-mega-wave nr-mega-wave-2" />
              </span>
            </span>
            <p className="text-[14.5px] font-bold">No news yet</p>
            <p className="mt-1 text-[11.5px] font-semibold text-muted-foreground">
              Stories appear here as the school publishes them.
            </p>
          </div>
        ) : (
          mounted.map((i) => (
            <RoomCard
              key={deck[i].id}
              card={deck[i]}
              index={i}
              n={n}
              pos={pos}
              stageWMV={stageWMV}
              front={i === cur}
              guardRef={guardRef}
              onSnap={snapTo}
              onOpen={(id) => setOpenId(id)}
            />
          ))
        )}
      </motion.div>

      {/* ============ THE RAIL — walking buttons, the counter, the story dots ============ */}
      {!error && !loading && n > 0 && (
        <div className="nr-rail relative z-10 px-4 pb-2.5 pt-1">
          <div className="nr-rail-inner" role="group" aria-label="News carousel controls">
            <button type="button" className="nr-rail-btn" onClick={() => go(-1)} disabled={cur === 0} aria-label="Newer story">
              <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
            </button>
            <span className="nr-rail-count" aria-hidden>{cur + 1} / {n}</span>
            <span className="sr-only" aria-live="polite">Story {cur + 1} of {n}</span>
            <button type="button" className="nr-rail-btn" onClick={() => go(1)} disabled={cur === n - 1} aria-label="Older story">
              <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
          {/* the story dots — a quiet map of the timeline (latest at the left) */}
          {n <= 12 && (
            <div className="mt-2 flex items-center justify-center gap-1.5" role="tablist" aria-label="Jump to story">
              {deck.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={i === cur}
                  aria-label={`Story ${i + 1}: ${c.title}`}
                  onClick={() => snapTo(i)}
                  className={cn("nr-dot", i === cur && "nr-dot-on")}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============ THE BLACKBOARD — the full-article view ============ */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {open && (
            <Blackboard
              key="nr-blackboard"
              card={open}
              onClose={() => setOpenId(null)}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}

/* ================================================================
   THE CARD — Variant A (photo-led) and Variant B (illustrated),
   one uniform geometry for both: the pose is one 3D transform
   driven straight from the carousel position — translateX along the
   timeline, a gentle rotateY and a scale falloff for depth, the
   active card fully inked and its neighbours dimmed a step.
   ================================================================ */
function RoomCard({
  card, index, n, pos, stageWMV, front, guardRef, onSnap, onOpen,
}: {
  card: RoomCard; index: number; n: number;
  pos: MotionValue<number>; stageWMV: MotionValue<number>;
  front: boolean;
  guardRef: React.RefObject<boolean>;
  onSnap: (i: number) => void; onOpen: (id: string) => void;
}) {
  const i = index;
  const faceRef = useRef<HTMLDivElement>(null);

  /* the whole 3D pose in one string — only transform + opacity animate */
  const transform = useTransform([pos, stageWMV], (latest: number[]) => {
    const [p, w] = latest as [number, number];
    const o = i - p;                                  /* + = older, right; − = newer, left */
    const a = Math.abs(o);
    const spacing = spacingFor(w);
    const x = o * spacing;
    const scale = 1 - Math.min(a, 2) * 0.085;          /* neighbours step back in size */
    const rotY = Math.max(-24, Math.min(24, o * -13)); /* the 3D carousel yaw */
    const z = -Math.min(a, 2) * 84;                   /* and back in depth */
    return `translateX(${x.toFixed(1)}px) translateZ(${z.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
  });
  const opacity = useTransform(pos, (p) => {
    const a = Math.abs(i - p);
    if (a < 0.28) return 1;
    if (a <= 1.6) return 0.58;
    return Math.max(0, 0.58 - (a - 1.6) * 0.5);
  });

  const { head, gold } = splitTitle(card.title);
  const CatIcon = CAT_ICON[card.category] ?? Newspaper;
  /* featured and academic cards carry the ornate trophy-and-laurel seal */
  const orn = card.featured ||
    card.category === "ACADEMIC" || card.category === "ACHIEVEMENT" || card.category === "AWARD";

  return (
    <motion.div
      className="nr-card"
      style={{
        transform, opacity,
        zIndex: front ? 30 : 20,
        cursor: front ? "grab" : "pointer",
        willChange: front ? "transform" : "auto",
      }}
      role="group"
      aria-roledescription="slide"
      aria-label={`${i + 1} of ${n}: ${card.title}`}
      aria-hidden={!front}
      onClick={() => {
        if (guardRef.current) { guardRef.current = false; return; }
        if (!front) onSnap(i);
        else onOpen(card.id);
      }}
    >
      <div ref={faceRef} className={cn("nr-face", front && "nr-face-front")}>
        {/* ---- the media zone: Variant A or Variant B ---- */}
        {card.illustrated || card.images.length === 0 ? (
          <IllusFace category={card.category} front={front} orn={orn} />
        ) : (
          <PhotoFace card={card} index={i} front={front} guardRef={guardRef} onSnap={onSnap} orn={orn} />
        )}

        {/* ---- the writing ---- */}
        <div className="nr-writing">
          <div className="nr-pills">
            <span className="nr-pill-date">
              <Calendar className="h-3 w-3" strokeWidth={2.3} aria-hidden />
              {fmtDate(card.date)}
            </span>
            {card.latest && <span className="nr-pill-latest">Latest</span>}
            <span className="nr-pill-cat">
              <CatIcon className="h-3 w-3" strokeWidth={2.3} aria-hidden />
              {catLabel(card.category)}
            </span>
          </div>

          <h3 className="nr-title">
            {head}{" "}
            <span className="nr-title-gold">{gold}</span>
          </h3>

          <span aria-hidden className="nr-rule" />

          <p className="nr-sum">{card.summary}</p>

          <div className="nr-actions">
            <button
              type="button"
              className="nr-read op-press"
              tabIndex={front ? 0 : -1}
              aria-hidden={!front}
              onClick={(e) => {
                e.stopPropagation();
                if (!front) { onSnap(i); return; }
                onOpen(card.id);
              }}
            >
              Read More
              <span aria-hidden className="nr-read-arr">
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.8} />
              </span>
            </button>
            {/* a quiet pin mark for featured stories */}
            {card.featured && (
              <span className="nr-pin" aria-label="Pinned story">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden />
                Pinned
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/* ================================================================
   VARIANT A — the photo face. One large, cleanly framed hero
   photograph; when the story carries more, a neat thumbnail strip
   (up to four thumbs and a "+N" tile) rides below beside a compact
   gallery bar with arrows and a live "1 / 5" counter. Taps switch
   the photo inside the card — the carousel is never hijacked.
   ================================================================ */
function PhotoFace({
  card, index, front, guardRef, onSnap, orn,
}: {
  card: RoomCard; index: number; front: boolean;
  guardRef: React.RefObject<boolean>; onSnap: (i: number) => void; orn?: boolean;
}) {
  const [active, setActive] = useState(0);
  const images = card.images;
  const strip = images.slice(1, 5);                     /* the four supporting thumbs */
  const more = Math.max(0, images.length - 5);           /* the "+N" overflow tile */

  const tap = (e: React.MouseEvent, fn: () => void) => {
    e.stopPropagation();
    if (guardRef.current) { guardRef.current = false; return; }
    if (!front) { onSnap(index); return; }              /* a neighbour's controls bring it forward */
    fn();
  };

  const step = (dir: 1 | -1) => setActive((a) => (a + dir + images.length) % images.length);

  return (
    <div className="nr-photo">
      <div className="nr-photo-frame">
        {images.map((src, k) => (
          /* plain <img> is intentional: local school photos, no optimizer needed */
          <img
            key={src + k}
            src={src}
            alt={k === 0 ? "The main photograph of the story" : `Supporting photograph ${k + 1} of the story`}
            className={cn("nr-photo-img", k === active ? "nr-photo-img-on" : "nr-photo-img-off")}
            draggable={false}
            loading="lazy"
          />
        ))}
        {/* the smooth curved transition into the lower content */}
        <span aria-hidden className="nr-photo-curve" />
        {/* the ornate trophy-and-laurel seal in the bottom-right wave corner */}
        {orn && <TrophyLaurel />}
      </div>

      {(strip.length > 0 || more > 0) && (
        <div className="nr-galbar" aria-label={`${images.length} photographs`}>
          <div className="nr-thumbs">
            {strip.map((src, k) => (
              <button
                key={src + k}
                type="button"
                className={cn("nr-thumb", k + 1 === active && "nr-thumb-on")}
                tabIndex={front ? 0 : -1}
                aria-hidden={!front}
                aria-label={`Show photograph ${k + 2} of ${images.length}`}
                onClick={(e) => tap(e, () => setActive(k + 1))}
              >
                <img src={src} alt="" draggable={false} loading="lazy" />
              </button>
            ))}
            {more > 0 && (
              <span className="nr-thumb nr-thumb-more" aria-label={`${more} more photographs`}>
                +{more}
              </span>
            )}
          </div>
          <div className="nr-galnav">
            <button
              type="button" className="nr-galbtn op-press" tabIndex={front ? 0 : -1}
              aria-hidden={!front} aria-label="Previous photograph"
              onClick={(e) => tap(e, () => step(-1))}
            >
              <ChevronLeft className="h-3 w-3" strokeWidth={2.8} />
            </button>
            <span className="nr-galcount">{active + 1} / {images.length}</span>
            <button
              type="button" className="nr-galbtn op-press" tabIndex={front ? 0 : -1}
              aria-hidden={!front} aria-label="Next photograph"
              onClick={(e) => tap(e, () => step(1))}
            >
              <ChevronRight className="h-3 w-3" strokeWidth={2.8} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================================================================
   THE CORNER SEAL — an ornate 3D golden trophy cup flanked by golden
   laurel sprigs, nestled into the bottom-right curved wave corner of
   featured and academic cards.
   ================================================================ */
function TrophyLaurel() {
  return (
    <span className="nr-orn" aria-hidden>
      <span className="nr-orn-leaf nr-orn-leaf-l">
        <svg viewBox="0 0 22 44" width="22" height="44" focusable="false">
          <path d="M17 3 C9 12 6.5 25 11 41" fill="none" stroke="#b57c18" strokeWidth="1.7" strokeLinecap="round" />
          <ellipse rx="5.4" ry="2.1" transform="translate(12.6 9.5) rotate(-52)" fill="#e5b84b" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="5.2" ry="2" transform="translate(9.4 16.5) rotate(-42)" fill="#d49b2a" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="5" ry="1.9" transform="translate(7.8 24) rotate(-30)" fill="#e5b84b" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="4.6" ry="1.8" transform="translate(8 31) rotate(-16)" fill="#d49b2a" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="4.2" ry="1.7" transform="translate(10.4 37.6) rotate(-4)" fill="#e5b84b" stroke="#8a6216" strokeWidth="0.6" />
        </svg>
      </span>
      <span className="nr-orn-cup">
        <span className="nr-clay-gloss" />
        <Trophy className="h-[19px] w-[19px]" strokeWidth={2.1} />
      </span>
      <span className="nr-orn-leaf nr-orn-leaf-r">
        <svg viewBox="0 0 22 44" width="22" height="44" focusable="false">
          <path d="M17 3 C9 12 6.5 25 11 41" fill="none" stroke="#b57c18" strokeWidth="1.7" strokeLinecap="round" />
          <ellipse rx="5.4" ry="2.1" transform="translate(12.6 9.5) rotate(-52)" fill="#e5b84b" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="5.2" ry="2" transform="translate(9.4 16.5) rotate(-42)" fill="#d49b2a" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="5" ry="1.9" transform="translate(7.8 24) rotate(-30)" fill="#e5b84b" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="4.6" ry="1.8" transform="translate(8 31) rotate(-16)" fill="#d49b2a" stroke="#8a6216" strokeWidth="0.6" />
          <ellipse rx="4.2" ry="1.7" transform="translate(10.4 37.6) rotate(-4)" fill="#e5b84b" stroke="#8a6216" strokeWidth="0.6" />
        </svg>
      </span>
    </span>
  );
}

/* ================================================================
   VARIANT B — the illustrated face. A cohesive 3D clay still-life
   composed for the story's category — a folded newspaper with a
   golden bell for announcements, a trophy under laurels for sport
   and achievement, a graduation cap with books and a microscope for
   academic stories — styled from the same gold-and-emerald palette
   so it is at home in dark and light alike.
   ================================================================ */
type ClaySpec = { big: LucideIcon; left?: LucideIcon; right?: LucideIcon; tone: "gold" | "emerald" };
const ILLUS: Record<string, ClaySpec> = {
  ACHIEVEMENT: { big: Trophy, left: Award, tone: "gold" },
  AWARD: { big: Trophy, left: Award, tone: "gold" },
  SPORT: { big: Volleyball, left: Trophy, right: Award, tone: "gold" },
  ACADEMIC: { big: GraduationCap, left: BookOpen, right: Microscope, tone: "emerald" },
  ADMISSIONS: { big: Bell, left: Newspaper, tone: "gold" },
  COMMUNITY: { big: Users, left: Heart, right: Sparkles, tone: "emerald" },
  FAITH: { big: Church, left: Sparkles, tone: "emerald" },
  EVENT: { big: CalendarHeart, left: Sparkles, right: Trophy, tone: "gold" },
  CULTURAL: { big: Sparkles, left: Heart, tone: "gold" },
};

function IllusFace({ category, front, orn }: { category: string; front: boolean; orn?: boolean }) {
  const spec = ILLUS[category] ?? ILLUS.ADMISSIONS;
  const Big = spec.big;
  const Left = spec.left;
  const Right = spec.right;
  /* the announcement still-life is composed, not icon-led: a sculpted
     cream folded newspaper embossed "NEWS" with dark lines beside the
     glossy 3D gold bell, a sparkle afloat for the motion accent */
  const papered = category === "ADMISSIONS" || !ILLUS[category];
  return (
    <div className="nr-illus" aria-hidden={!front}>
      {/* the stage — a deep golden wash with drifting motes */}
      <span aria-hidden className="nr-illus-stage" />
      <span aria-hidden className="nr-illus-mote nr-illus-mote-1" />
      <span aria-hidden className="nr-illus-mote nr-illus-mote-2" />
      <span aria-hidden className="nr-illus-mote nr-illus-mote-3" />

      {/* the ornate trophy-and-laurel seal in the bottom-right wave corner */}
      {orn && <TrophyLaurel />}

      {/* the still-life: one large central clay object, satellites afloat */}
      <div className="nr-illus-group">
        {papered ? (
          <>
            <span className="nr-paper" aria-hidden>
              <span className="nr-paper-fold" />
              <span className="nr-paper-word">NEWS</span>
              <span className="nr-paper-line nr-paper-line-1" />
              <span className="nr-paper-line nr-paper-line-2" />
              <span className="nr-paper-line nr-paper-line-3" />
              <span className="nr-paper-line nr-paper-line-4" />
            </span>
            <span className="nr-clay nr-clay-big">
              <span className="nr-clay-gloss" />
              <Bell className="h-[42%] w-[42%]" strokeWidth={2.05} />
            </span>
            <span className="nr-clay nr-clay-sm nr-clay-right nr-clay-alt">
              <Sparkles className="h-[38%] w-[38%]" strokeWidth={2.1} />
            </span>
          </>
        ) : (
        <>
        {Left && (
          <span className={cn("nr-clay nr-clay-sm nr-clay-left", spec.tone === "emerald" && "nr-clay-emerald")}>
            <Left className="h-[38%] w-[38%]" strokeWidth={2.1} />
          </span>
        )}
        <span className={cn("nr-clay nr-clay-big", spec.tone === "emerald" && "nr-clay-emerald")}>
          <span className="nr-clay-gloss" />
          <Big className="h-[42%] w-[42%]" strokeWidth={2.05} />
        </span>
        {Right && (
          <span className={cn("nr-clay nr-clay-sm nr-clay-right nr-clay-alt", spec.tone === "emerald" && "nr-clay-emerald")}>
            <Right className="h-[38%] w-[38%]" strokeWidth={2.1} />
          </span>
        )}
        </>
        )}
        {/* the floor shadow — the group sits on the stage */}
        <span className="nr-illus-floor" />
      </div>
    </div>
  );
}

/* ================================================================
   THE BLACKBOARD — the "See More" full-article view. An upscale
   modern blackboard: a matte slate surface framed in warm wood and
   brass, a fine inner chalk line, subtle dust grain, crisp chalk
   white writing with warm chalk-yellow headings and soft chalk-gray
   metadata. The gallery rides on top — one dominant photograph
   above four supporting thumbs with arrows and a live counter —
   and the whole story scrolls in comfort below.
   ================================================================ */
function Blackboard({ card, onClose }: { card: RoomCard; onClose: () => void }) {
  const reduce = !!useReducedMotion();
  const [active, setActive] = useState(0);
  const images = card.images;
  const illus = card.illustrated || images.length === 0;
  const { head, gold } = splitTitle(card.title);
  const CatIcon = CAT_ICON[card.category] ?? Megaphone;

  const step = (dir: 1 | -1) => setActive((a) => (a + dir + images.length) % images.length);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      className="nr-bb-scrim"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Full story: ${card.title}`}
    >
      <motion.div
        className="nr-bb"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 42, scale: 0.965 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 290, damping: 27 }}
        onClick={(e) => e.stopPropagation()}
      >
        <span aria-hidden className="nr-bb-grain" />
        <span aria-hidden className="nr-bb-line" />

        <button type="button" className="nr-bb-close op-press" onClick={onClose} aria-label="Close the story">
          <X className="h-4 w-4" strokeWidth={2.6} />
        </button>

        <div className="scroll-slim nr-bb-scroll">
          {/* the chalk metadata chips */}
          <div className="nr-bb-chips">
            <span className="nr-bb-chip">
              <CatIcon className="h-3 w-3" strokeWidth={2.4} aria-hidden />
              {catLabel(card.category)}
            </span>
            <span className="nr-bb-chip">
              <Calendar className="h-3 w-3" strokeWidth={2.4} aria-hidden />
              {fmtDate(card.date)}
            </span>
            <span className="nr-bb-chip nr-bb-chip-author">
              {card.author.name} · {card.author.role}
            </span>
          </div>

          {/* the headline — chalk white with the gold words gleaming */}
          <h2 className="nr-bb-title">
            {head} <span className="nr-bb-title-gold">{gold}</span>
          </h2>

          {/* the gallery — one dominant photograph, four supports below */}
          {illus ? (
            <div className="nr-bb-illus">
              <IllusFace category={card.category} front />
            </div>
          ) : (
            <div className="nr-bb-gal" aria-label="Story gallery">
              <div className="nr-bb-photo">
                {images.map((src, k) => (
                  <img
                    key={src + k}
                    src={src}
                    alt={k === active ? "The main photograph of the story" : ""}
                    className={cn("nr-photo-img", k === active ? "nr-photo-img-on" : "nr-photo-img-off")}
                    draggable={false}
                    loading="lazy"
                  />
                ))}
              </div>
              {images.length > 1 && (
                <div className="nr-bb-galbar">
                  <div className="nr-bb-thumbs">
                    {images.slice(1, 5).map((src, k) => (
                      <button
                        key={src + k}
                        type="button"
                        className={cn("nr-thumb nr-bb-thumb", k + 1 === active && "nr-thumb-on")}
                        aria-label={`Show photograph ${k + 2} of ${images.length}`}
                        onClick={(e) => { e.stopPropagation(); setActive(k + 1); }}
                      >
                        <img src={src} alt="" draggable={false} loading="lazy" />
                      </button>
                    ))}
                  </div>
                  <div className="nr-galnav">
                    <button type="button" className="nr-galbtn nr-bb-galbtn op-press" aria-label="Previous photograph" onClick={(e) => { e.stopPropagation(); step(-1); }}>
                      <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.8} />
                    </button>
                    <span className="nr-galcount">{active + 1} / {images.length}</span>
                    <button type="button" className="nr-galbtn nr-bb-galbtn op-press" aria-label="Next photograph" onClick={(e) => { e.stopPropagation(); step(1); }}>
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.8} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* the full story — chalk white on slate */}
          <div className="nr-bb-body">
            {card.body.split(/\n+/).filter((p) => p.trim().length > 0).map((p, k) => (
              <p key={k}>{p}</p>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ================================================================
   the loading room
   ================================================================ */
function RoomSkeleton() {
  return (
    <div className="absolute inset-0 m-auto w-[min(100%-28px,560px)]" aria-busy>
      <SkeletonBlock className="h-full w-full rounded-[26px]" />
    </div>
  );
}
