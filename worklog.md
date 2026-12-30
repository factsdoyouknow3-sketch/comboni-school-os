# Worklog

## 2026-12-28 — Download gate v3: linework stripped, wordmark raised, compact CTA

**Task**: follow-up on the Art Deco gate — remove ALL borders/gold lines from the background (keep the textures), move the "Comboni OS" wordmark up, shrink the Download App button and seat it right below the title for a perfectly proportional phone view.

**What was done**

1. **Removed** (all background linework): double-line champagne frame + stepped ziggurat corners, four corner ray fans, the three-arc deco arch — ~150 lines deleted. **Kept**: midnight-navy radial canvas, marble veining, film grain, gold dust sparkles, soft vignette.
2. **Composition retuned**: title raised to upper-middle (center ≈37% on 390×844 via `pb-36`, relaxing to `pb-24` from `md:` so desktop centers the button at ≈49%); CTA compacted 62→54px tall / 335→240px wide (icons 24→20, label 17→15px, gap 12→10), sitting `mt-7` directly beneath the wordmark with its center at ≈46% — just above mid-screen. Button styling (navy gloss, double champagne border, warm glow, halo, DOWNLOADED morph) untouched; both states share identical dimensions.
3. **Dev-tooling gotcha**: after the edit, Tailwind dev stopped emitting the `w-[min(…)]` candidate (rule absent, button fell back to content width) although the same syntax works in production — CTA width is now inline (`width: min(64vw, 240px)`) on both button states, deterministic in dev and prod.
4. **Push fix**: a stale local backup commit (`89b54c1`, 122MB `.reset-backup` tar) was blocking `git push` on GitHub's 100MB pre-receive limit — rebased the gate commit onto `origin/main`, dropping the backup commit (its only other change — local removal of `CODE_ENC_KEY` from `.env` — was thereby restored to the canonical tracked state).
5. **Verification**: eslint clean; production build passes; QA at 390×844 / 360×680 / 1280×800 — DOM-measured, zero overflow, everything centered, 28px title→button gap; VLM SHIP (phone clean & proportional, no borders/lines anywhere, live verdict SHIP).
6. **Deployed**: `d66f7ce` → `dpl_FbwW2T19LDfWRRgtCNUkFuJ7LK3x` READY; live-verified on https://comboni-school-os.vercel.app (title 37%, button 240×54 at 46%, no overflow, favicon.ico 200).

## 2026-12-28 — Download gate: luxury Art Deco edition (navy + champagne gold); favicon.ico

**Task**: redesign the download screen from dark-purple to a luxury midnight-navy + champagne-gold Art Deco UI, swap the favicon to the school crest, redeploy.

**What was done**

