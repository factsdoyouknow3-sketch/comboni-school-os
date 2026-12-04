import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

/**
 * GET /api/boot-debug — runtime diagnostics for cloud deployments.
 * Everything is wrapped so even module-load failures (e.g. the Prisma
 * client constructor throwing) come back as readable JSON instead of a
 * bare 500. Read-only: it never mutates anything.
 */
export async function GET() {
  const info: Record<string, unknown> = {
    ok: true,
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    cwd: process.cwd(),
    dataDir: process.env.DATA_DIR ?? null,
    dbDir: process.env.COMBONI_DB_DIR ?? null,
    databaseUrl: process.env.DATABASE_URL ?? null,
  };

  // 1. engine + schema files present in the traced client?
  try {
    const clientDir = path.join(process.cwd(), "node_modules", ".prisma", "client");
    const files = await fs.readdir(clientDir).catch(() => [] as string[]);
    info.prismaClientFiles = files.filter((f) => !f.endsWith(".map")).slice(0, 30);
  } catch (e) {
    info.prismaClientFiles = `readdir failed: ${e instanceof Error ? e.message : String(e)}`;
  }

  // 2. the database file itself
  try {
    const st = await fs.stat(`${process.env.COMBONI_DB_DIR ?? "/tmp/comboni"}/comboni.db`);
    info.dbFile = `${st.size} bytes`;
  } catch (e) {
    info.dbFile = `missing: ${e instanceof Error ? e.message : String(e)}`;
  }

  // 3. the actual Prisma client — dynamic import so constructor throws are catchable
  try {
    const mod = await import("@/lib/db");
    const db = mod.db;
    info.dbModule = "loaded";
    try {
      info.userCount = await db.user.count();
      info.dbProbe = "ok";
    } catch (e) {
      info.dbProbe = "query failed";
      info.error = e instanceof Error ? e.message : String(e);
      info.stack = e instanceof Error ? (e.stack ?? "").slice(0, 2000) : null;
    }
  } catch (e) {
    info.dbModule = "import failed";
    info.error = e instanceof Error ? e.message : String(e);
    info.stack = e instanceof Error ? (e.stack ?? "").slice(0, 2000) : null;
  }

  return NextResponse.json(info);
}
