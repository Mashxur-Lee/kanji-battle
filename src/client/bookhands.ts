// 0.9.9.9.9.9 (round 13, the owner: "When standing still and not typing the book will be closed and the user will be holding it showing to
// the camera the face of the book, the moment user starts casting a spell (typing) the user will open the book on their left hand and
// with right they will hold their hand out with their palm facing an opponent, and the magic circle will start appearing"): a spell
// book as you hold it yourself, and as a fighter across the arena holds it.
//   In your view: the book in your left hand (palm to you, the fingers behind it, the thumb over its front). You write: it opens and
//   tips back to be read, and your right hand comes up from the corner, its palm at them, the circle turning before it. The cast
//   drives the palm forward - the light books; lifts it as the ground rises and pulls it down as it bursts - earth and stone; or
//   reaches up and brings it down with the pillar - heaven.
//   Combo poses: Duelist - the arm stretched out at them, the book low; Channel - the book floats over your open left hand.
// The forearms run from each wrist to a shoulder off the screen, stretching to reach it.
import * as THREE from 'three';
import { buildFpHand, type FpHand } from './fphands';
import { bookOf, type BookParts } from './books3d';
import type { Staff } from './staffs3d';
import type { Character } from './models3d';
import { reach } from './poses3d';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const DOWN = new THREE.Vector3(0, -1, 0);

export interface RigFrame {
  time: number; dt: number;
  /** how much of the word is written (0 … 1) */
  charge: number;
  /** ms since the cast */
  since: number;
  /** the mouse's look, the way a staff follows it */
  look: { x: number; y: number };
  /** where a staff's hand would be (its x: how far to the side), and its size */
  base: THREE.Vector3; size: number;
  still: boolean;
  pose: string; pk: number;
  twitch: { x: number; y: number; z: number };
  /** Deck Duel: the cards have effects of their own - the palm only pushes */
  deck: boolean;
}

/** which way the palm goes with a book's spell */
const GESTURE: Record<string, 'push' | 'lift' | 'call'> = { primer: 'push', codex: 'push', earthtome: 'lift', stonetome: 'lift', heaventome: 'call' };

