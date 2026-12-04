import sharp from '/home/z/my-project/node_modules/sharp/lib/index.js';
import { writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const SRC = '/home/z/my-project/public/school';
const OUT = '/home/z/my-project/.deploy-prep/repo-stage/assets-b64/school';
mkdirSync(OUT, { recursive: true });

let total = 0;
for (const f of readdirSync(SRC)) {
  const abs = path.join(SRC, f);
  if (!statSync(abs).isFile()) continue;
  const ext = path.extname(f).toLowerCase();
  let buf;
  if (ext === '.jpg' || ext === '.jpeg') {
    buf = await sharp(abs).resize({ width: 420, withoutEnlargement: true }).jpeg({ quality: 58, mozjpeg: true }).toBuffer();
  } else if (ext === '.png') {
    buf = await sharp(abs).resize({ width: 256, withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer();
  } else {
    continue;
  }
  const b64 = buf.toString('base64').replace(/(.{76})/g, '$1\n');
  writeFileSync(path.join(OUT, f + '.b64'), b64 + '\n');
  total += buf.length;
}
console.log('assets:', readdirSync(OUT).length, 'files, compressed total:', (total / 1024 / 1024).toFixed(2) + 'MB');
