# Round-2 Re-judge — Teacher Home (Task 7)

Screenshots (1280×900 desktop + 390×844 mobile), captured live 2026-12-14, same session/DOM rects as round 1 (verified live: hero 296,73,442×226; tiles 750/1004×73 and 750/1004×191 — identical).
- shots/round2-light.png 679,711 B · shots/round2-dark.png 692,735 B · shots/round2-light-mobile.png 318,050 B
- `agent-browser errors` → empty; console clean; 0 broken images (desktop + mobile); no horizontal overflow at 390 or 1280.
- VLM attempted once (z-ai vision): 401 {"error":"missing X-Token header"} → skipped, pixel forensics used (PIL/numpy, same methodology/coords as round 1).

## (a) The 8 defect-fix verifications (R1 → R2, verdict)

| # | Defect | R1 | R2 | Target | Verdict |
|---|--------|----|----|--------|---------|
| 1 | LIGHT hero clay lower half saturation | BL/BR S=25%/25% (#f1e0b5/#e2dcac) | BL/BR S=29%/30% (#f1ddab/#d5d39c); clay-only 20→22%; bottom-third #e4d8a6 S28% → #dcd096 S33% | ≥38% | **NOT FIXED** (improved +5pp, short of bar) |
| 2 | LIGHT gap strips below tiles (green pool) | G-R: Add +6.7, Timetable +5.6, Attendance +14.2, Post −7.5; lum 216–224 | G-R: Add +7.6, Timetable +1.2, Attendance +7.9, Post −6.0; lum 222–230; capsule band −1.7/228 | G-R ≤ +6 and lum ≥ 230 | **PARTIALLY FIXED** (green tint halved on 3/4 tiles; 2 still > +6; lum ≥230 only on Attendance) |
| 3 | DARK Add-marks vs Post-news ΔE | 2.2 (both brown: #584225 vs #533d21) | 7.5 (#584225 vs #563817, Post-news S 64→78%) | ≥8 | **~FIXED, 0.5 UNDER BAR** (3.4× better; still below 8) |
| 4 | DARK Timetable vs Attendance ΔE | 13.8 | 19.2; Attendance body #155c48→#186850, lum 62→69 vs Timetable 44 | ≥18 + Attendance clearly brighter | **FIXED** |
| 5 | DARK name gold | mean #cfb373, lum 167, S 44% | mean #d5bb77, lum 173, S 44%; glyph-core #e7c881→#eed186 (≥ #e8c986); swash core #e8c881→#eed287 | closer to #e8c986, S ≥55% | **BRIGHTNESS FIXED; S BAR NOT MET** (44% flat — note: reference hex #e8c986 itself is HSV-S 42%, so the 55% bar is miscalibrated vs its own reference) |
| 6 | LIGHT wave ribbons | 1,309 green px; pills 0 / sub 0 / greeting 81 | 5,023 green px; pills 0 / sub 0 / greeting 103 (all at hero right edge x406–417, 0 over glyphs) | ≥5,000, pill/sub = 0 | **FIXED** (at the floor, 0.5% margin) |
| 7 | LIGHT bottom-row sub-label contrast | label-zone spread Attendance 42 / Post 40 (sub-row 34/36) | 46 / 43 (sub-row 38/41); Laplacian 15.9→17.4, 19.3→21.1 | ≥50 | **NOT FIXED** (improved, bar missed) |
| 8 | KPI pods distinctness + saturation | light S 25/20/28, ΔE 40.8/36.3/31.3; dark S 75/58/71, ΔE 51.4/37.4/35.9 | light S 28/22/31, ΔE 46.0/40.0/34.2 (rims +38/+30/+29→+43/+35/+32); dark unchanged | ΔE ≥25 pairwise, more saturated | **FIXED (light); ALREADY OK (dark — pods not in fix scope)** |

All 26 CSS fixes verified present in src/app/globals.css (rg count checks passed: gradients, alphas, shadow spreads, border rgba, wave/sub-label alphas, KPI gradients, sage .06).

## (b) Global invariants — all PASS
- Crown = NONE: 0 solid-gold glyph px in hero top-right 60×60 corner in all 4 shots (light R2 hero gold clusters sit only at the name band y-bands 4-6 and at the bottom edge = the deepened gold gradient itself passing S≥45%).
- Blue/purple/indigo dominance: light 0.22% (unchanged); dark 2.51% vs R1 1.62% — localized: +10.2k new classified px sit in the sidebar's lower half (grid rows 6-7, cols 0-1), mean color #19151b, V=11% i.e. near-black bg classification noise, not a blue/purple element.
- Pure-black crush (dark): 0.00%.
- Broken images: 0; console errors: none.
- Go-buttons: crisp ring profiles unchanged (light r-plate ~57-65 lum, ring rise 154 @ r3-4, halo bounce @ r13+; dark equivalents).
- Typography: name glyph edges 63 (light) / 80 (dark) lum/px; label Laplacians 17.4–36.3.
- Halo past tile right edges: settles in ≤2px, no green growth (Timetable/Post-news right profiles flat after dx1-2, both modes).
- Hero catchlight gains: light +35→+41; dark +93. Tile rims: light Add marks +26→+31; dark Attendance +40→+45. Capsule rims +24 (light) / +47 (dark); divider 3-px spike crisp both modes.
- Mobile 390×844: global lum 205, blue/purple 0.27%, no overflow, 0 broken images.

## (c) Scores

### LIGHT (round 2) — total 93/110 (round 1: 92/110)
1. Hero clay gold richness — 7: BL/BR 25→29/30%, bottom-third #dcd096 S33%, but 38% bar missed; chalkiness largely gone, not yet lush.
2. Hero speculars & hairlines — 10: catchlight +41 (≥25), 1-px border, no pool below hero.
3. Wave ribbons — 8: 5,023 px (floor 5k met), zero green on pill/sub boxes and glyphs; still the subtlest layer.
4. Name gold & swash — 9: #b68934 core #c49944, S 72%, edges 63/px (unchanged, was already on-spec).
5. Pill glass depth — 9: rim deltas 24/21 (≥8), clean hairline borders.
6. Tile palette distinctness — 8: pairs 51.7/17.2/13.4 all ≥12, but gold-vs-bronze tightened 16.6→13.4 (deepening moved Add-marks toward Post-news).
7. Gap/shadow containment — 7: green pool halved on 3/4 strips (Attendance +14.2→+7.9, Timetable +5.6→+1.2); Add marks +7.6 and Attendance +7.9 still > +6; lum 222–230.
8. Go-buttons & badges — 10: crisp rings, no bleed.
9. Typography & sub-labels — 7: spreads 40/42→43/46, Laplacians up, but ≥50 bar missed.
10. AI capsule — 9: rim +24, crisp 3-px divider, deep-emerald orb with gold rim.
11. KPI pods — 9: more saturated (28/22/31%), ΔE 46.0/40.0/34.2, rims +43/+35/+32.

### DARK (round 2) — total 98/110 (round 1: 95/110)
1. Hero base depth — 9: unchanged deep-clay base (#294536 family, S 36–66%).
2. Hero speculars & hairlines — 10: catchlight +93, 0-1 px border.
3. Wave ribbons — 8: 90k green px, lush texture behind text zone.
4. Name gold — 8: core #eed186 ≈/above #e8c986, swash #eed287; mean-including-swash #d5bb77 still 15 lum under reference; S 44% (55% bar unmet but exceeds reference hex's own 42%).
5. Pill glass depth — 9: rim deltas 37/35.
6. Tile palette distinctness — 8: bronze-vs-gold ΔE 2.2→7.5 (0.5 under the 8 bar); Timetable-vs-Attendance 19.2 ✓ with Attendance lum 69 vs 44.
7. Gap/shadow containment — 9: unchanged, contained; right edges settle ≤2px.
8. Go-buttons & badges — 10: crisp rings.
9. Typography & catchlines — 9: brighter mint catchlines (.72/.42 insets), border rgba(52,200,154,.55), Laplacians 29–36.
10. AI capsule — 9: rim +47, crisp divider, orb intact.
11. KPI pods — 9: ΔE 51.4/37.4/35.9, S 75/58/71.

## (d) Remaining defects (exact locations)
1. LIGHT hero lower half still under-saturated — hero card x296-738, y186-299: BL/BR 29-30% vs 38% bar (clay-only 22%). Cause: 58% stop #ffedb4 (S≈29%) dominates the lower half; ribbons/sage overlays further dilute.
2. LIGHT faint green cast persists in 2 gap strips — below Add marks y182-192 x760-984 (G-R +7.6) and below Attendance y300-310 x760-984 (G-R +7.9); strip lum 222-227 vs ≥230 on 3 of 4 tiles.
3. DARK Add-marks vs Post-news ΔE 7.5 vs ≥8 bar — tiles x750-994/y73-181 vs x1004-1248/y191-299: brown pair still reads as siblings just under the bar.
4. DARK name saturation 44% vs 55% bar — name x428-539/y147-190 (recommend recalibrating the bar: reference #e8c986 is itself S=42%; or deepen stops to #f6dd90→#d4a75e to lift S).
5. LIGHT sub-label spreads 43-46 vs ≥50 — Attendance/Post news tiles bottom rows y267-291.
6. LIGHT gold-vs-bronze tile margin thinned 16.6→13.4 (floor 12) — side effect of deepening Add-marks bottom to #ecc66e.
7. Dark blue/purple classified share rose 1.62%→2.51% — traced to near-black sidebar-lower bg noise (mean #19151b, V 11%); no visible element, monitor only.

## Evidence
- Crops: .tmp-judge/round2/*.png (hero, tiles, name zoom, capsule, KPI, mobile top/bottom)
- Scripts: .tmp-judge/round2/forensics_r2.py, forensics_r2_part2.py, forensics_r2_part3.py
- VLM probe: .tmp-judge/round2/vlm-light-probe.json (401)
