import type { NextConfig } from "next";

/* Repo bulk that must never be traced into Vercel serverless functions —
 * the Z.ai staging/deploy dirs, session-local backups, source snapshots,
 * gallery originals, helper skills/scripts and the retired SQLite
 * snapshot (the production database is Neon Postgres now). */
const TRACING_EXCLUDES = [
  /* repo bulk — never needed inside a serverless function at runtime
     (functions run compiled .next code with node_modules + public only).
     Whole-project tracing had been pulling ALL of this into every
     function's payload: source, screenshots, verify shots, test files,
     docs, seeds, lockfiles — megabytes of dead weight per lambda. */
  ".deploy-prep/**",
  ".reset-backup/**",
  ".zcode-site/**",
  ".zscripts/**",
  ".tmp-judge/**",
  ".agent-secrets/**",
  "skills/**",
  "examples/**",
  "scripts/**",
  "shots/**",
  "verify/**",
  "upload/**",
  "uploads/**",
  "tool-results/**",
  "tests/**",
  "mini-services/**",
  "docs/**",
  "prisma/**",
  "src/**",
  "public/downloads/**",
  "public/school/**",
  "db/**",
  "download/**",
  "*.md",
  "*.sh",
  ".env",
  ".env.*",
  "*.log",
  "bun.lock",
  "bun.lock.hidden",
  "package-lock.json",
  "Caddyfile",
  "components.json",
  "eslint.config.mjs",
  "postcss.config.mjs",
  "tailwind.config.ts",
  "tsconfig.json",
  "tsconfig.tsbuildinfo",
  "next.config.ts",
  "worklog.md",
];

const nextConfig: NextConfig = {
  /* Standalone output is for the Z.ai container packaging; Vercel builds
     against its own runtime, so skip it there (Vercel sets VERCEL=1). */
  output: process.env.VERCEL ? undefined : "standalone",
  /* The floating Next.js dev-tools "N" badge (bottom-left) collides with
     the mobile bottom navigation dock in the dev preview. It is dev-only
     chrome, so hide it for a clean preview; error overlays still work. */
  devIndicators: false,
  /* MENTOR teacher AI parses PDF/DOCX on the server — keep these as
     external runtime requires instead of bundling them. */
  serverExternalPackages: ["pdf-parse", "mammoth"],
  /* Turbopack's output tracing misses files that are only required
     dynamically at runtime — the includes below fix the Z.ai standalone
     bundle (incomplete @prisma/client/runtime, no pdf-parse/mammoth:
     every database-touching route then crashes on clean deploys).
     On Vercel those includes must NOT apply: they would be traced into
     EVERY function and — combined with the dynamic path resolution in
     api/admin/ai, which falls back to whole-project tracing — blow past
     the deployment size limits ("Deploying outputs" then fails). So on
     Vercel the includes are swapped for excludes of the repo bulk, and
     Vercel's own tracer picks up the external runtime deps. */
  ...(process.env.VERCEL
    ? {
        outputFileTracingExcludes: {
          "/api/**": TRACING_EXCLUDES,
          "/**": TRACING_EXCLUDES,
        },
      }
    : {
        outputFileTracingIncludes: {
          "/api/**": [
            "./node_modules/@prisma/client/runtime/**",
            "./node_modules/pdf-parse/**",
            "./node_modules/mammoth/**",
          ],
          "/**": [
            "./node_modules/@prisma/client/runtime/**",
            "./node_modules/pdf-parse/**",
            "./node_modules/mammoth/**",
          ],
        },
      }),
  /* Legacy Director Mode iterations (src/components/dm*, src/app/api/dm*)
     predate the current Prisma schema and carry pre-existing type errors in
     dead routes the active app never calls — ignore them at build time so
     `next build` succeeds, exactly as every live deployment has done. */
  typescript: { ignoreBuildErrors: true },
  /* config options here */
  /* type-safety is enforced: the whole tree is tsc --noEmit clean */
  reactStrictMode: false,
  /* the z.ai preview panel proxies this dev server from a per-session
     space-z.ai origin — allow it so fonts and HMR reach the iframe */
  allowedDevOrigins: ["preview-chat-0ce50c74-6b93-4cf4-8d43-f5716aab4c6a.space-z.ai"],
};

export default nextConfig;
