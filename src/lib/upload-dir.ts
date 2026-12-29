import path from "path";

/**
 * Disk tier of the media storage chain (see src/lib/media-store.ts) —
 * plain development behaviour and the last-resort fallback. Locally
 * that is <project>/uploads/; on Vercel the project root is read-only,
 * so it degrades to the instance-local /tmp directory (bytes there
 * reset on cold start, which is why the durable tiers exist).
 */
export function uploadDir(): string {
  if (!process.env.VERCEL) {
    return path.join(process.cwd(), "uploads");
  }
  // Same candidate logic as src/lib/db.ts: prefer the directory start.sh
  // selected (COMBONI_DB_DIR), then the platform data dir, then /tmp.
  const base = process.env.COMBONI_DB_DIR
    ?? (process.env.DATA_DIR
      ? path.join(process.env.DATA_DIR, "comboni")
      : "/tmp/comboni");
  return path.join(base, "uploads");
}

/** Absolute path for a stored FileAsset row (`path` is like uploads/<id>.<ext>). */
export function uploadAssetPath(relPath: string): string {
  return path.join(uploadDir(), path.basename(relPath));
}
