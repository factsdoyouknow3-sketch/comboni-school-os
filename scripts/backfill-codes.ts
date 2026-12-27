/**
 * BACKFILL — migrate login codes to sealed-at-rest storage.
 *
 *   bun scripts/backfill-codes.ts
 *
 * For EVERY user with role STUDENT/TEACHER/CLASS_TEACHER that has a
 * linked ACTIVE Student (or a linked Teacher record):
 *   - legacy plaintext accessCode        → seal it (AES-256-GCM) into
 *     accessCode, set codeHash, audit BACKFILL
 *   - no accessCode at all               → issueUserCode (fresh sealed
 *     code + codeHash + ISSUED audit row), code is printed nowhere —
 *     the Director reveals it from the vault
 *   - already sealed + hashed            → skipped (idempotent re-runs)
 *
 * A defensive second pass seals any OTHER legacy plaintext code
 * (guardians/admins) so no working code-login is broken by the
 * codeHash-based lookup switch.
 */
import { PrismaClient } from "@prisma/client";
import { getOrCreateCodeKey, hashCode, isSealed, openCode, sealCode } from "../src/lib/code-crypto";
import { issueUserCode } from "../src/lib/access-codes";

const db = new PrismaClient();

type Skipped = { id: string; label: string; reason: string };

async function main() {
  const key = getOrCreateCodeKey();
  if (key.length !== 32) throw new Error("CODE_ENC_KEY must be 32 bytes");
  const users = await db.user.findMany({
    where: { role: { in: ["STUDENT", "TEACHER", "CLASS_TEACHER"] } },
    include: { student: { select: { id: true, status: true } }, teacher: { select: { id: true } } },
    orderBy: { id: "asc" },
  });

  let seen = 0;
  let sealed = 0; // legacy plaintext → sealed+hashed (or hash derived from an existing seal)
  let newlyIssued = 0;
  const skipped: Skipped[] = [];

  for (const u of users) {
    seen++;
    const label = u.student?.id ?? u.teacher?.id ?? u.email;

    const activeStudent = u.role === "STUDENT" && u.student && u.student.status === "ACTIVE";
    const linkedTeacher = (u.role === "TEACHER" || u.role === "CLASS_TEACHER") && !!u.teacher;
    if (!activeStudent && !linkedTeacher) {
      skipped.push({ id: u.id, label, reason: u.role === "STUDENT" ? `linked student not ACTIVE (${u.student?.status ?? "no student row"})` : "no linked teacher record" });
      continue;
    }

    /* already migrated */
    if (u.accessCode && isSealed(u.accessCode) && u.codeHash) {
      skipped.push({ id: u.id, label, reason: "already sealed + hashed (no-op)" });
      continue;
    }

    /* legacy plaintext code → seal + hash + audit BACKFILL */
    if (u.accessCode && !isSealed(u.accessCode) && !u.codeHash) {
      const plain = u.accessCode.trim().toUpperCase();
      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: u.id },
          data: { accessCode: sealCode(plain), codeHash: hashCode(plain), codeRevokedAt: null },
        });
        await tx.loginCodeAuditLog.create({
          data: { userId: u.id, actorId: null, action: "BACKFILL", codeVersion: u.codeVersion, detail: `Sealed legacy plaintext code at rest for ${u.displayName}` },
        });
      });
      sealed++;
      continue;
    }

    /* sealed but hash missing (e.g. fresh seed) → derive the hash */
    if (u.accessCode && isSealed(u.accessCode) && !u.codeHash) {
      const plain = openCode(u.accessCode);
      if (plain) {
        await db.$transaction(async (tx) => {
          await tx.user.update({ where: { id: u.id }, data: { codeHash: hashCode(plain) } });
          await tx.loginCodeAuditLog.create({
            data: { userId: u.id, actorId: null, action: "BACKFILL", codeVersion: u.codeVersion, detail: `Derived codeHash from existing seal for ${u.displayName}` },
          });
        });
        sealed++;
        continue;
      }
      skipped.push({ id: u.id, label, reason: "sealed value could not be opened (wrong key?)" });
      continue;
    }

    /* no code at all → issue one */
    if (!u.accessCode) {
      if (u.codeHash) {
        skipped.push({ id: u.id, label, reason: "codeHash set but seal missing — manual review needed" });
        continue;
      }
      await issueUserCode(db, { userId: u.id, actorId: null, detail: `Backfill-issued login code for ${u.displayName} (user had no code)` });
      newlyIssued++;
      continue;
    }

    skipped.push({ id: u.id, label, reason: "inconsistent legacy state (plaintext code + existing codeHash) — manual review" });
  }

  /* defensive pass: ANY remaining legacy plaintext code at rest —
     archived students, guardians, admins — gets sealed so NO plaintext
     code survives the migration. Out-of-scope users get no NEW code. */
  let otherSealed = 0;
  const others = await db.user.findMany({
    where: { accessCode: { not: null } },
  });
  for (const u of others) {
    if (isSealed(u.accessCode)) continue;
    const plain = u.accessCode!.trim().toUpperCase();
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: u.id }, data: { accessCode: sealCode(plain), codeHash: u.codeHash ?? hashCode(plain) } });
      await tx.loginCodeAuditLog.create({
        data: { userId: u.id, actorId: null, action: "BACKFILL", codeVersion: u.codeVersion, detail: `Sealed legacy plaintext code at rest for ${u.displayName} (role ${u.role}, out-of-scope or inactive person)` },
      });
    });
    otherSealed++;
  }

  console.log("=== backfill-codes ===");
  console.log(`users seen (STUDENT/TEACHER/CLASS_TEACHER): ${seen}`);
  console.log(`sealed (legacy plaintext → sealed+hashed):   ${sealed}`);
  console.log(`newly issued (had no code at all):           ${newlyIssued}`);
  console.log(`skipped:                                     ${skipped.length}`);
  const byReason = new Map<string, number>();
  for (const s of skipped) byReason.set(s.reason, (byReason.get(s.reason) ?? 0) + 1);
  for (const [reason, count] of [...byReason.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`   - ${reason}: ${count}`);
  }
  console.log(`out-of-scope legacy codes sealed (guardians/admins): ${otherSealed}`);
  console.log("backfill complete.");
}

main()
  .catch((e) => {
    console.error("backfill failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
