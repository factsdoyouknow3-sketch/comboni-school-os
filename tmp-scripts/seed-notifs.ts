/* Temporary QA helper: insert fresh unread notifications for Dagim (student). */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const user = await db.user.findFirst({
    where: { displayName: { contains: "DAGIM DAWIT" } },
    select: { id: true, displayName: true },
  });
  if (!user) throw new Error("Dagim not found");

  const now = Date.now();
  const rows = [
    {
      type: "RESULT_PUBLISHED",
      title: "Physics test result published",
      body: "Your Physics score for the Term 2 test is now available. Open your report to see the breakdown.",
      link: "subjects:physics",
      read: false,
      createdAt: new Date(now - 5 * 60 * 1000),
    },
    {
      type: "ANNOUNCEMENT",
      title: "Parent-teacher conference on Friday",
      body: "The term's parent-teacher conference will be held in the main hall after lunch. Guardians are welcome.",
      link: null,
      read: false,
      createdAt: new Date(now - 3 * 3600 * 1000),
    },
    {
      type: "EVENT",
      title: "Inter-class football final",
      body: "Grade 11A plays 11B in the final on Saturday morning at the upper field.",
      link: null,
      read: false,
      createdAt: new Date(now - 26 * 3600 * 1000),
    },
  ];

  for (const r of rows) {
    await db.notification.create({ data: { userId: user.id, ...r } });
  }
  const unread = await db.notification.count({ where: { userId: user.id, read: false } });
  console.log(`Seeded 3 notifications for ${user.displayName}. Unread now: ${unread}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
