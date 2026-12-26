"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  FileSearch, Flag, GraduationCap, Images, Plus, Users,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { SafeImg, titleCaseName } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import { DirectorTopHeader } from "@/components/director/dm10/top-header";
import { HeroDirectorBanner } from "@/components/director/dm10/hero-director-banner";
import { GlassBlobCard } from "@/components/director/dm10/glass-blob-card";
import { DirectorBottomNavDock, type DockKey } from "@/components/director/dm10/bottom-nav-dock";
import { ArrowDisc, EcgLine, MiniBars, OrbitalSphere, PageDots, TrophyWell } from "@/components/director/dm10/atoms";

/* ============================================================
   DIRECTOR MODE v10 — NEBULA GLASS — the Director's home.
   A deep abyssal canvas, one wide organic hero banner and
   four rows of multi-hue liquid-glass blobs: the directory,
   the quick actions, the editorial & media showcase, the
   governance capsules. One-two-word labels, zero numbers,
   zero noise — every tile simply goes where it says.
   Immersive: it brings its own header and dock, the shell
   chrome steps aside entirely.
   ============================================================ */

type Boot = {
  user: SessionUser;
  year?: { id: string; termLabel: string };
  unreadNotifications: number;
  unreadChat: number;
};

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

/* strip honorifics so the hero ink is the FULL real name */
function stripHonorific(name: string): string {
  return name.replace(/^(mr|mrs|ms|dr|prof|sr)\.?\s+/i, "");
}

/* "Semester 1" → "S1" — the compact hero row */
function shortTerm(termLabel: string | undefined): string {
  const t = (termLabel ?? "").trim();
  if (!t) return "S1";
  const m = t.match(/(?:^|\s)s(?:emester)?\s*([12])(?!\d)/i);
  if (m) return `S${m[1]}`;
  return t.length <= 6 ? t : t.slice(0, 6);
}

const FALLBACK_HEADLINE = "Academic Excellence Award Ceremony honors our top students";

