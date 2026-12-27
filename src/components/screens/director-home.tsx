"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, CalendarDays, Images, Newspaper,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { SafeImg } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import "./director-glass-home.css";

/* ============================================================
   DIRECTOR CLAY DECK v7 — premium sculpted claymorphism.
   Solid, colorful, softly sculpted 3D surfaces on a textured,
   atmospherically lit canvas: rounded-square and rounded-rect
   geometry, matte clay grain, inner rim lights, specular
   sheens, realistic contact shadows and raised dimensional
   icon platforms. Staggered entrance, ambient light drift,
   tactile press physics, desktop hover elevation.
   Real data everywhere: live news headline, real gallery
   photographs, current date + school year. Every card
   navigates where it always did. The shell chrome (topbar,
   bottom dock) is untouched.
   ============================================================ */

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

type GalleryData = {
  albums: { id: string; title: string; coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null }[];
};

/* keyboard-activation for div-based cards (real <button> nesting
   would be invalid inside the See All furniture) */
function cardActivate(e: React.KeyboardEvent<HTMLDivElement>, go: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    go();
  }
}

/* stagger delay helper — the entrance choreography */
function d(i: number): React.CSSProperties {
  return { "--dg-d": `${0.04 + i * 0.055}s` } as React.CSSProperties;
}

/* ============================================================
   THE CLAY GLYPH LIBRARY — solid, dimensional, coordinated.
   Every glyph is solid white with a whisper of cool shading at
   the underside and receives a soft drop shadow from CSS, so
   the whole deck shares one raised clay icon style.
   ============================================================ */

/* the director identity emblem — a sculpted violet clay tile
   with a gold identity ring and bold initials (crown removed) */
function EmblemGlyph({ initials }: { initials: string }) {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dge-tile" x1="0" y1="0" x2="0.34" y2="1">
          <stop offset="0" stopColor="#A47CF8" />
          <stop offset="0.55" stopColor="#8555EC" />
          <stop offset="1" stopColor="#6A36D6" />
        </linearGradient>
        <linearGradient id="dge-ring" x1="0" y1="0" x2="0.32" y2="1">
          <stop offset="0" stopColor="#FFE9A8" />
          <stop offset="0.6" stopColor="#F2BC4E" />
          <stop offset="1" stopColor="#DE9E30" />
        </linearGradient>
      </defs>
      {/* the clay tile */}
      <rect x="2.6" y="2.6" width="50.8" height="50.8" rx="15.8" fill="url(#dge-tile)" />
      {/* the gold identity ring */}
      <rect x="6.7" y="6.7" width="42.6" height="42.6" rx="12.3" fill="none" stroke="url(#dge-ring)" strokeWidth="1.7" opacity="0.92" />
      {/* the top sheen */}
      <ellipse cx="28" cy="12.4" rx="16.4" ry="5.4" fill="#FFFFFF" opacity="0.26" />
      {/* the initials — the director's mark */}
      <text x="28" y="36.4" textAnchor="middle" fontSize="19" fontWeight="800" fill="#FFFFFF" letterSpacing="0.6" style={{ fontFamily: "inherit" }}>
        {initials}
      </text>
    </svg>
  );
}

/* the verification check — solid white stroke for the pill */
function CheckGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M3.1,8.6 L6.6,12.1 L12.9,4.6"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* the two-person group (Students) — solid clay */
function UsersGlyph() {
  return (
    <svg viewBox="0 0 52 40" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dgc-users" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.7" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#DCE6F8" />
        </linearGradient>
      </defs>
      {/* back person, gently recessed */}
      <circle cx="39" cy="9.4" r="6.4" fill="#E2E9F6" />
      <path d="M28,33 C28,25.6 32.2,21.4 39,21.4 C45.8,21.4 50,25.6 50,33 Z" fill="#E2E9F6" />
      {/* front person — big and chunky */}
      <circle cx="18" cy="11" r="8.6" fill="url(#dgc-users)" />
      <path d="M2,39 C2,29.6 8.6,23.6 18,23.6 C27.4,23.6 34,29.6 34,39 Z" fill="url(#dgc-users)" />
    </svg>
  );
}

/* the necktie (Teachers) — solid clay, wide and chunky */
function TieGlyph() {
  return (
    <svg viewBox="0 0 32 44" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dgc-tie" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.72" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E9DFF9" />
        </linearGradient>
      </defs>
      {/* the knot */}
      <path d="M4,3 L28,3 L23.6,12.4 L16,17 L8.4,12.4 Z" fill="url(#dgc-tie)" />
      {/* the blade */}
      <path
        d="M9.4,17.8 L22.6,17.8 C25,25.4 24.4,33.4 22,38.4 C20.7,41.2 18.9,43.2 16,44.6 C13.1,43.2 11.3,41.2 10,38.4 C7.6,33.4 7,25.4 9.4,17.8 Z"
        fill="url(#dgc-tie)"
      />
    </svg>
  );
}

