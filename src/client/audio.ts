// Sound, with the Web Audio API. (0.9.9.9.9.9 round 7: the main menu's music is the owner's own track, public/music/, see makeFileTrack;
// round 15: the effects are recordings, see `sfx` below and samples.ts - the ones made here by the browser play where those can't)
// Browsers only allow audio after a user gesture, so nothing plays until the first click/keypress.
import { staffOf } from '../shared/progress';
import { familyOf, staffCast } from './staffsfx';
import * as rec from './samples';
import { chestSound } from './chestsfx';
import type { Ray } from '../shared/gacha';

type Prefs = { radio: boolean; sfx: boolean; musicVol: number; sfxVol: number };
const PREFS_KEY = 'kb:audio';
// 0.9.9.6: the music starts quieter (it was 0.7) — a background, not the main thing
const DEFAULTS: Prefs = { radio: true, sfx: true, musicVol: 0.45, sfxVol: 0.8 };
const prefs: Prefs = (() => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }; } catch { return { ...DEFAULTS }; }
})();
const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
/** Bus gains for a 0–1 slider (perceived loudness is roughly quadratic). */
const sfxGain = () => 0.7 * prefs.sfxVol * prefs.sfxVol * 1.4;
/** (round 15) how much louder the recordings are played than they were made, to sit where the old effects did */
const REC = 1.35;
const musicGain = () => 0.9 * prefs.musicVol * prefs.musicVol * 1.3;
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ } };

let ctx: AudioContext | null = null;
let sfxBus: GainNode;
/** 0.9.9.9.5.2: the echo of effects / music goes into the reverb through these — they follow the volume sliders
 *  (the correct-answer chime is mostly echo: it stayed loud with the effects turned down) */
let sfxSend: AudioNode, musicSend: AudioNode;
/** (round 15) the recorded effects: they are mixed, so they go past the synthesised ones' hard compressor, through a gentle one of their own */
let recBus: GainNode;
let musicBus: GainNode; // master music volume
let menuBus: GainNode; // the menu theme (crossfaded)
let battleBus: GainNode; // the battle theme (crossfaded)
let battleDim: BiquadFilterNode; // (the battle theme's top, taken down as it leaves)
const OPEN_HZ = 18000;
let ambBus: GainNode; // background ambience (owls, frogs, goblins, clashes)
let reverb: AudioNode; // (a convolver; on phones a light room of delays — 0.9.9.9.6.3)
/** Menus play the calm theme; battles play the tense one. They crossfade. */
/** (0.9.9.9.9.7 round 6: 'silent' — Song lyrics: its song plays alone, no theme and no ambience under it) */
let scene: 'menu' | 'game' | 'silent' = 'menu';

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  // 0.9.9.9.1: a slightly bigger output buffer ('balanced' — the default is the smallest the phone allows): with the
  // screen busy (the menu's moving kanji, blurred panels) the music crackled when a buffer came late
  // (0.9.9.9.3: 'playback' — the roomiest buffer: a busy moment on a phone, like a tap that opens a new screen, can
  // no longer leave the sound card waiting; effects come a few hundredths of a second later, which nobody hears)
  try { ctx = new AC({ latencyHint: 'playback' }); } catch { ctx = new AC(); }
  const comp = ctx.createDynamicsCompressor();
  comp.connect(ctx.destination);
  // 0.9.9.9.3: the music has its own gentle compressor — sharing one with the effects, every loud effect pushed the
  // music down for a moment (it sounded like a stutter)
  const musicComp = ctx.createDynamicsCompressor();
  musicComp.threshold.value = -12; musicComp.ratio.value = 3; musicComp.attack.value = 0.02; musicComp.release.value = 0.4;
  musicComp.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxGain(); sfxBus.connect(comp);
  const recComp = ctx.createDynamicsCompressor();
  recComp.threshold.value = -8; recComp.knee.value = 8; recComp.ratio.value = 4; recComp.attack.value = 0.004; recComp.release.value = 0.2; recComp.connect(ctx.destination);
  recBus = ctx.createGain(); recBus.gain.value = sfxGain() * REC; recBus.connect(recComp);
  musicBus = ctx.createGain(); musicBus.gain.value = musicGain(); musicBus.connect(musicComp);
  menuBus = ctx.createGain(); menuBus.gain.value = 0; menuBus.connect(musicBus);
  // (0.9.9.9.9.9 round 12: through a filter that closes as the battle's theme leaves - see syncMusic)
  battleBus = ctx.createGain(); battleBus.gain.value = 0; battleDim = ctx.createBiquadFilter(); battleDim.type = 'lowpass'; battleDim.frequency.value = OPEN_HZ; battleBus.connect(battleDim).connect(musicBus);
  ambBus = ctx.createGain(); ambBus.gain.value = 0.9; ambBus.connect(musicBus);
  // small hall reverb from generated noise (shared by music and chimes)
  // (2 s: the hall sounds the same, and costs the audio thread less — 0.9.9.9.5.2: phones 1.2 s, the sound stuttered
  // again when the phone was busy drawing)
  // 0.9.9.9.6.3: phones — no convolver at all: it works all the time, even in silence, and still made the sound
  // stutter on a busy phone. A small room of two short echoes with a soft top instead (the music's loops are recorded
  // with the hall in them, so only the effects use this)
  if (matchMedia('(pointer: coarse)').matches) reverb = lightRoom(ctx);
  else {
    const cv = ctx.createConvolver();
    const len = Math.round(ctx.sampleRate * 2);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    cv.buffer = ir;
    reverb = cv;
  }
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  reverb.connect(wet).connect(comp);
  const fs = ctx.createGain(); fs.gain.value = sfxGain(); fs.connect(reverb); sfxSend = fs;
  const ms = ctx.createGain(); ms.gain.value = musicGain(); ms.connect(reverb); musicSend = ms;
  return ctx;
}

/** 0.9.9.9.6.3: a light "room" for phones: two short feedback echoes through a soft low-pass (a few nodes, almost no work) */
function lightRoom(c: AudioContext): AudioNode {
  const input = c.createGain(), out = c.createGain();
  out.gain.value = 0.8;
  for (const [t, fb] of [[0.037, 0.42], [0.053, 0.38]] as const) {
    const d = c.createDelay(0.2), g = c.createGain(), lp = c.createBiquadFilter();
    d.delayTime.value = t; g.gain.value = fb; lp.type = 'lowpass'; lp.frequency.value = 2600;
    input.connect(d); d.connect(lp); lp.connect(g); g.connect(d); lp.connect(out);
  }
  // (what connects to the room goes in; what the room connects to comes out)
  (input as unknown as { connect: AudioNode['connect'] }).connect = out.connect.bind(out) as AudioNode['connect'];
  return input;
}

// Phones keep playing a page's audio after you switch apps — stop it when the tab is hidden.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.visibilityState === 'hidden') void ctx.suspend();
  else ctx.resume().then(() => syncMusic(), () => { /* the phone refused the sound device for now: tried again on the next tap */ });
});

/**
 * 0.9.9.9.9.9 (round 12, the owner: "the main menu background music starts playing different everytime, sometimes during the
 * loading screen, sometimes after around 10 seconds after loading"): its file was fetched and decoded only after the first tap, so
 * it came in whenever that was done - and a tap on the loading screen had it play there. Now it is made ready while the loading
 * screen plays (warmMusic) and always comes in with the menu, as the loading screen ends (ui.ts: kw:opened) - by itself where
 * that is allowed (the apps, a site you play often), or on the first tap where the browser wants one.
 */
let opened = !document.getElementById('bootScreen');
document.addEventListener('kw:opened', () => { if (opened) return; opened = true; unlock(); });
export function warmMusic() { if (prefs.radio && prefs.musicVol > 0) menuTheme.prepare(); }

/** Call from any user gesture. */
export function unlock() {
  const c = ensure();
  if (!c) return;
  if (c.state === 'suspended' && document.visibilityState === 'visible') c.resume().catch(() => { /* "Failed to start the audio device" — busy (a call, another app): the next tap tries again */ });
  syncMusic();
  if (!warmed && opened && prefs.sfx && prefs.sfxVol > 0) { warmed = true; setTimeout(() => warm([...ANSWERS, 'wrong', 'tick', 'go', 'message']), 1500); } // (round 15: the sounds heard most)
  // record the themes' loops now, so the battle's is ready by the first battle (only with the music on)
  // (round 12: once the menu has settled in - the recording takes a busy moment)
  if (!recordedOnce && opened && prefs.radio && prefs.musicVol > 0) { recordedOnce = true; menuTheme.prepare(); setTimeout(() => battleTheme.prepare(), 4000); }
}
let recordedOnce = false, warmed = false;

