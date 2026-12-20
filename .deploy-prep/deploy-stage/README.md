# Comboni School OS

**Saint Daniel Comboni Catholic Secondary & Preparatory School — Hawassa, Ethiopia**

A full digital school lifecycle: admissions → classes → timetable → attendance →
grades → communication → year rollover. Three access tiers (Student / Staff /
Guardian) with a five-level role system and audit logging.

- **Stack** — Next.js 16 (App Router) · TypeScript · React 19 · Prisma + SQLite ·
  TanStack Query · Zustand · Tailwind CSS v4 · Framer Motion · Lucide icons
- **Design** — the "Opaline + Lumina" tactile system: beveled gem buttons,
  squircle chips, a distinct layout skeleton per hub. Light & dark themes,
  reduced-motion respected. Built mobile-first for 390×844.
- **Entry Canvas** — the sign-in screen is a luxury, tactile 3D experience:
  brushed-metal edges, a diagonal glass sheen, gold extruded lettering and a
  crest with blend-mode highlights (light: ivory + champagne gold; dark:
  obsidian + teal edge-lighting).
- **Scope** — one route (`/`) with client-side module navigation and 40+ API
  endpoints behind a session + role gate.

## Quick start (local)

```bash
# 1. Install dependencies (Bun ≥ 1.1 or Node ≥ 20)
bun install        # or: npm install

# 2. Rebuild binary assets (crest + campus photos) from assets-b64/
node scripts/decode-assets.mjs

# 3. Create + seed the SQLite database (~412 students, real Grade-11 roster,
#    teachers, timetable, news, events, chat, demo accounts)
bunx prisma generate
bunx prisma db push
bunx tsx prisma/seed.ts
bunx tsx scripts/backfill-daily-attendance.ts
bunx tsx scripts/seed-guardian.mjs
bunx tsx scripts/seed-guardians2.mjs
bunx tsx scripts/shorten-news.mjs

# 4. Run
bun run dev        # or: npm run dev  → http://localhost:3000
```

## Demo accounts — password: `comboni2026`

| Tier | Email |
| --- | --- |
| Student (Grade 11A) | `dagim.darimo@student.csss.edu.et` |
| Teacher (Physics, class teacher 11A) | `yonas.girma@csss.edu.et` |
| Director (read-only oversight) | `director@csss.edu.et` |
| Super Admin (Principal) | `sr.lucia@csss.edu.et` |
| Guardian (3 children) | `ejigu.lema@parent.csss.edu.et` |

## Deploy to Vercel (one click)

Everything is preconfigured — no environment variables, no dashboard settings:

1. Push this repo to GitHub (or fork it).
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository
   (first time: authorize the Vercel GitHub App).
3. Click **Deploy**. The `vercel-build` script handles everything:
   decode assets → create + seed the database → `next build`.

**How SQLite works on Vercel** — serverless functions have a read-only
filesystem, so on the first request per instance the app copies the bundled
seeded database to writable `/tmp` (see `src/lib/db.ts`). Reads and writes
(logins, chats, marks) work normally; a cold start resets the writable copy
back to the seeded snapshot. The school-media photos are rebuilt from
`assets-b64/` during the build.

## Repository notes

| Path | What it is |
| --- | --- |
| `src/` | Next.js App Router application — single route `/`, client-side module navigation, 40+ API endpoints |
| `prisma/` | Prisma schema (SQLite) + seed script + the real Grade-11 roster file |
| `assets-b64/` | School media (crest + 57 campus photos) stored as wrapped base64 text, rebuilt by `scripts/decode-assets.mjs` |
| `scripts/` | Seed helpers, asset decoder, source packager |
| `vercel.json` | Vercel build command (`npm run vercel-build`) |
| `SETUP.md` | Original source-package notes |

> **Source download zip** — the in-app "download source" feature serves
> `public/downloads/comboni-school-os-src.zip`, which is excluded from this
> repository (it is a packaged snapshot of this very source). Regenerate it
> any time with `bun scripts/package-source.mjs`.

## Student News — a 3D "coverflow" stage

Five physical-material story cards (leather / kraft / holographic foil /
festival plaster / metal ticket) with polaroid photo fans, spring drag
navigation and a frosted dock pill. Fully manual navigation (drag, dock
arrows, keyboard, wheel) — the deck never auto-advances.

---

Saint Daniel Comboni Catholic Secondary & Preparatory School · EST. 1991 · Hawassa
