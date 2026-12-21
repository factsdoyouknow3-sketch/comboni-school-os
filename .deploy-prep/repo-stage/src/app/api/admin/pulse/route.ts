import { db } from "@/lib/db";
import { requireRole } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId } from "@/lib/compute";
import { getConductRules, conductScore, tierFor } from "@/lib/conduct";

/**
 * SCHOOL PULSE — the analytics + leaderboard engine behind the
 * Director's Pulse screens. One request, every board:
 *
 *   gradeAverages / sectionAverages   — academic averages (click-through)
 *   conductByGrade / conductBySection  — conduct score averages
 *   lateBoard / absentBoard           — per-section late & absent rates
 *   worstConduct                      — Top 10 worst conduct students
 *   lowestScoring                     — 10 lowest-scoring students
 *   topScorers                        — honour roll
 *   winning                           — the winning grade + section
 *
 * Live boards include only ACTIVE students so archived/transferred
 * students never corrupt averages or denominators.
 */
export const GET = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const yearId = url.searchParams.get("yearId") ?? (await currentYearId());
  const rules = await getConductRules();

  // ---- structure: sections + grades ----
  const sections = await db.section.findMany({ include: { grade: true } });
  const sectionById = new Map(sections.map((s) => [s.id, s]));

  // ---- live rosters (ACTIVE students only) ----
  const enrollments = await db.studentEnrollment.findMany({
    where: { academicYearId: yearId, isCurrent: true, student: { status: "ACTIVE" } },
    select: { studentId: true, sectionId: true, rollNumber: true },
  });
  const roster = new Map(enrollments.map((e) => [e.studentId, e]));

  // ---- bulk academic results (published, this year) ----
  const results = await db.result.findMany({
    where: {
      assessment: { status: "PUBLISHED", subjectAssignment: { academicYearId: yearId } },
      studentId: { in: [...roster.keys()] },
    },
    select: {
      studentId: true, score: true,
      assessment: { select: { maxScore: true, subjectAssignment: { select: { subjectId: true, sectionId: true } } } },
    },
  });
  // per-student per-subject point sums → subject average → overall average
  const subjectPoints = new Map<string, Map<string, { score: number; max: number }>>();
  for (const r of results) {
    let bySubject = subjectPoints.get(r.studentId);
    if (!bySubject) { bySubject = new Map(); subjectPoints.set(r.studentId, bySubject); }
    const cur = bySubject.get(r.assessment.subjectAssignment.subjectId) ?? { score: 0, max: 0 };
    cur.score += r.score;
    cur.max += r.assessment.maxScore;
    bySubject.set(r.assessment.subjectAssignment.subjectId, cur);
  }
  const overall = new Map<string, number>();
  for (const [studentId, bySubject] of subjectPoints) {
    const avgs: number[] = [];
    for (const p of bySubject.values()) if (p.max > 0) avgs.push(Math.round((p.score / p.max) * 1000) / 10);
    if (avgs.length) overall.set(studentId, Math.round((avgs.reduce((a, b) => a + b, 0) / avgs.length) * 10) / 10);
  }

  // ---- bulk conduct (this year) ----
  const conductRows = await db.conductRecord.findMany({
    where: { academicYearId: yearId, status: "ACTIVE", studentId: { in: [...roster.keys()] } },
    select: { studentId: true, severity: true },
  });
  const conductByStudent = new Map<string, { severity: string; status: string }[]>();
  for (const r of conductRows) {
    let list = conductByStudent.get(r.studentId);
    if (!list) { list = []; conductByStudent.set(r.studentId, list); }
    list.push({ severity: r.severity, status: "ACTIVE" });
  }
  const conductScoreOf = (studentId: string) => conductScore(conductByStudent.get(studentId) ?? [], rules);

  // ---- students (for name cards) ----
  const students = await db.student.findMany({
    where: { id: { in: [...roster.keys()] } },
    select: { id: true, fullName: true, user: { select: { avatarColor: true } } },
  });
  const studentById = new Map(students.map((s) => [s.id, s]));

  // ---- attendance per section ----
  const attendanceRows = await db.dailyAttendance.findMany({
    where: { academicYearId: yearId, studentId: { in: [...roster.keys()] } },
    select: { sectionId: true, status: true },
  });

  type Board = {
    sectionAverages: { id: string; label: string; gradeId: string; students: number; average: number | null; conduct: number | null; late: number; absent: number }[];
    gradeAverages: { id: string; label: string; level: number; students: number; sections: number; average: number | null; conduct: number | null; late: number; absent: number }[];
  };
  const board: Board = { sectionAverages: [], gradeAverages: [] };

  // per-section aggregation
  const secAgg = new Map<string, { sum: number; n: number; cSum: number; cn: number; late: number; absent: number; students: Set<string> }>();
  for (const e of enrollments) {
    let a = secAgg.get(e.sectionId);
    if (!a) { a = { sum: 0, n: 0, cSum: 0, cn: 0, late: 0, absent: 0, students: new Set() }; secAgg.set(e.sectionId, a); }
    a.students.add(e.studentId);
    const avg = overall.get(e.studentId);
    if (avg !== undefined) { a.sum += avg; a.n += 1; }
    const cs = conductScoreOf(e.studentId);
    if (conductByStudent.has(e.studentId)) { a.cSum += cs; a.cn += 1; }
  }
  for (const r of attendanceRows) {
    const a = secAgg.get(r.sectionId);
    if (!a) continue;
    if (r.status === "LATE") a.late += 1;
    else if (r.status === "ABSENT") a.absent += 1;
  }

  for (const [sectionId, a] of secAgg) {
    const s = sectionById.get(sectionId);
    if (!s) continue;
    board.sectionAverages.push({
      id: sectionId,
      label: `Grade ${s.grade.level}${s.name}`,
      gradeId: s.gradeId,
      students: a.students.size,
      average: a.n ? Math.round((a.sum / a.n) * 10) / 10 : null,
      conduct: a.cn ? Math.round((a.cSum / a.cn) * 10) / 10 : null,
      late: a.late,
      absent: a.absent,
    });
  }
  board.sectionAverages.sort((x, y) => (y.average ?? -1) - (x.average ?? -1));

  // per-grade aggregation (from section aggregates)
  const gradeAgg = new Map<string, { label: string; level: number; sum: number; n: number; cSum: number; cn: number; late: number; absent: number; sections: number }>();
  for (const sec of board.sectionAverages) {
    let g = gradeAgg.get(sec.gradeId);
    const grade = sectionById.get(sec.id)!.grade;
    if (!g) { g = { label: grade.name, level: grade.level, sum: 0, n: 0, cSum: 0, cn: 0, late: 0, absent: 0, sections: 0 }; gradeAgg.set(sec.gradeId, g); }
    g.sections += 1;
    // weight section values by student counts
    if (sec.average !== null) { g.sum += sec.average * sec.students; g.n += sec.students; }
    if (sec.conduct !== null) { g.cSum += sec.conduct * sec.students; g.cn += sec.students; }
    g.late += sec.late;
    g.absent += sec.absent;
  }
  // real per-grade student counts
  const gradeStudents = new Map<string, Set<string>>();
  for (const e of enrollments) {
    const s = sectionById.get(e.sectionId);
    if (!s) continue;
    let set = gradeStudents.get(s.gradeId);
    if (!set) { set = new Set(); gradeStudents.set(s.gradeId, set); }
    set.add(e.studentId);
  }
  for (const [gradeId, g] of gradeAgg) {
    board.gradeAverages.push({
      id: gradeId,
      label: g.label,
      level: g.level,
      students: gradeStudents.get(gradeId)?.size ?? 0,
      sections: g.sections,
      average: g.n ? Math.round((g.sum / g.n) * 10) / 10 : null,
      conduct: g.cn ? Math.round((g.cSum / g.cn) * 10) / 10 : null,
      late: g.late,
      absent: g.absent,
    });
  }
  board.gradeAverages.sort((x, y) => (y.average ?? -1) - (x.average ?? -1));

  // ---- named leaderboards ----
  const avgWithSection = [...overall.entries()].map(([studentId, avg]) => {
    const e = roster.get(studentId);
    const s = e ? sectionById.get(e.sectionId) : undefined;
    const st = studentById.get(studentId);
    return {
      studentId,
      name: st?.fullName ?? studentId,
      avatarColor: st?.user?.avatarColor ?? null,
      sectionLabel: s ? `Grade ${s.grade.level}${s.name}` : "—",
      average: avg,
      conduct: conductScoreOf(studentId),
      ticks: conductByStudent.get(studentId)?.length ?? 0,
      roll: e?.rollNumber ?? null,
    };
  });
  const withConduct = [...conductByStudent.keys()].map((studentId) => {
    const e = roster.get(studentId);
    const s = e ? sectionById.get(e.sectionId) : undefined;
    const st = studentById.get(studentId);
    const list = conductByStudent.get(studentId) ?? [];
    return {
      studentId,
      name: st?.fullName ?? studentId,
      avatarColor: st?.user?.avatarColor ?? null,
      sectionLabel: s ? `Grade ${s.grade.level}${s.name}` : "—",
      score: conductScore(list, rules),
      ticks: list.length,
      worst: list.map((x) => tierFor(rules, x.severity)?.label ?? x.severity).sort((a, b) => (tierWeight(rules, b)) - tierWeight(rules, a))[0] ?? null,
      average: overall.get(studentId) ?? null,
    };
  });

  const worstConduct = withConduct.sort((a, b) => a.score - b.score || b.ticks - a.ticks).slice(0, 10);
  const lowestScoring = avgWithSection.sort((a, b) => a.average - b.average).slice(0, 10);
  const topScorers = [...avgWithSection].sort((a, b) => b.average - a.average || (a.roll ?? 999) - (b.roll ?? 999)).slice(0, 10);

  const lateBoard = board.sectionAverages
    .map((s) => ({ ...s, perStudent: s.students ? Math.round((s.late / s.students) * 100) / 100 : 0 }))
    .sort((a, b) => b.perStudent - a.perStudent || b.late - a.late);
  const absentBoard = board.sectionAverages
    .map((s) => ({ ...s, perStudent: s.students ? Math.round((s.absent / s.students) * 100) / 100 : 0 }))
    .sort((a, b) => b.perStudent - a.perStudent || b.absent - a.absent);

  return ok({
    yearId,
    grades: board.gradeAverages,
    sections: board.sectionAverages,
    lateBoard,
    absentBoard,
    worstConduct,
    lowestScoring,
    topScorers,
    winning: {
      grade: board.gradeAverages.find((g) => g.average !== null) ?? null,
      section: board.sectionAverages.find((s) => s.average !== null) ?? null,
    },
    conductRules: rules,
    totals: {
      students: enrollments.length,
      graded: overall.size,
      withConduct: conductByStudent.size,
      lateTotal: attendanceRows.filter((r) => r.status === "LATE").length,
      absentTotal: attendanceRows.filter((r) => r.status === "ABSENT").length,
    },
  });
});

function tierWeight(rules: { tiers: { key: string; label: string; weight: number }[] }, label: string): number {
  return rules.tiers.find((t) => t.label === label)?.weight ?? 0;
}
