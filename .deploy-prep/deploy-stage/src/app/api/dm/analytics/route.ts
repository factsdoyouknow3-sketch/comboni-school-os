import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";
import { resolveYearId, yearPerformance, avgOf, avgBy, type PerfRow } from "@/lib/dm";
import { getConductRules, tierFor } from "@/lib/conduct";

/**
 * DM ANALYTICS — the interactive performance center.
 * GET ?yearId=&gradeId=&sectionId=&subjectId=
 *   Every number is filtered live by the four selectors; every
 *   list can drill to underlying records.
 * Sections:
 *   · totals (students, teachers, grades, sections, results)
 *   · grade comparison 9–12 + strongest grade
 *   · section comparison within each grade
 *   · subject performance + trend (month buckets)
 *   · most-improved grade vs previous year (when comparable)
 *   · late/absent by grade and by section
 *   · conduct severity mix + monthly trend
 *   · academic support list (below pass mark on published work)
 *   · conduct/attendance follow-up list (objective thresholds)
 */
export const GET = route(async (req: Request) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));
  const gradeId = url.searchParams.get("gradeId");
  const sectionId = url.searchParams.get("sectionId");
  const subjectId = url.searchParams.get("subjectId");

  const [years, grades, sections, subjects, enrollments, teacherCount] = await Promise.all([
    db.academicYear.findMany({ where: { archived: false }, orderBy: { startDate: "desc" }, select: { id: true, name: true, isCurrent: true, startDate: true } }),
    db.grade.findMany({ orderBy: { level: "asc" } }),
    db.section.findMany({ include: { grade: true }, orderBy: [{ grade: { level: "asc" } }, { name: "asc" }] }),
    db.subject.findMany({ orderBy: { name: "asc" } }),
    db.studentEnrollment.findMany({
      where: { academicYearId: yearId },
      include: { student: { select: { id: true, fullName: true, status: true, user: { select: { avatarColor: true } } } } },
    }),
    db.teacher.count(),
  ]);

  const activeIds = new Set(enrollments.filter((e) => e.student.status === "ACTIVE").map((e) => e.student.id));

  /* scope filters */
  const sectionScope = sectionId ? [sectionId] : gradeId ? sections.filter((s) => s.gradeId === gradeId).map((s) => s.id) : null;
  /* the student count must respect the same filters as the charts —
     the totals chip must never claim the whole school when a single
     class is selected */
  const scopedIds = sectionScope
    ? new Set(enrollments.filter((e) => e.student.status === "ACTIVE" && sectionScope.includes(e.sectionId)).map((e) => e.student.id))
    : activeIds;

  const resultRows = await db.result.findMany({
    where: {
      assessment: {
        status: "PUBLISHED",
        subjectAssignment: {
          academicYearId: yearId,
          ...(sectionScope ? { sectionId: { in: sectionScope } } : {}),
          ...(subjectId ? { subjectId } : {}),
        },
      },
    },
    select: {
      score: true,
      studentId: true,
      assessment: {
        select: {
          maxScore: true,
          date: true,
          subjectAssignment: { select: { subjectId: true, gradeId: true, sectionId: true } },
        },
      },
    },
  });

  const perf: (PerfRow & { date: Date })[] = resultRows
    .filter((r) => activeIds.has(r.studentId))
    .map((r) => ({
      studentId: r.studentId,
      subjectId: r.assessment.subjectAssignment.subjectId,
      gradeId: r.assessment.subjectAssignment.gradeId,
      sectionId: r.assessment.subjectAssignment.sectionId,
      pct: (r.score / Math.max(r.assessment.maxScore, 1)) * 100,
      date: r.assessment.date,
    }));

  /* enrollment maps for labels */
  const enrByStudent = new Map(enrollments.map((e) => [e.student.id, e]));
  const gradeLabel = new Map(grades.map((g) => [g.id, g]));
  const sectionLabel = new Map(sections.map((s) => [s.id, `Grade ${s.grade.level}${s.name}`]));

  /* totals */
  const totals = {
    students: scopedIds.size,
    teachers: teacherCount,
    grades: grades.length,
    sections: sections.length,
    results: perf.length,
    subjectsTaught: new Set(perf.map((r) => r.subjectId)).size,
  };

  /* grade comparison */
  const gradeAvgs = avgBy(perf, (r) => r.gradeId);
  const gradeComparison = grades.map((g) => ({
    gradeId: g.id,
    level: g.level,
    name: g.name,
    avg: gradeAvgs.get(g.id)?.avg ?? null,
    students: [...activeIds].filter((sid) => enrByStudent.get(sid)?.gradeId === g.id).length,
    results: perf.filter((r) => r.gradeId === g.id).length,
  }));
  const strongest = gradeComparison.filter((g) => g.avg != null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0] ?? null;

  /* section comparison within grade */
  const sectionAvgs = avgBy(perf, (r) => r.sectionId);
  const sectionComparison = sections.map((s) => ({
    sectionId: s.id,
    gradeId: s.gradeId,
    gradeLevel: s.grade.level,
    label: `Grade ${s.grade.level}${s.name}`,
    avg: sectionAvgs.get(s.id)?.avg ?? null,
    students: [...activeIds].filter((sid) => enrByStudent.get(sid)?.sectionId === s.id).length,
  }));

  /* subject performance + monthly trend */
  const subjectAvgs = avgBy(perf, (r) => r.subjectId);
  const subjectPerf = subjects.map((s) => ({
    subjectId: s.id,
    name: s.name,
    code: s.code,
    color: s.color,
    avg: subjectAvgs.get(s.id)?.avg ?? null,
    results: subjectAvgs.get(s.id)?.count ?? 0,
  })).filter((s) => s.avg != null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));

  /* grade × subject cross matrix for the heat grid */
  const cellAvgs = avgBy(perf, (r) => `${r.gradeId}:${r.subjectId}`);
  const gradeSubjectMatrix = grades.flatMap((g) =>
    subjects.map((sub) => ({
      gradeId: g.id,
      level: g.level,
      subjectId: sub.id,
      avg: cellAvgs.get(`${g.id}:${sub.id}`)?.avg ?? null,
      results: cellAvgs.get(`${g.id}:${sub.id}`)?.count ?? 0,
    })),
  );

  const monthKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const monthAcc = new Map<string, { sum: number; n: number }>();
  for (const r of perf) {
    const k = monthKey(r.date);
    const m = monthAcc.get(k) ?? { sum: 0, n: 0 };
    m.sum += r.pct; m.n++;
    monthAcc.set(k, m);
  }
  const subjectTrend = [...monthAcc.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([m, v]) => ({
    month: m,
    avg: Math.round((v.sum / v.n) * 10) / 10,
  }));

  /* most improved grade vs previous year */
  const yearList = await db.academicYear.findMany({ where: { archived: false }, orderBy: { startDate: "desc" }, select: { id: true, startDate: true } });
  const prevYear = yearList.find((y) => y.id !== yearId) ?? null;
  let improved: { gradeId: string; level: number; delta: number; now: number; before: number } | null = null;
  if (prevYear) {
    const prevPerfAll = (await yearPerformance(prevYear.id)).filter((r) => activeIds.has(r.studentId));
    const prevByGrade = avgBy(prevPerfAll, (r) => r.gradeId);
    for (const g of grades) {
      const now = gradeAvgs.get(g.id)?.avg;
      const before = prevByGrade.get(g.id)?.avg;
      if (now != null && before != null) {
        const delta = Math.round((now - before) * 10) / 10;
        if (!improved || delta > improved.delta) improved = { gradeId: g.id, level: g.level, delta, now, before };
      }
    }
  }

  /* attendance by grade & section (year scope) */
  const attendanceRows = await db.dailyAttendance.findMany({
    where: { academicYearId: yearId, ...(sectionScope ? { sectionId: { in: sectionScope } } : {}) },
    select: { studentId: true, sectionId: true, status: true, date: true },
  });
  const attBySection = new Map<string, { late: number; absent: number; present: number; total: number }>();
  for (const r of attendanceRows) {
    const a = attBySection.get(r.sectionId) ?? { late: 0, absent: 0, present: 0, total: 0 };
    const s = r.status.toLowerCase();
    if (s === "late") a.late++;
    else if (s === "absent") a.absent++;
    else a.present++;
    a.total++;
    attBySection.set(r.sectionId, a);
  }
  const attendanceByGrade = grades.map((g) => {
    const secs = sections.filter((s) => s.gradeId === g.id);
    const agg = secs.reduce((acc, s) => {
      const a = attBySection.get(s.id);
      if (a) { acc.late += a.late; acc.absent += a.absent; acc.total += a.total; }
      return acc;
    }, { late: 0, absent: 0, total: 0 });
    return {
      gradeId: g.id,
      level: g.level,
      late: agg.late,
      absent: agg.absent,
      total: agg.total,
      latePer100: agg.total ? Math.round((agg.late / agg.total) * 1000) / 10 : null,
      absentPer100: agg.total ? Math.round((agg.absent / agg.total) * 1000) / 10 : null,
    };
  });
  const attendanceBySection = sections.map((s) => {
    const a = attBySection.get(s.id) ?? { late: 0, absent: 0, present: 0, total: 0 };
    return {
      sectionId: s.id,
      gradeLevel: s.grade.level,
      label: `Grade ${s.grade.level}${s.name}`,
      late: a.late,
      absent: a.absent,
      total: a.total,
      rate: a.total ? Math.round(((a.present + a.late * 0.5) / a.total) * 1000) / 10 : null,
    };
  });

  /* conduct mix + trend */
  const conductAll = await db.conductRecord.findMany({
    where: { academicYearId: yearId, ...(sectionScope ? { student: { enrollments: { some: { sectionId: { in: sectionScope }, isCurrent: true } } } } : {}) },
    select: { severity: true, status: true, date: true, reason: true, studentId: true },
  });
  const conductRules = await getConductRules();
  const activeConduct = conductAll.filter((r) => r.status === "ACTIVE");
  const conductMix: Record<string, number> = { MINOR: 0, MODERATE: 0, MAJOR: 0, SEVERE: 0 };
  for (const r of activeConduct) conductMix[r.severity] = (conductMix[r.severity] ?? 0) + 1;
  const conductMonth = new Map<string, number>();
  for (const r of activeConduct) {
    const k = monthKey(r.date);
    conductMonth.set(k, (conductMonth.get(k) ?? 0) + 1);
  }
  const conductTrend = [...conductMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([m, n]) => ({ month: m, count: n }));

  /* academic support: below 50 on >= 3 published results (objective) */
  const perStudent = new Map<string, number[]>();
  for (const r of perf) {
    const list = perStudent.get(r.studentId) ?? [];
    list.push(r.pct);
    perStudent.set(r.studentId, list);
  }
  const support = [...perStudent.entries()]
    .map(([sid, list]) => ({ sid, avg: list.reduce((s, x) => s + x, 0) / list.length, n: list.length }))
    .filter((s) => s.n >= 3 && s.avg < 50)
    .sort((a, b) => a.avg - b.avg)
    .slice(0, 40)
    .map((s) => {
      const e = enrByStudent.get(s.sid);
      return {
        studentId: s.sid,
        name: e?.student.fullName ?? s.sid,
        avatarColor: e?.student.user?.avatarColor ?? null,
        sectionLabel: e ? sectionLabel.get(e.sectionId) ?? "—" : "—",
        avg: Math.round(s.avg * 10) / 10,
        results: s.n,
      };
    });

  /* follow-up: >= 2 active conduct ticks OR >= 5 lates+absences (objective) */
  const conductByStudent = new Map<string, number>();
  for (const r of activeConduct) conductByStudent.set(r.studentId, (conductByStudent.get(r.studentId) ?? 0) + 1);
  const lateAbsByStudent = new Map<string, number>();
  for (const r of attendanceRows) {
    if (r.status === "LATE" || r.status === "ABSENT") lateAbsByStudent.set(r.studentId, (lateAbsByStudent.get(r.studentId) ?? 0) + 1);
  }
  const followUp = [...new Set([...conductByStudent.keys(), ...lateAbsByStudent.keys()])]
    .map((sid) => ({ sid, conduct: conductByStudent.get(sid) ?? 0, lateAbsent: lateAbsByStudent.get(sid) ?? 0 }))
    .filter((s) => s.conduct >= 2 || s.lateAbsent >= 5)
    .sort((a, b) => (b.conduct * 2 + b.lateAbsent) - (a.conduct * 2 + a.lateAbsent))
    .slice(0, 40)
    .map((s) => {
      const e = enrByStudent.get(s.sid);
      return {
        studentId: s.sid,
        name: e?.student.fullName ?? s.sid,
        avatarColor: e?.student.user?.avatarColor ?? null,
        sectionLabel: e ? sectionLabel.get(e.sectionId) ?? "—" : "—",
        conduct: s.conduct,
        lateAbsent: s.lateAbsent,
      };
    });

  return ok({
    yearId,
    years: years.map((y) => ({ id: y.id, name: y.name, isCurrent: y.isCurrent })),
    filters: { gradeId, sectionId, subjectId },
    grades: grades.map((g) => ({ id: g.id, level: g.level, name: g.name })),
    sections: sections.map((s) => ({ id: s.id, label: `Grade ${s.grade.level}${s.name}`, gradeId: s.gradeId })),
    subjects: subjects.map((s) => ({ id: s.id, name: s.name, code: s.code })),
    totals,
    schoolAvg: avgOf(perf),
    gradeComparison,
    gradeSubjectMatrix,
    strongest,
    sectionComparison,
    subjectPerf,
    subjectTrend,
    improved,
    attendanceByGrade,
    attendanceBySection,
    conduct: { mix: conductMix, trend: conductTrend, total: activeConduct.length, tiers: conductRules.tiers.map((t) => ({ key: t.key, label: t.label, weight: t.weight })) },
    support,
    followUp,
  });
});
