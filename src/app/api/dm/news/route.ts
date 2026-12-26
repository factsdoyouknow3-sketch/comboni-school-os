import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";

/**
 * DM NEWS — the newsroom manager.
 * GET    → every article (author, photos, featured state).
 * PATCH  → edit any field / feature / unfeature.
 * DELETE → remove an article (confirm client-side first).
 */
export const GET = route(async () => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const articles = await db.newsArticle.findMany({
    include: { author: { select: { displayName: true, avatarColor: true } } },
    orderBy: { publishedAt: "desc" },
  });
  return ok({
    articles: articles.map((a) => ({
      id: a.id,
      title: a.title,
      excerpt: a.excerpt,
      body: a.body,
      category: a.category,
      coverPhoto: a.coverPhoto,
      photos: a.photos ? (JSON.parse(a.photos) as string[]) : [],
      featured: a.featured,
      author: a.author.displayName,
      avatarColor: a.author.avatarColor,
      publishedAt: a.publishedAt,
    })),
  });
});

export const PATCH = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{
    id: string; title?: string; excerpt?: string; body?: string;
    category?: string; featured?: boolean; photos?: string[]; coverPhoto?: string;
  }>(req);
  if (!body.id) throw new ApiError(400, "id is required");
  const article = await db.newsArticle.findUnique({ where: { id: body.id } });
  if (!article) throw new ApiError(404, "Article not found");

  const data: Record<string, unknown> = {};
  if (body.title?.trim()) data.title = body.title.trim().slice(0, 60);
  if (body.excerpt !== undefined) data.excerpt = body.excerpt.trim().slice(0, 140);
  if (body.body?.trim()) data.body = body.body.trim().slice(0, 140);
  if (body.category) data.category = body.category;
  if (body.featured !== undefined) data.featured = body.featured;
  if (body.photos) data.photos = JSON.stringify(body.photos.filter((p) => p.startsWith("/")).slice(0, 4));
  if (body.coverPhoto !== undefined) data.coverPhoto = body.coverPhoto;
  if (!Object.keys(data).length) throw new ApiError(400, "No fields to update");

  await db.newsArticle.update({ where: { id: body.id }, data });
  await audit(user.id, "NEWS_EDIT", "NewsArticle", body.id, `Edited article '${data.title ?? article.title}'`);
  return ok({ done: true });
});

export const DELETE = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) throw new ApiError(400, "id is required");
  const article = await db.newsArticle.findUnique({ where: { id } });
  if (!article) throw new ApiError(404, "Article not found");
  await db.newsArticle.delete({ where: { id } });
  await audit(user.id, "NEWS_DELETE", "NewsArticle", id, `Deleted article '${article.title}'`);
  return ok({ done: true });
});
