import path from "path";
import { createHash } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import { db } from "@/lib/db";
import { uploadAssetPath, uploadDir } from "@/lib/upload-dir";
import { blobConfigured, getUploadBlobStream, isBlobPath, putUploadBlob } from "@/lib/blob-store";

/* ============================================================
   DURABLE MEDIA STORAGE — the fix for "images fail to upload".

   Why this exists: /api/uploads used to write bytes to the local
   disk. On Vercel that is an instance-local /tmp — the POST that
   stores the bytes and the GET that serves them usually land on
   DIFFERENT lambda instances, so images vanished ("File bytes are
   missing"). Storage is now a four-tier chain, chosen per upload:

     1. VERCEL BLOB (preferred) — with BLOB_READ_WRITE_TOKEN set the
        bytes live in the school's private blob store; the
        FileAsset row keeps the blob URL. Private access keeps
        them readable only through the auth-gated /api/files/[id].
     2. CLOUDINARY — set CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME +
        API_KEY + API_SECRET and uploads live in the CDN instead;
        the FileAsset row keeps the delivery URL.
     3. POSTGRES FILEBLOB — with neither credential set the bytes
        ride in the FileBlob table (bytea, one row per asset, far
        from the hot FileAsset queries). Durable on every
        serverless platform, zero new accounts needed. Used when
        process.env.VERCEL is set (production).
     4. LOCAL DISK — plain development behaviour, unchanged.

   All tiers flow through the same helpers, so every upload site
   in the app (gallery, news, chat, MENTOR, imports) stays in
   sync. Legacy rows written before this fix keep their
   `uploads/<id>.<ext>` disk paths and still serve on local dev.
   ============================================================ */

/** marker written into FileAsset.path when the bytes live in FileBlob */
export const DB_PATH = "db:";

/** is this path an absolute URL (Cloudinary or otherwise)? */
export function isHttpPath(p: string): boolean {
  return /^https?:\/\//i.test(p);
}

/* ---------- Cloudinary wiring ---------- */

type CloudinaryCreds = { cloudName: string; apiKey: string; apiSecret: string };

