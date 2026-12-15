// 0.9.9.9.9.9 (round 12, the owner: "on the kanji lock screen background you can see the stain of a removed lantern … would be
// good if you could neatly clean that up"): the lock screen's sky lanterns rise out of the painting, and the place each left was
// filled on the phone with streaks from its two sides, its hanging tassel left behind. Here each place is painted in once, from
// the painting round it (patches of the valley, the mist and the rock that fit the hole's edge, coarse to fine), and saved next
// to the painting: res/drawable-nodpi/lock_clear_<time>.webp, the pieces in a row. LockScene.java reads them by the same rule.
//
//   npx tsx scripts/lock-lanterns.mts [--look folder]   (ffmpeg on the PATH; --look also writes the painting with them all gone)

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const RES = 'mobile/android/app/src/main/res/drawable-nodpi/';
const W = 941;
const look = process.argv.includes('--look') ? process.argv[process.argv.indexOf('--look') + 1] : '';

const ff = (args: string[], input?: Buffer) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw Error(String(r.stderr));
  return r.stdout;
};

/** the lanterns, as LockScene.java has them: their light's middle and size */
const java = readFileSync('mobile/android/app/src/main/java/com/kanjiwizards/app/LockScene.java', 'utf8');
const lanterns = (name: string) => [...java.match(new RegExp(`${name}_LANTERNS = \\{(.*)\\};`))![1].matchAll(/\{ (\d+), (\d+), (\d+) \}/g)].map((m) => m.slice(1).map(Number));

/** a lantern's piece: its box in the painting (LockScene.clearBox, the same numbers) */
const box = ([x, y, l]: number[], H: number) => {
  const hw = Math.floor(l * 2 + 14), x0 = Math.max(0, x - hw), y0 = Math.max(0, y - Math.floor(l * 2.6 + 14)), x1 = Math.min(W, x + hw), y1 = Math.min(H, y + Math.floor(l * 2.8 + 14));
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
};
/** how much of a lantern (its paper, its light round it, its tassel) is at a pixel: 1 in it, 0 off it */
const inLantern = ([x, y, l]: number[], px: number, py: number) => {
  const dx = (px - x) / (l * 1.3 + 6), dy = (py - (y - l * 0.3)) / (l * 1.25 + 7);
  if (dx * dx + dy * dy <= 1) return true;
  return Math.abs(px - x) <= 3 + l * 0.12 && py >= y && py <= y + l * 2.35 + 5; // (the tassel)
};

type Img = { w: number; h: number; c: Float32Array; hole: Uint8Array; bad: Uint8Array };
const R = 3; // (patches of 7 × 7)
const rand = (() => { let s = 12345; return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); })();

const half = (a: Img): Img => {
  const w = a.w >> 1, h = a.h >> 1, o: Img = { w, h, c: new Float32Array(w * h * 3), hole: new Uint8Array(w * h), bad: new Uint8Array(w * h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0; const s = [0, 0, 0];
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const i = (y * 2 + dy) * a.w + x * 2 + dx;
      if (a.hole[i]) o.hole[y * w + x] = 1;
      if (a.bad[i]) o.bad[y * w + x] = 1;
      if (!a.hole[i]) { n++; for (let k = 0; k < 3; k++) s[k] += a.c[i * 3 + k]; }
    }
    for (let k = 0; k < 3; k++) o.c[(y * w + x) * 3 + k] = n ? s[k] / n : 0;
  }
  return o;
};

/** the hole filled smoothly from its edge (the coarsest start) */
const melt = (a: Img) => {
  for (let i = 0; i < a.w * a.h; i++) if (a.hole[i]) for (let k = 0; k < 3; k++) a.c[i * 3 + k] = 90;
  for (let n = 0; n < 400; n++) for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = y * a.w + x; if (!a.hole[i]) continue;
    for (let k = 0; k < 3; k++) { let s = 0, m = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= a.w || Y >= a.h) continue; s += a.c[(Y * a.w + X) * 3 + k]; m++; } a.c[i * 3 + k] = s / m; }
  }
};

