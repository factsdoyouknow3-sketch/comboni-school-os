# Comboni School OS — Deployment Runbook

## ZCode Sites track — DEPLOYED + VERIFIED 2026-12-05 17:24 +08 (v6.9 solar vivid)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112)
DEPLOYMENT 2129144602999214080 (function version 27, 105.7MB packed / 198.5MB
unpacked / 2227 files): PRISM v6.9 "Solar Vivid" — Student Home DAYLIGHT
pass, per user request "Redesign the student mode home area for daylight
use ... Replace muted tones with rich, high contrast colors ... bold
borders and dynamic fills to match the energy of the dark theme". All
rules scoped :root:not(.dark) in a new v6.9 block at globals.css EOF
(comments get MINIFIED OUT — verify via rule values like #d99006, not
"SOLAR VIVID"). LIGHT changes: hero brighter ivory + golden radial wash
+ 1.5px #d99006 rim + amber bloom; greeting word → sepia #713f12; grade
ink #92400e (via --acc-deep on hero); ring bolder bezel (#b0760e track
rgba(180,83,9,.3)) + 1.5px rim + glow, ATTEND/% → #92400e; capsule warm
cream + 1.5px #e5a30a rim, clock/room/whisper → walnut #7c4a08, status
chips → bold amber keys (weight 800); AVERAGE rich violet dynamic fill
(3 radial washes) + 2px violet rim #7c3aed52 + hotter magenta→violet
rim-glow (::before inset -2px/padding 2px rides the border) + Average
label + %/RECENT 5 → #6d28d9 (NOTE: op-rail-sub carries its own gray —
needs explicit .pr-avg-v7 .op-rail-sub override) + numeral #5b21b6 +
bars stronger gloss/glow; LAST tile rich lavender + 2px violet rim;
DAYS/DUE tile warm peach + 2px orange-rose rim, ink #9a3412; Top 50
hotter gold; archipelago labels → #6b430a. NO text/data/icon changes
(CSS-only). DARK: byte-exact v6.7 preserved (verified computed: 1px
borders, dark grads, default gray ink). Pre-update v6.8 source preserved
at .deploy-prep/src-snapshots/comboni-school-os-src-v6.8-pre-solar.zip;
canonical public/downloads/comboni-school-os-src.zip regenerated = v6.9
(17,798,001B). REBUILD (env restore had wiped node_modules in BOTH
stages — full v6.7 recipe): sync globals.css → repo-stage npm ci →
decode-assets (58+5) → cp db → prisma generate → next build → fresh
assemble (mirror → deploy-stage + .next/static + start.sh + prisma shim
client-cdaf3085a11616f2 real dir + strip map/d.ts + drop pdf-parse/
mammoth, 198M) → /tmp test PORT=3123 VERCEL=1 COMBONI_DB_DIR=/tmp/comboni
preseeded (login+home+zip 206/200/200) → deploy. Verified live: / 200 +
NEW CSS chunk 30h4u2mqe0dup.css (both chunks cmp-match stage byte-exact),
login 200, student home 200 (5062B), zip 206, agent-browser live light:
hero rim #edb80a/#d99006 + avg 2px rgba(124,58,237,.52) + ink #6d28d9
confirmed; dark live = v6.7 values exact; VLM live: "rich saturated
colors / crisp readable typography / bold borders making cards pop ✓"
(noted overlaps = intended offset-ring + detached-capsule design).

## DEV SERVER RECOVERY LESSON (2026-12-05 17:10 +08)
Environment restore killed the :3000 dev server (no process, no dev.log).
Plain `nohup bun run dev &` from a tool shell DIES silently when the shell
call ends (sandbox reaps the process group). FIX that survives across
calls, from the project root:
  setsid nohup bun run dev </dev/null >/dev/null 2>&1 &
(the dev script itself tees dev.log). Verified: boot ~300ms, GET / 200,
login 200, student home 200 w/ live prisma data, v6.8 goldlight + dark
parity + theme toggle OK in agent-browser, 0 console errors. NOTE: the
old keep-alive/supervisor cron jobs (559927, 561000/561003/561261/561264)
were wiped by the restore too — if :3000 is down again, just re-run the
setsid line; do NOT recreate deployment-watcher crons (see lesson 4 below).