1. **`download-gate.tsx` — full visual rebuild**: midnight-navy radial canvas (#0E1B33 → #050914) with turbulence-displaced marble veining + tiled feTurbulence film grain; twinkling gold dust sparkles (upper-right / lower-left); fine gold linework — corner ray fans at all four corners plus a three-arc symmetrical arch with stepped plinths crowning the title; double-line champagne border with stepped ziggurat corners and outer dark vignette. Title: Fraunces serif, metallic champagne gradient, dark drop shadow. CTA: glossy dark-navy pill — top specular sheen, double gold border, warm gold glow, bare gold tray icon, off-white sans label. Removed per spec: crest + rounded box, subtitle, "Continue in browser" link, FREE/OFFLINE footer, all purple/lavender/flat-black. Install/skip behavior unchanged.
2. **Font fix discovered en route**: the `.font-fraunces` helper resolves `--font-serif`, which lives in Tailwind `@theme inline` and is never emitted as a real custom property — every user of that class silently falls back to sans. The gate now sets `font-family: var(--font-fraunces), Georgia, serif` inline.
3. **`install-help-sheet.tsx`** restyled to match (navy card, gold icon chips, champagne "Got it" pill, fine gold inner line).
4. **Favicon**: real multi-size `public/favicon.ico` (16/32/48, from the crest app icon) — `/favicon.ico` previously 404'd, so browsers requesting it directly had no tab icon. Now HTTP 200.
5. **Sandbox-recycle recovery**: a mid-session platform recycle reverted `.git` to a stale pre-clone lineage; the Art Deco commit was rebuilt cleanly on top of `origin/main` (mixed reset + surgical staging — .env with live secrets and skill-file churn deliberately NOT committed).
6. **Verification**: eslint clean; QA at 390×844 / 1280×800 / 320×568 — no overflow, no clipping, help sheet opens+closes, installed-visit skip intact; VLM SHIP (gate 9/10, sheet clean, desktop clean). Production build passes.
7. **Deployed**: `17d603a` → deployment `dpl_2FVayF9D5axCrubpYwNhWfSaHp6h` READY; live-verified (CLEAN_ARTDECO, VLM SHIP, favicon 200).

## 2026-12-28 — Pre-onboarding Download App gate (deployed to Vercel)

**Task**: move the PWA install CTA off the onboarding screen and put a much bigger, more attractive DOWNLOAD APP button in front of it — and skip that new screen entirely for visitors who already have the app.

**What was done**

1. **`src/components/onboarding/download-gate.tsx`** (new): the first screen a fresh visitor sees — Comboni OS gradient wordmark, the real 512px home-screen icon floating in a violet halo with a specular sweep, and the hero CTA: a 64px obsidian-black capsule (`#1B1B22→#060608` gradient) with a five-layer shadow stack (deep stage + mid contact + violet aura + inset top specular + inset bottom depth), violet-lit icon chip, shimmer ribbon, breathing halo, spring press. Chrome/Edge native prompt on click; iOS/desktop get the centered **InstallHelpSheet** (`install-help-sheet.tsx`, new) with per-platform steps. A real install → emerald DOWNLOADED morph → auto-continue into onboarding. "Continue in browser →" escape hatch + "FREE · HOME SCREEN APP · WORKS OFFLINE" microcopy.
2. **`auth-gate.tsx`**: gate renders BEFORE the onboarding, once per session (`comboni-download-gate-done` sessionStorage, mirroring the onboarding semantics). Skip decision frozen at first client render via new **`isAppInstalled()`** export in `use-pwa-install.ts` — standalone PWA or `comboni-os-installed` in localStorage ⇒ the link opens straight into the onboarding, gate never renders.
3. **`onboarding-screen.tsx`**: corner DOWNLOAD APP capsule removed (file `install-app-button.tsx` deleted, logic absorbed into the gate); header is now safe-area aware.
4. **Verification**: eslint clean; agent-browser E2E at 390×844 — fresh → gate → continue → onboarding with no install button in the a11y tree; installed flag → reload → straight to onboarding; manifest+SW blocked context → instruction sheet opens and closes; desktop 1280×800 balanced. VLM SHIP verdicts (gate 8.5/10, sheet 8.5/10, content centered). Production build passes.
5. **Deployed**: pushed `c2e584e` → `scripts/vercel-deploy.py` (new: POST /v13/deployments gitSource + repoId, polls to READY) → deployment `dpl_Es5u3NR9MWrBTtiRUTbFccbj8cda` READY. Live-verified on https://comboni-school-os.vercel.app: fresh visit → GATE_LIVE, continue → ONBOARDING_CLEAN, installed flag → INSTALL_SKIP_WORKS.

## 2026-12-28 — Director Mode home v9: complete jewel-glass + champagne-rim overhaul

**Task**: Full UI/UX reinvention of the Director home per a 13-section spec — glossy jewel-glass + champagne-rim skeuomorphic OS interface with exact Light/Dark parity, zero functional regressions.

**Delivered**

1. **Design system** (`director-glass-home.css`, complete rewrite, `dj-*` namespace, ~1,100 lines):
   - Tokens on `:root`/`[data-theme="light"]` + `.dark`/`[data-theme="dark"]`, 240ms theme morphing; registered `@property` tile colors.
   - Light: `#F6F3EC` ivory base + champagne/ice-lavender/emerald-sage ambient pools + 2.8% overlay grain. Dark: `#090C14` obsidian + cobalt/amethyst/amber pools + 3.8% soft-light grain.
   - Champagne rim system (145° gradient frames, inner specular line), jewel-tile anatomy (specular band, bottom bounce reflection, sparkle glints, pointer-tracked `--mx/--my` glow, one-shot sheen sweep, `scale(0.972)` press physics), 3D glass sphere icon wells, frosted sub-pills, staggered mount (260ms / 35ms step), full `prefers-reduced-motion` collapse, GPU-only motion.
2. **Deck component** (`director-home.tsx`, rewrite): Executive Glass Pass hero (faceted `JewelOrb` avatar w/ theme-aware facet tokens, champagne identity ring, white AT monogram; plum `#231942` light / white dark heading; tabular meta; embossed emerald-teal Verified pill). Bento: Students (sapphire, LIVE "422 Active" pill from `/api/admin/dashboard`), Teachers (amethyst), Add (honey-gold + Quick Entry), Results (ruby), School Activity (emerald ECG). Editorial: Latest News (indigo-violet, compact frosted badge, coral unread dot, truncation-proof header, See All pill, headline, embossed gold trophy, dots) + Gallery (bronze, 2 recessed photo frames, dots). Row 4: Audit (teal capsule) + Year End (violet capsule). All nav targets, aria labels, real data hooks preserved.
3. **Jewel chrome** (`director-chrome.tsx`, new): brand capsule (crest · COMBONI OS · hairline · AT jewel pill → me-hub) + four convex glass orbs — menu (drawer, lg:hidden), search (GlobalSearch promoted to an orb at every width via scoped CSS), CSS-driven theme toggle (hydration-safe), bell with spec-anchored badge (`-top-1 -right-1 min-w-[18px] h-[18px] tabular-nums`, champagne outer ring). Floating dock: glass capsule, `pb-[calc(10px+env(safe-area-inset-bottom))]`, amber-gold active pill via framer-motion `layoutId`, Chat badge anchored to the icon.
4. **Shell integration** (`shell.tsx`): `deckHome` mounts DirectorTopbar/DirectorDock; every other module keeps the standard chrome.
5. **Bug fixes per spec §0**: "Latest News"/"Gallery" truncation eliminated (compact header furniture, measured fit: news row 22px slack, gallery 6px at 390px); sub-pills inset from rounded corners; light-mode topbar edge bleed removed (champagne hairline, no dark border).
6. **Hydration fix (new + pre-existing)**: my initial JS-conditional theme icons caused SSR mismatch — replaced with CSS `dark:` visibility toggling; hero date/semester spans got `suppressHydrationWarning` (timezone-safe). Verified clean reload in both persisted themes.

**Verification**: agent-browser E2E at 390×844 + 1280×800 — Students→Roster, See All→feed, menu→ConsoleDrawer, search→CommandDialog, dock tabs, theme toggle ×2 states, badge anchoring measured in-DOM (18px, no clipping). VLM final acceptance: **SHIP — 9.5/10 on all four shots** (light/dark × mobile/desktop), exact parity, zero truncation/clipping, champagne rims + amber dock pill confirmed. Remaining `Encountered a script tag` console notice is pre-existing on the login screen (unrelated surface). Lint: only pre-existing warnings/errors in untouched files.

**State**: committed + pushed as the v9 deck. Standard chrome untouched for all other roles/modules.

## 2026-12-27 — Fresh-sandbox deployment from GitHub

**Task**: Start fresh — clone `factsdoyouknow3-sketch/comboni-school-os` (HEAD `1563cce`, "Director home v8: premium hybrid-morphism satin deck") into this sandbox and make it run.

**What was done**

1. Cloned the repo (410 MB incl. 256 MB git history) into `/home/z/my-project`, replacing the previous project state. Kept `node_modules` (deps nearly identical; only `@dnd-kit/modifiers` added).
2. `bun install` → resolved Next.js **16.5.0**; `bunx prisma generate`.
3. **Fixed the shipped DB**: the repo's `db/custom.db` snapshot predated the current `prisma/schema.prisma` — `Teacher.address / education / emailsJson / phonesJson` etc. were missing (`P2022` error on `/api/auth/demo-accounts`). Ran additive `prisma db push` → fixed. No data loss (422 students, 28 teachers intact).
4. Dev server runs under the MCP process tree (`POST localhost:12600/mcp`, `tools/call` Bash, `cd /home/z/my-project && bun run dev > /dev/null 2>&1`, timeout 999999999) — port 3000, clean `dev.log` after the one pre-fix 500.
5. **E2E verified with agent-browser (390×844)** — all five tiers:
   - Student (Dagim): Home / Subjects / Report / News coverflow (9 stories) / School hub / Chat / Me passport.
   - Teacher (Yonas, TC-0002): Cockpit, Marks (4 Physics classes), Teaching Deck, MENTOR AI (live answers).
   - Director (Aba Teshale): v8 satin-deck home, 9 cards.
   - Super Admin (Sr. Lucia): same deck + Control Room + Roster (422).
   - Guardian (Ejigu Lema): Family Porch, 3 children, attendance/average stats.
   - Public: Class Timetable browser (no sign-in) works.
   - VLM visual check: all renders clean; the only "overlaps" are designed floating elements (Top 50 pill, scroll-under-nav dock).
6. **GitHub credentials saved for future pushes** (repo is public — token must never be committed):
   - Embedded in `.git/config` remote URL (pushes work directly).
   - `.repo-credentials` file (gitignored) at project root + copy at `/home/z/.comboni-github-token`.
7. Purged 177 stale sessions from the DB, committed `962baf8`, **pushed to `main`** — push flow confirmed working (`1563cce..962baf8`).

**State**: running clean on port 3000; git clean; ready for future upgrades (push with `git push origin main`).

## 2026-12-28 — Vercel + Neon Postgres production deployment

**Goal**: deploy the app to Vercel through GitHub, with Neon Postgres (project "Comboni" `floral-butterfly-74245712`, org `org-raspy-truth-33830164`), Gemini and Pusher wired in. Live at **https://comboni-school-os.vercel.app** (project `prj_DNnSi1oi1afSKawWmZOODirG51I8`).

**What was done**

1. Synced sandbox to `origin/main` (113 commits behind; the repo already carried the Vercel prep: Gemini adapter, Pusher realtime + `/api/pusher/auth`, Vercel-safe build, `scripts/vercel-setup.py`, Cloudinary skills).
2. **Neon setup via the official flow** — `npm i neon` (v9.25.0, API host is now `console.neon.tech/api/v2`) + `neon init -y --no-agent-setup --no-config --org-id … --project-id …`; pulled `DATABASE_URL` (pooled) + `DATABASE_URL_UNPOOLED` into `.env`.
3. **SQLite → Postgres migration**:
   - `prisma/schema.prisma` provider `sqlite` → `postgresql`; `prisma db push` against the direct endpoint.
   - `scripts/migrate-sqlite-to-neon.ts`: DMMF-driven, deferrable-FK single-transaction load with orphan repair — **48,113 rows / 39 tables**, 53 dangling `Result.assessmentId` rows dropped (dead data pointing to deleted assessments), DateTime epoch-ms conversion, sequences reset. All count checks pass (456 users, 450 sealed codes, 422 students, 29,154 attendance).
   - `src/lib/db.ts`: Postgres URLs bypass the SQLite-copy logic on Vercel; query logging serverless-reduced to errors (was leaking query params into platform logs).
4. **.env productionized** (`scripts/set-deploy-env.py`): pooled URL + `pgbouncer=true&connection_limit=1`, `PG_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, Pusher 5 vars. `.env` itself stays uncommitted — it now holds live secrets.
5. **Deployment fix**: first deploy (build OK) died at "Deploying outputs…" — the `outputFileTracingIncludes` + a dynamic `path.resolve()` in `api/admin/ai` whole-project-traced the repo (`.deploy-prep` 99 MB, zips, gallery) into every lambda. `next.config.ts` now swaps includes → `outputFileTracingExcludes` on VERCEL (Z.ai standalone packaging unchanged). Also refreshed `comboni-school-os-src.zip` and dropped two stale snapshot zips (34 MB).
6. **Deployed production from GitHub** (`POST /v13/deployments`, `gitSource` + `repoId 1503299986`): commit `c0d9660`. Env vars pushed with `scripts/vercel-setup.py` (11 vars incl. `CODE_ENC_KEY`).
7. **End-to-end verified live**: homepage 200; `/api/news` correctly 401s without auth; temporary sealed-code user inserted → live login 200 → authenticated `/api/bootstrap` serves real 2026/27 data → cleanup. Source zip, manifest, robots all 200 on the CDN.

**Notes / follow-ups**

- The GitHub repo is **public** and the historical `.env` (with `CODE_ENC_KEY`) is committed — consider making the repo private or rotating the key (rotation re-seals all codes).
- Pushes to `main` do NOT auto-deploy yet — connect the repo in Vercel → Project → Settings → Git for one-push deploys (until then: trigger via API).
- File uploads on Vercel are instance-local (reset on cold start, documented) — Cloudinary is the fix: skills are installed; the Asset Management MCP needs connecting on the Plugins page + OAuth (agent cannot self-register MCP servers).
- The Z.ai preview (`comboni-school-mtg7.zai-ai.site`) still runs the old SQLite build — its data has now diverged from Neon; decide which home stays canonical before users create new records on both.

## 2026-12-29 — Download gate v4: crest above wordmark + expanded gold dust (deployed)

**Goal**: per user — add the school logo above the "Comboni OS" wordmark (proportional, not big), noticeably more small golden animated dots at an "attractive, not excessive" level, keep the clean borderless canvas, verify the onboarding screen carries no download UI.

**What was done**

1. `src/components/onboarding/download-gate.tsx`:
   - Crest: the real Comboni crest (`/school/logo.png`, transparent PNG) floating above the wordmark — height `clamp(96px, 13.5dvh, 124px)` (~2.5× title height), gentle perpetual y-drift (5.6s cycle), entrance beat ahead of the title/button sequence.
   - Breathing champagne halo behind the crest (blur-feathered radial, no visible ring) + deep navy drop-shadow so the white shield is seated.
   - Gold dust: 12 corner motes → 29 canvas-wide twinkle dots (upper band, side rails, crest flanks, full lower band; denser at edges, clear air around the focal stack) + 7 four-point star flares (cross-needle spans with bright cores).
   - Rhythm: optical center ~45% viewport height; title→CTA gap widened so the button feels "presented".
   - Button styling/colors/borders untouched, as required.
2. **Screenshot QA (agent-browser + vision)**: 390×844 mobile scored 9/10, 1280×800 desktop 8.5/10; pixel-measured the stack (gaps 50/46px, center 44%) and rebalanced once after first VLM pass. Onboarding screen re-verified: no Download/Downloaded UI (a11y snapshot + vision).
3. Build: `next build` compiled successfully (turbopack pool error if dev server is running — stop dev before `next build`).
4. Commit `62e0aa5` pushed to `main`; Vercel deploy `dpl_PWNFcAkFwD317MqUVoMwhdiQbxZS` READY; **live verified at https://comboni-school-os.vercel.app** (fresh session shows crest + title + button + sparkles, no defects).

**Gotcha worth remembering**: the Edit/MultiEdit tool hit torn-write races this session (a lost `}` in a JSX comment surfaced as a phantom parse error two lines away; two state-declaration lines briefly showed truncated). After any MultiEdit, re-read the exact bytes (`od -c`) before debugging logic.

## 2026-12-29 — Dark-mode default + jet-black monochrome download gate (deployed)

**Goal**: per user — (1) app must open in dark mode on first visit (user may change later), (2) the gate screen recolored from blue-with-textures to black-with-textures, white "Comboni OS" title with shadows, white/black "Download App" button.

**What was done**

1. `src/app/layout.tsx`: `defaultTheme="light"` → `"dark"` — fresh visitors get dark; explicit user toggles persist via next-themes localStorage (all `setTheme` calls are user-initiated, verified). Live: html class renders `dark` with no stored preference.
2. `download-gate.tsx` — Art Deco monochrome edition (applied via `scripts/restyle-gate-mono.py`, 40+ exact-string edits):
   - Canvas navy → jet-black radial (#131313 → #020202); marble veins retinted silver (#3D3D42) / black; vignette + film grain kept; golden dust kept as the accent color.
   - Title: champagne gradient → moonlit ivory white (gradient #FFFFFF → #C2C2C8) with silver aura (`drop-shadow(0 0 26px rgba(255,255,255,.10))`) + crisp dark shadow.
   - Button: glossy navy/gold → glossy ivory pill, jet-black label + tray icon, double black border, white breathing halo. Downloaded morph likewise ivory/black. Interaction logic untouched.
   - Gold dust brightened (warmer core, deeper opacity range 0.18–1, stronger glow) and densified in the lower half + side rails (+8 motes, 2 more star flares → ~37 dust + 9 stars).
3. `install-help-sheet.tsx`: monochrome restyle — black card, white border/title/icons, white "Got it" pill with black text.
4. QA: mobile 390×844 (8.5/10) + desktop 1280×800 (9/10) vision reviews; help sheet pixel-verified (white pill found, 0 blue-dominant pixels); SW unregister + route-abort used to force the sheet; login screen dark verified (html class `dark`).
5. Commit `8b99591` pushed; Vercel `dpl_CeqjPjuxopEDw9uuRCrturth9vmw` READY; **live verified at https://comboni-school-os.vercel.app** (black canvas, white title, white/black button, gold dust, crest — all confirmed on production).

## 2026-12-29 — Production role-corruption repair + speed + code-generator prefix (deployed)

**Goal**: user-reported production defects — (1) Teachers sign-in says the code is not correct, (2) clicking Directors opens STUDENTS mode, (3) everything loads slowly. Plus: verify code generation, sign-in for every role, Neon link, Gemini/Pusher wiring.

**Root cause** (found by direct inspection of the production Neon DB): the SQLite→Neon migration had written **every one of the 456 `User.role` values as STUDENT** — no TEACHER/DIRECTOR/ADMIN/GUARDIAN existed at all. Teacher code sign-in failed the role check (401 "code is not correct") and the Director account logged into the student shell. The sealed codes and codeHash values themselves were correct (crypto verified end-to-end).

**What was done**

1. **Repaired the roles in production** (`scripts/repair-roles.ts`, against the SQLite source of truth by email, backup snapshotted to `scripts/.role-repair-backup.json`): 34 staff roles restored (1 SUPER_ADMIN, 1 ACADEMIC_ADMIN, 1 DIRECTOR, 17 TEACHER, 11 CLASS_TEACHER, 3 GUARDIAN) + 3 ARCHIVED student statuses. Verified live: teacher code login 200, director email login → Director home, student code login 200, guardian email login 200, super-admin email login 200.
2. **Speed — the big fix was geography**: the serverless function region was `iad1` (US East) while Neon is `aws-eu-central-1` — every query paid a transatlantic RTT and `/api/auth/demo-accounts` took **5–9.4s even warm**. Moved the project's `serverlessFunctionRegion` to **`fra1`** (PATCH /v9/projects) and redeployed: demo-accounts now **0.35–1.0s warm**. (Neon free tier autosuspend means the first hit after idle pays the compute wake; not adding a keep-warm cron — it would burn the free CU-hours budget.)
3. **Code generator prefix was silently ignored**: the vault UI offers a 3-char code prefix; both `/api/admin/codes` routes read `prefix` but never used it, and `makeCode()` took no prefix. Implemented: `makeCode(prefix?)` sanitizes against the unambiguous alphabet (I/L/O/0/1 filtered) and heads the code; `issueUserCode`/`rotateUserCode` thread it; `/api/admin/codes` POST+PATCH and `/api/admin/access-codes` pass it. Live-verified: rotate with prefix "SEL" → `SEYNK6PP` (the L is dropped by design).
4. **Stale-prefill login guard**: if `/api/auth/demo-accounts` loads slowly, the sign-in sheet prefills the static `TEACHER2026`/`STUDENT2026` fallback which now always fails on the sealed DB. `loginByCode` now substitutes the live code when the field still holds a fallback constant (hand-typed codes untouched).
5. **Verified working in production**: Director code vault (generate/rotate/revoke/restore flows + live code reveal), Director rotation route (`$transaction` is safe through the pooled Neon URL because of `pgbouncer=true&connection_limit=1`), MENTOR AI (Gemini replied in 1.9s), Pusher (auth for `private-user:{id}` + `private-school`, REST trigger verified 200 with the exact in-repo signing), Neon link (production DATABASE_URL = pooled endpoint of `floral-butterfly-74245712`, org `org-raspy-truth-33830164`).
6. **Data audit**: the 53 `Result` rows missing vs SQLite are pre-existing dangling orphans (their assessments never existed in SQLite either) — the migration's orphan repair was correct to drop them; no data loss. 26 Session rows are runtime state.
7. Deployed the fixed tree via Vercel CLI (files deployment) as `dpl_Ewrk8NbJ6d1J` — **production**, live-verified. NOTE: git push of the fix commit needs a GitHub credential in this sandbox (the previous PAT lives outside `~/my-project` and was not carried over).

## 2026-12-29 — Deployed-site triage verified E2E + GitHub push + MCP docs

**Goal**: user-reported production defects (Teachers "code is not correct", Directors opening Students mode, slow loading) — confirm the earlier fix deployment is actually healthy end-to-end, then push everything to GitHub with the new PAT and document the Cloudinary MCP extra servers.

**Verified live on https://comboni-school-os.vercel.app (E2E, real browser)**

1. **Teacher code sign-in**: name + live sealed code → 200, teacher cockpit renders. The previous root cause (all 456 roles migrated as STUDENT) is confirmed repaired; codes are sealed correctly and the codeHash lookup matches.
2. **Director sign-in**: email+password → DIRECTOR role, full Director console (Home/Pulse/Students/Results/Classes/Attendance/Timetable Builder/Teachers/Admissions/Year End/Audit Log + Messages/Alerts/Settings). NOT Students mode.
3. **Code generation loop (the exact flow the user demanded)**: Director → Codes Vault (Teachers tab) → rotate Mr. Yonas Girma's code → new live code issued (YM2EUN68 → B92NR6KZ) → sign out → Teacher sheet already prefills the NEW code (live roster) → sign in with the freshly generated code → teacher cockpit opens. Generation + sign-in with a generated code: perfect.
4. **Student code sign-in**: live code → student dashboard (Grade 11A, attendance 88%, average 77%). Guardian + Super Admin were verified live in the previous session; API confirmed again today.
5. **Performance (the user's "load fast fast")**: demo-accounts 0.38–0.44 s warm (was 5–9.4 s before the fra1 region move), homepage 0.26–0.28 s, bootstrap 0.09 s, static assets 0.05 s (CDN). Zero console errors / zero page errors on fresh loads.
6. **Env**: all 11 production vars present on Vercel (DATABASE_URL → Neon pooled, CODE_ENC_KEY, GEMINI_*, PUSHER_* x5, LLM_TIMEOUT_MS).

**Repo / deploy state**

1. The production deployment (dpl_Ewrk8NbJ6d1J, files deployment) was already the fixed tree — today's E2E proves it live.
2. Cleaned the working tree (85 sandbox-induced mode-only changes discarded after verifying content identity; .env restored to HEAD so local dev keeps CODE_ENC_KEY).
3. **Pushed `65c88f6..e199c35` to GitHub main with the user's new PAT** (fix commit 93baad8 + worklog + two helper scripts). Remote auth is one-shot via PAT URL — the token is never written into the repo.
4. Local dev server restarted (port 3000 + gateway 81 both 200; sandbox recycle had stopped it).

**Docs**

- `docs/CLOUDINARY-MCP-SERVERS.md` (new): the Cloudinary MCP primary server (Asset Management — the only one that needs the interactive OAuth connect on the Plugins page) and the five optional extra servers (Upload, Transformations, Next.js, Docs, Video) each rated for THIS app. Verdict: connect Asset Management; Upload + Transformations are the important knowledge (durable media on Vercel + f_auto/q_auto delivery speed); Next.js useful on integration day; Docs/Video skippable. All five exist as local reference skills already, so enabling their MCP checkboxes adds no new capability for this workspace.

## 2026-12-29 — Phone-nudge dialog: "Please open it on your phone" (deployed)

**Goal**: per user — on any NON-phone device (laptop, tablet, …) show a clean attractive blocking pop-up 20 s after the app is opened, wherever they are; they must click OK to continue; a second identical pop-up follows 2 minutes later (two total); on an actual phone it never appears at all.

**What was done**

1. **`src/components/app/phone-nudge.tsx`** (new, mounted in `layout.tsx` next to PWARegister so it covers every screen — gate, onboarding, login, all app modes):
   - Device detection: UA-CH `userAgentData.mobile === true` is definitive-phone; a `false` is NOT trusted (emulators lie — Playwright reports mobile:false with an iPhone UA, caught live), it falls through to classic mobile-UA patterns (iPad / Android-without-Mobile deliberately NOT matched → tablets get the nudge) and a last-resort coarse-pointer + short-side ≤ 500 px probe (touch laptops keep big panels → stay laptops).
   - Schedule: first nudge 20 s after mount; OK → count=1; second nudge 120 s after that OK; OK → count=2, silence forever. Count lives in sessionStorage, so a reload never re-nags (a reload after the first OK still delivers the remaining nudge).
   - Blocking by design: `role=alertdialog`, body scroll-locked, focus moves to OK, Escape and veil-clicks are ignored — OK is the only way out. Focus-visible ring on OK.
   - Visuals: champagne-gold / ivory luxury card matching the brand (crest + halo, eyebrow, Fraunces/Bricolage headline, balanced body, phone-icon caption row, glossy gold OK capsule). Theme-tuned per VLM passes: light scrim warm-umber (not gray-dirty), dark scrim airy so the blurred app stays visible, light card border defined, crest halo visible on ivory, glow contained, `text-wrap: balance` body.
2. **globals.css** — `.pn-*` styles with light/dark variants.
3. **History repair**: the sandbox recycle had rolled the local repo to a pre-push variant of the docs commit that DELETED `CODE_ENC_KEY` from the tracked `.env` (push was rejected as non-fast-forward). Verified the remote docs commit's tree, reset to `7cb6da3` (remote, `.env` intact), cherry-picked the feature (now `0810f4d`), pushed — clean linear history, exactly the 3-file diff on top of main.
4. **Deployed**: `dpl_7GMZ2UjyC4BUYPYM9yTpuhNyhYQW` READY via `scripts/vercel-deploy.py` (gitSource, production).

**Verified live on https://comboni-school-os.vercel.app (real browser)**

- Desktop UA: pop-up at 20 s exactly; Escape + outside-click ignored; OK required and dismisses; second pop-up exactly 2 min after the first OK; no third ever (count=2).
- iPhone emulation: NO pop-up after 25 s, count never written.
- iPad emulation: pop-up DOES appear (tablet ≠ phone, as specified).
- Reload-resume: after first OK + reload, the remaining nudge still fires 2 min in.
- Regressions: director login 200, teacher live-code login 200, demo-accounts 0.45 s warm (2.0 s first hit = Neon cold wake), homepage 0.31 s, zero console/page errors.
- Visual: VLM rounds → dark (the app default) SHIP at 8.5–9/10; light acceptable after scrim/border/halo fixes. A final-round "tofu icon" claim was disproven by DOM facts (SVG renders, 16 px, 1 path) and a 2.5x zoomed crop review (proper line icon, clean button).

## 2026-12-29 — Nudge copy minimised + uploads made durable (deployed)

**User asks**: (a) remove the popup's body copy and "Designed for the small screen" hint — "PLEASE OPEN IT ON YOUR PHONE" is enough; (b) fix images failing to upload, make Cloudinary work.

**(a) Popup copy** — `phone-nudge.tsx`: body paragraph + phone-icon hint row deleted (dialog is now crest → eyebrow → headline → OK); `globals.css`: `.pn-hint` / `.pn-body` rules dropped; OK button re-spaced (mt-6 → mt-7); `aria-describedby` removed with the paragraph; unused `Smartphone` import dropped. Behaviour (20 s → OK → +2 min, two total, never on phones) untouched.

**(b) Root cause of failing uploads** — `/api/uploads` wrote bytes to `uploadDir()`, which on Vercel is instance-local `/tmp/comboni/uploads`. The POST (store) and GET `/api/files/[id]` (serve) land on DIFFERENT lambda instances → "File bytes are missing" → every uploaded image broke on production. Additionally Vercel caps request bodies at ~4.5 MB, so big phone photos were rejected by the platform before the app's 15 MB limit was reached.

**Fix — durable three-tier storage chain (`src/lib/media-store.ts`)**

1. **Cloudinary** (when `CLOUDINARY_URL` or `CLOUDINARY_CLOUD_NAME`+`API_KEY`+`API_SECRET` are set): upload via SDK (resource_type auto, folder `comboni-school-os`, public_id = assetId), store the secure_url in `FileAsset.path`, GET 302-redirects with `f_auto,q_auto` inserted for images. A failed Cloudinary call falls through to tier 2, so uploads never hard-fail.
2. **Postgres FileBlob** (no Cloudinary creds yet — this is what production runs today): bytes stored in the new `FileBlob` table (bytea), deliberately OUTSIDE FileAsset so hot message/attachment queries never drag blobs. New prisma model + `CREATE TABLE "FileBlob"` on Neon (scripts/add-fileblob-table.ts). `FileAsset.path = "db:"` marker; GET serves from the blob row.
3. **Local disk** (development) — unchanged.

All four write sites route through the one helper: `/api/uploads`, `/api/teacher-ai/upload`, `saveUploadFile()` (LUMEN/admin imports), and GET `/api/files/[id]` serves all three tiers. Legacy disk rows keep working.

**Client-side photo downscale (`src/lib/client-upload.ts`)** — `shrinkImageForUpload()` re-encodes images >1.2 MB to ≤1600px JPEG q0.85 in-browser (canvas), wired into all six active upload paths (news-compose, gallery, student-gallery, chat, student-chat, admin-command-center imports) — keeps phone photos inside Vercel's ~4.5 MB body cap. GIFs/Docs/small files pass untouched.

**Local dev DB restored** — the sandbox recycle had left the dev server running with `.env`'s SQLite URL while the prisma client is postgres-generated → every DB route 500'd locally. Recovered the Neon pooled URL by revealing the CURRENT `neondb_owner` password via the Neon API (`roles/.../reveal_password` — no reset, production untouched; value never printed, kept in /tmp only; recovery recipe in scripts/fetch-db-url.py). Dev server restarted with it — login + all routes healthy again.

**Verified locally**

- Upload → GET roundtrip byte-identical (disk tier).
- Tier-2 simulation (VERCEL=1): FileBlob row on Neon + readback identical, test rows cleaned up.
- Desktop browser: popup at 20 s with ONLY headline + OK; OK dismisses; count=1. iPhone 14 emulation: zero popups after 24 s.
- tsc clean on every changed file.

**Cloudinary activation note**: when the owner adds the three env vars (Vercel dashboard → project → Settings → Environment Variables, or `CLOUDINARY_URL=cloudinary://key:secret@cloud`), tier 1 takes over automatically on the next deployment — zero code changes. Documented in `.env.example`.

