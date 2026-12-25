import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";
import { resolveYearId } from "@/lib/dm";
import { getConductRules } from "@/lib/conduct";

/**
 * DM8 ANALYSIS — the five chart families + the two ranked lists,
 * every number derived live from published results, the daily
 * register and the conduct ledger.
 *
 *   topScoring  — highest published averages      (cylinder bars)
 *   topFailing  — lowest averages (min 3 results)  (lollipop stems)
 *   topBehavior — conduct risk ranking              (segmented gauges)
 *   topLate     — most LATE register marks          (stepped sparkline)
 *   topAbsent   — most ABSENT register marks        (ring matrix)
 *
 * behavior risk = conduct deduction + lates × 0.6 + absences × 1.0
 * (#1 worst → descending), the same order the Behavior list uses.
 */
type Row = {
  studentId: string;
  name: string;
  avatarColor: string | null;
  sectionLabel: string;
  gradeLevel: number | null;
  value: number | null;
  extra?: { late: number; absent: number; deductions: number };
};

export const GET = route(async (req: Request) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));

  const [enrollments, conduct, attendance, conductRules] = await Promise.all([
    db.studentEnrollment.findMany({
      where: { academicYearId: yearId, isCurrent: true },
      include: { student: { select: { id: true, fullName: true, status: true, user: { select: { avatarColor: true } } } }, section: { include: { grade: true } } },
    }),
    db.conductRecord.findMany({
      where: { academicYearId: yearId, status: "ACTIVE" },
      select: { studentId: true, severity: true },
    }),
    db.dailyAttendance.findMany({
      where: { academicYearId: yearId },
      select: { studentId: true, status: true },
    }),
    getConductRules(),
  ]);

  const active = enrollments.filter((e) => e.student.status === "ACTIVE");
  const labelOf = new Map(active.map((e) => [e.student.id, `Grade ${e.section.grade.level}${e.section.name}`]));
  const levelOf = new Map(active.map((e) => [e.student.id, e.section.grade.level]));
  const personOf = new Map(active.map((e) => [e.student.id, { name: e.student.fullName, avatarColor: e.student.user?.avatarColor ?? null }]));
  const inScope = new Set(active.map((e) => e.student.id));

  /* --- published averages per student --- */
  const results = await db.result.findMany({
    where: {
      studentId: { in: [...inScope] },
      assessment: { status: "PUBLISHED", subjectAssignment: { academicYearId: yearId } },
    },
    select: { studentId: true, score: true, assessment: { select: { maxScore: true } } },
  });
  const pctByStudent = new Map<string, number[]>();
  for (const r of results) {
    const list = pctByStudent.get(r.studentId) ?? [];
    list.push((r.score / Math.max(r.assessment.maxScore, 1)) * 100);
    pctByStudent.set(r.studentId, list);
  }

  const avgRow = (sid: string): { avg: number | null; n: number } => {
    const list = pctByStudent.get(sid);
    return list && list.length ? { avg: Math.round((list.reduce((s, x) => s + x, 0) / list.length) * 10) / 10, n: list.length } : { avg: null, n: 0 };
  };

  const mk = (sid: string, value: number | null, extra?: Row["extra"]): Row => {
    const p = personOf.get(sid)!;
    return {
      studentId: sid,
      name: p.name,
      avatarColor: p.avatarColor,
      sectionLabel: labelOf.get(sid) ?? "—",
      gradeLevel: levelOf.get(sid) ?? null,
      value,
      extra,
    };
  };

  const withAvg = active.map((e) => ({ sid: e.student.id, ...avgRow(e.student.id) }));
  const topScoring: Row[] = withAvg
    .filter((s) => s.avg != null)
    .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0) || (personOf.get(a.sid)?.name ?? "").localeCompare(personOf.get(b.sid)?.name ?? ""))
    .slice(0, 10)
    .map((s) => mk(s.sid, s.avg));
  const topFailing: Row[] = withAvg
    .filter((s) => s.n >= 3)
    .sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0))
    .slice(0, 10)
    .map((s) => mk(s.sid, s.avg));

  /* --- conduct + attendance risk --- */
  const weightOf = new Map(conductRules.tiers.map((t) => [t.key, t.weight]));
  const deductions = new Map<string, number>();
  for (const r of conduct) deductions.set(r.studentId, (deductions.get(r.studentId) ?? 0) + (weightOf.get(r.severity) ?? 0));
  const lateCount = new Map<string, number>();
  const absentCount = new Map<string, number>();
  for (const a of attendance) {
    if (a.status === "LATE") lateCount.set(a.studentId, (lateCount.get(a.studentId) ?? 0) + 1);
    else if (a.status === "ABSENT") absentCount.set(a.studentId, (absentCount.get(a.studentId) ?? 0) + 1);
  }

  const riskOf = (sid: string) => (deductions.get(sid) ?? 0) * 1.0 + (lateCount.get(sid) ?? 0) * 0.6 + (absentCount.get(sid) ?? 0) * 1.0;
  const rankedRisk = [...inScope]
    .map((sid) => ({ sid, risk: Math.round(riskOf(sid) * 10) / 10, late: lateCount.get(sid) ?? 0, absent: absentCount.get(sid) ?? 0, ded: deductions.get(sid) ?? 0 }))
    .filter((s) => s.risk > 0)
    .sort((a, b) => b.risk - a.risk || (personOf.get(a.sid)?.name ?? "").localeCompare(personOf.get(b.sid)?.name ?? ""));

  const behaviorList: Row[] = rankedRisk.slice(0, 40).map((s) => mk(s.sid, s.risk, { late: s.late, absent: s.absent, deductions: s.ded }));
  const topBehavior = behaviorList.slice(0, 10);
  const topLate: Row[] = [...inScope]
    .map((sid) => ({ sid, n: lateCount.get(sid) ?? 0 }))
    .filter((s) => s.n > 0)
    .sort((a, b) => b.n - a.n || (personOf.get(a.sid)?.name ?? "").localeCompare(personOf.get(b.sid)?.name ?? ""))
    .slice(0, 10)
    .map((s) => mk(s.sid, s.n));
  const topAbsent: Row[] = [...inScope]
    .map((sid) => ({ sid, n: absentCount.get(sid) ?? 0 }))
    .filter((s) => s.n > 0)
    .sort((a, b) => b.n - a.n || (personOf.get(a.sid)?.name ?? "").localeCompare(personOf.get(b.sid)?.name ?? ""))
    .slice(0, 10)
    .map((s) => mk(s.sid, s.n));

  const schoolAvg = withAvg.length
    ? Math.round((withAvg.filter((s) => s.avg != null).reduce((s, x) => s + (x.avg ?? 0), 0) / withAvg.filter((s) => s.avg != null).length) * 10) / 10
    : null;

  return ok({
    yearId,
    schoolAvg,
    topScoring,
    topFailing,
    topBehavior,
    topLate,
    topAbsent,
    behaviorList,
  });
});