/* the chunky plus (Add) — solid clay, rounded corners */
function PlusGlyph() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <path
        d="M22,7 C25.1,7 27.7,9.6 27.7,12.7 L27.7,16.3 L31.3,16.3 C34.4,16.3 37,18.9 37,22 C37,25.1 34.4,27.7 31.3,27.7 L27.7,27.7 L27.7,31.3 C27.7,34.4 25.1,37 22,37 C18.9,37 16.3,34.4 16.3,31.3 L16.3,27.7 L12.7,27.7 C9.6,27.7 7,25.1 7,22 C7,18.9 9.6,16.3 12.7,16.3 L16.3,16.3 L16.3,12.7 C16.3,9.6 18.9,7 22,7 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/* the ascending three bars (Results) — solid clay */
function BarsGlyph() {
  return (
    <svg viewBox="0 0 50 44" aria-hidden="true" focusable="false">
      <rect x="4" y="28" width="10.6" height="16" rx="5.3" fill="#FFFFFF" />
      <rect x="19.7" y="18" width="10.6" height="26" rx="5.3" fill="#FFFFFF" />
      <rect x="35.4" y="6" width="10.6" height="38" rx="5.3" fill="#FFFFFF" />
    </svg>
  );
}

/* the heartbeat (School Activity) — solid clay stroke */
function PulseGlyph() {
  return (
    <svg viewBox="0 0 60 38" aria-hidden="true" focusable="false">
      <path
        d="M3,21 L14,21 L20,8 L28,33 L34,15 L39,21 L57,21"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="5.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* the document + magnifier (Audit) — solid clay */
function FileSearchGlyph() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true" focusable="false">
      {/* the document */}
      <path d="M8,3 L27,3 L36,12.2 L36,33 L8,33 Z" fill="#FFFFFF" />
      <path d="M27,3 L27,12.2 L36,12.2 Z" fill="#E2EFEA" />
      <rect x="13" y="16" width="16" height="3" rx="1.5" style={{ fill: "var(--dg-acc-audit, #0E9D8E)" }} opacity="0.42" />
      <rect x="13" y="22" width="10" height="3" rx="1.5" style={{ fill: "var(--dg-acc-audit, #0E9D8E)" }} opacity="0.26" />
      {/* the magnifier */}
      <circle cx="29.5" cy="30.5" r="10" fill="#FFFFFF" />
      <circle cx="29.5" cy="30.5" r="10" fill="none" stroke="#E2EFEA" strokeWidth="0.8" />
      <path d="M37,38 L43,44" stroke="#FFFFFF" strokeWidth="5.2" strokeLinecap="round" />
    </svg>
  );
}

/* the checkered flag (Year End) — solid clay; the checker cells
   are cut in the card's own clay color via the CSS variable */
function FlagGlyph() {
  return (
    <svg viewBox="0 0 40 44" aria-hidden="true" focusable="false">
      {/* the pole */}
      <rect x="5.2" y="3" width="3.8" height="38" rx="1.9" fill="#FFFFFF" />
      {/* the flag */}
      <rect x="9.6" y="4.5" width="26" height="19" rx="3.2" fill="#FFFFFF" />
      {/* the checkerboard, cut in the card clay */}
      <g style={{ fill: "var(--dg-acc-yend, #6B2CD8)" }}>
        <rect x="9.6" y="4.5" width="8.6" height="9.5" />
        <rect x="26.9" y="4.5" width="8.7" height="9.5" />
        <rect x="18.2" y="14" width="8.7" height="9.5" />
      </g>
      <rect x="9.6" y="4.5" width="26" height="19" rx="3.2" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.9" />
    </svg>
  );
}

