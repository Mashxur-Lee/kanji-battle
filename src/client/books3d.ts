// 0.9.9.9.9.9 (round 13, the owner: "lets make a new gun types, a spell books, so there will be 5 thick books, from the simplest
// design one to the big well designed book with aura. When standing still and not typing the book will be closed and the user will
// be holding it showing to the camera the face of the book, the moment user starts casting a spell (typing) the user will open the
// book on their left hand and with right they will hold their hand out with their palm facing an opponent, and the magic circle
// will start appearing"): the books. They are "staffs" to the rest of the game (the same Staff: a group, a gem, a glow, a colour,
// materials, update), so the tints, the previews and the unlocks all work; `book` has what only a book has: how far it is open, and
// its magic circle - a group of its own, put before the palm that casts (arena3d, in your view and on a fighter).
//   Apprentice Primer    brown leather, a stitched edge, a paper label
//   Azure Codex          blue cloth, silver corners and frame, a sapphire in a silver ring
//   Tome of Earth        clay and moss, cracked; bronze corners, an amber stone held by roots
//   Stone Folio          slate slabs, iron bands with rivets, a rune that glows in its heart
//   Scripture of Heaven  ivory and gold, a sun with its rays round a great gem, winged corners, a halo, motes and an aura
// Book units are staff units: the book's middle at the group's origin, its cover facing +z, its spine at the left (-x). Opened, the
// spine's middle is at the origin and the pages face +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Staff } from './staffs3d';
import { addColours, bookTint } from '../shared/tint';
import { WEAPON_JP } from '../shared/weaponnames';

type Style = 'primer' | 'codex' | 'earth' | 'stone' | 'heaven';
export interface BookDef {
  id: string; style: Style;
  /** its sign, in the middle of its circle (and on its pages) */
  sign: string;
  w: number; h: number; t: number;
  cover: string; metal: string; line: string; page: string; glow: string;
  /** the circle: how big, how many points its star has, how many rings */
  r: number; points: number; rings: number;
}
/** the five, simplest first */
export const BOOK_LOOKS: Record<string, BookDef> = {
  primer: { id: 'primer', style: 'primer', sign: '光', w: 0.3, h: 0.41, t: 0.105, cover: '#6b4226', metal: '#b98a4e', line: '#d9a869', page: '#efe2c4', glow: '#ff9a6b', r: 0.25, points: 4, rings: 1 },
  codex: { id: 'codex', style: 'codex', sign: '蒼', w: 0.31, h: 0.43, t: 0.118, cover: '#1d3f86', metal: '#cfd9ea', line: '#b9cdf2', page: '#f0ead8', glow: '#46b8ff', r: 0.28, points: 5, rings: 2 },
  earthtome: { id: 'earthtome', style: 'earth', sign: '土', w: 0.33, h: 0.45, t: 0.136, cover: '#6e4f31', metal: '#a9763c', line: '#3a2715', page: '#e2cfa4', glow: '#e0a04a', r: 0.3, points: 6, rings: 2 },
  stonetome: { id: 'stonetome', style: 'stone', sign: '岩', w: 0.34, h: 0.47, t: 0.15, cover: '#596270', metal: '#3c424d', line: '#262b34', page: '#dcdccf', glow: '#7dffc9', r: 0.32, points: 7, rings: 3 },
  heaventome: { id: 'heaventome', style: 'heaven', sign: '天', w: 0.38, h: 0.53, t: 0.172, cover: '#f1eadb', metal: '#e7bf55', line: '#c9962e', page: '#fff8e6', glow: '#ffe08a', r: 0.38, points: 8, rings: 3 },
};
addColours(BOOK_LOOKS, 'book', (b, v) => ({ ...b, id: v.id, ...bookTint(b, v) })); // 0.9.9.9.9.9 (round 14): each in three more colours
export const isBook = (id: string | null | undefined) => !!id && id in BOOK_LOOKS;

/** what only a book has */
export interface BookParts {
  def: BookDef;
  /** the magic circle: faces the caster (+z), the spell leaves along -z. Put it where the casting hand is */
  circle: THREE.Group;
  /** the halo and the glow of the grandest: behind it (-z), or on its other side for a fighter who shows you that one */
  behind: THREE.Group;
  /** 0 shut … 1 open */
  open(): number;
  /** the foot of the book, and how far behind it the covers reach: where a hand holds it */
  hold(): { x: number; y: number; z: number };
  /** (round 15) it stays open between one spell and the next: both hands are on its covers (Channel) */
  stay(on: boolean): void;
  /** the spell leaves: the circle flares and goes */
  flare(): void;
  /** the circle breaks (a miss) */
  shatter(): void;
}
export type Book = Staff & { book: BookParts };
/** how thick its boards are */
export const boardOf = (d: BookDef) => (d.style === 'stone' ? 0.02 : d.style === 'heaven' ? 0.018 : 0.013);
export const bookOf = (s: Staff | null | undefined): BookParts | null => (s as Book | undefined)?.book ?? null;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

// ── pictures, painted once for each book ─────────────────────────────────────────────────────────
type G = CanvasRenderingContext2D;
const JP = '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif';
const canvas = (w: number, h: number): [HTMLCanvasElement, G] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const kept = new Map<string, THREE.Texture>();
const keep = (key: string, make: () => HTMLCanvasElement) => {
  let t = kept.get(key);
  if (!t) { t = new THREE.CanvasTexture(make()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; kept.set(key, t); }
  return t;
};
/** the same little randomness every time a book is painted */
const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return (n & 0xfffffff) / 0x10000000; };
const between = (r: () => number, a: number, b: number) => a + r() * (b - a);

const CW = 512, CH = 716;
/** the middle of what shows of a cover beside the groove at its spine */
const CX = CW / 2 + 14, CY = CH / 2;