## 2026-12-30 — Story-deck overhaul + author-or-director edit/delete + cream onboarding (pushed, NOT yet deployed)

**User asks**: (a) news+gallery edit/delete — author edits/deletes own posts, director manages all, teacher only own; (b) news-area visual overhaul — adaptive card sizes, centred, texture/borders, smooth carousel, next card peeking lower-right + previous upper-left, both themes; (c) onboarding cream light mode; (d) finish Vercel Blob switch. **Discipline: everything local → screenshot-verified → only then ONE deploy; production must not blink.**

**Code state at session start** — the sandbox had rolled git back to `8ee4f83` while remote had advanced to `6b50d9f` (Vercel Blob tier-1 + the /api/uploads 404 .vercelignore fix, already pushed). Working tree carried the un-pushed edit/delete + visual work. Aligned with `git stash -u` → `reset --hard 6b50d9f` → `stash pop` (zero conflicts — local blob scripts were byte-identical to remote).

**1) Edit/delete (news + gallery)** — `/api/dm/news` PATCH+DELETE and `/api/dm/gallery` PATCH+DELETE behind an author-or-admin guard (gallery authorship resolved from the creation AuditLog row; seeded/legacy albums stay director-only). `/api/gallery` now returns `authorId`. Compose surface edits a story (`?articleId`): retitle/re-body/remove/reorder/re-cover photos/attach new ones/quiet delete. Deck carries pencil+trash tools on the current card; gallery wall per album; students see none. Realtime: `kind:"gallery"` invalidates the wall. **Verified** — `scripts/qa/test-edit-permissions.sh` full matrix (teacher-own ✓, teacher-director's ✗403, student ✗403, director-any ✓, gallery same), plus live UI flows: edit with photo upload → save → deck refresh; gallery edit → save.

**2) The story deck v2** — centred editorial slab, next peeking lower-right / previous upper-left, per-story accent bar + wash, walk by drag/keys/wheel/buttons. This session's polish after VLM reviews (light 8/10, dark 8.5/10): `.deck-peek` veil (46% light / 26% dark card-mix) so neighbours read as cards resting behind, never mid-word fragments; peek opacity 0.52/0.68; card height now follows content (`deckCardHeight`) — a two-line quip is no longer a tall blank slab; writing zone widened (headline 82%, body 66%); photo cluster 44–48% tall; tidy equal-height pair; progress dots legible; tools re-spaced. Student reading room: `height: fit-content` fixes the photo-less tall-blank-slab bug (front card 336→159 px).

