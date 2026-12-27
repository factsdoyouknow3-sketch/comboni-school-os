"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity, ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, Crown,
  FileSearch, Flag, GraduationCap, Images, Newspaper, Plus, ShieldCheck, Users,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { SafeImg } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import "./director-glass-home.css";

/* ============================================================
   DIRECTOR GLASS DECK v2 — the 2D liquid-glass home.
   Pure 2D web primitives only: inline SVG silhouette paths,
   SVG <defs> gradients + soft-edge filters, CSS gradients,
   box-shadow, CSS Grid. Organic blob cards — never boxified
   rectangles. Creamy porcelain light + obsidian dark. Real
   data (live news headline, real gallery photographs, current
   date + semester). Every card navigates where it always did.
   ============================================================ */

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

type GalleryData = {
  albums: { id: string; title: string; coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null }[];
};

/* the displayed director identity (explicitly configured) */
const DIRECTOR_NAME = "Aba Teshale";

/* keyboard-activation for div-based cards (real <button> nesting
   would be invalid inside See All / arrow furniture) */
function cardActivate(e: React.KeyboardEvent<HTMLDivElement>, go: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    go();
  }
}

/* ============================================================
   THE ORGANIC SILHOUETTE LIBRARY
   Each card's blob shape is an SVG <path> in a 400×180 viewBox
   (pills: 400×110). primary = the chromatic base blob;
   ribbon  = secondary flowing wave (opacity .22);
   rim     = tertiary light pool along bottom/right (opacity .14);
   wave    = the cyan liquid wave on Latest News (y ≥ 126).
   ============================================================ */
