#!/usr/bin/env node
/* Strict parse-scan of all src/ scripts: finds dropped-character corruption
   that tolerant transpilers (Bun) silently pass through. */
const ts = require("/home/z/my-project/node_modules/typescript/lib/typescript.js");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project";
const EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
const SKIP = new Set(["node_modules", ".next", ".git", "db", "shots", "tool-results", "verify", "download", "examples", "skills", "tests", "mini-services", "upload", "uploads", "public", "json", ".vercel", "prisma", "agents"]);
const errors = [];
const scanned = [];
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    let st;
    try { st = fs.statSync(p); } catch { continue; }
    if (st.isDirectory()) { if (!SKIP.has(name) && !name.startsWith(".")) walk(p); continue; }
    if (!EXTS.includes(path.extname(name))) continue;
    const rel = path.relative(ROOT, p);
    const src = fs.readFileSync(p, "utf8");
    scanned.push(rel);
    const kind = rel.endsWith(".tsx") || rel.endsWith(".jsx") ? ts.ScriptKind.TSX
      : rel.endsWith(".js") || rel.endsWith(".mjs") || rel.endsWith(".cjs") || rel.endsWith(".jsx") ? ts.ScriptKind.JS
      : ts.ScriptKind.TS;
    const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.ES2022, true, kind);
    for (const d of (sf.parseDiagnostics || []).slice(0, 8)) {
      const { line, character } = sf.getLineAndCharacterOfPosition(d.start || 0);
      errors.push({ file: rel, line: line + 1, col: character + 1, code: d.code, message: ts.flattenDiagnosticMessageText(d.messageText, " ") });
    }
  }
}
walk(ROOT);
console.log("scanned files:", scanned.length);
console.log("parse errors:", errors.length);
for (const e of errors) console.log(`${e.file}:${e.line}:${e.col} TS${e.code} — ${e.message}`);
if (errors.length === 0) console.log("CLEAN TREE");
