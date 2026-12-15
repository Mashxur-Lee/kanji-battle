// 0.9.9.9.9.9 (round 9, the owner: "in kanji for lock screen window, show a preview"): the phone's lock screen drawn in the
// window - the painting for the time of day, the clock, the seal in the level's colour with the word written in light, stroke
// by stroke, and its meaning and readings under it - laid out as the wallpaper lays it out (LockKanji.java: draw(), sealAt(),
// words()), so what you see here is what your phone shows. One SVG, 360 × 780 units (a phone's shape).

import { brushOutline, brushTip, outlinePath, type Pt } from '../shared/brush';
import { LOGO_GOLD, LOGO_INK, LOGO_VIEW } from '../shared/logo';

const NS = 'http://www.w3.org/2000/svg';
/** the brush's width in a kanji's 100 box (LockKanji.BRUSH) - its line was 4.2 wide */
const BRUSH = 4.8;
const W = 360, H = 780;
/** a word's characters' distance apart (LockKanji.PITCH) */
const PITCH = 76;

export interface PreviewItem {
  ch: string; mean: string; on: string; kun: string; word?: string; wordRead?: string;
  pts: number[][][]; level?: string; kind?: 'word'; cells?: number; glyphs?: Array<[number, string, number]>;
}

/** the seal's colour: the level's (LockKanji.levelColor) */
const LEVEL_COL: Record<string, string> = { N5: '#4fd1c5', N4: '#7fb2ff', N3: '#c7a6ff', N2: '#f2b866', N1: '#ff6b81' };
export const levelColor = (lv?: string) => LEVEL_COL[lv ?? ''] ?? '#b49bff';

/** day from 6:00, sunset from 17:00, night from 20:00 (LockKanji.timeOfDay) */
export function timeOfDay(d = new Date()): 'day' | 'sunset' | 'night' {
  const hr = d.getHours();
  return hr >= 6 && hr < 17 ? 'day' : hr >= 17 && hr < 20 ? 'sunset' : 'night';
}

const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
};
const f = (n: number) => +n.toFixed(2);

