// Glue between the game screens and the 3D arena (arena3d.ts, loaded on demand as /arena3d.js).
// When 3D is off, unavailable (no WebGL) or the window is small, every function here is a no-op and the
// classic 2D field is used.

import type { ArenaApi, ArenaSetup, FighterArt, Who } from './arena3d';
import type { StaffPreview } from './staffpreview';
import type { GameMode, PlayerId, PlayerView } from '../shared/protocol';
import type { DeckView } from '../shared/deck';
import type { BackgroundId } from '../shared/progress';
import { artUrl, weatherFor, type TimeOfDay } from './backgrounds';
import { dragonSvg } from './wizard';
import { flameColor } from '../shared/progress';
import { uiScale, viewH, viewW } from './zoom';

export type { Who };
const KEY = 'kb:3d';
const GAME_SCREENS = new Set(['battle', 'deck']);

let api: ArenaApi | null = null;
let loading: Promise<ArenaApi | null> | null = null;
let onScreen = false;
let bg: { id: BackgroundId; time: TimeOfDay } = { id: 'forest', time: 'night' };
let pending: Omit<ArenaSetup, 'bgSvg' | 'bgKey' | 'time'> | null = null;

const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
/**
 * 3D needs WebGL. It fills the screen, also on a phone held upright (the view is cropped at the sides and
 * your hand and staff move in to stay on screen). Small screens, touch devices and the "Lite" setting get
 * the lighter version.
 */
export const hasWebgl = () => webgl;
const upright = () => innerWidth <= innerHeight || innerWidth < 560;
export const arenaSupported = () => webgl && (upright() ? innerWidth >= 280 : innerHeight >= 260);
export type ArenaQuality = 'full' | 'lite' | 'off';
const smallOrTouch = () => innerWidth < 900 || innerHeight < 560 || matchMedia('(pointer: coarse)').matches;
export function arenaQuality(): ArenaQuality {
  let v: string | null = null;
  try { v = localStorage.getItem(KEY); } catch { /* private mode */ }
  // (0.9.9.9.6.3: a phone that picked High gets High — it was always turned back to Low on a small touch screen;
  // Low stays the default there, and a phone that can't keep up still drops to Low by itself for the session)
  return v === 'off' ? 'off' : v === 'lite' ? 'lite' : v === 'on' || v === 'full' ? 'full' : smallOrTouch() ? 'lite' : 'full';
}
export const arenaPref = () => arenaQuality() !== 'off';
export function setArenaQuality(q: ArenaQuality) {
  try { localStorage.setItem(KEY, q === 'full' ? 'on' : q); } catch { /* private mode */ }
  if (q === 'off') { deactivate(); return; }
  api?.setLite(q === 'lite');
  if (onScreen) void activate();
}
const wanted = () => arenaPref() && arenaSupported();

/** The arena, only while it is showing (so effects fall back to 2D otherwise). */
export const arena = (): ArenaApi | null => (api && onScreen && wanted() ? api : null);

let bundle: Promise<boolean> | null = null;
/** The 3D bundle (Three.js + the arena + the staff preview), loaded once on demand. */
function loadBundle(): Promise<boolean> {
  bundle ??= new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = `/arena3d.js?v=${encodeURIComponent(document.documentElement.dataset.v ?? '')}`;
    s.onload = () => resolve(true);
    s.onerror = () => { bundle = null; resolve(false); };
    document.head.append(s);
  });
  return bundle;
}
function load(): Promise<ArenaApi | null> {
  if (api) return Promise.resolve(api);
  loading ??= loadBundle().then((ok) => {
    const create = (globalThis as unknown as { KWArena3D?: (c: HTMLCanvasElement, o?: { lite?: boolean }) => ArenaApi | null }).KWArena3D;
    api = ok ? create?.(document.getElementById('arena3d') as HTMLCanvasElement, { lite: arenaQuality() === 'lite' }) ?? null : null;
    if (api && location.search.includes('debug3d')) (globalThis as unknown as { __arena: ArenaApi }).__arena = api; // for testing
    if (!api) loading = null;
    return api;
  });
  return loading;
}
/** Customize → Magic staff: a 3D preview on the given canvas (null without WebGL). */
export async function staffPreview(canvas: HTMLCanvasElement): Promise<StaffPreview | null> {
  if (!webgl || !(await loadBundle())) return null;
  const create = (globalThis as unknown as { KWStaffPreview?: (c: HTMLCanvasElement) => StaffPreview | null }).KWStaffPreview;
  return create?.(canvas) ?? null;
}
/** Customize → Arena / Omnipotence: a second, small 3D arena on the given canvas (null without WebGL). */
export async function arenaPreview(canvas: HTMLCanvasElement): Promise<ArenaApi | null> {
  if (!webgl || !(await loadBundle())) return null;
  const create = (globalThis as unknown as { KWArena3D?: (c: HTMLCanvasElement, o?: { lite?: boolean; preview?: boolean }) => ArenaApi | null }).KWArena3D;
  return create?.(canvas, { lite: arenaQuality() === 'lite', preview: true }) ?? null;
}
/** Start loading early (after login) so the first battle doesn't wait. */
// (0.9.9.9.7.4: not on a phone or tablet — 820 KB of 3D, a WebGL context and every shader compiled, right after login,
// while you're only in the menus: that's when phones lagged. There it comes with the study phase before a battle
// (primeArena), or when Customize needs it.)
export function preloadArena() { if (wanted() && !smallOrTouch()) setTimeout(() => void load(), 1500); }

