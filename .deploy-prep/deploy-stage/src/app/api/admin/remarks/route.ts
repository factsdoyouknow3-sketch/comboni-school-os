import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentTermId, audit } from "@/lib/compute";

/**
 * TEACHER'S REMARK DESK — the Director's hand-written report card remark.
 * One row per student per term; when present it replaces the derived
 * remark on the Student Mode report card (and its print output).
 * GET    ?studentId&termId → one row · no params → the latest 30 school-wide
 * PUT    { studentId, termId, text } → upsert (empty text deletes)
 * DELETE ?studentId&termId → clear back to the derived remark
 */
export const GET = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const studentId = url.searchParams.get("studentId");
  const termId = url.searchParams.get("termId") || (await currentTermId());

  if (studentId) {
    const row = await db.studentRemark.findUnique({
      where: { studentId_termId: { studentId, termId } },
      include: { student: { select: { fullName: true } } },
    });
    return ok({ termId, row: row ? { id: row.id, studentId: row.studentId, studentName: row.student.fullName, termId: row.termId, text: row.text, updatedAt: row.updatedAt.toISOString() } : null });
  }

  const rows = await db.studentRemark.findMany({
    include: { student: { select: { id: true, fullName: true, user: { select: { avatarColor: true } } } } },
    orderBy: { updatedAt: "desc" },
    take: 30,
  });
  return ok({
    rows: rows.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.student.fullName,
      avatarColor: r.student.user?.avatarColor ?? null,
      termId: r.termId,
      text: r.text,
      updatedAt: r.updatedAt.toISOString(),
    })),
  });
});

export const PUT = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ studentId: string; termId: string; text: string }>(req);
  if (!body.studentId || !body.termId) throw new ApiError(400, "studentId and termId are required");
  const text = (body.text ?? "").trim();
  const student = await db.student.findUnique({ where: { id: body.studentId }, select: { id: true, fullName: true } });
  if (!student) throw new ApiError(404, "Student not found");

  if (!text) {
    await db.studentRemark.deleteMany({ where: { studentId: body.studentId, termId: body.termId } });
    await audit(user.id, "REMARK_CLEAR", "StudentRemark", `${body.studentId}/${body.termId}`, `Cleared the custom remark for ${student.fullName}.`);
    return ok({ done: true, cleared: true });
  }

  await db.studentRemark.upsert({
    where: { studentId_termId: { studentId: body.studentId, termId: body.termId } },
    create: { studentId: body.studentId, termId: body.termId, text },
    update: { text },
  });
  await audit(user.id, "REMARK_SET", "StudentRemark", `${body.studentId}/${body.termId}`, `Set the report card remark for ${student.fullName}.`);
  return ok({ done: true, text });
});

export const DELETE = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const studentId = url.searchParams.get("studentId");
  const termId = url.searchParams.get("termId");
  if (!studentId || !termId) throw new ApiError(400, "studentId and termId are required");
  await db.studentRemark.deleteMany({ where: { studentId, termId } });
  await audit(user.id, "REMARK_CLEAR", "StudentRemark", `${studentId}/${termId}`, "Cleared the custom remark.");
  return ok({ done: true });
});
