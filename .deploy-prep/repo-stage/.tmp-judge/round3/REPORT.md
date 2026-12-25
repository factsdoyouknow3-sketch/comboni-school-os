# Round-3 Re-judge — Teacher Home (Task 7, round 3)

Screenshots: shots/round3-light.png 684,632 B · shots/round3-dark.png 691,639 B (both 1280×900 RGB, verified). DOM coordinates unchanged (identical layout to rounds 1-2; live re-check: 0 broken images, no console errors, no overflow). All 7 round-3 CSS fixes verified present in src/app/globals.css (hero gradient #fbe3a6 50% / #e9bd5c + sage .04 @L5185-87; mint shadow rgba(20,150,112,.2) @L5704; dark Post-news #8d4d10/#522d09/#2a1503 @L5571; dark name stop #d8ae5e @L5295; sub-labels rgba(72,45,8,.92)/rgba(4,46,35,.92) @L5583/5725; Post-news light body #f8e6b0/#e2b96a/#c4903e @L5537; wave fills .28/.38). VLM still 401 (round-2 probe) → PIL/numpy forensics, same coords/method as rounds 1-2, run on R1/R2/R3 for trend.

## (a) Fix verifications (R2 → R3, with bar verdicts)

| # | Fix | Measured | Verdict |
|---|-----|----------|---------|
| 1 | Hero light gradient + sage .04 | BL/BR S 29-30% → **33%/35%**; clay-only 22→26%; bottom-third #dcd096 S33% → **#d6c788 S38%**; catchlight +41→+48 (bar: BL/BR ≥38%) | **IMPROVED, BAR MISSED by 3-5pp** (bottom-third exactly 38%; quadrants diluted by pale pill/sub rows) |
| 2 | Mint shadow rgba(20,150,112,.2) | Below Attendance G-R +7.9 → **+2.1** ✓, lum 230 → **233** ✓. Below Add marks full-strip still "+7.6" but anatomy shows pure gap rows 182-190 have **G-R −3.7** (clean warm shadow); the +7.6 is Attendance's top AA rows (G-R +58.8) caught by the 11-row strip — a sampling artifact, not a pool. Pure-gap G-R all four tiles: **−3.7 / +3.3 / +2.1 / −6.1** (bar ≤+6) | **GREEN CAST FIXED on all gaps**; lum ≥230 met only on Attendance — residual 219-229 on others is the designed neutral drop shadow (no tint) |
| 3 | Dark Post-news #8d4d10/#522d09/#2a1503 | ΔE add/post 7.5 → **9.8** ✓ (bar ≥8); body #5c3916 S80%, thirds #804f1e/#623b14/#452b12 match stops; tim/att 19.2, add/tim 30.3 hold | **FIXED** |
| 4 | Dark name stop #d8ae5e | mean #d5bb77 S44 → **#d4b76f S47%**, core #eed186 → **#edcf81 S45%** (lum 194→191, mean lum 173→169); swash core #edd082 (bar: ~48%+ glyph-core) | **PARTIAL** — mean at 47% (≈bar), core 45% still 3pp short; slightly dimmer than R2 but brighter than R1; structural: bright gradient end #f6dd90 is the least-saturated stop (S41.5%) |
| 5 | Sub-labels .92 | Attendance label-zone 46 → **53** ✓ (bar ≥50), sub-row 38→46; Post news 43 → **46** ✗ (4 short), sub-row 41→46; Laplacians 17.4→20.5, 21.1→22.9, 26.9→30.9 | **PARTIAL** — one of two bottom-row tiles at bar |
| 6 | Post-news light body #f8e6b0→#c4903e | ΔE gold/bronze 13.4 → **16.8** ✓ (floor 12; back above R1's 16.6); Post-news body #debb78 S47% (was #e2c182 S43%) | **FIXED** |
| 7 | Wave fills .28/.38 | 5,023 → **5,032** green px (floor 5k ✓, 0.6% margin); pills 0, sub 0; greeting 100 px all at x429-440 (hero right-edge entry, 0 on glyphs) | **FIXED/MAINTAINED** (razor-thin above floor) |

## (b) Global invariants — all PASS
Crown NONE (0 gold-glyph px in hero top-right 60×60, all modes; light hero bottom-band gold px = the deepened gradient itself now passing S≥45%). Blue/purple: light 0.22%; dark **1.67%** (back down from R2's 2.51% classification noise — confirms it was noise). Pure-black 0.00%. 0 broken images, no console errors, no overflow (live check). Go-buttons: crisp rings unchanged (Post-news light ring r15-16 145/165 vs 148/171 — trivially softer on the deeper bronze, still crisp). Typography: name edges 58 (light) / 78 (dark) lum/px (≥40 crisp; light −5 vs R2 from deeper bg AA). Tile rims +31/+55/+61/+51 light; halo settles ≤2px past tile right edges both modes. Capsule rim +24/+47; KPI rims +43/+35/+32 (light), +43/+47/+54 (dark). KPI pods regression: unchanged (S 28/22/31, ΔE 46.0/40.0/34.2 light; S 75/58/71, ΔE 51.4/37.4/35.9 dark).

## (c) Scores

### LIGHT — 97/110 (R1 92, R2 93)
1. Hero clay richness — 8: BL/BR 33/35% (bar 38), bottom-third 38%, catchlight +48; clay now reads golden, quadrant bar still missed.
2. Speculars & hairlines — 10.
3. Wave ribbons — 8: 5,032 px, floor met, zero text overlap.
4. Name gold & swash — 9: #b58731 S73%.
5. Pills glass — 9.
6. Tile distinctness — 9: ΔE 16.8/17.0/51.6, bronze body S47%.
7. Gap/shadow containment — 8: green cast cleared on all four pure gaps (≤+6 everywhere); lum 219-233 vs 230 bar (residual = designed neutral shadow).
8. Go-buttons & badges — 10.
9. Typography & sub-labels — 8: Attendance 53 ✓, Post news 46 (bar 50); Laplacians up across all tiles.
10. AI capsule — 9.
11. KPI pods — 9.

### DARK — 99/110 (R1 95, R2 98)
1. Hero base depth — 9. 2. Speculars — 10. 3. Ribbons — 8. 4. Name gold — 8 (S47% mean, core 45% vs ~48 bar; brightness a wash). 5. Pills — 9. 6. Tile distinctness — 9 (add/post ΔE 9.8 ✓ bar 8; tim/att 19.2). 7. Shadow containment — 9. 8. Go-buttons — 10. 9. Typography & catchlines — 9. 10. Capsule — 9. 11. KPI pods — 9.

## (d) Remaining defects
1. LIGHT hero BL/BR quadrant S 33/35 vs 38 (x296-738, y186-299) — quadrant includes pale pill/sub rows; clay-only path is at/near target. Next lever: deepen 50% stop to ~#f5d68f-e5b452 range or accept as-is.
2. LIGHT gap lum 219-229 vs 230 on 3/4 gaps — neutral shadow, no green cast; lowering further risks flattening clay depth.
3. LIGHT Post-news sub-label spread 46 vs 50 (tile x1004-1248, y267-291) — try rgba(72,45,8,.95) or +weight.
4. LIGHT ribbons 5,032 px — floor met by 0.6%; keep an eye on any further sage reduction.
5. DARK name glyph-core S 45% vs ~48% (x428-539, y147-190) — structural: bright stop #f6dd90 is S41.5%; deepening stop-1 to ~#f3d488 would lift core S.
6. DARK add/post ΔE 9.8 — bar met; still the weakest pair (optional: Post-news top stop → #97550f).
7. LIGHT name AA 58 lum/px (was 63) — slightly softer against deeper gold bg; still crisp.

## Evidence
Crops: .tmp-judge/round3/*.png · Scripts: forensics_r3.py, forensics_r3_part2.py (+ inline anatomy checks) · No source files modified.
