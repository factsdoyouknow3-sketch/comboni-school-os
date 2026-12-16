/**
 * VLM Judge — Teacher Home screenshots (round1-light.png / round1-dark.png)
 * 4 separate vision calls: light-main, light-zoom, dark-main, dark-zoom.
 * Backend-only usage of z-ai-web-dev-sdk per skills/VLM/SKILL.md.
 * TEMP FILE — deleted after run, not part of project src.
 */
import ZAI from 'z-ai-web-dev-sdk';
import * as fs from 'fs';

const LIGHT = '/home/z/my-project/shots/round1-light.png';
const DARK = '/home/z/my-project/shots/round1-dark.png';

function b64(path: string): string {
  return `data:image/png;base64,${fs.readFileSync(path).toString('base64')}`;
}

const LIGHT_MAIN_PROMPT = `You are a ruthless, world-class visual design critic judging a LIGHT-MODE screenshot (1280x900) of a "Teacher cockpit" home screen. The intended design language: warm champagne-gold + emerald palette, glossy "claymorphism" (soft raised clay chips with crisp glass edges), bright and luminous, NO blue/purple/indigo, NO crown badges anywhere.

Answer EVERY question with specifics: give hex-ish color impressions (e.g. "about #E8C97A"), judge crispness of edges/text, and name defects with their exact on-screen location. Then score each item 1-10 (10 = flawless, vivid, crisp).

1. HERO "Teacher cockpit" card (top of screen):
   a. Is the champagne-gold clay radiant and vivid — or pale/chalky/hazy/washed-out? Estimate the dominant gold hex.
   b. Are the card edges crisp: clean thin border, sharp top catchlight (bright specular streak along the top inner edge), NO blurry halo/outer glow bleed?
   c. Is the gradient gold text of the name (e.g. "Yonas") vivid and sharp, or muddy/grayish?
   d. Do the subject pill (e.g. "PHYSICS") and the day/date pill look like crisp glass-edged clay chips, or flat/dull/blurry?
   e. On the right side of the hero: are the emerald wave ribbons smooth, thin, well-integrated, and NOT cutting through/overlapping any text?
   f. Is there ANY crown badge / crown icon anywhere in the hero? (There must be NONE.)
2. The 2x2 quick-action tiles below the hero:
   a. "Add marks" (gold), "Timetable" (deep emerald), "Attendance" (jade-mint), "Post news" (bronze-gold): is each one vivid and clearly distinct from the others at a glance? Estimate each tile's dominant color hex.
   b. Any shadow/halo bleed around the Timetable tile — e.g. a dark messy green glow leaking outside its rounded corners onto the background?
   c. Are the circular arrow go-buttons (right side of each tile) crisp, perfectly round, cleanly rendered?
   d. Do the small badges/count chips on tiles look raised and tactile, or flat/glitchy?
   e. Is all tile text (titles + subtitles) crisp and readable?
3. "Ask MENTOR AI" capsule (below tiles): is it bright champagne with an emerald wash? Is the AI orb (with gold rim + sparkle) crisp and distinct? Is the vertical gold divider crisp — or is the whole capsule muddy/dull/low-contrast?
4. KPI strip at the bottom (3 stat pods): "My Classes" (mint pod), "Needs Marks" (rose pod), "Homeroom" (gold pod). Are they vivid and clearly color-distinct, or washed out? Are the big numbers crisp and sharp-edged?
5. OVERALL: Is the whole screen bright, luminous, attractive? Or dim/murky/muddy? Any overlapping shadows, messy halos, blurry blobs, broken/missing images, misaligned elements, or anything blue/purple/indigo that shouldn't be there?

Finish with a line: "SCORES: hero=X/10, tiles=X/10, capsule=X/10, kpi=X/10, overall=X/10" and justify each score in one line.`;

