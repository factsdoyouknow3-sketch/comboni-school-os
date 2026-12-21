import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";

/**
 * SECTIONS (director console).
 * GET   → all sections with rosters, class teacher and subject assignments
 * PATCH → { sectionId, classTeacherId } set/clear the homeroom teacher.
 *         { sectionId, room } set the homeroom room (R-201…) — the same
 *         room every Student Mode report card, identity card and timetable
 *         renders. Audited either way.
 */
export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const sections = await db.section.findMany({
    include: {
      grade: true,
      classTeacher: true,
      _count: { select: { enrollments: { where: { isCurrent: true } } } },
      assignments: { where: { academicYearId: await currentYearId() }, include: { subject: true, teacher: true } },
    },
    orderBy: { id: "asc" },
  });
  const announcements = await db.announcement.findMany({ orderBy: { publishedAt: "desc" }, take: 6 });
  return ok({
    sections: sections.map((s) => ({
      id: s.id,
      label: `Grade ${s.grade.level}${s.name}`,
      stream: s.grade.stream,
      room: s.room,
      classTeacher: s.classTeacher,
      students: s._count.enrollments,
      subjects: s.assignments
        .map((a) => ({ id: a.id, subject: a.subject, teacher: a.teacher }))
        .sort((a, b) => a.subject.name.localeCompare(b.subject.name)),
    })),
    announcements,
  });
});

export const PATCH = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ sectionId: string; classTeacherId?: string | null; room?: string }>(req);
  if (!body.sectionId) throw new ApiError(400, "sectionId is required");
  const section = await db.section.findUnique({
    where: { id: body.sectionId },
    include: { grade: true, classTeacher: true },
  });
  if (!section) throw new ApiError(404, "Section not found");

  /* --- room set (one-tap, propagates to every identity surface) --- */
  if (typeof body.room === "string") {
    const room = body.room.trim().toUpperCase().slice(0, 12);
    if (!/^[-A-Z0-9 ]{1,12}$/.test(room)) throw new ApiError(400, "Room must be 1–12 letters/digits (e.g. R-201)");
    await db.section.update({ where: { id: section.id }, data: { room: room || null } });
    await audit(
      user.id,
      "SECTION_ROOM",
      "Section",
      section.id,
      `Room of Grade ${section.grade.level}${section.name}: ${section.room ?? "—"} → ${room || "—"}`,
    );
    return ok({ done: true, sectionId: section.id, room: room || null });
  }

  /* --- homeroom teacher set/clear --- */
  const classTeacherId = body.classTeacherId === undefined ? section.classTeacherId : body.classTeacherId;
  let teacherName = "—";
  if (classTeacherId) {
    const teacher = await db.teacher.findUnique({ where: { id: classTeacherId } });
    if (!teacher) throw new ApiError(404, "Teacher not found");
    teacherName = `${teacher.title} ${teacher.fullName}`;
  }

  await db.section.update({
    where: { id: section.id },
    data: { classTeacherId: classTeacherId ?? null },
  });

  await audit(
    user.id,
    "SECTION_CLASS_TEACHER",
    "Section",
    section.id,
    `Grade ${section.grade.level}${section.name} homeroom: ${section.classTeacher?.fullName ?? "—"} → ${teacherName}`,
  );
  return ok({ done: true, sectionId: section.id, classTeacherId: classTeacherId ?? null });
});

/* --- create a section under a grade (Students area: "+ Add Section") --- */
export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ gradeId: string; name: string }>(req);
  const grade = await db.grade.findUnique({ where: { id: body.gradeId } });
  if (!grade) throw new ApiError(404, "Grade not found");
  const name = (body.name ?? "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 2);
  if (!/^[A-Z]{1,2}$/.test(name)) throw new ApiError(400, "Section name must be 1–2 letters (A, B, C…)");
  const id = `${grade.id}${name}`;
  if (await db.section.findUnique({ where: { id } })) throw new ApiError(409, `Section ${id} already exists`);
  await db.section.create({ data: { id, gradeId: grade.id, name } });
  await audit(user.id, "SECTION_CREATE", "Section", id, `Added section ${grade.name}${name}`);
  return ok({ id, label: `${grade.level}${name}` }, 201);
});
