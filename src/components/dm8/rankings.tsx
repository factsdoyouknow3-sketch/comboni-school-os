"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronDown, Crown, Funnel, Trophy } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  D8Header, EmptyState, Gel, personName, safeNum, Star4, useScreenTheme, type ThemeT,
} from "./kit";
import "./rankings.css";

/* ============================================================
   RANKINGS — luxury obsidian-violet-gold leaderboard.
   Hero crown banner → grade filter → sculpted podium (gold /
   silver / bronze with laurels + embossed coins) and recessed
   standard rows. Live from /api/dm5/home with the baseline
   top-10 rendered while loading. Lives under Home → Rankings.
   ============================================================ */

type RankEntry = {
  studentId: string;
  name: string;
  avatarColor: string | null;
  sectionLabel: string;
  gradeId: string;
  sectionId: string;
  avg: number | null;
};
type HomePayload = {
  ranking: RankEntry[];
  schoolAvg: number | null;
  counts: { students: number; teachers: number; sections: number; grades: number; subjects: number };
  grades: { id: string; level: number }[];
};

/* baseline top-10 shown while the live board loads */
const BASELINE: RankEntry[] = [
  { studentId: "rk-1", name: "Roman Wolde", avatarColor: null, sectionLabel: "Grade 12B", gradeId: "g12", sectionId: "s12b", avg: 87 },
  { studentId: "rk-2", name: "Roman Tadesse", avatarColor: null, sectionLabel: "Grade 12B", gradeId: "g12", sectionId: "s12b", avg: 87 },
  { studentId: "rk-3", name: "Tariku Terefe", avatarColor: null, sectionLabel: "Grade 12A", gradeId: "g12", sectionId: "s12a", avg: 85 },
  { studentId: "rk-4", name: "Almaz Girma", avatarColor: null, sectionLabel: "Grade 12A", gradeId: "g12", sectionId: "s12a", avg: 85 },
  { studentId: "rk-5", name: "Genet Sisay", avatarColor: null, sectionLabel: "Grade 12A", gradeId: "g12", sectionId: "s12a", avg: 84 },
  { studentId: "rk-6", name: "Umer Getu", avatarColor: null, sectionLabel: "Grade 12A", gradeId: "g12", sectionId: "s12a", avg: 83 },
  { studentId: "rk-7", name: "Almaz Assefa", avatarColor: null, sectionLabel: "Grade 10A", gradeId: "g10", sectionId: "s10a", avg: 83 },
  { studentId: "rk-8", name: "Hilan Bersisa", avatarColor: null, sectionLabel: "Grade 11E", gradeId: "g11", sectionId: "s11e", avg: 83 },
  { studentId: "rk-9", name: "Hirut Getu", avatarColor: null, sectionLabel: "Grade 9B", gradeId: "g9", sectionId: "s9b", avg: 83 },
  { studentId: "rk-10", name: "Hirut Niaussie", avatarColor: null, sectionLabel: "Grade 12A", gradeId: "g12", sectionId: "s12a", avg: 83 },
];
const FALLBACK_GRADES: { id: string; label: string }[] = [
  { id: "g12", label: "Grade 12" },
  { id: "g11", label: "Grade 11" },
  { id: "g10", label: "Grade 10" },
  { id: "g9", label: "Grade 9" },
];
const FALLBACK_IDS = new Set(FALLBACK_GRADES.map((g) => g.id));

