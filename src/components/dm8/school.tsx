"use client";
import {
  Users, GraduationCap, ChartPie, Trophy, Newspaper, Images, CalendarClock,
  ChevronRight, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CrestMark } from "@/components/school/atoms";
import { useD8Nav, useScreenTheme, Gel, Star4, type D8SchoolView } from "./kit";
import { D8Students } from "./students";
import { D8Teachers } from "./teachers";
import { D8Analysis } from "./analysis";
import { D8Rankings } from "./rankings";
import { D8NewsView, D8GalleryView } from "./publish";
import { D8Timetable } from "./timetable";

/* ============================================================
   THE SCHOOL TAB — the academic world hub. Quick access to
   Timetable & every operating surface; each tile drills into
   its own screen (with the dock's active School tap popping
   back here).
   ============================================================ */

type Tile = {
  view: D8SchoolView; label: string; sub: string; icon: LucideIcon;
  c1: string; c2: string; glow: string; wide?: boolean;
};
const TILES: Tile[] = [
  { view: "students", label: "Students", sub: "Years · grades · sections · roster", icon: Users, c1: "#7c3aed", c2: "#4c1d95", glow: "rgba(124,58,237,0.5)", wide: true },
  { view: "teachers", label: "Teachers", sub: "Faculty by subject", icon: GraduationCap, c1: "#d97706", c2: "#92400e", glow: "rgba(217,119,6,0.5)", wide: true },
  { view: "timetable", label: "Timetable", sub: "The school week", icon: CalendarClock, c1: "#0891b2", c2: "#164e63", glow: "rgba(8,145,178,0.5)" },
  { view: "analysis", label: "Analysis", sub: "Results & behavior", icon: ChartPie, c1: "#be185d", c2: "#831843", glow: "rgba(190,24,93,0.5)" },
  { view: "rankings", label: "Rankings", sub: "Top performers", icon: Trophy, c1: "#f59e0b", c2: "#b45309", glow: "rgba(245,158,11,0.5)" },
  { view: "news", label: "News", sub: "Publish stories", icon: Newspaper, c1: "#e11d48", c2: "#881337", glow: "rgba(225,29,72,0.5)" },
  { view: "gallery", label: "Gallery", sub: "Albums & photo moments of school life", icon: Images, c1: "#2563eb", c2: "#1e3a8a", glow: "rgba(37,99,235,0.5)", wide: true },
];

export function D8School({ unreadNotifications, yearLabel }: { unreadNotifications: number; yearLabel?: string }) {
  const nav = useD8Nav();
  const view = nav.schoolView;
  /* navEpoch bumping (dock School tap / fresh entry) remounts the
     active drill-down at its root level — the state-machine reset */
  const epoch = nav.navEpoch;

  if (view === "students") return <D8Students key={`stu-${epoch}`} onBack={nav.resetSchool} unreadNotifications={unreadNotifications} />;
  if (view === "teachers") return <D8Teachers key={`tch-${epoch}`} onBack={nav.resetSchool} unreadNotifications={unreadNotifications} />;
  if (view === "analysis") return <D8Analysis key={`ana-${epoch}`} onBack={nav.resetSchool} unreadNotifications={unreadNotifications} />;
  if (view === "rankings") return <D8Rankings key={`rnk-${epoch}`} onBack={nav.resetSchool} unreadNotifications={unreadNotifications} />;
  if (view === "news") return <D8NewsView key={`nws-${epoch}`} onBack={nav.resetSchool} unreadNotifications={unreadNotifications} />;
  if (view === "gallery") return <D8GalleryView key={`gal-${epoch}`} onBack={nav.resetSchool} unreadNotifications={unreadNotifications} />;
  if (view === "timetable") return <D8Timetable key={`tt-${epoch}`} onBack={nav.resetSchool} unreadNotifications={unreadNotifications} yearLabel={yearLabel} />;
  return <D8SchoolHub key={`hub-${epoch}`} unreadNotifications={unreadNotifications} />;
}

/* ---------------- the hub launcher ---------------- */
function D8SchoolHub({ unreadNotifications }: { unreadNotifications: number }) {
  const nav = useD8Nav();
  const { theme, toggle, ThemeIcon } = useScreenTheme("school", "dark");

  /* notifications badge freshness is owned by shell — badge on hub header
     shows the boot value; the bell drawer fetches live counts itself */

  return (
    <div className="d8-hub d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
      <div className="d8-home-glow" aria-hidden />
      <div className="relative z-[1]">
        {/* header */}
        <header className="d8-head">
          <CrestMark size={40} />
          <div className="min-w-0 flex-1">
            <h1 className="d8-display truncate text-[1.5rem]">School</h1>
            <p className="truncate text-[0.72rem] font-semibold opacity-60">The academic command deck</p>
          </div>
          <button type="button" className="d8-hbtn" onClick={toggle} aria-label="Toggle theme"><ThemeIcon size={17} strokeWidth={2.1} /></button>
        </header>

        <div className="d8-stag grid grid-cols-2 gap-3 px-4 pb-4 pt-4">
          {TILES.map((t, i) => (
            <button
              key={t.view}
              type="button"
              onClick={() => nav.openSchool(t.view)}
              className={cn("d8-hubtile group text-left", t.wide && "col-span-2")}
              style={{
                "--hb-rim": theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(24,20,31,0.1)",
                "--hb-body": theme === "dark" ? "linear-gradient(168deg, #171221, #0f0b18)" : "linear-gradient(168deg, #ffffff, #f8f3ea)",
                "--hb-glow": t.glow,
              } as React.CSSProperties}
              aria-label={t.label}
            >
              {t.wide && <Star4 size={13} className="absolute right-3 top-3 opacity-60" style={{ color: theme === "dark" ? "#fde68a" : "#f59e0b" }} />}
              <span className="flex items-center gap-3">
                <Gel size={t.wide ? 44 : 40} color={t.c1} color2={t.c2} glow={t.glow}><t.icon size={t.wide ? 20 : 18} strokeWidth={2.2} /></Gel>
                <span className="min-w-0 flex-1">
                  <span className="d8-display block text-[1.02rem] leading-tight">{t.label}</span>
                  <span className="block text-[0.7rem] font-semibold leading-snug opacity-55" style={{ whiteSpace: t.wide ? "nowrap" : "normal" }}>{t.sub}</span>
                </span>
                <ChevronRight size={16} strokeWidth={2.5} className="shrink-0 opacity-40 transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
