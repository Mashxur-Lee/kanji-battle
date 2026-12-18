// 0.9.9.9.9.9 (round 14): the sounds of a chest opening (chest3d.ts says when): the key in the air, the lock, the light growing inside, the
// three strikes, and the lid. Everything is synthesised, like the weapons' (staffsfx.ts). The better the prize, the brighter the chord.
import type { Ray } from '../shared/gacha';
import type { Out } from './staffsfx';

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
function env(o: Out, at: number, peak: number, attack: number, dur: number, wet = 0): GainNode {
  const g = o.c.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + Math.max(0.001, attack)); g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.01, dur));
  g.connect(o.dry); if (wet) { const s = o.c.createGain(); s.gain.value = wet; g.connect(s).connect(o.wet); }
  return g;
}
function osc(o: Out, type: OscillatorType, f: number, at: number, dur: number, peak: number, p: { to?: number; attack?: number; wet?: number; detune?: number; lp?: number } = {}) {
  const v = o.c.createOscillator(); v.type = type; v.frequency.setValueAtTime(f, at); if (p.to) v.frequency.exponentialRampToValueAtTime(p.to, at + dur); if (p.detune) v.detune.value = p.detune;
  const g = env(o, at, peak, p.attack ?? 0.004, dur, p.wet);
  if (p.lp) { const q = o.c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = p.lp; v.connect(q).connect(g); } else v.connect(g);
  v.start(at); v.stop(at + dur + 0.05);
}
let hiss: AudioBuffer | null = null;
function noise(o: Out, at: number, dur: number, peak: number, type: BiquadFilterType, f: number, p: { to?: number; attack?: number; wet?: number; q?: number } = {}) {
  if (!hiss || hiss.sampleRate !== o.c.sampleRate) { hiss = o.c.createBuffer(1, o.c.sampleRate * 2, o.c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = o.c.createBufferSource(); s.buffer = hiss; s.loop = true;
  const q = o.c.createBiquadFilter(); q.type = type; q.Q.value = p.q ?? 0.7; q.frequency.setValueAtTime(f, at); if (p.to) q.frequency.exponentialRampToValueAtTime(p.to, at + dur);
  s.connect(q).connect(env(o, at, peak, p.attack ?? 0.003, dur, p.wet)); s.start(at, Math.random()); s.stop(at + dur + 0.05);
}
const bell = (o: Out, n: number, at: number, dur: number, peak: number) => { const f = midi(n); osc(o, 'sine', f, at, dur, peak, { wet: 0.6 }); osc(o, 'sine', f * 2.76, at, dur * 0.4, peak * 0.25, { wet: 0.5 }); osc(o, 'sine', f * 5.4, at, dur * 0.16, peak * 0.08); };
const pad = (o: Out, notes: number[], at: number, dur: number, peak: number, attack: number, lp: number) => { for (const n of notes) for (const d of [-7, 6]) osc(o, 'sawtooth', midi(n), at, dur, peak, { attack, detune: d, lp, wet: 0.5 }); };
/** D: the key everything here is in */
const CHORD: Record<Ray, number[]> = { blue: [50, 57, 62, 66], purple: [47, 54, 59, 62, 66, 69], gold: [38, 50, 57, 62, 66, 69, 74] };

export function chestSound(o: Out, name: string, ray: Ray | undefined, left: number) {
  const t = o.c.currentTime + 0.01, r = ray ?? 'blue';
  switch (name) {
    case 'key': noise(o, t, 1.1, 0.045, 'bandpass', 500, { to: 2600, attack: 0.7, wet: 0.4 }); [81, 86, 90].forEach((n, i) => bell(o, n, t + 0.15 + i * 0.13, 1.3, 0.05)); break;
    case 'keys': noise(o, t, 1.5, 0.05, 'bandpass', 400, { to: 3200, attack: 1.0, wet: 0.4 }); [74, 76, 78, 81, 83, 86, 88, 90, 93, 95].forEach((n, i) => bell(o, n, t + 0.1 + i * 0.085, 0.8, 0.032)); break;
    case 'merge': [74, 81, 86, 90].forEach((n) => bell(o, n, t, 1.5, 0.055)); noise(o, t, 0.5, 0.06, 'highpass', 5000, { wet: 0.5 }); break;
    case 'lock': noise(o, t, 0.05, 0.22, 'bandpass', 3400, { q: 2 }); osc(o, 'triangle', 1180, t, 0.07, 0.08, { to: 700 }); osc(o, 'sine', 150, t + 0.01, 0.13, 0.22, { to: 80 }); break;
    case 'turn': for (const d of [0, 0.06, 0.12]) { noise(o, t + d, 0.03, 0.16, 'bandpass', 2600 - d * 5000, { q: 3 }); osc(o, 'square', 420 - d * 900, t + d, 0.03, 0.03, { lp: 2400 }); } osc(o, 'sine', 120, t + 0.14, 0.3, 0.4, { to: 46 }); noise(o, t + 0.14, 0.16, 0.2, 'lowpass', 700); break;
    case 'rise': { // (it grows inside until the lid goes: `left` seconds)
      const d = Math.max(0.6, left);
      noise(o, t, d, 0.085, 'bandpass', 260, { to: 4200, attack: d * 0.92, wet: 0.3, q: 1.1 });
      osc(o, 'sawtooth', midi(38), t, d, 0.075, { to: midi(50), attack: d * 0.9, lp: 900, wet: 0.2 }); osc(o, 'sawtooth', midi(38), t, d, 0.075, { to: midi(50), attack: d * 0.9, lp: 900, detune: 12 });
      osc(o, 'sine', midi(62), t, d, 0.05, { to: midi(74), attack: d * 0.94, wet: 0.5 });
      break;
    }
    case 'flip': { const n = r === 'gold' ? [74, 78, 81, 86, 90, 93] : [71, 74, 78, 83]; n.forEach((x, i) => bell(o, x, t + i * 0.035, 1.5, 0.075)); osc(o, 'sine', 110, t, 0.5, 0.38, { to: 38 }); noise(o, t, 0.3, 0.12, 'highpass', 3500, { wet: 0.5 }); break; }
    case 'strike': { // (thunder, close: the crack, the tearing after it, the floor)
      const g = r === 'gold' ? 1.35 : r === 'purple' ? 1.1 : 0.92;
      noise(o, t, 0.07, 0.55 * g, 'highpass', 1800); noise(o, t + 0.01, 0.42, 0.36 * g, 'bandpass', 2400, { to: 380, wet: 0.35, q: 0.5 });
      for (let i = 0; i < 7; i++) noise(o, t + 0.05 + Math.random() * 0.34, 0.025, 0.2 * g * Math.random(), 'highpass', 2600);
      osc(o, 'sine', 170, t, 0.75, 0.62 * g, { to: 30 }); noise(o, t + 0.04, 1.25 * g, 0.24 * g, 'lowpass', 320, { to: 70, wet: 0.35 });
      (r === 'gold' ? [62, 69, 74, 78, 81, 86] : r === 'purple' ? [59, 66, 71, 74] : [57, 62, 69]).forEach((n, i) => bell(o, n + 12, t + 0.03 + i * 0.025, r === 'gold' ? 2.4 : 1.5, 0.06 * g));
      if (r === 'gold') pad(o, [50, 57, 62, 66], t, 1.9, 0.026, 0.03, 2400);
      break;
    }
    case 'open': {
      noise(o, t, 0.9, 0.3, 'bandpass', 300, { to: 5200, attack: 0.05, wet: 0.45, q: 0.6 }); osc(o, 'sine', 130, t, 0.9, 0.6, { to: 34 }); noise(o, t, 0.12, 0.2, 'lowpass', 1200);
      pad(o, CHORD[r], t + 0.02, 2.5, r === 'gold' ? 0.034 : 0.028, 0.14, r === 'gold' ? 3200 : 2200);
      const run = r === 'gold' ? [74, 78, 81, 86, 90, 93, 98, 102] : r === 'purple' ? [71, 74, 78, 83, 86, 90] : [74, 78, 81, 86];
      run.forEach((n, i) => bell(o, n, t + 0.10 + i * 0.075, 2.0, 0.07)); noise(o, t + 0.1, 1.7, 0.035, 'highpass', 7000, { attack: 0.3, wet: 0.6 });
      break;
    }
  }
}