/** a smooth line through the points (LockKanji.strokePath: quadratic curves through the midpoints) */
function strokePath(pts: number[][], cx: number, cy: number, u: number): string {
  const x = (p: number[]) => f(cx + (p[0] - 50) * u), y = (p: number[]) => f(cy + (p[1] - 50) * u);
  if (!pts.length) return '';
  let d = `M${x(pts[0])} ${y(pts[0])}`;
  if (pts.length < 3) { for (const p of pts.slice(1)) d += ` L${x(p)} ${y(p)}`; return d; }
  for (let i = 1; i < pts.length - 1; i++) {
    const n = pts[i + 1];
    d += ` Q${x(pts[i])} ${y(pts[i])} ${f((cx + (pts[i][0] - 50) * u + cx + (n[0] - 50) * u) / 2)} ${f((cy + (pts[i][1] - 50) * u + cy + (n[1] - 50) * u) / 2)}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${x(last)} ${y(last)}`;
}

/** a ring of the seal: a circle, or a word's drawn out sideways (round at the ends) - as a path */
function ringPath(cx: number, cy: number, hw: number, r: number) {
  const half = Math.max(0, hw - r);
  return `M${f(cx - half)} ${f(cy - r)} H${f(cx + half)} A${f(r)} ${f(r)} 0 0 1 ${f(cx + half)} ${f(cy + r)} H${f(cx - half)} A${f(r)} ${f(r)} 0 0 1 ${f(cx - half)} ${f(cy - r)} Z`;
}
const ringLength = (hw: number, r: number) => 4 * Math.max(0, hw - r) + 2 * Math.PI * r;

/** a colour a share t of the way to another, with an alpha */
function mix(a: string, b: string, t: number, alpha: number) {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgba(${x.map((v, i) => Math.round(v * (1 - t) + y[i] * t)).join(',')},${alpha})`;
}

/**
 * the preview: `it` written stroke by stroke (`stepMs` a stroke), under `label`; `ru` for the readings' names. `now` sets the
 * clock and the painting (the time of day).
 */
export function lockPreview(it: PreviewItem, label: string, o: { ru?: boolean; now?: Date; stepMs?: number } = {}): SVGSVGElement {
  const now = o.now ?? new Date();
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lkp-svg', role: 'img', 'aria-label': `${it.ch} · ${it.mean}` });
  const defs = el('defs');
  const id = `lkp${Math.random().toString(36).slice(2, 8)}`;
  // the halo of a stroke being written (the wallpaper's blurred light)
  const glow = el('filter', { id: `${id}g`, x: '-20%', y: '-20%', width: '140%', height: '140%' });
  glow.append(el('feGaussianBlur', { stdDeviation: 3.2 }));
  const shadow = el('filter', { id: `${id}s`, x: '-10%', y: '-30%', width: '120%', height: '160%' });
  shadow.append(el('feDropShadow', { dx: 0, dy: 0.6, stdDeviation: 1.6, 'flood-color': '#000', 'flood-opacity': 0.8 }));
  defs.append(glow, shadow);
  svg.append(defs);

  // the painting, filling the screen, cut a little to the right (focusX .7) as the wallpaper cuts it
  const t = timeOfDay(now);
  const art = { w: 941, h: 1672 }, k = Math.max(W / art.w, H / art.h), dw = art.w * k, dh = art.h * k;
  svg.append(el('rect', { width: W, height: H, fill: '#0a0720' }));
  svg.append(el('image', { href: `/bg/lock-${t}.webp`, x: f(-(dw - W) * 0.7), y: f(Math.max(H - dh, Math.min(0, H * 0.5 - dh * 0.5))), width: f(dw), height: f(dh), preserveAspectRatio: 'none' }));
  // a little darker at the top (the clock) and the bottom (shortcuts) - more on a bright day
  const dim = t === 'day' ? 1.25 : t === 'sunset' ? 1.1 : 1;
  const shade = el('linearGradient', { id: `${id}sh`, x1: 0, y1: 0, x2: 0, y2: 1 });
  for (const [off, a] of [[0, 0.44], [0.2, 0], [0.84, 0], [1, 0.5]] as const) shade.append(el('stop', { offset: off, 'stop-color': '#050310', 'stop-opacity': Math.min(1, a * dim) }));
  defs.append(shade);
  svg.append(el('rect', { width: W, height: H, fill: `url(#${id}sh)` }));

  // the phone's own clock and date (drawn by the phone, not the wallpaper - here so it reads as a lock screen)
  const clock = el('g', { class: 'lkp-clock', filter: `url(#${id}s)` });
  clock.append(el('text', { x: W / 2, y: 128, 'text-anchor': 'middle', 'font-size': 66, 'font-weight': 300, fill: '#fff' }, now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })));
  clock.append(el('text', { x: W / 2, y: 160, 'text-anchor': 'middle', 'font-size': 15, fill: 'rgba(255,255,255,.88)' }, now.toLocaleDateString(o.ru ? 'ru' : 'en', { weekday: 'long', month: 'long', day: 'numeric' })));
  svg.append(clock);

  // the seal (LockKanji.sealAt / fit): its middle at 55% down, 120 units across for one kanji, a word's drawn out sideways
  const cells = Math.max(1, it.cells ?? 1);
  const cx = W / 2, cy = H * 0.55;
  let u = Math.min(W * 0.55, H * 0.27) / 120;
  if (cells > 1) u = Math.min(u, (W * 0.86) / 2 / (60 + ((cells - 1) * PITCH) / 2));
  const hw = (57 + ((cells - 1) * PITCH) / 2) * u, hh = 57 * u, stretch = hw / hh;
  const col = levelColor(it.level);
  // its glow, a deep shade of the level's colour
  const g1 = el('radialGradient', { id: `${id}r` });
  g1.append(el('stop', { offset: 0, 'stop-color': mix('#3a2475', col, 0.28, 0.6) }), el('stop', { offset: 0.55, 'stop-color': mix('#1f1550', col, 0.18, 0.27) }), el('stop', { offset: 1, 'stop-color': 'rgba(0,0,0,0)' }));
  const g2 = el('radialGradient', { id: `${id}i` });
  g2.append(el('stop', { offset: 0, 'stop-color': 'rgba(8,5,22,.63)' }), el('stop', { offset: 0.8, 'stop-color': 'rgba(8,5,22,.44)' }), el('stop', { offset: 1, 'stop-color': 'rgba(8,5,22,0)' }));
  defs.append(g1, g2);
  const seal = el('g', { class: 'lkp-seal' });
  seal.append(el('ellipse', { cx, cy, rx: f(60 * u * 1.9 * stretch), ry: f(60 * u * 1.9), fill: `url(#${id}r)` }));
  if (cells === 1) seal.append(el('circle', { cx, cy, r: f(57 * u), fill: `url(#${id}i)` }));
  else seal.append(el('path', { d: ringPath(cx, cy, hw, 57 * u), fill: 'rgba(8,5,22,.47)' }));
  // two thin rings, ticks between them (every third longer)
  seal.append(el('path', { d: ringPath(cx, cy, hw, 57 * u), fill: 'none', stroke: col, 'stroke-opacity': 0.59, 'stroke-width': f(Math.max(1.5, u * 0.9)) }));
  seal.append(el('path', { d: ringPath(cx, cy, hw - 5.5 * u, 51.5 * u), fill: 'none', stroke: col, 'stroke-opacity': 0.37, 'stroke-width': f(Math.max(1, u * 0.6)) }));
  const ticks = Math.max(36, Math.round(ringLength(hw - 1.5 * u, 55.5 * u) / ((Math.PI * 2 * 55.5 * u) / 36) / 3) * 3);
  const tick = (r: number, width: number, n: number) => el('path', { d: ringPath(cx, cy, hw - (57 * u - r), r), fill: 'none', stroke: col, 'stroke-opacity': 0.37, 'stroke-width': f(width), pathLength: n, 'stroke-dasharray': `${f(0.065 * (ticks / n))} ${f(1 - 0.065 * (ticks / n))}` });
  seal.append(tick(54.5 * u, 2 * u, ticks), tick(54 * u, 3 * u, ticks / 3));

  // the word: its faint shape, then its strokes written in light, one after another; a character with no strokes (katakana)
  // shows as text once the strokes before it are written
  const step = o.stepMs ?? Math.max(70, Math.min(170, 1600 / Math.max(1, it.pts.length))) * 2.2;
  const sw = 4.2 * u;
  // (0.9.9.9.9.9 round 10, the owner: "make them look like they were written with the special pen japanese use"): each stroke a
  // brush-pen shape (shared/brush.ts, LockKanji.Brush on the phone), uncovered along its centre line as it is written; the
  // halo still follows the line
  const at = (p: Pt): Pt => [cx + (p[0] - 50) * u, cy + (p[1] - 50) * u];
  const ghost = el('g', { fill: '#fff', 'fill-opacity': 0.1 });
  const halo = el('g', { fill: 'none', stroke: '#a98bff', 'stroke-opacity': 0.75, 'stroke-width': f(sw * 2.2), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: `url(#${id}g)` });
  const ink = el('g', { fill: '#f6f1ff' });
  it.pts.forEach((s, i) => {
    const d = strokePath(s, cx, cy, u), shape = outlinePath(brushOutline(s, BRUSH), at);
    ghost.append(el('path', { d: shape }));
    const timing = `animation-delay:${Math.round(400 + i * step)}ms;animation-duration:${Math.round(step * 0.92)}ms`;
    halo.append(el('path', { d, pathLength: 1, class: 'lkp-stroke', style: timing }));
    const tip = brushTip(s, BRUSH), end = tip ? at(tip) : null;
    const mask = el('mask', { id: `${id}m${i}`, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H });
    mask.append(el('path', { d: end ? `${d} L${f(end[0])} ${f(end[1])}` : d, pathLength: 1, class: 'lkp-mask', style: timing, fill: 'none', stroke: '#fff', 'stroke-width': f(BRUSH * 2.3 * u), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    defs.append(mask);
    ink.append(el('path', { d: shape, mask: `url(#${id}m${i})` }));
  });
  seal.append(ghost, halo, ink);
  const glyph = (x: number, c: string, lit: boolean, at: number) => el('text', { x: f(x), y: f(cy + 22 * u), 'text-anchor': 'middle', 'font-size': f(62 * u), fill: lit ? '#f6f1ff' : '#fff', 'fill-opacity': lit ? 1 : 0.1, class: lit ? 'lkp-glyph' : '', style: lit ? `animation-delay:${Math.round(400 + at * step)}ms` : '', lang: 'ja' }, c);
  if (!it.pts.length && !it.glyphs?.length) seal.append(glyph(cx, it.ch, true, 0));
  for (const [cell, c, at] of it.glyphs ?? []) { const x = cx + (cell - (cells - 1) / 2) * PITCH * u; seal.append(glyph(x, c, false, at), glyph(x, c, true, at)); }
  svg.append(seal);

  // its words under the seal (LockKanji.words): the label and level, the meaning big, the readings each on a line
  const u2 = Math.min(W * 0.62, H * 0.32) / 120, r = 60 * u;
  const top = cy + r + 15 * u2, mean = top + 15 * u2, on = mean + 13.5 * u2;
  let kunY = on, last = mean;
  if (it.on) { last = on; kunY = on + 11.5 * u2; }
  if (it.kun) last = kunY;
  if (it.kind === 'word' && it.wordRead) last = on;
  const words = el('g', { class: 'lkp-words', filter: `url(#${id}s)`, 'text-anchor': 'middle' });
  // (a soft dark oval behind them, to read on the painting)
  const ov = el('radialGradient', { id: `${id}o` });
  ov.append(el('stop', { offset: 0, 'stop-color': `rgba(5,3,16,${Math.min(1, 0.6 * dim)})` }), el('stop', { offset: 0.6, 'stop-color': `rgba(5,3,16,${Math.min(1, 0.36 * dim)})` }), el('stop', { offset: 1, 'stop-color': 'rgba(5,3,16,0)' }));
  defs.append(ov);
  const b0 = top - 7 * u2, b1 = last + 6 * u2;
  svg.append(el('ellipse', { cx, cy: f((b0 + b1) / 2), rx: f(W * 0.46), ry: f((b1 - b0) / 2 + 10 * u2), fill: `url(#${id}o)`, class: 'lkp-fade' }));
  const lab = el('text', { x: cx, y: f(top), 'font-size': f(5.4 * u2), fill: '#b7ade6' });
  lab.append(document.createTextNode(label));
  if (it.level) lab.append(el('tspan', { dx: f(5 * u2), fill: col, 'font-weight': 700 }, it.level));
  const fit = (t: SVGTextElement, max = W * 0.86) => { t.dataset.max = String(max); return t; };
  words.append(fit(lab));
  words.append(fit(el('text', { x: cx, y: f(mean), 'font-size': f(12.5 * u2), 'font-weight': 700, fill: '#f7f3ff' }, it.mean)));
  const pair = (name: string, value: string, y: number) => {
    const tx = el('text', { x: cx, y: f(y), 'font-size': f(8.2 * u2), fill: '#ede7ff', lang: 'ja' });
    tx.append(el('tspan', { 'font-size': f(8.2 * u2 * 0.6), fill: '#a99fd6' }, name), el('tspan', { dx: f(8.2 * u2 * 0.45) }, value));
    return fit(tx);
  };
  if (it.on) words.append(pair(o.ru ? 'он' : 'on', it.on, on));
  if (it.kun) words.append(pair(o.ru ? 'кун' : 'kun', it.kun, kunY));
  if (it.kind === 'word' && it.wordRead) words.append(fit(el('text', { x: cx, y: f(on), 'font-size': f(9.6 * u2), fill: '#ede7ff', lang: 'ja' }, it.wordRead)));
  if (it.word) words.append(fit(el('text', { x: cx, y: f(kunY + 13 * u2), 'font-size': f(8.6 * u2), fill: '#f0e9ff', lang: 'ja' }, `${it.word}${it.wordRead ? `  ${it.wordRead}` : ''}`)));
  // (round 12: the game's one logo, small, above the kanji - LockKanji.brand)
  const brand = el('g', { class: 'lkp-brand', opacity: 0.92, filter: `url(#${id}s)` });
  const [vx, vy, vw, vh] = LOGO_VIEW, lk = (28 * u2) / vw;
  const logo = el('g', { transform: `translate(${f(cx - (vx + vw / 2) * lk)} ${f(cy - r - 14 * u2 - (vy + vh / 2) * lk)}) scale(${+lk.toFixed(4)})` });
  logo.append(el('path', { d: LOGO_INK, fill: '#f7f3ff' }), el('path', { d: LOGO_GOLD, fill: '#ffd479' }));
  brand.append(logo);
  svg.append(words, brand);
  return svg;
}

/** after the preview is on the page: a line too long for the screen is made narrower to fit (as the wallpaper does) */
export function fitPreviewText(svg: SVGSVGElement) {
  for (const t of svg.querySelectorAll<SVGTextElement>('text[data-max]')) {
    try { const max = Number(t.dataset.max), w = t.getComputedTextLength(); if (w > max) { t.setAttribute('textLength', String(max)); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } } catch { /* not drawn yet */ }
  }
}