**3) Onboarding cream light mode** — VLM 8/10: "friendly, polished, attractive", no defects.

**4) Vercel Blob** — code already on remote (`@vercel/blob` put/get with `access:"private"`, bytes proxied through the auth-gated `/api/files/[id]`); fixed the `PutBody` typing (Buffer, not Uint8Array) this session. Store NOT yet provisioned — see below.

**5) Phone nudge re-verified live** — first popup at 20 s, OK → second exactly 2 min later, `count=2`, none ever after; crest + "Please open it on your phone" + gold OK only.

**Blocker — the Vercel token is DEAD**: `vcp_0ptsY…` returns `{"invalidToken":true}` on `/v2/user` (expired or revoked; sandbox recycle also wiped it from the env). No local copy exists anywhere on disk. Consequence: blob store cannot be provisioned, project env cannot be set, and the deploy cannot be triggered — **production was therefore never touched and stayed 200-healthy throughout** (still running the previous deployment, uploads on the Postgres FileBlob tier).

**Go-live when a fresh token exists**: `VERCEL_TOKEN=… python3 scripts/provision-blob-and-deploy.py` (new) — creates/reuses private store `comboni-school-media` connected to the project (env vars attach on the NEXT deploy only — zero downtime), saves the read-write token to `.env.local` (`scripts/test-blob.mjs` smoke test), then deploys pushed main and health-checks.

