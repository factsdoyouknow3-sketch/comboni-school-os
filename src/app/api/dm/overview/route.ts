import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";
import { resolveYearId, yearPerformance, avgOf, avgBy } from "@/lib/dm";

/**
 * DM OVERVIEW — the home dashboard payload. Year-scoped:
 * welcome, counts, performance, attendance today, conduct,
 * notifications and the recent activity tape. All live reads.
 */
export const GET = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));

  const year = await db.academicYear.findUnique({ where: { id: yearId }, include: { terms: { orderBy: { startDate: "asc" } } } });
  if (!year) return ok({ error: "year not found" }, 404);

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayStart = new Date(`${todayKey}T00:00:00.000Z`);

  const [
    enrollments, teacherCount, sections, grades, subjects,
    attendanceToday, attendanceRecent,
    conductRows,
    notifications, recentAudit, assessmentStats,
  ] = await Promise.all([
    db.studentEnrollment.findMany({
      where: { academicYearId: yearId },
      select: { studentId: true, gradeId: true, sectionId: true, student: { select: { status: true } } },
    }),
    db.teacher.count(),
    db.section.findMany({ include: { grade: true }, orderBy: { id: "asc" } }),
    db.grade.findMany({ orderBy: { level: "asc" } }),
    db.subject.count(),
    db.dailyAttendance.findMany({ where: { date: todayStart, academicYearId: yearId }, select: { status: true } }),
    db.dailyAttendance.findMany({
      where: { academicYearId: yearId },
      select: { date: true, status: true },
    }),
    db.conductRecord.findMany({
      where: { academicYearId: yearId },
      select: { severity: true, status: true, createdAt: true },
    }),
    db.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, type: true, title: true, body: true, read: true, createdAt: true },
    }),
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { id: true, action: true, detail: true, createdAt: true, user: { select: { displayName: true } } },
    }),
    db.assessment.findMany({
      where: { subjectAssignment: { academicYearId: yearId } },
      select: { status: true, _count: { select: { results: true } } },
    }),
  ]);

  const activeStudents = enrollments.filter((e) => e.student.status === "ACTIVE");
  const studentIds = new Set(enrollments.map((e) => e.studentId));

  /* ---- performance (published results of enrolled students) ---- */
  const perf = (await yearPerformance(yearId)).filter((r) => studentIds.has(r.studentId));
  const schoolAvg = avgOf(perf);
  const gradeAvgs = avgBy(perf, (r) => r.gradeId);
  const sectionAvgs = avgBy(perf, (r) => r.sectionId);
  const gradeLevels = new Map(grades.map((g) => [g.id, g.level]));
  const bestGrade = [...gradeAvgs.entries()].sort((a, b) => b[1].avg - a[1].avg)[0] ?? null;

  /* ---- attendance: today's register + 14-day school-wide trend ---- */
  const dayMap = new Map<string, { p: number; l: number; a: number; e: number }>();
  for (const r of attendanceRecent) {
    const k = r.date.toISOString().slice(0, 10);
    const d = dayMap.get(k) ?? { p: 0, l: 0, a: 0, e: 0 };
    const s = r.status.toLowerCase();
    if (s === "present") d.p++;
    else if (s === "late") d.l++;
    else if (s === "absent") d.a++;
    else d.e++;
    dayMap.set(k, d);
  }
  const trend = [...dayMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14)
    .map(([date, d]) => {
      const tot = d.p + d.l + d.a + d.e;
      return { date, rate: tot ? Math.round(((d.p + d.l * 0.5 + d.e * 0.5) / tot) * 1000) / 10 : null, total: tot };
    });

  const todayTot = attendanceToday.length;
  /* the live register is the real today when it exists, else the latest
     recorded school day (the school timeline runs on its own calendar) */
  const latestKey = [...dayMap.keys()].sort((a, b) => b.localeCompare(a))[0] ?? null;
  const registerDay = todayTot > 0
    ? { date: todayKey, rate: Math.round(((attendanceToday.filter((r) => r.status === "PRESENT").length
        + attendanceToday.filter((r) => r.status === "LATE").length * 0.5
        + attendanceToday.filter((r) => r.status === "EXCUSED").length * 0.5) / todayTot) * 1000) / 10,
        absent: attendanceToday.filter((r) => r.status === "ABSENT").length,
        late: attendanceToday.filter((r) => r.status === "LATE").length, taken: todayTot }
    : latestKey
      ? (() => {
          const d = dayMap.get(latestKey)!;
          const tot = d.p + d.l + d.a + d.e;
          return {
            date: latestKey,
            rate: tot ? Math.round(((d.p + d.l * 0.5 + d.e * 0.5) / tot) * 1000) / 10 : null,
            absent: d.a, late: d.l, taken: tot,
          };
        })()
      : { date: null, rate: null, absent: 0, late: 0, taken: 0 };

  /* ---- conduct (active records only) ---- */
  const activeConduct = conductRows.filter((r) => r.status === "ACTIVE");
  const conductBySeverity: Record<string, number> = { MINOR: 0, MODERATE: 0, MAJOR: 0, SEVERE: 0 };
  for (const r of activeConduct) conductBySeverity[r.severity] = (conductBySeverity[r.severity] ?? 0) + 1;
  const last30 = Date.now() - 30 * 86400000;
  const conduct30 = activeConduct.filter((r) => r.createdAt.getTime() >= last30).length;

  /* ---- results pipeline ---- */
  const pendingPublish = assessmentStats.filter((a) => a.status !== "PUBLISHED").length;
  const enteredResults = assessmentStats.reduce((s, a) => s + a._count.results, 0);

  return ok({
    director: { name: user.displayName, avatarColor: user.avatarColor },
    year: {
      id: year.id,
      name: year.name,
      isCurrent: year.isCurrent,
      startDate: year.startDate,
      endDate: year.endDate,
      term: year.terms.find((t) => t.isCurrent) ?? year.terms[year.terms.length - 1] ?? null,
      terms: year.terms.map((t) => ({ id: t.id, name: t.name, isCurrent: t.isCurrent })),
    },
    counts: {
      students: activeStudents.length,
      teachers: teacherCount,
      grades: grades.length,
      sections: sections.length,
      subjects,
      conduct: activeConduct.length,
    },
    performance: {
      schoolAvg,
      gradeAvgs: grades.map((g) => ({
        gradeId: g.id,
        level: g.level,
        name: g.name,
        avg: gradeAvgs.get(g.id)?.avg ?? null,
        students: activeStudents.filter((e) => e.gradeId === g.id).length,
      })),
      bestGrade: bestGrade ? { gradeId: bestGrade[0], level: gradeLevels.get(bestGrade[0]) ?? null, avg: bestGrade[1].avg } : null,
      sectionAvgs: sections.map((s) => ({
        sectionId: s.id,
        label: `Grade ${s.grade.level}${s.name}`,
        avg: sectionAvgs.get(s.id)?.avg ?? null,
        students: activeStudents.filter((e) => e.sectionId === s.id).length,
      })),
      resultsCount: perf.length,
      enteredResults,
      pendingPublish,
    },
    attendance: { register: registerDay, trend },
    conduct: { total: activeConduct.length, last30: conduct30, bySeverity: conductBySeverity },
    notifications,
    recent: recentAudit.slice(0, 10).map((a) => ({
      id: a.id,
      action: a.action,
      detail: a.detail,
      by: a.user?.displayName ?? "System",
      when: a.createdAt,
    })),
  });
});
