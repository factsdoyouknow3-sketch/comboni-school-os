/** QA: count FileAsset rows by storage type (legacy disk vs blob). */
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
const [total, blob, legacy] = await Promise.all([
  db.fileAsset.count(),
  db.fileAsset.count({ where: { path: { startsWith: "http" } } }),
  db.fileAsset.count({ where: { path: { startsWith: "uploads/" } } }),
]);
await db.$disconnect();
console.log(JSON.stringify({ total, blobStored: blob, legacyDisk: legacy }));
