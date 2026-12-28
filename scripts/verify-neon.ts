import { PrismaClient } from "@prisma/client";

/* Post-migration verification: compare key table counts in Neon against
 * the SQLite source. Prints counts only — no user data. */
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.NEON_DIRECT_URL } },
  log: ["error"],
});

const checks: [string, () => Promise<number>][] = [
  ["User", () => prisma.user.count()],
  ["Student", () => prisma.student.count()],
  ["Teacher", () => prisma.teacher.count()],
  ["Session", () => prisma.session.count()],
  ["Assessment", () => prisma.assessment.count()],
  ["Result", () => prisma.result.count()],
  ["Attendance", () => prisma.attendance.count()],
  ["LoginCodeAuditLog", () => prisma.loginCodeAuditLog.count()],
  ["Notification", () => prisma.notification.count()],
];

const expect: Record<string, number> = {
  User: 456,
  Student: 422,
  Teacher: 28,
  Session: 24,
  Assessment: 206,
  Result: 8124,
  Attendance: 29154,
  LoginCodeAuditLog: 942,
  Notification: 2022,
};

async function main() {
  let allOk = true;
  for (const [name, fn] of checks) {
    const n = await fn();
    const ok = n === expect[name];
    if (!ok) allOk = false;
    console.log(`${name}: ${n} (expected ${expect[name]}) ${ok ? "OK" : "MISMATCH"}`);
  }
  /* sealed-code sanity: same count of sealed codes as sqlite */
  const sealed = await prisma.user.count({ where: { accessCode: { startsWith: "v1:" } } });
  console.log(`sealed codes: ${sealed} (expected 450) ${sealed === 450 ? "OK" : "MISMATCH"}`);
  const hashed = await prisma.user.count({ where: { NOT: { codeHash: null } } });
  console.log(`codeHash present: ${hashed} (expected 450) ${hashed === 450 ? "OK" : "MISMATCH"}`);
  console.log(allOk && sealed === 450 && hashed === 450 ? "ALL_CHECKS_PASS" : "CHECKS_FAILED");
  process.exit(allOk && sealed === 450 && hashed === 450 ? 0 : 1);
}

main().finally(() => prisma.$disconnect());
