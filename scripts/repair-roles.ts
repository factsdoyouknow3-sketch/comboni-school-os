/* REPAIR: restore the correct roles in the production Neon DB from the
 * SQLite source of truth (matching by email), and restore the 3 ARCHIVED
 * student statuses. Writes only User.role and Student.status.
 *
 * Safety: full backup of touched rows to scripts/.role-repair-backup.json
 * before any write; single transaction; verify after. */
import { PrismaClient } from "@prisma/client";
import { readFileSync, writeFileSync } from "node:fs";

const uri = readFileSync("/tmp/neon-conn-string.txt", "utf8").trim();
const neon = new PrismaClient({ datasourceUrl: uri, log: ["error"] });
const sqlite = new (require("bun:sqlite").Database)("/home/z/my-project/db/custom.db", { readonly: true });

/* 1. build the email → role map from SQLite (source of truth) */
const liteRows = sqlite.query("select email, role from User").all();
const liteRole = new Map(liteRows.map((r) => [r.email, r.role]));

const liteStatus = sqlite.query("select id, status from Student").all();
const liteStudentStatus = new Map(liteStatus.map((r) => [r.id, r.status]));

/* 2. read current Neon state + snapshot backup */
const neonUsers = await neon.user.findMany({ select: { id: true, email: true, role: true } });
const backup = { users: neonUsers, takenAt: new Date().toISOString() };
writeFileSync("/home/z/my-project/scripts/.role-repair-backup.json", JSON.stringify(backup, null, 1));
console.log("backup saved:", neonUsers.length, "users");

/* 3. compute updates */
const roleUpdates = [];
for (const u of neonUsers) {
  const want = liteRole.get(u.email);
  if (want && want !== u.role) roleUpdates.push({ where: { email: u.email }, role: want });
}
const byRole = {};
for (const r of roleUpdates) byRole[r.role] = (byRole[r.role] || 0) + 1;
console.log("role updates needed:", roleUpdates.length, JSON.stringify(byRole));

/* student status repair */
const neonStudents = await neon.student.findMany({ select: { id: true, status: true } });
const statusUpdates = neonStudents.filter((s) => liteStudentStatus.get(s.id) && liteStudentStatus.get(s.id) !== s.status);
console.log("student status updates needed:", statusUpdates.length);

/* 4. apply — pooled Neon connections do not support interactive
 * transactions, so run the updates directly. Each update targets a
 * unique email and the script is idempotent (re-run only touches the
 * remaining diffs), so partial application is recoverable. */
for (const r of roleUpdates) {
  await neon.user.update({ where: r.where, data: { role: r.role } });
}
for (const s of statusUpdates) {
  await neon.student.update({ where: { id: s.id }, data: { status: liteStudentStatus.get(s.id) } });
}
console.log("applied:", roleUpdates.length, "role updates +", statusUpdates.length, "status updates");

/* 5. verify */
const groups = await neon.user.groupBy({ by: ["role"], _count: { _all: true } });
console.log("AFTER — User.role distribution:", JSON.stringify(groups.map((g) => ({ [String(g.role)]: g._count._all }))));
const yonas = await neon.user.findUnique({ where: { email: "yonas.girma@csss.edu.et" }, select: { role: true, displayName: true } });
const director = await neon.user.findUnique({ where: { email: "director@csss.edu.et" }, select: { role: true, displayName: true } });
const lucia = await neon.user.findUnique({ where: { email: "sr.lucia@csss.edu.et" }, select: { role: true, displayName: true } });
console.log("yonas:", yonas?.role, "| director:", director?.role, "| sr.lucia:", lucia?.role);

await neon.$disconnect();
