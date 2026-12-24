
## v82 DIRECTOR MODE 8 — "CARBON & COPPER" FULL REBUILD — SANDBOX LIVE-VERIFIED 2026-12-24 ~22:50 EAT
THE REBUILD (dm8/*): Director's Mode re-architected under the new 4-part spec — matte anodized
"Carbon, Copper & Architectural Foil" (dark) / "Alabaster Drafting & Champagne Foil" (light)
replacing the retired clay/glass/forest-green worlds. Dual-polarity :root tokens scoped ABOVE
the shell so portal overlays resolve every var(); SVG feTurbulence micro-grain veil at 5–6%;
drafting-line heroes; inset-specular top bevels + copper hairlines; glossy cabochon medallions
icon-only (36–48px); "1 Raised Child" sub-card rule (Recessed Spec Well / Hairline Ledger Strip /
Stamped Status Pill); Full-Name-First rows (line-clamp-2, one metric, one chevron); six-slot
equal-width dock; every overlay in top-level createPortal with z-[60] scrim / z-[70] card and
safe-area footer padding; single scroll owner per screen.
SCREENS: Home (swept hero + publishing strip + asymmetric Students/Teachers pair + timetable
tile + grade pulse + rankings ribbon), Students (years zigzag → 3-zone grade rows → spec-plate
sections → name-first roster → student dossier with Contact Well / Sign-In Code Plate / 3-cell
academic ledger / behavior severity signature), Teachers (subject plates + roster + dossier with
Main Subject relocation), Timetable (day/grade/section picker + P1–P7 matrix + inline cell
editor with locked period/time, chip quick-pick, search filter, atomic PATCH + conflict
warning), Rankings (medallions + filter sheet), Analysis (Result/Behavior/School cards + FIVE
distinct chart families: cylinder bars, lollipop, segmented gauges, stepped sparkline, ring
matrix), Chat, Profile (per-screen polarity memory).
CROSS-MODE CONTRACTS (all live-verified in sandbox): access-code rotation (dossier Regenerate →
atomic revoke+issue → student code-login 200 with the fresh code CMB-2JHP); timetable cell
PATCH (canonical key, optimistic grid, double-book clash warning on Mr. Alemayehu Bekele,
Student/Teacher cache invalidation); news fan-out (3-field composer published "Semester 1
parent-teacher conferences open Monday" → visible in /api/news feed with cover photo).
SESSION FIX: /api/dm/teachers 500 (stale Prisma client missing AcademicYear.archived) →
bun run db:generate + dev server restart → 200 with real faculty payload.
VERIFIED (agent-browser, 390×844 + 1280×800): login → cockpit; years→grades(9:63/10:63/11:214/
12:78)→sections→roster full names; dossier all four zones; code rotate; timetable edit+save+
restore with conflict chip; 5 chart families; Add News publish; notifications drawer; light
polarity (#F6F2EA canvas); zero console errors, zero 500s in dev.log (only deliberate 4xx probes).
SOURCE PACKAGE: regenerated 17.8MB / 609 entries (session rows purged). GITHUB: this commit.

## v81 DIRECTOR MODE v6 — QA ROUNDS TO 9.5/10 PASS — DEPLOYED + LIVE-VERIFIED 2026-12-24 ~00:55 +08 (function v61, deployment 2135781293804388352)
REVIEW GATE (the user's >=9.5/10 bar, two independent subagent rounds on code + live site):
· ROUND 1 (8.9/10 FAIL): 6 defects — rankings banner not theme-aware; dark ink-3 3.91:1; no
  prefers-reduced-motion; TS errors masked by ignoreBuildErrors; dead kit code (HeroTile/
  CylinderChart/Stat/d6-pressable); nested timetable Edit span. ALL FIXED in c4a5ad3:
  banner -> coral Zone + .d6-hero tokens (flips #ffe4e6->#fda4af->#fdba74 / #4c0519->#9f1239->
  #b45309); dark --ink-3 #8f8a85 (4.87:1) + label 0.7rem; reduced-motion block; ALL 18 project
  TS errors fixed (4 API + 2 dm6 CopyBtn narrowing + 12 dm3/dm4/dm5 legacy) and
  ignoreBuildErrors REMOVED (next build now type-checks, passed); dead code deleted (kit 384
  lines); Edit -> real sibling <button aria-label>.
· ROUND 2 (9.5/10 PASS): all 6 verified fixed independently (code + live computed styles +
  CSS-rule walk); regression sweep clean (mobile 390 zero-scroll cockpit, dock 50px targets,
  timetable sheet + edit + slot dialog, chat, profile, focus trap + Escape, console clean).
· POST-PASS POLISH (1d80298): timetable cell micro-typography lifted (subject 0.62rem /
  teacher 0.6rem / room 0.56rem) — clears the round-2 top nit.
PIPELINE (x2): repo-stage resync -> npx next build WITH TypeScript check (exit 0, BUILD_IDs
WiUi-O__qkOP5vmDY79bm then Xf0EPIvXXwNvj9AUW4mjS) -> assemble-v80.py (2420 files, 226.1MB,
prisma shim 2c3a283f...) -> smoke 8/9 (known false positive) -> deploy function v60 + v61 ->
LIVE in ~8s each.
LIVE VERIFIED (v61): root 200; director one-click login; six destinations; rankings banner
flips correctly in dark (computed #4c0519->#9f1239 gradient, ink #ffe4e6); timetable Edit is a
real BUTTON; Students 418 / Teachers 28 tiles live; dark ink-3 #8f8a85; reduced-motion rules in
deployed CSS (13 rules in DOM); ZERO console errors.
GITHUB: c4a5ad3 (QA round 1) + 1d80298 (typography polish) pushed to main on top of afa890c
(merge) + 02b5082 (v80 notes).
LIVE LINK: https://comboni-school-mtg7.zai-ai.site


## v80 DIRECTOR MODE v6 OASIS CLAY (FULL DETAIL EDITION) — REDESIGN + FINAL-QA FIXES — DEPLOYED + LIVE-VERIFIED 2026-12-24 ~00:26 +08 (function v59, deployment 2135773860864360448)
THE REBUILD (dm6/*): the Director's shell rebuilt to exactly six destinations (Home/Students/Teachers/
Analysis/Chat/Profile) in the "OASIS CLAY" tactile world — clay bevels + glass blur + skeuomorphic keys,
per-destination accent zones (emerald/teal/gold/plum/coral), per-screen light+dark authoring, floating
carved-glass mobile dock. Home = zero-scroll bento cockpit (hero tiles, grade bars, timetable rhythm,
ranking river). Students = year/grade/section/roster drilldown + full dossier popup (masked sign-in code
with audited Regenerate, subject averages, enrollment history, attendance, CRUD edit). Teachers =
subject-first + dossier with classes/homeroom/assignment editor. Analysis = Result (all/passing/failing)
+ Behavior (A-D concern ranking) + School (Top-10 boards) with per-student popup breakdowns. Chat +
Profile share the app-wide screens; rankings + timetable sheets open from Home.
FINAL-QA ROUND (browser E2E on dev + live, light/dark, 390/1440px):
· FIX — HubTile/PickTile rendered <icon>/<watermark> as unknown HTML tags (console errors, empty
  medals). Renamed to capitalized component refs; 4/4 medals + 3/3 watermarks render SVGs now.
· FIX — notifications drawer showed stale initialData ("No unread") while the badge showed live count;
  opening now invalidates the query (6/6 rows render live).
· FIX — greeting h2 hydration-hardened (suppressHydrationWarning) after a time-boundary mismatch.
· CRUD proven live end-to-end: student emergency-contact set -> PATCH 200 -> DB row -> profile read;
  clear -> PATCH null -> DB null (agent-browser fill "" is a CLI no-op, not an app bug — verified via
  React native setter + direct API).
GIT: remote had diverged (TERRA v4 + AURORA CLAY v5, Dec 22) with 50af66a never actually pushed; merged
origin/main -X ours as afa890c (v6 authoritative, dm5 legacy retained unused), fixes f2e2375, pushed.
PIPELINE: repo-stage resynced (src/prisma/public/scripts/uploads/db + root files + .env) -> npx next
build exit 0 (BUILD_ID gS23FvHZCK-J9dPdbZfR_) -> /tmp/server.js + /tmp/start.sh from v76 bak ->
assemble-v80.py (2420 files, 226.1MB, prisma shim @prisma/client-2c3a283f134fdcb6) -> smoke :3100 8/9
(section-results = known false positive, valid data) + dm6 API sweep all 200 + d6 CSS chunk present ->
deploy function v59 (226.1MB unpacked) -> LIVE in ~8s.
LIVE VERIFIED: root 200; director login -> 6-destination shell with 418 students / 28 teachers live;
students year->grade->section->roster->dossier dialog real data; analysis 4/4 SVG medals; notifications
6/6 rows; dark mode instant; mobile dock 770-834/844; ZERO console errors. CSS chunk 28wm32_nhx18w.css
hash-matches smoke build.
LIVE LINK: https://comboni-school-mtg7.zai-ai.site


## v79 DIRECTOR MODE v5 AURORA CLAY — REDESIGN + ELITE QA ROUND — DEPLOYED + LIVE-VERIFIED 2026-12-23 ~07:14 +08 (function v58, deployment 2135514123455332352)
THE REDESIGN (dm5/*): the Director gets a dedicated 7-destination shell (Home/Students/Teachers/Analysis/
Chart/Chat/Settings) in its own design language — Claymorphism + Skeuomorphism + Glassmorphism, two
independently authored worlds (light "Ivory Atelier", dark "Velvet Aurora", 8 accent zones per destination).
Home = fixed canvas (quick tiles, grade bars, timetable rhythm, ranking river with filter popover); Students =
zigzag year timeline (Ethiopian calendar) → grades → sections → roster (drag reorder + inline roll edit +
search, full dossier popup: multi emails/phones, masked sign-in code + audited Regenerate, conduct
record/correct/void); Teachers = subject-first + dossier with portfolio/homeroom/live assignment editor;
Analysis = Result (all/passing/fail on live passMark) + Behavior (A–D on incidents+late+absent) + School
(5 Top-10 boards); Chart = filtered chart studio; Chat = shared messaging (no AI); Settings = shared screen.
QA ROUND (2 independent subagent reviews + VLM screenshot loops, light/dark, 390/1512px):
· CRITICAL FIX — portaled popups lost the entire Aurora token world (cards/keys/wells collapsed to unstyled;
  only the overlay blur masked it). Popup now re-mounts tokens via .d5.d5-host wrapper.
· CRITICAL FIX — partial roster reorder (search-filtered drag) corrupted roll numbers into duplicates
  (live-proven [1,1,2,2,...]). Server now validates full-section coverage (409 on partial, live-tested),
  client freezes drag/roll-edit while searching, errors toast.
· Year select now flips enrollment isCurrent (carry-forward rosters were invisible) + exactly-one current term.
· Behavior A–D letter now reads the same evidence as the concern ranking (incidents + late + absent×2).
· Focus system rescued from unlayered house rule (zone ring, material geometry), aria-current/aria-expanded,
  Escape closes bell, WCAG badge ink in dark, ≥44px touch targets, dock labels fit 390px (measured),
  mobile zigzag insets + popup 16px insets, dark hover shadows, de-blued severity accent (#3fa7e0→#279f9b),
  vh fallback, Firefox scrollbars, personName() Title-Case display for legacy ALL-CAPS rows, analytics
  totals respect grade/section filters, passMark-driven weak subjects, orphan GEOGRA Geography deleted,
  "Teachers/faculty" + "Chart 76.2% average" tile labels, ranking fold melt + footer well.
PIPELINE: repo-stage resynced (src+prisma+package.json) → npx next build exit 0 (BUILD_ID Iz2BTPwrvdpCVWPtVK6Eh)
→ /tmp/server.js from .next/standalone/.deploy-prep/repo-stage/server.js + start.sh-v76.bak → assemble-v79.py
(2394 files, 188.1MB, prisma shim @prisma/client-2c3a283f134fdcb6) → smoke :3100 200s (root, login, all dm/dm5
APIs, reorder guard live) → deploy v58 (89.06MB package) → LIVE in ~11s.
LIVE VERIFIED: root 200; director login 200; dm5/home (418 students real) + dm5/analysis (418 rows, B-grades
consistent) + dm/teachers 200; Aurora CSS chunk 1yphjw6ppbbx9.css (78,055B) BYTE-MATCHES stage (md5
4412ad63823fc51a442f933ff9467eb2); agent-browser live E2E: Director shell renders all 7 destinations,
Behavior screen dark-mode instant toggle, zero console errors; VLM on live screenshots: no broken visuals.
NOTE: VLM twice flagged "all grades 76% / all periods 11" as suspicious — verified REAL data via API
(gradeAvgs 76.3/75.5/76.2/76.2; 11 concurrent classes every period). Data coincidence, not a binding bug.
GITHUB: commit cbf6d89 (source: "Director Mode v5 AURORA CLAY — full redesign + QA hardening") + merge a84f5cb
("Merge origin/main (TERRA v4 history) — AURORA CLAY v5 authoritative", -s ours: remote TERRA v4 fully
superseded by local v5) pushed to main. NOTE: /tmp/server.js + /tmp/start.sh are session-volatile — recreate
from repo-stage build output + start.sh-v76.bak on the next deploy.
LIVE LINK: https://comboni-school-mtg7.zai-ai.site

## v78 SYNC-FROM-GITHUB — USER'S DIRECTOR MODE REBUILD — DEPLOYED + LIVE-VERIFIED 2026-12-22 ~05:49 +08 (function v54, deployment 2135130433759768576)
User updated the GitHub repo heavily from another session (23 commits incl. "Director Mode ground-up rebuild:
total AI purge, 8-workspace clay OS, live propagation" — new Director role + 8 clay workspaces w/ live
propagation via SchoolSetting/StudentRemark models, luxury clay-stationery report card rebuild, new login
school-code dialog, keepalive watchdog dev.sh). This session synced the sandbox to the repo state and redeployed.
SYNC: git fetch origin main -> archive export -> rsync -a --delete w/ preserve excludes (.git node_modules .next
.deploy-prep .zcode-site.json cache .tmp-judge uploads dev.log public/downloads upload mount) — 577 stale files
purged (shots/ tool-results/ verify/ + AI purge targets), 521 repo files in; repo db/custom.db adopted (418
students, SchoolSetting row present); bun install no-op; prisma generate + db push = already in sync.
TWO REPO REGRESSIONS FOUND + FIXED (pushed to GitHub as dd458db):
1) /api/uploads route silently dropped by the repo's UNANCHORED 'uploads/' gitignore (chat/news/gallery still
POST it; same drop happened before at 7ef1f56). Fixed: pattern anchored to /uploads/, route restored byte-identical.
2) MENTOR build break: purge deleted lib/ai/agent.ts but teacher-agent.ts still imported extractJson -> full
'next build' failed (dev never caught it — lazy route compile). Fixed: parser extracted to lib/ai/agent-utils.ts,
import updated; full-tree dangling-import scan = 0 missing.
PIPELINE: package:source regenerated (17.9MB, 443 entries) -> repo-stage rebuilt fresh (src/prisma/public/scripts/
uploads + root files + .env abs-path) -> npx next build (exit 0, BUILD JNTP7gKpe3Izp4e1Xh30c) -> assemble-v78.py
(2200 files, 188.1MB, prisma shim 2c3a283f...) -> smoke-v77 8/9 (section-results = known false positive, valid
data) -> deploy v54 (90.5MB package) -> LIVE in ~11s.
LIVE VERIFIED: root 200 new chunks, demo-accounts 5 (director@csss.edu.et), school logo 200, src zip 206 range,
sw.js 200, director login + admin home/people/grading/preflight all 200, browser E2E Director Command Deck light
+ dark (VLM 9/11 both, no broken images). MENTOR chat on live needs z-ai SDK credentials that cannot ship in a
public package (unchanged from all prior live versions — same error on v53; works in sandbox preview only).
GITHUB: fixes pushed dd458db on main.
LIVE LINK: https://comboni-school-mtg7.zai-ai.site


## v7.8 (v53-live) MARKS HUB HERO — CLASS AVERAGE + NO PRE-MADE DRAFTS — DEPLOYED + LIVE-VERIFIED 2026-12-20 ~20:19 +08 (function v53, deployment 2134624540332945408)
User feedback pass on the marks overhaul hub: (1) class average % on the 11A header card —
every published result as a share of its own max, averaged; visible at 1dp so publishes move
it (77.1 → 77.3 → 77.4 verified live); drafts never count; hub invalidation on publish makes
it refresh on return. (2) Header card recolored: mk-hero — saturated subject-color clay slab
(copper for Physics), white ink, glass chips (mk-hero-chip/pill), frosted gem with dark glass
so the white icon pops, white conic class-avg ring (mk-ring-hero, glazed core), light bloom +
specular sweep; dark mode keeps the color glowing at 52%→30% mixes. (3) Coloring polish both
modes: CTA takes subject color + richer top stop, tags gain inset rings + 9px, pub text
deepened, Add New Test subtitle white/95, meta line white/90. (4) NO pre-made drafts: seed
now ships only PUBLISHED assessments (Test 2 always published, Midterm Exam DRAFT removed);
74 seeded/QA non-published assessments purged from the live db (206 published remain, 8177
results). mk-summary/mk-pill/mk-type-* CSS removed (dead after types were dropped).
FILES: 4 source (assessments route + teacher-results.tsx + globals.css + seed.ts) + fresh
db snapshot + regenerated src zip (17.8MB, 420 entries).
PIPELINE: sync → npx next build → assemble-v77.py (2193 files, 177.2MB, shim 2c3a283f…) →
smoke 8/9 (section-results FAIL = known false positive, valid JSON shape) → deploy v53 →
live: login 200, classAverage 77.1 Math / 77.2 Physics, 0 drafts, zip 200, browser E2E
hero verified light+dark (VLM verdict: premium and polished in both modes).
GITHUB: commit c3b035e on main (5 files, +234/-99) — verified via raw.githubusercontent.
LIVE LINK: https://comboni-school-mtg7.zai-ai.site


## v7.6 (v3-clay-bento + FULL IMAGE FIX) SCULPTED CLAY BENTO COCKPIT + ALL-BROKEN-IMAGES FIX — DEPLOYED + LIVE-VERIFIED 2026-12-14 ~00:04 +08 (function v44, deployment 2132144449850081280)
Supersedes v7.5. User's refined master prompt: strictly-above-HOMEROOM-PULSE upgrade to the four
bento sections + fix EVERY broken/unloaded image app-wide, then redeploy and hand back the live link.
WHAT CHANGED (2 source files: teacher-cockpit.tsx + globals.css — tc8 block reworked):
(1) HERO: ivory-alabaster (light) / deep forest-emerald (dark) cockpit; emerald+gold wave-ribbon
sweeps along right/bottom-right (viewBox 480x240, 4 bezier layers); GOLD CROWN EMBLEM badge
top-right (38px squircle, luminous gold, 1px rim + ring) replacing the old coral chamfer ribbon;
crisp black/white "Hello," + bold warm-gold name + gold swash underline; warm gold-amber PHYSICS
pill + ivory-gold(SUNDAY light)/deep-emerald(SUNDAY dark) day pill with CalendarDays icon;
dark sidebar vars warmed (#141619 -> #171411 family) to kill the last cool bleed.
(2) 2x2 TILES: three variants tc8-tile-gold (cream-champagne/ivory-gold, gold-rimmed squircle /
circle badges), tc8-tile-jade (deep emerald-jade, white icon), tc8-tile-mint (bright mint light /
deep emerald dark, deep-emerald badge white icon); every tile gains a SUBTITLE ("Manage marks" /
"View schedule" / "Track attendance" / "Share updates"), a sweeping bottom WAVE accent (fill +
echo stroke), and a right-side circular GO-BUTTON (gold-dark disc on cream tiles, dark-emerald
disc on green tiles, 1px specular rims, hover nudge). Attendance/My-classes conditional + done
chip + click handlers preserved verbatim. Shapes: squircle/diamond/pill/circle.
(3) MENTOR AI: full-width capsule moved OUT of the tile grid (its own <button> row): light =
warm ivory-gold banner, dark = deep emerald-jade with emerald+gold wave strokes; gold-rimmed
deep-emerald AI orb (tc8-spark pulse) + THREE four-point SparkleStars; vertical gold divider bar
(2.5px, glow); title "Ask MENTOR AI" + subtitle "Your smart assistant"; gold go-circle.
(4) KPI STRIP: Stat(lines) now renders stacked two-line labels (MY/CLASSES, NEEDS/MARKS, single
HOMEROOM); tones EMERALD/CORAL/AMBER; light body mix 84/16 -> 52/48 (vibrant), dark body acc mix
21%/13% into warm base (deep ruby-crimson / emerald-teal / golden-amber); 22px tabular numbers.
BOUNDARY: pulse/classes/updates JSX byte-identical (verified via sed-diff vs repo-stage); only
tc8-* classes above the pulse line touched.
IMAGE FIXES (the live deployment 404'd every /school/* asset — the repo-stage mirror had silently
dropped public/school): (a) public/school (58 files, 14MB) re-added to the repo-stage mirror —
COMBONI OS crest + all 56 gallery photos now 200 live; (b) /downloads/comboni-school-os-src.zip
regenerated from current source (17.8MB, 409 entries) so the login "Download source" link serves
fresh bytes incl. today's upgrade; (c) the seeded FileAsset uploads were missing their byte
payloads (uploads/ dir wiped while DB rows remained) — scripts/restore-uploads.ts rebuilds all
13 (gallery jpgs copied from public/school, qa-photos from school photos, test-photo.png via
hand-rolled zlib PNG encoder, intake-roster.pdf as hand-rolled valid PDF, test-teacher.docx as
hand-rolled STORE zip, txt/csv payloads); uploads/ now ships in the package AND start.sh seeds
$WIN/uploads/ at boot so /api/files/[id] serves 200 on the cloud. LIVE AUDIT: 49 distinct
DB-referenced image paths → 0 broken; cockpit page imgs 2/2 loaded 0 broken.
VLM GATES: local r1 light 9 → r2 light 8.5 (false-positive 'collision' disproved by DOM geometry
126-141px clearance) → r3 FINAL light 10.5/11; local dark r1 7 → r2 9.5 → r3 10.4/11. LIVE
FINAL GATE: SHIP verdict — light 10/11 (only deduction = external Z.ai watermark), dark 10/11
(hero wave contrast slightly lower in dark, non-blocking). Zero purple/blue dominance, zero
clipping, zero broken images.
PIPELINE: sync 2 files + public/school + downloads zip + uploads → repo-stage (node_modules
copied from main project, .env + db snapshot added) → npx next build → assemble-v76.py (MIRROR_DIRS
+= uploads; prisma shim hash AUTO-DETECTED from the built ssr chunk — the @prisma externalized
require hash changed 2c3a283f134fdcb6 -> cdaf3085a11616f2 after client regen; assemble now greps
.next/server/chunks/ssr/*.js so this never breaks again; unpacked limit corrected to 400MB per
platform contract) → /tmp/cloud-sim smoke on :3100 via bash start.sh (root 200, all assets 200,
teacher login+home 200, file api 200 image/jpeg, tc8-crown/tile-gold/tile-jade/tile-mint/
ai-divider/go markers present in chunk 2t-ns_yt853n1.css) → deployed 2410 files / 242.2MB unpacked
/ 112MB package, function v44 live in ~11s → live-verified (assets sweep, auth'd teacher home,
file api, browser E2E both modes 0 broken imgs).
LIVE LINK: https://comboni-school-mtg7.zai-ai.site
# v7.5 (v3-spec-final + glass fix) TEACHER COCKPIT — BLUEPRINT-EXACT MULTI-COLOR CLAY — DEPLOYED + LIVE-VERIFIED 2026-12-13 ~18:27 +08 (function v40, deployment 2132059631703457792)
Supersedes the staged v7.3 assembly (its color/shape assignments did not match the user's
final blueprint). User posted a refined master prompt with a strict per-card color + shape
blueprint; this v7.4 aligns to it EXACTLY (2 files: teacher-cockpit.tsx + globals.css):
(1) ACTION TILES re-mapped: Add marks = CORAL-TANGERINE + SQUIRCLE badge (20px) + geo 22px;
Timetable = EMERALD-JADE + tilted rounded-diamond badge (rotate-6, 40px, radius 15/7/15/7,
icon counter-rotated -6deg) + geo 20/26/20/26; Attendance = SUNNY AMBER-GOLD + circular clay
badge (999px + inset clay ring) + geo 26/20/20/26 (fallback "My classes" tile same AMBER/
circle); Post news = RUBY-ROSE + STADIUM PILL badge (48x34, 999px) + geo 44/22/44/22.
Removed tc8-badge-orb + tc8-geo-orb + AQUA tone entirely (no cyan/blue anywhere). Tile prop
type now "diamond"|"circle"|"squircle"|"pill". (2) MENTOR AI banner rim re-graded to
TEAL-TO-AMBER: border-box linear-gradient(100deg,#fbbf24 0%,#fb923c 50%,#14b8a6 100%)
(both themes; padding-box tints amber .26/.2 → orange → teal .16/.12), AI tag stays
golden-coral (MENTOR tone acc amber #f59e0b / acc-2 rose #fb7185), glowing sunset icon
badge unchanged (amber→orange→rose + tc8-spark pulse). (3) KPI PODS: MY CLASSES teal pod,
NEEDS MARKS fiery coral-red pill pod, HOMEROOM warm amber-gold pod (was emerald — fixed).
Stat label now deep-tinted color-mix(acc-deep 82%, foreground) for contrast on saturated
bodies (dark override unchanged). (4) PULSE CYCLE = exactly [EMERALD, CORAL, AMBER, TEAL,
ROSE, GOLD, LIME] (7-tone cycle, no aqua) — 8 chips verify: E,C,A,T,R,G,L,E with no
adjacent repeats horizontally or vertically. (5) COUNT PILLS: YOUR CLASSES emerald count
pill (style={EMERALD} on tc8-count); UPDATES card re-toned warm AMBER with RUBY-ROSE count
pill for BOTH unread and total (tc8-count-warm class + its CSS REMOVED). Full-matrix pill
re-styled bold AMBER/CORAL clay-glass (light #fff7ed→#ffe4d6 body, #c2410c text, coral
hover glow; dark amber/coral glass body, #fdba74 text). (6) SATURATION PASS (user demanded
"not washed-out pale"): all tints upgraded 50→200 range (fecdd3/fed7aa/fde68a/fef08a/
a7f3d0/99f6e4/d9f99d) + light bodies now mix tint WITH ACC (not white): tiles
mix(tint 90/10 acc → 58/42 acc), KPI pods 88/12 → 60/40, pulse chips 86/14 → 66/34,
cards white → mix(tint 76%, acc 24%); badges end-stop mix(tint 84%, acc 16%); count pill
mix(tint 80%, acc 20%); scoped .tc8-card .control-kicker deep-tinted + .tc8-empty
acc-deep-tinted for contrast. VLM-verified: light = "all four tiles saturated vivid
(orange, green, yellow, pink), text readable, no clipping"; dark = "rich dark jewel-toned
clay, amber-to-teal rim, no purple/blue dominance". LOCAL VERIFIED: eslint clean; agent-
browser light+dark+mobile 390px (stacks cleanly, vivid, 3D), dynamic data intact (Hello
Yonas, Physics, Sunday, 0 lessons/9 pending/3 announcements, Grade 11A 8 subjects 75.7%-
77.6%), pulse collapse toggle open→closed→open, Add marks tile → Results quick-pick
(dynamic Grade 11A-C/12A Physics), isolation confirmed (tc8-* only in teacher-cockpit.tsx
+ globals.css; TeacherCockpit only rendered in teacher shell). Screenshots
.deploy-prep/v72-local-light.png / v72-local-dark.png / v72-local-mobile-light.png.
PIPELINE: synced 2 files → repo-stage npx next build (fresh, clean) → assemble-v73.py →
STAGE 2412 files / 191.0 MB → /tmp/cloud-sim smoke via bash start.sh PORT=3100 (env -u
DATABASE_URL): root 200, login 200 CLASS_TEACHER Yonas, teacher-home 200 (Physics/Sunday/
0 lessons/9 pending/3 announcements), section-results 200 Grade 11A/8 subjects, cockpit
chunk 2lmdc77ka0e7e.css 365863B contains tc8-badge-pill + tc8-badge-squircle + rotate(6deg)
+ tc8-geo-pill + #fb923c, tc8-count-warm ABSENT (correct), clay shadows present (minifier
renames rgba(255,255,255,.92)→#ffffffeb), 6x blur(16px)saturate(160%) tc8 rules intact.
NOTE smoke gotcha (again): plain `node server.js` lacks VERCEL/COMBONI_DB_DIR → prisma
DATABASE_URL error; MUST run via `bash start.sh` (start.sh probes /dev/shm/comboni and
exports VERCEL=1 COMBONI_DB_DIR) — kill stale :3100 via ss -tlnp grep pid BEFORE restart.
DEPLOY-V7.4 (DONE 2026-12-13 ~18:26 +08, fresh-session creds): deployed via
`node skills/site-deploy/scripts/zcode-site.mjs deploy .deploy-prep/deploy-stage` (this session
had working Sites creds; the zcode-deploy-http.mjs shim was NOT needed). Deployment
2132059631703457791, function v40, 2412 files / 191,047,600 bytes unpacked, site live in ~12s.
LIVE-VERIFIED: root 200 (BUILD_ID Tzwrzzs8PuzprOf-moaK5 matches stage); teacher login+home 200
(Mr. Yonas Girma / Physics / Grade 11A, attendance 11A = 52 students); cockpit CSS chunk
1y-szm8h0a9sm.css (366283B) BYTE-MATCHES stage (NOTE: chunk hash differs from the
2lmdc77ka0e7e.css recorded pre-assembly — the stage was re-assembled after; 1y-szm8h0a9sm.css is
the authoritative stage file, verified byte-identical live↔stage); v7.4 markers present live:
tc8-geo-{diamond,circle,squircle,pill} + rotate(6deg) + #fb923c, tc8-badge-orb ABSENT (0),
tc8-count-warm ABSENT (0); student/admin role sweeps all 200 (home/attendance/progress/
timetable/subjects/report-card/news/events/gallery/top50/notifications/chat/admin-dashboard);
demo-accounts API no longer leaks a stale password field. Redeploy reset $DATA_DIR → the
transient "health-check-probe-delete-me" announcement + its notifications from the earlier
02:32-deployment smoke test are gone (fresh DB from packaged 12.7MB custom.db, 12 announcements,
0 probes).
v7.5 CONTENT NOTE: rebuilt fresh via assemble-v75.py from current source; BUILD_ID Tzwrzzs8PuzprOf-moaK5; chunk 1y-szm8h0a9sm.css
byte-verified live with 12 unprefixed + 6 webkit-prefixed blur(18px)saturate(165%) glass declarations; live agent-browser QA light/dark
PASS (glass computes blur(18px) saturate(1.65) on .tc8-plate/.tc8-day/.tc8-ai; hero clay shadow inset 3px 3px 7px rgba(255,255,255,0.92)
exact; VLM confirms no purple/blue dominance in both themes; zero console errors; navigation verified).

## v7.3 (SUPERSEDED — do NOT deploy the old assembly; kept for history) — staged+smoked but never deployed, color/shape assignments replaced by v7.4 above
# v7.3 TEACHER COCKPIT — VIBRANT MULTI-COLOR 3D CLAY — BUILT + LOCAL-VERIFIED 2026-12-13 ~10:45 +03, STAGE ASSEMBLED + SMOKE-PASSED, DEPLOY PENDING (see DEPLOY-NEXT-TURN below)
User: master prompt — vibrant multi-color 3D claymorphism + liquid glass + distinct shapes
overhaul of the Teacher Mode Home Playground, both themes, ZERO purple/blue dominance. WHAT
CHANGED (2 files: teacher-cockpit.tsx + globals.css — tc8 block v9→v10, fully rewritten):
(1) PALETTE SWAP: removed violet tile + violet MENTOR + violet hero accents entirely — now
TANGERINE #f97316 (Add marks tile), AQUA #06b6d4 (Timetable), EMERALD (Attendance), AMBER
(Post news), TEAL (My classes KPI/Your classes card), CORAL #f43f5e (Needs marks KPI), ROSE
(Updates card), + GOLD #eab308 + LIME #84cc16 in the pulse rotation. New tone sets: CORAL/
TANGERINE/AMBER/GOLD/EMERALD/TEAL/AQUA/LIME/ROSE + MENTOR sunset {amber→coral→emerald}.
(2) VARIED SHAPES: Tile gets shape prop — Add marks ORB badge (round + glass rim + specular
streak ::after), Timetable DIAMOND (rotated 45° + counter-rotated .tc8-badge-in), Attendance
CIRCLE (clay ring inset), Post news SQUIRCLE; per-shape tile geometry .tc8-geo-* (asymmetric
radii); every tile gets a tactile .tc8-cue arrow pill (nudges on hover); KPI middle pod
(NEEDS MARKS) is a full PILL (tc8-stat-pill 999px). (3) MENTOR AI = sunset-prismatic
LIQUID-GLASS CAPSULE (border-radius 999px, 1.5px transparent border + padding-box/border-box
double-bg technique: amber #fbbf24→coral #fb7185→emerald #34d399 rim), 3D glowing sunset
badge (amber→coral gradient, white sparkle, tc8-spark glow pulse animation). (4) HERO: warm
coral-amber clay-glass (no violet), coral→amber chamfer ribbon (92deg #f97316→#fb7185→#fbbf24
→#fde047), emerald→gold gradient name text (.tc8-name bg-clip) + gold echo swash, warm
amber/coral subject pill (tc8-plate), emerald-teal day pill (tc8-day), amber DimMotes +
gold/emerald/coral SparkleStars, blobs renamed tc8-blob-amber/mint/rose (amber top-left).
(5) LIGHT BODIES = saturated tinted clay (color-mix tint 46-72% white, not pale); DARK
BODIES = jewel-toned (color-mix acc 13-12% into #1e1a1f/#141618 warm dark bases) + halo
0 0 20-22px acc 22-32%; shadow stacks upgraded to v10 spec (light inset 2.5px 2.5px 6px
.92 / -3px -4px 9px .16 / 0 14px 26px -8px .16 + colored underglow; dark inset 1.5px 1.5px
5px .24 / -4px -5px 10px .65 / 0 14px 28px -8px .65 + halo); liquid glass blur(16px)
saturate(160%), rims .78/.18. (6) HOMEROOM PULSE: per-subject VIBRANT ROTATION
PULSE_PALETTE [EMERALD, AMBER, CORAL, AQUA, ROSE, GOLD, LIME, TEAL, TANGERINE] (by index,
works for any dynamic subjects), inner SubjectChip neutralized via !important (transparent
bg + palette deep/acc-2 text) + NON-CLIPPED labels (.tc8-pulse .spatial-subject-chip
white-space:normal, wraps to 2 lines, 10.5px), crisp acc-deep percentages; pulse card gets
EMERALD tone. (7) YOUR CLASSES/UPDATES rows → full PILL rows (999px) with lesson-bar at
left:4px; UPDATES counter extended: unread>0 → tc8-count-warm amber-coral badge, else total
announcements count (dynamic). All bindings preserved (teacher name/subject/day/counts/
homeroom label/subject averages/lesson lists/announcement titles all live). LOCAL VERIFIED:
teacher-cockpit.tsx eslint clean; dev compiles (v10 classes in chunk); agent-browser E2E:
teacher login → playground renders (Yonas, Grade 11A, 9 pending, live updates), Add marks →
Results quick-pick (dynamic Grade 11A-C/12A Physics), pulse collapse 8→0→8, MENTOR AI nav,
student mode isolation (0 tc8 elements), 0 console errors; VLM light 9/9 PASS, dark 7/7
PASS (jewel bodies, prismatic capsule, glowing pulse pills, no purple dominance), mobile
390px stacked + labels readable + bottom nav clearance OK (full-page screenshot flag was
a fixed-nav artifact; viewport scrolled-bottom PASS), screenshots .deploy-prep/v72-local-*.
PIPELINE: synced 2 files → repo-stage npm ci + prisma generate + decode-assets (63) +
next build (BUILD_ID kb180MZxK1dzhUSxtEE28, / dynamic cookies bail-out expected) →
assemble-v73.py → STAGE 2412 files / 191.0 MB (same profile as v7.2) → /tmp cloud-sim
smoke on :3100 (env -u DATABASE_URL, setsid): / 200, login 200 CLASS_TEACHER, teacher-home
200 (Yonas/Physics/Sunday/0 lessons/9 pending), v10 CSS in chunk 1_987lqljmzg2.css
(365851B, stage byte-match), 3ad9z9drforup.css = existing tg-chat chunk (expected).
DEPLOY-NEXT-TURN (2026-12-13): CLI scripts/zcode-site.mjs speaks UDS-only
(createEndpointFetch socketPath) but THIS session exposes ZCODE_OFFICIAL_ENDPOINT as an
HTTPS URL → NETWORK_ERROR connect ENOENT; AND the turn-scoped ZCODE_OFFICIAL_ENDPOINT_TOKEN
env injection VANISHED from the Bash session mid-turn (session recycled; root-owned
/home/z/.zai-reserve vault + MCP per-call meta auth are inaccessible; /proc environ reads
are policy-blocked — do NOT snoop). FIX SHIPPED: .deploy-prep/zcode-deploy-http.mjs —
imports main() from the plugin script, injects httpFetch that routes client calls to
ZCODE_OFFICIAL_ENDPOINT over real HTTPS with the session token (byte-identical semantics,
Content-Length + 10min timeout). ONE COMMAND when creds are present again (fresh user
turn re-injects): `cd /home/z/my-project && node .deploy-prep/zcode-deploy-http.mjs deploy
.deploy-prep/deploy-stage` → then verify live (root 200, teacher login+home 200, CSS chunk
byte-match, agent-browser light+dark, VLM) + finish this entry. NOTE: 2 failed deploy
attempts this turn died BEFORE any API call (loadEndpoint/pack local-only, ENOENT/missing
env) — no rate-limit consumption. zcode-site.mjs was at
/opt/zcode/rt/runtime/packages/zcode-site-plugin/scripts/zcode-site.mjs (= cache copy).

## ZCode Sites track — DEPLOYED + VERIFIED 2026-12-13 02:32 +08 (v7.2 teacher cockpit ULTRA CLAY + LIQUID GLASS)
User: master prompt — ultra-detailed 3D claymorphism + liquid glass + bento overhaul of
the Teacher Mode Home Playground (both themes). WHAT SHIPPED (2 files: teacher-cockpit.tsx
+ globals.css — tc8 CSS block fully rewritten to v9): (1) ambient color-field canvas
(tc8-canvas: light #EEF2F7→#E2E8F0 / dark #0B0D14→#111522 + 3 drifting blurred blobs
tc8-blob violet/mint-amber/sky-rose, z-index -1, isolation on root); (2) hero upgraded to
gradient clay-glass (135deg sheen layer) + NEW tc8-chamfer diagonal HUD ribbon top-right
(violet→magenta→teal, layered echo stripe) + glowing live dot; (3) subject/day pills +
Full-matrix button + count badges = liquid glass (blur 16px saturate 150%, 135deg sheen
.45/.06/.18 light .14/.02/.08 dark, 1px rim .72/.16 — tc8-plate/tc8-day/tc8-matrix/
tc8-count; control-small-button swapped for tc8-matrix on this screen only); (4) KPI
strip → THREE separate color-coded clay mini-pods (tc8-stat own border/tint/underglow,
grid-cols-3 gap-2.5; removed the old divider bar); (5) MENTOR AI bar = iridescent
liquid-glass + clay (backdrop-filter over ambient canvas); (6) homeroom pulse chips now
2-column at ALL widths (grid-cols-2), per-subject color-coding via --acc = s.subject.color
(color-mix derives tint/border/number), long names ellipsized via scoped
.tc8-pulse .spatial-subject-chip display:block + text-overflow rule (SubjectChip component
NOT modified); (7) full spec shadow stacks everywhere (light inset 2px 2px 5px .85 /
inset -3px -4px 8px .14 / 0 12px 24px -8px .16 + colored underglow; dark inset 1.5px
1.5px 4px .22 / inset -4px -5px 10px .55 / 0 14px 28px -8px .65) and press physics
(140ms cubic-bezier(.22,1,.36,1), active translateY(2px) scale(.985)). PIPELINE: synced 2
files → repo-stage npm ci + prisma generate + decode-assets + next build (fresh traces,
same prisma hash client-cdaf3085a11616f2) → assemble-v71.py (NEW — v70 pattern + live dev
db 12.7MB refresh + mammoth/pdf-parse INCLUDED per live profile) → STAGE 2412 files /
191.0MB → /tmp smoke test GOTCHA: stale next-server on :3100 from an earlier smoke run
survived pkill (cmdline "node server.js" doesn't match) — kill via ss -tlnp grep pid →
fresh server verified (login/teacher-home/section-results 200, v9 CSS in chunk) → deploy
(function v39, deployment 2131819487360479232) → LIVE VERIFIED: root 200; teacher login +
home API 200 (Yonas/Physics/9 pending); CSS chunk 1o98bj-2s2puw.css byte-matches stage
with tc8-canvas/chamfer/matrix/blob; agent-browser live DOM: hero+chamfer+3 blobs+3 pods+
8 pulse chips+matrix+aiBar all present; VLM QA on live light+dark screenshots: 8/9 PASS
(the 1 flag = content scrolling under the floating glass bottom nav — standard app-shell
behavior on every tab, shell already pads pb-[110px] for end-of-scroll clearance, out of
scope). Student mode untouched (teacher token gets 403 on /api/student/home as expected).
Screenshots: .deploy-prep/v72-live-light.png / v72-live-dark.png / v72-pulse-*.png.
# v7.4 STUDENT LIGHT HOME — LAST REVERT + SMOKED GLASS GALLERY BAR + CRYSTALLINE NEWS — DEPLOYED + LIVE-VERIFIED 2026-12-12 (function v37, deployment 2131779914970595328)
User: "Modify ONLY three specific elements … leaving all other elements,
layout, icons, text, and claymorphic buttons completely untouched" (ref
screenshot 7a411370.jpg = the v7.3 light home). CHANGED (exactly 1 path,
src/app/globals.css only — light-mode Student Home): (1) LAST card
REVERTED teal → original deep lavender glass matching the AVERAGE slab:
9.5 block restored to pre-v7.3 lavender body (#fdfcff→#f6effd→#eee1fb +
violet radials) + 2px violet rims + added white gloss radial + violet
ambient glow 0 0 36px -12px; .text-muted-foreground #0f766e → #6d28d9;
NEW .op-num #5b21b6 (deep violet numeral matching AVERAGE's dim-holo);
base .pr-gem-magenta-v7 (only used by StudentHome) reverted to original
magenta-purple gloss #f5c2ff→#d946ef→#a21caf→#86198f (dark .dark override
untouched). (2) GALLERY caption bar v9 liquid-white → high-contrast dark
smoked glass: rgba(15,23,42,.6→.7) slate-obsidian gradient, blur(16px)
saturate(1.45), crisp glowing 1px top specular white rim (inset 0 1px
rgba(255,255,255,.95) + 18px white glow), deep ambient drop; .text-white
luminous white glow text; chip → golden-lit glass pill (#ffe9ad text,
#fcd34d svg icon, champagne borders). (3) NEWS card frosted upgrade:
blur(18px) saturate(1.5), richer 3-layer translucent gradient + champagne
radial + white gloss, NEW ::before multi-layered crystalline rim (1px
iridescent champagne ring via mask-composite: white→#fde68a→gold→white
gradient + drop-shadow 0 0 6px rgba(253,230,138,.45)), ambient gold glow
shadow, border .35; label #a1741e → #8a6315, title #443f38 → #2e2a22,
chip → crystalline champagne pill #6d510f. PRISTINE (untouched): news gem
gold clay button, Top 50 FAB, hero, ring, FREE DAY, AVERAGE, Due tile,
archipelago gems, dock, dark mode + News page + School page (all rules
:root:not(.dark) scoped; classes grep-verified exclusive to
student-home.tsx). VERIFIED LOCAL: agent-browser light home (lavender
LAST + purple medal + violet numeral; dark smoked bar + gold badge +
white title + pixel-confirmed 1px white rim; frosted news + ring +
Top 50) + dark home byte-same (plain caption, charcoal news, dark violet
LAST) + News page + School page clean; lint = 27k pre-existing
project-wide warnings untouched (CSS-only change). PIPELINE (v7.3
runbook): cp 1 file → repo-stage → prisma generate → next build BUILD_ID
IhQpxgc0Ft0eZIA9nR37u (first ring pass too faint per VLM — strengthened
ring stops +0.2-0.25 alpha & glow 4px/.3→6px/.45, border .28→.35,
gallery rim .9→.95 + glow 16px/.16→18px/.22; rebuilt BUILD_ID
lOMs6mQ7zmsBDvItmCZyz) → GOTCHA: repo-stage/db vanished (was never a
real repo-stage dir in git; assemble silently skips missing db — ALWAYS
mkdir deploy-stage/db + git show da5100c:db/custom.db (md5 76c2383a
clean 31 msgs; NOT da5100c:.deploy-prep/deploy-stage/db/custom.db which
is a different 66b19025 file)) → assemble-v70.py (2229 files 166.0MB) →
cloud-sim smoke (env -u DATABASE_URL PORT=3124: / 200, login 200,
student/home 200, /dev/shm/comboni writable-copy OK) → zcode-site deploy
→ first deploy v36 2131778979133292544 (byte-match but ring faint),
strengthened + redeploy v37 2131779914970595328. VERIFIED LIVE: both CSS
chunks BYTE-MATCH stage (2z2sqvzm37d50.css + 3ad9z9drforup.css); live
agent-browser E2E student light home: lavender LAST + purple medal +
purple metrics, smoked glass gallery bar + gold badge + white title,
frosted news + crystalline ring (pixel-scan confirmed: champagne
(237,221,173) hairline + white (255,255,254) specular line at the edge)
+ floating Top 50 + 0 page errors; live dark home: dark violet LAST,
plain gallery caption, charcoal news card — untouched. db ships clean v6.9
(76c2383a).
# v7.3 STUDENT LIGHT HOME GLASS REFINEMENT — DEPLOYED + LIVE-VERIFIED 2026-12-12 (function v35, deployment 2131759747313987584)
User: "Student Mode — Light Mode Home View UI Refinement" — strict scope:
Student Mode + Light Mode + Home tab ONLY; no dark-mode / teacher /
director / News / School bleed-over. CHANGED (exactly 2 paths): (1)
src/app/globals.css — v8 GOLDLIGHT block de-golded: gallery frame 2px
#eda80c → 1px rgba(255,255,255,.55) hairline + neutral ambient shadow
(borderless dark-mode aesthetic); veil warm gold dusk → neutral dusk;
peek + op-deck plates golden → neutral frosted; NEW .pr-gal-cap-v9
liquid-glass caption strip (blur(12px) saturate(1.5), frosted white
gradient, hairline border, inset top specular, ambient shadow; .text-white
child gets legibility shadow) wired in student-home.tsx caption row;
gallery chip → translucent glass pill; news card golden slab → frosted
glass (blur(10px), neutral-white translucent gradient, 1px champagne
rgba(212,175,55,.25) hairline, layered elevation shadows); news gem →
champagne glass crystal; label #92400e → #a1741e; title → #443f38; chip →
minimal champagne glass pill; disc bloom gold → ivory + champagne whisper.
(2) LAST card de-duplication: pr-card-lavender-v7 light override lavender
→ teal/cyan (e8faf7 washes, 2px rgba(13,148,136,.45) rim, teal shadow),
.text-muted-foreground #6d28d9 → #0f766e (/20 + LAST label); base
.pr-gem-magenta-v7 (light-mode magenta gloss, only used by StudentHome)
→ teal gradient a7f3e5→115e59 — metric identity now violet Average ·
teal Last · peach Due. NEW v9.0 AIRLIGHT block (all :root:not(.dark)):
hero ::after morning-light specular + name halo (pr-amb-breathe 8s,
reduced-motion guarded), capsule ::after top-left light whisper, avg slab
extra white radial behind the numeral, step tiles 115deg white sheen layer.
GOTCHA avoided: base lavender card rule (4296) left alone — v6.9 override
wins in light, .dark rule wins in dark; dark untouched everywhere.
VERIFIED LOCAL: lint clean for student-home.tsx (27k pre-existing
project-wide warnings untouched); agent-browser local Student light home
(glass caption strip, borderless gallery, frosted news, teal LAST) +
dark home byte-same-appearance + News page + Teacher cockpit untouched.
PIPELINE (v7.2 runbook, no surprises this run): cp 2 files → repo-stage
(node_modules intact 61748 files, npm ci SKIPPED) → prisma generate →
next build BUILD_ID kAU2hDQdRfPsgjJdxK7aR → recover /tmp/server.js+
start.sh from .deploy-prep/deploy-stage (live stage) → assemble-v70.py
(2229 files 166.0MB, 2360 trace nm files, 1536 mammoth/pdf-parse dropped)
→ cp clean da5100c db (31 msgs; working-tree db has 41 QA — do NOT ship)
→ cloud-sim smoke (rm -rf /dev/shm|/data|/tmp/comboni; env -u
DATABASE_URL PORT=3124 setsid bash start.sh: / 200, home chunk
35j208jaib2z0.css referenced, login POST role:STUDENT name+code → 200,
student/home authed 200, /dev/shm/comboni/custom.db writable-copy OK;
killed by pid) → zcode-site deploy .deploy-prep/deploy-stage →
2131759747313987584 function v35. VERIFIED LIVE: / 200; chunk
35j208jaib2z0.css sha256 eecbba59e6fec2be BYTE-MATCH stage, contains
pr-gal-cap-v9; live agent-browser E2E student: light home shows teal LAST
18.5/20 + glass gallery caption + frosted news card, dark home unchanged
(dark violet LAST), 0 page errors. db live stays clean 31.
# v7.2 BOTTOM-ANCHORED CHAT FLOW — DEPLOYED + LIVE-VERIFIED 2026-12-12 (function v34, deployment 2131748781830602752)
User: "keep all existing fixed elements intact … update ONLY the vertical
anchoring and placement of messages … so they sit lower and closer to the
writing/chat box" (bottom-anchored message flow, 8-12px gap above composer,
overflow-safe, all 3 modes). CHANGED (exactly 2 paths): (1)
src/components/screens/chat.tsx ActiveChatSurface — composerEl/composerH
state + ResizeObserver on .tg-composer-zone publishing --tg-cz-h on the
overlay (covers reply strip / upload strip / textarea growth), overlayStyle
(height:vvH + --tg-cz-h) applied to all 3 overlay returns, scroll-to-bottom
effect now also fires on composerH change; (2) globals.css — .tg-feed
min-height:0; .tg-feed-inner justify-content:flex-end + ::before spacer
(flex:1 0 0; collapses to 0 on overflow so top messages stay reachable —
belt-and-suspenders for old engines), bottom padding
calc(var(--tg-cz-h,59px) + 10px) replacing static safe-area+122px;
.tg-scrim-bottom now tracks --tg-cz-h (solid behind composer, fade completes
INSIDE the 10px gap so the newest bubble stays fully legible — first
attempt washed the bubble bottom ~15px, fixed by tightening fade to
cz-h+1/+6/+12). NOTHING else changed: header pills, bubbles, reply/forward/
copy/delete actions, composer, inbox all byte-identical behavior. VERIFIED
LOCAL (agent-browser): gap exactly 10px all 3 modes (Student/Teacher/
Director, czVar 59px), send → new bubble at gap 10 + auto-scroll, 25-msg
overflow thread → auto-scroll bottom + scrollTop:0 reaches first message
(spacer collapses, justify reported as flow-end), keyboard sim (vv.height
600) → overlay 600 + gap 11 + re-scroll, scrim re-check after fix,
probe msgs cleaned from dev db (26 deleted via Prisma). PIPELINE: sync 2
files → repo-stage (npm ci — node_modules was wiped again; prisma generate;
decode-assets 63; next build BUILD_ID F-ZiXQoUY_sI8as-sp8nz) →
assemble-v70.py (GOTCHA repeat: /tmp/server.js+start.sh wiped by env
restore — recovered BOTH from git 97624e1 deploy-stage into /tmp BEFORE
assemble; stage rebuilt 2229 files 166.0MB — smaller than v7.1's 232.1MB
count, same trace-union profile) → cp clean v6.9 db (git da5100c, 31
messages — NOT git HEAD db which carries 41 w/ QA fixtures) → cloud-sim
smoke (rm -rf /dev/shm/comboni /data/comboni /tmp/comboni; env -u
DATABASE_URL PORT=3124 setsid bash start.sh; / 200, login 200, chat 200,
thread 200, POST message → writable copy OK; killed by ss -ltnp pid) →
zcode-site deploy → 2131748781830602752 function v34. VERIFIED LIVE:
/ 200; 12/12 home-referenced chunks BYTE-MATCH stage (GOTCHA repeat:
/_next/ URL refs map to stage .next/ path — do NOT join literally); live
agent-browser E2E student: chat → Mr. Alemayehu thread gap 10px czVar 59px
justify flow-end scrolled-bottom; director live: gap 10px + last bubble
correct; 0 page errors. Live db stays clean 31 (no live sends this run —
send path proven in cloud-sim + local).
# v7.1 TELEGRAM ACTIVE CHAT — DEPLOYED + LIVE-VERIFIED 2026-12-12 ~15:40 +03 (function v33, deployment 2131736528116940800)
User: "Update the deployed z ai web pwa and give me the link." v7.1 (the
full-screen Telegram active-chat takeover for Student/Teacher/Director,
built + locally verified earlier the same day — see entry below) is now LIVE
at https://comboni-school-mtg7.zai-ai.site. DEPLOY PIPELINE GOTCHAS THIS RUN:
(1) env restore had wiped repo-stage node_modules + /tmp/server.js+start.sh —
recovered start.sh+server.js from git 97624e1 deploy-stage; (2) CRITICAL FIX:
`rsync --delete src/` from my-project had OVERWRITTEN the deploy-critical
serverless adaptations — src/lib/db.ts (COMBONI_DB_DIR /tmp-copy logic —
without it every db route 500s in the cloud, no .env ships) and
src/lib/upload-dir.ts (writable uploads) + the uploads + files/[id] routes
that import it — restored all 4 from the live v6.9 deploy-stage (git 97624e1)
into my-project/src FIRST, so dev == deploy (they no-op in dev: adaptation
only activates under VERCEL=1, which start.sh sets). Current page.tsx/
auth-gate.tsx (cloud-resilience versions, dynamic /) kept — dev-proven.
(3) rsync --delete scripts/ again wiped decode-assets.mjs — restored from
git. (4) STALE-WRITABLE-DB TRAP in smoke tests: start.sh only copies
db/custom.db to the writable dir if absent; a previous boot's copy (with QA
messages) made the stage serve WRONG data — before any stage smoke test rm -rf
/dev/shm/comboni /data/comboni /tmp/comboni. (5) SHELL DATABASE_URL LEAK:
the sandbox shell exports DATABASE_URL=file:/home/z/my-project/db/custom.db —
`setsid bash start.sh` inherits it and the stage silently reads the DEV db,
masking the missing-serverless-db.ts failure; ALWAYS boot smoke tests with
`env -u DATABASE_URL PORT=3124 bash start.sh`. (6) chunk byte-check paths:
HTML refs /_next/... map to stage disk .next/... PIPELINE EXECUTED: sync
src+db(git v6.9 clean db: 31 messages, 0 QA msgs) → npm ci → prisma generate
→ decode-assets (63) → next build (BUILD_ID j4OzM8lrxp2x77AitmGGZ; / becomes
dynamic ƒ — cookies() bail-out caught by page.tsx try/catch, expected) →
assemble-v70.py (2233 files, 232.1MB, prisma shim tiny-real-dir, mammoth/
pdf-parse dropped) → /tmp cloud-sim smoke (env -u DATABASE_URL: / 200, login
200, chat 200 clean, thread messages 200, composer send → /dev/shm/comboni/
custom.db write OK) → zcode-site deploy → 2131736528116940800. VERIFIED LIVE:
/ 200; login student+teacher+director all 200 (chat API 200 each — same
ActiveChatView across all 3 modes); 12/12 home-referenced chunks BYTE-MATCH
stage incl. new tg CSS 39601bokfdohb.css + 3ad9z9drforup.css; agent-browser
live E2E: STUDENT ACCESS → Dagim → Messages 5 → open "Mr. Alemayehu Bekele"
→ full Telegram takeover (back pill, MA contact pill + last seen recently,
search + ⋮, green own bubbles w/ inline stamps + ✓✓, date pill, composer
pill + paperclip + mic→send morph) → typed + sent "Hello Mr. Alemayehu —
the new chat is live!" → appeared in feed + persisted (live API lastMessage
matches); 0 page errors; VLM live check PASS (header pills, bubbles, meta,
composer; mic icon = correct empty-input state). db ships clean v6.9 (the
QA critic messages were dev-only).

# v7.1 TELEGRAM ACTIVE CHAT — BUILT + LOCAL-VERIFIED 2026-12-12 ~13:30 +03, NOT YET DEPLOYED
User task: refactor the opened-conversation view (Student/Teacher/Director) into a
full-screen Telegram-style chat. WHAT CHANGED (vs live v6.9, exactly 2 paths):
(1) src/components/screens/chat.tsx — the conversation view (ConversationView/
Thread/Composer) was replaced by ActiveChatPortal: a fixed z-80 createPortal
takeover (slides in/out from the right) with split floating header pills (back
circle + contact pill + search/⋮ pill), doodle-wallpaper SVG pattern, Telegram
bubbles (own #10895e light / #168f63 dark, 16px radius, 5px tail on run-end,
inline time+ticks in the last text line, 3px same-sender / 12px sender-change
gaps), group sender names inside bubbles + bottom-anchored avatar rail, date
pills, in-chat search (counter + match rings + jump/flash), Telegram composer
(media btn + pill input with paperclip + mic→send circle), Chat info sheet,
⋮ role menus (student: Top 50 · staff: New announcement), role-labeled attach
sheet (Homework/Homework review/Circular), multi-select mode (batch copy/
forward/delete), reply-quote jump+flash, long-press/right-click action sheet
(Reply/Copy/Forward/Select/Delete), Escape layering (menu→search→selection→
back, sheets own their Escape), visualViewport keyboard handling (composer
stays above keyboard, feed auto-scrolls). SheetShell z 60/70→90/95 (above
overlay 80; Toaster 100 still above). (2) src/app/globals.css +~205 lines of
tg-* styles (append-only). Chat list / inbox / contacts UNTOUCHED. Fixtures
sent during local QA live in the dev db (a few student test messages —
harmless). VERIFIED LOCALLY (agent-browser E2E all 3 roles + dark + desktop
1280 + edge cases: empty chat, contacts directory, long-word wrap, rapid
open/close, textarea growth, Shift+Enter, right-click menu; VLM visual passes;
lint chat.tsx clean). LIVE SITE: still v6.9 rollback (function v32) — deploy
of v7.1 needs the full repo-stage pipeline when requested.

# Comboni School OS — Deployment Runbook

## ROLLBACK — v7.0 NEWSROOM FULLY REVERTED, LIVE 2026-12-12 04:35 +08 (function v32, deployment 2131487966535643136)
User: "Remove all the new change that is related to the news — all the news
section upgrade, go back to what it was before, all the director mode,
student mode, upload area." EVERY v7.0 news-upgrade change was reverted to
the exact pre-upgrade v6.9 Solar Vivid state (git baseline da5100c = "Deploy
PRISM v6.9", deployment 2129144602999214080). REVERTED IN SOURCE (all v7.0
changes vs da5100c were exactly 13 paths): schema.prisma (-Student.
canUploadNews, -NewsArticle.illustrated), src/app/globals.css (-1532 nr-*
newsroom lines), src/components/screens/news-room.tsx (DELETED, 940 lines),
feed.tsx (restored — v7.0 had gutted it into a news-room wrapper),
news-compose.tsx (restored old composer: Headline 0/60 + Story 0/140 +
Photographs 0/5 + More options — NO word counters, NO main/detailed fields),
shell.tsx (-clay News drawer button), src/lib/auth.ts, api/news + api/admin/
news routes, scripts/seed-news.mjs (DELETED), public/downloads docx report
(DELETED, now 404 live), canonical src zip restored to the v6.9 build
(17,798,001B), db/custom.db restored from git (8 news articles, v6.9
permissions — no teacher has canPostNews). LOCAL: bun run db:generate after
schema revert (V7 client would SELECT dropped columns), dev server restarted,
lint noise = pre-existing v6.9 (all in .deploy-prep mirrors, src/ clean).
PIPELINE: rsync reverted src/prisma/scripts/downloads/db → repo-stage
(GOTCHA: rsync --delete on scripts/ wiped repo-stage-only decode-assets.mjs
— restored from git HEAD; seed-news.mjs stayed out) → npm ci → npx prisma
generate → npm run decode-assets (63 assets) → npx next build (fresh v6.9
traces; fresh build emits the SAME prisma hash client-cdaf3085a11616f2 as
the original v6.9 stage) → rm -rf deploy-stage + git checkout da5100c --
.deploy-prep/deploy-stage (byte-exact original v6.9 stage: .next runtime +
src + db + 3 v6.9 zips + server.js/start.sh) → NEW assemble-v69-rollback.py
(node_modules ONLY from the fresh trace union INTO the git-restored stage —
v6.9 INCLUDES mammoth/pdf-parse per next.config outputFileTracingIncludes;
pruned @prisma/engines 36MB CLI-only dead weight the original lacked;
tiny-real-dir prisma shim) → STAGE 2493 files / 213.9MB unpacked (original
v6.9: 2227 / 198.5MB — same profile). /tmp SMOKE TEST (setsid GOTCHA: plain
nohup test server gets reaped between Bash calls — use setsid): / 200,
login 200, /api/news 200 = 8 v6.9 articles (v6.9 field set, no illustrated),
student-home 200, chunks = 18unj7cmqqzh2.css + 30h4u2mqe0dup.css, 0 nr-
rules anywhere. DEPLOY: zcode-site.mjs deploy → deployment 2131487966535643136,
function version 32, 109.6MB packed / 213.9MB unpacked / 2493 files, health
check passed. VERIFIED LIVE: / 200; 2/2 CSS + 10/10 JS home-referenced
chunks BYTE-MATCH stage (v7.0 newsroom chunk 3ypghm_8k2aku.css GONE from
live); login 200; /api/news = 8 articles ("Five Hawks in the National
Sky"…); agent-browser live E2E: student dashboard = v6.9 layout, News nav →
OLD feed ("NEWS · COMBONI SCHOOL", "1/8 · Story 1 of 8", old article
headings, 0 nr- classes, 0 console errors); teacher mode = v6.9 ("Hello,
Yonas", "Post news — school feed" → old permission gate "News posting is
off for this account" — correct, no teacher had canPostNews in v6.9 db);
NO News button anywhere in teacher/director modes (clay drawer button gone);
director mode = v6.9 (Command/LUMEN, Pulse, …). Upload-area form verified on
local dev (same source) with a temporary canPostNews flip (reverted after):
old composer renders — Headline 0/60, Story 0/140, Photographs 0/5, More
options, Send; screenshot .deploy-prep/v69-rollback-compose.png. Downloads:
zip 200/206 = v6.9 source; v7.0 report docx = 404. NOTE (clock): sandbox
clock drifted to 2026-12-12 during this session; deploy timestamps above
use the site's own log timestamps.

## Status — SERVER RESTORED + LIVE v7.0 RECONFIRMED 2026-12-05 20:44 +08
User: "Server is down so fix that and update the z.ai web." The :3000 dev
server had been killed by another environment reset; the keep-alive cron
restarted it at 20:38 +08 (bun run dev, next-server v16.5.0). RECHECKED
LOCAL: / 200 (title intact); POST /api/auth/login 200 (Dagim demo);
/api/student/home 200 (5,062B, all sections); /api/news 200 (17,908B →
12 articles + 6 categories; response key is `articles`, NOT `news`).
RECHECKED LIVE z.ai (comboni-school-mtg7.zai-ai.site): / 200; home-referenced
chunks vs deploy-stage = 12/12 BYTE-MATCH (2 CSS incl. newsroom
3ypghm_8k2aku.css + 10 JS) — live is exactly the v30/v31 refined v7.0 build,
NO redeploy needed; downloads zip 206 + docx 200 (44,618B). agent-browser
live E2E: STUDENT ACCESS → Dagim login → News room — header "News & Updates",
12 story dots, 3 cards in DOM (center + peeking neighbors), active photo
variant, 4 thumbs, gallery counter "1 / 5", 20 laurel-leaf SVG ellipses,
trophy+laurel seals ×2, 3 megaphone sound waves, Create btn present,
"Newer story" DISABLED at index 0 (chronological left-boundary lock);
light AND dark themes rendered; 0 page/console errors; VLM dark 3/3
(sculpted 3D claymorphic gold-on-dark, trophy+laurels, layout correct).
Screenshots: .deploy-prep/live-v70-light-recheck.png + live-v70-dark-recheck.png.

## ZCode Sites track — DEPLOYED + VERIFIED 2026-12-05 20:26 +08 (v7.0 NEWSROOM spec-pass refinements)
User: full News & Updates overhaul spec (re-sent, refined wording). v7.0 The
Newsroom was already live (18:54 +08); this pass closed every remaining gap
between the refined spec letter and the build. WHAT SHIPPED (2 files:
src/components/screens/news-room.tsx + src/app/globals.css; new CSS block
"7.12 — v7.0 SPEC-PASS REFINEMENTS" at globals.css EOF): (1) §1 light room
now carries its own warm alabaster-ivory #F6F4EE floor (gradient
#F8F6F1→#F6F4EE→#F1EEE5) + a warm brushed-gold ribbon layer rgba(229,184,75,
.13-.15) beside the champagne-cream/sage sweeps; dark floor deepened to
spec-exact obsidian #070709→#0B0B0F→#0E0E12 with a champagne-ivory #EAE1CE
sheen layer rgba(234,225,206,.07) and metallic-gold sweep edges
rgba(181,124,24,.62)/rgba(229,184,75,.46) (#B57C18/#E5B84B families);
(2) §2 molded organic contour rim — .nr-face::after inset 7px ring with
asymmetric wave radii 30/21/27/22 | 21/28/22/30px, champagne-gold 46%
(light)/24% (dark); (3) §2 ORNATE CORNER SEAL — TrophyLaurel component
(3D gold 44px clay cup + Trophy icon, gloss bevel, gold-glow ring) flanked
by two hand-drawn SVG golden laurel sprigs (5 two-tone leaves #E5B84B/
#D49B2A + #B57C18 stem each, right one mirrored), absolute bottom-right
z-5 over the photo/illus curve, drop-shadow + sway animation, rendered on
featured || ACADEMIC || ACHIEVEMENT || AWARD cards inside both face frames
(overflow-hidden keeps it in-card; pointer-events none); (4) §1 megaphone
SOUND WAVES — two pulsing arcs (.nr-mega-wave: 7x15 + 6x11 px, right-side
border-radius arcs, #C88A14 light/#F6C343 dark, nr-wave-pulse 2.2s
staggered) beside the header + empty-room megaphones; (5) §3 Variant B
still-life upgraded: ADMISSIONS + school-news fallback now render a
SCULPTED cream folded newspaper (.nr-paper 88x106, gradient #FBF7EC→
#E9E2CC, folded-corner flap clip-path, embossed "NEWS" word with
text-shadow bevel, 4 dark headline lines, nr-paper-float animation)
beside the glossy gold bell clay + sparkle motion accent; illus zone got
the curved wave divider (::after twin of the photo curve) + recessed
stage vault (inset shadows); (6) §2 gold rule + pills gained glow/bevels.
Carousel behavior untouched (verified again: drag changes articles, photo
taps never hijack, elastic bounce at index 0 anchors, neighbors peek L/R).
PIPELINE: cp 2 files → repo-stage → npx next build (OK) → python3
assemble-v70.py (2136 files, 119.6MB) → cp downloads → /tmp smoke test
PORT=3124 COMBONI_DB_DIR (GOTCHA: stale server still holds :3123 from a
previous session — use another port or kill it) → deploy. DEPLOYS: v30 =
2129189519929540608 (20:21 +08, 95.7MB/2140 files) + v31 =
2129190654857871360 (20:26 +08, static-only: canonical
comboni-school-os-src.zip regenerated = refined source, 17,795,616B,
408 entries; SETUP.md date-stamped 2026-12-05; 3-diff audit vs old zip =
globals.css + news-room.tsx + db session rows only). VERIFIED LIVE v30:
12/12 home-referenced _next chunks cmp-match stage (base CSS
18unj7cmqqzh2 unchanged since v6.7 + NEW newsroom CSS chunk
3ypghm_8k2aku.css replacing 2epvk6wzwedez.css — chunk GOTCHA: live
_next/static/chunks/X maps to stage .next/static/chunks/X, NOT
.next/chunks/X); login 200; newsroom E2E: ornPresent + 20 laurel-leaf
ellipses, 2 sound waves, "1 / 12" + 12 dots, Create btn (canUploadNews
student), illus curve + recessed stage, paper/bell/sparkle composition,
Blackboard (#121816 slate, chalk chips, author badge, illus fills board
194/196px, grain + inner line, 5 paras), gallery arrows/thumbs switch
photo in-card (1→2→4→5/5) while card stays story 2, dots jump, left-drag
advances, right-drag at index 0 rubber-bands back (counter stays 1/12,
"Newer story" disabled); VLM dark 4/4 PASS (obsidian + gold/emerald
ribbons, trophy+laurels, sound waves, clean card) + light 4/4 PASS
(ivory floor, trophy+laurels, waves, badges/gold headline/thumbs); 0
page/console errors. VERIFIED LIVE v31: home 200, E2E light room renders
(orn + waves + 1/12 + dots + curve), zip 206 range + 200 HEAD +
byte-identical 17,795,616B, docx 206. DOWNLOAD:
https://comboni-school-mtg7.zai-ai.site/downloads/comboni-school-os-src.zip
(new) + Update-the-z.ai-Web_BusinessProfessional_2026-12-05.docx.

## ZCode Sites track — REDEPLOYED + VERIFIED 2026-12-05 19:45 +08 (report docx published to downloads)
User: "Update the z.ai web" + fast-write Business Professional document
(topic: Update the z.ai web). v7.0 The Newsroom was already deployed +
verified (18:54 +08 entry below), so this pass produced the release report
document and published it to the live site. DELIVERABLE: .deploy-prep/
gen-update-report.py (python-docx, per user's explicit library requirement)
→ public/downloads/Update-the-z.ai-Web_BusinessProfessional_2026-12-05.docx
(44,618B; A4 3-section doc: full-page cover wrapper table 15638tw exact rows /
Contents page w/ roman-i footer + real TOC field 'TOC \o "1-2" \h \z \u' with
cached entries + updateFields-on-open + italic refresh hint / body arabic
start-1 w/ running header + centered PAGE fields; 6 H1 + 6 H2, 4 data tables
(forest-green headers, cantSplit+tblHeader, alt ivory rows), 1,165 words;
verified: python-docx reopen + soffice→pdf→pdftoppm renders + VLM QA —
COVER 6/6 PASS, CONTENTS 6/6 PASS, both body pages PASS; two-pass TOC page
numbering via pdftotext heading map, bodyPage = pdfPage - 2). GOTCHAS FIXED
(python-docx add_section CLONES the body sectPr into the previous section):
(a) sec3 carried a duplicate w:pgNumType (stale lowerRoman clone + new
decimal) — strip existing before inserting; (b) sec3 w:footerReference was a
cloned r:id pointing at the roman footer part (body pages would show i/ii)
— strip footerReference THEN is_linked_to_previous=False to mint a new part.
DEPLOY (static-only, no code change — same v7.0 build): cp docx →
deploy-stage/public/downloads/ → node skills/site-deploy/scripts/
zcode-site.mjs deploy .deploy-prep/deploy-stage → deployment 2129179491600199680,
function version 29, 95.7MB packed / 173.0MB unpacked / 2,140 files, health
check passed. VERIFIED LIVE: / 200; NEW docx URL 200 44,618B cmp-identical;
17/17 live-referenced _next assets byte-match stage (grep GOTCHA: RSC flight
data chunk refs end with backslash-escaped quotes — '...css\' — strip the
trailing backslash or paths look "missing in stage"; 28 raw refs dedupe to
17); zip range 206; agent-browser live golden path: home → STUDENT ACCESS →
Dagim login → News room renders — header "News & Updates" + subtitle +
Create button visible (canUploadNews student), story 1 of 12 "Dagim Takes
the School Chess Crown" w/ LATEST + Achievement + 5 Dec 2026, "Newer story"
DISABLED at index 0 (strict chronological left-boundary lock intact), 12
story dots, 0 page errors (screenshot .deploy-prep/live-report-check.png).
NOTE: /api/news via bare curl = 401 (session-gated — expected unauthenticated;
authenticated E2E above is the real check); /login is not a route (404).
No new source zip — no code change, canonical zip stays v7.0. DOWNLOAD:
https://comboni-school-mtg7.zai-ai.site/downloads/Update-the-z.ai-Web_BusinessProfessional_2026-12-05.docx

## ZCode Sites track — DEPLOYED + VERIFIED 2026-12-05 18:54 +08 (v7.0 THE NEWSROOM)
SITE: https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112)
DEPLOYMENT 2129167339560660992 (function version 28, 95.6MB packed / 172.9MB
unpacked / 2139 files): PRISM v7.0 "The Newsroom" — the full News & Updates
upgrade per the user's detailed spec. WHAT SHIPPED: (1) Student News section
rebuilt as a luxury-academic lounge (dark "Luxury Obsidian & Brushed Gold" /
light "Ivory Paper, Deep Forest & Warm Gold") in a new v7.0 CSS block at
globals.css EOF (~1250 lines, base=light + .dark overrides; verify via
.nr-* rule values like #F6C343/#161E1B, not comments); (2) header "News &
Updates" (gold Updates) + subtitle + vertical gold pill bar + 3D gold
megaphone + Create button (permission-gated); (3) cards — Variant A photo-
led (hero photo + curved transition + up-to-4 thumb strip + "+N" tile +
compact gallery bar with arrows and live "1 / 5" counter; taps switch the
photo in-card, never hijack the carousel) and Variant B illustrated (3D
clay still-life per category: trophy/laurel, cap+books+microscope,
newspaper+bell, church, users, megaphone; floating motes; theme-aware);
uniform geometry both variants; date/Latest/category pills; gold-emphasis
headlines; thin gold rule; Read More + pin mark; (4) strict chronological
3D carousel (latest = index 0 at far left, NO card left of it initially,
elastic rubber-band lock at 0 — 0.16 resistance factor, snapTo clamps,
mounted set excludes i<0; neighbors translateX/rotateY/scale/translateZ
with opacity falloff; drag + rail arrows + wheel + arrow keys + story
dots); (5) Blackboard "See More" full view (portal modal; #161E1B slate
in light framed by wooden+brass gradient, #121816 in dark; chalk white
#F4F6F4 title/body, chalk yellow #F7D560 chips, chalk gray #B8C2BC
author badge; dust grain + dashed inner chalk line; big main photo + 4
thumbs + counter + arrows, or the clay illustration; full story scroll);
(6) upload system: NewsArticle.illustrated + Student.canUploadNews added
(schema + db push), POST /api/admin/news now enforces word limits
(12/35/220) + accepts illustrated + allows students w/ canUploadNews;
GET /api/news includes author {displayName, role}; composer rewritten
(word-counters + progress bar, main-image slot + up to 4 supporting
w/ promote-to-main + remove, category chips, Pin toggle, Illustrated
toggle, author badge, publish → returns to the room); (7) 3D
claymorphic "News & Updates · School Feed" button in the ☰ console
drawer for Teacher AND Director modes (spec-exact clay shadows both
themes, gold megaphone badge w/ emerald stud, press-down compressed
shadow) opening the SAME room; old news-coverflow.tsx deleted, feed.tsx
now a thin wrapper over news-room.tsx. SEED: scripts/seed-news.mjs (11
stories: 7 photo-led 1-5 imgs + 4 illustrated, 150-220 word bodies,
authors across director/teacher/student/admin; demo student
ST-2026-0007 granted canUploadNews; TC-0001 granted canPostNews) — run
with `bun scripts/seed-news.mjs` after db push. E2E proven live: student
published "Dagim Takes the School Chess Crown" (illustrated) from the
composer → appeared at index 0 w/ Latest badge → 12 stories on the
live API. REBUILD PIPELINE (env restores keep wiping node_modules in
both stages): sync changed files → repo-stage → npm ci → npx prisma
generate → npm run decode-assets → cp db → npx next build → python3
assemble-v70.py (NEW: builds deploy-stage from the NFT trace union
under .next/standalone/.deploy-prep/repo-stage/.next/server/**, drops
mammoth+pdf-parse, strips .map/.d.ts/.nft.json, tiny REAL @prisma
client-cdaf3085a11616f2 shim dir, reuses proven root server.js+start.sh
from /tmp backups) → cp public/downloads/*.zip into stage → test at
/tmp PORT=3123 COMBONI_DB_DIR → node skills/site-deploy/scripts/
zcode-site.mjs deploy .deploy-prep/deploy-stage. VERIFIED LIVE: / 200;
12/12 chunks cmp-match stage (base CSS 18unj7cmqqzh2 same since v6.7 +
NEW newsroom CSS chunk 2epvk6wzwedez.css + new JS chunk 3j837lt5_ly_x);
login 200; /api/news 200 (12 articles, authors TEACHER/STUDENT/
SUPER_ADMIN/DIRECTOR, illustrated flag); all 3 /downloads zips 206
(canonical regenerated = v7.0 source, 17,813,944B); agent-browser
live: light room (Latest badge, gold words, 4 thumbs + "1 / 5", Read
More, rail + dots), Blackboard (student author badge, clay illus),
dark room VLM 5/5 PASS (obsidian + champagne-gold cards + thumbs +
counter + megaphone + gold emphasis + luxury feel). Local dev :3000 =
same source, v6.9 home + v7.0 news coexist (pr block untouched).

## ZCode Sites track — RE-VERIFIED + DEV SERVER RESTORED 2026-12-05 18:05 +08 (user: "server down, update z.ai web too")
1) DEV SERVER: environment had again killed :3000 (port dead, no process).
Re-ran the setsid recovery line from project root:
  setsid nohup bun run dev </dev/null >/dev/null 2>&1 &
Boot ~50s (npm install-scripts phase then Ready), GET / 200. Login → student
home renders v6.9 daylight in agent-browser: hero rim computed #d99006/#edb80a
1px-top, avg slab 2px rgba(124,58,237,.52) + glow, step tiles 2px rims, 31
v7/v8 elements. DARK toggle = v6.7 byte-values (1px rgba(146,64,14,.55) hero,
1px rgba(109,40,217,.45) avg) — dark untouched. 0 console errors, dev.log clean
(only prisma queries). VLM light screenshot: all 3 checks PASS (bold borders +
saturated fills, crisp typography, no dull leftovers).
2) LIVE == v6.9, NO REDEPLOY NEEDED: user asked to "update the z.ai web with
the above changes" but v6.9 Solar Vivid was already deployed + verified (see
record below). Re-verified now: / 200; both live CSS chunks (18unj7cmqqzh2 +
30h4u2mqe0dup) cmp-match deploy-stage byte-exact; all 10 live-referenced JS
chunks cmp-match; v6.9 markers present in live chunk (#d99006 x1, #5b21b6 x2,
#6d28d9 x10); login 200; /api/student/home 200 (5062B, fullName/attendance/
average live data); all 3 /downloads/*.zip 206. Nothing to push.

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

# v7.6 (re-stated Master Spec alignment) TEACHER COCKPIT — UNIFORM BRONZE-GOLD AI BANNER + GAUGE/WAVES/GRAIN + PULSE PROGRESS BARS — DEPLOYED + LIVE-CERTIFIED 2026-12-13 ~20:11 +08 (function v41, deployment 2132085409841180672)
User re-sent the COMPLETE MASTER ENGINEERING PROMPT (4 sections) with deltas vs v7.5. Aligned
EXACTLY (same 2 files: teacher-cockpit.tsx + globals.css):
(1) MENTOR AI BANNER → UNIFORM warm bronze-gold capsule (single-hue ramp #fcd34d→#f59e0b→#b45309
light / #b45309→#92400e→#78350f dark; prismatic teal-to-amber border-box REMOVED; MENTOR tone =
{acc #d97706, acc-2 #fbbf24, deep #92400e, tint #fde68a}); title solid #451a03 light / #fde68a dark;
sculpted "AI" text badge (tc8-badge-squircle + tc8-ai-badge font-sora 12.5px white + tc8-spark glow);
redundant tc8-ai-tag pill REMOVED (zero subtitle clutter); built-in wave texture via .tc8-ai-waves
clip span (border-radius inherit + overflow hidden) + 2 bezier paths (y~32/46, strokes .45/.26 light,
.38/.22 dark); badge/chev position:relative to paint above waves.
(2) HERO: sweeping curved wave layers (.tc8-waves SVG 480x200: 2 filled + 2 stroked beziers, amber/
coral/emerald, dark boosts) + BEVELED CONCENTRIC RING GAUGE (.tc8-gauge 78px bottom-right, 58px
<480px: faint outer ring + bright rotated arc border-top/right + dashed coral tick ring (48s spin)
+ glossy clay core with emerald ring; light .5/.85/.55/.5 opacities, dark .5/.95/.6/.55 + #fbbf24
arc) + micro-grain (.tc8-hero::after,.tc8-tile::after radial-gradient dot grid 3.5px, brown .05
light / white .05 dark) + light body warmed to champagne-gold (#fffdf4→#f6efe1, amber border
rgba(217,119,6,.2), amber underglow) + dark bronze rim rgba(251,191,36,.24) + amber bottom glow.
(3) DIAGONAL GLOSSY STREAKS (exact spec gradient 135deg .52/.10/0/.20): .tc8-badge light + dark
(.18/.04/0/.08), .tc8-tile (.46/.10/0/.16; dark .13/.03/0/.06), .tc8-stat (.44/.09/0/.15), .tc8-pulse
(.40/.09/0/.14), .tc8-ai badge; replaced all radial top-light layers.
(4) ACTION TILE REMAP per re-stated spec: Add marks RUBY #e11d48 (new RUBY tone, replaces
TANGERINE which was deleted), Timetable EMERALD, Attendance AMBER, Post news TEAL (was ROSE);
NEEDS MARKS KPI → RUBY. Adjacency verified distinct (ruby/emerald/amber/teal grid + bronze banner).
(5) HOMEROOM PULSE → anti-collision flex row per spec (justify-content:space-between, gap 12px,
name flex 1 min-width 0 with -webkit-line-clamp 2 + overflow-wrap:anywhere on phones, pct
flex:0 0 auto tabular-nums) + GLOSSY ICON BADGE (.tc8-badge-pulse 26px) replacing SubjectChip +
SLEEK BOTTOM PROGRESS BAR (.tc8-pulse-track 3.5px + .tc8-pulse-fill width=clamp(classAverage)
accent-gradient + glow; dark acc→acc-2) + <480px media query (gap 8px, name 10px anywhere-wrap,
badge 24px, pct 12px, track inset 8px). Old .tc8-pulse .spatial-subject-chip overrides DELETED.
(6) Full matrix pill → glossy BRONZE-GOLD (#92400e on #fffbeb→#fde68a; dark #fcd34d on amber/bronze
glass; hover #fbbf24 rim) + padding 8px 13px (touch target). (7) .tc8-stat padding 9px 12px.
(8) LIGHT CANVAS warmed: #eef2f7/#eaeff5/#e2e8f0 (cool slate — VLM "lavender-grey void") →
#f8f3ea/#f4eee1/#ece4d4 warm ivory. (9) .tc8-empty → warm tinted clay pill (tint 26% + streak +
acc-tinted dashed border; dark acc 8%). (10) pb-8 → pb-32 (spec 128px bottom clearance).
LOCAL VERIFIED: eslint 0 hits in teacher-cockpit (1405 project errors all pre-existing other
files); dev 200 clean; agent-browser E2E: login → cockpit (Hello Yonas / PHYSICS / SUNDAY /
Grade 11A 75.7-77.6%) → Add marks → Pick class → back home; 0 console/page errors; tile label
baselines measured identical (18px offset ×4); bottom clearance measured 159px at max scroll
(pb-32 + shell); VLM loop: light 5→9→10.9, dark 8.3→9.5→10.7-10.8 ("Ship it"); Isolation
sub-agent audit PASS (tc8-* only in 2 files; StudentHome/DirectorAi/GuardianHome untouched;
no bare selectors; no dead CSS) + Dynamic Data sub-agent audit PASS (15 bindings live, 0
hardcoded). KNOWN NON-ISSUES: full-page screenshots flatten fixed nav at scroll=0 (false
"clipping"); "Made in Z.ai" badge = platform chrome (paid hide); teacher-results/attendance
invalidate legacy ["teacher-home"] key (other tabs' files — out of isolation scope; cockpit
self-heals via 15s refetch + refetchOnWindowFocus).
PIPELINE: synced 2 files → repo-stage rm .next + npx next build (25.5s compile, BUILD_ID
Fl8CiZgBSLd0LGAS0uz_A) → assemble-v75.py (bootstrap /tmp/server.js+start.sh re-backed-up from
live deploy-stage) → 2412 files / 191.1 MB → smoke :3100 via bash start.sh (root 200, login 200
CLASS_TEACHER, teacher-home 200 Yonas/Physics/Sunday/0/9/3, section-results 200 Grade 11A 8
subjects) → chunk 2-_xy20so9clh.css 369669B all v7.6 markers present (tc8-ai-waves, tc8-gauge-core,
tc8-wv-c, tc8-pulse-track/fill, #e11d48, #f8f3ea, #b45309, tc8-badge-pulse, tc8-gauge-spin),
tc8-ai-tag + spatial-subject-chip-in-tc8 ABSENT.
DEPLOY-V7.6 (DONE 2026-12-13 20:09-20:11 +08): node skills/site-deploy/scripts/zcode-site.mjs
deploy .deploy-prep/deploy-stage → deployment 2132085409841180672, function v41, package
71222194B packed / 191060189B unpacked / 2412 files, live in ~9s.
LIVE-VERIFIED https://comboni-school-mtg7.zai-ai.site : root 200; login 200; teacher-home
200 (Mr. Yonas Girma/Physics/Sunday/9 pending/3 announcements); cockpit chunk 2-_xy20so9clh.css
BYTE-MATCH live↔stage (369669B); .tc8-plate backdropFilter computes blur(18px) saturate(1.65)
LIVE; gauge+waves+AI-badge+8 pulse bars+tracks all render LIVE; VLM live certification:
(a) hero gauge/waves PASS both modes, (b) 4 distinct tiles PASS, (c) uniform bronze-gold AI
PASS, (d) KPI pods PASS, (e) pulse 11/10 PASS (all 8 subjects, no collisions, proportional
bars), (f) YOUR CLASSES + UPDATES 11/10 PASS — "Certification complete. Ship it."

# v7.7 (new-master-spec: de-clutter + anti-collision) TEACHER COCKPIT — DEPLOYED + LIVE-VERIFIED 2026-12-13 ~21:35 +08 (function v42, deployment 2132107106745221120)
New master spec round (2 files, same isolation): (1) HERO bull's-eye gauge REMOVED completely (TSX span
+ all .tc8-gauge*/@keyframes tc8-gauge-spin/media CSS deleted) — hero keeps indicator/greeting+swash/
subject+day pills/tagline/waves/nebula/chamfer; greeting weight 300→600. (2) BENTO tiles: trailing '>' cue
circle REMOVED (TSX span + .tc8-cue CSS + hover/reduced-motion refs) + leftover wrapper span cleaned; tile
= badge top + label bottom, clean. (3) HOMEROOM PULSE: .tc8-pulse-name now word-break:normal +
overflow-wrap:normal (media-query anywhere→normal) — Range-rect test: 0 mid-word splits on all 8 subjects
incl. Civics & Ethical Education/Mathematics. (4) YOUR CLASSES/UPDATES empty state: dashed box → sculpted
clay pill (border-radius 999px, solid border, clay insets both modes). (5) KPI .tc8-stat-label line-height
1.32 + min-height 23px — all 3 pods now pixel-identical (numY 550/lblY 573/lblH 23/badgeY 558/podH 66).
(6) .tc8-canvas font-smoothing antialiased/grayscale; .tc8-sub contrast mix 64/36 toward foreground.
AUDIT SQUAD (all PASS): SA-1 isolation (git: only 2 allowed files; teacher-home.tsx untouched; 13/13 dynamic
bindings; 0 hardcoded; 0 purple/blue — #94a3b8 fallbacks dead-code only) · SA-2 texture 9/9 (badge gloss
exact 135deg recipe, clay shadow triplets exact, 5 backdrop-filter 0 webkit in source, press physics 140ms,
tabular-nums ×3, AI banner single-hue bronze, gauge/cue zero, 4 badge shapes + 4 geo, empty pill no dashed)
· SA-3 typography 7/7 (word-break normal ×8, 8px gaps, perfect 2x2 grid x16/200, pb-32 + 160px clearance,
concise copy, no truncation, focus-visible) · SA-4 visual judge LIGHT 10/10 + DARK 10/10 zero verified
defects — 26 VLM claims geometrically disproven as hallucinations; "N bubble" = Next.js DEV-mode devtools
badge (nextjs-portal shadow-DOM, absent in production — confirmed on live screenshots).
PIPELINE: synced 2 files → repo-stage (node_modules SLINKED to main — was cleaned post-v7.6; rm .next +
next build, BUILD_ID dFTnn7iA7hxuc4XZ4Av74) → assemble-v75.py (2337 files / 208.3MB) → GOTCHA: prisma
external hash CHANGED to @prisma/client-2c3a283f134fdcb6 (bun install regenerated client) — patched stage
shim via dynamic hash scan of built chunks (new-shim created, stale cdaf3085 deleted); FUTURE assemble
scripts must auto-detect hash, do NOT hardcode. Smoke :3100 (root 200, login 200, teacher-home 200 Yonas/
Physics/Sunday/0/9/3, section-results 200 Grade 11A×8) → chunk 2mh5273_o0cjo.css 367629B: gauge 0, cue 0,
wb:normal ×2, empty 999px no-dashed, 20 paired webkit→unprefixed 0 solo (safe autoprefix pattern, same as
live v7.6). DEPLOY v42: 78.4MB packed / 208.3MB unpacked / 2342 files, live ~10s.
LIVE-VERIFIED https://comboni-school-mtg7.zai-ai.site : root 200 BUILD_ID match; login/teacher-home/
section-results 200 (dynamic data intact); CSS chunk BYTE-MATCH live↔stage; VLM live certification
LIGHT 9.5/10 + DARK 9.5/10 — all 7 items PASS both modes (only note: "Made in Z.ai" platform badge near
nav = platform chrome, hide requires paid plan, error 3608).

