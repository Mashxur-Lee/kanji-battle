// 0.9.9.9.9.9 (round 9, the owner: "can you generate an image for that text? ... then draw them as vector art"): a picture
// for every kana's memory hook (src/shared/kanahooks.ts), drawn for the game - the kana itself is the skeleton of the scene
// (あ's cross is the acrobat's pole, its loop the swing), the rest drawn around it. One SVG a hook in public/kana/
// (hira-a.svg; hira-a-ru.svg is the Russian hook's: its own picture where the Russian tells another story, else the same).
//   npx tsx scripts/kana-art.mts                 writes public/kana/*.svg
//   npx tsx scripts/kana-art.mts --sheet out.html  and a contact sheet of them all, to look them over
// The kana's strokes: hiragana from the handwriting recogniser's reference strokes (data/kanji-patterns.json, KanjiVG via
// KanjiCanvas - CC BY-SA, see CREDITS.md), katakana drawn here (the recogniser has none).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { KANA_HOOKS } from '../src/shared/kanahooks';
import { KANA_BY_CHAR } from '../src/shared/kanachart';
import { fittedPoints } from '../src/shared/lockword';

type Pt = [number, number];
type Strokes = Pt[][];

// ── the kana's strokes, fitted into the picture (the kana takes the middle 64 of 100) ──
const pats = JSON.parse(readFileSync('data/kanji-patterns.json', 'utf8')) as Array<[string, number, Strokes]>;
const REF = new Map(pats.map((p) => [p[0], p[2]]));
/** katakana: their strokes in stroke order, in the same 100 box (drawn here: the recogniser has none) */
const KATA: Record<string, Strokes> = {
  'ア': [[[24, 24], [76, 24], [74, 30], [60, 44]], [[50, 36], [50, 54], [46, 66], [30, 80]]],
  'イ': [[[62, 18], [44, 40], [22, 58]], [[46, 40], [46, 84]]],
  'ウ': [[[50, 14], [50, 28]], [[24, 30], [24, 46]], [[24, 30], [76, 30], [74, 46], [64, 66], [44, 84]]],
  'エ': [[[28, 26], [72, 26]], [[50, 26], [50, 76]], [[20, 76], [80, 76]]],
  'オ': [[[20, 38], [80, 38]], [[56, 16], [56, 84], [48, 78]], [[54, 40], [40, 60], [22, 74]]],
  'カ': [[[26, 34], [74, 34], [72, 60], [70, 76], [60, 82]], [[50, 16], [48, 46], [40, 66], [26, 82]]],
  'キ': [[[24, 34], [76, 30]], [[20, 56], [80, 52]], [[46, 16], [56, 86]]],
  'ク': [[[40, 16], [30, 32], [20, 46]], [[40, 24], [74, 24], [68, 44], [54, 66], [30, 84]]],
  'ケ': [[[36, 16], [28, 32], [18, 48]], [[30, 36], [80, 36]], [[60, 36], [58, 56], [50, 72], [36, 84]]],
  'コ': [[[26, 26], [74, 26], [74, 74]], [[26, 74], [74, 74]]],
  'サ': [[[18, 36], [82, 36]], [[36, 18], [36, 60]], [[64, 16], [64, 50], [58, 68], [44, 84]]],
  'シ': [[[24, 24], [34, 32]], [[20, 44], [30, 52]], [[22, 82], [46, 68], [64, 50], [78, 28]]],
  'ス': [[[26, 26], [72, 26], [62, 44], [46, 64], [22, 82]], [[50, 56], [78, 80]]],
  'セ': [[[16, 44], [80, 40], [68, 54]], [[36, 18], [36, 76], [44, 82], [78, 82]]],
  'ソ': [[[26, 28], [36, 46]], [[74, 22], [68, 46], [54, 68], [34, 84]]],
  'タ': [[[40, 16], [30, 32], [20, 46]], [[40, 24], [74, 24], [68, 44], [54, 66], [30, 84]], [[32, 46], [60, 62]]],
  'チ': [[[70, 16], [30, 26]], [[18, 46], [82, 46]], [[50, 26], [50, 64], [44, 76], [36, 84]]],
  'ツ': [[[22, 28], [30, 42]], [[42, 24], [48, 38]], [[78, 26], [72, 48], [58, 68], [34, 84]]],
  'テ': [[[28, 24], [72, 24]], [[18, 44], [82, 44]], [[50, 44], [50, 62], [44, 74], [36, 82]]],
  'ト': [[[40, 16], [40, 84]], [[42, 40], [68, 54]]],
  'ナ': [[[18, 40], [82, 40]], [[54, 16], [54, 56], [46, 72], [34, 84]]],
  'ニ': [[[28, 30], [72, 30]], [[18, 72], [82, 72]]],
  'ヌ': [[[26, 26], [72, 26], [62, 44], [46, 64], [22, 82]], [[34, 46], [76, 78]]],
  'ネ': [[[50, 14], [50, 26]], [[24, 32], [74, 32], [48, 54], [22, 68]], [[50, 50], [50, 86]], [[60, 58], [78, 72]]],
  'ノ': [[[68, 18], [64, 40], [52, 62], [26, 82]]],
  'ハ': [[[40, 30], [32, 52], [20, 72]], [[58, 30], [70, 52], [80, 72]]],
  'ヒ': [[[74, 40], [30, 54]], [[30, 18], [30, 76], [38, 82], [78, 82]]],
  'フ': [[[22, 26], [76, 26], [70, 46], [56, 68], [30, 84]]],
  'ヘ': [[[16, 58], [36, 34], [84, 72]]],
  'ホ': [[[18, 36], [82, 36]], [[50, 16], [50, 86], [44, 80]], [[36, 52], [22, 72]], [[64, 52], [78, 72]]],
  'マ': [[[20, 26], [80, 26], [64, 46], [48, 62]], [[40, 50], [62, 76]]],
  'ミ': [[[30, 24], [68, 32]], [[34, 46], [64, 54]], [[26, 68], [74, 80]]],
  'ム': [[[46, 18], [22, 76], [76, 70]], [[62, 52], [80, 80]]],
  'メ': [[[66, 18], [56, 42], [44, 62], [28, 80]], [[34, 40], [76, 76]]],
  'モ': [[[26, 26], [74, 26]], [[18, 50], [82, 50]], [[46, 26], [46, 74], [54, 82], [80, 82]]],
  'ヤ': [[[18, 40], [80, 34], [66, 54]], [[38, 16], [56, 86]]],
  'ユ': [[[28, 32], [68, 32], [68, 74]], [[16, 74], [84, 74]]],
  'ヨ': [[[28, 24], [72, 24], [72, 78]], [[30, 50], [72, 50]], [[28, 78], [72, 78]]],
  'ラ': [[[30, 20], [70, 20]], [[24, 40], [74, 40], [68, 58], [54, 74], [36, 84]]],
  'リ': [[[34, 24], [34, 62]], [[66, 18], [66, 56], [58, 72], [44, 84]]],
  'ル': [[[40, 20], [38, 50], [32, 68], [20, 82]], [[58, 18], [58, 78], [82, 60]]],
  'レ': [[[34, 18], [34, 80], [80, 52]]],
  'ロ': [[[26, 26], [26, 78]], [[26, 26], [74, 26], [74, 78]], [[26, 76], [74, 76]]],
  'ワ': [[[26, 28], [26, 46]], [[26, 28], [74, 28], [70, 48], [58, 68], [40, 82]]],
  'ヲ': [[[22, 24], [72, 24]], [[26, 48], [70, 48]], [[72, 24], [70, 44], [58, 66], [36, 84]]],
  'ン': [[[24, 30], [36, 42]], [[20, 82], [48, 68], [66, 52], [80, 32]]],
};
function strokesOf(ch: string): Strokes {
  if (KATA[ch]) return KATA[ch];
  const s = REF.get(ch);
  if (!s) throw new Error(`no strokes for ${ch}`);
  return fittedPoints(s, 64) as Strokes;
}

// ── drawing helpers ──
const INK = '#2d2346';
const f1 = (n: number) => +n.toFixed(1);
/** a smooth path through the points (quadratic curves between midpoints, as the stroke-order diagrams draw them) */
function smooth(pts: Pt[]): string {
  if (pts.length < 3) return `M${pts.map((p) => p.map(f1).join(' ')).join(' L')}`;
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) d += ` Q${f1(pts[i][0])} ${f1(pts[i][1])} ${f1((pts[i][0] + pts[i + 1][0]) / 2)} ${f1((pts[i][1] + pts[i + 1][1]) / 2)}`;
  const l = pts[pts.length - 1];
  return `${d} L${f1(l[0])} ${f1(l[1])}`;
}
/** the point a fraction `t` of the way along a stroke (by length), and the direction there (radians) */
function along(pts: Pt[], t: number): { x: number; y: number; a: number } {
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); total += d; }
  let want = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, want / seg[i]) : 0;
      const [a, b] = [pts[i], pts[i + 1]];
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    want -= seg[i];
  }
  return { x: pts[0][0], y: pts[0][1], a: 0 };
}
const deg = (r: number) => f1((r * 180) / Math.PI);

/** what a scene draws with: the kana's strokes, where along them things go, and shapes */
interface Kit {
  s: Strokes;
  /** stroke i (from 1), a fraction t along it */
  at(i: number, t: number): { x: number; y: number; a: number };
  /** the kana's strokes in ink, some in their own colour / width; `skip` leaves strokes to the scene */
  kana(o?: { col?: Record<number, string>; w?: number; skip?: number[]; glow?: boolean }): string;
  /** one stroke as a path, drawn in `col` */
  stroke(i: number, col: string, w?: number, extra?: string): string;
  /** the middle of the part of stroke i from t0 to t1 (a loop's, a curve's) */
  mid(i: number, t0: number, t1: number): { x: number; y: number };
  /** a part of stroke i, from t0 to t1, drawn in `col` */
  part(i: number, t0: number, t1: number, col: string, w?: number): string;
}
function kit(ch: string): Kit {
  const s = strokesOf(ch);
  const at = (i: number, t: number) => along(s[i - 1], t);
  const line = KATA[ch] ? (pts: Pt[]) => `M${pts.map((p) => p.map(f1).join(' ')).join(' L')}` : smooth;
  const stroke = (i: number, col: string, w = 6.2, extra = '') => `<path d="${line(s[i - 1])}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
  const kana: Kit['kana'] = (o = {}) => {
    const w = o.w ?? 6.2;
    const halo = o.glow === false ? '' : s.map((_, i) => (o.skip?.includes(i + 1) ? '' : stroke(i + 1, '#fff', w + 3.4, ' opacity=".85"'))).join('');
    return halo + s.map((_, i) => (o.skip?.includes(i + 1) ? '' : stroke(i + 1, o.col?.[i + 1] ?? INK, w))).join('');
  };
  const part = (i: number, t0: number, t1: number, col: string, w = 6.2) => { const pts: Pt[] = []; for (let k = 0; k <= 12; k++) { const q = along(s[i - 1], t0 + ((t1 - t0) * k) / 12); pts.push([q.x, q.y]); } return `<path d="${smooth(pts)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; };
  const mid = (i: number, t0: number, t1: number) => { let x = 0, y = 0; for (let k = 0; k <= 10; k++) { const q = along(s[i - 1], t0 + ((t1 - t0) * k) / 10); x += q.x; y += q.y; } return { x: x / 11, y: y / 11 }; };
  return { s, at, kana, stroke, part, mid };
}

