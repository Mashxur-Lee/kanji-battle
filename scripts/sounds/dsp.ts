// 0.9.9.9.9.9 (round 15, the owner: "the all sounds of weapons, pulls, obtaining, wrong correct need rework, they should be a better
// quality"): the little mixing desk the game's sounds are made on (fx.ts has the recipes, make.mts runs them). Plain arrays of samples:
// load a recording, cut it, tune it, filter it, lay it over others, put it in a hall, bring it to one loudness.
import { spawnSync } from 'node:child_process';

export const SR = 44100;
export interface Clip { l: Float32Array; r: Float32Array }
export const len = (c: Clip) => c.l.length / SR;
export const clip = (sec: number): Clip => { const n = Math.max(1, Math.round(sec * SR)); return { l: new Float32Array(n), r: new Float32Array(n) }; };
const each = (c: Clip, f: (x: Float32Array, ch: number) => Float32Array): Clip => ({ l: f(c.l, 0), r: f(c.r, 1) });
export const peak = (c: Clip) => { let m = 0; for (const x of [c.l, c.r]) for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; } return m; };
const db = (x: number) => 10 ** (x / 20);

const files = new Map<string, Clip>();
/** a recording, its leading silence cut off, its peak at 1 */
export function load(path: string, from = 0, to = Infinity): Clip {
  let c = files.get(path);
  if (!c) {
    const p = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
    if (p.status !== 0 || !p.stdout.length) throw new Error(`${path}: ${p.stderr}`);
    const a = new Float32Array(p.stdout.buffer.slice(p.stdout.byteOffset, p.stdout.byteOffset + (p.stdout.length & ~7))), n = a.length / 2;
    c = { l: new Float32Array(n), r: new Float32Array(n) };
    for (let i = 0; i < n; i++) { c.l[i] = a[2 * i]; c.r[i] = a[2 * i + 1]; }
    files.set(path, c);
  }
  let out = from || to < Infinity ? slice(c, from, Math.min(to, len(c)), from ? 0.004 : 0, 0.01) : trim(c);
  const m = peak(out); out = gain(out, m ? 1 / m : 1);
  return out;
}
/** without the silence before the sound (1.5 ms of it kept) */
export function trim(c: Clip, at = -42): Clip {
  const t = peak(c) * db(at); let i = 0; while (i < c.l.length && Math.abs(c.l[i]) < t && Math.abs(c.r[i]) < t) i++;
  i = Math.max(0, i - Math.round(0.0015 * SR)); return each(c, (x) => x.slice(i));
}
export function slice(c: Clip, from: number, to: number, fadeIn = 0.002, fadeOut = 0.03): Clip {
  const a = Math.round(from * SR), b = Math.min(c.l.length, Math.round(to * SR)); return fade(each(c, (x) => x.slice(a, b)), fadeIn, fadeOut);
}
export const gain = (c: Clip, g: number) => each(c, (x) => x.map((v) => v * g));
export function fade(c: Clip, i: number, o: number): Clip {
  const a = Math.round(i * SR), b = Math.round(o * SR), n = c.l.length;
  return each(c, (x) => x.map((v, k) => v * (k < a ? Math.sin((k / a) * Math.PI / 2) : 1) * (n - k < b ? Math.sin(((n - k) / b) * Math.PI / 2) ** 2 : 1)));
}
/** [time, level] points, straight lines between them */
export function shape(c: Clip, pts: ReadonlyArray<readonly [number, number]>): Clip {
  const g = (t: number) => { let k = 0; while (k < pts.length - 1 && pts[k + 1][0] < t) k++; const a = pts[k], b = pts[k + 1]; return !b || t <= a[0] ? a[1] : t >= b[0] ? b[1] : a[1] + (b[1] - a[1]) * ((t - a[0]) / (b[0] - a[0])); };
  return each(c, (x) => x.map((v, i) => v * g(i / SR)));
}
/** dies away: after `hold` seconds, down by 60 dB in `t60` */
export const decay = (c: Clip, hold: number, t60: number) => each(c, (x) => x.map((v, i) => { const t = i / SR - hold; return t <= 0 ? v : v * 10 ** (-3 * t / t60); }));
export const back = (c: Clip) => each(c, (x) => x.slice().reverse());
export const pan = (c: Clip, p: number): Clip => { const a = (p + 1) * Math.PI / 4, gl = Math.cos(a) * Math.SQRT2, gr = Math.sin(a) * Math.SQRT2; return { l: c.l.map((v) => v * gl), r: c.r.map((v) => v * gr) }; };
export const width = (c: Clip, k: number): Clip => { const l = new Float32Array(c.l.length), r = new Float32Array(c.l.length); for (let i = 0; i < l.length; i++) { const m = (c.l[i] + c.r[i]) / 2, s = (c.l[i] - c.r[i]) / 2 * k; l[i] = m + s; r[i] = m - s; } return { l, r }; };
export const mono = (c: Clip) => width(c, 0);
/** faster and higher (rate > 1) or slower and lower, with a proper filter (16-point windowed sinc) */
export function speed(c: Clip, rate: number | ((t: number) => number)): Clip {
  const f = typeof rate === 'number' ? () => rate : rate, pos: number[] = []; let p = 0; const n = c.l.length;
  while (p < n - 1) { pos.push(p); p += f(pos.length / SR); }
  const H = 8;
  return each(c, (x) => { const o = new Float32Array(pos.length); for (let i = 0; i < pos.length; i++) { const at = pos[i], k = Math.floor(at), step = i + 1 < pos.length ? pos[i + 1] - at : 1, cut = Math.min(1, 1 / Math.max(step, 1e-6)); let s = 0, w = 0; for (let j = k - H + 1; j <= k + H; j++) { const d = at - j, q = d * cut, h = (d === 0 ? 1 : Math.sin(Math.PI * q) / (Math.PI * q)) * (0.5 + 0.5 * Math.cos(Math.PI * Math.max(-1, Math.min(1, d / H)))); w += h; if (j >= 0 && j < n) s += x[j] * h; } o[i] = s / (w || 1); } return o; });
}
type Kind = 'lp' | 'hp' | 'bp' | 'peak' | 'low' | 'high';
/** the usual filters (RBJ); f can move over time */
export function filter(c: Clip, kind: Kind, f: number | ((t: number) => number), q = 0.707, g = 0): Clip {
  const fn = typeof f === 'number' ? null : f, A = 10 ** (g / 40);
  const co = (fr: number) => {
    const w = 2 * Math.PI * Math.min(fr, SR * 0.46) / SR, cs = Math.cos(w), al = Math.sin(w) / (2 * q), sq = 2 * Math.sqrt(A) * al; let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    if (kind === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (kind === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (kind === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else if (kind === 'peak') { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
    else if (kind === 'low') { b0 = A * ((A + 1) - (A - 1) * cs + sq); b1 = 2 * A * ((A - 1) - (A + 1) * cs); b2 = A * ((A + 1) - (A - 1) * cs - sq); a0 = (A + 1) + (A - 1) * cs + sq; a1 = -2 * ((A - 1) + (A + 1) * cs); a2 = (A + 1) + (A - 1) * cs - sq; }
    else { b0 = A * ((A + 1) + (A - 1) * cs + sq); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - sq); a0 = (A + 1) - (A - 1) * cs + sq; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - sq; }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  };
  return each(c, (x) => { const o = new Float32Array(x.length); let [b0, b1, b2, a1, a2] = co(fn ? fn(0) : f as number), x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { if (fn && i % 32 === 0) [b0, b1, b2, a1, a2] = co(fn(i / SR)); const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; o[i] = y; } return o; });
}
/** warm overload: rounder peaks, more overtones */
export const drive = (c: Clip, k: number) => { const n = Math.tanh(k); return each(c, (x) => x.map((v) => Math.tanh(v * k) / n)); };

// ── made, not recorded: the deepest floor (no microphone has it) and air ──
let seed = 7; export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
export const reseed = (n: number) => { seed = n; };
/** a falling sine: what a big hit does to your chest */
export function sub(from: number, to: number, sec: number, fall = 0.09, t60 = sec): Clip { const c = clip(sec); let ph = 0; for (let i = 0; i < c.l.length; i++) { const t = i / SR; ph += 2 * Math.PI * (to + (from - to) * Math.exp(-t / fall)) / SR; c.l[i] = c.r[i] = Math.sin(ph) * Math.min(1, t / 0.003) * 10 ** (-3 * t / t60) * Math.min(1, (sec - t) / 0.03); } return c; }
export function air(sec: number): Clip { const c = clip(sec); for (let i = 0; i < c.l.length; i++) { c.l[i] = rnd() * 2 - 1; c.r[i] = rnd() * 2 - 1; } return c; }

// ── the hall ──
function fft(re: Float64Array, im: Float64Array, inv: boolean) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let L = 2; L <= n; L <<= 1) { const a = 2 * Math.PI / L * (inv ? 1 : -1), wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += L) { let cr = 1, ci = 0; for (let k = 0; k < L / 2; k++) { const p = i + k, q = p + L / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export function convolve(a: Float32Array, b: Float32Array): Float32Array {
  let n = 1; while (n < a.length + b.length) n <<= 1; const ar = new Float64Array(n), ai = new Float64Array(n); ar.set(a); ai.set(b); fft(ar, ai, false);
  // (two real signals in one transform)
  const r = new Float64Array(n), m = new Float64Array(n);
  for (let k = 0; k < n; k++) { const j = (n - k) & (n - 1), xr = (ar[k] + ar[j]) / 2, xi = (ai[k] - ai[j]) / 2, yr = (ai[k] + ai[j]) / 2, yi = (ar[j] - ar[k]) / 2; r[k] = xr * yr - xi * yi; m[k] = xr * yi + xi * yr; }
  fft(r, m, true); return Float32Array.from(r.subarray(0, a.length + b.length));
}
export interface Hall { t60: number; pre?: number; dark?: number; low?: number }
const halls = new Map<string, Clip>();
/** a hall: a few clear first reflections, then a smooth tail whose top dies first */
export function hall(h: Hall): Clip {
  const key = JSON.stringify(h); let ir = halls.get(key); if (ir) return ir;
  const { t60, pre = 0.018, dark = 5200, low = 170 } = h, n = Math.round((pre + t60 * 1.05) * SR), keep = seed; seed = 4242; ir = { l: new Float32Array(n), r: new Float32Array(n) };
  for (const x of [ir.l, ir.r]) {
    const at0 = Math.round(pre * SR); let y = 0, y2 = 0;
    for (let i = at0; i < n; i++) { const t = (i - at0) / SR, u = Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()), k = 1 - Math.exp(-2 * Math.PI * (600 + dark * Math.exp(-t * 3.2 / t60)) / SR); y += k * (u - y); y2 += k * (y - y2); x[i] = (0.35 * y + 0.65 * y2) * 10 ** (-3 * t / t60) * (1 - Math.exp(-t / 0.012)); }
    for (let k = 0; k < 11; k++) { const t = pre * 0.5 + 0.006 + rnd() * 0.075; x[Math.round(t * SR)] += (rnd() < 0.5 ? -1 : 1) * 0.34 * (1 - t * 6.5) * (0.5 + rnd()); }
  }
  ir = filter(ir, 'hp', low, 0.6); let e = 0; for (let i = 0; i < n; i++) e += ir.l[i] ** 2 + ir.r[i] ** 2; ir = gain(ir, 1 / Math.sqrt(e / 2)); seed = keep; halls.set(key, ir); return ir;
}

/** where the layers go: each at its time, its level (dB), its place left to right, and how much of it into the hall */
export class Mix {
  dry: Clip; wet: Clip;
  constructor(public sec: number, public room: Hall = { t60: 1.6 }) { this.dry = clip(sec); this.wet = clip(sec); }
  add(c: Clip, at: number, level = 0, o: { pan?: number; wet?: number } = {}) {
    const p = o.pan ? pan(c, o.pan) : c, g = db(level), w = o.wet ?? 0.25, s = Math.round(at * SR), N = this.dry.l.length, n = c.l.length, e = Math.min(n >> 2, Math.round(0.02 * SR)); // (its last moment fades: a layer that stops dead clicks)
    for (const [src, a, b] of [[p.l, this.dry.l, this.wet.l], [p.r, this.dry.r, this.wet.r]] as const) for (let i = Math.max(0, -s); i < src.length && i + s < N; i++) { const v = src[i] * g * Math.min(1, (n - i) / e); a[i + s] += v; b[i + s] += v * w; }
    return this;
  }
  out(): Clip { const ir = hall(this.room), L = convolve(this.wet.l, ir.l), R = convolve(this.wet.r, ir.r), n = this.dry.l.length; return { l: this.dry.l.map((v, i) => v + L[i]), r: this.dry.r.map((v, i) => v + R[i]) }; }
}

// ── the finish: one loudness, no clipping, a quiet end ──
/** the loudest 0.4 s as heard (K-weighted, dB) */
export function loudness(c: Clip): number {
  const k = filter(filter(c, 'high', 1500, 0.707, 4), 'hp', 38, 0.5), W = Math.round(0.4 * SR), H = Math.round(0.05 * SR), n = k.l.length; let best = 0, e = 0; const s = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) s[i + 1] = s[i] + k.l[i] ** 2 + k.r[i] ** 2;
  for (let i = 0; i < n; i += H) { e = (s[Math.min(n, i + W)] - s[i]) / W; if (e > best) best = e; } return -0.691 + 10 * Math.log10(best + 1e-12);
}
/** peaks held under `top` (a look ahead of 4 ms, let go over 90 ms) */
export function limit(c: Clip, top = -1.2): Clip {
  const T = db(top), n = c.l.length, look = Math.round(0.004 * SR), need = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(c.l[i]), Math.abs(c.r[i])); need[i] = a > T ? T / a : 1; }
  const g = new Float32Array(n); let cur = 1; const rel = 1 - Math.exp(-1 / (0.09 * SR)), q: number[] = [];
  for (let i = 0; i < n; i++) { const j = Math.min(n - 1, i + look); while (q.length && need[q[q.length - 1]] >= need[j]) q.pop(); q.push(j); while (q[0] < i) q.shift(); const m = need[q[0]]; cur = m < cur ? cur + (m - cur) * 0.06 : cur + (m - cur) * rel; g[i] = Math.min(cur, need[i]); }
  return { l: c.l.map((v, i) => v * g[i]), r: c.r.map((v, i) => v * g[i]) };
}
export function finish(c: Clip, lufs: number, tail = 0.35): Clip {
  let x = filter(c, 'hp', 28, 0.7); x = gain(x, db(lufs - loudness(x))); x = limit(x); // (loud enough, then the peaks)
  const T = peak(x) * 0.0012; let e = x.l.length; while (e > SR * 0.1 && Math.abs(x.l[e - 1]) < T && Math.abs(x.r[e - 1]) < T) e--; x = slice(x, 0, e / SR, 0, Math.min(tail, e / SR / 2)); return x;
}
/** the pitch of a bell or string: its strongest partial near `hz` in any octave below 3 up (cents off, and which octave) */
export function pitchNear(c: Clip, hz: number): number {
  const n = 1 << 16, re = new Float64Array(n), im = new Float64Array(n), o = Math.round(0.06 * SR); for (let i = 0; i < n && i + o < c.l.length; i++) re[i] = (c.l[i + o] + c.r[i + o]) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / Math.min(n, c.l.length - o))); fft(re, im, false);
  const mag = (k: number) => Math.hypot(re[k], im[k]); let best = 0, at = hz; for (let k = Math.floor(hz * 0.944 * n / SR); k <= Math.ceil(hz * 1.06 * n / SR); k++) { const m = mag(k); if (m > best) { best = m; const a = mag(k - 1), b = mag(k + 1), d = 0.5 * (a - b) / (a - 2 * m + b); at = (k + (Number.isFinite(d) ? d : 0)) * SR / n; } } return at;
}
export function spectrumPeaks(c: Clip, count = 4): Array<[number, number]> {
  const n = 1 << 16, re = new Float64Array(n), im = new Float64Array(n), o = Math.round(0.05 * SR); for (let i = 0; i < n && i + o < c.l.length; i++) re[i] = (c.l[i + o] + c.r[i + o]) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / Math.min(n, c.l.length - o))); fft(re, im, false);
  const m = Array.from({ length: n / 2 }, (_, k) => Math.hypot(re[k], im[k])), out: Array<[number, number]> = []; const max = Math.max(...m.slice(20));
  const idx = m.map((_, k) => k).filter((k) => k > 20 && m[k] > m[k - 1] && m[k] >= m[k + 1]).sort((a, b) => m[b] - m[a]); for (const k of idx) { const f = k * SR / n; if (out.some(([x]) => Math.abs(x / f - 1) < 0.03)) continue; out.push([f, 20 * Math.log10(m[k] / max)]); if (out.length >= count) break; } return out;
}