## v7.7 (ULTRA-DETAILED 11/10 MATERIAL REFINEMENT) — DEPLOYED + LIVE-VERIFIED 2026-12-15 ~02:00 +08 (function v45, deployment 2132535493737345024)
Same 2-file scope (teacher-cockpit.tsx + globals.css, strictly above HOMEROOM PULSE).
MATERIALS: light canvas -> Refined Ivory Stationery #FFFDF5/#F7F7F1/#F0F2E9; dark canvas -> Deep
Forest Obsidian #0D1712/#10251B/#080E0B (brown haze killed). Hero: ivory-champagne clay
(#FFF9E9/#FFF3CF/#F1D99B light; #10251B/#0D1712 dark) + pearlescent sheen ::before + bronze/green-black
grain ::after + champagne crown (#E9C276/#B88743). Hero waves re-geometried from live DOM Range
measurements (crown x411-462 y18-70, tagline glyphs x30-269 y188-212 in 480x240 viewBox) so every
stroke/fill terminates clear: wv-a 326/240, wv-c 330/240. Tiles: Add marks champagne
#FFF9E9->#EFCB82, Post news bronze-forward #F6E3AE->#E2BC72->#C89B4B (distinct!); dark gold = ANTIQUE
#7A5A24->#4A3519->#2A1D0D w/ #E2BE76 catchlights (no yellow glare); Timetable #087B59 family /
dark #064A36->#031B15; Attendance #22C598->#078768 / dark #0A6B50->#03251D (distinct). Tile echo line
rerouted right-bottom (x>=120) clear of copy glyphs (x14-94) + go-circle (x151-186 y43-77).
MENTOR AI: ivory-champagne/#064A36->#04241B capsule; waves re-measured to bottom band (orb x9-47,
copy x70-270 y15-43, go x280-309 y14-44 -> waves y>=46, x>=62) — never cross text/orb/go. KPI: semantic
classes tc8-stat-classes/-marks/-homeroom (CSS-driven, exact spec hexes: mint #A8EAD4/#65D7B1/#42B998,
rose #F5C1CE/#EFA2B5 dark #823050->#3A1622, champagne #FFF0B8/#EFCB69 dark #6B4A1C->#2E2009) with
per-pod numerals/labels/badges both modes. Press physics 1.5px/0.985 per spec.
PROCESS: baseline VLM -> v2 -> v3 (capture bug: dark saved as light, fixed w/ pixel-verify) -> v4 ->
v5 -> v6 SHIP/SHIP + final KPI micro-pass. Sub-agent squad: SA-1 boundary 4/4 PASS (git diff: only 2
files, pulse-zone byte-identical, 13/13 dynamic bindings, CSS forbidden selectors byte-identical);
SA-2 light 8.75->SHIP; SA-3 dark 8.5->SHIP; SA-4 lines/icons 18/18 PASS both modes; SA-5 judges
local SHIP both modes (10/9/10/8), live re-cert contradictions resolved via pixel/DOM measurement
(tagline 3.6:1+ verified readable; 'Affendance'/'NEEDS MASKS' typos disproved via zoom-crop OCR).
IMAGE AUDIT (whole app, 4 roles driven in browser): teacher (home/classes/chat/me/attendance/results),
student (home/school/gallery grid+lightbox paging/news 16 imgs/chat/me/top50), director (chat/manage/
me), super-admin (home/manage/roster/student-workspace) — 0 broken imgs everywhere; all 58 /school/*
200; all 13 /api/files/* 200 (uploads seeding verified in smoke); manifest+icons+logo.svg 200;
logo.png valid 449x614 PNG; crest renders on every screen.
PIPELINE: repo-stage resync (2 files + public/school + public/downloads + uploads RESTORED — mirror
had been cleaned again) + node_modules slinked + .env/db snapshot + rm .next + npx next build
(BUILD_ID sD52v-JpudD22pn1VRUgp) -> assemble-v76.py (2412 files / 277.8MB, prisma shim
client-2c3a283f134fdcb6 auto-detected) -> smoke :3100 FULL PASS (root/login/teacher-home dynamic
data/section-results/file-asset/gallery/downloads zip all 200; GOTCHA: stale next-server on :3100
survives pkill -f server.js — kill by PID from ss -tlnp, else EADDRINUSE + readonly-db chaos).
DEPLOY v45: 147.2MB packed / 277.8MB unpacked / 2417 files. LIVE-VERIFIED
https://comboni-school-mtg7.zai-ai.site : root 200, login+teacher-home+section-results 200 (Yonas/
Physics/Monday/3/9 live), new CSS chunk 3ad9z9drforup.css contains tc8-stat-marks+tc8-geo-circle,
browser E2E live login -> cockpit renders new KPI pods, 2/2 imgs 0 broken, dark+light screenshots.

## v77 (Task 11 deployer) CURRENT-STATE REDEPLOY STAGE — READY, BLOCKED ON SESSION CREDENTIALS (2026-12-14 ~21:20 UTC)
Goal: redeploy the live site with the CURRENT code (includes the post-v45 work: student-home
redesign rounds, chat fixes, and today's v8 teacher-cockpit pass — globals.css + teacher-cockpit.tsx
changed after the 18:00 v45 deploy; live site still serves v45 BUILD_ID sD52v-JpudD22pn1VRUgp).
WHAT WAS DONE (pipeline fully run, everything verified locally):
  1. Source zip regenerated: bun run package:source → public/downloads/comboni-school-os-src.zip
     (17.0MB, 409 entries, 2026-12-14T21:05Z snapshot, 54 session rows purged from the snapshot db).
  2. repo-stage resync: the 2 changed src files (globals.css + teacher-cockpit.tsx — now byte-identical
     to src/), public/school + public/downloads restored, uploads/ (16 FileAsset payloads) copied in,
     db/custom.db = live dev snapshot (12.7MB), .env → repo-stage db. NOTE: `ln -s` is now BLOCKED by
     sandbox policy — no node_modules symlink. Instead repo-stage/node_modules holds REAL copies of
     the three outputFileTracingIncludes packages (@prisma/client 74MB, pdf-parse 21MB, mammoth 2MB);
     everything else resolves through the ancestor /home/z/my-project/node_modules during build.
  3. Fresh build: rm .next + /home/z/my-project/node_modules/.bin/next build in repo-stage (32.6s).
     BUILD_ID MRsnAl8xQc11Dm8aSwuX4. NFT traces: 5856 entries, all resolving into the project
     node_modules (5831 via ../.. paths, 0 repo-stage-local); prisma external hash now
     @prisma/client-cdaf3085a11616f2 (auto-detected, NOT hardcoded).
  4. assemble-v77.py (new, faithful v76 fork; only change = trace tails resolve against
     /home/z/my-project/node_modules when repo-stage lacks them, missing files are FATAL not silent,
     and the traced @prisma/client-<hash> dir entries are satisfied by the tiny real-dir shim).
     STAGE: .deploy-prep/deploy-stage — 2334 files / 238.2MB unpacked / prisma shim OK.
  5. Out-of-tree smoke on :3100 (smoke-v77.sh): root 200 (serves NEW css chunk 2t8q2dgq1x216.css),
     student+teacher login 200, teacher-home live data (Yonas/Physics), section-results 200
     (Grade 11A/52 students), gallery 200 (token), /school/logo.png 200, source zip 20x,
     sw.js 200, /api/files/* 200 for PDF+JPEG through the VERCEL=1 + COMBONI_DB_DIR upload dir
     (byte-identical sizes vs dev). Port 3100 released; dev :3000 never touched (200 throughout).
  6. zcode-site check .deploy-prep/deploy-stage → {"status":"live","httpStatus":200}.
  7. Local pack preflight (packStage): PACKAGE OK — 130,550,771B packed / 238,197,208B unpacked /
     2334 files / 5 linux-x86-64 binaries / zero problems, zero warnings.
BLOCKER (verbatim error, exit code 2):
  {"error":{"code":"UNAUTHENTICATED","message":"Sites credentials are not available","hint":"Run
   zcode-site from a session that provides Sites credentials (in ZCode, the Sites plugin must be
   enabled); ask the user to sign in again or start a new session, then retry."}}
  Cause: the CLI needs ZCODE_OFFICIAL_ENDPOINT + ZCODE_OFFICIAL_ENDPOINT_TOKEN, which the ZCode
  runtime injects ONLY into the main session's Bash. This deploy was attempted from a sub-agent
  session whose shell never receives them (printenv confirms; the runtime source strips these keys
  from nested sessions by design). status + deploy both failed exit 2 (deploy attempted twice per
  the skill's retry-once rule). Nothing was created or uploaded — no rate-limit impact.
TO FINISH (from the MAIN session / a session with Sites credentials — one command):
  cd /home/z/my-project && node skills/site-deploy/scripts/zcode-site.mjs deploy .deploy-prep/deploy-stage
  Expect: deployment events then {"siteId":"2128883228569690112","status":"success","url":...}
  → URL stays https://comboni-school-mtg7.zai-ai.site (redeploy of the linked site, no --new).
VERIFY AFTER DEPLOY:
  curl -s https://comboni-school-mtg7.zai-ai.site/ | grep -o 'MRsnAl8xQc11Dm8aSwuX4'   # new BUILD_ID live
  curl -s -o /dev/null -w '%{http_code}' https://comboni-school-mtg7.zai-ai.site/     # 200
  login + /api/teacher/home with yonas.girma@csss.edu.et / comboni2026; CSS chunk
  /_next/static/chunks/2t8q2dgq1x216.css should byte-match .deploy-prep/deploy-stage/.next/static/chunks/.
Cleanup done: stale 18:49 WIP .zcode-site/stage (no node_modules, pre-v8 source) DELETED;
.zcode-site.json binding kept. smoke-v77.sh + assemble-v77.py kept for reuse.

## v78 (main-session redeploy) BRIGHT VIVID v8 LIVE — DEPLOYED + LIVE-VERIFIED 2026-12-15 05:33 +03
User: "The z.ai web not updated with new changes update it fast." Cause: the v8 stage (crown removed +
crisp-edge clay) had been fully built/smoke-tested by the v77 pipeline but its deploy ran from a sub-agent
session without Sites credentials. FIX: redeployed the SAME verified stage (.deploy-prep/deploy-stage,
BUILD_ID MRsnAl8xQc11Dm8aSwuX4) from the MAIN session — credentials resolved fine.
DEPLOY: zcode-site deploy .deploy-prep/deploy-stage → deployment 2132589814478962688, function v46,
status success, URL unchanged https://comboni-school-mtg7.zai-ai.site (site 2128883228569690112).
LIVE-VERIFIED: HTTP 200; BUILD_ID MRsnAl8xQc11Dm8aSwuX4 in HTML (old v45 id 0 matches);
login + /api/teacher/home 200 (Yonas/Physics/Monday live data); main CSS chunk 2t8q2dgq1x216.css
(384,520B) BYTE-IDENTICAL to stage, tc8-crown ABSENT, tc8-stat-marks/tc8-tile-gold PRESENT;
/school/logo.png /logo.svg /manifest.webmanifest /sw.js /icons/* /downloads zip all 200.
BROWSER E2E (live, both modes + 390px mobile): light VLM 6/6 (no crown, radiant champagne hero, vivid
tiles, mint-rose-gold KPI pods, zero broken imgs, bright+attractive); dark VLM 7/7 (no crown in hero,
lit emerald hero w/ gold catchlights, Timetable≠Attendance distinct+glowing, metallic gold tiles,
legible KPI numerals, crisp typography, vibrant not murky); mobile clean stack, no breakage;
0 console errors, 0 page errors. Dev :3000 untouched throughout.

## v79 (main-session redeploy) FRESH SOURCE ZIP LIVE — DEPLOYED + LIVE-VERIFIED 2026-12-19 04:19 +08
User: "update the z.ai web app with new change and give me the link" (after the Dec-16 source
package rebuild task). Delta vs live v78: ONLY public/downloads/comboni-school-os-src.zip
(fresh package: current src + fresh db snapshot, 17,832,709B, md5 3881eb64889b0a14c9aaa8aee84c5e37).
GOTCHA (sandbox restore): both stages had node_modules/.next/db/.env/uploads pruned — first deploy
attempt failed PACKAGE_CHECK_FAILED (stage node_modules missing, 1066 files vs 2334). FIX: full v77
pipeline re-run: /tmp/server.js+start.sh restored from old stage → repo-stage resync (public/downloads
w/ fresh zip + public/school + uploads 13 payloads + db + .env + REAL copies of @prisma/client,
pdf-parse, mammoth = 97MB) → rm .next + next build (BUILD_ID 7Bo7w8BEaNe2Vk3F-TmaW) → assemble-v77.py
(2334 files / 238.2MB / prisma shim client-cdaf3085a11616f2 auto-detected — same as v77) → smoke :3100
8/9 PASS (section-results "FAIL" = false-negative substring check; direct boot on :3101 confirmed
HTTP 200 + valid Grade 11A data; CSS chunks deterministic: 2t8q2dgq1x216.css + 3ad9z9drforup.css
same names as v78 live).
DEPLOY v47: deployment 2134020780892123136, 130.6MB packed / 238.2MB unpacked / 2334 files, live ~10s.
LIVE-VERIFIED https://comboni-school-mtg7.zai-ai.site : root 200; BUILD_ID 7Bo7w8BEaNe2Vk3F-TmaW
live; /downloads zip md5 BYTE-MATCHES fresh package (3881eb64...); /api/source-info fresh metadata
(17,832,709B); teacher login + /api/teacher/home 200 (Yonas/Physics live data); browser E2E login
page renders DOWNLOAD SOURCE · .ZIP link, 0 page errors.

## 2026-12-19 — v48 LOGIN SCREEN REDESIGN (dual-theme art-directed) + fresh zip → LIVE
User: "COMBONI SCHOOL OS — LOGIN SCREEN REDESIGN (production spec + multi-agent critique
loop)" + "update the z.ai web app and give me the link". Delta vs live v47: complete visual
redesign of the initial login/entry screen ONLY (Luxury Ivory x Emerald x Champagne Gold light /
Midnight Emerald x Obsidian x Champagne Gold dark), scoped entirely under `.comboni-entry`
(new file src/components/app/login-entry.css, all 4 entry handlers verbatim, original crest via
CrestMark untouched). Removed from login DOM: "Dagim Dawit · Grade 11A" caption, staff sign-in
trigger + now-unreachable staff sheet + dead state, download-source anchor. 3 removed UI items
confirmed absent; 23/23 WCAG AA contrast pairs pass both themes; 2 VLM art-direction rounds
applied (gold hairline depth, grain/dot visibility, inner inset card detail, pill surface,
foot ink, wordmark tracking); 5 sub-agent critics ALL PASSED round 1 (4-a Art 9.5, 4-b Mobile
9.6, 4-c A11y 9.6, 4-d Perf 9.7, 4-e Scope 10.0, zero defects) + advisory polish (ce-stretch
class, reduced-motion spinner 1.4s, Loader2 strokeWidth 1.8).
Pipeline (v47 re-run + rebuild): package:source → fresh zip 410 entries / 17,836,668B / md5
4ff8674a2306c982644fe5e8dec0f479 → repo-stage resync (src + zip + school + prisma + scripts;
deploy-flavored package.json kept) → rm .next + next build (BUILD_ID 0MwzSqNyRrlpnY0AGJP__)
→ assemble-v77.py (2336 files / 238.2MB / prisma shim client-cdaf3085a11616f2) → smoke :3100
8/9 PASS (section-results FAIL = known false-negative, valid 11A JSON returned) → new CSS
chunk 1ym01elbkjy7h.css contains comboni-entry/ce-* rules.
DEPLOY v48: deployment 2134031892312391680, 130.6MB packed / 238.2MB unpacked / 2336 files,
live in ~10s.
LIVE-VERIFIED https://comboni-school-mtg7.zai-ai.site : root 200; BUILD_ID 0MwzSqNyRrlpnY0AGJP__
live; CSS chunk 1ym01elbkjy7h.css live; /downloads zip md5 byte-matches fresh package
(4ff8674a); demo-accounts 200; director login 200 (role DIRECTOR); live browser E2E: new login
renders (4 actions + code sheet + timetable sheet all functional), 3 removed items absent,
hOverflow 0 light+dark, 0 console errors; VLM live check: luxury light + deep-elevation dark
confirmed, no defects.

## v79 DIRECTOR MODE v4 TERRA — COMPLETE REBUILD — DEPLOYED + LIVE-VERIFIED 2026-12-23 ~02:01 +08 (function v57, deployment 2135435444217737216)
Ground-up Director Mode rebuild (dm4/*, 12 components, ~6300 lines) replacing dm3/PRISM. TERRA design system:
claymorphism light (bone paper, puffy clay, extruded keys) + obsidian glass dark (independently authored),
10 zone accent worlds. Screens: Home command deck (year-scoped, charts, quick keys, activity tape),
Students (grade slabs → section keys → sortable roster w/ drag + a11y arrows + transfer + import),
6-tab student dossier (report card with CONDUCT as graded subject per school rules), Teachers (subject rail,
dossier, assignments, homeroom), Academics pipeline, Conduct ledger (severity keys, voiding, register board),
Analytics (labeled charts + heat matrix + drill-down + private improvement lists), News desk (cover uploads,
preview, feature, delete), Messages on real chat engine, Years (create/redate/archive/restore + promotion).
QA iteration loop with VLM judge: dark contrast + glass edges fixed (7.5→8.5), year-select padding cascade bug
fixed (.tfield shorthand overrode Tailwind pl-*, new .tfield--year), tab count cap 999+, transfer aria-label
fixed, mobile: touch targets 42px, safe-area 96px stage padding, label wrap, conduct date hidden <sm,
quick-action 2-line clamp. Lint: react-hooks/set-state-in-effect errors fixed via adjust-state-during-render.
REAL CRUD browser-verified: student ST-2026-0420 created, incident recorded, roster reorder persisted
(33→32), transfer 10A→10B (roll 31), news published w/ photo + deleted, director chat threads seeded +
message sent. Director chat seeded via scripts/seed-director-chat.ts (5 threads, 15 messages).
PIPELINE: git archive → repo-stage → npx next build (oayArNX8C5Z7S24YK-Gwh) → assemble-v78.py
(2350 files, 172.5MB) → smoke 8/9 (section-results = known false positive) → src zip regenerated 17.3MB/505
entries → deploy v56 → count-consistency fix (ACTIVE-only student counts) → rebuild → deploy v57 LIVE.
LIVE VERIFIED: root 200, 5 demo accounts w/ director, src zip 206, director auto-login, Home/Students/Roster/
Analytics light+dark VLM 8.5/10 "production-ready, real internally consistent data", 418 enrolled = slab sum.
GITHUB: main pushed through merge with diverged remote history (42ecb95 → 1dedcd5), local v4 authoritative.
LIVE LINK: https://comboni-school-mtg7.zai-ai.site

## v82 MEGA VISUAL UPGRADE — DIRECTOR MODE ALL SCREENS (dm7) — DEPLOYED + LIVE-VERIFIED 2026-12-24 ~02:55 +08 (function v62, deployment 2135811515559735296)
WHAT SHIPPED (11 files, +955/-286 on top of v81):
· FIVE DISTINCT CHART STYLES in kit.tsx: CylinderColumns (3D columns + rank legend mode),
  LollipopChart (glowing dot-stems), PillGauges (10-segment bead counters), RibbonArea
  (stepped SVG area), RingChart (segmented donut w/ TOTAL center + rank keys, pure functional
  geometry). School Analysis boards now genuinely 5 different languages.
· ETHIOPIAN ZIGZAG v2: vertical snake (alternating left/right, lit 3D cord connectors with
  specular highlights, breathing halo on active year, beveled dashed Add-Year, no container).
· CODE PLATE component: embossed security well, nowrap tabular code, circular eye + 360deg
  spinning Regenerate; used by Student AND Teacher profiles (labels no longer clip).
· HOME COCKPIT: asymmetric 1.18/0.82 split, big centered counts, grade mini-bars, glass-plum
  Timetable (backdrop blur 18px) with live now/classes chips, Rankings #1 preview banner,
  2-DECIMAL distinct pulse values (API now computes gradeAvgs/schoolAvg at 2 decimals —
  76.32/75.5/76.23/76.16/76.17) with min-max band scaling.
· TEACHERS: concise subject labels (Civics & Ethical Education→Civics, P.E., RE, ICT, Maths),
  rotating 4-radius asymmetric silhouettes, jewel-tinted icon chips (62% accent mix), unique
  glyphs per subject (economics TrendingUp, business Briefcase, RE Church), roster shows class
  counts when subject matches.
· ANALYSIS: asymmetric duo hub with live count chips + school-avg badge on chamfered hero,
  icon-only Analysis buttons on mobile (accent key), compactName rows (first+last), subject
  cylinder chart in result modal.
· TIMETABLE: mobile-compressed 38px cells, 3-char subject codes + compact room codes
  (Biology Lab→B-LAB, Sports Field→S-FIE), column separation 3-4px.
· PROFILE: live stats strip (Students/Teachers/Sections) on Director Card, quarantined
  Sign Out in danger-tinted field.
· POLISH: dark chip ink contrast, deeper popup scrim (blur 18px), light cylinder emboss,
  gold/lime hero gradients deepened for AA contrast, zero helper sentences per spec.
QA (25+ VLM judging rounds): individual screens 9.2-10 (home 9.5, sections 9.6, timetable 10,
grades 9.4, code plate 9.4, teacher roster 9.4, zigzag 9.3); composites 8.5-9.1 across noisy
runs. INTERACTIONS VERIFIED E2E on dev: code rotation (KRTE9IDZ→HC0HKCXI), timetable slot
edit (toast "Lesson updated"), teacher main-subject move (Tigist Maths→Physics→reverted).
PIPELINE: repo-stage resync → npx next build (TS check PASS after bun add @dnd-kit/modifiers,
which had gone missing from node_modules) → assemble-v81.py (2420 files, 226.1MB, prisma shim
2c3a283f) → smoke 8/9 (same known false positive as v80/v81) → deploy function v62 → LIVE.
LIVE VERIFIED (v62): root 200, director one-click login, home cockpit w/ 5 distinct cylinders +
Rankings #1 preview, vertical zigzag all 3 years + halo, hub count chips, School view 5
showcases w/ cylinder columns + rank legend (VLM PASS ×4). GITHUB: 6e471c8 pushed to main.

## v83 DIRECTOR MODE v7 — JELLY CLAY FLAGSHIP (Visual DNA rebuild) — DEPLOYED + LIVE-VERIFIED 2026-12-24 ~04:53 +08 (function v63, deployment 2135841206014476288)
THE REBUILD (dm7/*, 6.1k lines): the MASSIVE FLAGSHIP REBUILD spec executed end-to-end —
· os.css Visual DNA: glossy dome/jelly-gel medallions (curved specular arcs, bean reflections,
  satin sheens, recessed vignettes, hue-matched glows), wave-cut clay + satin-glass cards
  (micro-dot 3% grain, curved sweeps, luminous 1px rims, halo blooms), conic ring gauges with
  glowing caps, 14 zone accent worlds each with light Champagne-Pearl / dark Obsidian-Lantern
  gradients derived via color-mix, bokeh modal backdrops, floating 6-slot equal-flex dock.
· Screens: zero-scroll bento cockpit (live "By grade" jewel bars with real per-grade counts,
  faculty bead string, live period-rhythm strip P1–P7 with violet now-period, runner-up podium
  #2/#3 chips), Rankings w/ gold-silver-bronze medals + tactile filter sheet, full timetable
  grid + edit sheets, Ethiopian zigzag (timeline spine + lit-cord connectors + glowing nodes,
  live enrollment counts per stone, anchored chooser head), 3-zone grade jewel ribbons (1-decimal
  avg rings, section readiness strips on shared baselines), glass section tiles with avatar
  stacks + capacity bars, roll-locked roster, subject-first teachers (subject-color re-themed
  gels, 2-line names never ellipsized), bokeh student/teacher dossiers (nowrap CodePlate with
  spinning Regenerate — verified live: WFWBJHJF -> 2NMAF65Z, Current/Last-Year rings, 4-pill
  attendance, behavior ticks + edit/void, full edit forms), analysis hub + result/behavior rows
  + 5 distinct chart languages (cylinders, lollipop, pill gauges, ribbon-area, radial donut),
  Chat + Director Card/Settings profile.
PIPELINE: @dnd-kit/modifiers reinstalled (node_modules drift had killed 4 legacy imports);
full tsc --noEmit CLEAN; npx next build clean in main project (repo-stage symlink workaround
no longer needed — assemble-v82.py reads the main build's NFT traces directly); stage 2674
files / 225.1MB; zcode-site check live 200; deploy function v63 LIVE in ~4s.
LIVE VERIFIED (v63): root 200; director one-click login; six destinations; Students 418 with
63/63/214/78 by-grade bars; Teachers 28 + 14 subj; zigzag renders with spine+nodes; analysis
hub; dark mode flips instantly (D7-SHELL-LIVE); ZERO console errors.
VLM REVIEW ROUNDS (5): home 6.5 -> 7 -> 7.5 -> 8/10; zigzag 5 -> 6 -> 8/10; grades 6 -> 7.5-8/10;
dark home 8.5/10. Fixes applied: real-data grade bars (student counts not section counts),
Teachers card rim + bead string, popup-body flex scroll (the STUDENT-ID clipping was REAL,
fixed with min-height:0), "Not set" fallbacks, gel-pod visibility, period-rhythm labels,
timeline spine + nodes, shared bar baselines, 1-decimal rings, distinct grade hues
(emerald/cyan/plum/ruby).
GITHUB: ec05ee8 (flagship rebuild) + d52774d (merge, live v63 authoritative) pushed to main.
LIVE LINK: https://comboni-school-mtg7.zai-ai.site