**Pushed**: `e7979ad` (11 files, +1101/−220) — dm routes, gallery route, globals.css, realtime-provider, onboarding, feed/gallery/news-compose/news-coverflow, qa script. NOT staged (dev-only, never committed): `.env` (local sqlite URL), `prisma/schema.prisma` (local sqlite provider), `db/custom.db`.

## 2026-12-30 — GO-LIVE: story deck + edit/delete + cream onboarding deployed to production (verified live)

**User supplied a fresh Vercel token** (`vcp_4y1…`) and confirmed uploads ("the blob") are perfectly working in production — no media-store change wanted, just deploy the update.

**Pre-deploy hygiene**

- Token verified against the project (`GET /v9/projects/comboni-school-os` → 200, `prj_DNnSi1oi1afSKawWmZOODirG51I8`; note `/v2/user` 404s for this token but project/deploy APIs work — /v2/user is not a valid liveness test for scoped tokens).
- Remote confirmed already at `c83a641` (deck + edit/delete + onboarding + go-live tooling all pushed last session).
- Dropped the accidental local-only commit `623fa3d` (UUID message — `.env` sqlite URL, `prisma/schema.prisma` provider `postgresql→sqlite`, `db/custom.db`): would have broken the production build. `git reset c83a641` (mixed, working tree untouched — the dev-only files stay uncommitted forever).