/** Tell the audio which kind of screen is showing: menu theme or battle theme. */
export function setScene(s: 'menu' | 'game' | 'silent') {
  scene = s;
  syncMusic();
}

// 0.9.9.9.9.9 (round 12, the owner: "after a battle, the music from battle to main menu theme should transition smoothly"): the
// battle's drums were gone in a second, and the menu's theme came in at once, in the middle of a phrase. The battle's theme now
// sinks away over four seconds, its top closing first (as if a door shut on it), and the menu's swells up out of it, from the
// start of a phrase. Into a battle, and to Song lyrics (its song is about to play), it stays quick.
const FADE = { quick: 0.45, slow: 1.15 }, RISE = { quick: 0.9, slow: 1.7 }, AFTER_BATTLE = 1.1;
function dimBattle(away: boolean) {
  if (!ctx) return;
  const q = battleDim.frequency, t = ctx.currentTime;
  q.cancelScheduledValues(t);
  if (away) { q.setValueAtTime(Math.max(400, Math.min(OPEN_HZ, q.value)), t); q.exponentialRampToValueAtTime(320, t + 3.2); }
  else q.setValueAtTime(OPEN_HZ, t);
}

function syncMusic() {
  if (!ctx) return;
  const on = opened && prefs.radio && prefs.musicVol > 0 && document.visibilityState === 'visible';
  const want = on && scene !== 'silent' ? (scene === 'menu' ? menuTheme : battleTheme) : null;
  const afterBattle = want === menuTheme && battleTheme.playing();
  if (afterBattle) dimBattle(true); else if (want === battleTheme && !battleTheme.playing()) dimBattle(false);
  for (const t of [menuTheme, battleTheme]) t === want ? t.fadeIn(afterBattle) : t.fadeOut(afterBattle);
  syncAmbience();
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

interface ToneOpts { type?: OscillatorType; gain?: number; to?: number; bus?: AudioNode; attack?: number; send?: number; detune?: number }
function tone(freq: number, at: number, dur: number, opts: ToneOpts = {}) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, at);
  if (opts.detune) o.detune.value = opts.detune;
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, at + dur);
  const peak = opts.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + (opts.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(opts.bus ?? sfxBus);
  if (opts.send) { const s = c.createGain(); s.gain.value = opts.send; g.connect(s).connect((opts.bus ?? sfxBus) === sfxBus ? sfxSend : musicSend); }
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** Bell: a sine with a slightly inharmonic overtone, long ring, into the reverb. */
function bell(freq: number, at: number, dur: number, gain: number, bus: AudioNode = sfxBus) {
  tone(freq, at, dur, { gain, bus, send: 0.6, attack: 0.003 });
  tone(freq * 2.76, at, dur * 0.4, { gain: gain * 0.25, bus, send: 0.6, attack: 0.002 });
  tone(freq * 5.4, at, dur * 0.18, { gain: gain * 0.08, bus, send: 0.6, attack: 0.002 });
}

function noise(at: number, dur: number, gain: number, cutoff: number, type: BiquadFilterType = 'lowpass', bus: AudioNode = sfxBus, swell = false) {
  const c = ctx!;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (swell ? (i / data.length) ** 2 : 1 - i / data.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = cutoff;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(bus);
  src.start(at);
}

/**
 * 0.9.9.9.9.6 (round 7): a wooden chess piece knocked on a wooden board — a body thump and a few short wooden
 * resonances (they die away fast, no sweep), with a tiny click on top. gain: how hard; pitch: a smaller (higher) or
 * bigger piece; bright: how much click. A little random each time, as no two moves sound the same.
 */
function knock(at: number, gain = 1, pitch = 1, bright = 1) {
  const j = pitch * (0.97 + Math.random() * 0.06);
  tone(180 * j, at, 0.1, { gain: 0.26 * gain, attack: 0.0015 });
  tone(610 * j, at, 0.055, { gain: 0.15 * gain, attack: 0.001 });
  tone(1080 * j, at, 0.04, { gain: 0.075 * gain * bright, attack: 0.001 });
  tone(1870 * j, at, 0.025, { gain: 0.035 * gain * bright, attack: 0.0008 });
  tone(2950 * j, at, 0.014, { gain: 0.018 * gain * bright, attack: 0.0005 });
  noise(at, 0.014, 0.16 * gain * bright, 3400 * j, 'bandpass');
}

/** 0.9.9.9.9.9 (round 12): a drum (太鼓): the skin's falling note and the stick's knock */
let rollBus: GainNode | null = null;
function don(at: number, gain: number, bus: AudioNode = sfxBus, pitch = 1) {
  const j = pitch * (0.98 + Math.random() * 0.04);
  tone(150 * j, at, 0.34, { gain: 0.5 * gain, to: 58 * j, attack: 0.002, bus });
  tone(232 * j, at, 0.12, { gain: 0.16 * gain, to: 120 * j, attack: 0.001, bus });
  noise(at, 0.05, 0.3 * gain, 1300, 'lowpass', bus);
}

/** 0.9.9.9.9.7: the chess recordings (public/sounds/chess: light0–4, medium0–4, heavy0–4) */
type Wood = 'light' | 'medium' | 'heavy';
const woodBufs: Partial<Record<Wood, AudioBuffer[]>> = {};
let woodLoading: Promise<void> | null = null;
function loadWood() {
  if (woodLoading || !ctx) return;
  const c = ctx;
  woodLoading = Promise.all((['light', 'medium', 'heavy'] as Wood[]).map(async (w) => {
    const list: AudioBuffer[] = [];
    for (let i = 0; i < 5; i++) {
      try { list.push(await c.decodeAudioData(await (await fetch(`sounds/chess/${w}${i}.mp3`)).arrayBuffer())); } catch { /* offline: the synthesised knock */ }
    }
    if (list.length) woodBufs[w] = list;
  })).then(() => undefined);
}
function wood(w: Wood, at: number, gain = 1) {
  loadWood();
  const list = woodBufs[w];
  if (!list?.length) { knock(at, w === 'heavy' ? 1.2 : w === 'medium' ? 1 : 0.85); return; }
  const src = ctx!.createBufferSource();
  src.buffer = list[Math.floor(Math.random() * list.length)];
  src.playbackRate.value = 0.97 + Math.random() * 0.06;
  const g = ctx!.createGain(); g.gain.value = gain;
  src.connect(g).connect(sfxBus);
  src.start(at);
}
/** (the chess page opening: the recordings fetched before the first move) */
export function preloadChessSounds() { if (ensure()) loadWood(); }

const sfxOk = () => prefs.sfx && ensure() !== null && ctx!.state === 'running';

/** the effects made by the browser: what plays when a recording can't (see `sfx`) */
const synth = {
  /**
   * Spell cast: a magical chime. Each combo step makes it deeper and longer (like a multi-kill
   * sound), from ×5 on it stays at its deepest, fullest version.
   */
  correct(combo = 1) {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    const step = Math.min(Math.max(combo, 1), 5) - 1; // 0..4
    const root = 88 - step * 5; // E6 → … each step a fourth lower
    const ring = 0.7 + step * 0.45;
    const notes = [0, 7, 12, 16].map((i) => root + i);
    notes.forEach((n, i) => bell(midi(n), t + i * (0.045 + step * 0.012), ring, 0.16 + step * 0.015));
    if (step >= 1) tone(midi(root - 24), t, ring * 1.2, { gain: 0.12 + step * 0.05, send: 0.3, attack: 0.01 }); // sub swell
    if (step >= 4) [0.16, 0.32].forEach((dt) => bell(midi(root + 12), t + dt, 1.2, 0.1)); // full-power shimmer
    noise(t, 0.25, 0.05, 6000, 'highpass'); // sparkle
  },
  /** 0.9.9.9.8: a right answer in a battle: your staff's own cast sound (staffsfx.ts), bigger with the combo */
  cast(staff: string | null | undefined, combo = 1) {
    if (!sfxOk()) return;
    const def = staffOf(staff);
    staffCast({ c: ctx!, dry: sfxBus, wet: sfxSend }, def.id, combo, ctx!.currentTime, def.base);
  },
  /** (round 14) a chest opens (chest3d.ts): the key, the lock, the strikes, the lid; left: seconds until it opens */
  chest(name: string, ray?: Ray, left = 0) { if (sfxOk()) chestSound({ c: ctx!, dry: sfxBus, wet: sfxSend }, name, ray, left); },
  /** Miss / skip / timeout — soft descending fizzle. */
  wrong() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    tone(330, t, 0.3, { type: 'triangle', gain: 0.14, to: 140 });
    tone(311, t + 0.03, 0.3, { type: 'triangle', gain: 0.08, to: 130 });
    noise(t, 0.2, 0.06, 900);
  },
  /** You took damage — thump. */
  hurt() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    tone(140, t, 0.22, { gain: 0.35, to: 50 });
    noise(t, 0.15, 0.25, 900);
  },
  /** Your spell lands on the opponent. */
  impact() { if (sfxOk()) noise(ctx!.currentTime, 0.12, 0.15, 2500); },
  heal() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    [72, 76, 79, 84].forEach((n, i) => bell(midi(n), t + i * 0.08, 0.9, 0.1));
  },
  gift() { this.heal(); },
  coins() { this.mana(); },
  buy() { this.mana(); },
  equip() { this.impact(); },
  // 0.9.9.9.9.6 (round 4): Kanji chess's own sounds. 0.9.9.9.9.7 (the owner: "the move sounds are bad, maybe a ready one"):
  // real wooden pieces on a wooden board — recordings from Kenney's "Impact Sounds" (CC0, credited anyway), light for a
  // move, medium for a capture, heavy for the last move; one of five takes each time, so no two moves sound the same.
  // Check, promotion and checkmate add one soft chime (synthesised) to the knock.
  /** a piece set down on the board */
  chessMove() { if (sfxOk()) wood('light', ctx!.currentTime); },
  /** a capture: the taken piece clacked aside, then the taker set down firmly */
  chessCapture() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    wood('light', t, 0.55);
    wood('medium', t + 0.07);
  },
  /** castling: the king, then the rook beside it */
  chessCastle() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    wood('light', t);
    wood('light', t + 0.15, 0.85);
  },
  /** check: a firm knock and one quiet chime */
  chessCheck() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    wood('medium', t);
    bell(midi(76), t + 0.05, 0.45, 0.04);
  },
  /** a pawn promoted: the knock, then two soft rising notes */
  chessPromote() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    wood('light', t);
    bell(midi(72), t + 0.08, 0.5, 0.035);
    bell(midi(79), t + 0.18, 0.7, 0.04);
  },
  /** checkmate: the last, heavy knock and a warm, quiet chord that fades */
  chessMate() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    wood('heavy', t);
    for (const [n, d] of [[57, 0.12], [64, 0.18], [69, 0.24], [73, 0.3]] as const) tone(midi(n), t + d, 2.2, { gain: 0.045, send: 0.45, attack: 0.03 });
  },
  /** the game begins: two light knocks */
  chessStart() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    wood('light', t, 0.7);
    wood('light', t + 0.16, 0.8);
  },
  mana() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    for (let i = 0; i < 6; i++) bell(midi(84 + ((i * 5) % 12)), t + i * 0.05, 0.5, 0.06);
  },
  rip() {
    if (!sfxOk()) return;
    noise(ctx!.currentTime, 0.35, 0.3, 3000, 'bandpass');
  },
  flip() { if (sfxOk()) noise(ctx!.currentTime, 0.08, 0.12, 4000, 'highpass'); },
  inhale() { if (sfxOk()) tone(55, ctx!.currentTime, 2.6, { type: 'sawtooth', gain: 0.08, to: 110, attack: 1.5 }); },
  /** 0.9.9.9.5.3: the arena trembles (a 30× combo): a deep rumble */
  quake() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    // (0.9.9.9.5.5: a longer rumble, as long as the tremble)
    noise(t, 3.0, 0.34, 170);
    tone(42, t, 3.1, { type: 'sawtooth', gain: 0.085, to: 28, attack: 0.1 });
    tone(63, t + 0.05, 1.8, { type: 'triangle', gain: 0.06, to: 40, attack: 0.05 });
  },
  /** 0.9.9.9.9.9 (round 12): the finisher: a held breath of light on the winner's face, then the camera's rush back */
  finisher() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    don(t, 0.7, sfxBus, 0.8);
    tone(98, t + 0.05, 1.25, { type: 'triangle', gain: 0.07, to: 196, attack: 0.9 });
    tone(147, t + 0.05, 1.25, { type: 'sine', gain: 0.05, to: 294, attack: 1 });
    noise(t + 1.15, 0.7, 0.3, 1500, 'bandpass', sfxBus, true);
  },
  /** (round 12) and its hit: a drum, with the ground under it */
  finalBlow() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    don(t, 1.25, sfxBus, 0.72);
    tone(88, t, 1.1, { gain: 0.42, to: 30, attack: 0.004 });
    noise(t, 0.9, 0.34, 420);
    don(t + 0.95, 0.5, sfxBus, 0.62); // (the knee on the ground)
  },
  fire() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    noise(t, 1.2, 0.5, 1400);
    tone(70, t, 1.1, { type: 'sawtooth', gain: 0.12, to: 40 });
  },
  /**
   * Deck Duel Omnipotence (0.9.9.3.3), timed to the eyes: a whoosh as they close, a deep impact with a ringing,
   * shimmering chord as 究極能力 flashes, then a rising swell into a roar of fire as they open.
   */
  ultimate() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    noise(t, 0.34, 0.35, 900, 'lowpass', sfxBus, true); // the lids close: a dark whoosh
    tone(46, t, 0.4, { type: 'sine', gain: 0.18, to: 38, attack: 0.25 });
    const hit = t + 0.36; // the flash
    tone(110, hit, 0.9, { type: 'sine', gain: 0.5, to: 32, attack: 0.004 }); // the impact
    tone(55, hit, 1.1, { type: 'sawtooth', gain: 0.1, to: 30, attack: 0.004 });
    noise(hit, 0.5, 0.45, 2600);
    for (const [n, d] of [[64, 0], [71, 0.01], [76, 0.02], [83, 0.03], [88, 0.05]] as const) bell(midi(n), hit + d, 1.3, 0.07); // the ring
    tone(midi(76), hit, 1.2, { type: 'triangle', gain: 0.05, detune: 9 });
    const open = t + 0.86; // the eyes open
    noise(open - 0.25, 0.3, 0.3, 3500, 'bandpass', sfxBus, true);
    noise(open, 1.0, 0.45, 1500); // the fire
    tone(82, open, 0.9, { type: 'sawtooth', gain: 0.12, to: 140, attack: 0.05 });
    bell(midi(95), open + 0.04, 0.8, 0.06);
  },
  claw() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    noise(t, 0.18, 0.4, 6000);
    tone(160, t + 0.05, 0.2, { gain: 0.3, to: 60 });
  },
  /**
   * 0.9.9.9.6.3: a new message — a soft, warm two-note chime (a fifth up, round sine tones with a gentle start and a
   * little room). The chat used a burst of noise, which was dull and harsh.
   */
  message() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    for (const [n, at, g] of [[76, 0, 0.075], [83, 0.11, 0.065]] as const) {
      tone(midi(n), t + at, 0.55, { gain: g, attack: 0.014, send: 0.35 });
      tone(midi(n) * 2, t + at, 0.28, { gain: g * 0.18, attack: 0.01, send: 0.35 });
      tone(midi(n) / 2, t + at, 0.3, { type: 'triangle', gain: g * 0.22, attack: 0.02, send: 0.2 });
    }
  },
  tick() { if (sfxOk()) bell(1320, ctx!.currentTime, 0.25, 0.08); },
  /** 0.9.9.9.9.7 (round 3): a wrong letter in Song lyrics — a short, quiet static zap, under the music (no chime for a right word: it broke into the song) */
  zap() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    noise(t, 0.09, 0.05, 2600, 'bandpass');
    tone(140, t, 0.08, { type: 'square', gain: 0.025, to: 90, attack: 0.002 });
  },
  go() { if (sfxOk()) bell(midi(88), ctx!.currentTime, 0.8, 0.14); },
  /** Deck Duel: your turn — two bright rising bells. */
  yourTurn() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    bell(midi(81), t, 0.5, 0.11);
    bell(midi(88), t + 0.14, 0.7, 0.13);
  },
  /** 0.9.9.9.9.9 (round 12): Grammar Clash's podium — a place announced: a deep drum and a chord, higher for a better place */
  podium(place: number) {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    don(t, 1);
    const root = [67, 64, 60][place - 1] ?? 60;
    [0, 4, 7, 12].forEach((n, i) => bell(midi(root + 12 + n), t + 0.03 + i * 0.03, 1.1, 0.1));
    if (place === 1) { noise(t, 1.4, 0.1, 5200, 'highpass'); [0, 4, 7].forEach((n) => tone(midi(root + n), t, 1.1, { type: 'triangle', gain: 0.1, attack: 0.02, send: 0.4 })); }
  },
  /** (round 12) the roll of drums before the winner, quicker and louder to the end; 0 stops it (the show was skipped) */
  drumroll(seconds: number) {
    if (rollBus && ctx) { rollBus.gain.cancelScheduledValues(ctx.currentTime); rollBus.gain.setTargetAtTime(0, ctx.currentTime, 0.02); rollBus = null; }
    if (!seconds || !sfxOk()) return;
    const c = ctx!, t = c.currentTime;
    rollBus = c.createGain(); rollBus.connect(sfxBus);
    for (let at = 0; at < seconds - 0.04;) { const k = at / seconds; don(t + at, 0.22 + 0.5 * k, rollBus, 1.5 + 0.2 * k); at += 0.085 - 0.035 * k; }
  },
  /** Victory: a bright fanfare (major, rising, with harmony and a final bell). */
  win() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    const brass = (n: number, at: number, dur: number) => {
      tone(midi(n), t + at, dur, { type: 'sawtooth', gain: 0.07, attack: 0.03, send: 0.4 });
      tone(midi(n), t + at, dur, { type: 'triangle', gain: 0.12, attack: 0.02, send: 0.4, detune: 6 });
    };
    [[67, 0], [72, 0.14], [76, 0.28]].forEach(([n, at]) => brass(n, at, 0.22));
    brass(79, 0.44, 0.9); brass(76, 0.44, 0.9); brass(72, 0.44, 0.9);
    bell(midi(91), t + 0.44, 1.8, 0.12);
    tone(midi(48), t + 0.44, 1.2, { gain: 0.2, send: 0.3 });
  },
  /** Defeat: slow, falling minor phrase. */
  lose() {
    if (!sfxOk()) return;
    const t = ctx!.currentTime;
    [[69, 0], [68, 0.38], [67, 0.76], [62, 1.14]].forEach(([n, at]) => {
      tone(midi(n), t + at, 0.7, { type: 'triangle', gain: 0.13, attack: 0.04, send: 0.5 });
    });
    tone(midi(38), t + 1.14, 1.8, { gain: 0.16, send: 0.4, attack: 0.05 });
  },
};