function deactivate() {
  api?.setActive(false);
  document.body.classList.remove('has-3d');
}
async function activate() {
  if (!wanted()) return;
  // (0.9.9.9.9.2: no wait when it is loaded — a replay jumping to a moment sets the arena up and then turns its
  // fly-in off; set up a moment later, the fly-in came back on every jump)
  const a = api ?? await load();
  if (!a || !onScreen || !wanted()) return;
  if (pending) { a.setup({ ...pending, bgSvg: artUrl(bg.id, bg.time) /* 0.9.9.9.5.1: the painted picture */, bgKey: `${bg.id}-${bg.time}`, time: bg.time, weather: weatherFor(bg.id) /* 0.9.9.9.9.1 */ }); pending = null; }
  document.body.classList.add('has-3d');
  sizeCanvas();
  a.setActive(true);
}

/** The canvas always covers the whole screen, whatever the UI size: under CSS zoom, viewport units
 *  don't scale the same in every browser (at 70% Android Chrome left a strip on the right). */
function sizeCanvas() {
  const c = document.getElementById('arena3d');
  if (!c) return;
  // phones with the battle keyboard: only the space above it (so your staff, combo and flames stay in view)
  const kb = document.body.classList.contains('game-kb') ? (document.getElementById('gameKb')?.getBoundingClientRect().height ?? 0) / uiScale() : 0;
  c.style.width = `${Math.ceil(viewW())}px`;
  c.style.height = `${Math.ceil(viewH() - kb)}px`;
}
addEventListener('resize', () => { if (onScreen) sizeCanvas(); });

/** Called on every screen change. */
export function arenaScreen(screen: string) {
  onScreen = GAME_SCREENS.has(screen);
  if (onScreen) void activate();
  else deactivate();
}

// turning a phone sideways (or resizing the window) switches between the 3D arena and the 2D field
let reflowTimer = 0;
function reflow() {
  clearTimeout(reflowTimer);
  reflowTimer = window.setTimeout(() => {
    if (!onScreen) return;
    if (wanted()) void activate();
    else deactivate();
  }, 250);
}
addEventListener('resize', reflow);
addEventListener('orientationchange', reflow);
screen.orientation?.addEventListener?.('change', reflow);

/** The background the player chose (and the time of day): shown far behind the arena. */
export function setArenaBackground(id: BackgroundId, time: TimeOfDay) { bg = { id, time }; }

/** players' ids → who they are in the arena (for their mouse look) */
const whoById = new Map<string, Who>();
/** Another player's mouse look arrived from the server: their model turns its head. */
/** 0.9.9.7.2: another player typing / writing */
export function arenaTyping(id: string, on: boolean) {
  const who = whoById.get(id);
  if (who) arena()?.typing(who, on);
}
export function arenaLook(id: string, yaw: number, pitch: number) {
  const who = whoById.get(id);
  if (who) arena()?.look(who, yaw, pitch);
}

