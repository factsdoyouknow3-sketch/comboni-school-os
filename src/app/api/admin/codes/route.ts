import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";
import { openCode } from "@/lib/code-crypto";
import { issueUserCode, restoreUserCode, revokeUserCode, rotateUserCode } from "@/lib/access-codes";

/**
 * CODES & ACCESS VAULT — every sign-in code in the school, with live status.
 * GET   ?role=STUDENT|TEACHER|DIRECTOR|GUARDIAN → the vault list (codes are
 *       revealed from their seals; ONE LoginCodeAuditLog REVEALED row is
 *       written per view, not per user)
 * POST  { role, ids?, prefix?, rotate?, permanent? } → issue/rotate codes
 * PATCH { userId, action: "rotate" | "revoke" | "restore" }
 * Status model (honest, DB-derived):
 *   ACTIVE   — code set, bound to the current year (or permanent)
 *   EXPIRED  — code bound to a previous academic year
 *   USED     — the account has signed in at least once
 *   REVOKED  — code inactive (codeRevokedAt set); the seal is kept so the
 *              Director can restore it, but login refuses it
 *   NO CODE  — the account never had a code
 */

const VAULT_ROLES = ["STUDENT", "TEACHER", "GUARDIAN", "ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR", "CLASS_TEACHER"] as const;

export const GET = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const roleParam = url.searchParams.get("role");
  const q = (url.searchParams.get("q") ?? "").trim();
  const userIdParam = (url.searchParams.get("userId") ?? "").trim();
  const yearId = await currentYearId();

  const roles = (roleParam && VAULT_ROLES.includes(roleParam as (typeof VAULT_ROLES)[number]) ? [roleParam] : [...VAULT_ROLES]) as Role[];
  const users = await db.user.findMany({
    where: {
      role: { in: roles },
      ...(userIdParam ? { id: userIdParam } : {}),
    },
    select: {
      id: true,
      displayName: true,
      role: true,
      accessCode: true,
      accessCodeYearId: true,
      codeRevokedAt: true,
      mustResetPassword: true,
      createdAt: true,
      _count: { select: { sessions: true } },
      student: { select: { id: true, fullName: true, enrollments: { where: { isCurrent: true }, select: { sectionId: true } } } },
      teacher: { select: { id: true, fullName: true, subjectTaught: true } },
    },
    orderBy: { displayName: "asc" },
  });

  const rows = users
    .map((u) => {
      const code = openCode(u.accessCode);
      const status = u.codeRevokedAt
        ? "REVOKED"
        : !u.accessCode
          ? "NO CODE"
          : u.accessCodeYearId && u.accessCodeYearId !== yearId
            ? "EXPIRED"
            : u._count.sessions > 0
              ? "USED"
              : "ACTIVE";
      const scope = u.student
        ? u.student.enrollments[0]?.sectionId ?? "—"
        : u.teacher
          ? u.teacher.subjectTaught
          : u.role.replace("_", " ");
      return {
        userId: u.id,
        name: u.student?.fullName ?? u.teacher?.fullName ?? u.displayName,
        role: u.role,
        code,
        status,
        scope,
        personId: u.student?.id ?? u.teacher?.id ?? null,
        yearBound: u.accessCodeYearId,
        signedIn: u._count.sessions > 0,
        mustResetPassword: u.mustResetPassword,
        createdAt: u.createdAt.toISOString(),
      };
    })
    /* codes are sealed at rest, so code search happens post-reveal */
    .filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()) || (r.code ?? "").includes(q.toUpperCase()));

  /* ONE audit entry per vault view (never one per user) */
  await db.loginCodeAuditLog.create({
    data: {
      userId: user.id,
      actorId: user.id,
      action: "REVEALED",
      codeVersion: 1,
      detail: `vault-list ${rows.length} codes${q ? ` (q="${q}")` : ""}`,
    },
  });

  return ok({
    yearId,
    rows,
    counts: {
      total: rows.length,
      active: rows.filter((r) => r.status === "ACTIVE").length,
      used: rows.filter((r) => r.status === "USED").length,
      expired: rows.filter((r) => r.status === "EXPIRED").length,
      noCode: rows.filter((r) => r.status === "NO CODE").length,
      revoked: rows.filter((r) => r.status === "REVOKED").length,
    },
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ role: "STUDENT" | "TEACHER"; ids?: string[]; prefix?: string; rotate?: boolean; permanent?: boolean }>(req);
  if (!["STUDENT", "TEACHER"].includes(body.role)) throw new ApiError(400, "role must be STUDENT or TEACHER");
  const yearId = await currentYearId();
  const bindYear = body.permanent ? null : yearId;
  /* the generator's optional prefix (e.g. "9A") heads every minted code */
  const prefix = (body.prefix ?? "").trim() || undefined;

  if (body.role === "STUDENT") {
    const students = await db.student.findMany({
      where: { status: "ACTIVE", user: { role: "STUDENT" }, ...(body.ids?.length ? { id: { in: body.ids } } : {}) },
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
    await audit(user.id, "CODE_ISSUE", "User", "batch", `Issued ${issued.length} student code(s).`);
    return ok({ issued }, 201);
  }

  /* class teachers are teachers too — the whole faculty is in scope */
  const teachers = await db.teacher.findMany({
    where: { user: { role: { in: ["TEACHER", "CLASS_TEACHER"] } }, ...(body.ids?.length ? { id: { in: body.ids } } : {}) },
    include: { user: true, classTeacherOf: { include: { grade: true } } },
    orderBy: { fullName: "asc" },
  });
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
  await audit(user.id, "CODE_ISSUE", "User", "batch", `Issued ${issued.length} teacher code(s).`);
  return ok({ issued }, 201);
});

export const PATCH = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ userId: string; action: "rotate" | "revoke" | "restore"; prefix?: string }>(req);
  if (!body.userId || !["rotate", "revoke", "restore"].includes(body.action)) throw new ApiError(400, "userId and action (rotate|revoke|restore) are required");
  const target = await db.user.findUnique({ where: { id: body.userId }, include: { student: { select: { fullName: true } }, teacher: { select: { fullName: true } } } });
  if (!target) throw new ApiError(404, "Account not found");
  const name = target.student?.fullName ?? target.teacher?.fullName ?? target.displayName;
  const yearId = await currentYearId();

  if (body.action === "revoke") {
    /* the sealed code + hash stay on the row — only the active flag flips */
    await revokeUserCode(db, { userId: target.id, actorId: user.id });
    await audit(user.id, "CODE_REVOKE", "User", target.id, `Revoked the access code of ${name}.`);
    return ok({ done: true, status: "REVOKED" });
  }

  if (body.action === "restore") {
    await restoreUserCode(db, { userId: target.id, actorId: user.id });
    await audit(user.id, "CODE_RESTORE", "User", target.id, `Restored the access code of ${name}.`);
    return ok({ done: true, code: openCode(target.accessCode), status: "ACTIVE" });
  }

  const code = await rotateUserCode(db, { userId: target.id, actorId: user.id, yearId, prefix: (body.prefix ?? "").trim() || undefined });
  await audit(user.id, "CODE_ROTATE", "User", target.id, `Rotated the access code of ${name}.`);
  return ok({ done: true, code, status: "ACTIVE" });
});
