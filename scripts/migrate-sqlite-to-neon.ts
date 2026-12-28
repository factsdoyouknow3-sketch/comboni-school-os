/**
 * SQLite -> Neon Postgres data migration for Comboni School OS.
 *
 * Reads every table from db/custom.db (bun:sqlite, read-only) and inserts
 * the rows through the Prisma client generated from the postgres schema.
 *
 * FK strategy:
 *  1. ORPHAN REPAIR — SQLite tolerated dangling FK references; Postgres
 *     does not. Parent key sets are preloaded per (model, column); a child
 *     row whose optional FK dangles gets it nulled, a row whose REQUIRED
 *     FK dangles is dropped (reported).
 *  2. DEFERRABLE LOAD — all Postgres foreign keys are made DEFERRABLE and
 *     the whole load runs in ONE transaction with SET CONSTRAINTS ALL
 *     DEFERRED, absorbing self-references and model cycles.
 * Never prints user data — only counts.
 *
 * Usage:
 *   NEON_DIRECT_URL=... bun run scripts/migrate-sqlite-to-neon.ts [--fresh]
 */
import { Database } from "bun:sqlite";
import { Prisma, PrismaClient } from "@prisma/client";

const FRESH = process.argv.includes("--fresh");

const directUrl = process.env.NEON_DIRECT_URL;
if (!directUrl || !directUrl.startsWith("postgresql")) {
  console.error("NEON_DIRECT_URL (direct, non-pooled) is required");
  process.exit(1);
}

const sqlite = new Database("db/custom.db", { readonly: true });
const prisma = new PrismaClient({
  datasources: { db: { url: directUrl } },
  log: ["error", "warn"],
});

const toCamel = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const CHUNK = 500;

const models = Prisma.dmmf.datamodel.models;
type Model = (typeof models)[number];
type Field = Model["fields"][number];

function scalarFields(model: Model): Field[] {
  return model.fields.filter((f) => f.kind === "scalar");
}

/* ---------- orphan repair: parent key sets + FK rules ---------- */
const keySets = new Map<string, Set<unknown>>();
function parentKeys(model: string, column: string): Set<unknown> {
  const k = `${model}.${column}`;
  let s = keySets.get(k);
  if (!s) {
    try {
      s = new Set(
        (sqlite.query(`select "${column}" as v from "${model}"`).all() as { v: unknown }[]).map((r) => r.v)
      );
    } catch {
      s = new Set();
    }
    keySets.set(k, s);
  }
  return s;
}

type FkRule = { model: string; field: string; parent: string; parentColumn: string; required: boolean };
const fkRulesByModel = new Map<string, FkRule[]>();
for (const m of models) {
  for (const f of m.fields) {
    if (f.kind !== "object" || !f.relationFromFields || f.relationFromFields.length !== 1) continue;
    const scalar = m.fields.find((s) => s.name === f.relationFromFields![0]);
    if (!scalar) continue;
    const rule: FkRule = {
      model: m.name,
      field: scalar.name,
      parent: f.type,
      parentColumn: (f.relationToFields && f.relationToFields[0]) || "id",
      required: scalar.isRequired,
    };
    const list = fkRulesByModel.get(m.name) ?? [];
    list.push(rule);
    fkRulesByModel.set(m.name, list);
  }
}

/* ---------- topological order (best effort; cycles absorbed by deferrable) ---------- */
function topoSort(): string[] {
  const names = models.map((m) => m.name);
  const outDeg = new Map<string, number>(names.map((n) => [n, 0]));
  const refBy = new Map<string, Set<string>>();
  for (const m of models) {
    const targets = new Set<string>();
    for (const f of m.fields) {
      if (f.kind === "object" && f.relationFromFields && f.relationFromFields.length > 0 && f.type !== m.name) {
        targets.add(f.type);
      }
    }
    outDeg.set(m.name, targets.size);
    for (const t of targets) {
      if (!refBy.has(t)) refBy.set(t, new Set());
      refBy.get(t)!.add(m.name);
    }
  }
  const queue = names.filter((n) => (outDeg.get(n) ?? 0) === 0);
  const order: string[] = [];
  while (queue.length) {
    const n = queue.shift()!;
    order.push(n);
    for (const m of refBy.get(n) ?? []) {
      const d = (outDeg.get(m) ?? 0) - 1;
      outDeg.set(m, d);
      if (d === 0) queue.push(m);
    }
  }
  if (order.length !== names.length) {
    const cyclic = names.filter((n) => !order.includes(n));
    console.log(`note: FK cycle across ${cyclic.length} models (deferred constraints absorb it)`);
    order.push(...cyclic);
  }
  return order;
}

