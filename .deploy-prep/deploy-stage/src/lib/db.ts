import { PrismaClient } from '@prisma/client'
import { copyFileSync, existsSync, mkdirSync } from 'fs'
import path from 'path'

/**
 * Serverless (Vercel) adaptation.
 *
 * Vercel functions run on a read-only filesystem — writes against the
 * bundled SQLite database (db/custom.db, traced into the lambda) would
 * fail. So on the first request per instance we copy the bundled file to
 * a writable, instance-local path (/tmp) and point Prisma at the copy.
 * Logins, chats, attendance and marks all work normally; a cold start
 * simply resets the writable copy back to the seeded snapshot.
 *
 * The copy is skipped while `next build` runs (NEXT_PHASE=phase-production-build)
 * so the build-time seed scripts keep writing to the real db/custom.db.
 */
function resolveRuntimeDatasourceUrl(): string | undefined {
  if (!process.env.VERCEL) return undefined
  if (process.env.NEXT_PHASE === 'phase-production-build') return undefined
  // Preferred path: start.sh already picked a writable directory (with
  // bounded probes — some container mounts stall rather than fail) and
  // pre-copied the bundled db there. No filesystem work happens per request.
  if (process.env.COMBONI_DB_DIR) {
    return `file:${path.join(process.env.COMBONI_DB_DIR, 'custom.db')}`
  }
  const bundled = ['db/custom.db', '../db/custom.db']
    .map((rel) => path.join(process.cwd(), rel))
    .find((p) => existsSync(p))
  if (!bundled) return undefined // fall back to the schema default
  // Writable candidates, first success wins: the platform data dir
  // ($DATA_DIR, normally /data), then /data, then /tmp, then an
  // app-local data/ directory. Different hosts expose different
  // writable locations, so try each one.
  const dirs = [
    ...(process.env.DATA_DIR ? [path.join(process.env.DATA_DIR, 'comboni')] : []),
    '/data/comboni',
    '/dev/shm/comboni',
    '/tmp/comboni',
    '/var/tmp/comboni',
    path.join(process.cwd(), 'data', 'comboni'),
  ]
  for (const dir of dirs) {
    const writable = path.join(dir, 'custom.db')
    try {
      if (!existsSync(writable)) {
        mkdirSync(dir, { recursive: true })
        copyFileSync(bundled, writable)
      }
      return `file:${writable}`
    } catch {
      // Directory not writable — try the next candidate.
    }
  }
  // Nothing writable: fall back to the bundled (read-only) db.
  return undefined
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createClient(): PrismaClient {
  const datasourceUrl = resolveRuntimeDatasourceUrl()
  if (datasourceUrl) {
    return new PrismaClient({ datasourceUrl })
  }
  return new PrismaClient({
    log: ['query'],
  })
}

export const db =
  globalForPrisma.prisma ?? createClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
