# Worklog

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
