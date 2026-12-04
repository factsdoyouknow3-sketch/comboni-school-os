import path from "path";

/**
 * Writable storage for uploaded files.
 *
 * Locally that is <project>/uploads/; on Vercel the project root is
 * read-only, so uploads live in the writable, instance-local /tmp
 * directory (same pattern as the SQLite database in src/lib/db.ts).
 * Files uploaded on serverless reset on cold start — for this school
 * demo that is the expected, documented behaviour.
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
