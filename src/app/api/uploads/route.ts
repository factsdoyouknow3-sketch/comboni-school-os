import path from "path";
import { db } from "@/lib/db";
import { requireUser, ApiError, ok, route } from "@/lib/api";
import { storeAssetBytes } from "@/lib/media-store";

/**
 * POST /api/uploads — multipart FormData (field `file`).
 * Durable storage (Cloudinary → Postgres bytes → local disk, see
 * src/lib/media-store.ts) and FileAsset metadata. Max 15 MB. Must be
 * parsed with request.formData(), never JSON.
 */
const MAX_BYTES = 15 * 1024 * 1024;

/* media can outlive a chatty lambda clock — take the full cap */
export const maxDuration = 60;

export const POST = route(async (req: Request) => {
  const user = await requireUser();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "Expected multipart form data");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "No file provided (field must be named `file`)");
  if (file.size === 0) throw new ApiError(400, "The file is empty");
  if (file.size > MAX_BYTES) throw new ApiError(413, "Files must be 15 MB or smaller");

  // sanitize: keep a readable name, strip path separators & control chars
  const safeName = (file.name || "file")
    .replace(/[/\\]/g, "_")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .slice(0, 180) || "file";

  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = path.extname(safeName).slice(0, 12); // includes the dot

  // create the row first so the cuid id names the stored object
  const asset = await db.fileAsset.create({
    data: {
      name: safeName,
      mime: file.type || "application/octet-stream",
      size: bytes.length,
      path: "", // filled below — the row id names the stored object
      uploadedById: user.id,
    },
  });
  const storedPath = await storeAssetBytes({
    assetId: asset.id,
    mime: asset.mime,
    bytes,
    ext,
  });
  await db.fileAsset.update({ where: { id: asset.id }, data: { path: storedPath } });

  return ok({ id: asset.id, name: safeName, mime: asset.mime, size: bytes.length });
});