// ── 0.9.9.9.9.9 (round 15): the recorded effects (samples.ts plays them, scripts/sounds made them) ──
const five = (n: number) => Math.min(Math.max(Math.round(n), 1), 5);
/** a recording, or else the browser's own sound */
const one = (name: string, instead: () => void, o?: rec.How) => { if (sfxOk()) rec.play(ctx!, recBus, name, instead, o); };
/** not twice exactly the same: knocks and thumps, which have no note to be out of tune with */
const loose = () => 0.95 + Math.random() * 0.1;
const turn: Record<string, number> = {};
let roll: GainNode | null = null;
/** how long chest-rise lasts: it ends as the lid goes, so it is joined as late as it must be (scripts/sounds/chest.ts) */
const RISE_S = 6;

export const sfx = {
  ...synth,
  /** a right answer: each one of a combo starts higher, up to the fifth */
  correct(combo = 1) { one(`correct-${five(combo)}`, () => synth.correct(combo)); },
  wrong() { one('wrong', synth.wrong); },
  /** your weapon's own sound (its three take turns), and over it a note that climbs with the combo */
  cast(staff: string | null | undefined, combo = 1) {
    const def = staffOf(staff), fam = familyOf(def.id, def.base), v = (turn[fam] = ((turn[fam] ?? Math.floor(Math.random() * 3)) + 1) % 3), step = five(combo);
    one(`${fam}-${v + 1}`, () => synth.cast(staff, combo), { gain: 0.92 + step * 0.06 });
    one(`ring-${step}`, () => { /* (the browser's own cast rings by itself) */ });
  },
  chest(name: string, ray?: Ray, left = 0) {
    const r = ray ?? 'blue', file = name === 'flip' ? `chest-flip-${r === 'gold' ? 'gold' : 'purple'}` : name === 'strike' || name === 'open' ? `chest-${name}-${r}` : `chest-${name}`;
    one(file, () => synth.chest(name, ray, left), name === 'rise' ? { from: Math.max(0, RISE_S - left), after: Math.max(0, left - RISE_S), grow: left * 0.8 } : undefined);
  },
  /** (round 15) what came out of the chest, shown: 2 to 5 stars */
  got(stars: number) { one(`get-${Math.min(5, Math.max(2, stars))}`, synth.heal); },
  hurt() { one('hurt', synth.hurt, { rate: loose() }); },
  impact() { one('impact', synth.impact, { rate: loose() }); },
  heal() { one('heal', synth.heal); },
  mana() { one('mana', synth.mana); },
  gift() { one('gift', synth.heal); },
  coins() { one('coins', synth.mana); },
  buy() { one('buy', synth.mana); },
  equip() { one('equip', synth.impact); },
  flip() { one('flip', synth.flip, { rate: loose() }); },
  inhale() { one('inhale', synth.inhale); },
  quake() { one('quake', synth.quake); },
  finisher() { one('finisher', synth.finisher); },
  finalBlow() { one('finalblow', synth.finalBlow); },
  fire() { one('fire', synth.fire); },
  ultimate() { one('ultimate', synth.ultimate); },
  claw() { one('claw', synth.claw, { rate: loose() }); },
  message() { one('message', synth.message); },
  tick() { one('tick', synth.tick); },
  go() { one('go', synth.go); },
  yourTurn() { one('yourturn', synth.yourTurn); },
  podium(place: number) { one(`podium-${Math.min(3, Math.max(1, place))}`, () => synth.podium(place)); },
  /** (round 12's roll before the winner, on the recorded drum) 0 stops it */
  drumroll(seconds: number) {
    synth.drumroll(0); if (roll && ctx) { roll.gain.setTargetAtTime(0, ctx.currentTime, 0.02); roll = null; }
    if (!seconds || !sfxOk()) return;
    if (!rec.has('don')) { synth.drumroll(seconds); return; }
    roll = ctx!.createGain(); roll.connect(recBus);
    for (let at = 0; at < seconds - 0.04;) { const k = at / seconds; rec.play(ctx!, roll, 'don', undefined, { after: at, gain: (0.16 + 0.42 * k) * (0.9 + Math.random() * 0.2), rate: 1.45 + 0.2 * k }); at += 0.085 - 0.035 * k; }
  },
  win() { one('win', synth.win); },
  lose() { one('lose', synth.lose); },
};
const ANSWERS = [1, 2, 3, 4, 5].map((n) => `correct-${n}`), CHEST = ['key', 'keys', 'merge', 'lock', 'turn', 'rise', 'flip-purple', 'flip-gold', 'strike-blue', 'strike-purple', 'strike-gold', 'open-blue', 'open-purple', 'open-gold'].map((n) => `chest-${n}`);
const warm = (names: string[]) => { if (prefs.sfx && prefs.sfxVol > 0 && ctx) rec.warm(ctx, names); };
/** a battle is about to begin: your weapon's sounds, and the battle's */
export function warmBattle(staff: string | null | undefined) {
  const def = staffOf(staff), fam = familyOf(def.id, def.base);
  warm(['tick', 'go', ...[1, 2, 3].map((n) => `${fam}-${n}`), ...[1, 2, 3, 4, 5].map((n) => `ring-${n}`), 'impact', 'hurt', 'wrong', 'finisher', 'finalblow', 'win', 'lose', 'quake']);
}
/** Grammar Clash is over: its podium, before the first place is called */
export function warmPodium() { warm(['don', 'podium-1', 'podium-2', 'podium-3', 'win']); }
/** Convene is open: the chest's sounds, in the order they are heard; closed: they are let go */
export function warmChest(on: boolean) { if (on) warm([...CHEST, ...[2, 3, 4, 5].map((n) => `get-${n}`)]); else rec.drop('chest-'); }

