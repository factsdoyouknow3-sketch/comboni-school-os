/**
 * REALTIME BROADCASTER — Pusher (cloud) first, internal service fallback.
 *
 * Fire-and-forget push notifications. NEVER blocks and NEVER throws
 * inside an API route: every failure is logged as a one-line warning
 * and the client's existing polling intervals catch the change up
 * (polling stays the ultimate fallback / reconnect catch-up).
 *
 * Two transports:
 *   1. Pusher REST (Vercel + any cloud host): when PUSHER_APP_ID/KEY/
 *      SECRET are set, events go to private-user:{id} / private-school
 *      channels via api-<cluster>.pusher.com. The browser side signs
 *      subscriptions through /api/pusher/auth.
 *   2. Legacy internal socket.io service (:3003, the Z.ai preview
 *      deployment): kept as the automatic fallback, unchanged.
 */

import { createHash, createHmac } from "crypto";

const REALTIME_URL = process.env.REALTIME_INTERNAL_URL ?? "http://localhost:3003/internal/broadcast";
const REALTIME_SECRET = process.env.REALTIME_SECRET ?? "comboni-dev-realtime-secret";

const PUSHER_APP_ID = process.env.PUSHER_APP_ID;
const PUSHER_KEY = process.env.PUSHER_APP_KEY ?? process.env.PUSHER_KEY;
const PUSHER_SECRET = process.env.PUSHER_APP_SECRET ?? process.env.PUSHER_SECRET;
const PUSHER_CLUSTER = process.env.PUSHER_CLUSTER ?? "eu";

/** The personal room of a user (joined by the realtime service after /api/auth/me validation). */
export function roomUser(userId: string): string {
  return `user:${userId}`;
}

/** The school-wide room — every authenticated socket joins it. */
export function roomSchool(): string {
  return "school";
}

/* ---------------- Pusher REST trigger (no SDK needed) ----------------
 * POST https://api-<cluster>.pusher.com/apps/<id>/events with an HMAC-
 * SHA256 signature over "POST\n<path>\n<sorted query params>", where the
 * MD5 of the JSON body is one of the signed params. Documented at
 * https://pusher.com/docs/channels/library_auth_reference/rest-api/
 */
function pusherTrigger(channels: string[], event: string, payload: object): void {
  const appId = PUSHER_APP_ID ?? "";
  const key = PUSHER_KEY ?? "";
  const secret = PUSHER_SECRET ?? "";
  // Single-event body: an OBJECT at the root (the array form is only for
  // batched events). `data` must be a JSON-encoded string.
  const body = JSON.stringify({ name: event, channels, data: JSON.stringify(payload) });
  const path = `/apps/${appId}/events`;
  const authTimestamp = Math.floor(Date.now() / 1000);
  const bodyMd5 = createHash("md5").update(body).digest("hex");
  const query = `auth_key=${key}&auth_timestamp=${authTimestamp}&auth_version=1.0&body_md5=${bodyMd5}`;
  const signature = createHmac("sha256", secret).update(`POST\n${path}\n${query}`).digest("hex");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  fetch(`https://api-${PUSHER_CLUSTER}.pusher.com${path}?${query}&auth_signature=${signature}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) console.warn(`[realtime] pusher trigger failed with HTTP ${res.status} (falling back to polling)`);
    })
    .catch((err: unknown) => {
      // polling is the fallback — a dead realtime service must never break an API route
      console.warn(
        "[realtime] pusher trigger failed (falling back to polling):",
        err instanceof Error ? err.message : String(err),
      );
    })
    .finally(() => clearTimeout(timer));
}

/**
 * Push `event` with `payload` to every room in `rooms`. Best-effort,
 * never throws — errors only warn and polling carries the update.
 */
export function broadcast(rooms: string[], event: string, payload?: object): void {
  const uniqueRooms = [...new Set(rooms.filter((r) => typeof r === "string" && r.length > 0))];
  if (uniqueRooms.length === 0) return;

  if (PUSHER_APP_ID && PUSHER_KEY && PUSHER_SECRET) {
    pusherTrigger(uniqueRooms.map((r) => `private-${r}`), event, payload ?? {});
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  fetch(REALTIME_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-realtime-secret": REALTIME_SECRET },
    body: JSON.stringify({ rooms: uniqueRooms, event, payload: payload ?? {} }),
    signal: controller.signal,
  })
    .catch((err: unknown) => {
      // polling is the fallback — a dead realtime service must never break an API route
      console.warn(
        "[realtime] broadcast failed (falling back to polling):",
        err instanceof Error ? err.message : String(err),
      );
    })
    .finally(() => clearTimeout(timer));
}
