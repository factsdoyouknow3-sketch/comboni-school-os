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
    path: "M10,66 C8,32 28,12 64,8 C104,4 148,11 184,8 C212,6 238,12 262,10 C288,7 310,2 338,5 C368,9 392,28 394,56 C396,82 388,102 362,112 C300,125 178,121 106,118 C44,115 12,102 10,66 Z",
  },
  students: {
    vb: "0 0 400 350",
    path: "M22,140 C10,200 12,258 26,296 C40,332 84,352 146,356 C224,360 308,342 344,326 C378,311 398,282 397,234 C396,182 386,128 366,86 C346,44 312,14 262,6 C210,-2 152,10 106,34 C60,58 34,80 22,140 Z",
  },
  teachers: {
    vb: "0 0 400 350",
    path: "M14,150 C4,214 8,274 22,306 C36,336 74,350 138,346 C214,342 286,354 332,336 C372,320 398,288 399,240 C400,186 390,126 368,84 C346,42 300,6 246,8 C192,10 150,32 116,66 C82,100 24,86 14,150 Z",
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

/* per-slot gradient geometry — the hero pours diagonally like the
   mockup (lighter at the top-left, deeper toward the bottom-right),
   the small cards carry the classic diagonal */
const GRAD: Record<Slot, { x1: number; y1: number; x2: number; y2: number }> = {
  hero: { x1: 0.12, y1: 0.08, x2: 0.88, y2: 0.92 },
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
        {/* the soft-focus filter — keeps the wave bands liquid but
           still clearly layered, like the mockup */}
        <filter id={id("soft")} x="-8%" y="-8%" width="116%" height="116%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>
      <path d={s.path} fill={`url(#${id("base")})`} />
      <g clipPath={`url(#${id("clip")})`}>
        <path d={sweep1(h)} fill="#FFFFFF" opacity="0.24" filter={`url(#${id("soft")})`} />
        <path d={sweep2(h)} fill="#FFFFFF" opacity="0.15" filter={`url(#${id("soft")})`} />
        <path d={sweep2(h)} transform={`translate(0,${(-h * 0.16).toFixed(0)})`} fill="#000000" opacity="0.09" filter={`url(#${id("soft")})`} />
        {/* the faint contour line along the wave crest — the subtle
           layered texture line the mockup carries inside every card */}
        <path
          d={sweep1(h)}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.20"
          strokeWidth="2.2"
          filter={`url(#${id("soft")})`}
        />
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

/* the glass plus disc (Add) — a frosted translucent white circle
   carrying a plain white plus, exactly as the mockup draws it */
function PlusDiscGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 66 66" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="dg4-disc" cx="36%" cy="28%" r="80%">
          <stop offset="0" stopColor="rgba(255,255,255,0.5)" />
          <stop offset="0.6" stopColor="rgba(255,255,255,0.26)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.15)" />
        </radialGradient>
      </defs>
      <circle cx="33" cy="33" r="30" fill="url(#dg4-disc)" />
      <circle cx="33" cy="33" r="30" fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="2.2" />
      {/* the white plus */}
      <path
        d="M33,18 C35.2,18 37,19.8 37,22 L37,29 L44,29 C46.2,29 48,30.8 48,33 C48,35.2 46.2,37 44,37 L37,37 L37,44 C37,46.2 35.2,48 33,48 C30.8,48 29,46.2 29,44 L29,37 L22,37 C19.8,37 18,35.2 18,33 C18,30.8 19.8,29 22,29 L29,29 L29,22 C29,19.8 30.8,18 33,18 Z"
        fill="#FFFFFF"
      />
      {/* top rim gloss */}
      <ellipse cx="26" cy="21" rx="11" ry="4.5" fill="#FFFFFF" opacity="0.4" transform="rotate(-18 26 21)" />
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

/* the glassy hero medallion — a lighter translucent disc with a white
   outlined shield + check, as drawn in the mockup */
function ShieldBadge({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 72" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="dg4-badge-o" cx="38%" cy="26%" r="85%">
          <stop offset="0" stopColor="rgba(255,255,255,0.55)" />
          <stop offset="0.6" stopColor="rgba(255,246,230,0.30)" />
          <stop offset="1" stopColor="rgba(255,235,205,0.18)" />
        </radialGradient>
      </defs>
      <circle cx="36" cy="36" r="33" fill="url(#dg4-badge-o)" />
      <circle cx="36" cy="36" r="33" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="2.6" />
      <circle cx="36" cy="36" r="29" fill="none" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.2" />
      {/* the white outlined shield with the check */}
      <path
        d="M36,18.5 L51,25 C51,38.5 45.5,48.5 36,54 C26.5,48.5 21,38.5 21,25 Z"
        fill="rgba(255,255,255,0.16)"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M28.5,34 L34,39.5 L44,29" fill="none" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      {/* top rim gloss */}
      <ellipse cx="28" cy="19" rx="15" ry="5.5" fill="#FFFFFF" opacity="0.35" transform="rotate(-18 28 19)" />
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

/* the mosaic glyph (Year End) — a frosted tile carrying a grid of
   little squares, some bright some dim, as drawn in the mockup */
function FlagCheckGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="dg4-tile" cx="36%" cy="26%" r="85%">
          <stop offset="0" stopColor="rgba(255,255,255,0.45)" />
          <stop offset="0.6" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.13)" />
        </radialGradient>
      </defs>
      <rect x="3" y="3" width="38" height="38" rx="12" fill="url(#dg4-tile)" />
      <rect x="3" y="3" width="38" height="38" rx="12" fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.8" />
      {/* the 3x3 mosaic — the light mockup's pixelated block */}
      <g className="dg4-year-light" fill="#FFFFFF">
        <rect x="11" y="11" width="6.4" height="6.4" rx="1.6" opacity="0.95" />
        <rect x="19" y="11" width="6.4" height="6.4" rx="1.6" opacity="0.45" />
        <rect x="27" y="11" width="6.4" height="6.4" rx="1.6" opacity="0.9" />
        <rect x="11" y="19" width="6.4" height="6.4" rx="1.6" opacity="0.5" />
        <rect x="19" y="19" width="6.4" height="6.4" rx="1.6" opacity="0.95" />
        <rect x="27" y="19" width="6.4" height="6.4" rx="1.6" opacity="0.4" />
        <rect x="11" y="27" width="6.4" height="6.4" rx="1.6" opacity="0.9" />
        <rect x="19" y="27" width="6.4" height="6.4" rx="1.6" opacity="0.4" />
        <rect x="27" y="27" width="6.4" height="6.4" rx="1.6" opacity="0.95" />
      </g>
      {/* the </> terminal marks — the dark mockup's glyph */}
      <g className="dg4-year-dark" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17,16 L11,22 L17,28" />
        <path d="M27,16 L33,22 L27,28" />
        <path d="M24,14 L20,30" />
      </g>
    </svg>
  );
}

/* the doc + magnifier (Audit) — bold shapes on a frosted tile */
function FileSearchGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="dg4-tile-a" cx="36%" cy="26%" r="85%">
          <stop offset="0" stopColor="rgba(255,255,255,0.45)" />
          <stop offset="0.6" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.13)" />
        </radialGradient>
      </defs>
      <rect x="3" y="3" width="38" height="38" rx="12" fill="url(#dg4-tile-a)" />
      <rect x="3" y="3" width="38" height="38" rx="12" fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.8" />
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
      {/* ============ ROW 0 — the welcome slate (light mockup only) ============ */}
      <section className="dg-welcome" aria-label="Welcome">
        <h2 className="dg-welcome-h">Welcome, {directorName}</h2>
        <p className="dg-welcome-sub">Always more, always better.</p>
      </section>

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
            {/* top bar — icon + heading + live dot | See All pill */}
            <div className="dg-news-top">
              <div className="dg-news-heading">
                <span className="dg-news-icon" aria-hidden>
                  <Newspaper strokeWidth={2.2} />
                </span>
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