// ── backgrounds: a soft card, the scene's mood ──
const BG: Record<string, [string, string, string?]> = {
  sky: ['#cfeaff', '#fdf6e8'], dusk: ['#ffd1e3', '#fff1d6'], night: ['#3a2f6b', '#7a5fb0'], sea: ['#bfe9f2', '#e9fbff'],
  grass: ['#e3f7d4', '#fffbe9'], room: ['#ffe9cf', '#fff8ee'], snow: ['#e8f0ff', '#ffffff'], sand: ['#ffe6b8', '#fff6e2'],
  mint: ['#d4f5ea', '#f4fffb'], lilac: ['#e6dcff', '#fbf8ff'], peach: ['#ffd9c7', '#fff3ec'], rose: ['#ffd6e6', '#fff4f8'],
};
function card(bg: string, inner: string, extra = ''): string {
  const [a, b] = BG[bg] ?? BG.sky;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></radialGradient></defs>`
    + `<rect width="100" height="100" fill="url(#g)"/>${extra}${inner}</svg>`;
}

// ── shapes (all in the 100 box; INK outlines, flat colours) ──
const Ow = (w = 1.3) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const O = Ow();
const S = {
  /** a round face: eyes, a mouth (smile | o | oof | grin | calm), cheeks */
  face(x: number, y: number, r: number, mood = 'smile', skin = '#ffdcbf', rot = 0) {
    const e = r * 0.36, ey = y - r * 0.12;
    const mouth = mood === 'o' ? `<ellipse cx="${x}" cy="${y + r * 0.38}" rx="${r * 0.16}" ry="${r * 0.22}" fill="${INK}"/>`
      : mood === 'oof' ? `<path d="M${x - r * .28} ${y + r * .42} q${r * .28} ${-r * .3} ${r * .56} 0" fill="none" ${O}/>`
      : mood === 'grin' ? `<path d="M${x - r * .38} ${y + r * .22} q${r * .38} ${r * .5} ${r * .76} 0 z" fill="#fff" ${O}/>`
      : mood === 'calm' ? `<path d="M${x - r * .22} ${y + r * .36} h${r * .44}" ${O}/>`
      : `<path d="M${x - r * .3} ${y + r * .26} q${r * .3} ${r * .3} ${r * .6} 0" fill="none" ${O}/>`;
    const eyes = mood === 'oof' ? `<path d="M${x - e - r * .14} ${ey - r * .1} l${r * .28} ${r * .14} M${x + e + r * .14} ${ey - r * .1} l${-r * .28} ${r * .14}" ${O}/>`
      : `<circle cx="${x - e}" cy="${ey}" r="${r * 0.12}" fill="${INK}"/><circle cx="${x + e}" cy="${ey}" r="${r * 0.12}" fill="${INK}"/>`;
    return `<g transform="rotate(${rot} ${x} ${y})"><circle cx="${x}" cy="${y}" r="${r}" fill="${skin}" ${O}/>${eyes}${mouth}`
      + `<circle cx="${x - r * .55}" cy="${y + r * .22}" r="${r * .16}" fill="#ff9db5" opacity=".7"/><circle cx="${x + r * .55}" cy="${y + r * .22}" r="${r * .16}" fill="#ff9db5" opacity=".7"/></g>`;
  },
  star(x: number, y: number, r: number, fill = '#ffd34d') {
    const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; return `${f1(x + Math.cos(a) * rr)},${f1(y + Math.sin(a) * rr)}`; }).join(' ');
    return `<polygon points="${p}" fill="${fill}" ${O}/>`;
  },
  /** a burst of short lines (a hit, a spark) */
  burst(x: number, y: number, r: number, col = '#ff8a3d', n = 8) {
    return Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n; return `<path d="M${f1(x + Math.cos(a) * r * .45)} ${f1(y + Math.sin(a) * r * .45)} L${f1(x + Math.cos(a) * r)} ${f1(y + Math.sin(a) * r)}" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>`; }).join('');
  },
  /** motion lines behind something moving along angle a (radians) */
  swoosh(x: number, y: number, a: number, len = 10, col = INK, n = 3) {
    return Array.from({ length: n }, (_, i) => { const off = (i - (n - 1) / 2) * 3.2, px = -Math.sin(a) * off, py = Math.cos(a) * off, l = len * (1 - Math.abs(off) / 14);
      return `<path d="M${f1(x + px)} ${f1(y + py)} l${f1(-Math.cos(a) * l)} ${f1(-Math.sin(a) * l)}" stroke="${col}" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>`; }).join('');
  },
  drop(x: number, y: number, s: number, fill = '#5ec8ff', rot = 0) {
    return `<path transform="rotate(${rot} ${x} ${y})" d="M${x} ${y - s} C${x + s * .2} ${y - s * .4} ${x + s * .62} ${y} ${x + s * .62} ${y + s * .32} A${s * .62} ${s * .62} 0 1 1 ${x - s * .62} ${y + s * .32} C${x - s * .62} ${y} ${x - s * .2} ${y - s * .4} ${x} ${y - s}Z" fill="${fill}" ${O}/>`;
  },
  cloud(x: number, y: number, s: number) {
    return `<path d="M${x - s} ${y + s * .4} a${s * .45} ${s * .45} 0 0 1 ${s * .2} ${-s * .85} a${s * .55} ${s * .55} 0 0 1 ${s * 1.05} ${-s * .2} a${s * .45} ${s * .45} 0 0 1 ${s * .75} ${s * 1.05} z" fill="#fff" opacity=".9"/>`;
  },
  sun(x: number, y: number, r: number) { return `${S.burst(x, y, r * 1.9, '#ffb020', 10)}<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd34d" ${O}/>`; },
  /** a koi: body along angle a (degrees), head first */
  fish(x: number, y: number, len: number, a = 0, fill = '#ff7a45', spot = '#fff') {
    const h = len * .32;
    return `<g transform="rotate(${a} ${x} ${y})"><path d="M${x - len * .5} ${y} l${-len * .32} ${-h * .8} l${len * .06} ${h * .8} l${-len * .06} ${h * .8} z" fill="${fill}" ${O}/>`
      + `<ellipse cx="${x}" cy="${y}" rx="${len * .52}" ry="${h}" fill="${fill}" ${O}/><circle cx="${x - len * .08}" cy="${y - h * .3}" r="${h * .36}" fill="${spot}"/>`
      + `<circle cx="${x + len * .3}" cy="${y - h * .25}" r="${h * .17}" fill="${INK}"/><path d="M${x + len * .05} ${y + h * .55} l${-len * .14} ${h * .55}" ${O}/></g>`;
  },
  tail(x: number, y: number, a: number, sz: number, fill: string) {
    const bx = x - Math.cos(a) * sz, by = y - Math.sin(a) * sz, px = -Math.sin(a) * sz * .75, py = Math.cos(a) * sz * .75;
    return `<path d="M${f1(x)} ${f1(y)} L${f1(bx + px)} ${f1(by + py)} Q${f1(bx + Math.cos(a) * sz * .3)} ${f1(by + Math.sin(a) * sz * .3)} ${f1(bx - px)} ${f1(by - py)} Z" fill="${fill}" ${O}/>`;
  },
  eye(x: number, y: number, r = 1.6) { return `<circle cx="${x}" cy="${y}" r="${r * 1.7}" fill="#fff" ${O}/><circle cx="${x + r * .3}" cy="${y}" r="${r}" fill="${INK}"/>`; },
  tree(x: number, y: number, sz: number) { return `<path d="M${x} ${y} V${y - sz * 1.1}" stroke="#8a5a2b" stroke-width="${sz * .28}" stroke-linecap="round"/><circle cx="${x}" cy="${y - sz * 1.4}" r="${sz * .75}" fill="#6cc25a" ${O}/><circle cx="${x - sz * .45}" cy="${y - sz * 1.05}" r="${sz * .5}" fill="#5bb04a" ${O}/><circle cx="${x + sz * .45}" cy="${y - sz * 1.1}" r="${sz * .5}" fill="#5bb04a" ${O}/>`; },
  sheep(x: number, y: number, sz: number) {
    const puffs = [[-.5, 0], [0, -.25], [.5, 0], [-.25, .3], [.25, .3]].map(([a, b]) => `<circle cx="${x + a * sz}" cy="${y + b * sz}" r="${sz * .42}" fill="#fff" ${O}/>`).join('');
    return `<path d="M${x - sz * .35} ${y + sz * .5} v${sz * .4} M${x + sz * .35} ${y + sz * .5} v${sz * .4}" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>${puffs}<ellipse cx="${x + sz * .72}" cy="${y - sz * .05}" rx="${sz * .3}" ry="${sz * .26}" fill="#5a4a6a" ${O}/><circle cx="${x + sz * .8}" cy="${y - sz * .1}" r=".9" fill="#fff"/>`;
  },
  hen(x: number, y: number, sz: number, rot = 0) {
    return `<g transform="rotate(${rot} ${x} ${y})"><path d="M${x - sz * .2} ${y + sz * .55} v${sz * .35} M${x + sz * .15} ${y + sz * .55} v${sz * .35}" stroke="#e8a23a" stroke-width="1.6" stroke-linecap="round"/>`
      + `<ellipse cx="${x}" cy="${y}" rx="${sz * .62}" ry="${sz * .55}" fill="#fff" ${O}/><path d="M${x - sz * .55} ${y - sz * .1} l${-sz * .35} ${-sz * .35} l${sz * .1} ${sz * .45}z" fill="#fff" ${O}/>`
      + `<circle cx="${x + sz * .45}" cy="${y - sz * .45}" r="${sz * .3}" fill="#fff" ${O}/><path d="M${x + sz * .35} ${y - sz * .75} q${sz * .12} ${-sz * .22} ${sz * .22} 0 q${sz * .1} ${-sz * .2} ${sz * .2} ${sz * .05}" fill="#e2453c" ${O}/>`
      + `<path d="M${x + sz * .72} ${y - sz * .45} l${sz * .22} ${sz * .08} l${-sz * .22} ${sz * .08}z" fill="#f2a93b" ${O}/><circle cx="${x + sz * .5}" cy="${y - sz * .5}" r=".8" fill="${INK}"/></g>`;
  },
  fly(x: number, y: number) { return `<ellipse cx="${x - 2.2}" cy="${y - 2.6}" rx="2.6" ry="1.6" fill="#e6f4ff" ${O} transform="rotate(-30 ${x - 2.2} ${y - 2.6})"/><ellipse cx="${x + 2.2}" cy="${y - 2.6}" rx="2.6" ry="1.6" fill="#e6f4ff" ${O} transform="rotate(30 ${x + 2.2} ${y - 2.6})"/>`; },
  /** a glass (open at the top) from x0..x1, y0 (rim) to y1 (base) */
  glass(x0: number, x1: number, y0: number, y1: number) { return `<path d="M${x0} ${y0} L${x0 + 4} ${y1} H${x1 - 4} L${x1} ${y0}" fill="#dff4ff" fill-opacity=".55" ${O}/><path d="M${x0 + 2.5} ${y0 + 4} L${x0 + 5} ${y1 - 4}" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`; },
  note(x: number, y: number, sz: number, fill = '#6b3fd6') { return `<ellipse cx="${x}" cy="${y}" rx="${sz * .5}" ry="${sz * .36}" fill="${fill}" transform="rotate(-20 ${x} ${y})"/><path d="M${x + sz * .45} ${y - sz * .1} v${-sz * 1.4} q${sz * .3} ${sz * .4} ${sz * .7} ${sz * .5}" fill="none" stroke="${fill}" stroke-width="1.6" stroke-linecap="round"/>`; },
  worm(pts: string, fill = '#ff8fa8') { return pts; },
  /** a small hiragana drawn from its strokes (ナ beside な), in a box of size sz at x,y; `col` for some strokes */
  mini(ch: string, x: number, y: number, sz: number, col: Record<number, string> = {}) {
    return strokesOf(ch).map((st, i) => `<path d="${smooth(st.map(([a, b]) => [x + (a / 100) * sz, y + (b / 100) * sz] as Pt))}" fill="none" stroke="${col[i + 1] ?? INK}" stroke-width="${sz / 20}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`).join('');
  },
  coin(x: number, y: number, r: number) { return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .42}" fill="#f2c94c" ${O}/><ellipse cx="${x}" cy="${y - .6}" rx="${r * .55}" ry="${r * .2}" fill="none" stroke="#c99a1e" stroke-width="1"/>`; },
  bird(x: number, y: number, sz: number, fill = '#5ec8ff') { return `<ellipse cx="${x}" cy="${y}" rx="${sz * .6}" ry="${sz * .45}" fill="${fill}" ${O}/><circle cx="${x + sz * .45}" cy="${y - sz * .35}" r="${sz * .3}" fill="${fill}" ${O}/><path d="M${x + sz * .72} ${y - sz * .36} l${sz * .25} ${sz * .07} l${-sz * .25} ${sz * .08}z" fill="#f2a93b" ${O}/><circle cx="${x + sz * .5}" cy="${y - sz * .4}" r=".8" fill="${INK}"/><path d="M${x - sz * .2} ${y + sz * .45} v${sz * .25} M${x + sz * .15} ${y + sz * .45} v${sz * .25}" stroke="#f2a93b" stroke-width="1.2"/>`; },
  /** a feather along a stroke: a vane either side of the quill, the quill the stroke */
  feather(pts: Pt[], w: number, fill = '#f4b860', stripe = '#8a5a2b') {
    const n = 12, L: Pt[] = [], R: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const p = along(pts, i / n), k = Math.sin(Math.PI * Math.min(1, (i / n) * 1.15)) * w;
      L.push([p.x - Math.sin(p.a) * k, p.y + Math.cos(p.a) * k]); R.push([p.x + Math.sin(p.a) * k, p.y - Math.cos(p.a) * k]);
    }
    const out = [...L, ...R.reverse()].map((p) => p.map(f1).join(' ')).join(' L');
    const barbs = [0.3, 0.5, 0.7].map((t) => { const p = along(pts, t), k = w * .9; return `<path d="M${f1(p.x)} ${f1(p.y)} l${f1(-Math.sin(p.a) * k + Math.cos(p.a) * 3)} ${f1(Math.cos(p.a) * k + Math.sin(p.a) * 3)}" stroke="${stripe}" stroke-width="1" opacity=".6"/>`; }).join('');
    return `<path d="M${out} Z" fill="${fill}" ${O}/>${barbs}`;
  },
  /** a little hat (a cap) at x,y, turned */
  hat(x: number, y: number, s: number, rot = 0, fill = '#e2453c') {
    return `<g transform="rotate(${rot} ${x} ${y})"><path d="M${x - s} ${y} a${s} ${s * .9} 0 0 1 ${s * 2} 0 z" fill="${fill}" ${O}/><path d="M${x - s * 1.3} ${y} h${s * 2.6}" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/></g>`;
  },
  /** ground: a soft band at y */
  ground(y: number, fill = '#bfe3a1') { return `<path d="M0 ${y} Q25 ${y - 3} 50 ${y} T100 ${y} V100 H0 Z" fill="${fill}"/>`; },
  waves(y: number, fill = '#7fd0ea') { return `<path d="M0 ${y} q6 -3 12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 V100 H0 Z" fill="${fill}" opacity=".8"/>`; },
  /** sparkles scattered (decoration) */
  twinkles(list: Array<[number, number, number?]>, col = '#fff') {
    return list.map(([x, y, r = 2]) => `<path d="M${x} ${y - r} L${x + r * .3} ${y - r * .3} L${x + r} ${y} L${x + r * .3} ${y + r * .3} L${x} ${y + r} L${x - r * .3} ${y + r * .3} L${x - r} ${y} L${x - r * .3} ${y - r * .3} Z" fill="${col}"/>`).join('');
  },
};

