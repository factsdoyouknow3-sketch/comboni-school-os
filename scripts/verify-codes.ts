/**
 * VERIFY — sealed-code integrity + rotation proof.
 *
 *   bun scripts/verify-codes.ts
 *
 * 1. every ACTIVE student/teacher user has a non-null codeHash
 * 2. every non-null accessCode is a v1 seal
 * 3. openCode round-trips for a sample of 5
 * 4. every ACTIVE student/teacher user has a code (count equality)
 * 5. rotation proof on one NON-DEMO student: old codeHash matches no
 *    user, sessions drop to 0, ROTATED audit row exists, codeVersion
 *    incremented
 */
import { PrismaClient } from "@prisma/client";
import { hashCode, openCode } from "../src/lib/code-crypto";
import { rotateUserCode } from "../src/lib/access-codes";

const db = new PrismaClient();
const DEMO_EMAILS = new Set(["dagim.darimo@student.csss.edu.et", "yonas.girma@csss.edu.et"]);

let failures = 0;
function check(label: string, pass: boolean, detail = "") {
  if (!pass) failures++;
  console.log(` ${pass ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  console.log("=== verify-codes ===");

  const inScope = await db.user.findMany({
    where: { role: { in: ["STUDENT", "TEACHER", "CLASS_TEACHER"] } },
    include: { student: { select: { status: true } }, teacher: { select: { id: true } } },
  });
  /* "active" = STUDENT with ACTIVE student row, or TEACHER/CLASS_TEACHER with a teacher row */
  const active = inScope.filter((u) =>
    u.role === "STUDENT" ? u.student?.status === "ACTIVE" : !!u.teacher,
  );

  const missingHash = active.filter((u) => !u.codeHash);
  check("every active student/teacher user has a codeHash", missingHash.length === 0, `${missingHash.length} missing`);

  const notSealed = active.filter((u) => u.accessCode && !u.accessCode.startsWith("v1:"));
  check("every active student/teacher accessCode is a v1 seal", notSealed.length === 0, `${notSealed.length} unsealed`);
  const allSealedGlobally = await db.user.findMany({ where: { accessCode: { not: null } }, select: { accessCode: true } });
  const anyUnsealed = allSealedGlobally.filter((u) => !u.accessCode!.startsWith("v1:")).length;
  check("every non-null accessCode in the whole DB is a v1 seal", anyUnsealed === 0, `${anyUnsealed} unsealed`);

  const withCode = active.filter((u) => !!u.accessCode && !!u.codeHash);
  check("every active student/teacher user has a code", withCode.length === active.length, `${withCode.length}/${active.length}`);

  /* openCode round-trip on a sample of 5 */
  const sample = active.filter((u) => u.accessCode).slice(0, 5);
  let roundTrips = 0;
  const roundTripDetail: string[] = [];
  for (const u of sample) {
    const plain = openCode(u.accessCode);
    const okRound = !!plain && hashCode(plain) === u.codeHash;
    if (okRound) roundTrips++;
    else roundTripDetail.push(u.email);
  }
  check(`openCode round-trips for a sample of ${sample.length}`, roundTrips === sample.length, roundTripDetail.join(", "));

  /* ---- rotation proof on one non-demo student ---- */
  const director = (await db.user.findFirst({ where: { role: "DIRECTOR" } })) ?? (await db.user.findFirst({ where: { role: "SUPER_ADMIN" } }));
  if (!director) throw new Error("No DIRECTOR/SUPER_ADMIN user found to act as rotation actor");
  const victim = await db.user.findFirst({
    where: { role: "STUDENT", email: { notIn: [...DEMO_EMAILS] }, student: { status: "ACTIVE" }, codeHash: { not: null } },
    include: { student: { select: { id: true } } },
    orderBy: { id: "asc" },
  });
  if (!victim) throw new Error("No non-demo student with a code found");

  const oldSealed = victim.accessCode!;
  const oldHash = victim.codeHash!;
  const oldVersion = victim.codeVersion;
  /* plant a live session so revocation is observable */
  await db.session.create({
    data: { id: "verify-rotation-dummy-session", userId: victim.id, expiresAt: new Date(Date.now() + 3600_000) },
  });
  const plantedSessions = await db.session.count({ where: { userId: victim.id } });

  const newCode = await rotateUserCode(db, { userId: victim.id, actorId: director.id });

  const after = await db.user.findUnique({ where: { id: victim.id } });
  const oldHashStillClaimed = await db.user.findFirst({ where: { codeHash: oldHash }, select: { id: true } });
  const sessionsAfter = await db.session.count({ where: { userId: victim.id } });
  const rotatedAudit = await db.loginCodeAuditLog.findFirst({ where: { userId: victim.id, action: "ROTATED" }, orderBy: { createdAt: "desc" } });

  check("rotation target selected", !!victim && !!after, `${victim.student?.id ?? victim.email}`);
  check("old codeHash no longer matches any user", !oldHashStillClaimed);
  check("victim sessions revoked (planted session destroyed)", plantedSessions === 1 && sessionsAfter === 0, `${plantedSessions} → ${sessionsAfter}`);
  check("LoginCodeAuditLog has a ROTATED entry", !!rotatedAudit, rotatedAudit?.detail.slice(0, 60) ?? "");
  check("codeVersion incremented", after!.codeVersion === oldVersion + 1, `v${oldVersion} → v${after!.codeVersion}`);
  check("new sealed code differs from the old one", after!.accessCode !== oldSealed);
  check("rotated plaintext code re-hashes to the new codeHash", hashCode(newCode) === after!.codeHash);
  check("old plaintext no longer authenticates (login lookup miss by construction)",
    openCode(oldSealed) !== newCode && hashCode(openCode(oldSealed) ?? "") !== after!.codeHash);

  console.log(failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`);
  if (failures > 0) process.exit(1);
}

main()
  .catch((e) => {
    console.error("verify failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
