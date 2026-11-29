// 0.9.9.9.9.8 (round 2, the owner: "from 1st person all sleeves look the same but different color, the same with hands,
// can you make every character individual hands? for example thin, pale hand and a robe sleeve for a wizard, witch will
// have nails, goblin will have veins, and knight's hand should be armored"): your hand and forearm in first person, one
// for each character —
//   · Wizard: a thin, pale hand; a wide robe sleeve, open like a bell at the wrist, with a gold hem;
//   · Witch: slender fingers with long dark pointed nails, a silver ring; a violet sleeve with a hem cut in points;
//   · Goblin: thick green knobbly fingers with knuckles, veins over the back of the hand and the wrist, short claws; a
//     leather bracer with two straps over a rough tunic sleeve;
//   · Knight: a plate gauntlet — every finger in jointed steel, a plate over the back of the hand, a flared cuff with
//     rivets, a ridged vambrace for a sleeve.
// The hand is built in the staff's space (it grips the staff, fingers curled round it, the back of the hand to the
// right), the forearm in its own (down from the wrist; the sleeve centred at y −0.6, 0.95 long, so it can be stretched).
// Everything of one material is merged into one mesh: a few draw calls a hand, whatever its detail.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** the wrist: the bottom of the palm, in the hand's space (the forearm starts here every frame) */
export const FP_WRIST = new THREE.Vector3(0.072, -0.096, 0.03);

export type HandKind = 'wizard' | 'witch' | 'goblin' | 'knight';
export interface FpHand {
  /** the hand round the staff (add to the staff's group) */
  hand: THREE.Group;
  /** the forearm from the wrist (add to the arm group) */
  forearm: THREE.Group;
  /** the sleeve (in the forearm): stretched along y on a long reach */
  sleeve: THREE.Group;
  dispose(): void;
}

type Piece = { g: THREE.BufferGeometry; m: string };
const FINGER_Y = [0.052, 0.018, -0.016, -0.048];
const ARC = Math.PI * 1.32;

/** a lathe whose faces look outwards (the order of the profile decides it) */
function lathe(pts: THREE.Vector2[], segs: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts, segs);
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  let dot = 0;
  for (let i = 0; i < p.count; i += 7) dot += p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i);
  if (dot >= 0) return g;
  g.dispose();
  const r = new THREE.LatheGeometry([...pts].reverse(), segs);
  r.computeVertexNormals();
  return r;
}
/** the sleeve's profile: [t 0 (elbow) … 1 (wrist), radius] → a lathe 0.95 long, centred */
function sleeveGeo(radius: (t: number) => number, segs = 30, steps = 18, shape?: (x: number, y: number, z: number, a: number, t: number) => [number, number, number]) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps; pts.push(new THREE.Vector2(radius(t), -0.475 + t * 0.95)); }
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
  g.computeVertexNormals();
  return g;
}
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix();
  return g.applyMatrix4(o.matrix);
};
/** a point and the way along a finger, `u` (0 … 1) of the way round its curl */
function onFinger(i: number, u: number, r: number) {
  const th = ARC * u;
  return { p: new THREE.Vector3(Math.cos(th) * r, FINGER_Y[i], -Math.sin(th) * r), t: new THREE.Vector3(-Math.sin(th), 0, -Math.cos(th)), out: new THREE.Vector3(Math.cos(th), 0, -Math.sin(th)) };
}
/** a mesh along a direction: its +y turned onto `dir` */
const along = (g: THREE.BufferGeometry, p: THREE.Vector3, dir: THREE.Vector3, spin = 0) => {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
  return g.applyMatrix4(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)));
};
/** a vein / strap: a thin tube through these points */
const tube = (pts: THREE.Vector3[], r: number, segs = 16) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, 5, false);

