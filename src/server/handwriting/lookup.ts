// 0.9.9.9.9.9 (round 5, the owner: "when you look up a word in dictionary, mostly it doesnt show the correct answer, also i can
// feel the server loading, and the loading takes long ... like a phones keyboard where you draw, it loads instantly and shows
// really accurate matches"): the dictionary's draw-to-search, on the device (a worker of its own: handworker.ts) instead of
// the server, and two opinions instead of one.
//
// The stroke matcher (recognizer.ts, KanjiCanvas) compares stroke with stroke, and only against kanji with nearly as many
// strokes: two strokes run together, or one split in two, and the right kanji wasn't even looked at. So first every kanji
// is ranked by its shape alone — which way the lines run where (a "directional element feature": in each square of an 8×8
// grid, how much ink goes across, down and along each diagonal, blurred a little), the way printed-character readers do it —
// which doesn't care how many strokes there were or in what order. The closest by shape, and the closest by stroke count,
// are then measured stroke by stroke, and the two measures are added (each scaled to the best of its own).
import { momentNormalize, Recognizer, type Pattern, type RefPattern } from './recognizer';

/** the grid's squares across, and the line directions (across, the falling diagonal, down, the rising one) */
const G = 8, D = 4;
export const FEATURE_LEN = G * G * D;

/** a drawing's (or a reference's) shape: unit length, so a dot product is how alike two are (1 = the same) */
export function dirFeatures(raw: Pattern): Float32Array {
  const p = momentNormalize(raw.filter((s) => s.length > 0));
  let f = new Float32Array(FEATURE_LEN);
  const clampCell = (c: number) => (c < 0 ? 0 : c > G - 1 ? G - 1 : c);
  const add = (x: number, y: number, o: number, w: number) => {
    if (w <= 0) return;
    const gx = (x / 256) * G - 0.5, gy = (y / 256) * G - 0.5;
    const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    f[(clampCell(iy) * G + clampCell(ix)) * D + o] += w * (1 - fx) * (1 - fy);
    f[(clampCell(iy) * G + clampCell(ix + 1)) * D + o] += w * fx * (1 - fy);
    f[(clampCell(iy + 1) * G + clampCell(ix)) * D + o] += w * (1 - fx) * fy;
    f[(clampCell(iy + 1) * G + clampCell(ix + 1)) * D + o] += w * fx * fy;
  };
  for (const s of p) {
    if (s.length === 1) { for (let o = 0; o < D; o++) add(s[0][0], s[0][1], o, 2); continue; } // (a dot)
    for (let i = 1; i < s.length; i++) {
      const [x0, y0] = s[i - 1], [x1, y1] = s[i];
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      // which way the line runs, either way along it (a stroke drawn backwards is the same line)
      let a = Math.atan2(dy, dx);
      if (a < 0) a += Math.PI;
      const t = (a / Math.PI) * D, o0 = Math.floor(t) % D, o1 = (o0 + 1) % D, fo = t - Math.floor(t);
      const steps = Math.max(1, Math.ceil(len / 4));
      for (let k = 0; k < steps; k++) {
        const u = (k + 0.5) / steps, x = x0 + dx * u, y = y0 + dy * u, w = len / steps;
        add(x, y, o0, w * (1 - fo)); add(x, y, o1, w * fo);
      }
    }
  }
  // blurred over the neighbouring squares (a line a little off still counts), evened out (square roots), unit length
  const out = new Float32Array(FEATURE_LEN);
  const K = [0.25, 0.5, 0.25];
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) for (let o = 0; o < D; o++) {
    let v = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const xx = x + i, yy = y + j;
      if (xx < 0 || yy < 0 || xx >= G || yy >= G) continue;
      v += K[i + 1] * K[j + 1] * f[(yy * G + xx) * D + o];
    }
    out[(y * G + x) * D + o] = Math.sqrt(v);
  }
  f = out;
  let norm = 0;
  for (let i = 0; i < f.length; i++) norm += f[i] * f[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < f.length; i++) f[i] /= norm;
  return f;
}

/** how the two are put together: how many of the closest by shape, and by strokes, are measured stroke by stroke, and each
 *  measure's part in the end (tuned on drawings made from the references - scripts/eval-lookup.ts) */
export interface LookupTuning { byShape: number; byStrokes: number; shape: number; stroke: number }
export const TUNING: LookupTuning = { byShape: 80, byStrokes: 0, shape: 16, stroke: 0.4 };

export class Lookup {
  readonly rec: Recognizer;
  private readonly feats: Float32Array;
  constructor(private readonly refs: RefPattern[], private readonly tune: LookupTuning = TUNING, rec?: Recognizer) {
    this.rec = rec ?? new Recognizer(refs);
    this.feats = new Float32Array(refs.length * FEATURE_LEN);
    refs.forEach((r, i) => this.feats.set(dirFeatures(r[2]), i * FEATURE_LEN));
  }

  /** each reference's likeness to the drawing by shape (0-1) */
  private shapes(v: Float32Array): Float32Array {
    const n = this.refs.length, sims = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let d = 0;
      const off = i * FEATURE_LEN;
      for (let k = 0; k < FEATURE_LEN; k++) d += this.feats[off + k] * v[k];
      sims[i] = d;
    }
    return sims;
  }

  /** the closest characters to a drawing (any coordinates), best first */
  find(raw: Pattern, top = 12): string[] {
    const strokes = raw.filter((s) => s.length > 0);
    if (!strokes.length) return [];
    const sims = this.shapes(dirFeatures(strokes));
    const order = Array.from(sims.keys()).sort((a, b) => sims[b] - sims[a]);
    const pick = new Set(order.slice(0, this.tune.byShape));
    if (this.tune.byStrokes) for (const c of this.rec.recognizeScored(strokes, this.tune.byStrokes)) pick.add(this.index(c.ch));
    const best = sims[order[0]] || 1;
    const scored = [...pick].filter((i) => i >= 0).map((i) => ({ i, shape: 1 - sims[i] / best, stroke: this.rec.distanceTo(strokes, this.refs[i][0]) }));
    const nearest = Math.min(...scored.map((s) => s.stroke)) || 1;
    // (the shape's gap from the best one, as a share; the stroke distance against the nearest one's, less one)
    const score = (s: { shape: number; stroke: number }) => s.shape * this.tune.shape + this.tune.stroke * (s.stroke / nearest - 1);
    return scored.sort((a, b) => score(a) - score(b)).slice(0, top).map((s) => this.refs[s.i][0]);
  }

  private byChar?: Map<string, number>;
  private index(ch: string) {
    this.byChar ??= new Map(this.refs.map((r, i) => [r[0], i]));
    return this.byChar.get(ch) ?? -1;
  }
}
