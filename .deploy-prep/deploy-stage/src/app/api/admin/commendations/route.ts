import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit, notify } from "@/lib/compute";

/**
 * COMMENDATIONS DESK — the Director's gold-ribbon feed, bound directly to
 * the Student Mode report card bottom cards (Achievement rows render as
 * the report card's commendations, newest first, top 4).
 * GET    ?studentId= → that student's ribbon history, else the school feed
 * POST   { studentId, title, tier } → create + notify the student
 * DELETE ?id= → remove
 */
export const GET = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const studentId = url.searchParams.get("studentId");
  const yearId = await currentYearId();

  const rows = await db.achievement.findMany({
    where: studentId ? { studentId } : { academicYearId: yearId },
    include: { student: { select: { id: true, fullName: true, user: { select: { avatarColor: true } } }, }, },
    orderBy: { date: "desc" },
    take: 40,
  });
  return ok({
    yearId,
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.student.fullName,
      avatarColor: r.student.user?.avatarColor ?? null,
      title: r.title,
      description: r.description,
      icon: r.icon,
      tier: r.tier,
      date: r.date.toISOString(),
    })),
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ studentId: string; title: string; tier?: string; icon?: string; description?: string; date?: string }>(req);
  if (!body.studentId) throw new ApiError(400, "studentId is required");
  const title = body.title?.trim();
  if (!title || title.length < 3) throw new ApiError(400, "Give the commendation a title");

  const student = await db.student.findUnique({ where: { id: body.studentId }, include: { user: { select: { id: true } } } });
  if (!student) throw new ApiError(404, "Student not found");
  const yearId = await currentYearId();
  const tier = ["GOLD", "SILVER", "BRONZE"].includes((body.tier ?? "").toUpperCase()) ? (body.tier ?? "GOLD").toUpperCase() : "GOLD";

  const row = await db.achievement.create({
    data: {
      studentId: student.id,
      title,
      description: body.description?.trim() || `Commended by the Director's office — ${tier.toLowerCase()} tier.`,
      icon: body.icon?.trim() || "Award",
      tier,
      date: body.date ? new Date(body.date) : new Date(),
      academicYearId: yearId,
    },
  });
  if (student.user) {
    await notify(student.user.id, "ACHIEVEMENT", "A new commendation", `${title} — added to your report card.`, "report-card");
  }
  await audit(user.id, "ACHIEVEMENT_ADD", "Achievement", row.id, `Commended ${student.fullName} — ${title} (${tier}).`);
  return ok({ row: { id: row.id, title: row.title, tier: row.tier, date: row.date.toISOString() } }, 201);
});

export const DELETE = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new ApiError(400, "id is required");
  const row = await db.achievement.findUnique({ where: { id }, include: { student: { select: { fullName: true } } } });
  if (!row) throw new ApiError(404, "Commendation not found");
  await db.achievement.delete({ where: { id } });
  await audit(user.id, "ACHIEVEMENT_REMOVE", "Achievement", id, `Removed commendation "${row.title}" from ${row.student.fullName}.`);
  return ok({ done: true });
});
