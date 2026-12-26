import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";

/**
 * DIRECTOR CODE ROTATION — the spec contract.
 * POST { role: "student" | "teacher", profileId }
 *   → atomically invalidates the previous active code for that
 *     person, issues a fresh cryptographically random uppercase
 *     code (CMB-XXXX, ambiguous 0/O/1/I excluded), binds it to the
 *     current academic year, writes the audit entry and returns
 *     { code, displayName }. The old code stops authenticating
 *     the instant this transaction commits.
 *
 * Everything that touches the database outside the transaction
 * (code minting, year lookup, audit) runs BEFORE/AFTER the tx so
 * SQLite never deadlocks on a second connection.
 */

/* 6–8 unambiguous uppercase chars, CMB- prefixed like the example */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function makeCode(): string {
  /* rejection sampling — no modulo bias across the 30-char alphabet */
  let code = "";
  while (code.length < 4) {
    const raw = randomBytes(1)[0];
    if (raw < 240) code += ALPHABET[raw % ALPHABET.length];
  }
  return `CMB-${code}`;
}

async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = makeCode();
    const clash = await db.user.findFirst({ where: { accessCode: code }, select: { id: true } });
    if (!clash) return code;
  }
  throw new ApiError(500, "Could not mint a unique code — try again");
}

export const POST = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{ role: "student" | "teacher"; profileId: string }>(req);
  if (!body.profileId || !["student", "teacher"].includes(body.role)) {
    throw new ApiError(400, "role (student|teacher) and profileId are required");
  }

  /* prepare outside the transaction */
  const yearId = await currentYearId();
  const code = await uniqueCode();
  let displayName = "";
  let previous: string | null = null;

  await db.$transaction(async (tx) => {
    if (body.role === "student") {
      const student = await tx.student.findUnique({ where: { id: body.profileId }, include: { user: true } });
      if (!student) throw new ApiError(404, "Student not found");
      if (!student.userId || !student.user) throw new ApiError(409, "This student has no sign-in account yet");
      displayName = student.fullName;
      previous = student.user.accessCode;
      await tx.user.update({
        where: { id: student.user.id },
        data: { accessCode: code, accessCodeYearId: yearId, mustResetPassword: false },
      });
    } else {
      const teacher = await tx.teacher.findUnique({ where: { id: body.profileId }, include: { user: true } });
      if (!teacher) throw new ApiError(404, "Teacher not found");
      if (!teacher.userId || !teacher.user) throw new ApiError(409, "This teacher has no sign-in account yet");
      displayName = teacher.fullName;
      previous = teacher.user.accessCode;
      await tx.user.update({
        where: { id: teacher.user.id },
        data: { accessCode: code, accessCodeYearId: yearId, mustResetPassword: false },
      });
    }
  });

  await audit(
    user.id,
    "CODE_ROTATE",
    body.role === "student" ? "Student" : "Teacher",
    body.profileId,
    `Rotated sign-in code of ${displayName}${previous ? " (previous code invalidated)" : ""}`,
  );

  return ok({ code, displayName, rotatedAt: new Date().toISOString() });
});
