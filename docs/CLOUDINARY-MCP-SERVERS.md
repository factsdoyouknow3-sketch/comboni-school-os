# Cloudinary MCP Servers — What Matters for Comboni School OS

The Cloudinary MCP offering consists of **one primary server** (Asset Management)
plus **optional extra servers**. Below is each server, what it does, and — most
importantly — whether it is worth enabling for **this** app.

## The primary server

### Asset Management — REQUIRED (the one to connect)

- **What it does**: live operations on the account's media — listing, searching,
  tagging, renaming, folder management, and deleting real assets in the
  Cloudinary library.
- **Importance for this app**: **High — connect this one.** It is the actual
  runtime integration point for the app's media (school gallery, news photos).
  Everything else is guidance; this one executes.
- **How to connect**: Cloudinary Console → **Plugins** page → enable the
  **Asset Management** MCP server → complete the **OAuth login** flow.
  Note: an agent cannot self-register the MCP connection — the OAuth consent
  must be approved by the account owner interactively.

## The optional extra servers

### Upload — IMPORTANT for this app

- **What it does**: reference for signed/unsigned uploads, upload presets,
  transformations-on-upload, large files, remote uploads, signature
  generation; SDK vs REST API vs Upload widget decision guidance.
- **Importance for this app**: **High.** This is the fix for the app's one
  production storage gap: file uploads on Vercel are **instance-local** —
  anything written to the function's filesystem (photos attached to news,
  gallery albums) is lost on every cold start. Signed uploads from a Next.js
  API route (`/api/uploads`) straight into Cloudinary make media durable.
- **Enabling**: the reference skill (`cloudinary-upload`) is already installed
  in this workspace, so the knowledge is available locally; connecting the MCP
  server adds no live capability beyond that (it is docs/reference, not
  execution).

### Transformations — IMPORTANT for this app

- **What it does**: building and debugging transformation URLs — resizing,
  cropping, effects, overlays, format/quality optimization, eager
  pre-generation of slow effects.
- **Importance for this app**: **High.** The gallery and news images should be
  delivered through `f_auto, q_auto` (browser-optimal format + compressed)
  and size-restricted URLs instead of full-resolution originals. This is a
  direct **page-speed** lever (the site's load-time goal) and cuts bandwidth
  for the phone-first users.
- **Enabling**: reference skill installed locally (`cloudinary-transformations`).

### Next.js — USEFUL for this app

- **What it does**: guidance for `next-cloudinary` components (`CldImage`,
  `CldUploadWidget`, `CldOgImage`), signed server-side uploads, and
  environment-variable setup in Next.js apps.
- **Importance for this app**: **Medium.** The app is a Next.js 16 codebase, so
  when the Cloudinary integration is actually wired in, this is the exact
  pattern set needed (signed upload route + `CldImage` delivery in the
  gallery grid). Valuable on implementation day, not before.
- **Enabling**: reference skill installed locally (`cloudinary-next`).

### Docs — LOW priority for this app

- **What it does**: looks up implementation details in the current Cloudinary
  documentation (APIs, SDKs, webhooks, account settings).
- **Importance for this app**: **Low.** Redundant with the topic-specific
  skills above for this app's needs; useful only for exotic questions
  (account settings, webhooks, DAM administration) that the school OS does
  not currently use.
- **Enabling**: reference skill installed locally (`cloudinary-docs`).

### Video — NOT needed for this app

- **What it does**: Cloudinary Video Player integration, adaptive/progressive
  delivery, captions and chapters.
- **Importance for this app**: **None today.** The school OS has no video
  features (no recorded lessons, no announcements video). Skip unless
  video announcements are added later.
- **Enabling**: reference skill installed locally (`cloudinary-video`).

## Bottom line

| Server | Verdict | Why |
| --- | --- | --- |
| Asset Management | **Connect** | the only server that performs live asset operations |
| Upload | Read the skill | durable media — the cold-start upload fix |
| Transformations | Read the skill | `f_auto/q_auto` delivery = faster loads |
| Next.js | Read when integrating | wiring patterns for this codebase |
| Docs | Skip | covered by the specific skills |
| Video | Skip | no video features |

Only the **Asset Management** server needs the interactive OAuth connect on
the Cloudinary Plugins page. The five optional servers are guidance/reference
only — their knowledge is already present in this workspace as local skills,
so nothing is lost by leaving those MCP boxes unchecked. The practical next
step when media persistence is wanted: connect Asset Management, then wire
`/api/uploads` to signed Cloudinary uploads and deliver gallery/news images
through transformed URLs.
