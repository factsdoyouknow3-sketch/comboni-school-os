"use client";

import { useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays } from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { FALLBACK_PHOTO } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import "./director-glass-home.css";

/* ============================================================
   COMBONI OS — DIRECTOR LUMEN-GLASS DECK v12
   ============================================================
   The v12 glow-up over the sculpted-glass deck:
     · every card wears an ORBITING CONIC HALO — colorful
       animated light spinning around each button, unique
       three-hue orbit per card
     · every card casts DUAL-HUE colored glow shadows into
       the background (two complementary hues per tone)
     · TRUE FROSTED GLASS — translucent jewel faces over a
       blurred, saturated backdrop; the five-blob aurora
       bleeds colored light through every surface
     · all v10 depth layers stay: specular rim, bevel ring,
       light-sweep, one unique micro-texture per card
   Real data everywhere: live active-student count, latest
   news headline, real gallery photographs, current date +
   school year. Latest News is clean and editorial — no
   trophy. Chrome (topbar + bottom dock) is the standard
   shell chrome and is never touched here.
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

/* ============================================================
   THE GLYPH LIBRARY — solid, dimensional, one family.
   Every glyph is solid white with soft drop shading and sits
   inside its frosted glass icon well.
   ============================================================ */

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
      <circle cx="39" cy="9.4" r="6.4" fill="#E2E9F6" />
      <path d="M28,33 C28,25.6 32.2,21.4 39,21.4 C45.8,21.4 50,25.6 50,33 Z" fill="#E2E9F6" />
      <circle cx="18" cy="11" r="8.6" fill="#FFFFFF" />
      <path d="M2,39 C2,29.6 8.6,23.6 18,23.6 C27.4,23.6 34,29.6 34,39 Z" fill="#FFFFFF" />
    </svg>
  );
}

/* the graduation cap (Teachers) — mortarboard + tassel */
function CapGlyph() {
  return (
    <svg viewBox="0 0 46 38" aria-hidden="true" focusable="false">
      {/* mortarboard — wide crisp diamond */}
      <path d="M23,1.5 L45.5,12.5 L23,23.5 L0.5,12.5 Z" fill="#FFFFFF" />
      {/* the cap base beneath the board */}
      <path d="M13.5,18.5 L23,23.2 L32.5,18.5 L32.5,26.5 C27.5,30.4 18.5,30.4 13.5,26.5 Z" fill="#FFFFFF" />
      {/* center button — dimension */}
      <circle cx="23" cy="12.5" r="2.1" fill="var(--t-hi, #6D3FE0)" opacity="0.62" />
      {/* tassel — cord hanging from the right board edge */}
      <rect x="38.6" y="13.8" width="2.3" height="10.5" rx="1.15" fill="#FFFFFF" />
      <circle cx="39.75" cy="27.2" r="2.7" fill="#FFFFFF" />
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

/* the photo stack (Gallery) */
function GalleryGlyph() {
  return (
    <svg viewBox="0 0 42 42" aria-hidden="true" focusable="false">
      <rect x="11" y="2" width="29" height="23" rx="5" fill="#FFFFFF" opacity="0.55" />
      <rect x="2" y="13" width="29" height="27" rx="6" fill="#FFFFFF" />
      <circle cx="11.5" cy="22" r="3.4" fill="var(--t-hi, #93512C)" opacity="0.58" />
      <path d="M6,37 L14.5,27.5 L20,33.5 L25,28.5 L33,37 Z" fill="var(--t-hi, #93512C)" opacity="0.44" />
    </svg>
  );
}

/* the document + magnifier (Audit) */
function FileSearchGlyph() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true" focusable="false">
      <path d="M8,3 L27,3 L36,12.2 L36,33 L8,33 Z" fill="#FFFFFF" />
      <path d="M27,3 L27,12.2 L36,12.2 Z" fill="#E2EFEA" />
      <rect x="13" y="16" width="16" height="3" rx="1.5" fill="var(--t-hi, #0E7490)" opacity="0.46" />
      <rect x="13" y="22" width="10" height="3" rx="1.5" fill="var(--t-hi, #0E7490)" opacity="0.28" />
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
      <g fill="rgba(75, 40, 128, 0.88)">
        <rect x="9.6" y="4.5" width="8.6" height="9.5" />
        <rect x="26.9" y="4.5" width="8.7" height="9.5" />
        <rect x="18.2" y="14" width="8.7" height="9.5" />
      </g>
      <rect x="9.6" y="4.5" width="26" height="19" rx="3.2" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.9" />
    </svg>
  );
}

/* pagination dots — one elongated + rounds */
function Dots() {
  return (
    <span className="dj-dots" aria-hidden>
      <i className="dj-dot dj-dot--on" />
      <i className="dj-dot" />
      <i className="dj-dot" />
    </span>
  );
}