/* medal palettes — obsidian dark + warm cream light */
type Medal = {
  rimDark: string; rimLight: string;
  ribbonDark: string; ribbonLight: string;
  glow: string; coin: string;
  pillDark: [string, string]; pillLight: [string, string];
  lightBody: string; leaf: string;
};
const MEDALS: Record<1 | 2 | 3, Medal> = {
  1: {
    rimDark: "linear-gradient(135deg,#F5CE7E,#9C6B19)",
    rimLight: "linear-gradient(135deg,#E8D39B,#CFA54A)",
    ribbonDark: "rgba(245,196,81,.32)",
    ribbonLight: "rgba(207,165,74,.28)",
    glow: "rgba(245,196,81,.4)",
    coin: "linear-gradient(158deg,#FFE39F,#C48A28 52%,#8a5a10)",
    pillDark: ["#2B1F0B", "#FBD378"],
    pillLight: ["#E8D39B", "#3A2808"],
    lightBody: "linear-gradient(135deg,#FBF1D6,#EFE0B5)",
    leaf: "#C48A28",
  },
  2: {
    rimDark: "linear-gradient(135deg,#E2E8F0,#64748B)",
    rimLight: "linear-gradient(135deg,#EDF1F5,#A7B1BD)",
    ribbonDark: "rgba(203,213,225,.26)",
    ribbonLight: "rgba(167,177,189,.3)",
    glow: "rgba(203,213,225,.32)",
    coin: "linear-gradient(158deg,#F1F5F9,#94A3B8 52%,#475569)",
    pillDark: ["#1B2028", "#E2E8F0"],
    pillLight: ["#E3E7EC", "#2C3743"],
    lightBody: "linear-gradient(135deg,#F3F5F7,#E3E7EC)",
    leaf: "#94A3B8",
  },
  3: {
    rimDark: "linear-gradient(135deg,#E6A176,#7C3F1D)",
    rimLight: "linear-gradient(135deg,#F0C4A6,#C68B63)",
    ribbonDark: "rgba(217,119,6,.28)",
    ribbonLight: "rgba(198,139,99,.3)",
    glow: "rgba(217,119,6,.32)",
    coin: "linear-gradient(158deg,#F3C29B,#B4663A 52%,#6E3B1B)",
    pillDark: ["#2A160D", "#F3B58B"],
    pillLight: ["#EED5C2", "#4A2A15"],
    lightBody: "linear-gradient(135deg,#FAEBDF,#EED5C2)",
    leaf: "#B4663A",
  },
};

const fmtAvg = (v: number | null): string => {
  if (v == null || !Number.isFinite(v)) return "—";
  const r = Math.round(v * 10) / 10;
  return `${Number.isInteger(r) ? r : r.toFixed(1)}%`;
};
const shortLabel = (l: string): string => l.replace(/^Grade\s*/i, "");

/* ============================================================
   THE SCREEN
   ============================================================ */