const SIL = {
  hero: {
    vb: "0 0 400 180", h: 180, stops: 4,
    primary: "M0,34 C72,6 142,46 216,24 C288,2 346,18 400,28 L400,152 C320,170 220,158 120,164 C55,168 20,156 0,148 Z",
    ribbon: "M0,104 C70,76 150,104 220,76 C280,52 340,66 400,42 L400,180 L0,180 Z",
    rim: "M170,180 C240,150 300,132 355,100 C375,86 390,80 400,76 L400,180 Z",
  },
  students: {
    vb: "0 0 400 180", h: 180, stops: 3,
    primary: "M10,48 C22,12 108,8 192,28 C276,48 345,14 388,42 C402,82 394,142 368,162 C295,176 145,174 34,162 C4,154 -2,84 10,48 Z",
    ribbon: "M0,96 C90,70 170,96 250,70 C310,50 360,60 400,40 L400,180 L0,180 Z",
    rim: "M150,180 C220,154 290,140 350,106 C370,92 385,88 400,84 L400,180 Z",
  },
  teachers: {
    vb: "0 0 400 180", h: 180, stops: 3,
    primary: "M12,42 C68,10 148,44 236,22 C312,4 378,16 392,54 C402,98 392,152 364,164 C250,176 118,172 30,160 C2,148 0,78 12,42 Z",
    ribbon: "M0,88 C80,62 160,90 240,64 C300,44 355,54 400,34 L400,180 L0,180 Z",
    rim: "M0,180 L0,96 C50,84 100,92 150,82 C100,124 50,156 0,180 Z",
  },
  add: {
    vb: "0 0 400 180", h: 180, stops: 3,
    primary: "M0,46 C36,14 92,8 146,28 C200,48 262,20 316,36 C352,46 380,40 400,32 L400,150 C330,168 240,160 150,164 C80,168 30,158 0,150 Z",
    ribbon: "M0,110 C80,86 160,110 240,86 C300,68 360,76 400,60 L400,180 L0,180 Z",
    rim: "M140,180 C210,154 280,142 340,108 C360,94 380,90 400,88 L400,180 Z",
  },
  results: {
    vb: "0 0 400 180", h: 180, stops: 3,
    primary: "M0,38 C52,24 112,40 200,18 C286,2 352,30 400,42 L400,150 C330,166 240,158 150,162 C80,166 30,158 0,148 Z",
    ribbon: "M0,116 C90,94 170,118 250,94 C310,76 360,84 400,70 L400,180 L0,180 Z",
    rim: "M120,180 C190,156 260,146 320,112 C345,98 370,94 400,92 L400,180 Z",
  },
  activity: {
    vb: "0 0 400 180", h: 180, stops: 3,
    primary: "M0,40 C70,28 140,52 210,36 C270,22 330,12 400,26 L400,150 C330,166 240,160 150,164 C80,168 30,158 0,148 Z",
    ribbon: "M0,112 C80,90 160,114 240,90 C300,72 360,80 400,64 L400,180 L0,180 Z",
    rim: "M100,180 C170,152 240,140 300,104 C330,90 365,86 400,84 L400,180 Z",
  },
  news: {
    vb: "0 0 400 180", h: 180, stops: 3,
    primary: "M0,26 C60,10 140,22 200,16 C260,10 330,20 400,26 L400,148 C340,164 260,160 180,162 C110,164 40,158 0,150 Z",
    ribbon: "M0,86 C90,66 170,88 250,64 C310,48 360,56 400,42 L400,180 L0,180 Z",
    rim: "M130,180 C200,156 270,146 330,112 C355,98 375,94 400,92 L400,180 Z",
    /* cyan liquid wave along the bottom — top edge stays at y ≥ 126
       so the headline text never collides with it */
    wave: "M0,138 C60,126 130,154 200,140 C270,126 330,150 400,138 L400,162 C330,176 240,172 150,174 C90,176 30,170 0,168 Z",
  },
  gallery: {
    vb: "0 0 400 180", h: 180, stops: 3,
    primary: "M0,30 C70,12 150,18 200,24 C260,30 330,14 400,28 L400,150 C330,166 240,160 150,164 C80,168 20,160 0,150 Z",
    ribbon: "M0,100 C80,78 160,102 240,78 C300,60 360,68 400,54 L400,180 L0,180 Z",
    rim: "M150,180 C220,154 290,142 345,108 C368,94 385,90 400,88 L400,180 Z",
  },
  audit: {
    vb: "0 0 400 110", h: 110, stops: 3,
    primary: "M0,22 C70,8 160,14 240,20 C310,26 360,14 400,22 L400,88 C340,104 250,98 160,102 C90,106 30,98 0,90 Z",
    ribbon: "M0,64 C90,48 170,66 250,50 C310,40 360,46 400,38 L400,110 L0,110 Z",
    rim: "M140,110 C210,90 280,82 340,60 C360,52 380,50 400,48 L400,110 Z",
  },
  yearend: {
    vb: "0 0 400 110", h: 110, stops: 3,
    primary: "M0,20 C80,6 170,12 250,18 C320,24 365,10 400,20 L400,90 C340,106 250,100 160,104 C90,108 30,100 0,92 Z",
    ribbon: "M0,60 C90,44 170,62 250,46 C310,36 360,42 400,34 L400,110 L0,110 Z",
    rim: "M120,110 C190,88 260,80 320,56 C345,48 372,46 400,44 L400,110 Z",
  },
} as const;

type Slot = keyof typeof SIL;

/* ============================================================
   <LiquidCardSvg /> — the anti-boxification instrument.
   Every card paints its organic silhouette as an inline SVG
   (preserveAspectRatio="none", pinned to inset-0) built from
   <defs> gradients + a soft-inner-edge filter, then layers
   the flowing ribbon, the rim pool and the diagonal sheen —
   all clipped to the blob so nothing escapes the shape.
   ============================================================ */
