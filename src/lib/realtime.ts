/**
 * REALTIME BROADCASTER — main app → realtime service (:3003).
 *
 * Fire-and-forget push notifications. NEVER blocks and NEVER throws
 * inside an API route: every failure is logged as a one-line warning
 * and the client's existing polling intervals catch the change up
 * (polling stays the ultimate fallback / reconnect catch-up).
 */

const REALTIME_URL = process.env.REALTIME_INTERNAL_URL ?? "http://localhost:3003/internal/broadcast";
const REALTIME_SECRET = process.env.REALTIME_SECRET ?? "comboni-dev-realtime-secret";

/** The personal room of a user (joined by the realtime service after /api/auth/me validation). */
export function roomUser(userId: string): string {
  return `user:${userId}`;
}

/** The school-wide room — every authenticated socket joins it. */
export function roomSchool(): string {
  return "school";
}

/**
 * Push `event` with `payload` to every room in `rooms` on the realtime
 * service. 1.5s timeout, best-effort, never throws — errors only warn.
 */
export function broadcast(rooms: string[], event: string, payload?: object): void {
  const uniqueRooms = [...new Set(rooms.filter((r) => typeof r === "string" && r.length > 0))];
  if (uniqueRooms.length === 0) return;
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
