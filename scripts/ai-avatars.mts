// 0.9.9.9.9.8 (round 9): the AI players' profile pictures — each one's character and staff (the game's own 2D art, aiLook) on a
// background of its own, head and shoulders — into data/ai-avatars/<key>.webp. The server gives each AI player its picture
// once (AiPlayers.ensure). Needs Chrome (playwright-core) and ffmpeg (FFMPEG=path, or on the PATH) for the WebP.
//   npx tsx scripts/ai-avatars.mts
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { AI_PERSONAS, aiLook } from '../src/shared/aiplayers';
import { avatarSvg } from '../src/client/wizard';

const OUT = 'data/ai-avatars';
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const BG = [['#3b2f8f', '#120c34'], ['#1f6f6a', '#0a2422'], ['#8f2f4b', '#2a0a16'], ['#2f5d8f', '#0a1a34'], ['#7a5a1f', '#2a1c06'],
  ['#4b2f8f', '#160c34'], ['#2f8f5a', '#0a2a18'], ['#8f4b2f', '#2a140a'], ['#5a2f8f', '#1a0a34'], ['#2f7a8f', '#0a2430']];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
for (const [i, p] of AI_PERSONAS.entries()) {
  const look = aiLook(i), [c1, c2] = BG[i % BG.length];
  await page.setContent(`<body style="margin:0"><div id="pic" style="width:256px;height:256px;overflow:hidden;position:relative;background:radial-gradient(circle at 50% 38%, ${c1}, ${c2} 72%)">
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 30%, rgba(255,255,255,.18), transparent 46%)"></div>
    <div id="fig" style="position:absolute;left:50%;top:0;width:256px;height:256px;transform:translate(-50%, 2%) scale(1.9);transform-origin:50% 0">${avatarSvg(look.character as never, 'me', look.staff)}</div></div></body>`);
  await page.evaluate(() => { const s = document.querySelector('#fig svg'); if (s) { s.setAttribute('width', '256'); s.setAttribute('height', '256'); } });
  const png = `${OUT}/${p.key}.png`;
  await page.locator('#pic').screenshot({ path: png });
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '86', `${OUT}/${p.key}.webp`]);
  rmSync(png);
}
await browser.close();
console.log(`${AI_PERSONAS.length} pictures in ${OUT}`);
