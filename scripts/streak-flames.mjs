// 0.9.9.9.9.8 (round 9, the owner: "the fire streaks have low fps animation"): the streak flames, made from the original
// animations (kanji-wizards-streak-flames-30-weeks.zip: apng/week-NN_colour-shape.png and extras/streak-lost/apng/lost-shape.png,
// 256 px, 24 frames at 20 fps — hitodama 16.7) with a blended frame between every two: twice the frames, the same loop
// (the last frame blends back into the first). public/flames/<name>.webp at 160 px for computers, public/flames/m/ at 112 px
// for phones — they had half the frames (8-10 fps) to be light; the encoder keeps only what changes between frames, so 48
// frames cost about what 24 did. The still pictures (public/flames/s/*.png) aren't touched.
//   node scripts/streak-flames.mjs <the unzipped kanji-wizards-streak-flames folder>
// Needs ffmpeg (FFMPEG=path, or on the PATH) with libwebp.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src) { console.error('usage: node scripts/streak-flames.mjs <kanji-wizards-streak-flames folder>'); process.exit(1); }
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const OUT = 'public/flames';
const jobs = [];
for (const f of readdirSync(path.join(src, 'apng'))) { const m = /^(week-\d\d)_/.exec(f); if (m) jobs.push([path.join(src, 'apng', f), m[1]]); }
const lost = path.join(src, 'extras', 'streak-lost', 'apng');
for (const f of readdirSync(lost)) { const m = /^(lost-\w+)\.png$/.exec(f); if (m) jobs.push([path.join(lost, f), m[1]]); }

const fpsOf = (file) => execFileSync(FFMPEG.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();
for (const [file, name] of jobs) {
  const [a, b = '1'] = fpsOf(file).split('/'), twice = `${Number(a) * 2}/${b}`;
  for (const [dir, size, quality] of [[OUT, 160, 80], [`${OUT}/m`, 112, 78]]) {
    // played twice over so the last frame has the first to blend into; the 48 frames from the second one on are one loop
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-stream_loop', '1', '-i', file,
      '-vf', `format=yuva444p,framerate=fps=${twice}:interp_start=1:interp_end=254:scene=100,trim=start_frame=1:end_frame=49,setpts=N/(${twice})/TB,scale=${size}:${size}:flags=lanczos,format=yuva420p`,
      '-c:v', 'libwebp_anim', '-quality', String(quality), '-compression_level', '6', '-loop', '0', `${dir}/${name}.webp`]);
  }
}
console.log(`${jobs.length} flames, twice the frames, in ${OUT} and ${OUT}/m`);
