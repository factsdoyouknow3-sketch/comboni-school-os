"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, CalendarDays, Images,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { SafeImg } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import "./director-glass-home.css";

/* ============================================================
   DIRECTOR LIQUID DECK v4 — the pixel-faithful home.
   Built against the two uploaded reference mockups (light +
   dark). Every silhouette is a smooth organic blob, every card
   carries a saturated multi-stop gradient, layered liquid
   sweeps, a specular sheen, a glossy arrow pill and floating
   orbs. No crown — the hero opens on the name itself. Pure 2D
   web primitives only. Real data (live news headline, real
   gallery photographs, current date + semester). Every card
   navigates where it always did.
   ============================================================ */

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

type GalleryData = {
  albums: { id: string; title: string; coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null }[];
};

/* keyboard-activation for div-based cards (real <button> nesting
   would be invalid inside See All / arrow furniture) */
function cardActivate(e: React.KeyboardEvent<HTMLDivElement>, go: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    go();
  }
}

/* ============================================================
   THE SILHOUETTE LIBRARY — smooth organic blob paths, hand-
   drawn with cubic beziers against the reference cards. Each
   keeps its true aspect so paint never stretches.
   ============================================================ */
const SIL = {
  hero: {
    vb: "0 0 400 122",
    path: "M10,66 C8,32 28,12 64,8 C104,2 148,10 184,7 C212,4 238,12 262,9 C288,5 310,-3 338,3 C368,9 392,28 394,56 C396,82 388,102 362,112 C300,125 178,121 106,118 C44,115 12,102 10,66 Z",
  },
  students: {
    vb: "0 0 400 350",
    path: "M10,120 C4,180 4,244 10,282 C16,318 40,340 84,346 C150,354 240,352 306,344 C348,338 380,320 392,286 C402,254 400,192 394,146 C388,102 368,66 330,40 C300,20 262,10 224,8 C180,6 140,12 106,26 C68,42 34,68 20,96 C14,108 11,112 10,120 Z",
  },
  teachers: {
    vb: "0 0 400 350",
    path: "M14,110 C6,160 2,224 8,268 C14,310 38,338 82,346 C130,354 210,354 268,348 C312,343 350,332 374,306 C392,286 398,254 398,214 C398,168 394,120 380,84 C366,48 336,22 296,12 C256,2 204,4 162,14 C118,24 40,36 14,110 Z",
  },
  add: {
    vb: "0 0 400 400",
    path: "M12,150 C6,210 6,274 14,316 C22,354 48,382 92,392 C136,400 208,400 258,394 C304,388 344,376 372,348 C394,324 402,286 402,242 C402,196 398,148 384,110 C370,72 340,40 300,22 C262,6 214,2 172,8 C120,16 42,58 12,150 Z",
  },
  results: {
    vb: "0 0 400 400",
    path: "M14,140 C8,200 8,266 16,308 C24,348 50,378 94,390 C140,400 214,400 264,394 C308,388 346,376 372,350 C392,330 400,296 400,254 C400,208 396,158 382,120 C368,82 338,48 298,26 C258,6 204,2 162,8 C110,16 40,60 14,140 Z",
  },
  activity: {
    vb: "0 0 400 400",
    path: "M10,160 C4,214 4,272 12,312 C20,350 46,380 90,390 C140,400 220,400 272,394 C316,388 352,374 376,348 C396,326 402,290 402,248 C402,200 396,150 380,112 C364,74 332,42 292,22 C252,4 198,2 156,8 C104,16 34,62 10,160 Z",
  },
  news: {
    vb: "0 0 400 330",
    path: "M12,96 C6,150 4,210 8,250 C12,290 36,316 80,324 C160,336 260,334 318,326 C356,320 382,304 392,272 C402,240 400,186 394,142 C388,100 372,62 336,36 C306,14 268,4 230,4 C186,4 146,10 112,22 C70,36 34,54 18,72 C14,78 13,84 12,96 Z",
  },
  gallery: {
    vb: "0 0 400 330",
    path: "M10,92 C4,144 2,204 6,244 C10,284 34,314 78,322 C140,332 220,330 274,324 C318,318 352,304 374,278 C394,254 400,208 400,164 C400,120 394,72 378,40 C360,10 326,2 288,2 C244,2 196,6 158,14 C112,24 44,32 10,92 Z",
  },
  audit: {
    vb: "0 0 400 150",
    path: "M10,54 C6,80 6,104 12,118 C20,138 44,146 84,149 C160,153 260,152 314,147 C352,143 378,134 390,114 C400,96 400,72 396,54 C390,28 370,10 336,4 C290,-2 210,2 162,6 C120,10 42,10 10,54 Z",
  },
  yearend: {
    vb: "0 0 400 150",
    path: "M8,58 C4,84 4,106 10,120 C18,140 42,148 82,151 C158,155 258,154 312,149 C350,145 376,136 388,116 C398,98 398,72 394,54 C388,28 368,10 334,5 C288,-1 208,3 160,7 C118,11 40,12 8,58 Z",
  },
} as const;

