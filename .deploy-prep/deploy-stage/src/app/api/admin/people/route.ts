import { randomBytes, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";
import { hashPassword } from "@/lib/auth";

/**
 * PEOPLE & ROSTER STUDIO — the Director's single roster surface.
 * GET    → students, teachers and section registry (with rooms + rolls)
 * POST   → { kind: "students", students: [...] } batch enroll (auto IDs,
 *          emails, access codes, temp passwords — duplicates skipped)
 *          { kind: "teacher", ... } register a teacher
 *          { kind: "bulk-move", studentIds, toSectionId } reassign rolls
 * PATCH  → inline field edits + archive/restore
 * Every mutation is audited; room/roll/section changes are the same
 * rows the Student report card and Teacher rosters read.
 */

const AVATAR_COLORS = ["#28593F", "#96662A", "#4E5D78", "#A85B38", "#6B4A72", "#47805C", "#8A3B4A", "#2B6E6B", "#5E6B35", "#5C4033"];

function tempPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let pw = "css-";
  for (let i = 0; i < 6; i++) pw += alphabet[randomInt(alphabet.length)];
  return pw;
}

function makeCode(): string {
  return randomBytes(6).toString("base64url").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8).padEnd(8, "X");
}

function normalizeName(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9\u1200-\u137f]+/g, " ").trim().replace(/\s+/g, " ");
}

function slugEmail(fullName: string): string {
  const parts = fullName.trim().toLowerCase().split(/\s+/);
  const first = (parts[0] ?? "student").replace(/[^a-z0-9]/g, "") || "student";
  const last = parts.length > 1 ? (parts[parts.length - 1].replace(/[^a-z0-9]/g, "") || first) : first;
  return `${first}.${last}`;
}

function nextStudentId(existingIds: string[], yearId: string): string {
  const prefix = yearId.split("/")[0];
  let maxSeq = 0;
  for (const id of existingIds) {
    const m = /^ST-(\d{4})-(\d+)$/.exec(id);
    if (m) maxSeq = Math.max(maxSeq, Number(m[2]));
  }
  return `ST-${prefix}-${String(maxSeq + 1).padStart(4, "0")}`;
}

async function uniqueAccessCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = makeCode();
    const clash = await db.user.findFirst({ where: { accessCode: code }, select: { id: true } });
    if (!clash) return code;
  }
  return `C${Date.now().toString(36).toUpperCase().slice(-7)}`;
}

async function resolveSection(gradeLevel: number, sectionName: string) {
  const grades = await db.grade.findMany();
  const grade = grades.find((g) => g.level === gradeLevel);
  if (!grade) throw new ApiError(400, `No grade for level ${gradeLevel}`);
  let name = sectionName.trim().toUpperCase().replace(/\s+/g, "");
  // accept "A", "11A", "GRADE 11A", "Grade 11 A"…
  if (name.startsWith("GRADE")) name = name.slice(5);
  if (name.startsWith(grade.id)) name = name.slice(grade.id.length);
  if (!name) throw new ApiError(400, "Section is required");
  const section = await db.section.findFirst({ where: { gradeId: grade.id, name } });
  if (!section) throw new ApiError(404, `No section ${grade.name}${name}`);
  return { grade, section };
}

