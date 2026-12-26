"use client";

import { ArrowRight, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================
   DIRECTOR MODE v10 — NEBULA GLASS — shared atoms.
   The small engineered pieces every card is built from:
   orbital spheres, arrow affordances, pagination dots,
   the ECG mark, the ascending bars and the trophy well.
   ============================================================ */

/* ---------- the orbital spheres (satellites) ----------
   A 3D-shaded sphere: specular dot + mid-tone body +
   dark crescent shadow + matching outer halo. Pure CSS —
   one radial pair, zero filters, anchored by the caller. */
export type OrbTone =
  | "violet" | "lavender" | "periwinkle" | "amber" | "mint" | "magenta" | "gold";

const ORB_TONES: Record<OrbTone, { light: string; mid: string; deep: string; halo: string }> = {
  violet: { light: "#efe6ff", mid: "#8b5cf6", deep: "#3b1d8a", halo: "rgba(139, 92, 246, 0.55)" },
  lavender: { light: "#f4f0ff", mid: "#c4b5fd", deep: "#6d28d9", halo: "rgba(196, 181, 253, 0.5)" },
  periwinkle: { light: "#e6f2ff", mid: "#60a5fa", deep: "#1d4ed8", halo: "rgba(96, 165, 250, 0.5)" },
  amber: { light: "#fff4d6", mid: "#fbbf24", deep: "#92400e", halo: "rgba(251, 191, 36, 0.5)" },
  mint: { light: "#e6fffa", mid: "#2dd4bf", deep: "#0f766e", halo: "rgba(45, 212, 191, 0.5)" },
  magenta: { light: "#ffe9fb", mid: "#e879f9", deep: "#86198f", halo: "rgba(232, 121, 249, 0.5)" },
  gold: { light: "#fff7e0", mid: "#fcd34d", deep: "#b45309", halo: "rgba(252, 211, 77, 0.5)" },
};

export function OrbitalSphere({ tone = "violet", size = 16, className, style }: {
  tone?: OrbTone;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const t = ORB_TONES[tone];
  return (
    <span
      aria-hidden
      className={cn("dm-orb", className)}
      style={{
        width: size,
        height: size,
        background: [
          `radial-gradient(circle at 30% 26%, #ffffff 0%, rgba(255,255,255,0) 15%)`,
          `radial-gradient(circle at 32% 28%, ${t.light} 0%, ${t.mid} 46%, ${t.deep} 84%)`,
        ].join(", "),
        boxShadow: `0 0 10px ${t.halo}, inset 2px 3px 4px rgba(2, 1, 10, 0.28)`,
        ...style,
      }}
    />
  );
}

/* ---------- the arrow affordance ----------
   A soft-translucent disc with a light rim carrying a
   crisp white arrow. Sized by the caller. */
export function ArrowDisc({ size = 30, iconSize = 14, className }: { size?: number; iconSize?: number; className?: string }) {
  return (
    <span aria-hidden className={cn("dm-arrow", className)} style={{ width: size, height: size }}>
      <ArrowRight width={iconSize} height={iconSize} strokeWidth={2.6} />
    </span>
  );
}

/* ---------- pagination dots ----------
   One bright active dot + translucent muted siblings. */
export function PageDots({ active = 0, count = 3, className }: { active?: number; count?: number; className?: string }) {
  return (
    <span aria-hidden className={cn("dm-dots", className)}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={cn("dm-dot", i !== active && "dm-dot--off")} />
      ))}
    </span>
  );
}

/* ---------- the ECG heartbeat mark ---------- */
export function EcgLine({ className, width = 46, height = 20 }: { className?: string; width?: number; height?: number }) {
  return (
    <svg aria-hidden className={cn("dm-ecg", className)} viewBox="0 0 48 20" width={width} height={height} fill="none">
      <path
        d="M1 12 H9 L13 4 L18 17 L22 8 L25 12 H32 L35 9 L39 14 L43 11 H47"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ---------- the ascending three-bar chart mark ---------- */
export function MiniBars({ heights = [8, 13, 18], className }: { heights?: number[]; className?: string }) {
  return (
    <span aria-hidden className={cn("dm-bars", className)}>
      {heights.map((h, i) => (
        <i key={i} style={{ height: h }} />
      ))}
    </span>
  );
}

/* ---------- the recessed gold trophy emblem ---------- */
export function TrophyWell({ size = 17 }: { size?: number }) {
  return (
    <span aria-hidden className="dm-trophy-well">
      <Trophy className="dm-trophy" width={size} height={size} strokeWidth={2.1} />
    </span>
  );
}
