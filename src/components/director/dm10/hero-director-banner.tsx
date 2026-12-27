"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Crown, ShieldCheck } from "lucide-react";
import { OrbitalSphere, PageDots } from "./atoms";

/* ============================================================
   DIRECTOR MODE v10 — NEBULA GLASS — the hero banner.
   A wide organic wave banner: deep royal violet body, a
   luminous peach-champagne sweep across the right third,
   gold crown, the Director's full name, the compact date
   row, pagination dots and a lavender shield-check badge —
   with a lavender satellite hovering over the left curve.
   ============================================================ */
export function HeroDirectorBanner({ fullName, dateLabel, termLabel, delay = 0.05 }: {
  fullName: string;
  dateLabel: string;
  termLabel: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 320, damping: 26 }}
      aria-label="Director banner"
      className="dm-hero-wrap"
    >
      {/* the lavender satellite, orbiting above the left curve */}
      <OrbitalSphere tone="lavender" size={20} className="-top-[9px] left-[38px]" />

      <div className="dm-hero">
        {/* the wave choreography — champagne sweep + violet silk */}
        <svg className="dm-hero-waves" viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="dmGoldWave" x1="0" y1="0" x2="1" y2="0.9">
              <stop offset="0" stopColor="#fde68a" />
              <stop offset="0.52" stopColor="#f59e0b" />
              <stop offset="1" stopColor="#c084fc" />
            </linearGradient>
          </defs>
          {/* the sweeping warm wave across the right third */}
          <path
            fill="url(#dmGoldWave)"
            opacity="0.92"
            d="M258,0 C294,5 306,34 322,64 C340,98 368,116 400,124 L400,0 Z"
          />
          <path
            fill="none"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="1.3"
            d="M258,0 C294,5 306,34 322,64 C340,98 368,116 400,124"
          />
          {/* the translucent violet silk ribbon across the lower third */}
          <path
            fill="rgba(167,139,250,0.24)"
            d="M0,190 L0,150 C56,138 92,166 150,160 C210,154 238,128 292,134 C334,139 368,158 400,148 L400,190 Z"
          />
          <path
            fill="none"
            stroke="rgba(255,255,255,0.26)"
            strokeWidth="1.1"
            d="M0,150 C56,138 92,166 150,160 C210,154 238,128 292,134 C334,139 368,158 400,148"
          />
        </svg>

        <div className="relative z-[2] flex h-full min-h-[164px] flex-col p-5">
          {/* crown left · pagination dots right */}
          <div className="flex items-start justify-between">
            <span className="dm-crown" aria-hidden>
              <Crown className="h-[21px] w-[21px]" strokeWidth={2.1} />
            </span>
            <PageDots active={0} className="mt-2 mr-1" />
          </div>

          {/* the name + the compact date row */}
          <div className="mt-auto pr-24">
            <h1 className="dm-hero-title">{fullName}</h1>
            <p className="dm-hero-meta">
              <CalendarDays className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden />
              {dateLabel} • {termLabel}
            </p>
          </div>

          {/* the lavender shield-check badge */}
          <span className="dm-shield" aria-hidden>
            <ShieldCheck className="h-[15px] w-[15px]" strokeWidth={2.2} />
          </span>
        </div>
      </div>
    </motion.section>
  );
}
