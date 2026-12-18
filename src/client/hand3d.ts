// 0.9.9.9.9.9 (round 14, the owner: "please work on 1st person hands again, it is okay if they are low poly, just make them accurate,
// no any sus joints … the fingers, nails, the wrist especially"): your hands in first person. They were capsules, balls and rings put
// together (fphands.ts), and every joint showed. Now one hand, one skin: a real hand's shape (handdata.ts: WebXR's "generic-hand",
// MIT) with its bones, rounded once more, its wrist grown on into the forearm, so it bends at the knuckles and at the wrist the way a
// hand does and goes from one hold to another without a second hand. Each character's own (0.9.9.9.9.8 round 2, the owner: "make
// every character individual hands"):
//   · Wizard: thin, pale, the tendons showing; a wide robe sleeve, open like a bell at the wrist, with a gold hem;
//   · Witch: slender, long dark nails that run to a point, a silver ring; a violet sleeve with a hem cut in points;
//   · Goblin: thick green fingers, knobbly at the joints, veins, curved claws; a leather bracer over a rough sleeve;
//   · Knight: a leather glove under jointed steel - a plate on every bone, lames over the back of the hand, a flared cuff.
//
// The hand's own space: the fingers up (+y), the back of the hand at +z, the thumb at -x, the middle of the palm at the origin (a right
// hand; a left one is this in a group mirrored along x). A shape (Shape) says how far each joint bends; `aim` turns the forearm, and
// the wrist follows. The nails, the claws and the plates lie on the skin itself: they are cast onto it, not put beside it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HAND } from './handdata';

export type HandKind = 'wizard' | 'witch' | 'goblin' | 'knight';
export const handKind = (k: string): HandKind => (['wizard', 'witch', 'goblin', 'knight'] as const).find((x) => x === k) ?? 'wizard';
/** how far the joints bend, in radians: a finger's [sideways (+ towards the little finger), knuckle, middle joint, last joint]; the thumb's
 *  [in front of the palm, towards the fingers, rolled, its two joints] */
export interface Shape { thumb: [number, number, number, number, number]; fingers: Array<[number, number, number, number]>; /** the palm closing (0 … 1) */ cup?: number }
export interface FpHand {
  /** the hand, in its own space (add it to whatever it holds) */
  hand: THREE.Group;
  /** where the forearm starts, in that space */
  wrist: THREE.Vector3;
  /** the sleeve: stretched along y on a long reach */
  sleeve: THREE.Group;
  set(s: Shape): void;
  /** the forearm's way from the wrist, in the hand's space; `stretch`: how much longer than usual */
  aim(dir: THREE.Vector3, stretch?: number): void;
  dispose(): void;
}

// ── the bones ───────────────────────────────────────────────────────────────────────────────────────────
/** which bone each hangs on (handdata's order: the wrist; the thumb's three; four of each finger); 20: the forearm */
const PARENT = [-1, 0, 1, 2, 0, 4, 5, 6, 0, 8, 9, 10, 0, 12, 13, 14, 0, 16, 17, 18, -1], FOREARM = 20, NB = 21;
/** the knuckle's bone of each finger, the index first */
const KNUCKLE = [5, 9, 13, 17];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const bell = (x: number, w: number) => Math.exp(-(x * x) / (w * w));

/** what makes a character's hand: the fingers' thickness and length, the palm's width and depth, knobbly joints, tendons */
const BUILD: Record<HandKind, { rad: number; tip: number; len: number; w: number; d: number; knob: number; tendon: number }> = {
  wizard: { rad: 0.96, tip: 0.94, len: 1.04, w: 0.95, d: 0.94, knob: 0.07, tendon: 0.0042 },
  witch: { rad: 0.88, tip: 0.8, len: 1.08, w: 0.89, d: 0.88, knob: 0.04, tendon: 0.003 },
  goblin: { rad: 1.24, tip: 1.12, len: 1.0, w: 1.08, d: 1.16, knob: 0.2, tendon: 0.006 },
  knight: { rad: 1.1, tip: 1.08, len: 1.0, w: 1.02, d: 1.06, knob: 0, tendon: 0 },
};

interface Rest { p: THREE.Vector3[]; q: THREE.Quaternion[]; /** the fingertips, thumb first */ tip: THREE.Vector3[]; /** half a finger's thickness, thumb first */ pad: number[] }
interface Skin { pos: Float32Array; w: Float32Array; tri: Uint32Array; n: number }
interface Piece { g: THREE.BufferGeometry; m: string }

const bytes = (s: string) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
let bare: Skin | null = null;
/** the hand from its file, with room for the forearm's bone; rounded once (Loop's way: every edge gets a point of its own) */
function bareHand(): Skin {
  if (bare) return bare;
  const raw = new Int16Array(bytes(HAND.pos).buffer), sk = bytes(HAND.skin), tri = new Uint16Array(bytes(HAND.tri).buffer), n = raw.length / 3;
  const P = Array.from(raw, (x) => x / 1e5), W = new Float32Array(n * NB);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) W[i * NB + sk[i * 8 + k]] += sk[i * 8 + 4 + k] / 255;
  const edge = new Map<number, { i: number; a: number; b: number; far: number[] }>(), key = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);
  let count = n;
  for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = tri[t + k], b = tri[t + ((k + 1) % 3)], c = tri[t + ((k + 2) % 3)], e = edge.get(key(a, b));
    if (e) e.far.push(c); else edge.set(key(a, b), { i: count++, a, b, far: [c] });
  }
  const near: number[][] = Array.from({ length: n }, () => []), rim: number[][] = Array.from({ length: n }, () => []);
  for (const e of edge.values()) { near[e.a].push(e.b); near[e.b].push(e.a); if (e.far.length < 2) { rim[e.a].push(e.b); rim[e.b].push(e.a); } }
  const pos = new Float32Array(count * 3), w = new Float32Array(count * NB);
  w.set(W);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) {
    const at = (k: number) => P[k * 3 + c], me = at(i);
    if (rim[i].length === 2) pos[i * 3 + c] = 0.75 * me + 0.125 * (at(rim[i][0]) + at(rim[i][1]));
    else { const m = near[i].length, beta = m === 3 ? 3 / 16 : 3 / (8 * m); pos[i * 3 + c] = me * (1 - m * beta) + beta * near[i].reduce((s, k) => s + at(k), 0); }
  }
  for (const e of edge.values()) {
    for (let c = 0; c < 3; c++) { const at = (k: number) => P[k * 3 + c]; pos[e.i * 3 + c] = e.far.length === 2 ? 0.375 * (at(e.a) + at(e.b)) + 0.125 * (at(e.far[0]) + at(e.far[1])) : 0.5 * (at(e.a) + at(e.b)); }
    for (let b = 0; b < NB; b++) w[e.i * NB + b] = 0.5 * (W[e.a * NB + b] + W[e.b * NB + b]);
  }
  const out: number[] = [];
  for (let t = 0; t < tri.length; t += 3) {
    const [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]], ab = edge.get(key(a, b))!.i, bc = edge.get(key(b, c))!.i, ca = edge.get(key(c, a))!.i;
    out.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
  }
  return (bare = { pos, w, tri: new Uint32Array(out), n: count });
}