/**
 * 0.9.9.9.9.8 (round 9): the battle the study phase has already built (primeArena) — the battle screen asks for the same one
 * as it opens, and it was built all over again: every fighter, material and shader anew, a 1-3 s freeze on a phone as the
 * battle began. The same setup is skipped once (the next battle, a rematch, builds its own).
 */
let primedKey: string | null = null;
const setupKey = (s: Omit<ArenaSetup, 'bgSvg' | 'bgKey' | 'time'>) => JSON.stringify([s.layout, s.me, s.opp, s.allies, s.boss?.id ?? null, bg.id, bg.time]);
function configure(s: Omit<ArenaSetup, 'bgSvg' | 'bgKey' | 'time'>) {
  whoById.clear();
  if (s.opp) whoById.set(s.opp.id, 'opp');
  for (const a of s.allies) whoById.set(a.id, `ally:${a.id}`);
  if (primedKey !== null && primedKey === setupKey(s)) { primedKey = null; pending = null; if (api && onScreen && wanted()) void activate(); return; }
  primedKey = null;
  pending = s;
  if (api && onScreen && wanted()) void activate();
}

/** Reading / Writing / Rapid / Boss: you, the opponent (or the dragon and your party). */
export function arenaForBattle(mode: GameMode, players: PlayerView[], you: PlayerId) { configure(battleSetup(mode, players, you)); }
function battleSetup(mode: GameMode, players: PlayerView[], you: PlayerId): Omit<ArenaSetup, 'bgSvg' | 'bgKey' | 'time'> {
  const me = players.find((p) => p.id === you);
  const others = players.filter((p) => p.id !== you);
  const art = (p: PlayerView): FighterArt => ({ id: p.id, name: p.name, character: p.avatar, flame: flameColor(p.flame), staff: p.staff, pose: p.pose, bot: !!p.bot });
  return {
    layout: 'battle',
    me: me ? art(me) : { id: you, character: 'wizard' },
    opp: mode === 'boss' || !others[0] ? null : art(others[0]),
    allies: mode === 'boss' ? others.map(art) : [],
    boss: mode === 'boss' ? { id: 'boss', svg: dragonSvg() } : null,
  };
}

/**
 * 0.9.9.9.7.3: the study phase: the coming battle's arena is built and drawn once, unseen, so the battle's first frames
 * are quick and its fly-in fits in the 3-2-1 (built only as the battle began, the fly-in ran on into the fight).
 */
export function primeArena(mode: GameMode, players: PlayerView[], you: PlayerId) {
  if (!wanted() || onScreen) return;
  const want = battleSetup(mode, players, you), key = setupKey(want);
  if (primedKey === key || (pending && setupKey(pending) === key)) return; // (round 13: a room says who is in it again and again: built once)
  configure(want);
  const s = pending;
  void load().then(async (a) => {
    if (!(a && s && !onScreen && pending === s)) return;
    if (!await a.prime({ ...s, bgSvg: artUrl(bg.id, bg.time), bgKey: `${bg.id}-${bg.time}`, time: bg.time, weather: weatherFor(bg.id) })) return;
    if (onScreen || pending !== s) return; // (a battle got here first and set up its own)
    pending = null; primedKey = setupKey(s); // (round 9: built — the battle screen's same request is skipped)
  });
}

let deckKey = '';
/** Deck Duel: you and the opponent as your heroes (set again when the heroes are picked). */
export function arenaForDeck(v: DeckView) {
  const me = v.players.find((p) => p.id === v.you);
  const opp = v.players.find((p) => p.id !== v.you);
  const key = `${me?.id}:${me?.character}:${me?.staff}:${me?.pose}:${opp?.id}:${opp?.character}:${opp?.staff}:${opp?.pose}`;
  if (key === deckKey && (!api || pending === null)) return;
  deckKey = key;
  configure({
    layout: 'deck',
    me: { id: v.you, name: me?.name, character: me?.character ?? 'wizard', flame: flameColor(me?.flame), staff: me?.staff, pose: me?.pose },
    opp: opp ? { id: opp.id, name: opp.name, character: opp.character ?? 'wizard', flame: flameColor(opp.flame), staff: opp.staff, pose: opp.pose } : null,
    allies: [],
    boss: null,
  });
}
export const resetArenaDeck = () => { deckKey = ''; };
