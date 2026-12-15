// 0.9.9.9.9.9 (round 12, the owner: "the glows on stone and arena in the main menu on the 2d background are weird, the glow is
// just a line. And when you change the maps it feels like the glow remains"): the runes' and the floor circle's light was an oval
// line and four bars laid over every painting at about the same places, matching none of them. Here it is taken out of each
// painting: the glowing lines themselves (the runes' colour, narrow and bright) and their halo, as a picture that is clear
// everywhere else. backgrounds.ts lays it over its painting and lets it swell and fade.
//
//   npx tsx scripts/stage-glow.mts [--look folder]   (ffmpeg on the PATH) → public/bg/glow/<place>-<time>.webp

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const look = process.argv.includes('--look') ? process.argv[process.argv.indexOf('--look') + 1] : '';
const W = 1254, H = 705; // (three quarters of the painting: it is soft light)
const ff = (args: string[], input?: Buffer) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 }); if (r.status !== 0) throw Error(String(r.stderr)); return r.stdout; };
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** a box blur, three times over (close to a gaussian) */
function blur(src: Float32Array, r: number) {
  let a = src, b = new Float32Array(W * H);
  for (let n = 0; n < 3; n++) {
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * W + Math.max(0, Math.min(W - 1, x))]; for (let x = 0; x < W; x++) { b[y * W + x] = s / (2 * r + 1); s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; } }
    const c = new Float32Array(W * H);
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.max(0, Math.min(H - 1, y)) * W + x]; for (let y = 0; y < H; y++) { c[y * W + x] = s / (2 * r + 1); s += b[Math.min(H - 1, y + r + 1) * W + x] - b[Math.max(0, y - r) * W + x]; } }
    a = c;
  }
  return a;
}

// the places' stones and rune colours, as backgrounds.ts has them
const ts = readFileSync('src/client/backgrounds.ts', 'utf8');
const spots = [...ts.matchAll(/^  (\w+): \{ stones: (\[\[.*?\]\]), .*?rune: '(#\w+)', ringTop: ([\d.]+)/gm)].map((m) => ({ id: m[1], stones: JSON.parse(m[2]) as number[][], rune: m[3], ringTop: +m[4] }));
if (spots.length !== 5) throw Error('SPOTS not read');
// (two paintings apart from the rest: the swamp's green is browned by its sunset; the plains' circle is white at night. And the
// World Tree's stones are taller by day)
const KIND: Record<string, [number, number]> = { 'swamp-sunset': [0.35, 0.7] };
const WHITE_CIRCLE = new Set(['plains-night']), TALL = new Set(['worldtree-day']);
mkdirSync('public/bg/glow', { recursive: true });
for (const { id, stones, rune, ringTop } of spots) for (const time of ['day', 'sunset', 'night']) {
  const px = ff(['-i', `public/bg/${id}-${time}.webp`, '-vf', `scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const rgb = [1, 3, 5].map((i) => parseInt(rune.slice(i, i + 2), 16)), mean = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const dir = rgb.map((v) => v - mean), len = Math.hypot(...dir), d = dir.map((v) => v / len);
  // how much of the runes' own colour is in a pixel, and how much more than just round it (a line, not grass or a wall)
  const v = new Float32Array(W * H), lum = new Float32Array(W * H), [k0, k1] = KIND[`${id}-${time}`] ?? [0.72, 0.93];
  const pale = WHITE_CIRCLE.has(`${id}-${time}`), up = TALL.has(`${id}-${time}`) ? 4 : 0;
  for (let i = 0; i < W * H; i++) {
    const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2], m = (r + g + b) / 3, along = (r - m) * d[0] + (g - m) * d[1] + (b - m) * d[2];
    lum[i] = m;
    const off = Math.hypot(r - m, g - m, b - m); // (a colour of another kind, like the moss on the stones: its share along the runes' is small)
    const kind = off > 1 ? smooth(k0, k1, along / off) : 0;
    v[i] = Math.max(0, along) * kind * smooth(70, 150, Math.max(r, g, b));
  }
  const round = blur(v, 14), dull = pale ? blur(lum, 10) : lum, line = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x / W * 100, Y = y / H * 100, i = y * W + x;
    // (only where the runes and the circle are: the stones, the floor)
    let where = smooth(ringTop - 5.5, ringTop - 4, Y) ;
    for (const [sx, y0, y1] of stones) where = Math.max(where, (1 - smooth(2.2, 3, Math.abs(X - sx))) * smooth(y0 - 4.8 - up, y0 - 3.4 - up, Y) * (1 - smooth(y1 + 2, y1 + 5, Y)));
    line[i] = where * smooth(9, 34, v[i] - round[i] * 1.15);
    if (pale && Y > ringTop + 3) line[i] = Math.max(line[i], smooth(36, 80, lum[i] - dull[i]) * (px[i * 3 + 2] > px[i * 3] ? 1 : 0));
  }
  const near = blur(line, 3), wide = blur(line, 11);
  const out = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const core = line[i], a = Math.min(1, core * 0.75 + near[i] * 0.9 + wide[i] * 1.5);
    const c = pale && i / W / H * 100 > ringTop ? [205, 200, 255] : rgb;
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(c[k] + (255 - c[k]) * 0.55 * core);
    out[i * 4 + 3] = Math.round(a * 255);
  }
  ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-c:v', 'libwebp', '-quality', '70', '-compression_level', '6', `public/bg/glow/${id}-${time}.webp`], out);
  if (look) ff(['-i', `public/bg/${id}-${time}.webp`, '-i', `public/bg/glow/${id}-${time}.webp`, '-filter_complex', '[1]scale=1672:940[g];[0][g]overlay,crop=iw:ih*0.5:0:ih*0.5,scale=860:-1', '-frames:v', '1', `${look}/${id}-${time}-g.jpg`]);
  console.log(id, time);
}