const LIGHT_ZOOM_PROMPT = `Zoom in mentally on this LIGHT-MODE teacher home screenshot and do a forensic pixel-level inspection. Ignore overall layout; hunt for micro-defects. For each, answer YES/NO + location + severity (minor/moderate/severe) + estimated hex where relevant:

A. HERO CARD top area: Is there a crisp, bright, continuous specular catchlight line along the top inner edge of the hero card? Or is it faint, patchy, or absent? Is the card's border a clean hairline or does it blur/bleed outward?
B. HERO text zone: Does any text in the hero ("Teacher cockpit", greeting, name "Yonas", pills) touch or get clipped by the emerald wave ribbons on the right? Any letter with fuzzy anti-aliasing or thin weight that looks blurry?
C. PILLS in hero: do the PHYSICS pill and the day pill have visible glass-edge highlights (a lighter top rim + darker bottom rim), i.e. real depth? Or are they flat single-color rectangles?
D. TILES: inspect each of the 4 tiles' corners — any dark or colored glow bleeding OUTSIDE the tile's rounded rectangle (especially the Timetable deep-emerald tile)? Any double-shadow / stacked-shadow artifact? Are the go-arrow circles perfectly antialiased or jaggy/ring-y (halo ring around the circle)?
E. TILE badges: do the count badges (e.g. numbers on tiles) have a crisp border and slight 3D raise, or do they look pasted/flat/fuzzy?
F. AI CAPSULE: is the AI orb's gold rim sharp? Do the sparkles read as sparkles or as smudges? Is the vertical divider a crisp gold line or a blurry smudge?
G. KPI PODS: are the 3 pods' numbers pixel-crisp (sharp edges, consistent weight)? Do the pods have a gentle inner light or do they look flat and gray-tinted?
H. CROWN CHECK: any crown/king/laurel badge anywhere? Any blue, purple, or indigo pixels anywhere (estimate location + hex)?
I. ANY other defect: misalignment, inconsistent corner radii, text truncation, image/icon not loading (empty box), banding in gradients, noise/grain.

Finish with: "TOP 3 WORST MICRO-DEFECTS:" ranked, each with location.`;

const DARK_MAIN_PROMPT = `You are a ruthless, world-class visual design critic judging a DARK-MODE screenshot (1280x900) of a "Teacher cockpit" home screen. Intended design: deep forest-emerald dark surfaces that are LIT (bright metallic catchlights on edges, luminous, high contrast) — NOT dim, murky, or pure black. Gold accents should glow bright antique gold. Absolutely NO indigo/blue/purple dominance, no crown badges.

Answer EVERY question with specifics: hex-ish color impressions, crispness judgments, and defects with exact locations. Then score each 1-10.

1. HERO "Teacher cockpit" card: 
   a. Is the hero surface a deep forest-emerald that reads as RICH — with bright metallic catchlights along its edges (top rim light, side sheens) — or does it look dim/flat/murky/pure-black mud? Estimate the base hex and the catchlight hex.
   b. Is typography crisp (the greeting, "Teacher cockpit" title, name "Yonas" in gold gradient)? Estimate the gold's hex — bright antique gold or dull brown?
   c. Are the PHYSICS pill and day pill clearly readable glass/clay chips with edge light, or dark blobs?
   d. Are the emerald wave ribbons on the right visible, smooth, integrated (not crossing text)?
   e. Any crown badge anywhere? (Must be none.)
2. The 2x2 tiles:
   a. Do the gold tiles ("Add marks", "Post news") show BRIGHT antique-gold metallic catchlights (sharp light streaks) or are they dull matte brown? Estimate hex.
   b. "Timetable" (deep emerald) vs "Attendance" (livelier jade-mint): are the two greens CLEARLY distinct hues at a glance, both luminous (lit from within), or do they merge into the same murky dark green? Estimate each hex.
   c. Are go-arrow circles and badges crisp? Any glow bleeding outside tile borders (messy green halo on background)?
3. "Ask MENTOR AI" capsule: is the panel a lit emerald (glowing, alive) or near-black? Is the gold-rimmed AI orb clearly visible, round, crisp, with sparkles? Is the gold divider crisp?
4. KPI pods (My Classes mint / Needs Marks rose / Homeroom gold): are all three LIT, gently glowing, each clearly its own color — or dark/washed out? Numbers + labels crisp?
5. OVERALL: vivid, lit, high-contrast premium dark mode — or dim/murky/low-contrast? Any pure-black mud regions, blue/purple/indigo dominance, broken elements, misalignment, or muddy text?

Finish with: "SCORES: hero=X/10, tiles=X/10, capsule=X/10, kpi=X/10, overall=X/10" and one-line justification each.`;

