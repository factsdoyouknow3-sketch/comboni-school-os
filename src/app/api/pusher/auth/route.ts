import { createHmac } from "crypto";
import { readJson, requireUser, route, ok, ApiError } from "@/lib/api";

/**
 * Pusher private-channel authorization.
 *
 * The browser's custom authorizer (realtime-provider.tsx) POSTs
 * { socket_id, channel_name } here with the same x-session-token header
 * every other API call uses. Rules:
 *   private-user:{own id}  — allowed (it is your personal event room)
 *   private-school         — allowed (every authenticated user)
 *   anything else          — 403
 * The response is the standard Pusher { auth: "<key>:<signature>" } shape,
 * signed with the app secret (which never reaches the browser).
 */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson<{ socket_id?: string; channel_name?: string }>(req);
  const socketId = (body.socket_id ?? "").toString().trim();
  const channel = (body.channel_name ?? "").toString().trim();
  if (!socketId || !channel.startsWith("private-")) throw new ApiError(400, "Invalid authorization request");

  if (channel !== `private-user:${user.id}` && channel !== "private-school") {
    throw new ApiError(403, "You may not subscribe to that channel");
  }

  const key = process.env.PUSHER_APP_KEY ?? process.env.PUSHER_KEY ?? "";
  const secret = process.env.PUSHER_APP_SECRET ?? process.env.PUSHER_SECRET ?? "";
  if (!key || !secret) throw new ApiError(503, "Realtime is not configured on this server");

  const signature = createHmac("sha256", secret).update(`${socketId}:${channel}`).digest("hex");
  return ok({ auth: `${key}:${signature}` });
});
