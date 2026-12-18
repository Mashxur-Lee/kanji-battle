// 0.9.9.9.9.9 (round 15): the weapons' sounds, three to each, in D minor. See fx.ts for how they are put together.
//   A weapon's sound is its hit; the note over it (ring-1 … ring-5) climbs with the combo, the same for every weapon.
//   Timed to what you see (client/bookfx.ts): a beam lands at 0.15 s, a ball of earth bursts at 1.2 s (boulders 1.25 s), the pillar of light
//   comes down at 0.62 s; a sword cuts at 0.1 s; a staff's spell lands at once.
import { back, decay, drive, filter, reseed, rnd, shape, slice, speed, sub, Mix, type Clip } from './dsp';
import { B, BANG, CL, FX, G, HALL, M, R, ROOM, S2, SW, SWISH, TOWER, V, W, at, bd, cym, high, low, note, run, taiko, whoosh, type Fx } from './fx';

// ── the note over the hit (D minor pentatonic, climbing) ──
const RING = [[69, 74], [72, 77], [74, 81], [77, 84], [81, 86, 89]];
RING.forEach((ns, i) => {
  FX[`ring-${i + 1}`] = () => {
    const m = new Mix(1.7 + i * 0.25, HALL);
    ns.forEach((n, k) => m.add(note('chime', n, 1.1 + i * 0.12), 0.02 + k * 0.07, -4, { pan: at(k, ns.length, 0.35), wet: 0.4 }).add(note('koto', n - 12, 0.8), 0.02 + k * 0.07, -8, { pan: -at(k, ns.length, 0.2), wet: 0.28 }).add(note('glock', n + 12, 0.6), 0.02 + k * 0.07, -18, { wet: 0.45 }));
    if (i >= 2) m.add(taiko(1, 1.25 - i * 0.07), 0, -13 + i * 2.2, { wet: 0.2 });
    if (i >= 3) m.add(note('harpF', 50, 1.4), 0, -8).add(note('harpF', 57, 1.4), 0.015, -9);
    if (i === 4) { m.add(note('tubular', 74, 1.9), 0.02, -15, { wet: 0.5 }).add(decay(high(V('Stroke/BellTree_Stroke_3_Mid'), 2500), 0.15, 1.2), 0.16, -25, { wet: 0.5 }); run(m, 'glock', [98, 101, 105], 0.24, 0.06, -20, { t60: 0.8 }); }
    return { c: m.out(), lufs: -20 + i * 1.1 };
  };
});

const three = (name: string, make: (v: number) => Fx) => { for (const v of [0, 1, 2]) FX[`${name}-${v + 1}`] = () => { reseed(100 + v); return make(v); }; };

