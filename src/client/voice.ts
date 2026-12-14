// Spoken pronunciation of a word after a correct cast.
//
// Source: the browser's own Japanese text-to-speech (Web Speech API). It covers every word in the game,
// needs no audio files and has no licensing questions. Open recordings (Kanji alive, Lingua Libre)
// only cover a small part of our 6,600 words. A male voice is preferred when the device has one
// (Windows: Ichiro / Keita, Apple: Otoya / Hattori …); otherwise the default Japanese voice is pitched
// down. We speak the kana reading, so the voice can't pick a wrong reading for the kanji.

import { playWord } from './wordvoice';
import { duckFor, duckMusic } from './audio';
const KEY = 'kb:voice';
/** 0.9.9.9.9.9 (round 10): the music ducks while it speaks - until the device says it has finished (or about as long as it takes) */
function ducked(u: SpeechSynthesisUtterance, text: string) {
  duckMusic(true);
  let over = false;
  const end = () => { if (!over) { over = true; duckMusic(false); } };
  u.addEventListener('end', end); u.addEventListener('error', end);
  setTimeout(end, 2000 + [...text].length * 250); // (some browsers never say)
}
/** the Android app's voice says nothing when it's done: about as long as the words take */
const androidDuck = (text: string) => duckFor(Math.min(12_000, 700 + [...text].length * 170));
type Prefs = { on: boolean; vol: number };
const prefs: Prefs = (() => { try { return { on: true, vol: 0.9, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { on: true, vol: 0.9 }; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode */ } };

const MALE = /ichiro|keita|otoya|hattori|daichi|naoki|takumi|male|男/i;
const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
let voice: SpeechSynthesisVoice | null = null;
let male = false;

function pick() {
  if (!synth) return;
  const ja = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ja'));
  const m = ja.find((v) => MALE.test(v.name));
  voice = m ?? ja.find((v) => v.localService) ?? ja[0] ?? null;
  male = !!m;
}
if (synth) { pick(); synth.addEventListener?.('voiceschanged', pick); }

// 0.9.9.4: the Android app's WebView has no speechSynthesis — it lends Android's text-to-speech instead
interface AndroidVoice { speak(text: string, rate: number, pitch: number): boolean; canSpeak(): boolean; /** 0.9.9.9.5.5 */ installVoice?(): void }
const android = (window as { KWAndroid?: AndroidVoice }).KWAndroid ?? null;
const androidSay = (kana: string) => { try { return !!android?.canSpeak() && android.speak(kana, 0.95, 0.85); } catch { return false; } };

export const voiceAvailable = () => !!synth || !!android;
/** 0.9.9.9.5.5: in the Android app — 'ready' (Android's voice speaks Japanese), 'missing' (it can't yet); null on the web */
export const androidVoice = (): 'ready' | 'missing' | null => { if (!android) return null; try { return android.canSpeak() ? 'ready' : 'missing'; } catch { return 'missing'; } };
/** the app opens Android's screen to download the Japanese voice (false: an app from before 0.9.9.9.5.5) */
export const installAndroidVoice = (): boolean => { try { if (!android?.installVoice) return false; android.installVoice(); return true; } catch { return false; } };
/** what to tell someone with no Japanese voice in their browser: where their system adds one */
export function voiceHelp(): string {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android: Settings → System → Languages → Text-to-speech → the gear by "Speech Recognition & Synthesis" (Google) → Install voice data → Japanese. Then reload this page.';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone / iPad: Settings → Accessibility → Spoken Content → Voices → Japanese → download a voice (e.g. Kyoko). Then reload this page.';
  if (/Mac OS X/i.test(ua)) return 'Mac: System Settings → Accessibility → Spoken Content → System voice → Manage Voices… → Japanese → download one. Then restart the browser.';
  if (/Windows/i.test(ua)) return 'Windows: Settings → Time & language → Speech → Manage voices → Add voices → Japanese. Then restart the browser (Edge and Chrome both use it).';
  return 'Add a Japanese voice in your system\'s speech / text-to-speech settings, then restart the browser.';
}
export const getVoicePrefs = () => ({ ...prefs, name: voice?.name ?? null, male });
export function setVoiceVolume(v: number) { prefs.vol = Math.max(0, Math.min(1, v)); prefs.on = prefs.vol > 0; save(); }

/** Say a word (kana reading). Kana-only or romaji strings: pass the kana. */
export function say(kana: string) {
  if (android && prefs.on && prefs.vol > 0) { if (androidSay(kana)) androidDuck(kana); return; }
  if (!synth || !prefs.on || prefs.vol <= 0 || document.visibilityState !== 'visible') return;
  if (!voice) pick();
  if (!voice && !synth.getVoices().length) return; // no Japanese voice on this device
  const u = new SpeechSynthesisUtterance(kana);
  u.lang = 'ja-JP';
  if (voice) u.voice = voice;
  u.rate = 0.95;
  u.pitch = male ? 1 : 0.6; // no male voice installed: lower the default one
  u.volume = prefs.vol;
  synth.cancel();
  ducked(u, kana);
  synth.speak(u);
}

/**
 * Say the word and resolve when it has been said (so the success chime can follow it). Resolves at once
 * when there's no voice or it's switched off; never waits longer than the word could take.
 */
export function speak(kana: string): Promise<void> {
  if (android && prefs.on && prefs.vol > 0 && document.visibilityState === 'visible') {
    if (!androidSay(kana)) return Promise.resolve();
    androidDuck(kana);
    return new Promise((done) => setTimeout(done, Math.min(2600, 500 + [...kana].length * 220)));
  }
  if (!synth || !prefs.on || prefs.vol <= 0 || document.visibilityState !== 'visible') return Promise.resolve();
  if (!voice) pick();
  if (!voice && !synth.getVoices().length) return Promise.resolve();
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(kana);
    u.lang = 'ja-JP';
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.pitch = male ? 1 : 0.6;
    u.volume = prefs.vol;
    let finished = false;
    const end = () => { if (!finished) { finished = true; done(); } };
    u.onend = end; u.onerror = end;
    setTimeout(end, Math.min(2600, 500 + [...kana].length * 220)); // some browsers never fire onend
    synth.cancel();
    ducked(u, kana);
    synth.speak(u);
  });
}

