import { db } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { ok, route } from "@/lib/api";

export const GET = route(async (req: Request) => {
  await requireUser();
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  const albums = await db.galleryAlbum.findMany({
    where: category ? { category } : {},
    orderBy: [{ featured: "desc" }, { eventDate: "desc" }],
  });
  const categories = [...new Set((await db.galleryAlbum.findMany({ select: { category: true } })).map((a) => a.category))];
  /* the author of each album, resolved from its creation audit row — lets
     the wall show edit/delete only to the author (and directors) */
  const audits = await db.auditLog.findMany({
    where: { action: "GALLERY_ALBUM_CREATE", entityType: "GalleryAlbum" },
    orderBy: { createdAt: "asc" },
    select: { entityId: true, userId: true },
  });
  const authorOf = new Map<string, string>();
  for (const a of audits) {
    if (a.userId && !authorOf.has(a.entityId)) authorOf.set(a.entityId, a.userId);
  }
  return ok({
    albums: albums.map((a) => ({
      ...a,
      photos: JSON.parse(a.photos) as string[],
      authorId: authorOf.get(a.id) ?? null,
    })),
    categories,
  });
});
