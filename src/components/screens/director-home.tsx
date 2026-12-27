"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays } from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { SafeImg } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import "./director-glass-home.css";

/* ============================================================
   COMBONI OS — DIRECTOR JEWEL-GLASS DECK v9
   ============================================================
   A flagship glossy jewel-glass + champagne-rim system with
   exact Light/Dark parity. Every tile is a cut jewel in a
   champagne frame with a 3D glass sphere icon well, specular
   band, sparkle glints, pointer-tracked glow and a one-shot
   sheen sweep. Real data everywhere: live active-student
   count, latest news headline, real gallery photographs,
   current date + school year. Every card navigates exactly
   where it always did. The jewel topbar + dock chrome lives
   in director-chrome.tsx (mounted by the shell for the
   Director home).
   ============================================================ */

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

type GalleryData = {
  albums: { id: string; title: string; coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null }[];
};

type DashData = {
  stats: { totalStudents: number; totalTeachers: number };
};

/* keyboard-activation for div-based cards (real <button> nesting
   would be invalid inside the See All furniture) */
function cardActivate(e: React.KeyboardEvent<HTMLDivElement>, go: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    go();
  }
}

/* stagger delay helper — 35ms step per card */
function d(i: number): React.CSSProperties {
  return { "--dj-d": `${0.04 + i * 0.035}s` } as React.CSSProperties;
}

/* pointer-tracked glow — writes --mx/--my (pure style, no reflow) */
function trackGlow(e: React.PointerEvent<HTMLDivElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/* ============================================================
   THE GLYPH LIBRARY — solid, dimensional, one family.
   Every glyph is solid white with soft drop shading and sits
   inside its 3D glass sphere well.
   ============================================================ */

/* the faceted jewel avatar orb — crystal-cut circle with
   iridescent violet-periwinkle-champagne facets (Light) or
   glowing amethyst-indigo facets (Dark), plus the crisp white
   monogram */
function JewelOrb({ initials }: { initials: string }) {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="dj-av-core" cx="0.36" cy="0.24" r="1">
          <stop offset="0" stopColor="var(--dj-av-1)" />
          <stop offset="0.5" stopColor="var(--dj-av-2)" />
          <stop offset="1" stopColor="var(--dj-av-4)" />
        </radialGradient>
        <linearGradient id="dj-av-facet" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="dj-av-ring" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#FFEFC2" />
          <stop offset="0.5" stopColor="#D9B45F" />
          <stop offset="1" stopColor="#8F6FAE" />
        </linearGradient>
      </defs>
      {/* the crystal body */}
      <circle cx="28" cy="28" r="27" fill="url(#dj-av-core)" />
      {/* the cut facets — a lattice of triangular planes */}
      <g>
        <path d="M28 1 L40 10 L28 18 Z" fill="url(#dj-av-facet)" opacity="0.6" />
        <path d="M40 10 L54 22 L40 26 Z" fill="url(#dj-av-facet)" opacity="0.34" />
        <path d="M16 8 L28 1 L28 18 Z" fill="url(#dj-av-facet)" opacity="0.4" />
        <path d="M2 18 L16 8 L14 22 Z" fill="var(--dj-av-3)" opacity="0.5" />
        <path d="M54 22 L54 34 L40 26 Z" fill="var(--dj-av-3)" opacity="0.42" />
        <path d="M4 48 L2 34 L14 40 Z" fill="url(#dj-av-facet)" opacity="0.24" />
        <path d="M40 44 L54 34 L54 44 Z" fill="url(#dj-av-facet)" opacity="0.18" />
        <path d="M18 46 L28 38 L38 46 L28 55 Z" fill="var(--dj-av-3)" opacity="0.45" />
      </g>
      {/* the champagne glint on the upper dome */}
      <path d="M15 12 Q 22 4, 34 7 Q 26 12, 24 19 Z" fill="var(--dj-av-glint)" opacity="0.5" />
      {/* the fine champagne identity ring */}
      <circle cx="28" cy="28" r="23.4" fill="none" stroke="url(#dj-av-ring)" strokeWidth="1.4" opacity="0.95" />
      <circle cx="28" cy="28" r="27" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="0.9" />
      {/* the monogram — the director's mark */}
      <text x="28" y="34.2" textAnchor="middle" fontSize="16.5" fontWeight="900" fill="#FFFFFF" letterSpacing="0.8" style={{ fontFamily: "inherit", paintOrder: "stroke", stroke: "rgba(46,20,110,0.35)", strokeWidth: 2.4 }}>
        {initials}
      </text>
    </svg>
  );
}

