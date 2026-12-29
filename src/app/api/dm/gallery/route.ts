import { db } from "@/lib/db";
import { requireUser, requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit } from "@/lib/compute";
import { broadcast, roomSchool } from "@/lib/realtime";

/**
 * DM GALLERY — album management.
 * GET    → every album with parsed photo lists (+ its author's id).
 * PATCH  → edit album fields / feature toggle — the admin trio OR the
 *          album's own author (a director always; a teacher may edit the
 *          albums they published, nobody else's).
 * DELETE → remove an album — the same author-or-admin rule.
 *
 * Authorship: GalleryAlbum has no author column by design (the schema is
 * not migrated for it), so the album's author is resolved from the
 * AuditLog row its creation wrote (GALLERY_ALBUM_CREATE, entityType
 * GalleryAlbum). Seeded/legacy albums with no audit row are
 * director/admin-only — which is exactly the fallback they want.
 */

const ADMIN_ROLES = ["DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN"] as const;

const isAdminUser = (role: string) => ADMIN_ROLES.includes(role as (typeof ADMIN_ROLES)[number]);

/** the album's author, from the creation audit row (null = unknown → admin-only) */
async function albumAuthor(albumId: string): Promise<string | null> {
  const row = await db.auditLog.findFirst({
    where: { action: "GALLERY_ALBUM_CREATE", entityType: "GalleryAlbum", entityId: albumId },
    orderBy: { createdAt: "asc" },
    select: { userId: true },
  });
  return row?.userId ?? null;
}

/** the editor guard — the admin trio, or the album's own author */
async function requireAlbumEditor(id: string) {
  const user = await requireUser();
  const album = await db.galleryAlbum.findUnique({ where: { id } });
  if (!album) throw new ApiError(404, "Album not found");
  if (!isAdminUser(user.role)) {
    const author = await albumAuthor(album.id);
    if (author !== user.id) throw new ApiError(403, "Only the author or a director may change this album");
  }
  return { user, album };
}

export const GET = route(async () => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const albums = await db.galleryAlbum.findMany({ orderBy: { createdAt: "desc" } });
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
      id: a.id,
      title: a.title,
      description: a.description,
      category: a.category,
      coverPhoto: a.coverPhoto,
      photos: JSON.parse(a.photos) as string[],
      featured: a.featured,
      eventDate: a.eventDate,
      createdAt: a.createdAt,
      authorId: authorOf.get(a.id) ?? null,
    })),
  });
});

export const PATCH = route(async (req: Request) => {
  const body = await readJson<{
    id: string; title?: string; description?: string; category?: string;
    featured?: boolean; photos?: string[]; coverPhoto?: string;
  }>(req);
  if (!body.id) throw new ApiError(400, "id is required");
  const { user, album } = await requireAlbumEditor(body.id);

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
  broadcast([roomSchool()], "notif", { kind: "gallery" });
  return ok({ done: true });
});

export const DELETE = route(async (req: Request) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) throw new ApiError(400, "id is required");
  const { user, album } = await requireAlbumEditor(id);
  await db.galleryAlbum.delete({ where: { id } });
  await audit(user.id, "GALLERY_ALBUM_DELETE", "GalleryAlbum", id, `Deleted album '${album.title}'`);
  broadcast([roomSchool()], "notif", { kind: "gallery" });
  return ok({ done: true });
});
