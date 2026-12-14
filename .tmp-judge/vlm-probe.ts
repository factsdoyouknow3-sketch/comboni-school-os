/**
 * Probe: test different endpoints/models to find a working VLM path.
 * TEMP FILE — deleted after run.
 */
import ZAI from 'z-ai-web-dev-sdk';
import * as fs from 'fs';

const IMG = fs.readFileSync('/home/z/my-project/shots/round1-light.png').toString('base64');
const dataUrl = `data:image/png;base64,${IMG}`;

async function main() {
  const zai = await ZAI.create();
  const content = [
    { type: 'text', text: 'In ONE short sentence: what is the dominant color of the big top card?' },
    { type: 'image_url', image_url: { url: dataUrl } },
  ];

  // Probe 1: vision endpoint, glm-4.6v
  try {
    const r = await (zai.chat.completions as any).createVision({
      model: 'glm-4.6v',
      messages: [{ role: 'user', content }],
      thinking: { type: 'disabled' },
    });
    console.log('P1 vision+glm-4.6v OK:', r.choices?.[0]?.message?.content?.slice(0, 150));
  } catch (e: any) {
    console.log('P1 vision+glm-4.6v FAIL:', e?.message?.slice(0, 120));
  }

  // Probe 2: vision endpoint, glm-5.3-flash
  try {
    const r = await (zai.chat.completions as any).createVision({
      model: 'glm-5.3-flash',
      messages: [{ role: 'user', content }],
      thinking: { type: 'disabled' },
    });
    console.log('P2 vision+glm-5.3-flash OK:', r.choices?.[0]?.message?.content?.slice(0, 150));
  } catch (e: any) {
    console.log('P2 vision+glm-5.3-flash FAIL:', e?.message?.slice(0, 120));
  }

  // Probe 3: plain chat completions endpoint (no /vision) with image content
  try {
    const r = await (zai.chat.completions as any).create({
      model: 'glm-5.3-flash',
      messages: [{ role: 'user', content }] as any,
      thinking: { type: 'disabled' },
    });
    const c = r?.choices?.[0]?.message?.content;
    console.log('P3 chat+glm-5.3-flash OK:', typeof c === 'string' ? c.slice(0, 150) : JSON.stringify(c).slice(0, 150));
  } catch (e: any) {
    console.log('P3 chat+glm-5.3-flash FAIL:', e?.message?.slice(0, 120));
  }

  // Probe 4: plain chat endpoint, glm-4.6v model
  try {
    const r = await (zai.chat.completions as any).create({
      model: 'glm-4.6v',
      messages: [{ role: 'user', content }] as any,
      thinking: { type: 'disabled' },
    });
    const c = r?.choices?.[0]?.message?.content;
    console.log('P4 chat+glm-4.6v OK:', typeof c === 'string' ? c.slice(0, 150) : JSON.stringify(c).slice(0, 150));
  } catch (e: any) {
    console.log('P4 chat+glm-4.6v FAIL:', e?.message?.slice(0, 120));
  }
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
