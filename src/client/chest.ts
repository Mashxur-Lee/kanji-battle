// 0.9.9.9.9.9 (round 14): the chest's scene is a bundle of its own (public/chest3d.js: three.js, the wizard's house, the chest), fetched
// when Convene opens. Without WebGL - or with 3D off - the light alone plays.
import type { Ray } from '../shared/gacha';
import { hasWebgl } from './arena';
import { tr } from './i18n';

export interface ChestPlay { n: 1 | 10; /** ten chests: the three rays, the lowest first */ rays: Ray[]; /** the light out of the open chest */ top: Ray }
export interface ChestScene { play(p: ChestPlay, onEnd: () => void): void; skip(): void; dispose(): void }
export interface ChestApi { open(canvas: HTMLCanvasElement): Promise<ChestScene | null> }

let bundle: Promise<ChestApi | null> | null = null;
function load(): Promise<ChestApi | null> {
  bundle ??= new Promise((done) => {
    const s = document.createElement('script');
    s.src = `/chest3d.js?v=${encodeURIComponent(document.documentElement.dataset.v ?? '')}`;
    s.onload = () => done((globalThis as unknown as { KWChest?: ChestApi }).KWChest ?? null);
    s.onerror = () => { bundle = null; done(null); };
    document.head.append(s);
  });
  return bundle;
}
export function preloadChest() { if (hasWebgl()) void load(); }

/** plays it over the whole screen; true: skipped */
export async function playChest(scr: HTMLElement, p: ChestPlay): Promise<boolean> {
  const canvas = document.createElement('canvas');
  canvas.className = 'ps-canvas';
  const skip = document.createElement('button');
  skip.type = 'button'; skip.className = 'pill ps-skip'; skip.textContent = tr('Skip');
  const flash = document.createElement('i');
  flash.className = `ps-flash ${p.top}`;
  scr.replaceChildren(canvas, flash, skip);
  let scene: ChestScene | null = null;
  try { scene = hasWebgl() ? (await (await load())?.open(canvas)) ?? null : null; } catch (e) { console.warn('chest', e); }
  return new Promise((done) => {
    let over = false;
    const end = (skipped: boolean) => {
      if (over) return; over = true;
      removeEventListener('keydown', key);
      flash.classList.add('go');
      setTimeout(() => { scene?.dispose(); done(skipped); }, skipped ? 160 : 420);
    };
    const key = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); end(true); } };
    skip.onclick = (e) => { e.stopPropagation(); end(true); };
    setTimeout(() => addEventListener('keydown', key), 400);
    if (scene) scene.play(p, () => end(false));
    else { scr.classList.add('flat'); setTimeout(() => end(false), 900); }
  });
}
