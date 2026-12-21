import { db } from "@/lib/db";
import { requireRole, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, currentTermId, pct, studentAttendanceSummary, audit } from "@/lib/compute";
import { bandFor, getGradingRules } from "@/lib/grading";

/**
 * TERM RESULTS EXPORT — a verified CSV snapshot of the current term:
 * the same published assessments, averages, bands, attendance and
 * school-wide rules the live report cards render, with a stamp line
 * recording the exact generation moment.
 */
export const GET = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const termId = url.searchParams.get("termId") || (await currentTermId());
  const yearId = await currentYearId();
  const rules = await getGradingRules();

  const [assignments, enrollments] = await Promise.all([
    db.subjectAssignment.findMany({
      where: { academicYearId: yearId },
      select: {
        sectionId: true,
        subject: { select: { name: true } },
        assessments: { where: { status: "PUBLISHED", termId }, select: { maxScore: true, results: { select: { studentId: true, score: true } } } },
      },
      orderBy: { sectionId: "asc" },
    }),
    db.studentEnrollment.findMany({
      where: { isCurrent: true },
      include: { student: { select: { id: true, fullName: true } }, section: { include: { grade: true } } },
    }),
  ]);

  // per-student per-subject averages
  const marks = new Map<string, Map<string, number[]>>();
  for (const a of assignments) {
    for (const asm of a.assessments) {
      for (const r of asm.results) {
        let bySubject = marks.get(r.studentId);
        if (!bySubject) {
          bySubject = new Map();
          marks.set(r.studentId, bySubject);
        }
        const arr = bySubject.get(a.subject.name);
        if (arr) arr.push(pct(r.score, asm.maxScore));
        else bySubject.set(a.subject.name, [pct(r.score, asm.maxScore)]);
      }
    }
  }
  const subjectNames = [...new Set(assignments.flatMap((a) => a.assessments.length ? [a.subject.name] : []))].sort();

  const lines: string[] = [];
  const stamp = new Date().toISOString();
  const term = await db.term.findUnique({ where: { id: termId }, select: { name: true } });
  lines.push(`# ${yearId} · ${term?.name ?? termId} · generated ${stamp} by ${user.displayName}`);
  lines.push(`# passMark ${rules.passMark} · bands ${rules.bands.map((b) => `${b.min}:${b.label}`).join(" | ")} · lateCredit ${rules.lateCredit}`);
  lines.push(["Student ID", "Name", "Class", "Roll", ...subjectNames, "Average", "Band", "Attendance"].join(","));

  let rows = 0;
  for (const e of enrollments) {
    const bySubject = marks.get(e.studentId);
    if (!bySubject) continue;
    const perSubject: number[] = [];
    const cells = subjectNames.map((s) => {
      const arr = bySubject.get(s);
      if (!arr?.length) return "";
      const avg = Math.round((arr.reduce((x, y) => x + y, 0) / arr.length) * 10) / 10;
      perSubject.push(avg);
      return String(avg);
    });
    if (!perSubject.length) continue;
    const average = Math.round((perSubject.reduce((x, y) => x + y, 0) / perSubject.length) * 10) / 10;
    const attendance = await studentAttendanceSummary(e.studentId);
    lines.push([
      e.studentId,
      csv(e.student.fullName),
      `Grade ${e.section.grade.level}${e.section.name}`,
      String(e.rollNumber).padStart(2, "0"),
      ...cells,
      String(average),
      csv(bandFor(average, rules)),
      String(attendance.rate),
    ].join(","));
    rows++;
  }

  await audit(user.id, "EXPORT_RESULTS", "Term", termId, `Exported ${rows} student rows for ${term?.name ?? termId}.`);
  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="results-${yearId.replace("/", "-")}-${termId}.csv"`,
    },
  });
});

function csv(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