// ── Music ─────────────────────────────────────────────────────────────────────
/**
 * A looping track. `play(step, at)` writes one eighth note at time `at`.
 * 0.9.9.9.4: the track is recorded once into a loop (an OfflineAudioContext renders it in the background, faster
 * than real time) and the loop is what plays — building every note live (oscillators, filters, a reverb) is work the
 * phone has to keep up with in real time, and when it couldn't the music stuttered, whatever the buffer size. A loop
 * costs the audio thread almost nothing. `intro` steps play once, then `cycle` steps repeat. Until the recording is
 * ready (a second or two, once) — or where it can't be made — the notes are built live as before.
 * fadeIn/fadeOut crossfade its bus; it stops once silent.
 */
function makeTrack(bpm: number, bus: () => GainNode, play: (step: number, at: number) => void, loop: { intro: number; cycle: number }) {
  const STEP = 60 / bpm / 2;
  let timer: number | undefined;
  let stopTimer: number | undefined;
  let nextTime = 0;
  let step = 0;
  let wanted = false;
  let source: AudioBufferSourceNode | null = null;
  let recording: Promise<RecordedLoop | null> | null = null;
  let recorded: RecordedLoop | null = null;
  // live notes, queued a second ahead; after a long stall the missed notes are skipped instead of all sounding at once
  const schedule = () => {
    const c = ctx!;
    if (nextTime < c.currentTime - 0.02) { const behind = Math.ceil((c.currentTime - nextTime) / STEP); nextTime += behind * STEP; step += behind; }
    while (nextTime < c.currentTime + 1) { play(step, nextTime); nextTime += STEP; step++; }
  };
  const stopLive = () => { clearInterval(timer); timer = undefined; };
  /** the recorded loop starts where the live notes have got to (they're queued up to nextTime) */
  const startRecorded = (r: RecordedLoop) => {
    if (!ctx || source) return;
    const src = ctx.createBufferSource();
    src.buffer = r.buffer; src.loop = true; src.loopStart = r.loopStart; src.loopEnd = r.loopEnd;
    src.connect(bus());
    let at = ctx.currentTime + 0.05, offset = 0;
    if (timer !== undefined) { // taking over from the live notes, in step
      at = Math.max(at, nextTime);
      const s = step;
      offset = s < loop.intro ? REC_LEAD + s * STEP : r.loopStart + (((s - loop.intro) % loop.cycle) * STEP);
      stopLive();
    }
    src.start(at, offset);
    source = src;
  };
  const record = () => {
    if (!recording) recording = recordLoop(STEP, loop.intro, loop.cycle, play).then((r) => { recorded = r; if (r && wanted && !source) startRecorded(r); return r; });
    return recording;
  };
  return {
    STEP,
    /** make the recording now (soon after the sound is unlocked), so it's ready when the track is wanted */
    prepare: () => { void record(); },
    /** heard now (not stopped, not on its way out) */
    playing: () => (timer !== undefined || !!source) && stopTimer === undefined,
    fadeIn(_slow = false) {
      if (!ctx) return;
      wanted = true;
      // already playing (every tap that opens a screen asks again): leave it alone — re-starting the fade each time
      // made the volume dip
      if ((timer !== undefined || source) && stopTimer === undefined) return;
      // (round 12: asked for again while it was leaving - its filter opens with it)
      if (stopTimer !== undefined) dimBattle(false);
      clearTimeout(stopTimer); stopTimer = undefined;
      bus().gain.cancelScheduledValues(ctx.currentTime);
      bus().gain.setTargetAtTime(1, ctx.currentTime, RISE.quick);
      if (timer !== undefined || source) return;
      if (recorded) { startRecorded(recorded); return; }
      // not recorded yet: live notes meanwhile, the recording takes over (in step) when it's ready
      nextTime = ctx.currentTime + 0.12;
      step = 0;
      schedule();
      timer = window.setInterval(schedule, 200);
      void record();
    },
    fadeOut(slow = false) {
      wanted = false;
      if (!ctx || (timer === undefined && !source) || stopTimer !== undefined) return;
      bus().gain.cancelScheduledValues(ctx.currentTime);
      bus().gain.setTargetAtTime(0, ctx.currentTime, slow ? FADE.slow : FADE.quick);
      stopTimer = window.setTimeout(() => {
        stopLive();
        try { source?.stop(); } catch { /* not started */ }
        source?.disconnect(); source = null;
        stopTimer = undefined;
      }, slow ? 6000 : 2200);
    },
  };
}

