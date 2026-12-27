import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";
import { openCode } from "@/lib/code-crypto";
import { rotateUserCode } from "@/lib/access-codes";

/**
 * DIRECTOR CODE ROTATION — the spec contract.
 * POST { role: "student" | "teacher", profileId }
 *   → atomically invalidates the previous active code for that
 *     person, issues a fresh cryptographically random uppercase
 *     code (unambiguous alphabet), seals it at rest, terminates the
 *     person's live sessions, writes the audit entries and returns
 *     { code, displayName }. The old code stops authenticating the
 *     instant this commits.
 */

export const POST = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{ role: "student" | "teacher"; profileId: string }>(req);
  if (!body.profileId || !["student", "teacher"].includes(body.role)) {
    throw new ApiError(400, "role (student|teacher) and profileId are required");
  }

  /* prepare outside the transaction */
  const yearId = await currentYearId();
  let displayName = "";
  let previous: string | null = null;
  let userId = "";

  await db.$transaction(async (tx) => {
    if (body.role === "student") {
      const student = await tx.student.findUnique({ where: { id: body.profileId }, include: { user: true } });
      if (!student) throw new ApiError(404, "Student not found");
      if (!student.userId || !student.user) throw new ApiError(409, "This student has no sign-in account yet");
      displayName = student.fullName;
      userId = student.user.id;
      previous = openCode(student.user.accessCode);
      await tx.user.update({ where: { id: student.user.id }, data: { accessCodeYearId: yearId, mustResetPassword: false } });
      await rotateUserCode(tx, { userId: student.user.id, actorId: user.id });
    } else {
      const teacher = await tx.teacher.findUnique({ where: { id: body.profileId }, include: { user: true } });
      if (!teacher) throw new ApiError(404, "Teacher not found");
      if (!teacher.userId || !teacher.user) throw new ApiError(409, "This teacher has no sign-in account yet");
      displayName = teacher.fullName;
      userId = teacher.user.id;
      previous = openCode(teacher.user.accessCode);
      await tx.user.update({ where: { id: teacher.user.id }, data: { accessCodeYearId: yearId, mustResetPassword: false } });
      await rotateUserCode(tx, { userId: teacher.user.id, actorId: user.id });
    }
  });

  await audit(
    user.id,
    "CODE_ROTATE",
    body.role === "student" ? "Student" : "Teacher",
    body.profileId,
    `Rotated sign-in code of ${displayName}${previous ? ` (previous code ${previous} invalidated)` : ""}`,
  );

  const fresh = await db.user.findUnique({ where: { id: userId }, select: { accessCode: true } });
  return ok({ code: openCode(fresh?.accessCode) ?? "", displayName, rotatedAt: new Date().toISOString() });
});
