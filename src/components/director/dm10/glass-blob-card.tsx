"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ============================================================
   DIRECTOR MODE v10 — NEBULA GLASS — the blob card.
   One reusable multi-layered liquid-glass tile. The CSS
   (.dm-blob) paints all five material layers; this component
   adds the hue world, the asymmetric organic corner radii,
   the spring entrance and the tactile press. Content sits in
   a positioned wrapper so it always paints above the silk.
   ============================================================ */

export type BlobVariant =
  | "students" | "teachers" | "add" | "results" | "activity"
  | "news" | "gallery" | "audit" | "yearend";

export function GlassBlobCard({
  variant,
  label,
  onClick,
  radius = "28px",
  minH,
  delay = 0,
  row = false,
  className,
  contentClassName,
  children,
}: {
  variant: BlobVariant;
  /** full aria description of where the card leads */
  label: string;
  onClick: () => void;
  /** asymmetric organic corners, e.g. "30px 40px 28px 32px" */
  radius?: string;
  minH?: number;
  /** spring entrance delay in seconds */
  delay?: number;
  /** horizontal pill layout (row 4 governance capsules) */
  row?: boolean;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const style: CSSProperties = { borderRadius: radius };
  if (minH != null) style.minHeight = minH;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 330, damping: 26 }}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      whileHover={reduce ? undefined : { y: -3 }}
      className={cn("dm-blob", `dm-v-${variant}`, "w-full", row && "dm-blob--row", className)}
      style={style}
    >
      <div className={cn("relative z-[2] flex h-full w-full flex-col", contentClassName)}>
        {children}
      </div>
    </motion.button>
  );
}