// ── staffs ──
/** leaves: wood struck, a harp run, the rustle */
three('verdant', (v) => {
  const m = new Mix(1.9, ROOM), rustle = G('20-rustles-dry-leaves', ['rustle03', 'rustle07', 'rustle12'][v]);
  m.add(filter(rustle, 'hp', 600), 0, -8, { wet: 0.2 });
  if (v === 0) { m.add(note('marimba', 50, 0.5), 0, -3, { wet: 0.18 }).add(M('wood_hit_05'), 0, -8, { wet: 0.15 }); run(m, 'harp', [62, 69, 74, 77], 0.03, 0.035, -7, { t60: 1.3 }); }
  if (v === 1) { m.add(speed(SWISH('12'), 0.9), 0, -3, { wet: 0.18 }).add(M('wood_cracking_02'), 0.09, -4, { wet: 0.16 }).add(speed(V('Mallet/TomL_HitM_v3_rr1_Mid'), 0.9), 0.1, -4, { wet: 0.16 }); run(m, 'kotoSoft', [62, 69, 74], 0.1, 0.04, -7, { t60: 1 }); }
  if (v === 2) { m.add(taiko(0.6, 1.2), 0, -3, { wet: 0.2 }).add(M('wood_falling_02'), 0.04, -12, { wet: 0.2 }); run(m, 'harp', [50, 57, 62, 65, 69], 0.02, 0.045, -7, { t60: 1.4 }); }
  return { c: m.out(), lufs: -17.5 };
});
/** fire: the roar, the thump, the crackle after */
three('ember', (v) => {
  const m = new Mix(2.1, ROOM);
  m.add(speed(R(['spell_fire_03', 'spell_fire_05', 'spell_fire_02'][v]), [0.86, 0.9, 0.82][v]), 0, -2, { wet: 0.2 }).add(whoosh(0.4, 400, 2400, 0.35), 0, -13, { wet: 0.15 });
  m.add(sub(120, 40, 0.7, 0.07, 0.6), 0.03, -5, { wet: 0 }).add(speed(bd('f'), 1.25), 0.03, -7, { wet: 0.14 });
  if (v === 0) m.add(drive(speed(BANG('bang_05'), 0.8), 1.6), 0.04, -8, { wet: 0.2 });
  if (v === 1) m.add(shape(speed(G('fireball-1', '105016__julien-matthey__jm-fx-fireball-01'), 0.9), [[0, 1], [1.2, 0.6], [1.9, 0]]), 0, -6, { wet: 0.18 });
  if (v === 2) m.add(BANG('fw_02'), 0.12, -11, { pan: 0.3, wet: 0.25 }).add(BANG('fw_05'), 0.3, -14, { pan: -0.35, wet: 0.25 });
  m.add(shape(G('fire-crackling', 'fire-1'), [[0, 0], [0.25, 1], [1.7, 0]]), 0.15, -15, { wet: 0.15 });
  return { c: m.out(), lufs: -15.5 };
});
/** water: the splash, its weight, bubbles and a bell under water */
three('tide', (v) => {
  const m = new Mix(2.3, HALL), sp = W(['splash_01', 'splash_05', 'splash_07'][v]);
  m.add(sp, 0.02, -4, { wet: 0.25 }).add(low(speed(sp, 0.6), 1400), 0.02, -6, { wet: 0.2 }).add(sub(95, 42, 0.6, 0.09, 0.6), 0.03, -8, { wet: 0 });
  m.add(shape(slice(V('Ocean_Drum/OceanDrum_Sus_2_Mid'), 1, 3), [[0, 0], [0.35, 1], [1.6, 0]]), 0, -12, { wet: 0.3 });
  if (v === 0) m.add(note('vibe', 74, 1.8), 0, -8, { wet: 0.5 }).add(W('bubble_01'), 0.22, -12, { pan: 0.4 }).add(W('bubble_03'), 0.36, -13, { pan: -0.4 });
  if (v === 1) { run(m, 'glock', [86, 89, 93, 98], 0.06, 0.05, -18, { t60: 0.7, wet: 0.5 }); m.add(speed(W('bubble_02'), 0.8), 0.12, -10, { pan: -0.3 }).add(W('bubble_01'), 0.3, -13, { pan: 0.3 }).add(note('vibe', 69, 1.6), 0.02, -10, { wet: 0.5 }); }
  if (v === 2) m.add(W('splash_11'), 0.1, -8, { pan: 0.3, wet: 0.3 }).add(note('glass', 74, 1.3, 0.3), 0, -13, { wet: 0.5 }).add(speed(bd('mf1'), 1.1), 0.02, -8, { wet: 0.2 });
  return { c: m.out(), lufs: -16.5 };
});
/** thunder: the crack, close, and the roll going away */
three('storm', (v) => {
  const m = new Mix(2.7, HALL), th = S2('thunder_01');
  const crack = (t: number, l: number, p: number, k = 1) => m.add(high(speed(BANG('shot_01'), 1.1 * k), 700), t, l, { pan: p, wet: 0.35 }).add(high(M('metal_sheet_03'), 900), t, l - 9, { pan: -p, wet: 0.4 }).add(BANG('bang_03'), t + 0.004, l - 4, { pan: p, wet: 0.2 });
  if (v === 0) { crack(0, -2, 0.15); m.add(shape(th, [[0, 1], [1.2, 0.7], [2.5, 0]]), 0.02, -4, { wet: 0.1 }); }
  if (v === 1) { crack(0, -5, -0.45, 1.15); crack(0.11, -4, 0.45, 1.05); crack(0.24, -1, 0); m.add(shape(speed(th, 1.15), [[0, 1], [1, 0.6], [2, 0]]), 0.25, -6, { wet: 0.1 }); }
  if (v === 2) { crack(0, -1, 0, 0.9); m.add(shape(speed(th, 0.8), [[0, 1], [1.6, 0.8], [2.6, 0]]), 0, -2, { wet: 0.12 }).add(taiko(1.4, 0.85), 0, -5, { wet: 0.25 }); }
  m.add(sub(110, 34, 0.9, 0.08, 0.8), 0, -6, { wet: 0 });
  return { c: m.out(), lufs: -14.8 };
});
/** the void: everything drawn in, then the deep gong and strings that do not agree */
three('void', (v) => {
  const m = new Mix(2.6, TOWER), hit = 0.16; m.add(back(slice(cym('hit_mp1'), 0, 0.15)), 0, -10, { wet: 0.15 }).add(back(slice(note('tubularSoft', 62), 0, 0.16)), 0, -12, { wet: 0.2 });
  m.add(sub(88, 27, 1.5, 0.16, 1.4), hit, -1, { wet: 0 }).add(speed(bd('ff'), 0.9), hit, -4, { wet: 0.25 });
  m.add(decay(speed(V('Gong_1/gong_p'), [0.75, 0.67, 0.8][v]), 0.2, 2.2), hit, -7, { wet: 0.3 });
  if (v === 0) m.add(shape(speed(G('3-dark-magic-spells', 'fout-02'), 0.8), [[0, 1], [1, 0.6], [1.5, 0]]), hit, -11, { wet: 0.3 });
  if (v === 1) m.add(shape(slice(G('3-dark-magic-spells', 'fout-01'), 0, 2), [[0, 1], [1.2, 0.5], [2, 0]]), hit, -11, { wet: 0.3 });
  if (v === 2) [93, 89, 86, 81, 77].forEach((n, k) => m.add(note('chime', n - 5, 0.9), hit + k * 0.07, -12, { pan: at(k, 5, 0.6), wet: 0.6 }));
  for (const [n, p] of [[50, -0.5], [57, 0.5], [51, 0.1]] as const) m.add(shape(slice(note('cellosTrem', n), 0, 1.6), [[0, 0.8], [0.5, 0.5], [1.6, 0]]), hit, -16, { pan: p, wet: 0.45 });
  return { c: m.out(), lufs: -16 };
});

