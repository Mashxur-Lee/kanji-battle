// 0.9.9.9.9.9 (round 14): the key of the chests, in 3D: the picture beside its number (scripts/convene/pics.ts) and the one that flies into
// the lock (chest3d.ts). Its bow is up (y 1.02, a ring round an amethyst), its tip down at y -0.96, its teeth point to +x.
import * as THREE from 'three';

export interface KeyMats { gold: THREE.Material; deep: THREE.Material; gem: THREE.Material }
const ext = (s: THREE.Shape, depth: number, bevel: number, fine: number) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: Math.max(2, fine >> 3), curveSegments: fine }); g.translate(0, 0, -depth / 2); return g; };
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p?: (x: THREE.Mesh) => void) => { const x = new THREE.Mesh(g, m); p?.(x); return x; };
export function keyModel({ gold, deep, gem }: KeyMats, fine = 40): THREE.Group {
  const k = new THREE.Group();
  // the bow: a ring with the wizard's star of eight rays round an amethyst
  const ring = new THREE.Shape(); ring.absarc(0, 0, 0.74, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 0, 0.53, 0, Math.PI * 2, true); ring.holes.push(hole);
  k.add(mesh(ext(ring, 0.13, 0.04, fine), gold, (m) => { m.position.y = 1.02; }));
  for (let i = 0; i < 4; i++) { // (its claws)
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.add(mesh(new THREE.ConeGeometry(0.075, 0.3, 4), deep, (m) => { m.position.set(Math.cos(a) * 0.4, 1.02 + Math.sin(a) * 0.4, 0); m.rotation.z = a + Math.PI / 2; }));
  }
  k.add(mesh(new THREE.OctahedronGeometry(0.44, 0), gem, (m) => { m.position.y = 1.02; m.scale.set(0.92, 1.12, 0.62); m.rotation.y = 0.35; }));
  for (const [x, y, r] of [[0, 1.84, 0.14], [-0.8, 1.02, 0.12], [0.8, 1.02, 0.12]] as const) k.add(mesh(new THREE.SphereGeometry(r, Math.round(fine * 0.6), Math.round(fine * 0.45)), gold, (m) => m.position.set(x, y, 0)));
  // the shaft: turned, with collars
  const prof = [[0.22, 0.3], [0.26, 0.24], [0.18, 0.17], [0.25, 0.1], [0.17, 0.03], [0.155, -0.72], [0.23, -0.77], [0.23, -0.86], [0.16, -0.91], [0, -0.96]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  k.add(mesh(new THREE.LatheGeometry(prof, Math.round(fine * 0.9)), gold));
  // the bit: three teeth cut like a kanji's strokes
  const bit = new THREE.Shape(); const pts = [[0, -0.14], [0.6, -0.14], [0.6, -0.34], [0.36, -0.34], [0.36, -0.44], [0.7, -0.44], [0.7, -0.68], [0, -0.68]];
  pts.forEach(([x, y], i) => bit[i ? 'lineTo' : 'moveTo'](x, y)); bit.closePath();
  k.add(mesh(ext(bit, 0.15, 0.03, fine), gold));
  return k;
}
