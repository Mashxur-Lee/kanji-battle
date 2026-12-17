import * as THREE from 'three';
// Combo poses (0.9.9.7, Customize → Combo pose): what your character does while it's on fire (5+ in a row, or
// Omnipotence). Each pose blends in over the normal stance (k: 0 → 1) and is applied after the frame's own
// animation, so casting still moves the staff arm.
import type { Character } from './models3d';

import { type PoseId } from '../shared/progress';
export { POSES, POSE_DEFS, isPose, type PoseId } from '../shared/progress';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const DOWN = new THREE.Vector3(0, -1, 0);
/** the staff's own axis inside its pivot (holdStaff tips it forward by 0.3) */
const axisOf = (m: Character) => { const a = m.staffLean ?? 0.3; return new THREE.Vector3(0, Math.cos(a), Math.sin(a)); };
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/**
 * turn a limb (pivot at the shoulder) so its hand points at `target` (in `space`'s coordinates). `hand`: where the hand
 * is inside the limb (0.9.9.9.9.5: the rigged models hold the forearm bent forward — aiming the upper arm as if it hung
 * straight put the goblin's hands beside the staff and the staff through its chest); without one, straight down.
 */
export function reach(limb: THREE.Object3D, space: THREE.Object3D, target: THREE.Vector3, k: number, hand?: THREE.Vector3) {
  const parent = limb.parent!;
  space.updateMatrixWorld(true);
  const t = parent.worldToLocal(space.localToWorld(target.clone()));
  const dir = t.sub(limb.position).normalize();
  q1.setFromUnitVectors(hand && hand.lengthSq() > 1e-6 ? hand.clone().normalize() : DOWN, dir);
  limb.quaternion.slerp(q1, k);
}
/** a limb's shoulder in `space`'s coordinates */
const shoulderIn = (space: THREE.Object3D, limb: THREE.Object3D) => { space.updateMatrixWorld(true); return space.worldToLocal(limb.getWorldPosition(new THREE.Vector3())); };
/** the height (below the shoulder `s`) where a hand `len` away from it is at x, z — null when it can't reach */
const gripY = (s: THREE.Vector3, len: number, x: number, z: number) => { const r = len * len - (x - s.x) ** 2 - (z - s.z) ** 2; return r > 0 ? s.y - Math.sqrt(r) : null; };
/** turn the staff so it runs along `dir` (in the character's own facing: +y up, +z towards the opponent) */
function pointStaff(m: Character, dir: THREE.Vector3, k: number) {
  m.root.updateMatrixWorld(true);
  const parent = m.staffPivot.parent!;
  parent.getWorldQuaternion(q2).invert();
  m.root.getWorldQuaternion(q1);
  const want = new THREE.Quaternion().setFromUnitVectors(axisOf(m), dir.clone().normalize()).premultiply(q1).premultiply(q2);
  m.staffPivot.quaternion.slerp(want, k);
}
const ease = (k: number) => k * k * (3 - 2 * k);

