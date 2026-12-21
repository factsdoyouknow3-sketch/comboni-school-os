import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentTermId, currentYearId, audit } from "@/lib/compute";

/**
 * SEMESTER PROGRESS (director oversight) — for every SubjectAssignment of
 * the current year (+ selected term), whether the subject's teacher has
 * hit Finish Semester, who and when. Grouped by grade/section client-side.
 * PATCH { assignmentId, termId?, sealed } → the Director's own seal/unseal
 * (same TermCompletion row the teacher writes, audited separately).
 */
export const GET = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");

  const url = new URL(req.url);
  const termId = url.searchParams.get("termId") || (await currentTermId());
  const yearId = await currentYearId();

  const assignments = await db.subjectAssignment.findMany({
    where: { academicYearId: yearId },
    include: {
      subject: { select: { id: true, name: true, code: true, color: true, icon: true } },
      teacher: { select: { id: true, fullName: true, title: true } },
      section: { include: { grade: { select: { level: true, name: true } } } },
      termCompletions: { where: { termId }, select: { id: true, completedAt: true, teacherId: true } },
    },
    orderBy: [{ sectionId: "asc" }, { subject: { name: "asc" } }],
  });

  // published assessment counts per assignment (has any data at all)
  const withResults = new Set(
    (
      await db.assessment.findMany({
        where: { subjectAssignmentId: { in: assignments.map((a) => a.id) }, status: "PUBLISHED", termId },
        select: { subjectAssignmentId: true },
        distinct: ["subjectAssignmentId"],
      })
    ).map((a) => a.subjectAssignmentId),
  );

  return ok({
    termId,
    assignments: assignments.map((a) => ({
      assignmentId: a.id,
      sectionId: a.section.id,
      sectionLabel: `Grade ${a.section.grade.level}${a.section.name}`,
      gradeLevel: a.section.grade.level,
      subject: a.subject,
      teacher: a.teacher ? a.teacher.fullName : null,
      teacherId: a.teacherId,
      finished: a.termCompletions.length > 0,
      finishedAt: a.termCompletions[0]?.completedAt?.toISOString() ?? null,
      hasPublishedResults: withResults.has(a.id),
    })),
  });
});

/* Director semester seal — writes/clears the same TermCompletion the
   teacher's Finish Semester desk writes, attributed to the assignment's
   teacher but audited as a director action. */
export const PATCH = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ assignmentId: string; termId?: string; sealed: boolean }>(req);
  if (!body.assignmentId) throw new ApiError(400, "assignmentId is required");
  const termId = body.termId || (await currentTermId());
  const yearId = await currentYearId();

  const assignment = await db.subjectAssignment.findUnique({
    where: { id: body.assignmentId },
    include: { subject: { select: { name: true } }, section: { include: { grade: true } } },
  });
  if (!assignment) throw new ApiError(404, "Assignment not found");
  if (assignment.academicYearId !== yearId) throw new ApiError(400, "Assignment belongs to another year");

  if (body.sealed) {
    await db.termCompletion.upsert({
      where: { subjectAssignmentId_termId: { subjectAssignmentId: assignment.id, termId } },
      create: { subjectAssignmentId: assignment.id, termId, teacherId: assignment.teacherId },
      update: {},
    });
    await audit(user.id, "SEMESTER_SEAL", "TermCompletion", `${assignment.id}/${termId}`, `Director sealed ${assignment.subject.name} · Grade ${assignment.section.grade.level}${assignment.section.name}.`);
    return ok({ done: true, sealed: true });
  }

  await db.termCompletion.deleteMany({ where: { subjectAssignmentId: assignment.id, termId } });
  await audit(user.id, "SEMESTER_UNSEAL", "TermCompletion", `${assignment.id}/${termId}`, `Director unsealed ${assignment.subject.name} · Grade ${assignment.section.grade.level}${assignment.section.name}.`);
  return ok({ done: true, sealed: false });
});
