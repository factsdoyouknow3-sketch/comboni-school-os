import { randomBytes } from "node:crypto";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";

/**
 * CODES & ACCESS VAULT — every sign-in code in the school, with live status.
 * GET   ?role=STUDENT|TEACHER|DIRECTOR|GUARDIAN → the vault list
 * POST  { role, ids?, prefix?, rotate?, permanent? } → issue/rotate codes
 * PATCH { userId, action: "rotate" | "revoke" | "restore" }
 * Status model (honest, DB-derived):
 *   ACTIVE   — code set, bound to the current year (or permanent)
 *   EXPIRED  — code bound to a previous academic year
 *   USED     — the account has signed in at least once
 *   REVOKED  — code cleared by the Director
 */

function makeCode(prefix = ""): string {
  const raw = randomBytes(8).toString("base64url").replace(/[-_]/g, "").toUpperCase();
  return (prefix.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) + raw.slice(0, 8 - Math.min(prefix.length, 3))).slice(0, 8);
}

async function uniqueCode(prefix?: string): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = makeCode(prefix);
    const clash = await db.user.findFirst({ where: { accessCode: code }, select: { id: true } });
    if (!clash) return code;
  }
  return `C${Date.now().toString(36).toUpperCase().slice(-7)}`;
}

const VAULT_ROLES = ["STUDENT", "TEACHER", "GUARDIAN", "ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR", "CLASS_TEACHER"] as const;

export const GET = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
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
      ...(q ? { OR: [{ displayName: { contains: q } }, { accessCode: { contains: q.toUpperCase() } }] } : {}),
    },
    select: {
      id: true,
      displayName: true,
      role: true,
      accessCode: true,
      accessCodeYearId: true,
      mustResetPassword: true,
      createdAt: true,
      _count: { select: { sessions: true } },
      student: { select: { id: true, fullName: true, enrollments: { where: { isCurrent: true }, select: { sectionId: true } } } },
      teacher: { select: { id: true, fullName: true, subjectTaught: true } },
    },
    orderBy: { displayName: "asc" },
  });

  const rows = users.map((u) => {
    const status = !u.accessCode ? "NO CODE" : u.accessCodeYearId && u.accessCodeYearId !== yearId ? "EXPIRED" : u._count.sessions > 0 ? "USED" : "ACTIVE";
    const scope = u.student
      ? u.student.enrollments[0]?.sectionId ?? "—"
      : u.teacher
        ? u.teacher.subjectTaught
        : u.role.replace("_", " ");
    return {
      userId: u.id,
      name: u.student?.fullName ?? u.teacher?.fullName ?? u.displayName,
      role: u.role,
      code: u.accessCode,
      status,
      scope,
      personId: u.student?.id ?? u.teacher?.id ?? null,
      yearBound: u.accessCodeYearId,
      signedIn: u._count.sessions > 0,
      mustResetPassword: u.mustResetPassword,
      createdAt: u.createdAt.toISOString(),
    };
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
      revoked: rows.filter((r) => r.status === "NO CODE").length,
    },
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ role: "STUDENT" | "TEACHER"; ids?: string[]; prefix?: string; rotate?: boolean; permanent?: boolean }>(req);
  if (!["STUDENT", "TEACHER"].includes(body.role)) throw new ApiError(400, "role must be STUDENT or TEACHER");
  const yearId = await currentYearId();

  if (body.role === "STUDENT") {
    const students = await db.student.findMany({
      where: { status: "ACTIVE", user: { role: "STUDENT" }, ...(body.ids?.length ? { id: { in: body.ids } } : {}) },
      include: { user: true, enrollments: { where: { isCurrent: true }, include: { section: { include: { grade: true } } } } },
      orderBy: { fullName: "asc" },
    });
    const issued: { id: string; name: string; code: string; section: string }[] = [];
    for (const s of students) {
      if (!s.user) continue;
      const code = s.user.accessCode && !body.rotate ? s.user.accessCode : await uniqueCode(body.prefix);
      await db.user.update({
        where: { id: s.user.id },
        data: { accessCode: code, accessCodeYearId: body.permanent ? null : yearId },
      });
      issued.push({ id: s.id, name: s.fullName, code, section: s.enrollments[0] ? `Grade ${s.enrollments[0].section.grade.level}${s.enrollments[0].section.name}` : "—" });
    }
    await audit(user.id, "CODE_ISSUE", "User", "batch", `Issued ${issued.length} student code(s)${body.prefix ? ` prefix ${body.prefix.toUpperCase()}` : ""}.`);
    return ok({ issued }, 201);
  }

  const teachers = await db.teacher.findMany({
    where: { user: { role: "TEACHER" }, ...(body.ids?.length ? { id: { in: body.ids } } : {}) },
    include: { user: true, classTeacherOf: { include: { grade: true } } },
    orderBy: { fullName: "asc" },
  });
  const issued: { id: string; name: string; code: string; homerooms: string[] }[] = [];
  for (const t of teachers) {
    if (!t.user) continue;
    const code = t.user.accessCode && !body.rotate ? t.user.accessCode : await uniqueCode(body.prefix);
    await db.user.update({
      where: { id: t.user.id },
      data: { accessCode: code, accessCodeYearId: body.permanent ? null : yearId },
    });
    issued.push({ id: t.id, name: t.fullName, code, homerooms: t.classTeacherOf.map((s) => `Grade ${s.grade.level}${s.name}`) });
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
    await db.user.update({ where: { id: target.id }, data: { accessCode: null, accessCodeYearId: null } });
    await audit(user.id, "CODE_REVOKE", "User", target.id, `Revoked the access code of ${name}.`);
    return ok({ done: true, status: "NO CODE" });
  }

  const code = await uniqueCode(body.prefix);
  await db.user.update({ where: { id: target.id }, data: { accessCode: code, accessCodeYearId: yearId } });
  await audit(user.id, body.action === "rotate" ? "CODE_ROTATE" : "CODE_RESTORE", "User", target.id, `${body.action === "rotate" ? "Rotated" : "Restored"} the access code of ${name}.`);
  return ok({ done: true, code, status: "ACTIVE" });
});