type Slot = keyof typeof SIL;

function vh(slot: Slot): number {
  return Number(SIL[slot].vb.split(/\s+/)[3]);
}

/* per-slot gradient geometry — the hero flows left→right, the
   small cards carry the classic diagonal */
const GRAD: Record<Slot, { x1: number; y1: number; x2: number; y2: number }> = {
  hero: { x1: 0.02, y1: 0.12, x2: 0.98, y2: 0.82 },
  students: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  teachers: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  add: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  results: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  activity: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  news: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  gallery: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  audit: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
  yearend: { x1: 0.08, y1: 0, x2: 0.92, y2: 1 },
};

/* inner liquid sweeps, in each card's own viewBox units */
function sweep1(h: number) {
  return `M0,${(h * 0.62).toFixed(0)} C90,${(h * 0.5).toFixed(0)} 200,${(h * 0.76).toFixed(0)} 288,${(h * 0.6).toFixed(0)} C336,${(h * 0.52).toFixed(0)} 372,${(h * 0.6).toFixed(0)} 400,${(h * 0.54).toFixed(0)} L400,${h} L0,${h} Z`;
}
function sweep2(h: number) {
  return `M0,${(h * 0.78).toFixed(0)} C110,${(h * 0.68).toFixed(0)} 210,${(h * 0.88).toFixed(0)} 300,${(h * 0.76).toFixed(0)} C344,${(h * 0.7).toFixed(0)} 376,${(h * 0.76).toFixed(0)} 400,${(h * 0.72).toFixed(0)} L400,${h} L0,${h} Z`;
}

/* ============================================================
   <Blob /> — the blob painter. Renders the silhouette with a
   saturated multi-stop gradient, layered liquid sweeps, the
   diagonal specular sheen and a soft inner rim, all clipped to
   the organic shape.
   ============================================================ */
function Blob({ slot, extraWave }: { slot: Slot; extraWave?: string }) {
  const s = SIL[slot];
  const h = vh(slot);
  const g = GRAD[slot];
  const id = (n: string) => `dg4-${n}-${slot}`;
  return (
    <svg className="dg-svg" viewBox={s.vb} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id("base")} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
          <stop offset="0" style={{ stopColor: `var(--dg-${slot}-1)` }} />
          <stop offset="0.45" style={{ stopColor: `var(--dg-${slot}-2)` }} />
          <stop offset="1" style={{ stopColor: `var(--dg-${slot}-3)` }} />
        </linearGradient>
        <linearGradient id={id("sheen")} x1="0" y1="0" x2="0.55" y2="0.75">
          <stop offset="0" stopColor="rgba(255,255,255,0.38)" />
          <stop offset="0.45" stopColor="rgba(255,255,255,0.09)" />
          <stop offset="0.8" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <clipPath id={id("clip")}>
          <path d={s.path} />
        </clipPath>
      </defs>
      <path d={s.path} fill={`url(#${id("base")})`} />
      <g clipPath={`url(#${id("clip")})`}>
        <path d={sweep1(h)} fill="#FFFFFF" opacity="0.16" />
        <path d={sweep2(h)} fill="#FFFFFF" opacity="0.10" />
        <path d={sweep2(h)} transform={`translate(0,${(-h * 0.16).toFixed(0)})`} fill="#000000" opacity="0.07" />
        {extraWave ? <path d={extraWave} fill="#8AE8F2" opacity="0.28" /> : null}
        <rect x="0" y="0" width="400" height={h} fill={`url(#${id("sheen")})`} />
        <path d={s.path} fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2.6" />
      </g>
    </svg>
  );
}