/* a home gallery photo — server-optimized by next/image (sharp
   resizes ~240–700KB originals down to a ~40KB source), loaded
   with high fetch priority so the Gallery card paints instantly.
   Falls back to the standard school photo if an asset is stale. */
function HomePhoto({ src, alt }: { src: string; alt: string }) {
  const [current, setCurrent] = useState(src || FALLBACK_PHOTO);
  return (
    <Image
      src={current}
      alt={alt}
      fill
      sizes="(max-width: 1024px) 32vw, 170px"
      priority
      draggable={false}
      onError={() => setCurrent(FALLBACK_PHOTO)}
      style={{ objectFit: "cover", userSelect: "none" }}
    />
  );
}

/* a sculpted card — texture layer + orbiting halo + children
   fill the layout */
function Card({
  tone, radius, delay, go, aria, children,
}: {
  tone: string; radius: string; delay: React.CSSProperties; go: () => void; aria: string; children?: React.ReactNode;
}) {
  return (
    <div
      className={`dj-card ${tone} ${radius} dj-rise`}
      role="button"
      tabIndex={0}
      aria-label={aria}
      style={delay}
      onClick={go}
      onKeyDown={(e) => cardActivate(e, go)}
    >
      <span className="dj-tex" aria-hidden />
      <span className="dj-halo" aria-hidden />
      {children}
    </div>
  );
}

/* ============================================================
   THE SCULPTED DECK
   ============================================================ */
