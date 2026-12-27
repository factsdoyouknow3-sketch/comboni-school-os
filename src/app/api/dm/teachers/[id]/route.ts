import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";
import { resolveYearId, avgOf } from "@/lib/dm";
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
 * DM TEACHER PROFILE — the faculty dossier, year-scoped.
 * GET   ?yearId= → personal info, every subject/grade/section
 *   assignment, homeroom, roster performance of taught students
 *   (subject averages per class), attendance & conduct trends of
 *   homeroom students, permissions.
 * PATCH → edit personal fields + homeroom responsibility (syncs
 *   the Section row; prevents stealing another teacher's room).
 */
export const GET = route<Ctx>(async (req: Request, ctx: Ctx) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));

  const teacher = await db.teacher.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, avatarColor: true, accessCode: true, createdAt: true } },
      classTeacherOf: { include: { grade: true } },
      assignments: {
        where: { academicYearId: yearId },
        include: {
          subject: true,
          section: { include: { grade: true } },
          assessments: { where: { status: "PUBLISHED" }, select: { id: true, maxScore: true, results: { select: { score: true, studentId: true } } } },
        },
        orderBy: [{ subject: { name: "asc" } }, { section: { name: "asc" } }],
      },
    },
  });
  if (!teacher) throw new ApiError(404, "Teacher not found");

  /* every taught year for the career strip */
  const allAssignments = await db.subjectAssignment.findMany({
    where: { teacherId: id },
    select: { academicYearId: true, subjectId: true, subject: { select: { name: true } }, section: { select: { name: true, grade: { select: { level: true } } } } },
  });
  const byYear = new Map<string, { count: number; subjects: Set<string>; sections: Set<string> }>();
  for (const a of allAssignments) {
    const e = byYear.get(a.academicYearId) ?? { count: 0, subjects: new Set<string>(), sections: new Set<string>() };
    e.count++;
    e.subjects.add(a.subject.name);
    e.sections.add(`G${a.section.grade.level}${a.section.name}`);
    byYear.set(a.academicYearId, e);
  }

  /* per-assignment performance (published results of that class) */
  const portfolio = await Promise.all(
    teacher.assignments.map(async (a) => {
      const flat = a.assessments.flatMap((x) => x.results.map((r) => ({ pct: (r.score / Math.max(x.maxScore, 1)) * 100 })));
      return {
        assignmentId: a.id,
        subject: { id: a.subject.id, name: a.subject.name, code: a.subject.code, color: a.subject.color, icon: a.subject.icon },
        section: {
          id: a.sectionId,
          label: `Grade ${a.section.grade.level}${a.section.name}`,
          gradeLevel: a.section.grade.level,
          stream: a.section.grade.stream,
        },
        avg: avgOf(flat),
        assessed: a.assessments.length,
        graded: a.assessments.reduce((s, x) => s + x.results.length, 0),
      };
    }),
  );

  /* homeroom aggregation: roster with per-student performance + attendance + conduct */
  const homeroomSection = teacher.classTeacherOf[0] ?? null;
  let homeroom: {
    sectionId: string;
    label: string;
    students: { id: string; name: string; avatarColor: string | null; avg: number | null; late: number; absent: number; conduct: number }[];
    avg: number | null;
    lateTotal: number;
    absentTotal: number;
    conductTotal: number;
  } | null = null;
  if (homeroomSection) {
    const enrolled = await db.studentEnrollment.findMany({
      where: { sectionId: homeroomSection.id, academicYearId: yearId, isCurrent: true },
      include: { student: { select: { id: true, fullName: true, status: true, user: { select: { avatarColor: true } } } } },
      orderBy: { rollNumber: "asc" },
    });
    const ids = enrolled.map((e) => e.student.id);
    const [results, attendance, conduct] = await Promise.all([
      db.result.findMany({
        where: { studentId: { in: ids }, assessment: { status: "PUBLISHED", subjectAssignment: { academicYearId: yearId } } },
        select: { studentId: true, score: true, assessment: { select: { maxScore: true } } },
      }),
      db.dailyAttendance.findMany({ where: { studentId: { in: ids }, academicYearId: yearId }, select: { studentId: true, status: true } }),
      db.conductRecord.findMany({ where: { studentId: { in: ids }, academicYearId: yearId, status: "ACTIVE" }, select: { studentId: true } }),
    ]);
    const perStudent = new Map<string, { pct: number[]; late: number; absent: number; conduct: number }>();
    for (const sid of ids) perStudent.set(sid, { pct: [], late: 0, absent: 0, conduct: 0 });
    for (const r of results) perStudent.get(r.studentId)?.pct.push((r.score / Math.max(r.assessment.maxScore, 1)) * 100);
    for (const a of attendance) {
      const s = perStudent.get(a.studentId);
      if (!s) continue;
      if (a.status === "LATE") s.late++;
      else if (a.status === "ABSENT") s.absent++;
    }
    for (const c of conduct) perStudent.get(c.studentId)?.conduct !== undefined && perStudent.get(c.studentId)!.conduct++;
    const students = enrolled
      .filter((e) => e.student.status === "ACTIVE")
      .map((e) => {
        const s = perStudent.get(e.student.id)!;
        return {
          id: e.student.id,
          name: e.student.fullName,
          avatarColor: e.student.user?.avatarColor ?? null,
          avg: s.pct.length ? Math.round((s.pct.reduce((x, y) => x + y, 0) / s.pct.length) * 10) / 10 : null,
          late: s.late,
          absent: s.absent,
          conduct: s.conduct,
        };
      });
    homeroom = {
      sectionId: homeroomSection.id,
      label: `Grade ${homeroomSection.grade.level}${homeroomSection.name}`,
      students,
      avg: students.length && students.some((s) => s.avg != null)
        ? Math.round((students.filter((s) => s.avg != null).reduce((x, s) => x + (s.avg ?? 0), 0) / students.filter((s) => s.avg != null).length) * 10) / 10
        : null,
      lateTotal: students.reduce((s, x) => s + x.late, 0),
      absentTotal: students.reduce((s, x) => s + x.absent, 0),
      conductTotal: students.reduce((s, x) => s + x.conduct, 0),
    };
  }

  return ok({
    teacher: {
      id: teacher.id,
      fullName: teacher.fullName,
      title: teacher.title,
      subjectTaught: teacher.subjectTaught,
      email: teacher.email,
      accountEmail: teacher.user?.email ?? null,
      phone: teacher.phone,
      avatarColor: teacher.user?.avatarColor ?? null,
      /* sealed at rest — revealed for this director-gated dossier */
      accessCode: openCode(teacher.user?.accessCode ?? null),
      userId: teacher.user?.id ?? null,
      canPostNews: teacher.canPostNews,
      canPostGallery: teacher.canPostGallery,
      education: teacher.education ?? null,
      address: teacher.address ?? null,
      emails: parseList(teacher.emailsJson),
      phones: parseList(teacher.phonesJson),
      createdAt: teacher.createdAt,
    },
    yearId,
    homeroom,
    portfolio,
    career: [...byYear.entries()].map(([yid, v]) => ({
      yearId: yid,
      assignments: v.count,
      subjects: [...v.subjects],
      sections: [...v.sections],
    })).sort((a, b) => b.yearId.localeCompare(a.yearId)),
    allSections: (await db.section.findMany({ include: { grade: true }, orderBy: [{ grade: { level: "asc" } }, { name: "asc" }] }))
      .map((s) => ({ id: s.id, label: `Grade ${s.grade.level}${s.name}`, gradeId: s.gradeId })),
    allSubjects: await db.subject.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, code: true, color: true } }),
  });
});