export const GET = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();

  const yearId = await currentYearId();
  const [students, teachers, sections] = await Promise.all([
    db.student.findMany({
      where: q ? { OR: [{ fullName: { contains: q } }, { id: { contains: q.toUpperCase() } }] } : {},
      include: {
        user: { select: { avatarColor: true, accessCode: true } },
        enrollments: { where: { isCurrent: true }, include: { section: { include: { grade: true } } } },
      },
      orderBy: { id: "asc" },
    }),
    db.teacher.findMany({
      where: q ? { OR: [{ fullName: { contains: q } }, { subjectTaught: { contains: q } }] } : {},
      include: {
        user: { select: { avatarColor: true, accessCode: true } },
        assignments: { where: { academicYearId: yearId }, select: { id: true, sectionId: true } },
        classTeacherOf: { select: { id: true } },
      },
      orderBy: { fullName: "asc" },
    }),
    db.section.findMany({
      include: { grade: true, classTeacher: { select: { fullName: true, title: true } }, _count: { select: { enrollments: { where: { isCurrent: true } } } } },
      orderBy: { id: "asc" },
    }),
  ]);

  return ok({
    yearId,
    students: students.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      sex: s.sex,
      status: s.status,
      avatarColor: s.user?.avatarColor ?? null,
      hasCode: !!s.user?.accessCode,
      sectionId: s.enrollments[0]?.sectionId ?? null,
      sectionLabel: s.enrollments[0] ? `Grade ${s.enrollments[0].section.grade.level}${s.enrollments[0].section.name}` : "—",
      gradeLevel: s.enrollments[0]?.section.grade.level ?? null,
      room: s.enrollments[0]?.section.room ?? null,
      rollNumber: s.enrollments[0]?.rollNumber ?? null,
      guardianPhone: s.guardianPhone ?? null,
    })),
    teachers: teachers.map((t) => ({
      id: t.id,
      fullName: t.fullName,
      title: t.title,
      subjectTaught: t.subjectTaught,
      avatarColor: t.user?.avatarColor ?? null,
      hasCode: !!t.user?.accessCode,
      classes: t.assignments.length,
      homeroom: t.classTeacherOf[0]?.id ?? null,
      phone: t.phone,
      canPostNews: t.canPostNews,
      canPostGallery: t.canPostGallery,
    })),
    sections: sections.map((s) => ({
      id: s.id,
      label: `Grade ${s.grade.level}${s.name}`,
      gradeLevel: s.grade.level,
      stream: s.grade.stream,
      room: s.room,
      classTeacher: s.classTeacher ? `${s.classTeacher.title} ${s.classTeacher.fullName}` : null,
      students: s._count.enrollments,
    })),
    counts: { students: students.length, teachers: teachers.length, sections: sections.length },
  });
});

