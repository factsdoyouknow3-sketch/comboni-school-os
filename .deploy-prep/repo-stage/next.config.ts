import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* LUMEN director AI parses PDF/DOCX on the server — keep these as
     external runtime requires instead of bundling them. */
  serverExternalPackages: ["pdf-parse", "mammoth"],
  /* Standalone output is for self-hosted/container deploys; Vercel
     manages its own output format, so only emit it outside Vercel. */
  output: process.env.VERCEL ? undefined : "standalone",
  /* Ship the seeded SQLite database inside every API lambda so the
     app is fully self-contained on Vercel. The read-only filesystem
     is handled at runtime by src/lib/db.ts (writable /tmp copy). */
  outputFileTracingIncludes: {
    "/api/**": ["./db/custom.db"],
    "/**": ["./db/custom.db"],
  },
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
