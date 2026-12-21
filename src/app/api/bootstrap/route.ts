import { db } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId } from "@/lib/compute";

export const GET = route(async () => {
  const user = await requireUser();
  const yearId = await currentYearId();
  const [year, unreadNotifications, unreadChat] = await Promise.all([
    db.academicYear.findUnique({ where: { id: yearId }, include: { terms: { where: { isCurrent: true } } } }),
    db.notification.count({ where: { userId: user.id, read: false } }),
    /* a thread only counts while another member's messages sit unread —
       open every conversation and the badge falls to zero, mirroring
       the unread dots the chat list itself shows */
    db.conversation.count({
      where: {
        participants: { some: { userId: user.id } },
        messages: { some: { senderId: { not: user.id }, readAt: null } },
      },
    }),
  ]);
  // teacher triage count
  let pendingQuestions = 0;
  if (user.teacher) {
    pendingQuestions = await db.conversation.count({
      where: {
        type: "DIRECT",
        participants: { some: { userId: user.id } },
        messages: { some: { senderId: { not: user.id }, readAt: null } },
      },
    });
  }
  const pendingRequests = user.teacher
    ? await db.request.count({ where: { status: { in: ["PENDING", "UNDER_REVIEW"] } } })
    : 0;
  return ok({
    user,
    year: {
      id: yearId,
      termLabel: year?.terms[0]?.name ?? "Semester 1",
    },
    unreadNotifications, unreadChat, pendingQuestions, pendingRequests,
  });
});