export function DirectorHome({ user }: { user: SessionUser }) {
  const nav = useNav();
  const reduce = useReducedMotion();

  const { data: boot } = useQuery<Boot>({
    queryKey: ["bootstrap"],
    queryFn: () => api<Boot>("/api/bootstrap"),
    staleTime: 15_000,
  });
  const { data: news } = useQuery<NewsData>({
    queryKey: ["cd-news"],
    queryFn: () => api<NewsData>("/api/news"),
    staleTime: 60_000,
  });

  const fullName = stripHonorific(titleCaseName(user.displayName || "Director"));
  const dateLabel = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const headline = news?.articles?.[0]?.title ?? FALLBACK_HEADLINE;

  const rowEntrance = (delay: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 18 } as const),
    animate: { opacity: 1, y: 0 } as const,
    transition: { delay, type: "spring" as const, stiffness: 330, damping: 26 },
  });

  function onDockSelect(key: DockKey) {
    if (key === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    nav.navigate(key === "manage" ? "manage-hub" : key === "chat" ? "inbox" : "settings");
  }

  return (
    <div className="dm10">
      {/* the ambient atmosphere — fixed light pools + drifting glows */}
      <div className="dm10-ambient" aria-hidden>
        <span className="dm10-blob dm10-blob--a" />
        <span className="dm10-blob dm10-blob--b" />
      </div>

      <DirectorTopHeader
        unreadNotifications={boot?.unreadNotifications ?? 0}
        onNotifications={() => nav.navigate("inbox", { focus: "notifications" })}
      />

      <div className="dm10-wrap">
        {/* ============ THE HERO — the Director's banner ============ */}
        <HeroDirectorBanner fullName={fullName} dateLabel={dateLabel} termLabel={shortTerm(boot?.year?.termLabel)} />

        {/* ============ ROW 1 — the primary directory ============ */}
        <motion.div {...rowEntrance(0.14)} className="mt-3.5 grid grid-cols-2 gap-3">
          <GlassBlobCard
            variant="students"
            label="Students — open the student body"
            onClick={() => nav.navigate("admin-students")}
            radius="30px 40px 28px 32px"
            minH={150}
            delay={0.16}
            className="p-4"
          >
            <OrbitalSphere tone="violet" size={15} className="-top-3 -right-2" />
            <Users className="h-[21px] w-[21px]" strokeWidth={2.1} style={{ color: "rgba(255,255,255,0.96)" }} aria-hidden />
            <div className="mt-auto flex items-end justify-between gap-2">
              <span className="dm-card-title">Students</span>
              <ArrowDisc />
            </div>
          </GlassBlobCard>

          <GlassBlobCard
            variant="teachers"
            label="Teachers — open the faculty"
            onClick={() => nav.navigate("admin-teachers")}
            radius="40px 28px 32px 26px"
            minH={150}
            delay={0.2}
            className="p-4"
          >
            <OrbitalSphere tone="periwinkle" size={14} className="-top-3 -right-1.5" />
            <GraduationCap className="h-[21px] w-[21px]" strokeWidth={2.1} style={{ color: "rgba(255,255,255,0.96)" }} aria-hidden />
            <div className="mt-auto flex items-end justify-between gap-2">
              <span className="dm-card-title">Teachers</span>
              <ArrowDisc />
            </div>
          </GlassBlobCard>
        </motion.div>

        {/* ============ ROW 2 — quick actions & telemetry ============ */}
        <motion.div {...rowEntrance(0.2)} className="mt-3 grid grid-cols-3 gap-2.5">
          <GlassBlobCard
            variant="add"
            label="Add a person — open admissions"
            onClick={() => nav.navigate("admin-intake")}
            radius="26px 34px 24px 30px"
            minH={128}
            delay={0.24}
            className="p-3.5"
          >
            <OrbitalSphere tone="amber" size={11} className="-left-1.5 -top-1.5" />
            <Plus className="h-6 w-6" strokeWidth={2.4} style={{ color: "#fff" }} aria-hidden />
            <span className="dm-card-title relative mt-auto" style={{ fontSize: 13 }}>Add</span>
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              <ArrowDisc size={26} iconSize={12} />
            </span>
          </GlassBlobCard>

          <GlassBlobCard
            variant="results"
            label="Results — open the marks board"
            onClick={() => nav.navigate("admin-results")}
            radius="30px 26px 34px 26px"
            minH={128}
            delay={0.28}
            className="p-3.5"
          >
            <MiniBars heights={[8, 13, 19]} />
            <span className="dm-card-title relative mt-auto" style={{ fontSize: 13 }}>Results</span>
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              <ArrowDisc size={26} iconSize={12} />
            </span>
          </GlassBlobCard>

          <GlassBlobCard
            variant="activity"
            label="School Activity — open the live analytics"
            onClick={() => nav.navigate("admin-analytics")}
            radius="26px 30px 26px 34px"
            minH={128}
            delay={0.32}
            className="p-3.5"
          >
            <EcgLine width={40} height={17} />
            <span className="dm-card-title relative mt-auto max-w-[68px]" style={{ fontSize: 13, lineHeight: 1.14 }}>School Activity</span>
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              <ArrowDisc size={26} iconSize={12} />
            </span>
          </GlassBlobCard>
        </motion.div>

        {/* ============ ROW 3 — editorial & media showcase (58 / 42) ============ */}
        <motion.div {...rowEntrance(0.26)} className="mt-3 grid grid-cols-[1.38fr_1fr] gap-2.5">
          {/* Latest News — the tall feature blob */}
          <GlassBlobCard
            variant="news"
            label={`Latest News — ${headline} — open the news feed`}
            onClick={() => nav.navigate("feed")}
            radius="30px 36px 28px 32px"
            minH={196}
            delay={0.36}
            className="p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className="dm-news-dot" aria-hidden />
                <span className="dm-card-title truncate" style={{ fontSize: 14 }}>Latest News</span>
              </span>
              <span className="dm-see-all" aria-hidden>
                See All <ArrowRightTiny />
              </span>
            </div>
            <p className="dm-news-headline">{headline}</p>
            <span className="dm-divider" aria-hidden />
            <div className="mt-auto flex items-end justify-between">
              <TrophyWell />
              <PageDots active={0} className="mb-1.5" />
            </div>
          </GlassBlobCard>

          {/* Gallery — the media cluster blob */}
          <GlassBlobCard
            variant="gallery"
            label="Gallery — open the photo gallery"
            onClick={() => nav.navigate("gallery")}
            radius="28px 34px 30px 26px"
            delay={0.4}
            className="p-3.5"
          >
            <OrbitalSphere tone="violet" size={13} className="-top-2 -right-1.5" />
            <div className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-2">
                <Images className="h-4 w-4" strokeWidth={2.1} style={{ color: "rgba(255,255,255,0.96)" }} aria-hidden />
                <span className="dm-card-title" style={{ fontSize: 13.5 }}>Gallery</span>
              </span>
              <ArrowDisc size={28} iconSize={13} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <SafeImg src="/school/gallery-9.jpg" alt="Campus life at Comboni" className="dm-thumb" draggable={false} />
              <SafeImg src="/school/gallery-20.jpg" alt="The school compound" className="dm-thumb" draggable={false} />
            </div>
            <div className="mt-3 flex justify-center">
              <PageDots active={1} />
            </div>
          </GlassBlobCard>
        </motion.div>

        {/* ============ ROW 4 — governance & lifecycle capsules ============ */}
        <motion.div {...rowEntrance(0.32)} className="mt-3 grid grid-cols-2 gap-3">
          <GlassBlobCard
            variant="audit"
            label="Audit — every write, recorded"
            onClick={() => nav.navigate("admin-audit")}
            radius="28px 999px 999px 28px"
            minH={84}
            delay={0.44}
            row
            className="gap-3 px-4"
          >
            <FileSearch className="h-[19px] w-[19px] shrink-0" strokeWidth={2.1} style={{ color: "#fff" }} aria-hidden />
            <span className="dm-card-title" style={{ fontSize: 14 }}>Audit</span>
            <span className="ml-auto">
              <ArrowDisc />
            </span>
          </GlassBlobCard>

          <GlassBlobCard
            variant="yearend"
            label="Year End — promote the school"
            onClick={() => nav.navigate("admin-promotion")}
            radius="999px 28px 28px 999px"
            minH={84}
            delay={0.48}
            row
            className="gap-3 px-4"
          >
            <Flag className="h-[19px] w-[19px] shrink-0" strokeWidth={2.1} style={{ color: "#fff" }} aria-hidden />
            <span className="dm-card-title" style={{ fontSize: 14 }}>Year End</span>
            <span className="ml-auto">
              <ArrowDisc />
            </span>
          </GlassBlobCard>
        </motion.div>

        {/* breathing room above the fixed dock */}
        <div className="dm-dock-spacer" />
      </div>

      <DirectorBottomNavDock active="home" chatBadge={boot?.unreadChat ?? 0} onSelect={onDockSelect} />
    </div>
  );
}

/* the tiny arrow inside the See All pill */
function ArrowRightTiny() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
