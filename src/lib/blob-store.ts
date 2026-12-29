import { get, put } from "@vercel/blob";

/**
 * Vercel Blob storage for uploaded FileAsset bytes (media tier 1, see
 * src/lib/media-store.ts).
 *
 * The school's blob store is configured with PRIVATE access: object
 * URLs are worthless without the read-write token, so the only way to
 * read a file is the authenticated proxy in GET /api/files/[id]. That
 * keeps student photos and documents behind the login gate even though
 * the bytes live outside the database.
 */

export function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** True when a FileAsset.path is a Vercel Blob object URL (….blob.vercel-storage.com). */
export function isBlobPath(p: string): boolean {
  try {
    return new URL(p).hostname.endsWith(".blob.vercel-storage.com");
  } catch {
    return false;
  }
}

/**
 * Store `bytes` under `key` (e.g. "uploads/<assetId>.jpg") and return the
 * blob URL recorded in FileAsset.path. Throws when the store rejects the
 * put — callers decide whether to fall back to another storage tier.
 */
export async function putUploadBlob(
  key: string,
  bytes: Buffer | Uint8Array,
  mime: string,
): Promise<string> {
  const { url } = await put(key, bytes, {
    access: "private",
    addRandomSuffix: true,
    contentType: mime || "application/octet-stream",
  });
  return url;
}

/**
 * Open an authenticated read stream for a blob-stored asset. Returns
 * null when the object no longer exists; throws on transport problems.
 */
export async function getUploadBlobStream(url: string): Promise<{ stream: ReadableStream<Uint8Array>; size: number } | null> {
  const result = await get(url, { access: "private" });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  return { stream: result.stream, size: result.blob.size };
}