interface RecordedLoop { buffer: AudioBuffer; loopStart: number; loopEnd: number }
const REC_RATE = 32_000; // mono, 32 kHz: ~23 MB for both themes (stereo 48 kHz would be ~70 MB on a phone)
const REC_LEAD = 0.05; // the first note's time in a recording
const REC_TAIL = 4; // seconds of ring-out after the loop's end, folded back into its start (seamless)
let recordQueue: Promise<unknown> = Promise.resolve();
/** Records `intro + cycle` steps of a track into a buffer that loops seamlessly (null: can't, play live instead). */
function recordLoop(STEP: number, intro: number, cycle: number, play: (step: number, at: number) => void): Promise<RecordedLoop | null> {
  const run = async (): Promise<RecordedLoop | null> => {
    const OAC = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    const live = ctx;
    if (!OAC || !live) return null;
    const lead = REC_LEAD;
    const loopStart = lead + intro * STEP, loopEnd = lead + (intro + cycle) * STEP;
    const off = new OAC(1, Math.ceil((loopEnd + REC_TAIL) * REC_RATE), REC_RATE);
    // the instruments write to the module's context, buses and reverb: point them at the recording for a moment
    // (all of it synchronous — nothing else runs in between)
    const saved = { ctx, reverb, menuBus, battleBus, sfxBus, sfxSend, musicSend };
    try {
      const out = off.createGain(); out.connect(off.destination);
      const rv = off.createConvolver();
      const len = Math.round(REC_RATE * 2);
      const ir = off.createBuffer(2, len, REC_RATE);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
      rv.buffer = ir;
      const wet = off.createGain(); wet.gain.value = 0.35; rv.connect(wet).connect(out);
      ctx = off as unknown as AudioContext; reverb = rv; menuBus = out; battleBus = out; sfxBus = out; sfxSend = rv; musicSend = rv;
      for (let s = 0; s < intro + cycle; s++) play(s, lead + s * STEP);
    } catch {
      return null;
    } finally {
      ({ ctx, reverb, menuBus, battleBus, sfxBus, sfxSend, musicSend } = saved);
    }
    // 0.9.9.9.9.8 (round 5, the owner: "when you press log out on mobile, maybe on pc too, it takes a while to actually log
    // out"): a recording can't be stopped, and a page that is left (log out, a reload, a new language) waited for it to be
    // finished first — ~9 s on a computer, longer on a phone, in the first seconds after the game opens. It is made in
    // steps now: it pauses every 2 s of music and goes on when this page says so — a page being left never does
    const end = (loopEnd + REC_TAIL) - 0.5;
    // 0.9.9.9.9.8 (round 15, the owner: "there are still freezes during gameplay of song lyrics"): and it waits while a song is
    // sung — the game's own music isn't playing then, and the recording (a busy second of a phone's time for each 2 s of
    // music, over and over in the first minute after the game opens) took that time from the song
    const goOn = () => { if (document.body.classList.contains('song-playing')) setTimeout(goOn, 500); else off.resume().catch(() => { /* the page is gone */ }); };
    if (typeof off.suspend === 'function') for (let t = 2; t < end; t += 2) off.suspend(t).then(goOn).catch(() => { /* the page is gone */ });
    let rendered: AudioBuffer;
    try { rendered = await off.startRendering(); } catch { return null; }
    if (!ctx) return null;
    const a = Math.round(loopStart * REC_RATE), b = Math.round(loopEnd * REC_RATE);
    const data = rendered.getChannelData(0);
    for (let i = 0; i < REC_TAIL * REC_RATE && b + i < data.length; i++) data[a + i] += data[b + i]; // the ring-out wraps round
    const buffer = ctx.createBuffer(1, b, REC_RATE);
    buffer.copyToChannel(data.subarray(0, b), 0);
    return { buffer, loopStart: a / REC_RATE, loopEnd: b / REC_RATE };
  };
  // one recording at a time (the menu's first, then the battle's)
  const p = recordQueue.then(run, run);
  recordQueue = p.catch(() => null);
  return p;
}