export function createBookHands() {
  const group = new THREE.Group(); group.visible = false;
  // the left: the book, the hand under it, and (Channel) an open hand for it to float over. The right: the palm, the circle before it
  const left = new THREE.Group(), tome = new THREE.Group(), right = new THREE.Group(), rise = new THREE.Group(); // (rise: the mirrored open left hand)
  group.add(left, right, rise); left.add(tome);
  interface Arm { fore: THREE.Group; sleeve: THREE.Object3D }
  let built: { kind: string; thick: number; hold: FpHand; palm: FpHand; open: FpHand; arms: { hold: Arm; palm: Arm; open: Arm } } | null = null;
  let book: BookParts | null = null, staff: Staff | null = null, kind = 'wizard';
  let up = 0, opening = 0, gone = 0; // how far the right hand is up; how far the book is in its reading place; (Channel) the left hand let go
  const armOf = (h: FpHand): Arm => { const fore = new THREE.Group(); fore.add(h.forearm); group.add(fore); return { fore, sleeve: h.sleeve }; };

  function hands() {
    const thick = (book?.def.t ?? 0.12) + 0.02;
    if (built && built.kind === kind && Math.abs(built.thick - thick) < 1e-4) return;
    if (built) { for (const h of [built.hold, built.palm, built.open]) { h.hand.removeFromParent(); h.dispose(); } for (const a of Object.values(built.arms)) group.remove(a.fore); }
    const hold = buildFpHand(kind, 'hold', thick), palm = buildFpHand(kind, 'palm'), open = buildFpHand(kind, 'palm');
    left.add(hold.hand); right.add(palm.hand); rise.add(open.hand); rise.scale.x = -1;
    built = { kind, thick, hold, palm, open, arms: { hold: armOf(hold), palm: armOf(palm), open: armOf(open) } };
  }
  const wrist = new THREE.Vector3(), L = new THREE.Vector3(), P = new THREE.Vector3(), L1 = new THREE.Vector3(), eL = new THREE.Euler(), eP = new THREE.Euler();
  /** the forearm from a hand's wrist to a shoulder (both in the view's space) */
  function forearm(a: Arm, h: FpHand, shoulder: THREE.Vector3, size: number) {
    h.hand.updateWorldMatrix(true, false); group.updateWorldMatrix(true, false);
    wrist.copy(h.wrist); h.hand.localToWorld(wrist); group.worldToLocal(wrist);
    const to = shoulder.clone().sub(wrist), len = to.length();
    a.fore.position.copy(wrist); a.fore.scale.setScalar(size); a.fore.quaternion.setFromUnitVectors(DOWN, to.divideScalar(len));
    const k = Math.max(1, Math.min(2.8, len / (0.95 * size))); a.sleeve.scale.y = k; a.sleeve.position.y = -0.13 - 0.475 * k;
  }

  return {
    group,
    /** hold this book (or nothing: a staff or a sword is yours now), in this character's hands */
    hold(s: Staff | null, who: string) {
      const b = bookOf(s);
      if (staff && staff !== s) { staff.group.removeFromParent(); book?.circle.removeFromParent(); }
      staff = b ? s : null; book = b; kind = who;
      if (!b || !s) { group.visible = false; return; }
      tome.add(s.group); right.add(b.circle); b.circle.position.set(0, 0.0, -0.17); b.circle.rotation.set(0, 0, 0);
      hands(); up = opening = gone = 0;
    },
    /** put everything where it is this frame (after the book's own update) */
    frame(f: RigFrame) {
      if (!book || !built) return;
      const def = book.def, g = f.deck ? 'push' : GESTURE[def.id] ?? 'push', bx = f.base.x, by = f.base.y, bz = f.base.z, S = f.size * 1.32, unit = f.size / 0.72;
      const writing = f.charge > 0.03, casting = f.since < (g === 'lift' ? 1450 : g === 'call' ? 900 : 760);
      const duel = f.pose === 'aim' ? f.pk : 0, channel = f.pose === 'twohand' ? f.pk : 0;
      const want = writing || casting || duel > 0.3 || channel > 0.3 ? 1 : 0;
      up += (want - up) * Math.min(1, f.dt * (want ? 8 : 4)); if (up < 0.001) up = 0;
      opening += (Math.max(smooth(book.open()), channel) - opening) * Math.min(1, f.dt * 9);
      gone += ((channel > 0.4 ? 1 : 0) - gone) * Math.min(1, f.dt * 7);
      const bob = f.still ? 0 : Math.sin(f.time * 1.6) * 0.009, u = up * up * (3 - 2 * up), o = opening;

      // ── the book: low on the left with its cover to you; open, nearer the middle, tipped back to be read ──
      const jolt = f.since < 420 ? Math.sin(clamp01(f.since / 420) * Math.PI) * Math.exp(-f.since / 260) : 0; // (the spell kicks it back)
      L.set(-bx * 0.8, by + 0.15 * unit, bz + 0.1); L1.set(-bx * (0.7 + 0.06 * duel), by + (0.17 - 0.12 * duel + 0.1 * channel) * unit, bz + 0.06);
      L.lerp(L1, o); L.x -= f.look.x * 0.03; L.y += f.look.y * 0.025 + bob + channel * 0.02 * Math.sin(f.time * 1.9) + jolt * 0.05 * unit; L.z += jolt * 0.07;
      eL.set(-0.1 - 0.42 * o - 0.16 * jolt + f.twitch.x * 0.12, 0.34 - 0.06 * o + f.twitch.y * 0.15, 0.07 + 0.02 * o + f.twitch.z * 0.1);
      left.position.copy(L); left.rotation.copy(eL); left.scale.setScalar(S);
      // the hand at its foot: behind the back cover, the thumb on its front - out of the cover's way while it swings over
      const h = book.hold(), swing = Math.sin(clamp01(book.open()) * Math.PI);
      tome.position.set(0, channel * 0.06, 0);
      built.hold.hand.position.set(h.x, h.y + 0.045 - gone * 0.5, h.z - 0.02); built.hold.hand.rotation.set(0.1 * o, 0, 0);
      if (built.hold.thumb) { built.hold.thumb.rotation.set(0, 0, 0.85 * swing); built.hold.thumb.position.set(-0.05 * swing, 0, -def.t * 0.3 * smooth(book.open())); }
      const shoulderL = new THREE.Vector3(-bx * 1.05, by - 1.0, bz + 0.85), shoulderR = new THREE.Vector3(bx * 1.1, by - 0.95, bz + 0.85);
      built.hold.hand.visible = built.arms.hold.fore.visible = gone < 0.97;
      if (gone < 0.97) forearm(built.arms.hold, built.hold, shoulderL, S);
      // Channel: an open hand under it instead, palm up, the fingers towards them
      rise.visible = built.arms.open.fore.visible = gone > 0.03;
      if (rise.visible) {
        rise.position.set(L.x + 0.02, L.y - (def.h * 0.5 + 0.1) * S - 0.5 * (1 - gone), L.z + 0.02); rise.rotation.set(-1.15, Math.PI - 0.15, 0); rise.scale.set(-S, S, S);
        forearm(built.arms.open, built.open, shoulderL, S);
      }

      // ── the palm ──
      right.visible = built.arms.palm.fore.visible = u > 0.004;
      if (u > 0.004) {
        P.set(bx * 0.62, by + (0.42 + f.charge * 0.03) * unit, bz - 0.12);
        if (duel) P.lerp(L1.set(bx * 0.42, by + 0.4 * unit, bz - 0.42), duel);
        eP.set(-0.1, 0.2 - 0.1 * duel, -0.05);
        // a fine shiver as the power gathers
        const tr = f.still ? 0 : f.charge * 0.0045; P.x += Math.sin(f.time * 47) * tr; P.y += Math.sin(f.time * 59 + 1) * tr;
        const t = f.since / 1000;
        if (g === 'push' && t < 0.85) { const k = t < 0.06 ? t / 0.06 : 1 - smooth((t - 0.5) / 0.35); P.z -= 0.26 * k; P.y += 0.02 * k; eP.x -= 0.16 * k; if (t < 0.62) { P.x += Math.sin(f.time * 90) * 0.007; P.y += Math.sin(f.time * 113) * 0.007; } }
        if (g === 'lift' && t < 1.45) { const k = smooth(t / 0.95), d = smooth((t - 1.12) / 0.1); P.y += (0.26 * k - 0.42 * d) * unit; P.z -= 0.1 * k + 0.1 * d; eP.x += -0.25 * k + 0.85 * d; const s = 0.006 * k * (1 - d); P.x += Math.sin(f.time * 71) * s; P.y += Math.sin(f.time * 83) * s; } // (lifted as the ground rises; pulled down as it bursts)
        if (g === 'call' && t < 0.9) { const k = smooth(t / 0.22), d = smooth((t - 0.44) / 0.14); P.y += (0.4 * k - 0.62 * d) * unit; P.z -= 0.06 * k + 0.16 * d; eP.x += 0.35 * k - 0.75 * d; } // (reaching up; brought down with the pillar)
        P.x -= f.look.x * 0.04; P.y += f.look.y * 0.03 + bob;
        P.lerp(L1.set(bx * 1.06, by - 0.85, bz + 0.3), 1 - u); // (from under the corner of the screen)
        // (the circle is further off than the hand: moved out, so that it still stands round the palm as you see it)
        book.circle.position.set((P.x / -P.z) * 0.17, (P.y / -P.z) * 0.17 + 0.02, -0.17);
        right.position.copy(P); right.rotation.copy(eP); right.scale.setScalar(S * 0.96);
        forearm(built.arms.palm, built.palm, shoulderR, S * 0.96);
      }
    },
  };
}