/* the golden trophy (Latest News foot) — solid clay gold */
function TrophyGlyph() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dgc-trophy" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="0.55" stopColor="#F5B520" />
          <stop offset="1" stopColor="#DE8E12" />
        </linearGradient>
      </defs>
      {/* the handles */}
      <path d="M6,7 L6,16 C6,21.4 9.8,24.8 14.6,24.4 L13,20.6 C10.4,20 9,18 9,15 L9,10 C7.5,10.4 6.6,9 6,7 Z" fill="#DE8E12" />
      <path d="M38,7 L38,16 C38,21.4 34.2,24.8 29.4,24.4 L31,20.6 C33.6,20 35,18 35,15 L35,10 C36.5,10.4 37.4,9 38,7 Z" fill="#DE8E12" />
      {/* the cup */}
      <path d="M12.5,5 L31.5,5 L30.6,20.5 C30.2,26.2 26.6,29.6 22,29.6 C17.4,29.6 13.8,26.2 13.4,20.5 Z" fill="url(#dgc-trophy)" />
      {/* the stem + base */}
      <rect x="19.8" y="29.5" width="4.4" height="5" rx="1.4" fill="#E8A012" />
      <rect x="14" y="34.4" width="16" height="4.8" rx="2.4" fill="url(#dgc-trophy)" />
      {/* the controlled reflection */}
      <path d="M15,7.5 L21,7.5 L20.2,18.5 C19.9,21 18.7,22.6 17,23.2 C15.3,21 14.4,16.5 15,7.5 Z" fill="#FFFFFF" opacity="0.34" />
    </svg>
  );
}

/* pagination dots — one coordinated set */
function Dots() {
  return (
    <span className="dg-dots" aria-hidden>
      <i className="dg-dot dg-dot--on" />
      <i className="dg-dot" />
      <i className="dg-dot" />
    </span>
  );
}