## ZCode Sites track — RE-VERIFIED 2026-12-05 16:55 +08 (user asked "update the z.ai web" — no redeploy needed)
Live site still serves the latest local v6.8 state: / 200, both live CSS
chunks (base 18unj7cmqqzh2 + v8 415w7hdqmzzvc) cmp-match deploy-stage
byte-exact, all 10 live-referenced JS chunks cmp-match, login (student)
200 + /api/student/home 200 w/ live data, all 3 /downloads/*.zip 206-range
OK. Main/repo-stage/deploy-stage trees identical on design files
(student-home.tsx + globals.css md5-equal; remaining src diffs are the
known serverless adaptations: boot-debug/diag, db.ts, page.tsx,
auth-gate.tsx, uploads/files routes, upload-dir.ts). Live agent-browser:
light mode shows v6.8 goldlight news card (dual radial gold washes over
cream→honey gradient, 2px #e79c0b border, amber slab shadow + bloom) +
2px gold gallery frame; dark mode keeps exact v6.7 slate card
(v8 rules correctly :root:not(.dark) scoped); VLM light screenshot:
bold bright gold slab + gold-edged frames, no defects (peek-photo edge =
intentional pr-gal-peek-v8). Conclusion: deployed site == latest local
state; nothing to push.

## ZCode Sites track — DEPLOYED + VERIFIED 2026-12-05 10:11 +08 (v6.8 goldlight updates strip)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112)
DEPLOYMENT 2129035945368178688 (function version 26, 105.7MB packed / 198.4MB unpacked /
2227 files): PRISM v6.8 "Goldlight" — Student Home DiscoverStrip (the new-updates
section: gallery card + news card) restyled in LIGHT MODE ONLY, per user request
"make that area's colorings in white mode more bold, more lights, more attractive".
All rules scoped `:root:not(.dark) .pr-*-v8` so dark mode keeps its exact v6.7 look
(verified live: dark card bg + veil rgba(15,17,21,.45) unchanged). Changes: news card →
bold sun-drenched golden slab (dual radial gold washes over cream→honey gradient,
2px #e79c0b border, amber slab shadow + colored bloom, brighter 40%-wide sheen sweep);
news gem → supersaturated glossy gold crystal; NEWS label → deep amber #92400e;
headline → bronze ink #7c2d12; category chip → solid gold pill (white text); gallery
card → 2px gold frame + amber under-glow, warm golden-dusk veil gradient (replaces
flat neutral shade), brighter gold Gallery chip, gold-edged peek photo; deck plates →
golden; section gets ambient gold bloom. No text/label/icon/data changes. Files
changed (2): student-home.tsx + globals.css (v6.8 block at EOF, after v6.7 block).
Canonical zip regenerated from MAIN tree (full-res photos, 17MB — NOT from
repo-stage, whose decoded assets are 420px downscales): public/downloads/
comboni-school-os-src.zip = v6.8 source; before/after-redesign pair untouched
(pre-v6.8 source preserved in both canonical-old copies + after-redesign zip).
Rebuild: sync 2 files → repo-stage decode-assets + prisma generate + next build →
fresh assemble (standalone mirror → deploy-stage + .next/static + start.sh +
prisma shim + strip maps/d.ts + drop pdf-parse/mammoth + add 3 zips) → /tmp test
on PORT=3123 (GOTCHA: a stale v6.7-era next-server was still bound to 3123 and
answered with login:500 — kill pid, confirm `ss -tlnp` empty, THEN start) →
deploy. Verified live: / 200, login 200, student home API 200, v6.8 rules in
served CSS chunk 415w7hdqmzzvc.css (chunk 18unj7cmqqzh2.css = base, no v8),
/downloads/comboni-school-os-src.zip 200 @ 17,796,656 bytes, live agent-browser:
light golden card + gold frame geometry OK, dark parity OK; VLM confirms bold
bright gold surfaces, no defects.

State: EXECUTING (2026-12-05). PRIMARY TRACK = ZCode Sites deploy
(site-deploy skill) — the user explicitly demanded "deploy the website and
give me the link"; ZCode Sites is the only fully autonomous path (GitHub
fork attempts x3 returned approval wrappers that never completed; repo
creation is 403-blocked). GITHUB TRACK (deferred, still valid): if the user
creates `factsdoyouknow3-sketch/comboni-school-os` (Public + README), or a
Spoon-Knife fork appears, run the original runbook below (adapt REPO in
sweep-verify.mjs + raw URLs to the actual repo name first).

## ZCode Sites track — DEPLOYED + VERIFIED 2026-12-05 09:38 +08 (v6.7 ivory relief)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112)
DEPLOYMENT 2129027467110703104 (function version 25, 105.7MB packed /
198.4MB unpacked / 2227 files): PRISM v6.7 "Ivory Relief" Student Home
redesign — hero reshaped to one 28px ivory super-ellipse with two
translucent SVG ribbon waves (bottom-left thick-at-corner + broader right
diagonal arcing behind the gauge), gold top rim + 0 12px 28px
rgba(180,130,40,.14) shadow, crest + sparkles + rays/floor removed; date
pill → embossed metallic-gold 999px capsule w/ chevron; name → bronze-gold
gradient text (drop-shadow relief); attendance → sculpted 3D bezel SVG
(halo arcs, recessed well, glossy amber arc, top specular); what's-next
strip → DETACHED 14px-below stadium capsule (32px) w/ amber squircle +
chevron action key; AVERAGE → 26px lilac slab w/ violet-pink rim glow
(::before mask-composite), purple bottom-right wave, violet jelly gem,
5 glossy capsule bars (plum/amber/steel/sage/orchid), RECENT 5 chevron;
LAST → 24px lavender + magenta gem + Chemistry chevron; DAYS → 24px peach
+ ruby gem; top50-fab → 999px metallic-gold pill. Full dark-mode parity.
Files changed (2): student-home.tsx + globals.css (v6.7 block at EOF).
GOTCHA fixed: .dark override of a background-clip:text class must
re-declare -webkit-background-clip/background-clip AFTER its background
shorthand (the shorthand resets clip to border-box → dark name rendered
as a solid gold bar). NEW: public/downloads/ now ships 3 zips (canonical
= after, plus -before-/-after-student-home-redesign named copies, each
17MB, valid full-source snapshots; before-zip student-home md5
a6faeab58994fbcd5adccd73adf0e243 verified byte-exact post-download).
Rebuild (FULL — stage node_modules had been wiped by an env restore):
sync 2 files → repo-stage npm ci → decode-assets → cp db → prisma
generate → next build → fresh assemble: rm -rf deploy-stage; cp -a
repo-stage/.next/standalone/.deploy-prep/repo-stage/. deploy-stage/ (the
tracing-root mirror IS the stage: server.js + .next/{server,node_modules}
+ traced node_modules + src/public/db all inside it) + cp .next/static →
deploy-stage/.next/static + restore start.sh → prisma shim
(.next/node_modules/@prisma/client-cdaf3085a11616f2 symlink → tiny real
dir: default.js + package.json only) → strip *.map/*.d.ts → drop
pdf-parse+mammoth → add zips → /tmp test (PORT=3123 via start.sh, VERCEL=1
auto) → deploy. Verified live: / 200 + NEW CSS chunk 2zqhl21rl2eud.css
(old 1u2acztw21wzu retired) with v6.7 rules; login + student home + teacher
home 200; all 3 /downloads/*.zip 206-range + full GET valid; live agent-
browser geometry = local (hero 358x214, capsule 14px below, 5 bars, top50
pill) in light AND dark; VLM confirms all v6.7 surfaces + name gradient
text readable. Bottom-dock overlap = pre-existing design (unchanged).

## ZCode Sites track — DEPLOYED + VERIFIED 2026-12-05 07:21 (v6.6 one-pill header)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112)

RE-VERIFIED 07:33 (user asked "update the z.ai web" — no redeploy needed):
local trees (main src + repo-stage + deploy-stage) all carry the same v6.6
state, live site byte-identical (CSS chunk 1u2acztw21wzu.css cmp-match, all
10 live-referenced JS chunks cmp-match stage), login + student home API +
PWA assets 200, agent-browser geometry re-confirmed on BOTH interfaces:
student pill 181×40 y=8 + search 256×40 y=8 (6px gap, one 40px rail, DD
badge inside pill), teacher identical (MY badge), mobile 390px pill 162×40,
VLM screenshot check: single left pill (crest + COMBONI OS wordmark +
account badge) + same-height search bar w/ Ctrl K chip on both roles.
Conclusion: deployed site == latest local state; nothing to push.
DEPLOYMENT 2128993083897237504 (51.6MB packed / 139.3MB unpacked / 2224 files):
redesigned global header — ONE left-aligned brand pill enclosing crest +
COMBONI OS wordmark + account avatar (hairline divider between brand and
account), 40px height rail shared with the adjacent search bar (moved to
sit right of the pill on desktop, rounded-full + Ctrl K chip), all action
keys (console ☰, search, theme, bell) on the same 40px pill rail; ≤359px
pass shrinks pill + keys to a matched 36px rail (PRISM v6.6 in
globals.css, replaces the v6.5 grid block). Same header for every role —
student/teacher/director/guardian. Changes: shell.tsx (topbar block +
ThemeToggle), global-search.tsx (variant prop: desktop|mobile|all, triggers
restyled), globals.css (v6.6 block). Rebuild: minimal-diff from v23 stage —
sync 3 files → build in repo-stage → swap .next/server + .next/static +
manifests + server.js (shim hash client-cdaf3085a11616f2 UNCHANGED) →
strip map/d.ts → /tmp test (PORT=3123, VERCEL=1, COMBONI_DB_DIR pre-seeded
with db copy — the /tmp/comboni dir MUST exist + contain custom.db before
boot or every db query 500s) → deploy. Verified live: / 200 + new CSS
chunk 1u2acztw21wzu.css; v6.6 rules in served CSS; login + student home
200; agent-browser live geometry = local (desktop pill 181×40 y=8, search
256×40 y=8 adjacent 6px gap; mobile 390px all keys 40px single rail).
NOTE: auth header for API curl tests is x-session-token, NOT Bearer.

## ZCode Sites track — superseded (v6.5, 2026-12-05 06:51, deployment 2128985575614926848)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112)
DEPLOYMENT 2128985575614926848 (function version 23, 51.6MB packed / 139MB
unpacked / 2224 files): adds PRISM v6.5 topbar breathing room — MY badge
shrunk (34/30→32/26px), crest 26→22px shrink-0, brand text responsive
12.5/13.5/15px nowrap, fixed grid gutters, ≤359px ultra-narrow safeguard
(Fold/iPhone SE). Applied uniformly to student/teacher/director modes.
Rebuild procedure used (minimal-diff from known-good stage): sync 3 changed
src files → next build in repo-stage → replace ONLY stage .next/server +
.next/static + manifests + server.js (keep stage .next/node_modules with
tiny real shim client-cdaf3085a11616f2 — hash unchanged — and keep root
node_modules) → strip *.map/*.d.ts → test from /tmp (PORT=3123) → deploy.
Verified live: / 200 + HTML references new CSS chunk 1fzdaj7az6am4.css
(old 00j8tst26qxsj.css retired); v6.5 topbar rules in served CSS; login
(student+teacher) 200; student/teacher home APIs live data; PWA
manifest+sw+icons 200; agent-browser live geometry = local (badge→crest
50px, brand→search 10px @390px); Daylight ink still static (anim none,
bg none); Evening untouched. SW is network-first — no stale-cache risk.

## Previous deployment 2026-12-05 05:36 (superseded by v23, kept for history)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112)
DEPLOYMENT 2128966467749601280 (function version 22, 51.6MB packed / 139MB
unpacked / 2224 files): Daylight-Ink styling pass + full PWA support.
Verified live: GET / 200; login returns token; /api/student/home live data;
manifest.webmanifest + sw.js + 4 icon files 200 (correct MIME types);
service worker REGISTERED + ACTIVE on the live domain; offline reload serves
the app shell; Daylight = static ink (anim none, bg none), Evening = holo
shimmer (pr-holo 4.6s). Stage lives at .deploy-prep/deploy-stage (rebuilt
from repo-stage with: npm ci → decode-assets → prisma generate → next
build (NO VERCEL env) → copy mirror tree .next/standalone/.deploy-prep/
repo-stage → + .next/static + start.sh + db/custom.db → prisma shim symlink
→ tiny real dir → strip *.map/*.d.ts → drop pdf-parse+mammoth). PWA install:
Chrome/Android "Install app", iOS Share→Add to Home Screen, desktop install
icon. Login: dagim.darimo@student.csss.edu.et / comboni2026.

## OLD STATUS 2026-12-05 02:05 (RESOLVED — kept for context)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112).
GET / = 200 (static shell since build 7). ALL API routes = bare 500/0-byte
instant = UNCAUGHT IMPORT-TIME CRASH (platform eats it; / is static so it
survives). Local builds are 100% healthy.
Diag v3 (live deployment 2128907227974524928) PROVED in the cloud:
cwd=/app, VERCEL=1, COMBONI_DB_DIR=/data/comboni (start.sh bounded probes
WORKED, /data IS writable, db copied), engine-dlopen OK, node v24.22.
So the crash is in constructing/loading the real route chain, not fs/env.
Diag v4 (BUILT + staged at .deploy-prep/deploy-stage, NOT yet deployed —
quota 3002): guarded-requires the REAL compiled route chunks
(.next/server/app/api/auth/login/route.js etc.) + constructs a real
PrismaClient → will print the EXACT cloud error. Deploy it (quota slots
free as earlier failures age), read /api/diag, fix per its output, verify
login (dagim.darimo@student.csss.edu.et / comboni2026), then remove the
probe build if desired. bun.lock STILL renamed bun.lock.hidden. Cron
"Comboni site-fix deployer" (562747, 10 min) continues autonomously and
self-deletes on success.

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
3. Create branches `batch-01` … `batch-25` from `main` (`create_branch`).
4. Launch 25 subagents (general-purpose, parallel waves of ~8) — see the
   subagent prompt template below. Each: push its manifest files to its
   branch, then byte-verify each file via raw.githubusercontent curl+cmp,
   retry failures (re-read + re-push that file, max 3 attempts).
5. After all subagents: `bun .deploy-prep/sweep-verify.mjs batch-NN` for
   each branch (authoritative check). Fix any persistent failures with
   targeted re-pushes.
6. Merge sequentially: `create_pull_request(head=batch-NN, base=main)` +
   `merge_pull_request(pullNumber, squash)` for NN = 01…25.
7. `bun .deploy-prep/sweep-verify.mjs main` → must print ALL EXACT
   (300 files: 16 root + 284 batch, 25 batches).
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
25 batches (batch-01 … batch-25), 284 files, 4.4MB text total + 16 root
files pushed separately. Batch manifests: `.deploy-prep/batches/*.json`
(regenerated 2026-12-05 after the PWA additions — they exactly mirror the
repo-stage tree minus exclusions). The 63 b64 assets (58 school photos +
5 PWA icons) decode to public/school + public/icons at build time.

## Key facts
- Demo login (seeded): dagim.darimo@student.csss.edu.et / comboni2026
- Seed produces: 445 users, 412 students, 28 teachers, 8 news, 8 albums,
  3210 daily attendance rows, 8 conversations.
- The dev server on :3000 (live project) is untouched by all of this.
- The staging tree at `.deploy-prep/repo-stage` has node_modules/.next/db
  leftovers from validation runs — manifests exclude them automatically.

## ZCode Sites deployment — LIVE (Dec 5)
The user wanted a link without manual steps; GitHub repo creation is blocked
(403) and the Vercel MCP is read-only, so the app was deployed to ZCode
Sites instead: https://comboni-school-mtg7.zai-ai.site (site id
2128883228569690112, display name "Comboni School OS"). Login works,
verified end-to-end (student home API returns live seeded data).

### Hard-won lessons (KEEP for redeployments)
1. **Packer realpath-cycle guard**: the ZCode packer follows symlinks but
   skips dirs whose realpath was already visited. Turbopack standalone
   emits `.next/node_modules/@prisma/client-2c3a283f134fdcb6` as a SYMLINK
   to `node_modules/@prisma/client`; `.next` sorts before `node_modules`,
   so the target is visited first and the REAL `@prisma/client` is skipped
   from the package -> every db route 500s in the cloud but works locally
   (the parent project's node_modules masked it). FIX: replace the shim
   symlink with a tiny REAL dir containing just `default.js` +
   `package.json` of @prisma/client (NOT a full copy — a full copy bloats
   the package and the instance swap then fails, leaving a stale version
   live). Also: never test a stage from inside the project tree — copy it
   to /tmp first (parent-node_modules masking invalidates local tests).
2. **Slim the stage**: strip `*.map`, `*.d.ts`/`.d.mts`/`.d.cts`, drop
   pdf-parse/mammoth (one admin route degrades gracefully). Target <200MB
   unpacked.
3. **Rate limit**: 10 deployments/hour INCLUDING rejected attempts — do
   not retry in a loop; wait ~25 min of silence.
4. **No cron watchers**: the "Comboni deploy auto-resume" watcher (deleted,
   job 562595) raced this work for hours — deploying, rewriting start.sh,
   committing (af41461). Never create scheduled agent turns for this
   project again.
5. Boot-debug diagnostics route: GET /api/boot-debug returns env + prisma
   file listings + a live db probe as JSON. Keep it until the Vercel
   deployment replaces this one.
6. The keep-alive/supervisor crons from earlier sessions (jobs 559927,
   561000/561003/561261/561264) only manage the local dev server on :3000
   — leave them alone.

### Rogue changes needing review before the Vercel push
The watcher committed af41461 + left uncommitted edits in
.deploy-prep/repo-stage (page.tsx, auth-gate.tsx, db.ts, upload-dir.ts,
next-env.d.ts modified; bun.lock deleted; package-lock.json added). Review
them file-by-file before running the GitHub batch push.
