// 0.9.9.9.9.9 (round 14): the hand in your own view. Reads the right "generic-hand" of the WebXR Input Profiles (© 2019 Amazon, MIT
// License: CREDITS.md; https://cdn.jsdelivr.net/npm/@webxr-input-profiles/assets@1.0.20/dist/profiles/generic-hand/right.glb) and writes
// src/client/handdata.ts: its points, its triangles, its bones and how much each bone moves each point, packed small. Only the bare
// hand - nails, claws, armour, the wrist and the sleeves are made in hand3d.ts.
//   node scripts/hand-mesh.mjs <right.glb>
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';

const b = readFileSync(process.argv[2]), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = 28 + n;
const read = (i) => {
  const a = j.accessors[i], v = j.bufferViews[a.bufferView], C = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
  const size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType], step = v.byteStride || size * C, o = bin + (v.byteOffset || 0) + (a.byteOffset || 0), out = [];
  const get = { 5121: 'readUInt8', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' }[a.componentType];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < C; c++) out.push(b[get](o + k * step + c * size));
  return out;
};
const prim = j.meshes[0].primitives[0], P = read(prim.attributes.POSITION), J = read(prim.attributes.JOINTS_0), W = read(prim.attributes.WEIGHTS_0), I = read(prim.indices);
// Into the hand's own space: the fingers up (+y), the back of the hand towards you (+z), the thumb at the left (-x); the middle of
// the palm at the origin, in the units of the game's staffs.
const S = 1.7, C = [0.033, 0.012, 0.012];
const turn = new THREE.Matrix4().set(0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1), tq = new THREE.Quaternion().setFromRotationMatrix(turn);
const into = (x, y, z) => [(z - C[2]) * S, (C[1] - y) * S, (x - C[0]) * S];
// the bones: the fingertips' own bones go with the last joint's
const names = j.skins[0].joints.map((i) => j.nodes[i].name), keep = [], to = [];
names.forEach((nm, i) => { if (/-tip$/.test(nm)) { to[i] = to[i - 1]; } else { to[i] = keep.length; keep.push(i); } });
const round = (x, k = 5) => +x.toFixed(k);
const bones = keep.map((i) => { const N = j.nodes[j.skins[0].joints[i]], q = new THREE.Quaternion(...N.rotation).premultiply(tq); return { n: names[i].replace('-finger', '').replace('-phalanx', ''), p: into(...N.translation).map((x) => round(x)), q: q.toArray().map((x) => round(x)) }; });
const tips = names.flatMap((nm, i) => (/-tip$/.test(nm) ? [into(...j.nodes[j.skins[0].joints[i]].translation).map((x) => round(x))] : []));
// one point where the file has several (a seam of its picture, which isn't used)
const at = new Map(), idx = [], pos = [], wts = [];
for (let k = 0; k < P.length / 3; k++) {
  const key = [0, 1, 2].map((c) => Math.round(P[k * 3 + c] * 1e5)).join();
  if (!at.has(key)) {
    at.set(key, pos.length / 3); pos.push(...into(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]));
    const m = new Map(); for (let c = 0; c < 4; c++) { const w = W[k * 4 + c]; if (w > 0) { const bb = to[J[k * 4 + c]]; m.set(bb, (m.get(bb) ?? 0) + w); } }
    wts.push([...m].sort((x, y) => y[1] - x[1]).slice(0, 4));
  }
  idx[k] = at.get(key);
}
const tri = []; for (let k = 0; k < I.length; k += 3) { const t = [idx[I[k]], idx[I[k + 1]], idx[I[k + 2]]]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tri.push(...t); }
// the wrist's end is open: the flat lid the file closes it with goes (its triangles look down the arm), and the points only it used
const V = (k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
for (let k = tri.length - 3; k >= 0; k -= 3) {
  const [a, c, d] = [V(tri[k]), V(tri[k + 1]), V(tri[k + 2])], nn = c.clone().sub(a).cross(d.clone().sub(a)).normalize();
  if (nn.y < -0.85 && (a.y + c.y + d.y) / 3 < -0.07) tri.splice(k, 3);
}
const used = [...new Set(tri)].sort((x, y) => x - y), neu = new Map(used.map((k, i) => [k, i]));
const pos2 = used.flatMap((k) => pos.slice(k * 3, k * 3 + 3)), wts2 = used.map((k) => wts[k]); pos.length = 0; pos.push(...pos2); wts.length = 0; wts.push(...wts2);
for (let k = 0; k < tri.length; k++) tri[k] = neu.get(tri[k]);
const edges = new Map(); for (let k = 0; k < tri.length; k += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) { const x = tri[k + a], y = tri[k + c], e = x < y ? `${x},${y}` : `${y},${x}`; edges.set(e, (edges.get(e) ?? 0) + 1); }
const rim = [...edges].filter(([, c]) => c === 1).length, odd = [...edges].filter(([, c]) => c > 2).length;
const i16 = new Int16Array(pos.map((x) => Math.round(x * 1e5))), wb = new Uint8Array(wts.length * 8);
wts.forEach((w, k) => { const sum = w.reduce((s, x) => s + x[1], 0); w.forEach(([bb, v], c) => { wb[k * 8 + c] = bb; wb[k * 8 + 4 + c] = Math.round((v / sum) * 255); }); });
const b64 = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString('base64');
writeFileSync('src/client/handdata.ts', `// Written by scripts/hand-mesh.mjs - don't edit. The bare hand of the WebXR Input Profiles' "generic-hand" (© 2019 Amazon, MIT License).
export const HAND = {
  /** the bones: where each is and how it is turned (along its -z to the next, its +y out of the back of the finger) */
  bones: ${JSON.stringify(bones)} as Array<{ n: string; p: [number, number, number]; q: [number, number, number, number] }>,
  /** the fingertips, thumb first */
  tips: ${JSON.stringify(tips)} as Array<[number, number, number]>,
  /** x, y, z × 100000 (int16) */
  pos: '${b64(i16)}',
  /** four bones and their weights / 255, a point (uint8 × 8) */
  skin: '${b64(wb)}',
  /** the triangles (uint16) */
  tri: '${b64(new Uint16Array(tri))}',
};
`);
console.log(`${pos.length / 3} points, ${tri.length / 3} triangles, rim ${rim}, odd edges ${odd}, bones ${bones.map((x) => x.n).join(' ')}`);
let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let k = 0; k < pos.length; k += 3) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], pos[k + c]); hi[c] = Math.max(hi[c], pos[k + c]); } console.log(lo.map((x) => x.toFixed(3)).join(), hi.map((x) => x.toFixed(3)).join());
