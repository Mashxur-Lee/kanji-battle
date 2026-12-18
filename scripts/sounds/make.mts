// 0.9.9.9.9.9 (round 15): `npx tsx scripts/sounds/make.mts [name …]` makes the game's sounds (public/sounds/fx/*.mp3) from the recordings
// and prints how loud and how long each came out. The recordings are outside the repo (KW_SOUND_ASSETS: vcsl/, vsco/ and oga/<pack>/, see
// CREDITS.md); it needs ffmpeg. `--page <file.html>` also writes one page with a play button for each, to listen to them.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { clip, finish, gain, len, limit, load, loudness, peak, reseed, shape, slice, SR, type Clip } from './dsp';
import { FX } from './fx';
import './casts';
import './chest';

const args = process.argv.slice(2), p = args.indexOf('--page'), page = p >= 0 ? args.splice(p, 2)[1] : '', OUT = 'public/sounds/fx';
mkdirSync(OUT, { recursive: true });
const raw = (c: Clip) => { const b = new Float32Array(c.l.length * 2); for (let i = 0; i < c.l.length; i++) { b[2 * i] = c.l[i]; b[2 * i + 1] = c.r[i]; } return Buffer.from(b.buffer); };
const mp3 = (c: Clip, file: string) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '4', '-map_metadata', '-1', '-id3v2_version', '0', file], { input: raw(c), maxBuffer: 1 << 28 }); if (r.status) throw new Error(`${file}: ${r.stderr}`); };
/** whole scenes, as the game plays them one sound after another (the chest's times: chest3d.ts's cues): [seconds, sound, level] */
const SCENES: Record<string, Array<[number, string, number?]>> = {
  'One chest, blue': [[0, 'chest-key'], [1.4, 'chest-lock'], [1.62, 'chest-turn'], [2.77, 'chest-rise', 1.03], [2.77, 'chest-open-blue'], [4.9, 'get-2']],
  'One chest, purple': [[0, 'chest-key'], [1.4, 'chest-lock'], [1.62, 'chest-turn'], [3.49, 'chest-rise', 1.75], [2.57, 'chest-flip-purple'], [3.49, 'chest-open-purple'], [5.6, 'get-4']],
  'One chest, gold': [[0, 'chest-key'], [1.4, 'chest-lock'], [1.62, 'chest-turn'], [4.21, 'chest-rise', 2.47], [2.57, 'chest-flip-purple'], [3.37, 'chest-flip-gold'], [4.21, 'chest-open-gold'], [6.7, 'get-5']],
  'Ten chests, gold': [[0, 'chest-keys'], [1.26, 'chest-merge'], [2.23, 'chest-lock'], [2.45, 'chest-turn'], [7, 'chest-rise', 4.43], [3.35, 'chest-strike-blue'], [4.3, 'chest-strike-purple'], [5.7, 'chest-strike-gold'], [7, 'chest-open-gold'], [9.5, 'get-5']],
  'Five right answers in a row': [[0, 'correct-1'], [1.4, 'correct-2'], [2.8, 'correct-3'], [4.2, 'correct-4'], [5.6, 'correct-5']],
  ...Object.fromEntries(([['Leaf staff', 'verdant'], ['Fire staff', 'ember'], ['Water staff', 'tide'], ['Thunder staff', 'storm'], ['Void staff', 'void'], ['Sword', 'sword'], ['First book', 'primer'], ['Second book', 'codex'], ['Earth book', 'earthtome'], ['Stone book', 'stonetome'], ['White book', 'heaventome']] as const).map(([n, f]) => [`${n}, a combo of five`, [1, 2, 3, 4, 5].flatMap((k) => [[(k - 1) * 2, `${f}-${1 + (k % 3)}`, 0.92 + k * 0.06], [(k - 1) * 2, `ring-${k}`]] as Array<[number, string, number?]>)])),
};
/** (chest-rise: the number is how long before the lid it starts; it ends there) */
function scene(list: Array<[number, string, number?]>): Clip {
  const parts = list.map(([t, n, g]) => { const c = load(`${OUT}/${n}.mp3`); if (n !== 'chest-rise') return [t, gain(c, g ?? 1)] as const; const d = g!, x = slice(c, 6 - d, 6); return [t - d, shape(x, Array.from({ length: 20 }, (_, i) => [i / 19 * d * 0.8, 0.03 ** (1 - i / 19)] as const))] as const; });
  const out = clip(Math.max(...parts.map(([t, c]) => t + len(c)))); for (const [t, c] of parts) { const s = Math.round(t * SR); for (let i = 0; i < c.l.length; i++) { out.l[i + s] += c.l[i]; out.r[i + s] += c.r[i]; } } return limit(gain(out, 0.85));
}
let total = 0;
if (!args.includes('none')) for (const name of Object.keys(FX).filter((n) => !args.length || args.some((a) => n.startsWith(a)))) {
  reseed(7); const t0 = Date.now(), fx = FX[name](), c = finish(fx.c, fx.lufs, fx.tail);
  mp3(c, `${OUT}/${name}.mp3`);
  const kb = statSync(`${OUT}/${name}.mp3`).size / 1024; total += kb;
  console.log(name.padEnd(20), `${len(c).toFixed(2)} s`, `${loudness(c).toFixed(1)} (wanted ${fx.lufs.toFixed(1)})`, `peak ${peak(c).toFixed(2)}`, `${kb.toFixed(0)} KB`, `${Date.now() - t0} ms`);
}
console.log(`${total.toFixed(0)} KB`);
if (page) {
  const all = readdirSync(OUT).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)), seen = new Set<string>();
  const groups: Array<[string, RegExp]> = [['Convene', /^chest/], ['Right and wrong answers', /^(correct|wrong)/], ['Getting and buying things', /^(get|gift|coins|buy|equip|heal|mana)/], ['The note over a weapon (combo 1 to 5)', /^ring/], ['Staffs', /^(verdant|ember|tide|storm|void)/], ['Swords', /^sword/], ['Spell books', /^(primer|codex|earthtome|stonetome|heaventome)/], ['Battle', /^(hurt|impact|quake|finisher|finalblow|ultimate|fire|claw|don)/], ['The end of a battle, and the rest', /./]];
  const tmp = `${page}.mp3`, scenes = Object.entries(SCENES).map(([n, list]) => { mp3(scene(list), tmp); return [n, readFileSync(tmp).toString('base64')] as const; }); rmSync(tmp);
  const html = `<h2>Whole scenes, as you hear them in the game</h2><div>${scenes.map(([n]) => `<button data-n="${n}">${n}</button>`).join('')}</div>` + groups.map(([title, re]) => { const g = all.filter((n) => re.test(n) && !seen.has(n)); g.forEach((n) => seen.add(n)); return `<h2>${title}</h2><div>${g.map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div>`; }).join('\n');
  const data = JSON.stringify(Object.fromEntries([...scenes, ...all.map((n) => [n, readFileSync(`${OUT}/${n}.mp3`).toString('base64')] as const)]));
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><title>Kanji Wizards: sounds</title>
<style>body{background:#0d0a12;color:#f4ead8;font:16px/1.5 system-ui;max-width:900px;margin:40px auto;padding:0 20px}h2{margin:28px 0 8px;font-size:18px}button{font:inherit;margin:0 8px 8px 0;padding:10px 16px;border:0;border-radius:8px;background:#2a2234;color:inherit;cursor:pointer}button:hover{background:#3a3048}button.on{background:#e0a948;color:#1a130a}</style>
<h1>Kanji Wizards: sounds</h1><p>Press a name to hear it. Tell me the names you want changed.</p>
${html}
<script>const S=${data};let a;document.onclick=e=>{const b=e.target.closest('[data-n]');if(!b)return;a&&a.pause();document.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));a=new Audio('data:audio/mpeg;base64,'+S[b.dataset.n]);b.classList.add('on');a.onended=()=>b.classList.remove('on');a.play()}</script>`);
  console.log(page);
}
