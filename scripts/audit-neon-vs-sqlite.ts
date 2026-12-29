/* Audit: compare Neon vs SQLite for enum damage + table counts. Read-only. */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";

const uri = readFileSync("/tmp/neon-conn-string.txt", "utf8").trim();
const neon = new PrismaClient({ datasourceUrl: uri, log: ["error"] });
const sqlite = new (require("bun:sqlite").Database)("/home/z/my-project/db/custom.db", { readonly: true });

// 1. Student.status distribution
const liteStatus = sqlite.query("select status, count(*) as c from Student group by status").all();
const neonStatus = await neon.student.groupBy({ by: ["status"], _count: { _all: true } });
console.log("Student.status — SQLite:", JSON.stringify(liteStatus));
console.log("Student.status — Neon  :", JSON.stringify(neonStatus.map((g) => ({ status: g.status, c: g._count._all }))));

// 2. row counts per table (SQLite names are prisma model names already)
const tables = sqlite.query("select name from sqlite_master where type='table' and name not like 'sqlite_%'").all().map((r) => r.name);
const diffs = [];
for (const t of tables) {
  const lc = sqlite.query(`select count(*) as c from "${t}"`).get().c;
  let nc = null;
  try {
    const delegate = neon[t.charAt(0).toLowerCase() + t.slice(1)];
    nc = await delegate.count();
  } catch { nc = "n/a"; }
  if (lc !== nc) diffs.push(`${t}: sqlite=${lc} neon=${nc}`);
}
console.log("tables:", tables.length, "| count mismatches:", diffs.length ? "" : "none");
for (const d of diffs) console.log("  !", d);

// 3. User.role by email — full map for repair preview
const liteRoles = sqlite.query("select email, role from User").all();
const neonUsers = await neon.user.findMany({ select: { email: true, role: true } });
const neonMap = new Map(neonUsers.map((u) => [u.email, u.role]));
const liteMap = new Map(liteRoles.map((r) => [r.email, r.role]));
let same = 0, diff = 0, missing = [];
for (const [email, role] of liteMap) {
  const nr = neonMap.get(email);
  if (nr === undefined) { missing.push(email); continue; }
  if (nr === role) same++; else diff++;
}
console.log(`User.role: same=${same} diff=${diff} missing-in-neon=${missing.length}`);
const byRole = {};
for (const [email, role] of liteMap) byRole[role] = (byRole[role] || 0) + 1;
console.log("SQLite role map:", JSON.stringify(byRole));
const extra = neonUsers.filter((u) => !liteMap.has(u.email)).map((u) => u.email);
console.log("in-Neon-not-in-SQLite:", extra.length, extra.slice(0, 5));

await neon.$disconnect();
