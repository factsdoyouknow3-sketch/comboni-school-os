import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";
import { resolveYearId, yearPerformance } from "@/lib/dm";

/**
 * DM5 HOME — the fixed home board payload. One request:
 * counts, the grade-average graph, today's school timetable
 * rhythm, and the FULL student ranking with filter metadata.
 * Client-side filtering is instant; data is live.
 */
export const GET = route(async (req: Request) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));

  const [year, enrollments, teacherCount, sections, grades, subjects, perf] = await Promise.all([
    db.academicYear.findUnique({ where: { id: yearId }, include: { terms: { orderBy: { startDate: "asc" } } } }),
    db.studentEnrollment.findMany({
      where: { academicYearId: yearId },
      include: {
        student: { select: { id: true, fullName: true, status: true, user: { select: { avatarColor: true } } } },
        section: { include: { grade: true } },
      },
    }),
    db.teacher.count(),
    db.section.findMany({ include: { grade: true }, orderBy: [{ grade: { level: "asc" } }, { name: "asc" }] }),
    db.grade.findMany({ orderBy: { level: "asc" } }),
    db.subject.count(),
    yearPerformance(yearId),
  ]);

  const active = enrollments.filter((e) => e.student.status === "ACTIVE");
  const activeIds = new Set(active.map((e) => e.student.id));
  const scoped = perf.filter((r) => activeIds.has(r.studentId));

  /* per-student averages (>= 1 published result) */
  const byStudent = new Map<string, number[]>();
  for (const r of scoped) {
    const list = byStudent.get(r.studentId) ?? [];
    list.push(r.pct);
    byStudent.set(r.studentId, list);
  }
  const ranking = active
    .map((e) => {
      const list = byStudent.get(e.student.id);
      return {
        studentId: e.student.id,
        name: e.student.fullName,
        avatarColor: e.student.user?.avatarColor ?? null,
        gradeId: e.section.gradeId,
        sectionId: e.sectionId,
        sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
        avg: list && list.length ? Math.round((list.reduce((s, x) => s + x, 0) / list.length) * 10) / 10 : null,
      };
    })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || a.name.localeCompare(b.name));

  /* grade averages for the compact performance graph — computed at
     2-decimal precision so genuinely close averages (76.18 vs
     76.24) still render as distinct values and heights */
  const gradeAcc = new Map<string, { sum: number; count: number }>();
  for (const r of scoped) {
    const key = r.gradeId as string;
    const a = gradeAcc.get(key) ?? { sum: 0, count: 0 };
    a.sum += r.pct;
    a.count++;
    gradeAcc.set(key, a);
  }
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const gradeAvgs = new Map<string, { avg: number; count: number }>();
  for (const [k, a] of gradeAcc) gradeAvgs.set(k, { avg: round2(a.sum / a.count), count: a.count });
  const schoolAvg = scoped.length ? round2(scoped.reduce((s, r) => s + r.pct, 0) / scoped.length) : null;
  const activeByGrade = new Map<string, number>();
  for (const e of active) activeByGrade.set(e.section.gradeId, (activeByGrade.get(e.section.gradeId) ?? 0) + 1);

  /* timetable rhythm for today (or Monday on weekends) */
  const todayDow = new Date().getDay(); // 0 Sun .. 6 Sat
  const dow = Math.min(Math.max(todayDow, 1), 5);
  const slots = await db.timetableSlot.findMany({
    where: { dayOfWeek: dow, subjectAssignment: { academicYearId: yearId } },
    select: { startMinutes: true, endMinutes: true, subjectAssignment: { select: { sectionId: true } } },
  });
  const blocks = new Map<string, { start: number; end: number; running: number }>();
  for (const s of slots) {
    const key = `${s.startMinutes}-${s.endMinutes}`;
    const b = blocks.get(key) ?? { start: s.startMinutes, end: s.endMinutes, running: 0 };
    b.running++;
    blocks.set(key, b);
  }
  const periods = [...blocks.values()].sort((a, b) => a.start - b.start);
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const nowPeriod = todayDow >= 1 && todayDow <= 5
    ? periods.findIndex((p) => p.start <= nowMinutes && nowMinutes <= p.end)
    : -1;
  const dayLabel = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dow];

  /* filter tree: grades → sections with live counts */
  const countBySection = new Map<string, number>();
  for (const e of active) countBySection.set(e.sectionId, (countBySection.get(e.sectionId) ?? 0) + 1);

  return ok({
    year: {
      id: year?.id ?? yearId,
      name: year?.name ?? yearId,
      termLabel: year?.terms.find((t) => t.isCurrent)?.name ?? year?.terms[0]?.name ?? "",
    },
    counts: {
      students: active.length,
      teachers: teacherCount,
      sections: sections.length,
      grades: grades.length,
      subjects,
    },
    schoolAvg,
    gradeAvgs: grades.map((g) => ({
      gradeId: g.id,
      level: g.level,
      avg: gradeAvgs.get(g.id)?.avg ?? null,
      students: activeByGrade.get(g.id) ?? 0,
    })),
    timetable: { dayLabel, periods, nowPeriod: nowPeriod >= 0 ? nowPeriod : null },
    ranking,
    grades: grades.map((g) => ({
      id: g.id,
      level: g.level,
      sections: sections
        .filter((s) => s.gradeId === g.id)
        .map((s) => ({ id: s.id, name: s.name, label: `Grade ${g.level}${s.name}`, students: countBySection.get(s.id) ?? 0 })),
    })),
  });
});