/* the verification check — solid white stroke for the pill */
function CheckGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M3.1,8.6 L6.6,12.1 L12.9,4.6" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* the two-person group (Students) — solid white */
function UsersGlyph() {
  return (
    <svg viewBox="0 0 52 40" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="djg-users" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.7" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#DCE6F8" />
        </linearGradient>
      </defs>
      <circle cx="39" cy="9.4" r="6.4" fill="#E2E9F6" />
      <path d="M28,33 C28,25.6 32.2,21.4 39,21.4 C45.8,21.4 50,25.6 50,33 Z" fill="#E2E9F6" />
      <circle cx="18" cy="11" r="8.6" fill="url(#djg-users)" />
      <path d="M2,39 C2,29.6 8.6,23.6 18,23.6 C27.4,23.6 34,29.6 34,39 Z" fill="url(#djg-users)" />
    </svg>
  );
}

/* the necktie (Teachers) — knot + flared blade */
function TieGlyph() {
  return (
    <svg viewBox="0 0 32 44" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="djg-tie" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.72" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E9DFF9" />
        </linearGradient>
      </defs>
      <path d="M16,2 L21.5,8.5 L16,15 L10.5,8.5 Z" fill="url(#djg-tie)" />
      <path d="M9,17 L23,17 C26,24.5 25.4,33 22.6,38.8 C21.2,41.6 18.9,43.6 16,44.8 C13.1,43.6 10.8,41.6 9.4,38.8 C6.6,33 6,24.5 9,17 Z" fill="url(#djg-tie)" />
    </svg>
  );
}

/* the chunky plus (Add) */
function PlusGlyph() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <path d="M22,7 C25.1,7 27.7,9.6 27.7,12.7 L27.7,16.3 L31.3,16.3 C34.4,16.3 37,18.9 37,22 C37,25.1 34.4,27.7 31.3,27.7 L27.7,27.7 L27.7,31.3 C27.7,34.4 25.1,37 22,37 C18.9,37 16.3,34.4 16.3,31.3 L16.3,27.7 L12.7,27.7 C9.6,27.7 7,25.1 7,22 C7,18.9 9.6,16.3 12.7,16.3 L16.3,16.3 L16.3,12.7 C16.3,9.6 18.9,7 22,7 Z" fill="#FFFFFF" />
    </svg>
  );
}

/* the ascending three bars (Results) */
function BarsGlyph() {
  return (
    <svg viewBox="0 0 50 44" aria-hidden="true" focusable="false">
      <rect x="4" y="28" width="10.6" height="16" rx="5.3" fill="#FFFFFF" />
      <rect x="19.7" y="18" width="10.6" height="26" rx="5.3" fill="#FFFFFF" />
      <rect x="35.4" y="6" width="10.6" height="38" rx="5.3" fill="#FFFFFF" />
    </svg>
  );
}

/* the activity waveform (School Activity) */
function PulseGlyph() {
  return (
    <svg viewBox="0 0 60 38" aria-hidden="true" focusable="false">
      <path d="M3,21 L14,21 L20,8 L28,33 L34,15 L39,21 L57,21" fill="none" stroke="#FFFFFF" strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* the front page (Latest News) */
function NewsGlyph() {
  return (
    <svg viewBox="0 0 38 42" aria-hidden="true" focusable="false">
      <path d="M7,2 L27,2 L36,11 L36,38 C36,40.2 34.2,42 32,42 L7,42 C4.8,42 3,40.2 3,38 L3,6 C3,3.8 4.8,2 7,2 Z" fill="#FFFFFF" />
      <path d="M27,2 L27,11 L36,11 Z" fill="#E4DAF6" />
      <rect x="8.5" y="17" width="14" height="4" rx="2" style={{ fill: "var(--t-base, #4C3FB0)" }} opacity="0.55" />
      <rect x="8.5" y="25" width="20" height="3" rx="1.5" style={{ fill: "var(--t-base, #4C3FB0)" }} opacity="0.34" />
      <rect x="8.5" y="31" width="14" height="3" rx="1.5" style={{ fill: "var(--t-base, #4C3FB0)" }} opacity="0.34" />
    </svg>
  );
}

/* the photo stack (Gallery) */
function GalleryGlyph() {
  return (
    <svg viewBox="0 0 42 42" aria-hidden="true" focusable="false">
      <rect x="11" y="2" width="29" height="23" rx="5" fill="#FFFFFF" opacity="0.55" />
      <rect x="2" y="13" width="29" height="27" rx="6" fill="#FFFFFF" />
      <circle cx="11.5" cy="22" r="3.4" style={{ fill: "var(--t-base, #93512C)" }} opacity="0.58" />
      <path d="M6,37 L14.5,27.5 L20,33.5 L25,28.5 L33,37 Z" style={{ fill: "var(--t-base, #93512C)" }} opacity="0.44" />
    </svg>
  );
}

/* the document + magnifier (Audit) */
function FileSearchGlyph() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true" focusable="false">
      <path d="M8,3 L27,3 L36,12.2 L36,33 L8,33 Z" fill="#FFFFFF" />
      <path d="M27,3 L27,12.2 L36,12.2 Z" fill="#E2EFEA" />
      <rect x="13" y="16" width="16" height="3" rx="1.5" style={{ fill: "var(--t-base, #0E7490)" }} opacity="0.46" />
      <rect x="13" y="22" width="10" height="3" rx="1.5" style={{ fill: "var(--t-base, #0E7490)" }} opacity="0.28" />
      <circle cx="29.5" cy="30.5" r="10" fill="#FFFFFF" />
      <circle cx="29.5" cy="30.5" r="10" fill="none" stroke="#E2EFEA" strokeWidth="0.8" />
      <path d="M37,38 L43,44" stroke="#FFFFFF" strokeWidth="5.2" strokeLinecap="round" />
    </svg>
  );
}

