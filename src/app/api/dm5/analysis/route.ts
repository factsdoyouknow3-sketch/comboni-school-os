import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";
import { resolveYearId, yearPerformance, avgOf, avgBy } from "@/lib/dm";
import { getConductRules, conductScore } from "@/lib/conduct";
import { getGradingRules } from "@/lib/grading";

/**
 * DM5 ANALYSIS — one request powering the three analysis worlds.
 * · results: every active student's average (pass mark from the
 *   school's live grading rules) for All / Passing / Failing.
 * · behavior: recorded concern ranking (conduct incidents weighted
 *   by the school's severity tiers + late arrivals + absences),
 *   graded A–D from the same conduct score the report card reads.
 * · school: the five Top-10 boards.
 */
export const GET = route(async (req: Request) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));

  const [enrollments, grades, sections, perf, conductRules, gradingRules] = await Promise.all([
    db.studentEnrollment.findMany({
      where: { academicYearId: yearId },
      include: {
        student: { select: { id: true, fullName: true, status: true } },
        section: { include: { grade: true } },
      },
    }),
    db.grade.findMany({ orderBy: { level: "asc" } }),
    db.section.findMany({ include: { grade: true }, orderBy: [{ grade: { level: "asc" } }, { name: "asc" }] }),
    yearPerformance(yearId),
    getConductRules(),
    getGradingRules(),
  ]);

  const active = enrollments.filter((e) => e.student.status === "ACTIVE");
  const activeIds = new Set(active.map((e) => e.student.id));
  const scoped = perf.filter((r) => activeIds.has(r.studentId));
  const label = new Map(sections.map((s) => [s.id, `Grade ${s.grade.level}${s.name}`]));

  /* ---------- results ---------- */
  const byStudent = new Map<string, number[]>();
  for (const r of scoped) {
    const list = byStudent.get(r.studentId) ?? [];
    list.push(r.pct);
    byStudent.set(r.studentId, list);
  }
  const pass = gradingRules.passMark;
  const results = active
    .map((e) => {
      const list = byStudent.get(e.student.id);
      const avg = list && list.length ? Math.round((list.reduce((s, x) => s + x, 0) / list.length) * 10) / 10 : null;
      return {
        studentId: e.student.id,
        name: e.student.fullName,
        gradeId: e.section.gradeId,
        sectionId: e.sectionId,
        sectionLabel: label.get(e.sectionId) ?? "—",
        avg,
      };
    })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || a.name.localeCompare(b.name));

  /* ---------- behavior ---------- */
  const [conductRows, attendanceRows] = await Promise.all([
    db.conductRecord.findMany({
      where: { academicYearId: yearId, status: "ACTIVE", studentId: { in: [...activeIds] } },
      select: { studentId: true, severity: true, status: true },
    }),
    db.dailyAttendance.findMany({
      where: { academicYearId: yearId, studentId: { in: [...activeIds] } },
      select: { studentId: true, status: true },
    }),
  ]);
  const conductByStudent = new Map<string, { severity: string; status: string }[]>();
  for (const r of conductRows) {
    const list = conductByStudent.get(r.studentId) ?? [];
    list.push(r);
    conductByStudent.set(r.studentId, list);
  }
  const lateBy = new Map<string, number>();
  const absentBy = new Map<string, number>();
  for (const r of attendanceRows) {
    if (r.status === "LATE") lateBy.set(r.studentId, (lateBy.get(r.studentId) ?? 0) + 1);
    else if (r.status === "ABSENT") absentBy.set(r.studentId, (absentBy.get(r.studentId) ?? 0) + 1);
  }

  const behavior = active
    .map((e) => {
      const records = conductByStudent.get(e.student.id) ?? [];
      const score = conductScore(records, conductRules);
      const deduction = conductRules.startingScore - score;
      const late = lateBy.get(e.student.id) ?? 0;
      const absent = absentBy.get(e.student.id) ?? 0;
      /* concern = objective recorded evidence only */
      const concern = deduction + late + absent * 2;
      /* the A–D grade reads the SAME evidence as the ranking —
         incidents, late arrivals and absences — so the letter always
         agrees with the student's position on the concern scale */
      const adjusted = Math.max(0, conductRules.startingScore - concern);
      const rel = adjusted / Math.max(1, conductRules.startingScore);
      const grade = rel >= 0.95 ? "A" : rel >= 0.85 ? "B" : rel >= 0.7 ? "C" : "D";
      return {
        studentId: e.student.id,
        name: e.student.fullName,
        gradeId: e.section.gradeId,
        sectionId: e.sectionId,
        sectionLabel: label.get(e.sectionId) ?? "—",
        score,
        grade,
        late,
        absent,
        incidents: records.length,
        concern,
      };
    })
    .sort((a, b) => b.concern - a.concern || a.name.localeCompare(b.name));

  /* ---------- school boards (Top 10 each) ---------- */
  const withAvg = results.filter((r) => r.avg != null);
  const school = {
    topPerformers: withAvg.slice(0, 10).map((r) => ({ name: r.name, sectionLabel: r.sectionLabel, value: r.avg as number })),
    failing: [...withAvg].filter((r) => (r.avg as number) < pass).sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0)).slice(0, 10)
      .map((r) => ({ name: r.name, sectionLabel: r.sectionLabel, value: r.avg as number })),
    behavior: behavior.filter((b) => b.concern > 0).slice(0, 10)
      .map((b) => ({ name: b.name, sectionLabel: b.sectionLabel, value: b.concern, sub: `${b.incidents} incidents · ${b.late} late · ${b.absent} absent` })),
    late: [...behavior].sort((a, b) => b.late - a.late || a.name.localeCompare(b.name)).filter((b) => b.late > 0).slice(0, 10)
      .map((b) => ({ name: b.name, sectionLabel: b.sectionLabel, value: b.late })),
    absent: [...behavior].sort((a, b) => b.absent - a.absent || a.name.localeCompare(b.name)).filter((b) => b.absent > 0).slice(0, 10)
      .map((b) => ({ name: b.name, sectionLabel: b.sectionLabel, value: b.absent })),
  };

  const years = await db.academicYear.findMany({ where: { archived: false }, orderBy: { startDate: "desc" }, select: { id: true, name: true, isCurrent: true } });

  return ok({
    yearId,
    years,
    passMark: pass,
    schoolAvg: avgOf(scoped),
    results,
    behavior,
    school,
  });
});