/* ---------- quick add (single or multi-row paste) ---------- */
type StudentInput = { fullName: string; sex: string; gradeLevel: number; section: string; rollNumber?: number; guardianName?: string; guardianPhone?: string; address?: string };

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<
    | { kind: "students"; students: StudentInput[] }
    | { kind: "teacher"; fullName: string; subjectTaught: string; title?: string; email?: string; phone?: string }
    | { kind: "bulk-move"; studentIds: string[]; toSectionId: string }
    | { kind: "reorder"; sectionId: string; orderedIds: string[] }
  >(req);

  if (body.kind === "students") {
    const list = Array.isArray(body.students) ? body.students.slice(0, 100) : [];
    if (!list.length) throw new ApiError(400, "students array is required");
    const yearId = await currentYearId();
    const existingStudents = await db.student.findMany({ select: { id: true, fullName: true } });
    const existingIds = new Set(existingStudents.map((s) => s.id));
    const existingEmails = new Set((await db.user.findMany({ select: { email: true } })).map((u) => u.email.toLowerCase()));

    const rollMax = new Map<string, number>();
    for (const st of list) {
      const sec = await resolveSection(st.gradeLevel, st.section).catch(() => null);
      if (sec && !rollMax.has(sec.section.id)) {
        const last = await db.studentEnrollment.findFirst({ where: { isCurrent: true, sectionId: sec.section.id }, orderBy: { rollNumber: "desc" }, select: { rollNumber: true } });
        rollMax.set(sec.section.id, last?.rollNumber ?? 0);
      }
    }

    const created: unknown[] = [];
    const skipped: unknown[] = [];

    await db.$transaction(async (tx) => {
      for (const st of list) {
        const name = st.fullName.trim().replace(/\s+/g, " ");
        const norm = normalizeName(name);
        const dup = existingStudents.find((s) => normalizeName(s.fullName) === norm);
        if (dup) {
          skipped.push({ name, reason: `Already enrolled as ${dup.id}` });
          continue;
        }
        if (name.length < 3) {
          skipped.push({ name, reason: "Name too short" });
          continue;
        }
        try {
          const { grade, section } = await resolveSection(st.gradeLevel, st.section);
          const roster = rollMax.get(section.id) ?? 0;
          const roll = st.rollNumber ?? roster + 1;
          rollMax.set(section.id, Math.max(roster, roll));
          const studentId = nextStudentId([...existingIds], yearId);
          existingIds.add(studentId);
          let email = `${slugEmail(name)}@student.csss.edu.et`;
          let n = 2;
          while (existingEmails.has(email)) email = `${slugEmail(name)}${n++}@student.csss.edu.et`;
          existingEmails.add(email);
          const code = await uniqueAccessCode();
          const password = tempPassword();
          const userId = `U-${studentId}`;
          await tx.user.create({
            data: {
              id: userId,
              email,
              passwordHash: hashPassword(password),
              role: "STUDENT",
              displayName: name,
              accessCode: code,
              accessCodeYearId: yearId,
              avatarColor: AVATAR_COLORS[created.length % AVATAR_COLORS.length],
              mustResetPassword: true,
            },
          });
          await tx.student.create({
            data: {
              id: studentId,
              userId,
              fullName: name,
              firstName: name.split(/\s+/)[0],
              sex: st.sex.trim().toUpperCase().startsWith("F") ? "F" : st.sex.trim().toUpperCase().startsWith("M") ? "M" : "M",
              guardianName: st.guardianName ?? null,
              guardianPhone: st.guardianPhone ?? null,
              address: st.address ?? null,
              photoSynthetic: true,
            },
          });
          await tx.studentEnrollment.create({
            data: {
              id: `EN-${studentId}-${yearId}`,
              studentId,
              academicYearId: yearId,
              gradeId: grade.id,
              sectionId: section.id,
              rollNumber: roll,
              isCurrent: true,
            },
          });
          existingStudents.push({ id: studentId, fullName: name });
          created.push({ id: studentId, name, class: `Grade ${grade.level}${section.name}`, roll, email, accessCode: code, tempPassword: password });
        } catch (e) {
          skipped.push({ name, reason: e instanceof Error ? e.message : "invalid row" });
        }
      }
    });

    await audit(user.id, "PEOPLE_STUDENTS_CREATE", "Student", "batch", `Enrolled ${created.length} student(s), skipped ${skipped.length}.`);
    return ok({ created, skipped }, 201);
  }

  if (body.kind === "teacher") {
    const fullName = body.fullName?.trim().replace(/\s+/g, " ") ?? "";
    if (fullName.length < 3) throw new ApiError(400, "Full name is required");
    if (!body.subjectTaught?.trim()) throw new ApiError(400, "Subject is required");
    const existing = await db.teacher.findFirst({ where: { fullName } });
    if (existing) throw new ApiError(409, `${fullName} is already a teacher (${existing.id})`);
    const allTeachers = await db.teacher.findMany({ select: { id: true } });
    let maxSeq = 0;
    for (const t of allTeachers) {
      const m = /^TC-(\d+)$/.exec(t.id);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    const teacherId = `TC-${String(maxSeq + 1).padStart(4, "0")}`;
    const email = body.email?.trim() || `${slugEmail(fullName)}@staff.csss.edu.et`;
    if (await db.user.findUnique({ where: { email } })) throw new ApiError(409, `Email ${email} is already used`);
    const code = await uniqueAccessCode();
    const password = tempPassword();
    const userId = `U-${teacherId}`;
    await db.$transaction(async (tx) => {
      await tx.user.create({
        data: {
          id: userId,
          email,
          passwordHash: hashPassword(password),
          role: "TEACHER",
          displayName: fullName,
          accessCode: code,
          avatarColor: AVATAR_COLORS[maxSeq % AVATAR_COLORS.length],
          mustResetPassword: true,
        },
      });
      await tx.teacher.create({
        data: {
          id: teacherId,
          userId,
          fullName,
          subjectTaught: body.subjectTaught.trim(),
          email,
          phone: body.phone ?? null,
          title: body.title?.trim() || "Mr.",
        },
      });
    });
    await audit(user.id, "PEOPLE_TEACHER_CREATE", "Teacher", teacherId, `Registered ${fullName} (${body.subjectTaught}).`);
    return ok({ created: { id: teacherId, name: fullName, subject: body.subjectTaught, email, accessCode: code, tempPassword: password } }, 201);
  }

  if (body.kind === "bulk-move") {
    const ids = Array.isArray(body.studentIds) ? body.studentIds.slice(0, 200) : [];
    if (!ids.length) throw new ApiError(400, "studentIds is required");
    const toSection = await db.section.findUnique({ where: { id: body.toSectionId }, include: { grade: true } });
    if (!toSection) throw new ApiError(404, "Target section not found");
    const last = await db.studentEnrollment.findFirst({ where: { isCurrent: true, sectionId: toSection.id }, orderBy: { rollNumber: "desc" }, select: { rollNumber: true } });
    let roll = last?.rollNumber ?? 0;
    const moved: string[] = [];
    for (const sid of ids) {
      const enrollment = await db.studentEnrollment.findFirst({ where: { studentId: sid, isCurrent: true } });
      if (!enrollment || enrollment.sectionId === toSection.id) continue;
      roll += 1;
      await db.studentEnrollment.update({
        where: { id: enrollment.id },
        data: { sectionId: toSection.id, gradeId: toSection.gradeId, rollNumber: roll },
      });
      moved.push(sid);
    }
    await audit(user.id, "PEOPLE_BULK_MOVE", "Section", toSection.id, `Moved ${moved.length} student(s) to Grade ${toSection.grade.level}${toSection.name}.`);
    return ok({ moved: moved.length, toSectionId: toSection.id });
  }

  if (body.kind === "reorder") {
    // Easy Rearrange: persist a new roll order for one section in one
    // atomic write. orderedIds is the full desired order (1..n).
    const ids = Array.isArray(body.orderedIds) ? body.orderedIds.slice(0, 300) : [];
    if (!ids.length) throw new ApiError(400, "orderedIds is required");
    const section = await db.section.findUnique({ where: { id: body.sectionId }, include: { grade: true } });
    if (!section) throw new ApiError(404, "Section not found");
    let changed = 0;
    await db.$transaction(async (tx) => {
      for (let i = 0; i < ids.length; i++) {
        const enrollment = await tx.studentEnrollment.findFirst({ where: { studentId: ids[i], isCurrent: true } });
        if (!enrollment || enrollment.sectionId !== section.id || enrollment.rollNumber === i + 1) continue;
        await tx.studentEnrollment.update({ where: { id: enrollment.id }, data: { rollNumber: i + 1 } });
        changed += 1;
      }
    });
    await audit(user.id, "ROLL_REORDER", "Section", section.id, `Reordered roster of Grade ${section.grade.level}${section.name} — ${changed} roll(s) changed.`);
    return ok({ changed, sectionId: section.id });
  }

  throw new ApiError(400, "kind must be students | teacher | bulk-move | reorder");
});