/** a cover; `light`: only what glows, white on black */
function paintCover(d: BookDef, light: boolean): HTMLCanvasElement {
  const [c, g] = canvas(CW, CH), r = seeded(d.id.length * 977 + d.points);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = light ? '#000' : d.cover; g.fillRect(0, 0, CW, CH);
  const ink = (k: string) => { g.strokeStyle = g.fillStyle = light ? '#fff' : k; };
  const text = (size: number) => { g.font = `700 ${size}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const circle = (R: number, w: number) => { g.lineWidth = w; g.beginPath(); g.arc(CX, CY, R, 0, TAU); g.stroke(); };
  if (!light) {
    // the grain: thousands of faint specks, then the edges worn darker
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.03 + r() * 0.07})` : `rgba(255,255,255,${0.02 + r() * 0.05})`;
      const s = 1 + r() * 3.4; g.fillRect(r() * CW, r() * CH, s, s * (0.5 + r()));
    }
    if (d.style === 'primer' || d.style === 'earth') for (let i = 0; i < 90; i++) { // (creases in the leather)
      g.strokeStyle = `rgba(${r() < 0.6 ? '20,10,4' : '255,220,180'},${0.04 + r() * 0.07})`; g.lineWidth = 1 + r() * 2;
      const x = r() * CW, y = r() * CH; g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + between(r, -60, 60), y + between(r, -60, 60), x + between(r, -120, 120), y + between(r, -90, 90)); g.stroke();
    }
    const v = g.createRadialGradient(CW / 2, CY, CW * 0.28, CW / 2, CY, CH * 0.62);
    v.addColorStop(0, 'rgba(255,255,255,.1)'); v.addColorStop(0.55, 'rgba(0,0,0,0)'); v.addColorStop(1, d.style === 'heaven' ? 'rgba(120,80,20,.34)' : 'rgba(0,0,0,.5)');
    g.fillStyle = v; g.fillRect(0, 0, CW, CH);
    const sp = g.createLinearGradient(0, 0, 74, 0); // (the groove beside the spine)
    sp.addColorStop(0, 'rgba(0,0,0,.45)'); sp.addColorStop(0.62, 'rgba(0,0,0,.05)'); sp.addColorStop(0.74, 'rgba(0,0,0,.38)'); sp.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sp; g.fillRect(0, 0, 74, CH);
  }
  /** a frame round the cover, its corners cut in by `cut` */
  const frame = (a: number, w: number, cut = 0) => {
    const x1 = CW - a, y1 = CH - a;
    g.lineWidth = w; g.beginPath(); g.moveTo(a + cut, a); g.lineTo(x1 - cut, a);
    if (cut) g.quadraticCurveTo(x1 - cut, a + cut, x1, a + cut);
    g.lineTo(x1, y1 - cut);
    if (cut) g.quadraticCurveTo(x1 - cut, y1 - cut, x1 - cut, y1);
    g.lineTo(a + cut, y1);
    if (cut) g.quadraticCurveTo(a + cut, y1 - cut, a, y1 - cut);
    g.lineTo(a, a + cut);
    if (cut) g.quadraticCurveTo(a + cut, a + cut, a + cut, a);
    g.closePath(); g.stroke();
  };
  /** cut into the cover: a dark line with a light one under it */
  const carved = (draw: () => void) => {
    if (light) { ink('#fff'); draw(); return; }
    g.save(); g.translate(2.5, 3); g.strokeStyle = g.fillStyle = 'rgba(255,255,255,.28)'; draw(); g.restore();
    g.strokeStyle = g.fillStyle = d.line; draw();
  };

  if (d.style === 'primer') {
    if (light) return c;
    ink(d.line); g.globalAlpha = 0.75; g.setLineDash([13, 10]); frame(30, 3.4); g.setLineDash([]); g.globalAlpha = 1;
    // the paper label
    g.save(); g.translate(CX, 226); g.rotate(-0.012);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-98, -122, 204, 256);
    g.fillStyle = '#e9d9b4'; g.fillRect(-102, -128, 204, 256);
    for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(120,80,30,${r() * 0.14})`; g.fillRect(-102 + r() * 198, -128 + r() * 250, 2 + r() * 6, 2 + r() * 5); }
    g.strokeStyle = '#8c5a2c'; g.lineWidth = 3; g.strokeRect(-92, -118, 184, 236);
    g.fillStyle = '#2c1a10'; text(92); g.fillText('漢', 0, -54); g.fillText('字', 0, 52);
    g.restore();
    g.fillStyle = 'rgba(255,225,180,.14)'; for (const y of [0, CH]) { g.beginPath(); g.arc(CW, y, 62, 0, TAU); g.fill(); } // (rubbed corners)
    return c;
  }
  if (d.style === 'codex') {
    ink(d.line);
    if (!light) {
      frame(26, 5, 34); frame(42, 2, 34);
      // a lattice of small stars over the cloth
      g.globalAlpha = 0.16;
      for (let y = 84, row = 0; y < CH - 60; y += 46, row++) for (let x = 92 + (row % 2) * 23; x < CW - 50; x += 46) {
        g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, R = i % 2 ? 2.6 : 6.5; g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } g.fill();
      }
      g.globalAlpha = 1;
    }
    circle(108, 3); circle(118, 3);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, R0 = 124, R1 = i % 3 ? 140 : 168;
      g.beginPath(); g.moveTo(CX + Math.cos(a - 0.05) * R0, CY + Math.sin(a - 0.05) * R0); g.lineTo(CX + Math.cos(a) * R1, CY + Math.sin(a) * R1); g.lineTo(CX + Math.cos(a + 0.05) * R0, CY + Math.sin(a + 0.05) * R0); g.fill();
    }
    text(50); [...WEAPON_JP[d.id][0]].forEach((s, i) => g.fillText(s, CX - 84 + i * 56, 604)); // (round 14: each colour has its own title, the one on its banner)
    return c;
  }
  if (d.style === 'earth') {
    if (!light) for (let i = 0; i < 620; i++) { // moss in from the corners
      const q = (1 - Math.sqrt(r())) * 210, x = r() < 0.5 ? q * (0.4 + r()) : CW - q * (0.4 + r()), y = r() < 0.55 ? CH - q * r() * 1.5 : q * r() * 1.1;
      g.fillStyle = `rgba(${70 + r() * 50},${96 + r() * 60},${34 + r() * 26},${0.16 + r() * 0.3})`; g.beginPath(); g.arc(x, y, 3 + r() * 12, 0, TAU); g.fill();
    }
    // the clay has cracked, from the stone out to the edges
    carved(() => {
      const q = seeded(4242); g.lineWidth = 6;
      for (let i = 0; i < 9; i++) {
        let a = (i / 9) * TAU + q() * 0.5, R = 112, x = CX + Math.cos(a) * R, y = CY + Math.sin(a) * R;
        g.beginPath(); g.moveTo(x, y);
        while (R < 330 && x > 20 && x < CW - 20 && y > 20 && y < CH - 20) { R += 22 + q() * 26; a += (q() - 0.5) * 0.5; x = CX + Math.cos(a) * R; y = CY + Math.sin(a) * R * 1.1; g.lineTo(x, y); }
        g.stroke();
      }
    });
    carved(() => {
      circle(104, 7); g.lineWidth = 4;
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, at = (o: number, R: number) => [CX + Math.cos(a + o) * R, CY + Math.sin(a + o) * R] as const; g.beginPath(); g.moveTo(...at(0, 112)); g.lineTo(...at(0.17, 126)); g.lineTo(...at(0.34, 112)); g.stroke(); }
    });
    if (!light) carved(() => frame(24, 8));
    return c;
  }
  if (d.style === 'stone') {
    if (!light) for (const [x, y, w, h] of [[84, 24, 190, 212], [280, 24, 208, 150], [280, 180, 208, 160], [84, 242, 190, 250], [280, 346, 208, 180], [84, 498, 150, 194], [240, 532, 248, 160]]) {
      const k = Math.floor(82 + r() * 34); // (slabs of slate, each its own grey, chipped along its joints)
      g.fillStyle = `rgb(${k},${k + 7},${k + 18})`; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 5; g.strokeRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.2})`; g.fillRect(x + r() * (w - 12), y + r() * h, 2 + r() * 12, 1 + r() * 4); }
    }
    carved(() => {
      circle(122, 9); g.lineWidth = 5;
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU - Math.PI / 2, b = ((i + 3) / 7) * TAU - Math.PI / 2; g.beginPath(); g.moveTo(CX + Math.cos(a) * 118, CY + Math.sin(a) * 118); g.lineTo(CX + Math.cos(b) * 118, CY + Math.sin(b) * 118); g.stroke(); }
      text(40); [...'岩磐石砂鉱山'].forEach((s, i) => { const a = (i / 6) * TAU - Math.PI / 2; g.fillText(s, CX + Math.cos(a) * 168, CY + Math.sin(a) * 168); });
    });
    return c;
  }
  // heaven: gold drawn over ivory - two frames, curling clouds, a sun with its rays
  ink(d.line); g.globalAlpha = light ? 0.55 : 1;
  frame(20, 7, 44); frame(34, 2.5, 44);
  const cloud = (x: number, y: number, s: number, f: number) => {
    g.save(); g.translate(x, y); g.scale(f * s, s); g.lineWidth = 4.5; g.beginPath();
    g.moveTo(-70, 12); g.bezierCurveTo(-58, -22, -22, -22, -18, 2); g.bezierCurveTo(-16, 18, -38, 20, -38, 4);
    g.moveTo(-18, 2); g.bezierCurveTo(-6, -44, 46, -40, 44, 0); g.bezierCurveTo(42, 24, 10, 22, 14, 0);
    g.moveTo(44, 0); g.bezierCurveTo(58, -14, 78, -6, 76, 12); g.lineTo(-70, 12); g.stroke(); g.restore();
  };
  for (const [x, y, s, f] of [[160, 132, 0.9, 1], [388, 112, 0.75, -1], [396, 590, 0.9, 1], [166, 598, 0.8, -1]]) cloud(x, y, s, f);
  g.globalAlpha = 1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, R1 = i % 2 ? 158 : 204, at = (o: number, R: number) => [CX + Math.cos(a + o) * R, CY + Math.sin(a + o) * R] as const;
    g.beginPath(); g.moveTo(...at(-0.045, 118)); g.lineTo(...at(0, R1)); g.lineTo(...at(0.045, 118)); g.fill();
  }
  circle(108, 6); circle(96, 2.5);
  text(44); [...WEAPON_JP[d.id][0]].forEach((s, i) => g.fillText(s, CX - 60 + i * 60, 652));
  return c;
}

