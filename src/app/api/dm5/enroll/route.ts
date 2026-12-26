import { randomBytes, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { requireRole, readJson, ApiError, ok, route } from "@/lib/api";
import { resolveYearId } from "@/lib/dm";
import { audit } from "@/lib/compute";
import { hashPassword } from "@/lib/auth";

/**
 * DM5 ENROLL — the Director's "Add Student" on a section roster.
 * POST { sectionId, yearId?, fullName, sex, guardianPhone? }
 * Creates User (with a live access code) + Student + Enrollment in
 * one transaction — the same anatomy as the admissions office,
 * opened to the Director for any section of any grade.
 */
const AVATAR_COLORS = ["#28593F", "#96662A", "#4E5D78", "#A85B38", "#6B4A72", "#47805C", "#8A3B4A", "#2B6E6B", "#5E6B35", "#5C4033"];

function slugEmail(fullName: string): string {
  const parts = fullName.trim().toLowerCase().split(/\s+/);
  const first = parts[0] ?? "student";
  const last = parts.length > 1 ? parts[parts.length - 1] : first;
  return `${first}.${last}`;
}

function tempPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let pw = "css-";
  for (let i = 0; i < 6; i++) pw += alphabet[randomInt(alphabet.length)];
  return pw;
}

function makeCode(): string {
  const raw = randomBytes(8).toString("base64url").replace(/[-_]/g, "").toUpperCase();
  return raw.slice(0, 8);
}

async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = makeCode();
    const clash = await db.user.findFirst({ where: { accessCode: code }, select: { id: true } });
    if (!clash) return code;
  }
  return `C${Date.now().toString(36).toUpperCase().slice(-7)}`;
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const POST = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{ sectionId: string; yearId?: string; fullName: string; sex: "M" | "F"; guardianPhone?: string }>(req);

  const fullName = (body.fullName ?? "").trim().replace(/\s+/g, " ");
  if (fullName.length < 3 || fullName.length > 80) throw new ApiError(400, "Full name must be 3–80 characters");
  if (!/^[A-Za-z][A-Za-z .'-]*$/.test(fullName)) throw new ApiError(400, "Only letters, spaces, apostrophes and hyphens are allowed");
  if (!["M", "F"].includes(body.sex)) throw new ApiError(400, "Sex must be M or F");
  if (!body.sectionId) throw new ApiError(400, "sectionId is required");

  const yearId = await resolveYearId(body.yearId ?? null);
  const section = await db.section.findUnique({ where: { id: body.sectionId }, include: { grade: true } });
  if (!section) throw new ApiError(404, "Section not found");

  /* next student id: ST-YYYY-NNNN */
  const prefix = yearId.split("/")[0];
  const allStudents = await db.student.findMany({ select: { id: true } });
  let maxSeq = 0;
  for (const s of allStudents) {
    const m = /^ST-(\d{4})-(\d+)$/.exec(s.id);
    if (m) maxSeq = Math.max(maxSeq, Number(m[2]));
  }
  let id = `ST-${prefix}-${String(maxSeq + 1).padStart(4, "0")}`;
  const existingIds = new Set(allStudents.map((s) => s.id));
  while (existingIds.has(id)) {
    maxSeq += 1;
    id = `ST-${prefix}-${String(maxSeq).padStart(4, "0")}`;
  }

  /* unique synthetic email */
  const allEmails = new Set((await db.user.findMany({ select: { email: true } })).map((u) => u.email.toLowerCase()));
  const base = slugEmail(fullName);
  let email = `${base}@student.csss.edu.et`;
  let n = 2;
  while (allEmails.has(email)) {
    email = `${base}${n}@student.csss.edu.et`;
    n += 1;
  }

  /* next roll in the target section */
  const last = await db.studentEnrollment.findFirst({
    where: { sectionId: section.id, academicYearId: yearId },
    orderBy: { rollNumber: "desc" },
    select: { rollNumber: true },
  });
  const rollNumber = (last?.rollNumber ?? 0) + 1;

  const pw = tempPassword();
  const code = await uniqueCode();
  const userId = `U-${id}`;
  const currentYear = await db.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true } });

  await db.$transaction([
    db.user.create({
      data: {
        id: userId,
        email,
        passwordHash: hashPassword(pw),
        role: "STUDENT",
        displayName: fullName,
        avatarColor: AVATAR_COLORS[hashStr(id) % AVATAR_COLORS.length],
        accessCode: code,
        accessCodeYearId: null, // permanent — student codes survive the year
        mustResetPassword: true,
      },
    }),
    db.student.create({
      data: {
        id,
        userId,
        fullName,
        firstName: fullName.split(" ")[0],
        sex: body.sex,
        photoSynthetic: true,
        guardianPhone: body.guardianPhone?.trim() || null,
      },
    }),
    db.studentEnrollment.create({
      data: {
        id: `EN-${id}-${yearId.replace("/", "-")}`,
        studentId: id,
        academicYearId: yearId,
        gradeId: section.gradeId,
        sectionId: section.id,
        rollNumber,
        isCurrent: yearId === currentYear?.id,
      },
    }),
    db.notification.create({
      data: {
        userId,
        type: "ANNOUNCEMENT",
        title: "Welcome to Comboni",
        body: `Your student record is live: ${id} · Grade ${section.grade.level}${section.name} · Roll ${rollNumber}.`,
        link: "home",
      },
    }),
  ]);

  await audit(user.id, "STUDENT_CREATE", "Student", id, `Enrolled ${fullName} into Grade ${section.grade.level}${section.name} (roll ${rollNumber}) via Director Mode`);

  return ok({ id, userId, email, code, tempPassword: pw, rollNumber, sectionLabel: `Grade ${section.grade.level}${section.name}` }, 201);
});