// ── swords: the air, the edge, the steel ringing after it ──
three('sword', (v) => {
  const m = new Mix(1.7, ROOM);
  if (v === 0) m.add(speed(SW(3), 0.95), 0, -2, { wet: 0.16 }).add(speed(SWISH('13'), 1.05), 0, -6, { pan: 0.25, wet: 0.14 }).add(high(CL(2), 1800), 0.1, -13, { wet: 0.3 });
  if (v === 1) m.add(high(G('rpg-sound-pack', 'sword-unsheathe2'), 1200), 0, -10, { pan: 0.2, wet: 0.2 }).add(speed(SW(8), 1), 0.02, -3, { wet: 0.16 }).add(high(CL(5), 1800), 0.12, -13, { pan: -0.2, wet: 0.3 });
  if (v === 2) m.add(speed(SWISH('37'), 0.75), 0, -3, { wet: 0.16 }).add(speed(SW(2), 0.8), 0.02, -5, { wet: 0.16 }).add(low(CL(7), 5000), 0.14, -11, { wet: 0.3 });
  m.add(high(decay(note('tubular', [86, 81, 74][v], 1.2), 0, 1.1), 900), 0.1, -20, { wet: 0.5, pan: 0.15 }).add(speed(V('Mallet/TomL_HitM_v3_rr2_Mid'), v === 2 ? 0.8 : 1.1), 0.1, v === 2 ? -4 : -10, { wet: 0.14 });
  if (v === 2) m.add(sub(120, 46, 0.45, 0.05, 0.4), 0.11, -7, { wet: 0 });
  return { c: m.out(), lufs: -17.5 };
});