// ── the scenes: one per hook (and a Russian one where the Russian hook tells another story) ──
type Scene = (k: Kit) => string;
const SCENES: Record<string, { en: Scene; ru?: Scene }> = {
  // An acrobat swinging round a pole - the cross is the pole, the loop is the swing.
  'あ': { en: (k) => {
    const top = k.at(3, 0.6);
    return card('dusk', k.kana({ col: { 1: '#9a6232', 2: '#9a6232', 3: '#ff5d8f' } })
      + S.swoosh(top.x - 2, top.y + 3, top.a + Math.PI, 9, '#ff5d8f')
      + S.face(top.x + 3, top.y - 7, 6.5, 'grin', '#ffdcbf', 15)
      + `<path d="M${top.x + 7} ${top.y - 13} l5 -4 M${top.x - 1} ${top.y - 13} l-4 -5" fill="none" ${Ow(2)}/>`, S.twinkles([[14, 16, 3], [86, 20, 2.5], [82, 88, 2], [18, 86, 2]], '#ffb3cf'));
  } },
  // Two eagle feathers drifting down side by side. / Two needles leaning towards each other.
  'い': {
    en: (k) => card('sky', S.feather(k.s[0], 6, '#f2b25c') + S.feather(k.s[1], 5.5, '#e9a24a') + k.kana({ col: { 1: '#7a4a22', 2: '#7a4a22' }, w: 2.6, glow: false })
      + S.cloud(78, 22, 9) + S.swoosh(70, 30, 2.2, 8, INK, 2), S.cloud(20, 84, 8)),
    ru: (k) => {
      const a = k.at(1, 0), b = k.at(2, 0);
      return card('lilac', k.kana({ col: { 1: '#9aa6b8', 2: '#9aa6b8' }, w: 4 })
        + `<ellipse cx="${a.x}" cy="${a.y + 3}" rx="1.3" ry="3.2" fill="#fff" ${O}/><ellipse cx="${b.x}" cy="${b.y + 3}" rx="1.3" ry="3.2" fill="#fff" ${O}/>`
        + `<path d="M${a.x} ${a.y + 1} C${a.x - 14} ${a.y - 14} ${b.x + 10} ${b.y - 18} ${b.x} ${b.y + 1}" fill="none" stroke="#e2453c" stroke-width="1.6"/>`, S.twinkles([[18, 82, 2.5], [84, 84, 2]], '#b9a3ff'));
    },
  },
  // Someone doubled over going 'oof!' - the dash is their hat flying off. / An ear: the curve is the ear, the dash a lock of hair.
  'う': {
    en: (k) => { const h = k.at(2, 0), hat = k.at(1, 0.5);
      return card('peach', k.kana({ col: { 1: '#e2453c', 2: '#4a7bd0' } }) + S.face(h.x - 5, h.y + 2, 7, 'oof') + S.hat(hat.x + 2, hat.y - 6, 7, 25)
        + S.swoosh(hat.x - 8, hat.y - 4, -0.4, 9, INK, 3) + S.burst(h.x + 30, h.y + 22, 6, '#ff8a3d', 6)); },
    ru: (k) => { const a = k.at(2, 0), b = k.at(2, 1), mid = k.at(2, 0.55);
      const cx = (a.x + b.x + mid.x) / 3 + 4, cy = (a.y + b.y + mid.y) / 3;
      const inner = k.s[1].map(([x, y]) => [cx + (x - cx) * 0.58, cy + (y - cy) * 0.6] as Pt);
      return card('peach', `<path d="${smooth(k.s[1])} Q${a.x + 14} ${(a.y + b.y) / 2} ${a.x} ${a.y} Z" fill="#ffd2ad" ${O}/>`
        + `<path d="${smooth(inner.slice(Math.floor(inner.length * .25)))}" fill="none" stroke="#e39a73" stroke-width="2.6" stroke-linecap="round"/>`
        + `<ellipse cx="${b.x + 3}" cy="${b.y - 2}" rx="5" ry="4" fill="#ffc29a" ${O}/>`
        + k.kana({ col: { 1: '#7a4a22', 2: '#e08a5c' } })); },
  },
  // A runner leaning over the end line - the dash is the head.
  'え': { en: (k) => { const h = k.at(1, 0.5), end = k.at(2, 1);
    return card('grass', S.ground(86) + `<path d="M${end.x + 4} 16 V92" stroke="#fff" stroke-width="2.4" stroke-dasharray="4 3"/>`
      + `<path d="M${end.x + 4} 40 q8 4 14 -2" fill="none" stroke="#e2453c" stroke-width="2.4"/>`
      + k.kana({ col: { 2: '#3e7bd6' }, skip: [1] }) + S.face(h.x, h.y - 2, 7.5, 'grin') + S.swoosh(k.at(2, 0.2).x - 6, k.at(2, 0.2).y + 6, 0, 10)); } },
  // Oh! あ spun so fast a drop flew off - the dash on the right.
  'お': { en: (k) => { const d = k.at(3, 0.5);
    return card('dusk', k.kana({ col: { 3: '#2f9be8' }, skip: [3] }) + S.drop(d.x + 2, d.y, 6, '#5ec8ff', 35) + S.swoosh(d.x - 6, d.y + 5, -0.9, 9)
      + `<path d="M28 84 a30 30 0 0 0 46 -6" fill="none" stroke="#ff5d8f" stroke-width="1.6" stroke-dasharray="3 3"/>`, S.twinkles([[16, 18, 2.4], [84, 86, 2]], '#ffb3cf')); } },
  // A karate chop: power (力) and the spark of the hit beside it.
  'か': { en: (k) => { const sp = k.at(3, 0.5);
    return card('peach', k.kana({ col: { 1: '#3a2f6b', 2: '#3a2f6b', 3: '#ff6a2b' } }) + S.burst(sp.x + 2, sp.y, 12, '#ffb020', 10) + S.star(sp.x + 2, sp.y, 4, '#ffd34d')
      + S.swoosh(k.at(1, 0).x - 2, k.at(1, 0).y - 4, -0.5, 10, INK, 3)); } },
  // A ship's mast with two yards, and the curved keel below.
  'き': { en: (k) => { const m = k.at(3, 0.1), kl = k.at(4, 0.5);
    return card('sea', S.waves(80) + `<path d="M${k.at(1, 0.1).x + 2} ${k.at(1, 0.1).y + 2} L${k.at(1, 0.85).x} ${k.at(1, 0.85).y + 1} L${k.at(2, 0.8).x} ${k.at(2, 0.8).y - 1} L${k.at(2, 0.15).x} ${k.at(2, 0.15).y} Z" fill="#fff" opacity=".9"/>`
      + `<path d="M${k.at(4, 0).x - 4} ${kl.y - 6} Q${kl.x} ${kl.y + 14} ${k.at(4, 1).x + 6} ${kl.y - 6} Z" fill="#b5713a" ${O}/>`
      + k.kana({ col: { 3: '#7a4a22', 4: '#7a4a22' } }) + `<path d="M${m.x} ${m.y} l7 -3 l-6 -3 z" fill="#e2453c" ${O}/>`); } },
  // A cougar's hind leg, bent and ready to pounce. / A grasshopper: its bent back leg.
  'く': {
    en: (k) => { const hip = k.at(1, 0), paw = k.at(1, 1);
      return card('sand', S.ground(90, '#f3c98b') + `<ellipse cx="${hip.x + 14}" cy="${hip.y - 6}" rx="30" ry="15" fill="#e3a25a" ${O} transform="rotate(-18 ${hip.x + 14} ${hip.y - 6})"/>`
        + `<path d="M${hip.x - 12} ${hip.y - 6} q-14 -2 -16 -12" fill="none" stroke="#e3a25a" stroke-width="4" stroke-linecap="round"/>`
        + k.kana({ col: { 1: '#d08f45' }, w: 9 }) + `<ellipse cx="${paw.x + 3}" cy="${paw.y + 2}" rx="6" ry="3.4" fill="#d08f45" ${O}/>`
        + `<path d="M${paw.x + 6} ${paw.y + 4} l2 2 M${paw.x + 3} ${paw.y + 5} l1 2.4" ${O}/>` + S.swoosh(paw.x - 4, paw.y - 8, -2.4, 9)); },
    ru: (k) => { const hip = k.at(1, 0), a = Math.atan2(-1, 2);
      const hx = hip.x + Math.cos(a) * 18, hy = hip.y + Math.sin(a) * 18;
      return card('grass', S.ground(90) + `<ellipse cx="${hip.x + 6}" cy="${hip.y - 3}" rx="16" ry="7" fill="#7cc95a" ${O} transform="rotate(${deg(a)} ${hip.x + 6} ${hip.y - 3})"/>`
        + `<circle cx="${hx}" cy="${hy}" r="5.5" fill="#7cc95a" ${O}/>` + S.eye(hx + 1.5, hy - 1, 1)
        + `<path d="M${hx + 2} ${hy - 5} q2 -10 12 -12 M${hx} ${hy - 5} q-2 -9 4 -14" fill="none" ${O}/>` + k.kana({ col: { 1: '#3f9a2e' }, w: 6 })); },
  },
  // Two kendo swords: one plain, one with its guard (the bar) and a bent tip.
  'け': { en: (k) => { const g = k.at(3, 0.2);
    return card('lilac', k.kana({ col: { 1: '#d9b26a', 2: '#e2a93b', 3: '#aab4c8' } }) + k.part(3, 0, 0.16, '#5a3a24', 6.6)
      + [0.3, 0.6].map((t) => { const q = k.at(1, t); return `<path d="M${q.x - 3.2} ${q.y} h6.4" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`; }).join('')
      + `<ellipse cx="${g.x}" cy="${g.y}" rx="6.5" ry="2.4" fill="#e2a93b" ${O}/>`
      + S.twinkles([[k.at(3, 0.7).x + 4, k.at(3, 0.7).y, 3.4], [k.at(3, 0.45).x - 4, k.at(3, 0.45).y, 2.2]], '#ffffff')); } },
  // Two koi fish swimming, one above the other.
  'こ': { en: (k) => {
    const fish = (i: number, fill: string, spot: string) => { const t = k.at(i, 0), h = k.at(i, 0.86), f = k.at(i, 0.5);
      return S.tail(t.x, t.y, t.a, 9, fill) + k.stroke(i, fill, 11) + `<circle cx="${f.x}" cy="${f.y - 1}" r="2.6" fill="${spot}"/>` + S.eye(h.x, h.y - 1.6, 1.1)
        + `<path d="M${f.x - 2} ${f.y + 4} l-3 4" ${O}/>`; };
    return card('sea', S.waves(18, '#a9e2f2') + `<circle cx="20" cy="50" r="2" fill="#fff" ${O}/><circle cx="16" cy="44" r="1.3" fill="#fff" ${O}/>`
      + k.kana({ w: 11, col: { 1: '#fff', 2: '#fff' } }) + fish(1, '#ff7a45', '#fff') + fish(2, '#f6f1ff', '#ff7a45'));
  } },
  // き with one bar fewer: a little sailboat with a single yard.
  'さ': { en: (k) => { const y = k.at(1, 0.15), y2 = k.at(1, 0.95), m = k.at(2, 0.05), h0 = k.at(3, 0), h1 = k.at(3, 1);
    return card('sea', S.waves(78) + `<path d="M${y.x + 4} ${y.y + 2} L${y2.x - 2} ${y2.y + 1} L${k.at(2, 0.85).x} ${k.at(2, 0.85).y} Z" fill="#fff" opacity=".92"/>`
      + `<path d="M${h0.x - 2} ${h0.y - 4} Q${(h0.x + h1.x) / 2} ${h1.y + 12} ${h1.x + 6} ${h1.y - 5} Z" fill="#c07a3e" ${O}/>`
      + k.kana({ col: { 1: '#7a4a22', 2: '#7a4a22', 3: '#7a4a22' } }) + `<path d="M${m.x} ${m.y} l-8 -2 l7 -4 z" fill="#e2453c" ${O}/>` + S.cloud(80, 22, 8)); } },
  // A sheep herder's crook, turned upside down. / A chinchilla's tail: it hangs down and curls up.
  'し': {
    en: (k) => { const e = k.at(1, 1);
      return card('grass', S.ground(84) + k.kana({ col: { 1: '#9a6232' }, w: 6.5 }) + S.sheep(e.x - 4, e.y - 18, 14) + S.cloud(22, 22, 8)); },
    ru: (k) => { const t = k.at(1, 0);
      return card('lilac', `<ellipse cx="${t.x + 12}" cy="${t.y - 8}" rx="22" ry="14" fill="#b9b4c8" ${O}/><circle cx="${t.x + 28}" cy="${t.y - 16}" r="9" fill="#c8c3d6" ${O}/>`
        + `<circle cx="${t.x + 31}" cy="${t.y - 26}" r="5" fill="#d9d4e6" ${O}/>` + S.eye(t.x + 31, t.y - 16, 1.2)
        + k.stroke(1, '#fff', 15) + k.stroke(1, '#a8a2ba', 12) + k.stroke(1, '#d6d1e3', 5)); },
  },
  // A swing: the rope loops once round the branch and hangs down. / A bag on a hanger: the handle's loop round the bar.
  'す': {
    en: (k) => { const e = k.at(2, 1), b0 = k.at(1, 0), b1 = k.at(1, 1);
      return card('sky', S.ground(90) + k.kana({ col: { 1: '#8a5a2b', 2: '#d9b26a' }, w: 5.5 })
        + `<circle cx="${b1.x - 4}" cy="${b1.y - 5}" r="4" fill="#6cc25a" ${O}/><circle cx="${b0.x + 6}" cy="${b0.y - 4}" r="3.4" fill="#6cc25a" ${O}/>`
        + `<rect x="${e.x - 9}" y="${e.y}" width="16" height="4" rx="1.5" fill="#b5713a" ${O}/>` + S.face(e.x, e.y - 7, 5.5, 'grin')); },
    ru: (k) => { const e = k.at(2, 1);
      return card('rose', k.kana({ col: { 1: '#8f8aa3', 2: '#c2683c' }, w: 5.5 })
        + `<path d="M${e.x - 13} ${e.y} h24 l-3 16 h-18 z" fill="#e86a8a" ${O}/><path d="M${e.x - 13} ${e.y + 5} h24" ${O}/>`); },
  },
  // A table set for one: a long top, a short leg, and a leg bent into a foot.
  'せ': { en: (k) => { const top = k.at(1, 0.62);
    return card('room', `<path d="M0 84 H100 V100 H0Z" fill="#e6c49a"/>` + k.kana({ col: { 1: '#a0652e', 2: '#a0652e', 3: '#a0652e' }, w: 6.8 })
      + `<ellipse cx="${top.x - 14}" cy="${top.y - 3.5}" rx="9" ry="2.4" fill="#fff" ${O}/><circle cx="${top.x - 14}" cy="${top.y - 5}" r="3" fill="#ff8a5c" ${O}/>`
      + `<path d="M${top.x + 9} ${top.y - 3} v-7 h6 v7" fill="#9ad8f0" ${O}/>`); } },
  // Soda poured from high up: a zigzag stream, then a swirl in the glass.
  'そ': { en: (k) => { const st = k.at(1, 0), lo = k.at(1, 0.78);
    return card('peach', S.glass(lo.x - 22, lo.x + 24, lo.y - 14, 92) + `<path d="M${lo.x - 19} ${lo.y + 2} L${lo.x - 17.5} 91 H${lo.x + 20.5} L${lo.x + 22} ${lo.y + 2}Z" fill="#ffb347" opacity=".55"/>`
      + k.kana({ col: { 1: '#ff9a2b' } }) + `<rect x="${st.x - 16}" y="${st.y - 14}" width="13" height="7" rx="2" fill="#7fd36a" ${O} transform="rotate(25 ${st.x - 10} ${st.y - 10})"/>`
      + [[lo.x - 8, 84], [lo.x + 10, 80], [lo.x + 2, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff" ${O}/>`).join('')); } },
  // A tall signpost (十) with two koi (こ) beside it.
  'た': { en: (k) => { const sg = k.at(1, 0.5);
    const fish = (i: number, fill: string) => { const t = k.at(i, 0), h = k.at(i, 0.85); return S.tail(t.x, t.y, t.a, 6, fill) + k.stroke(i, fill, 8) + S.eye(h.x, h.y - 1, .9); };
    return card('sea', S.waves(26, '#a9e2f2') + `<rect x="${sg.x - 16}" y="${sg.y - 6}" width="28" height="11" rx="2" fill="#e9c27a" ${O}/>`
      + k.kana({ col: { 1: '#8a5a2b', 2: '#8a5a2b' }, skip: [3, 4] }) + fish(3, '#ff7a45') + fish(4, '#f6f1ff')); } },
  // A 5 with its top crossed - count to five and say 'cheese'!
  'ち': { en: (k) => { const c = k.at(2, 0.7);
    return card('sky', k.kana({ col: { 1: '#e2453c', 2: '#3e7bd6' } }) + [0, 1, 2, 3, 4].map((i) => S.star(20 + i * 7.5, 14, 2.8)).join('')
      + `<circle cx="${c.x - 6}" cy="${c.y - 12}" r="1.6" fill="${INK}"/><circle cx="${c.x + 6}" cy="${c.y - 13}" r="1.6" fill="${INK}"/>`
      + S.burst(84, 20, 9, '#ffd34d', 8)); } },
  // A zucchini lying on its side.
  'つ': { en: (k) => { const st = k.at(1, 0), en = k.at(1, 1);
    return card('grass', S.ground(88) + k.stroke(1, '#fff', 18) + k.stroke(1, '#3f9a2e', 15) + k.stroke(1, '#6cc25a', 7) + k.part(1, 0.15, 0.85, '#a8e08a', 2)
      + `<path d="M${st.x} ${st.y} l-5 -3" stroke="#7a5a2b" stroke-width="3" stroke-linecap="round"/>` + `<circle cx="${en.x - 2}" cy="${en.y + 2}" r="4" fill="#ffd34d" ${O}/>`); } },
  // A capital T with its leg bent back.
  'て': { en: (k) => { const a = k.at(1, 0), mid = k.at(1, 0.55), e = k.at(1, 1);
    return card('lilac', `<path d="M${a.x} ${a.y} H${a.x + 52} M${mid.x + 12} ${a.y} V${e.y + 2}" stroke="#c7b8f2" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 4"/>`
      + k.kana({ col: { 1: '#6b3fd6' } }) + `<path d="M${mid.x + 20} ${mid.y + 4} q-2 12 -12 14" fill="none" stroke="#ff5d8f" stroke-width="2" stroke-linecap="round"/><path d="M${mid.x + 6} ${mid.y + 16} l3 4 l2 -5" fill="none" stroke="#ff5d8f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`); } },
  // A toad's open mouth catching a fly - the short stroke.
  'と': { en: (k) => { const f = k.at(1, 0.5), m = k.at(2, 0.45);
    return card('grass', S.ground(88) + `<ellipse cx="${m.x - 4}" cy="${m.y + 4}" rx="22" ry="17" fill="#8fd16a" ${O}/>`
      + `<circle cx="${m.x - 12}" cy="${m.y - 12}" r="5.5" fill="#8fd16a" ${O}/><circle cx="${m.x + 2}" cy="${m.y - 13}" r="5.5" fill="#8fd16a" ${O}/>` + S.eye(m.x - 12, m.y - 12, 1.4) + S.eye(m.x + 2, m.y - 13, 1.4)
      + k.kana({ col: { 1: INK, 2: '#c2384f' } }) + S.fly(f.x, f.y)); } },
  // A cross, a tick and a knot below - tie a knot so you don't forget.
  'な': { en: (k) => { const kn = k.at(3, 0.72);
    return card('rose', k.kana({ col: { 3: '#e2453c' } }) + k.part(3, 0.55, 1, '#ff7a6b', 3) + `<circle cx="${kn.x}" cy="${kn.y}" r="4" fill="#e2453c" ${O}/>`
      + S.twinkles([[84, 18, 3.4], [16, 84, 2.6]], '#ff9db5')); } },
  // A niche: a pillar with two shelves (こ) beside it.
  'に': { en: (k) => { const a = k.at(2, 0), b = k.at(3, 1);
    return card('room', `<rect x="${a.x - 6}" y="${a.y - 14}" width="${b.x - a.x + 14}" height="${b.y - a.y + 22}" rx="12" fill="#e9cfae" ${O}/>`
      + k.kana({ col: { 1: '#9b93ad', 2: '#a0652e', 3: '#a0652e' }, w: 6.6 })
      + `<path d="M${a.x + 10} ${a.y - 3} q-1 -9 4 -10 q5 1 4 10 z" fill="#5ec8ff" ${O}/>` + `<rect x="${b.x - 22}" y="${b.y - 12}" width="5" height="9" fill="#e2453c" ${O}/><rect x="${b.x - 16}" y="${b.y - 11}" width="5" height="8" fill="#ffd34d" ${O}/>`); } },
  // Noodles twirled round chopsticks - with a loop at the end (め has none).
  'ぬ': { en: (k) => { const a = k.at(1, 0), b = k.at(1, 1);
    return card('peach', `<path d="M14 80 Q50 104 86 80 Z" fill="#fff" ${O}/><path d="M14 80 H86" ${O}/>`
      + k.kana({ col: { 1: '#8a5a2b', 2: '#f2c94c' }, w: 6 }) + `<path d="M${a.x + 8} ${a.y - 2} L${b.x + 8} ${b.y}" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/>`
      + `<circle cx="${k.at(2, 0.9).x}" cy="${k.at(2, 0.9).y}" r="5" fill="none" stroke="#e2453c" stroke-width="1.6" stroke-dasharray="2 2"/>`); } },
  // A cat curling its tail round a post - neko means cat.
  'ね': { en: (k) => { const h = k.at(2, 0);
    return card('peach', k.kana({ col: { 1: '#8a5a2b', 2: '#f29a3b' }, w: 6.5 })
      + `<path d="M${h.x - 6} ${h.y - 4} l2 -9 l5 5 l5 -5 l2 9" fill="#f29a3b" ${O}/>` + `<circle cx="${h.x + 2}" cy="${h.y - 1}" r="7" fill="#f29a3b" ${O}/>`
      + S.eye(h.x - .5, h.y - 2, 1) + S.eye(h.x + 4.5, h.y - 2, 1) + `<path d="M${h.x} ${h.y + 2} q2 1.6 4 0" fill="none" ${O}/>`); } },
  // A nought drawn in one swirl, the pen sliding off at the end.
  'の': { en: (k) => { const e = k.at(1, 1);
    return card('lilac', k.kana({ col: { 1: '#4a3a8c' } }) + `<g transform="rotate(35 ${e.x} ${e.y})"><rect x="${e.x - 2.6}" y="${e.y - 26}" width="5.2" height="22" rx="1" fill="#ffd34d" ${O}/><path d="M${e.x - 2.6} ${e.y - 4} L${e.x} ${e.y + 2} L${e.x + 2.6} ${e.y - 4}Z" fill="#f2d2a9" ${O}/><rect x="${e.x - 2.6}" y="${e.y - 29}" width="5.2" height="4" fill="#ff9db5" ${O}/></g>`
      + S.swoosh(e.x - 2, e.y - 6, 0.9, 9)); } },
  // A post and a coat hanger: the cross is the peg, the loop is the coat.
  'は': { en: (k) => { const hk = k.at(3, 0.05), lp = k.at(3, 0.85);
    return card('room', k.kana({ col: { 1: '#8a5a2b', 2: '#8a5a2b', 3: '#3e7bd6' }, w: 6.4 })
      + `<ellipse cx="${lp.x - 4}" cy="${lp.y - 2}" rx="11" ry="7" fill="#3e7bd6" opacity=".35"/>`
      + [0.35, 0.5, 0.65].map((t) => { const q = k.at(3, t); return `<circle cx="${q.x + 4}" cy="${q.y}" r="1.4" fill="#ffd34d" ${O}/>`; }).join('')
      + `<path d="M${hk.x} ${hk.y + 2} q-5 -4 0 -8" fill="none" stroke="${INK}" stroke-width="1.6"/>`); } },
  // A heavy hammock sagging between two trees. / A sly smile, ear to ear.
  'ひ': {
    en: (k) => { const a = k.at(1, 0), b = k.at(1, 1), lo = k.at(1, 0.45);
      return card('grass', S.ground(90) + S.tree(a.x - 4, 90, 14) + S.tree(b.x + 4, 90, 14) + k.kana({ col: { 1: '#c98a3e' }, w: 6.5 })
        + S.face(lo.x, lo.y - 8, 6, 'calm') + `<path d="M${lo.x + 8} ${lo.y - 4} q6 -6 12 -4" fill="none" ${O}/>`
        + `<text x="${lo.x + 6}" y="${lo.y - 20}" font-size="7" font-weight="700" fill="#6b3fd6" font-family="sans-serif">z</text>`); },
    ru: (k) => { const lo = k.at(1, 0.45), a = k.at(1, 0), b = k.at(1, 1);
      return card('peach', `<circle cx="${lo.x}" cy="${lo.y - 8}" r="38" fill="#ffd9bd" ${O}/>`
        + `<path d="M${lo.x - 16} ${lo.y - 30} q5 -4 10 0 M${lo.x + 6} ${lo.y - 30} q5 -4 10 0" fill="none" ${Ow(2)}/>`
        + `<ellipse cx="${a.x - 8}" cy="${a.y + 4}" rx="5" ry="8" fill="#ffc29a" ${O}/><ellipse cx="${b.x + 8}" cy="${b.y + 4}" rx="5" ry="8" fill="#ffc29a" ${O}/>`
        + k.kana({ col: { 1: '#c2384f' } })); },
  },
  // A footballer celebrating: head, body and both arms flung out.
  'ふ': { en: (k) => { const h = k.at(1, 0.5);
    return card('grass', S.ground(88, '#8fd16a') + k.kana({ col: { 2: '#e2453c', 3: '#ffdcbf', 4: '#ffdcbf' }, skip: [1], w: 7 }) + S.face(h.x, h.y, 7, 'grin')
      + `<circle cx="20" cy="82" r="6" fill="#fff" ${O}/><path d="M17 79 l3 2 l3 -2 M20 81 v4" ${O}/>` + S.twinkles([[14, 20, 3], [86, 16, 3], [88, 48, 2]], '#ffd34d')); } },
  // A little hill - a hen walks up and over. / A little hill: up, then slide down - he-hey!
  'へ': {
    en: (k) => { const top = k.at(1, 0.18), sl = k.at(1, 0.6);
      return card('sky', `<path d="${smooth(k.s[0])} V100 H${k.at(1, 0).x} Z" fill="#9fdc7c"/>` + k.kana({ col: { 1: '#3f9a2e' } }) + S.hen(sl.x - 2, sl.y - 10, 12, 38) + S.cloud(24, 22, 8) + S.sun(82, 20, 6)); },
    ru: (k) => { const sl = k.at(1, 0.62);
      return card('snow', `<path d="${smooth(k.s[0])} V100 H${k.at(1, 0).x} Z" fill="#fff"/>` + k.kana({ col: { 1: '#7aa7e0' } })
        + `<g transform="rotate(42 ${sl.x} ${sl.y})"><rect x="${sl.x - 9}" y="${sl.y - 6}" width="18" height="3.5" rx="1.5" fill="#e2453c" ${O}/></g>` + S.face(sl.x - 2, sl.y - 14, 5.5, 'grin') + S.swoosh(sl.x - 6, sl.y - 10, 0.75, 10)); },
  },
  // は with a shelf on top for the hat: hold my hat.
  'ほ': { en: (k) => { const sh = k.at(2, 0.5), lp = k.at(4, 0.85);
    return card('room', k.kana({ col: { 1: '#8a5a2b', 2: '#8a5a2b', 3: '#8a5a2b', 4: '#3e7bd6' }, w: 6.2 }) + S.hat(sh.x, sh.y - 3.5, 8, 0, '#e2453c')
      + `<ellipse cx="${lp.x - 4}" cy="${lp.y - 2}" rx="11" ry="7" fill="#3e7bd6" opacity=".35"/>`); } },
  // A marionette's cross with two bars, and the string looping below.
  'ま': { en: (k) => { const b1 = k.at(2, 1), b0 = k.at(1, 1);
    const px = b1.x + 6, py = 70;
    return card('lilac', `<path d="M${b0.x} ${b0.y} L${px + 3} ${py - 6} M${b1.x} ${b1.y} L${px - 2} ${py + 6}" stroke="${INK}" stroke-width=".7" opacity=".6"/>`
      + k.kana({ col: { 1: '#a0652e', 2: '#a0652e', 3: '#e2453c' }, w: 6 }) + S.face(px, py - 8, 5, 'grin') + `<path d="M${px - 4} ${py - 3} h8 l2 10 h-12 z" fill="#5ec8ff" ${O}/>`); } },
  // A river meanders in a loop, runs on, and a little bridge crosses it.
  'み': { en: (k) => card('grass', k.stroke(1, '#fff', 14) + k.stroke(1, '#4aa8e0', 11) + k.stroke(1, '#9fdcf7', 3.5)
    + k.stroke(2, '#fff', 10) + k.stroke(2, '#a0652e', 7) + k.stroke(2, '#e0b070', 2) + S.tree(14, 90, 8) + S.tree(88, 34, 7)) },
  // A leash looped round a post, and a mooching fly (the dot) beside it.
  'む': { en: (k) => { const e = k.at(2, 1), d = k.at(3, 0.5);
    return card('grass', S.ground(88) + k.kana({ col: { 1: '#8a5a2b', 2: '#e2453c', 3: INK } }) + S.fly(d.x, d.y)
      + `<ellipse cx="${e.x + 2}" cy="${e.y + 8}" rx="8" ry="6.5" fill="#d9a066" ${O}/><path d="M${e.x - 4} ${e.y + 4} l-3 6 l5 -2 z M${e.x + 8} ${e.y + 4} l3 6 l-5 -2 z" fill="#b07a45" ${O}/>`
      + S.eye(e.x - 1, e.y + 7, .9) + S.eye(e.x + 5, e.y + 7, .9) + `<circle cx="${e.x + 2}" cy="${e.y + 11}" r="1.4" fill="${INK}"/>`); } },
  // め sounds like 目, eye: an eye with a lash across it.
  'め': { en: (k) => { const pts = k.s[1].slice(Math.floor(k.s[1].length * .35)); const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    return card('sky', `<ellipse cx="${cx}" cy="${cy}" rx="17" ry="15" fill="#fff"/><circle cx="${cx + 1}" cy="${cy}" r="9" fill="#4a8fe0" ${O}/><circle cx="${cx + 1}" cy="${cy}" r="4.5" fill="${INK}"/><circle cx="${cx + 4}" cy="${cy - 3}" r="2" fill="#fff"/>`
      + k.kana({ col: { 1: '#6b3fd6', 2: INK } })); } },
  // A fishhook with two worms on it: more bait, more fish.
  'も': { en: (k) => { const w1 = k.at(2, 1), w2 = k.at(3, 1), e = k.at(1, 1);
    return card('sea', S.waves(12, '#a9e2f2') + k.kana({ col: { 1: '#8f98ad', 2: '#ff8fa8', 3: '#ff8fa8' } }) + S.eye(w1.x - 1, w1.y - 1, .8) + S.eye(w2.x - 1, w2.y - 1, .8)
      + `<path d="M${e.x} ${e.y} l-2 6" stroke="#8f98ad" stroke-width="3" stroke-linecap="round"/>` + S.fish(82, 74, 18, 200, '#ffb347')); } },
  // A yacht: the curved sail, a little flag, and the mast.
  'や': { en: (k) => { const m0 = k.at(3, 0), m1 = k.at(3, 1), s0 = k.at(1, 0), s1 = k.at(1, 1);
    return card('sea', S.waves(80) + `<path d="${smooth(k.s[0])} L${m1.x} ${m1.y - 6} Z" fill="#fff" opacity=".95"/>`
      + `<path d="M${m1.x - 18} ${m1.y - 6} H${m1.x + 16} l-6 9 H${m1.x - 12} Z" fill="#e2453c" ${O}/>` + k.kana({ col: { 1: '#3e7bd6', 2: '#e2453c', 3: '#7a4a22' } }) + S.sun(84, 18, 5)); } },
  // On bathhouse curtains in Japan: ゆ, hot water - a tub with the steam rising through it.
  'ゆ': { en: (k) => { const lp = k.at(1, 0.75);
    return card('room', `<path d="M0 0 H100 V14 H0 Z" fill="#3a5fa8"/><path d="M33 0 V14 M66 0 V14" stroke="#fff" stroke-width="1.4"/>`
      + `<circle cx="${lp.x - 2}" cy="${lp.y + 4}" r="15" fill="#9fdcf7" opacity=".7"/>` + k.kana({ col: { 1: '#a0652e', 2: '#f2f2f2' }, w: 6.6 }) + k.part(2, 0, 1, '#cfc7dc', 2.4)
      + [0, 1].map((i) => `<path d="M${30 + i * 40} 40 q-4 -5 0 -10 q4 -5 0 -10" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>`).join('')); } },
  // A yoga pose: arm out to the side, one leg folded into a loop.
  'よ': { en: (k) => { const h = k.at(2, 0);
    return card('mint', `<rect x="14" y="86" width="72" height="5" rx="2.5" fill="#b9a3ff" ${O}/>` + k.kana({ col: { 1: '#ffdcbf', 2: '#3aa88f' }, w: 7 }) + S.face(h.x, h.y - 6, 6, 'calm')
      + S.twinkles([[18, 22, 3], [84, 20, 2.4]], '#7fd6b8')); } },
  // A rabbit sitting down, one ear sticking up.
  'ら': { en: (k) => { const top = k.at(2, 0), c = k.at(2, 0.7);
    return card('grass', S.ground(88) + `<ellipse cx="${c.x - 4}" cy="${c.y - 8}" rx="17" ry="14" fill="#fff"/>` + k.kana({ col: { 1: '#ff9db5', 2: '#b9a9c9' }, w: 6.5 })
      + `<circle cx="${top.x + 8}" cy="${top.y + 6}" r="7" fill="#fff" ${O}/>` + S.eye(top.x + 10, top.y + 5, .9) + `<circle cx="${top.x + 14}" cy="${top.y + 8}" r="1.2" fill="#ff9db5"/>`
      + `<circle cx="${c.x - 20}" cy="${c.y + 2}" r="4" fill="#fff" ${O}/>`); } },
  // Two reeds, one taller and bending in the wind. / Two rice stalks, one taller and bending.
  'り': {
    en: (k) => { const a = k.at(1, 0), b = k.at(2, 0);
      return card('sky', S.ground(90) + k.kana({ col: { 1: '#5bb04a', 2: '#5bb04a' }, w: 5 }) + `<rect x="${a.x - 2.6}" y="${a.y - 12}" width="5.2" height="14" rx="2.6" fill="#8a5a2b" ${O}/><rect x="${b.x - 2.8}" y="${b.y - 14}" width="5.6" height="16" rx="2.8" fill="#8a5a2b" ${O}/>`
        + S.swoosh(84, 40, Math.PI, 10, INK, 3)); },
    ru: (k) => { const a = k.at(1, 0), b = k.at(2, 0);
      return card('sand', S.ground(90, '#e7c77a') + k.kana({ col: { 1: '#9bbf3a', 2: '#9bbf3a' }, w: 4.5 })
        + [[a.x, a.y], [b.x, b.y]].map(([x, y]) => [0, 1, 2, 3].map((i) => S.drop(x + (i % 2 ? 3 : -3), y + i * 5 - 4, 3, '#f2c94c', i % 2 ? 30 : -30)).join('')).join('')); },
  },
  // A rooster's curled tail - る ends in a loop, ろ doesn't. / A pen's flourish with a loop at the bottom.
  'る': {
    en: (k) => { const h = k.at(1, 0), lp = k.at(1, 0.93);
      return card('peach', k.kana({ col: { 1: '#e2453c' } }) + `<circle cx="${h.x - 2}" cy="${h.y - 2}" r="6" fill="#fff" ${O}/><path d="M${h.x - 6} ${h.y - 7} q2 -6 5 -2 q2 -5 5 0" fill="#e2453c" ${O}/>`
        + `<path d="M${h.x - 8} ${h.y - 2} l-5 1.6 l5 1.6 z" fill="#f2a93b" ${O}/>` + S.eye(h.x - 3, h.y - 3, .9)
        + [-30, 0, 30].map((a) => `<path d="M${lp.x} ${lp.y} q${Math.cos((a - 90) * Math.PI / 180) * 10} ${Math.sin((a - 90) * Math.PI / 180) * 10 - 4} ${Math.cos((a - 60) * Math.PI / 180) * 14} ${Math.sin((a - 60) * Math.PI / 180) * 14}" fill="none" stroke="#3aa88f" stroke-width="2.4" stroke-linecap="round"/>`).join('')); },
    ru: (k) => { const e = k.at(1, 1);
      return card('lilac', k.kana({ col: { 1: '#3a5fa8' } }) + `<g transform="rotate(40 ${e.x} ${e.y})"><path d="M${e.x - 3} ${e.y - 24} h6 v18 l-3 7 l-3 -7 z" fill="#2d2346"/><path d="M${e.x - 3} ${e.y - 6} l3 7 l3 -7 z" fill="#ffd34d" ${O}/></g>`); },
  },
  // A post and a referee's leg kicking out. / A post and a rugby player's leg kicking the ball.
  'れ': {
    en: (k) => { const e = k.at(2, 1);
      return card('grass', S.ground(88, '#8fd16a') + k.kana({ col: { 1: '#8a5a2b', 2: '#2d2346' } }) + [0.55, 0.7, 0.85].map((t) => { const q = k.at(2, t); return `<circle cx="${q.x}" cy="${q.y}" r="3.1" fill="#fff"/>`; }).join('')
        + `<ellipse cx="${e.x + 4}" cy="${e.y + 1}" rx="6" ry="3.4" fill="${INK}"/><circle cx="${e.x + 14}" cy="${e.y - 12}" r="6" fill="#fff" ${O}/><path d="M${e.x + 11} ${e.y - 14} l3 2 l3 -2 M${e.x + 14} ${e.y - 12} v4" ${O}/>`); },
    ru: (k) => { const e = k.at(2, 1);
      return card('grass', S.ground(88, '#8fd16a') + k.kana({ col: { 1: '#8a5a2b', 2: '#3e7bd6' } })
        + `<ellipse cx="${e.x + 4}" cy="${e.y + 1}" rx="6" ry="3.4" fill="${INK}"/><ellipse cx="${e.x + 15}" cy="${e.y - 14}" rx="8" ry="5" fill="#a0652e" ${O} transform="rotate(-30 ${e.x + 15} ${e.y - 14})"/>` + S.swoosh(e.x + 8, e.y - 6, -0.9, 8)); },
  },
  // A road that zigzags, then swings round - no loop (that's る).
  'ろ': { en: (k) => { const e = k.at(1, 1);
    return card('grass', k.stroke(1, '#fff', 15) + k.stroke(1, '#8f8aa3', 12) + `<path d="${smooth(k.s[0])}" fill="none" stroke="#fff" stroke-width="1.3" stroke-dasharray="3 3"/>`
      + `<rect x="${e.x - 4}" y="${e.y - 5}" width="10" height="6" rx="2" fill="#e2453c" ${O}/><circle cx="${e.x - 2}" cy="${e.y + 1.6}" r="1.6" fill="${INK}"/><circle cx="${e.x + 4}" cy="${e.y + 1.6}" r="1.6" fill="${INK}"/>` + S.tree(86, 40, 7)); } },
  // A post and a round belly waddling past - no curl (that's ね). / A post and a vase's round side.
  'わ': {
    en: (k) => { const top = k.at(2, 0.35), lo = k.at(2, 0.75), c = k.mid(2, 0.45, 1);
      return card('snow', `<ellipse cx="${c.x}" cy="${c.y + 2}" rx="14" ry="15" fill="#fff" ${O}/>` + k.kana({ col: { 1: '#8a5a2b', 2: '#2d2346' } })
        + S.eye(top.x - 2, top.y + 4, 1.1) + `<path d="M${top.x + 4} ${top.y + 6} l6 2 l-6 2 z" fill="#f2a93b" ${O}/>` + `<path d="M${lo.x - 12} ${lo.y + 6} l-4 4 h6 z M${lo.x + 2} ${lo.y + 6} l-2 5 h6 z" fill="#f2a93b" ${O}/>`); },
    ru: (k) => { const lo = k.at(2, 0.75), top = k.at(2, 0.3), c = k.mid(2, 0.45, 1);
      return card('sand', `<ellipse cx="${c.x}" cy="${c.y + 2}" rx="14" ry="15" fill="#e0905a" ${O}/>` + k.kana({ col: { 1: '#8a5a2b', 2: '#b5532e' } })
        + `<path d="M${c.x - 7} ${c.y - 3} h12" stroke="#fff" stroke-opacity=".35" stroke-width="3"/><path d="M${top.x} ${top.y} q-4 -12 4 -18" fill="none" stroke="#3f9a2e" stroke-width="2"/><circle cx="${top.x + 4}" cy="${top.y - 19}" r="4" fill="#ff9db5" ${O}/>`); },
  },
  // Someone slipping, arms flailing: 'whoa!'
  'を': { en: (k) => { const h = k.at(2, 0), f = k.at(3, 1);
    return card('sky', S.ground(90) + k.kana({ col: { 1: '#ffdcbf', 2: '#e2453c', 3: '#3e7bd6' }, w: 6.6 }) + S.face(h.x + 2, h.y - 6, 6, 'o')
      + `<path d="M${f.x - 10} ${f.y + 6} q6 -8 12 -2 q-2 4 -12 2" fill="#ffd34d" ${O}/>` + S.swoosh(k.at(1, 0).x - 2, k.at(1, 0).y, Math.PI * 0.85, 8) + S.swoosh(k.at(1, 1).x + 2, k.at(1, 1).y, 0.3, 8)); } },
  // A swoop down and a kick up: a hummed 'nnn' - the only kana with no vowel.
  'ん': { en: (k) => card('lilac', k.kana({ col: { 1: '#6b3fd6' } }) + S.note(76, 30, 8) + S.note(86, 50, 6, '#ff5d8f') + S.note(22, 26, 6, '#3aa88f') + S.swoosh(k.at(1, 1).x, k.at(1, 1).y, -1.1, 9)) },
  // ── katakana ──
  // An axe over the shoulder: the head bent at the top, the handle curving down.
  'ア': { en: (k) => { const h = k.at(1, 0.8);
    return card('peach', k.kana({ col: { 1: '#8f98ad', 2: '#a0652e' }, w: 6.6 }) + `<path d="M${h.x - 4} ${h.y - 12} q14 2 12 16 l-10 -4 z" fill="#c9d1e0" ${O}/>`); } },
  // The 'person' radical 亻: someone leaning on a wall - ee, tired.
  'イ': { en: (k) => { const h = k.at(1, 0); const wx = k.at(2, 0).x;
    return card('sand', `<rect x="${wx + 3}" y="10" width="40" height="80" fill="#e8b48a"/>` + [20, 34, 48, 62, 76].map((y, i) => `<path d="M${wx + 3} ${y} H${wx + 43} M${wx + 14 + (i % 2) * 10} ${y - 14} v14" stroke="#c98a5e" stroke-width="1"/>`).join('')
      + k.kana({ col: { 1: '#3e7bd6', 2: '#9b7a5e' } }) + S.face(h.x - 4, h.y - 4, 6.5, 'calm', '#ffdcbf', -30) + S.drop(h.x - 12, h.y - 10, 2.6, '#9fdcf7')); } },
  // う made angular: a roof (宀) with a chimney - 'oo, a cosy house'.
  'ウ': { en: (k) => { const r0 = k.at(3, 0), r1 = k.at(3, 0.32);
    return card('sky', S.ground(88) + `<rect x="${r0.x + 4}" y="${r0.y + 10}" width="${r1.x - r0.x - 22}" height="${86 - r0.y - 10}" fill="#ffe2b8" ${O}/>`
      + `<rect x="${(r0.x + r1.x) / 2 - 12}" y="64" width="10" height="22" rx="1" fill="#a0652e" ${O}/><rect x="${r0.x + 8}" y="${r0.y + 16}" width="10" height="9" fill="#9fdcf7" ${O}/>`
      + k.kana({ col: { 1: '#c2384f', 2: '#c2384f', 3: '#c2384f' }, w: 6.6 }) + `<path d="M52 10 q-4 -4 0 -8" fill="none" stroke="#b9b4c8" stroke-width="2" stroke-linecap="round"/>`); } },
  // The kanji 工, craft: a steel beam for an engineer.
  'エ': { en: (k) => card('sky', k.kana({ col: { 1: '#7d8aa3', 2: '#7d8aa3', 3: '#7d8aa3' }, w: 8 }) + [[34, 26], [66, 26], [30, 76], [70, 76]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`).join('')
    + `<path d="M68 ${k.at(3, 0.85).y - 5} a9 8 0 0 1 18 0 z" fill="#ffd34d" ${O}/><path d="M65 ${k.at(3, 0.85).y - 5} h24" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` + S.cloud(22, 22, 7)) },
  // The left half of お: a cross with a leg kicking out - 'oh!'
  'オ': { en: (k) => { const h = k.at(2, 0), e = k.at(3, 1);
    return card('grass', S.ground(90) + k.kana({ col: { 1: '#ffdcbf', 2: '#e2453c', 3: '#3e7bd6' }, w: 6.6 }) + S.face(h.x, h.y - 5, 6, 'o')
      + `<circle cx="${e.x - 8}" cy="${e.y + 8}" r="5" fill="#fff" ${O}/>` + S.swoosh(e.x - 2, e.y + 2, 2.4, 8)); } },
  // か without the spark: just power, 力 - karate.
  'カ': { en: (k) => { const b = k.at(2, 0.35);
    return card('peach', k.kana({ col: { 1: '#3a2f6b', 2: '#3a2f6b' } }) + S.burst(k.at(1, 1).x + 4, k.at(1, 1).y - 4, 8, '#ffb020', 8) + S.burst(b.x - 22, b.y + 18, 5, '#ff5d8f', 6)
      + S.swoosh(k.at(1, 0).x - 4, k.at(1, 0).y - 2, -0.3, 10)); } },
  // き without the keel: just the mast with two yards.
  'キ': { en: (k) => { const m = k.at(3, 0);
    return card('sea', S.waves(84) + `<path d="M${k.at(1, 0.1).x} ${k.at(1, 0.1).y + 2} L${k.at(1, 0.9).x} ${k.at(1, 0.9).y + 2} L${k.at(2, 0.9).x} ${k.at(2, 0.9).y - 2} L${k.at(2, 0.1).x} ${k.at(2, 0.1).y - 2} Z" fill="#fff"/>`
      + k.kana({ col: { 1: '#7a4a22', 2: '#7a4a22', 3: '#7a4a22' } }) + `<path d="M${m.x} ${m.y} l8 -3 l-7 -3 z" fill="#e2453c" ${O}/>`); } },
  // The cougar's bent leg (く) with a paw raised on top. / A grasshopper's leg (く) with a claw on top.
  'ク': {
    en: (k) => card('sand', S.ground(90, '#f3c98b') + k.kana({ col: { 1: '#b8742e', 2: '#d08f45' }, w: 8 }) + `<ellipse cx="${k.at(1, 1).x}" cy="${k.at(1, 1).y + 2}" rx="5" ry="3.4" fill="#b8742e" ${O}/>`),
    ru: (k) => card('grass', S.ground(90) + k.kana({ col: { 1: '#2f7a22', 2: '#3f9a2e' }, w: 6 }) + `<path d="M${k.at(1, 1).x} ${k.at(1, 1).y} l-4 4 M${k.at(1, 1).x} ${k.at(1, 1).y} l-5 0" ${Ow(2)}/>`),
  },
  // A short stroke, a guard and a long blade: a kendo sword.
  'ケ': { en: (k) => card('lilac', k.kana({ col: { 1: '#5a3a24', 2: '#e2a93b', 3: '#aab4c8' }, w: 6.4 }) + S.twinkles([[k.at(3, 0.6).x + 5, k.at(3, 0.6).y, 3.2]], '#fff')) },
  // Half a box, open on the left: a corner shelf.
  'コ': { en: (k) => card('room', k.kana({ col: { 1: '#a0652e', 2: '#a0652e' }, w: 7 }) + `<path d="M40 74 l3 -12 h10 l3 12 z" fill="#e0905a" ${O}/><circle cx="48" cy="56" r="6" fill="#6cc25a" ${O}/>`
    + `<rect x="58" y="60" width="5" height="14" fill="#3e7bd6" ${O}/><rect x="64" y="62" width="5" height="12" fill="#ffd34d" ${O}/>`) },
  // A bar on two legs, the right one sagging away - a wobbly table.
  'サ': { en: (k) => card('room', `<path d="M0 86 H100 V100 H0Z" fill="#e6c49a"/>` + k.kana({ col: { 1: '#a0652e', 2: '#a0652e', 3: '#a0652e' }, w: 6.6 })
    + `<path d="M56 34 v-8 h7 v8" fill="#9ad8f0" ${O} transform="rotate(14 60 30)"/>` + S.swoosh(74, 70, 0.6, 8) + `<path d="M80 56 q4 3 0 6 q-4 3 0 6" fill="none" ${O}/>`) },
  // Two dots on the left, the stroke rising: a sheep looking up the hill. / ... a wide smile going up.
  'シ': {
    en: (k) => card('sky', `<path d="${'M' + k.s[2].map((q) => q.join(' ')).join(' L')} V100 H${k.at(3, 0).x} Z" fill="#9fdc7c"/>` 
      + k.kana({ col: { 3: '#3f9a2e' } }) + S.sheep(k.at(3, 0.36).x - 2, k.at(3, 0.36).y - 15, 13) + S.cloud(76, 74, 8)),
    ru: (k) => card('peach', `<circle cx="50" cy="52" r="40" fill="#ffd9bd" ${O}/>` + k.kana({ col: { 1: INK, 2: INK, 3: '#c2384f' } })),
  },
  // Someone striding, the back leg kicking out: swift steps.
  'ス': { en: (k) => { const t = k.at(1, 0.45), a = k.at(1, 1), b = k.at(2, 1);
    return card('grass', S.ground(90) + k.kana({ col: { 1: '#3e7bd6', 2: '#3e7bd6' }, w: 6.6 }) + S.face(t.x - 2, t.y - 14, 6.5, 'grin')
      + `<ellipse cx="${a.x - 2}" cy="${a.y + 2}" rx="5" ry="3" fill="#e2453c" ${O}/><ellipse cx="${b.x + 2}" cy="${b.y + 1}" rx="5" ry="3" fill="#e2453c" ${O}/>` + S.swoosh(14, 50, 0, 8)); } },
  // せ without its short leg: set on one bent leg.
  'セ': { en: (k) => { const t = k.at(1, 0.65);
    return card('room', `<path d="M0 88 H100 V100 H0Z" fill="#e6c49a"/>` + k.kana({ col: { 1: '#a0652e', 2: '#a0652e' }, w: 6.6 })
      + `<ellipse cx="${t.x - 6}" cy="${t.y - 4}" rx="9" ry="2.4" fill="#fff" ${O}/><circle cx="${t.x - 6}" cy="${t.y - 5.5}" r="3" fill="#ff8a5c" ${O}/>`); } },
  // A drop and a long stroke falling from the top.
  'ソ': { en: (k) => card('sky', S.cloud(70, 12, 10) + k.kana({ col: { 2: '#3e7bd6' }, skip: [1] }) + S.drop(k.at(1, 0.5).x, k.at(1, 0.5).y, 7, '#5ec8ff', -25) + S.swoosh(k.at(2, 1).x + 6, k.at(2, 1).y - 4, 2.4, 8)) },
  // ク with a dash inside: a tattoo on its arm.
  'タ': { en: (k) => { const t = k.at(3, 0.5);
    return card('peach', k.kana({ col: { 1: '#e9b48e', 2: '#f2c49e', 3: '#3a5fa8' }, w: 9 }) + `<path d="M${t.x} ${t.y - 9} c-3 -4 -8 0 0 6 c8 -6 3 -10 0 -6z" fill="#e2453c" ${O}/>`); } },
  // Almost the kanji 千, a thousand: a thousand coins - 'chi-ching'!
  'チ': { en: (k) => card('sand', [[24, 84], [24, 80], [24, 76], [76, 84], [76, 80], [76, 76], [76, 72], [84, 86]].map(([x, y]) => S.coin(x, y, 7)).join('') + k.kana({ col: { 1: '#c99a1e', 2: '#c99a1e', 3: '#c99a1e' } })
    + S.twinkles([[86, 20, 3.4], [16, 22, 2.6]], '#ffd34d')) },
  // Two dots on top, the stroke falling: rain dripping off a roof, tsu, tsu.
  'ツ': { en: (k) => card('sky', S.cloud(28, 12, 9) + S.cloud(70, 14, 8) + k.kana({ col: { 3: '#a0652e' }, skip: [1, 2], w: 7 })
    + S.drop(k.at(1, 0.5).x, k.at(1, 0.5).y, 6, '#5ec8ff', -20) + S.drop(k.at(2, 0.5).x, k.at(2, 0.5).y, 6, '#5ec8ff', -15) + S.drop(80, 70, 3.4, '#9fdcf7')) },
  // A telegraph pole: two crossbars and the post bending down.
  'テ': { en: (k) => card('sky', `<path d="M0 34 Q14 40 28 24 M72 24 Q86 40 100 34 M0 52 Q10 56 18 44 M82 44 Q90 56 100 52" fill="none" stroke="${INK}" stroke-width=".9"/>`
    + k.kana({ col: { 1: '#8a5a2b', 2: '#8a5a2b', 3: '#8a5a2b' } }) + [[28, 22], [72, 22], [18, 42], [82, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff" ${O}/>`).join('') + S.bird(10, 34, 8)) },
  // A post with a tow hook sticking out. / A thin post with a twig.
  'ト': {
    en: (k) => { const h = k.at(2, 1);
      return card('sand', k.kana({ col: { 1: '#7d8aa3', 2: '#7d8aa3' }, w: 7 }) + `<path d="M${h.x} ${h.y} q6 2 4 8 q-2 4 -6 1" fill="none" stroke="#e2453c" stroke-width="3" stroke-linecap="round"/>`); },
    ru: (k) => { const h = k.at(2, 1);
      return card('grass', S.ground(90) + k.kana({ col: { 1: '#8a5a2b', 2: '#8a5a2b' }, w: 6 }) + `<path d="M${h.x} ${h.y} q8 -6 12 0 q-8 6 -12 0z" fill="#6cc25a" ${O}/>`); },
  },
  // The cross from な on its own.
  'ナ': { en: (k) => card('rose', k.kana({ col: { 1: '#e2453c', 2: '#e2453c' } }) + `<rect x="64" y="62" width="30" height="30" rx="8" fill="#fff" opacity=".7"/>` + S.mini('な', 66, 64, 26, { 1: '#e2453c', 2: '#e2453c' })) },
  // The kanji 二, two - and two is ni in Japanese!
  'ニ': { en: (k) => card('sky', k.kana({ col: { 1: '#8a5a2b', 2: '#8a5a2b' } }) + S.bird(50, k.at(1, 0.5).y - 7, 10, '#ff9db5') + S.bird(56, k.at(2, 0.5).y - 7, 10, '#5ec8ff') + S.cloud(20, 52, 7)) },
  // ス struck through: 'noo!'
  'ヌ': { en: (k) => card('rose', `<circle cx="50" cy="52" r="38" fill="none" stroke="#e2453c" stroke-width="3" opacity=".35"/>` + k.kana({ col: { 2: '#e2453c' } })) },
  // The 'altar' side of 神 (god): a neat little shrine.
  'ネ': { en: (k) => card('mint', `<rect x="20" y="86" width="60" height="6" rx="2" fill="#b9b4c8" ${O}/>` + k.kana({ col: { 1: '#ffd34d', 2: '#d9432f', 3: '#d9432f', 4: '#d9432f' }, w: 6.6 })
    + `<path d="M${k.at(1, 0).x - 4} ${k.at(1, 0).y} h8 v6 q-4 3 -8 0z" fill="#ffd34d" ${O}/>`) },
  // A single slash, nothing more.
  'ノ': { en: (k) => card('lilac', k.stroke(1, '#fff', 14, ' opacity=".7"') + k.kana({ col: { 1: '#4a3a8c' } }) + S.twinkles([[k.at(1, 0).x + 6, k.at(1, 0).y - 4, 4], [k.at(1, 1).x - 6, k.at(1, 1).y + 4, 3]], '#fff')) },
  // The kanji 八, eight - hachi in Japanese.
  'ハ': { en: (k) => card('sea', `<ellipse cx="50" cy="20" rx="17" ry="14" fill="#ff7aa2" ${O}/>` + S.eye(44, 18, 1.6) + S.eye(56, 18, 1.6)
    + [[28, 60], [36, 70], [64, 70], [72, 60], [44, 74], [56, 74]].map(([x, y]) => `<path d="M50 32 Q${(x + 50) / 2} ${y - 6} ${x} ${y}" fill="none" stroke="#ff7aa2" stroke-width="4" stroke-linecap="round"/>`).join('')
    + k.kana({ col: { 1: '#e0557f', 2: '#e0557f' }, w: 6.6 })) },
  // Someone sitting with legs stretched out, one arm up: 'hear me!'
  'ヒ': { en: (k) => { const h = k.at(2, 0);
    return card('room', k.kana({ col: { 1: '#ffdcbf', 2: '#3aa88f' }, w: 6.6 }) + S.face(h.x, h.y - 6, 6.5, 'o') + `<path d="M70 14 h20 a4 4 0 0 1 4 4 v8 a4 4 0 0 1 -4 4 h-14 l-6 5 v-5 a4 4 0 0 1 -4 -4 v-8 a4 4 0 0 1 4 -4z" fill="#fff" ${O}/>`
      + [76, 82, 88].map((x) => `<circle cx="${x}" cy="22" r="1.4" fill="${INK}"/>`).join('')); } },
  // A foot kicking forward, the toes curling back.
  'フ': { en: (k) => { const e = k.at(1, 0);
    return card('grass', S.ground(90) + k.kana({ col: { 1: '#3e7bd6' }, w: 8 }) + `<circle cx="${e.x - 8}" cy="${e.y + 8}" r="6" fill="#fff" ${O}/>` + S.swoosh(e.x - 16, e.y + 10, Math.PI, 7)); } },
  // The same hill as へ - one hen, both scripts. / The same hill as へ.
  'ヘ': {
    en: (k) => { const sl = k.at(1, 0.62);
      return card('sky', `<path d="M${k.s[0].map((q) => q.join(' ')).join(' L')} V100 H${k.at(1, 0).x} Z" fill="#9fdc7c"/>` + k.kana({ col: { 1: '#3f9a2e' } }) + S.hen(sl.x - 2, sl.y - 10, 12, 38) + S.sun(20, 20, 6)); },
    ru: (k) => { const sl = k.at(1, 0.62);
      return card('snow', `<path d="M${k.s[0].map((q) => q.join(' ')).join(' L')} V100 H${k.at(1, 0).x} Z" fill="#fff"/>` + k.kana({ col: { 1: '#7aa7e0' } })
        + `<g transform="rotate(38 ${sl.x} ${sl.y})"><rect x="${sl.x - 9}" y="${sl.y - 6}" width="18" height="3.5" rx="1.5" fill="#e2453c" ${O}/></g>` + S.face(sl.x - 2, sl.y - 14, 5.5, 'grin') + S.swoosh(sl.x - 6, sl.y - 10, 0.66, 10)); },
  },
  // Like 木 (tree) with two apples dropping off: 'ho!'
  'ホ': { en: (k) => card('grass', S.ground(92) + `<ellipse cx="50" cy="30" rx="34" ry="20" fill="#7fd36a" opacity=".75"/>` + k.kana({ col: { 1: '#8a5a2b', 2: '#8a5a2b', 3: '#8a5a2b', 4: '#8a5a2b' }, w: 6 })
    + [k.at(3, 1), k.at(4, 1)].map((q, i) => `<circle cx="${q.x + (i ? 4 : -4)}" cy="${q.y + 6}" r="5" fill="#e2453c" ${O}/><path d="M${q.x + (i ? 4 : -4)} ${q.y + 1} v-3" stroke="#3f9a2e" stroke-width="1.6"/>`).join('')) },
  // A slice of margherita pizza with one olive.
  'マ': { en: (k) => card('peach', `<path d="M20 26 L80 26 L48 62 Z" fill="#ffd36b"/>` + [[38, 32], [60, 32], [48, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#e2453c" ${O}/>`).join('')
    + k.kana({ col: { 1: '#d0893a', 2: '#3f6a2a' }, w: 7 }) + `<ellipse cx="${k.at(2, 0.5).x}" cy="${k.at(2, 0.5).y}" rx="3" ry="2" fill="#7da35a"/>`) },
  // Three strokes like 三, three - and three is mittsu!
  'ミ': { en: (k) => card('lilac', k.kana({ col: { 1: '#e2453c', 2: '#3e7bd6', 3: '#f2b33b' }, w: 7 }) + [1, 2, 3].map((i) => { const e = k.at(i, 1); return `<path d="M${e.x + 2} ${e.y - 3.5} l6 3.5 l-6 3.5 z" fill="#f2d2a9" ${O}/>`; }).join('')) },
  // A flexed arm with the muscle bulging.
  'ム': { en: (k) => { const el = k.mid(1, 0.62, 0.95), f = k.at(1, 0);
    return card('peach', k.kana({ col: { 1: '#f0b48a', 2: '#e2453c' }, w: 8 }) + `<ellipse cx="${el.x}" cy="${el.y - 6}" rx="11" ry="7" fill="#f0b48a" ${O}/>`
      + `<circle cx="${f.x}" cy="${f.y - 2}" r="6" fill="#f0b48a" ${O}/>` + S.twinkles([[el.x + 14, el.y - 18, 3.4]], '#ffd34d')); } },
  // Two blades crossed in a melee.
  'メ': { en: (k) => card('lilac', k.kana({ col: { 1: '#aab4c8', 2: '#aab4c8' }, w: 5.5 }) + k.part(1, 0, 0.18, '#5a3a24', 6) + k.part(2, 0, 0.18, '#5a3a24', 6) + S.burst(50, 58, 10, '#ffb020', 8)) },
  // も with the hook straightened: still more bait.
  'モ': { en: (k) => card('sea', S.waves(12, '#a9e2f2') + k.kana({ col: { 1: '#ff8fa8', 2: '#ff8fa8', 3: '#8f98ad' } }) + S.eye(k.at(1, 1).x - 1, k.at(1, 1).y - 1, .8) + S.eye(k.at(2, 1).x - 1, k.at(2, 1).y - 1, .8) + S.fish(80, 66, 16, 200, '#ffb347')) },
  // や's yacht made of straight lines.
  'ヤ': { en: (k) => card('sea', S.waves(82) + `<path d="M${k.at(1, 0).x} ${k.at(1, 0).y} L${k.at(1, 0.8).x} ${k.at(1, 0.8).y} L${k.at(2, 0.75).x} ${k.at(2, 0.75).y} Z" fill="#fff"/>`
    + k.kana({ col: { 1: '#3e7bd6', 2: '#7a4a22' } }) + `<path d="M${k.at(2, 1).x - 18} 80 H${k.at(2, 1).x + 14} l-6 8 H${k.at(2, 1).x - 12} Z" fill="#e2453c" ${O}/>`) },
  // ゆ is hot water; ユ is the tub without the steam.
  'ユ': { en: (k) => card('room', `<rect x="28" y="50" width="40" height="22" fill="#9fdcf7" opacity=".8"/>` + k.kana({ col: { 1: '#8f98ad', 2: '#8f98ad' }, w: 7 }) + `<path d="M22 78 v6 M78 78 v6" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` + S.face(44, 46, 6, 'calm')) },
  // A backwards E, a comb with three teeth.
  'ヨ': { en: (k) => card('rose', `<path d="M8 30 q14 10 18 30 q4 20 -6 30" fill="none" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round" opacity=".6"/>` + k.kana({ col: { 1: '#ff7aa2', 2: '#ff7aa2', 3: '#ff7aa2' }, w: 7 }) + S.twinkles([[86, 18, 3]], '#ff9db5')) },
  // ら in straight lines: the rabbit's ear on top, the back bent.
  'ラ': { en: (k) => { const c = k.mid(2, 0.3, 1);
    return card('grass', S.ground(90) + `<ellipse cx="${c.x - 6}" cy="${c.y - 2}" rx="16" ry="13" fill="#fff" ${O}/><circle cx="${c.x - 21}" cy="${c.y + 2}" r="4.5" fill="#fff" ${O}/>` + k.kana({ col: { 1: '#ff9db5', 2: '#b9a9c9' }, w: 6.4 }) + S.eye(k.at(2, 0).x + 6, k.at(2, 0).y + 6, 1)); } },
  // り standing straighter: the two reeds stiff in the cold. / ... two rice stalks standing straight.
  'リ': {
    en: (k) => card('snow', S.ground(90, '#fff') + k.kana({ col: { 1: '#5bb04a', 2: '#5bb04a' }, w: 5 }) + [k.at(1, 0), k.at(2, 0)].map((q) => `<rect x="${q.x - 2.6}" y="${q.y - 12}" width="5.2" height="14" rx="2.6" fill="#8a5a2b" ${O}/>`).join('') + S.twinkles([[18, 20, 3], [84, 30, 3], [50, 14, 2.4]], '#9fc3f2')),
    ru: (k) => card('snow', S.ground(90, '#fff') + k.kana({ col: { 1: '#9bbf3a', 2: '#9bbf3a' }, w: 4.5 }) + [k.at(1, 0), k.at(2, 0)].map((q) => [0, 1, 2].map((i) => S.drop(q.x + (i % 2 ? 3 : -3), q.y + i * 5 - 4, 3, '#f2c94c', i % 2 ? 30 : -30)).join('')).join('') + S.twinkles([[18, 20, 3], [84, 30, 3]], '#9fc3f2')),
  },
  // A kangaroo's legs: one straight, the other kicking up. / A Russian squat dance: one leg straight, the other thrown up.
  'ル': {
    en: (k) => card('sand', S.ground(90, '#f3c98b') + `<ellipse cx="50" cy="16" rx="22" ry="12" fill="#c98a4b" ${O}/>` + k.kana({ col: { 1: '#c98a4b', 2: '#c98a4b' }, w: 8 }) + `<path d="M28 16 q-14 8 -18 26" fill="none" stroke="#c98a4b" stroke-width="5" stroke-linecap="round"/>`),
    ru: (k) => card('rose', `<path d="M30 6 h40 l-4 16 h-32 z" fill="#e2453c" ${O}/>` + k.kana({ col: { 1: '#3a5fa8', 2: '#3a5fa8' }, w: 7 }) + `<ellipse cx="${k.at(1, 1).x - 2}" cy="${k.at(1, 1).y + 1}" rx="5" ry="3" fill="${INK}"/><ellipse cx="${k.at(2, 1).x + 2}" cy="${k.at(2, 1).y - 2}" rx="5" ry="3" fill="${INK}" transform="rotate(-40 ${k.at(2, 1).x + 2} ${k.at(2, 1).y - 2})"/>`),
  },
  // A tick mark: ready, done.
  'レ': { en: (k) => card('mint', `<rect x="18" y="14" width="66" height="72" rx="10" fill="#fff" ${O}/>` + k.kana({ col: { 1: '#2fa36b' }, w: 8 })) },
  // A square, like 口, mouth - a roaring open mouth.
  'ロ': { en: (k) => card('sand', `<path d="M50 4 C10 4 6 50 10 92 H90 C94 50 90 4 50 4Z" fill="#e8a23a" opacity=".55"/><rect x="26" y="26" width="48" height="50" fill="#8a1f35"/>`
    + `<path d="M28 28 l5 8 l5 -8 l5 8 l5 -8 l5 8 l5 -8 l5 8 l5 -8 l5 8 l1 -8 M28 74 l5 -8 l5 8 l5 -8 l5 8 l5 -8 l5 8 l5 -8 l5 8 l5 -8 l1 8" fill="#fff" stroke="#fff" stroke-width="1"/>` + `<ellipse cx="50" cy="66" rx="12" ry="6" fill="#ff7aa2"/>` + k.kana({ col: { 1: '#7a4a22', 2: '#7a4a22', 3: '#7a4a22' }, w: 6.6 })) },
  // ウ's house with no chimney: just walls and a roof. / ウ with no chimney: just a little wagon.
  'ワ': {
    en: (k) => card('sky', S.ground(88) + `<rect x="30" y="36" width="36" height="50" fill="#ffe2b8" ${O}/><rect x="42" y="64" width="11" height="22" fill="#a0652e" ${O}/>` + k.kana({ col: { 1: '#c2384f', 2: '#c2384f' }, w: 6.6 })),
    ru: (k) => card('grass', S.ground(88) + `<rect x="28" y="36" width="40" height="38" rx="3" fill="#7fc8e8" ${O}/><rect x="36" y="44" width="10" height="9" fill="#fff" ${O}/>` + k.kana({ col: { 1: '#c2384f', 2: '#c2384f' }, w: 6.6 })
      + `<circle cx="36" cy="80" r="6" fill="${INK}"/><circle cx="62" cy="80" r="6" fill="${INK}"/><circle cx="36" cy="80" r="2" fill="#b9b4c8"/><circle cx="62" cy="80" r="2" fill="#b9b4c8"/>`),
  },
  // フ with a bar through it - rare, and said o.
  'ヲ': { en: (k) => card('lilac', k.kana({ col: { 2: '#6b3fd6' } }) + `<path d="M78 70 l6 -7 h8 l6 7 l-10 12 z" fill="#9fdcf7" ${O} transform="translate(-14 4)"/><path d="M70 67 h20 M76 67 l4 12 l4 -12" stroke="${INK}" stroke-width=".8" fill="none" transform="translate(-6 4)"/>` + S.twinkles([[88, 64, 3]], '#fff')) },
  // A dot and a stroke sweeping up.
  'ン': { en: (k) => card('lilac', k.kana({ col: { 1: '#6b3fd6', 2: '#6b3fd6' } }) + S.note(80, 66, 7, '#ff5d8f') + S.note(22, 60, 6, '#3aa88f') + S.swoosh(k.at(2, 1).x - 2, k.at(2, 1).y + 4, -0.9, 9)) },
};

// ── write them ──
const out = 'public/kana';
mkdirSync(out, { recursive: true });
const sheet: string[] = [];
let n = 0;
for (const [ch, sc] of Object.entries(SCENES)) {
  const cell = KANA_BY_CHAR.get(ch)!;
  for (const ru of [false, true]) {
    const svg = (ru && sc.ru ? sc.ru : sc.en)(kit(ch));
    const file = `${cell.script}-${cell.romaji}${ru ? '-ru' : ''}.svg`;
    writeFileSync(`${out}/${file}`, svg);
    n++;
    if (!ru || sc.ru) sheet.push(`<figure><img src="${process.cwd().replace(/\\/g, '/')}/${out}/${file}"><figcaption>${ch} ${ru ? 'RU' : 'EN'}: ${KANA_HOOKS[ch][ru ? 1 : 0].replace(/\*/g, '')}</figcaption></figure>`);
  }
}
console.log(`${n} pictures in ${out}/ (${Object.keys(SCENES).length} kana of ${Object.keys(KANA_HOOKS).length})`);
const at = process.argv.indexOf('--sheet');
if (at > 0) writeFileSync(process.argv[at + 1], `<style>body{margin:0;display:grid;grid-template-columns:repeat(6,300px);gap:8px;padding:8px;background:#1b1838;font:12px system-ui;color:#ddd}figure{margin:0}img{width:300px;height:300px;border-radius:16px;display:block}figcaption{padding:4px 2px;line-height:1.3}</style>${sheet.join('')}`);