function strings(notes: number[], at: number, dur: number, bus: AudioNode, level = 0.035, cutoff = 1100) {
  const c = ctx!;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + 0.9);
  g.gain.setValueAtTime(level, at + dur - 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.5);
  lp.connect(g).connect(bus);
  const s = c.createGain(); s.gain.value = 0.5; g.connect(s).connect(musicSend);
  for (const n of notes) for (const d of [-7, 7]) {
    const o = c.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = d;
    o.connect(lp); o.start(at); o.stop(at + dur + 0.6);
  }
}

function flute(n: number, at: number, dur: number, bus: AudioNode, level = 0.045) {
  const c = ctx!;
  const o = c.createOscillator();
  const vib = c.createOscillator(); const vg = c.createGain();
  vib.frequency.value = 5.2; vg.gain.value = 4; vib.connect(vg).connect(o.frequency);
  o.type = 'sine'; o.frequency.value = midi(n);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + Math.min(0.25, dur * 0.3));
  g.gain.setValueAtTime(level * 0.9, at + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bus);
  const s = c.createGain(); s.gain.value = 0.7; g.connect(s).connect(musicSend);
  o.start(at); vib.start(at); o.stop(at + dur + 0.05); vib.stop(at + dur + 0.05);
}

/** A dark brass voice: two detuned saws through a lowpass that opens as the note swells. */
function horn(n: number, at: number, dur: number, bus: AudioNode, level = 0.05) {
  const c = ctx!;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(350, at);
  lp.frequency.linearRampToValueAtTime(1300, at + Math.min(0.5, dur * 0.5));
  lp.frequency.linearRampToValueAtTime(600, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + 0.12);
  g.gain.setValueAtTime(level * 0.85, at + dur * 0.75);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  lp.connect(g).connect(bus);
  const s = c.createGain(); s.gain.value = 0.45; g.connect(s).connect(musicSend);
  for (const d of [-9, 9]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = d;
    o.connect(lp); o.start(at); o.stop(at + dur + 0.05);
  }
}