/* ---------- inline edits + archive/restore ---------- */
export const PATCH = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<
    { kind: "student"; id: string; fullName?: string; sex?: string; guardianName?: string | null; guardianPhone?: string | null; address?: string | null; status?: "ACTIVE" | "SUSPENDED" | "ARCHIVED" | "TRANSFERRED" | "GRADUATED" | "INACTIVE" }
      | { kind: "teacher"; id: string; fullName?: string; subjectTaught?: string; title?: string; phone?: string | null; canPostNews?: boolean; canPostGallery?: boolean }
  >(req);

  if (body.kind === "student") {
    const student = await db.student.findUnique({ where: { id: body.id }, include: { user: true } });
    if (!student) throw new ApiError(404, "Student not found");
    const data: Record<string, unknown> = {};
    if (body.fullName?.trim()) data.fullName = body.fullName.trim().replace(/\s+/g, " ");
    if (body.sex) data.sex = body.sex.toUpperCase().startsWith("F") ? "F" : "M";
    if (body.guardianName !== undefined) data.guardianName = body.guardianName || null;
    if (body.guardianPhone !== undefined) data.guardianPhone = body.guardianPhone || null;
    if (body.address !== undefined) data.address = body.address || null;
    if (body.status) data.status = body.status;
    if (!Object.keys(data).length) throw new ApiError(400, "No fields to update");
    await db.student.update({ where: { id: student.id }, data });
    if (data.fullName && student.userId) await db.user.update({ where: { id: student.userId }, data: { displayName: String(data.fullName) } });
    await audit(user.id, "PEOPLE_STUDENT_EDIT", "Student", student.id, `Updated ${Object.keys(data).join(", ")} for ${student.fullName}.`);
    return ok({ done: true });
  }

  if (body.kind === "teacher") {
    const teacher = await db.teacher.findUnique({ where: { id: body.id }, include: { user: true } });
    if (!teacher) throw new ApiError(404, "Teacher not found");
    const data: Record<string, unknown> = {};
    if (body.fullName?.trim()) data.fullName = body.fullName.trim().replace(/\s+/g, " ");
    if (body.subjectTaught?.trim()) data.subjectTaught = body.subjectTaught.trim();
    if (body.title?.trim()) data.title = body.title.trim();
    if (body.phone !== undefined) data.phone = body.phone || null;
    if (body.canPostNews !== undefined) data.canPostNews = body.canPostNews;
    if (body.canPostGallery !== undefined) data.canPostGallery = body.canPostGallery;
    if (!Object.keys(data).length) throw new ApiError(400, "No fields to update");
    await db.teacher.update({ where: { id: teacher.id }, data });
    if (data.fullName && teacher.userId) await db.user.update({ where: { id: teacher.userId }, data: { displayName: String(data.fullName) } });
    await audit(user.id, "PEOPLE_TEACHER_EDIT", "Teacher", teacher.id, `Updated ${Object.keys(data).join(", ")} for ${teacher.fullName}.`);
    return ok({ done: true });
  }

  throw new ApiError(400, "kind must be student or teacher");
});
