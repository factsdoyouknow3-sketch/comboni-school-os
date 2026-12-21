import { db } from "@/lib/db";

/**
 * DIRECTOR-OWNED SCHOOL RULES — grading bands, pass mark, attendance late
 * credit and the rank tie-breaker. Stored as one JSON row in SchoolSetting
 * (key "grading"); read through a short TTL cache so every report card,
 * gradebook and ranking surface renders from the same live rule set.
 * When absent, the school runs on the historical defaults below, so a
 * fresh install renders identically to the pre-settings era.
 */

export type GradingBand = { min: number; label: string };

export type GradingRules = {
  passMark: number; // minimum average to pass the semester (E band floor)
  bands: GradingBand[]; // descending min thresholds, first match wins
  lateCredit: number; // 0..1 — how much of a LATE day counts as present
  rankTieBreak: "roll" | "none"; // break average ties by roll number
};

export const DEFAULT_GRADING: GradingRules = {
  passMark: 50,
  bands: [
    { min: 90, label: "A — Excellent" },
    { min: 80, label: "B — Very good" },
    { min: 70, label: "C — Good" },
    { min: 60, label: "D — Satisfactory" },
    { min: 50, label: "E — Pass" },
    { min: 0, label: "F — Needs support" },
  ],
  lateCredit: 0.5,
  rankTieBreak: "none",
};

let cache: { v: GradingRules; at: number } | null = null;
const TTL = 20_000;

export async function getGradingRules(): Promise<GradingRules> {
  if (cache && Date.now() - cache.at < TTL) return cache.v;
  let v = DEFAULT_GRADING;
  try {
    const row = await db.schoolSetting.findUnique({ where: { key: "grading" } });
    if (row) {
      const parsed = JSON.parse(row.valueJson) as Partial<GradingRules>;
      v = {
        ...DEFAULT_GRADING,
        ...parsed,
        bands:
          Array.isArray(parsed.bands) && parsed.bands.length >= 2
            ? parsed.bands
                .filter((b) => typeof b?.min === "number" && typeof b?.label === "string" && b.label.trim().length > 0)
                .sort((a, b) => b.min - a.min)
            : DEFAULT_GRADING.bands,
        lateCredit: typeof parsed.lateCredit === "number" ? Math.min(1, Math.max(0, parsed.lateCredit)) : DEFAULT_GRADING.lateCredit,
        rankTieBreak: parsed.rankTieBreak === "roll" ? "roll" : "none",
        passMark: typeof parsed.passMark === "number" ? Math.min(100, Math.max(0, Math.round(parsed.passMark))) : DEFAULT_GRADING.passMark,
      };
    }
  } catch {
    v = DEFAULT_GRADING;
  }
  cache = { v, at: Date.now() };
  return v;
}

export function resetGradingCache() {
  cache = null;
}

/** First band whose min the score clears — the report card band label. */
export function bandFor(score: number, rules: GradingRules): string {
  for (const b of rules.bands) if (score >= b.min) return b.label;
  return rules.bands[rules.bands.length - 1]?.label ?? "—";
}

/** Sanitize a candidate rule set arriving from the Director UI. */
export function sanitizeRules(input: Partial<GradingRules> | null | undefined): GradingRules {
  const base = { ...DEFAULT_GRADING, ...(input ?? {}) } as GradingRules;
  const bands = (Array.isArray(base.bands) ? base.bands : [])
    .filter((b) => typeof b?.min === "number" && Number.isFinite(b.min) && typeof b?.label === "string" && b.label.trim().length > 0 && b.label.length <= 40)
    .map((b) => ({ min: Math.min(100, Math.max(0, Math.round(b.min))), label: b.label.trim() }))
    .sort((a, b) => b.min - a.min)
    .slice(0, 8);
  return {
    passMark: Math.min(100, Math.max(0, Math.round(Number(base.passMark) || 0))),
    bands: bands.length >= 2 ? bands : DEFAULT_GRADING.bands,
    lateCredit: Math.min(1, Math.max(0, Number(base.lateCredit) ?? DEFAULT_GRADING.lateCredit)),
    rankTieBreak: base.rankTieBreak === "roll" ? "roll" : "none",
  };
}