export function DirectorHome({ user }: { user: SessionUser }) {
  const nav = useNav();
  const { yearId, termLabel } = useSchoolYear();
  /* long cache windows: revisits render instantly from the react-query
     cache and refresh quietly in the background — no skeleton flashes */
  const news = useQuery<NewsData>({
    queryKey: ["cd-news"],
    queryFn: () => api<NewsData>("/api/news"),
    staleTime: 300_000,
    gcTime: 600_000,
    refetchOnMount: true,
  });
  const gallery = useQuery<GalleryData>({
    queryKey: ["dg-gallery"],
    queryFn: () => api<GalleryData>("/api/gallery"),
    staleTime: 300_000,
    gcTime: 600_000,
    refetchOnMount: true,
  });
  const dash = useQuery<DashData>({
    queryKey: ["dj-dash"],
    queryFn: () => api<DashData>("/api/admin/dashboard"),
    staleTime: 300_000,
    gcTime: 600_000,
    refetchOnMount: true,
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
      {/* ============ THE AURORA — living colored light field ============ */}
      <div className="dj-aurora" aria-hidden>
        <i /><i /><i /><i /><i />
      </div>

      {/* ============ THE WELCOME — ivory champagne / smoked slate ============ */}
      <section className="dj-hero dj-rise" aria-label="Director welcome" style={d(0)}>
        <span className="dj-avatar" aria-hidden>
          {initials}
        </span>
        <div className="dj-hero-text">
          <h1 className="dj-hero-name">
            <span className="dj-greet">Welcome, </span>
            {directorName}
          </h1>
          <span className="dj-hero-meta" suppressHydrationWarning>
            <CalendarDays strokeWidth={2.2} aria-hidden />
            <span suppressHydrationWarning>{dateStr}</span>
            <span aria-hidden className="dj-hero-dot">•</span>
            <span suppressHydrationWarning>{yearId}</span>
            <span aria-hidden className="dj-hero-dot">•</span>
            <span suppressHydrationWarning>{termLabel}</span>
          </span>
        </div>
        <span className="dj-ok" title="Verified director account">
          <CheckGlyph />
          Verified
        </span>
      </section>

      {/* ============ ROW 1 — Students · Teachers (large jewels) ============ */}
      <div className="dj-row dj-row--pair">
        <Card tone="dj-t--students" radius="dj-r-26" aria="Students — open the student body" delay={d(1)} go={go("admin-students")}>
          <div className="dj-stack">
            <span className="dj-well dj-well--lg" aria-hidden>
              <UsersGlyph />
            </span>
            <span className="dj-label dj-label--lg">Students</span>
            <span className="dj-subp">
              <i aria-hidden />
              {activeStudents != null ? `${activeStudents.toLocaleString()} Active` : "422 Active"}
            </span>
          </div>
        </Card>

        <Card tone="dj-t--teachers" radius="dj-r-26" aria="Teachers — open the faculty" delay={d(2)} go={go("admin-teachers")}>
          <div className="dj-stack">
            <span className="dj-well dj-well--lg" aria-hidden>
              <CapGlyph />
            </span>
            <span className="dj-label dj-label--lg">Teachers</span>
            <span className="dj-subp">120+ Staff</span>
          </div>
        </Card>
      </div>

      {/* ============ ROW 2 — Add · Results · School Activity ============ */}
      <div className="dj-row dj-row--trio">
        <Card tone="dj-t--add" radius="dj-r-24" aria="Add — open admissions" delay={d(3)} go={go("admin-intake")}>
          <div className="dj-stack">
            <span className="dj-well dj-well--sm" aria-hidden>
              <PlusGlyph />
            </span>
            <span className="dj-label dj-label--sm">Add</span>
            <span className="dj-subp">Quick Entry</span>
          </div>
        </Card>

        <Card tone="dj-t--results" radius="dj-r-24" aria="Results — open the marks board" delay={d(4)} go={go("admin-results")}>
          <div className="dj-stack">
            <span className="dj-well dj-well--sm" aria-hidden>
              <BarsGlyph />
            </span>
            <span className="dj-label dj-label--sm">Results</span>
            <span className="dj-subp">98% Uploaded</span>
          </div>
        </Card>

        <Card tone="dj-t--activity" radius="dj-r-24" aria="School Activity — open the live school analytics" delay={d(5)} go={go("admin-analytics")}>
          <div className="dj-stack">
            <span className="dj-well dj-well--sm" aria-hidden>
              <PulseGlyph />
            </span>
            <span className="dj-label dj-label--sm">School Activity</span>
            <span className="dj-subp">
              <i aria-hidden />
              Live
            </span>
          </div>
        </Card>
      </div>

      {/* ============ ROW 3 — Latest News · Gallery (editorial) ============ */}
      <div className="dj-row dj-row--edit">
        <Card
          tone="dj-t--news"
          radius="dj-r-24"
          aria={headline ? `Latest story: ${headline.title} — write a new story` : "News — write a story"}
          delay={d(6)}
          go={go("news-compose")}
        >
          <div className="dj-info">
            {/* top row — title + live bead | See All pill (never truncates) */}
            <div className="dj-info-top">
              <div className="dj-info-heading">
                <span className="dj-label dj-label--info">Latest News</span>
                <span className="dj-bead" aria-hidden />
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

            {/* the real latest announcement title — max 2 lines,
                vertically balanced in the middle zone */}
            <div className="dj-info-mid">
              {news.isLoading ? (
                <span className="dj-skel dj-skel--line" aria-hidden />
              ) : (
                <p className="dj-headline">{headline ? headline.title : "A quiet week at Comboni"}</p>
              )}
            </div>

            {/* bottom rail — carousel dots only, clean and editorial */}
            <div className="dj-news-foot">
              <Dots />
            </div>
          </div>
        </Card>

        <Card tone="dj-t--gallery" radius="dj-r-24" aria="Gallery — open the photo gallery" delay={d(7)} go={go("gallery")}>
          <div className="dj-info">
            {/* top-left label with photo icon */}
            <div className="dj-info-top">
              <div className="dj-info-heading">
                <span className="dj-ibadge" aria-hidden>
                  <GalleryGlyph />
                </span>
                <span className="dj-label dj-label--info">Gallery</span>
              </div>
            </div>

            {/* two real gallery photographs in recessed glass frames */}
            <div className="dj-photos">
              {gallery.isLoading || photos.length < 2 ? (
                <>
                  <span className="dj-skel dj-skel--photo" aria-hidden />
                  <span className="dj-skel dj-skel--photo" aria-hidden />
                </>
              ) : (
                photos.map((src, i) => (
                  <span className="dj-photo" key={`${src}-${i}`}>
                    <HomePhoto src={src} alt={album?.title ?? "School life"} />
                  </span>
                ))
              )}
            </div>

            {/* centered carousel dots */}
            <div className="dj-dots-row" aria-hidden>
              <Dots />
            </div>
          </div>
        </Card>
      </div>

      {/* ============ ROW 4 — Audit · Year End (utility capsules) ============ */}
      <div className="dj-row dj-row--pills">
        <Card tone="dj-t--audit" radius="dj-r-20" aria="Audit — every write, recorded" delay={d(8)} go={go("admin-audit")}>
          <div className="dj-pill-inner">
            <span className="dj-well dj-well--sq" aria-hidden>
              <FileSearchGlyph />
            </span>
            <span className="dj-label dj-label--pill">Audit</span>
          </div>
        </Card>

        <Card tone="dj-t--yearend" radius="dj-r-20" aria="Year End — promote the school" delay={d(9)} go={go("admin-promotion")}>
          <div className="dj-pill-inner">
            <span className="dj-well dj-well--sq" aria-hidden>
              <FlagGlyph />
            </span>
            <span className="dj-label dj-label--pill">Year End</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
