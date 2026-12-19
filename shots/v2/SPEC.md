# COMBONI SCHOOL OS — LOGIN/PORTAL REDESIGN SPEC (AUTHORITATIVE)

Aesthetic: luxurious, tactile 3D brushed-glass and metallic-bevel. NO flat buttons, NO generic purple glows, NO overly puffy/cartoonish claymorphism. Every button, tile, frame must use layered micro-depth: crisp metallic rim, top specular light highlight, 3D bottom lip thickness, two-stage shadows (tight contact shadow + soft ambient shadow).

## 1. CONTENT (exact vertical order, nothing else)
1. Top subtitle: DIGITAL CAMPUS · HAWASSA
2. School emblem: centered CSSS shield crest (torch, flame, laurels, "for GOD & Our COUNTRY")
3. Primary title: COMBONI
4. Subtle horizontal hairline divider
5. Secondary subtitle: SCHOOL OS
6. Primary full-width pill: lightning icon + STUDENT ACCESS + right arrow (→)
7. Two equal-width cards side by side: TEACHER (graduation cap icon top, label bottom), DIRECTOR (crown icon top, label bottom)
8. Secondary centered pill: calendar/clock icon + Class Timetable
9. Footer: EST. 1991 · HAWASSA
FORBIDDEN anywhere: "Dagim Dawit · Grade 11A", "STAFF SIGN-IN", "DOWNLOAD SOURCE", debug badges, watermarks.

## 2. LAYOUT & FRAME
- Portrait mobile-first container max-width 420px, full-height padding 16–24px.
- Outer frame: border-radius 28px, double-bordered luxury card frame, recessed inner corner brackets (art-deco quarter-circle corner arcs + thin hairline lines hugging all 4 corners).
- Outer background outside frame subtly extends concentric radar/ring motif.
- Background texture: subtle large-radius concentric circular rings (1px stroke, low opacity) anchored toward top-right and bottom-left corners.
- TEACHER/DIRECTOR horizontal gap: 16px. Vertical gaps STUDENT→cards→timetable: 20–24px. Generous breathing room around crest and wordmark.

## 3. TYPOGRAPHY
- Font: clean geometric sans-serif (Plus Jakarta Sans / Inter / Montserrat).
- DIGITAL CAMPUS · HAWASSA: uppercase 12–13px, weight 600, tracking 0.18em.
- COMBONI: bold geometric display caps 42–48px, weight 800, tracking 0.04em, subtle extruded gold/drop-shadow edge (metallic emblem feel).
- SCHOOL OS: uppercase 14–15px, weight 700, tracking 0.26em.
- STUDENT ACCESS: bold uppercase 16–17px, weight 800, tracking 0.06em, pure crisp white #FFFFFF, warm text-shadow 0 1px 2px rgba(120,55,0,0.45).
- TEACHER / DIRECTOR: bold uppercase 14–15px, weight 700, tracking 0.08em.
- Class Timetable: semi-bold title case 15px, weight 600.
- EST. 1991 · HAWASSA: uppercase 12px, weight 600, tracking 0.2em.
- Icons: clean 2px stroke vector icons (Lucide-style) with subtle matching drop shadow/highlight.