/** Bend the model into the pose (k = how far, 0–1). `time` drives the gentle floating bob. */
export function applyPose(m: Character, pose: PoseId, kRaw: number, time: number, sword = false) {
  const k = ease(Math.max(0, Math.min(1, kRaw)));
  const [legL, legR] = m.legs ?? [];
  const reset = () => {
    m.root.position.y = 0;
    for (const l of m.legs ?? []) { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); }
    m.staffPivot.rotation.y = 0; m.staffPivot.rotation.z = STAFF_Z(m); // (a pose turns it about every axis)
    if (m.leftArm) m.leftArm.rotation.set(LEFT_REST.x(m), 0, LEFT_REST.z(m));
  };
  reset();
  if (pose === 'none' || k <= 0.001) return;
  const bob = Math.sin(time * 1.7) * 0.05;
  const float = (h: number) => { m.root.position.y = (h + bob) * k; };
  const twoHands = (lift = 0) => { // (Channel)
    // the staff upright in the middle of the body: the right fist low, the left hand above it
    const hR = m.staffPivot.parent === m.arm ? m.staffPivot.position : null;
    if (hR && m.leftArm && m.leftHand) {
      // 0.9.9.9.9.5: from each model's own shoulders and arm length (a goblin is shorter than a knight): the staff a
      // little to the staff arm's side of the middle and in front — the near hand lands lower on it, the far one above
      const sR = shoulderIn(m.body, m.arm), sL = shoulderIn(m.body, m.leftArm);
      const lenR = hR.length(), lenL = m.leftHand.length();
      const x = sR.x * 0.4;
      let z = sR.z + lenR * 0.55, yR = gripY(sR, lenR, x, z);
      if (yR === null) { z = sR.z + lenR * 0.25; yR = gripY(sR, lenR, x, z) ?? sR.y - lenR * 0.7; }
      let yL = gripY(sL, lenL, x, z) ?? sL.y - lenL * 0.2;
      if (yL < yR + lenR * 0.16) yL = yR + lenR * 0.2; // (never one fist inside the other)
      // 0.9.9.9.9.7 (round 6, the owner: "in channel pose, in 3rd person view their hand is slightly weirdly holding the
      // swords"): a sword's grip is under the right fist — the left hand there, right below it, not up on the blade
      if (sword) yL = yR - lenR * 0.19;
      reach(m.arm, m.body, new THREE.Vector3(x, yR + lift, z), k, hR);
      reach(m.leftArm, m.body, new THREE.Vector3(x, yL + lift, z), k, m.leftHand);
    } else {
      reach(m.arm, m.body, new THREE.Vector3(0.03, 1.02 + lift, 0.3), k);
      if (m.leftArm) reach(m.leftArm, m.body, new THREE.Vector3(-0.01, 1.24 + lift, 0.32), k);
    }
    pointStaff(m, new THREE.Vector3(0, 1, sword ? 0.22 : 0.04), k); // (a sword's point a little forward, as held)
  };
  if (pose === 'float') {
    float(0.32);
    if (legL) { legL.hip.rotation.x = -0.32 * k; legL.knee.rotation.x = 1.15 * k; }
    if (legR) { legR.hip.rotation.x = -0.06 * k; legR.knee.rotation.x = 0.18 * k; }
    if (m.leftArm) m.leftArm.rotation.z = lerp(LEFT_REST.z(m), -0.55, k);
  } else if (pose === 'aim' && sword) {
    // 0.9.9.9.9.7 (round 5): a sword en garde — half side-on, the hand out in front at the chest, the point raised at
    // the opponent's face; the free arm up behind for balance, the front knee bent (the staff's aim held a sword out
    // flat like a pointer, and fought its slashes)
    m.body.rotation.y = lerp(m.body.rotation.y, -0.8, k);
    m.head.rotation.y = lerp(m.head.rotation.y, 0.7, k);
    m.root.updateMatrixWorld(true);
    reach(m.arm, m.body, m.body.worldToLocal(m.root.localToWorld(new THREE.Vector3(0.22, 1.02, 1.3))), k);
    pointStaff(m, new THREE.Vector3(0, 0.62, 1), k);
    if (m.leftArm) { m.leftArm.rotation.x = lerp(LEFT_REST.x(m), -0.45, k); m.leftArm.rotation.z = lerp(LEFT_REST.z(m), -1.25, k); }
    if (legL) { legL.hip.rotation.x = 0.34 * k; legL.knee.rotation.x = 0.38 * k; }
    if (legR) { legR.hip.rotation.x = -0.32 * k; legR.knee.rotation.x = 0.12 * k; }
  } else if (pose === 'aim') {
    // side-on: the right shoulder towards the opponent, the arm straight out at them, the core of the staff first
    m.body.rotation.y = lerp(m.body.rotation.y, -1.2, k);
    m.head.rotation.y = lerp(m.head.rotation.y, 1.05, k);
    m.root.updateMatrixWorld(true);
    // 0.9.9.7.1: the hand at chest height, not the shoulder — held up high, the staff hid their face from you
    const toFront = m.body.worldToLocal(m.root.localToWorld(new THREE.Vector3(0.3, 1.0, 2)));
    reach(m.arm, m.body, toFront, k);
    pointStaff(m, new THREE.Vector3(0, 0.12, 1), k);
    if (m.leftArm) { m.leftArm.rotation.x = lerp(LEFT_REST.x(m), 0.25, k); m.leftArm.rotation.z = lerp(LEFT_REST.z(m), -0.35, k); }
    if (legL) legL.hip.rotation.x = 0.22 * k;
    if (legR) legR.hip.rotation.x = -0.2 * k;
  } else if (pose === 'twohand') {
    twoHands();
  }
}

// the rest values the models are built with (their staff tilt and left arm), read the first time a model is posed
const rest = new WeakMap<Character, { staffZ: number; leftX: number; leftZ: number }>();
const restOf = (m: Character) => {
  let r = rest.get(m);
  if (!r) { r = { staffZ: m.staffPivot.rotation.z, leftX: m.leftArm?.rotation.x ?? -0.38, leftZ: m.leftArm?.rotation.z ?? -0.15 }; rest.set(m, r); }
  return r;
};
const STAFF_Z = (m: Character) => restOf(m).staffZ;
const LEFT_REST = { x: (m: Character) => restOf(m).leftX, z: (m: Character) => restOf(m).leftZ };
/** remember a fresh model's rest pose (call right after building it, before anything moves it) */
export function notePose(m: Character) { restOf(m); }
