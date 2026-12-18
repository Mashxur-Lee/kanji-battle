// 0.9.9.9.9.9 (round 13, the owner: "When standing still and not typing the book will be closed and the user will be holding it showing to
// the camera the face of the book, the moment user starts casting a spell (typing) the user will open the book on their left hand and
// with right they will hold their hand out with their palm facing an opponent, and the magic circle will start appearing"): a spell
// book as you hold it yourself, and as a fighter across the arena holds it.
//   In your view: the book stands on your left palm, its cover to you, the fingers up behind it, the thumb along its spine. You write: it
//   opens and tips back to be read, the palm comes up behind it, and your right hand comes up from the corner, its palm at them, the
//   circle turning before it. The cast drives the palm forward - the light books; lifts it as the ground rises and pulls it down as it
//   bursts - earth and stone; or reaches up and brings it down with the pillar - heaven. Then it falls again.
//   Combo poses: Duelist - the book held low, the arm stretched out at them as you write; Channel - both hands on the open book, the circle
//   out of the back of it (round 15, the owner: "the player should hold the book with 2 hands, and the magic circle should appear from the
//   back of the book"; it floated over your open palm).
// (round 14, the owner: "when the user achieves combo, his left hand starts to float the book, but during the animation i can seee there
// are 3 hands", "the flying papers go through the models big finger, the same everytime they open and close the book", "when you reach
// combo, the right hand stays pointing at enemy without falling"): one left hand that goes from hold to hold (hand3d.ts) - it was two
// models, one sinking while the other rose; the thumb is at the spine and then behind the book, where no page passes; the right hand
// is up only while something is written or cast, in every pose.
// The forearms run from each wrist to a shoulder off the screen, stretching to reach it.
import * as THREE from 'three';
import { buildFpHand, EASY, handKind, mixShape, OPEN, withThumb, type FpHand, type Shape } from './hand3d';
import { boardOf, bookOf, type BookParts } from './books3d';
import type { Staff } from './staffs3d';
import type { Character } from './models3d';
import { reach } from './poses3d';
import { weaponOf } from '../shared/progress';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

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

