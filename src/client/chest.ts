// 0.9.9.9.9.9 (round 14): the chest's scene is a bundle of its own (public/chest3d.js: three.js, the wizard's house, the chest). It is
// fetched and made ready while you look at a banner, kept for as long as you are there (so a chest opens at once), and thrown away when
// you leave. Without WebGL - or with 3D off - the light alone plays.
import type { Ray } from '../shared/gacha';
import { arenaQuality, hasWebgl } from './arena';
import { tr } from './i18n';
import * as audio from './audio';
import * as ui from './ui';

export interface ChestPlay { n: 1 | 10; /** ten chests: the three rays, the lowest first */ rays: Ray[]; /** the light out of the open chest */ top: Ray }
export interface ChestScene { play(p: ChestPlay, onEnd: () => void): void; stop(): void; dispose(): void }
export interface ChestOptions { /** phones and Low: smaller pictures, fewer sparks */ lite: boolean; /** a sound is due; left: seconds until the lid opens */ cue(name: string, ray: Ray | undefined, left: number): void; debug?: boolean }
export interface ChestApi { open(canvas: HTMLCanvasElement, o: ChestOptions): Promise<ChestScene | null> }
/** how long a tap on Open may wait for the room (a slow connection): after it, the light alone */
const PATIENCE = 6000;

let bundle: Promise<ChestApi | null> | null = null;
function load(): Promise<ChestApi | null> {
  bundle ??= new Promise((done) => {
    const s = document.createElement('script');
    s.src = `/chest3d.js?v=${encodeURIComponent(document.documentElement.dataset.v ?? '')}`;
    s.onload = () => done((globalThis as unknown as { KWChest?: ChestApi }).KWChest ?? null);
    s.onerror = () => { bundle = null; s.remove(); done(null); };
    document.head.append(s);
  });
  return bundle;
}
const wanted = () => hasWebgl() && arenaQuality() !== 'off';

let stage: { canvas: HTMLCanvasElement; scene: Promise<ChestScene | null> } | null = null, playing = false;
function prepare() {
  if (stage || !wanted()) return stage;
  const canvas = document.createElement('canvas');
  canvas.className = 'ps-canvas';
  const mine = { canvas, scene: load().then((k) => k?.open(canvas, { lite: arenaQuality() !== 'full', cue: audio.sfx.chest, debug: location.search.includes('debug3d') }) ?? null).catch((e) => { console.warn('chest', e); return null; }) };
  // (it did not come: the next chest asks again)
  void mine.scene.then((s) => { if (!s && stage === mine) stage = null; });
  canvas.addEventListener('webglcontextlost', () => { if (stage === mine) letGo(); });
  return (stage = mine);
}
function letGo() {
  const s = stage; stage = null;
  void s?.scene.then((x) => x?.dispose());
}
export function preloadChest() { prepare(); audio.warmChest(true); }
let near = false;
ui.onScreen((s) => { if (s === 'convene') near = true; else if (!playing) { letGo(); if (near) { near = false; audio.warmChest(false); } } });

/** plays it over the whole screen; true: skipped */
export async function playChest(scr: HTMLElement, p: ChestPlay): Promise<boolean> {
  const skip = document.createElement('button');
  skip.type = 'button'; skip.className = 'pill ps-skip'; skip.textContent = tr('Skip');
  const flash = document.createElement('i');
  flash.className = `ps-flash ${p.top}`;
  scr.replaceChildren(flash, skip);
  playing = true;
  let ducked = false;
  return new Promise<boolean>((done) => {
    let over = false, scene: ChestScene | null = null;
    const end = (skipped: boolean) => {
      if (over) return; over = true;
      removeEventListener('keydown', key);
      flash.classList.add('go');
      setTimeout(() => { scene?.stop(); playing = false; if (ui.currentScreen() !== 'convene') letGo(); done(skipped); }, skipped ? 160 : 420);
    };
    const key = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); end(true); } };
    skip.onclick = (e) => { e.stopPropagation(); end(true); };
    setTimeout(() => { if (!over) addEventListener('keydown', key); }, 400);
    const st = prepare(), flat = () => { if (over) return; scr.classList.add('flat'); audio.sfx.chest('open', p.top, 0); setTimeout(() => end(false), 900); };
    void Promise.race([st?.scene ?? Promise.resolve(null), new Promise<null>((r) => { setTimeout(r, PATIENCE, null); })]).then((s) => {
      if (over) return;
      if (!s || !st) { flat(); return; }
      scene = s; scr.prepend(st.canvas);
      ducked = true; audio.hushMusic(true);
      s.play(p, () => end(false));
    });
  }).then((r) => { if (ducked) audio.hushMusic(false); return r; });
}