function fill(full: Img) {
  const pyr = [full]; while (Math.min(pyr[pyr.length - 1].w, pyr[pyr.length - 1].h) > 34) pyr.push(half(pyr[pyr.length - 1]));
  let prev: { w: number; h: number; nx: Int16Array; ny: Int16Array } | null = null;
  for (let L = pyr.length - 1; L >= 0; L--) {
    const a = pyr[L], { w, h, c, hole, bad } = a;
    // where a patch may be taken from: whole, with nothing of a lantern in it
    const ok = new Uint8Array(w * h); const src: number[] = [];
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
      let good = 1; for (let dy = -R; dy <= R && good; dy++) for (let dx = -R; dx <= R; dx++) { const j = (y + dy) * w + x + dx; if (hole[j] || bad[j]) { good = 0; break; } }
      if (good) { ok[y * w + x] = 1; src.push(y * w + x); }
    }
    const tgt: number[] = [];
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) { let t = 0; for (let dy = -R; dy <= R && !t; dy++) for (let dx = -R; dx <= R; dx++) if (hole[(y + dy) * w + x + dx]) { t = 1; break; } if (t) tgt.push(y * w + x); }
    const nx = new Int16Array(w * h).fill(-1), ny = new Int16Array(w * h).fill(-1), nd = new Float32Array(w * h).fill(1e12);
    const dist = (x: number, y: number, sx: number, sy: number, cap: number) => {
      let s = 0;
      for (let dy = -R; dy <= R; dy++) { for (let dx = -R; dx <= R; dx++) { const i = ((y + dy) * w + x + dx) * 3, j = ((sy + dy) * w + sx + dx) * 3, q = hole[i / 3] ? 1 : 2.2; const e0 = c[i] - c[j], e1 = c[i + 1] - c[j + 1], e2 = c[i + 2] - c[j + 2]; s += q * (e0 * e0 + e1 * e1 + e2 * e2); } if (s > cap) return s; }
      // (a little dearer from far away: the valley's light changes across the painting)
      return s * (1 + 0.0035 * (2 ** L) * Math.hypot(x - sx, y - sy));
    };
    if (!prev) melt(a);
    else {
      // (the coarser level's choice, twice as large: its patches give this level's first picture)
      for (const t of tgt) { const x = t % w, y = (t / w) | 0, p = Math.min(prev.h - 1, y >> 1) * prev.w + Math.min(prev.w - 1, x >> 1); if (prev.nx[p] < 0) continue; const sx = prev.nx[p] * 2 + (x & 1), sy = prev.ny[p] * 2 + (y & 1); if (sx >= 0 && sy >= 0 && sx < w && sy < h && ok[sy * w + sx]) { nx[t] = sx; ny[t] = sy; } }
      vote(0.0001);
    }
    function vote(sharp: number) {
      const acc = new Float64Array(w * h * 4);
      for (const t of tgt) {
        if (nx[t] < 0) continue;
        const x = t % w, y = (t / w) | 0, wt = sharp > 0.001 ? Math.exp(-Math.min(60, nd[t] * sharp / 147)) + 1e-9 : 1;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const i = (y + dy) * w + x + dx; if (!hole[i]) continue; const j = ((ny[t] + dy) * w + nx[t] + dx) * 3, g = wt * Math.exp(-(dx * dx + dy * dy) / (sharp > 0.02 ? 2 : 6)); acc[i * 4] += c[j] * g; acc[i * 4 + 1] += c[j + 1] * g; acc[i * 4 + 2] += c[j + 2] * g; acc[i * 4 + 3] += g; }
      }
      for (let i = 0; i < w * h; i++) if (hole[i] && acc[i * 4 + 3] > 0) for (let k = 0; k < 3; k++) c[i * 3 + k] = acc[i * 4 + k] / acc[i * 4 + 3];
    }
    const rounds = L === 0 ? 8 : 14;
    for (let n = 0; n < rounds; n++) {
      for (const t of tgt) { if (nx[t] < 0) { const s = src[(rand() * src.length) | 0]; nx[t] = s % w; ny[t] = (s / w) | 0; } nd[t] = dist(t % w, (t / w) | 0, nx[t], ny[t], 1e12); }
      for (let pass = 0; pass < 4; pass++) {
        const fwd = pass % 2 === 0, d = fwd ? -1 : 1;
        for (let q = 0; q < tgt.length; q++) {
          const t = tgt[fwd ? q : tgt.length - 1 - q], x = t % w, y = (t / w) | 0;
          const tryAt = (sx: number, sy: number) => { if (sx < R || sy < R || sx >= w - R || sy >= h - R || !ok[sy * w + sx]) return; const e = dist(x, y, sx, sy, nd[t]); if (e < nd[t]) { nd[t] = e; nx[t] = sx; ny[t] = sy; } };
          if (nx[t + d] >= 0) tryAt(nx[t + d] - d, ny[t + d]);
          if (nx[t + d * w] >= 0) tryAt(nx[t + d * w], ny[t + d * w] - d);
          for (let r = Math.max(w, h); r >= 1; r /= 2) tryAt(Math.round(nx[t] + (rand() * 2 - 1) * r), Math.round(ny[t] + (rand() * 2 - 1) * r));
        }
      }
      vote(L === 0 ? (n > 4 ? 0.06 : 0.015) : 0.01);
    }
    prev = { w, h, nx, ny };
  }
}

