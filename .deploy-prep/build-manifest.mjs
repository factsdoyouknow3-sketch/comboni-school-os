import { readdirSync, statSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const STAGE = '/home/z/my-project/.deploy-prep/repo-stage';
const ROOT_FILES = new Set(['.gitignore','.env.example','README.md','SETUP.md','vercel.json','package.json','next.config.ts','tsconfig.json','tailwind.config.ts','postcss.config.mjs','components.json','eslint.config.mjs','next-env.d.ts']);
const AUTHORED = new Set(['.gitignore','.env.example','README.md','SETUP.md','vercel.json','package.json','next.config.ts','scripts/decode-assets.mjs','src/lib/db.ts','src/lib/upload-dir.ts']);
const EXCLUDE_FILES = new Set(['bun.lock','dev.log','server.log','package-lock.json']);

function walk(dir, base = '') {
  const out = [];
  for (const e of readdirSync(dir)) {
    const abs = path.join(dir, e);
    const rel = base ? `${base}/${e}` : e;
    if (statSync(abs).isDirectory()) {
      if (['node_modules','.next','.vercel','db','cache','uploads'].includes(e)) continue;
      if (rel === 'public/school') continue; // decoded artifacts, rebuilt at build time
      if (rel === 'public/icons') continue;  // PWA icons, decoded from assets-b64/icons
      if (rel === 'public/downloads') continue; // 17MB source zip — regenerate via scripts/package-source.mjs
      out.push(...walk(abs, rel));
    } else {
      if (EXCLUDE_FILES.has(rel)) continue;
      out.push({ rel, abs, size: statSync(abs).size });
    }
  }
  return out;
}

const batchFiles = walk(STAGE).filter(f => !ROOT_FILES.has(f.rel) && !AUTHORED.has(f.rel));
batchFiles.sort((a, b) => a.rel.localeCompare(b.rel));
const batches = [];
let cur = [], curSize = 0;
for (const f of batchFiles) {
  if (curSize + f.size > 205000 && cur.length > 0) { batches.push({ files: cur, size: curSize }); cur = []; curSize = 0; }
  cur.push(f); curSize += f.size;
}
if (cur.length) batches.push({ files: cur, size: curSize });

const OUT = '/home/z/my-project/.deploy-prep/batches';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
batches.forEach((b, i) => {
  const id = `batch-${String(i + 1).padStart(2, '0')}`;
  writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify(b.files.map(f => ({ local: f.abs, repo: f.rel, bytes: f.size })), null, 1));
});
console.log(batches.map((b,i)=>`batch-${String(i+1).padStart(2,'0')}: ${b.files.length} files ${Math.round(b.size/1024)}KB`).join('\n'));
console.log('\nTOTAL:', batchFiles.length, 'files,', Math.round(batchFiles.reduce((s,f)=>s+f.size,0)/1024)+'KB,', batches.length, 'batches');
console.log('b64 assets:', batchFiles.filter(f => f.rel.startsWith('assets-b64/')).length);
