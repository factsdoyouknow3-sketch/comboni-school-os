import { randomBytes, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { requireRole, readJson, ApiError, ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";
import { hashPassword } from "@/lib/auth";

/**
 * DM5 STAFF — the Director's "Add Teacher".
 * POST { fullName, title, subjectTaught }
 * Creates Teacher + User (with a live access code) atomically.
 */
const AVATAR_COLORS = ["#28593F", "#96662A", "#4E5D78", "#A85B38", "#6B4A72", "#47805C", "#8A3B4A", "#2B6E6B", "#5E6B35", "#5C4033"];

function slugEmail(fullName: string): string {
  const parts = fullName.trim().toLowerCase().split(/\s+/);
  const first = parts[0] ?? "teacher";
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
  const body = await readJson<{ fullName: string; title?: string; subjectTaught: string }>(req);

  const fullName = (body.fullName ?? "").trim().replace(/\s+/g, " ");
  if (fullName.length < 3 || fullName.length > 80) throw new ApiError(400, "Full name must be 3–80 characters");
  if (!/^[A-Za-z][A-Za-z .'-]*$/.test(fullName)) throw new ApiError(400, "Only letters, spaces, apostrophes and hyphens are allowed");
  const subjectTaught = (body.subjectTaught ?? "").trim();
  if (subjectTaught.length < 2) throw new ApiError(400, "Main subject is required");
  const title = ["Mr.", "Sr.", "Ms."].includes(body.title ?? "") ? (body.title as string) : "Mr.";

  /* next teacher id: TC-NNNN */
  const teachers = await db.teacher.findMany({ select: { id: true } });
  let maxSeq = 0;
  for (const t of teachers) {
    const m = /^TC-(\d+)$/.exec(t.id);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  const id = `TC-${String(maxSeq + 1).padStart(4, "0")}`;

  /* unique synthetic email */
  const allEmails = new Set((await db.user.findMany({ select: { email: true } })).map((u) => u.email.toLowerCase()));
  const base = slugEmail(fullName);
  let email = `${base}@csss.edu.et`;
  let n = 2;
  while (allEmails.has(email)) {
    email = `${base}${n}@csss.edu.et`;
    n += 1;
  }

  const pw = tempPassword();
  const code = await uniqueCode();
  const userId = `U-${id}`;

  await db.$transaction([
    db.user.create({
      data: {
        id: userId,
        email,
        passwordHash: hashPassword(pw),
        role: "TEACHER",
        displayName: `${title} ${fullName}`,
        avatarColor: AVATAR_COLORS[hashStr(id) % AVATAR_COLORS.length],
        accessCode: code,
        accessCodeYearId: null,
        mustResetPassword: true,
      },
    }),
    db.teacher.create({
      data: {
        id,
        userId,
        fullName,
        subjectTaught,
        email,
        title,
      },
    }),
    db.notification.create({
      data: {
        userId,
        type: "ANNOUNCEMENT",
        title: "Welcome to Comboni",
        body: `Your faculty record is live: ${id} · ${subjectTaught}.`,
        link: "home",
      },
    }),
  ]);

  await audit(user.id, "TEACHER_CREATE", "Teacher", id, `Added ${title} ${fullName} (${subjectTaught}) via Director Mode`);

  return ok({ id, userId, email, code, tempPassword: pw }, 201);
});
