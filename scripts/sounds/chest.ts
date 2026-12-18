// 0.9.9.9.9.9 (round 15): the sounds of the chest (Convene): "satisfying, the user should want to hear it more, especially the convene cutscene".
// Everything is in B major, in one hall (the wizard's tower). The order is always the same and each step has its own sound: the key, the
// lock, the turn, the light growing inside (a rise that ends exactly when the lid goes), the light turning purple or gold, and the opening,
// which is a different piece for each colour: blue warm and short, purple wide and glowing, gold the whole orchestra.
import { decay, shape, slice, speed, sub, Mix, type Clip } from './dsp';
import { BANG, FX, M, R, S1, S2, TOWER, V, at, bd, cym, high, note, run, swell, taiko, whoosh } from './fx';

type Ins = Parameters<typeof note>[0];
const chimesUp = (p: string, from: number, to: number, hold: number, t60: number) => decay(high(V(`Legacy/${p}`, from, to), 1800), hold, t60);
/** instruments holding a chord: struck, then settling: [time, level 0–1] */
const chord = (m: Mix, ns: ReadonlyArray<readonly [Ins, number, number, number]>, sec: number, pts: Array<readonly [number, number]>, wet: number, t = 0) => { for (const [ins, n, l, p] of ns) m.add(shape(slice(note(ins, n), 0, sec, 0.004, 0.02), pts), t, l, { pan: p, wet }); };