/** one way the left hand holds the book: where the palm is (beside the book's middle), how it is turned, how the fingers bend. All as a right hand's, mirrored along x */
interface Hold { p: THREE.Vector3; q: THREE.Quaternion; s: Shape }
/** the thumb out of the way, flat beside the palm */
const ASIDE: Shape['thumb'] = [0.05, -0.35, 0, 0.1, 0.1];
/** the turn of a hand whose fingers go along `f` and whose back looks along `b` */
const turned = (f: THREE.Vector3, b: THREE.Vector3) => { f.normalize(); b.addScaledVector(f, -b.dot(f)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.clone().cross(b), f, b)); };
function holds(kind: string, b: BookParts): Record<'shut' | 'open' | 'side', Hold> {
  const { w, h, t } = b.def, k = handKind(kind), foot = -h / 2;
  // 0.9.9.9.9.9 (round 15, the owner: "the left hand that holds the book is weird, previous was alright, the only issue was the big finger
  // going thru the papers, right now the big finger is very weird"): held from below again, shut and open: the fingers up behind it, its
  // foot in the palm, the thumb up over the front. The thicker the book, the flatter the palm lies under it
  const b0 = boardOf(b.def), page = t / 2 - b0, under = (thick: number, x: number, behind: number, front: number, up: number): Hold => {
    // (a thick one sits further down in the hand: the fingers go on under it, and turn up behind it at their middle joint)
    const a = 0.5 + 0.9 * clamp01((thick - 0.07) / 0.1), m = Math.max(0, thick - 0.1) * 1.05, km = clamp01(m / 0.03), kb = (a - 0.07) * (1 - km) - 0.05 * km, mj = 0.1 + (a - 0.1) * km, f = V3(-0.12, Math.cos(a), -Math.sin(a)), q = turned(f, V3(0, -Math.sin(a), -Math.cos(a)));
    const p = V3(x, foot, m - behind).add(V3(0, -0.026, 0.03).applyQuaternion(q)); // (the book's lower edge at the roots of the fingers)
    const s: Shape = { thumb: [0, 0, 0, 0, 0], cup: 0.2, fingers: [[-0.08, kb, mj, 0.06], [-0.01, kb + 0.02, mj, 0.06], [0.06, kb + 0.04, mj + 0.02, 0.08], [0.15, kb + 0.06, mj + 0.06, 0.1]] };
    const back = q.clone().invert(), at = V3();
    return { p, q, s: withThumb(k, s, V3(x + 0.03, foot + up, front + 0.009).sub(p).applyQuaternion(back), (c, pad) => {
      at.copy(c).applyQuaternion(q).add(p); // (where it is beside the book: in front of it, or under its foot - not in it)
      return Math.max(0, Math.min(front + pad * 0.8 - at.z, at.y - (foot - pad * 0.8)));
    }) };
  };
  const shut = under(t, w / 2 - 0.08, t / 2, t / 2 + (b.def.style === 'stone' ? 0.012 : b.def.style === 'heaven' ? 0.006 : 0), 0.055), open = under(page + b0 + t * 0.26, 0.012, t * 0.26 + 0.004, page, 0.04);
  // (Channel) by its side: the fingers behind the cover, the thumb on the page's margin
  const edge = w + page, zb = 0.2 * w - b0, zf = 0.2 * w + page * 0.9, side: Hold = { p: V3(edge + 0.006, -h * 0.24, zb - 0.02), q: turned(V3(-0.72, 0.68, -0.06), V3(0.2, 0, -1)), s: { thumb: [0, 0, 0, 0, 0], cup: 0.1, fingers: [[-0.1, 0.06, 0.16, 0.1], [-0.02, 0.06, 0.16, 0.1], [0.05, 0.08, 0.18, 0.12], [0.14, 0.1, 0.22, 0.14]] } };
  { const back = side.q.clone().invert(), at = V3(); side.s = withThumb(k, side.s, V3(edge - 0.034, -h * 0.24 + 0.072, zf + 0.009).sub(side.p).applyQuaternion(back), (c, pad) => { at.copy(c).applyQuaternion(side.q).add(side.p); return Math.max(0, Math.min(zf + pad * 0.8 - at.z, at.z - (zb - pad * 0.8), edge + 0.008 + pad * 0.8 - at.x)); }); }
  return { shut, open, side };
}

