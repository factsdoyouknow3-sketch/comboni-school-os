import { db } from "@/lib/db";
import { requireUser, ApiError, readJson } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";

type Ctx = { params: Promise<{ sectionId: string }> };

/**
 * Marks-overhaul — the per-class Assessment Hub feed.
 *
 * GET  /api/classes/:sectionId/assessments?assignmentId=…
 *      → every assessment of that class (+subject filter) with graded counts,
 *        resubmit version and status for the hub card list.
 *
 * POST /api/classes/:sectionId/assessments
 *      → create a draft assessment ("Add New Test" modal).
 */
export const GET = route<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { sectionId } = await ctx.params;
  const url = new URL(req.url);
  const assignmentId = url.searchParams.get("assignmentId");

  const assignments = await db.subjectAssignment.findMany({
    where: {
      sectionId,
      ...(user.teacher ? { teacherId: user.teacher.id } : {}),
      academicYearId: await currentYearId(),
    },
    include: { subject: true, section: { include: { grade: true } } },
  });
  if (assignments.length === 0) throw new ApiError(403, "You do not teach in this class");

  const scope = assignmentId ? assignments.filter((a) => a.id === assignmentId) : assignments;
  const assessments = await db.assessment.findMany({
    where: { subjectAssignmentId: { in: scope.map((a) => a.id) } },
    include: { _count: { select: { results: true } } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });

  const enrollment = await db.studentEnrollment.count({ where: { sectionId, isCurrent: true } });

  /* ---------- class performance — the hero stat ----------
     How the class is doing on this subject: every published result
     measured as a share of its own maximum, averaged. Drafts never
     count, and the number moves on every publish / resubmit. */
  const published = assessments.filter((x) => x.status === "PUBLISHED");
  let classAverage: number | null = null;
  if (published.length > 0) {
    const marks = await db.result.findMany({
      where: { assessmentId: { in: published.map((x) => x.id) } },
      select: { score: true, assessment: { select: { maxScore: true } } },
    });
    if (marks.length > 0) {
      const sum = marks.reduce((acc, m) => acc + (m.score / Math.max(m.assessment.maxScore, 1)) * 100, 0);
      classAverage = Math.round((sum / marks.length) * 10) / 10;
    }
  }

  return ok({
    roster: enrollment,
    classAverage,
    sectionLabel: assignments[0] ? `Grade ${assignments[0].section.grade.level}${assignments[0].section.name}` : "",
    subjects: assignments.map((a) => ({
      id: a.id,
      subject: { id: a.subject.id, name: a.subject.name, color: a.subject.color, icon: a.subject.icon },
    })),
    assessments: assessments.map((a) => {
      const owner = assignments.find((x) => x.id === a.subjectAssignmentId);
      return {
        id: a.id,
        name: a.name,
        type: a.type,
        maxScore: a.maxScore,
        date: a.date,
        status: a.status,
        publishedAt: a.publishedAt,
        updatedAt: a.updatedAt,
        version: a.version,
        subject: owner
          ? { id: owner.subject.id, name: owner.subject.name, color: owner.subject.color, icon: owner.subject.icon }
          : null,
        graded: a._count.results,
        roster: enrollment,
      };
    }),
  });
});

const TYPE_WHITELIST = new Set(["QUIZ", "TEST", "ASSIGNMENT", "EXAM", "MIDTERM", "FINAL", "PRACTICAL", "PROJECT"]);

export const POST = route<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { sectionId } = await ctx.params;
  if (!user.teacher) throw new ApiError(403, "Teacher access only");
  const body = await readJson<{ assignmentId?: string; name?: string; type?: string; maxScore?: number; date?: string }>(req);

  const name = (body.name ?? "").trim().slice(0, 80);
  if (!name) throw new ApiError(400, "Assessment name is required");
  const maxScore = Number(body.maxScore);
  if (!Number.isFinite(maxScore) || maxScore <= 0 || maxScore > 500) throw new ApiError(400, "Max score must be between 1 and 500");
  const type = body.type && TYPE_WHITELIST.has(body.type) ? body.type : "TEST";

  const assignment = await db.subjectAssignment.findFirst({
    where: { id: body.assignmentId ?? "_", sectionId, teacherId: user.teacher.id, academicYearId: await currentYearId() },
  });
  if (!assignment) throw new ApiError(404, "You do not teach this subject in this class");

  const firstTerm =
    (await db.term.findFirst({ where: { academicYearId: assignment.academicYearId, isCurrent: true } })) ??
    (await db.term.findFirst({ where: { academicYearId: assignment.academicYearId }, orderBy: { startDate: "asc" } }));

  const assessment = await db.assessment.create({
    data: {
      id: `AS-${Date.now().toString(36).toUpperCase()}`,
      subjectAssignmentId: assignment.id,
      name,
      type,
      maxScore,
      date: body.date ? new Date(body.date) : new Date(),
      termId: firstTerm?.id ?? assignment.termId ?? "2026/27-S1",
      status: "DRAFT",
      createdByTeacherId: user.teacher.id,
    },
  });
  await audit(user.id, "ASSESSMENT_CREATE", "Assessment", assessment.id, `Created ${name} (${maxScore}) for section ${sectionId}`);
  return ok({ assessment });
});
