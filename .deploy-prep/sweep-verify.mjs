/**
 * Byte-exact verification of the GitHub repo vs the local staging tree.
 *   node sweep-verify.mjs <ref>          (e.g. main, batch-07)
 */
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const OWNER = 'factsdoyouknow3-sketch';
const REPO = 'comboni-school-os';
const ref = process.argv[2];
if (!ref) { console.error('usage: node sweep-verify.mjs <ref>'); process.exit(2); }
const DIR = '/home/z/my-project/.deploy-prep';

const files = [ ...JSON.parse(readFileSync(path.join(DIR, 'root-files.json'))) ];
for (let i = 1; i <= 22; i++) {
  const id = `batch-${String(i).padStart(2, '0')}`;
  files.push(...JSON.parse(readFileSync(path.join(DIR, 'batches', `${id}.json`))));
}

let pass = 0;
const fail = [];
for (const f of files) {
  const enc = f.repo.split('/').map(encodeURIComponent).join('/');
  const url = `https://raw.githubusercontent.com/${OWNER}/${REPO}/refs/heads/${ref}/${enc}`;
  try {
    execSync(`curl -sf "${url}" | cmp -s - "${f.local}"`, { stdio: 'pipe' });
    pass++;
  } catch {
    fail.push(f.repo);
  }
}
console.log(`[${ref}] PASS ${pass}/${files.length}`);
if (fail.length) { console.log('FAILED FILES:'); for (const x of fail) console.log('  ' + x); process.exit(1); }
console.log('ALL EXACT');
