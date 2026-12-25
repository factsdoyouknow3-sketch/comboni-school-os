import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";
import { titled, resolveYearId } from "@/lib/dm";

/**
 * DM STUDENTS — the year-scoped roster hub.
 * GET  ?yearId=&gradeId=&sectionId=&q=
 *      → years, grades with sections (+counts), roster rows
 *      (search across all grades when q is present).
 * POST { sectionId, orderedIds } — persistent roster reorder:
 *      rewrites roll numbers 1..n in the given order (drag-drop).
 * PATCH { studentId, toSectionId } — transfer a student between
 *      sections of the same year; gets the next roll number.
 */
export const GET = route(async (req: Request) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));
  const gradeId = url.searchParams.get("gradeId");
  const sectionId = url.searchParams.get("sectionId");
  const q = (url.searchParams.get("q") ?? "").trim();

  const [years, grades, sections, enrollments] = await Promise.all([
    db.academicYear.findMany({
      where: { archived: false },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true, isCurrent: true, startDate: true, endDate: true },
    }),
    db.grade.findMany({ orderBy: { level: "asc" } }),
    db.section.findMany({
      include: { grade: true, classTeacher: { select: { id: true, fullName: true, title: true } } },
      orderBy: [{ grade: { level: "asc" } }, { name: "asc" }],
    }),
    db.studentEnrollment.findMany({
      where: { academicYearId: yearId },
      include: {
        student: {
          select: {
            id: true, fullName: true, sex: true, status: true,
            guardianPhone: true, guardianName: true, createdAt: true,
            user: { select: { avatarColor: true, email: true } },
          },
        },
        section: { include: { grade: true } },
      },
      orderBy: [{ section: { grade: { level: "asc" } } }, { section: { name: "asc" } }, { rollNumber: "asc" }],
    }),
  ]);

  /* search filters across every section (grade still respected) */
  let rows = enrollments;
  if (sectionId) rows = rows.filter((e) => e.sectionId === sectionId);
  else if (gradeId) rows = rows.filter((e) => e.section.gradeId === gradeId);
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter(
      (e) => e.student.fullName.toLowerCase().includes(needle) || e.student.id.toLowerCase().includes(needle),
    );
  }

  return ok({
    yearId,
    years: years.map((y) => ({ id: y.id, name: y.name, isCurrent: y.isCurrent, startDate: y.startDate, endDate: y.endDate })),
    grades: grades.map((g) => ({
      id: g.id,
      level: g.level,
      name: g.name,
      stream: g.stream,
      sections: sections
        .filter((s) => s.gradeId === g.id)
        .map((s) => ({
          id: s.id,
          name: s.name,
          gradeId: g.id,
          label: `Grade ${g.level}${s.name}`,
          room: s.room,
          classTeacher: s.classTeacher ? titled(s.classTeacher.title, s.classTeacher.fullName) : null,
          students: enrollments.filter((e) => e.sectionId === s.id && e.student.status === "ACTIVE").length,
        })),
      students: enrollments.filter((e) => e.section.gradeId === g.id && e.student.status === "ACTIVE").length,
    })),
    students: rows.map((e) => ({
      id: e.student.id,
      fullName: e.student.fullName,
      sex: e.student.sex,
      status: e.student.status,
      avatarColor: e.student.user?.avatarColor ?? null,
      email: e.student.user?.email ?? null,
      sectionId: e.sectionId,
      sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
      gradeLevel: e.section.grade.level,
      rollNumber: e.rollNumber,
      guardianPhone: e.student.guardianPhone,
      guardianName: e.student.guardianName,
      createdAt: e.student.createdAt,
    })),
    total: rows.length,
  });
});

/* ---------- drag-drop reorder: rewrite roll numbers ---------- */
export const POST = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{ sectionId: string; orderedIds: string[]; yearId?: string }>(req);
  if (!body.sectionId || !Array.isArray(body.orderedIds) || body.orderedIds.length === 0) {
    throw new ApiError(400, "sectionId and orderedIds are required");
  }
  if (new Set(body.orderedIds).size !== body.orderedIds.length) {
    throw new ApiError(400, "orderedIds contains duplicates");
  }
  const section = await db.section.findUnique({ where: { id: body.sectionId }, include: { grade: true } });
  if (!section) throw new ApiError(404, "Section not found");
  /* the reorder is year-scoped exactly like the roster view — never
     touching enrollments of another academic year */
  const yearId = await resolveYearId(body.yearId ?? null);

  /* integrity guard: the submitted order must cover the ENTIRE section
     roster. A partial list (e.g. a search-filtered roster) would rewrite
     rolls 1..k and duplicate numbers across the leftover students. */
  const enrolled = await db.studentEnrollment.findMany({
    where: { sectionId: body.sectionId, academicYearId: yearId },
    select: { studentId: true },
  });
  const enrolledIds = new Set(enrolled.map((e) => e.studentId));
  const missing = [...enrolledIds].filter((id) => !body.orderedIds.includes(id));
  if (missing.length > 0 || body.orderedIds.length !== enrolledIds.size) {
    throw new ApiError(409, "Reorder must include every student of the section — clear the search filter and try again");
  }

  const result = await db.$transaction(
    body.orderedIds.map((studentId, i) =>
      db.studentEnrollment.updateMany({
        where: { studentId, sectionId: body.sectionId, academicYearId: yearId },
        data: { rollNumber: i + 1 },
      }),
    ),
  );
  const touched = result.reduce((n, r) => n + r.count, 0);
  if (touched === 0) throw new ApiError(409, "No enrollments matched this section in that academic year");
  await audit(user.id, "ROSTER_REORDER", "Section", section.id, `Reordered roster of Grade ${section.grade.level}${section.name} (${body.orderedIds.length} students, ${yearId})`);
  return ok({ done: true, count: body.orderedIds.length });
});

/* ---------- transfer between sections (same year) ---------- */
export const PATCH = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{ studentId: string; toSectionId: string; yearId?: string }>(req);
  if (!body.studentId || !body.toSectionId) throw new ApiError(400, "studentId and toSectionId are required");
  const yearId = await resolveYearId(body.yearId ?? null);

  const [enrollment, target] = await Promise.all([
    db.studentEnrollment.findFirst({ where: { studentId: body.studentId, academicYearId: yearId }, include: { student: true, section: true } }),
    db.section.findUnique({ where: { id: body.toSectionId }, include: { grade: true } }),
  ]);
  if (!enrollment) throw new ApiError(404, "Student is not enrolled in this year");
  if (!target) throw new ApiError(404, "Target section not found");
  if (enrollment.sectionId === target.id) throw new ApiError(409, "Student is already in that section");

  const last = await db.studentEnrollment.findFirst({
    where: { sectionId: target.id, academicYearId: yearId },
    orderBy: { rollNumber: "desc" },
    select: { rollNumber: true },
  });

  await db.studentEnrollment.update({
    where: { id: enrollment.id },
    data: { sectionId: target.id, gradeId: target.gradeId, rollNumber: (last?.rollNumber ?? 0) + 1 },
  });
  await audit(
    user.id,
    "STUDENT_TRANSFER",
    "Student",
    body.studentId,
    `${enrollment.student.fullName}: ${enrollment.sectionId} → ${target.id} (Grade ${target.grade.level}${target.name})`,
  );
  return ok({ done: true, toSection: target.id });
});