function materials(kind: HandKind): Record<string, THREE.MeshStandardMaterial> {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  if (kind === 'knight') return {
    skin: std({ color: 0xc7ccd6, metalness: 0.55, roughness: 0.32 }), // (the gauntlet's steel)
    dark: std({ color: 0x5c6270, metalness: 0.5, roughness: 0.45 }),
    gold: std({ color: 0xc9a227, metalness: 0.45, roughness: 0.35 }),
    sleeve: std({ color: 0xaeb4c0, metalness: 0.5, roughness: 0.36 }),
  };
  if (kind === 'goblin') return {
    skin: std({ color: 0x84933f, roughness: 0.78 }),
    vein: std({ color: 0x55702c, roughness: 0.7 }),
    claw: std({ color: 0x3b3022, roughness: 0.45 }),
    leather: std({ color: 0x5c3a20, roughness: 0.82 }),
    strap: std({ color: 0x2e1d10, roughness: 0.7 }),
    sleeve: std({ color: 0x7a4e2c, roughness: 0.92, side: THREE.DoubleSide }),
  };
  if (kind === 'witch') return {
    skin: std({ color: 0xeedcd8, roughness: 0.6 }),
    nail: std({ color: 0x2a0f38, roughness: 0.22, metalness: 0.1 }),
    ring: std({ color: 0xd8dce6, metalness: 0.7, roughness: 0.25 }),
    sleeve: std({ color: 0x7a56bd, roughness: 0.85, side: THREE.DoubleSide }),
    trim: std({ color: 0x2b1a3f, roughness: 0.7 }),
  };
  return {
    skin: std({ color: 0xf4e1d6, roughness: 0.62 }), // (the Wizard: pale)
    nail: std({ color: 0xe9cfc4, roughness: 0.4 }),
    sleeve: std({ color: 0x3463c8, roughness: 0.86, side: THREE.DoubleSide }),
    gold: std({ color: 0xd4ad3a, metalness: 0.4, roughness: 0.35 }),
  };
}

