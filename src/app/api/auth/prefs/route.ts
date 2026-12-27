import { db } from "@/lib/db";
import { requireUser, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";

/* Per-user UI preferences, persisted as JSON on User.prefsJson.
   GET returns the parsed object (unknown/corrupt blobs come back as {}),
   PUT merges a partial object over the stored one. Only the keys the
   Settings console actually renders are accepted — anything else is a
   400 so shape drift fails loudly instead of persisting junk. */

const PREF_KEYS = ["results", "announcements", "events", "messages", "attendance", "weekly"] as const;
type PrefKey = (typeof PREF_KEYS)[number];
type Prefs = Partial<Record<PrefKey, boolean>>;

function parsePrefs(raw: string | null | undefined): Prefs {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const src = parsed as Record<string, unknown>;
    const out: Prefs = {};
    for (const k of PREF_KEYS) {
      if (typeof src[k] === "boolean") out[k] = src[k] as boolean;
    }
    return out;
  } catch {
    return {};
  }
}

export const GET = route(async () => {
  const user = await requireUser();
  const row = await db.user.findUnique({ where: { id: user.id }, select: { prefsJson: true } });
  return ok({ prefs: parsePrefs(row?.prefsJson) });
});

export const PUT = route(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson<Record<string, unknown>>(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Invalid preferences body");
  }
  for (const [k, v] of Object.entries(body)) {
    if (!(PREF_KEYS as readonly string[]).includes(k)) {
      throw new ApiError(400, `Unknown preference: ${k}`);
    }
    if (typeof v !== "boolean") {
      throw new ApiError(400, `Preference "${k}" must be a boolean`);
    }
  }
  const row = await db.user.findUnique({ where: { id: user.id }, select: { prefsJson: true } });
  const merged: Prefs = { ...parsePrefs(row?.prefsJson), ...(body as Prefs) };
  const saved = await db.user.update({
    where: { id: user.id },
    data: { prefsJson: JSON.stringify(merged) },
  });
  return ok({ prefs: parsePrefs(saved.prefsJson) });
});
