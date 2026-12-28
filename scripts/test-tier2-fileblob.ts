/** Tier-2 test: storeAssetBytes with VERCEL=1 writes a FileBlob row on Neon
 *  and readAssetBlob returns identical bytes. Mirrors production exactly.
 *  Run: DATABASE_URL=<neon pooled> bun scripts/test-tier2-fileblob.ts */
process.env.VERCEL = "1"; // force the serverless tier (must precede imports)
import { db } from "../src/lib/db";
import { storeAssetBytes, DB_PATH, readAssetBlob } from "../src/lib/media-store";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // deterministic pseudo-photo payload (2 KB)
  const payload = Buffer.alloc(2048);
  for (let i = 0; i < payload.length; i++) payload[i] = (i * 7 + 13) % 256;

  const asset = await db.fileAsset.create({
    data: { name: "tier2-test.png", mime: "image/png", size: payload.length, path: "", uploadedById: "cmuh48cin0000jjrcpg2n6t1f" },
  });
  const storedPath = await storeAssetBytes({ assetId: asset.id, mime: "image/png", bytes: payload, ext: ".png" });
  await db.fileAsset.update({ where: { id: asset.id }, data: { path: storedPath } });
  console.log("stored path:", storedPath, "| matches db: marker:", storedPath === DB_PATH);

  const back = await readAssetBlob(asset.id);
  console.log("blob roundtrip identical:", back ? back.equals(payload) : false);

  // cleanup both rows so the test leaves nothing behind
  await prisma.fileBlob.deleteMany({ where: { assetId: asset.id } });
  await prisma.fileAsset.deleteMany({ where: { id: asset.id } });
  console.log("test rows cleaned up");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => {
  await prisma.$disconnect();
  await (db as unknown as PrismaClient).$disconnect();
});
