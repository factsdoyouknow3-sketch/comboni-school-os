import { db } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { ok, route } from "@/lib/api";

export const GET = route(async () => {
  const user = await requireUser();
  const my = user.student
    ? { gradeId: user.student.gradeId, sectionId: user.student.sectionId }
    : null;
  /* audience scoping — the STUDENT branch must NEVER include { audience: "STAFF" }
     (staff-only notices are for teachers/admins; students see ALL + their grade/section) */
  const announcements = await db.announcement.findMany({
    where: my ? { OR: [{ audience: "ALL" }, { gradeId: my.gradeId }, { sectionId: my.sectionId }] } : {},
    include: { author: { select: { displayName: true } } },
    orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
  });
  return ok({ announcements });
});