/* the checkered flag (Year End) */
function FlagGlyph() {
  return (
    <svg viewBox="0 0 40 44" aria-hidden="true" focusable="false">
      <rect x="5.2" y="3" width="3.8" height="38" rx="1.9" fill="#FFFFFF" />
      <rect x="9.6" y="4.5" width="26" height="19" rx="3.2" fill="#FFFFFF" />
      <g style={{ fill: "var(--t-base, #6D28D9)" }}>
        <rect x="9.6" y="4.5" width="8.6" height="9.5" />
        <rect x="26.9" y="4.5" width="8.7" height="9.5" />
        <rect x="18.2" y="14" width="8.7" height="9.5" />
      </g>
      <rect x="9.6" y="4.5" width="26" height="19" rx="3.2" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.9" />
    </svg>
  );
}

/* the golden trophy (Latest News foot) */
function TrophyGlyph() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="djg-trophy" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="0.55" stopColor="#F5B520" />
          <stop offset="1" stopColor="#DE8E12" />
        </linearGradient>
      </defs>
      <path d="M6,7 L6,16 C6,21.4 9.8,24.8 14.6,24.4 L13,20.6 C10.4,20 9,18 9,15 L9,10 C7.5,10.4 6.6,9 6,7 Z" fill="#DE8E12" />
      <path d="M38,7 L38,16 C38,21.4 34.2,24.8 29.4,24.4 L31,20.6 C33.6,20 35,18 35,15 L35,10 C36.5,10.4 37.4,9 38,7 Z" fill="#DE8E12" />
      <path d="M12.5,5 L31.5,5 L30.6,20.5 C30.2,26.2 26.6,29.6 22,29.6 C17.4,29.6 13.8,26.2 13.4,20.5 Z" fill="url(#djg-trophy)" />
      <rect x="19.8" y="29.5" width="4.4" height="5" rx="1.4" fill="#E8A012" />
      <rect x="14" y="34.4" width="16" height="4.8" rx="2.4" fill="url(#djg-trophy)" />
      <path d="M15,7.5 L21,7.5 L20.2,18.5 C19.9,21 18.7,22.6 17,23.2 C15.3,21 14.4,16.5 15,7.5 Z" fill="#FFFFFF" opacity="0.34" />
    </svg>
  );
}

/* pagination dots — one coordinated set */
function Dots() {
  return (
    <span className="dj-dots" aria-hidden>
      <i className="dj-dot dj-dot--on" />
      <i className="dj-dot" />
      <i className="dj-dot" />
    </span>
  );
}

/* a jewel tile — shared anatomy: rim, gradient face, specular
   band, glints, glow, sheen; children fill the inner layout */
