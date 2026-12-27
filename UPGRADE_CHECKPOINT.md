# UPGRADE_CHECKPOINT — COMBONI OS Full-System Engineering Upgrade

Session: 2026-12-27+ · Branch: main @ be5eb89 (v10 director home — UI LOCK intact)
Non-regression lock: `src/components/app/shell.tsx` topbar/dock chrome and `director-home.tsx`
"Latest News" (trophy-free) must stay visually untouched. Only surgical screenFor additions allowed.

## Phase status
- [x] P0 RECON — complete (RECON-BACKEND + RECON-FRONTEND reports, in-chat).
      Key defects found (P0/P1):
      1. P0 access codes stored PLAINTEXT on User.accessCode; lookup-by-plaintext; no version/revocation lifecycle.
      2. P1 Code Vault UI (director-codes.tsx) fully built but UNROUTED → Director cannot view/rotate codes.
      3. P1 /api/director-ai/chat → 500 (references db.directorChatMessage/directorUpload — models purged from schema).
      4. P1 /api/teacher-ai/upload + /api/director-ai/upload DO NOT EXIST → MENTOR AI attach button 404s (real user-facing dead control).
      5. P1 GlobalSearch director quick links target dm-* modules → all land on PlaceholderScreen.
      6. P1 Settings notification toggles = local state + success toast (fake persistence).
      7. P1 Documents tab "open" buttons = toast no-op.
      8. P1 Chat mic button = "coming soon" toast no-op.
      9. P1 /api/assessments/[id]/publish — result upsert loop NOT in a $transaction.
      10. P2 studentRank() N+1 (O(students×subjects) queries per report card).
      11. P2 /api/boot-debug unauthenticated info leak; /api/auth/demo-accounts leaks emails.
      12. P2 SchoolHub/ManageHub hardcoded counts (Subjects 8 / Gallery 57 / Students 412).
      13. DEBT 7 orphaned Director UI generations (dm…dm8, ~70 files) unreachable; teacher-home.tsx imported but never rendered.
      14. DEBT legacy duplicate route /api/teacher/assessments/[id]/publish (dead).
      15. Chat = 5s polling only; no realtime push. Timetable/news changes propagate only via polling/refetch.
- [ ] P1 FOUNDATION+AUTH (Task 1) — IN PROGRESS
- [ ] P3 UI WIRING (Task 3)
- [ ] P4 MATH INTEGRITY (Task 4)
- [ ] P5 REALTIME + FANOUT (Task 5)
- [ ] P6 HARDENING (Task 6)
- [ ] P7 VERIFICATION SUITE (Task 7)
- [ ] P8 DELIVERABLES + SHIP

## Design decisions (locked)
- Code storage: `User.accessCode` becomes SEALED AES-256-GCM ciphertext (reveal-only via audited
  Director endpoints); new `User.codeHash` (scrypt, salted) @unique — the ONLY field login verifies.
  Lifecycle fields: `codeVersion`, `codeRotatedAt`, `codeRotatedById`, `codeRevokedAt`, `prefsJson`.
  New immutable `LoginCodeAuditLog` (ISSUED/ROTATED/REVOKED/RESTORED/REVEALED/BACKFILL).
- Rotation = new code + version++ + rotatedAt/by + revoke ALL user sessions (old code 401 instantly).
- Login: findUnique by codeHash → role/name/profile checks (name+code disambiguation preserved).
- Key: CODE_ENC_KEY in .env (auto-generated+persisted on first use; never hardcoded fallback).
- Realtime: socket.io mini-service port 3003, room user:{id}, auth via /api/auth/me call-back,
  broadcaster fire-and-forget from API routes; polling stays as reconnect catch-up/fallback.

## Remaining commands / handoff
(dev server: keepalive.sh watchdog manages `bun run dev`; never start duplicates; logs → dev.log)
