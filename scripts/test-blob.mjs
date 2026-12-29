/**
 * Blob store smoke test — verifies the BLOB_READ_WRITE_TOKEN actually
 * works end to end before we touch the app: put a tiny object into the
 * PRIVATE store, head it, read it back through the authenticated SDK,
 * confirm the raw URL is NOT publicly readable, then delete it.
 *
 * Usage: node scripts/test-blob.mjs   (run from the project root)
 */
import { readFileSync } from "node:fs";
import { put, head, get, del } from "@vercel/blob";

// load BLOB_READ_WRITE_TOKEN from .env.local (no dotenv dep needed);
// overwrite — the sandbox parent may export stale values
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].trim().replace(/^"(.*)"$/, "$1");
}

const KEY = `uploads/smoke-test-${Date.now()}.txt`;
const PAYLOAD = Buffer.from(`comboni blob smoke test ${new Date().toISOString()}\n`);

const { url } = await put(KEY, PAYLOAD, {
  access: "private",
  addRandomSuffix: true,
  contentType: "text/plain",
});
console.log("put ok     →", url.replace(/\/\/[^/]+/, "//<blob-host>"));

const meta = await head(url);
console.log("head ok    →", meta.size, "bytes,", meta.contentType);
if (meta.size !== PAYLOAD.length) throw new Error("head size mismatch");

const raw = await fetch(url);
console.log("raw fetch  →", raw.status, raw.status === 401 || raw.status === 403 ? "(correctly denied without token)" : "(!!)");
if (raw.ok) throw new Error("private-store object was readable without the token");
await raw.body?.cancel().catch(() => {});

const got = await get(url, { access: "private" });
if (!got || got.statusCode !== 200 || !got.stream) throw new Error("SDK get() failed");
const body = Buffer.from(await new Response(got.stream).arrayBuffer());
console.log("get ok     →", got.statusCode, got.blob.contentType, got.blob.size, "bytes");
if (!body.equals(PAYLOAD)) throw new Error("downloaded bytes differ from payload");
console.log("bytes ok   → identical");

await del(url);
console.log("del ok     → cleaned up");
console.log("SMOKE TEST PASSED");
