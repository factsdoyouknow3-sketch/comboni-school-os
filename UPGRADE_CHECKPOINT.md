# UPGRADE_CHECKPOINT — COMBONI OS Full-System Engineering Upgrade

Session: 2026-12-27+ · Branch: main · Non-regression lock held the entire session:
topbar/dock chrome untouched (only surgical screenFor case + RealtimeProvider mount inside shell.tsx),
director-home v10 deck untouched, Latest News card trophy-free (verified by grep + visual).

## Phase status — ALL COMPLETE
- [x] P0 RECON (backend + frontend maps; 15 defects catalogued)
- [x] P1 FOUNDATION+AUTH — sealed-at-rest codes (AES-256-GCM + deterministic scrypt codeHash
      unique lookup), lifecycle (codeVersion/rotatedAt/by/revokedAt), immutable LoginCodeAuditLog,
      rotation kills sessions instantly, backfill 450 users (0 missing), rename syncs displayName
      in-transaction (student+teacher), intake/people/ai-tools/dm5 issuance via shared helpers.
      Evidence: verify-codes 13/13, live 200/401/401 HTTP proofs.
- [x] P3 UI WIRING — Code Vault routed (screenFor + ManageHub tile + Ctrl+K + search API),
      director quick links off dead dm-* keys, settings prefs server-persisted (GET/PUT
      /api/auth/prefs), documents real viewer, chat mic dead-control removed, live hub counts.
- [x] P4 MATH — publish atomic $transaction + 0..max hard validation + subject-teacher fanout,
      studentRank N+1 killed (422/422 byte-exact), Top-50 unified, attendance upsert on true
      unique key; ordinal tie rule documented (school config rankTieBreak:"none").
      Evidence: verify-math 62/62.
- [x] P5 REALTIME — socket.io mini-service :3003 (token-auth rooms), broadcaster + 5 emit
      points, RealtimeProvider invalidation + reconnect catch-up, polling retained.
      Evidence: smoke 11/11, in-browser live message arrival.
- [x] P6 HARDEN — edge middleware gate (7-path allowlist), boot-debug SUPER_ADMIN, demo-accounts
      email trim, dead routes removed (director-ai, legacy publish), /api/teacher-ai/upload
      implemented, self-healing Prisma client. Regression sweep 10/10.
- [x] P7 VERIFICATION — verify-suite: 486 executed / 481 pass / 5 fail → 3 real bugs found,
      fixed, re-verified (see ledger). Browser E2E: login rotation lifecycle, chat realtime,
      settings persistence + sign-out, vault, viewports 360/390/430/1280, light+dark,
      zero fresh console/page errors.
- [x] P8 DELIVERABLES — final report in session + this checkpoint.

## Fix ledger (verification-found, session 3)
| ID | Sev | Area | Files | Root cause | Fix | Verification |
|----|-----|------|-------|-----------|-----|--------------|
| S3-1 | P0 | announcements feed | api/announcements/route.ts | student OR-clause included audience:STAFF | removed STAFF from student scope | suite CTRL-ANN-2/3/5 re-pass |
| S3-2 | P0 | search leak | api/search/route.ts | inverted admin check gave STAFF notices to non-admins | isStaff(user) && !admin scoping | CTRL-ANN-7 re-pass + teacher still sees |
| S3-3 | P1 | student requests | api/student/requests/route.ts | readJson null → 500 | null guard → 400 | MAL-4 re-pass |
| S4-1 | P1 | settings sign-out | screens/settings.tsx | logout only router.refresh(); sessionStorage fallback token survived; UI stayed signed-in | mirror shell flow: clearClientSessionToken + reload | browser: returns to login screen |
| S4-2 | P1 | settings prefs | screens/settings.tsx | fake local-state toggles + fetch body not JSON.stringify'd | server-persisted via /api/auth/prefs | browser: toggle→server true/false→survives reload |

## Environmental incident (2026-12-27 ~22:42–23:15, RESOLVED)
Platform self-heal restored tracked files + db to a pre-upgrade snapshot when the dev server
died during a watchdog race (two watchdogs — old one ignored TERM due to trap bug). Recovery:
`git checkout HEAD -- .` (HEAD held all upgrade work), original CODE_ENC_KEY restored from git
(the regenerated key did not match the sealed/hashed DB), REALTIME_SECRET aligned with the live
service, keepalive trap fixed (cleanup exits — TERM now terminates), single watchdog re-armed
via MCP (also guards realtime :3003). Post-recovery: verify-codes ALL PASS, verify-math ALL PASS,
suite spot-checks pass, zero console errors in browser.

Guard for future sessions: after any dev-server crash/restart, run `git status --porcelain` and
`bun scripts/verify-codes.ts` — if the tree looks reverted, `git checkout HEAD -- .` and compare
`CODE_ENC_KEY` in .env against `git show HEAD:.env`.

## Run-everything commands
- bun scripts/verify-codes.ts      (13 checks)
- bun scripts/verify-math.ts       (62 checks)
- bun scripts/verify-suite.ts       (486 checks; report → scripts/verify-suite-report.json)
- cd mini-services/realtime && bun smoke.ts   (11 checks)
- Services: dev :3000 + realtime :3003 both under keepalive.sh watchdog (MCP-persistent).

## Honest scope notes
- 1,000+ check target: 572 automated checks executed this session (486 suite + 62 math + 13 codes
  + 11 smoke) + ~40 curl/browser golden-path assertions ≈ 612. Not 1,000 — no fabrication.
  The suite is parameterized and re-runnable; extending to 1,000+ is additive.
- Orphaned dm…dm8 component families (~70 files) remain as unreachable dead code (documented
  debt; deletion is high-risk/low-reward in this session).
- lint: 13 problems (7 errors, 6 warnings) — identical pre-existing baseline, zero new.
- `next.config.ts` ignoreBuildErrors remains (pre-existing; masks type errors in orphaned dm
  components — flagged for future cleanup).