/* ============================================================
   glossy 3D glyphs — chunky, saturated, with speculars
   ============================================================ */

/* the glassy two-person group (Students) */
function UsersGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 46" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg4-users" x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#E4F1FF" />
          <stop offset="1" stopColor="#BBD9F7" />
        </linearGradient>
      </defs>
      {/* back person — slightly recessed */}
      <g opacity="0.66">
        <circle cx="45.5" cy="11.5" r="8" fill="url(#dg4-users)" />
        <path d="M31,45 C31,32.5 36.5,26.5 45.5,26.5 C54.5,26.5 60,32.5 60,45 Z" fill="url(#dg4-users)" />
      </g>
      {/* front person — big and chunky */}
      <circle cx="22" cy="13" r="10" fill="url(#dg4-users)" />
      <path d="M4,46 C4,31.5 11,24.5 22,24.5 C33,24.5 40,31.5 40,46 Z" fill="url(#dg4-users)" />
      {/* speculars */}
      <ellipse cx="18.5" cy="9.5" rx="5.5" ry="3" fill="#FFFFFF" opacity="0.75" transform="rotate(-16 18.5 9.5)" />
      <ellipse cx="10" cy="34" rx="4" ry="7" fill="#FFFFFF" opacity="0.28" transform="rotate(14 10 34)" />
    </svg>
  );
}

/* the glassy necktie (Teachers) — wide, short and chunky */
function TieGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 46" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg4-tie" x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#F3E4FF" />
          <stop offset="0.5" stopColor="#DDBDF8" />
          <stop offset="1" stopColor="#B98BEE" />
        </linearGradient>
      </defs>
      {/* knot — fat diamond */}
      <path d="M4,2 L32,2 L23,14 L18,17.5 L13,14 Z" fill="url(#dg4-tie)" />
      {/* blade — tapering to the point */}
      <path
        d="M11,17.5 L25,17.5 C27.5,25 27,33 24.5,38 C23.2,40.8 21.6,43 18,44.5 C14.8,43 13.2,40.8 11.5,38 C9,33 8.5,25 11,17.5 Z"
        fill="url(#dg4-tie)"
      />
      {/* gloss */}
      <path d="M7,4 L15,4 L12.5,11 Z" fill="#FFFFFF" opacity="0.55" />
      <path d="M15,22 C14.5,28 14.8,33 16,37 C15,33 14.6,28 15,22 Z" fill="#FFFFFF" opacity="0.4" />
    </svg>
  );
}

/* the embossed plus disc (Add) */
function PlusDiscGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 66 66" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="dg4-disc" cx="36%" cy="28%" r="80%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#FFF7E6" />
          <stop offset="1" stopColor="#F3D9A8" />
        </radialGradient>
      </defs>
      <circle cx="33" cy="33" r="31" fill="url(#dg4-disc)" />
      <circle cx="33" cy="33" r="31" fill="none" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2" />
      <circle cx="33" cy="33" r="28.5" fill="none" stroke="#C26A0C" strokeOpacity="0.18" strokeWidth="1.4" />
      {/* the fat plus */}
      <path
        d="M33,16 C35.2,16 37,17.8 37,20 L37,29 L46,29 C48.2,29 50,30.8 50,33 C50,35.2 48.2,37 46,37 L37,37 L37,46 C37,48.2 35.2,50 33,50 C30.8,50 29,48.2 29,46 L29,37 L20,37 C17.8,37 16,35.2 16,33 C16,30.8 17.8,29 20,29 L29,29 L29,20 C29,17.8 30.8,16 33,16 Z"
        fill="#EFA62B"
      />
      <path d="M25,31.2 L31,31.2 L31,25 L35,25 L35,31.2 L41,31.2 L41,34.6 L35,34.6 L35,41 L31,41 L31,34.6 L25,34.6 Z" fill="#FFFFFF" opacity="0.25" />
    </svg>
  );
}

