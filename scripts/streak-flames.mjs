// 0.9.9.9.9.8 (round 9, the owner: "the fire streaks have low fps animation"): the streak flames, made from the original
// animations (kanji-wizards-streak-flames-30-weeks.zip: apng/week-NN_colour-shape.png and extras/streak-lost/apng/lost-shape.png,
// 256 px, 24 frames at 20 fps — hitodama 16.7) with a blended frame between every two: twice the frames, the same loop
// (the last frame blends back into the first). public/flames/<name>.webp at 160 px for computers, public/flames/m/ at 112 px
// for phones — they had half the frames (8-10 fps) to be light; the encoder keeps only what changes between frames, so 48
// frames cost about what 24 did. The still pictures (public/flames/s/*.png) aren't touched.
// (round 10, the owner: "the streak flames background is black now": ffmpeg's framerate filter drops the alpha — every frame
// came out on black. The in-between frames are blended here instead, premultiplied, so an edge fades without a dark rim.)
//   node scripts/streak-flames.mjs <the unzipped kanji-wizards-streak-flames folder>
// Needs ffmpeg and ffprobe (FFMPEG=path, or on the PATH) with libwebp.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src) { console.error('usage: node scripts/streak-flames.mjs <kanji-wizards-streak-flames folder>'); process.exit(1); }
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const FFPROBE = FFMPEG.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
const OUT = 'public/flames';
const jobs = [];
for (const f of readdirSync(path.join(src, 'apng'))) { const m = /^(week-\d\d)_/.exec(f); if (m) jobs.push([path.join(src, 'apng', f), m[1]]); }
const lost = path.join(src, 'extras', 'streak-lost', 'apng');
// (0.9.9.9.9.9 round 3: only the grey classic one is shown — the other five shapes were made and never used)
for (const f of readdirSync(lost)) { const m = /^(lost-classic)\.png$/.exec(f); if (m) jobs.push([path.join(lost, f), m[1]]); }

const probe = (file) => execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim().split(',');
/** halfway between two RGBA frames, by premultiplied alpha (a transparent pixel's colour doesn't darken the edge) */
function mid(a, b) {
  const o = Buffer.alloc(a.length);
  for (let i = 0; i < a.length; i += 4) {
    const aa = a[i + 3], ba = b[i + 3], s = aa + ba;
    o[i + 3] = (s + 1) >> 1;
    if (s) for (let c = 0; c < 3; c++) o[i + c] = Math.round((a[i + c] * aa + b[i + c] * ba) / s);
  }
  return o;
}
for (const [file, name] of jobs) {
  const [w, h, rate] = probe(file), W = Number(w), H = Number(h);
  const [a, b = '1'] = rate.split('/'), twice = `${Number(a) * 2}/${b}`;
  const raw = execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 });
  const size = W * H * 4, n = raw.length / size, frames = [];
  for (let k = 0; k < n; k++) frames.push(raw.subarray(k * size, (k + 1) * size));
  const all = Buffer.concat(frames.flatMap((f, k) => [f, mid(f, frames[(k + 1) % n])]));
  for (const [dir, px, quality] of [[OUT, 160, 80], [`${OUT}/m`, 112, 78]]) {
    execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-framerate', twice, '-i', '-',
      '-vf', `scale=${px}:${px}:flags=lanczos`, '-c:v', 'libwebp_anim', '-quality', String(quality), '-compression_level', '6', '-loop', '0', `${dir}/${name}.webp`], { input: all, maxBuffer: 1 << 26 });
  }
}
console.log(`${jobs.length} flames, twice the frames, in ${OUT} and ${OUT}/m`);
