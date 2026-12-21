import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";
import { getGradingRules, resetGradingCache, sanitizeRules, type GradingRules } from "@/lib/grading";

/**
 * GRADING, RANKS & ATTENDANCE RULES — the Director-owned rule set that
 * every report card, gradebook and ranking reads (lib/grading).
 * GET  → the live rules + the historical defaults for comparison
 * PUT  → validate, persist and audit a new rule set; resets the cache
 *       so every subsequent report-card fetch renders the new bands
 */
export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const rules = await getGradingRules();
  const row = await db.schoolSetting.findUnique({ where: { key: "grading" } });
  return ok({
    rules,
    defaults: (await import("@/lib/grading")).DEFAULT_GRADING,
    updatedAt: row?.updatedAt?.toISOString() ?? null,
    customized: !!row,
  });
});

export const PUT = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<Partial<GradingRules>>(req);
  const rules = sanitizeRules(body);
  await db.schoolSetting.upsert({
    where: { key: "grading" },
    create: { key: "grading", valueJson: JSON.stringify(rules) },
    update: { valueJson: JSON.stringify(rules) },
  });
  resetGradingCache();
  await audit(
    user.id,
    "GRADING_UPDATE",
    "SchoolSetting",
    "grading",
    `pass mark ${rules.passMark} · ${rules.bands.length} bands · late credit ${Math.round(rules.lateCredit * 100)}% · tie-break ${rules.rankTieBreak}`,
  );
  return ok({ rules });
});