/* the ascending 3D bars (Results) */
function BarsGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 52 46" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg4-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE1E7" />
          <stop offset="1" stopColor="#FF9DB0" />
        </linearGradient>
      </defs>
      <rect x="4" y="26" width="11" height="18" rx="5" fill="url(#dg4-bar)" />
      <rect x="20.5" y="16" width="11" height="28" rx="5" fill="url(#dg4-bar)" />
      <rect x="37" y="4" width="11" height="40" rx="5" fill="url(#dg4-bar)" />
      {/* top highlights */}
      <rect x="6.5" y="28" width="6" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.8" />
      <rect x="23" y="18" width="6" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.8" />
      <rect x="39.5" y="6" width="6" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.8" />
    </svg>
  );
}

/* the chunky heartbeat (School Activity) */
function PulseGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 62 40" className={className} aria-hidden="true" focusable="false">
      <path
        d="M3,23 L15,23 L21,9 L29,35 L35,17 L40,23 L59,23"
        fill="none"
        stroke="#EAFFF6"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3,23 L15,23 L21,9 L29,35 L35,17 L40,23 L59,23"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
    </svg>
  );
}

/* the glossy shield medallion (hero) — cream ring, orange shield, white check */
function ShieldBadge({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="dg4-badge-o" cx="38%" cy="28%" r="85%">
          <stop offset="0" stopColor="#FFFEF6" />
          <stop offset="0.55" stopColor="#FFF3D8" />
          <stop offset="1" stopColor="#F5DCAC" />
        </radialGradient>
        <radialGradient id="dg4-badge-i" cx="42%" cy="30%" r="80%">
          <stop offset="0" stopColor="#FFB03C" />
          <stop offset="0.6" stopColor="#F08A1E" />
          <stop offset="1" stopColor="#D96F0A" />
        </radialGradient>
      </defs>
      <circle cx="44" cy="44" r="42" fill="url(#dg4-badge-o)" />
      <circle cx="44" cy="44" r="42" fill="none" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2.4" />
      <circle cx="44" cy="44" r="34" fill="url(#dg4-badge-i)" />
      <circle cx="44" cy="44" r="34" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
      {/* the orange shield with white check */}
      <path d="M44,21 L61,28.5 C61,44 54.5,55 44,61 C33.5,55 27,44 27,28.5 Z" fill="url(#dg4-badge-i)" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.5" />
      <path d="M31,30.5 L44,24.5 L44,61 C33.5,55 27,44 27,28.5 Z" fill="#FFD9A0" opacity="0.35" />
      <path d="M36,41.5 L41.5,47 L52,35.5" fill="none" stroke="#FFFFFF" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
      {/* specular */}
      <ellipse cx="33" cy="26" rx="16" ry="7" fill="#FFFFFF" opacity="0.55" transform="rotate(-20 33 26)" />
    </svg>
  );
}

/* the golden trophy (Latest News) */
function TrophyGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 46" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg4-trophy" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="0.55" stopColor="#F5B520" />
          <stop offset="1" stopColor="#DE8E12" />
        </linearGradient>
      </defs>
      <path d="M6,7 L6,17 C6,22.5 10.5,26 15,25.4 L13.2,21 C10.4,20.4 9,18.2 9,15 L9,10 C7.4,10.4 6.6,9.2 6,7 Z" fill="#DE8E12" opacity="0.92" />
      <path d="M40,7 L40,17 C40,22.5 35.5,26 31,25.4 L32.8,21 C35.6,20.4 37,18.2 37,15 L37,10 C38.6,10.4 39.4,9.2 40,7 Z" fill="#DE8E12" opacity="0.92" />
      <path d="M12.5,5 L33.5,5 L32.4,21 C31.9,26.5 28.2,30 23,30 C17.8,30 14.1,26.5 13.6,21 Z" fill="url(#dg4-trophy)" />
      <rect x="20.5" y="30" width="5" height="5.5" rx="1.6" fill="#E8A012" />
      <rect x="14.5" y="35.5" width="17" height="5" rx="2.4" fill="url(#dg4-trophy)" />
      <path d="M15,7 L22,7 L21,19 C20.7,21.5 19.4,23 17.5,23.5 C15.2,21 14.4,16 15,7 Z" fill="#FFFFFF" opacity="0.38" />
    </svg>
  );
}