export function createBookHands() {
  const group = new THREE.Group(); group.visible = false;
  // the left: the book, and the hand under it (a right hand's model, mirrored). The right: the palm, the circle before it
  // (round 15: the circle on its own: before the palm, or behind the book when both hands hold it)
  const left = new THREE.Group(), tome = new THREE.Group(), under = new THREE.Group(), right = new THREE.Group(), ring = new THREE.Group();
  group.add(left, right, ring); left.add(tome, under); under.scale.x = -1;
  let built: { key: string; kind: string; l: FpHand; r: FpHand; holds: ReturnType<typeof holds> } | null = null;
  let book: BookParts | null = null, staff: Staff | null = null, kind = 'wizard';
  let up = 0, opening = 0, both = 0; // how far the right hand is up; how far the book is in its reading place; (Channel) how far both hands are on it

  function hands() {
    const key = `${kind}:${book!.def.id}`;
    if (built?.key === key) return;
    if (built && built.kind !== kind) { for (const h of [built.l, built.r]) { h.hand.removeFromParent(); h.dispose(); } built = null; }
    const l = built?.l ?? buildFpHand(kind, 'free'), r = built?.r ?? buildFpHand(kind, 'free');
    under.add(l.hand); right.add(r.hand);
    built = { key, kind, l, r, holds: holds(kind, book!) };
  }
  const P = V3(), L = V3(), L1 = V3(), Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), eL = new THREE.Euler(), eP = new THREE.Euler();
  /** the forearm from a hand's wrist to a shoulder (in the view's space) */
  function forearm(h: FpHand, shoulder: THREE.Vector3) {
    h.hand.updateWorldMatrix(true, false); group.updateWorldMatrix(true, false);
    const d = h.hand.worldToLocal(group.localToWorld(shoulder)).sub(h.wrist);
    h.aim(d, Math.max(1, Math.min(2.8, d.length() / 0.95)));
  }

  return {
    group,
    /** hold this book (or nothing: a staff or a sword is yours now), in this character's hands */
    hold(s: Staff | null, who: string) {
      const b = bookOf(s);
      if (staff && staff !== s) { staff.group.removeFromParent(); book?.circle.removeFromParent(); }
      staff = b ? s : null; book = b; kind = who;
      if (!b || !s) { group.visible = false; return; }
      tome.add(s.group); ring.add(b.circle); b.circle.position.set(0, 0, 0); b.circle.rotation.set(0, 0, 0);
      hands(); up = opening = both = 0;
    },
    /** put everything where it is this frame (after the book's own update) */
    frame(f: RigFrame) {
      if (!book || !built) return;
      const def = book.def, g = f.deck ? 'push' : GESTURE[weaponOf(def.id)] ?? 'push', bx = f.base.x, by = f.base.y, bz = f.base.z, S = f.size * 1.32, unit = f.size / 0.72;
      const writing = f.charge > 0.03, casting = f.since < (g === 'lift' ? 1450 : g === 'call' ? 900 : 760);
      const duel = f.pose === 'aim' ? f.pk : 0, channel = f.pose === 'twohand' ? f.pk : 0;
      const want = writing || casting ? 1 : 0; // (round 14: not for a pose alone)
      book.stay(channel > 0.4);
      up += (want - up) * Math.min(1, f.dt * (want ? 8 : 4)); if (up < 0.001) up = 0;
      opening += (Math.max(smooth(book.open()), channel) - opening) * Math.min(1, f.dt * 9);
      both += ((channel > 0.4 ? 1 : 0) - both) * Math.min(1, f.dt * 5); if (both < 0.001) both = 0; if (both > 0.999) both = 1;
      const bob = f.still ? 0 : Math.sin(f.time * 1.6) * 0.009, u = up * up * (3 - 2 * up), o = opening, two = smooth(both), since = f.since / 1000;

      // ── the book: low on the left with its cover to you; open, nearer the middle, tipped back to be read ──
      const jolt = f.since < 420 ? Math.sin(clamp01(f.since / 420) * Math.PI) * Math.exp(-f.since / 260) : 0; // (the spell kicks it back)
      L.set(-bx * 0.8, by + 0.15 * unit, bz + 0.1); L1.set(-bx * (0.7 + 0.06 * duel - (0.1 + 1.3 * (def.w - 0.3)) * two), by + (0.17 - 0.07 * duel + 0.06 * two) * unit, bz + 0.06);
      L.lerp(L1, o); L.x -= f.look.x * 0.03; L.y += f.look.y * 0.025 + bob + jolt * 0.05 * unit; L.z += jolt * 0.07;
      eL.set(-0.1 - 0.42 * o - 0.16 * jolt + f.twitch.x * 0.12, 0.34 - 0.06 * o + f.twitch.y * 0.15, 0.07 + 0.02 * o + f.twitch.z * 0.1);
      if (two > 0) { // (round 15: both hands have the book, and it does what the palm does: pushed at them, or lifted and brought down)
        const push = g === 'push' && since < 0.85 ? (since < 0.06 ? since / 0.06 : 1 - smooth((since - 0.5) / 0.35)) : 0, t1 = g === 'lift' ? [0.95, 1.12, 1.45] : [0.22, 0.44, 0.9];
        const lift = g !== 'push' && since < t1[2] ? smooth(since / t1[0]) - 1.35 * smooth((since - t1[1]) / 0.12) + 0.35 * smooth((since - t1[1] - 0.12) / (t1[2] - t1[1] - 0.12)) : 0;
        L.z -= 0.15 * push * two; L.y += (0.03 * push + 0.2 * lift) * unit * two; eL.x += (-0.1 * push - 0.14 * lift) * two;
        const tr = f.still ? 0 : (f.charge * 0.003 + 0.006 * Math.max(0, push, lift)) * two; L.x += Math.sin(f.time * 61) * tr; L.y += Math.sin(f.time * 73 + 1) * tr;
      }
      left.position.copy(L); left.rotation.copy(eL); left.scale.setScalar(S);
      // the hand under it: it slides from the shut book's spine to the open one's; (Channel) up the side of it. The thumb goes out of the way of
      // the cover swinging over, and lies down again
      const { shut, open, side } = built.holds, way = smooth(book.open()), clear = Math.max(Math.sin(way * Math.PI), Math.sin(two * Math.PI));
      const thumbed = (s: Shape): Shape => ({ ...s, thumb: s.thumb.map((x, i) => x + (ASIDE[i] - x) * Math.min(1, clear * 1.5)) as Shape['thumb'] });
      under.position.copy(shut.p).lerp(open.p, way).lerp(side.p, two); under.position.x *= -1;
      under.position.y -= 0.02 * Math.sin(way * Math.PI) + 0.08 * Math.sin(two * Math.PI);
      built.l.hand.quaternion.copy(shut.q).slerp(open.q, way).slerp(side.q, two);
      built.l.set(thumbed(mixShape(mixShape(shut.s, open.s, way), side.s, two)));
      const shoulderL = V3(-bx * 1.05, by - 1.0, bz + 0.85), shoulderR = V3(bx * 1.1, by - 0.95 - 0.95 * (1 - u), bz + 0.85 - 0.5 * (1 - u)); // (lower as the arm falls: level with the hand it pointed into your eyes, a hand without a sleeve)
      forearm(built.l, shoulderL);

      // ── the palm ──
      right.visible = u > 0.004 || two > 0.004;
      if (right.visible) {
        P.set(bx * 0.74, by + (0.25 + f.charge * 0.03) * unit, bz - 0.06); // (low and near: higher up, the arm was a long tube across the screen)
        if (duel) P.lerp(L1.set(bx * 0.42, by + 0.4 * unit, bz - 0.42), duel);
        eP.set(-0.1, 0.2 - 0.1 * duel, -0.05);
        // a fine shiver as the power gathers
        const tr = f.still ? 0 : f.charge * 0.0045; P.x += Math.sin(f.time * 47) * tr; P.y += Math.sin(f.time * 59 + 1) * tr;
        const t = since;
        if (g === 'push' && t < 0.85) { const k = t < 0.06 ? t / 0.06 : 1 - smooth((t - 0.5) / 0.35); P.z -= 0.26 * k; P.y += 0.02 * k; eP.x -= 0.16 * k; if (t < 0.62) { P.x += Math.sin(f.time * 90) * 0.007; P.y += Math.sin(f.time * 113) * 0.007; } }
        if (g === 'lift' && t < 1.45) { const k = smooth(t / 0.95), d = smooth((t - 1.12) / 0.1); P.y += (0.26 * k - 0.42 * d) * unit; P.z -= 0.1 * k + 0.1 * d; eP.x += -0.25 * k + 0.85 * d; const s = 0.006 * k * (1 - d); P.x += Math.sin(f.time * 71) * s; P.y += Math.sin(f.time * 83) * s; } // (lifted as the ground rises; pulled down as it bursts)
        if (g === 'call' && t < 0.9) { const k = smooth(t / 0.22), d = smooth((t - 0.44) / 0.14); P.y += (0.4 * k - 0.62 * d) * unit; P.z -= 0.06 * k + 0.16 * d; eP.x += 0.35 * k - 0.75 * d; } // (reaching up; brought down with the pillar)
        P.x -= f.look.x * 0.04; P.y += f.look.y * 0.03 + bob;
        P.lerp(L1.set(bx * 1.06, by - 0.85, bz + 0.3), 1 - u); // (from under the corner of the screen)
        Q.setFromEuler(eP);
        // (the circle is further off than the hand: moved out, so that it still stands round the palm as you see it)
        ring.position.set((P.x / -P.z) * 0.17, (P.y / -P.z) * 0.17 + 0.02, -0.17).multiplyScalar(S * 0.96).applyQuaternion(Q).add(P); ring.quaternion.copy(Q); ring.scale.setScalar(S * 0.96);
        // (the fingers spread as the power gathers, and curl as the arm falls)
        const palm = mixShape(EASY, OPEN, smooth(u * 1.4 - 0.4) * (0.86 + 0.14 * clamp01(f.charge * 2)));
        if (two > 0) { // (round 15: on the other side of the book; the circle out of the back of it, facing them)
          Q1.setFromEuler(eL);
          P.lerp(L1.copy(side.p).setY(side.p.y - 0.1 * Math.sin(two * Math.PI)).multiplyScalar(S).applyQuaternion(Q1).add(L), two); Q.slerp(Q2.copy(Q1).multiply(side.q), two);
          ring.position.lerp(L1.set(0, 0.03, -0.2).multiplyScalar(S).applyQuaternion(Q1).add(L), two); ring.quaternion.slerp(Q1, two); ring.scale.lerp(L1.setScalar(S * 1.7), two);
          shoulderR.lerp(L1.set(bx * 0.5, by - 1.0, bz + 0.72), two);
        }
        right.position.copy(P); right.quaternion.copy(Q); right.scale.setScalar(S * (0.96 + 0.04 * two));
        built.r.set(two > 0 ? thumbed(mixShape(palm, side.s, two)) : palm);
        forearm(built.r, shoulderR);
      }
    },
  };
}

