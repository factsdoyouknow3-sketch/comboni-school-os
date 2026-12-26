import { db } from "@/lib/db";

/* ============================================================
   DM SHARED COMPUTE — year-aware aggregations used by the
   /api/dm/* routes. One place so Students, Analytics and
   profiles all read identical numbers.
   ============================================================ */

/** Full names in the DB already carry the title ("Mr. Yonas Girma") —
 * never print it twice. Falls back to title + name when it does not. */
export function titled(title: string | null | undefined, fullName: string): string {
  if (!title) return fullName;
  if (fullName.toLowerCase().startsWith(title.toLowerCase())) return fullName;
  return `${title} ${fullName}`;
}

export async function resolveYearId(requested: string | null): Promise<string> {
  if (requested) {
    const y = await db.academicYear.findUnique({ where: { id: requested }, select: { id: true } });
    if (y) return y.id;
  }
  const cur = await db.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true } });
  return cur?.id ?? "2026/27";
}

export type PerfRow = {
  studentId: string;
  subjectId: string;
  gradeId: string;
  sectionId: string;
  pct: number;
};

/** Every published percentage row for one academic year, with the student's
 *  enrollment (grade/section) joined in — one query, aggregated in memory. */
export async function yearPerformance(yearId: string): Promise<PerfRow[]> {
  const rows = await db.result.findMany({
    where: {
      assessment: {
        status: "PUBLISHED",
        subjectAssignment: { academicYearId: yearId },
      },
    },
    select: {
      score: true,
      studentId: true,
      assessment: {
        select: {
          maxScore: true,
          subjectAssignment: { select: { subjectId: true, gradeId: true, sectionId: true } },
        },
      },
    },
  });
  return rows.map((r) => ({
    studentId: r.studentId,
    subjectId: r.assessment.subjectAssignment.subjectId,
    gradeId: r.assessment.subjectAssignment.gradeId,
    sectionId: r.assessment.subjectAssignment.sectionId,
    pct: (r.score / Math.max(r.assessment.maxScore, 1)) * 100,
  }));
}

export function avgOf(rows: { pct: number }[]): number | null {
  if (!rows.length) return null;
  return Math.round((rows.reduce((s, r) => s + r.pct, 0) / rows.length) * 10) / 10;
}

/** Group percentage mean by a key function. */
export function avgBy(rows: PerfRow[], keyOf: (r: PerfRow) => string | string[]): Map<string, { avg: number; count: number }> {
  const acc = new Map<string, { sum: number; count: number }>();
  for (const r of rows) {
    const keys = keyOf(r);
    const list = Array.isArray(keys) ? keys : [keys];
    for (const k of list) {
      if (k == null) continue;
      const a = acc.get(k) ?? { sum: 0, count: 0 };
      a.sum += r.pct;
      a.count++;
      acc.set(k, a);
    }
  }
  const out = new Map<string, { avg: number; count: number }>();
  for (const [k, v] of acc) out.set(k, { avg: Math.round((v.sum / v.count) * 10) / 10, count: v.count });
  return out;
}

/** One student's per-subject + overall average for a year (published results). */
export async function studentYearPerformance(studentId: string, yearId: string): Promise<{
  subjects: { subjectId: string; subjectName: string; subjectCode: string; color: string; teacherName: string | null; avg: number | null; results: { assessmentId: string; name: string; type: string; score: number; max: number; pct: number; date: string; corrected: boolean }[] }[];
  overall: number | null;
  resultCount: number;
}> {
  const subjects = await db.subjectAssignment.findMany({
    where: { academicYearId: yearId, section: { enrollments: { some: { studentId, academicYearId: yearId } } } },
    include: {
      subject: true,
      teacher: { select: { fullName: true, title: true } },
      assessments: {
        where: { status: "PUBLISHED" },
        include: { results: { where: { studentId } } },
        orderBy: { date: "asc" },
      },
    },
    orderBy: { subject: { name: "asc" } },
  });

  const out = subjects.map((sa) => {
    const results = sa.assessments
      .filter((a) => a.results[0] != null)
      .map((a) => {
        const r = a.results[0];
        return {
          assessmentId: a.id,
          name: a.name,
          type: a.type,
          score: r.score,
          max: a.maxScore,
          pct: Math.round(((r.score / Math.max(a.maxScore, 1)) * 100) * 10) / 10,
          date: a.date.toISOString(),
          corrected: r.originalScore != null,
        };
      });
    return {
      subjectId: sa.subject.id,
      subjectName: sa.subject.name,
      subjectCode: sa.subject.code,
      color: sa.subject.color,
      teacherName: sa.teacher ? titled(sa.teacher.title, sa.teacher.fullName) : null,
      avg: results.length ? Math.round((results.reduce((s, r) => s + r.pct, 0) / results.length) * 10) / 10 : null,
      results,
    };
  });
  const flat = out.flatMap((s) => s.results.map((r) => ({ pct: r.pct })));
  return { subjects: out, overall: avgOf(flat), resultCount: flat.length };
}

/** Attendance summary for one student in one year (daily register). */
export async function studentYearAttendance(studentId: string, yearId: string): Promise<{
  present: number; absent: number; late: number; excused: number; total: number; rate: number;
  ledger: { date: string; status: string; note: string | null; teacher: string | null; sectionId: string }[];
}> {
  const rows = await db.dailyAttendance.findMany({
    where: { studentId, academicYearId: yearId },
    orderBy: { date: "desc" },
    include: { recordedByTeacher: { select: { fullName: true, title: true } } },
  });
  const c = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const r of rows) {
    const k = r.status.toLowerCase() as keyof typeof c;
    if (k in c) c[k]++;
  }
  const total = rows.length;
  const rate = total ? Math.round(((c.present + c.late * 0.5 + c.excused * 0.5) / total) * 1000) / 10 : null as unknown as number;
  return {
    ...c,
    total,
    rate,
    ledger: rows.map((r) => ({
      date: r.date.toISOString(),
      status: r.status,
      note: r.note,
      teacher: r.recordedByTeacher ? titled(r.recordedByTeacher.title, r.recordedByTeacher.fullName) : null,
      sectionId: r.sectionId,
    })),
  };
}
