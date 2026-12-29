#!/usr/bin/env python3
"""Strict-parse every TS/TSX/JS source in the repo with the TypeScript compiler
API to find snapshot-corruption (dropped characters) that Bun's tolerant
transpiler silently passes through."""
import os, sys, json

try:
    from ts_python_path import TS  # noqa
except Exception:
    pass

ROOT = "/home/z/my-project"
EXTS = (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")
SKIP_DIRS = {"node_modules", ".next", ".git", "db", "shots", "tool-results", "verify", "download", "examples", "skills", "tests", "mini-services", "upload", "uploads", "public", "json", ".vercel"}

# locate the typescript package inside node_modules
sys.path.insert(0, os.path.join(ROOT, "node_modules", "typescript", "lib"))
try:
    import typescript  # typescript/lib/typescript.js exposed as a module? no — use require trick
except Exception:
    typescript = None

# Use node instead: generate a JS driver script that uses the installed typescript module
driver = r'''
const ts = require("/home/z/my-project/node_modules/typescript/lib/typescript.js");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project";
const EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
const SKIP = new Set(["node_modules", ".next", ".git", "db", "shots", "tool-results", "verify", "download", "examples", "skills", "tests", "mini-services", "upload", "uploads", "public", "json", ".vercel", "prisma"]);
const errors = [];
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) { if (!SKIP.has(name)) walk(p); continue; }
    if (!EXTS.includes(path.extname(name))) continue;
    const rel = path.relative(ROOT, p);
    if (rel.startsWith("scripts/") || rel.startsWith("src/") || rel.startsWith("examples/")) {
      const src = fs.readFileSync(p, "utf8");
      const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.ES2022, true, rel.endsWith(".tsx") || rel.endsWith(".jsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      // syntactic diagnostics only — parse-level errors
      const diags = sf.parseDiagnostics || [];
      for (const d of diags.slice(0, 6)) {
        const { line, character } = sf.getLineAndCharacterOfPosition(d.start || 0);
        errors.push({ file: rel, line: line + 1, col: character + 1, code: d.code, message: ts.flattenDiagnosticMessageText(d.messageText, " ") });
      }
    }
  }
}
walk(ROOT);
console.log(JSON.stringify(errors, null, 1));
'''
with open("/tmp/ts-scan.js", "w") as f:
    f.write(driver)
print("driver written")