function LiquidCardSvg({ slot }: { slot: Slot }) {
  const s = SIL[slot];
  const id = (n: string) => `dg-${n}-${slot}`;
  const stops = s.stops === 4 ? [0, 0.34, 0.68, 1] : [0, 0.48, 1];
  return (
    <svg className="dg-svg" viewBox={s.vb} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        {/* theme-aware chromatic base (stops read CSS custom properties) */}
        <linearGradient id={id("base")} x1="0" y1="0" x2="0.9" y2="1">
          {stops.map((off, i) => (
            <stop key={i} offset={off} style={{ stopColor: `var(--dg-${slot}-${i + 1})` }} />
          ))}
        </linearGradient>
        {/* specular sheen — top-left diagonal highlight */}
        <linearGradient id={id("sheen")} x1="0" y1="0" x2="0.72" y2="0.72">
          <stop offset="0" stopColor="rgba(255,255,255,0.42)" />
          <stop offset="0.45" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="0.72" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        {/* the blob clip — decorations never escape the silhouette */}
        <clipPath id={id("clip")}>
          <path d={s.primary} />
        </clipPath>
        {/* soft-inner-edge: feGaussianBlur + feComposite — a crisp 2D rim
           highlight with no heavy GPU blur */}
        <filter id={id("edge")} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="dgB" />
          <feComposite in="SourceGraphic" in2="dgB" operator="in" />
        </filter>
      </defs>
      {/* 1 — primary silhouette, chromatic gradient base */}
      <path d={s.primary} fill={`url(#${id("base")})`} />
      <g clipPath={`url(#${id("clip")})`}>
        {/* 2 — secondary flowing ribbon */}
        <path d={s.ribbon} fill="#FFFFFF" opacity="0.22" />
        {/* cyan liquid wave (Latest News only) */}
        {s.wave ? <path d={s.wave} fill="#62D9D0" opacity="0.34" /> : null}
        {/* 3 — tertiary rim light pool (bottom/right) */}
        <path d={s.rim} fill="#FFFFFF" opacity="0.14" />
        {/* specular sheen across the blob */}
        <rect x="0" y="0" width="400" height={s.h} fill={`url(#${id("sheen")})`} />
        {/* the soft inner edge rim */}
        <path d={s.primary} fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.6" filter={`url(#${id("edge")})`} />
      </g>
    </svg>
  );
}

