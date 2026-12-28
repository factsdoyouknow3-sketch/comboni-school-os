import { Database } from "bun:sqlite";
import { createDecipheriv } from "node:crypto";
import { readFileSync } from "node:fs";

/* Verify the CODE_ENC_KEY in .env can unseal the sealed access codes in
 * db/custom.db WITHOUT printing the key or any code. Prints only counts. */
const envRaw = readFileSync(".env", "utf8");
const m = /CODE_ENC_KEY=([0-9a-fA-F]{64})/.exec(envRaw);
if (!m) {
  console.log("NO_KEY_IN_ENV");
  process.exit(1);
}
const key = Buffer.from(m[1], "hex");

const db = new Database("db/custom.db", { readonly: true });
const rows = db
  .query("select accessCode from User where accessCode like 'v1:%' limit 50")
  .all() as { accessCode: string }[];

let ok = 0;
let fail = 0;
for (const r of rows) {
  try {
    const [, ivh, tagh, cth] = r.accessCode.split(":");
    const iv = Buffer.from(ivh, "hex");
    const tag = Buffer.from(tagh, "hex");
    const ct = Buffer.from(cth, "hex");
    const d = createDecipheriv("aes-256-gcm", key, iv);
    d.setAuthTag(tag);
    Buffer.concat([d.update(ct), d.final()]);
    ok++;
  } catch {
    fail++;
  }
}
console.log(`unseal test on ${rows.length} sealed codes: ok=${ok} fail=${fail}`);
console.log(ok > 0 && fail === 0 ? "KEY_VALID" : ok > 0 ? "PARTIAL" : "KEY_INVALID");