**Deployed** — `VERCEL_TOKEN=… python3 scripts/vercel-deploy.py` → gitSource `c83a641` → `dpl_5bB81fgqkQWea7yt2XoReSar8vYG` READY in one poll cycle; production aliases confirmed on the deployment (`comboni-school-os.vercel.app`, git alias `comboni-school-os-git-c83-69d752-…`). Blob store deliberately NOT provisioned (uploads already durable in production — user instruction).

**Verified live on production (real browser, desktop UA)**

- Login director → "Welcome, Aba Teshale"; dashboard + all sections render.
- Story deck v2 live: `.deck-stage` / `.deck-slab` ×2 / `.deck-peek` present, peek card seated lower-right (x=694, y=294 @1400×900), Edit + Delete tools on the current card, Write/Prev/Next controls.
- Edit flow: "Edit story" surface opens with pre-filled HEADLINE, "Attach photographs — 5 more possible", Save changes + Delete.
- Uploads/images: story photo (`/api/files/cmy8hqzsn…`) loads `naturalWidth>0` — the durable media tier kept working through the switch.
- Phone nudge: fresh visitor → popup at ~20 s with ONLY "Please open it on your phone" + OK; OK → veil removed, `comboni-phone-nudge-count=1`.
- Theme toggle dark→light renders cleanly; zero console/page errors across all flows.
- Onboarding chain for unseen visitors: Download gate (crest, "Downloading…" while install prompt pending) → onboarding carousel with 4 slides (Empowering Communities / Seamless Collaboration / Digital Learning & Innovation / Global Reach, Local Impact) + SKIP → login.
- Public API: `/api/auth/demo-accounts` 200; `/api/news`, `/api/gallery` 401 without a token (correct — authenticated flows verified in-browser above).

Production never blinked: the previous deployment served until the new one was READY (Vercel atomic alias switch); old deployment stays as instant rollback.

## 2026-12-30 — The Story Deck v3: 3D wood-stack carousel (deployed)

**User asks**: upgrade the news carousel into a premium, bug-free 3D interactive card stack — signature wood-grain textures, luminous purple rim lighting, adaptive image galleries, full light/dark parity; preserve every existing behaviour (data, backend, permissions, badges, dates, edit/delete, Read More); touch nothing else.

**The build** — `feed.tsx` (deck engine) + `globals.css` (deck v3 system) + two new SVG textures:

1. **3D geometry** — `.wdeck-space` is a 1200px perspective theatre; the active card stands centre (z-30, scale 1), NEXT peeks lower-right (translate3d(18%, 6%, -120px) scale .86 rotate 5°, z-20), PREVIOUS upper-left (mirror, z-10), both veiled + brightness .88 at .72 opacity; beyond them two parked cards (opacity 0, pointer-events none) that animate in/out so no unmount flash ever appears. Card width 86% of viewport (min(86%, 480px)); `height: fit-content` with min/max bounds — a bug where `inset:0;margin:auto;height:auto` stretched cards to the full stage height was found and fixed via pixel measurement (622px → 418px on a 2-photo story).

2. **Motion engine, rewritten for correctness** — only transform/opacity/filter animate through ONE declarative role-class source of truth; CSS `transition: transform .55s cubic-bezier(.22,1,.36,1), opacity .4s ease`. The walk is circular (modulo index) — swiping past either end wraps seamlessly (verified live: 2 → 1 → 9 of 9 → 1). Drags run on raw pointer events: horizontal intent captures (touch-action pan-y keeps vertical scroll native), live inline transform with soft resistance past 140px, commit at 55px or 0.5px/ms flick (verified: 172px drag wrapped 9→1; slow 22px drag sprang home; 533px/s micro-drag committed as a flick), and on release the inline styles clear so the class pose animates from wherever the finger left it. Arrows/keys/wheel share one `go()` debounced by a 350ms lock (4 rapid clicks = exactly 1 step). Photos never hijack the swipe: the pointer-down bail-out only covers footer/tools/read-more controls — a drag that starts on a photograph stays the deck's gesture while a clean tap still opens the viewer.

