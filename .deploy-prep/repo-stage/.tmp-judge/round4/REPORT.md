# Round-4 Final Forensic Judging Pass — Teacher Home

Shots: round4-light.png 686,142 B · round4-dark.png 693,297 B (1280×900) · round4-light-full.png 798,970 B (1280×1173) · round4-light-mobile.png 321,089 B (390×844). All 5 round-4 CSS changes verified in globals.css (hero stops #f6dc9a/#e6b755 @L5187; Post-news sub rgba(66,41,7,.96) @L5583; wave fills .3/.4 @L5223-24; dark name #f3d282→#d2a44c @L5295; dark bronze top #97550f @L5571). Live checks (fresh teacher login): 0 broken images, no console errors, scrollW == viewport (no overflow) at 1280/1173/390.

## 1. The 6 round-4 verifications

| # | Change | R3 → R4 measured | Verdict |
|---|--------|------------------|---------|
| 1 | Hero mid/bottom stops #f6dc9a/#e6b755 | BL/BR S 33/35% → **35%/37%**; clay-only 27%; bottom-third **#d2c282 S=40%** (≥38 ✓); catchlight +48→+52 | Bar 38 missed by 3pp (BL) / 1pp (BR) — **nearly fixed**, bottom-half clay itself now at/above bar |
| 2 | Post-news sub rgba(66,41,7,.96) | label-zone 46 → **48** (bar 50); sub-row 46→48; Attendance 53 ✓ | **2 short of bar** — nearly fixed |
| 3 | Wave fills .3/.4 | green px 5,032 → **5,077** (floor 5k); pills 0, sub 0; greeting 102 px all at x429-440 edge | **FIXED/maintained** |
| 4 | Dark name #f3d282→#d2a44c | core S 45% → **51%** ✓ (bar ~48); mean S 47→**53%**; core #e9c573 (≈ #e8c986, more golden); core lum 191→181, mean 169→161 | **FIXED on saturation** (bar met); brightness traded off ~10 lum (still ≥ R1; reads rich gold, no mud) |
| 5 | Dark bronze top stop #97550f | ΔE add/post 9.8 → **10.7** ✓ (bar ≥8); Post-news body #5f3a15 S81%; tim/att 19.2, add/tim 30.3 hold | **FIXED** |
| 6 | No regressions | Light add/post **16.8** ✓ (≥12); pure gaps G-R **−3.7/+3.3/+2.1/−6.0** all ≤ +6 ✓ (lum 219-233, designed neutral shadows); KPI ΔE 46.0/40.0/34.2 (light), 51.4/37.4/35.9 (dark) ✓; catchlights +52/+93 ✓; crown NONE (0 top-right) ✓; blue/purple 0.22%/2.43% (dark = near-black sidebar noise, mean V 11%) ✓; pure black 0.00% ✓; go-button ring profiles crisp/unchanged ✓; right-edge halo settles ≤1-2px ✓; tile rims +31/+55/+61/+51 (light), +37/+29/+45/+43 (dark) ✓ | **NO REGRESSIONS** |

## 2. Full-page light layout (1280×1173)
DOM-verified order (page coords = screenshot coords, scrollH 1173): hero 296,73 442×226 → tiles 750/1004 × y73/191 → AI capsule 296,311 952×64 → KPI strip 296,387 (pods 296/617/937) → **HOMEROOM PULSE** panel 296,467 952×313 → **YOUR CLASSES** 296,792 541×204 + **UPDATES** 849,792 400×204 (12px gutter) → footer 264,1124 1016×50.
- Order ✓, no overlap ✓ (all rects disjoint; inter-section gap bands y300-310/376-386/456-466/781-791 contain only bg + shadows), consistent 12px rhythm ✓, content column x296-1248 consistent ✓, all sections render (band std 23-57, none blank) ✓, 0 broken images ✓, right margin clean (max 248) ✓, blue/purple 0.21% full-page ✓, pure black 0.00% ✓.
- **REAL DEFECT FOUND** (see §4): green shadow pool below the Homeroom Pulse card.

## 3. Mobile light (390×844)
DOM-verified stack: hero 16,73 358×177 → tiles 2×2 (16/200 × y262/380, 174×108, 10px gutters) → capsule 16,500 358×64 → KPI pods 16/139/261 (113×68, ends x374 = 16px margin) → Homeroom Pulse 16,656 358×304 → fixed bottom nav 0,766 390×78 (standard overlay pattern; content scrolls under).
- No horizontal overflow (scrollW 390) ✓; no clipped text: 0 dark px in left margin col (x0-14); the only 30 dark px in right margin (x375, y796-825) = bottom-nav internal edge AA, not text ✓; all bands render (std 32-66) ✓; gutters clean (vertical gutter lum 240) ✓; blue/purple 0.26% ✓; 0 broken images ✓.

## 4. Remaining REAL defect (the only one)
**Green-tinted shadow pool below the HOMEROOM PULSE card (light mode).**
- Location: full-page strip y781-791 (panel bottom y780 → Your Classes/Updates top y792), x296-1248.
- Measured: lum 204-222 vs page bg ~247; G-R **+13.7** at y784, **+9.8** at y788, **+19 to +22** at panel-edge rows 781-783 — uniform across full width (x300-1240 ≈ 214 lum).
- By the project's own tile-gap standard (G-R ≤ +6, pool lum ≈ bg) this fails — it is 2-3× greener than the worst pre-fix tile pool (Attendance was +14.2).
- Cause (CSS, read-only check): `.tc8-card` outer shadow `0 10px 26px -14px color-mix(in srgb, var(--acc) 34%, transparent)` with `--acc` = emerald on the Homeroom Pulse card — the same green-shadow class the tiles had before round 2.
- Present unchanged in rounds 1-4 (y784 G-R +13.7 in all four light shots) — pre-existing, previously out of the 900px judging scope.
- Dark mode: same gap measures lum 10-15 vs bg 12 — imperceptible on dark, not a defect there.

## 5. Scores (11 criteria, full-page scope)

### LIGHT — 96/110
1. Hero clay richness — 8: BL/BR 35/37% (bar 38), bottom-third 40% ✓, catchlight +52; clay golden, quadrant bar missed ≤3pp.
2. Speculars & hairlines — 10.
3. Wave ribbons — 8: 5,077 px, zero text overlap.
4. Name gold & swash — 9.
5. Pills glass — 9.
6. Tile distinctness — 9: ΔE 16.8/17.0/51.6.
7. Gap/shadow containment — 7: top-area gaps all clean (≤+6 ✓), but the Homeroom-Pulse green pool (G-R +13.7) fails the project's own standard (full-page scope).
8. Go-buttons & badges — 10.
9. Typography & sub-labels — 8: Attendance 53 ✓, Post-news 48 vs 50.
10. AI capsule — 9.
11. KPI pods — 9.
(R3's 97 was top-viewport-scoped; the −1 delta is the newly-measured homeroom pool, not a regression of any fixed defect.)

### DARK — 100/110
1. Hero base 9 · 2. Speculars 10 · 3. Ribbons 8 · 4. Name gold 9 (core S 51% ✓ bar; #e9c573 ≈ reference, richer) · 5. Pills 9 · 6. Tile distinctness 9 (add/post 10.7 ✓) · 7. Containment 9 (homeroom gap imperceptible in dark) · 8. Go-buttons 10 · 9. Typography 9 · 10. Capsule 9 · 11. KPI 9.

## 6. Final honest verdict
**Not 11/10 in both modes.**
- **LIGHT 96/110 — one REAL defect remains**: the emerald shadow pool below the Homeroom Pulse card (y781-791, x296-1248, G-R +13.7/+9.8, lum 204-222 vs ~247). Fix: rebalance the `.tc8-card` outer shadow on this panel exactly like the round-2 tile fix (lower alpha / more negative spread, e.g. `0 10px 24px -16px color-mix(... var(--acc) 18%, transparent)`).
- **DARK 100/110 — no real defects**; all round-4 bars met (name S 51% ≥48, add/post ΔE 10.7 ≥8). The remaining 10 points are subjective excellence margins (name brightness-vs-saturation trade: core lum 181 vs reference 189; subtle ribbons; capsule divider/rim polish), not measurable failures.
- Judgment-call residuals (not real defects): light hero quadrant BL 35 vs bar 38; Post-news sub 48 vs 50; wave px 5,077 with only 1.5% headroom over the 5k floor.

## Evidence
Crops + scripts under .tmp-judge/round4/ (incl. r4-homeroom-pool-strip.png, r4-full-homeroom-pool-context.png, r4-mobile-stack.png, full section crops). No source files modified.
