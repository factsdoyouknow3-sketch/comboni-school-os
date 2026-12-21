import { db } from "@/lib/db";
import { requireUser, readJson } from "@/lib/api";
import { ok, route } from "@/lib/api";

/* The inbox list is an action queue: only UNREAD alerts are returned.
   Reading one removes it from the list everywhere (sheet + page) — read
   alerts are gone for good, so nothing lingers under the badge count. */
export const GET = route(async (req: Request) => {
  const user = await requireUser();
  void new URL(req.url); // kept for API-shape stability; list is always unread-only
  const notifications = await db.notification.findMany({
    where: { userId: user.id, read: false },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return ok({ notifications, unread: notifications.length });
});

export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson<{ ids?: string[]; all?: boolean }>(req);
  if (body.all) {
    await db.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
  } else if (body.ids?.length) {
    await db.notification.updateMany({ where: { userId: user.id, id: { in: body.ids } }, data: { read: true } });
  }
  return ok({ success: true });
});
