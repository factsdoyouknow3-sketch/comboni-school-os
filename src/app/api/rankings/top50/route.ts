import { db } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { cohortOverallAverages, currentYearId } from "@/lib/compute";

export const GET = route(async () => {
  const user = await requireUser();
  const allowed = ["STUDENT", "TEACHER", "CLASS_TEACHER", "ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR"];
  if (!allowed.includes(user.role)) return ok({ academicYear: "", updatedAt: new Date().toISOString(), rows: [] });

  const yearId = await currentYearId();
  const enrollments = await db.studentEnrollment.findMany({
    where: { academicYearId: yearId, isCurrent: true, student: { status: "ACTIVE" } },
    include: {
      student: { select: { id: true, fullName: true, user: { select: { avatarColor: true } } } },
      section: { include: { grade: true } },
    },
    orderBy: { rollNumber: "asc" },
  });

  /* Shared math — the SAME grouped pass (cohortOverallAverages) that
   * studentRank uses for report-card class ranks, so the leaderboard and
   * report cards can never drift apart again. (This route previously
   * recomputed its own pct(totalScore/totalMax) aggregate, which could
   * disagree with the mean-of-subject-averages every other surface shows.) */
  const averages = await cohortOverallAverages(
    enrollments.map((e) => ({ studentId: e.studentId, sectionId: e.sectionId, academicYearId: e.academicYearId })),
  );

  const rows = enrollments.map((e) => ({
    studentId: e.studentId,
    fullName: e.student.fullName,
    sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
    average: averages.get(e.studentId) ?? null,
    avatarColor: e.student.user?.avatarColor ?? null,
  }));

  rows.sort((a, b) => {
    const av = a.average ?? -1;
    const bv = b.average ?? -1;
    if (bv !== av) return bv - av;
    return a.fullName.localeCompare(b.fullName);
  });

  return ok({
    academicYear: yearId,
    updatedAt: new Date().toISOString(),
    rows: rows.slice(0, 50).map((r, i) => ({ ...r, rank: i + 1 })),
  });
});