// ── one character's hand ────────────────────────────────────────────────────────────────────────────────
interface Made { rest: Rest; inverses: THREE.Matrix4[]; geos: Piece[]; arm: Piece[]; sleeve: Piece[]; mats: Record<string, THREE.Material> }
const made = new Map<HandKind, Made>();

const mat4 = (p: THREE.Vector3, q: THREE.Quaternion) => new THREE.Matrix4().compose(p, q, V3(1, 1, 1));

/** the bones and the skin after a character's build */
function grown(kind: HandKind): { rest: Rest; skin: Skin } {
  const B = BUILD[kind], src = bareHand(), p0 = [...HAND.bones.map((b) => V3(...b.p)), V3(...HAND.bones[0].p)], q = [...HAND.bones.map((b) => new THREE.Quaternion(...b.q)), new THREE.Quaternion()];
  const tip0 = HAND.tips.map((t) => V3(...t)), palm = (v: THREE.Vector3) => V3(v.x * B.w, v.y, v.z * B.d);
  const p = p0.map((v, i) => (i % 4 === 0 || i % 4 === 1 ? palm(v) : v.clone())); // (the wrist, the metacarpals, the knuckles: with the palm)
  const back = q.map((x) => x.clone().invert());
  const chain = (from: number, at0: THREE.Vector3) => at0.clone().sub(p0[from]).applyQuaternion(back[from]).multiply(V3(1, 1, B.len)).applyQuaternion(q[from]).add(p[from]);
  for (const b of [2, 3]) p[b] = chain(b - 1, p0[b]);
  for (const k of KNUCKLE) for (const b of [k + 1, k + 2]) p[b] = chain(b - 1, p0[b]);
  const tip = [3, 7, 11, 15, 19].map((b, i) => chain(b, tip0[i]));
  const end0 = (b: number) => (b % 4 === 3 ? tip0[(b + 1) / 4 - 1] : p0[b + 1]), long = p0.map((v, b) => (b === 0 || b === FOREARM ? 1 : end0(b).distanceTo(v)));
  const own = (b: number) => b > 0 && b < 20 && b % 4 !== 0; // (the fingers' metacarpals move with the palm, as the wrist does)
  const pos = new Float32Array(src.n * 3), w = src.w.slice(), v = V3(), l = V3(), o = V3();
  const line = KNUCKLE.map((k) => [p[k].x, p[k].y]), wy = p[0].y;
  for (let i = 0; i < src.n; i++) {
    v.fromArray(src.pos, i * 3); o.set(0, 0, 0);
    for (let b = 0; b < 20; b++) {
      const k = src.w[i * NB + b];
      if (k <= 0) continue;
      if (!own(b)) { o.add(palm(v).multiplyScalar(k)); continue; }
      l.copy(v).sub(p0[b]).applyQuaternion(back[b]);
      const t = -l.z / long[b], last = b % 4 === 3, root = b === 1; // (root: the thumb's metacarpal, in the ball of the thumb)
      let r = root ? (1 + B.rad) / 2 : B.rad + (last ? (B.tip - B.rad) * clamp01(t) : 0);
      if (!root) r *= 1 + B.knob * ((b % 4 === 1 || b === 2 ? 0.7 : 1) * bell(t, 0.2) + (last ? 0 : bell(t - 1, 0.2)));
      o.add(l.set(l.x * r, l.y * r, l.z * (root ? 1 : B.len)).applyQuaternion(q[b]).add(p[b]).multiplyScalar(k));
    }
    // the tendons, from the wrist to each knuckle, under the skin of the back of the hand
    if (B.tendon && o.z > 0.004 && o.y > wy && o.y < 0.075) for (const [kx, ky] of line) {
      const t = (o.y - wy) / (ky - wy), x = kx * (0.3 + 0.7 * t);
      if (t < 1) o.z += B.tendon * bell(o.x - x, 0.0085) * smooth(0.05, 0.4, t) * (1 - smooth(0.8, 1, t));
    }
    pos.set([o.x, o.y, o.z], i * 3);
    // below the wrist the skin is the forearm's: it bends there, over a few centimetres
    const f = 1 - smooth(wy - 0.03, wy + 0.022, o.y);
    if (f > 0) { for (let b = 0; b < 20; b++) w[i * NB + b] *= 1 - f; w[i * NB + FOREARM] = f; }
  }
  // the forearm: the wrist's rim carried on down, an oval that widens towards the elbow (inside the sleeve)
  const use = new Set<string>(), next = new Map<number, number>();
  for (let t = 0; t < src.tri.length; t += 3) for (let k = 0; k < 3; k++) use.add(`${src.tri[t + k]},${src.tri[t + ((k + 1) % 3)]}`);
  for (const e of use) { const [a, b] = e.split(',').map(Number); if (!use.has(`${b},${a}`)) next.set(b, a); }
  const ring = [[...next.keys()][0]]; while (ring.length < next.size) ring.push(next.get(ring[ring.length - 1])!);
  let lx = 9, hx = -9, lz = 9, hz = -9; for (const i of ring) { lx = Math.min(lx, pos[i * 3]); hx = Math.max(hx, pos[i * 3]); lz = Math.min(lz, pos[i * 3 + 2]); hz = Math.max(hz, pos[i * 3 + 2]); }
  const cx = (lx + hx) / 2, cz = (lz + hz) / 2, A = (hx - lx) / 2, C = (hz - lz) / 2;
  const more: number[] = [], moreW: number[] = [], tris = [...src.tri]; let prev = ring, n = src.n;
  for (const [y, ka, kc, keep] of [[-0.128, 1.0, 1.02, 0.5], [-0.152, 1.02, 1.08, 0], [-0.19, 1.09, 1.24, 0], [-0.25, 1.22, 1.5, 0], [-0.34, 1.36, 1.8, 0]]) {
    const row: number[] = [], mid = 1 - clamp01((-0.11 - y) / 0.15);
    for (const i of ring) {
      const ax = (pos[i * 3] - cx) / A, az = (pos[i * 3 + 2] - cz) / C, r = Math.hypot(ax, az) || 1, kk = 1 / r + (1 - 1 / r) * keep;
      more.push(cx * mid + ax * kk * A * ka, y, cz * mid + az * kk * C * kc);
      const ww = new Array<number>(NB).fill(0); ww[FOREARM] = 1; moreW.push(...ww); row.push(n++);
    }
    for (let k = 0; k < ring.length; k++) { const a = prev[k], b = prev[(k + 1) % ring.length], c = row[k], d = row[(k + 1) % ring.length]; tris.push(a, b, c, b, d, c); }
    prev = row;
  }
  const P = new Float32Array(n * 3), WW = new Float32Array(n * NB); P.set(pos); P.set(more, pos.length); WW.set(w); WW.set(moreW, w.length);
  return { rest: { p, q, tip, pad: [0, 0, 0, 0, 0] }, skin: { pos: P, w: WW, tri: new Uint32Array(tris), n } };
}

