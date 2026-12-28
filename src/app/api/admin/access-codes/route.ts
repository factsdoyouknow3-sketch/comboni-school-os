import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";
import { openCode } from "@/lib/code-crypto";
import { issueUserCode, rotateUserCode } from "@/lib/access-codes";

/**
 * ACCESS CODES — bulk issue/rotate for a role roster.
 * POST { role: "STUDENT" | "TEACHER", ids?, rotate? }
 * Codes are sealed at rest; the response carries PLAINTEXT codes (one-time
 * reveal) exactly like before. Existing codes are only replaced when
 * rotate=true, otherwise their sealed value is revealed back.
 */
export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ role: "STUDENT" | "TEACHER"; ids?: string[]; prefix?: string; rotate?: boolean; permanent?: boolean }>(req);
  const role = body.role;
  if (!["STUDENT", "TEACHER"].includes(role)) throw new ApiError(400, "role must be STUDENT or TEACHER");
  const yearId = await currentYearId();
  const bindYear = body.permanent ? null : yearId;
  const prefix = (body.prefix ?? "").trim() || undefined;

  if (role === "STUDENT") {
    const students = await db.student.findMany({
      where: { status: "ACTIVE", ...(body.ids?.length ? { id: { in: body.ids } } : {}), user: { isNot: null } },
      include: { user: true, enrollments: { where: { isCurrent: true }, include: { section: { include: { grade: true } } } } },
      orderBy: { fullName: "asc" },
    });
    const issued: { id: string; name: string; code: string; section: string }[] = [];
    for (const s of students) {
      if (!s.user) continue;
      const code = s.user.accessCode && !body.rotate
        ? openCode(s.user.accessCode)
        : s.user.accessCode
          ? await rotateUserCode(db, { userId: s.user.id, actorId: user.id, yearId: bindYear, prefix })
          : await issueUserCode(db, { userId: s.user.id, actorId: user.id, yearId: bindYear, prefix });
      issued.push({ id: s.id, name: s.fullName, code: code ?? "", section: s.enrollments[0] ? `Grade ${s.enrollments[0].section.grade.level}${s.enrollments[0].section.name}` : "—" });
    }
    await audit(user.id, "ACCESS_CODES_ISSUE", "User", user.id, `Issued ${issued.length} student access codes for ${yearId}`);
    return ok({ yearId, role, issued });
  }

  const teachers = await db.teacher.findMany({ where: { ...(body.ids?.length ? { id: { in: body.ids } } : {}), user: { isNot: null } }, include: { user: true, classTeacherOf: { include: { grade: true } } }, orderBy: { fullName: "asc" } });
  const issued: { id: string; name: string; code: string; homerooms: string[] }[] = [];
  for (const t of teachers) {
    if (!t.user) continue;
    const code = t.user.accessCode && !body.rotate
      ? openCode(t.user.accessCode)
      : t.user.accessCode
        ? await rotateUserCode(db, { userId: t.user.id, actorId: user.id, yearId: bindYear, prefix })
        : await issueUserCode(db, { userId: t.user.id, actorId: user.id, yearId: bindYear, prefix });
    issued.push({ id: t.id, name: t.fullName, code: code ?? "", homerooms: t.classTeacherOf.map((s) => `Grade ${s.grade.level}${s.name}`) });
  }
  await audit(user.id, "ACCESS_CODES_ISSUE", "User", user.id, `Issued ${issued.length} teacher access codes for ${yearId}`);
  return ok({ yearId, role, issued });
});
