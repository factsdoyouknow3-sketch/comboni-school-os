import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";
import { titled, resolveYearId, studentYearPerformance, studentYearAttendance } from "@/lib/dm";
import { getConductRules, conductScore, conductBand, tierFor } from "@/lib/conduct";
import { getGradingRules, bandFor } from "@/lib/grading";
import { openCode } from "@/lib/code-crypto";

/** Safely parse a JSON array of strings from a director-maintained column. */
function parseList(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

type Ctx = { params: Promise<{ id: string }> };

/**
 * DM STUDENT PROFILE — the complete, year-scoped dossier.
 * GET   ?yearId=  → personal, academics (this year + history),
 *        conduct, attendance, report card (with conduct as its
 *        own category), media/documents, audit trail.
 * PATCH → edit personal fields (name, sex, dob, phone, guardian,
 *        emergency contact, address, status, student code).
 */
export const GET = route<Ctx>(async (req: Request, ctx: Ctx) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));

  const student = await db.student.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, avatarColor: true, accessCode: true } },
      enrollments: {
        include: { academicYear: { select: { id: true, name: true } }, section: { include: { grade: true, classTeacher: { select: { id: true, fullName: true, title: true } } } } },
        orderBy: { academicYear: { startDate: "desc" } },
      },
      documents: true,
      guardianLinks: { include: { guardianUser: { select: { displayName: true, email: true } } } },
      achievements: { orderBy: { date: "desc" } },
    },
  });
  if (!student) throw new ApiError(404, "Student not found");

  const enrollment = student.enrollments.find((e) => e.academicYearId === yearId);
  if (!enrollment) throw new ApiError(409, `No enrollment in ${yearId}`);

  const [perf, att, conductRecords, conductRules, gradingRules] = await Promise.all([
    studentYearPerformance(id, yearId),
    studentYearAttendance(id, yearId),
    db.conductRecord.findMany({
      where: { studentId: id, academicYearId: yearId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: { recordedBy: { select: { displayName: true } } },
    }),
    getConductRules(),
    getGradingRules(),
  ]);

  /* previous year performance for comparison */
  const prevEnrollment = student.enrollments.find((e) => e.academicYearId !== yearId && e.archivedJson == null);
  let previous: { yearId: string; overall: number | null; subjectCount: number } | null = null;
  if (prevEnrollment) {
    const prevPerf = await studentYearPerformance(id, prevEnrollment.academicYearId);
    previous = {
      yearId: prevEnrollment.academicYearId,
      overall: prevPerf.overall,
      subjectCount: prevPerf.subjects.filter((s) => s.results.length > 0).length,
    };
  }

  /* conduct score from the same engine the report card reads */
  const activeRecords = conductRecords.filter((r) => r.status === "ACTIVE");
  const score = conductScore(activeRecords, conductRules);
  const band = conductBand(score, conductRules.startingScore);

  /* per-year subject history for the Academics tab */
  const historyYears = await Promise.all(
    student.enrollments
      .filter((e) => e.academicYearId !== yearId)
      .map(async (e) => {
        const p = await studentYearPerformance(id, e.academicYearId);
        return {
          yearId: e.academicYearId,
          sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
          overall: p.overall,
          subjects: p.subjects.map((s) => ({ name: s.subjectName, avg: s.avg })),
        };
      }),
  );

  return ok({
    student: {
      id: student.id,
      fullName: student.fullName,
      sex: student.sex,
      dob: student.dob,
      phone: student.phone,
      emergencyContact: student.emergencyContact,
      status: student.status,
      userId: student.user?.id ?? null,
      email: student.user?.email ?? null,
      avatarColor: student.user?.avatarColor ?? null,
      /* sealed at rest — revealed for this director-gated dossier */
      accessCode: openCode(student.user?.accessCode ?? null),
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      address: student.address,
      emails: parseList(student.emailsJson),
      phones: parseList(student.phonesJson),
      createdAt: student.createdAt,
      guardians: student.guardianLinks.map((g) => ({ name: g.guardianUser.displayName, email: g.guardianUser.email, relation: g.relation })),
    },
    enrollment: {
      yearId,
      sectionId: enrollment.sectionId,
      sectionLabel: `Grade ${enrollment.section.grade.level}${enrollment.section.name}`,
      gradeLevel: enrollment.section.grade.level,
      stream: enrollment.section.grade.stream,
      rollNumber: enrollment.rollNumber,
      room: enrollment.section.room,
      classTeacher: enrollment.section.classTeacher ? titled(enrollment.section.classTeacher.title, enrollment.section.classTeacher.fullName) : null,
    },
    academics: {
      overall: perf.overall,
      band: perf.overall != null ? bandFor(perf.overall, gradingRules) : null,
      resultCount: perf.resultCount,
      subjects: perf.subjects,
      previous,
      history: historyYears,
    },
    attendance: att,
    conduct: {
      score,
      band,
      active: activeRecords.length,
      voided: conductRecords.length - activeRecords.length,
      records: activeRecords.map((r) => ({
        id: r.id,
        date: r.date.toISOString(),
        severity: r.severity,
        severityLabel: tierFor(conductRules, r.severity)?.label ?? r.severity,
        weight: tierFor(conductRules, r.severity)?.weight ?? 0,
        reason: r.reason,
        recordedBy: r.recordedBy?.displayName ?? "Director",
        createdAt: r.createdAt,
      })),
      voidedRecords: conductRecords.filter((r) => r.status !== "ACTIVE").map((r) => ({
        id: r.id, date: r.date.toISOString(), severity: r.severity, reason: r.reason, voidReason: r.voidReason, status: r.status,
      })),
    },
    media: {
      documents: student.documents,
      achievements: student.achievements,
    },
    years: student.enrollments.map((e) => ({
      yearId: e.academicYearId,
      name: e.academicYear.name,
      sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
      rollNumber: e.rollNumber,
      isCurrent: e.isCurrent,
    })),
  });
});

