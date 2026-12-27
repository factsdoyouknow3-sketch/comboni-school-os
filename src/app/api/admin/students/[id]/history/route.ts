import { db } from "@/lib/db";
import { requireRole, isStaff, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { pct, studentAttendanceSummary } from "@/lib/compute";
import { getConductRules, conductScore, tierFor } from "@/lib/conduct";
import { openCode } from "@/lib/code-crypto";

type Params = { params: Promise<{ id: string }> };

/**
 * STUDENT HISTORY — the light multi-year dossier for the Director's
 * student profile: every enrollment (grade, section, roll) with the
 * year's average, attendance rate and conduct score. Past years read
 * the frozen archivedJson snapshot; the current year is computed live
 * from published results. Also returns the live access-code card.
 */
export const GET = route(async (req: Request, ctx: Params) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  if (!isStaff(user)) throw new ApiError(403, "Not permitted");
  const { id } = await ctx.params;

  const student = await db.student.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, avatarColor: true, accessCode: true, accessCodeYearId: true, codeRevokedAt: true, mustResetPassword: true, displayName: true } },
      enrollments: { orderBy: { academicYearId: "desc" }, include: { section: { include: { grade: true, classTeacher: { select: { fullName: true, title: true } } } } } },
      achievements: { orderBy: { date: "desc" }, take: 12 },
      guardianLinks: { include: { guardianUser: { select: { displayName: true, email: true } } } },
    },
  });
  if (!student) throw new ApiError(404, "Student not found");

  const rules = await getConductRules();
  const currentEnrollment = student.enrollments.find((e) => e.isCurrent);

  // live access card: code status + last sign-in
  let access = { code: null as string | null, status: "NO CODE", lastUsedAt: null as string | null, mustResetPassword: false, yearBound: null as string | null };
  if (student.user) {
    const [lastSession, currentYear] = await Promise.all([
      db.session.findFirst({ where: { userId: student.user.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
      db.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true } }),
    ]);
    const yearNow = currentYear?.id ?? "";
    /* codes are sealed at rest — reveal for this director-gated card */
    access = {
      code: openCode(student.user.accessCode),
      status: student.user.codeRevokedAt
        ? "REVOKED"
        : !student.user.accessCode
          ? "NO CODE"
          : student.user.accessCodeYearId && student.user.accessCodeYearId !== yearNow
            ? "EXPIRED"
            : lastSession
              ? "USED"
              : "ACTIVE",
      lastUsedAt: lastSession?.createdAt?.toISOString() ?? null,
      mustResetPassword: student.user.mustResetPassword,
      yearBound: student.user.accessCodeYearId,
    };
  }

  // per-year history rows
  const years = await Promise.all(
    student.enrollments.map(async (e) => {
      if (e.isCurrent) {
        // live computation: subject averages → overall, attendance, conduct
        const assignments = await db.subjectAssignment.findMany({
          where: { sectionId: e.sectionId, academicYearId: e.academicYearId },
          include: { subject: { select: { id: true } }, assessments: { where: { status: "PUBLISHED" }, include: { results: { where: { studentId: id }, select: { score: true } } } } },
        });
        const subjectAvgs: number[] = [];
        for (const a of assignments) {
          const items = a.assessments.flatMap((asm) => asm.results.map((r) => ({ score: r.score, max: asm.maxScore })));
          if (!items.length) continue;
          const s = items.reduce((x, i) => x + i.score, 0);
          const m = items.reduce((x, i) => x + i.max, 0);
          subjectAvgs.push(pct(s, m));
        }
        const average = subjectAvgs.length ? Math.round((subjectAvgs.reduce((a2, b) => a2 + b, 0) / subjectAvgs.length) * 10) / 10 : null;
        const attendance = await studentAttendanceSummary(id);
        const conductRows = await db.conductRecord.findMany({ where: { studentId: id, academicYearId: e.academicYearId }, select: { severity: true, status: true } });
        const activeConduct = conductRows.filter((r) => r.status === "ACTIVE");
        return {
          yearId: e.academicYearId,
          isCurrent: true,
          gradeLevel: e.section.grade.level,
          sectionId: e.sectionId,
          sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
          rollNumber: e.rollNumber,
          room: e.section.room,
          classTeacher: e.section.classTeacher ? `${e.section.classTeacher.title} ${e.section.classTeacher.fullName}` : null,
          average,
          attendanceRate: attendance.rate,
          conductScore: conductScore(conductRows, rules),
          conductTicks: activeConduct.length,
          late: attendance.late,
          absent: attendance.absent,
        };
      }
      // archived year — frozen snapshot
      let snap: Record<string, unknown> = {};
      try { snap = e.archivedJson ? JSON.parse(e.archivedJson) : {}; } catch { snap = {}; }
      const conductRows = await db.conductRecord.findMany({ where: { studentId: id, academicYearId: e.academicYearId }, select: { severity: true, status: true } });
      return {
        yearId: e.academicYearId,
        isCurrent: false,
        gradeLevel: e.section.grade.level,
        sectionId: e.sectionId,
        sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
        rollNumber: e.rollNumber,
        room: e.section.room,
        classTeacher: (snap.classTeacher as string) ?? null,
        average: (snap.average as number | null) ?? null,
        attendanceRate: (snap.attendance as number | null) ?? null,
        conductScore: conductScore(conductRows, rules),
        conductTicks: conductRows.filter((r) => r.status === "ACTIVE").length,
        late: null,
        absent: null,
      };
    }),
  );

  return ok({
    student: {
      id: student.id,
      fullName: student.fullName,
      firstName: student.firstName,
      sex: student.sex,
      photo: student.photo,
      status: student.status,
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      address: student.address,
      email: student.user?.email ?? null,
      avatarColor: student.user?.avatarColor ?? null,
    },
    access,
    current: currentEnrollment
      ? {
          sectionId: currentEnrollment.sectionId,
          sectionLabel: `Grade ${currentEnrollment.section.grade.level}${currentEnrollment.section.name}`,
          rollNumber: currentEnrollment.rollNumber,
          room: currentEnrollment.section.room,
          stream: currentEnrollment.section.grade.stream,
          classTeacher: currentEnrollment.section.classTeacher
            ? `${currentEnrollment.section.classTeacher.title} ${currentEnrollment.section.classTeacher.fullName}`
            : null,
          yearId: currentEnrollment.academicYearId,
        }
      : null,
    years,
    achievements: student.achievements.map((a) => ({ id: a.id, title: a.title, description: a.description, tier: a.tier, icon: a.icon, date: a.date })),
    guardians: student.guardianLinks.map((g) => ({ relation: g.relation, name: g.guardianUser.displayName, email: g.guardianUser.email })),
    conductRules: rules.tiers.map((t) => ({ key: t.key, label: t.label, weight: t.weight })),
  });
});
