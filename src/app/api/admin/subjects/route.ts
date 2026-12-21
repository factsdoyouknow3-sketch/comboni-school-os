import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";

/**
 * SUBJECT REGISTRY — the curriculum vocabulary the Director controls.
 * GET  → every subject + how many classes teach it this year
 * POST → create a custom subject (name, code, color, icon) that can then
 *        be assigned to any section through /api/admin/assignments.
 */
export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const yearId = await currentYearId();
  const subjects = await db.subject.findMany({
    include: { assignments: { where: { academicYearId: yearId }, select: { id: true, sectionId: true } } },
    orderBy: { name: "asc" },
  });
  return ok({
    yearId,
    subjects: subjects.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      color: s.color,
      icon: s.icon,
      description: s.description ?? null,
      classes: s.assignments.length,
      sectionIds: s.assignments.map((a) => a.sectionId),
    })),
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ name: string; code?: string; color?: string; icon?: string; description?: string; category?: string; weight?: number }>(req);
  const name = body.name?.trim().replace(/\s+/g, " ");
  if (!name || name.length < 3) throw new ApiError(400, "Subject name must be at least 3 characters");

  // id/code: uppercase alnum, default derived from the name
  let code = (body.code ?? name).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code) code = `SUB${Date.now().toString(36).toUpperCase().slice(-4)}`;
  if (code.length > 6) code = code.slice(0, 6);
  const clash = await db.subject.findFirst({ where: { OR: [{ id: code }, { code }] } });
  if (clash) throw new ApiError(409, `A subject with code ${code} already exists (${clash.name})`);

  const color = /^#[0-9a-fA-F]{6}$/.test(body.color ?? "") ? body.color! : "#7c6ea9";
  const icon = (body.icon ?? "BookOpen").trim() || "BookOpen";

  const subject = await db.subject.create({
    data: {
      id: code,
      name,
      code,
      color,
      icon,
      description: [body.category, body.weight != null ? `weight ${body.weight}` : null].filter(Boolean).join(" · ") || body.description?.trim() || null,
    },
  });
  await audit(user.id, "SUBJECT_CREATE", "Subject", subject.id, `Created subject ${name} (${code}).`);
  return ok({ subject: { id: subject.id, name: subject.name, code: subject.code, color: subject.color, icon: subject.icon, description: subject.description } }, 201);
});
