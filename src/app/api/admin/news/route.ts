import { db } from "@/lib/db";
import { requireUser, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit, notifyMany } from "@/lib/compute";
import { broadcast, roomSchool } from "@/lib/realtime";

/**
 * News publishing is open to the admin trio always, plus teachers who
 * have been granted canPostNews by a director (flag on the Teacher row).
 */
async function requirePublisher(): Promise<{ id: string }> {
  const user = await requireUser();
  const admin = user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR";
  if (admin) return { id: user.id };
  if (user.teacher?.canPostNews) return { id: user.id };
  throw new ApiError(403, "News posting is not enabled for your account");
}

export const POST = route(async (req: Request) => {
  const user = await requirePublisher();
  const body = await readJson<{
    title: string; excerpt: string; body: string; category: string;
    coverPhoto: string; photos?: string[]; featured?: boolean;
  }>(req);
  if (!body.title?.trim() || !body.body?.trim()) throw new ApiError(400, "Title and body are required");

  /* the deck format: short writing, up to five photographs that
     travel with the story — the first is the cover. A story with
     no photographs is finished typographically (coverPhoto ""). */
  const attached = (body.photos ?? []).filter((p) => typeof p === "string" && p.startsWith("/")).slice(0, 4);
  const cover = body.coverPhoto?.startsWith("/") ? body.coverPhoto : "";

  const article = await db.newsArticle.create({
    data: {
      title: body.title.trim().slice(0, 60),
      excerpt: body.excerpt?.trim().slice(0, 140) ?? body.body.trim().slice(0, 140),
      body: body.body.trim().slice(0, 140),
      category: body.category ?? "COMMUNITY",
      coverPhoto: cover,
      photos: attached.length > 0 ? JSON.stringify(attached) : null,
      featured: body.featured ?? false,
      authorId: user.id,
    },
  });
  /* honest fanout — publishing news previously created NO notification
     rows; now every active student/teacher/admin account gets one
     ("ANNOUNCEMENT" is the closest existing Notification type). */
  const audience = await db.user.findMany({
    where: {
      role: { in: ["STUDENT", "TEACHER", "CLASS_TEACHER", "ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR"] },
      codeRevokedAt: null,
    },
    select: { id: true },
  });
  if (audience.length) {
    await notifyMany(audience.map((u) => u.id), "ANNOUNCEMENT", article.title, article.excerpt, "news");
  }
  // realtime push — every online client refetches alerts + feeds
  broadcast([roomSchool()], "notif", { kind: "news" });
  await audit(user.id, "NEWS_PUBLISH", "NewsArticle", article.id, `Published news story '${article.title}'`);
  return ok({ article });
});