export function DirectorHome(_props: { user: SessionUser }) {
  const nav = useNav();
  const { termLabel } = useSchoolYear();
  const news = useQuery<NewsData>({
    queryKey: ["cd-news"],
    queryFn: () => api<NewsData>("/api/news"),
    staleTime: 60_000,
  });
  const gallery = useQuery<GalleryData>({
    queryKey: ["dg-gallery"],
    queryFn: () => api<GalleryData>("/api/gallery"),
    staleTime: 60_000,
  });

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const sem = /2/.test(termLabel.trim().split(/\s+/).pop() ?? "") ? "S2" : "S1";
  const headline = news.data?.articles?.[0] ?? null;

  /* two REAL photographs from the newest featured album */
  const album = gallery.data?.albums?.find((a) => a.photos?.length >= 2) ?? gallery.data?.albums?.[0] ?? null;
  const photos: string[] = album ? [album.photos[0] ?? album.coverPhoto, album.photos[1] ?? album.coverPhoto].filter(Boolean).slice(0, 2) : [];

  const go = (m: Module) => () => nav.navigate(m);

  return (
    <div className="dg-canvas" role="region" aria-label="Director dashboard">
      {/* subtle ambient color pools behind each card zone */}
      <span className="dg-aura dg-aura--hero" aria-hidden />
      <span className="dg-aura dg-aura--students" aria-hidden />
      <span className="dg-aura dg-aura--teachers" aria-hidden />
      <span className="dg-aura dg-aura--add" aria-hidden />
      <span className="dg-aura dg-aura--results" aria-hidden />
      <span className="dg-aura dg-aura--activity" aria-hidden />
      <span className="dg-aura dg-aura--news" aria-hidden />
      <span className="dg-aura dg-aura--gallery" aria-hidden />
      <span className="dg-aura dg-aura--audit" aria-hidden />
      <span className="dg-aura dg-aura--yearend" aria-hidden />

      {/* ============ ROW 1 — the Director profile hero ============ */}
      <div className="dg-row dg-row--1">
        <section className="dg-card dg-card--static dg-card--hero" aria-label={`Director profile — ${DIRECTOR_NAME}`}>
          <LiquidCardSvg slot="hero" />
          {/* 2D refractive orbs (micro light droplets) */}
          <span className="dg-orb" style={{ top: "14%", right: "24%", width: 12, height: 12 }} aria-hidden />
          <span className="dg-orb" style={{ top: "30%", right: "13%", width: 9, height: 9 }} aria-hidden />

          <div className="dg-content" style={{ padding: "clamp(10px, 2.6vh, 16px) clamp(13px, 4vw, 18px)" }}>
            <div className="flex items-start justify-between gap-3 min-h-0 flex-1">
              <div className="min-w-0" style={{ display: "flex", flexDirection: "column", gap: "clamp(4px, 1vh, 7px)" }}>
                <span className="dg-crown" aria-hidden>
                  <Crown style={{ width: "62%", height: "62%" }} strokeWidth={2.2} />
                </span>
                <h1 className="dg-name">{DIRECTOR_NAME}</h1>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "clamp(5px, 1.4vw, 7px)" }}>
                  <span className="dg-meta">
                    <CalendarDays style={{ width: "clamp(11px, 3vw, 13px)", height: "clamp(11px, 3vw, 13px)" }} strokeWidth={2.2} aria-hidden />
                    <span>{dateStr}</span>
                  </span>
                  <span aria-hidden style={{ width: 3, height: 3, borderRadius: 99, background: "#39445A", opacity: 0.55, flexShrink: 0 }} />
                  <span className="dg-sem">{sem}</span>
                </span>
              </div>
              {/* the luminous ShieldCheck medallion */}
              <span className="dg-medal" aria-hidden>
                <ShieldCheck style={{ width: "46%", height: "46%" }} strokeWidth={2.1} />
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ============ ROW 2 — Students · Teachers ============ */}
      <div className="dg-row dg-row--2">
        <div
          className="dg-card dg-card--students"
          role="button"
          tabIndex={0}
          aria-label="Students — open the student body"
          onClick={go("admin-students")}
          onKeyDown={(e) => cardActivate(e, go("admin-students"))}
        >
          <LiquidCardSvg slot="students" />
          <span className="dg-orb" style={{ top: "14%", right: "16%", width: 10, height: 10 }} aria-hidden />
          <div className="dg-content" style={{ padding: "clamp(8px, 2vh, 13px) clamp(10px, 3vw, 14px)" }}>
            <span className="dg-badge" aria-hidden>
              <Users style={{ width: "52%", height: "52%" }} strokeWidth={2.2} />
            </span>
            <div className="mt-auto flex items-end justify-between gap-2 min-h-0">
              <span className="dg-label">Students</span>
              <span className="dg-arrow dg-arrow-w" aria-hidden>
                <ArrowRight style={{ width: "56%", height: "56%" }} strokeWidth={2.4} />
              </span>
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--teachers"
          role="button"
          tabIndex={0}
          aria-label="Teachers — open the faculty"
          onClick={go("admin-teachers")}
          onKeyDown={(e) => cardActivate(e, go("admin-teachers"))}
        >
          <LiquidCardSvg slot="teachers" />
          <span className="dg-orb" style={{ top: "16%", left: "18%", width: 10, height: 10 }} aria-hidden />
          <div className="dg-content" style={{ padding: "clamp(8px, 2vh, 13px) clamp(10px, 3vw, 14px)" }}>
            <span className="dg-badge" aria-hidden>
              <GraduationCap style={{ width: "54%", height: "54%" }} strokeWidth={2.2} />
            </span>
            <div className="mt-auto flex items-end justify-between gap-2 min-h-0">
              <span className="dg-label">Teachers</span>
              <span className="dg-arrow dg-arrow-w" aria-hidden>
                <ArrowRight style={{ width: "56%", height: "56%" }} strokeWidth={2.4} />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============ ROW 3 — Add · Results · School Activity ============ */}
      <div className="dg-row dg-row--3">
        <div
          className="dg-card dg-card--add"
          role="button"
          tabIndex={0}
          aria-label="Add — open admissions"
          onClick={go("admin-intake")}
          onKeyDown={(e) => cardActivate(e, go("admin-intake"))}
        >
          <LiquidCardSvg slot="add" />
          <div className="dg-content" style={{ padding: "clamp(8px, 2.1vh, 13px) clamp(7px, 2vw, 10px)", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dg-badge dg-badge--sm" aria-hidden>
              <Plus style={{ width: "52%", height: "52%" }} strokeWidth={2.4} />
            </span>
            <div className="flex items-center justify-between gap-1 w-full min-h-0">
              <span className="dg-label">Add</span>
              <span className="dg-arrow dg-arrow-w dg-arrow--mini" aria-hidden>
                <ArrowRight style={{ width: "54%", height: "54%" }} strokeWidth={2.6} />
              </span>
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--results"
          role="button"
          tabIndex={0}
          aria-label="Results — open the marks board"
          onClick={go("admin-results")}
          onKeyDown={(e) => cardActivate(e, go("admin-results"))}
        >
          <LiquidCardSvg slot="results" />
          <div className="dg-content" style={{ padding: "clamp(8px, 2.1vh, 13px) clamp(7px, 2vw, 10px)", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dg-badge dg-badge--sm" aria-hidden>
              <ChartNoAxesColumnIncreasing style={{ width: "54%", height: "54%" }} strokeWidth={2.2} />
            </span>
            <div className="flex items-center justify-between gap-1 w-full min-h-0">
              <span className="dg-label">Results</span>
              <span className="dg-arrow dg-arrow-w dg-arrow--mini" aria-hidden>
                <ArrowRight style={{ width: "54%", height: "54%" }} strokeWidth={2.6} />
              </span>
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--activity"
          role="button"
          tabIndex={0}
          aria-label="School Activity — open the live school analytics"
          onClick={go("admin-analytics")}
          onKeyDown={(e) => cardActivate(e, go("admin-analytics"))}
        >
          <LiquidCardSvg slot="activity" />
          <div className="dg-content" style={{ padding: "clamp(8px, 2.1vh, 13px) clamp(7px, 2vw, 10px)", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dg-badge dg-badge--sm" aria-hidden>
              <Activity style={{ width: "52%", height: "52%" }} strokeWidth={2.2} />
            </span>
            <div className="flex items-center justify-between gap-1 w-full min-h-0">
              <span className="dg-label" style={{ fontSize: "clamp(10.5px, 2.9vw, 12.5px)" }}>School Activity</span>
              <span className="dg-arrow dg-arrow-w dg-arrow--mini" aria-hidden>
                <ArrowRight style={{ width: "54%", height: "54%" }} strokeWidth={2.6} />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============ ROW 4 — Latest News · Gallery ============ */}
      <div className="dg-row dg-row--4">
        <div
          className="dg-card dg-card--news"
          role="button"
          tabIndex={0}
          aria-label={headline ? `Latest story: ${headline.title} — write a new story` : "News — write a story"}
          onClick={go("news-compose")}
          onKeyDown={(e) => cardActivate(e, go("news-compose"))}
        >
          <LiquidCardSvg slot="news" />
          <span className="dg-orb" style={{ top: "13%", right: "28%", width: 9, height: 9 }} aria-hidden />

          <div className="dg-content" style={{ padding: "clamp(8px, 2.1vh, 13px) clamp(11px, 3.2vw, 15px)" }}>
            {/* top bar — icon + heading + live dot | See All pill */}
            <div className="flex items-center justify-between gap-1 min-h-0">
              <div className="flex min-w-0 flex-1 items-center gap-[3px]">
                <Newspaper style={{ width: 14, height: 14, flexShrink: 0 }} strokeWidth={2.2} aria-hidden />
                <span className="dg-label truncate" style={{ fontSize: "clamp(9.5px, 2.65vw, 12.5px)" }}>Latest News</span>
                <span className="dg-dot-live" aria-hidden />
              </div>
              <button
                type="button"
                className="dg-seeall"
                aria-label="See all news"
                onClick={(e) => { e.stopPropagation(); nav.navigate("feed"); }}
              >
                See All
                <ArrowRight style={{ width: 10, height: 10 }} strokeWidth={2.6} aria-hidden />
              </button>
            </div>

            {/* the real latest announcement title (never a trophy in here) */}
            <div className="flex-1 min-h-0 flex items-center" style={{ paddingTop: "clamp(5px, 1.4vh, 9px)", paddingBottom: "clamp(4px, 1.1vh, 7px)" }}>
              {news.isLoading ? (
                <span className="dg-skel" style={{ width: "86%", height: "13px", borderRadius: 7 }} aria-hidden />
              ) : (
                <p className="dg-headline">{headline ? headline.title : "A quiet week at Comboni"}</p>
              )}
            </div>

            {/* bottom rail — pagination dots only */}
            <div className="flex items-center justify-between gap-2 min-h-0">
              <span className="dg-dots" aria-hidden>
                <span className="dg-dot dg-dot--on" />
                <span className="dg-dot" />
                <span className="dg-dot" />
              </span>
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--gallery"
          role="button"
          tabIndex={0}
          aria-label="Gallery — open the photo gallery"
          onClick={go("gallery")}
          onKeyDown={(e) => cardActivate(e, go("gallery"))}
        >
          <LiquidCardSvg slot="gallery" />
          <span className="dg-orb" style={{ top: "10%", right: "12%", width: 9, height: 9 }} aria-hidden />

          <div className="dg-content" style={{ padding: "clamp(8px, 2.1vh, 13px) clamp(10px, 2.9vw, 13px)" }}>
            {/* top bar — icon + label | circular arrow */}
            <div className="flex items-center justify-between gap-1 min-h-0">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <span className="dg-badge dg-badge--sm" aria-hidden>
                  <Images style={{ width: "50%", height: "50%" }} strokeWidth={2.2} />
                </span>
                <span className="dg-label truncate" style={{ fontSize: "clamp(10.5px, 2.9vw, 13px)" }}>Gallery</span>
              </div>
              <span className="dg-arrow dg-arrow-w" aria-hidden>
                <ArrowRight style={{ width: "56%", height: "56%" }} strokeWidth={2.4} />
              </span>
            </div>

            {/* two real gallery photographs, side-by-side, glass-framed */}
            <div className="dg-photos">
              {gallery.isLoading || photos.length < 2 ? (
                <>
                  <span className="dg-skel" style={{ borderRadius: 12 }} aria-hidden />
                  <span className="dg-skel" style={{ borderRadius: 12 }} aria-hidden />
                </>
              ) : (
                photos.map((src, i) => (
                  <span className="dg-photo" key={`${src}-${i}`}>
                    <SafeImg src={src} alt={album?.title ?? "School life"} draggable={false} />
                  </span>
                ))
              )}
            </div>

            {/* pagination dots */}
            <div className="flex items-center justify-center" style={{ marginTop: "clamp(4px, 1.1vh, 7px)" }} aria-hidden>
              <span className="dg-dots">
                <span className="dg-dot dg-dot--on" />
                <span className="dg-dot" />
                <span className="dg-dot" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============ ROW 5 — Audit · Year End ============ */}
      <div className="dg-row dg-row--5">
        <div
          className="dg-card dg-card--audit"
          role="button"
          tabIndex={0}
          aria-label="Audit — every write, recorded"
          onClick={go("admin-audit")}
          onKeyDown={(e) => cardActivate(e, go("admin-audit"))}
        >
          <LiquidCardSvg slot="audit" />
          <div className="dg-content" style={{ flexDirection: "row", alignItems: "center", gap: "clamp(6px, 1.8vw, 9px)", padding: "clamp(6px, 1.6vh, 9px) clamp(9px, 2.6vw, 12px)" }}>
            <span className="dg-badge dg-badge--sm" aria-hidden>
              <FileSearch style={{ width: "50%", height: "50%" }} strokeWidth={2.2} />
            </span>
            <span className="dg-label min-w-0 truncate">Audit</span>
            <span className="dg-arrow dg-arrow-w ml-auto" aria-hidden>
              <ArrowRight style={{ width: "56%", height: "56%" }} strokeWidth={2.4} />
            </span>
          </div>
        </div>

        <div
          className="dg-card dg-card--yearend"
          role="button"
          tabIndex={0}
          aria-label="Year End — promote the school"
          onClick={go("admin-promotion")}
          onKeyDown={(e) => cardActivate(e, go("admin-promotion"))}
        >
          <LiquidCardSvg slot="yearend" />
          <div className="dg-content" style={{ flexDirection: "row", alignItems: "center", gap: "clamp(6px, 1.8vw, 9px)", padding: "clamp(6px, 1.6vh, 9px) clamp(9px, 2.6vw, 12px)" }}>
            <span className="dg-badge dg-badge--sm" aria-hidden>
              <Flag style={{ width: "50%", height: "50%" }} strokeWidth={2.2} />
            </span>
            <span className="dg-label min-w-0 truncate">Year End</span>
            <span className="dg-arrow dg-arrow-w ml-auto" aria-hidden>
              <ArrowRight style={{ width: "56%", height: "56%" }} strokeWidth={2.4} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