const PW = 384, PH = 540;
/** a page: columns of writing and its circle; `light`: only the ink, for its glow */
function paintPage(d: BookDef, left: boolean, light: boolean): HTMLCanvasElement {
  const [c, g] = canvas(PW, PH), r = seeded(left ? 91 : 377);
  g.fillStyle = light ? '#000' : d.page; g.fillRect(0, 0, PW, PH);
  if (!light) {
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,86,40,${r() * 0.07})`; const s = 2 + r() * 10; g.fillRect(r() * PW, r() * PH, s, s * 0.6); }
    const gut = g.createLinearGradient(left ? PW : 0, 0, left ? PW - 90 : 90, 0); gut.addColorStop(0, 'rgba(70,40,14,.55)'); gut.addColorStop(1, 'rgba(70,40,14,0)');
    g.fillStyle = gut; g.fillRect(0, 0, PW, PH);
  }
  g.strokeStyle = g.fillStyle = light ? '#fff' : '#3b2a1c'; g.lineWidth = 2; g.globalAlpha = light ? 1 : 0.85;
  g.strokeRect(26, 26, PW - 52, PH - 52);
  const chars = '火水木金土日月山川風雲雷光闇心力魔法陣術書文字読語詩歌夢星空海天地人', fx = PW / 2, fy = left ? 400 : 146, cols = 10; // (its figure: at the foot of the left page, at the head of the right one)
  g.font = `600 21px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k < cols; k++) for (let i = 0; i < 18; i++) {
    const x = 52 + k * ((PW - 104) / (cols - 1)), y = 50 + i * 26;
    if (y > PH - 44 || Math.hypot(x - fx, y - fy) < 112 || (i > 12 && r() < 0.16 * (i - 12))) continue;
    g.fillText(chars[Math.floor(r() * chars.length)], x, y);
  }
  g.lineWidth = 2.6; for (const R of [96, 86, 46]) { g.beginPath(); g.arc(fx, fy, R, 0, TAU); g.stroke(); }
  const skip = d.points > 4 ? 2 : 1;
  for (let i = 0; i < d.points; i++) { const a = (i / d.points) * TAU - Math.PI / 2, b = ((i + skip) / d.points) * TAU - Math.PI / 2; g.beginPath(); g.moveTo(fx + Math.cos(a) * 86, fy + Math.sin(a) * 86); g.lineTo(fx + Math.cos(b) * 86, fy + Math.sin(b) * 86); g.stroke(); }
  g.font = `700 54px ${JP}`; g.fillText(d.sign, fx, fy + 2);
  return c;
}

