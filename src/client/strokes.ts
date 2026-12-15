// Stroke-order animation: each stroke of a kanji drawn in order, numbered, over a faint copy of the
// whole character. The stroke data are the handwriting recogniser's reference strokes (in stroke order),
// fetched from /api/strokes and cached.

import { api } from './api';
import { tr } from './i18n';
import { fittedPoints } from '../shared/lockword';

type Strokes = number[][][];
const cache = new Map<string, Strokes | null>();

// 0.9.9.9.9.9 (round 12, the owner: "the copy katakana text is in the pc font tho"): strokes that could not be fetched (a moment
// offline) were remembered as "this character has none", and the lock screen kept the word in the phone's own font. Only the
// server's answer is remembered now; strokesOfAll says when it could not ask.
async function load(chars: string[]): Promise<boolean> {
  const missing = [...new Set(chars)].filter((c) => !cache.has(c));
  if (!missing.length) return true;
  try {
    const { strokes } = await api.strokes(missing.join(''));
    for (const c of missing) cache.set(c, strokes[c] ?? null);
    return true;
  } catch { return false; }
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

/** Smooth path through the points (quadratic curves between midpoints). */
function pathOf(pts: number[][]): string {
  if (pts.length < 3) return `M${pts.map((p) => p.join(' ')).join(' L')}`;
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q${pts[i][0]} ${pts[i][1]} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

/** One character's diagram (SVG 100×100), or a plain glyph when there's no stroke data. */
function diagram(ch: string, strokes: Strokes | null, stepMs: number, delay: number): Element {
  if (!strokes || !strokes.length) {
    const s = el('svg', { viewBox: '0 0 100 100', class: 'so-svg' });
    s.append(gridLines());
    const t = el('text', { x: 50, y: 52, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'so-glyph' });
    t.textContent = ch;
    s.append(t);
    return s;
  }
  // fit every stroke into the box, keeping the proportions
  const all = strokes.flat();
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = 76 / Math.max(x1 - x0, y1 - y0, 1);
  const ox = 50 - ((x0 + x1) / 2) * scale, oy = 50 - ((y0 + y1) / 2) * scale;
  const fit = (s: number[][]) => s.map(([x, y]) => [+(x * scale + ox).toFixed(1), +(y * scale + oy).toFixed(1)]);
  const svg = el('svg', { viewBox: '0 0 100 100', class: 'so-svg' });
  svg.append(gridLines());
  const ghost = el('g', { class: 'so-ghost' });
  const ink = el('g', { class: 'so-ink' });
  const nums = el('g', { class: 'so-nums' });
  strokes.forEach((raw, i) => {
    const pts = fit(raw);
    const d = pathOf(pts);
    ghost.append(el('path', { d }));
    const p = el('path', { d, pathLength: 1, style: `animation-delay:${delay + i * stepMs}ms;animation-duration:${stepMs * 0.85}ms` });
    ink.append(p);
    const n = el('text', { x: pts[0][0] - 4, y: pts[0][1] - 3, style: `animation-delay:${delay + i * stepMs}ms` });
    n.textContent = String(i + 1);
    nums.append(n);
  });
  svg.append(ghost, ink, nums);
  return svg;
}

function gridLines() {
  const g = el('g', { class: 'so-grid' });
  g.append(el('line', { x1: 50, y1: 4, x2: 50, y2: 96 }), el('line', { x1: 4, y1: 50, x2: 96, y2: 50 }), el('rect', { x: 2, y: 2, width: 96, height: 96, rx: 6 }));
  return g;
}

/**
 * Show the stroke order of a word in `box` (kana are shown as they are). Returns once drawn; the
 * animation plays by itself, and the Replay button restarts it.
 */
export async function showStrokeOrder(box: HTMLElement, word: string, o: { stepMs?: number; caption?: string; kana?: boolean } = {}) {
  const chars = [...word];
  // (0.9.9.9.9.9 round 9: `kana` - its kana drawn too, in the kana's own window; the recogniser has their strokes)
  const drawn = (c: string) => (o.kana ? /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々]/u : /[\p{Script=Han}々]/u).test(c);
  const stepMs = o.stepMs ?? 520;
  box.classList.add('stroke-order');
  box.replaceChildren(Object.assign(document.createElement('div'), { className: 'so-loading', textContent: '…' }));
  await load(chars.filter(drawn));
  const build = () => {
    const row = document.createElement('div');
    row.className = 'so-row';
    let delay = 0;
    for (const ch of chars) {
      const strokes = drawn(ch) ? cache.get(ch) ?? null : null;
      const cell = document.createElement('div');
      cell.className = 'so-cell';
      cell.append(diagram(ch, strokes, stepMs, delay));
      row.append(cell);
      delay += (strokes?.length ?? 0) * stepMs + (strokes ? 250 : 0);
    }
    return row;
  };
  let row = build();
  const foot = document.createElement('div');
  foot.className = 'so-foot';
  if (o.caption) foot.append(Object.assign(document.createElement('span'), { textContent: tr(o.caption) }));
  const replay = Object.assign(document.createElement('button'), { className: 'pill so-replay', type: 'button', textContent: `↻ ${tr('Replay')}` }); // (round 9: in Russian too)
  replay.onclick = () => {
    // a fresh copy of the diagrams starts the animation over (0.9.9.3.3: restarting the CSS animations in place
    // didn't work — SVG elements have no offsetWidth to force the reflow)
    const fresh = build();
    row.replaceWith(fresh);
    row = fresh;
  };
  foot.append(replay);
  box.replaceChildren(row, foot);
}

/**
 * 0.9.9.9.9.8 (round 18): a kanji's strokes as paths in a 100×100 box, in stroke order — fitted as the stroke-order
 * diagram fits them (`fill` of the box, the proportions kept), for the main menu's kanji of the day
 */
export function fittedPaths(strokes: Strokes, fill = 76): string[] {
  return fittedPoints(strokes, fill).map(pathOf);
}
// (0.9.9.9.9.8 round 19) the strokes' points fitted into a 100 box — what the phone's kanji wallpaper draws through, as
// pathOf does (0.9.9.9.9.9 round 6: in src/shared/lockword.ts, with the lock screen's other drawing maths)
export { fittedPoints };
/** (round 19) the strokes of many characters (asked for eight at a time — the server's most per request) */
export async function strokesOfAll(chars: string[]): Promise<Map<string, Strokes | null>> {
  const want = [...new Set(chars)];
  // (round 12: asked a second time, then an error - the phone keeps the words it has rather than get them in a plain font)
  for (let i = 0; i < want.length; i += 8) {
    const some = want.slice(i, i + 8);
    if (await load(some)) continue;
    await new Promise((r) => setTimeout(r, 1500));
    if (!(await load(some))) throw new Error(tr('You\'re offline'));
  }
  return new Map(want.map((c) => [c, cache.get(c) ?? null]));
}

/** The reference strokes of one character (null when there are none). */
export async function strokesOf(ch: string): Promise<Strokes | null> {
  await load([ch]);
  return cache.get(ch) ?? null;
}

/**
 * The kanji as a picture of its parts (0.9.9.4.4): every stroke drawn in the colour of the part it belongs to
 * (`part[i]` = index of stroke i's part, -1 = none), so 休 shows its person and its tree side by side.
 */
export function partsPicture(strokes: Strokes, part: number[], colours: string[]): SVGSVGElement {
  const all = strokes.flat();
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = 80 / Math.max(x1 - x0, y1 - y0, 1);
  const ox = 50 - ((x0 + x1) / 2) * scale, oy = 50 - ((y0 + y1) / 2) * scale;
  const svg = el('svg', { viewBox: '0 0 100 100', class: 'kp-svg' }) as SVGSVGElement;
  svg.append(gridLines());
  strokes.forEach((raw, i) => {
    const pts = raw.map(([x, y]) => [+(x * scale + ox).toFixed(1), +(y * scale + oy).toFixed(1)]);
    const c = part[i] >= 0 ? colours[part[i] % colours.length] : 'currentColor';
    svg.append(el('path', { d: pathOf(pts), stroke: c, class: 'kp-stroke', style: `animation-delay:${i * 90}ms` }));
  });
  return svg;
}

// ── 0.9.9.9.9.6: where a written kanji went wrong (Kanji Writing and Deck Duel) ───────────────────────────────────
// The owner: "it should show where you made a mistake". Your strokes, in the order you drew them, side by side with
// the kanji's own (in stroke order): each one that starts and ends where its stroke does is green; one in the wrong
// place, or drawn the wrong way, is red and numbered; a stroke you left out is a dashed red line on the kanji; a stroke
// too many is orange on yours. Both are fitted to their own box, so a big or small drawing compares the same.
type Pt = [number, number];
/** strokes fitted into 0..100 (proportions kept, centred) */
function fit100(strokes: number[][][], pad = 12): Pt[][] {
  const all = strokes.flat();
  if (!all.length) return [];
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = (100 - pad * 2) / Math.max(x1 - x0, y1 - y0, 1);
  const ox = 50 - ((x0 + x1) / 2) * scale, oy = 50 - ((y0 + y1) / 2) * scale;
  return strokes.map((s) => s.map(([x, y]) => [+(x * scale + ox).toFixed(1), +(y * scale + oy).toFixed(1)] as Pt));
}
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export type StrokeVerdict = 'ok' | 'off' | 'backwards' | 'missing' | 'extra';
/** each stroke of `ref` compared with the stroke drawn in its place (by order): what was wrong with it */
export function compareStrokes(ref: number[][][], drawn: number[][][]): StrokeVerdict[] {
  const R = fit100(ref), D = fit100(drawn);
  const out: StrokeVerdict[] = [];
  for (let i = 0; i < Math.max(R.length, D.length); i++) {
    const r = R[i], d = D[i];
    if (!d) { out.push('missing'); continue; }
    if (!r) { out.push('extra'); continue; }
    const rs = r[0], re = r[r.length - 1], ds = d[0], de = d[d.length - 1];
    const same = dist(ds, rs) + dist(de, re), flipped = dist(ds, re) + dist(de, rs);
    const long = dist(rs, re) > 14; // (a dot has no direction to get wrong)
    if (long && flipped + 12 < same && flipped < 50) out.push('backwards');
    else out.push(Math.max(dist(ds, rs), dist(de, re)) <= 26 ? 'ok' : 'off');
  }
  return out;
}
const VERDICT_COLOUR: Record<StrokeVerdict, string> = { ok: '#35d68a', off: '#ff5c6c', backwards: '#ff5c6c', missing: '#ff5c6c', extra: '#ffaa3b' };
function strokeSvg(strokes: Pt[][], verdict: (i: number) => StrokeVerdict | null, label: string, dashed: (i: number) => boolean = () => false): SVGSVGElement {
  const svg = el('svg', { viewBox: '0 0 100 100', class: 'sc-svg', role: 'img', 'aria-label': label }) as SVGSVGElement;
  svg.append(gridLines());
  const nums = el('g', { class: 'sc-nums' });
  strokes.forEach((pts, i) => {
    const v = verdict(i);
    if (!v || !pts.length) return;
    const c = VERDICT_COLOUR[v];
    svg.append(el('path', { d: pathOf(pts), class: `sc-s sc-${v}`, stroke: c, ...(dashed(i) ? { 'stroke-dasharray': '4 4' } : {}) }));
    if (v !== 'ok') {
      const n = el('text', { x: pts[0][0] - 4, y: pts[0][1] - 3, fill: c });
      n.textContent = String(i + 1);
      nums.append(n);
    }
  });
  svg.append(nums);
  return svg;
}
/** your drawing beside each kanji of `word`, the strokes marked; resolves false when it can't (no stroke data) */
export async function showStrokeCompare(box: HTMLElement, word: string, drawn: number[][][]): Promise<boolean> {
  const chars = [...word].filter((c) => /[\p{Script=Han}々]/u.test(c));
  if (!chars.length || !drawn.length) return false;
  await load(chars);
  const refs = chars.map((c) => cache.get(c) ?? null);
  if (refs.some((r) => !r)) return false;
  const wrap = document.createElement('div');
  wrap.className = 'sc-wrap';
  let at = 0;
  const notes: string[] = [];
  chars.forEach((ch, k) => {
    const ref = refs[k]!;
    // (a word is drawn in one go: your strokes are shared out by each kanji's stroke count, the last takes the rest)
    const mine = k === chars.length - 1 ? drawn.slice(at) : drawn.slice(at, at + ref.length);
    at += ref.length;
    const v = compareStrokes(ref, mine);
    const R = fit100(ref), D = fit100(mine);
    const pair = document.createElement('div');
    pair.className = 'sc-pair';
    const yours = strokeSvg(D, (i) => (v[i] === 'missing' ? null : v[i]), 'Your strokes');
    const right = strokeSvg(R, (i) => (v[i] === 'extra' ? null : v[i]), `How ${ch} is written`, (i) => v[i] === 'missing');
    const cap = (t: string, svg: Element) => { const f = document.createElement('figure'); f.className = 'sc-fig'; const c = document.createElement('figcaption'); c.textContent = t; f.append(svg, c); return f; };
    pair.append(cap('Yours', yours), cap(ch, right));
    wrap.append(pair);
    const off = v.map((x, i) => (x === 'off' ? i + 1 : 0)).filter(Boolean), back = v.map((x, i) => (x === 'backwards' ? i + 1 : 0)).filter(Boolean);
    const miss = v.filter((x) => x === 'missing').length, extra = v.filter((x) => x === 'extra').length;
    const pre = chars.length > 1 ? `${ch}: ` : '';
    if (off.length) notes.push(`${pre}${off.length === 1 ? 'stroke' : 'strokes'} ${off.join(', ')} in the wrong place`);
    if (back.length) notes.push(`${pre}${back.length === 1 ? 'stroke' : 'strokes'} ${back.join(', ')} drawn the wrong way`);
    if (miss) notes.push(`${pre}${miss} ${miss === 1 ? 'stroke' : 'strokes'} missing`);
    if (extra) notes.push(`${pre}${extra} ${extra === 1 ? 'stroke' : 'strokes'} too many`);
  });
  const note = document.createElement('div');
  note.className = 'sc-note';
  note.textContent = notes.length ? notes.map((n) => tr(n)).join(' · ') : tr('Every stroke is where it should be - the shape as a whole was off');
  box.append(wrap, note);
  return true;
}