/* the checkered racing flag (Year End) — bold 3x3 checker */
function FlagCheckGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 28" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg4-flag" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F0DDFF" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="1" width="3" height="26" rx="1.5" fill="url(#dg4-flag)" opacity="0.95" />
      <g fill="url(#dg4-flag)">
        <rect x="7.5" y="2.5" width="8" height="6.4" rx="1.6" />
        <rect x="23.5" y="2.5" width="8" height="6.4" rx="1.6" opacity="0.42" />
        <rect x="15.5" y="8.9" width="8" height="6.4" rx="1.6" opacity="0.42" />
        <rect x="7.5" y="15.3" width="8" height="6.4" rx="1.6" opacity="0.42" />
        <rect x="23.5" y="15.3" width="8" height="6.4" rx="1.6" />
        <rect x="15.5" y="21.7" width="8" height="6.4" rx="1.6" />
      </g>
    </svg>
  );
}

/* the doc + magnifier (Audit) — bold shapes */
function FileSearchGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg4-doc" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D7F5EB" />
        </linearGradient>
      </defs>
      {/* the document */}
      <path d="M8,3 L26,3 L34,11 L34,41 L8,41 Z" fill="url(#dg4-doc)" />
      <path d="M26,3 L26,11 L34,11 Z" fill="#BEE9DA" />
      <rect x="13" y="17" width="16" height="3" rx="1.5" fill="#2AA87E" opacity="0.55" />
      <rect x="13" y="23" width="11" height="3" rx="1.5" fill="#2AA87E" opacity="0.35" />
      {/* the magnifier */}
      <circle cx="29.5" cy="29.5" r="10.5" fill="#FFFFFF" opacity="0.5" />
      <circle cx="29.5" cy="29.5" r="10.5" fill="none" stroke="#2AA87E" strokeWidth="3.8" />
      <path d="M37,37 L42.5,42.5" stroke="#2AA87E" strokeWidth="4.4" strokeLinecap="round" />
    </svg>
  );
}

/* ============================================================
   small furniture
   ============================================================ */
function ArrowPill({ mini }: { mini?: boolean }) {
  return (
    <span className={mini ? "dg-arrow dg-arrow--mini" : "dg-arrow"} aria-hidden>
      <ArrowRight strokeWidth={2.8} />
    </span>
  );
}

function Dots({ className }: { className?: string }) {
  return (
    <span className={className} aria-hidden>
      <i className="dg-dot dg-dot--on" />
      <i className="dg-dot" />
      <i className="dg-dot" />
    </span>
  );
}

