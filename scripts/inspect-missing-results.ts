/* Identify the 53 Result rows that exist in SQLite but not in Neon, and
 * verify their FK targets exist in Neon (read-only analysis). */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";

const uri = readFileSync("/tmp/neon-conn-string.txt", "utf8").trim() + "&pgbouncer=true&connection_limit=1";
const neon = new PrismaClient({ datasourceUrl: uri, log: ["error"] });
const sqlite = new (require("bun:sqlite").Database)("/home/z/my-project/db/custom.db", { readonly: true });

const liteResults = sqlite
  .query(
    `select id, studentId, assessmentId, score, originalScore, correctedById, correctedAt, correctionReason, comment, seenAt, updatedAt from Result`
  )
  .all();
console.log("sqlite results:", liteResults.length);

const neonResults = await neon.result.findMany({ select: { id: true } });
const neonIds = new Set(neonResults.map((r) => r.id));
console.log("neon results:", neonResults.length);

const missing = liteResults.filter((r) => !neonIds.has(r.id));
console.log("missing in neon:", missing.length);

/* verify FK targets exist in Neon */
const studentIds = new Set(missing.map((r) => r.studentId));
const assessmentIds = new Set(missing.map((r) => r.assessmentId));
const okStudents = (await neon.student.findMany({ where: { id: { in: [...studentIds] } }, select: { id: true } })).map((s) => s.id);
const okAssessments = (await neon.assessment.findMany({ where: { id: { in: [...assessmentIds] } }, select: { id: true } })).map((a) => a.id);
console.log("distinct missing rows' students:", studentIds.size, "| found in neon:", okStudents.length);
console.log("distinct missing rows' assessments:", assessmentIds.size, "| found in neon:", okAssessments.length);

const unrepairable = missing.filter((r) => !okStudents.includes(r.studentId) || !okAssessments.includes(r.assessmentId));
console.log("unrepairable (FK target also missing):", unrepairable.length);

/* per-assessment breakdown of what's missing */
const byAssessment = {};
for (const r of missing) byAssessment[r.assessmentId] = (byAssessment[r.assessmentId] || 0) + 1;
const top = Object.entries(byAssessment).sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log("top missing by assessment:", JSON.stringify(top));

await neon.$disconnect();
