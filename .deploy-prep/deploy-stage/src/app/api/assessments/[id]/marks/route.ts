import { db } from "@/lib/db";
import { requireUser, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Marks-overhaul — unified grading workspace feed (create + edit modes).
 *
 * GET /api/assessments/:id/marks
 *   → assessment metadata (title, maxScore, status, version, resubmit info)
 *     plus the full student roster with existing scores.
 */
export const GET = route<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const assessment = await db.assessment.findUnique({
    where: { id },
    include: { subjectAssignment: { include: { subject: true, section: { include: { grade: true } }, teacher: true } } },
  });
  if (!assessment) throw new ApiError(404, "Assessment not found");

  const admin = user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN";
  const director = user.role === "DIRECTOR";
  const teacherOwns = user.teacher && assessment.subjectAssignment.teacherId === user.teacher.id;
  if (!teacherOwns && !admin && !director) throw new ApiError(403, "You are not the teacher of this assessment");

  const roster = await db.studentEnrollment.findMany({
    where: { sectionId: assessment.subjectAssignment.sectionId, isCurrent: true },
    include: { student: { include: { results: { where: { assessmentId: id } } } } },
    orderBy: { rollNumber: "asc" },
  });

  return ok({
    assessment: {
      id: assessment.id,
      name: assessment.name,
      type: assessment.type,
      maxScore: assessment.maxScore,
      date: assessment.date,
      status: assessment.status,
      publishedAt: assessment.publishedAt,
      updatedAt: assessment.updatedAt,
      version: assessment.version,
      subject: assessment.subjectAssignment.subject,
      sectionLabel: `Grade ${assessment.subjectAssignment.section.grade.level}${assessment.subjectAssignment.section.name}`,
      sectionId: assessment.subjectAssignment.sectionId,
      teacher: assessment.subjectAssignment.teacher ? { fullName: assessment.subjectAssignment.teacher.fullName } : null,
    },
    students: roster.map((r) => ({
      studentId: r.studentId,
      rollNumber: r.rollNumber,
      fullName: r.student.fullName,
      score: r.student.results[0]?.score ?? null,
      originalScore: r.student.results[0]?.originalScore ?? null,
    })),
  });
});
