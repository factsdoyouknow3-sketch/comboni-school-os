"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity, ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, Crown,
  FileSearch, Flag, GraduationCap, Images, Newspaper, Plus, ShieldCheck,
  Trophy, Users,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { SafeImg } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import "./director-glass-home.css";

/* ============================================================
   DIRECTOR GLASS DECK — the liquid-glass home.
   A 5-row viewport-locked grid between the app header and the
   bottom dock: zero scroll, ten sculpted glass cards, real
   data (live news headline, real gallery photographs, current
   date + semester), every card navigates where it always did.
   Zero AI. Zero prose. Pure instrument.
   ============================================================ */

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

type GalleryData = {
  albums: { id: string; title: string; coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null }[];
};

/* the displayed director identity */
const DIRECTOR_NAME = "Aba Teshale";

/* keyboard-activation for div-based cards (real <button> nesting
   would be invalid inside See All / arrow furniture) */
function cardActivate(e: React.KeyboardEvent<HTMLDivElement>, go: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    go();
  }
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
  const dateStr = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const sem = /2/.test(termLabel.trim().split(/\s+/).pop() ?? "") ? "S2" : "S1";
  const headline = news.data?.articles?.[0] ?? null;

  /* two REAL photographs from the newest featured album */
  const album = gallery.data?.albums?.find((a) => a.photos?.length >= 2) ?? gallery.data?.albums?.[0] ?? null;
  const photos: string[] = album ? [album.photos[0] ?? album.coverPhoto, album.photos[1] ?? album.coverPhoto].filter(Boolean).slice(0, 2) : [];

  const go = (m: Module) => () => nav.navigate(m);

  return (
    <div className="dg-canvas" role="region" aria-label="Director dashboard">
      {/* ambient auras — soft color pools behind each card zone */}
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
          <span className="dg-base dg-base--hero" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          {/* two flowing waves sweeping up from the bottom-right */}
          <svg className="dg-wave dg-wave--heroA" style={{ inset: "auto -6% -18% auto", width: "58%", height: "72%" }} viewBox="0 0 220 160" preserveAspectRatio="none" aria-hidden>
            <path d="M4,160 C40,118 66,132 96,96 C128,58 156,66 216,22 L216,160 Z" fill="rgba(255,255,255,0.14)" />
          </svg>
          <svg className="dg-wave dg-wave--heroB" style={{ inset: "auto -10% -26% auto", width: "70%", height: "84%" }} viewBox="0 0 260 180" preserveAspectRatio="none" aria-hidden>
            <path d="M6,180 C52,128 92,142 128,104 C164,66 196,74 258,26 L258,180 Z" fill="rgba(255,255,255,0.08)" />
          </svg>
          {/* micro floating light highlights along the top-right curve */}
          <span className="dg-orb" style={{ top: "16%", right: "26%", width: 9, height: 9 }} aria-hidden />
          <span className="dg-orb" style={{ top: "30%", right: "15%", width: 12, height: 12 }} aria-hidden />
          <span className="dg-orb" style={{ top: "10%", right: "38%", width: 6, height: 6 }} aria-hidden />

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
          className="dg-card dg-card--students dg-on-deep"
          role="button"
          tabIndex={0}
          aria-label="Students — open the student body"
          onClick={go("admin-students")}
          onKeyDown={(e) => cardActivate(e, go("admin-students"))}
        >
          <span className="dg-base dg-base--students" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          <svg className="dg-wave" style={{ inset: "auto -8% -34% auto", width: "64%", height: "70%" }} viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden>
            <path d="M2,120 C42,84 78,98 108,66 C140,32 168,40 198,10 L198,120 Z" fill="rgba(255,255,255,0.14)" />
          </svg>
          <span className="dg-orb" style={{ top: "12%", right: "18%", width: 8, height: 8 }} aria-hidden />
          <div className="dg-content" style={{ padding: "clamp(8px, 2vh, 13px) clamp(10px, 3vw, 14px)" }}>
            <div className="flex items-start justify-between gap-2">
              <span className="dg-badge" aria-hidden>
                <Users style={{ width: "52%", height: "52%" }} strokeWidth={2.2} />
              </span>
            </div>
            <div className="mt-auto flex items-end justify-between gap-2 min-h-0">
              <span className="dg-label">Students</span>
              <span className="dg-arrow dg-arrow-w" aria-hidden>
                <ArrowRight style={{ width: "56%", height: "56%" }} strokeWidth={2.4} />
              </span>
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--teachers dg-on-deep"
          role="button"
          tabIndex={0}
          aria-label="Teachers — open the faculty"
          onClick={go("admin-teachers")}
          onKeyDown={(e) => cardActivate(e, go("admin-teachers"))}
        >
          <span className="dg-base dg-base--teachers" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          {/* pink specular reflection along the left curved edge */}
          <span aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(58deg, rgba(255,196,232,0.30) 0%, rgba(255,255,255,0.10) 30%, transparent 52%)", zIndex: 2, pointerEvents: "none" }} />
          <span className="dg-orb" style={{ bottom: "18%", left: "16%", width: 7, height: 7 }} aria-hidden />
          <div className="dg-content" style={{ padding: "clamp(8px, 2vh, 13px) clamp(10px, 3vw, 14px)" }}>
            <div className="flex items-start justify-between gap-2">
              <span className="dg-badge" aria-hidden>
                <GraduationCap style={{ width: "54%", height: "54%" }} strokeWidth={2.2} />
              </span>
            </div>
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
          className="dg-card dg-card--add dg-on-deep"
          role="button"
          tabIndex={0}
          aria-label="Add — open admissions"
          onClick={go("admin-intake")}
          onKeyDown={(e) => cardActivate(e, go("admin-intake"))}
        >
          <span className="dg-base dg-base--add" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          <span className="dg-orb" style={{ top: "10%", right: "12%", width: 9, height: 9 }} aria-hidden />
          <div className="dg-content" style={{ padding: "clamp(7px, 1.8vh, 11px) clamp(7px, 2vw, 10px)", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dg-badge" aria-hidden>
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
          className="dg-card dg-card--results dg-on-color"
          role="button"
          tabIndex={0}
          aria-label="Results — open the marks board"
          onClick={go("admin-results")}
          onKeyDown={(e) => cardActivate(e, go("admin-results"))}
        >
          <span className="dg-base dg-base--results" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          {/* translucent curved disc decoration */}
          <span aria-hidden style={{ position: "absolute", right: "-14%", top: "-22%", width: "62%", height: "78%", borderRadius: "50%", background: "radial-gradient(circle at 36% 30%, rgba(255,255,255,0.22), rgba(255,255,255,0.05) 68%)", zIndex: 2, pointerEvents: "none" }} />
          <div className="dg-content" style={{ padding: "clamp(7px, 1.8vh, 11px) clamp(7px, 2vw, 10px)", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dg-badge" aria-hidden>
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
          className="dg-card dg-card--activity dg-on-deep"
          role="button"
          tabIndex={0}
          aria-label="School Activity — open the live school analytics"
          onClick={go("admin-analytics")}
          onKeyDown={(e) => cardActivate(e, go("admin-analytics"))}
        >
          <span className="dg-base dg-base--activity" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          {/* subtle flowing wave overlay */}
          <svg className="dg-wave" style={{ inset: "auto -6% -20% auto", width: "88%", height: "46%" }} viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden>
            <path d="M2,44 C34,20 52,54 84,34 C118,12 140,48 198,18 L198,60 L2,60 Z" fill="rgba(255,255,255,0.16)" />
          </svg>
          <div className="dg-content" style={{ padding: "clamp(7px, 1.8vh, 11px) clamp(7px, 2vw, 10px)", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dg-badge" aria-hidden>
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
          className="dg-card dg-card--news dg-on-color"
          role="button"
          tabIndex={0}
          aria-label={headline ? `Latest story: ${headline.title} — write a new story` : "News — write a story"}
          onClick={go("news-compose")}
          onKeyDown={(e) => cardActivate(e, go("news-compose"))}
        >
          <span className="dg-base dg-base--news" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          {/* cyan liquid wave along the bottom edge — behind text, never over it */}
          <svg className="dg-wave" style={{ inset: "auto 0 -4% 0", width: "100%", height: "30%" }} viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden>
            <path d="M0,38 C48,18 92,52 148,32 C204,12 244,44 320,18 L320,60 L0,60 Z" fill="rgba(98,217,208,0.28)" />
            <path d="M0,50 C60,30 108,60 168,42 C222,26 268,50 320,32 L320,60 L0,60 Z" fill="rgba(255,255,255,0.10)" />
          </svg>
          <span className="dg-orb" style={{ top: "14%", right: "30%", width: 7, height: 7 }} aria-hidden />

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

            {/* the real latest announcement title */}
            <div className="flex-1 min-h-0 flex items-center" style={{ paddingTop: "clamp(5px, 1.4vh, 9px)", paddingBottom: "clamp(4px, 1.1vh, 7px)" }}>
              {news.isLoading ? (
                <span className="dg-skel" style={{ width: "86%", height: "13px", borderRadius: 7 }} aria-hidden />
              ) : (
                <p className="dg-headline">{headline ? headline.title : "A quiet week at Comboni"}</p>
              )}
            </div>

            {/* bottom rail — sparkle oval + pagination dots */}
            <div className="flex items-center justify-between gap-2 min-h-0">
              <span
                aria-hidden
                className="dg-badge dg-badge--sm"
                style={{ borderRadius: "50%", width: "clamp(22px, 6.2vw, 28px)", height: "clamp(22px, 6.2vw, 28px)" }}
              >
                <Trophy style={{ width: "48%", height: "48%" }} strokeWidth={2.2} />
              </span>
              <span className="dg-dots" aria-hidden>
                <span className="dg-dot dg-dot--on" />
                <span className="dg-dot" />
                <span className="dg-dot" />
              </span>
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--gallery dg-on-color"
          role="button"
          tabIndex={0}
          aria-label="Gallery — open the photo gallery"
          onClick={go("gallery")}
          onKeyDown={(e) => cardActivate(e, go("gallery"))}
        >
          <span className="dg-base dg-base--gallery" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          <span className="dg-orb" style={{ top: "9%", right: "12%", width: 8, height: 8 }} aria-hidden />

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

            {/* two real gallery photographs, glass-framed */}
            <div className="dg-photos">
              {gallery.isLoading || photos.length < 2 ? (
                <>
                  <span className="dg-skel" style={{ flex: 1, height: "auto", minHeight: 0 }} aria-hidden />
                  <span className="dg-skel" style={{ flex: 1, height: "auto", minHeight: 0 }} aria-hidden />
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
          className="dg-card dg-card--audit dg-on-deep"
          role="button"
          tabIndex={0}
          aria-label="Audit — every write, recorded"
          onClick={go("admin-audit")}
          onKeyDown={(e) => cardActivate(e, go("admin-audit"))}
        >
          <span className="dg-base dg-base--audit" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          {/* subtle curved sheen along the pill */}
          <span aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(64deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.08) 34%, transparent 56%)", zIndex: 2, pointerEvents: "none" }} />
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
          className="dg-card dg-card--yearend dg-on-deep"
          role="button"
          tabIndex={0}
          aria-label="Year End — promote the school"
          onClick={go("admin-promotion")}
          onKeyDown={(e) => cardActivate(e, go("admin-promotion"))}
        >
          <span className="dg-base dg-base--yearend" aria-hidden />
          <span className="dg-sheen" aria-hidden />
          {/* soft flowing gradient curve */}
          <svg className="dg-wave" style={{ inset: "auto -8% -30% auto", width: "72%", height: "64%" }} viewBox="0 0 200 90" preserveAspectRatio="none" aria-hidden>
            <path d="M2,90 C44,58 84,74 120,44 C154,16 178,24 198,6 L198,90 Z" fill="rgba(255,255,255,0.13)" />
          </svg>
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