function Tile({
  tone, label, delay, go, aria, children, className = "",
}: {
  tone: string; label: string; delay: React.CSSProperties; go: () => void; aria: string; children?: React.ReactNode; className?: string;
}) {
  return (
    <div
      className={`dj-tile dj-rise ${tone} ${className}`}
      role="button"
      tabIndex={0}
      aria-label={aria}
      style={delay}
      onPointerMove={trackGlow}
      onClick={go}
      onKeyDown={(e) => cardActivate(e, go)}
    >
      <span className="dj-glow" aria-hidden />
      <span className="dj-sheen" aria-hidden />
      <span className="dj-spark dj-spark--a" aria-hidden />
      <span className="dj-spark dj-spark--b" aria-hidden />
      <span className="dj-spark dj-spark--c" aria-hidden />
      {children}
    </div>
  );
}

/* ============================================================
   THE JEWEL DECK
   ============================================================ */
export function DirectorHome({ user }: { user: SessionUser }) {
  const nav = useNav();
  const { yearId, termLabel } = useSchoolYear();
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
  const dash = useQuery<DashData>({
    queryKey: ["dj-dash"],
    queryFn: () => api<DashData>("/api/admin/dashboard"),
    staleTime: 60_000,
  });

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const headline = news.data?.articles?.[0] ?? null;
  const activeStudents = dash.data?.stats?.totalStudents ?? null;

  /* two REAL photographs from the newest featured album */
  const album = gallery.data?.albums?.find((a) => a.photos?.length >= 2) ?? gallery.data?.albums?.[0] ?? null;
  const photos: string[] = album ? [album.photos[0] ?? album.coverPhoto, album.photos[1] ?? album.coverPhoto].filter(Boolean).slice(0, 2) : [];

  const go = (m: Module) => () => nav.navigate(m);

  /* the displayed director identity */
  const directorName =
    (user.displayName ?? "").replace(/^(?:Mr\.|Ms\.|Mrs\.|Dr\.)\s+/i, "").trim() || "Aba Teshale";
  const initials =
    directorName.split(/\s+/).filter(Boolean).slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "").join("") || "AT";

  return (
    <div className="dj-canvas" role="region" aria-label="Director dashboard">
      {/* ============ THE HERO — Executive Glass Pass ============ */}
      <section className="dj-hero dj-rise" aria-label="Director welcome" style={d(0)}>
        <span className="dj-avatar" aria-hidden>
          <JewelOrb initials={initials} />
        </span>
        <div className="dj-hero-text">
          <h1 className="dj-hero-name">
            <span className="dj-hero-hi">Welcome,</span> {directorName}
          </h1>
          <span className="dj-hero-meta" suppressHydrationWarning>
            <CalendarDays strokeWidth={2.2} aria-hidden />
            <span suppressHydrationWarning>{dateStr}</span>
            <span aria-hidden className="dj-hero-dot">·</span>
            <span suppressHydrationWarning>{yearId} · {termLabel}</span>
          </span>
        </div>
        <span className="dj-ok" title="Verified director account">
          <CheckGlyph />
          Verified
        </span>
      </section>

      {/* ============ ROW 1 — Students · Teachers (large jewels) ============ */}
      <div className="dj-row">
        <Tile tone="dj-t--students" label="Students" aria="Students — open the student body" delay={d(1)} go={go("admin-students")}>
          <div className="dj-inner dj-inner--pair">
            <span className="dj-well" aria-hidden>
              <UsersGlyph />
            </span>
            <div className="dj-subrow flex w-full items-end justify-between gap-2 min-w-0">
              <span className="dj-label dj-label--pair">Students</span>
              {activeStudents != null && (
                <span className="dj-subp">
                  <i aria-hidden />
                  {activeStudents.toLocaleString()} Active
                </span>
              )}
            </div>
          </div>
        </Tile>

        <Tile tone="dj-t--teachers" label="Teachers" aria="Teachers — open the faculty" delay={d(2)} go={go("admin-teachers")}>
          <div className="dj-inner dj-inner--pair">
            <span className="dj-well" aria-hidden>
              <TieGlyph />
            </span>
            <span className="dj-label dj-label--pair">Teachers</span>
          </div>
        </Tile>
      </div>

      {/* ============ ROW 2 — Add · Results · School Activity ============ */}
      <div className="dj-row">
        <Tile tone="dj-t--add" label="Add" aria="Add — open admissions" delay={d(3)} go={go("admin-intake")}>
          <div className="dj-inner">
            <span className="dj-well dj-well--sm" aria-hidden>
              <PlusGlyph />
            </span>
            <div className="dj-subrow flex w-full items-end justify-between gap-1.5 min-w-0">
              <span className="dj-label dj-label--trio">Add</span>
              <span className="dj-subp">Quick Entry</span>
            </div>
          </div>
        </Tile>

        <Tile tone="dj-t--results" label="Results" aria="Results — open the marks board" delay={d(4)} go={go("admin-results")}>
          <div className="dj-inner">
            <span className="dj-well dj-well--sm" aria-hidden>
              <BarsGlyph />
            </span>
            <span className="dj-label dj-label--trio">Results</span>
          </div>
        </Tile>

        <Tile tone="dj-t--activity" label="School Activity" aria="School Activity — open the live school analytics" delay={d(5)} go={go("admin-analytics")}>
          <div className="dj-inner">
            <span className="dj-well dj-well--sm" aria-hidden>
              <PulseGlyph />
            </span>
            <span className="dj-label dj-label--trio dj-label--two">School Activity</span>
          </div>
        </Tile>
      </div>

      {/* ============ ROW 3 — Latest News · Gallery (editorial) ============ */}
      <div className="dj-row">
        <Tile tone="dj-t--news" label="Latest News" aria={headline ? `Latest story: ${headline.title} — write a new story` : "News — write a story"} delay={d(6)} go={go("news-compose")}>
          <div className="dj-inner dj-inner--info">
            {/* top bar — frosted icon badge + unread bead + title | See All pill (never truncates) */}
            <div className="dj-info-top">
              <div className="dj-info-heading">
                <span className="dj-ibadge" aria-hidden>
                  <NewsGlyph />
                </span>
                <span className="dj-label dj-label--info">Latest News</span>
                <span className="dj-unread" aria-hidden />
              </div>
              <button
                type="button"
                className="dj-seeall"
                aria-label="See all news"
                onClick={(e) => { e.stopPropagation(); nav.navigate("feed"); }}
              >
                See All
                <ArrowRight strokeWidth={2.6} aria-hidden />
              </button>
            </div>

            {/* the real latest announcement title */}
            <div>
              {news.isLoading ? (
                <span className="dj-skel dj-skel--line" aria-hidden />
              ) : (
                <p className="dj-headline">{headline ? headline.title : "A quiet week at Comboni"}</p>
              )}
            </div>

            {/* bottom rail — the embossed trophy + carousel dots */}
            <div className="dj-news-foot">
              <span className="dj-trophy" aria-hidden>
                <TrophyGlyph />
              </span>
              <Dots />
            </div>
          </div>
        </Tile>

        <Tile tone="dj-t--gallery" label="Gallery" aria="Gallery — open the photo gallery" delay={d(7)} go={go("gallery")}>
          <div className="dj-inner dj-inner--info">
            {/* top bar — frosted icon badge + title */}
            <div className="dj-info-top">
              <div className="dj-info-heading">
                <span className="dj-ibadge" aria-hidden>
                  <GalleryGlyph />
                </span>
                <span className="dj-label dj-label--info">Gallery</span>
              </div>
            </div>

            {/* two real gallery photographs in recessed frames */}
            <div className="dj-photos">
              {gallery.isLoading || photos.length < 2 ? (
                <>
                  <span className="dj-skel dj-skel--photo" aria-hidden />
                  <span className="dj-skel dj-skel--photo" aria-hidden />
                </>
              ) : (
                photos.map((src, i) => (
                  <span className="dj-photo" key={`${src}-${i}`}>
                    <SafeImg src={src} alt={album?.title ?? "School life"} draggable={false} />
                  </span>
                ))
              )}
            </div>

            {/* carousel dots */}
            <div className="dj-dots-row" aria-hidden>
              <Dots />
            </div>
          </div>
        </Tile>
      </div>

      {/* ============ ROW 4 — Audit · Year End (jewel capsules) ============ */}
      <div className="dj-row">
        <Tile tone="dj-t--audit" label="Audit" aria="Audit — every write, recorded" delay={d(8)} go={go("admin-audit")}>
          <div className="dj-inner dj-inner--pill">
            <span className="dj-well dj-well--sm" aria-hidden>
              <FileSearchGlyph />
            </span>
            <span className="dj-label dj-label--pill">Audit</span>
          </div>
        </Tile>

        <Tile tone="dj-t--yearend" label="Year End" aria="Year End — promote the school" delay={d(9)} go={go("admin-promotion")}>
          <div className="dj-inner dj-inner--pill">
            <span className="dj-well dj-well--sm" aria-hidden>
              <FlagGlyph />
            </span>
            <span className="dj-label dj-label--pill">Year End</span>
          </div>
        </Tile>
      </div>
    </div>
  );
}
