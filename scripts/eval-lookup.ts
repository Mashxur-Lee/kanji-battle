// 0.9.9.9.9.9 (round 5): how well the dictionary's draw-to-search reads drawings — every reference kanji drawn as a person
// might (off-centre, slanted, wobbly, a stroke backwards or out of order, strokes run together: as eval-handwriting-hard.ts
// draws them), read by the server's old stroke matcher, by the new lookup (handwriting/lookup.ts) and by its shape alone.
// Run: npx tsx scripts/eval-lookup.ts [drawings per setting]   (SEED=… for other drawings)
import { readFileSync } from 'node:fs';
import { Recognizer } from '../src/server/handwriting/recognizer';
import { Lookup, dirFeatures } from '../src/server/handwriting/lookup';
type P = Array<Array<[number, number]>>;
const refs = JSON.parse(readFileSync(new URL('../data/kanji-patterns.json', import.meta.url), 'utf8')) as Array<[string, number, P]>;
const byCh = new Map(refs.map((r) => [r[0], r[2]]));
let seed = Number(process.env.SEED ?? 4242);
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const between = (a: number, b: number) => a + rnd() * (b - a);
// (as scripts/eval-handwriting-hard.ts draws one character; `merge`: how likely strokes run together)
function draw(ch: string, merge: number): P {
  const ref = byCh.get(ch)!;
  const xs = ref.flat().map((p) => p[0]), ys = ref.flat().map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(1, Math.max(...xs) - x0), h = Math.max(1, Math.max(...ys) - y0);
  const size = between(0.55, 1.0) * 600;
  const sx = (size / Math.max(w, h)) * between(0.8, 1.2), sy = (size / Math.max(w, h)) * between(0.8, 1.2);
  const shear = between(-0.2, 0.2), rot = between(-0.12, 0.12);
  const ph = [between(0, 6), between(0, 6)], amp = between(4, 14);
  let strokes: P = ref.map((s) => {
    const dx = between(-15, 15), dy = between(-15, 15);
    const out = s.map(([x, y], k) => {
      let u = (x - x0 - w / 2) * sx, v = (y - y0 - h / 2) * sy;
      u += shear * v;
      const ru = u * Math.cos(rot) - v * Math.sin(rot), rv = u * Math.sin(rot) + v * Math.cos(rot);
      const t = k / Math.max(1, s.length - 1);
      return [Math.round(300 + ru + dx + amp * Math.sin(ph[0] + 5 * t)), Math.round(300 + rv + dy + amp * Math.sin(ph[1] + 4 * t))] as [number, number];
    });
    return rnd() < 0.08 ? out.reverse() : out;
  });
  if (strokes.length > 2 && rnd() < 0.25) { const k = Math.floor(rnd() * (strokes.length - 1)); [strokes[k], strokes[k + 1]] = [strokes[k + 1], strokes[k]]; }
  for (let m = 0; m < 2; m++) if (strokes.length > 3 && rnd() < merge) {
    const k = Math.floor(rnd() * (strokes.length - 1));
    strokes = [...strokes.slice(0, k), strokes[k].concat(strokes[k + 1]), ...strokes.slice(k + 2)];
  }
  return strokes;
}
const rec = Recognizer.fromFile();
const t0 = performance.now(); const look = new Lookup(refs as never); console.log(`index built in ${Math.round(performance.now() - t0)} ms`);
const n = Number(process.argv[2] ?? 300);
for (const merge of [0, 0.4, 0.8]) {
  const res = { old: [0, 0, 0], neu: [0, 0, 0], shape: [0, 0, 0] }; let tOld = 0, tNew = 0;
  for (let i = 0; i < n; i++) {
    const ch = refs[Math.floor(rnd() * refs.length)][0];
    const d = draw(ch, merge);
    let t = performance.now(); const a = rec.recognize(d, 10); tOld += performance.now() - t;
    t = performance.now(); const b = look.find(d, 10); tNew += performance.now() - t;
    const v = dirFeatures(d); const sims = refs.map((r, k) => k).map((k) => { const f = (look as never as { feats: Float32Array }).feats; let s = 0; for (let j = 0; j < 256; j++) s += f[k * 256 + j] * v[j]; return [k, s] as const; }).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([k]) => refs[k][0]);
    for (const [key, list] of [['old', a], ['neu', b], ['shape', sims]] as const) { const r = list.indexOf(ch); if (r === 0) res[key][0]++; if (r >= 0 && r < 5) res[key][1]++; if (r >= 0) res[key][2]++; }
  }
  const pct = (x: number) => `${Math.round((100 * x) / n)}%`.padStart(4);
  console.log(`strokes run together ${merge}: old ${res.old.map(pct).join(' ')} | new ${res.neu.map(pct).join(' ')} | shape only ${res.shape.map(pct).join(' ')}   (top-1 top-5 top-10)  ms/char old ${(tOld / n).toFixed(1)} new ${(tNew / n).toFixed(1)}`);
}