for (const time of ['night', 'sunset'] as const) {
  const art = ff(['-i', `${RES}lock_bg_${time}.webp`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const H = art.length / W / 3; if (H !== Math.floor(H)) throw Error(`the ${time} painting isn't ${W} wide`);
  const all = lanterns(time === 'night' ? 'NIGHT' : 'SUNSET'), clear = Buffer.from(art);
  for (const l of all) {
    // (worked on with room round it: where its patches come from)
    const b = box(l, H), m = 46 + l[2] * 3, X0 = Math.max(0, b.x0 - m), Y0 = Math.max(0, b.y0 - m), X1 = Math.min(W, b.x0 + b.w + m), Y1 = Math.min(H, b.y0 + b.h + m), w = X1 - X0, h = Y1 - Y0;
    const a: Img = { w, h, c: new Float32Array(w * h * 3), hole: new Uint8Array(w * h), bad: new Uint8Array(w * h) };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = ((Y0 + y) * W + X0 + x) * 3;
      for (let k = 0; k < 3; k++) a.c[i * 3 + k] = clear[j + k];
      a.hole[i] = inLantern(l, X0 + x, Y0 + y) ? 1 : 0;
      a.bad[i] = all.some((o) => o !== l && Math.hypot(o[0] - X0 - x, o[1] - Y0 - y) < o[2] * 2.2 + 8) ? 1 : 0;
    }
    fill(a);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (a.hole[i]) for (let k = 0; k < 3; k++) clear[((Y0 + y) * W + X0 + x) * 3 + k] = Math.max(0, Math.min(255, Math.round(a.c[i * 3 + k]))); }
  }
  if (look) ff(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', `${look}/clear-${time}.png`], clear);
  // the pieces, side by side, each solid where its lantern was and fading into the painting round it
  const bs = all.map((l) => box(l, H)), aw = bs.reduce((s, b) => s + b.w, 0), ah = Math.max(...bs.map((b) => b.h)), out = Buffer.alloc(aw * ah * 4);
  let at = 0;
  all.forEach((l, n) => {
    const b = bs[n];
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const px = b.x0 + x, py = b.y0 + y; let near = 99;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const d = Math.hypot(dx, dy); if (d < near && inLantern(l, px + dx, py + dy)) near = d; }
      const i = (y * aw + at + x) * 4, j = (py * W + px) * 3;
      for (let k = 0; k < 3; k++) out[i + k] = clear[j + k];
      out[i + 3] = Math.round(255 * Math.max(0, Math.min(1, 1 - (near - 1) / 4)));
    }
    at += b.w;
  });
  ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${aw}x${ah}`, '-i', '-', '-c:v', 'libwebp', '-quality', '92', '-compression_level', '6', `${RES}lock_clear_${time}.webp`], out);
  console.log(`${time}: ${all.length} places, ${aw} × ${ah}`);
}