/** rays onto the skin of some bones: where the nails, the plates and the veins lie */
function caster(skin: Skin, bones: number[]) {
  const t: number[] = [], on = (i: number) => { let s = 0; for (const b of bones) s += skin.w[i * NB + b]; return s > 0.3; };
  for (let k = 0; k < skin.tri.length; k += 3) if (on(skin.tri[k]) && on(skin.tri[k + 1]) && on(skin.tri[k + 2])) t.push(skin.tri[k], skin.tri[k + 1], skin.tri[k + 2]);
  const a = V3(), e1 = V3(), e2 = V3(), h = V3(), s = V3(), qq = V3();
  /** how far along `d` from `o` the skin is (the first of it); null: none */
  return (o: THREE.Vector3, d: THREE.Vector3): number | null => {
    let best: number | null = null;
    for (let k = 0; k < t.length; k += 3) {
      a.fromArray(skin.pos, t[k] * 3); e1.fromArray(skin.pos, t[k + 1] * 3).sub(a); e2.fromArray(skin.pos, t[k + 2] * 3).sub(a);
      h.crossVectors(d, e2); const det = e1.dot(h); if (Math.abs(det) < 1e-12) continue;
      s.copy(o).sub(a); const u = s.dot(h) / det; if (u < -1e-4 || u > 1.0001) continue;
      qq.crossVectors(s, e1); const v = d.dot(qq) / det; if (v < -1e-4 || u + v > 1.0001) continue;
      const far = e2.dot(qq) / det; if (far > 0 && (best === null || far < best)) best = far;
    }
    return best;
  };
}
/** a sheet from rows of points (each as long), its faces towards `out` */
function sheet(rows: THREE.Vector3[][], out: (p: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const n = rows[0].length, pos: number[] = [], idx: number[] = [];
  for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < n; k++) { const a = i * n + k; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const i = rows.length >> 1, k = n >> 1, m = rows[i][k];
  if (rows[i][k - 1].clone().sub(m).cross(rows[i - 1][k].clone().sub(m)).dot(out(m)) < 0) for (let j = 0; j < idx.length; j += 3) { const t = idx[j]; idx[j] = idx[j + 1]; idx[j + 1] = t; }
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** every point of a piece moves with one bone */
function rigid(g: THREE.BufferGeometry, bone: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
const tube = (pts: THREE.Vector3[], r: number, segs = 16) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, 6, false);
/** a bone's own ways: where it starts, along the finger, out of its back, to its side */
const ways = (rest: Rest, b: number) => ({ P: rest.p[b], F: V3(0, 0, -1).applyQuaternion(rest.q[b]), U: Y.clone().applyQuaternion(rest.q[b]), S: X.clone().applyQuaternion(rest.q[b]) });

function make(kind: HandKind): Made {
  const was = made.get(kind);
  if (was) return was;
  const { rest, skin } = grown(kind), pieces: Piece[] = [], ends = [3, 7, 11, 15, 19], half: number[] = [], reach: number[] = [];
  // each finger's thickness and its very end
  ends.forEach((b, f) => {
    const { P, F, S } = ways(rest, b), L = rest.tip[f].distanceTo(P); let e = 0, h = 0;
    for (let i = 0; i < skin.n; i++) { if (skin.w[i * NB + b] < 0.5) continue; const d = V3().fromArray(skin.pos, i * 3).sub(P), t = d.dot(F); e = Math.max(e, t); if (Math.abs(t - L * 0.7) < L * 0.3) h = Math.max(h, Math.abs(d.dot(S))); }
    half[f] = h; reach[f] = e; rest.pad[f] = h * 0.94;
  });

  // ── the skin: a little redder at the knuckles and the fingertips, darker in the folds of the joints ──
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.BufferAttribute(skin.pos, 3)); body.setIndex(new THREE.BufferAttribute(skin.tri, 1)); body.computeVertexNormals();
  {
    const si = new Uint8Array(skin.n * 4), sw = new Float32Array(skin.n * 4), col = new Float32Array(skin.n * 3), nor = body.attributes.normal, v = V3(), l = V3();
    const inv = rest.q.map((x) => x.clone().invert()), red = kind === 'goblin' ? [1.04, 0.96, 0.8] : [1, 0.8, 0.77], lines = kind === 'goblin' ? 0.5 : 0.28;
    for (let i = 0; i < skin.n; i++) {
      const top = Array.from({ length: NB }, (_, b) => [b, skin.w[i * NB + b]] as const).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1;
      top.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w / sum; });
      v.fromArray(skin.pos, i * 3);
      let blush = 0, fold = 0;
      for (const [b, w] of top) {
        if (b < 2 || b > 19 || b % 4 === 0) continue;
        const last = b % 4 === 3, L = last ? reach[b >> 2] : 1;
        l.copy(v).sub(rest.p[b]).applyQuaternion(inv[b]); const t = -l.z, up = l.y > 0;
        if (last) blush += w * 0.55 * smooth(L * 0.35, L, t);
        blush += w * (up ? 0.6 : 0.12) * bell(t, 0.011);
        fold += w * (up ? 0.5 * (bell(t - 0.003, 0.0018) + bell(t + 0.003, 0.0018)) : bell(t, 0.0022));
      }
      // the palm's own lines: round the ball of the thumb, and two across
      if (nor.getZ(i) < -0.35 && v.y > -0.07 && v.y < 0.07) {
        const life = Math.hypot(v.x / (BUILD[kind].w * 1.02) + 0.066, (v.y + 0.04) * 0.86) - 0.066;
        fold += 0.8 * bell(life, 0.0028) * (v.y > -0.065 ? 1 : 0) + 0.7 * bell(v.y - 0.016 - v.x * 0.16, 0.0025) * smooth(-0.045, -0.02, v.x) + 0.7 * bell(v.y - 0.046 + v.x * 0.2 - v.x * v.x * 3, 0.0025) * smooth(-0.04, 0, v.x);
      }
      const k = clamp01(blush) * (kind === 'knight' ? 0 : 0.5), d = 1 - lines * clamp01(fold);
      for (let c = 0; c < 3; c++) col[i * 3 + c] = (1 + (red[c] - 1) * k) * d;
    }
    body.setAttribute('color', new THREE.BufferAttribute(col, 3));
    body.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); body.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }

  // ── nails and claws: on the fingertips' own curve ──
  if (kind !== 'knight') ends.forEach((b, f) => {
    const { P, F, U, S } = ways(rest, b), hit = caster(skin, [b]), H = half[f], E = reach[f], s0 = E * (f ? 0.4 : 0.42), s1 = E * 0.955;
    let side = 0; { let a = 9, z = -9; for (let i = 0; i < skin.n; i++) if (skin.w[i * NB + b] > 0.5) { const d = V3().fromArray(skin.pos, i * 3).sub(P), t = d.dot(F); if (t > E * 0.4 && t < E * 0.8) { a = Math.min(a, d.dot(S)); z = Math.max(z, d.dot(S)); } } side = (a + z) / 2; } // (the bone isn't quite in the finger's middle)
    const at = (s: number, x: number) => { const o = P.clone().addScaledVector(F, s).addScaledVector(S, x + side).addScaledVector(U, 0.09), d = hit(o, U.clone().negate()); return d === null ? null : o.addScaledVector(U, -d); };
    /** the skin there - or, past the fingertip's round edge, the nearest there is towards the middle */
    const on = (s: number, x: number) => { for (let k = 1; k > 0.1; k -= 0.12) { const p = at(s, x * k); if (p) return p; } return null; };
    if (kind === 'goblin') { // a claw: out of the fingertip, bent down to a point
      const root = on(E * 0.62, 0) ?? P.clone().addScaledVector(F, E * 0.6), rows: THREE.Vector3[][] = [];
      for (let k = 0; k <= 9; k++) {
        const u = k / 9, r = H * 0.74 * Math.pow(1 - u, 0.72) + 0.0004, c = root.clone().addScaledVector(F, u * H * 2.9).addScaledVector(U, -H * 0.34 + H * (0.5 * Math.sin(u * Math.PI * 0.62) - 1.25 * u * u)), tilt = 0.4 - 1.5 * u;
        rows.push(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return c.clone().addScaledVector(S, Math.cos(a) * r).addScaledVector(U, Math.sin(a) * r * 0.62 * Math.cos(tilt)).addScaledVector(F, -Math.sin(a) * r * 0.62 * Math.sin(tilt)); }));
      }
      pieces.push({ g: rigid(sheet(rows, (p) => { const d = p.clone().sub(root); return d.addScaledVector(F, -d.dot(F)); }), b), m: 'claw' });
      return;
    }
    const free = kind === 'witch' ? H * 2.5 : H * 0.34, N = 9, rows: THREE.Vector3[][] = [], wide = H * 0.8;
    for (let k = 0; k <= 8; k++) {
      const v = k / 8;
      rows.push(Array.from({ length: N }, (_, i) => {
        const u = (i / (N - 1)) * 2 - 1, w = wide * (0.9 + 0.1 * v), s = s0 + (s1 - s0) * v + H * 0.5 * u * u * (1 - v) - H * 0.34 * u * u * v;
        return (on(s, u * w) ?? P.clone().addScaledVector(F, s).addScaledVector(S, u * w).addScaledVector(U, H * 0.4)).addScaledVector(U, u * u > 0.99 ? -0.0006 : 0.0009 + 0.0007 * (1 - u * u));
      }));
    }
    // the free edge, on past the fingertip
    const last = rows[rows.length - 1], mid = last[(N - 1) / 2], steps = kind === 'witch' ? 8 : 3;
    for (let k = 1; k <= steps; k++) {
      const v = k / steps, narrow = kind === 'witch' ? Math.pow(1 - v, 0.6) * (1 - 0.1 * v) + 0.02 : Math.sqrt(Math.max(0.03, 1 - v * v * 0.8));
      rows.push(last.map((p) => { const d = p.clone().sub(mid), x = d.dot(S); return mid.clone().addScaledVector(S, x * narrow).addScaledVector(U, d.dot(U) * narrow - free * (0.1 * v + (kind === 'witch' ? 0.16 : 0.1) * v * v)).addScaledVector(F, d.dot(F) * (1 - v) + free * v); }));
    }
    pieces.push({ g: rigid(sheet(rows, () => U), b), m: 'nail' });
  });
  if (kind === 'witch') { // the ring, round the ring finger
    const { P, F, U, S } = ways(rest, 13), hit = caster(skin, [13]), c = P.clone().addScaledVector(F, rest.p[14].distanceTo(P) * 0.58), pts: THREE.Vector3[] = [];
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, d = S.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a)), h = hit(c.clone().addScaledVector(d, 0.08), d.clone().negate()) ?? 0.06; pts.push(c.clone().addScaledVector(d, 0.08 - h + 0.0012)); }
    pieces.push({ g: rigid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, 0.0028, 7, true), 13), m: 'ring' });
    pieces.push({ g: rigid(new THREE.OctahedronGeometry(0.0075, 1).scale(1, 1, 0.7).applyMatrix4(mat4(pts[5].clone().addScaledVector(U, 0.0035), new THREE.Quaternion().setFromUnitVectors(Z, U))), 13), m: 'gem' });
  }

  // ── the back of the hand: the goblin's veins, the knight's steel ──
  const backHit = caster(skin, [0, 1, 4, 5, 8, 9, 12, 13, 16, 17]), onBack = (x: number, y: number, up: number) => { const d = backHit(V3(x, y, 0.2), V3(0, 0, -1)); return V3(x, y, (d === null ? 0.02 : 0.2 - d) + up); };
  if (kind === 'goblin') for (const [r, ...p] of [[0.0034, 0.006, -0.1, 0.012, -0.06, 0.002, -0.025, 0.012, 0.012, 0.004, 0.05], [0.0028, 0.011, -0.055, 0.03, -0.03, 0.034, 0.005, 0.046, 0.036], [0.0026, 0.004, -0.02, -0.018, -0.004, -0.026, 0.028, -0.042, 0.052], [0.0022, 0.012, 0.012, 0.026, 0.03, 0.026, 0.054]]) {
    const pts: THREE.Vector3[] = []; for (let k = 0; k < p.length; k += 2) pts.push(V3(p[k], p[k + 1], 0));
    pieces.push({ g: rigid(tube(new THREE.CatmullRomCurve3(pts).getPoints(18).map((v, i) => onBack(v.x, v.y, -r * (0.3 + 1.2 * (1 - smooth(0, 4, Math.min(i, 18 - i)))))), r, 30), 0), m: 'vein' });
  }
  if (kind === 'knight') {
    /** the edges of a plate, down to the glove */
    const edges = (rows: THREE.Vector3[][], low: THREE.Vector3[][], b: number) => {
      const z = rows.length - 1, n = rows[0].length - 1, c0 = rows[z >> 1][n >> 1];
      for (const [top, bot] of [[rows[0], low[0]], [rows[z], low[z]], [rows.map((r) => r[0]), low.map((r) => r[0])], [rows.map((r) => r[n]), low.map((r) => r[n])]])
        pieces.push({ g: rigid(sheet([top, top.map((p, i) => p.clone().lerp(bot[i], 0.5)), bot], (p) => p.clone().sub(c0)), b), m: 'edge' });
    };
    /** a plate over one bone: `s` from … to along it (1 = its length), `a` how far round to each side, `lift` how far off the glove at its near and far end */
    const plate = (b: number, s: [number, number], a: number, lift: [number, number], len: number, cap = false, wide = 1) => { // (cap: round over the fingertip; wide: how much of it its near end goes round - the fingers meet there)
      const { P, F, U, S } = ways(rest, b), hit = caster(skin, [b - 1, b, b + 1].filter((x) => x > 0 && x < 20)), rows: THREE.Vector3[][] = [], low: THREE.Vector3[][] = [];
      for (let k = 0; k <= 6; k++) {
        const v = cap ? Math.sin((k / 6) * Math.PI * 0.5) : k / 6, along = (s[0] + (s[1] - s[0]) * v) * len, c = P.clone().addScaledVector(F, along), from = cap ? Math.min(along, 0.74 * len) : along, shut = cap ? Math.sqrt(Math.max(0.02, 1 - clamp01((along - from) / ((s[1] - 0.74) * len)) ** 2)) : 1, row: THREE.Vector3[] = [], under: THREE.Vector3[] = [];
        for (let i = 0; i <= 12; i++) {
          const u = (i / 12) * 2 - 1, an = u * a * (1 - 0.18 * v * u * u) * (wide + (1 - wide) * v), d = U.clone().multiplyScalar(Math.cos(an)).addScaledVector(S, Math.sin(an)), h = hit(P.clone().addScaledVector(F, from).addScaledVector(d, 0.09), d.clone().negate()), r = (h === null ? 0.02 : 0.09 - h) * shut;
          row.push(c.clone().addScaledVector(d, r + lift[0] + (lift[1] - lift[0]) * v + (1 - u * u) * 0.0012)); under.push(c.clone().addScaledVector(d, Math.max(0, r - 0.001)));
        }
        rows.push(row); low.push(under);
      }
      pieces.push({ g: rigid(sheet(rows, (p) => { const d = p.clone().sub(P); return d.addScaledVector(F, -d.dot(F)); }), b), m: 'steel' });
      edges(rows, low, b);
    };
    KNUCKLE.forEach((k, f) => {
      plate(k, [0.26, 0.96], 1.5, [0.0062, 0.0036], rest.p[k + 1].distanceTo(rest.p[k]), false, 0.66); plate(k + 1, [-0.06, 0.94], 1.5, [0.0062, 0.0034], rest.p[k + 2].distanceTo(rest.p[k + 1])); plate(k + 2, [-0.1, 1.07], 1.55, [0.0062, 0.0024], reach[f + 1], true);
      // the knuckle: a dome over the joint
      const { P, F, U } = ways(rest, k), h = caster(skin, [k - 1, k])(P.clone().addScaledVector(U, 0.1), U.clone().negate()) ?? 0.08, r = half[f + 1] * 1.2;
      pieces.push({ g: rigid(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1.12).applyMatrix4(mat4(P.clone().addScaledVector(U, 0.1 - h - r * 0.28).addScaledVector(F, -0.002), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(F.clone().cross(U), U, F.clone().negate())))), k), m: 'steel' });
    });
    plate(1, [0.3, 0.97], 1.0, [0.0062, 0.004], rest.p[2].distanceTo(rest.p[1])); plate(2, [-0.02, 0.96], 1.45, [0.0056, 0.0036], rest.p[3].distanceTo(rest.p[2])); plate(3, [-0.08, 1.07], 1.5, [0.0056, 0.0024], reach[0], true);
    // the back of the hand: three lames, each over the next, riveted at the sides
    for (const [y0, y1, up] of [[-0.084, -0.03, 0.0085], [-0.038, 0.016, 0.0075], [0.008, 0.06, 0.0065]]) {
      const rows: THREE.Vector3[][] = [], low: THREE.Vector3[][] = [];
      for (let k = 0; k <= 6; k++) {
        const v = k / 6, row: THREE.Vector3[] = [], under: THREE.Vector3[] = [];
        for (let i = 0; i <= 14; i++) { const u = (i / 14) * 2 - 1, y = y0 + (y1 - y0) * v + 0.012 * (1 - u * u) * (0.4 + 0.6 * v), w = clamp01((y + 0.085) / 0.15), l = -0.044 - 0.014 * w, r = 0.046 + 0.016 * w, x = l + ((r - l) * (u + 1)) / 2; row.push(onBack(x, y, up - 0.003 * v + 0.004 * (1 - u * u))); under.push(onBack(x, y, -0.002)); }
        rows.push(row); low.push(under);
      }
      pieces.push({ g: rigid(sheet(rows, () => Z), 0), m: 'steel' });
      edges(rows, low, 0);
      for (const i of [1, 13]) pieces.push({ g: rigid(new THREE.SphereGeometry(0.0042, 10, 6).applyMatrix4(mat4(rows[2][i], new THREE.Quaternion())), 0), m: 'gold' });
    }
  }

  // ── round the forearm: its own space, from the wrist down its -y (the sleeve's middle at y -0.6, 0.95 long) ──
  const arm: Piece[] = [], sleeve: Piece[] = [], band = (R: number, r: number, y: number, z = 0.78) => new THREE.TorusGeometry(R, r, 7, 32).rotateX(Math.PI / 2).scale(1, 1, z).translate(0, y, 0);
  const turned = (pts: number[][], segs: number) => lathe(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs).scale(1, 1, 0.9);
  if (kind === 'wizard') {
    // a robe: wide at the wrist, open like a bell, a gold hem round the opening; the shirt's cuff inside it, close round the wrist
    const robe = (t: number) => 0.142 - 0.026 * Math.sin(t * Math.PI) + (t > 0.74 ? 0.036 * ((t - 0.74) / 0.26) ** 1.6 : 0);
    sleeve.push({ g: sleeveGeo(robe, 36), m: 'sleeve' });
    for (const [a, b] of [[0.955, 1.004], [0.9, 0.915]]) sleeve.push({ g: sleeveGeo((t) => robe(Math.min(1, t)) + 0.0035 * Math.sin(clamp01((t - a) / (b - a)) * Math.PI) ** 0.4 + 0.0005, 36, 6, undefined, a, b), m: 'gold' }, { g: sleeveGeo((t) => robe(Math.min(1, t)) - 0.0035 * Math.sin(clamp01((t - a) / (b - a)) * Math.PI) ** 0.4 - 0.0005, 36, 6, undefined, a, b), m: 'gold' }); // (woven in: it folds with the cloth, inside and out)
    sleeve.push({ g: sleeveGeo((t) => (t < 0.8 ? 0.07 : 0.07 - 0.008 * Math.sin(((t - 0.8) / 0.2) * Math.PI)), 26, 20, (x, y, z) => [x, y + 0.03, z * 0.84]), m: 'cuff' });
  } else if (kind === 'witch') {
    // a fitted violet sleeve, its hem cut in points over the wrist; a thin dark chain
    sleeve.push({ g: sleeveGeo((t) => 0.15 - 0.065 * t + 0.01 * Math.sin(t * Math.PI) + (t > 0.86 ? (0.03 * (t - 0.86)) / 0.14 : 0), 40, 22, (x, y, z, a, t) => [x, t > 0.82 ? y + 0.055 * Math.max(0, Math.cos(a * 6)) ** 2 * ((t - 0.82) / 0.18) : y, z]), m: 'sleeve' });
    sleeve.push({ g: band(0.108, 0.007, 0.33, 1), m: 'trim' });
    arm.push({ g: band(0.0475, 0.0026, -0.05), m: 'trim' });
  } else if (kind === 'goblin') {
    // a rough tunic sleeve, rolled back; a leather bracer with two straps
    sleeve.push({ g: sleeveGeo((t) => 0.165 - 0.05 * t + 0.014 * Math.sin(t * Math.PI) + (t > 0.9 ? 0.02 * Math.sin(((t - 0.9) / 0.1) * Math.PI) : 0), 24, 16), m: 'sleeve' });
    arm.push({ g: turned([[0.0655, -0.062], [0.0675, -0.056], [0.071, -0.06], [0.088, -0.15], [0.116, -0.24], [0.127, -0.3]], 26), m: 'leather' });
    for (const [y, r] of [[-0.095, 0.0795], [-0.19, 0.103]]) arm.push({ g: band(r, 0.0075, y, 0.9), m: 'strap' }, { g: new THREE.BoxGeometry(0.024, 0.024, 0.008).translate(0, y, r * 0.9 + 0.006), m: 'buckle' });
  } else {
    // a flared steel cuff with rivets over a ridged vambrace; the glove shows between the cuff and the hand
    sleeve.push({ g: sleeveGeo((t) => 0.135 - 0.03 * t + 0.01 * Math.sin(t * Math.PI * 5) * (t < 0.85 ? 1 : 0), 28, 30), m: 'steel' });
    arm.push({ g: turned([[0.0625, -0.04], [0.0655, -0.034], [0.0695, -0.04], [0.078, -0.1], [0.108, -0.17], [0.128, -0.2], [0.131, -0.215], [0.122, -0.22]], 30), m: 'steel' });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; arm.push({ g: new THREE.SphereGeometry(0.0065, 8, 6).translate(Math.cos(a) * 0.116, -0.178, Math.sin(a) * 0.116 * 0.9), m: 'gold' }); }
  }
  const out: Made = { rest, inverses: rest.p.map((p, b) => mat4(p, rest.q[b]).invert()), geos: [{ g: body, m: kind === 'knight' ? 'glove' : 'skin' }, ...joined(pieces)], arm: joined(arm), sleeve: joined(sleeve), mats: materials(kind) };
  made.set(kind, out);
  return out;
}
/** all the pieces of one material in one mesh */
function joined(pieces: Piece[]): Piece[] {
  const by = new Map<string, THREE.BufferGeometry[]>();
  for (const p of pieces) {
    const q = p.g.index ? p.g.toNonIndexed() : p.g;
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(k)) q.deleteAttribute(k);
    (by.get(p.m) ?? by.set(p.m, []).get(p.m)!).push(q);
  }
  return [...by].flatMap(([m, list]) => { const g = mergeGeometries(list, false); return g ? [{ g, m }] : []; });
}