const RING_CHARS = '火水風土雷氷光闇天地人心力魔法陣術';
/** the circle's parts, white (its material has the colour): 0 the outer ring with its writing, 1 the star, 2 the sign */
function paintCircle(d: BookDef, part: 0 | 1 | 2): HTMLCanvasElement {
  const N = 512, h = N / 2, [c, g] = canvas(N, N);
  g.strokeStyle = g.fillStyle = '#fff'; g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 9; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ring = (R: number, w: number, x = h, y = h) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); };
  if (part === 0) {
    ring(243, 5); ring(233, 1.6); ring(192, 3);
    if (d.rings > 1) ring(184, 1.4);
    const n = 24 + d.points; g.font = `700 31px ${JP}`;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.save(); g.translate(h + Math.cos(a) * 212.5, h + Math.sin(a) * 212.5); g.rotate(a + Math.PI / 2); g.fillText(RING_CHARS[(i * 5) % RING_CHARS.length], 0, 1); g.restore(); }
  } else if (part === 1) {
    const n = d.points, at = (i: number, R: number) => { const a = (i / n) * TAU - Math.PI / 2; return [h + Math.cos(a) * R, h + Math.sin(a) * R] as const; };
    g.lineWidth = 3.4;
    for (const skip of n === 4 ? [1] : n > 6 ? [2, 3] : [2]) for (let s = 0; s < n; s++) { g.beginPath(); g.moveTo(...at(s, 224)); g.lineTo(...at(s + skip, 224)); g.stroke(); }
    if (n === 4) g.strokeRect(h - 158, h - 158, 316, 316);
    for (let i = 0; i < n; i++) { // (a small ring at every point)
      const [x, y] = at(i, 224);
      g.save(); g.globalCompositeOperation = 'destination-out'; g.shadowBlur = 0; g.beginPath(); g.arc(x, y, 20, 0, TAU); g.fill(); g.restore();
      ring(20, 3, x, y); g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
    }
    if (d.rings > 1) ring(112, 2.6);
    if (d.rings > 2) { ring(124, 1.4); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, R = i % 4 ? 132 : 142; g.lineWidth = 2; g.beginPath(); g.moveTo(h + Math.cos(a) * 124, h + Math.sin(a) * 124); g.lineTo(h + Math.cos(a) * R, h + Math.sin(a) * R); g.stroke(); } }
  } else {
    ring(236, 7); ring(218, 2.4);
    g.font = `700 250px ${JP}`; g.shadowBlur = 16; g.fillText(d.sign, h, h + 8);
  }
  return c;
}
/** the circle's three pictures (bookfx draws them on the ground and in the sky too) */
export const circleTex = (id: string, part: 0 | 1 | 2) => keep(`${id}:o${part}`, () => paintCircle(BOOK_LOOKS[id] ?? BOOK_LOOKS.primer, part));
const glyphTex = (s: string) => keep(`g:${s}`, () => { const [c, g] = canvas(64, 64); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 7; g.font = `700 44px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 32, 34); return c; });

// ── shapes ─────────────────────────────────────────────────────────────────────────────────────────
/** one layout for merging: position, normal, uv, no index */
const plain = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k); return q; };
/** many parts as one; a triangle with no area (a bevel folded on itself) is left out: its normal is nothing, a lit pixel of it is "not a
 *  number", and the bloom spread that over the whole view - a black frame now and then */
const merge = (list: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(list.map(plain), false)!, n = g.attributes.normal, keep: number[] = [];
  for (let i = 0; i < n.count; i += 3) if ([i, i + 1, i + 2].every((j) => Math.hypot(n.getX(j), n.getY(j), n.getZ(j)) > 0.5)) keep.push(i, i + 1, i + 2);
  if (keep.length < n.count) for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k] as THREE.BufferAttribute, s = a.itemSize; g.setAttribute(k, new THREE.Float32BufferAttribute(keep.flatMap((i) => Array.from(a.array.slice(i * s, i * s + s))), s)); }
  return g;
};
const put = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); return g.applyMatrix4(o.matrix); };
/** a mirrored shape has its faces inside out: turned back */
function unflip(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = plain(src);
  for (const k of Object.keys(g.attributes)) {
    const at = g.attributes[k] as THREE.BufferAttribute, a = at.array as Float32Array, n = at.itemSize;
    for (let i = 0; i < at.count; i += 3) for (let j = 0; j < n; j++) { const p = i * n + j, q = p + n, v = a[p]; a[p] = a[q]; a[q] = v; }
  }
  g.computeVertexNormals();
  return g;
}

/** a cover board: x 0 (hinge) … w, z 0 … b, its outer corners round; its picture the right way round from outside (`flip`: the back) */
function boardGeo(w: number, h: number, b: number, flip: boolean) {
  const s = new THREE.Shape(), r = 0.022, bev = 0.005, x1 = w - bev, y1 = h / 2 - bev;
  s.moveTo(0, -y1); s.lineTo(x1 - r, -y1); s.quadraticCurveTo(x1, -y1, x1, -y1 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(0, y1); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: b - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, bev);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, clamp01((flip ? w - p.getX(i) : p.getX(i)) / w), clamp01((p.getY(i) + h / 2) / h));
  return g;
}
/** a metal corner: an L with a curved inner edge (or two feathers), its corner at the origin, reaching -x and -y */
function cornerGeo(k: number, winged: boolean) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, -k);
  if (winged) { s.quadraticCurveTo(-k * 0.16, -k * 0.72, -k * 0.3, -k * 0.7); s.quadraticCurveTo(-k * 0.28, -k * 0.48, -k * 0.5, -k * 0.5); s.quadraticCurveTo(-k * 0.48, -k * 0.28, -k * 0.7, -k * 0.3); s.quadraticCurveTo(-k * 0.72, -k * 0.16, -k, 0); }
  else s.quadraticCurveTo(-k * 0.22, -k * 0.22, -k, 0);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2, curveSegments: 7 });
}

type P3 = [number, number, number];
/** one half of the pages: its top sheet bends down into the gutter as the book opens */
class Pages {
  readonly top = new THREE.BufferGeometry(); readonly edge = new THREE.BufferGeometry();
  private last = -1;
  private static N = 14;
  constructor(private w: number, private h: number, private p: number, private hinge: number, private left: boolean) {
    const N = Pages.N, uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) { const u = left ? 1 - i / N : i / N; uv.push(u, 0, u, 1); }
    for (let i = 0; i < N; i++) { const a = i * 2; if (left) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    this.top.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
    this.top.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); this.top.setIndex(idx);
    this.edge.setAttribute('position', new THREE.BufferAttribute(new Float32Array((1 + N * 2) * 18), 3)); // (the fore edge, the head and the foot)
    this.set(0);
    this.top.boundingSphere = this.edge.boundingSphere = new THREE.Sphere(new THREE.Vector3(w / 2, 0, 0), Math.hypot(w, h));
  }
  /** k: how far open (z goes up from the board for the back half, down from it for the front one) */
  set(k: number) {
    if (Math.abs(k - this.last) < 0.002) return;
    this.last = k;
    const N = Pages.N, sg = this.left ? -1 : 1, hh = this.h / 2, w = this.w, x0 = -this.hinge * k + 0.002;
    const at = (i: number): [number, number] => {
      const u = (i / N) ** 1.5; // (closer together by the gutter, where it bends)
      const arch = 0.12 + 0.88 * Math.sin(Math.min(1, u / 0.3) * Math.PI / 2), lie = 1 - 0.22 * Math.max(0, (u - 0.3) / 0.7);
      return [x0 + (w - x0) * u, sg * this.p * (1 + (arch * lie - 1) * k)];
    };
    const t = this.top.attributes.position as THREE.BufferAttribute, e = this.edge.attributes.position as THREE.BufferAttribute;
    let v = 0;
    const quad = (a: P3, b: P3, c: P3, d: P3) => { for (const q of [a, b, c, a, c, d]) e.setXYZ(v++, ...q); };
    const zf = at(N)[1];
    quad([w, -hh, 0], [w, hh, 0], [w, hh, zf], [w, -hh, zf]);
    for (let i = 0; i <= N; i++) {
      const [xa, za] = at(i); t.setXYZ(i * 2, xa, -hh, za); t.setXYZ(i * 2 + 1, xa, hh, za);
      if (i === N) break;
      const [xb, zb] = at(i + 1); quad([xa, hh, 0], [xb, hh, 0], [xb, hh, zb], [xa, hh, za]); quad([xa, -hh, 0], [xb, -hh, 0], [xb, -hh, zb], [xa, -hh, za]);
    }
    t.needsUpdate = e.needsUpdate = true;
    this.top.computeVertexNormals(); this.edge.computeVertexNormals();
  }
}

/** a leaf turning by itself: a strip bent as it goes over */
class Leaf {
  readonly mesh: THREE.Mesh;
  private static N = 10;
  t = -1; dur = 0.5;
  constructor(private w: number, private h: number, mat: THREE.Material) {
    const N = Leaf.N, g = new THREE.BufferGeometry(), uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) uv.push(i / N, this.cut(i) / h, i / N, 1);
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.visible = false; this.mesh.frustumCulled = false;
  }
  /** 0.9.9.9.9.9 (round 15): how much of the foot is missing near the spine, where the holder's thumb lies on the pages: the leaves went through it */
  private cut(i: number) { return 0.062 * Math.max(0, 1 - (i / Leaf.N) * 1.7); }
  stop() { this.t = -1; this.mesh.visible = false; }
  step(dt: number, z: number) {
    if (this.t < 0) return;
    this.t += dt / this.dur;
    if (this.t >= 1) { this.stop(); return; }
    const k = smooth(this.t), N = Leaf.N, p = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const a0 = 0.2 + k * (Math.PI - 0.4), bend = Math.sin(k * Math.PI) * 0.95; // (its free edge drags behind)
    let x = 0, y = z;
    for (let i = 0; i <= N; i++) {
      p.setXYZ(i * 2, x, -this.h / 2 + this.cut(i), y); p.setXYZ(i * 2 + 1, x, this.h / 2, y);
      const a = a0 - bend * (i / N), s = this.w / N; x += Math.cos(a) * s; y += Math.max(0, Math.sin(a)) * s;
    }
    p.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); this.mesh.visible = true;
  }
}

export function buildBook(id: string, glowTex: THREE.Texture): Book {
  const d = BOOK_LOOKS[id] ?? BOOK_LOOKS.primer, { w, h, t, style } = d;
  const group = new THREE.Group(), root = new THREE.Group(); group.add(root);
  const materials: THREE.MeshStandardMaterial[] = [];
  const glowCol = new THREE.Color(d.glow), heaven = style === 'heaven';
  const std = (o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(o); materials.push(m); return m; };
  const light = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, ...o });
  const haze = (opacity = 0) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: d.glow, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };
  const b = boardOf(d);
  const p = t / 2 - b; // half the pages - and how far the two hinges are from the spine's middle

  const coverMat = std({ map: keep(`${id}:c`, () => paintCover(d, false)), roughness: style === 'stone' ? 0.86 : heaven ? 0.42 : 0.68, metalness: heaven ? 0.18 : 0.06 });
  if (style !== 'primer') { coverMat.emissiveMap = keep(`${id}:cl`, () => paintCover(d, true)); coverMat.emissive.copy(glowCol); coverMat.emissiveIntensity = 0.2; }
  const clothMat = std({ color: new THREE.Color(d.cover).multiplyScalar(heaven ? 0.9 : 0.8), roughness: 0.74, metalness: 0.05, side: THREE.DoubleSide });
  const metalMat = std({ color: d.metal, roughness: style === 'stone' ? 0.5 : 0.26, metalness: style === 'earth' ? 0.6 : 0.82, emissive: new THREE.Color(d.metal), emissiveIntensity: 0.05 });
  const gemDeco = std({ color: glowCol.clone().multiplyScalar(0.75), roughness: 0.1, metalness: 0.05, emissive: glowCol.clone(), emissiveIntensity: 0.25, flatShading: true });
  const pageMat = (left: boolean) => std({ map: keep(`${id}:p${left ? 'l' : 'r'}`, () => paintPage(d, left, false)), emissiveMap: keep(`${id}:pl${left ? 'l' : 'r'}`, () => paintPage(d, left, true)), emissive: glowCol.clone(), emissiveIntensity: 0, roughness: 0.9, metalness: 0 });
  const pageL = pageMat(true), pageR = pageMat(false);
  const edgeMat = std({ color: heaven ? new THREE.Color('#e8c46a') : new THREE.Color(d.page).multiplyScalar(0.82), roughness: heaven ? 0.35 : 0.95, metalness: heaven ? 0.5 : 0, side: THREE.DoubleSide, flatShading: true }); // (gilded edges for the grandest)
  const leafMat = std({ map: pageR.map, color: 0xf4efe2, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });

  // ── the two covers, each with its half of the pages, hung on the spine ──
  const front = new THREE.Group(), back = new THREE.Group(); root.add(front, back);
  mesh(boardGeo(w, h, b, false), coverMat, front);
  mesh(put(boardGeo(w, h, b, true), 0, 0, -b), coverMat, back);
  const pw = w - 0.014, ph = h - 0.026, L = new Pages(pw, ph, p, p, true), R = new Pages(pw, ph, p, p, false);
  mesh(L.top, pageL, front); mesh(L.edge, edgeMat, front); mesh(R.top, pageR, back); mesh(R.edge, edgeMat, back);

  // ── the spine: a rounded back, with raised bands ──
  const spine = new THREE.Group(); root.add(spine);
  /** a strip bulging away from the pages (-x when shut) */
  const arc = (hh: number, out: number, y: number) => { const g = new THREE.CylinderGeometry(1, 1, hh, 12, 1, true, Math.PI, Math.PI); g.scale(t * 0.26 + out, 1, t / 2 + out * 0.6); g.translate(0.002, y, 0); return g; };
  mesh(arc(h - 0.004, 0, 0), clothMat, spine);
  const bands = { primer: 2, codex: 3, earth: 4, stone: 4, heaven: 5 }[style];
  mesh(merge(Array.from({ length: bands }, (_, i) => arc(style === 'stone' ? 0.03 : 0.014, 0.005, (i / (bands - 1) - 0.5) * h * 0.74))), style === 'primer' ? clothMat : metalMat, spine);

  // ── what is on the covers: corners, bands, the stone in the middle ──
  const metal: THREE.BufferGeometry[] = [], gems: THREE.BufferGeometry[] = [];
  const mx = (CX / CW) * w, z = b; // (the middle of its picture; on the cover's face)
  if (style === 'codex' || style === 'earth' || heaven) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const g = cornerGeo(heaven ? 0.11 : style === 'codex' ? 0.075 : 0.085, heaven); g.scale(sx, sy, 1);
    metal.push(put(sx * sy < 0 ? unflip(g) : g, sx > 0 ? w - 0.002 : 0.03, sy * (h / 2 - 0.002), z));
  }
  if (style === 'codex') {
    metal.push(put(new THREE.TorusGeometry(0.036, 0.006, 8, 30), mx, 0, z + 0.004));
    gems.push(put(new THREE.IcosahedronGeometry(0.03, 1).scale(1, 1, 0.55), mx, 0, z + 0.004));
  } else if (style === 'earth') {
    gems.push(put(new THREE.DodecahedronGeometry(0.042, 0).scale(1, 1.1, 0.5), mx, 0, z + 0.004));
    for (let i = 0; i < 6; i++) { // roots gripping it
      const a = (i / 6) * TAU + 0.3, at = (R: number, zz: number, o = 0) => new THREE.Vector3(mx + Math.cos(a + o) * R, Math.sin(a + o) * R * 1.1, z + zz);
      metal.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0.024, 0.026), at(0.044, 0.02, 0.1), at(0.062, 0.006, -0.08), at(0.09, 0.001, 0.12)]), 14, 0.0052, 5, false));
    }
  } else if (style === 'stone') {
    for (const y of [-0.33, 0.33]) { // two iron bands across, with rivets
      metal.push(put(new THREE.BoxGeometry(w - 0.012, 0.036, 0.008), w / 2, y * h, z + 0.003));
      for (let i = 0; i < 5; i++) metal.push(put(new THREE.SphereGeometry(0.0085, 8, 6).scale(1, 1, 0.7), 0.04 + i * ((w - 0.08) / 4), y * h, z + 0.008));
    }
    metal.push(put(new THREE.TorusGeometry(0.05, 0.009, 6, 7), mx, 0, z + 0.004, 0, 0, Math.PI / 2));
    gems.push(put(new THREE.CylinderGeometry(0.042, 0.046, 0.014, 7), mx, 0, z + 0.004, Math.PI / 2));
  } else if (heaven) {
    // the sun: two gold rings, sixteen rays, the great gem; a small stone in every corner
    metal.push(put(new THREE.TorusGeometry(0.05, 0.0065, 10, 40), mx, 0, z + 0.006), put(new THREE.TorusGeometry(0.063, 0.0028, 8, 40), mx, 0, z + 0.004));
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? 0.032 : 0.054; metal.push(put(new THREE.ConeGeometry(0.0078, l, 4).scale(1, 1, 0.5), mx + Math.cos(a) * (0.066 + l / 2), Math.sin(a) * (0.066 + l / 2), z + 0.005, 0, 0, a - Math.PI / 2)); }
    gems.push(put(new THREE.IcosahedronGeometry(0.043, 1).scale(1, 1, 0.6), mx, 0, z + 0.008));
    for (const x of [w - 0.03, 0.058]) for (const y of [1, -1]) gems.push(put(new THREE.OctahedronGeometry(0.0125, 0).scale(1, 1, 0.7), x, y * (h / 2 - 0.03), z + 0.008));
  }
  if (metal.length) {
    const g = merge(metal); mesh(g, metalMat, front);
    if (style !== 'codex') mesh(unflip(g.clone().scale(1, 1, -1)), metalMat, back); // (the same on the back)
  }
  if (gems.length) { const g = merge(gems); mesh(g, gemDeco, front); mesh(unflip(g.clone().scale(1, 1, -1)), gemDeco, back); } // (round 14: on the back too - a fighter holds it by the spine with that side to you)
  if (style !== 'primer') { // the bookmark: a ribbon out of the foot of the pages
    const rib = new THREE.PlaneGeometry(0.016, 0.09, 1, 6), q = rib.attributes.position, k = heaven ? '#b3203a' : d.glow;
    for (let i = 0; i < q.count; i++) q.setZ(i, 0.012 * Math.sin((q.getY(i) + 0.045) * 34));
    rib.computeVertexNormals();
    mesh(put(rib, 0.05, -h / 2 - 0.03, 0), std({ color: k, roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color(k), emissiveIntensity: 0.12 }), back);
  }

  // ── leaves turning by themselves while a spell is cast, and its signs rising off the pages ──
  const leaves = Array.from({ length: 3 }, () => new Leaf(pw - 0.006, ph - 0.004, leafMat));
  for (const l of leaves) root.add(l.mesh);
  let nextLeaf = 0.1;
  const signs = [...`火水光風${d.sign}`].map((s, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTex(s), color: d.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.visible = false; root.add(m); return { m, ph: i / 5, x: rnd(-0.8, 0.8) };
  });
  const pageLight = haze(); pageLight.position.z = 0.06; pageLight.scale.set(w * 2.6, h * 1.5, 1); pageLight.visible = false; root.add(pageLight);

  // ── round it: the grandest always has its halo, its motes and its aura; the earth's and the stone's lift bits of their own ──
  const around: Array<(tm: number, c: number) => void> = [], behind = new THREE.Group(); group.add(behind);
  if (heaven) {
    const aura = haze(0.3), halo = new THREE.Group(); behind.position.z = -0.1; behind.add(aura, halo);
    const hm = light({ color: glowCol.clone().multiplyScalar(1.1), opacity: 0.6 });
    const rays = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU, l = i % 3 ? 0.022 : 0.06; return put(new THREE.ConeGeometry(0.0052, l, 3), Math.cos(a) * (0.396 + l / 2), Math.sin(a) * (0.396 + l / 2), 0, 0, 0, a - Math.PI / 2); });
    mesh(merge([new THREE.TorusGeometry(0.39, 0.0038, 6, 72), new THREE.TorusGeometry(0.36, 0.0018, 5, 72), ...rays]), hm, halo);
    around.push((tm, c) => {
      halo.rotation.z = tm * 0.22; halo.scale.setScalar(1 + 0.1 * openK + 0.05 * c); hm.opacity = 0.42 + 0.14 * Math.sin(tm * 1.6) + 0.4 * c;
      aura.scale.setScalar(1.25 + 0.1 * Math.sin(tm * 1.6) + 0.35 * c + 0.25 * openK); aura.material.opacity = 0.2 + 0.05 * Math.sin(tm * 1.6) + 0.14 * c;
    });
  }
  if (heaven || style === 'earth' || style === 'stone') {
    const n = heaven ? 12 : 9, o = new THREE.Object3D();
    const bits = new THREE.InstancedMesh(heaven ? new THREE.OctahedronGeometry(0.0085, 0) : new THREE.DodecahedronGeometry(0.014, 0), heaven ? light({ color: glowCol.clone().multiplyScalar(1.4), opacity: 0.95 }) : clothMat, n);
    bits.frustumCulled = false; group.add(bits);
    around.push((tm, c) => {
      const show = heaven ? 0.7 + 0.5 * c : c; // (clods and pebbles rise only with the spell)
      bits.visible = show > 0.02;
      if (!bits.visible) return;
      for (let i = 0; i < n; i++) {
        const a = tm * (0.5 + (i % 3) * 0.14) * (i % 2 ? 1 : -1) + i * 2.4, R = (w * 0.86 + (i % 4) * 0.035) * (1 + 0.45 * openK);
        o.position.set(Math.cos(a) * R, (((i * 0.37) % 1) - 0.5) * h * 1.15 + Math.sin(tm * 1.3 + i) * 0.03, Math.sin(a) * R * 0.55);
        o.rotation.set(tm + i, tm * 1.4 + i, 0); o.scale.setScalar(show * (0.6 + ((i * 0.61) % 1) * 0.8)); o.updateMatrix(); bits.setMatrixAt(i, o.matrix);
      }
      bits.instanceMatrix.needsUpdate = true;
    });
  }

  // ── the magic circle ──
  const circle = new THREE.Group(); circle.name = 'spell-circle'; circle.visible = false;
  const SEG = 96, RR = d.r;
  const layer = (geo: THREE.BufferGeometry, part: 0 | 1 | 2, zz: number) => { const m = light({ map: circleTex(id, part), color: d.glow }), o = mesh(geo, m, circle); o.position.z = zz; o.renderOrder = 4; return { o, m }; };
  // (round 14, the owner: "the hand circle looks like cropped off, why is half of it empty": the rings were drawn in part, the writing going
  // round as the spell grew - a word half written was a circle half there. They are whole from the start, and come in one after another)
  const outer = layer(new THREE.RingGeometry(RR * 0.72, RR, SEG, 1), 0, 0), star = layer(new THREE.PlaneGeometry(RR * 1.56, RR * 1.56), 1, -0.015), mid = layer(new THREE.PlaneGeometry(RR * 0.62, RR * 0.62), 2, 0.015);
  const far = d.rings > 2 ? layer(new THREE.RingGeometry(RR * 1.06, RR * 1.46, SEG, 1), 0, -0.05) : null; // (a second ring beyond, for the strongest two)
  const disc = haze(); disc.renderOrder = 3; circle.add(disc);

  // the "gem" the game knows: an unseen point in the middle of the circle - the spell leaves from there
  const gemMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: glowCol.clone(), transparent: true, opacity: 0, depthWrite: false });
  const gem = mesh(new THREE.SphereGeometry(0.02, 6, 4), gemMat, circle), glow = haze(); glow.visible = false; circle.add(glow);
  // (where nobody holds it out - a picture of the weapon - the circle turns above the open pages)
  circle.position.set(0, 0.02, 0.2); group.add(circle);

  let clock = Math.random() * 10, openK = 0, lit = 0, ring = 0, quiet = 9, flareT = 9, broke = false, stays = false;
  const pose = () => {
    const e = smooth(openK), phi = e * Math.PI / 2;
    // the spine turns from beside the pages to under them, its two hinges with it
    const dx = -Math.sin(phi) * p, dz = Math.cos(phi) * p;
    front.position.set(dx, 0, dz); front.rotation.y = -(Math.PI - 0.2) * e;
    back.position.set(-dx, 0, -dz); back.rotation.y = -0.2 * e;
    spine.rotation.y = -phi;
    L.set(e); R.set(e);
    root.position.x = -(w / 2) * (1 - e);
  };
  pose();
  return {
    group, gem, gemMat, glow, color: glowCol.clone(), materials,
    book: {
      def: d, circle, behind,
      open: () => openK,
      hold: () => { const e = smooth(openK); return { x: root.position.x + (w / 2) * (1 - e), y: -h / 2, z: -(t / 2) * (1 - e) - (t * 0.26 + 0.012) * e }; },
      stay: (on) => { stays = on; },
      flare: () => { flareT = 0; ring = 1; },
      shatter: () => { broke = true; ring = 0; },
    },
    update(_time, dt, charge, fury = 0) {
      clock += dt;
      if (charge > 0.03 || stays) quiet = 0;
      if (charge <= 0.03) { quiet += dt; broke = false; }
      const still = dt <= 0; // (a picture of it)
      if (still) { openK = charge > 0.03 ? 1 : 0; lit = ring = charge; }
      else {
        // it opens as you write, stays open between one word and the next, and shuts when nothing is being cast
        openK = clamp01(openK + (quiet < 1.6 ? 3.4 : -2.1) * dt);
        lit += (charge - lit) * Math.min(1, dt * 5);
        const full = charge > 0.03 && !broke ? 0.4 + 0.6 * charge : 0;
        ring += (full - ring) * Math.min(1, dt * (full > ring ? 4.5 : 9));
        flareT += dt;
      }
      pose();
      const c = smooth(lit), pulse = 0.5 + 0.5 * Math.sin(clock * 4);
      if (style !== 'primer') coverMat.emissiveIntensity = (style === 'codex' ? 0.12 : 0.3) + 0.08 * pulse + 0.8 * c + fury * 0.3;
      gemDeco.emissiveIntensity = 0.25 + 0.1 * pulse + 1.1 * c;
      pageL.emissiveIntensity = pageR.emissiveIntensity = openK * (0.1 + 1.5 * c);
      for (const f of around) f(clock, c);
      // leaves turn, faster the stronger the spell
      if (openK > 0.92 && c > 0.04 && !still) {
        nextLeaf -= dt * (0.7 + c * 1.6);
        if (nextLeaf <= 0) { const l = leaves.find((x) => x.t < 0); if (l) { l.t = 0; l.dur = rnd(0.42, 0.6); } nextLeaf = rnd(0.16, 0.4); }
      }
      for (const l of leaves) if (openK < 0.9) l.stop(); else l.step(dt, p * 0.16);
      for (const s of signs) {
        s.m.visible = openK > 0.9 && c > 0.03;
        if (!s.m.visible) continue;
        const u = (clock * 0.55 + s.ph) % 1;
        s.m.position.set(s.x * w * (1 - 0.3 * u) + Math.sin(clock * 2 + s.x * 9) * 0.02, -0.06 + u * 0.16, p + 0.03 + u * 0.24); s.m.scale.setScalar(0.05 + 0.035 * u);
        s.m.material.opacity = Math.sin(u * Math.PI) * c;
      }
      pageLight.visible = openK > 0.5 && c > 0.01; pageLight.material.opacity = c * 0.28 * openK;
      // the circle
      const fl = flareT < 0.6 ? 1 - flareT / 0.6 : 0, k = Math.max(ring, fl);
      circle.visible = k > 0.02;
      if (!circle.visible) return;
      circle.scale.setScalar(0.62 + 0.38 * smooth(ring) + (fl > 0 ? 0.34 * (1 - fl) : 0));
      const turn = clock * (0.5 + c * 0.9), show = fl > 0 ? fl * 1.5 : 1;
      outer.o.rotation.z = turn * 0.7; outer.m.opacity = Math.min(1, 0.95 * show * Math.min(1, k * 2));
      star.o.rotation.z = -turn; star.m.opacity = Math.min(1, show * clamp01((k - 0.3) / 0.35) * 0.9);
      mid.m.opacity = Math.min(1, show * clamp01((k - 0.5) / 0.3)); mid.o.scale.setScalar(1 + 0.06 * pulse);
      if (far) { far.o.scale.setScalar(0.8 + 0.2 * smooth((k - 0.45) / 0.35)); far.o.rotation.z = -turn * 0.45; far.m.opacity = Math.min(1, 0.6 * show * clamp01((k - 0.45) / 0.3)); }
      disc.scale.setScalar(RR * (2.1 + 2.4 * fl)); disc.material.opacity = 0.1 + 0.16 * ring + 0.75 * fl;
    },
  };
}
