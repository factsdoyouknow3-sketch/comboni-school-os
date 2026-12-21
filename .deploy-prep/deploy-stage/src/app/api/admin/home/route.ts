import { db } from "@/lib/db";
import { requireRole } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, currentTermId } from "@/lib/compute";

/**
 * COMMAND HOME PULSE — the Director's live snapshot: the five pulse
 * metrics, the propagation radar (which downstream surface last changed
 * and when) and the recent change tape. Everything is derived from the
 * same tables the Student/Teacher surfaces read, so "sync" here means
 * a real DB read, never a cached copy.
 */
export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");

  const yearId = await currentYearId();
  const termId = await currentTermId();

  const [studentCount, teacherCount, subjectCount, sectionCount, codedUsers, termAssessments, termCompletions, auditRows] = await Promise.all([
    db.student.count({ where: { status: "ACTIVE" } }),
    db.teacher.count(),
    db.subject.count(),
    db.section.count(),
    db.user.findMany({ where: { accessCode: { not: null } }, select: { role: true, accessCodeYearId: true } }),
    db.assessment.findMany({
      where: { termId },
      select: { status: true, subjectAssignmentId: true, _count: { select: { results: true } } },
    }),
    db.termCompletion.findMany({ where: { termId }, select: { subjectAssignmentId: true } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 240, include: { user: { select: { displayName: true } } } }),
  ]);

  const activeCodes = codedUsers.filter((u) => !u.accessCodeYearId || u.accessCodeYearId === yearId).length;
  const activeCodesByRole: Record<string, number> = {};
  for (const u of codedUsers) {
    if (u.accessCodeYearId && u.accessCodeYearId !== yearId) continue;
    activeCodesByRole[u.role] = (activeCodesByRole[u.role] ?? 0) + 1;
  }

  const unpublished = termAssessments.filter((a) => a.status !== "PUBLISHED").length;
  const publishedAssignmentIds = new Set(termAssessments.filter((a) => a.status === "PUBLISHED").map((a) => a.subjectAssignmentId));
  const sealedAssignmentIds = new Set(termCompletions.map((c) => c.subjectAssignmentId));
  let unfinishedSignoffs = 0;
  for (const id of publishedAssignmentIds) if (!sealedAssignmentIds.has(id)) unfinishedSignoffs++;

  // ---- propagation radar: map recent audit actions onto downstream surfaces ----
  const surfaceFor = (action: string): string | null => {
    const a = action.toUpperCase();
    if (/^(STUDENT|PEOPLE|SECTION|ASSIGNMENT|TIMETABLE|ACHIEVEMENT|REMARK|INTAKE)/.test(a)) return "student";
    if (/^(TEACHER|ASSIGNMENT|TIMETABLE|SECTION|HOMEROOM|PERMISSION)/.test(a)) return "teacher";
    if (/^(PUBLISH|MARK|ASSESSMENT|TERM|SEMESTER|GRADING|REMARK|ACHIEVEMENT|RESULT|EXPORT)/.test(a)) return "report";
    if (/^(ACCESS_CODES|CODE|ROTATE)/.test(a)) return "codes";
    return null;
  };
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const surfaces = (["student", "teacher", "report", "codes"] as const).map((id) => {
    const label = id === "student" ? "Student Mode" : id === "teacher" ? "Teacher Mode" : id === "report" ? "Report Cards" : "Codes Vault";
    const hits = auditRows.filter((r) => surfaceFor(r.action) === id);
    const last = hits[0];
    const changes24h = hits.filter((r) => now - r.createdAt.getTime() < DAY).length;
    return { id, label, lastChange: last?.createdAt?.toISOString() ?? null, by: last?.user?.displayName ?? null, changes24h, live: true };
  });

  return ok({
    yearId,
    termId,
    pulse: {
      students: studentCount,
      teachers: teacherCount,
      subjects: subjectCount,
      sections: sectionCount,
      activeCodes,
      activeCodesByRole,
      pendingSyncs: unpublished + unfinishedSignoffs,
    },
    pending: { unpublishedAssessments: unpublished, unfinishedSignoffs },
    propagation: {
      lastAuditAt: auditRows[0]?.createdAt?.toISOString() ?? null,
      surfaces,
    },
    recent: auditRows.slice(0, 12).map((r) => ({
      id: r.id,
      action: r.action,
      detail: r.detail,
      by: r.user?.displayName ?? "system",
      when: r.createdAt.toISOString(),
    })),
    serverTime: new Date().toISOString(),
  });
});