/* ---------- edit teacher + homeroom ---------- */
export const PATCH = route<Ctx>(async (req: Request, ctx: Ctx) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const { id } = await ctx.params;
  const body = await readJson<{
    fullName?: string; title?: string; subjectTaught?: string; phone?: string | null;
    email?: string | null; canPostNews?: boolean; canPostGallery?: boolean;
    homeroomSectionId?: string | null;
    education?: string | null; address?: string | null;
    emails?: string[]; phones?: string[];
  }>(req);

  const teacher = await db.teacher.findUnique({ where: { id }, include: { user: true } });
  if (!teacher) throw new ApiError(404, "Teacher not found");

  const data: Record<string, unknown> = {};
  if (body.fullName?.trim()) data.fullName = body.fullName.trim().replace(/\s+/g, " ");
  if (body.title?.trim()) data.title = body.title.trim();
  if (body.subjectTaught?.trim()) data.subjectTaught = body.subjectTaught.trim();
  if (body.phone !== undefined) data.phone = body.phone || null;
  if (body.email !== undefined) data.email = body.email || null;
  if (body.canPostNews !== undefined) data.canPostNews = body.canPostNews;
  if (body.canPostGallery !== undefined) data.canPostGallery = body.canPostGallery;
  if (body.education !== undefined) data.education = body.education?.trim() || null;
  if (body.address !== undefined) data.address = body.address?.trim() || null;
  /* director-maintained extra contact lists */
  const cleanList = (list: string[] | undefined, max = 6): string | null | undefined =>
    list === undefined ? undefined : JSON.stringify(list.map((x) => String(x).trim()).filter(Boolean).slice(0, max));
  const emailsJson = cleanList(body.emails);
  const phonesJson = cleanList(body.phones);
  if (emailsJson !== undefined) data.emailsJson = emailsJson;
  if (phonesJson !== undefined) data.phonesJson = phonesJson;

  if (Object.keys(data).length) {
    /* ONE transaction: teacher row + linked user displayName stay in
       sync (displayName drives name+code login). The email change
       stays outside — a duplicate email must not roll the rename back. */
    await db.$transaction(async (tx) => {
      await tx.teacher.update({ where: { id }, data });
      if (data.fullName && teacher.userId) await tx.user.update({ where: { id: teacher.userId }, data: { displayName: String(data.fullName) } });
    });
    let emailWarning: string | undefined;
    if (body.email && teacher.userId) {
      /* duplicate email must not roll back the rename (already committed
         above) — but the failure is reported, never swallowed */
      try {
        await db.user.update({ where: { id: teacher.userId }, data: { email: body.email.trim().toLowerCase() } });
      } catch {
        emailWarning = `Sign-in email could not be changed to ${body.email} (already in use) — other edits were saved.`;
      }
    }
    if (emailWarning) return ok({ done: true, emailWarning });
  }

  /* homeroom change — sync the Section row atomically */
  if (body.homeroomSectionId !== undefined) {
    const target = body.homeroomSectionId;
    if (target === null) {
      /* release current homeroom */
      const current = await db.section.findFirst({ where: { classTeacherId: id } });
      if (current) await db.section.update({ where: { id: current.id }, data: { classTeacherId: null } });
      await audit(user.id, "HOMEROOM_RELEASE", "Teacher", id, `${teacher.fullName} released homeroom ${current?.id ?? ""}`);
    } else {
      const section = await db.section.findUnique({ where: { id: target }, include: { grade: true } });
      if (!section) throw new ApiError(404, "Section not found");
      if (section.classTeacherId && section.classTeacherId !== id) {
        const rival = await db.teacher.findUnique({ where: { id: section.classTeacherId } });
        throw new ApiError(409, `Grade ${section.grade.level}${section.name} is already ${rival?.fullName ?? "another teacher"}'s homeroom`);
      }
      /* clear any previous homeroom of this teacher, then claim */
      await db.section.updateMany({ where: { classTeacherId: id }, data: { classTeacherId: null } });
      await db.section.update({ where: { id: target }, data: { classTeacherId: id } });
      await audit(user.id, "HOMEROOM_ASSIGN", "Teacher", id, `${teacher.fullName} → homeroom of Grade ${section.grade.level}${section.name}`);
    }
  }

  await audit(user.id, "TEACHER_EDIT", "Teacher", id, `Updated ${Object.keys(body).join(", ")} for ${teacher.fullName}`);
  return ok({ done: true });
});
