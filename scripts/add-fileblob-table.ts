/** One-shot migration: create the durable FileBlob table on Neon. */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "FileBlob" (
      "assetId" TEXT NOT NULL PRIMARY KEY,
      "bytes"   BYTEA NOT NULL
    )`);
  const rows = await prisma.$queryRawUnsafe(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('FileBlob','FileAsset')`,
  ) as { table_name: string }[];
  console.log("tables present:", rows.map((r) => r.table_name).sort().join(", "));
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