// ── across the arena ─────────────────────────────────────────────────────────────────────────────────────
const wantQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion(), rootQ = new THREE.Quaternion(),
  shutQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.35, 0.1)), openQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, Math.PI - 0.12, 0, 'YXZ'));
const held = new WeakMap<Character, { k: number; up: number; y: number }>();
const HALF = new THREE.Quaternion(0, 1, 0, 0); // (half round: the circle looks back at the one who casts)
/**
 * a fighter with a book (after applyPose - a book has stances of its own: pass 'none' for Duelist and Channel there): it hangs at
 * the side, its cover out; as they write it comes up before them, open towards them, and their free hand is held out at you, the
 * circle before it. `writing` 0 … 1, `cast`: 1 → 0 over the cast, `out`: 0 keeps it all down (the finisher's close-up).
 */
export function bookFighter(m: Character, time: number, dt: number, writing: number, cast: number, pose: string, pk: number, out = 1) {
  const b = bookOf(m.staff);
  if (!b || !m.leftArm) return;
  let st = held.get(m);
  if (!st) { st = { k: 0, up: 0, y: m.staff.group.position.y }; held.set(m, st); m.leftArm.add(b.circle); }
  const stance = pk > 0.3 && (pose === 'aim' || pose === 'twohand'), want = writing > 0.03 || cast > 0 || stance ? 1 : 0;
  st.k += (Math.max(want, b.open() > 0.5 ? 0.8 : 0) * out - st.k) * Math.min(1, dt * 7); st.up += (want * out - st.up) * Math.min(1, dt * 9);
  const k = smooth(st.k), up = smooth(st.up), H = m.height / 1.95, hand = m.staffPivot.position, duel = pose === 'aim' ? smooth(pk) : 0, channel = pose === 'twohand' ? smooth(pk) : 0;
  if (duel) { // side-on, the open hand first (the way a staff's bearer stands, the other shoulder forward)
    m.body.rotation.y += 0.75 * duel; m.head.rotation.y -= 0.62 * duel;
    const [a, c] = m.legs ?? []; if (a) a.hip.rotation.x -= 0.2 * duel; if (c) c.hip.rotation.x += 0.22 * duel;
  }
  m.root.updateMatrixWorld(true);
  /** a place given in the fighter's own facing, for an arm on the body */
  const at = (x: number, y: number, z: number) => m.body.worldToLocal(m.root.localToWorld(new THREE.Vector3(x * H, y * H, z * H)));
  // the book: up before the chest, a little to its side; the free hand straight out, driven forward by the cast
  const rest = at(0.34, 0.92, 0.14), read = at(0.22, 1.08 + 0.05 * channel, 0.46), push = cast > 0 ? Math.sin((1 - cast) * Math.PI) : 0;
  reach(m.arm, m.body, rest.lerp(read, k), 1, hand);
  if (up > 0.002) reach(m.leftArm, m.body, at(-0.2 + 0.1 * duel, 1.22 + 0.12 * push + 0.08 * channel, 1.1), up, m.leftHand);
  // the book's own turn, in the fighter's facing: cover forward at rest, the pages to them when it is open
  m.root.updateMatrixWorld(true);
  m.staffPivot.parent!.getWorldQuaternion(parentQ).invert(); m.root.getWorldQuaternion(rootQ);
  m.staffPivot.quaternion.copy(wantQ.copy(shutQ).slerp(openQ, k).premultiply(rootQ).premultiply(parentQ));
  m.staff.group.position.y = st.y + channel * (0.13 + 0.03 * Math.sin(time * 1.9)); // (Channel: it floats over the hand)
  // the circle stands before the open hand
  m.leftArm.getWorldQuaternion(parentQ).invert();
  b.circle.quaternion.copy(HALF).premultiply(rootQ).premultiply(parentQ);
  b.circle.position.set(0, 0, 0.26 * H).applyQuaternion(rootQ).applyQuaternion(parentQ).add(m.leftHand ?? FREE);
}
const FREE = new THREE.Vector3(0, -0.5, 0.12);
