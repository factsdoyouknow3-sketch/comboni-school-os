
## 2026-12-30 — Classes deck headline: gradient-box fix in light mode (deployed)

**User asks**: in teacher mode / Classes in light mode, a dark gradient box (black on the left fading to golden) overlays the area directly below "TEACHING DECK". Fix it perfectly, fast.

**Root cause** — the "box" was the `My Classes` h1 itself, painting its title gradient as a **solid rectangle instead of letterforms**: the inline style used the `background:` **shorthand** alongside the `WebkitBackgroundClip`/`backgroundClip: "text"` longhands in one React style object, and the runtime **drops the clip longhands when a covering shorthand is present** — the deployed node's style attribute held `background: linear-gradient(…)`, `color: transparent`, `-webkit-text-fill-color: transparent` and **no background-clip at all**. Fully transparent text + unclipped gradient = a solid bar. In light it read near-black (#3A2D1C) fading to champagne gold (#C09A3E) — exactly the reported artifact; in dark it was a white→gold bar (present since the dual-theme go-live, unnoticed: the earlier PIL brightness checks can't see text-vs-box). Proven live before touching code: swapping the shorthand for the `backgroundImage` longhand on the production node made the letterforms render instantly.

**Fix** (9008d62, 1 file, 5+/1−): `background: pal.titleGrad` → `backgroundImage: pal.titleGrad` on the ClassHub h1 (hubs.tsx), with an inline comment recording the shorthand/longhand trap. The onboarding and download-gate headlines already used the longhand pattern — that's why they never broke. Computed style now reads `background-clip: text` in both modes.

**Verified locally** (agent-browser E2E as Mr. Yonas Girma, dev server): 390×844 light — headline is espresso→gold gradient **letterforms**, no dark box below the eyebrow, porcelain cards with warm shadows intact; 390×844 dark — white→champagne letterforms (zoom-crop confirmed gradient across glyphs); 1280×800 dark + light — headline text renders, layout unchanged.

**Live-verified on production** (comboni-school-os.vercel.app, dpl_J7QbNA227SquQh9uqmk2Mc7ViLR5, READY): computed `-webkit-background-clip: text` on the production node in light and dark; VLM-verified zoom crops — light shows espresso-to-gold gradient text with a thin champagne shimmer line and clean cards, dark shows readable white-to-gold text; full-page light pass shows all five cards in order, no dark artifacts.

**Process note**: origin/main was already current (the dual-theme push had landed in the lost-context stretch); reset --mixed to origin/main, committed only hubs.tsx, PAT push 1817642→9008d62, files-deploy via vercel-deploy.py. `.env`/db/schema stayed uncommitted per the standing rule.
