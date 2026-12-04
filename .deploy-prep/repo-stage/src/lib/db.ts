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
  const writable = '/tmp/comboni/custom.db'
  try {
    if (!existsSync(writable)) {
      const bundled = ['db/custom.db', '../db/custom.db']
        .map((rel) => path.join(process.cwd(), rel))
        .find((p) => existsSync(p))
      if (!bundled) return undefined // fall back to the schema default
      mkdirSync('/tmp/comboni', { recursive: true })
      copyFileSync(bundled, writable)
    }
    return `file:${writable}`
  } catch {
    // If /tmp is unavailable, fall back to the bundled (read-only) db.
    return undefined
  }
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
