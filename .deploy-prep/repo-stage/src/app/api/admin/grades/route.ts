import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";

/**
 * GRADES — the vertical spine of the Students area.
 * GET  → every grade with its sections (incl. live roster counts).
 * POST → { level: 9..14, name?, stream? } → add a grade ("Grade 13",
 *        "Grade 9", …). Level must be unique; the id is zero-padded
 *        from the level ("13").
 */
export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const grades = await db.grade.findMany({
    include: { sections: { include: { _count: { select: { enrollments: { where: { isCurrent: true } } } } } } },
    orderBy: { level: "asc" },
  });
  return ok({
    grades: grades.map((g) => ({
      id: g.id,
      level: g.level,
      name: g.name,
      stream: g.stream,
      sections: g.sections
        .map((s) => ({ id: s.id, name: s.name, label: `${g.level}${s.name}`, room: s.room, students: s._count.enrollments }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      students: g.sections.reduce((n, s) => n + s._count.enrollments, 0),
    })),
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ level: number; name?: string; stream?: string }>(req);
  const level = Number(body.level);
  if (!Number.isInteger(level) || level < 1 || level > 14) throw new ApiError(400, "Level must be a whole number 1–14");
  if (await db.grade.findFirst({ where: { level } })) throw new ApiError(409, `Grade level ${level} already exists`);
  const id = String(level);
  const name = (body.name ?? `Grade ${level}`).trim().slice(0, 24);
  const stream = (body.stream ?? "General").trim().slice(0, 30);
  await db.grade.create({ data: { id, level, name, stream } });
  await audit(user.id, "GRADE_CREATE", "Grade", id, `Added ${name} (stream: ${stream})`);
  return ok({ id, level, name }, 201);
});
