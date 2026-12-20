import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const users = await db.user.findMany({
  where: { role: "STUDENT" },
  select: { id: true, displayName: true, email: true },
  take: 10,
});
console.log(JSON.stringify(users, null, 1));
await db.$disconnect();
