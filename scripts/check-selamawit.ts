/* Check Selamawit's code state after generation (read-only). */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { createDecipheriv } from "node:crypto";

const uri = readFileSync("/tmp/neon-conn-string.txt", "utf8").trim();
const db = new PrismaClient({ datasourceUrl: uri, log: ["error"] });
const KEY = (readFileSync("/home/z/my-project/.env", "utf8").match(/CODE_ENC_KEY=([0-9a-f]{64})/) || [])[1];

function openCode(sealed) {
  try {
    const p = sealed.split(":");
    const d = createDecipheriv("aes-256-gcm", Buffer.from(KEY, "hex"), Buffer.from(p[1], "hex"));
    d.setAuthTag(Buffer.from(p[2], "hex"));
    return Buffer.concat([d.update(Buffer.from(p[3], "hex")), d.final()]).toString("utf8");
  } catch { return "(fail)"; }
}

const u = await db.user.findUnique({ where: { email: "selamawit.haile@csss.edu.et" }, include: { teacher: true } });
console.log("selamawit:", u.role, "| code:", openCode(u.accessCode || ""), "| version:", u.codeVersion, "| revoked:", u.codeRevokedAt, "| rotatedAt:", u.codeRotatedAt);

await db.$disconnect();