export function buildFpHand(kindIn: string): FpHand {
  const kind: HandKind = (['wizard', 'witch', 'goblin', 'knight'] as const).find((k) => k === kindIn) ?? 'wizard';
  const mats = materials(kind);
  const handP: Piece[] = [], armP: Piece[] = [], sleeveP: Piece[] = [];
  // finger thickness and the palm, for each one
  const thick = kind === 'goblin' ? 1.14 : kind === 'knight' ? 1.18 : kind === 'witch' ? 0.8 : 0.82;
  const palmS = kind === 'goblin' ? [0.9, 1, 1.18] : kind === 'knight' ? [0.95, 1.02, 1.2] : [0.76, 1.02, 1.06];

  // ── the hand ──
  handP.push({ g: at(new THREE.CapsuleGeometry(0.046, 0.075, 6, 16), 0.066, -0.004, 0.014, 0, 0.25, -0.08, ...palmS as [number, number, number]), m: 'skin' });
  handP.push({ g: at(new THREE.SphereGeometry(0.05, 16, 12), FP_WRIST.x, FP_WRIST.y + 0.014, FP_WRIST.z, 0, 0, 0, palmS[0] * 1.02, 0.86, palmS[2] * 0.9), m: 'skin' }); // (the heel of the hand)
  FINGER_Y.forEach((y, i) => {
    const r = 0.05 - i * 0.002, tb = (0.019 - i * 0.001) * thick;
    handP.push({ g: at(new THREE.TorusGeometry(r, tb, 10, 22, ARC), 0, y, 0, -Math.PI / 2), m: 'skin' });
    const tip = onFinger(i, 1, r);
    handP.push({ g: at(new THREE.SphereGeometry(tb, 12, 8), tip.p.x, tip.p.y, tip.p.z), m: 'skin' });
    if (kind === 'witch') {
      // long pointed nails, lying on the fingertip and running on past it
      const n = new THREE.ConeGeometry(tb * 0.78, 0.05, 10); n.scale(1, 1, 0.45);
      handP.push({ g: along(n, tip.p.clone().addScaledVector(tip.t, 0.02).addScaledVector(tip.out, tb * 0.55), tip.t, Math.PI / 2), m: 'nail' });
      if (i === 2) { // a ring on the ring finger
        const rp = onFinger(i, 0.12, r);
        handP.push({ g: along(new THREE.TorusGeometry(tb * 1.12, 0.0045, 6, 18).rotateX(Math.PI / 2), rp.p, rp.t), m: 'ring' });
      }
    } else if (kind === 'goblin') {
      // knuckles, and a short dark claw
      const k = onFinger(i, 0.06, r);
      handP.push({ g: at(new THREE.SphereGeometry(tb * 1.05, 10, 8), k.p.x + 0.004, k.p.y, k.p.z), m: 'skin' });
      const c = new THREE.ConeGeometry(tb * 0.7, 0.026, 8); c.scale(1, 1, 0.6);
      handP.push({ g: along(c, tip.p.clone().addScaledVector(tip.t, 0.012).addScaledVector(tip.out, tb * 0.35), tip.t.clone().addScaledVector(tip.out, -0.35)), m: 'claw' });
    } else if (kind === 'knight') {
      // jointed plates: a darker ring between the finger's segments, a knuckle plate
      for (const u of [0.3, 0.62]) {
        const s = onFinger(i, u, r);
        handP.push({ g: along(new THREE.TorusGeometry(tb * 1.02, 0.0042, 6, 16).rotateX(Math.PI / 2), s.p, s.t), m: 'dark' });
      }
      const k = onFinger(i, 0.04, r);
      handP.push({ g: at(new THREE.BoxGeometry(0.02, 0.026, 0.03), k.p.x + 0.008, k.p.y, k.p.z, 0, 0.25, 0), m: 'skin' });
    } else {
      // the Wizard: a small pale nail
      const n = new THREE.SphereGeometry(tb * 0.62, 8, 6); n.scale(1, 0.5, 1.25);
      handP.push({ g: along(n, tip.p.clone().addScaledVector(tip.out, tb * 0.62), tip.out), m: 'nail' });
    }
  });
  const thumb = at(new THREE.CapsuleGeometry(0.021 * thick, 0.075, 6, 12), 0.022, 0.074, 0.05, 0.3, 0, 1.25);
  handP.push({ g: thumb, m: 'skin' });
  // the thumb's tip: 0.0585 along its axis from its centre
  const thumbDir = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(0.3, 0, 1.25)), thumbTip = new THREE.Vector3(0.022, 0.074, 0.05).addScaledVector(thumbDir, 0.058);
  if (kind === 'witch') { const n = new THREE.ConeGeometry(0.014, 0.045, 10); n.scale(1, 1, 0.45); handP.push({ g: along(n, thumbTip.clone().addScaledVector(thumbDir, 0.012), thumbDir, Math.PI / 2), m: 'nail' }); }
  if (kind === 'goblin') { const c = new THREE.ConeGeometry(0.012, 0.024, 8); handP.push({ g: along(c, thumbTip.clone().addScaledVector(thumbDir, 0.008), thumbDir), m: 'claw' }); }
  if (kind === 'knight') {
    for (const u of [0.35, 0.7]) handP.push({ g: along(new THREE.TorusGeometry(0.021 * thick * 1.03, 0.0042, 6, 16).rotateX(Math.PI / 2), new THREE.Vector3(0.022, 0.074, 0.05).addScaledVector(thumbDir, (u - 0.5) * 0.1), thumbDir), m: 'dark' });
    // the plate over the back of the hand, and a row of rivets across it
    const plate = new THREE.CylinderGeometry(0.06, 0.06, 0.1, 14, 1, true, Math.PI / 2 - 0.75, 1.5); // (round the back of the hand, +x)
    handP.push({ g: at(plate, 0.05, -0.01, 0.012, 0, 0.25, -0.08, 1, 1, 0.95), m: 'skin' });
    for (const y of [0.025, -0.045]) handP.push({ g: at(new THREE.SphereGeometry(0.006, 8, 6), 0.108, y, 0.03), m: 'gold' });
  }
  if (kind === 'goblin') {
    // veins over the back of the hand, branching towards the knuckles
    const B = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    handP.push({ g: tube([B(0.09, -0.085, 0.03), B(0.103, -0.04, 0.034), B(0.105, 0.0, 0.026), B(0.098, 0.04, 0.03)], 0.0042), m: 'vein' });
    handP.push({ g: tube([B(0.103, -0.035, 0.034), B(0.1, -0.01, 0.052), B(0.09, 0.025, 0.06)], 0.0034), m: 'vein' });
    handP.push({ g: tube([B(0.094, -0.07, 0.002), B(0.104, -0.03, -0.004), B(0.1, 0.02, -0.01)], 0.0032), m: 'vein' });
  }

  // ── the forearm: the wrist, then the sleeve (or the armour) ──
  const wristR = kind === 'goblin' ? [0.054, 0.066] : kind === 'knight' ? [0.052, 0.064] : kind === 'witch' ? [0.042, 0.054] : [0.043, 0.055];
  armP.push({ g: at(new THREE.CylinderGeometry(wristR[0], wristR[1], 0.2, 18), 0, -0.08, 0), m: 'skin' });
  if (kind === 'wizard') {
    // a robe: wide at the wrist, open like a bell, a gold hem round the opening
    sleeveP.push({ g: sleeveGeo((t) => 0.142 - 0.026 * Math.sin(t * Math.PI) + (t > 0.74 ? 0.036 * ((t - 0.74) / 0.26) ** 1.6 : 0)), m: 'sleeve' });
    sleeveP.push({ g: at(new THREE.TorusGeometry(0.176, 0.008, 8, 36), 0, 0.47, 0, Math.PI / 2), m: 'gold' });
    sleeveP.push({ g: at(new THREE.TorusGeometry(0.153, 0.0045, 6, 36), 0, 0.4, 0, Math.PI / 2), m: 'gold' });
  } else if (kind === 'witch') {
    // a fitted violet sleeve, its hem cut in points over the wrist
    sleeveP.push({ g: sleeveGeo((t) => 0.15 - 0.055 * t + 0.01 * Math.sin(t * Math.PI) + (t > 0.86 ? 0.03 * (t - 0.86) / 0.14 : 0), 40, 22,
      (x, y, z, a, t) => [x, t > 0.82 ? y + 0.055 * Math.max(0, Math.cos(a * 6)) ** 2 * ((t - 0.82) / 0.18) : y, z]), m: 'sleeve' });
    sleeveP.push({ g: at(new THREE.TorusGeometry(0.112, 0.007, 6, 30), 0, 0.33, 0, Math.PI / 2), m: 'trim' });
  } else if (kind === 'goblin') {
    // a rough tunic sleeve, rolled back; a leather bracer with two straps
    sleeveP.push({ g: sleeveGeo((t) => 0.165 - 0.05 * t + 0.014 * Math.sin(t * Math.PI) + (t > 0.9 ? 0.02 * Math.sin(((t - 0.9) / 0.1) * Math.PI) : 0), 24, 16), m: 'sleeve' });
    // (narrow at the wrist, over the sleeve's end below)
    armP.push({ g: lathe([new THREE.Vector2(0.07, -0.1), new THREE.Vector2(0.09, -0.16), new THREE.Vector2(0.118, -0.24), new THREE.Vector2(0.127, -0.3)], 22), m: 'leather' });
    for (const [y, rr] of [[-0.16, 0.092], [-0.255, 0.123]]) armP.push({ g: at(new THREE.TorusGeometry(rr, 0.008, 6, 24), 0, y, 0, Math.PI / 2), m: 'strap' });
    // veins up the wrist
    for (const a of [0.5, 1.4, 2.4]) {
      const P = (y: number, da: number, r: number) => new THREE.Vector3(Math.cos(a + da) * r, y, Math.sin(a + da) * r);
      armP.push({ g: tube([P(0.02, 0, 0.052), P(-0.03, 0.12, 0.058), P(-0.08, -0.06, 0.062), P(-0.12, 0.08, 0.066)], 0.0045, 12), m: 'vein' });
    }
  } else {
    // the Knight: a flared steel cuff with rivets over a ridged vambrace
    sleeveP.push({ g: sleeveGeo((t) => 0.135 - 0.03 * t + 0.01 * Math.sin(t * Math.PI * 5) * (t < 0.85 ? 1 : 0), 28, 30), m: 'sleeve' });
    armP.push({ g: lathe([new THREE.Vector2(0.06, -0.02), new THREE.Vector2(0.075, -0.1), new THREE.Vector2(0.11, -0.2), new THREE.Vector2(0.118, -0.215)], 26), m: 'skin' });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; armP.push({ g: at(new THREE.SphereGeometry(0.008, 8, 6), Math.cos(a) * 0.108, -0.19, Math.sin(a) * 0.108), m: 'gold' }); }
  }
  if (kind === 'wizard' || kind === 'witch') armP.push({ g: at(new THREE.TorusGeometry(kind === 'wizard' ? 0.05 : 0.048, 0.007, 8, 26), 0, -0.07, 0, Math.PI / 2), m: kind === 'wizard' ? 'gold' : 'trim' }); // (a thin bracelet on the wrist)

  const merge = (pieces: Piece[]) => {
    const g = new THREE.Group();
    const by = new Map<string, THREE.BufferGeometry[]>();
    for (const p of pieces) {
      // (one layout for all: position + normal, no uvs — the materials are plain)
      const q = p.g.index ? p.g.toNonIndexed() : p.g;
      for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
      if (!q.attributes.normal) q.computeVertexNormals();
      if (q !== p.g) p.g.dispose();
      (by.get(p.m) ?? by.set(p.m, []).get(p.m)!).push(q);
    }
    for (const [m, list] of by) {
      const geo = mergeGeometries(list, false);
      for (const x of list) x.dispose();
      if (geo) g.add(new THREE.Mesh(geo, mats[m]));
    }
    return g;
  };
  const hand = merge(handP), forearm = merge(armP), sleeve = merge(sleeveP);
  sleeve.position.y = -0.6;
  forearm.add(sleeve);
  return {
    hand, forearm, sleeve,
    dispose() {
      for (const o of [hand, forearm]) o.traverse((x) => { (x as THREE.Mesh).geometry?.dispose(); });
      for (const m of Object.values(mats)) m.dispose();
    },
  };
}