function materials(kind: HandKind): Record<string, THREE.Material> {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o), two = { side: THREE.DoubleSide };
  if (kind === 'knight') return {
    glove: std({ color: 0x3b3029, roughness: 0.86, vertexColors: true }), steel: std({ color: 0xc7ccd6, metalness: 0.55, roughness: 0.3, ...two }), edge: std({ color: 0x7c8492, metalness: 0.5, roughness: 0.4, ...two }), gold: std({ color: 0xc9a227, metalness: 0.45, roughness: 0.35 }),
  };
  if (kind === 'goblin') return {
    skin: std({ color: 0x84933f, roughness: 0.74, vertexColors: true }), vein: std({ color: 0x667f33, roughness: 0.7 }), claw: std({ color: 0x3b3022, roughness: 0.38, ...two }),
    leather: std({ color: 0x5c3a20, roughness: 0.82, ...two }), strap: std({ color: 0x2e1d10, roughness: 0.7 }), buckle: std({ color: 0xb08d4a, metalness: 0.5, roughness: 0.4 }), sleeve: std({ color: 0x7a4e2c, roughness: 0.92, ...two }),
  };
  if (kind === 'witch') return {
    skin: std({ color: 0xeedcd8, roughness: 0.56, vertexColors: true }), nail: std({ color: 0x35104a, roughness: 0.16, metalness: 0.1, ...two }), ring: std({ color: 0xd8dce6, metalness: 0.7, roughness: 0.25 }), gem: std({ color: 0x8b4dff, roughness: 0.12, emissive: 0x4b1fa0, emissiveIntensity: 0.5 }),
    sleeve: std({ color: 0x7a56bd, roughness: 0.85, ...two }), trim: std({ color: 0x2b1a3f, roughness: 0.5 }),
  };
  return {
    skin: std({ color: 0xf4e1d6, roughness: 0.6, vertexColors: true }), nail: std({ color: 0xf3d3c8, roughness: 0.3, ...two }),
    sleeve: std({ color: 0x3463c8, roughness: 0.86, ...two }), cuff: std({ color: 0xdfe6f5, roughness: 0.9, ...two }), gold: std({ color: 0xd4ad3a, metalness: 0.4, roughness: 0.35 }),
  };
}

