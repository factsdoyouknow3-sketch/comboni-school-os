import { PrismaClient } from '@prisma/client'
import { copyFileSync, existsSync, mkdirSync, statSync } from 'fs'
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
  // Postgres (Neon) deployments use DATABASE_URL as-is — the bundled
  // SQLite copy below only applies when a file: URL is in play.
  const url = process.env.DATABASE_URL ?? ''
  if (url.startsWith('postgresql://') || url.startsWith('postgres://')) return undefined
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
  prismaIdentity?: string
}

/* ---------- dev self-heal: DB file swapped under the server ----------
   Local dev points Prisma at db/custom.db, and that file can be REPLACED
   under the long-lived dev server (bun run db:push, seed/restore scripts):
   the open SQLite handle then refers to the deleted inode — every write
   fails with SQLITE_READONLY and reads silently serve the stale snapshot.
   Tag the cached client with the file's identity (device + inode) and
   rebuild the client whenever the file underneath changed. On Vercel the
   datasource is an instance-local copy that never swaps — identity is a
   constant and the check is free. */
function localDbFile(): string | null {
  const url = process.env.DATABASE_URL ?? ''
  if (!url.startsWith('file:')) return null
  const p = url.slice(5).replace(/\?.*$/, '')
  return p.startsWith('/') ? p : path.join(process.cwd(), p)
}

function localDbIdentity(): string {
  if (process.env.VERCEL) return 'vercel'
  const file = localDbFile()
  if (!file) return 'no-file-url'
  try {
    const st = statSync(file)
    return `${st.dev}:${st.ino}`
  } catch {
    return 'missing'
  }
}

function createClient(): PrismaClient {
  const datasourceUrl = resolveRuntimeDatasourceUrl()
  if (datasourceUrl) {
    return new PrismaClient({ datasourceUrl })
  }
  return new PrismaClient({
    /* full query logging is a dev aid — on Vercel it would leak student
       data into platform logs, so serverless keeps errors only */
    log: process.env.VERCEL ? ['error'] : ['query'],
  })
}

/** The shared client, rebuilt automatically when the DB file is swapped. */
function currentClient(): PrismaClient {
  const identity = localDbIdentity()
  if (globalForPrisma.prisma && globalForPrisma.prismaIdentity === identity) {
    return globalForPrisma.prisma
  }
  const stale = globalForPrisma.prisma
  if (stale) void stale.$disconnect().catch(() => {}) // old inode is gone — release it
  const client = createClient()
  globalForPrisma.prisma = client
  globalForPrisma.prismaIdentity = identity
  return client
}

/* `db` is a thin lazy proxy: every property access re-runs the identity
   check (a single stat — nanoseconds), so a db push/swap heals on the
   very next query instead of waiting for a reload. Delegates and methods
   are handed out from the live client untouched. */
export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = currentClient()
    const value = Reflect.get(client, prop, client)
    return typeof value === 'function' ? (value as (...args: never[]) => unknown).bind(client) : value
  },
})
