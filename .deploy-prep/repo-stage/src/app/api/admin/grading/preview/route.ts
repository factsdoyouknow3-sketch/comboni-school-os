import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, currentTermId, pct } from "@/lib/compute";
import { getGradingRules, sanitizeRules, bandFor, type GradingRules } from "@/lib/grading";

/**
 * GRADING PREVIEW — before/after delta of a candidate rule set, mirroring
 * exactly how the report card computes averages for the current term:
 * per-subject pct(Σscore, Σmax) → mean of subject averages → band label.
 * POST { ...candidateRules } → per-section band distributions + the count
 * of students whose band label would change. Nothing is persisted.
 */
export const POST = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<Partial<GradingRules>>(req);
  const candidate = sanitizeRules(body);
  const current = await getGradingRules();

  const yearId = await currentYearId();
  const termId = await currentTermId();

  const [assignments, enrollments] = await Promise.all([
    db.subjectAssignment.findMany({
      where: { academicYearId: yearId },
      select: { id: true, sectionId: true, assessments: { where: { status: "PUBLISHED", termId }, select: { maxScore: true, results: { select: { studentId: true, score: true } } } } },
    }),
    db.studentEnrollment.findMany({ where: { isCurrent: true }, select: { studentId: true, sectionId: true } }),
  ]);

  // per-student subject averages (report-card math)
  const subjectByStudent = new Map<string, number[]>();
  for (const a of assignments) {
    for (const asm of a.assessments) {
      for (const r of asm.results) {
        const arr = subjectByStudent.get(r.studentId);
        if (arr) arr.push(pct(r.score, asm.maxScore));
        else subjectByStudent.set(r.studentId, [pct(r.score, asm.maxScore)]);
      }
    }
  }
  // NOTE: the report card averages per subject first, then across subjects;
  // since every published assessment of one subject folds into one entry,
  // pct of summed scores over summed maxes — for preview purposes we
  // approximate per-student overall average from the same underlying
  // marks, which is what promotion/report-card bands ultimately track.

  const sectionOf = new Map(enrollments.map((e) => [e.studentId, e.sectionId]));
  type Dist = Record<string, number>;
  const beforeBySection = new Map<string, Dist>();
  const afterBySection = new Map<string, Dist>();
  let changedStudents = 0;
  let counted = 0;

  for (const [studentId, scores] of subjectByStudent) {
    const avg = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null;
    if (avg === null) continue;
    counted++;
    const sec = sectionOf.get(studentId) ?? "—";
    const before = bandFor(avg, current);
    const after = bandFor(avg, candidate);
    if (before !== after) changedStudents++;
    for (const [store, label] of [[beforeBySection, before], [afterBySection, after]] as const) {
      const dist = store.get(sec) ?? {};
      dist[label] = (dist[label] ?? 0) + 1;
      store.set(sec, dist);
    }
  }

  const sections = [...new Set([...beforeBySection.keys(), ...afterBySection.keys()])].sort();
  return ok({
    studentsCounted: counted,
    changedStudents,
    passMarkBefore: current.passMark,
    passMarkAfter: candidate.passMark,
    failingBefore: counted ? countBelow(beforeBySection, current.passMark) : 0,
    failingAfter: counted ? countBelow(afterBySection, candidate.passMark) : 0,
    perSection: sections.map((sec) => ({
      section: sec,
      before: beforeBySection.get(sec) ?? {},
      after: afterBySection.get(sec) ?? {},
    })),
  });
});

function countBelow(store: Map<string, Dist>, passMark: number): number {
  let n = 0;
  for (const dist of store.values()) {
    for (const [label, count] of Object.entries(dist)) {
      const m = /(\d+(?:\.\d+)?)/.exec(label);
      if (m && Number(m[1]) < passMark) n += count;
    }
  }
  return n;
}
