import { readFile, stat } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser, ApiError, route } from "@/lib/api";
import { uploadAssetPath } from "@/lib/upload-dir";
import { DB_PATH, isHttpPath, optimisedHttpUrl, readAssetBlob } from "@/lib/media-store";
import { getUploadBlobStream, isBlobPath } from "@/lib/blob-store";

/**
 * GET /api/files/[id] — auth-required bytes of an uploaded FileAsset.
 * Images render inline, everything else downloads as an attachment.
 *
 * Four storage tiers are served (see src/lib/media-store.ts):
 *   • path is a blob URL    → bytes streamed from the private Vercel
 *     Blob store through this route (a redirect would 403 — the
 *     store is token-gated, and the session gate stays ours)
 *   • path is an http(s) URL → 302 to the Cloudinary delivery URL
 *     (with f_auto,q_auto for images)
 *   • path is "db:"         → bytes from the durable FileBlob row
 *   • otherwise             → bytes from local disk (dev + legacy rows)
 */

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "application/pdf": ".pdf",
};

function respond(buffer: Buffer, mime: string, name: string) {
  const inline = mime.startsWith("image/");
  // make the browser suggest the right extension when downloading
  const fallbackExt = MIME_EXTENSIONS[mime] ?? path.extname(name) ?? "";
  const dispositionName = encodeURIComponent(name.includes(".")
    ? name
    : name + fallbackExt);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${dispositionName}`,
      "Cache-Control": "private, max-age=86400",
    },
  });
}

export const GET = route<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  await requireUser();
  const { id } = await ctx.params;

  // NOTE: no `bytes` are selected — the blob lives in its own table and
  // is only pulled when the asset actually serves from Postgres.
  const asset = await db.fileAsset.findUnique({
    where: { id },
    select: { id: true, name: true, mime: true, path: true },
  });
  if (!asset || !asset.path) throw new ApiError(404, "File not found");

  /* tier 1 — Vercel Blob: stream the bytes through our auth gate
     (the store is private, so the browser could never fetch it itself) */
  if (isBlobPath(asset.path)) {
    let blob: Awaited<ReturnType<typeof getUploadBlobStream>>;
    try {
      blob = await getUploadBlobStream(asset.path);
    } catch {
      throw new ApiError(502, "File storage is unreachable");
    }
    if (!blob) throw new ApiError(404, "File bytes are missing");
    const buffer = Buffer.from(await new Response(blob.stream).arrayBuffer());
    return respond(buffer, asset.mime, asset.name);
  }

  /* tier 2 — durable CDN copy: redirect the browser to Cloudinary */
  if (isHttpPath(asset.path)) {
    const url = optimisedHttpUrl(asset.path, asset.mime);
    return NextResponse.redirect(url, 302);
  }

  /* tier 3 — durable Postgres copy (serverless deployments) */
  if (asset.path === DB_PATH) {
    const blob = await readAssetBlob(asset.id);
    if (!blob) throw new ApiError(404, "File bytes are missing");
    return respond(blob, asset.mime, asset.name);
  }

  /* tier 4 — local disk (development + legacy rows) */
  const absPath = uploadAssetPath(asset.path);
  try {
    const info = await stat(absPath);
    if (!info.isFile()) throw new Error("not a file");
  } catch {
    throw new ApiError(404, "File bytes are missing");
  }
  const buffer = await readFile(absPath);
  return respond(buffer, asset.mime, asset.name);
});
