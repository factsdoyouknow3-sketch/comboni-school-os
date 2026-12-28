/* Read-only: role distribution in production DB. */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";

const uri = readFileSync("/tmp/neon-conn-string.txt", "utf8").trim();
const db = new PrismaClient({ datasourceUrl: uri, log: ["error"] });

const groups = await db.user.groupBy({ by: ["role"], _count: { _all: true } });
for (const g of groups) console.log(String(g.role).padEnd(16), g._count._all);

// who SHOULD be staff? users that have a teacher record but role != TEACHER/CLASS_TEACHER
const teachers = await db.user.findMany({ where: { teacher: { isNot: null } }, select: { email: true, role: true, displayName: true } });
const mismatched = teachers.filter((u) => u.role !== "TEACHER" && u.role !== "CLASS_TEACHER");
console.log("users with teacher record:", teachers.length, "| wrong role:", mismatched.length);
for (const u of mismatched.slice(0, 60)) console.log("  ", u.email, "→", u.role, `(${u.displayName})`);

// director account details
const dir = await db.user.findUnique({ where: { email: "director@csss.edu.et" } });
console.log("director account:", dir ? `${dir.role} | pw-hash? ${!!dir.passwordHash} | mustReset ${dir.mustResetPassword}` : "none");

// sample staff emails
const staff = await db.user.findMany({
  where: { OR: [{ role: "TEACHER" }, { role: "CLASS_TEACHER" }, { role: "DIRECTOR" }, { role: "ACADEMIC_ADMIN" }, { role: "SUPER_ADMIN" }] },
  select: { email: true, role: true, displayName: true },
  take: 15,
});
console.log("non-student roles present:", staff.length);
for (const s of staff) console.log("  ", s.email, "→", s.role, `(${s.displayName})`);

await db.$disconnect();
