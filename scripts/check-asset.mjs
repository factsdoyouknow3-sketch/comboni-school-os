/**
 * QA: check the FileAsset row a test upload created (path should be a
 * Vercel Blob https URL, not a disk path).
 * Usage: node scripts/check-asset.mjs <assetId>
 */
import { readFileSync } from "node:fs";

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m) process.env[m[1]] = m[2].trim().replace(/^"(.*)"$/, "$1");
    }
  } catch {}
}

const { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient();
const asset = await db.fileAsset.findUnique({
  where: { id: process.argv[2] },
  select: { id: true, name: true, mime: true, size: true, path: true, createdAt: true },
});
await db.$disconnect();
if (!asset) {
  console.log("NOT FOUND");
  process.exit(1);
}
console.log(JSON.stringify({
  ...asset,
  path: asset.path.replace(/^https:\/\/[^/]+/, "https://<blob-host>"),
  isBlobUrl: /^https?:\/\//.test(asset.path),
}));
