import { existsSync } from "fs";
import path from "path";
import { NextResponse } from "next/server";

/**
 * GET /api/diag — deployment diagnostic v3. Imports NOTHING from the app
 * (no @/lib/api → auth → db chain): a bare NextResponse so this route
 * responds even when every other route crashes at import. Then it
 * guarded-requires each suspect module and the Prisma engine, returning
 * the exact error for whichever one fails in the cloud runtime.
 */
function guarded(label: string, fn: () => unknown): Record<string, unknown> {
  try {
    const r = fn();
    return { label, ok: true, detail: String(r).slice(0, 160) };
  } catch (e) {
    return { label, ok: false, error: String(e).slice(0, 600) };
  }
}

export async function GET() {
  const cwd = process.cwd();
  const results: Record<string, unknown>[] = [];

  results.push(guarded("fs.path", () => (existsSync(path.join(cwd, "db", "custom.db")) ? "db present" : "db MISSING")));
  results.push(
    guarded("engine-dlopen", () => {
      const req = eval("require") as (p: string) => unknown;
      const p = path.join(cwd, "node_modules/.prisma/client/libquery_engine-debian-openssl-3.0.x.so.node");
      if (!existsSync(p)) return "engine MISSING";
      const m = req(p) as Record<string, unknown>;
      return "loaded, exports: " + Object.keys(m).slice(0, 3).join(",");
    })
  );
  results.push(
    guarded("prisma-client", () => {
      const req = eval("require") as (p: string) => unknown;
      const m = req("@prisma/client") as Record<string, unknown>;
      return "loaded, has PrismaClient: " + ("PrismaClient" in m);
    })
  );
  results.push(guarded("lib.db", () => { const req = eval("require") as (p: string) => unknown; return req("@/lib/db") ? "loaded" : "empty"; }));
  results.push(guarded("lib.auth", () => { const req = eval("require") as (p: string) => unknown; return req("@/lib/auth") ? "loaded" : "empty"; }));
  results.push(guarded("lib.api", () => { const req = eval("require") as (p: string) => unknown; return req("@/lib/api") ? "loaded" : "empty"; }));
  results.push(guarded("lib.store", () => { const req = eval("require") as (p: string) => unknown; return req("@/lib/store") ? "loaded" : "empty"; }));
  results.push(
    guarded("zai-sdk", () => {
      const req = eval("require") as (p: string) => unknown;
      const m = req("z-ai-web-dev-sdk") as Record<string, unknown>;
      return "loaded, keys: " + Object.keys(m).slice(0, 4).join(",");
    })
  );

  const comboni = process.env.COMBONI_DB_DIR ?? null;

  // The decisive probe: execute the REAL compiled route modules through the
  // Turbopack runtime. If one throws at import, the exact error surfaces here.
  const chunkFiles = [
    ".next/server/app/api/auth/login/route.js",
    ".next/server/app/api/student/home/route.js",
  ];
  for (const rel of chunkFiles) {
    const abs = path.join(cwd, rel);
    if (!existsSync(abs)) {
      results.push({ label: rel, ok: false, error: "chunk missing" });
      continue;
    }
    results.push(
      guarded(rel, () => {
        const req = eval("require") as (p: string) => unknown;
        req(abs);
        return "route module loaded";
      })
    );
  }

  // Also construct a real PrismaClient exactly like src/lib/db.ts does.
  results.push(
    guarded("prisma-construction", () => {
      const req = eval("require") as (p: string) => Record<string, unknown>;
      const pc = req("@prisma/client") as { PrismaClient?: unknown };
      if (!pc.PrismaClient) return "no PrismaClient export";
      const Ctor = pc.PrismaClient as new (o?: Record<string, unknown>) => unknown;
      const client = new Ctor(
        comboni ? { datasourceUrl: `file:${path.join(comboni, "custom.db")}` } : undefined
      );
      return "constructed: " + (client ? "ok" : "null");
    })
  );

  return NextResponse.json({
    node: process.version,
    cwd,
    env: {
      VERCEL: process.env.VERCEL ?? null,
      COMBONI_DB_DIR: comboni,
      DATA_DIR: process.env.DATA_DIR ?? null,
      PORT: process.env.PORT ?? null,
    },
    comboniDbFile: comboni ? existsSync(path.join(comboni, "custom.db")) : null,
    results,
  });
}
