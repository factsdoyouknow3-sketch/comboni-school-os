import { db } from "@/lib/db";
import { requireUser, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit, notifyMany } from "@/lib/compute";
import { broadcast, roomSchool } from "@/lib/realtime";

/**
 * Album publishing is open to the admin trio always, plus teachers who
 * have been granted canPostGallery by a director (flag on the Teacher row).
 *
 * BROADCAST — an album is also school news: the moment it lands, a
 * companion news story is published with it (cover + first photographs,
 * linked back to the album through relatedEventId = "gallery:<id>").
 * Every active student / teacher / admin account is notified, and the
 * realtime push refetches BOTH the gallery walls and the news decks of
 * every online client — the album reaches all modes at once.
 */
async function requirePublisher(): Promise<{ id: string; role: string }> {
  const user = await requireUser();
  const admin = user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR";
  if (admin) return { id: user.id, role: user.role };
  if (user.teacher?.canPostGallery) return { id: user.id, role: user.role };
  throw new ApiError(403, "Gallery posting is not enabled for your account");
}

export const POST = route(async (req: Request) => {
  const user = await requirePublisher();
  const body = await readJson<{ title: string; description: string; category: string; coverPhoto: string; photos: string[]; featured?: boolean; eventDate?: string }>(req);
  if (!body.title?.trim() || !body.photos?.length) throw new ApiError(400, "Title and at least one photo are required");

  const photos = body.photos.filter((p) => typeof p === "string" && p.startsWith("/"));
  if (photos.length === 0) throw new ApiError(400, "Title and at least one photo are required");

  const album = await db.galleryAlbum.create({
    data: {
      title: body.title.trim(),
      description: body.description?.trim() ?? "",
      category: body.category ?? "CAMPUS",
      coverPhoto: body.coverPhoto || photos[0],
      photos: JSON.stringify(photos),
      featured: body.featured ?? false,
      eventDate: body.eventDate ? new Date(`${body.eventDate}T09:00:00Z`) : null,
    },
  });

  /* the companion story — the album announced in the news deck.
     Its cover leads; up to four more photographs ride along (the
     deck shows five at most); the link key keeps it in sync with
     the album through /api/dm/gallery. */
  const cover = (body.coverPhoto?.startsWith("/") ? body.coverPhoto : photos[0]) ?? "";
  const storyPhotos = photos.filter((p) => p !== cover).slice(0, 4);
  const storyBody = (body.description?.trim() || `A new photo album — ${photos.length} photographs from school life, now on the Gallery wall.`).slice(0, 140);
  const story = await db.newsArticle.create({
    data: {
      title: body.title.trim().slice(0, 60),
      excerpt: storyBody,
      body: storyBody,
      category: "CULTURAL",
      coverPhoto: cover,
      photos: storyPhotos.length > 0 ? JSON.stringify(storyPhotos) : null,
      featured: false,
      authorId: user.id,
      relatedEventId: `gallery:${album.id}`,
    },
  });

  /* honest fanout — the album is news for every active account
     (mirrors the news publish fanout; ANNOUNCEMENT is the closest
     existing Notification type). */
  const audience = await db.user.findMany({
    where: {
      role: { in: ["STUDENT", "TEACHER", "CLASS_TEACHER", "ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR"] },
      codeRevokedAt: null,
    },
    select: { id: true },
  });
  if (audience.length) {
    await notifyMany(audience.map((u) => u.id), "ANNOUNCEMENT", album.title, storyBody, "news");
  }

  /* realtime push — every online client refetches gallery walls AND news decks */
  broadcast([roomSchool()], "notif", { kind: "gallery" });
  broadcast([roomSchool()], "notif", { kind: "news" });

  await audit(user.id, "GALLERY_ALBUM_CREATE", "GalleryAlbum", album.id, `Created album '${album.title}' with ${body.photos.length} photos`);
  await audit(user.id, "NEWS_PUBLISH", "NewsArticle", story.id, `Published companion news story '${story.title}' for album '${album.title}'`);
  return ok({ album: { ...album, photos: body.photos }, storyId: story.id });
});
