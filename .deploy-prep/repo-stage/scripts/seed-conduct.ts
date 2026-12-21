import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const MINOR = ["Talking during class instruction", "Late to morning assembly", "Uniform worn incorrectly", "Unfinished homework repeatedly", "Littering in the classroom", "Chewing gum in the library", "Running in the corridor", "Noise during study period"];
const MODERATE = ["Disrespectful language toward a classmate", "Skipping afternoon study session", "Using phone during class time", "Forged guardian signature on a note", "Leaving campus without permission at lunch"];
const MAJOR = ["Cheating during a mathematics test", "Verbal abuse of a teacher", "Intentional damage to laboratory equipment", "Fighting during break (both counselled)"];
const SEVERE = ["Theft reported and confirmed", "Violent fight requiring medical attention"];

async function main() {
  const yearId = "2026/27";
  const director = await db.user.findFirst({ where: { role: "DIRECTOR" }, select: { id: true } });
  const students = await db.student.findMany({
    where: { status: "ACTIVE", enrollments: { some: { academicYearId: yearId, isCurrent: true } } },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  if (!students.length || !director) throw new Error("no students or director");

  // deterministic spread: every 5th student gets 1 tick; every 13th gets 2-4 (worst-10 needs concentration)
  const picks: { studentId: string; severity: string; reason: string; day: number; month: number }[] = [];
  let rng = 42;
  const rand = () => { rng = (rng * 1103515245 + 12345) % 2147483648; return rng / 2147483648; };
  students.forEach((s, i) => {
    if (i % 5 === 0) picks.push({ studentId: s.id, severity: rand() < 0.75 ? "MINOR" : "MODERATE", reason: rand() < 0.75 ? MINOR[Math.floor(rand() * MINOR.length)] : MODERATE[Math.floor(rand() * MODERATE.length)], day: 1 + Math.floor(rand() * 27), month: 9 + Math.floor(rand() * 3) });
    if (i % 13 === 0) {
      const n = 2 + Math.floor(rand() * 3);
      for (let k = 0; k < n; k++) {
        const r = rand();
        picks.push({ studentId: s.id, severity: r < 0.5 ? "MINOR" : r < 0.8 ? "MODERATE" : r < 0.95 ? "MAJOR" : "SEVERE", reason: r < 0.5 ? MINOR[Math.floor(rand() * MINOR.length)] : r < 0.8 ? MODERATE[Math.floor(rand() * MODERATE.length)] : r < 0.95 ? MAJOR[Math.floor(rand() * MAJOR.length)] : SEVERE[Math.floor(rand() * SEVERE.length)], day: 1 + Math.floor(rand() * 27), month: 9 + Math.floor(rand() * 3) });
      }
    }
  });

  let created = 0;
  for (const p of picks) {
    const date = new Date(Date.UTC(2026, p.month - 1, p.day));
    if (date.getTime() > Date.now()) continue;
    await db.conductRecord.create({
      data: { studentId: p.studentId, date, severity: p.severity, reason: p.reason, status: "ACTIVE", recordedById: director.id, academicYearId: yearId },
    });
    created++;
  }
  console.log(`seeded ${created} conduct records`);
}
main().finally(() => db.$disconnect());