/** a lathe whose faces look outwards (the order of the profile decides it) */
function lathe(pts: THREE.Vector2[], segs: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts, segs), n = pts.length;
  noSeam(g, n);
  const p = g.attributes.position, nn = g.attributes.normal;
  let dot = 0;
  for (let i = 0; i < p.count; i += 7) dot += p.getX(i) * nn.getX(i) + p.getZ(i) * nn.getZ(i);
  if (dot >= 0) return g;
  g.dispose();
  const r = new THREE.LatheGeometry([...pts].reverse(), segs);
  noSeam(r, n);
  return r;
}
/** smooth normals, the first column's the same as the last's (they stand in one place: a hard line ran down every sleeve) */
function noSeam(g: THREE.BufferGeometry, n: number) {
  g.computeVertexNormals();
  const a = g.attributes.normal as THREE.BufferAttribute, e = a.count - n, u = V3(), v = V3();
  for (let i = 0; i < n; i++) { u.fromBufferAttribute(a, i).add(v.fromBufferAttribute(a, e + i)).normalize(); a.setXYZ(i, u.x, u.y, u.z); a.setXYZ(e + i, u.x, u.y, u.z); }
}
/** the sleeve's profile: [t 0 (elbow) … 1 (wrist), radius] → a lathe 0.95 long, centred */
function sleeveGeo(radius: (t: number) => number, segs = 30, steps = 18, shape?: (x: number, y: number, z: number, a: number, t: number) => [number, number, number], from = 0, to = 1) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) { const t = from + ((to - from) * i) / steps; pts.push(new THREE.Vector2(radius(t), -0.475 + t * 0.95)); }
  const g = lathe(pts, segs);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = (y + 0.475) / 0.95;
    // cloth folds, deeper towards the elbow
    const k = 1 + 0.045 * Math.sin(a * 3 + y * 6) * (0.35 + 0.65 * (1 - t)) + 0.02 * Math.sin(a * 7 - y * 3);
    let v: [number, number, number] = [x * k, y, z * k];
    if (shape) v = shape(v[0], v[1], v[2], a, t);
    p.setXYZ(i, v[0], v[1], v[2]);
  }
  noSeam(g, steps + 1);
  return g;
}

