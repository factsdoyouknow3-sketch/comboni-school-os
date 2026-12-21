import { db } from "@/lib/db";
import { requireRole, readJson } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";
import { getConductRules, resetConductCache, sanitizeConductRules, DEFAULT_CONDUCT, type ConductRules } from "@/lib/conduct";

/**
 * CONDUCT SEVERITY RULES — the Director-owned weights that turn
 * severity tiers into a conduct score (starting score − weights).
 * GET → live rules + defaults for comparison
 * PUT → validate, persist, audit; resets the cache so report cards
 *       and School Pulse immediately read the new weights.
 */
export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const rules = await getConductRules();
  const row = await db.schoolSetting.findUnique({ where: { key: "conduct" } });
  return ok({ rules, defaults: DEFAULT_CONDUCT, updatedAt: row?.updatedAt?.toISOString() ?? null, customized: !!row });
});

export const PUT = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<Partial<ConductRules>>(req);
  const rules = sanitizeConductRules(body);
  await db.schoolSetting.upsert({
    where: { key: "conduct" },
    create: { key: "conduct", valueJson: JSON.stringify(rules) },
    update: { valueJson: JSON.stringify(rules) },
  });
  resetConductCache();
  await audit(
    user.id,
    "CONDUCT_CONFIG",
    "SchoolSetting",
    "conduct",
    `Starting score ${rules.startingScore} · tiers ${rules.tiers.map((t) => `${t.key} −${t.weight}`).join(" · ")}`,
  );
  return ok({ rules });
});
