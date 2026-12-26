import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";

/**
 * DM GALLERY — album management.
 * GET    → every album with parsed photo lists.
 * PATCH  → edit album fields / feature toggle.
 * DELETE → remove album.
 */
export const GET = route(async () => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const albums = await db.galleryAlbum.findMany({ orderBy: { createdAt: "desc" } });
  return ok({
    albums: albums.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      category: a.category,
      coverPhoto: a.coverPhoto,
      photos: JSON.parse(a.photos) as string[],
      featured: a.featured,
      eventDate: a.eventDate,
      createdAt: a.createdAt,
    })),
  });
});

export const PATCH = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{
    id: string; title?: string; description?: string; category?: string;
    featured?: boolean; photos?: string[]; coverPhoto?: string;
  }>(req);
  if (!body.id) throw new ApiError(400, "id is required");
  const album = await db.galleryAlbum.findUnique({ where: { id: body.id } });
  if (!album) throw new ApiError(404, "Album not found");

  const data: Record<string, unknown> = {};
  if (body.title?.trim()) data.title = body.title.trim();
  if (body.description !== undefined) data.description = body.description.trim();
  if (body.category) data.category = body.category;
  if (body.featured !== undefined) data.featured = body.featured;
  if (body.photos?.length) data.photos = JSON.stringify(body.photos.filter((p) => p.startsWith("/")));
  if (body.coverPhoto !== undefined) data.coverPhoto = body.coverPhoto;
  if (!Object.keys(data).length) throw new ApiError(400, "No fields to update");

  await db.galleryAlbum.update({ where: { id: body.id }, data });
  await audit(user.id, "GALLERY_ALBUM_EDIT", "GalleryAlbum", body.id, `Edited album '${data.title ?? album.title}'`);
  return ok({ done: true });
});

export const DELETE = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) throw new ApiError(400, "id is required");
  const album = await db.galleryAlbum.findUnique({ where: { id } });
  if (!album) throw new ApiError(404, "Album not found");
  await db.galleryAlbum.delete({ where: { id } });
  await audit(user.id, "GALLERY_ALBUM_DELETE", "GalleryAlbum", id, `Deleted album '${album.title}'`);
  return ok({ done: true });
});
