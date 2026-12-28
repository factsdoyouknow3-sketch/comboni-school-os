import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { createCipheriv, createDecipheriv, randomBytes, randomInt, scryptSync } from "node:crypto";

/**
 * SEALED-AT-REST ACCESS CODE CRYPTO (v1)
 * --------------------------------------
 * User.accessCode stores AES-256-GCM ciphertext ("v1:<iv>:<tag>:<ct>")
 * so the Director can still reveal codes, while User.codeHash stores a
 * deterministic scrypt hash used for login lookups. Both are tied to a
 * per-deployment key (CODE_ENC_KEY, 32-byte hex in .env) — codes sealed
 * on one deployment cannot be opened or hash-matched on another.
 *
 * Pure Node crypto only: this module is safe to import from API routes,
 * the Prisma seed and standalone bun scripts.
 */

const KEY_ENV = "CODE_ENC_KEY";
const PEPPER_PREFIX = "comboni-code-pepper:";
/** unambiguous uppercase alphabet — no I, L, O, 0, 1 */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

let cachedKey: Buffer | null = null;

function envFileCandidates(): string[] {
  /* STATIC paths only. Dynamic joins (process.cwd() + path.join) make
     Turbopack's tracer fall back to whole-project tracing — every
     function's payload then references hundreds of repo files (bloat,
     slow deploys, broken prebuilt uploads). A runtime-relative ".env"
     resolves against the process cwd exactly like the old join did. */
  return [".env", "/home/z/my-project/.env"];
}

/** parse `CODE_ENC_KEY=…` out of a .env file without any dependency */
function readKeyFromEnvFile(): string | null {
  for (const file of envFileCandidates()) {
    try {
      if (!existsSync(file)) continue;
      const raw = readFileSync(file, "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const m = /^\s*(?:export\s+)?CODE_ENC_KEY\s*=\s*"?([0-9a-fA-F]{64})"?\s*$/.exec(line);
        if (m) return m[1].toLowerCase();
      }
    } catch {
      /* unreadable file — try the next candidate */
    }
  }
  return null;
}

function appendKeyToEnvFile(hex: string): void {
  for (const file of envFileCandidates()) {
    try {
      let needsNewline = false;
      if (existsSync(file)) {
        const raw = readFileSync(file, "utf8");
        needsNewline = raw.length > 0 && !raw.endsWith("\n");
      }
      appendFileSync(file, `${needsNewline ? "\n" : ""}${KEY_ENV}=${hex}\n`);
      return;
    } catch {
      /* try the next candidate (read-only mount etc.) */
    }
  }
}

/**
 * The 32-byte deployment key. Resolution order:
 *   1. process.env.CODE_ENC_KEY (loaded by Next/prisma)
 *   2. a valid CODE_ENC_KEY line already present in .env (plain bun
 *      scripts don't auto-load .env, so we read it manually)
 *   3. generate a fresh key and APPEND it to .env (first boot)
 * Cached in the module. NEVER log or expose the key.
 */
export function getOrCreateCodeKey(): Buffer {
  if (cachedKey) return cachedKey;

  let hex: string | null = null;
  const fromEnv = process.env[KEY_ENV];
  if (fromEnv && /^[0-9a-fA-F]{64}$/.test(fromEnv)) {
    hex = fromEnv.toLowerCase();
  } else {
    hex = readKeyFromEnvFile();
    if (!hex) {
      hex = randomBytes(32).toString("hex");
      appendKeyToEnvFile(hex);
    }
  }
  const key = Buffer.from(hex, "hex");
  if (key.length !== 32) throw new Error("CODE_ENC_KEY must be exactly 32 bytes of hex");
  cachedKey = key;
  return key;
}

/** trim + uppercase — the canonical in-memory form of every code */
export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

/** AES-256-GCM seal → "v1:<iv hex>:<tag hex>:<ct hex>" */
export function sealCode(code: string): string {
  const key = getOrCreateCodeKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(normalizeCode(code), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${ct.toString("hex")}`;
}

/** decrypt a sealed code; returns null on ANY failure (never throws) */
export function openCode(sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  try {
    const parts = sealed.split(":");
    if (parts.length !== 4 || parts[0] !== "v1") return null;
    const iv = Buffer.from(parts[1], "hex");
    const tag = Buffer.from(parts[2], "hex");
    const ct = Buffer.from(parts[3], "hex");
    const decipher = createDecipheriv("aes-256-gcm", getOrCreateCodeKey(), iv);
    decipher.setAuthTag(tag);
    const pt = Buffer.concat([decipher.update(ct), decipher.final()]);
    return pt.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * DETERMINISTIC scrypt hash of the normalized code — this is what
 * login looks users up by (User.codeHash, unique). The pepper embeds
 * the deployment key, so hashes are useless off-box.
 */
export function hashCode(code: string): string {
  const pepper = PEPPER_PREFIX + getOrCreateCodeKey().toString("hex");
  return scryptSync(normalizeCode(code), pepper, 32).toString("hex");
}

/** 8 unambiguous uppercase chars — same visual format the school already uses.
 * An optional prefix (the Director's code generator offers up to 3 chars) is
 * sanitized against the unambiguous alphabet and placed at the head; the
 * remainder stays random. */
export function makeCode(prefix?: string): string {
  const clean = (prefix ?? "")
    .toUpperCase()
    .split("")
    .filter((c) => CODE_ALPHABET.includes(c))
    .slice(0, CODE_LENGTH - 2)
    .join("");
  let code = clean;
  while (code.length < CODE_LENGTH) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** true when the stored value is already a v1 seal (not legacy plaintext) */
export function isSealed(value: string | null | undefined): boolean {
  return !!value && value.startsWith("v1:");
}
