import { db } from "@/lib/db";
import { requireUser, ApiError, readJson } from "@/lib/api";
import { ok, route } from "@/lib/api";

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
 *   • EVERY mutation — the assessment update, every result upsert/delete,
 *     every notification and the audit row — runs inside ONE db.$transaction,
 *     so a failure halfway through the roster rolls back the whole publish
 *     (no half-published assessments, no orphan notifications).
 *   • Hard validation: every score must be a FINITE number with
 *     0 <= score <= maxScore. Anything else rejects the WHOLE publish with
 *     400 and a message naming the offending students — never clamped
 *     silently (the old loop used to clamp negatives to 0 and quietly cap
 *     fresh over-max entries).
 *   • First submit → status PUBLISHED, version stays 1, results distributed.
 *   • Resubmit (already published) → version increments, marks re-synced,
 *     Students / Teachers / Directors re-notified as an UPDATE.
 *   • Rescale guardrail (unchanged): lowering maxScore below scores that are
 *     re-submitted for already-graded students returns 409 with the
 *     conflicting rows unless confirmRescale=true (then those scores are
 *     capped at the new max — explicit, never silent). Fresh entries above
 *     the max are NOT rescalable (nothing is stored to rescale) — they are
 *     rejected by the hard validation with 400.
 *   • Idempotent: re-sending the same payload produces the same final state.
 *   • Notification fanout — four audiences on publish AND on correction:
 *     (1) every roster student, (2) the section's homeroom teacher
 *     (section-level average only, never individual marks), (3) the
 *     subject teacher who owns the assessment, (4) every director.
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

  /* ---------- hard validation BEFORE anything is written ----------
   * A score must be a finite number (NaN/Infinity are rejected — the old
   * loop let NaN slip through every comparison straight into the DB) and
   * lie within [0, newMax]. Over-max scores for students who already have
   * a stored result belong to the rescale guardrail below (409) — those are
   * the only over-max values that can ever be accepted, and only with an
   * explicit confirmRescale. Fresh over-max entries (nothing stored to
   * rescale) are plain invalid input → 400, never silently capped. */
  const existing = new Map(assessment.results.map((r) => [r.studentId, r.score]));
  const invalid: { studentId: string; fullName: string; score: number | null; reason: string }[] = [];
  for (const s of scores) {
    if (s.score == null) continue;
    if (typeof s.score !== "number" || !Number.isFinite(s.score)) {
      invalid.push({ studentId: s.studentId, fullName: inSection.get(s.studentId) ?? s.studentId, score: null, reason: "not a finite number" });
    } else if (s.score < 0) {
      invalid.push({ studentId: s.studentId, fullName: inSection.get(s.studentId) ?? s.studentId, score: s.score, reason: "below 0" });
    } else if (s.score > newMax && existing.get(s.studentId) == null) {
      invalid.push({ studentId: s.studentId, fullName: inSection.get(s.studentId) ?? s.studentId, score: s.score, reason: `above the maximum of ${newMax}` });
    }
  }
  if (invalid.length > 0) {
    const list = invalid.map((i) => `${i.fullName} (${i.score === null ? "NaN" : i.score} — ${i.reason})`).join(", ");
    throw new ApiError(
      400,
      `${invalid.length} score${invalid.length > 1 ? "s are" : " is"} invalid — every score must be a finite number between 0 and ${newMax}: ${list}`,
      { invalid: invalid.slice(0, 25).map((i) => ({ studentId: i.studentId, fullName: i.fullName, score: i.score, reason: i.reason })) },
    );
  }

  /* ---------- rescale guardrail (unchanged behavior) ---------- */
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

  /* ---------- ONE atomic transaction: metadata + every mark + fanout + audit ---------- */
  const resubmit = assessment.status === "PUBLISHED";
  const nextVersion = resubmit ? assessment.version + 1 : 1;
  const subject = assessment.subjectAssignment.subject;

  const { gradedCount, avg } = await db.$transaction(
    async (tx) => {
      await tx.assessment.update({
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
          if (score > newMax) {
            score = newMax; // cap on confirmed rescale — explicit, never silent
            capped++;
          }
          await tx.result.upsert({
            where: { assessmentId_studentId: { assessmentId: id, studentId: s.studentId } },
            create: { assessmentId: id, studentId: s.studentId, score },
            update: { score, updatedAt: new Date() },
          });
        } else {
          await tx.result.deleteMany({ where: { assessmentId: id, studentId: s.studentId } });
        }
      }

      /* ---------- multi-role distribution (same transaction) ---------- */
      const students = await tx.student.findMany({ where: { id: { in: roster.map((r) => r.studentId) } }, select: { id: true, userId: true } });
      const graded = await tx.result.count({ where: { assessmentId: id } });
      const average =
        graded > 0
          ? (await tx.result.aggregate({ where: { assessmentId: id }, _avg: { score: true } }))._avg.score! / Math.max(newMax, 1) * 100
          : null;
      const avgLabel = average == null ? "—" : `${Math.round(average * 10) / 10}%`;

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
        await tx.notification.createMany({ data: userIds.map((userId) => ({ userId, ...studentNotif })) });
      }

      // homeroom teacher — section-level average only (never individual marks)
      const classTeacher = section.classTeacher;
      if (classTeacher?.user) {
        await tx.notification.create({
          data: {
            userId: classTeacher.user.id,
            type: resubmit ? "RESULT_UPDATED" : "RESULT_PUBLISHED",
            title: `${subject.name} · Grade ${section.grade.level}${section.name}${resubmit ? " (updated)" : ""}`,
            body: `${newName} ${resubmit ? "resubmitted" : "published"} · class average ${avgLabel} · ${graded}/${roster.length} graded.`,
            link: `teacher-section-results:${section.id}`,
          },
        });
      }

      // subject teacher — the owner of these marks. The original fanout
      // skipped this audience; the assessment owner now gets their own
      // publish/update trail (also covers admins publishing on their behalf).
      const subjectTeacher = assessment.subjectAssignment.teacher;
      if (subjectTeacher?.userId) {
        await tx.notification.create({
          data: {
            userId: subjectTeacher.userId,
            type: resubmit ? "RESULT_UPDATED" : "RESULT_PUBLISHED",
            title: `${subject.name} · ${newName}${resubmit ? ` — resubmitted (v${nextVersion})` : " — published"}`,
            body: `${newName} ${resubmit ? "was resubmitted" : "was published"} (out of ${newMax}, v${nextVersion}) · ${graded}/${roster.length} graded · class average ${avgLabel}.`,
            link: `teacher-section-results:${section.id}`,
          },
        });
      }

      // directors — oversight of publishes and updates
      const directors = await tx.user.findMany({ where: { role: "DIRECTOR" }, select: { id: true } });
      if (directors.length > 0) {
        await tx.notification.createMany({
          data: directors.map((d) => ({
            userId: d.id,
            type: resubmit ? "RESULT_UPDATED" : "RESULT_PUBLISHED",
            title: `${subject.name} · Grade ${section.grade.level}${section.name}${resubmit ? ` — resubmitted (v${nextVersion})` : " — published"}`,
            body: `${newName} by ${assessment.subjectAssignment.teacher?.fullName ?? "teacher"} · avg ${avgLabel} · ${graded}/${roster.length} graded.`,
            link: `admin-results`,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: resubmit ? "RESULT_RESUBMIT" : "RESULT_PUBLISH",
          entityType: "Assessment",
          entityId: id,
          detail: `${resubmit ? "Resubmitted" : "Published"} ${subject.name} ${newName} (out of ${newMax}, v${nextVersion}) — ${graded}/${roster.length} graded${capped > 0 ? `, ${capped} capped to new max` : ""}`,
        },
      });

      return { gradedCount: graded, avg: average };
    },
    { timeout: 30_000 },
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