/** the key appears, hanging in the air */
FX['chest-key'] = () => {
  const m = new Mix(2.6, TOWER); m.add(whoosh(1.1, 500, 3200, 0.72), 0, -15, { wet: 0.4 });
  [78, 83, 87, 90].forEach((n, k) => m.add(note('chime', n, 1.5), 0.12 + k * 0.1, -7 + k * 0.7, { pan: at(k, 4, 0.5), wet: 0.5 }));
  m.add(swell(note('glass', 83), 1.7, 0.5), 0.1, -12, { wet: 0.5 }).add(high(M('keys_02'), 1200), 0.3, -18, { pan: 0.2, wet: 0.35 }).add(chimesUp('windchimes_fastAsc1', 0.2, 2, 0.5, 1.2), 0.1, -23, { wet: 0.5 });
  return { c: m.out(), lufs: -21 };
};
/** ten keys, flying together: each a step higher, until they are one (at 1.26 s) */
FX['chest-keys'] = () => {
  const m = new Mix(2.4, TOWER); m.add(whoosh(1.3, 400, 3800, 0.9), 0, -14, { wet: 0.4 });
  [66, 68, 71, 73, 75, 78, 80, 83, 85, 87].forEach((n, k) => {
    const t = 0.06 + 1.12 * (k / 10) ** 0.82, side = (k % 2 ? 1 : -1) * (0.55 - k * 0.05);
    m.add(note('koto', n, 0.7), t, -9 + k * 0.4, { pan: side, wet: 0.35 }).add(note('chime', n + 12, 0.8), t, -11 + k * 0.4, { pan: side, wet: 0.5 }).add(high(M(`keys_0${1 + k % 7}`), 1500), t, -21, { pan: side, wet: 0.3 });
  });
  return { c: m.out(), lufs: -20 };
};
FX['chest-merge'] = () => {
  const m = new Mix(2.6, TOWER); run(m, 'chime', [83, 90, 95], 0, 0.008, -4, { t60: 1.9, wet: 0.5 });
  m.add(note('tubularSoft', 83, 1.8), 0, -13, { wet: 0.5 }).add(speed(bd('mp1'), 1.2), 0, -7, { wet: 0.3 }).add(high(M('metal_hit_03'), 1500), 0, -17, { wet: 0.4 }).add(decay(high(V('Stroke/BellTree_Stroke_4_Mid'), 2500), 0.15, 1.2), 0.02, -22, { wet: 0.5 });
  return { c: m.out(), lufs: -19 };
};
/** the key goes into the lock: small, close, metal on metal */
FX['chest-lock'] = () => { const m = new Mix(1, { t60: 1.1, dark: 4000 }); m.add(S1('key_open_01'), 0, -3, { wet: 0.16 }).add(R('lock_03'), 0.06, -6, { wet: 0.16 }).add(high(M('keys_05'), 900), 0, -15, { wet: 0.15 }); return { c: m.out(), lufs: -23 }; };
/** it turns: three teeth, then the bolt, heavy, and the whole chest answering */
FX['chest-turn'] = () => {
  const m = new Mix(2.2, TOWER), bolt = 0.155;
  [0, 0.055, 0.105].forEach((t, k) => m.add(speed(R('lock_01'), 1.25 - k * 0.12), t, -9 + k, { wet: 0.16 }).add(speed(M('metal_hit_05'), 0.8 - k * 0.07), t, -16, { wet: 0.2 }));
  m.add(speed(M('metal_close_01'), 0.62), bolt, -3, { wet: 0.28 }).add(speed(M('wood_slam_02'), 0.7), bolt, -5, { wet: 0.25 }).add(taiko(1.4, 0.9), bolt, -3, { wet: 0.3 }).add(sub(100, 38, 0.8, 0.08, 0.7), bolt, -6, { wet: 0 }).add(note('tubularSoft', 59, 1.6), bolt, -16, { wet: 0.5 });
  return { c: m.out(), lufs: -15.5 };
};
/** the light growing inside: six seconds that end exactly when the lid goes (the game starts it as late as it needs: client/samples.ts) */
export const RISE = 6;
FX['chest-rise'] = () => {
  const m = new Mix(RISE, { t60: 1.4, dark: 5000 });
  const grow = (c: Clip, from: number, pow = 2.2) => { const d = RISE - from; return shape(c, Array.from({ length: 30 }, (_, i) => [i / 29 * d, (i / 29) ** pow] as const)); };
  const held = (ins: Ins, n: number, sec: number) => { const one = slice(note(ins, n), 0.25, 1.35, 0.12, 0.12), mm = new Mix(sec, { t60: 0.6 }); for (let t = 0; t < sec; t += 0.96) mm.add(one, t, 0, { wet: 0 }); return mm.out(); };
  for (const [n, p, f] of [[47, -0.3, 0], [54, 0.3, 0], [59, -0.15, 1], [66, 0.2, 2.5], [71, -0.3, 3.4], [75, 0.35, 4.2]] as const) m.add(grow(held(n < 60 ? 'cellosTrem' : 'violinsTrem', n, RISE - f), f, 1.8), f, n < 60 ? -10 : -15, { pan: p, wet: 0.3 });
  m.add(grow(slice(V('Suspended_Cymbal_1/susCymb1_cresc_4s'), 0, 4.1), RISE - 4, 1.2), RISE - 4.02, -14, { wet: 0.2 });
  for (const [from, l] of [[1.5, -9], [RISE - 2.5, -7]] as const) m.add(grow(slice(V('Bass_Drum_2/bassdrum_roll_ff'), 0, RISE - from), from, 1.6), from, l, { wet: 0.12 });
  m.add(whoosh(4.5, 220, 5200, 0.985, 0.9), RISE - 4.5, -11, { wet: 0.2 });
  [71, 73, 75, 78, 80, 83, 85, 87, 90, 92, 95].forEach((n, k) => m.add(note('chime', n, 0.6), RISE - 1.7 + 1.62 * (k / 11) ** 0.8, -22 + k, { pan: k % 2 ? 0.5 : -0.5, wet: 0.5 }));
  return { c: shape(slice(m.out(), 0, RISE, 0.002, 0.004), [[0, 0], [0.3, 1], [RISE - 0.035, 1], [RISE, 0]]), lufs: -17.5, tail: 0.02 };
};
/** the light turns: purple, or (after a breath) gold */
FX['chest-flip-purple'] = () => {
  const m = new Mix(2.4, TOWER); run(m, 'chime', [68, 75, 80, 83], 0, 0.028, -5, { t60: 1.8, wet: 0.45 });
  m.add(note('tubular', 68, 1.8), 0, -11, { wet: 0.45 }).add(taiko(1, 1.05), 0, -5, { wet: 0.3 }).add(whoosh(0.5, 3500, 900, 0.1), 0, -14, { wet: 0.3 }).add(decay(high(V('Stroke/BellTree_Stroke_1_Mid'), 2500), 0.1, 0.9), 0.02, -22, { wet: 0.5 });
  return { c: m.out(), lufs: -17 };
};
FX['chest-flip-gold'] = () => {
  const m = new Mix(2.8, TOWER); run(m, 'chime', [71, 78, 83, 87, 90, 95], 0, 0.028, -4, { t60: 2, wet: 0.45 });
  m.add(note('tubular', 71, 2.2), 0, -8, { wet: 0.45 }).add(note('tubular', 78, 2.2), 0.01, -10, { pan: 0.25, wet: 0.45 }).add(taiko(1.6, 0.95), 0, -3, { wet: 0.3 }).add(decay(cym('hit_f1'), 0.1, 1.4), 0, -14, { wet: 0.35 });
  run(m, 'glock', [95, 99, 102, 107], 0.06, 0.05, -17, { t60: 1 });
  return { c: m.out(), lufs: -15.5 };
};
/** ten chests: a strike breaks out of the closed lid. Each colour its own chord, higher and fuller than the one before */
const STRIKE = { blue: [66, 73, 78], purple: [64, 71, 75, 80], gold: [59, 66, 71, 75, 78, 83] } as const;
(['blue', 'purple', 'gold'] as const).forEach((ray, r) => {
  FX[`chest-strike-${ray}`] = () => {
    const m = new Mix(2.2 + r * 0.8, TOWER), ns = STRIKE[ray];
    m.add(taiko(1 + r * 0.6, 1.08 - r * 0.1), 0, -2 + r, { wet: 0.28 }).add(high(BANG('bang_03'), 500), 0, -8 + r, { wet: 0.3 }).add(shape(S2('thunder_01'), [[0, 1], [0.8 + r * 0.4, 0.5], [1.6 + r * 0.6, 0]]), 0.01, -11 + r * 2, { wet: 0.1 }).add(sub(110 - r * 8, 36 - r * 3, 0.8 + r * 0.3, 0.08, 0.8 + r * 0.2), 0, -5 + r, { wet: 0 });
    ns.forEach((n, k) => m.add(note('chime', n + 12, 1.4 + r * 0.4), 0.015 + k * 0.022, -8, { pan: at(k, ns.length, 0.55), wet: 0.45 })); m.add(note('tubular', ns[0], 1.6 + r * 0.5), 0, -13 + r, { wet: 0.45 }).add(note('harpF', ns[0] - 12, 1.5), 0, -8, { wet: 0.3 });
    if (r === 1) m.add(decay(cym('hit_mp1'), 0.1, 1.2), 0, -15, { wet: 0.35 }).add(decay(high(V('Stroke/BellTree_Stroke_1_Mid'), 2500), 0.1, 1), 0.06, -22, { wet: 0.5 });
    if (r === 2) { chord(m, [['horn', 59, -8, -0.3], ['horn', 66, -9, 0.25], ['trombone', 47, -9, 0.1], ['trumpet', 71, -16, 0.3], ['trumpet', 75, -17, -0.2]], 1.7, [[0, 0.3], [0.04, 1], [0.6, 0.5], [1.7, 0]], 0.35); m.add(decay(V('Gong_1/gong_f'), 0.3, 2.4), 0, -12, { wet: 0.25 }).add(decay(cym('hit_fff1'), 0.1, 1.8), 0, -13, { wet: 0.35 }); run(m, 'glock', [95, 99, 102, 107], 0.1, 0.05, -16, { t60: 1.1 }); }
    return { c: m.out(), lufs: -15 + r * 1.4, tail: 0.7 };
  };
});
/** the lid opens: warm and short */
FX['chest-open-blue'] = () => {
  const m = new Mix(3.4, TOWER); m.add(speed(M('wood_squeak_01'), 0.6), 0, -19, { wet: 0.3 }).add(whoosh(0.7, 400, 4200, 0.3), 0, -8, { wet: 0.35 }).add(taiko(1.2, 0.98), 0, -4, { wet: 0.3 });
  run(m, 'harpF', [47, 54, 59, 66, 71, 75, 78], 0.02, 0.03, -8, { t60: 2, wet: 0.35 }); run(m, 'chime', [71, 78, 83, 87], 0.06, 0.07, -6, { t60: 2.1, wet: 0.45 });
  for (const [n, p] of [[59, -0.3], [66, 0.3]] as const) m.add(swell(note('hornSoft', n), 2.2, 0.15), 0.02, -13, { pan: p, wet: 0.4 });
  m.add(decay(high(V('Stroke/BellTree_Stroke_4_Mid'), 2500), 0.2, 1.5), 0.25, -23, { wet: 0.5 });
  return { c: m.out(), lufs: -15.5, tail: 0.9 };
};
/** a weapon: a wide, glowing chord */
FX['chest-open-purple'] = () => {
  const m = new Mix(4.4, TOWER); m.add(whoosh(0.8, 350, 4600, 0.28), 0, -7, { wet: 0.35 }).add(taiko(1.6, 0.92), 0, -3, { wet: 0.3 }).add(sub(95, 33, 1.1, 0.1, 1), 0, -5, { wet: 0 }).add(decay(cym('hit_f1'), 0.2, 2), 0, -13, { wet: 0.35 });
  run(m, 'harpF', [40, 47, 52, 59, 64, 68, 71, 75, 78], 0.02, 0.028, -8, { t60: 2.4, wet: 0.35 }); run(m, 'chime', [68, 71, 75, 80, 83, 87], 0.06, 0.075, -5, { t60: 2.5, wet: 0.45 });
  chord(m, [['horn', 52, -9, -0.25], ['horn', 59, -10, 0.25], ['hornSoft', 68, -13, 0], ['violins', 80, -15, -0.45], ['violins', 83, -16, 0.45], ['cellos', 40, -10, 0.1]], 3, [[0, 0.2], [0.08, 1], [1.2, 0.65], [3, 0]], 0.4, 0.01);
  m.add(note('tubular', 64, 2.4), 0, -11, { wet: 0.5 }); run(m, 'glock', [95, 99, 104, 107], 0.5, 0.1, -19, { t60: 1.2 }); m.add(chimesUp('windchimes_fastAsc1', 0, 2.4, 0.8, 1.8), 0.3, -21, { wet: 0.5 });
  return { c: m.out(), lufs: -14, tail: 1.2 };
};
/** one of the three rarest: the whole orchestra, the gong, the bells of the tower, and light falling for six seconds */
FX['chest-open-gold'] = () => {
  const m = new Mix(6, TOWER), up = [59, 61, 63, 66, 68, 71, 73, 75, 78, 80, 83, 85, 87, 90, 92, 95];
  m.add(whoosh(0.9, 300, 5200, 0.25), 0, -7, { wet: 0.35 }).add(taiko(2, 0.86), 0, 0, { wet: 0.3 }).add(sub(92, 29, 1.6, 0.12, 1.4), 0, -3, { wet: 0 }).add(decay(V('Gong_1/gong_f'), 0.6, 4), 0, -10, { wet: 0.25 }).add(decay(cym('hit_fff1'), 0.4, 3), 0, -12, { wet: 0.35 }).add(V('Hit/Timpani2_Hit_v4_rr1_Sum'), 0, -9, { wet: 0.3 });
  up.forEach((n, k) => m.add(note('harpF', n, 1), 0.03 + k * 0.033, -12 + k * 0.25, { pan: at(k, up.length, 0.6), wet: 0.35 }));
  chord(m, [['horn', 59, -5, -0.3], ['horn', 66, -6, 0.2], ['horn', 63, -7, -0.05], ['trombone', 47, -7, 0.35], ['trombone', 54, -9, 0.3], ['trumpet', 71, -12, 0.3], ['trumpet', 75, -13, 0.15], ['trumpet', 78, -13, 0.4], ['violins', 83, -11, -0.5], ['violins', 87, -12, -0.35], ['violins', 90, -13, 0.4], ['cellos', 47, -8, 0.15], ['cellos', 54, -10, -0.1]], 4.2, [[0, 0.3], [0.07, 1], [1, 0.72], [2.6, 0.5], [4.2, 0]], 0.36);
  m.add(note('tubular', 71, 3.4), 0, -8, { wet: 0.5 }).add(note('tubular', 78, 3.4), 0.28, -10, { pan: 0.3, wet: 0.5 }).add(note('tubular', 71, 3), 0.9, -12, { pan: -0.3, wet: 0.5 });
  run(m, 'chime', [83, 87, 90, 95, 99], 0.5, 0.085, -8, { t60: 2.8, wet: 0.5 }); run(m, 'glock', [95, 99, 102, 107, 102, 107], 0.95, 0.11, -18, { t60: 1.4, w: 0.7 });
  m.add(shape(V('Triangles/Triangle1_Roll_rr1_Mid', 0, 3), [[0, 0], [0.5, 1], [3, 0]]), 0.4, -25, { wet: 0.5 }).add(chimesUp('windchimes_slowAsc1', 0, 3.5, 1.6, 2), 0.7, -21, { wet: 0.5 });
  return { c: m.out(), lufs: -12.2, tail: 1.6 };
};