// ── across the arena ─────────────────────────────────────────────────────────────────────────────────────
const wantQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion(), rootQ = new THREE.Quaternion(),
  shutQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, Math.PI + 0.12, 0.05, 'YXZ')), openQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, Math.PI - 0.12, 0, 'YXZ'));
const held = new WeakMap<Character, { k: number; up: number; at: THREE.Vector3 }>();
const bothQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, Math.PI, 0, 'YXZ')); // (Channel: straight before them)
const HALF = new THREE.Quaternion(0, 1, 0, 0); // (half round: the circle looks back at the one who casts)
/**
 * a fighter with a book (after applyPose - a book has stances of its own: pass 'none' for Duelist and Channel there): they hold it
 * shut before them by its spine, the fingers round it (round 14, the owner: "when they have the book closed, the book is weird", "even on
 * preview the way the model holds the book is weird": its middle stood in the fist, the hand and half the arm behind it, as if it were
 * stuck to their side; then "they are hold by the book opening spot, and not the book spine"). The spine is on the holding arm's side,
 * as a Japanese book shows it; as they write it comes up and opens away from that hand, towards them, and their free hand is held out at you, the
 * circle before it. `writing` 0 … 1, `cast`: 1 → 0 over the cast, `out`: 0 keeps it all down (the finisher's close-up).
 */
