// 0.9.9.9.9.9 (round 15): the recipes of the game's sounds, each one layers of real recordings (all CC0: the VCSL and VSCO 2 orchestras
// of Versilian Studios, and packs from OpenGameArt - CREDITS.md has the list), tuned and laid out on the desk in dsp.ts.
//   The menus' sounds and Convene are in B major, the key of the menu's music; the battle's in D minor, the key of the battle's.
//   A right answer climbs: each one of a combo starts higher and is fuller than the one before.
import { readdirSync } from 'node:fs';
import { air, back, clip, decay, drive, fade, filter, gain, load, mono, peak, pitchNear, reseed, rnd, shape, slice, speed, sub, width, Mix, type Clip, type Hall } from './dsp';

export const ASSETS = process.env.KW_SOUND_ASSETS ?? 'D:/DESKTOP/Kanji wizards resources/_claude-work/sounds';
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

// ── the instruments: the recording nearest to the note, tuned to it ──
const KIT = {
  chime: ['vcsl/Hand_Chimes', /_([A-G]#?)(\d)_/, 12], glock: ['vcsl/Glockenspiel', /medium_([A-G]#?)(\d)_/, 12], vibe: ['vcsl/Soft_Mallets', /_([A-G]#?)(\d)_v2/, 12], vibeSoft: ['vcsl/Soft_Mallets', /_([A-G]#?)(\d)_v1/, 12],
  harp: ['vcsl/Concert_Harp', /_([A-G]#?)(\d)_mf/, 0], harpF: ['vcsl/Concert_Harp', /_([A-G]#?)(\d)_f/, 0], koto: ['vcsl/Normal', /^([A-G]#?)(\d)_f_/, 12], kotoSoft: ['vcsl/Normal', /^([A-G]#?)(\d)_mf_/i, 12], marimba: ['vcsl/Marimba', /_([A-G]#?)(\d)_med/, 12],
  tubular: ['vcsl/Tubular_Bells_1', /chimes_([A-G]#?)(\d)_f+_/, 12], tubularSoft: ['vcsl/Tubular_Bells_1', /chimes_([A-G]#?)(\d)_p+_/, 12], bowed: ['vcsl/Bowed', /bowed_([A-G]#?)(\d)_/, 12], glass: ['vcsl/Slow', /_([A-G]#?)(\d)_Slow/, 12],
  horn: ['vsco/F_Horn_sus', /_([A-G]#?)(\d)_v3/, 12], hornSoft: ['vsco/F_Horn_sus', /_([A-G]#?)(\d)_v2/, 12], trumpet: ['vsco/Trumpet_sus', /_([A-G]#?)(\d)_v3/, 12], trombone: ['vsco/Tenor_Trombone_sus', /_([A-G]#?)(\d)_v3/, 12],
  violins: ['vsco/Violin_Section_susVib', /_([A-G]#?)(\d)_v2/, 12], violinsTrem: ['vsco/Violin_Section_Trem', /_([A-G]#?)(\d)_v2/, 12], cellos: ['vsco/Cello_Section_susvib', /_([A-G]#?)(\d)_v3/, 12], cellosTrem: ['vsco/Cello_Section_trem', /_([A-G]#?)(\d)_v2/, 12], pizz: ['vsco/Cello_Section_pizzT', /_([A-G]#?)(\d)_v2/, 12], flute: ['vsco/Flute_susvib', /_([A-G]#?)(\d)_v1/, 12],
} as const;
type Ins = keyof typeof KIT;
const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const banks = new Map<Ins, Array<{ f: string; n: number }>>();
/** one note of an instrument; t60: how soon it has died away (its own time if not said), hold: after how long that starts */
export function note(ins: Ins, n: number, t60 = 0, hold = 0.02): Clip {
  const [dir, re, up] = KIT[ins]; let b = banks.get(ins);
  if (!b) { b = readdirSync(`${ASSETS}/${dir}`).flatMap((f) => { const m = re.exec(f); return m ? [{ f: `${ASSETS}/${dir}/${f}`, n: NOTE[m[1].toUpperCase()] + 12 * (+m[2] + 1) + up }]: []; }); banks.set(ins, b); }
  const s = b.reduce((x, y) => (Math.abs(y.n - n) < Math.abs(x.n - n) ? y: x)), c = load(s.f);
  const real = ins.startsWith('tubular') ? hz(s.n): pitchNear(c, hz(s.n)), off = Math.abs(1200 * Math.log2(real / hz(s.n))) < 60 ? real: hz(s.n);
  const out = speed(c, hz(n) / off); return t60 ? decay(slice(out, 0, Math.min(out.l.length / 44100, hold + t60 * 1.1)), hold, t60): out;
}
export const V = (p: string, from?: number, to?: number) => load(`${ASSETS}/vcsl/${p}.wav`, from, to);
export const bd = (v: 'pp1' | 'mp1' | 'mf1' | 'f' | 'ff') => V(`Bass_Drum_2/bassdrum_hit_${v}`);
/** a recording from one of the OpenGameArt packs, by its name, whatever folder or format it came in */
const shelf = new Map<string, Map<string, string>>();
export const G = (pack: string, name: string, from?: number, to?: number) => {
  let m = shelf.get(pack);
  if (!m) { m = new Map(); for (const e of readdirSync(`${ASSETS}/oga/${pack}`, { recursive: true, withFileTypes: true })) if (e.isFile() && /\.(wav|ogg|flac|mp3)$/i.test(e.name) && !e.parentPath.includes('MACOSX')) m.set(e.name.replace(/\.\w+$/, ''), `${e.parentPath}/${e.name}`); shelf.set(pack, m); }
  const f = m.get(name); if (!f) throw new Error(`${pack}: no ${name}`); return load(f, from, to);
};
export const R = (n: string) => G('80-cc0-rpg-sfx', n), M = (n: string) => G('100-cc0-metal-and-wood-sfx', n), B = (n: string) => G('75-cc0-breaking-falling-hit-sfx', n), S2 = (n: string) => G('100-cc0-sfx-2', `sfx100v2_${n}`), S1 = (n: string) => G('100-cc0-sfx', n), W = (n: string) => G('40-cc0-water-splash-slime-sfx', n), BANG = (n: string) => G('25-cc0-bang-firework-sfx', n);
export const SW = (n: number) => G('20-sword-sound-effects-attacks-and-clashes', `sword.${n}`), CL = (n: number) => G('20-sword-sound-effects-attacks-and-clashes', `sword_clash.${n}`), SWISH = (n: string) => G('swish-bamboo-stick-weapon-swhoshes', `swosh-${n}`);
/** left to right across a chord */
export const at = (k: number, n: number, w = 0.55) => (n > 1 ? (k / (n - 1) * 2 - 1) * w: 0);
/** notes one after another */
export function run(m: Mix, ins: Ins, notes: number[], from: number, step: number, level: number, o: { t60?: number; wet?: number; grow?: number; w?: number } = {}) { notes.forEach((n, k) => m.add(note(ins, n, o.t60 ?? 1.4), from + k * step, level + (o.grow ?? 0) * k, { pan: at(k, notes.length, o.w), wet: o.wet ?? 0.35 })); }
/** a rush of air: a swell of noise sweeping through its colours */
export function whoosh(sec: number, f0: number, f1: number, peakAt = 0.6, q = 0.8): Clip { const c = filter(filter(air(sec), 'bp', (t) => f0 * (f1 / f0) ** (t / sec), q), 'hp', 120), p = peak(c); return shape(gain(c, 1 / p), Array.from({ length: 24 }, (_, i) => { const x = i / 23; return [x * sec, x < peakAt ? (x / peakAt) ** 2.2: ((1 - x) / (1 - peakAt)) ** 1.6] as const; })); }
/** a held note that swells in and goes: strings, horns */
export const swell = (c: Clip, sec: number, up: number) => shape(slice(c, 0, sec, 0.01, 0.02), [[0, 0], [up, 1], [sec * 0.8, 0.75], [sec, 0]]);
export const norm = (c: Clip) => gain(c, 1 / (peak(c) || 1));
export const low = (c: Clip, f: number) => norm(filter(filter(c, 'lp', f), 'lp', f));
export const high = (c: Clip, f: number) => norm(filter(filter(c, 'hp', f), 'hp', f));
/** a great drum (太鼓): the skin, the body under it, the stick */
export function taiko(k = 1, pitch = 1): Clip { const m = new Mix(2.2, { t60: 0.9, dark: 2500 }); m.add(speed(bd('ff'), 1.28 * pitch), 0, 0, { wet: 0.16 }).add(speed(V('Mallet/TomL_HitM_v4_rr2_Mid'), 0.72 * pitch), 0, -5, { wet: 0.12 }).add(sub(150 * pitch, 47 * pitch, 0.9, 0.06, 0.8), 0, -5 + 2 * k, { wet: 0 }).add(high(V('Frame_Drum/HDrumL_Hit_v3_rr1_Sum'), 900), 0, -15, { wet: 0.15 }); return fade(norm(drive(m.out(), 1.25)), 0, 0.9); }
export const cym = (v: string) => V(`Suspended_Cymbal_1/susCymb1_${v}`);

export const ROOM: Hall = { t60: 1.15, dark: 5600 }, HALL: Hall = { t60: 2.1, dark: 5200, pre: 0.022 }, TOWER: Hall = { t60: 2.9, dark: 4300, pre: 0.028, low: 150 };
export interface Fx { c: Clip; lufs: number; tail?: number }
type Make = () => Fx;
export const FX: Record<string, Make> = {};

// ── answers (B major pentatonic, climbing) ──
const LADDER = [[78, 83], [80, 85], [83, 87], [85, 90], [83, 87, 90, 95]];
LADDER.forEach((ns, i) => {
  FX[`correct-${i + 1}`] = () => {
    const m = new Mix(1.5 + i * 0.22, ROOM), step = ns.length > 2 ? 0.058: 0.078, end = (ns.length - 1) * step;
    m.add(V('Woodblock/wood_click_pp_rr2'), 0, -19, { wet: 0.1 });
    ns.forEach((n, k) => { const last = k === ns.length - 1, p = at(k, ns.length, 0.28); m.add(note('koto', n - 12, 0.75), k * step, -8, { pan: p, wet: 0.22 }).add(note('chime', n, last ? 1.25: 0.6), k * step, last ? -2.5: -5, { pan: p, wet: 0.34 }).add(note('glock', n + 12, 0.5), k * step, -17 - (last ? 0: 3), { pan: -p, wet: 0.4 }); });
    m.add(note('harp', ns[0] - 24 + (i === 4 ? 0: 0), 0.9), 0, -9 + i * 0.8, { wet: 0.2 });
    if (i >= 2) m.add(note('chime', ns[ns.length - 1] - 5, 1.1), end + 0.004, -10, { pan: -0.3, wet: 0.4 });
    if (i >= 3) m.add(decay(high(V('Stroke/BellTree_Stroke_3_Mid'), 2500), 0.1, 0.9), end, -27, { pan: 0.2, wet: 0.5 }).add(sub(120, 59, 0.5, 0.05, 0.45), 0, -13, { wet: 0 });
    if (i === 4) { run(m, 'harp', [47, 54, 59, 63], 0, 0.016, -11, { t60: 1.3, wet: 0.3 }); m.add(note('chime', 99, 0.9), end + 0.07, -13, { pan: 0.35, wet: 0.5 }).add(note('chime', 102, 0.8), end + 0.14, -16, { pan: -0.35, wet: 0.5 }); }
    return { c: m.out(), lufs: -19.5 + i * 0.7 };
  };
});
/** not a buzzer: two low wooden notes, a step out of the key, over before you mind */
FX.wrong = () => { const m = new Mix(0.95, { t60: 0.5, dark: 2600 }); m.add(note('marimba', 57, 0.34), 0, -1, { wet: 0.14 }).add(note('marimba', 52, 0.5), 0.115, 0, { wet: 0.16 }).add(note('pizz', 45, 0.4), 0.115, -9, { wet: 0.1 }).add(low(V('Frame_Drum/HDrumL_HitMuted_v2_rr1_Sum'), 900), 0.112, -11, { wet: 0.08 }).add(V('Woodblock/wood_click_mp'), 0, -24); return { c: filter(m.out(), 'lp', 4200), lufs: -20 }; };
FX.tick = () => { const m = new Mix(0.5, { t60: 0.35 }); m.add(V('Woodblock/wood_click_mp'), 0, -5, { wet: 0.12 }).add(note('chime', 78, 0.3), 0, -9, { wet: 0.15 }); return { c: m.out(), lufs: -21.5 }; };
FX.go = () => { const m = new Mix(2.4, HALL); run(m, 'chime', [71, 78, 83, 87], 0, 0.022, -4, { t60: 1.9, wet: 0.35 }); run(m, 'glock', [95, 99], 0.05, 0.05, -18, { t60: 0.9 }); m.add(note('harpF', 47, 1.8), 0, -6).add(note('harpF', 54, 1.8), 0.012, -8).add(speed(bd('mf1'), 1.2), 0, -9, { wet: 0.2 }).add(decay(cym('hit_pp1'), 0.05, 1.2), 0, -20, { wet: 0.4 }); return { c: m.out(), lufs: -17 }; };
FX.yourturn = () => { const m = new Mix(1.7, ROOM); [78, 83].forEach((n, k) => m.add(note('chime', n, 1.2), k * 0.13, -2, { pan: at(k, 2, 0.25), wet: 0.35 }).add(note('koto', n - 12, 0.8), k * 0.13, -9, { wet: 0.25 })); return { c: m.out(), lufs: -20 }; };
FX.message = () => { const m = new Mix(1.3, ROOM); m.add(note('chime', 83, 0.55), 0, -4, { pan: -0.15, wet: 0.3 }).add(note('chime', 90, 0.9), 0.1, -3, { pan: 0.15, wet: 0.35 }).add(note('vibeSoft', 71, 0.5), 0, -12); return { c: m.out(), lufs: -25 }; };

// ── getting things ──
const SPARKLE = [83, 87, 90, 95, 99, 102];
FX.heal = () => { const m = new Mix(2.4, HALL); run(m, 'harp', [71, 75, 78, 83, 87, 90], 0, 0.055, -5, { t60: 1.5, wet: 0.35 }); run(m, 'chime', [71, 78, 83], 0.3, 0.02, -8, { t60: 1.7, wet: 0.4 }); m.add(swell(note('glass', 83), 1.7, 0.4), 0.05, -17, { wet: 0.5 }); return { c: m.out(), lufs: -19 }; };
FX.mana = () => { const m = new Mix(1.6, ROOM); [90, 95, 92, 97, 99, 102].forEach((n, k) => m.add(note('glock', n, 0.5), k * 0.048, -10 + k * 0.6, { pan: k % 2 ? 0.4: -0.4, wet: 0.45 })); m.add(note('chime', 78, 0.9), 0, -6).add(filter(W('bubble_01'), 'hp', 500), 0.02, -17, { pan: -0.2 }).add(filter(W('bubble_03'), 'hp', 700), 0.16, -19, { pan: 0.25 }); return { c: m.out(), lufs: -21 }; };
/** something given to you: a hand across the harp, and the chord it lands on */
FX.gift = () => {
  const m = new Mix(3.2, HALL), up = [59, 61, 63, 66, 68, 71, 73, 75, 78, 80, 83, 85, 87, 90], T = 0.5;
  up.forEach((n, k) => m.add(note('harpF', n, 0.9), T * (k / up.length) ** 0.85, -13 + k * 0.45, { pan: at(k, up.length, 0.5), wet: 0.3 }));
  run(m, 'chime', [71, 78, 83, 87], T, 0.012, -5, { t60: 2.1, wet: 0.4 }); run(m, 'glock', [95, 102], T + 0.02, 0.06, -15, { t60: 1.1 }); m.add(note('harpF', 47, 2), T, -5).add(note('harpF', 35 + 12, 2), T, -8).add(speed(bd('mf1'), 1.15), T, -8, { wet: 0.2 }).add(decay(V('Sleigh_Bells/Sleighbells_Hit_rr1_Mid'), 0.05, 0.5), T, -19, { wet: 0.4 }).add(decay(high(V('Legacy/windchimes_fastAsc1', 0, 1.6), 1500), 0.4, 1.4), T + 0.05, -24, { wet: 0.5 });
  return { c: m.out(), lufs: -17 };
};
FX.coins = () => { const m = new Mix(1.3, { t60: 0.7 }); m.add(high(R('item_coins_04'), 700), 0, -5, { wet: 0.16 }).add(high(R('item_coins_02'), 700), 0.07, -10, { pan: 0.3, wet: 0.16 }).add(note('glock', 95, 0.5), 0.0, -12).add(note('glock', 99, 0.8), 0.085, -10, { pan: 0.15, wet: 0.35 }).add(note('chime', 87, 0.6), 0.085, -12); return { c: m.out(), lufs: -20 }; };
FX.buy = () => { const m = new Mix(2, HALL); m.add(high(R('item_coins_01'), 500), 0, -4, { wet: 0.14 }).add(high(G('rpg-sound-pack', 'coin2'), 500), 0.1, -9, { pan: -0.2, wet: 0.16 }); run(m, 'chime', [71, 78, 83], 0.2, 0.035, -6, { t60: 1.4, wet: 0.35 }); m.add(note('harpF', 47, 1.2), 0.2, -7).add(low(S1('wooden_01'), 900), 0.19, -10, { wet: 0.1 }); return { c: m.out(), lufs: -19 }; };
FX.equip = () => { const m = new Mix(1.6, ROOM); m.add(G('rpg-sound-pack', 'armor-light'), 0, -7, { wet: 0.16 }).add(high(M('metal_hit_02'), 600), 0.11, -13, { wet: 0.25 }).add(speed(bd('mf1'), 1.5), 0.11, -6, { wet: 0.14 }).add(note('chime', 78, 1), 0.12, -8, { wet: 0.4 }).add(note('chime', 83, 1), 0.135, -9, { wet: 0.4, pan: 0.2 }); return { c: m.out(), lufs: -20 }; };
FX.flip = () => { const m = new Mix(0.5, { t60: 0.3 }); m.add(filter(S1('paper_03'), 'hp', 500), 0, -2, { wet: 0.08 }); return { c: m.out(), lufs: -27 }; };
/** a prize shown: the more stars, the longer it rings */
const PRIZE: Record<number, number[]> = { 2: [71, 78], 3: [71, 78, 83], 4: [68, 75, 80, 83, 87], 5: [71, 75, 78, 83, 87, 90, 95] };
for (const r of [2, 3, 4, 5]) FX[`get-${r}`] = () => {
  const ns = PRIZE[r], m = new Mix(1.2 + r * 0.45, r > 3 ? HALL: ROOM);
  ns.forEach((n, k) => m.add(note('chime', n, 0.5 + r * 0.32), k * 0.045, -4 - (r < 4 ? 2: 0), { pan: at(k, ns.length, 0.5), wet: 0.36 }).add(note('koto', n - 12, 0.8), k * 0.045, -11, { wet: 0.25 }));
  if (r >= 3) m.add(note('harpF', r === 4 ? 44: 47, 1.6), 0, -7);
  if (r >= 4) { m.add(speed(bd(r === 5 ? 'f': 'mf1'), 1.1), 0, -6, { wet: 0.22 }).add(decay(high(V('Stroke/BellTree_Stroke_4_Mid'), 2500), 0.2, 1.6), ns.length * 0.045, -25, { wet: 0.5 }); }
  if (r === 5) { m.add(note('tubular', 71, 2.6), 0, -13, { wet: 0.5 }).add(note('tubular', 78, 2.6), 0.02, -15, { wet: 0.5, pan: 0.25 }); run(m, 'glock', [95, 99, 102, 107], 0.32, 0.07, -18, { t60: 1 }); m.add(decay(cym('hit_mp1'), 0.1, 2), 0, -17, { wet: 0.4 }); }
  return { c: m.out(), lufs: -22 + r * 1.3 };
};

// ── the end of a battle, a quiz ──
FX.win = () => {
  const m = new Mix(4.6, HALL), hit = 0.46;
  [[66, 0], [71, 0.15], [75, 0.3]].forEach(([n, t]) => m.add(fade(slice(note('horn', n - 12), 0, 0.26), 0.008, 0.09), t, -7, { pan: -0.2, wet: 0.3 }).add(fade(slice(note('trumpet', n), 0, 0.2), 0.005, 0.08), t, -15, { pan: 0.25, wet: 0.35 }).add(note('harpF', n, 0.7), t, -10));
  for (const [ins, n, l, p] of [['horn', 59, -7, -0.3], ['horn', 66, -8, 0.1], ['horn', 63, -9, -0.1], ['trombone', 47, -9, 0.3], ['trumpet', 71, -15, 0.3], ['trumpet', 78, -16, 0.15], ['violins', 83, -14, -0.4], ['violins', 87, -15, -0.2], ['cellos', 47, -10, 0.4]] as const) m.add(shape(slice(note(ins, n), 0, 2.3, 0.004, 0.02), [[0, 0.3], [0.05, 1], [0.5, 0.62], [1.2, 0.5], [2.3, 0]]), hit, l, { pan: p, wet: 0.34 });
  m.add(taiko(1), hit, -5, { wet: 0.25 }).add(V('Hit/Timpani2_Hit_v4_rr1_Sum'), hit, -10, { wet: 0.3 }).add(decay(cym('hit_f1'), 0.3, 2.6), hit, -15, { wet: 0.4 }); run(m, 'chime', [83, 87, 90, 95], hit + 0.02, 0.05, -10, { t60: 2.4, wet: 0.45 }); run(m, 'glock', [95, 99, 102, 107], hit + 0.25, 0.08, -20, { t60: 1.1 });
  return { c: m.out(), lufs: -15.5, tail: 1 };
};
FX.lose = () => {
  const m = new Mix(4.2, HALL); [[78, 0], [76, 0.4], [75, 0.8], [71, 1.25]].forEach(([n, t], k) => m.add(note('harp', n - 12, 1.5), t, -5, { pan: at(k, 4, 0.3), wet: 0.4 }).add(note('vibeSoft', n, 1.3), t, -9, { wet: 0.4 }));
  m.add(swell(note('cellos', 56), 2.6, 0.5), 1.15, -13, { pan: -0.3, wet: 0.4 }).add(swell(note('cellos', 47), 2.6, 0.5), 1.15, -12, { pan: 0.2, wet: 0.4 }).add(speed(bd('mp1'), 0.95), 1.25, -7, { wet: 0.3 }).add(note('harpF', 44, 2.2), 1.25, -8); return { c: filter(m.out(), 'lp', 6500), lufs: -19, tail: 1 };
};
FX.don = () => ({ c: taiko(1), lufs: -15 });
for (const p of [1, 2, 3]) FX[`podium-${p}`] = () => {
  const m = new Mix(2.6 + (p === 1 ? 1.2: 0), HALL), root = [71, 68, 64][p - 1], ch = p === 2 ? [0, 3, 7, 12]: [0, 4, 7, 12]; m.add(taiko(1, 1.1 - p * 0.03), 0, -3, { wet: 0.25 }); run(m, 'chime', ch.map((x) => root + x), 0.02, 0.03, -6, { t60: 1.8, wet: 0.4 }); ch.slice(0, 3).forEach((x, k) => m.add(shape(slice(note('hornSoft', root - 12 + x), 0, 1.7, 0.01, 0.02), [[0, 0], [0.05, 1], [1.7, 0]]), 0.01, -12, { pan: at(k, 3), wet: 0.35 }));
  if (p === 1) { m.add(decay(cym('hit_mp1'), 0.2, 2.2), 0, -15, { wet: 0.4 }); run(m, 'glock', [95, 99, 102], 0.2, 0.08, -18, { t60: 1 }); } return { c: m.out(), lufs: -17 + (p === 1 ? 1.5: 0) };
};

// ── in a battle ──
FX.hurt = () => { const m = new Mix(0.9, { t60: 0.5, dark: 2200 }); m.add(speed(bd('f'), 1.35), 0, -2, { wet: 0.1 }).add(low(B('bfh1_hit_01'), 1600), 0, -6, { wet: 0.1 }).add(sub(130, 44, 0.4, 0.05, 0.35), 0, -4, { wet: 0 }).add(filter(G('rpg-sound-pack', 'cloth-heavy'), 'lp', 3000), 0.02, -14); return { c: drive(m.out(), 1.2), lufs: -16.5 }; };
FX.impact = () => { const m = new Mix(0.8, { t60: 0.6, dark: 3200 }); m.add(V('Mallet/TomH_HitM_v3_rr1_Mid'), 0, -5, { wet: 0.16 }).add(speed(bd('mf1'), 1.6), 0, -4, { wet: 0.1 }).add(whoosh(0.28, 2600, 500, 0.08), 0, -15, { wet: 0.2 }); return { c: m.out(), lufs: -21 }; };
FX.quake = () => { const m = new Mix(3.4, { t60: 1.2, dark: 1600 }); m.add(shape(low(G('earthquake-and-open-sesame', 'shake', 0, 3.4), 900), [[0, 0.3], [0.2, 1], [2, 0.7], [3.3, 0]]), 0, 0, { wet: 0.15 }).add(shape(V('Bass_Drum_2/bassdrum_roll_ff'), [[0, 1], [1.5, 0.8], [3, 0]]), 0, -4).add(sub(48, 30, 3.2, 1.2, 4.5), 0, -7, { wet: 0 }).add(taiko(1, 0.8), 0, -4).add(B('bfh1_rock_falling_01'), 0.5, -14, { pan: -0.5 }).add(B('bfh1_rock_falling_03'), 1.1, -15, { pan: 0.5 }); return { c: m.out(), lufs: -14 }; };
/** the finisher: a held breath on the winner's face, then (at 1.15 s) the camera's rush back */
FX.finisher = () => { const m = new Mix(2.6, TOWER); m.add(taiko(1, 0.85), 0, -5, { wet: 0.3 }); for (const [n, p] of [[50, -0.4], [57, 0.3], [62, -0.1]] as const) m.add(shape(slice(note('cellosTrem', n), 0, 1.35, 0.01, 0.06), [[0, 0.1], [1.15, 1], [1.35, 0]]), 0.02, -8, { pan: p, wet: 0.3 }); m.add(shape(cym('cresc_1.5s'), [[0, 1], [1.4, 1], [1.7, 0]]), -0.15, -10, { wet: 0.2 }).add(whoosh(0.75, 900, 3800, 0.35), 1.1, -3, { wet: 0.3 }).add(speed(SWISH('28'), 0.7), 1.12, -8, { wet: 0.3 }).add(note('chime', 86, 1), 0.1, -15, { wet: 0.5 }); return { c: m.out(), lufs: -15 }; };
FX.finalblow = () => {
  const m = new Mix(3.4, TOWER); m.add(taiko(2, 0.82), 0, 0, { wet: 0.28 }).add(drive(speed(BANG('cannon_02'), 0.8), 2), 0, -5, { wet: 0.2 }).add(sub(95, 29, 1.5, 0.12, 1.3), 0, -3, { wet: 0 }).add(decay(V('Gong_1/gong_f'), 0.4, 2.6), 0, -11, { wet: 0.2 }).add(decay(cym('hit_fff1'), 0.1, 1.6), 0, -13, { wet: 0.3 }).add(B('bfh1_rock_breaking_01'), 0.03, -9, { wet: 0.2 });
  m.add(speed(bd('f'), 1.1), 0.95, -7, { wet: 0.2 }).add(low(B('bfh1_falling_02'), 2000), 0.94, -11, { wet: 0.2 }); return { c: m.out(), lufs: -12, tail: 1 };
};
/** Omnipotence: the eyes close; the flash at 0.36 s; they open in fire at 0.86 s */
FX.ultimate = () => {
  const m = new Mix(3.2, TOWER), hit = 0.36, open = 0.86; m.add(whoosh(0.38, 300, 1400, 0.85), 0, -6).add(back(slice(cym('hit_mp1'), 0, 0.5)), -0.12, -12).add(taiko(2, 0.85), hit, -1, { wet: 0.3 }).add(decay(V('Gong_1/gong_2_f'), 0.3, 2), hit, -10).add(decay(cym('hit_f1'), 0.1, 1.5), hit, -13);
  run(m, 'tubular', [62, 69], hit, 0.01, -13, { t60: 1.8 }); run(m, 'chime', [74, 77, 81, 86, 89], hit + 0.01, 0.02, -9, { t60: 1.6, wet: 0.45 }); m.add(R('spell_fire_03'), open - 0.04, -3, { wet: 0.25 }).add(speed(G('fireball-1', '105016__julien-matthey__jm-fx-fireball-01'), 0.85), open - 0.05, -5, { wet: 0.25 }).add(sub(70, 42, 1.2, 0.3, 1.6), open, -8, { wet: 0 }); return { c: m.out(), lufs: -13.5 };
};
FX.fire = () => { const m = new Mix(1.9, ROOM); m.add(R('spell_fire_04'), 0, -2, { wet: 0.2 }).add(speed(R('spell_fire_01'), 0.75), 0.02, -5).add(sub(90, 40, 0.9, 0.2, 1), 0, -8, { wet: 0 }); return { c: m.out(), lufs: -16 }; };
FX.claw = () => { const m = new Mix(1, ROOM); ['01', '07', '12'].forEach((n, k) => m.add(speed(SWISH(n), 0.85), k * 0.05, -4, { pan: at(k, 3, 0.4), wet: 0.16 })); m.add(high(R('blade_02'), 900), 0.1, -9).add(speed(bd('f'), 1.3), 0.14, -3).add(low(B('bfh1_hit_06'), 2500), 0.14, -8); return { c: m.out(), lufs: -17 }; };
/** the dragon draws its breath: 2.6 s of air going in, and the ground beginning to shake */
FX.inhale = () => { const m = new Mix(2.9, HALL); m.add(whoosh(2.5, 900, 160, 0.9, 0.7), 0, -5, { wet: 0.25 }).add(shape(speed(R('creature_monster_03'), 0.45), [[0, 0], [1.2, 1], [2.4, 0]]), 0.3, -13, { wet: 0.3 }).add(shape(slice(V('Bass_Drum_2/bassdrum_roll_ff'), 0, 2.6), [[0, 0], [2.3, 1], [2.6, 0]]), 0, -9, { wet: 0.15 }); for (const [n, p] of [[38, -0.4], [45, 0.4], [46, 0]] as const) m.add(shape(slice(note('cellosTrem', n), 0, 2.6), [[0, 0], [2.3, 1], [2.6, 0]]), 0, -12, { pan: p, wet: 0.3 }); return { c: m.out(), lufs: -18 }; };
