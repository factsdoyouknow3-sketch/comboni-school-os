/**
 * Deployment end-to-end verification helper.
 *
 * create:  inserts a temporary user (sealed code + codeHash) into Neon so
 *          the live Vercel app can be logged into without touching real
 *          accounts.
 * cleanup: removes the user and its sessions.
 *
 * Usage: NEON_DIRECT_URL=... bun run scripts/e2e-verify-user.ts create|cleanup [code]
 */
import { PrismaClient } from "@prisma/client";
import { sealCode, hashCode } from "../src/lib/code-crypto";

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.NEON_DIRECT_URL } },
  log: ["error"],
});

const EMAIL = "zz-deploy-verify@test.csss.edu.et";
const NAME = "Deploy Verify";
const MODE = process.argv[2] ?? "create";
const CODE = process.argv[3] ?? "ZW4K7HQ9";

async function main() {
  if (MODE === "create") {
    await prisma.user.upsert({
      where: { email: EMAIL },
      create: {
        email: EMAIL,
        displayName: NAME,
        role: "STUDENT",
        accessCode: sealCode(CODE),
        codeHash: hashCode(CODE),
        passwordHash: "not-a-real-login-password",
        mustResetPassword: false,
      },
      update: {
        displayName: NAME,
        accessCode: sealCode(CODE),
        codeHash: hashCode(CODE),
        codeRevokedAt: null,
      },
    });
    console.log("TEST USER CREATED (name:", NAME + ", code: [set])");
  } else {
    await prisma.session.deleteMany({ where: { user: { email: EMAIL } } });
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    console.log("TEST USER CLEANED UP");
  }
}

main().catch((e) => {
  console.error("FAILED:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