/* ---------- edit personal fields ---------- */
export const PATCH = route<Ctx>(async (req: Request, ctx: Ctx) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const { id } = await ctx.params;
  const body = await readJson<{
    fullName?: string; sex?: "M" | "F"; dob?: string | null; phone?: string | null;
    emergencyContact?: string | null; guardianName?: string | null; guardianPhone?: string | null;
    address?: string | null; status?: string; email?: string | null;
    emails?: string[]; phones?: string[];
  }>(req);

  const before = await db.student.findUnique({ where: { id }, include: { user: { select: { id: true, email: true } } } });
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (!before) throw new ApiError(404, "Student not found");

  const data: Record<string, unknown> = {};
  if (body.fullName?.trim()) data.fullName = body.fullName.trim().replace(/\s+/g, " ");
  if (body.sex) data.sex = body.sex.toUpperCase().startsWith("F") ? "F" : "M";
  if (body.dob !== undefined) data.dob = body.dob ? new Date(`${body.dob}T00:00:00.000Z`) : null;
  if (body.phone !== undefined) data.phone = body.phone || null;
  if (body.emergencyContact !== undefined) data.emergencyContact = body.emergencyContact || null;
  if (body.guardianName !== undefined) data.guardianName = body.guardianName || null;
  if (body.guardianPhone !== undefined) data.guardianPhone = body.guardianPhone || null;
  if (body.address !== undefined) data.address = body.address || null;
  if (body.status) {
    const valid = ["ACTIVE", "SUSPENDED", "ARCHIVED", "TRANSFERRED", "GRADUATED", "INACTIVE"];
    if (!valid.includes(body.status)) throw new ApiError(400, "Invalid status");
    data.status = body.status;
  }
  if (!Object.keys(data).length && body.email === undefined && body.emails === undefined && body.phones === undefined) throw new ApiError(400, "No fields to update");

  /* director-maintained extra contact lists (emails / phones) */
  const cleanList = (list: string[] | undefined, max = 6): string | null | undefined =>
    list === undefined ? undefined : JSON.stringify(list.map((x) => String(x).trim()).filter(Boolean).slice(0, max));
  const emailsJson = cleanList(body.emails);
  const phonesJson = cleanList(body.phones);
  if (emailsJson !== undefined) data.emailsJson = emailsJson;
  if (phonesJson !== undefined) data.phonesJson = phonesJson;

  /* ONE transaction: student row + linked user account stay in sync
     (displayName drives name+code login) */
  await db.$transaction(async (tx) => {
    await tx.student.update({ where: { id }, data });

    /* keep the linked user account in sync (display name + email) */
    if (before.userId) {
      const uData: Record<string, unknown> = {};
      if (data.fullName) uData.displayName = data.fullName;
      if (body.email !== undefined && body.email && before.user && body.email !== before.user.email) uData.email = body.email.trim().toLowerCase();
      if (Object.keys(uData).length) await tx.user.update({ where: { id: before.userId }, data: uData });
    }
  });

  const changes = Object.keys(body).filter((k) => k !== "email");
  await audit(user.id, "STUDENT_EDIT", "Student", id, `Updated ${changes.join(", ") || "email"} for ${before.fullName}`);
  return ok({ done: true });
});