/**
 * 0.9.9.9.9.7 (round 4): a word you cast, said by the character you play as (its VOICEVOX clip, wordvoice.ts) — the
 * device's voice when the clip isn't there in time
 */
export async function speakWord(kana: string): Promise<void> {
  if (!prefs.on || prefs.vol <= 0 || document.visibilityState !== 'visible') return;
  duckMusic(true); // (round 10: the music steps back while the word is said)
  try {
    if (await playWord(kana, prefs.vol)) return;
    return await speak(kana);
  } finally { duckMusic(false); }
}

/** 0.9.9.9.9.6 (round 4): a chess wizard says its line in its own voice (its rate and pitch); kana, so the reading is right */
/** 0.9.9.9.9.6 (round 6): a recorded line (a chess wizard's own voice); if it can't play, `fallback` (the device's voice) */
let clip: HTMLAudioElement | null = null;
/** (0.9.9.9.9.7 round 3: resolves when the clip has finished — or at once if it can't play — so the next one waits for it) */
export function playClip(url: string, fallback: () => void): Promise<void> {
  if (!prefs.on || prefs.vol <= 0 || document.visibilityState !== 'visible') return Promise.resolve();
  try { clip?.pause(); } catch { /* fine */ }
  synth?.cancel();
  const a = new Audio(url);
  a.volume = Math.max(0, Math.min(1, prefs.vol));
  clip = a;
  duckMusic(true); // (round 10: a lesson's sentence, Master Fumi, a chess wizard - over the music, not under it)
  return new Promise<void>((done) => {
    let fell = false;
    const fall = () => { if (fell || clip !== a) return done(); fell = true; fallback(); setTimeout(done, 1500); };
    a.onerror = fall;
    a.onended = () => done();
    a.onpause = () => { if (!a.ended) done(); }; // (another clip took over)
    void a.play().catch(fall);
  }).finally(() => duckMusic(false));
}
export function speakAs(kana: string, rate: number, pitch: number) {
  if (!prefs.on || prefs.vol <= 0 || document.visibilityState !== 'visible') return;
  if (android) { try { if (android.canSpeak() && android.speak(kana, rate, pitch)) androidDuck(kana); } catch { /* no voice */ } return; }
  if (!synth) return;
  if (!voice) pick();
  if (!voice && !synth.getVoices().length) return;
  const u = new SpeechSynthesisUtterance(kana);
  u.lang = 'ja-JP';
  if (voice) u.voice = voice;
  u.rate = rate;
  u.pitch = Math.max(0, Math.min(2, pitch * (male ? 1 : 0.85)));
  u.volume = prefs.vol;
  synth.cancel();
  ducked(u, kana);
  synth.speak(u);
}
