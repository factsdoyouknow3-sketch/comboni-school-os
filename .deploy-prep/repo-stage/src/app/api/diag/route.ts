import { existsSync, mkdirSync, writeFileSync, unlinkSync } from "fs";
import path from "path";
import { ok, route } from "@/lib/api";
import { db } from "@/lib/db";

/**
 * GET /api/diag — temporary deployment diagnostic. Reports the runtime
 * environment facts that determine whether the SQLite db copy can work:
 * cwd, DATA_DIR, candidate directory writability, bundled db presence.
 * Returns no user data — pure environment introspection.
 */
export const GET = route(async () => {
  const cwd = process.cwd();
  const bundled = ["db/custom.db", "../db/custom.db"]
    .map((rel) => path.join(cwd, rel))
    .find((p) => existsSync(p));
  const dirs = [
    ...(process.env.DATA_DIR ? [path.join(process.env.DATA_DIR, "comboni")] : []),
    "/data/comboni",
    "/tmp/comboni",
    path.join(cwd, "data", "comboni"),
  ];
  const probes = dirs.map((dir) => {
    try {
      mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, ".write-probe");
      writeFileSync(probe, "ok");
      unlinkSync(probe);
      return { dir, writable: true };
    } catch (e) {
      return { dir, writable: false, error: String(e).slice(0, 140) };
    }
  });
  let dbProbe: { ok: boolean; count?: number; error?: string };
  try {
    const count = await db.session.count();
    dbProbe = { ok: true, count };
  } catch (e) {
    dbProbe = { ok: false, error: String(e).slice(0, 400) };
  }
  return ok({
    node: process.version,
    cwd,
    env: {
      VERCEL: process.env.VERCEL ?? null,
      DATA_DIR: process.env.DATA_DIR ?? null,
      PORT: process.env.PORT ?? null,
      NODE_ENV: process.env.NODE_ENV ?? null,
    },
    bundledDb: bundled ?? null,
    probes,
    dbProbe,
  });
});