export function bookFighter(m: Character, time: number, dt: number, writing: number, cast: number, pose: string, pk: number, out = 1) {
  const b = bookOf(m.staff);
  if (!b || !m.leftArm) return;
  let st = held.get(m);
  if (!st) { st = { k: 0, up: 0, at: m.staff.group.position.clone() }; held.set(m, st); m.leftArm.add(b.circle); }
  const want = writing > 0.03 || cast > 0 ? 1 : 0; // (round 14: a pose alone doesn't hold the arm out - it falls between spells, as your own does)
  st.k += (Math.max(want, b.open() > 0.5 ? 0.8 : 0) * out - st.k) * Math.min(1, dt * 7); st.up += (want * out - st.up) * Math.min(1, dt * 9);
  const k = smooth(st.k), up = smooth(st.up), H = m.height / 1.95, hand = m.staffPivot.position, duel = pose === 'aim' ? smooth(pk) : 0, channel = pose === 'twohand' ? smooth(pk) : 0;
  if (duel) { // side-on, the open hand first (the way a staff's bearer stands, the other shoulder forward)
    m.body.rotation.y += 0.75 * duel; m.head.rotation.y -= 0.62 * duel;
    const [a, c] = m.legs ?? []; if (a) a.hip.rotation.x -= 0.2 * duel; if (c) c.hip.rotation.x += 0.22 * duel;
  }
  b.stay(channel > 0.4);
  m.root.updateMatrixWorld(true);
  /** a place given in the fighter's own facing, for an arm on the body */
  const at = (x: number, y: number, z: number) => m.body.worldToLocal(m.root.localToWorld(new THREE.Vector3(x * H, y * H, z * H)));
  // the book: up before the chest, a little to its side; the free hand straight out, driven forward by the cast
  const rest = at(0.27, 0.93, 0.36), read = at(0.22, 1.08 + 0.05 * channel, 0.46), push = cast > 0 ? Math.sin((1 - cast) * Math.PI) : 0;
  // (round 15, Channel: both hands on the open book, one at each side of it, straight before them; the cast pushes it at you)
  const { w, h, t } = b.def, S = m.staff.group.scale.x, side = (w + t * 0.36) * S, lift = 1.14 + 0.03 * Math.sin(time * 1.5) + 0.1 * push, two = channel * k;
  reach(m.arm, m.body, rest.lerp(read, k).lerp(at(side / H, lift, 0.52 + 0.2 * push), two), 1, hand);
  if (up > 0.002 || two > 0.002) reach(m.leftArm, m.body, at(-0.2 + 0.1 * duel, 1.22 + 0.12 * push, 1.1).lerp(at(-side / H, lift, 0.52 + 0.2 * push), two), Math.max(up, two), m.leftHand);
  // the book's own turn, in the fighter's facing: cover forward at rest, the pages to them when it is open
  m.root.updateMatrixWorld(true);
  m.staffPivot.parent!.getWorldQuaternion(parentQ).invert(); m.root.getWorldQuaternion(rootQ);
  m.staffPivot.quaternion.copy(wantQ.copy(shutQ).slerp(openQ, k).slerp(bothQ, two).premultiply(rootQ).premultiply(parentQ));
  // (where the hand is on it: shut - round the spine, a little under its middle; open - behind the spine's foot, where charkit.ts puts it)
  m.staff.group.position.set((w / 2 + t * 0.02) * S, h * 0.14 * S, (t / 2 - 0.004) * S).lerp(st.at, k).lerp(FREE.set(side, h * 0.14 * S, -0.2 * w * S), two); // (its cover between the fingers and the palm, however thick it is; held by its sides, the hand is a little under their middle)
  b.behind.position.z = 0.1; // (its halo: behind the side you see)
  // the circle stands before the open hand
  m.leftArm.getWorldQuaternion(parentQ).invert();
  b.circle.quaternion.copy(HALF).premultiply(rootQ).premultiply(parentQ);
  b.circle.position.set(0, 0, 0.26 * H).applyQuaternion(rootQ).applyQuaternion(parentQ).add(m.leftHand ?? FREE.set(0, -0.5, 0.12));
  if (two > 0.002) { // (Channel: out of the back of the book, larger, so that it stands round it)
    m.staff.group.updateWorldMatrix(true, false); m.leftArm.updateWorldMatrix(true, false);
    const mid = m.leftArm.worldToLocal(m.staff.group.localToWorld(FREE.set(0, 0.02, -0.16)));
    b.circle.position.lerp(mid, two); b.circle.quaternion.slerp(wantQ.copy(bothQ).premultiply(rootQ).premultiply(parentQ), two);
    if (b.circle.visible) b.circle.scale.multiplyScalar(1 + 0.75 * two);
  }
}
const FREE = new THREE.Vector3();
