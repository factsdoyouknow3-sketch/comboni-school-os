import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const rows = await db.notification.findMany({
  where: { user: { displayName: { contains: "DAGIM DAWIT" } } },
  orderBy: { createdAt: "desc" },
  select: { title: true, read: true, createdAt: true },
  take: 6,
});
console.log(rows.map((r) => `${r.read ? "READ  " : "UNREAD"} · ${r.title}`).join("\n"));
await db.$disconnect();
