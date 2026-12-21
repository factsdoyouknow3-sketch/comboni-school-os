import { db } from "@/lib/db";
import { requireRole } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, currentTermId } from "@/lib/compute";

/**
 * PUBLISH PRE-FLIGHT — the readiness checklist the Director walks before
 * printing or sealing a semester. Every check is a real DB query; each
 * carries a fixModule jump target so one tap lands on the fixing desk.
 */
type Check = { id: string; label: string; status: "ok" | "warn" | "fix"; count: number; detail: string; fixModule?: string; fixParams?: Record<string, string> };

export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const yearId = await currentYearId();
  const termId = await currentTermId();
  const checks: Check[] = [];

  // 1 — unpublished assessments in the current term
  const [unpublished, assignments, sections, enrollments, term, completions, expiredCodes] = await Promise.all([
    db.assessment.findMany({
      where: { termId, status: { not: "PUBLISHED" } },
      select: { id: true, name: true, status: true, subjectAssignment: { select: { sectionId: true, subject: { select: { name: true } } } } },
    }),
    db.subjectAssignment.findMany({
      where: { academicYearId: yearId },
      select: { id: true, sectionId: true, slots: { select: { id: true } }, _count: { select: { assessments: true, termCompletions: { where: { termId } } } }, assessments: { where: { status: "PUBLISHED", termId }, select: { id: true, _count: { select: { results: true } } } } },
    }),
    db.section.findMany({ include: { grade: true, _count: { select: { enrollments: { where: { isCurrent: true } } } } } }),
    db.studentEnrollment.findMany({ where: { isCurrent: true }, select: { studentId: true, sectionId: true } }),
    db.term.findUnique({ where: { id: termId }, select: { id: true, name: true, isCurrent: true } }),
    db.termCompletion.findMany({ where: { termId }, select: { subjectAssignmentId: true } }),
    db.user.findMany({ where: { accessCode: { not: null }, accessCodeYearId: { not: yearId } }, select: { id: true } }),
  ]);

  const bySection = new Map(sections.map((s) => [s.id, s]));
  const sectionStudents = new Map<string, number>();
  for (const e of enrollments) sectionStudents.set(e.sectionId, (sectionStudents.get(e.sectionId) ?? 0) + 1);

  checks.push({
    id: "unpublished",
    label: "Unpublished assessments",
    status: unpublished.length ? "fix" : "ok",
    count: unpublished.length,
    detail: unpublished.length ? `${unpublished.slice(0, 3).map((a) => `${a.subjectAssignment.subject.name}`).join(", ")}${unpublished.length > 3 ? "…" : ""} still draft/review` : "Every assessment of this term is published",
    fixModule: "admin-results",
  });

  // 2 — incomplete marks: published assessment with fewer results than the roster
  let incomplete = 0;
  const incompleteSamples: string[] = [];
  for (const a of assignments) {
    for (const asm of a.assessments) {
      const roster = sectionStudents.get(a.sectionId) ?? 0;
      if (asm._count.results < roster) {
        incomplete++;
        if (incompleteSamples.length < 3) incompleteSamples.push(bySection.get(a.sectionId)?.id ?? a.sectionId);
      }
    }
  }
  checks.push({
    id: "marks",
    label: "Missing marks",
    status: incomplete ? "warn" : "ok",
    count: incomplete,
    detail: incomplete ? `${incomplete} published assessment(s) missing entries${incompleteSamples.length ? ` — ${incompleteSamples.join(", ")}` : ""}` : "Every published assessment has full entries",
    fixModule: "admin-results",
  });

  // 3 — subjects assigned to no class this year / classes with no subjects
  const taughtSubjectIds = new Set(assignments.map((a) => a.sectionId));
  const emptySections = sections.filter((s) => !assignments.some((a) => a.sectionId === s.id));
  checks.push({
    id: "curriculum",
    label: "Classes without subjects",
    status: emptySections.length ? "fix" : "ok",
    count: emptySections.length,
    detail: emptySections.length ? `${emptySections.slice(0, 3).map((s) => `Grade ${s.grade.level}${s.name}`).join(", ")}${emptySections.length > 3 ? "…" : ""} have no subject assignments` : "Every class teaches at least one subject",
    fixModule: "director-curriculum",
  });

  // 4 — rooms
  const roomless = sections.filter((s) => !s.room);
  const noTimetable = assignments.filter((a) => a.slots.length === 0).length;
  checks.push({
    id: "rooms",
    label: "Rooms without a home",
    status: roomless.length ? "warn" : "ok",
    count: roomless.length,
    detail: roomless.length ? `${roomless.slice(0, 3).map((s) => `Grade ${s.grade.level}${s.name}`).join(", ")}${roomless.length > 3 ? "…" : ""} have no room set` : "Every class has a room",
    fixModule: "director-timetable",
  });
  checks.push({
    id: "timetable",
    label: "Subjects without a weekly slot",
    status: noTimetable ? "warn" : "ok",
    count: noTimetable,
    detail: noTimetable ? `${noTimetable} subject assignment(s) never appear on any timetable` : "Every subject has at least one weekly slot",
    fixModule: "director-timetable",
  });

  // 5 — semester sign-offs (Finish Semester)
  const sealedIds = new Set(completions.map((c) => c.subjectAssignmentId));
  const withResults = assignments.filter((a) => a.assessments.length > 0);
  const unsealed = withResults.filter((a) => !sealedIds.has(a.id));
  checks.push({
    id: "signoffs",
    label: "Semester sign-offs outstanding",
    status: unsealed.length ? "warn" : "ok",
    count: unsealed.length,
    detail: unsealed.length ? `${unsealed.length} subject(s) with published results not sealed by their teacher` : "Every results-bearing subject is sealed",
    fixModule: "admin-term-progress",
  });

  // 6 — codes
  checks.push({
    id: "codes",
    label: "Expired access codes",
    status: expiredCodes.length ? "warn" : "ok",
    count: expiredCodes.length,
    detail: expiredCodes.length ? `${expiredCodes.length} account code(s) bound to a previous year` : "All live codes are bound to the current year",
    fixModule: "director-codes",
  });

  const ready = checks.every((c) => c.status === "ok");
  return ok({
    yearId,
    term: term ? { id: term.id, name: term.name, isCurrent: term.isCurrent } : null,
    ready,
    openItems: checks.filter((c) => c.status !== "ok").length,
    checks,
    stats: {
      sections: sections.length,
      classesWithSubjects: new Set(taughtSubjectIds).size,
      students: enrollments.length,
      sealed: sealedIds.size,
      withResults: withResults.length,
    },
    serverTime: new Date().toISOString(),
  });
});