/* ============================================================
   THE CLAY DECK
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

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const headline = news.data?.articles?.[0] ?? null;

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
    <div className="dg-canvas" role="region" aria-label="Director dashboard">
      {/* ============ THE WELCOME CARD — identity emblem, no crown ============ */}
      <section className="dg-header" aria-label="Director welcome" style={d(0)}>
        <span className="dg-emblem" aria-hidden>
          <EmblemGlyph initials={initials} />
        </span>
        <div className="dg-header-text">
          <h1 className="dg-header-name">
            <span className="dg-header-hi">Welcome,</span> {directorName}
          </h1>
          <span className="dg-header-meta">
            <CalendarDays strokeWidth={2.2} aria-hidden />
            <span>{dateStr}</span>
            <span aria-hidden className="dg-header-dot">•</span>
            <span className="dg-header-sem">{yearId} · {termLabel}</span>
          </span>
        </div>
        <span className="dg-verified" title="Verified director account">
          <CheckGlyph />
          Verified
        </span>
      </section>

      {/* ============ ROW 1 — Students · Teachers ============ */}
      <div className="dg-row dg-row--pair">
        <div
          className="dg-card dg-card--students"
          role="button"
          tabIndex={0}
          aria-label="Students — open the student body"
          style={d(1)}
          onClick={go("admin-students")}
          onKeyDown={(e) => cardActivate(e, go("admin-students"))}
        >
          <div className="dg-inner dg-inner--pair">
            <span className="dg-chip dg-chip--lg" aria-hidden>
              <UsersGlyph />
            </span>
            <span className="dg-label dg-label--pair">Students</span>
          </div>
        </div>

        <div
          className="dg-card dg-card--teachers"
          role="button"
          tabIndex={0}
          aria-label="Teachers — open the faculty"
          style={d(2)}
          onClick={go("admin-teachers")}
          onKeyDown={(e) => cardActivate(e, go("admin-teachers"))}
        >
          <div className="dg-inner dg-inner--pair">
            <span className="dg-chip dg-chip--lg" aria-hidden>
              <TieGlyph />
            </span>
            <span className="dg-label dg-label--pair">Teachers</span>
          </div>
        </div>
      </div>

      {/* ============ ROW 2 — Add · Results · School Activity ============ */}
      <div className="dg-row dg-row--trio">
        <div
          className="dg-card dg-card--add"
          role="button"
          tabIndex={0}
          aria-label="Add — open admissions"
          style={d(3)}
          onClick={go("admin-intake")}
          onKeyDown={(e) => cardActivate(e, go("admin-intake"))}
        >
          <div className="dg-inner dg-inner--trio">
            <span className="dg-chip dg-chip--md" aria-hidden>
              <PlusGlyph />
            </span>
            <span className="dg-label dg-label--trio">Add</span>
          </div>
        </div>

        <div
          className="dg-card dg-card--results"
          role="button"
          tabIndex={0}
          aria-label="Results — open the marks board"
          style={d(4)}
          onClick={go("admin-results")}
          onKeyDown={(e) => cardActivate(e, go("admin-results"))}
        >
          <div className="dg-inner dg-inner--trio">
            <span className="dg-chip dg-chip--md" aria-hidden>
              <BarsGlyph />
            </span>
            <span className="dg-label dg-label--trio">Results</span>
          </div>
        </div>

        <div
          className="dg-card dg-card--activity"
          role="button"
          tabIndex={0}
          aria-label="School Activity — open the live school analytics"
          style={d(5)}
          onClick={go("admin-analytics")}
          onKeyDown={(e) => cardActivate(e, go("admin-analytics"))}
        >
          <div className="dg-inner dg-inner--trio">
            <span className="dg-chip dg-chip--md" aria-hidden>
              <PulseGlyph />
            </span>
            <span className="dg-label dg-label--trio dg-label--two">School Activity</span>
          </div>
        </div>
      </div>

      {/* ============ ROW 3 — Latest News · Gallery ============ */}
      <div className="dg-row dg-row--info">
        <div
          className="dg-card dg-card--news"
          role="button"
          tabIndex={0}
          aria-label={headline ? `Latest story: ${headline.title} — write a new story` : "News — write a story"}
          style={d(6)}
          onClick={go("news-compose")}
          onKeyDown={(e) => cardActivate(e, go("news-compose"))}
        >
          <div className="dg-inner dg-inner--info">
            {/* top bar — icon + title + live badge | See All pill */}
            <div className="dg-info-top">
              <div className="dg-info-heading">
                <span className="dg-chip dg-chip--sm" aria-hidden>
                  <Newspaper strokeWidth={2.1} />
                </span>
                <span className="dg-label dg-label--info">Latest News</span>
              </div>
              <button
                type="button"
                className="dg-seeall"
                aria-label="See all news"
                onClick={(e) => { e.stopPropagation(); nav.navigate("feed"); }}
              >
                See All
                <ArrowRight strokeWidth={2.6} aria-hidden />
              </button>
            </div>

            {/* the real latest announcement title */}
            <div className="dg-news-body">
              {news.isLoading ? (
                <span className="dg-skel dg-skel--line" aria-hidden />
              ) : (
                <p className="dg-headline">{headline ? headline.title : "A quiet week at Comboni"}</p>
              )}
            </div>

            {/* bottom rail — the clay trophy + pagination dots */}
            <div className="dg-news-foot">
              <span className="dg-trophy" aria-hidden>
                <TrophyGlyph />
              </span>
              <Dots />
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--gallery"
          role="button"
          tabIndex={0}
          aria-label="Gallery — open the photo gallery"
          style={d(7)}
          onClick={go("gallery")}
          onKeyDown={(e) => cardActivate(e, go("gallery"))}
        >
          <div className="dg-inner dg-inner--info">
            {/* top bar — icon + title */}
            <div className="dg-info-top">
              <div className="dg-info-heading">
                <span className="dg-chip dg-chip--sm" aria-hidden>
                  <Images strokeWidth={2.1} />
                </span>
                <span className="dg-label dg-label--info dg-label--gallery">Gallery</span>
              </div>
            </div>

            {/* two real gallery photographs, side-by-side, clay frames */}
            <div className="dg-photos">
              {gallery.isLoading || photos.length < 2 ? (
                <>
                  <span className="dg-skel dg-skel--photo" aria-hidden />
                  <span className="dg-skel dg-skel--photo" aria-hidden />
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
            <div className="dg-dots-row" aria-hidden>
              <Dots />
            </div>
          </div>
        </div>
      </div>

      {/* ============ ROW 4 — Audit · Year End ============ */}
      <div className="dg-row dg-row--pills">
        <div
          className="dg-card dg-card--audit"
          role="button"
          tabIndex={0}
          aria-label="Audit — every write, recorded"
          style={d(8)}
          onClick={go("admin-audit")}
          onKeyDown={(e) => cardActivate(e, go("admin-audit"))}
        >
          <div className="dg-inner dg-inner--pill">
            <span className="dg-chip dg-chip--sm" aria-hidden>
              <FileSearchGlyph />
            </span>
            <span className="dg-label dg-label--pill">Audit</span>
          </div>
        </div>

        <div
          className="dg-card dg-card--yearend"
          role="button"
          tabIndex={0}
          aria-label="Year End — promote the school"
          style={d(9)}
          onClick={go("admin-promotion")}
          onKeyDown={(e) => cardActivate(e, go("admin-promotion"))}
        >
          <div className="dg-inner dg-inner--pill">
            <span className="dg-chip dg-chip--sm" aria-hidden>
              <FlagGlyph />
            </span>
            <span className="dg-label dg-label--pill">Year End</span>
          </div>
        </div>
      </div>
    </div>
  );
}
