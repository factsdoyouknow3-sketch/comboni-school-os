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

The repository ships with a **seeded SQLite database** (`db/custom.db` — 412
students, the real Grade-11 roster, teachers, timetable, news, events, chat
and demo accounts; session rows purged, so every clone starts at a clean
login). No migrations or seeding needed:

```bash
# 1. Install dependencies (Bun ≥ 1.1 or Node ≥ 20)
bun install          # or: npm install

# 2. Generate the Prisma client
bunx prisma generate

# 3. Run
bun run dev          # or: npm run dev  → http://localhost:3000
```

## Demo accounts — password: `comboni2026`

| Tier | Email |
| --- | --- |
| Student (Grade 11A) | `dagim.darimo@student.csss.edu.et` |
| Teacher (Physics, class teacher 11A) | `yonas.girma@csss.edu.et` |
| Director (read-only oversight) | `director@csss.edu.et` |
| Super Admin (Principal) | `sr.lucia@csss.edu.et` |
| Guardian (3 children) | `ejigu.lema@parent.csss.edu.et` |

## Start from an empty database (optional)

Delete `db/custom.db`, then rebuild from the seed scripts:

```bash
rm db/custom.db
bunx prisma db push
bunx tsx prisma/seed.ts
bunx tsx scripts/backfill-daily-attendance.ts
bunx tsx scripts/seed-guardian.mjs
bunx tsx scripts/seed-guardians2.mjs
bunx tsx scripts/shorten-news.mjs
```

## Deploy

`src/lib/db.ts` contains a serverless (read-only-filesystem) adaptation:
on Vercel the bundled database is copied to writable `/tmp` on first request
per instance; writes work normally, cold starts reset to the seeded
snapshot. Import this repo at [vercel.com/new](https://vercel.com/new) and
deploy — no environment variables required.

The `build` script produces a `standalone` bundle for any Node/Bun host:

```bash
bun run build
bun run start        # serves .next/standalone/server.js on port 3000
```

## Repository notes

| Path | What it is |
| --- | --- |
| `src/` | Next.js App Router application — single route `/`, client-side module navigation, 40+ API endpoints |
| `prisma/` | Prisma schema (SQLite) + seed script + the real Grade-11 roster file |
| `db/custom.db` | Seeded database snapshot — sessions purged at packaging time |
| `public/school/` | Real school media — crest logo + 57 campus photos |
| `public/icons/` | PWA icons (installable web app) |
| `scripts/` | Data seeding helpers + the source packager |
| `SETUP.md` | Source-package quick-start notes |

> **In-app source download** — the app's "download source" feature serves
> `public/downloads/comboni-school-os-src.zip` (excluded from this repository
> to avoid packaging the package inside itself). Regenerate it any time with
> `bun scripts/package-source.mjs`.

## Student News — a 3D "coverflow" stage

Five physical-material story cards (leather / kraft / holographic foil /
festival plaster / metal ticket) with polaroid photo fans, spring drag
navigation and a frosted dock pill. Fully manual navigation (drag, dock
arrows, keyboard, wheel) — the deck never auto-advances.

---

Saint Daniel Comboni Catholic Secondary & Preparatory School · EST. 1991 · Hawassa