## 4. LIGHT MODE (warm ivory parchment + brushed champagne gold + frosted aqua glass; high contrast, bright, airy, zero muddy grey)
- Canvas: linear-gradient(160deg, #FDFBF7 0%, #F7F2E8 100%).
- Concentric rings: stroke rgba(186, 154, 98, 0.16).
- Frame: border 2.5px solid brushed champagne gold gradient (#E2C992 top → #BFA064 bottom); outer drop shadow 0 18px 40px -12px rgba(120, 96, 52, 0.18) + inset 0 0 0 1px rgba(255,255,255,0.8).
- Inner corner filigree: 1px solid rgba(184, 148, 86, 0.55).
- Wordmark COMBONI: deep charcoal-navy #1D232A, gold bevel/shadow 0 2px 0 rgba(196,160,88,0.55), 0 6px 14px rgba(29,35,42,0.16).
- Subtitles & divider: warm bronze-brown #5E4D36; divider line rgba(184,148,86,0.45).
- STUDENT ACCESS (amber-gold 3D pill):
  - Fill linear-gradient(180deg, #FDBA3B 0%, #F59E0B 48%, #D97706 100%).
  - Top specular sheen: linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.08) 100%) along top 40%.
  - Rim & lip: border 1.5px solid #C8710A, border-bottom 5px solid #A85704.
  - Shadow: 0 3px 6px rgba(120,55,0,0.28), 0 12px 24px -4px rgba(217,119,6,0.42), inset 0 2px 2px rgba(255,244,200,0.75).
- TEACHER (teal-framed frosted glass card):
  - Fill linear-gradient(180deg, #F4FCFC 0%, #E0F2F1 100%). Text & cap icon deep emerald-teal #0F766E.
  - Rim & lip: border 2px solid #2A9D99, border-bottom 5px solid #17726E.
  - Specular: inset 0 2px 3px rgba(255,255,255,0.95).
  - Shadow: 0 4px 8px rgba(15,118,110,0.16), 0 12px 20px -6px rgba(15,118,110,0.24).
- DIRECTOR (champagne-gold framed cream card):
  - Fill linear-gradient(180deg, #FFFDF7 0%, #F8EED8 100%). Text & crown icon rich antique gold #9A6B16.
  - Rim & lip: border 2px solid #D4A94E, border-bottom 5px solid #B08224.
  - Specular: inset 0 2px 3px rgba(255,255,255,0.95).
  - Shadow: 0 4px 8px rgba(140,100,28,0.14), 0 12px 20px -6px rgba(180,130,36,0.22).
- Class Timetable (neutral champagne-pearl pill):
  - Fill linear-gradient(180deg, #FFFFFF 0%, #F3EBDC 100%). Text & icon warm espresso-bronze #6B532B.
  - Rim & lip: border 1.5px solid #CBB68B, border-bottom 4px solid #A89166.
  - Shadow: inset 0 2px 2px #FFFFFF, 0 4px 10px rgba(90,70,35,0.14), 0 10px 18px -6px rgba(90,70,35,0.18).

## 5. DARK MODE (obsidian midnight slate + warm gold + cool teal edge-lighting; luxury cockpit; NO cheap neon purple)
- Canvas: radial-gradient(circle at 50% 25%, #1E2730 0%, #11171D 60%, #0B0F13 100%).
- Concentric rings: stroke rgba(212, 175, 95, 0.14).
- Frame: border 2px solid dark metallic slate-gold bevel (#3A4652 outer rim + inner 1px antique gold hairline #A68646 at 55% opacity); ambient shadow 0 24px 50px rgba(0,0,0,0.65).
- Inner corner filigree: 1px solid rgba(212, 175, 95, 0.42).
- Wordmark: crisp off-white #FAF6ED with gold extrusion 0 2px 0 #7C5C20, 0 6px 18px rgba(0,0,0,0.7).
- Subtitles & divider: champagne-cream #DFC798; divider rgba(212,175,95,0.35).
- STUDENT ACCESS (glowing amber-gold pill):
  - Fill linear-gradient(180deg, #FFC44D 0%, #F59E0B 48%, #C96A04 100%).
  - Sheen: linear-gradient(180deg, rgba(255,250,220,0.6) 0%, rgba(255,255,255,0.05) 100%).
  - Rim & lip: border 1.5px solid #FFE08A, border-bottom 5px solid #964B02.
  - Back-glow + shadow: 0 0 28px -4px rgba(245,158,11,0.45), 0 10px 22px rgba(0,0,0,0.6), inset 0 2px 2px rgba(255,248,215,0.8).
- TEACHER (illuminated dark teal glass card):
  - Fill linear-gradient(180deg, #1E6B69 0%, #104544 100%). Text luminous aqua-white #E2FBF9, cap icon outline #64DDD5.
  - Rim & lip: border 1.5px solid #45C4BC, border-bottom 5px solid #0B3332.
  - Glow & shadow: inset 0 2px 4px rgba(130,255,245,0.4), 0 0 24px -6px rgba(45,212,191,0.38), 0 12px 24px rgba(0,0,0,0.65).
- DIRECTOR (smoked bronze-gold glass card):
  - Fill linear-gradient(180deg, #5C4321 0%, #3A2912 100%). Text bright warm gold-cream #F9E4B7, crown outline #F2C45A.
  - Rim & lip: border 1.5px solid #C9973E, border-bottom 5px solid #291C0B.
  - Glow & shadow: inset 0 2px 4px rgba(255,222,140,0.38), 0 0 24px -6px rgba(217,164,65,0.35), 0 12px 24px rgba(0,0,0,0.65).
- Class Timetable (obsidian-gold beveled pill):
  - Fill linear-gradient(180deg, #27313B 0%, #161C22 100%). Text warm champagne #F0DFBE.
  - Rim & lip: border 1.5px solid #D4B06A, border-bottom 4px solid #7D622D.
  - Shadow: inset 0 2px 2px rgba(255,235,190,0.22), 0 10px 22px rgba(0,0,0,0.65).

## 6. SCHOOL CREST
- Official CSSS shield crest, cleanly centered.
- Crisp embossed gold shield rim (2px) + soft drop shadow:
  - Light: drop-shadow(0 6px 12px rgba(120,90,40,0.22))
  - Dark: drop-shadow(0 0 22px rgba(212,175,95,0.30)) + drop-shadow(0 8px 16px rgba(0,0,0,0.65))

## 7. INTERACTION PHYSICS
- Hover (desktop): subtle lift translateY(-2px), slightly brighter ambient shadow, transition all 160ms cubic-bezier(0.22, 1, 0.36, 1).
- Active/tap: press down translateY(3px), bottom lip collapses 5px→2px, tightened shadow blur (button presses INTO the surface).
- Focus ring: crisp accessible outline matching role color (amber Student, teal Teacher, gold Director).
- Theme toggle: every color/border/glow/shadow reads from CSS custom properties / theme classes; light↔dark transitions smoothly (250ms ease).
- All routing/handlers preserved: STUDENT ACCESS, TEACHER, DIRECTOR, Class Timetable wire to existing flows.