/* ---------- value conversion ---------- */
function convert(field: Field, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  switch (field.type) {
    case "Boolean":
      return v === 1 || v === true || v === "1";
    case "DateTime": {
      if (v instanceof Date) return v;
      if (typeof v === "number") return new Date(v);
      const s = String(v);
      const iso = s.includes("T") ? s : s.replace(" ", "T") + "Z";
      const d = new Date(iso);
      if (isNaN(d.getTime())) throw new Error(`unparseable datetime for ${field.name}`);
      return d;
    }
    case "Int":
    case "Float":
      return typeof v === "number" ? v : Number(v);
    default:
      if (field.isList && typeof v === "string") {
        try {
          return JSON.parse(v);
        } catch {
          return v;
        }
      }
      return v;
  }
}

type Tx = {
  [model: string]: { createMany(args: { data: Record<string, unknown>[] }): Promise<{ count: number }> };
  $executeRawUnsafe(sql: string): Promise<number>;
};

async function main() {
  const sqliteTables = sqlite
    .query<string>("select name from sqlite_master where type='table' and name not like 'sqlite_%'")
    .all()
    .map((r) => (typeof r === "string" ? r : (r as unknown as { name: string }).name));
  const modelNames = new Set(models.map((m) => m.name));
  const skipped = sqliteTables.filter((t) => !modelNames.has(t));

  const order = topoSort();
  console.log(`models: ${models.length}, sqlite tables: ${sqliteTables.length}, order resolved`);

  const fks = (await prisma.$queryRawUnsafe(
    `select conrelid::regclass::text as tbl, conname from pg_constraint where contype='f' and connamespace='public'::regnamespace`
  )) as { tbl: string; conname: string }[];
  for (const { tbl, conname } of fks) {
    await prisma.$executeRawUnsafe(`ALTER TABLE ${tbl} ALTER CONSTRAINT "${conname}" DEFERRABLE`);
  }
  console.log(`FK constraints made deferrable: ${fks.length}`);

  const stats: string[] = [];
  const repair: string[] = [];
  let totalRows = 0;
  let totalDropped = 0;

  await prisma.$transaction(
    async (rawTx) => {
      const tx = rawTx as unknown as Tx;
      await tx.$executeRawUnsafe("SET CONSTRAINTS ALL DEFERRED");
      if (FRESH) {
        await tx.$executeRawUnsafe(`TRUNCATE ${order.map((n) => `"${n}"`).join(", ")} RESTART IDENTITY CASCADE`);
        console.log("existing rows truncated (--fresh)");
      }
      for (const name of order) {
        const model = models.find((m) => m.name === name)!;
        const fields = scalarFields(model);
        const cols = fields.map((f) => `"${f.name}"`).join(", ");
        let rows: Record<string, unknown>[];
        try {
          rows = sqlite.query(`select ${cols} from "${name}"`).all() as Record<string, unknown>[];
        } catch {
          stats.push(`${name}: MISSING_IN_SQLITE`);
          continue;
        }
        const rules = fkRulesByModel.get(name) ?? [];
        let nulled = 0;
        let dropped = 0;
        const data: Record<string, unknown>[] = [];
        for (const row of rows) {
          const out: Record<string, unknown> = {};
          let dead = false;
          for (const f of fields) out[f.name] = convert(f, row[f.name]);
          for (const r of rules) {
            const v = out[r.field];
            if (v !== null && v !== undefined && !parentKeys(r.parent, r.parentColumn).has(v)) {
              if (r.required) dead = true;
              else {
                out[r.field] = null;
                nulled++;
              }
            }
          }
          if (dead) dropped++;
          else data.push(out);
        }
        totalRows += data.length;
        totalDropped += dropped;
        if (nulled || dropped) repair.push(`${name}: nulled ${nulled}, dropped ${dropped}`);
        const delegate = tx[toCamel(name)];
        for (let i = 0; i < data.length; i += CHUNK) {
          await delegate.createMany({ data: data.slice(i, i + CHUNK) });
        }
        stats.push(`${name}: ${data.length}`);
      }
    },
    { timeout: 900000, maxWait: 30000 }
  );

  console.log(stats.join(" | "));
  if (repair.length) console.log(`ORPHAN REPAIR: ${repair.join(" | ")}`);
  console.log(`TOTAL: ${totalRows} rows migrated, ${totalDropped} orphaned rows dropped`);
  if (skipped.length) console.log(`skipped non-model tables: ${skipped.join(", ")}`);

  for (const model of models) {
    const idField = model.fields.find((f) => f.isId && f.type === "Int" && String(f.default).includes("autoincrement"));
    if (idField) {
      await prisma.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"${model.name}"', '${idField.name}'), COALESCE((SELECT MAX("${idField.name}") FROM "${model.name}"), 0) + 1, false)`
      );
      console.log(`sequence reset: ${model.name}.${idField.name}`);
    }
  }
}

main()
  .catch((e) => {
    console.error("MIGRATION FAILED:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    sqlite.close();
  });
