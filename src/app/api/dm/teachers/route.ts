import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";
import { resolveYearId } from "@/lib/dm";

/**
 * DM TEACHERS — the faculty hub grouped by subject.
 * GET ?yearId=&subjectId=&q=
 *   → years, subjects (with teacher counts + assignment counts),
 *     teacher rows (filtered by subject or search).
 */
export const GET = route(async (req: Request) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));
  const subjectId = url.searchParams.get("subjectId");
  const q = (url.searchParams.get("q") ?? "").trim();

  const [years, subjects, teachers, assignments] = await Promise.all([
    db.academicYear.findMany({ where: { archived: false }, orderBy: { startDate: "desc" }, select: { id: true, name: true, isCurrent: true } }),
    db.subject.findMany({ orderBy: { name: "asc" } }),
    db.teacher.findMany({
      include: {
        user: { select: { avatarColor: true, email: true, accessCode: true } },
        classTeacherOf: { select: { id: true, name: true, grade: { select: { level: true } } } },
        assignments: {
          where: { academicYearId: yearId },
          select: { id: true, subjectId: true, sectionId: true, subject: { select: { id: true, name: true, code: true, color: true } }, section: { select: { name: true, gradeId: true } } },
        },
      },
      orderBy: { fullName: "asc" },
    }),
    db.subjectAssignment.findMany({
      where: { academicYearId: yearId },
      select: { subjectId: true, teacherId: true, sectionId: true },
    }),
  ]);

  let rows = teachers.map((t) => ({
    id: t.id,
    fullName: t.fullName,
    title: t.title,
    subjectTaught: t.subjectTaught,
    email: t.email,
    phone: t.phone,
    avatarColor: t.user?.avatarColor ?? null,
    hasCode: !!t.user?.accessCode,
    homeroom: t.classTeacherOf[0] ? `Grade ${t.classTeacherOf[0].grade.level}${t.classTeacherOf[0].name}` : null,
    canPostNews: t.canPostNews,
    canPostGallery: t.canPostGallery,
    /* subjects this teacher teaches THIS year (deduped) */
    subjects: [...new Map(t.assignments.map((a) => [a.subjectId, a.subject])).values()],
    classes: t.assignments.length,
    sectionIds: t.assignments.map((a) => a.sectionId),
  }));

  if (subjectId) rows = rows.filter((r) => r.subjects.some((s) => s.id === subjectId || s.code === subjectId || s.name === subjectId));
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter(
      (r) => r.fullName.toLowerCase().includes(needle) || r.id.toLowerCase().includes(needle) || r.subjectTaught.toLowerCase().includes(needle),
    );
  }

  return ok({
    yearId,
    years,
    subjects: subjects.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      color: s.color,
      icon: s.icon,
      teachers: new Set(assignments.filter((a) => a.subjectId === s.id).map((a) => a.teacherId)).size,
      classes: assignments.filter((a) => a.subjectId === s.id).length,
    })),
    teachers: rows,
    total: rows.length,
  });
});