// ── holding something ───────────────────────────────────────────────────────────────────────────────────
const q1 = new THREE.Quaternion(), e1 = new THREE.Euler();
/** how a bone is turned from its rest in a shape */
function bend(s: Shape, b: number, out: THREE.Quaternion): THREE.Quaternion {
  if (b === 1) return out.setFromEuler(e1.set(-s.thumb[0], s.thumb[1], s.thumb[2]));
  if (b === 2 || b === 3) return out.setFromAxisAngle(X, -s.thumb[b + 1]);
  const cup = s.cup ?? 0;
  if (b === 12 || b === 16) return out.setFromAxisAngle(X, (b === 12 ? -0.07 : -0.16) * cup);
  const j = b % 4, f = s.fingers[(b >> 2) - 1];
  if (b < 4 || b > 19 || !j || !f) return out.identity();
  if (j === 1) return out.setFromAxisAngle(Y, -f[0]).multiply(q1.setFromAxisAngle(X, -f[1]));
  return out.setFromAxisAngle(X, -f[j]);
}
/** where a finger's joints and its tip are in a shape (0: the thumb) - four points */
function joints(rest: Rest, s: Shape, f: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [], p = rest.p[0].clone(), q = rest.q[0].clone(), t = new THREE.Quaternion();
  let from = 0;
  for (const b of f ? [f * 4, f * 4 + 1, f * 4 + 2, f * 4 + 3] : [1, 2, 3]) {
    const back = rest.q[from].clone().invert();
    p.add(rest.p[b].clone().sub(rest.p[from]).applyQuaternion(back).applyQuaternion(q));
    q.multiply(back.multiply(rest.q[b])).multiply(bend(s, b, t));
    if (b % 4) pts.push(p.clone());
    from = b;
  }
  pts.push(p.clone().add(rest.tip[f].clone().sub(rest.p[from]).applyQuaternion(rest.q[from].clone().invert()).applyQuaternion(q)));
  return pts;
}
/** how near the line of a rod a finger's bone comes */
const nearest = (a: THREE.Vector3, b: THREE.Vector3, at: THREE.Vector3, u: THREE.Vector3) => { let m = 9; const v = V3(); for (let k = 0; k <= 6; k++) { v.copy(a).lerp(b, k / 6).sub(at); m = Math.min(m, v.addScaledVector(u, -v.dot(u)).length()); } return m; };

