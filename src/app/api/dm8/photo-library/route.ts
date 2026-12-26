import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";

/**
 * DM8 PHOTO LIBRARY — every published photograph in the school's
 * gallery albums and news stories (durable public /school URLs),
 * deduped and freshest first. The Add News / Add Gallery composers
 * pick from here — real published campus media, never placeholders.
 */
export const GET = route(async () => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const [albums, articles] = await Promise.all([
    db.galleryAlbum.findMany({ orderBy: { createdAt: "desc" }, select: { photos: true, createdAt: true } }),
    db.newsArticle.findMany({ orderBy: { publishedAt: "desc" }, select: { coverPhoto: true, photos: true, publishedAt: true } }),
  ]);
  const seen = new Set<string>();
  const photos: string[] = [];
  const push = (url: string | null | undefined) => {
    if (!url || !url.startsWith("/") || seen.has(url)) return;
    seen.add(url);
    photos.push(url);
  };
  for (const a of albums) {
    try {
      const list = a.photos ? (JSON.parse(a.photos) as string[]) : [];
      list.forEach(push);
    } catch { /* ignore malformed rows */ }
  }
  for (const n of articles) {
    push(n.coverPhoto);
    try {
      const list = n.photos ? (JSON.parse(n.photos) as string[]) : [];
      list.forEach(push);
    } catch { /* ignore */ }
  }
  return ok({ photos: photos.slice(0, 96), total: photos.length });
});
