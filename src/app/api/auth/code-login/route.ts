import { db } from "@/lib/db";
import { createSession, rateLimit } from "@/lib/auth";
import { ok, readJson, route, ApiError } from "@/lib/api";

/**
 * CODE LOGIN — the cross-mode sign-in contract.
 * POST { role: "STUDENT" | "TEACHER", identifierName, accessCode, dryRun? }
 *   → normalize (trim, uppercase code, case-insensitive name) and
 *     verify role + person + code. By default mints a session scoped
 *     strictly to that studentId / teacherId; with dryRun: true it only
 *     VERIFIES (the Director's own session is never replaced — used by
 *     the Profile code tester).
 */
export const POST = route(async (req: Request) => {
  const body = await readJson<{ role?: "STUDENT" | "TEACHER"; identifierName: string; accessCode: string; profileId?: string; dryRun?: boolean }>(req);
  const name = (body.identifierName ?? "").trim().toLowerCase();
  const code = (body.accessCode ?? "").trim().toUpperCase();
  const role = body.role ?? "STUDENT";
  if (!code || (!name && !body.profileId)) throw new ApiError(400, "identifierName (or profileId) and accessCode are required");

  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!rateLimit(`code-login:${ip}`, 12, 60_000)) throw new ApiError(429, "Too many attempts — try again in a minute");

  const candidate = await db.user.findUnique({ where: { accessCode: code }, include: { student: true, teacher: true } });
  if (!candidate || !candidate.accessCode) throw new ApiError(401, "That code is not active");

  const matchesRole = candidate.role === role || (role === "TEACHER" && candidate.role === "CLASS_TEACHER");
  if (!matchesRole) throw new ApiError(401, `That code does not belong to a ${role.toLowerCase()}`);

  const byId = body.profileId && (candidate.student?.id === body.profileId || candidate.teacher?.id === body.profileId);
  const personName = candidate.student?.fullName ?? candidate.teacher?.fullName ?? candidate.displayName;
  const matchesName = !name || personName.trim().toLowerCase() === name || candidate.displayName.trim().toLowerCase() === name;
  if (!byId && !matchesName) throw new ApiError(401, "The name does not match this code");

  if (body.dryRun) {
    /* verification only — never replaces the caller's session */
    return ok({
      user: { id: candidate.id, email: candidate.email, role: candidate.role, displayName: candidate.displayName },
      profileId: candidate.student?.id ?? candidate.teacher?.id ?? null,
    });
  }

  const token = await createSession(candidate.id);
  return ok({
    user: { id: candidate.id, email: candidate.email, role: candidate.role, displayName: candidate.displayName },
    profileId: candidate.student?.id ?? candidate.teacher?.id ?? null,
    token,
  });
});