// ── spell books ──
/** a beam: the circle lights, then light held for half a second */
const beam = (rich: boolean) => (v: number): Fx => {
  const m = new Mix(2, HALL), root = [62, 65, 60][v], hold = rich ? 0.68 : 0.52;
  m.add(whoosh(0.16, 700, 5200, 0.9), 0, -9, { wet: 0.2 }).add(note('chime', root + 12, 0.9), 0, -8, { wet: 0.45 }).add(note('chime', root + 19, 0.9), 0.03, -10, { pan: 0.25, wet: 0.45 });
  for (const [n, p, l] of [[root, -0.35, -7], [root + 7, 0.35, -9], [root + 12, 0, -11]] as const) {
    m.add(shape(slice(note('bowed', n), 0.35, 0.35 + hold + 0.3, 0.01, 0.05), [[0, 0.2], [0.04, 1], [hold, 0.8], [hold + 0.3, 0]]), 0.1, l, { pan: p, wet: 0.4 });
    m.add(shape(slice(note('violinsTrem', n + 12), 0.1, 0.1 + hold + 0.2, 0.01, 0.05), [[0, 0], [0.05, 1], [hold, 0.7], [hold + 0.2, 0]]), 0.1, l - 8, { pan: -p, wet: 0.35 });
  }
  m.add(shape(filter(whoosh(hold + 0.3, 5200, 2400, 0.12, 0.6), 'hp', 1500), [[0, 1], [hold + 0.3, 0.3]]), 0.09, -13, { wet: 0.25 }).add(speed(bd('f'), rich ? 1.15 : 1.4), 0.14, rich ? -4 : -7, { wet: 0.18 }).add(sub(rich ? 110 : 130, rich ? 38 : 50, 0.6, 0.07, 0.5), 0.14, rich ? -6 : -10, { wet: 0 });
  if (rich) run(m, 'glock', [root + 24, root + 31, root + 36, root + 31, root + 36, root + 43], 0.2, 0.065, -17, { t60: 0.6, w: 0.7 });
  return { c: m.out(), lufs: rich ? -16 : -17 };
};
three('primer', beam(false)); three('codex', beam(true));
/** the ground torn open, the clods (boulders) flying in closer and closer together, the strain, and the burst */
const tomb = (stone: boolean) => (v: number): Fx => {
  const land = stone ? 1.25 : 1.2, m = new Mix(3.3, HALL), n = stone ? 9 : 12, falls = ['01', '02', '03', '05', '06', '09'];
  m.add(shape(low(G('earthquake-and-open-sesame', 'shake', v * 0.5, v * 0.5 + 1.6), stone ? 1100 : 800), [[0, 0.3], [0.15, 0.8], [land - 0.08, 1], [land, 0]]), 0, -8, { wet: 0.15 }).add(B('bfh1_rock_breaking_02'), 0, -8, { pan: -0.3, wet: 0.2 }).add(speed(bd('mf1'), 1.1), 0, -7, { wet: 0.15 });
  for (let i = 0; i < n; i++) {
    const t = 0.2 + (1 - (1 - i / n) ** 1.6) * (land - 0.36), c = stone ? R(`stones_0${1 + i % 4}`) : B(`bfh1_rock_falling_${falls[(i + v) % 6]}`);
    m.add(speed(stone ? c : low(c, 2600), 0.75 + rnd() * 0.3), t, -13 + i * 0.5, { pan: rnd() * 1.4 - 0.7, wet: 0.2 }).add(speed(V('Mallet/TomL_HitM_v2_rr1_Mid'), 0.7 + rnd() * 0.15 + i * 0.015), t, -14 + i * 0.4, { pan: rnd() - 0.5 });
  }
  m.add(shape(slice(V('Bass_Drum_2/bassdrum_cresc_short'), 0.6, 1.8), [[0, 0], [0.5, 1], [0.55, 0]]), land - 0.56, -8).add(back(slice(cym('hit_mp1'), 0, 0.45)), land - 0.46, -17);
  m.add(taiko(1.6, 0.85), land, -1, { wet: 0.22 }).add(drive(speed(BANG('cannon_01'), stone ? 0.95 : 0.8), 1.8), land, -4, { wet: 0.2 }).add(sub(105, 30, 1.1, 0.1, 1), land, -4, { wet: 0 }).add(G('cave-in', 'cave_in_-_starninjas_0', 0, 2), land + 0.05, stone ? -7 : -10, { wet: 0.2 }).add(B('bfh1_rock_breaking_01'), land, -6, { wet: 0.22 });
  if (stone) { run(m, 'tubular', [62, 69], land, 0.01, -17, { t60: 1.6 }); m.add(G('moving-boulder', 'boulder_drop_0'), land + 0.22, -9, { pan: 0.4, wet: 0.2 }); } else m.add(low(B('bfh1_falling_04'), 1500), land + 0.1, -10, { wet: 0.2 });
  return { c: m.out(), lufs: -13.5, tail: 0.8 };
};
three('earthtome', tomb(false)); three('stonetome', tomb(true));
/** bells coming down out of the sky, then the light standing there with strings and horns in it */
three('heaventome', (v) => {
  const m = new Mix(3.6, TOWER), land = 0.62, root = [62, 65, 57][v];
  [36, 31, 28, 24, 19, 16, 12].forEach((x, k) => m.add(note('chime', root + x - (x > 24 ? 12 : 0), 1), k * 0.078, -11 + k * 0.5, { pan: at(k, 7, 0.6), wet: 0.5 }).add(note('glock', root + x, 0.7), k * 0.078, -19, { pan: -at(k, 7, 0.6), wet: 0.5 }));
  m.add(whoosh(0.56, 7000, 1400, 0.94), 0.06, -14, { wet: 0.3 }).add(back(slice(cym('hit_mp1'), 0, 0.55)), land - 0.56, -13, { wet: 0.2 });
  m.add(taiko(1.4, 0.9), land, -2, { wet: 0.3 }).add(note('tubular', root, 2.4), land, -10, { wet: 0.45 }).add(note('tubular', root + 7, 2.4), land + 0.01, -13, { pan: 0.3, wet: 0.45 }).add(decay(cym('hit_mp1'), 0.2, 1.8), land, -15, { wet: 0.4 });
  const held: Array<[Parameters<typeof note>[0], number, number, number]> = [['hornSoft', root - 12, -10, -0.2], ['hornSoft', root - 5, -11, 0.2], ['violins', root + 16, -15, -0.45], ['violins', root + 19, -16, 0.45], ['cellos', root - 12, -12, 0.1]];
  for (const [ins, n, l, p] of held) m.add(shape(slice(note(ins, n), 0, 1.9, 0.005, 0.02), [[0, 0.2], [0.06, 1], [1, 0.6], [1.9, 0]]), land, l, { pan: p, wet: 0.4 });
  run(m, 'chime', [root + 12, root + 16, root + 19, root + 24], land + 0.02, 0.05, -10, { t60: 1.9, wet: 0.5 });
  return { c: m.out(), lufs: -14.5, tail: 0.9 };
});
export type { Clip };
