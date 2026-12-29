/**
 * One-off sanity check for the server-side Pusher REST trigger used in
 * src/lib/realtime.ts. Mirrors pusherTrigger() exactly (same signing
 * algorithm); a 202 response means the signature + credentials are valid.
 * Run: set -a; source .env; set +a; node scripts/pusher-signature-test.mjs
 */
import { createHash, createHmac } from "crypto";

const APP_ID = process.env.PUSHER_APP_ID ?? "";
const KEY = process.env.PUSHER_APP_KEY ?? "";
const SECRET = process.env.PUSHER_APP_SECRET ?? "";
const CLUSTER = process.env.PUSHER_CLUSTER ?? "eu";

if (!APP_ID || !KEY || !SECRET) {
  console.error("Missing PUSHER_* env vars");
  process.exit(1);
}

const body = JSON.stringify({
  name: "deploy-check",
  channels: ["private-school"],
  data: JSON.stringify({ note: "signature algorithm test" }),
});
const path = `/apps/${APP_ID}/events`;
const authTimestamp = Math.floor(Date.now() / 1000);
const bodyMd5 = createHash("md5").update(body).digest("hex");
const query = `auth_key=${KEY}&auth_timestamp=${authTimestamp}&auth_version=1.0&body_md5=${bodyMd5}`;
const signature = createHmac("sha256", SECRET).update(`POST\n${path}\n${query}`).digest("hex");

const res = await fetch(`https://api-${CLUSTER}.pusher.com${path}?${query}&auth_signature=${signature}`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body,
});
console.log("Pusher trigger HTTP status:", res.status, res.status === 202 ? "(OK — accepted)" : "(unexpected)");
if (res.status !== 202) console.log(await res.text());