const DARK_ZOOM_PROMPT = `Zoom in mentally on this DARK-MODE teacher home screenshot and do a forensic pixel-level inspection. Hunt micro-defects. For each, answer YES/NO + location + severity (minor/moderate/severe) + estimated hex where relevant:

A. HERO CARD lighting: is there a bright continuous metallic catchlight line along the hero's top edge (and/or corners)? How bright in hex vs the card base? Or is the whole hero one flat murky dark green with no edge light?
B. HERO typography: is "Teacher cockpit", the greeting, "Yonas" gold-gradient text razor sharp against the dark surface? Any gray/muddy halo around letters (poor contrast)? Any text crossed by the wave ribbons on the right?
C. HERO pills: do PHYSICS / day pills have glass rim lights and readable contrast, or are they swallowed by darkness?
D. TILES gold ("Add marks", "Post news"): where exactly are the metallic catchlights (top edge? corner?) and how bright (hex)? Or are they matte/flat?
E. TILES greens: Timetable deep-emerald vs Attendance jade-mint — give each an estimated hex and say whether a colorblind-free glance could tell them apart instantly. Are both luminous or is either a dark blob?
F. TILE edges: any glow/halo bleeding outside tile borders onto the page background? Any jaggy/ring-y arrow circles, fuzzy badges, or text clipping in tiles?
G. AI CAPSULE: is the panel noticeably lit (emerald glow) vs the page background? Is the orb's gold rim sharp and is the orb centered/circular? Sparkles crisp or smudged? Divider line crisp?
H. KPI PODS: do the 3 pods each show their color (mint/rose/gold) clearly ON TOP of the dark background, with glow? Are the big numbers pixel-crisp and bright? Any pod that looks like a black hole?
I. COLOR POLICE: any region that is pure black (#000-ish, crushed), or dominated by indigo/blue/purple? Any crown badge anywhere? Any gray text that is below readable contrast?
J. ANY other defect: banding in gradients, noise, misaligned rows, inconsistent radii, broken icons.

Finish with: "TOP 3 WORST MICRO-DEFECTS:" ranked, each with location.`;

async function ask(zai: any, label: string, imagePath: string, prompt: string) {
  console.log(`\n${'='.repeat(80)}\n[${label}] sending image ${imagePath}\n${'='.repeat(80)}`);
  try {
    const response = await zai.chat.completions.createVision({
      model: 'glm-4.6v',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: b64(imagePath) } },
          ],
        },
      ],
      thinking: { type: 'disabled' },
    });
    const reply = response.choices?.[0]?.message?.content;
    console.log(`--- VLM REPLY [${label}] ---`);
    console.log(reply ?? JSON.stringify(response, null, 2));
    console.log(`--- END REPLY [${label}] ---`);
    return reply ?? '(no reply)';
  } catch (err: any) {
    const msg = `ERROR in ${label}: ${err?.message || err}`;
    console.error(msg);
    return msg;
  }
}

async function main() {
  const zai = await ZAI.create();
  const results: Record<string, string> = {};

  results.lightMain = await ask(zai, 'LIGHT-MAIN', LIGHT, LIGHT_MAIN_PROMPT);
  results.lightZoom = await ask(zai, 'LIGHT-ZOOM', LIGHT, LIGHT_ZOOM_PROMPT);
  results.darkMain = await ask(zai, 'DARK-MAIN', DARK, DARK_MAIN_PROMPT);
  results.darkZoom = await ask(zai, 'DARK-ZOOM', DARK, DARK_ZOOM_PROMPT);

  fs.writeFileSync(
    '/home/z/my-project/.tmp-judge/vlm-judge-results.json',
    JSON.stringify(results, null, 2),
  );
  console.log('\nAll 4 VLM calls complete. Saved to .tmp-judge/vlm-judge-results.json');
}

main().catch((e) => {
  console.error('FATAL:', e?.message || e);
  process.exit(1);
});
