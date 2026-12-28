/* Read-only diagnostic: inspect the teacher's sealed code + hash state
 * against the repo's CODE_ENC_KEY. Never writes to the database. */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { scryptSync } from "node:crypto";

const uri = readFileSync("/tmp/neon-conn-string.txt", "utf8").trim();
const db = new PrismaClient({ datasourceUrl: uri, log: ["error"] });

const KEY = (readFileSync("/home/z/my-project/.env", "utf8").match(/CODE_ENC_KEY=([0-9a-f]{64})/) || [])[1];
const pepper = "comboni-code-pepper:" + KEY;

function hashCode(code) {
  return scryptSync(code.trim().toUpperCase(), pepper, 32).toString("hex");
}

function openCode(sealed) {
  const parts = sealed.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const iv = Buffer.from(parts[1], "hex");
    const tag = Buffer.from(parts[2], "hex");
    const ct = Buffer.from(parts[3], "hex");
    const d = require("node:crypto").createDecipheriv("aes-256-gcm", Buffer.from(KEY, "hex"), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
  } catch {
    return "(decrypt failed)";
  }
}

const EMAILS = [
  "yonas.girma@csss.edu.et",
  "dagim.darimo@student.csss.edu.et",
  "director@csss.edu.et",
];

for (const email of EMAILS) {
  const u = await db.user.findUnique({ where: { email }, include: { teacher: true, student: true } });
  if (!u) { console.log(email, "→ NOT FOUND"); continue; }
  const code = openCode(u.accessCode || "");
  console.log("—", email, `(${u.role})`);
  console.log("   displayName:", u.displayName);
  console.log("   code decrypts to:", code);
  console.log("   codeHash:", (u.codeHash || "(null)").slice(0, 16) + "…");
  console.log("   hashCode(current code):", hashCode(String(code)).slice(0, 16) + "…", "| MATCH:", u.codeHash === hashCode(String(code)));
  console.log("   codeVersion:", u.codeVersion, "| revokedAt:", u.codeRevokedAt, "| rotatedAt:", u.codeRotatedAt);
  console.log("   teacher:", u.teacher?.fullName ?? u.teacher?.subjectTaught ?? null);
}

// count users + how many codeHash values look consistent
const total = await db.user.count();
const noHash = await db.user.count({ where: { codeHash: null } });
console.log("users total:", total, "| codeHash missing:", noHash);

await db.$disconnect();
