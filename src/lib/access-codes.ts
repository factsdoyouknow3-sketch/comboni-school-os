import type { Prisma, PrismaClient, User } from "@prisma/client";
import { hashCode, makeCode, openCode, sealCode } from "@/lib/code-crypto";

/**
 * LOGIN-CODE LIFECYCLE — the single source of truth.
 * Every helper runs inside the caller's Prisma transaction when one is
 * passed (`tx` may be a PrismaClient or a Prisma.TransactionClient), so
 * issuance can be embedded atomically in user-creation flows. Every
 * mutation writes an immutable LoginCodeAuditLog row via the same
 * client, and rotate/revoke additionally DELETE the target user's
 * Session rows so the old code stops authenticating immediately.
 */

type CodeTx = Prisma.TransactionClient | PrismaClient;

export type CodeActor = { userId: string; actorId?: string | null; yearId?: string | null; detail?: string; prefix?: string };

const MAX_UNIQUE_TRIES = 12;

async function writeAudit(tx: CodeTx, userId: string, actorId: string | null | undefined, action: string, codeVersion: number, detail: string) {
  await tx.loginCodeAuditLog.create({
    data: { userId, actorId: actorId ?? null, action, codeVersion, detail },
  });
}

/** mint a code that no other user's codeHash claims (checked inside the caller's tx view) */
async function mintUniqueCode(tx: CodeTx, prefix?: string): Promise<string> {
  for (let i = 0; i < MAX_UNIQUE_TRIES; i++) {
    const code = makeCode(prefix);
    const clash = await tx.user.findFirst({ where: { codeHash: hashCode(code) }, select: { id: true } });
    if (!clash) return code;
  }
  throw new Error("Could not generate a unique access code — please retry");
}

async function requireUser(tx: CodeTx, userId: string): Promise<User> {
  const user = await tx.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error(`User ${userId} not found`);
  return user;
}

/**
 * Issue a fresh login code (codeVersion resets to 1 — rotations go
 * through rotateUserCode). Returns the PLAINTEXT code for one-time
 * display/copy by the caller. `yearId` semantics: string → bind the
 * code to that academic year (accessCodeYearId), null → permanent,
 * undefined → leave the existing binding untouched.
 */
export async function issueUserCode(tx: CodeTx, { userId, actorId, yearId, detail, prefix }: CodeActor): Promise<string> {
  const user = await requireUser(tx, userId);
  const code = await mintUniqueCode(tx, prefix);
  await tx.user.update({
    where: { id: userId },
    data: {
      accessCode: sealCode(code),
      codeHash: hashCode(code),
      codeVersion: 1,
      codeRevokedAt: null,
      ...(yearId !== undefined ? { accessCodeYearId: yearId } : {}),
    },
  });
  await writeAudit(
    tx,
    userId,
    actorId,
    "ISSUED",
    1,
    detail ?? `Issued login code (v1) for ${user.displayName}`,
  );
  return code;
}

/**
 * Rotate: mint a new code, increment codeVersion, stamp who/when,
 * clear any revocation, kill every live session of the target and
 * audit ROTATED. Users that never had a code are handled as a fresh
 * ISSUED (version 1). Returns the new plaintext code.
 */
export async function rotateUserCode(tx: CodeTx, { userId, actorId, yearId, detail, prefix }: CodeActor): Promise<string> {
  const user = await requireUser(tx, userId);
  if (!user.codeHash) return issueUserCode(tx, { userId, actorId, yearId, detail: detail ?? `First login code for ${user.displayName} (rotate requested)` });

  const code = await mintUniqueCode(tx, prefix);
  const newVersion = user.codeVersion + 1;
  await tx.user.update({
    where: { id: userId },
    data: {
      accessCode: sealCode(code),
      codeHash: hashCode(code),
      codeVersion: newVersion,
      codeRotatedAt: new Date(),
      codeRotatedById: actorId ?? null,
      codeRevokedAt: null,
      ...(yearId !== undefined ? { accessCodeYearId: yearId } : {}),
    },
  });
  await tx.session.deleteMany({ where: { userId } });
  await writeAudit(
    tx,
    userId,
    actorId,
    "ROTATED",
    newVersion,
    detail ?? `Rotated login code for ${user.displayName} (previous code invalidated, sessions revoked)`,
  );
  return code;
}

/**
 * Revoke: mark the code inactive (codeRevokedAt) while KEEPING the
 * sealed value and codeHash so the Director can restore it later.
 * Sessions are deleted immediately. Idempotent for already-revoked
 * codes.
 */
export async function revokeUserCode(tx: CodeTx, { userId, actorId, detail }: CodeActor): Promise<void> {
  const user = await requireUser(tx, userId);
  await tx.session.deleteMany({ where: { userId } });
  if (user.codeRevokedAt) return; // already revoked — keep the original timestamp
  await tx.user.update({
    where: { id: userId },
    data: { codeRevokedAt: new Date() },
  });
  await writeAudit(
    tx,
    userId,
    actorId,
    "REVOKED",
    user.codeVersion,
    detail ?? `Revoked the login code of ${user.displayName} (sessions terminated)`,
  );
}

/**
 * Restore: clear codeRevokedAt — the previously revoked code becomes
 * valid again as-is. No new code is minted. No-op when the code is
 * already active.
 */
export async function restoreUserCode(tx: CodeTx, { userId, actorId, detail }: CodeActor): Promise<void> {
  const user = await requireUser(tx, userId);
  if (!user.codeRevokedAt) return;
  await tx.user.update({
    where: { id: userId },
    data: { codeRevokedAt: null },
  });
  await writeAudit(
    tx,
    userId,
    actorId,
    "RESTORED",
    user.codeVersion,
    detail ?? `Restored the login code of ${user.displayName} (existing code active again)`,
  );
}

/**
 * Reveal the sealed code of a user record (typically `user.accessCode`
 * straight from a Prisma query). Callers that show the plaintext to a
 * human MUST audit the reveal themselves (LoginCodeAuditLog, action
 * REVEALED) — see /api/admin/codes GET for the one-row-per-view
 * pattern.
 */
export function revealCode(user: Pick<User, "accessCode"> | null | undefined): string | null {
  return openCode(user?.accessCode ?? null);
}