/** the fingers closed round a rod (a line through `at` along `u`, `r` thick): each joint bends until its bone lies on it; the thumb round the other way, its tip at `thumb` */
export function wrapRod(kind: HandKind, at: THREE.Vector3, u: THREE.Vector3, r: number, thumb: (pad: number) => THREE.Vector3): Shape {
  const { rest } = make(kind), s: Shape = { thumb: [0.5, 0.2, 0, 0.5, 0.5], fingers: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], cup: 1 };
  for (let f = 1; f <= 4; f++) {
    const g = s.fingers[f - 1]; g[0] = [-0.04, 0, 0.03, 0.08][f - 1];
    [1.5, 1.95, 1.35].forEach((most, j) => {
      let a = -0.1;
      for (; a < most; a += 0.02) { g[j + 1] = a; const p = joints(rest, s, f); if (nearest(p[j], p[j + 1], at, u) <= r + rest.pad[f] * (j === 2 ? 0.92 : 1)) break; }
      g[j + 1] = a >= most ? [0.9, 1.2, 0.6][j] : a;
    });
  }
  const R = r + rest.pad[0];
  return { ...s, thumb: thumbTo(rest, s, thumb(rest.pad[0]), (p) => Math.max(0, R - nearest(p[1], p[2], at, u)) + Math.max(0, R - nearest(p[2], p[3], at, u))) };
}
/** the thumb's tip to a place, its joints kept to what a thumb does; `hits`: how far it is inside what it holds */
function thumbTo(rest: Rest, s: Shape, to: THREE.Vector3, hits: (p: THREE.Vector3[]) => number): Shape['thumb'] {
  const lo = [-0.5, -0.6, -0.5, -0.1, -0.25], hi = [1.1, 0.8, 0.5, 1.0, 1.3], natural = [0.35, 0.1, 0, 0.35, 0.35];
  const cost = (t: number[]) => { const p = joints(rest, { ...s, thumb: t as Shape['thumb'] }, 0); return p[3].distanceTo(to) * 10 + hits(p) * 60 + t.reduce((m, x, i) => m + (x - natural[i]) ** 2 * 0.02, 0); };
  let best = [...natural], c = cost(best);
  for (let step = 0.4; step > 0.01; step *= 0.6) for (let n = 0; n < 4; n++) for (let i = 0; i < 5; i++) for (const d of [step, -step]) {
    const t = [...best]; t[i] = Math.max(lo[i], Math.min(hi[i], t[i] + d)); const k = cost(t); if (k < c) { best = t; c = k; }
  }
  return best as Shape['thumb'];
}
/** the thumb laid on a place in the hand's space, the fingers as given; `inside`: how deep a point (with this much flesh round it) is in what it must stay out of */
export function withThumb(kind: HandKind, s: Shape, to: THREE.Vector3, inside?: (at: THREE.Vector3, pad: number) => number): Shape {
  const { rest } = make(kind), v = V3(), pad = rest.pad[0];
  return { ...s, thumb: thumbTo(rest, s, to, inside ? (p) => { let m = 0; for (let j = 0; j < 3; j++) for (let k = 1; k <= 4; k++) m = Math.max(m, inside(v.copy(p[j]).lerp(p[j + 1], k / 4), pad)); return m; } : () => 0) };
}

