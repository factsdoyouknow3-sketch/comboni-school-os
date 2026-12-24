/* Seed real Director <-> Teacher conversations so the Messages center
   shows living threads. Cleans up empty self-conversations first. */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const director = await db.user.findFirst({ where: { role: "DIRECTOR" } });
  if (!director) throw new Error("no director user");
  const teachers = await db.user.findMany({
    where: { role: { in: ["TEACHER", "CLASS_TEACHER"] } },
    take: 3,
    orderBy: { displayName: "asc" },
  });
  if (teachers.length < 3) throw new Error("not enough teachers");

  // remove conversations that have zero messages AND zero other participants
  const junk = await db.conversation.findMany({
    include: { participants: true, _count: { select: { messages: true, participants: true } } },
  });
  for (const c of junk) {
    if (c._count.messages === 0 && c._count.participants <= 1) {
      await db.conversation.delete({ where: { id: c.id } });
      console.log("removed junk conversation", c.id);
    }
  }

  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);

  const threads: { teacherIdx: number; msgs: { fromDirector: boolean; body: string; h: number }[] }[] = [
    {
      teacherIdx: 0,
      msgs: [
        { fromDirector: true,  body: "Mr. Yonas, good afternoon. Could you share the Physics 11A mark update before Friday?", h: 26 },
        { fromDirector: false, body: "Good afternoon, Director. 11A is fully entered — 52 of 52. One make-up practical left for Thursday.", h: 24 },
        { fromDirector: true,  body: "Excellent. Please publish once the practical is in so the report cards can lock.", h: 23 },
        { fromDirector: false, body: "Understood — I will publish by Thursday 4pm.", h: 22 },
      ],
    },
    {
      teacherIdx: 1,
      msgs: [
        { fromDirector: false, body: "Director, three students from 10B were absent from the register today. I have called two homes.", h: 8 },
        { fromDirector: true,  body: "Thank you for the follow-up. Log the absences so the analytics reflect them, and flag the third home with me if there is no answer by noon.", h: 7 },
        { fromDirector: false, body: "Logged. The third guardian answered — student was at a clinic, back tomorrow.", h: 6 },
      ],
    },
    {
      teacherIdx: 2,
      msgs: [
        { fromDirector: true,  body: "Ms. Hanna, the English department average slipped 2 points this term. Any pattern you can see?", h: 50 },
        { fromDirector: false, body: "Mainly the 12C listening paper — the room speaker failed during the exam. I have requested a replacement.", h: 48 },
        { fromDirector: true,  body: "Noted. I will approve the equipment request this week and we will re-assess 12C after.", h: 46 },
      ],
    },
  ];

  for (const t of threads) {
    const teacher = teachers[t.teacherIdx];
    const existing = await db.conversation.findFirst({
      where: {
        AND: [
          { participants: { some: { userId: director.id } } },
          { participants: { some: { userId: teacher.id } } },
          { type: "DIRECT" },
        ],
      },
    });
    if (existing) { console.log("thread with", teacher.displayName, "already exists"); continue; }

    const conv = await db.conversation.create({
      data: { type: "DIRECT", lastMessageAt: hoursAgo(t.msgs[t.msgs.length - 1].h) },
    });
    await db.conversationParticipant.createMany({
      data: [
        { conversationId: conv.id, userId: director.id, lastReadAt: hoursAgo(t.msgs[t.msgs.length - 1].h) },
        { conversationId: conv.id, userId: teacher.id, lastReadAt: hoursAgo(1) },
      ],
    });
    for (const m of t.msgs) {
      await db.message.create({
        data: {
          conversationId: conv.id,
          senderId: m.fromDirector ? director.id : teacher.id,
          body: m.body,
          sentAt: hoursAgo(m.h),
          readAt: hoursAgo(m.h - 0.5),
        },
      });
    }
    await db.conversation.update({ where: { id: conv.id }, data: { lastMessageAt: hoursAgo(t.msgs[t.msgs.length - 1].h) } });
    console.log("seeded thread:", teacher.displayName, `(${t.msgs.length} messages)`);
  }
  await db.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