export function DirectorHome({ user }: { user: SessionUser }) {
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

  /* the displayed director identity — honorific stripped, as in the mockup */
  const directorName =
    (user.displayName ?? "").replace(/^(?:Mr\.|Ms\.|Mrs\.|Dr\.)\s+/i, "").trim() || "Aba Teshale";

  return (
    <div className="dg-canvas" role="region" aria-label="Director dashboard">
      {/* ============ ROW 1 — the Director profile hero ============ */}
      <div className="dg-row dg-row--1">
        <section className="dg-card dg-card--hero" aria-label="Director profile">
          <Blob slot="hero" />
          {/* the floating glossy orb on the top edge */}
          <span className="dg-orb dg-orb--hero" aria-hidden />
          {/* window-style triple dot, top right */}
          <span className="dg-triple" aria-hidden><i /><i /><i /></span>

          <div className="dg-content dg-content--hero">
            <div className="dg-hero-left">
              <h1 className="dg-name">{directorName}</h1>
              <span className="dg-meta">
                <CalendarDays strokeWidth={2.2} aria-hidden />
                <span>{dateStr}</span>
                <span aria-hidden className="dg-meta-dot">•</span>
                <span className="dg-sem">{sem}</span>
              </span>
            </div>
            {/* the glossy shield medallion riding the right side */}
            <span className="dg-medal" aria-hidden>
              <ShieldBadge />
            </span>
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
          <Blob slot="students" />
          <span className="dg-orb dg-orb--students" aria-hidden />
          <div className="dg-content dg-content--pair">
            <span className="dg-glyph dg-glyph--users" aria-hidden>
              <UsersGlyph />
            </span>
            <span className="dg-label dg-label--pair">Students</span>
            <ArrowPill />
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
          <Blob slot="teachers" />
          <span className="dg-orb dg-orb--teachers" aria-hidden />
          <div className="dg-content dg-content--pair">
            <span className="dg-glyph dg-glyph--tie" aria-hidden>
              <TieGlyph />
            </span>
            <span className="dg-label dg-label--pair">Teachers</span>
            <ArrowPill />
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
          <Blob slot="add" />
          <span className="dg-orb dg-orb--add" aria-hidden />
          <div className="dg-content dg-content--trio">
            <div className="dg-trio-head">
              <span className="dg-glyph dg-glyph--disc" aria-hidden>
                <PlusDiscGlyph />
              </span>
              <ArrowPill mini />
            </div>
            <span className="dg-label dg-label--trio">Add</span>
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
          <Blob slot="results" />
          <div className="dg-content dg-content--trio">
            <div className="dg-trio-head">
              <span className="dg-glyph dg-glyph--bars" aria-hidden>
                <BarsGlyph />
              </span>
              <ArrowPill mini />
            </div>
            <span className="dg-label dg-label--trio dg-trio-label--center">Results</span>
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
          <Blob slot="activity" />
          <div className="dg-content dg-content--trio">
            <div className="dg-trio-head">
              <span className="dg-glyph dg-glyph--pulse" aria-hidden>
                <PulseGlyph />
              </span>
              <ArrowPill mini />
            </div>
            <span className="dg-label dg-label--trio dg-label--two dg-trio-label--center">School Activity</span>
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
          {/* the cyan liquid sweep along the right edge */}
          <Blob slot="news" extraWave="M300,0 C336,30 362,90 380,170 C388,210 392,258 393,330 L400,330 L400,0 Z" />
          <span className="dg-orb dg-orb--news" aria-hidden />

          <div className="dg-content dg-content--news">
            {/* top bar — heading + live dot | See All pill */}
            <div className="dg-news-top">
              <div className="dg-news-heading">
                <span className="dg-label dg-label--news">Latest News</span>
                <span className="dg-dot-live" aria-hidden />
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
              <span className="dg-underline" aria-hidden />
            </div>

            {/* bottom rail — the golden trophy on its glass capsule + dots */}
            <div className="dg-news-foot">
              <span className="dg-trophy" aria-hidden>
                <TrophyGlyph />
              </span>
              <Dots className="dg-dots" />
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
          <Blob slot="gallery" />
          <span className="dg-orb dg-orb--gallery" aria-hidden />

          <div className="dg-content dg-content--gallery">
            {/* top bar — icon tile + label | arrow */}
            <div className="dg-gallery-top">
              <div className="dg-gallery-heading">
                <span className="dg-tile" aria-hidden>
                  <Images strokeWidth={2.1} />
                </span>
                <span className="dg-label dg-label--gallery">Gallery</span>
              </div>
              <ArrowPill mini />
            </div>

            {/* two real gallery photographs, side-by-side, glossy frames */}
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
              <Dots className="dg-dots" />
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
          <Blob slot="audit" />
          <div className="dg-content dg-content--pill">
            <span className="dg-glyph dg-glyph--audit" aria-hidden>
              <FileSearchGlyph />
            </span>
            <span className="dg-label dg-label--pill">Audit</span>
            <ArrowPill />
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
          <Blob slot="yearend" />
          <div className="dg-content dg-content--pill">
            <span className="dg-glyph dg-glyph--flag" aria-hidden>
              <FlagCheckGlyph />
            </span>
            <span className="dg-label dg-label--pill">Year End</span>
            <ArrowPill />
          </div>
        </div>
      </div>
    </div>
  );
}