export function D8Rankings({ onBack, unreadNotifications }: { onBack: () => void; unreadNotifications: number }) {
  const { theme, toggle } = useScreenTheme("rankings", "dark");
  const { toast } = useToast();
  const [grade, setGrade] = useState<string>("all");
  const [dropOpen, setDropOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery<HomePayload>({
    queryKey: ["d8", "/api/dm5/home"],
    queryFn: () => api<HomePayload>("/api/dm5/home"),
    staleTime: 60_000,
    retry: 1,
  });

  /* grade options — live tree first, static fallback while loading */
  const options = useMemo(() => {
    if (data?.grades?.length) {
      return [...data.grades].sort((a, b) => b.level - a.level).map((g) => ({ id: g.id, label: `Grade ${g.level}` }));
    }
    return FALLBACK_GRADES;
  }, [data]);

  /* the board — first 10 with a non-null average, filtered by grade.
     A baseline grade picked while loading is neutralized once the
     live grade tree lands (ids differ) — derived during render. */
  const live = !!data?.grades?.length;
  const effGrade = live && FALLBACK_IDS.has(grade) ? "all" : grade;
  const board = useMemo(() => {
    const pool = (isLoading || !data ? BASELINE : data.ranking).filter((e) => safeNum(e.avg) != null);
    const filtered = effGrade === "all" ? pool : pool.filter((e) => e.gradeId === effGrade);
    return filtered.slice(0, 10);
  }, [data, isLoading, effGrade]);

  const activeLabel = effGrade === "all" ? "All" : options.find((o) => o.id === effGrade)?.label ?? "All";

  /* dropdown: outside-click + Esc */
  useEffect(() => {
    if (!dropOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setDropOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [dropOpen]);

  const pick = (id: string, label: string) => {
    setDropOpen(false);
    if (id === effGrade) return;
    setGrade(id);
    toast({
      title: id === "all" ? "Showing all grades" : `Showing ${label}`,
      description: "Top 10 · live published averages",
    });
  };

  return (
    <div className="d8-rankings d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
      <D8Header
        title="Home"
        subtitle="Top Performers"
        theme={theme}
        onToggleTheme={toggle}
        unreadNotifications={unreadNotifications}
        back={{ onClick: onBack, label: "Back to School hub" }}
        right={<span className="d8-mg" aria-hidden>MG</span>}
      />

      <div className="d8-enter px-4 pb-6 pt-4">
        {/* ---- hero crown banner ---- */}
        <div className="d8-rank-hero">
          <span className="d8-rank-rays" aria-hidden />
          <span className="d8-rk-sheen" aria-hidden />
          <div className="relative z-[2] shrink-0">
            <Gel size={64} color="#D97706" color2="#7a3309" glow="rgba(245,196,81,.55)">
              <Crown size={27} strokeWidth={2.2} />
            </Gel>
            <svg
              aria-hidden
              width="20"
              height="16"
              viewBox="0 0 24 18"
              className="absolute -right-3 -top-1.5"
              style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.5))" }}
            >
              <path
                d="M2 16 V7 L7.2 11 12 3.5 16.8 11 22 7 V16 Z"
                fill="#F5CE7E"
                stroke="#9C6B19"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="relative z-[2] min-w-0 flex-1">
            <h1 className="d8-display" style={{ fontSize: 24, fontWeight: 800 }}>Rankings</h1>
            <p style={{ fontSize: 13, fontWeight: 500, opacity: 0.82 }}>Top Performers in Our School</p>
          </div>
          <Star4 size={17} className="absolute right-5 top-4" color="#FDE68A" />
          <Star4 size={11} className="absolute bottom-3.5 right-14" color="#F5CE7E" />
        </div>

        {/* ---- filter bar ---- */}
        <div className="flex items-center justify-between py-3.5">
          <button type="button" className="d8-hbtn" onClick={onBack} aria-label="Back to School hub">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <span className="d8-label" style={{ opacity: 0.5 }}>Leaderboard · Top 10</span>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              className="d8-rk-filter"
              onClick={() => setDropOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={dropOpen}
            >
              <Funnel size={14} strokeWidth="2.4" />
              {activeLabel}
              <ChevronDown
                size={14}
                strokeWidth="2.6"
                style={{ transform: dropOpen ? "rotate(180deg)" : "none", transition: "transform 200ms cubic-bezier(0.22,1,0.36,1)" }}
              />
            </button>
            {dropOpen && (
              <div role="listbox" aria-label="Filter by grade" className="d8-rk-drop">
                <button
                  type="button"
                  role="option"
                  aria-selected={effGrade === "all"}
                  className="d8-rk-opt"
                  data-on={effGrade === "all"}
                  onClick={() => pick("all", "All")}
                >
                  All grades {effGrade === "all" && <Check size={13} strokeWidth="2.8" />}
                </button>
                {options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="option"
                    aria-selected={effGrade === o.id}
                    className="d8-rk-opt"
                    data-on={effGrade === o.id}
                    onClick={() => pick(o.id, o.label)}
                  >
                    {o.label} {effGrade === o.id && <Check size={13} strokeWidth="2.8" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ---- leaderboard ---- */}
        {board.length === 0 ? (
          <EmptyState icon={Trophy} text="No ranked students here" hint="Students appear once they have published results." />
        ) : (
          <div className="d8-stag flex flex-col gap-3">
            {board.map((e, i) =>
              i < 3 ? (
                <PodiumRow key={e.studentId} rank={(i + 1) as 1 | 2 | 3} entry={e} theme={theme} />
              ) : (
                <StandardRow key={e.studentId} rank={i + 1} entry={e} theme={theme} />
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- the laurel wreath wrapping the coin ---------------- */
function Laurel({ color }: { color: string }) {
  return (
    <svg
      aria-hidden
      width="20"
      height="52"
      viewBox="0 0 20 52"
      className="absolute"
      style={{ left: -17, top: "50%", transform: "translateY(-50%)", overflow: "visible" }}
    >
      <path d="M15 50 C5 40 3 22 11 3" stroke={color} strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.95" />
      <g fill={color} stroke="rgba(0,0,0,0.28)" strokeWidth="0.4">
        <ellipse cx="4.5" cy="12" rx="6" ry="2.3" transform="rotate(-34 4.5 12)" />
        <ellipse cx="2.8" cy="21" rx="6" ry="2.3" transform="rotate(-18 2.8 21)" />
        <ellipse cx="2.8" cy="31" rx="6" ry="2.3" transform="rotate(-6 2.8 31)" />
        <ellipse cx="4.5" cy="41" rx="6" ry="2.3" transform="rotate(6 4.5 41)" />
        <ellipse cx="10.5" cy="16" rx="5.4" ry="2.1" transform="rotate(-52 10.5 16)" />
        <ellipse cx="9" cy="27" rx="5.4" ry="2.1" transform="rotate(-34 9 27)" />
        <ellipse cx="9.5" cy="38" rx="5.4" ry="2.1" transform="rotate(-20 9.5 38)" />
      </g>
    </svg>
  );
}

/* ---------------- recessed class badge ---------------- */
function ClassBadge({ label, theme }: { label: string; theme: ThemeT }) {
  const dark = theme === "dark";
  return (
    <span
      className="d8-class-badge d8-data"
      style={{
        background: dark ? "rgba(255,255,255,.08)" : "#EFE5D6",
        border: `1px solid ${dark ? "rgba(255,255,255,.14)" : "#DACBB6"}`,
        color: dark ? "#CBD5E1" : "#5C4D3C",
        boxShadow: dark ? "inset 0 1.5px 3px rgba(0,0,0,.35)" : "inset 0 1.5px 3px rgba(120,80,40,.14)",
      }}
    >
      {shortLabel(label)}
    </span>
  );
}

/* ---------------- podium rows 1-3 ---------------- */
function PodiumRow({ rank, entry, theme }: { rank: 1 | 2 | 3; entry: RankEntry; theme: ThemeT }) {
  const m = MEDALS[rank];
  const dark = theme === "dark";
  const pill = dark ? m.pillDark : m.pillLight;
  return (
    <div
      className="d8-podium"
      style={{
        "--pd-rim": dark ? m.rimDark : m.rimLight,
        "--pd-glow": m.glow,
        "--pd-ribbon": dark ? m.ribbonDark : m.ribbonLight,
        "--pd-light-body": m.lightBody,
        "--coin-body": m.coin,
      } as CSSProperties}
    >
      <span className="d8-podium-ribbon" aria-hidden />
      <div className="relative flex shrink-0 items-center">
        <Laurel color={m.leaf} />
        <span className="d8-coin">{rank}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="d8-display leading-tight" style={{ fontSize: 17.5, fontWeight: 700, overflowWrap: "anywhere" }}>
          {personName(entry.name)}
        </p>
        <ClassBadge label={entry.sectionLabel} theme={theme} />
      </div>
      <span className="d8-rk-score d8-data shrink-0" style={{ background: pill[0], color: pill[1] }}>
        {fmtAvg(safeNum(entry.avg))}
      </span>
      {rank === 1 && <Star4 size={12} className="absolute right-3.5 top-2.5" color="#FDE68A" />}
    </div>
  );
}

/* ---------------- standard rows 4-10 ---------------- */
function StandardRow({ rank, entry, theme }: { rank: number; entry: RankEntry; theme: ThemeT }) {
  const dark = theme === "dark";
  return (
    <div className="d8-rrow">
      <span
        className="d8-rank-badge d8-data"
        style={{
          background: dark ? "rgba(255,255,255,.05)" : "#F2E7D5",
          border: `1px solid ${dark ? "rgba(255,255,255,.09)" : "#E0D0BA"}`,
          color: dark ? "#9CA3AF" : "#8A7A66",
          boxShadow: dark ? "inset 0 2px 5px rgba(0,0,0,.3)" : "inset 0 2px 5px rgba(120,80,40,.12)",
          fontSize: "0.8rem",
        }}
      >
        {rank}
      </span>
      <span className="min-w-0 flex-1 truncate" style={{ fontSize: "0.9rem", fontWeight: 600 }}>
        {personName(entry.name)}
      </span>
      <ClassBadge label={entry.sectionLabel} theme={theme} />
      <span
        className="d8-rk-score-sm d8-data shrink-0"
        style={{
          background: dark ? "rgba(255,255,255,.07)" : "#F2E7D5",
          border: `1px solid ${dark ? "rgba(255,255,255,.1)" : "#D8C6AA"}`,
          color: dark ? "#E2E8F0" : "#3D2E1E",
        }}
      >
        {fmtAvg(safeNum(entry.avg))}
      </span>
    </div>
  );
}