/** reads creds from CLOUDINARY_URL (cloudinary://key:secret@cloud) or the triple */
function readCloudinaryCreds(): CloudinaryCreds | null {
  const url = process.env.CLOUDINARY_URL;
  if (url) {
    // cloudinary://<api_key>:<api_secret>@<cloud_name>
    const m = url.match(/^cloudinary:\/\/([^:@]+):([^@]+)@([^/]+)$/);
    if (m) return { apiKey: m[1], apiSecret: m[2], cloudName: m[3] };
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (cloudName && apiKey && apiSecret) return { cloudName, apiKey, apiSecret };
  return null;
}

/* ---------- Cloudinary tier — plain REST, no SDK ----------
   Deliberately implemented with fetch + node:crypto instead of the
   cloudinary package: a dynamic import of the SDK inside this module
   is what made the Turbopack build drop the /api/uploads route on
   Vercel (route compiled fine locally with bun, vanished in the
   serverless bundle). A signed REST call is dependency-free and
   behaves identically. */
async function cloudinaryRestUpload(
  creds: { cloudName: string; apiKey: string; apiSecret: string },
  dataUri: string,
  assetId: string,
): Promise<string | null> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const params: Record<string, string> = {
    folder: "comboni-school-os",
    public_id: assetId, // → comboni-school-os/<assetId>
    timestamp,
  };
  // signature: sha1 of sorted `key=value` pairs joined by & + api_secret
  const toSign =
    Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join("&") + creds.apiSecret;
  const signature = createHash("sha1").update(toSign).digest("hex");

  const form = new FormData();
  form.append("file", dataUri);
  form.append("api_key", creds.apiKey);
  for (const k of Object.keys(params)) form.append(k, params[k]);
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${creds.cloudName}/auto/upload`,
    { method: "POST", body: form },
  );
  if (!res.ok) throw new Error(`Cloudinary REST upload failed: HTTP ${res.status}`);
  const json = (await res.json()) as { secure_url?: string };
  return json.secure_url ?? null;
}

/**
 * Stores one uploaded file durably and returns the value for
 * FileAsset.path. Never throws for storage-tier problems — a failed
 * Cloudinary call falls back to the next tier so the upload itself
 * still succeeds.
 */
export async function storeAssetBytes(opts: {
  assetId: string;
  mime: string;
  bytes: Buffer;
  ext: string; // includes the dot, used for the disk tier only
}): Promise<string> {
  const { assetId, mime, bytes, ext } = opts;

  /* 1 — Vercel Blob (private store; bytes survive every cold start) */
  if (blobConfigured()) {
    try {
      return await putUploadBlob(`uploads/${assetId}${ext}`, bytes, mime);
    } catch (e) {
      console.error("[media] Vercel Blob upload failed, falling back:", e);
    }
  }

  /* 2 — Cloudinary */
  const creds = readCloudinaryCreds();
  if (creds) {
    try {
      const dataUri = `data:${mime || "application/octet-stream"};base64,${bytes.toString("base64")}`;
      const secureUrl = await cloudinaryRestUpload(creds, dataUri, assetId);
      if (secureUrl) return secureUrl;
    } catch (e) {
      console.error("[media] Cloudinary upload failed, falling back:", e);
    }
  }

  /* 3 — Postgres FileBlob on serverless (durable, no account needed) */
  if (process.env.VERCEL) {
    // Buffer IS a Uint8Array at runtime; the cast satisfies Prisma's
    // Bytes field typing without copying megabytes around.
    const raw = bytes as unknown as Uint8Array<ArrayBuffer>;
    await db.fileBlob.upsert({
      where: { assetId },
      create: { assetId, bytes: raw },
      update: { bytes: raw },
    });
    return DB_PATH;
  }

  /* 4 — local disk (development) */
  await mkdir(uploadDir(), { recursive: true });
  const relPath = path.join("uploads", `${assetId}${ext}`);
  await writeFile(path.join(uploadDir(), path.basename(relPath)), bytes);
  return relPath;
}

/* ---------- serving ---------- */

/** fetch the durable blob for a "db:" asset (null when absent) */
export async function readAssetBlob(assetId: string): Promise<Buffer | null> {
  const blob = await db.fileBlob.findUnique({ where: { assetId } });
  return blob ? Buffer.from(blob.bytes) : null;
}

/**
 * Bytes of a stored asset from ANY tier — used by the AI ingestion
 * flows that need the file contents again (inspect-file, OCR). Static
 * fs access only, so the Turbopack tracer never falls back to
 * whole-project tracing (which bloats every function payload).
 */
export async function loadAssetBytes(asset: { id: string; path: string }): Promise<Buffer | null> {
  /* blob-stored asset: the store is private, so the plain fetch below
     would 403 — the authenticated SDK stream is the only way in */
  if (isBlobPath(asset.path)) {
    try {
      const blob = await getUploadBlobStream(asset.path);
      if (!blob) return null;
      return Buffer.from(await new Response(blob.stream).arrayBuffer());
    } catch {
      return null;
    }
  }
  if (isHttpPath(asset.path)) {
    try {
      const res = await fetch(asset.path);
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    } catch {
      return null;
    }
  }
  if (asset.path === DB_PATH) return readAssetBlob(asset.id);
  try {
    return await readFile(uploadAssetPath(asset.path));
  } catch {
    return null;
  }
}

/**
 * Cloudinary delivery URL with the free optimisations applied —
 * f_auto (smallest format the browser accepts) + q_auto (quality
 * tuned for the eye) — only ever for images.
 */
export function optimisedHttpUrl(url: string, mime: string): string {
  if (!mime.startsWith("image/")) return url;
  return url.replace("/upload/", "/upload/f_auto,q_auto/");
}
