#!/usr/bin/env node
/**
 * Comboni School OS — Binary Asset Decoder
 * ----------------------------------------
 * Restores the school media (crest + 57 campus photos) from the
 * line-wrapped base64 files in assets-b64/ into public/school/.
 *
 * Why this exists: the packaging pipeline that produced this repository
 * could only transfer text files, so every binary asset is stored as
 * wrapped base64 text and rebuilt here. Runs automatically as the first
 * step of `npm run vercel-build`; for a fresh local clone run it once:
 *
 *   node scripts/decode-assets.mjs
 *
 * Idempotent — safe to re-run, always rebuilds from the base64 sources.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const srcDir = path.join(root, "assets-b64");
const publicDir = path.join(root, "public");

if (!existsSync(srcDir)) {
  console.log("decode-assets: no assets-b64/ directory — nothing to do.");
  process.exit(0);
}

let count = 0;
let bytes = 0;

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const abs = path.join(dir, entry);
    if (statSync(abs).isDirectory()) {
      walk(abs);
      continue;
    }
    if (!entry.endsWith(".b64")) continue;
    // assets-b64/school/gallery-1.jpg.b64 → public/school/gallery-1.jpg
    const rel = path.relative(srcDir, abs);
    const dest = path.join(publicDir, rel.replace(/\.b64$/, ""));
    mkdirSync(path.dirname(dest), { recursive: true });
    const text = readFileSync(abs, "utf8");
    const buf = Buffer.from(text.replace(/\s+/g, ""), "base64");
    writeFileSync(dest, buf);
    count += 1;
    bytes += buf.length;
  }
}

walk(srcDir);
console.log(
  `decode-assets: restored ${count} asset(s), ` +
    `${(bytes / 1024 / 1024).toFixed(2)} MB → public/`
);
