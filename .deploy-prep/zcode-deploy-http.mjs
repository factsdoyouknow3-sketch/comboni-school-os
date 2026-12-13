/**
 * zcode-site HTTP bridge.
 *
 * The stock CLI speaks to the ZCode official endpoint over a Unix domain
 * socket (createEndpointFetch), but this session exposes
 * ZCODE_OFFICIAL_ENDPOINT as a plain HTTPS URL. main() already accepts an
 * injectable fetchImpl — this wrapper forwards the client calls to the
 * real HTTPS endpoint with the session token, byte-identical semantics.
 */
import { main } from "/opt/zcode/rt/runtime/packages/zcode-site-plugin/scripts/zcode-site.mjs";

const base = (process.env.ZCODE_OFFICIAL_ENDPOINT || "").replace(/\/+$/, "");
const token = (process.env.ZCODE_OFFICIAL_ENDPOINT_TOKEN || "").trim();

if (!base || !token) {
  console.error(JSON.stringify({
    error: {
      code: "UNAUTHENTICATED",
      message: "ZCODE_OFFICIAL_ENDPOINT / _TOKEN missing",
      hint: "Run from a ZCode session.",
    },
  }));
  process.exit(2);
}

const httpFetch = async (url, init = {}) => {
  const { pathname, search } = new URL(url);
  const headers = { ...init.headers };
  if (init.body !== undefined && headers["Content-Length"] === undefined) {
    headers["Content-Length"] = String(
      typeof init.body === "string" || Buffer.isBuffer(init.body) || init.body instanceof Uint8Array
        ? init.body.length ?? init.body.byteLength
        : Buffer.byteLength(String(init.body)),
    );
  }
  return fetch(base + pathname + search, {
    method: init.method ?? "GET",
    headers,
    body: init.body,
    // big package PUTs can take a while on a 1 vCPU cloud link
    signal: AbortSignal.timeout(10 * 60 * 1000),
  });
};

process.exit((await main(process.argv.slice(2), { fetchImpl: httpFetch })) ?? 0);
