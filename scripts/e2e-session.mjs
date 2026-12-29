/**
 * Testing helper: create a short-lived session for an existing staff
 * user and print the token — lets curl/agent-browser act as a logged-in
 * user without touching anyone's password. For QA only; the session
 * expires (and is swept) automatically.
 *
 * Usage: node scripts/e2e-session.mjs [minutes]   (default 30)
 */
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

// the QA sandbox parent exports a stale DATABASE_URL (old SQLite era);
// treat the project's env files as the source of truth and overwrite
for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m) process.env[m[1]] = m[2].trim().replace(/^"(.*)"$/, "$1");
    }
  } catch {}
}

const { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient();
const minutes = Number(process.argv[2] ?? 30);

const user = await db.user.findFirst({
  where: { role: { in: ["ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR", "TEACHER", "CLASS_TEACHER"] } },
  orderBy: { createdAt: "asc" },
  select: { id: true, email: true, role: true, displayName: true },
});
if (!user) throw new Error("No staff user found in the database");

const token = randomBytes(32).toString("hex");
await db.session.create({
  data: { id: token, userId: user.id, expiresAt: new Date(Date.now() + minutes * 60 * 1000) },
});
await db.$disconnect();
console.log(JSON.stringify({ email: user.email, role: user.role, displayName: user.displayName, token }));