/** where the thumb's tip is, in the hand's space */
export const thumbTip = (kind: HandKind, s: Shape) => joints(make(kind).rest, s, 0)[3];

/** held out flat: the fingers up and a little apart, barely bent */
export const OPEN: Shape = { thumb: [0.02, -0.06, 0, 0.1, 0.06], fingers: [[-0.06, -0.06, 0.12, 0.08], [0, -0.03, 0.13, 0.09], [0.04, 0.0, 0.16, 0.1], [0.12, 0.02, 0.2, 0.12]] };
/** at ease: every joint half bent, more towards the little finger */
export const EASY: Shape = { thumb: [0.25, 0.1, 0, 0.2, 0.2], fingers: [[-0.02, 0.2, 0.35, 0.2], [0, 0.26, 0.42, 0.24], [0.02, 0.33, 0.48, 0.28], [0.06, 0.4, 0.5, 0.3]], cup: 0.4 };
export function mixShape(a: Shape, b: Shape, k: number): Shape {
  const m = (x: number, y: number) => x + (y - x) * k;
  return { thumb: a.thumb.map((x, i) => m(x, b.thumb[i])) as Shape['thumb'], fingers: a.fingers.map((f, i) => f.map((x, j) => m(x, b.fingers[i][j])) as Shape['fingers'][number]), cup: m(a.cup ?? 0, b.cup ?? 0) };
}

// ── round a staff or a sword (its axis the y of the space it is held in, the hand at y = 0) ──
/** the palm's turn and place there: the back of the hand to the right, the fingers forward and a little up, the thumb on top - the rod runs across the palm from the first finger's root to its heel */
const GRIP_Q = new THREE.Quaternion().setFromRotationMatrix((() => { const f = V3(-0.2, 0.32, -0.925).normalize(), bk = V3(0.97, 0.1, -0.1); bk.addScaledVector(f, -bk.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f.clone().cross(bk), f, bk); })());
const ROD = 0.033;
/** where the rod is in the hand's own space */
const GRIP_ROD = V3(0.004, 0.044, -0.026 - ROD);
const GRIP_P = GRIP_ROD.clone().applyQuaternion(GRIP_Q).negate();
/** the wrist of a hand round a staff, in the staff's space: the forearm starts here */
export const FP_WRIST = V3(...HAND.bones[0].p).applyQuaternion(GRIP_Q).add(GRIP_P);

export function buildFpHand(kindIn: string, pose: 'grip' | 'free' = 'grip'): FpHand {
  const kind = handKind(kindIn), M = make(kind), { rest } = M;
  const hand = new THREE.Group(), inner = new THREE.Group(), bones = rest.p.map(() => new THREE.Bone());
  hand.add(inner);
  bones.forEach((b, i) => {
    const up = PARENT[i];
    if (up < 0) { inner.add(b); b.position.copy(rest.p[i]); b.quaternion.copy(rest.q[i]); return; }
    const back = rest.q[up].clone().invert();
    bones[up].add(b); b.position.copy(rest.p[i]).sub(rest.p[up]).applyQuaternion(back); b.quaternion.copy(back.multiply(rest.q[i]));
  });
  const still = bones.map((b) => b.quaternion.clone()), skeleton = new THREE.Skeleton(bones, M.inverses), t = new THREE.Quaternion(), DOWN = V3(0, -1, 0);
  for (const { g, m } of M.geos) { const x = new THREE.SkinnedMesh(g, M.mats[m]); x.bind(skeleton, new THREE.Matrix4()); x.frustumCulled = false; inner.add(x); }
  const arm = bones[FOREARM], sleeve = new THREE.Group(); sleeve.position.y = -0.6; arm.add(sleeve);
  for (const { g, m } of M.arm) arm.add(new THREE.Mesh(g, M.mats[m]));
  for (const { g, m } of M.sleeve) sleeve.add(new THREE.Mesh(g, M.mats[m]));
  const set = (s: Shape) => { for (let b = 1; b < 20; b++) bones[b].quaternion.copy(still[b]).multiply(bend(s, b, t)); };
  if (pose === 'grip') {
    inner.quaternion.copy(GRIP_Q); inner.position.copy(GRIP_P);
    const u = Y.clone().applyQuaternion(GRIP_Q.clone().invert()), off = V3(0.1, 0.1, -1); off.addScaledVector(u, -off.dot(u)).normalize();
    set(wrapRod(kind, GRIP_ROD, u, ROD, (pad) => GRIP_ROD.clone().addScaledVector(u, 0.052).addScaledVector(off, ROD + pad)));
  } else set(OPEN);
  const d = V3();
  return {
    hand, sleeve, wrist: rest.p[0].clone().applyQuaternion(inner.quaternion).add(inner.position), set,
    aim(dir, stretch = 1) {
      d.copy(dir).applyQuaternion(t.copy(inner.quaternion).invert()).normalize();
      arm.quaternion.setFromUnitVectors(DOWN, d);
      sleeve.scale.y = stretch; sleeve.position.y = -0.125 - 0.475 * stretch;
    },
    dispose() { skeleton.dispose(); /* (the shapes and the materials are kept for the next time: one set for each character) */ },
  };
}
