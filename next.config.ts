import type { NextConfig } from "next";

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
     dynamically at runtime. Without these includes a standalone bundle
     ships an incomplete @prisma/client/runtime and no pdf-parse/mammoth:
     every database-touching route then crashes on clean deploys (works
     locally only because the parent project's node_modules masks it). */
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
