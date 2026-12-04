# Comboni School OS — GitHub + Vercel Deployment Runbook

State: FULLY PREPARED + VALIDATED + AUTO-WATCHING. A cron watcher
("Comboni deploy auto-resume", every 5 min) automatically executes the
runbook below the moment the repo appears. Waiting on ONE user action:
create the GitHub repository (the GitHub plugin token lacks repo-creation
scope — 403 "Resource not accessible by integration"; never retry).

## Post-restore repairs (2026-12-04)
An environment restore dropped gitignored-but-manifested files (they were
never git-tracked): `repo-stage/src/app/api/uploads/route.ts` (recreated
from the main project version + upload-dir serverless adaptation,
typechecked clean), `repo-stage/next-env.d.ts` (canonical), and
`repo-stage/.env.example` (new). All three are now force-added to git so
future restores keep them. batch-11.json byte count updated (2070→2043).
Re-verified: root 16/16, batches 275/275, 291 unique repo paths.

## Concurrency lock
Before executing, check /home/z/my-project/.deploy-prep/DEPLOY_LOCK: if it
exists and was modified <45 min ago, another run is in progress — stop.
Otherwise write the current timestamp into it. Delete it when done
(success OR failure).

## Target
- GitHub repo: `factsdoyouknow3-sketch/comboni-school-os` (PUBLIC — raw URL
  verification requires public). User creates it at github.com/new with:
  name `comboni-school-os`, Public, **check "Add a README file"** (needed so
  `main` exists — push_files cannot create the first commit).
- Vercel: user imports at vercel.com/new (zero config — `vercel.json` +
  `vercel-build` npm script are preconfigured). Vercel MCP is read-only.

## Why the repo is text-only (deployment architecture)
The GitHub MCP can only transfer UTF-8 text. Therefore:
- School photos (crest + 57 campus photos) → `assets-b64/school/*.b64`
  (folded base64, 420px q58, 1.16MB) → decoded at build by
  `scripts/decode-assets.mjs` (first step of `vercel-build`).
- `db/custom.db` is NOT pushed — the build regenerates + seeds it
  (`prisma db push` + 5 seed scripts).
- `bun.lock` / `package-lock.json` NOT pushed — Vercel uses `npm install`.
- Serverless adaptation: `src/lib/db.ts` copies the bundled SQLite db to
  writable `/tmp/comboni/custom.db` on first request (skipped during build
  via NEXT_PHASE check). Uploads go to `/tmp/comboni/uploads` via
  `src/lib/upload-dir.ts`.
- All of this was validated end-to-end TWICE: decode → generate → db push →
  seeds → next build → production boot with VERCEL=1 → /api read + login
  write through the /tmp copy. Both `npm run vercel-build` runs passed.

## Execution steps (once the user creates the repo)
1. Confirm repo exists: `get_file_contents(factsdoyouknow3-sketch,
   comboni-school-os, README.md)`.
2. Push the 16 root files from `root-files.json` to `main` with ONE
   `push_files` call (read each local file; message "Deploy Comboni School
   OS — root configuration"). Root files are all small (max 3.7KB).
3. Create branches `batch-01` … `batch-22` from `main` (`create_branch`).
4. Launch 22 subagents (general-purpose, parallel waves of ~8) — see the
   subagent prompt template below. Each: push its manifest files to its
   branch, then byte-verify each file via raw.githubusercontent curl+cmp,
   retry failures (re-read + re-push that file, max 3 attempts).
5. After all subagents: `bun .deploy-prep/sweep-verify.mjs batch-NN` for
   each branch (authoritative check). Fix any persistent failures with
   targeted re-pushes.
6. Merge sequentially: `create_pull_request(head=batch-NN, base=main)` +
   `merge_pull_request(pullNumber, squash)` for NN = 01…22.
7. `bun .deploy-prep/sweep-verify.mjs main` → must print ALL EXACT.
8. Tell user to import on Vercel: https://vercel.com/new → select
   comboni-school-os → Deploy (no env vars, no settings). After deploy,
   verify via VERCEL_MCP_LIST_DEPLOYMENTS / GET_RUNTIME_LOGS.
   (AI chat routes need ZAI API keys in Vercel env vars to work; everything
   else works out of the box. Cold-start note: serverless writes reset to
   the seeded snapshot per instance.)

## Subagent prompt template (batch-NN)
```
Task ID: batch-NN. You are pushing files to GitHub via the push_files tool.
Owner: factsdoyouknow3-sketch  Repo: comboni-school-os  Branch: batch-NN
Manifest: /home/z/my-project/.deploy-prep/batches/batch-NN.json (array of
{local, repo, bytes}).

Steps:
1. Read the manifest. For EVERY entry: use the Read tool on `local`
   (if the file has more than 2000 lines, read again with offset until you
   have the complete file).
2. Make ONE push_files call with ALL files. content must be the EXACT file
   content: strip the "line-number →" prefixes from the Read output,
   preserve every blank line, every space, and the trailing newline.
   NEVER abbreviate, summarize or elide content — copy it byte for byte.
   Message: "Deploy Comboni School OS — batch NN (N files)".
3. Verify EVERY file from bash:
   curl -sf "https://raw.githubusercontent.com/factsdoyouknow3-sketch/comboni-school-os/refs/heads/batch-NN/<URL-encoded repo path>" | cmp -s - <local path> && echo "PASS <repo>" || echo "FAIL <repo>"
   (URL-encode brackets in paths: [id] → %5Bid%5D, [userId] → %5BuserId%5D)
4. For each FAIL: re-Read that file completely, re-push ONLY that file
   (push_files, one file, message "fix: <repo path>"), re-verify. Max 3
   attempts per file.
5. Report ONLY: "batch-NN: X/Y files PASS" plus the repo paths of any file
   still failing after 3 attempts. Do not paste file contents in your report.
```

## Batches
22 batches (batch-01 … batch-22), 275 files, 3.9MB text total + 16 root
files pushed separately. Batch manifests: `.deploy-prep/batches/*.json`.
Batch 11 is the 58 assets-b64 photo files; batches 10/20/21/27 are the
small ui/hook files; the rest are src/, prisma/, scripts/, public/ text.

## Key facts
- Demo login (seeded): dagim.darimo@student.csss.edu.et / comboni2026
- Seed produces: 445 users, 412 students, 28 teachers, 8 news, 8 albums,
  3210 daily attendance rows, 8 conversations.
- The dev server on :3000 (live project) is untouched by all of this.
- The staging tree at `.deploy-prep/repo-stage` has node_modules/.next/db
  leftovers from validation runs — manifests exclude them automatically.