// ── Menu theme (0.9.9.6): soft and warm — slow pads, a music-box arpeggio, a sparse flute; no drums ──────
/** A soft pad: sine + triangle voices, slow swell, warm lowpass. */
function pad(notes: number[], at: number, dur: number, bus: AudioNode, level = 0.022) {
  const c = ctx!;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.3;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + 1.6);
  g.gain.setValueAtTime(level, at + dur - 1);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 1.2);
  lp.connect(g).connect(bus);
  const s = c.createGain(); s.gain.value = 0.8; g.connect(s).connect(musicSend);
  for (const n of notes) for (const [type, d] of [['sine', -4], ['triangle', 5]] as const) {
    const o = c.createOscillator();
    o.type = type; o.frequency.value = midi(n); o.detune.value = d;
    o.connect(lp); o.start(at); o.stop(at + dur + 1.3);
  }
}
/** (round 7: the fallback - the menu theme of 0.9.9.6, synthesised; the owner's track below is the menu's music now) */
const synthMenuTheme = (() => {
  // F major, two bars a chord: Fmaj7 – Dm9 – B♭maj7 – Csus, Am7 – Dm7 – Gm9 – C (gentle, open voicings)
  const PROG = [
    [41, 57, 60, 64, 69], [38, 57, 60, 64, 65], [34, 57, 62, 65, 69], [36, 55, 60, 65, 67],
    [33, 55, 60, 64, 67], [38, 57, 60, 62, 65], [31, 57, 62, 65, 70], [36, 55, 60, 64, 67],
  ];
  // a sparse flute line (one note per beat at most; 0 = rest), every other time round
  const MELODY = [
    [72, 0, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0], [74, 0, 0, 0, 72, 0, 69, 0, 72, 0, 0, 0, 0, 0, 0, 0],
    [74, 0, 0, 0, 77, 0, 76, 0, 74, 0, 0, 0, 72, 0, 0, 0], [72, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0],
    [76, 0, 0, 0, 79, 0, 77, 0, 76, 0, 0, 0, 72, 0, 0, 0], [74, 0, 0, 0, 77, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0],
    [70, 0, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 67, 0, 0, 0], [67, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  ];
  const ARP = [1, 2, 3, 4, 3, 2, 3, 4]; // chord tones for the music box, one every quarter
  // (two times round make the whole piece: the flute plays every other time — 256 steps, 2 minutes)
  const track = makeTrack(64, () => menuBus, (step, at) => {
    const STEP = track.STEP;
    const bar = Math.floor(step / 16) % PROG.length, inBar = step % 16, chord = PROG[bar];
    const loop = Math.floor(step / (16 * PROG.length));
    if (inBar === 0) {
      pad(chord.slice(1), at, STEP * 16, menuBus);
      tone(midi(chord[0]), at, STEP * 15, { gain: 0.045, bus: menuBus, attack: 0.4 }); // a soft bass
    }
    if (inBar % 2 === 0) {
      const n = chord[ARP[(inBar / 2) % ARP.length]] + 12;
      tone(midi(n), at, 2.2, { type: 'sine', gain: 0.022, bus: menuBus, send: 0.9, attack: 0.004 }); // music box
      if (inBar % 4 === 0) tone(midi(n + 12), at, 1.2, { gain: 0.006, bus: menuBus, send: 0.9, attack: 0.004 }); // its shimmer
    }
    if (loop % 2 === 1) {
      const n = MELODY[bar][inBar];
      if (n) {
        let len = 1;
        while (inBar + len < 16 && MELODY[bar][inBar + len] === 0) len++;
        flute(n, at, STEP * Math.min(len, 6) * 0.95, menuBus, 0.026);
      }
    }
  }, { intro: 0, cycle: 16 * PROG.length * 2 });
  return track;
})();

/**
 * 0.9.9.9.9.9 (round 7, the owner: "there is a new main menu soundtrack, but … it feels like the pacing is too fast … and it is
 * not looped … make it a professional looped soundtrack"): the menu plays the owner's own track now, Temple of Still Waters.
 * Slowed to 90% (81 → 73 beats a minute; Rubber Band's R3 engine, the pitch and the stereo kept) and made a loop where the
 * music repeats itself: 40 bars apart (16.648 s and 148.198 s) it is in the same place, so the first 16.6 s play once and
 * then those 131.55 s go round. The bar before the loop's end is crossfaded into the bar before its start, and a quarter
 * second either side of the jump is the same sound (so it is seamless even where a browser's MP3 decoder starts a few
 * milliseconds early or late). Its own level, -16 LUFS, is brought to the old theme's (-26). Back from a battle it goes on
 * where it was. Without the file (offline before it was ever kept, or a device that can't decode it) the synthesised theme
 * above plays, as before. (The work: D:/DESKTOP/Kanji wizards resources/_claude-work/menu-music.)
 */
const MENU_FILE = { url: '/music/temple-of-still-waters.mp3', loopStart: 16.648, loopEnd: 148.198, gain: 0.31, phrase: 131.55 / 10 }; // (a phrase: four of the loop's forty bars)
function makeFileTrack(f: typeof MENU_FILE, bus: () => GainNode, fallback: ReturnType<typeof makeTrack>) {
  let buffer: AudioBuffer | null = null;
  let loading: Promise<void> | null = null;
  let failed = false, wanted = false;
  let source: AudioBufferSourceNode | null = null;
  let stopTimer: number | undefined;
  /** where it is in the music: the context's time it started, and the offset it started from */
  let startedAt = 0, from = 0, resumeAt = 0;
  const posNow = () => {
    if (!ctx) return 0;
    const p = from + (ctx.currentTime - startedAt), len = f.loopEnd - f.loopStart;
    return p < f.loopEnd ? p : f.loopStart + ((p - f.loopEnd) % len);
  };
  /** (round 12) back after a battle: from the start of the phrase it was in, as a player would take it up again */
  const phraseAt = (p: number) => (p < f.loopStart ? 0 : f.loopStart + Math.floor((p - f.loopStart) / f.phrase + 1e-6) * f.phrase);
  const start = (after = 0) => {
    if (!ctx || !buffer || source) return;
    if (resumeAt > 0) resumeAt = phraseAt(resumeAt);
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true; src.loopStart = f.loopStart; src.loopEnd = f.loopEnd;
    const g = ctx.createGain(); g.gain.value = f.gain;
    src.connect(g).connect(bus());
    // (from silence: the bus swells in as the theme's did)
    const t = ctx.currentTime + 0.05 + after;
    bus().gain.cancelScheduledValues(ctx.currentTime);
    bus().gain.setValueAtTime(0, ctx.currentTime);
    bus().gain.setTargetAtTime(1, t, after ? RISE.slow : resumeAt > 0 ? RISE.quick : 0.5);
    src.start(t, resumeAt);
    startedAt = t; from = resumeAt;
    source = src;
  };
  const load = () => loading ??= (async () => {
    try {
      const res = await fetch(f.url, { priority: 'low' } as RequestInit); // (the game's own files first)
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.arrayBuffer();
      // (a phone decodes it at 32 kHz: 38 MB of sound, not 57)
      const OAC = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
      const rate = matchMedia('(pointer: coarse)').matches ? 32000 : 44100;
      const dec: BaseAudioContext | null = OAC ? new OAC(2, 1, rate) : ctx;
      if (!dec) throw new Error('no audio');
      buffer = await dec.decodeAudioData(data);
      if (wanted) start();
    } catch {
      failed = true;
      if (wanted) fallback.fadeIn();
    }
  })();
  return {
    /** fetched and decoded soon after the sound is unlocked, so it is ready when the menu wants it */
    prepare: () => { if (!failed) void load(); },
    playing: () => !!source && stopTimer === undefined,
    fadeIn(slow = false) {
      if (!ctx) return;
      wanted = true;
      if (failed) { fallback.fadeIn(); return; }
      if (source && stopTimer === undefined) return; // (playing: every tap that opens a screen asks again)
      if (source) { // (fading out: back up)
        clearTimeout(stopTimer); stopTimer = undefined;
        bus().gain.cancelScheduledValues(ctx.currentTime);
        bus().gain.setTargetAtTime(1, ctx.currentTime, slow ? RISE.slow : RISE.quick);
        return;
      }
      if (buffer) start(slow ? AFTER_BATTLE : 0); else void load();
    },
    fadeOut(_slow = false) {
      wanted = false;
      fallback.fadeOut();
      if (!ctx || !source || stopTimer !== undefined) return;
      bus().gain.cancelScheduledValues(ctx.currentTime);
      bus().gain.setTargetAtTime(0, ctx.currentTime, FADE.quick);
      stopTimer = window.setTimeout(() => {
        resumeAt = posNow();
        try { source?.stop(); } catch { /* not started */ }
        source?.disconnect(); source = null;
        stopTimer = undefined;
      }, 2200);
    },
  };
}
const menuTheme = makeFileTrack(MENU_FILE, () => menuBus, synthMenuTheme);

// ── Battle theme: same dark-fantasy world, but tense — driving low strings, war drums, ominous horns ──
const battleTheme = (() => {
  // i – ♭II – i – ♭VII  (Dm – E♭ – Dm – C), then i – VI – iv – V  (Dm – B♭ – Gm – A): the ♭II is the menace
  const PROG = [
    [38, 50, 53, 57], [39, 51, 55, 58], [38, 50, 53, 57], [36, 48, 52, 55],
    [38, 50, 53, 57], [34, 46, 50, 53], [31, 43, 46, 50], [33, 45, 49, 52],
  ];
  // horn calls (one bar each, eighths; 0 = hold/rest) — low and slow
  const HORN = [
    [62, 0, 0, 0, 63, 0, 62, 0], [63, 0, 0, 0, 0, 0, 58, 0], [62, 0, 0, 65, 0, 0, 62, 0], [60, 0, 0, 0, 0, 0, 0, 0],
    [62, 0, 0, 0, 65, 0, 69, 0], [70, 0, 0, 0, 69, 0, 65, 0], [67, 0, 0, 0, 70, 0, 69, 67], [69, 0, 0, 0, 0, 0, 0, 0],
  ];
  // war drums per bar (eighths): big hit, push, double before the bar line
  const DRUM = [1, 0, 0, 0.6, 0.8, 0, 0.5, 0.5];
  const track = makeTrack(100, () => battleBus, (step, at) => {
    const STEP = track.STEP;
    const bar = Math.floor(step / 8) % PROG.length, inBar = step % 8, chord = PROG[bar];
    const loop = Math.floor(step / (8 * PROG.length));
    // driving ostinato: low strings chugging every eighth, accents on 1 and the "and" of 2
    const accent = inBar === 0 || inBar === 3 || inBar === 6;
    for (const n of [chord[0] + 12, chord[1]]) tone(midi(n), at, STEP * 0.8, { type: 'sawtooth', gain: accent ? 0.022 : 0.012, bus: battleBus, attack: 0.005 });
    if (inBar === 0) {
      strings(chord.slice(1), at, STEP * 8, battleBus, 0.022, 800); // dark pad
      tone(midi(chord[0]), at, STEP * 7.5, { gain: 0.09, bus: battleBus, attack: 0.04 }); // sub bass
    }
    const d = DRUM[inBar];
    if (d) {
      tone(inBar === 0 ? 58 : 66, at, 0.5, { gain: 0.2 * d, to: 34, bus: battleBus, attack: 0.003 });
      noise(at, 0.12, 0.05 * d, 900, 'lowpass', battleBus);
    }
    // the first time round is just strings + drums; then the horns enter
    if (loop >= 1) {
      const n = HORN[bar][inBar];
      if (n) {
        let len = 1;
        while (inBar + len < 8 && HORN[bar][inBar + len] === 0) len++;
        horn(n - 12, at, STEP * len * 0.97, battleBus);
      }
    }
    // rising tension: a trembling high string over the second half of every other loop
    if (loop % 2 === 1 && bar >= 4) tone(midi(chord[2] + 24 + (bar === 7 ? 1 : 0)), at, STEP * 0.45, { type: 'sawtooth', gain: 0.008, bus: battleBus, send: 0.5, attack: 0.01 });
    // a cymbal swell into every 4th bar
    if (inBar === 4 && bar % 4 === 3) noise(at, STEP * 4, 0.035, 6000, 'highpass', battleBus, true);
  }, { intro: 8 * PROG.length, cycle: 8 * PROG.length * 2 }); // the first time round without horns, then two loops
  return track;
})();

export const isRadioOn = () => prefs.radio;
export const isSfxOn = () => prefs.sfx;
export const getVolumes = () => ({ music: prefs.musicVol, sfx: prefs.sfxVol });

export function setRadio(on: boolean) {
  prefs.radio = on;
  savePrefs();
  ensure();
  if (on && ctx?.state === 'suspended') ctx.resume().catch(() => { /* see unlock() */ });
  syncMusic();
}

export function setSfx(on: boolean) {
  prefs.sfx = on;
  savePrefs();
}

/** Volume sliders (0–1). Turning one up also switches that channel back on. */
export function setMusicVolume(v: number) {
  prefs.musicVol = clamp01(v);
  if (prefs.musicVol > 0) prefs.radio = true;
  savePrefs();
  ensure();
  musicTo(0.05);
  syncMusic();
}

// ── 0.9.9.9.9.9 (round 10, the owner: "when you are doing grammar, or listening to a word pronunciation, it should lower the
// main menu music sound, the music sound should be quieter than the voicing"): while a voice speaks (a word, a grammar
// sentence, Master Fumi, a chess wizard), the music steps back to a quarter and comes back softly after it; in Grammar,
// where sentences are read out all the time, it stays a little lower throughout ──
const DUCKED = 0.25, CALM = 0.55;
let voices = 0, calm = false, unduck = 0, hush = false;
const musicLevel = () => musicGain() * (hush ? 0.06 : voices > 0 ? DUCKED : calm ? CALM : 1);
/** (round 15) a chest is opening: its own sounds have the room to themselves, the music comes back slowly after them */
export function hushMusic(on: boolean) { if (hush === on) return; hush = on; musicTo(on ? 0.25 : 1.1); }
function musicTo(tc: number) {
  if (!ctx) return;
  const t = ctx.currentTime, v = musicLevel();
  musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(v, t, tc);
  const s = (musicSend as GainNode).gain; s.cancelScheduledValues(t); s.setTargetAtTime(v, t, tc);
}
/** a voice starts (true) or has finished (false) - the music ducks under it */
export function duckMusic(on: boolean) {
  if (on) { voices++; clearTimeout(unduck); musicTo(0.05); return; }
  voices = Math.max(0, voices - 1);
  if (voices > 0) return;
  // (back up a moment later: a lesson's next sentence, right after, doesn't pump the music up and down)
  clearTimeout(unduck);
  unduck = window.setTimeout(() => musicTo(0.45), 350);
}
/** a voice that can't say when it has finished (the device's own): ducked for about as long as it takes */
export function duckFor(ms: number) { duckMusic(true); setTimeout(() => duckMusic(false), ms); }
/** Grammar: the music a little lower while you're there */
export function setMusicCalm(on: boolean) { if (calm === on) return; calm = on; musicTo(0.3); }
export const musicDucked = () => voices > 0;
export function setSfxVolume(v: number) {
  prefs.sfxVol = clamp01(v);
  if (prefs.sfxVol > 0) prefs.sfx = true;
  savePrefs();
  ensure();
  if (ctx) { sfxBus.gain.setTargetAtTime(sfxGain(), ctx.currentTime, 0.05); (sfxSend as GainNode).gain.setTargetAtTime(sfxGain(), ctx.currentTime, 0.05); recBus.gain.setTargetAtTime(sfxGain() * REC, ctx.currentTime, 0.05); }
}
/** A short chime so you can hear the effects volume you just picked. */
export function previewSfx() { if (sfxOk()) rec.play(ctx!, recBus, 'correct-2', () => bell(midi(76), ctx!.currentTime, 0.8, 0.18)); }

// ── Ambience: each background has its own occasional sounds (menus only, follows the music volume) ──
let ambBg: string | null = null;
let ambTime: 'day' | 'sunset' | 'night' = 'night';
let ambTimer: number | undefined;

export function setAmbience(bg: string | null, time: 'day' | 'sunset' | 'night') {
  const changed = bg !== ambBg;
  ambBg = bg; ambTime = time;
  if (changed) syncAmbience();
}
function syncAmbience() {
  clearTimeout(ambTimer);
  ambTimer = undefined;
  if (!ctx || !ambBg || !prefs.radio || prefs.musicVol <= 0 || scene !== 'menu' || document.visibilityState !== 'visible') return;
  const next = (first: boolean) => {
    ambTimer = window.setTimeout(() => {
      if (ctx?.state === 'running') ambientCall(ambBg!, ambTime);
      next(false);
    }, (first ? 4_000 : 12_000) + Math.random() * 16_000);
  };
  next(true);
}

function ambientCall(bg: string, time: 'day' | 'sunset' | 'night') {
  const t = ctx!.currentTime + 0.05;
  if (bg === 'forest') time === 'day' ? birds(t) : owl(t);
  else if (bg === 'swamp') frogs(t);
  else if (bg === 'plains') goblins(t);
  else if (bg === 'castle') { clash(t); if (Math.random() < 0.6) clash(t + 0.32 + Math.random() * 0.2); if (Math.random() < 0.25) roar(t + 1.4); }
  else if (bg === 'worldtree') sparkle(t);
}

/** "Hoo — hoo-hoooo": a tawny owl, soft and far away. */
function owl(at: number) {
  const hoot = (t0: number, dur: number, f0: number) => {
    const c = ctx!;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * 0.88, t0 + dur);
    const vib = c.createOscillator(); const vg = c.createGain(); vib.frequency.value = 7; vg.gain.value = 6; vib.connect(vg).connect(o.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f0; bp.Q.value = 2;
    o.connect(bp).connect(g).connect(ambBus);
    const s = c.createGain(); s.gain.value = 0.8; g.connect(s).connect(musicSend);
    o.start(t0); vib.start(t0); o.stop(t0 + dur + 0.05); vib.stop(t0 + dur + 0.05);
  };
  const f0 = 360 + Math.random() * 40;
  hoot(at, 0.32, f0); hoot(at + 0.75, 0.18, f0 * 1.04); hoot(at + 1.0, 0.75, f0 * 1.06);
}
function birds(at: number) {
  for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
    const t = at + i * 0.16 + Math.random() * 0.05, f0 = 2600 + Math.random() * 900;
    tone(f0, t, 0.09, { gain: 0.02, to: f0 * 1.35, bus: ambBus, send: 0.4, attack: 0.005 });
  }
}
/** A few frogs answering each other: "rib-bit". */
function frogs(at: number) {
  const ribbit = (t0: number, k: number) => {
    const c = ctx!;
    for (const [off, len, pitch] of [[0, 0.11, 1], [0.17, 0.14, 1.12]] as const) {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = 190 * k * pitch;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 850 * k; bp.Q.value = 3;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0 + off);
      // the croak is a fast train of pulses
      for (let p = 0; p < len / 0.025; p++) {
        const tp = t0 + off + p * 0.025;
        g.gain.setValueAtTime(0.0001, tp); g.gain.linearRampToValueAtTime(0.05, tp + 0.006); g.gain.linearRampToValueAtTime(0.0001, tp + 0.02);
      }
      o.connect(bp).connect(g).connect(ambBus);
      const s = c.createGain(); s.gain.value = 0.35; g.connect(s).connect(musicSend);
      o.start(t0 + off); o.stop(t0 + off + len + 0.03);
    }
  };
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) ribbit(at + Math.random() * 1.6, 0.85 + Math.random() * 0.5);
}
/** Goblin gibberish and a cackle, from somewhere across the fields. */
function goblins(at: number) {
  const c = ctx!;
  const syll = (t0: number, f0: number, dur: number, formant: number, level = 0.035) => {
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f0 * (0.85 + Math.random() * 0.4), t0 + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = formant; bp.Q.value = 5;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(level, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(bp).connect(g).connect(ambBus);
    const s = c.createGain(); s.gain.value = 0.4; g.connect(s).connect(musicSend);
    o.start(t0); o.stop(t0 + dur + 0.02);
  };
  let t = at;
  const n = 5 + Math.floor(Math.random() * 5);
  for (let i = 0; i < n; i++) { const d = 0.06 + Math.random() * 0.06; syll(t, 520 + Math.random() * 420, d, [700, 1100, 1500, 2100][Math.floor(Math.random() * 4)]); t += d + 0.02; }
  if (Math.random() < 0.7) for (let i = 0; i < 4; i++) syll(t + 0.15 + i * 0.11, 900 + i * 40, 0.07, 1800, 0.04); // "he-he-he-he"
}
/** Steel on steel: a few bright, inharmonic partials and a scrape of noise. */
function clash(at: number) {
  for (const [f0, dur, g] of [[1760, 0.7, 0.035], [2730, 0.55, 0.025], [3980, 0.4, 0.02], [5560, 0.3, 0.012]] as const) {
    const fr = f0 * (0.97 + Math.random() * 0.06);
    tone(fr, at, dur, { gain: g, bus: ambBus, send: 0.6, attack: 0.002 });
  }
  noise(at, 0.07, 0.05, 2600, 'highpass', ambBus);
}
function roar(at: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, at); o.frequency.exponentialRampToValueAtTime(55, at + 1.5);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05, at + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
  o.connect(lp).connect(g).connect(ambBus);
  const s = c.createGain(); s.gain.value = 0.9; g.connect(s).connect(musicSend);
  o.start(at); o.stop(at + 1.7);
}
function sparkle(at: number) {
  const notes = [79, 81, 84, 86, 88, 91];
  for (let i = 0; i < 4; i++) bell(midi(notes[Math.floor(Math.random() * notes.length)]), at + i * 0.18, 1.4, 0.03, ambBus);
}
