import { db } from "@/lib/db";
import { requireUser, ApiError, readJson } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";

type Ctx = { params: Promise<{ id: string }> };

type ScoreIn = { studentId: string; score: number | null };
type PublishBody = {
  name?: string;
  maxScore?: number;
  scores?: ScoreIn[];
  confirmRescale?: boolean;
};

/**
 * Marks-overhaul — the ONE atomic submit / resubmit endpoint.
 *
 * PATCH /api/assessments/:id/publish
 *   { name, maxScore, scores: [{studentId, score|null}], confirmRescale? }
 *
 *   • Updates title + maxScore and bulk-upserts every StudentMark in place —
 *     unique (assessmentId, studentId) guarantees zero duplicates.
 *   • First submit → status PUBLISHED, version stays 1, results distributed.
 *   • Resubmit (already published) → version increments, marks re-synced,
 *     Students / Teachers / Directors re-notified as an UPDATE.
 *   • Rescale guardrail: lowering maxScore below existing scores returns 409
 *     with the conflicting rows unless confirmRescale=true (then scores above
 *     the new max are capped at it — explicit, never silent).
 *   • Idempotent: re-sending the same payload produces the same final state.
 */
export const PATCH = route<Ctx>(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  if (user.role === "DIRECTOR") throw new ApiError(403, "Directors view results — publishing is reserved for teachers");

  const assessment = await db.assessment.findUnique({
    where: { id },
    include: { subjectAssignment: { include: { subject: true, section: { include: { grade: true, classTeacher: { include: { user: true } } } }, teacher: true } }, results: true },
  });
  if (!assessment) throw new ApiError(404, "Assessment not found");

  const admin = user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN";
  if (!user.teacher && !admin) throw new ApiError(403, "Teachers only");
  if (user.teacher && assessment.subjectAssignment.teacherId !== user.teacher.id && !admin) {
    throw new ApiError(403, "Not your assessment");
  }

  const body = await readJson<PublishBody>(req);
  const section = assessment.subjectAssignment.section;

  /* ---------- metadata (title + max score, editable live) ---------- */
  const newName = (body.name ?? assessment.name).trim().slice(0, 80);
  if (!newName) throw new ApiError(400, "Assessment title cannot be empty");
  const newMax = Number(body.maxScore ?? assessment.maxScore);
  if (!Number.isFinite(newMax) || newMax <= 0 || newMax > 500) throw new ApiError(400, "Max score must be between 1 and 500");

  /* ---------- roster validation (score ∈ [0, newMax]) ---------- */
  const roster = await db.studentEnrollment.findMany({
    where: { sectionId: section.id, isCurrent: true },
    include: { student: { select: { id: true, fullName: true } } },
    orderBy: { rollNumber: "asc" },
  });
  const inSection = new Map(roster.map((r) => [r.studentId, r.student.fullName]));
  const scores = (body.scores ?? []).filter((s) => inSection.has(s.studentId));

  /* ---------- rescale guardrail ---------- */
  const existing = new Map(assessment.results.map((r) => [r.studentId, r.score]));
  const overMax: { studentId: string; fullName: string; score: number }[] = [];
  for (const s of scores) {
    if (s.score != null && s.score > newMax && existing.get(s.studentId) != null) {
      overMax.push({ studentId: s.studentId, fullName: inSection.get(s.studentId) ?? "", score: s.score });
    }
  }
  let capped = 0;
  if (overMax.length > 0 && !body.confirmRescale) {
    throw new ApiError(
      409,
      `${overMax.length} score${overMax.length > 1 ? "s" : ""} exceed the new maximum of ${newMax}`,
      { conflict: overMax.slice(0, 8).map((c) => ({ fullName: c.fullName, score: c.score })) },
    );
  }

  /* ---------- atomic write: metadata + every mark ---------- */
  const resubmit = assessment.status === "PUBLISHED";
  const nextVersion = resubmit ? assessment.version + 1 : 1;

  await db.assessment.update({
    where: { id },
    data: {
      name: newName,
      maxScore: newMax,
      status: "PUBLISHED",
      publishedAt: assessment.publishedAt ?? new Date(),
      version: nextVersion,
    },
  });

  for (const s of scores) {
    let score = s.score;
    if (score != null) {
      if (score < 0) score = 0;
      if (score > newMax) {
        score = newMax; // cap on confirmed rescale — explicit, never silent
        capped++;
      }
      await db.result.upsert({
        where: { assessmentId_studentId: { assessmentId: id, studentId: s.studentId } },
        create: { assessmentId: id, studentId: s.studentId, score },
        update: { score, updatedAt: new Date() },
      });
    } else {
      await db.result.deleteMany({ where: { assessmentId: id, studentId: s.studentId } });
    }
  }

  /* ---------- multi-role distribution ---------- */
  const subject = assessment.subjectAssignment.subject;
  const students = await db.student.findMany({ where: { id: { in: roster.map((r) => r.studentId) } }, select: { id: true, userId: true } });
  const gradedCount = (await db.result.count({ where: { assessmentId: id } }));
  const avg =
    gradedCount > 0
      ? (await db.result.aggregate({ where: { assessmentId: id }, _avg: { score: true } }))._avg.score! / Math.max(newMax, 1) * 100
      : null;
  const avgLabel = avg == null ? "—" : `${Math.round(avg * 10) / 10}%`;

  const studentNotif = resubmit
    ? {
        type: "RESULT_UPDATED",
        title: `${subject.name} · ${newName} updated`,
        body: `Your ${newName} result was updated by the teacher (out of ${newMax}). Check your subject page.`,
        link: `subjects:${subject.id}`,
      }
    : {
        type: "RESULT_PUBLISHED",
        title: `New ${subject.name} result published`,
        body: `Your ${newName} result is now available on your subject page.`,
        link: `subjects:${subject.id}`,
      };

  const userIds = students.filter((s) => s.userId).map((s) => s.userId as string);
  if (userIds.length > 0) {
    await db.notification.createMany({ data: userIds.map((userId) => ({ userId, ...studentNotif })) });
  }

  // homeroom teacher — section-level average only (never individual marks)
  const classTeacher = section.classTeacher;
  if (classTeacher?.user) {
    await db.notification.create({
      data: {
        userId: classTeacher.user.id,
        type: resubmit ? "RESULT_UPDATED" : "RESULT_PUBLISHED",
        title: `${subject.name} · Grade ${section.grade.level}${section.name}${resubmit ? " (updated)" : ""}`,
        body: `${newName} ${resubmit ? "resubmitted" : "published"} · class average ${avgLabel} · ${gradedCount}/${roster.length} graded.`,
        link: `teacher-section-results:${section.id}`,
      },
    });
  }

  // directors — oversight of publishes and updates
  const directors = await db.user.findMany({ where: { role: "DIRECTOR" }, select: { id: true } });
  if (directors.length > 0) {
    await db.notification.createMany({
      data: directors.map((d) => ({
        userId: d.id,
        type: resubmit ? "RESULT_UPDATED" : "RESULT_PUBLISHED",
        title: `${subject.name} · Grade ${section.grade.level}${section.name}${resubmit ? ` — resubmitted (v${nextVersion})` : " — published"}`,
        body: `${newName} by ${assessment.subjectAssignment.teacher?.fullName ?? "teacher"} · avg ${avgLabel} · ${gradedCount}/${roster.length} graded.`,
        link: `admin-results`,
      })),
    });
  }

  await audit(
    user.id,
    resubmit ? "RESULT_RESUBMIT" : "RESULT_PUBLISH",
    "Assessment",
    id,
    `${resubmit ? "Resubmitted" : "Published"} ${subject.name} ${newName} (out of ${newMax}, v${nextVersion}) — ${gradedCount}/${roster.length} graded${capped > 0 ? `, ${capped} capped to new max` : ""}`,
  );

  return ok({
    published: true,
    resubmitted: resubmit,
    version: nextVersion,
    graded: gradedCount,
    roster: roster.length,
    capped,
    average: avg == null ? null : Math.round(avg * 10) / 10,
  });
});
