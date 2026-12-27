import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { requireRole, route } from "@/lib/api";

/**
 * GET /api/boot-debug — runtime diagnostics for cloud deployments.
 * Lists what the unpacked package ACTUALLY contains around the Prisma
 * client so packer/unpacker file loss is visible. Read-only.
 *
 * SUPER_ADMIN only (requireRole, same pattern as /api/admin/audit): the
 * payload exposes environment layout + DB internals, so it must not be
 * world-readable. Edge middleware already rejects anonymous callers;
 * this role check is the real authorization.
 */
async function ls(p: string): Promise<unknown> {
  try {
    const entries = await fs.readdir(p, { withFileTypes: true });
    return entries.slice(0, 40).map((e) => `${e.isDirectory() ? "d" : e.isSymbolicLink() ? "l" : "-"} ${e.name}`);
  } catch (e) {
    return `ERROR: ${e instanceof Error ? e.message : String(e)}`;
  }
}

export const GET = route(async () => {
  await requireRole("SUPER_ADMIN");
  const root = process.cwd();
  const info: Record<string, unknown> = {
    ok: true,
    node: process.version,
    cwd: root,
    dataDir: process.env.DATA_DIR ?? null,
    dbDir: process.env.COMBONI_DB_DIR ?? null,
    databaseUrl: process.env.DATABASE_URL ?? null,
  };
  info.dirAppNodeModulesPrisma = await ls(path.join(root, "node_modules", "@prisma"));
  info.dirPrismaClient = await ls(path.join(root, "node_modules", "@prisma", "client"));
  info.dirPrismaClientRuntime = await ls(path.join(root, "node_modules", "@prisma", "client", "runtime"));
  info.dirNextNodeModulesPrisma = await ls(path.join(root, ".next", "node_modules", "@prisma"));
  try {
    const st = await fs.stat(path.join(root, "node_modules", "@prisma", "client", "runtime", "library.js"));
    info.libraryJs = `${st.size} bytes`;
  } catch (e) {
    info.libraryJs = `ERROR: ${e instanceof Error ? e.message : String(e)}`;
  }
  try {
    const st = await fs.stat(`${process.env.COMBONI_DB_DIR ?? "/tmp/comboni"}/comboni.db`);
    info.dbFile = `${st.size} bytes`;
  } catch (e) {
    info.dbFile = `missing: ${e instanceof Error ? e.message : String(e)}`;
  }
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
    }
  } catch (e) {
    info.dbModule = "import failed";
    info.error = e instanceof Error ? e.message : String(e);
  }
  return NextResponse.json(info);
});