3. **The wood** — two new seamless SVGs (`public/textures/wood-{dark,light}.svg`, feTurbulence fibre streaks + sheen layer, stitchTiles) layered with fine repeating fibre gradients over warm bases: dark smoked walnut #1c1816→#2a221e, light bleached oak #f6f1ea→#ede4d8. A 1.5px gradient rim ring (::before, mask-composite) — purple/champagne in light, neon #a855f7→#8b5cf6→white-highlight in dark. Glows exactly per spec (24px purple ambient + deep float shadow dark; 22px lavender halo + realistic elevation light). Both modes styled independently — never inverted copies (pixel-verified: card surface 79,71,67 dark / 211,205,201 light; purple presence 4.1%/3.1%).

4. **Adaptive galleries** — 0 photos: text card, no reserved media; 1: full-width 16/10 r16; 2: pair grid 4/5 r14; 3+: hero 16/9 + 3-col thumb row with +N chip when 5. Frames beveled into the wood (inset ring + hairline). All four shapes verified in the live deck.

5. **Chrome** — footer row on the active card: circular 40px glass Edit/Delete (bevel, hover/press) left; purple-tinted pill "Read More →" right opening a full-story wood sheet (real complete body text in paragraphs, all photographs, Esc/backdrop close — 92vw/560px, fits mobile). Arrows: translucent circles z-40, never dead-end (wrap). Pagination: animated pill-dot bar (active 18px pill vs 5px dot, width/bg transitions .35s). `prefers-reduced-motion` honoured. Read More, hint chip, photo viewer, delete confirmation, compose button, featured star, event cards — all preserved.

**Verified locally** (agent-browser E2E, 1280×800 + 390×844, both themes): geometry per spec, wrapping, drag/flick/snap-back, debounce, peek-tap, dots pill, Read More open/close, zero console/page errors, tsc clean on both changed files.

**Note**: the student reading room (StudentNewsCoverflow) is untouched by design — the 3D stack serves teacher/director/admin; students keep their flat reader.

**Deploy + incident**: deck v3 pushed (c667cca) and deployed (dpl_J5zKHXs8NG1xMj7biVQL8VDmKfx9) — but every DB route began 500-ing. Root cause: a sandbox platform auto-snapshot commit (32c881a, UUID message) had slipped between the worklog and deck commits and was pushed along: it flipped `prisma/schema.prisma` to the dev-only sqlite provider, dropped the tracked CODE_ENC_KEY line, and churned dev binaries — so Vercel built a sqlite prisma client against the postgres DATABASE_URL. Diagnosed by proving the Neon DB itself was reachable and queryable (456 users) through the exact production URL while the app 500'd. Fixed with 628a90c: all 102 snapshot-touched paths restored to their last known-good state (18b3f40), redeployed fresh (dpl_4tHKEfK9KKduZBzwTedcn8LCEHHX) — demo-accounts 200 again, zero DB errors.

**Live-verified on production**: director login 200; deck v3 DOM exact (5 cards, is-active/is-next/is-prev/is-far-*/wood textures all true, Read More + both tools, 10-dot pill bar); arrow walk 1→2; Read More sheet opens with the full story; drag-swipe commits (2→3); light mode renders bleached oak on a white canvas; textures 200; zero console/page errors. Rule going forward: before every push, review `git log origin/main..HEAD --stat` for stray snapshot commits.

## 2026-12-30 — One story deck for EVERY mode + gallery broadcasts into all news feeds (deployed)

**User asks**: the 3D news section update must apply to ALL modes — students and teachers too, not just directors; and when gallery images or news are uploaded, they should be "sent to all the newses" — visible in every mode's news feed. Fast.

**The changes** (49bf15c → dpl_8H18EuG2BfBoZd45p6ohZHsxgqkW, READY, prod alias switched atomically):

1. **One room, every mode** — `NewsScreen` no longer routes STUDENT to the flat coverflow: students, teachers, directors and admins all walk the same 3D wood story deck; only the manage tools (Edit/Delete/pen) still vary by right (author-or-admin per story, canPostNews for the pen). The student's reader keeps Read More / photo viewer / drag / arrows / dots — verified: student deck DOM identical to director's minus tools.

2. **Teachers get a visible door** — the teacher cockpit quick-actions gain a full-width "Read news" (BookOpen) tile into `nav.navigate("news")`; previously a teacher could only reach the reading room after composing or by tapping an announcement notification.

3. **Gallery uploads become news** — `/api/admin/gallery` POST now publishes a companion NewsArticle with every album (same title, description as excerpt/body, CULTURAL accent, album cover + up to 4 more photographs, `relatedEventId: "gallery:<albumId>"` as the link key), notifies EVERY active student/teacher/admin account (same fanout the news route uses), and realtime-broadcasts both `gallery` and `news` scopes so every online client refetches its deck + wall at once. `/api/dm/gallery` PATCH rewrites the companion story to follow the album (title/description/cover/photos); DELETE removes it with the album — deck and wall never drift.

4. **Cache correctness** — the gallery screen invalidates `["feed-news"]` + `["news"]` after album publish/edit/delete, so the local news deck refreshes immediately (realtime covers other clients).

**Verified locally** (agent-browser E2E): student mobile 390px sees the 3D deck (9 stories, no horizontal overflow, arrows, body scroll locked, no tools, Read More present); light mode renders the bleached-oak texture; walk 1→2; teacher "Read news" tile → deck; director regression intact. Broadcast E2E via the API as director: album POST → 200 with storyId, news count 9→10, story fields + link key correct, **453 notifications** fanned out, audit rows for both the album and the story; student's `/api/news` + deck both show the album story; album PATCH → story title/body/cover/photos follow; album DELETE → story gone, zero orphans; test rows cleaned afterwards. `tsc` clean on src (only pre-existing scripts/ noise).

**Live-verified on production** (comboni-school-os.vercel.app, deployment READY + aliases confirmed): student login → News tab → 3D deck (10 stories, old coverflow absent); teacher login → cockpit shows both "Post news" and "Read news" → tile opens the same deck; director on 390px mobile → deck with Edit/Delete tools + Read More, no horizontal overflow; `/api/news` shape correct (10 articles, relatedEventId passthrough). Zero console/page errors in all three modes.

## 2026-12-30 — Onboarding dual-theme + Gallery tile in the teacher cockpit (deployed)

**User asks**: add Gallery to the teachers cockpit; make the onboarding screen support both dark and light mode with the login screen's theme-toggle button. Fast.

**The changes** (6be586c → dpl_AWSm8ohKMp5yeV3RxaG2RVxTZNEy, READY, prod alias switched atomically):

