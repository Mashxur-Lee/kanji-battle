// 0.9.9.9.9.8 (round 11, the owner: "For rocks, trees and grass I'd like to use free (CC0) scanned assets from Poly Haven"):
// the arenas' rocks and fallen logs are scanned ones now — Poly Haven's boulder_01, rock_07, namaqualand_boulder_03/05/06,
// dead_tree_trunk_02 and dead_tree_trunk (CC0, credited in CREDITS.md), cut down to a few hundred faces each and fitted in
// a box 2 long (public/models/env.glb; made in Blender: resources/_claude-work/env-shapes.blend). Only their shapes are
// used: each arena colours them in its own light — day, sunset or night — as it did its rocks, so they belong to the place.
// (Poly Haven's grass and trees are millions of blades and leaves: too heavy for a phone; the arenas grow their own.)
// Until the file has come (or if it can't), a rock is the jittered twenty-sided one it always was.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MB, noise2, type C3, type Rand } from './kit';

declare const __KW_MODELS__: Record<string, string> | undefined;
const URL_ = '/models/env.glb';
const HASH = typeof __KW_MODELS__ !== 'undefined' ? __KW_MODELS__[URL_] : undefined;
/** non-indexed, in the arenas' axes (z up), each in a box from -1 to 1 along its longest side */
const rocks: THREE.BufferGeometry[] = [];
const logs: THREE.BufferGeometry[] = [];
let loading: Promise<void> | null = null;

/** the shapes, loaded once (arena3d starts it with the models; the study phase waits for it) */
export function loadEnvShapes(): Promise<void> {
  loading ??= new GLTFLoader().loadAsync(`${URL_}${HASH ? `?v=${encodeURIComponent(HASH)}` : ''}`).then((gltf) => {
    gltf.scene.updateMatrixWorld(true);
    // glTF is y-up: back to the arenas' z-up (x, y, z) ← (x, -z, y)
    const toZ = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const found: [string, THREE.BufferGeometry][] = [];
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toZ, m.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
      found.push([m.name || m.parent?.name || '', g]);
    });
    found.sort((a, b) => a[0].localeCompare(b[0]));
    for (const [name, g] of found) (name.startsWith('log') ? logs : rocks).push(g);
  }).catch(() => { /* the twenty-sided rocks, then */ });
  return loading;
}
export const envShapesReady = () => rocks.length > 0;

/**
 * a rock's shape to build with (its position attribute is read, then it is disposed): scanned rock `i` (round the set), or —
 * before they have come — the jittered icosahedron. `jitter`: the old rock's own random bumps.
 */
export function rockGeo(i: number, jitter?: () => number): THREE.BufferGeometry {
  if (rocks.length) return rocks[((i % rocks.length) + rocks.length) % rocks.length].clone();
  const geo = new THREE.IcosahedronGeometry(1, 1);
  if (jitter) { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const j = jitter(); p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j); } }
  return geo;
}
/** a fallen log (along x, 2 long), or null before the shapes have come */
export function logGeo(i: number): THREE.BufferGeometry | null {
  return logs.length ? logs[((i % logs.length) + logs.length) % logs.length].clone() : null;
}

/**
 * fallen logs round the arena — lying across the ring's edge (roughly along it), partly sunk (`sink`: how much of their
 * thickness), each vertex coloured by the arena (`col`: 0 at the log's underside … 1 on top, and a little noise). Null
 * before the shapes have come.
 */
export function fallenLogs(o: { r: Rand; n: number; rmin: number; rmax: number; gh: (x: number, y: number) => number; avoid?: (deg: number) => boolean; sink?: number; col: (top: number, n: number) => C3 }): THREE.BufferGeometry | null {
  if (!logs.length) return null;
  const mb = new MB();
  for (let i = 0; i < o.n; i++) {
    let deg = 0;
    for (let k = 0; k < 24; k++) { deg = o.r.uniform(0, 360); if (!o.avoid?.(deg)) break; }
    const a = (deg * Math.PI) / 180, rr = o.r.uniform(o.rmin, o.rmax), x = rr * Math.cos(a), y = rr * Math.sin(a);
    const geo = logGeo(i)!, q = geo.attributes.position;
    let z0 = Infinity, z1 = -Infinity, w = 0;
    for (let k = 0; k < q.count; k++) { z0 = Math.min(z0, q.getZ(k)); z1 = Math.max(z1, q.getZ(k)); w = Math.max(w, Math.abs(q.getY(k))); }
    // (a long thin trunk is made stouter: beside the giant trees a log as thin as a branch read as a stick)
    const thick = w < 0.15 ? 1.9 : 1.15;
    const S = o.r.uniform(1.9, 2.7), yaw = a + Math.PI / 2 + o.r.uniform(-0.6, 0.6), seed = o.r.uniform(0, 50);
    const lift = -z0 * S * 0.85 * thick * (1 - (o.sink ?? 0.25) * 2);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, o.gh(x, y) + lift), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), yaw), new THREE.Vector3(S, S * thick, S * 0.85 * thick));
    const v = new THREE.Vector3();
    for (let k = 0; k < q.count; k += 3) {
      mb.f(...[0, 1, 2].map((j) => {
        const lx = q.getX(k + j), ly = q.getY(k + j), lz = q.getZ(k + j);
        v.set(lx, ly, lz).applyMatrix4(m);
        return mb.v([v.x, v.y, v.z], o.col((lz - z0) / Math.max(1e-6, z1 - z0), noise2(lx * 3 + seed, ly * 3 + lz)));
      }));
    }
    geo.dispose();
  }
  return mb.geo();
}
