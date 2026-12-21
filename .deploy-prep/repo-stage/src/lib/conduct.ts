import { db } from "@/lib/db";

// ---------- Director-owned conduct severity rules ----------
// Mirrors the shape/pattern of lib/grading.ts: a single SchoolSetting
// row (key "conduct") read through a TTL cache so every surface —
// report cards, School Pulse, the Students area — sees one truth.

export type ConductTier = {
  key: string; // "MINOR" | "MODERATE" | "MAJOR" | "SEVERE"
  label: string; // "Minor"
  weight: number; // points deducted from the starting score per active tick
};

export type ConductRules = {
  startingScore: number; // usually 100
  tiers: ConductTier[]; // ascending severity order
};

export const DEFAULT_CONDUCT: ConductRules = {
  startingScore: 100,
  tiers: [
    { key: "MINOR", label: "Minor", weight: 2 },
    { key: "MODERATE", label: "Moderate", weight: 5 },
    { key: "MAJOR", label: "Major", weight: 10 },
    { key: "SEVERE", label: "Severe", weight: 20 },
  ],
};

let cache: { rules: ConductRules; at: number } | null = null;
const TTL = 20_000;

export function resetConductCache() {
  cache = null;
}

export async function getConductRules(): Promise<ConductRules> {
  if (cache && Date.now() - cache.at < TTL) return cache.rules;
  let rules = DEFAULT_CONDUCT;
  try {
    const row = await db.schoolSetting.findUnique({ where: { key: "conduct" } });
    if (row) rules = sanitizeConductRules(JSON.parse(row.valueJson));
  } catch {
    rules = DEFAULT_CONDUCT;
  }
  cache = { rules, at: Date.now() };
  return rules;
}

/** Validate + clamp a rule set coming from the Director editor. */
export function sanitizeConductRules(input: unknown): ConductRules {
  const raw = (input ?? {}) as Partial<ConductRules>;
  const starting = Math.min(100, Math.max(50, Math.round(Number(raw.startingScore ?? 100))));
  const tiersIn = Array.isArray(raw.tiers) ? raw.tiers.slice(0, 6) : [];
  const tiers: ConductTier[] = [];
  for (const t of tiersIn) {
    const key = String((t as ConductTier).key ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 12);
    const label = String((t as ConductTier).label ?? "").trim().slice(0, 18);
    const weight = Math.min(50, Math.max(0, Math.round(Number((t as ConductTier).weight ?? 0))));
    if (!key || !label) continue;
    if (tiers.some((x) => x.key === key)) continue;
    tiers.push({ key, label, weight });
  }
  if (!tiers.length) return { ...DEFAULT_CONDUCT };
  tiers.sort((a, b) => a.weight - b.weight);
  return { startingScore: starting, tiers };
}

export function tierFor(rules: ConductRules, key: string): ConductTier | null {
  return rules.tiers.find((t) => t.key === key.toUpperCase()) ?? null;
}

// ---------- the score ----------
/**
 * Conduct score: startingScore minus the summed weights of ACTIVE
 * records — explainable, never a black box. Floor 0.
 */
export function conductScore(records: { severity: string; status: string }[], rules: ConductRules): number {
  let deduction = 0;
  for (const r of records) {
    if (r.status !== "ACTIVE") continue;
    const tier = tierFor(rules, r.severity);
    deduction += tier?.weight ?? 0;
  }
  return Math.max(0, Math.round((rules.startingScore - deduction) * 10) / 10);
}

export type ConductBand = { label: string; tone: "success" | "info" | "warning" | "danger" };

/** The student-facing band for a conduct score. */
export function conductBand(score: number, startingScore = 100): ConductBand {
  const rel = score / Math.max(1, startingScore);
  if (rel >= 0.95) return { label: "Exemplary", tone: "success" };
  if (rel >= 0.85) return { label: "Commendable", tone: "success" };
  if (rel >= 0.7) return { label: "Good", tone: "info" };
  if (rel >= 0.5) return { label: "Needs Attention", tone: "warning" };
  return { label: "Serious Concern", tone: "danger" };
}

/** Student-facing projection: strips internal notes + raw ids. */
export function conductForStudent(records: { id: string; date: Date; severity: string; reason: string; status: string }[], rules: ConductRules) {
  const active = records.filter((r) => r.status === "ACTIVE");
  return {
    score: conductScore(records, rules),
    band: conductBand(conductScore(records, rules), rules.startingScore),
    counts: {
      minor: active.filter((r) => r.severity === "MINOR").length,
      moderate: active.filter((r) => r.severity === "MODERATE").length,
      major: active.filter((r) => r.severity === "MAJOR").length,
      severe: active.filter((r) => r.severity === "SEVERE").length,
      total: active.length,
    },
    records: active
      .map((r) => ({ id: r.id, date: r.date, severity: r.severity, reason: r.reason }))
      .sort((a, b) => b.date.getTime() - a.date.getTime()),
  };
}

/** Severity tone used by every pill renderer. */
export function severityTone(key: string): "info" | "warning" | "danger" {
  if (key === "MINOR") return "info";
  if (key === "MODERATE") return "warning";
  return "danger";
}
