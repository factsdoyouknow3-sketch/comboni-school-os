import { db } from "@/lib/db";
import { requireUser, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";

/**
 * News publishing — the admin trio and directors always; teachers who
 * have been granted canPostNews by a director; students who have been
 * granted canUploadNews (flag on the Student row).
 */

/** the word-limit contract the composer enforces live */
const MAX_TITLE_WORDS = 12;
const MAX_PARA_WORDS = 35;
const MAX_DETAIL_WORDS = 220;
const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

async function requirePublisher(): Promise<{ id: string }> {
  const user = await requireUser();
  const admin = user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR";
  if (admin) return { id: user.id };
  if (user.teacher?.canPostNews) return { id: user.id };
  if (user.student?.canUploadNews) return { id: user.id };
  throw new ApiError(403, "News posting is not enabled for your account");
}

export const POST = route(async (req: Request) => {
  const user = await requirePublisher();
  const body = await readJson<{
    title: string; excerpt?: string; body: string; category: string;
    coverPhoto: string; photos?: string[]; featured?: boolean; illustrated?: boolean;
  }>(req);
  if (!body.title?.trim() || !body.body?.trim()) throw new ApiError(400, "Title and body are required");

  /* the word-limit house style — keep the cards elegant, never walls of text */
  const title = body.title.trim().slice(0, 120);
  const excerpt = (body.excerpt?.trim() || body.body.trim()).slice(0, 500);
  const detail = body.body.trim().slice(0, 2400);
  if (countWords(title) > MAX_TITLE_WORDS) throw new ApiError(400, `The title may be at most ${MAX_TITLE_WORDS} words`);
  if (countWords(excerpt) > MAX_PARA_WORDS) throw new ApiError(400, `The card summary may be at most ${MAX_PARA_WORDS} words`);
  if (countWords(detail) > MAX_DETAIL_WORDS) throw new ApiError(400, `The detailed story may be at most ${MAX_DETAIL_WORDS} words`);

  /* the room format: short writing, one hero photograph plus up to four
     supporting photographs that travel with the story. Illustrated
     stories (Variant B) carry no photographs at all. */
  const illustrated = body.illustrated === true;
  const attached = illustrated
    ? []
    : (body.photos ?? []).filter((p) => typeof p === "string" && p.startsWith("/")).slice(0, 4);
  const cover = illustrated ? "" : (body.coverPhoto?.startsWith("/") ? body.coverPhoto : "");
  if (!illustrated && !cover) throw new ApiError(400, "A main photograph is required (or switch on Illustrated card)");

  const article = await db.newsArticle.create({
    data: {
      title,
      excerpt,
      body: detail,
      category: body.category ?? "COMMUNITY",
      coverPhoto: cover,
      photos: attached.length > 0 ? JSON.stringify(attached) : null,
      featured: body.featured ?? false,
      illustrated,
      authorId: user.id,
    },
  });
  await audit(user.id, "NEWS_PUBLISH", "NewsArticle", article.id, `Published news story '${article.title}'`);
  return ok({ article });
});