1. **Onboarding goes dual-theme** — `onboarding-screen.tsx` now reads the app-wide theme (next-themes html class, dark default) through a mounted-gate and paints from one of two full palettes: light keeps the exact cream edition (espresso headline, bronze subtitle, ivory-glass SKIP, warm card shadows); dark is its own room — deep violet-charcoal canvas (#161221→#0D0A15), champagne-gold headline, night-glass SKIP capsule, lighter violet accent (#A78BFA) on dots/borders/glow, near-black card float shadows. The canvas itself is CSS-driven (`.onb-root` in login-entry.css), so the dominant surface never flashes at load.

2. **The login screen's own chip** — the onboarding wears the exact `.ce-theme` jeweled glass chip: same classes, same shared stylesheet, same both-icons-no-hydration-mismatch pattern, same aria labels; login-entry.css now serves both scopes (`.comboni-entry` / `.onb-root`) from one rule set — additive selectors only, the login button itself untouched (verified: login chip still at its 52px frame position, login renders normally after SKIP). Chip placement on onboarding measured against the headline's real text ink (Range rect): zero overlap with title and subtitle at 390px; a first attempt at 52px clipped the title tail by ~72px² and was moved to +64px.

3. **Teacher cockpit Gallery tile** — the quick-actions block ends with the two shared reading rooms side by side (Read news · gold pill / Gallery · jade pill), so a teacher reaches the photo wall in one tap without the console drawer.

**Verified locally** (agent-browser E2E, 390×844): dark onboarding renders violet-charcoal + gold chip + moon; toggle click → light cream + sun + espresso title; zero title/subtitle/chip ink overlap; SKIP → login chip intact; teacher login → both tiles present, side-by-side 174px each; Gallery tile opens The Gallery (12 collections); zero console/page errors; tsc clean on the three changed files.

**Live-verified on production** (comboni-school-os.vercel.app): onboarding chip present and styled in dark (gold on glass) and toggles to light (ivory chip, sun visible, html class flips); login chip unaffected; teacher login on production shows both Read news + Gallery tiles and the Gallery tile opens the wall; zero console/page errors.

**Process note**: a stray sandbox auto-snapshot commit (db/custom.db binary only) appeared on local HEAD between the worklog and this feature — dropped with `git reset` before the push (the standing rule), so only the 3-file feature commit reached GitHub.

## 2026-12-30 — Onboarding theme chip clickability fix (deployed)

**User asks**: the light/dark mode button on the onboarding screen must actually change the mode when clicked. Fast.

**Root cause** — not the toggle wiring: `next-themes` provider, `setTheme` call and the `.onb-root` dual-theme CSS were all correct (desktop clicks already worked). On **phone widths** the full-width content column (`relative z-10` in `onboarding-screen.tsx`, transparent but a real pointer-events box spanning `h-full w-full`) stacked **above the chip** (`position:absolute; z-index:5` in login-entry.css), so the visible button never received the click — `elementFromPoint(chip center)` returned the carousel deck div. A deliberately-modal pop-up (PhoneNudge veil, z-100) confirmed mid-test as a red herring: by design it blocks everything until OK.

**Fix** (ef86ed9, 1 file, 5+/2−): `.onb-root .ce-theme { …; z-index: 30 }` in login-entry.css — lifts the chip above the z-10 column so its 44px hit box always owns the corner; stays far below the fullscreen preview lightbox (z-[120]), which still covers the chip when open. Login screen untouched (its chip hangs inside the framed card where nothing overlays it).

**Verified locally** (agent-browser E2E, 390×844 mobile viewport): before fix `elementFromPoint` → deck div (click lost); after fix → the chip's own icon path. Real pointer press/release toggles html class dark→light→dark, localStorage theme persists, `.onb-root` gradient swaps violet-charcoal ↔ cream; pixel check of screenshots: page avg (84,77,98) dark vs (216,207,212) light. Lightbox still swallows the corner while open (top element inside z-[120] layer). Login chip re-tested after SKIP: still toggles light→dark. Desktop 1280px regression: chip already clickable, still is.

**Live-verified on production** (comboni-school-os.vercel.app, dpl_7JuPde11CNXFvDbhhmbpn5xjPEB2, READY): onboarding chip at 390px receives clicks; tap → html class dark→light, stored light, canvas flips to cream gradient; tap again → dark restored. Login screen unaffected on production.

**Process note**: local HEAD carried a leftover sandbox auto-snapshot commit (80dcd58: `.env`, db binaries) — never pushed; reset to origin/main (mixed, working tree preserved) before committing only the 1-file fix. Pushed 5b9d401→ef86ed9, then files-deploy.

## 2026-12-30 — Classes hub (teacher) dual-theme: porcelain-and-champagne light mode (deployed)

**User asks**: the Classes section of teacher mode has effectively no light mode — upgrade it to a very attractive light mode with shadows and colors, check with screenshots, fast.

**Root state** — `ClassHub` (hubs.tsx) was hardcoded dark: `#090a0f` canvas, white inks, charcoal SmokeCards, white ghost watermark — it ignored the html theme class entirely.

**The changes** (d190408, 1 file, 162+/37−):

1. **Dual palette architecture** — a `ClassHubPalette` type with two full palettes. Dark = the exact previous smoked-charcoal room (byte-identical values). Light = the porcelain-and-champagne edition: warm cream canvas (`#FBF7EE→#EFE6D2`), gold top-breath + violet/champagne blurred ribbons, espresso→bronze gradient headline with candle-soft glow, shimmer line that fades champagne→violet, espresso inks (`#2C231A`) and bronze secondary text (`#8C7A5E`), bronze ghost watermark.

2. **Theme-aware primitives** — `SmokeCard` becomes porcelain in light: warm-white plate, 1px champagne-glass gradient border, inset top highlight + inner cream glow, layered warm shadows (`rgba(122,86,40,…)`) that float it off the cream canvas. `ClayTile` keeps its 3D clay gradients (they pop on cream) with warm-bronze drop shadows instead of black. `GlassPill` swaps glow-ink for deep jewel inks (emerald `#047857`, violet `#5b21b6`). The champagne Add-Marks bar brightens (`#fdeaa9→#9c6e0f`) with warm shadows; the clock badge gets a violet-tinted shadow. A `useIsDark()` gate (mounted-gate, same pattern as the onboarding screen) drives them all; pre-mount paints dark (app default), no hydration mismatch.

3. **Routing/gating/strings untouched** — same five cards, same homeroom gating, same nav targets.

**Verified locally** (agent-browser E2E as Mr. Yonas Girma, 390×844): dark hub unchanged (charcoal `rgb(9,10,15)`, white title); light hub flips to cream gradient canvas, bronze title (58,45,28 pixel-verified), all five clay tiles render true colors on porcelain (emerald/gold/purple/pearl pixel-sampled), porcelain card + champagne border + warm layered shadow in computed styles, deep-emerald/violet pill inks; in-app header "Toggle theme" flips the hub live in both directions without reload; desktop 1280 light renders the cream column + espresso title; no horizontal overflow; no console/page errors. Also: mid-task the local dev server's Prisma client needed regeneration (postgres→sqlite schema, local-only) — server restarted cleanly.

**Live-verified on production** (comboni-school-os.vercel.app, dpl_izTMmePLSKVeuSE8MA8bHBSbGmv2, READY): teacher login → Classes in light: cream canvas gradient, espresso-bronze title, all tiles/inks/shadows computed-style-verified; header toggle → dark → back to light, hub re-renders instantly; screenshots pixel-checked in both modes; zero console/page errors.

**Process note**: two stray sandbox auto-snapshot commits (95e05cd with db binaries/zips; an earlier one) were dropped via reset before the push — only the 1-file feature commit reached GitHub. origin/main ref was stale (pushes via PAT URL don't update it); re-fetched to the true head before rebasing the commit. Local `prisma/schema.prisma` (sqlite) + `.env` kept uncommitted per the standing rule.
