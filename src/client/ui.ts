import { CLASH_LEVELS, clashLevels, cleanClashLevel } from '../shared/clashlevels';
import { exampleFor } from './examples';
import { TIERS, type RankView } from '../shared/ranked';
import { locale, tr } from './i18n';
import { levelBar } from './levelbar';
import { screenIn } from './motion';
import { knowPlayer } from './mentions';
import { viewH, viewW, zrect } from './zoom';
import { injectBorderStyles } from './borders';
injectBorderStyles(); // 0.9.9.9.6.1: the league frames (drawn, as a style sheet)
import { showStrokeCompare, showStrokeOrder } from './strokes';
import type { SavedReplay } from './api';
import {
  LEVEL_LABEL, LEVELS, MODE_LABEL, MODES, isKanaLevel, type AdminUserRow, type AnswerMode, type BossView, type GameMode, type GameOverReason,
  type Level, type MatchSummary, type PlayerId, type PlayerStats, type PlayerView, type PublicProfile, type PlayerStatus, type PublicUser, type StudyItem, type Avatar,
} from '../shared/protocol';
import { avatarSvg, dragonSvg, heroSvg } from './wizard';
import { arena as arena3d, arenaForBattle } from './arena';
import { setStarred } from './stars';
import { toRomaji } from '../shared/kana';
import { borderOf, flameColor, flameShades, isKanaBeginner, leagueIn, levelProgress, levelXp } from '../shared/progress';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Tiny element helper. Always textContent — names are untrusted. */
function h(tag: string, cls = '', text?: string | number, attrs: Record<string, string> = {}): HTMLElement {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}
const append = (parent: HTMLElement, ...kids: Array<HTMLElement | string>) => { parent.append(...kids); return parent; };

const SCREENS = ['auth', 'menu', 'queue', 'admin', 'private', 'modes', 'lobby', 'prep', 'battle', 'results', 'study', 'review', 'quiz', 'passage', 'customize', 'deck', 'history', 'progress', 'daily', 'friends', 'dict', 'kana', 'kanaplay', 'quizzes', 'inbox', 'games', 'chess', 'grammar', 'clash', 'songs', 'gquiz', 'convene', 'shop'] as const; // (0.9.9.9.9.8 round 10: the Grammar quiz)
export type Screen = (typeof SCREENS)[number];
/** (0.9.9.9.9.3: every listener — there was room for one, and the navigation's was replaced by main's) */
const screenListeners: Array<(s: Screen) => void> = [];
/**
 * 0.9.9.7.3: the loading screen in index.html (it covers the page from the first moment) fades out.
 * 0.9.9.9.9.8 (round 9, the owner: "when you first time launch a game on mobile … it freezes and has very low fps, but after
 * around 5 10 seconds it gets fixed … can you then make the loading screen?"): it stays until the page can run smoothly —
 * the fonts in, the pictures on screen decoded, and six frames in a row drawn in under 34 ms (at most 4.5 s more). On a
 * phone the first seconds were spent drawing the menu (its painted backgrounds decoded, laid out, painted): 3 fps, then
 * 30, while it looked ready. `now`: at once (the server is asleep — its own waking-up screen comes next).
 */
let bootHiding = false;
/** 0.9.9.9.9.9 (round 10): the intro plays through - the ring, 漢字 written, the name - before it opens out (ms from its first frame) */
const INTRO_MS = 2400;
/** when the intro began to move (its animations' start; the page's CSS can come late on a slow connection) */
function introStart(b: HTMLElement): number {
  try {
    const ts = (b.getAnimations?.({ subtree: true }) ?? []).map((a) => a.startTime).filter((t): t is number => typeof t === 'number');
    return ts.length ? Math.min(...ts) : performance.now();
  } catch { return performance.now(); }
}
// (round 10) a window that opens by itself while the intro plays (What's new, "Add your email") would stand in front of the
// ring: the intro opens out at once instead
const bootWatch = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => { if (document.querySelector('dialog[open]')) hideBootScreen(true); });
if (bootWatch && document.getElementById('bootScreen')) bootWatch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
export function hideBootScreen(now = false) {
  const b = document.getElementById('bootScreen');
  if (!b || b.classList.contains('out')) return;
  const out = () => {
    if (b.classList.contains('out')) return;
    bootWatch?.disconnect();
    // (round 10: the screen behind settles into place as the ring opens out - style.css, body.boot-reveal. Round 12: the logo
    // first flies to that screen's own logo, and the screen comes up as it lands)
    const flies = flyLogo(b), after = flies ? FLY_MS * 0.55 : 0;
    b.classList.add('out');
    setTimeout(() => { document.body.classList.add('boot-reveal'); document.dispatchEvent(new Event('kw:opened')); }, after); // (the menu's music comes in with it: audio.ts)
    setTimeout(() => document.body.classList.remove('boot-reveal'), after + 1500);
    setTimeout(() => b.remove(), after + 900);
  };
  if (now) return out();
  if (bootHiding) return;
  bootHiding = true;
  const played = new Promise<void>((r) => setTimeout(r, Math.max(0, introStart(b) + INTRO_MS - performance.now())));
  void Promise.all([whenSmooth(4500), played]).then(out, out);
}
/**
 * 0.9.9.9.9.9 (round 12, the owner: "can you make the logo smoothly go to the main menu position, like transition and then main
 * menu just appears"): the opening's logo doesn't fade: it flies, whole, to the logo of the screen behind (the menu's, the
 * sign-in page's - the same drawing), and the screen appears round it as it lands
 */
const FLY_MS = 720; // (style.css: .boot-screen.fly)
function flyLogo(b: HTMLElement): boolean {
  const to = [...document.querySelectorAll<SVGElement>('.screen:not([hidden]) .kwlogo')].find((x) => x.getBoundingClientRect().width > 0);
  const ink = b.querySelector<HTMLElement>('.boot-ink'), name = b.querySelector<HTMLElement>('.boot-name');
  if (!to || !ink || !name) return false;
  // (all measured before anything moves: measuring in between would put the first one there at once, without its flight)
  // (round 14: in the window's own pixels - the opening undoes the interface's scale, style.css)
  const t = to.getBoundingClientRect(), i = ink.getBoundingClientRect(), n = name.getBoundingClientRect(), h = t.width * 137 / 192;
  if (t.top < 0 || t.top + h > innerHeight) return false;
  const move = (el: HTMLElement, r: DOMRect, top: number) => { el.style.transform = `translate(${t.left - r.left}px, ${top - r.top}px) scale(${t.width / r.width})`; };
  b.classList.add('fly'); document.body.classList.add('boot-fly');
  move(ink, i, t.top); move(name, n, t.top + h * 122 / 137);
  setTimeout(() => document.body.classList.remove('boot-fly'), FLY_MS + 40);
  return true;
}
async function whenSmooth(maxMs: number) {
  const start = performance.now();
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  try { await Promise.race([document.fonts?.ready, wait(1500)]); } catch { /* fine */ }
  const seen = [...document.querySelectorAll<HTMLImageElement>('img')].filter((i) => !i.complete || i.offsetParent).slice(0, 40);
  try { await Promise.race([Promise.allSettled(seen.map((i) => i.decode())), wait(2000)]); } catch { /* fine */ }
  await new Promise<void>((res) => {
    let good = 0, last = performance.now();
    const tick = (t: number) => {
      const d = t - last; last = t;
      good = d < 34 ? good + 1 : 0;
      if (good >= 6 || performance.now() - start > maxMs) res(); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
export const onScreen = (fn: (s: Screen) => void) => { screenListeners.push(fn); };
export const currentScreen = () => SCREENS.find((s) => !$(s).hidden);
/**
 * 0.9.9.9.6.4: Messages opened from a room's lobby — you're still in the room. Its updates (someone picks a level)
 * no longer pull you back to the lobby, and Messages' back button returns there (it used to go to the menu with
 * the room still open behind it).
 */
let lobbyAside = false;
export const setLobbyAside = (on: boolean) => { lobbyAside = on; };
export const isLobbyAside = () => lobbyAside && currentScreen() === 'inbox';
/**
 * 0.9.9.9.9.8 (round 15, the owner: "when you start a online queue and press accept it shows you private lobby for a brief
 * second, then starts the match"): a room from the queue (and the AI game while you wait) starts by itself, so its lobby
 * is passed by — "Player found - Starting…" stays until the game is up; the lobby shows only if the game hasn't started
 * when the hold runs out (a game that never came)
 */
let lobbyHoldUntil = 0, lobbyHoldTimer = 0;
export const holdLobby = (ms: number) => { lobbyHoldUntil = ms > 0 ? Date.now() + ms : 0; clearTimeout(lobbyHoldTimer); };
export const lobbyHeld = () => Date.now() < lobbyHoldUntil;
export const show = (screen: Screen) => {
  if (screen !== 'inbox') lobbyAside = false;
  if (screen !== 'queue' && lobbyHoldUntil) holdLobby(0); // (round 15: the game is up — or you went elsewhere)
  // 0.9.9.9.6.2: showing the screen you're already on (the lobby, after every room update — picking a level) stays
  // where you are: no jump to the top, no replayed entrance
  const again = currentScreen() === screen;
  SCREENS.forEach((s) => ($(s).hidden = s !== screen));
  document.body.dataset.screen = screen; // 0.9.9.4.4.3: the background dims behind the menus (style.css)
  hideBootScreen(); // 0.9.9.7.3: the first real screen is up
  if (!again) {
    scrollTo(0, 0);
    screenIn(screen); // 0.9.9.9.5: fades in, its parts rise one after another
  }
  for (const fn of screenListeners) fn(screen);
};

// 0.9.9.4.3: a menu error goes away by itself (it used to stay for days)
// 0.9.9.9.9.6 (round 5): an error is a window now (signed in on another device, a room that's gone…) — red text under
// the menu's cards went unseen (the owner: "it should appear as a window")
let lastError = '';
export const setError = (text: string) => {
  $('error').textContent = '';
  if (!text || text === lastError) return;
  lastError = text;
  void alertBox('Something needs your attention', text).then(() => { lastError = ''; });
};

const secs = (ms: number) => (ms / 1000).toFixed(1) + 's';
const clockText = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const levelsText = (levels: Level[]) => levels.map((l) => LEVEL_LABEL[l]).join(' + ');

// ── countdowns (one per slot, driven by requestAnimationFrame) ──────────────
const timers = new Map<string, number>();
// 0.9.9.7: a paused game freezes every countdown on screen (the server's clock stands still too)
let pauseAt: number | null = null, pausedFor = 0;
/** 0.9.9.9.9.1: a replay's own clock (its position): the countdowns stop with it, run fast at 2× and jump with it */
let clockSrc: (() => number) | null = null;
export function setClockSource(f: (() => number) | null) { clockSrc = f; }
const clockNow = () => (clockSrc ? clockSrc() : (pauseAt ?? performance.now()) - pausedFor);
export function setClocksPaused(on: boolean) {
  if (on && pauseAt === null) pauseAt = performance.now();
  else if (!on && pauseAt !== null) { pausedFor += performance.now() - pauseAt; pauseAt = null; }
}
export function countdown(slot: string, durationMs: number, onFrame: (leftMs: number, frac: number) => void, totalMs = durationMs) {
  stopCountdown(slot);
  const end = clockNow() + durationMs;
  const tick = () => {
    const left = Math.max(0, end - clockNow());
    onFrame(left, totalMs > 0 ? left / totalMs : 0);
    if (left > 0) timers.set(slot, requestAnimationFrame(tick));
  };
  tick();
}
/**
 * A big round turn timer (seconds in a ring that empties), red and pulsing in the last `warnMs`.
 * Used for the answer window in battles and for the turn / cast clock in Deck Duel.
 */
export function bigTimer(slot: string, el: HTMLElement, leftMs: number, totalMs: number, warnMs = 5000) {
  if (!el.querySelector('.tt-fg')) el.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="tt-bg" cx="22" cy="22" r="19"/><circle class="tt-fg" cx="22" cy="22" r="19"/></svg><b></b>';
  const fg = el.querySelector<SVGCircleElement>('.tt-fg')!, b = el.querySelector('b')!;
  el.hidden = false;
  let shown = -1;
  countdown(slot, leftMs, (left, frac) => {
    const s = Math.ceil(left / 1000);
    if (s !== shown) { shown = s; b.textContent = String(s); }
    fg.style.strokeDashoffset = String(119.4 * (1 - Math.max(0, Math.min(1, frac))));
    el.classList.toggle('low', left > 0 && left <= warnMs);
    el.classList.toggle('out', left <= 0);
  }, totalMs);
}
export function hideTimer(slot: string, el: HTMLElement) { stopCountdown(slot); el.hidden = true; el.classList.remove('low', 'out'); }

export function stopCountdown(slot?: string) {
  for (const [k, id] of timers) if (!slot || k === slot) { cancelAnimationFrame(id); timers.delete(k); }
}

// ── connection bars ─────────────────────────────────────────────────────────
const rtts = new Map<string, number | null>();
/** 3 green bars = good (<150 ms), 2 yellow = medium (<400 ms), 1 red = poor, grey = offline. */
export function netQuality(rtt: number | null | undefined): 0 | 1 | 2 | 3 {
  if (rtt === null || rtt === undefined) return 0;
  return rtt < 150 ? 3 : rtt < 400 ? 2 : 1;
}
function paintNet(el: HTMLElement) {
  const rtt = rtts.get(el.dataset.net ?? '');
  const q = netQuality(rtt);
  el.className = `net q${q}`;
  el.title = rtt == null ? 'Connection: offline / measuring…' : `Connection: ${['', 'poor', 'medium', 'good'][q]} (${rtt} ms)`;
}
export function netBars(playerId: string): HTMLElement {
  const el = h('span', 'net');
  el.dataset.net = playerId;
  el.innerHTML = '<i></i><i></i><i></i>';
  paintNet(el);
  return el;
}
export function setNet(map: Record<string, number | null>) {
  for (const [id, rtt] of Object.entries(map)) rtts.set(id, rtt);
  document.querySelectorAll<HTMLElement>('.net[data-net]').forEach(paintNet);
}

// ── top bar ──────────────────────────────────────────────────────────────────
export interface ProfileView { xp: number; level: number; crit: number; learned: number; learnedToday?: number; wins?: number; losses?: number; pic?: string | null; streak?: number; bestStreak?: number; unlocks?: string[]; badges?: string[]; border?: string }
/** The CSS class of an avatar border (0.9.9.3; '' for none). */
// (0.9.9.9.6.2: a saved border that no longer exists — the old level borders — shows as none; the N5–N1 league
// frames are square paintings, "fr" — the picture in them becomes a rounded square)
export const borderCls = (b?: string | null) => {
  const id = borderOf(b);
  return id !== 'none' ? ` bd bd-${id}${FRAMED.has(id) ? ' bd-fr' : ''}` : '';
};
const FRAMED = new Set(['lg-n5', 'lg-n4', 'lg-n3', 'lg-n2', 'lg-n1']);
/** A round profile picture (or nothing). */
export function picEl(url: string | null | undefined, cls = 'pic', border?: string | null): HTMLElement | '' {
  if (!url) return '';
  const img = h('img', cls + borderCls(border), undefined, { src: url, alt: '', loading: 'lazy', decoding: 'async' }) as HTMLImageElement;
  img.onerror = () => img.remove();
  // 0.9.9.9.6.2: a picture can't carry a frame drawn over it (no ::before on an <img>) — a league frame wraps it
  if (border && borderOf(border).startsWith('lg-')) {
    const wrap = h('span', `${cls} pic-wrap${borderCls(border)}`);
    img.className = 'pic fill';
    img.onerror = () => wrap.remove();
    wrap.append(img);
    return wrap;
  }
  return img;
}
/**
 * 0.9.9.9.8: a profile picture, or a circle with the first letter of the name when there is none (or it can't load)
 * — the lobby showed nothing at all for a player without a picture, while the friends list showed their letter
 */
/**
 * 0.9.9.9.9.8 (round 9): a player's picture wherever they show — their own picture; a bot (no account), its character as a
 * portrait (staff in hand); anyone else, the first letter of their name. The battle showed nobody's picture but an uploaded one.
 */
export function playerPic(p: { pic?: string | null; name: string; border?: string | null; bot?: string | null; ai?: boolean; avatar?: string; staff?: string }, cls = 'pic'): HTMLElement {
  if (p.pic) return picOrLetter(p.pic, p.name, cls, p.border);
  if (p.bot && !p.ai) {
    const s = h('span', `${cls} pic-bot${borderCls(p.border)}`, undefined, { 'aria-hidden': 'true' });
    s.innerHTML = avatarSvg((p.avatar ?? 'wizard') as Avatar, 'opp', p.staff);
    return s;
  }
  return picOrLetter(null, p.name, cls, p.border);
}
export function picOrLetter(url: string | null | undefined, name: string, cls = 'pic', border?: string | null): HTMLElement {
  const letter = () => h('span', `${cls} pic-letter${borderCls(border)}`, (name.trim()[0] ?? '?').toUpperCase(), { 'aria-hidden': 'true' });
  const pic = picEl(url, cls, border);
  if (!pic) return letter();
  const img = pic instanceof HTMLImageElement ? pic : pic.querySelector('img');
  if (img) img.onerror = () => pic.replaceWith(letter());
  return pic;
}
/** 0.9.9.9.9: watching someone else's game (a friend's, a replay): "You" is them — their name */
const watchingNow = () => !!document.body.dataset.watch;
const youLabel = (players: PlayerView[], you: PlayerId) => (watchingNow() ? players.find((p) => p.id === you)?.name ?? 'You' : 'You');
/** 0.9.9.9.9: how many are watching your game (under the clock; nothing when no one is) */
export function setWatchers(n: number) {
  const c = $('battleClock');
  c.dataset.watchers = n > 0 ? (n === 1 ? tr('1 watching') : tr(`${n} watching`)) : '';
}
/** 0.9.9.9.9: a ranked match moved your rating — next to the XP */
export function showRating(r: { before: number; after: number; games: number }) {
  const d = r.after - r.before;
  const el = h('span', `rating-change ${d >= 0 ? 'up' : 'down'}`, `${d >= 0 ? '+' : ''}${d} ${tr('rating')} · ${r.after}`);
  if (r.games < 5) el.append(h('small', '', ` (${tr('Placement')} ${r.games}/5)`));
  $('xpLine').hidden = false;
  $('xpLine').append(el);
}
/** 0.9.9.9.9: a ranked chip — the tier's colour and name and the rating, or the placement games so far */
export function rankChip(r: RankView | undefined | null, withRating = true): HTMLElement | null {
  if (!r || (!r.tier && !r.games)) return null;
  const t = TIERS.find((x) => x.id === r.tier) ?? null;
  const c = h('span', `rank-chip${t ? ` rk-${t.id}` : ' rk-placement'}`);
  if (t) c.style.setProperty('--rk', t.color);
  c.append(h('i', 'rk-crest', undefined, { 'aria-hidden': 'true' }), h('span', '', t ? tr(t.name) : `${tr('Placement')} ${r.placement ?? 0}/5`));
  if (t && withRating) c.append(h('b', '', String(r.rating)));
  c.title = tr('Ranked: 1v1 games from the online queue');
  return c;
}
/** 0.9.9.9.6.8: filming the trailer (localStorage kb:filming = 1): no screen shake */
const filming = () => { try { return localStorage.getItem('kb:filming') === '1'; } catch { return false; } };
let beginnerFlag = false;
/** A hiragana beginner: only かな until "I've mastered hiragana" is ticked in Settings. */
export const kanaBeginner = () => beginnerFlag;
export const BEGINNER_LOCK = 'Master the basic hiragana in Kana first (or tick "I\'ve mastered hiragana" in Settings)';
/** Locks a level chip a beginner can't pick yet (everything but かな). */
export const levelLock = (lv: string) => (beginnerFlag && !isKanaLevel(lv) ? BEGINNER_LOCK : undefined); // 0.9.9.4.2: katakana is open to beginners too

/** Your badges under your name in the profile pop-up. */
export function setBadges(ids: readonly string[] | undefined) { $('ppBadges').replaceChildren(...[badgeRowFn?.(ids)].filter((x): x is HTMLElement => !!x)); }
let badgeRowFn: ((ids: readonly string[] | undefined) => HTMLElement | '') | null = null;
/** achievements.ts registers how badges are drawn (it imports ui, so not the other way round). */
export const useBadgeRow = (fn: (ids: readonly string[] | undefined) => HTMLElement | '') => { badgeRowFn = fn; };
/** 0.9.9.9.5.4: the streak flames (dailytasks.ts) on the profile cards — yours and your friends' */
let flameFn: ((n: number, lit: boolean, still?: boolean) => HTMLElement) | null = null;
export const useStreakFlame = (fn: (n: number, lit: boolean, still?: boolean) => HTMLElement) => { flameFn = fn; };
// ── 0.9.9.9.6.2: a player's numbers, the same on your card and a friend's ─────────────────────────────────────
// A ring with the win rate, next to wins, losses and spells learned (each with its own small icon); under it one
// streak card — the flame big with the days in a row, and the best streak beside it with its own small flame.
const ICON = {
  win: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v3a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5a3.5 3.5 0 0 1-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 12v4M8.5 20h7l-1-4h-5z" fill="currentColor"/></svg>',
  loss: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 6v13.5" stroke="currentColor" stroke-width="1.9"/></svg>',
  today: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="currentColor"/></svg>',
};
/** 0.9.9.9.6.4: a Daily challenge league as a small seal and its name (profiles: yours, friends', anyone's) */
export function leagueChip(league?: string | null): HTMLElement | null {
  if (!league) return null;
  const l = league.toLowerCase();
  const c = h('span', `pp-league lg-${l}`);
  const crest = h('span', `lg-crest lg-${l} tiny`);
  const t = h('b', '', league === 'KANA' ? 'かな' : league); t.lang = 'ja';
  crest.append(h('i', 'lg-rays'), t);
  c.append(crest, h('span', '', `${league === 'KANA' ? tr('Kana') : league} ${tr('league')}`));
  c.title = tr('Daily challenge league');
  return c;
}
/** 0.9.9.9.6.4: online / playing / away / last seen, as a line under a name */
export function statusText(s: PlayerStatus): string {
  if (s.online) return s.away ? tr('Away') : s.activity ? tr(s.activity) : tr('Online');
  if (!s.lastSeen) return tr('Offline');
  const m = Math.max(0, Math.round((Date.now() - s.lastSeen) / 60_000));
  if (m < 1) return tr('Last seen just now');
  if (m < 60) return tr(`Last seen ${m} min ago`);
  const hr = Math.round(m / 60);
  if (hr < 24) return tr(`Last seen ${hr} h ago`);
  const d = new Date(s.lastSeen);
  return `${tr('Last seen')} ${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}`;
}
export function statusLine(s: PlayerStatus): HTMLElement {
  return h('div', `pp-status${s.online ? (s.away ? ' away' : s.activity?.startsWith('Playing') ? ' playing' : ' on') : ''}`, statusText(s));
}
export function statsCard(s: { wins: number; losses: number; learned: number; today?: number }): HTMLElement {
  const games = s.wins + s.losses;
  const pct = games ? Math.round((100 * s.wins) / games) : 0;
  const ring = h('div', `pc-ring${games ? '' : ' none'}`);
  ring.style.setProperty('--p', `${pct}%`);
  ring.append(append(h('div', 'pc-ring-in'), h('b', '', games ? `${pct}%` : '—'), h('small', '', tr('win rate'))));
  const row = (cls: keyof typeof ICON, n: number, label: string) => {
    const r = h('div', `pc-row pc-${cls}`);
    const i = h('span', 'pc-ic'); i.innerHTML = ICON[cls];
    r.append(i, h('b', '', n.toLocaleString(locale())), h('span', '', tr(label)));
    return r;
  };
  const list = append(h('div', 'pc-list'), row('win', s.wins, s.wins === 1 ? 'win' : 'wins'), row('loss', s.losses, s.losses === 1 ? 'loss' : 'losses'), row('book', s.learned, 'spells learned'));
  if (s.today !== undefined) list.append(row('today', s.today, 'learned today'));
  return append(h('div', 'pc-stats'), ring, list);
}
export function streakCard(streak: number, best: number): HTMLElement {
  const card = h('div', `pc-streak${streak > 0 ? ' on' : ''}`);
  const big = flameFn ? flameFn(streak, streak > 0) : h('span');
  big.classList.add('pc-flame');
  const now = append(h('div', 'pc-s-now'), h('b', '', tr(streak === 1 ? '1 day' : `${streak} days`)), h('small', '', tr('daily streak')));
  const bestBox = h('div', 'pc-s-best');
  const small = flameFn ? flameFn(best, best > 0) : h('span'); // (0.9.9.9.9.8 round 9, the owner: "the best streak on profile does not have animation" — it moves too; it was a still picture)
  small.classList.add('pc-flame-sm');
  bestBox.append(small, append(h('div', 'pc-s-best-t'), h('small', '', tr('best')), h('b', '', tr(best === 1 ? '1 day' : `${best} days`))));
  card.style.setProperty('--fc', big.style.getPropertyValue('--fc') || '#9a9aae'); // (the flame's colour)
  card.append(big, now, bestBox);
  return card;
}

export function setProfile(p: ProfileView | null) {
  if (!p) return;
  setBadges(p.badges);
  beginnerFlag = isKanaBeginner(p.unlocks);
  // 0.9.9.9.5.1: Study spells holds kanji words only — locked until hiragana is mastered
  $('studyBtn').classList.toggle('locked', beginnerFlag);
  $('studyBtn').setAttribute('aria-disabled', String(beginnerFlag));
  if ('starred' in p) setStarred((p as { starred?: string[] }).starred);
  const lx = levelXp(p.xp);
  $('whoLv').textContent = String(lx.level);
  $('whoLevel').textContent = `Lv ${lx.level} · ${lx.into.toLocaleString()} / ${lx.need.toLocaleString()} XP`;
  // 0.9.9.9.6.4: your Daily challenge league, under your level
  const lgOld = document.getElementById('ppLeague'); lgOld?.remove();
  const lg = leagueChip(leagueIn(p.unlocks));
  if (lg) { lg.id = 'ppLeague'; $('whoLevel').after(lg); }
  // 0.9.9.9.6.2: the same cards as a friend's (statsCard / streakCard), with "learned today" too
  $('ppStatsBox').replaceChildren(statsCard({ wins: p.wins ?? 0, losses: p.losses ?? 0, learned: p.learned, today: p.learnedToday ?? 0 }));
  $('ppStreakBox').replaceChildren(streakCard(p.streak ?? 0, Math.max(p.bestStreak ?? 0, p.streak ?? 0)));
  for (const id of ['whoPic', 'ppPic']) {
    const el = $(id);
    el.replaceChildren(p.pic ? picEl(p.pic, 'pic fill') : '✦');
    el.classList.toggle('has-pic', !!p.pic);
    el.className = el.className.replace(/(^|\s)bd(-[\w-]+)?(?=\s|$)/g, '') + borderCls(p.border); // (all of bd, bd-lg-n5, bd-fr)
  }
  $('picRemove').hidden = !p.pic;
  $('whoXp').style.width = `${levelProgress(p.xp) * 100}%`;
  $('whoXp').parentElement!.title = `${lx.into} / ${lx.need} XP to level ${lx.level + 1}`;
}

let toastTimer = 0;
// 0.9.9.4.3: a toast can be dismissed — ✕ (or a tap), or swiped away on a phone
// 0.9.9.8: the toast slides back up the way it came down (it used to just vanish)
let toastOut = 0;
export function hideToast() {
  clearTimeout(toastTimer);
  const el = $('toast');
  if (el.hidden || el.classList.contains('leaving')) return;
  el.classList.add('leaving');
  clearTimeout(toastOut);
  toastOut = window.setTimeout(() => { el.hidden = true; el.classList.remove('leaving'); }, 280);
}
let toastWired = false;
function wireToast(el: HTMLElement) {
  toastWired = true;
  let x0 = 0, y0 = 0, id = -1;
  el.addEventListener('pointerdown', (e) => { id = e.pointerId; x0 = e.clientX; y0 = e.clientY; });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = Math.min(0, e.clientY - y0);
    el.style.transform = `translate(calc(-50% + ${dx}px), ${dy}px)`;
    el.style.opacity = String(Math.max(0.2, 1 - (Math.abs(dx) + Math.abs(dy)) / 220));
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    const far = Math.abs(e.clientX - x0) > 70 || y0 - e.clientY > 40;
    el.style.transform = ''; el.style.opacity = '';
    if (far) { clearTimeout(toastTimer); el.hidden = true; } // (swiped away: it's already gone)
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
export function toast(text: string, ms = 3500) {
  const el = $('toast');
  if (!toastWired) wireToast(el);
  const x = h('button', 'toast-x', '✕');
  x.setAttribute('aria-label', 'Close');
  x.onclick = (e) => { e.stopPropagation(); hideToast(); };
  el.replaceChildren(h('span', 'toast-t', text), x);
  el.classList.remove('has-undo');
  clearTimeout(toastOut);
  if (el.classList.contains('leaving') || el.hidden) {
    // (re)start the slide down
    el.classList.remove('leaving'); el.hidden = true; void el.offsetWidth; // (restarts the animation)
  }
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(hideToast, ms);
}

/**
 * 0.9.9.9.9.9 (round 12, the owner: "we need undo button for this as well, like when you add it to a deck there should be a
 * 5 second undo countdown as for deleting a message in chats"): the same bar a deleted message has - the seconds in a ring
 * that empties, what happened, Undo - where the notes appear
 */
export function toastUndo(text: string, undo: () => void | Promise<void>, seconds = 5) {
  toast(text, seconds * 1000);
  const el = $('toast'), ring = h('span', 'msg-undo-ring'), n = h('b', 'msg-undo-n', String(seconds)), b = h('button', 'msg-undo-btn', tr('Undo'), { type: 'button' });
  ring.style.setProperty('--undo-ms', `${seconds}s`);
  ring.append(n);
  const started = Date.now();
  const tick = window.setInterval(() => { const left = Math.ceil(seconds - (Date.now() - started) / 1000); if (left < 1 || !ring.isConnected) clearInterval(tick); else n.textContent = String(left); }, 200);
  b.onpointerdown = (e) => e.stopPropagation(); // (not the start of a swipe away)
  b.onclick = (e) => { e.stopPropagation(); hideToast(); void undo(); };
  el.prepend(ring);
  el.querySelector('.toast-x')?.replaceWith(b);
  el.classList.add('has-undo');
}

/** your username (Customize → Profile preview) */
export const myName = () => $('whoName').textContent ?? '';
export function setUser(user: PublicUser | null) {
  $('whoami').hidden = !user;
  // 0.9.9.6: your nickname (or login), with the login under it in your profile
  $('whoName').textContent = user ? user.name ?? user.username : '';
  $('ppName').textContent = user ? user.name ?? user.username : '';
  $('ppLogin').textContent = user && user.nickname ? `@${user.username}` : '';
  $('ppLogin').hidden = !user?.nickname;
  $('whoRole').hidden = user?.role !== 'admin';
  $('adminBtn').hidden = user?.role !== 'admin';
  $('guestSave').hidden = !user?.guest; // 0.9.9.9.6.9
  $('guestWarn').hidden = !user?.guest; // 0.9.9.9.9.9 (round 10: and the menu says what happens if they don't)
  document.body.classList.toggle('guest', !!user?.guest);
}

export function setNetStatus(text: string | null) {
  $('netStatus').hidden = !text;
  $('netStatus').textContent = text ?? '';
}

export function setAudioButtons(radio: boolean, sfx: boolean) {
  const set = (id: string, on: boolean, icon: string, label: string) => {
    $(id).setAttribute('aria-pressed', String(on));
    $(id).replaceChildren(h('span', 'ico', icon), h('span', 'lbl', ` ${label} ${on ? 'on' : 'off'}`));
  };
  set('radioBtn', radio, '', 'Music');
  set('sfxBtn', sfx, '', 'Sounds');
}

// ── auth ─────────────────────────────────────────────────────────────────────
export function setAuthTab(tab: 'login' | 'register') {
  const login = tab === 'login';
  $('tabLogin').classList.toggle('on', login);
  $('tabRegister').classList.toggle('on', !login);
  $('tabLogin').setAttribute('aria-selected', String(login));
  $('tabRegister').setAttribute('aria-selected', String(!login));
  $('authSubmit').textContent = login ? 'Log in' : 'Create account';
  $<HTMLInputElement>('authPass').autocomplete = login ? 'current-password' : 'new-password';
  $('authHint').textContent = login ? '' : 'Login: 3–32 letters, numbers, _ . or -. Password: at least 8 characters. Your email is only for getting back in if you forget your password. Nobody else sees it.';
  // 0.9.9.9.6.6: an email on Register; "Forgot password?" on Log in
  $('authEmailRow').hidden = login;
  $<HTMLInputElement>('authEmail').required = !login;
  $('authConsentRow').hidden = login; $<HTMLInputElement>('authConsent').required = !login; // (0.9.9.9.9.5)
  $('authForgot').hidden = !login;
  $('authError').textContent = '';
}

// ── admin ────────────────────────────────────────────────────────────────────
/** "5 min", "2 h", "3 d" since a time */
function ago(t: number) {
  const m = Math.max(0, Math.round((Date.now() - t) / 60_000));
  return m < 60 ? `${m} min` : m < 60 * 24 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
}
export function showAdmin(users: AdminUserRow[], me: PublicUser, db: { storage: string; persistent: boolean }, onToggle: (u: AdminUserRow) => void, onRole?: (u: AdminUserRow) => void, onDelete?: (u: AdminUserRow) => void, /** (round 14) keys and coins */ onGive?: (u: AdminUserRow) => void) {
  const banned = users.filter((u) => u.banned).length;
  // (0.9.9.9.9.8 round 7: people and the AI players counted apart)
  const people = users.filter((u) => !u.ai);
  const online = people.filter((u) => u.online).length;
  $('adminInfo').textContent = `${online} online now · ${people.length} accounts · ${banned} banned`;
  users = people; // (round 8: the AI players have a tab of their own — AI players)
  // online players first, then everyone else by when they were last around
  users = [...users].sort((a, b) => Number(!!b.online) - Number(!!a.online) || (b.lastSeen ?? 0) - (a.lastSeen ?? 0) || String(b.loginDay ?? '').localeCompare(String(a.loginDay ?? '')));
  const st = $('adminStorage');
  st.className = 'storage ' + (db.persistent ? 'ok' : 'warn');
  st.textContent = db.storage === 'postgres'
    ? '✓ Accounts, XP and study sets are saved in the Postgres database - updates and restarts keep them.'
    : db.persistent
      ? `Saved to a local file (${db.storage}).`
      : 'No database connected: accounts, XP and study sets are saved on the server disk, which Render wipes on every deploy and restart. Set DATABASE_URL (Neon) in Render → Environment.';
  $('userRows').replaceChildren(
    ...users.map((u) => {
      const action = h('td');
      if (u.ai) { /* (round 7) an AI player: nothing to ban, promote or delete (it comes back at the next start) */ } else if (u.role !== 'admin' && u.id !== me.id) {
        const b = h('button', 'pill' + (u.banned ? '' : ' danger'), u.banned ? 'Unban' : 'Ban') as HTMLButtonElement;
        b.onclick = () => onToggle(u);
        action.append(b);
      }
      if (onGive && !u.ai) { const g = h('button', 'pill give-btn', 'Give keys') as HTMLButtonElement; g.onclick = () => onGive(u); action.append(g); }
      // promote / demote (not yourself, not the main "admin" account, not a banned player)
      if (onRole && !u.ai && u.id !== me.id && u.username.toLowerCase() !== 'admin' && !u.banned) {
        const r = h('button', 'pill' + (u.role === 'admin' ? '' : ' promote'), u.role === 'admin' ? 'Remove admin' : 'Make admin') as HTMLButtonElement;
        r.onclick = () => onRole(u);
        action.append(r);
      }
      // delete the account for good (test accounts): not yourself, not an admin
      if (onDelete && !u.ai && u.role !== 'admin' && u.id !== me.id) {
        const d = h('button', 'pill danger del-user', 'Delete', { title: 'Delete this account and all its progress' }) as HTMLButtonElement;
        d.onclick = () => onDelete(u);
        action.append(d);
      }
      const presence = append(h('td', 'presence ' + (u.online ? 'on' : 'off')), h('span', 'dot'),
        append(h('span', 'pr-txt'), h('b', '', u.online ? 'Online' : 'Offline'),
          h('small', '', u.online ? `${u.activity ?? ''}${u.onlineSince ? ` · ${ago(u.onlineSince)}` : ''}` : u.lastSeen ? `seen ${ago(u.lastSeen)} ago` : u.loginDay ? `last day: ${u.loginDay}` : 'never logged in')));
      return append(h('tr', u.online ? 'is-online' : ''),
        presence,
        append(h('td', 'au-who'), u.username + (u.nickname ? ` (${u.nickname})` : '') + (u.id === me.id ? ' (you)' : ''), ...(u.ai ? [aiChip()] : []), h('small', 'au-mail', u.ai ? tr('An AI player') : u.email ?? tr('no email yet'))), // (0.9.9.9.6.6: the email — admins only)
        h('td', '', u.role),
        h('td', 'num', `Lv ${u.level ?? 0}`),
        h('td', 'num', (u.xp ?? 0).toLocaleString()),
        h('td', 'num', `${u.learned ?? 0} / ${u.cards ?? 0}`),
        h('td', 'num', `${(u.keys ?? 0).toLocaleString()} / ${(u.coins ?? 0).toLocaleString()}`), // (round 14: keys and coins)
        h('td', '', new Date(u.createdAt).toLocaleDateString(locale())),
        h('td', u.banned ? 'status-ban' : 'status-ok', u.banned ? 'Banned' : 'Active'),
        action);
    }),
  );
  show('admin');
}

// ── lobby: mini guides ──────────────────────────────────────────────────────
// (0.9.9.9.7.4: numbered steps and the game's own drawings — an emoji on every step, and an emoji party against an
// emoji dragon, broke the "no emojis as design" rule)
const art = (svg: string, cls = '') => { const e = h('span', `g-art ${cls}`); e.innerHTML = svg; return e; };
const tile = (k: string, cls = '') => h('span', 'g-tile ' + cls, k, { lang: 'ja' });
const GUIDES: Record<Exclude<GameMode, 'deck'>, { title: string; pic: () => HTMLElement; steps: string[] }> = {
  reading: {
    title: 'How Kanji Reading works',
    pic: () => append(h('div', 'g-pic'), tile('漢字'), h('span', 'g-arrow', '→'), tile('かんじ', 'ok'), h('span', 'g-or', 'or'), h('span', 'g-tile ok', 'kanji')),
    steps: [
      '60 s to study your 10 words (reading + meaning). Then they disappear.',
      'A kanji appears: type its reading in kana or romaji, Enter.',
      'Right = a spell at your opponent. Faster and in a row = more damage (combo up to ×1.5; 5 in a row sets you on fire).',
      'Wrong or Skip (Esc) = a miss; the answer is shown and the word comes back later.',
      'Your HP depends on how hard your opponent hits (their levels). Most HP after 5 min wins.',
    ],
  },
  writing: {
    title: 'How Kanji Writing works',
    pic: () => append(h('div', 'g-pic'), h('span', 'g-hint', 'かんじ - kanji'), h('span', 'g-arrow', '→'), append(h('span', 'g-pad'), tile('漢'), tile('字'))),
    steps: [
      'Look at the kanji (up to 3.5 s), then press CAST! (or Enter): it vanishes and the pad and keyboard appear. Pasting is off.',
      'Write the whole word on the pad, left to right (one cell per character) - or type it with a Japanese keyboard.',
      'Only kanji count (kana only at the かな level). Messy is fine - it’s judged by shape.',
      'Right = damage, with the same combo and speed bonus as Reading.',
    ],
  },
  boss: {
    title: 'How Boss Elimination works',
    pic: () => append(h('div', 'g-pic'), art(avatarSvg('wizard', 'me'), 'g-party'), h('span', 'g-arrow', 'vs'), art(dragonSvg())),
    steps: [
      'Up to 4 players (friends or bots) against the Black Dragon; the online queue always makes a full party of 4. Its HP grows with the party.',
      'Each of you gets your own kanji: type the reading. Right answers hit the dragon.',
      'A mistake gets you clawed (−45).',
      'Every 30 s it breathes fire on everyone (−110) - unless you are on fire yourself (5 in a row): then you are immune.',
      'Slay it within 5 minutes. If everyone falls, the dragon wins.',
    ],
  },
  rapid: {
    title: 'How 1v1 Rapid works',
    pic: () => append(h('div', 'g-pic'), tile('早い'), h('span', 'g-arrow', '→'), h('span', 'g-tile ok', 'はやい')),
    steps: [
      'Both players get the same kanji - no study phase.',
      'First correct reading (kana or romaji) hits the other player.',
      'Wrong? Try again until the 12 s round ends.',
      'Same HP for both. Last wizard standing wins.',
    ],
  },
  // 0.9.9.9.9.6 (round 5): the two newer games in the same lobby
  chess: {
    title: 'How Kanji chess works',
    pic: () => append(h('div', 'g-pic'), tile('馬'), h('span', 'g-arrow', '='), h('span', 'g-tile ok', 'knight')),
    steps: [
      'Ordinary chess, every piece its kanji: 王 king, 后 queen, 城 rook, 僧 bishop, 馬 knight, 兵 pawn.',
      'Sides are drawn by lot. The host sets the clock.',
      'Checkmate, or your opponent runs out of time, and you win. You can offer a draw or resign.',
      'From the online queue it is ranked.',
    ],
  },
  clash: {
    title: 'How Grammar Clash works',
    pic: () => append(h('div', 'g-pic'), tile('食べ＿＿'), h('span', 'g-arrow', '→'), h('span', 'g-tile ok', 'たい')),
    steps: [
      '2 to 8 players. A sentence with a gap and four choices - pick the one that fits.',
      'Right: 500 to 1000 points, the faster the more. Right answers in a row add a combo bonus.',
      'Every fifth question and the last are worth double.',
      'After each question: the answer, why it fits, and the leaderboard. Most points wins.',
      'The host picks the grammar level and the number of questions. From the online queue it is ranked.',
    ],
  },
};
/** The mini instructions of a battle mode (lobby, and the online queue on hover). */
export function modeGuideNodes(mode: Exclude<GameMode, 'deck'>): HTMLElement[] {
  const g = GUIDES[mode];
  const ol = h('ol', 'g-flow');
  g.steps.forEach((text, i) => ol.append(append(h('li'), h('span', 'g-ic g-num', String(i + 1)), h('span', '', text))));
  return [h('h3', '', g.title), g.pic(), ol, h('p', 'g-foot', 'Playing with bots gives half XP; a forfeit gives none.')];
}
function renderModeGuide(mode: GameMode) {
  if (mode === 'deck') return;
  $('modeGuide').replaceChildren(...modeGuideNodes(mode));
}

// ── lobby ───────────────────────────────────────────────────────────────────
/** 0.9.9.9.6.5: the host picks another mode for the room (main.ts sends it) */
let onPickMode: ((m: GameMode) => void) | null = null;
let lobbyModeLocked = false;
export function setModePicker(fn: (m: GameMode) => void) { onPickMode = fn; }
/** the tutorial's room keeps its mode */
export function lockLobbyMode(on: boolean) { lobbyModeLocked = on; }
function openModeMenu(anchor: HTMLElement, current: GameMode, humans: number) {
  document.querySelector('.lm-menu')?.remove();
  const pop = h('div', 'lm-menu');
  pop.setAttribute('role', 'menu');
  for (const m of MODES) {
    const max = m === 'boss' ? 4 : m === 'clash' ? 8 : 2;
    const b = h('button', `lm-opt ${m}${m === current ? ' on' : ''}`) as HTMLButtonElement;
    b.type = 'button'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(m === current));
    b.append(modeBadge(m), h('span', 'lm-opt-n', MODE_LABEL[m]));
    if (humans > max) { b.disabled = true; b.title = tr('Too many players for this mode'); }
    b.onclick = (e) => { e.stopPropagation(); pop.remove(); if (m !== current) onPickMode?.(m); };
    pop.append(b);
  }
  document.body.append(pop);
  const r = zrect(anchor);
  const w = pop.offsetWidth;
  pop.style.left = `${Math.max(8, Math.min(viewW() - w - 8, r.left + r.width / 2 - w / 2))}px`;
  pop.style.top = `${Math.min(viewH() - pop.offsetHeight - 8, r.bottom + 8)}px`;
  const shut = (e: Event) => { if (!pop.contains(e.target as Node)) { pop.remove(); removeEventListener('pointerdown', shut, true); } };
  setTimeout(() => addEventListener('pointerdown', shut, true));
}
export function showLobby(code: string, mode: GameMode, players: PlayerView[], you: PlayerId, hostId: PlayerId, maxPlayers: number, minPlayers: number, open = false, settings?: { base: number; inc: number; level: string; count: number }) {
  const ext = mode === 'chess' || mode === 'clash'; // (0.9.9.9.9.6 round 5: no word levels, no AI, the host's settings)
  $('code').textContent = code;
  // 0.9.9.9.5.5: the mode as a banner at the top centre, with its kanji
  const lm = $('lobbyMode');
  const humans = players.filter((p) => !p.bot).length;
  const canChange = you === hostId && !lobbyModeLocked;
  if (lm.dataset.mode !== mode || lm.dataset.can !== String(canChange)) {
    lm.dataset.mode = mode;
    lm.dataset.can = String(canChange);
    lm.className = `lobby-mode ${mode}${canChange ? ' can-change' : ''}`;
    lm.replaceChildren(modeBadge(mode), h('span', 'lm-name', MODE_LABEL[mode]));
    // 0.9.9.9.6.5: the host can switch the room to another mode here
    if (canChange) {
      const caret = h('span', 'lm-change', tr('Change'));
      lm.append(caret);
    }
  }
  lm.onclick = canChange ? (e) => { e.stopPropagation(); openModeMenu(lm, mode, humans); } : null;
  lm.title = canChange ? tr('Change the game mode') : '';
  // open / closed: the host flips it; the others see which it is
  const isHost0 = you === hostId;
  const sw = $<HTMLButtonElement>('lobbyOpen');
  $('lobbyOpenRow').hidden = false;
  sw.classList.toggle('on', open);
  sw.setAttribute('aria-checked', String(open));
  sw.disabled = !isHost0;
  sw.title = isHost0 ? '' : tr('Only the host can change this');
  sw.querySelector('.os-text')!.textContent = tr(open ? 'Open' : 'Closed');
  $('lobbyOpenHint').textContent = tr(open ? (isHost0 ? 'Friends can join from your profile' : 'The host’s friends can join from their profile') : 'Only invited friends or the code can join');
  $('lobbyPlayers').replaceChildren(
    ...players.map((p) => {
      const li = h('li');
      const av = h('span', 'who-av');
      // Deck Duel: no character yet — you pick your hero once the game starts (0.9.9.3.2)
      if (mode !== 'deck') av.innerHTML = avatarSvg(p.avatar, p.id === you ? 'me' : 'opp', p.staff); else av.hidden = true;
      const who = h('span', 'who', p.id === you ? `${p.name} (you)` : p.name);
      if (p.id !== you) markProfile(who, p);
      li.append(av, playerPic(p), who); // (round 9: a bot's portrait too) // (0.9.9.9.8: a letter without a picture)
      if (p.ai) li.append(aiChip(), h('span', 'lv', `Lv ${p.level}`)); // (round 7)
      else if (p.bot) li.append(h('span', 'tag ai', p.bot === 'BEGINNER' ? 'Bot · beginner' : `Bot · knows ${p.bot}`));
      else li.append(netBars(p.id), h('span', 'lv', `Lv ${p.level}`));
      if (p.bot && !p.ai && you === hostId) { const x = h('button', 'pill rm-bot', '✕', { title: 'Remove this bot' }); x.dataset.removeBot = p.id; li.append(x); } // (round 7: not an AI player)
      if (p.id === hostId) li.append(h('span', 'tag', 'host'));
      if (!p.online) li.append(h('span', 'tag off', 'away - seat kept'));
      // 0.9.9.8.2: every mode shows who's ready (it was only Deck Duel) — the AI always is
      // (0.9.9.9.2: no tag on the AI — it is always ready, there's nothing to wait for)
      const ready = !!p.bot || !!p.ready;
      li.classList.toggle('is-ready', ready && !p.bot);
      if (!p.bot) li.append(h('span', 'tag ' + (ready ? 'ready' : 'notready'), ready ? '✓ Ready' : 'Not ready'));
      if (mode !== 'deck' && !ext) li.append(append(h('div', 'meta'), h('span', '', levelsText(p.levels)), h('span', 'hpv', `${p.maxHp} HP`)));
      return li;
    }),
    // (0.9.9.9.9.9 round 12: one row for all the free seats of Grammar Clash - seven "Waiting for opponent…" filled a phone)
    ...Array.from({ length: Math.min(mode === 'clash' ? 1 : 8, Math.max(0, maxPlayers - players.length)) }, () =>
      h('li', 'empty', mode === 'boss' ? 'Waiting for a teammate (optional)…' : mode === 'clash' && players.length >= 2 ? 'Room for more (up to 8)' : 'Waiting for opponent…')),
  );

  const mine = players.find((p) => p.id === you)?.levels ?? [];
  levelBar($('levelChips'), LEVELS.map((l) => ({ v: l, on: mine.includes(l), locked: levelLock(l) })), { title: 'Your levels', change: (levels) => dispatchEvent(new CustomEvent('kw:my-levels', { detail: levels })) });
  $('levelsHint').textContent = mode === 'deck'
    ? "Deck Duel deals its cards from both players' All spells (2 of each level N5–N1 from each). Your level picks only change your character here."
    : mode === 'rapid'
      ? 'Shared levels: both players race on the same kanji, so a change here changes it for everyone.'
      : mode === 'boss'
    ? 'Each player picks their own. The dragon gets tougher when the party picks harder levels.'
    : mode === 'writing'
      ? 'Each player picks their own. You will write these words by hand. Harder levels hit harder - so your opponent gets more HP.'
      : 'Each player picks their own. ひらがな and カタカナ = the two kana alphabets, answered in romaji. Harder levels hit harder - so your opponent gets more HP.';
  const isHost = you === hostId;
  const canStart = players.length >= minPlayers;
  $('addBot').hidden = !isHost || players.length >= maxPlayers || mode === 'chess'; // (0.9.9.9.9.7 round 2: Grammar Clash takes AI players)
  const deck = mode === 'deck';
  $('levels').hidden = deck || ext; // Deck Duel deals cards from every level — nothing to pick
  renderRoomSettings(mode, settings, isHost);
  $('deckGuide').hidden = !deck;
  $('modeGuide').hidden = deck;
  if (!deck) renderModeGuide(mode);
  const meReady = !!players.find((p) => p.id === you)?.ready;
  $('readyBtn').hidden = false; // 0.9.9.7.1: every mode starts when everyone is ready
  $('readyBtn').textContent = meReady ? 'Not ready' : 'Ready';
  $('readyBtn').classList.toggle('is-ready', meReady);
  $('readyBtn').dataset.ready = meReady ? '1' : '';
  $('start').hidden = true;
  const solo = mode === 'boss' && players.length === 1;
  $('lobbyStatus').textContent = !canStart
    ? (deck ? 'Share the code, or add a bot - then press Ready. The duel starts when both are ready.' : mode === 'chess' ? 'Share the code with your friends - then press Ready.' : mode === 'clash' ? 'Share the code with your friends, or add AI players - then press Ready.' : 'Share the code with a friend, or add a bot - then press Ready.')
    : meReady ? (solo ? 'Starting…' : 'Waiting for the others to be ready…')
    : solo ? 'Press Ready to start your solo run (or wait for a teammate).' : 'Press Ready - the battle starts when every player is ready.';
  if (isLobbyAside()) return;
  // (round 15: a room that starts by itself — its lobby only if the game hasn't come by the end of the hold)
  const held = lobbyHoldUntil - Date.now();
  if (held > 0) { clearTimeout(lobbyHoldTimer); lobbyHoldTimer = window.setTimeout(() => { if (currentScreen() === 'queue') show('lobby'); }, held); }
  else show('lobby');
}

/** 0.9.9.9.9.6 (round 5): the room's settings for chess (the clock) and Grammar Clash (grammar level, questions) */
const CHESS_CLOCKS: Array<[string, number, number]> = [['No clock', 0, 0], ['3 + 2', 180_000, 2000], ['5 + 0', 300_000, 0], ['10 + 0', 600_000, 0], ['15 + 10', 900_000, 10_000]];
function renderRoomSettings(mode: GameMode, s: { base: number; inc: number; level: string; count: number } | undefined, host: boolean) {
  const box = $('roomSettings');
  box.hidden = !s || (mode !== 'chess' && mode !== 'clash');
  if (box.hidden || !s) return;
  const row = (label: string, opts: Array<[string, Record<string, unknown>, boolean]>) => {
    const r = h('div', 'rs-row');
    const seg = h('div', 'rs-seg');
    for (const [text, set, on] of opts) {
      const b = h('button', `rs-opt${on ? ' on' : ''}`, tr(text), { type: 'button', 'aria-pressed': String(on) }) as HTMLButtonElement;
      b.dataset.set = JSON.stringify(set);
      if (!host) b.disabled = !on;
      seg.append(b);
    }
    r.append(h('span', 'rs-lbl', tr(label)), seg);
    return r;
  };
  const clashLv = () => {
    const lv = box.querySelector<HTMLElement>(':scope > .lvpick') ?? h('div');
    levelBar(lv, CLASH_LEVELS.map((l) => ({ v: l, on: clashLevels(s.level).includes(l) })), { title: 'Grammar', readonly: !host, change: (ls) => dispatchEvent(new CustomEvent('kw:room-set', { detail: { level: cleanClashLevel(ls.join(',')) } })) });
    return lv;
  };
  const rows = mode === 'chess'
    ? [row('Clock', CHESS_CLOCKS.map(([t, base, inc]) => [t, { base, inc }, s.base === base && s.inc === inc]))]
    // (0.9.9.9.9.7 round 4: several levels at once — each a toggle, one always left on; All picks every level)
    // (0.9.9.9.9.9 round 12: the same picker as everywhere)
    : [clashLv(), row('Questions', [5, 10, 15, 20].map((n) => [String(n), { count: n }, s.count === n] as [string, Record<string, unknown>, boolean]))];
  box.replaceChildren(h('b', 'rs-title', tr(host ? 'Game settings' : 'Game settings (the host’s)')), ...rows);
}


// ── preparation ─────────────────────────────────────────────────────────────
export function showPrep(pool: StudyItem[], durationMs: number, mode: GameMode) {
  $('prepSub').textContent = mode === 'writing'
    ? 'Memorise how each word is written. In battle you only get the meaning (and a half-second glimpse).'
    : 'Memorise the readings. They vanish when the battle starts.';
  // 0.9.9.9.9.9 (round 14, the owner: "in preparation mode, on pc most of the screen is empty and the words are small, they are not
  // even a full row"): on a computer the words fill the screen - the columns that make whole rows, and each word as big as its card lets it
  const rows = pool.length <= 4 ? 1 : pool.length <= 12 ? 2 : 3;
  $('studyGrid').style.setProperty('--cols', String(Math.ceil(pool.length / rows)));
  const card = (w: StudyItem) => {
    const c = h('div', 'card' + (w.mine ? ' mine' : ''));
    c.style.setProperty('--kl', String(Math.max(2, [...w.kanji].length)));
    c.style.setProperty('--rl', String(Math.max(4, [...w.reading].length)));
    return c;
  };
  $('studyGrid').replaceChildren(
    ...pool.map((w) => append(card(w), h('div', 'lv', LEVEL_LABEL[w.level]), ...(w.mine ? [h('div', 'mine-tag', '★ yours', { title: 'From your All spells' })] : []), h('div', [...w.kanji].length >= 4 ? 'k long' : 'k', w.kanji, { lang: 'ja' }), h('div', 'r', w.reading, { lang: 'ja' }), h('div', 'm', w.meaning))),
  );
  $<HTMLButtonElement>('ready').disabled = false;
  $('readyStatus').textContent = '';
  show('prep');
  countdown('prep', durationMs, (left, frac) => {
    $('prepClock').textContent = clockText(left);
    $('prepBar').style.width = `${frac * 100}%`;
  }, Math.max(durationMs, 60_000));
}

export function setReady(readyCount: number, total: number, youReady: boolean) {
  $<HTMLButtonElement>('ready').disabled = youReady;
  // just you (against the AI): no count to show
  $('readyStatus').textContent = total <= 1 ? '' : `${readyCount}/${total} ready${youReady && readyCount < total ? ' - waiting for the others…' : ''}`;
}

/** The study info must disappear when the battle starts (spec §11). */
export function clearStudy() {
  stopCountdown('prep');
  $('studyGrid').replaceChildren();
}

// ── battle: HP cards ─────────────────────────────────────────────────────────

/**
 * Boss mode: the party's HP. 0.9.9.8.2: yours is its own big frame (name, "You", combo, a thick bar), the teammates
 * a compact row of thinner blue bars under it — they all looked the same and you couldn't tell which was yours.
 */
function partyPanel(el: HTMLElement, players: PlayerView[], you: PlayerId) {
  const mine = players.find((p) => p.id === you);
  const mates = players.filter((p) => p.id !== you);
  const out: HTMLElement[] = [];
  if (mine) {
    const row = h('div', 'party-me' + (mine.hp <= 0 ? ' down' : ''));
    const name = append(h('div', 'pm-name'), picEl(mine.pic, 'pic', mine.border), ...(watchingNow() ? [] : [h('span', 'pm-you', 'You')]), h('span', 'n', mine.name), netBars(mine.id),
      h('span', 'combo', mine.combo >= 2 ? `×${mine.combo} combo` : ''));
    row.append(name, thickBar(mine.hp, mine.maxHp, 'ally', mine.hp <= 0 ? 'down' : `${mine.hp} / ${mine.maxHp}`, `hp:${mine.id}`));
    out.push(row);
  }
  if (mates.length) {
    const list = h('div', 'party-mates');
    for (const p of mates) {
      const row = h('div', 'party-row mate' + (p.hp <= 0 ? ' down' : ''));
      const pn = h('span', 'n', p.name);
      markProfile(pn, p);
      row.append(append(h('div', 'pname'), playerPic(p), pn, ...(p.ai ? [aiChip()] : []), h('span', 'combo', p.combo >= 2 ? `×${p.combo}` : '')), thickBar(p.hp, p.maxHp, 'mate', p.hp <= 0 ? 'down' : `${p.hp}`, `hp:${p.id}`));
      list.append(row);
    }
    // 0.9.9.9: the teammates sit inside the same green frame as you (one party), under your bar
    const frame = out[0];
    if (frame) { list.classList.add('in-frame'); frame.append(list); } else out.push(list);
  }
  el.replaceChildren(...out);
}

// 0.9.9.9.9.6: the HP a hit takes shows white for a moment, then slides down to what is left (the owner: "the hit
// part of their HP turns white, then slowly slides to the remaining"). The bars are drawn anew on every update, so
// each one remembers its slide here and carries on from where it was.
const ghosts = new Map<string, { from: number; to: number; at: number }>();
const G_HOLD = 380, G_RUN = 650;
const ghostAt = (g: { from: number; to: number; at: number }, t: number) => { const k = Math.max(0, Math.min(1, (t - g.at - G_HOLD) / G_RUN)); return g.from + (g.to - g.from) * (1 - (1 - k) ** 3); };
/** A thick HP bar with the number inside it. side: ally = green, enemy = red. `key`: whose (the drain carries over). */
function thickBar(hp: number, max: number, side: 'ally' | 'enemy' | 'mate', text: string, key?: string) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  const bar = h('div', `tbar ${side}${pct <= 25 ? ' low' : ''}`, undefined, { role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(hp) });
  const fill = h('div', 'fill'); fill.style.width = `${pct}%`;
  if (key) drainGhost(bar, pct, key);
  bar.append(fill, h('span', 'tbar-txt', text));
  return bar;
}
/** the white drain behind a bar's fill (its fill must come after it) */
export function drainGhost(bar: HTMLElement, pct: number, key: string) {
  {
    const t = performance.now();
    let g = ghosts.get(key);
    const cur = g ? ghostAt(g, t) : pct;
    if (!g || pct >= cur) g = { from: pct, to: pct, at: t }; // (healed, or the first time: nothing to drain)
    else if (Math.abs(pct - g.to) > 0.01) g = { from: cur, to: pct, at: t }; // a new hit: hold, then slide from here
    ghosts.set(key, g);
    const now = ghostAt(g, t);
    if (now > pct + 0.01) {
      const ghost = h('div', 'ghost');
      ghost.style.width = `${now}%`;
      const hold = Math.max(0, g.at + G_HOLD - t), run = Math.max(60, g.at + G_HOLD + G_RUN - t - hold);
      ghost.animate?.([{ width: `${now}%` }, { width: `${pct}%` }], { duration: run, delay: hold, easing: 'cubic-bezier(.33, 1, .68, 1)', fill: 'forwards' });
      bar.append(ghost);
    }
  }
}

function fighterCard(el: HTMLElement, p: PlayerView | undefined, label: string, emptyText: string) {
  if (!p) { el.replaceChildren(h('div', 'name', emptyText)); return; }
  const mine = label.endsWith('(you)');
  // (0.9.9.9.9: watching — the side you see is theirs: their name, and it opens their card)
  const nameEl = h('span', 'n', mine && watchingNow() ? p.name : label);
  if (!mine || watchingNow()) markProfile(nameEl, p);
  const name = append(h('div', 'name'), append(h('span', 'n'), playerPic(p), nameEl, ...(p.ai ? [aiChip()] : []), netBars(p.id), h('span', 'lv', `Lv ${p.level}`)) , h('span', 'combo', p.combo >= 2 ? `×${p.combo} combo` : ''));
  // 0.9.9.9: one HP bar for every mode — thick, the numbers inside it (as in Boss Elimination and Deck Duel); green
  // for you, red for the opponent. The levels stay as a small line under it.
  const bar = thickBar(p.hp, p.maxHp, mine ? 'ally' : 'enemy', `${p.hp} / ${p.maxHp}`, `hp:${p.id}`);
  bar.setAttribute('aria-label', `${p.name} HP`);
  el.replaceChildren(name, bar, h('div', 'hpnum lvs-only', `${levelsText(p.levels)}${p.online ? '' : ' · away'}`));
}

let battleMode: GameMode = 'reading';

export function renderFighters(players: PlayerView[], you: PlayerId, boss: BossView | null) {
  const me = players.find((p) => p.id === you);
  const other = players.find((p) => p.id !== you);
  $('meCard').classList.toggle('party', battleMode === 'boss');
  $('oppCard').hidden = battleMode === 'boss';
  if (battleMode === 'boss') {
    partyPanel($('meCard'), players, you);
    const bar = $('bossBar');
    if (boss) bar.replaceChildren(h('div', 'bname', boss.name), thickBar(boss.hp, boss.maxHp, 'enemy', `${boss.hp} / ${boss.maxHp}`, 'boss'));
    for (const p of players) if (p.id !== you) allyEl(p.id)?.classList.toggle('onfire', p.combo >= 5);
  } else {
    fighterCard($('meCard'), me, me ? `${me.name} (you)` : '', '');
    fighterCard($('oppCard'), other, other?.name ?? '', 'Opponent left');
    $('wizOpp').classList.toggle('onfire', (other?.combo ?? 0) >= 5);
  }
  // 5+ in a row: the fighter is wreathed in flames
  $('wizMe').classList.toggle('onfire', (me?.combo ?? 0) >= 5);
  const a3 = arena3d();
  if (a3) for (const p of players) a3.onfire(p.id === you ? 'me' : battleMode === 'boss' ? `ally:${p.id}` : 'opp', p.combo >= 5 && p.hp > 0, flameColor(p.flame));
  // boss fight: downed teammates lie on the ground (you lose your staff) for the rest of the fight
  if (battleMode === 'boss') for (const p of players) if (p.hp <= 0) knockOut(p.id === you ? 'me' : `ally:${p.id}`);
  // your combo, big enough to notice (3D arena)
  const combo = me && me.hp > 0 ? me.combo : 0;
  if (me && me.hp <= 0 && shownCombo) { shownCombo = 0; $('comboHud').hidden = true; } // (down: no "combo broken")
  comboHud(combo, flameColor(me?.flame));
  // 0.9.9.9.9.1: a staff feels it when its enemy is nearly down (from 45% of their HP; all of it at 10%)
  if (a3) {
    const fury = (hp: number, max: number) => (hp > 0 && max > 0 ? Math.max(0, Math.min(1, (0.45 - hp / max) / 0.35)) : 0);
    const foe = battleMode === 'boss' ? (boss ? fury(boss.hp, boss.maxHp) : 0) : other ? fury(other.hp, other.maxHp) : 0;
    a3.fury('me', me && me.hp > 0 ? foe : 0);
    if (battleMode !== 'boss' && other) a3.fury('opp', other.hp > 0 && me ? fury(me.hp, me.maxHp) : 0);
    else for (const p of players) if (p.id !== you) a3.fury(`ally:${p.id}`, p.hp > 0 ? foe : 0);
  }
}

// ── 0.9.9.9.5.5: the combo counter grows with the combo ─────────────────────
// ×2–4 COMBO · ×5 ON FIRE (your flames) · ×10 INFERNO (sparks, a ring on every cast) · ×20 UNSTOPPABLE (rays, the
// screen's edges glow) · ×30 GODLIKE (all of it, in ruby and gold). Every cast punches it; each new tier flies a
// banner across the arena; a combo of 5+ that breaks shatters.
const COMBO_TIERS: ReadonlyArray<[number, string, number]> = [[30, 'GODLIKE', 5], [20, 'UNSTOPPABLE', 4], [10, 'INFERNO', 3], [5, 'ON FIRE', 2], [2, 'COMBO', 1]];
const comboTier = (n: number) => COMBO_TIERS.find(([min]) => n >= min) ?? null;
let shownCombo = 0;
export function comboHud(combo: number, flame: string) {
  const hud = $('comboHud');
  const glow = document.getElementById('comboGlow');
  const prev = shownCombo;
  shownCombo = combo;
  const t = comboTier(combo);
  hud.style.setProperty('--flame', flame);
  glow?.style.setProperty('--flame', flame);
  if (glow) glow.dataset.tier = String(t?.[2] ?? 0);
  if (combo === prev) return;
  // broken: a 5+ combo shatters
  if (combo < prev && prev >= 5) comboBroken(prev, flame);
  hud.hidden = !t;
  if (!t) { hud.className = 'combo-hud'; return; }
  const tier = t[2];
  hud.className = `combo-hud tier-${tier}${tier >= 2 ? ' hot' : ''}`;
  const rays = h('i', 'ch-rays');
  hud.replaceChildren(rays, h('b', '', `×${combo}`), h('span', '', t[1]));
  if (combo > prev) {
    retrigger(hud, 'bump', 420);
    if (tier >= 2) comboSparks(hud, Math.min(22, 6 + combo), flame, tier);
    if (tier >= 3) { const ring = h('i', 'ch-ring'); hud.append(ring); setTimeout(() => ring.remove(), 700); }
    if (prev < t[0] && tier >= 2) comboBanner(combo, t[1], tier, flame); // a new tier
  }
}
function comboSparks(host: HTMLElement, n: number, flame: string, tier: number) {
  for (let i = 0; i < n; i++) {
    const sp = h('i', 'ch-spark');
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = 46 + Math.random() * (30 + tier * 14);
    sp.style.setProperty('--dx', `${Math.cos(a) * d}px`); sp.style.setProperty('--dy', `${Math.sin(a) * d * 0.8 - 10}px`);
    sp.style.setProperty('--c', tier >= 5 && i % 2 ? '#ffd34d' : flame);
    sp.style.animationDelay = `${Math.random() * 60}ms`;
    host.append(sp);
    setTimeout(() => sp.remove(), 800);
  }
}
function comboBanner(combo: number, label: string, tier: number, flame: string) {
  const b = h('div', `combo-banner tier-${tier}`);
  b.style.setProperty('--flame', flame);
  b.append(h('b', '', `×${combo}`), h('span', '', `${label}!`));
  ($('battle') ?? document.body).append(b);
  setTimeout(() => b.remove(), 1700);
}
function comboBroken(n: number, flame: string) {
  const b = h('div', 'combo-broken');
  b.style.setProperty('--flame', flame);
  b.textContent = tr(`×${n} combo broken`);
  $('battle').append(b);
  setTimeout(() => b.remove(), 1300);
}

// ── battle: wizards, dragon & spell effects ──────────────────────────────────
/** 'ally:<playerId>' = a party member in boss mode (up to 3 next to you). */
export type Actor = 'me' | 'opp' | 'boss' | `ally:${string}`;
const allyEl = (id: string) => document.querySelector<HTMLElement>(`#allies .wizard[data-pid="${CSS.escape(id)}"]`);
const actorEl = (a: Actor): HTMLElement => a.startsWith('ally:') ? allyEl(a.slice(5)) ?? $('wizMe') : $(a === 'me' ? 'wizMe' : a === 'opp' ? 'wizOpp' : 'dragon');

function retrigger(el: HTMLElement, cls: string, ms: number) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

export function setupArena(mode: GameMode, players: PlayerView[], you: PlayerId) {
  battleMode = mode;
  shownCombo = 0; $('comboHud').hidden = true; // (a new battle)
  const boss = mode === 'boss';
  const others = players.filter((p) => p.id !== you);
  $('wizOpp').hidden = boss;
  $('dragon').hidden = !boss;
  const meP = players.find((p) => p.id === you);
  for (const [id, side, p] of [['wizMe', 'me', meP], ['wizOpp', 'opp', others[0]]] as const) {
    const w = $(id);
    w.className = `wizard ${side}`;
    paintFlame(w, p?.flame);
    w.querySelector('.sprite')!.innerHTML = avatarSvg(p?.avatar ?? 'wizard', side, p?.staff);
  }
  // boss mode: every teammate stands next to you
  $('allies').replaceChildren(...(boss ? others : []).map((p) => {
    const w = h('div', 'wizard ally');
    w.dataset.pid = p.id;
    paintFlame(w, p.flame);
    const sprite = h('div', 'sprite');
    sprite.innerHTML = avatarSvg(p.avatar, 'ally', p.staff);
    w.append(h('div', 'aura'), sprite, h('div', 'ground'));
    return w;
  }));
  $('arena').dataset.party = String(boss ? players.length : 0);
  placeBossBar(boss);
  arenaForBattle(mode, players, you); // the 3D arena, when it's on
  $('dragon').className = 'dragon';
  $('dragon').querySelector('.sprite')!.innerHTML = dragonSvg();
  $('fire').hidden = true;
  $('breathWarn').hidden = true;
  $('typeArea').hidden = mode === 'writing';
  if (mode === 'writing') mountWriteArea('writeSlot'); else $('writeArea').hidden = true;
  $('meaningPrompt').hidden = true;
}

/**
 * 0.9.9.8: on a phone (upright or sideways) the dragon's HP sits in the top row with the party's — it floated over
 * the party or the answer box. On bigger screens it stays above the dragon's head.
 */
const SMALL = matchMedia('(max-width: 700px), (max-height: 500px)');
let bossShown = false;
function placeBossBar(boss = bossShown) {
  bossShown = boss;
  const bar = $('bossBar');
  const top = document.querySelector('#battle .arena-top')!;
  if (boss && SMALL.matches) { if (bar.parentElement !== top) top.append(bar); }
  else if (bar.parentElement !== $('dragon')) $('dragon').prepend(bar);
  top.classList.toggle('boss-top', boss && SMALL.matches);
}
SMALL.addEventListener('change', () => placeBossBar());

function floatText(target: HTMLElement, text: string, cls: string) {
  const arena = $('arena');
  const a = zrect(arena);
  const t = zrect(target);
  const f = h('div', 'float ' + cls, text);
  f.style.left = `${t.left - a.left + t.width / 2 - 20}px`;
  f.style.top = `${t.top - a.top}px`;
  arena.append(f);
  setTimeout(() => f.remove(), 1000);
}

/** The caster lunges, the kanji flies across as the spell, and the target flashes red on impact. */
export function castSpell(caster: Actor, target: Actor, kanji: string, damage: number, friendly: boolean, crit = false): Promise<void> {
  if (caster === 'me') gemGone();
  const a3 = arena3d();
  if (a3) return a3.cast(caster, target, kanji, { damage, crit });
  const c = actorEl(caster), t = actorEl(target);
  retrigger(c, 'casting', 450);
  const arena = $('arena');
  const a = zrect(arena);
  const cr = zrect(c);
  const tr = zrect(t);
  const spell = h('div', 'spell' + (friendly ? '' : ' foe'), kanji, { lang: 'ja' });
  arena.append(spell);
  const fromRight = cr.left > tr.left;
  const from = { x: fromRight ? cr.left - a.left - 10 : cr.right - a.left - 30, y: cr.top - a.top + cr.height * 0.15 };
  const to = { x: tr.left - a.left + tr.width / 2 - 20, y: tr.top - a.top + tr.height * 0.4 };
  const reduced = false; // (0.9.9.9.5: the full flight even with "reduce motion" on)
  // a slower, bigger flight with a glowing trail, so you can follow who hit whom
  const dur = reduced ? 400 : 850;
  const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 70 };
  const anim = spell.animate(
    [
      { transform: `translate(${from.x}px, ${from.y}px) scale(.5)`, opacity: 0.2 },
      { transform: `translate(${from.x + (mid.x - from.x) * 0.3}px, ${from.y + (mid.y - from.y) * 0.6}px) scale(1.35)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${mid.x}px, ${mid.y}px) scale(1.6)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${to.x}px, ${to.y}px) scale(2)`, opacity: 1 },
    ],
    { duration: dur, easing: 'cubic-bezier(.45,.05,.75,.4)' }, // gentle start, quickening into the hit
  );
  const trail = reduced ? 0 : window.setInterval(() => {
    const r = zrect(spell);
    const dot = h('div', 'spell-trail' + (friendly ? '' : ' foe'));
    dot.style.left = `${r.left - a.left + r.width / 2}px`;
    dot.style.top = `${r.top - a.top + r.height / 2}px`;
    arena.append(dot);
    setTimeout(() => dot.remove(), 500);
  }, 40);
  return new Promise((resolve) => {
    anim.onfinish = () => {
      clearInterval(trail);
      spell.remove();
      // impact: a burst ring on the target, a longer red flash and a small screen shake
      const burst = h('div', 'spell-burst' + (friendly ? '' : ' foe'));
      burst.style.left = `${to.x + 20}px`;
      burst.style.top = `${to.y + 20}px`;
      arena.append(burst);
      setTimeout(() => burst.remove(), 600);
      retrigger(t, 'hurt', 700);
      if (!reduced && !filming()) retrigger(arena, 'shake', 350); // (0.9.9.9.6.8: not while filming the trailer)
      floatText(t, `−${damage}`, friendly ? '' : 'taken');
      resolve();
    };
  });
}

/** 0.9.9.9.9.9 (round 12): the last hit, as the 3D arena's finisher; null in 2D (and without its models): cast it as any other */
export function finisher(caster: Actor, target: Actor, kanji: string, damage: number, crit: boolean) {
  const f = arena3d()?.finisher(caster, target, kanji, { damage, crit }) ?? null;
  if (f && caster === 'me') gemGone();
  return f;
}

/** 2D: your gem is gone after a cast or a miss, and grows back as soon as you write or type again. */
export const gemGone = () => $('wizMe').classList.add('gemless');
export const gemBack = () => $('wizMe').classList.remove('gemless');

export function fizzle(who: Actor) {
  if (who === 'me') gemGone();
  arena3d()?.fizzle(who);
  const w = actorEl(who);
  retrigger(w, 'fizzle', 650);
  const puff = h('div', 'puff');
  w.append(puff);
  setTimeout(() => puff.remove(), 1000);
}

export function clawHit(victim: Actor, damage: number) {
  const a3 = arena3d();
  if (a3) return a3.claw(victim, damage);
  retrigger($('dragon'), 'claw', 520);
  setTimeout(() => {
    const v = actorEl(victim);
    retrigger(v, 'hurt', 520);
    floatText(v, `−${damage}`, 'taken');
  }, 180);
}

/** 0.9.9.9.5.3: someone reached a 30× combo (Godlike): the arena trembles for everyone in it */
// (0.9.9.9.5.5: longer — 3.2 s — and gentler; the CSS shake lasts as long)
export function arenaTremble(seconds = 3.2) {
  arena3d()?.tremble(seconds);
  const b = document.getElementById('battle');
  if (b) { b.style.setProperty('--tremble', `${seconds}s`); b.classList.remove('trembling'); void b.offsetWidth; b.classList.add('trembling'); setTimeout(() => b.classList.remove('trembling'), seconds * 1000); }
  try { navigator.vibrate?.([70, 70, 90, 70, 110, 90, 90, 110, 70, 140, 50]); } catch { /* not allowed */ }
}

export function breathWarning(inMs: number) {
  const el = $('breathWarn');
  el.hidden = false;
  $('dragon').classList.add('inhale');
  arena3d()?.inhale(true);
  countdown('breath', inMs, (left) => (el.textContent = `The dragon inhales… ${Math.ceil(left / 1000)}`));
}

export function breathFire(damage: number, victims: Actor[], immune: Actor[] = []) {
  stopCountdown('breath');
  $('breathWarn').hidden = true;
  $('dragon').classList.remove('inhale');
  const a3 = arena3d();
  if (a3) { a3.breath(victims, damage); setTimeout(() => { for (const v of immune) a3.float(v, 'IMMUNE', '#ffd479'); }, 450); return; }
  const fire = $('fire');
  // the flame starts at the dragon's mouth (left edge of the sprite, ~37% down) and sweeps left
  const arena = zrect($('arena'));
  const d = zrect($('dragon'));
  const mouthX = d.left - arena.left + d.width * 0.08;
  const mouthY = d.top - arena.top + d.height * 0.37;
  const height = Math.max(160, arena.height * 0.7);
  fire.style.left = '0px';
  fire.style.width = `${Math.max(120, mouthX)}px`;
  fire.style.top = `${mouthY - height * 0.35}px`;
  fire.style.height = `${height}px`;
  fire.hidden = false;
  fire.style.animation = 'none';
  void fire.offsetWidth;
  fire.style.animation = '';
  setTimeout(() => (fire.hidden = true), 1100);
  setTimeout(() => {
    for (const v of victims) { retrigger(actorEl(v), 'hurt', 520); floatText(actorEl(v), `−${damage}`, 'taken'); }
    for (const v of immune) floatText(actorEl(v), 'IMMUNE', 'immune');
  }, 450);
}

export function knockOut(who: Actor) {
  const el = actorEl(who);
  if (el.classList.contains('ko')) return;
  arena3d()?.ko(who);
  el.classList.add('ko');
  el.classList.remove('onfire');
}

// ── battle: flow ─────────────────────────────────────────────────────────────
export function showBattle(mode: GameMode, players: PlayerView[], boss: BossView | null, you: PlayerId, countdownMs: number, battleMs: number, onTick: (n: number) => void) {
  clearStudy();
  setupArena(mode, players, you);
  renderFighters(players, you, boss);
  $('kanji').textContent = '';
  setFeedback(null);
  resetWriteMisses(); // (0.9.9.9.9.9 round 7: a new match - its own mistakes)
  $('log').textContent = '';
  lockInput();
  $('battleClock').textContent = clockText(battleMs);
  show('battle');

  const cd = $('countdown');
  if (countdownMs > 0) {
    cd.hidden = false;
    let last = -1;
    countdown('cd', countdownMs, (left) => {
      const n = Math.ceil(left / 1000);
      if (n !== last) { last = n; onTick(n); }
      cd.textContent = left > 0 ? String(n) : '戦！';
      if (left <= 0) setTimeout(() => (cd.hidden = true), 500);
    });
  } else cd.hidden = true;
  // (0.9.9.9.9.1: one countdown through the 3-2-1 and the battle — it was started after a timer, which a replay's
  // clock can't stop or speed up, and a battle shown again within the 3-2-1 got the old battle's clock back)
  countdown('battle', countdownMs + battleMs, (left) => ($('battleClock').textContent = clockText(Math.min(battleMs, left))));
}

/** Back from a pause: the same battle goes on — keep the arena (who is down, who is on fire), only restart the clock. */
export function resumeBattle(players: PlayerView[], boss: BossView | null, you: PlayerId, battleMs: number) {
  renderFighters(players, you, boss);
  $('battleClock').textContent = clockText(battleMs);
  countdown('battle', battleMs, (left) => ($('battleClock').textContent = clockText(left)));
}

let answerMode: AnswerMode = 'reading';
export const currentAnswerMode = () => answerMode;

export interface ChallengeView { kanji: string; answer: AnswerMode; timeLimitMs: number; meaning?: string; reading?: string; charCount?: number; flashMs?: number; from?: string; hint?: { kana: string; romaji: string; meaning: string };
  /** 0.9.9.9.9.1: a replay jumping into the middle of a word: the time it still has */
  leftMs?: number }

export function showChallenge(c: ChallengeView) {
  answerMode = c.answer;
  const k = $('kanji');
  k.classList.remove('cast', 'gone');
  k.textContent = c.kanji;
  // Rapid (0.9.9.4.4.2): whose spells the word comes from
  const wf = $('wordFrom');
  wf.hidden = !c.from;
  wf.textContent = c.from ? (c.from === 'you' ? '★ From your spells' : `From ${c.from}'s spells`) : '';
  wf.classList.toggle('mine', c.from === 'you');
  // 0.9.9.9.6: the tutorial — the answer, right under the word (a first-timer may not read any kana yet)
  const th = $('tutHint');
  th.hidden = !c.hint;
  if (c.hint) {
    const kana = h('b', 'th-kana', c.hint.kana, { lang: 'ja' });
    th.replaceChildren(h('small', 'th-lbl', tr('Type')), h('b', 'th-romaji', c.hint.romaji), h('span', 'th-or', tr('or')), kana, h('span', 'th-m', `- ${c.hint.meaning}`));
  }
  setFeedback(null);
  const left = c.leftMs ?? c.timeLimitMs;
  countdown('challenge', left, (_l, frac) => ($('challengeBar').style.width = `${frac * 100}%`), c.timeLimitMs);
  bigTimer('challengeRing', $('turnTimer'), left, c.timeLimitMs, Math.min(5000, c.timeLimitMs / 3));

  if (c.answer === 'writing') {
    // flash the kanji, then only the meaning remains
    const mp = $('meaningPrompt');
    mp.hidden = false;
    mp.replaceChildren(h('span', 'mp-reading', c.reading ?? '', { lang: 'ja' }), h('span', '', ` - ${c.meaning ?? ''}`), h('small', '', `write ${c.charCount} kanji`));
    // look at the kanji, then CAST!: it disappears and only then the pad / keyboard appear (main.ts)
    const ime = $<HTMLInputElement>('imeInput');
    ime.value = '';
    ime.disabled = true;
    $('writeArea').hidden = true;
    $('castGo').hidden = false;
    return;
  }
  const input = $<HTMLInputElement>('answer');
  input.disabled = false;
  setAnswerLocked(false);
  input.value = '';
  input.placeholder = c.answer === 'romaji' ? 'romaji, then Enter' : 'かな or romaji, then Enter';
  input.lang = c.answer === 'romaji' ? 'en' : 'ja';
  setInputHint(c.answer === 'romaji' ? 'Hiragana spell - answer in romaji' : '');
  $<HTMLButtonElement>('skip').disabled = false;
  input.focus();
}

export function setInputHint(text: string, warn = false) {
  const el = $('inputHint');
  el.textContent = text;
  el.classList.toggle('warn', warn);
}

/** Writing mode: show which character you're on. */
export function setCharSlots(total: number, _written: string[], active: boolean, shape = '') {
  const kana = shape.replace(/□/g, '');
  const hint = h('span', 'slots-hint', tr(total > 1 ? `Write all ${total} kanji, left to right` : 'Write the kanji')); // (round 14: translated here - it stands in a Japanese line, which the page's translation leaves alone)
  // the kana of the word are written for you: □ず → write only 必
  const parts: Node[] = [hint];
  if (kana) {
    const sh = h('span', 'slots-shape', '', { lang: 'ja' });
    sh.title = 'the kana is written for you';
    for (const c of shape) sh.append(c === '□' ? h('i', 'slot-box') : h('b', '', c));
    parts.push(sh);
  }
  $('charSlots').replaceChildren(...parts);
  $('padNext').textContent = 'Cast';
  for (const id of ['padUndo', 'padClear', 'padSkip', 'padNext']) $<HTMLButtonElement>(id).disabled = !active;
}

/** Writing mode: the kanji vanishes and the pad / Japanese keyboard appear. */
export function startWritingStep() {
  $('kanji').classList.add('gone');
  $('castGo').hidden = true;
  mountWriteArea('writeSlot');
  const ime = $<HTMLInputElement>('imeInput');
  ime.disabled = false;
}

/**
 * The answer box is locked between words but never disabled: disabling it closes a phone's keyboard,
 * which then pops up again for the next word (and the screen jumps). Locked, it ignores typing.
 */
export function setAnswerLocked(on: boolean) {
  const input = $<HTMLInputElement>('answer');
  input.classList.toggle('locked', on);
  if (on) input.dataset.locked = '1'; else delete input.dataset.locked;
}
export const answerLocked = () => { const i = $<HTMLInputElement>('answer'); return i.disabled || i.dataset.locked === '1'; };
$('answer').addEventListener('beforeinput', (e) => { if ($('answer').dataset.locked === '1') e.preventDefault(); });

export function lockInput() {
  stopCountdown('challenge');
  hideTimer('challengeRing', $('turnTimer'));
  $('castGo').hidden = true;
  setAnswerLocked(true);
  $<HTMLButtonElement>('skip').disabled = true;
  for (const id of ['padUndo', 'padClear', 'padSkip', 'padNext']) $<HTMLButtonElement>(id).disabled = true;
  $<HTMLInputElement>('imeInput').disabled = true;
}

/** The handwriting/IME panel is shared between the writing battle and Deck Duel. */
export function mountWriteArea(slotId: 'writeSlot' | 'dkWrite') {
  const area = $('writeArea');
  if (area.parentElement?.id !== slotId) $(slotId).append(area);
  area.hidden = false;
}
export const hideWriteArea = () => { $('writeArea').hidden = true; };

interface Feedback {
  correct: boolean; timedOut: boolean; skipped: boolean; kanji: string; reading: string; meaning: string;
  damage: number; combo: number; responseMs: number | null; recognized?: string; crit?: boolean; retry?: boolean; beaten?: boolean;
  vocabId?: string; nextInMs?: number;
}
export function setFeedback(f: Feedback | null) {
  const el = $('feedback');
  if (!f) { el.replaceChildren(); el.className = 'feedback'; return; }
  el.className = 'feedback ' + (f.correct ? 'good' : 'bad');
  $('kanji').classList.remove('gone');
  $('meaningPrompt').hidden = true;
  // Always show what the word means — on hits too, so every cast is also a review.
  // 0.9.9.9.4: a miss also shows the reading in romaji, next to the kana (せんせい · sensei)
  const romaji = !f.correct && /[\u3040-\u30ff]/.test(f.reading) ? toRomaji(f.reading) : '';
  const word = (cls: string) =>
    append(h('span', cls), h('span', 'rk', f.kanji, { lang: 'ja' }), h('span', 'rr', f.reading, { lang: 'ja' }), ...(romaji ? [h('span', 'rro', romaji)] : []), h('span', '', f.meaning));
  if (f.correct) {
    $('kanji').classList.add('cast');
    const combo = f.combo >= 2 ? ` · ×${f.combo} combo` : '';
    const big = h('span', 'big' + (f.crit ? ' crit' : ''), f.crit ? `✦ CRIT! ${f.damage} damage` : `✓ CAST! ${f.damage} damage`);
    el.replaceChildren(big, word('mean'), h('span', 'sub2', `${secs(f.responseMs ?? 0)}${combo}`));
  } else {
    if (f.retry) { el.replaceChildren(h('span', 'big', '✗ Not quite - try again!')); return; }
    const title = f.beaten ? 'Opponent was faster!' : f.skipped ? '↷ Skipped' : f.timedOut ? '✗ Too slow!' : '✗ MISS!';
    const kids = [h('span', 'big', title), word('reveal')];
    if (f.recognized && !f.skipped && !f.timedOut) kids.push(h('span', 'sub2', `The pad read: ${f.recognized}`));
    el.replaceChildren(...kids);
    if (answerMode === 'writing' && !f.beaten) showWrongStrokes(el, f.kanji, { reading: f.reading, meaning: f.meaning });
    // 0.9.9.9.6.9: the word in a sentence — a miss is when it helps (there's a moment to read it then)
    else if (f.vocabId && (f.nextInMs ?? 0) >= 1200) {
      const id = f.vocabId, shown = el.firstChild;
      void exampleFor(id).then((ex) => { if (ex && el.firstChild === shown) { ex.classList.add('fb-example'); el.append(ex); } });
    }
  }
}

/** A word's stroke order in a dialog (results, match history). */
export function openStrokeDialog(word: string, reading: string, meaning: string) {
  const d = $<HTMLDialogElement>('strokeDialog');
  $('sdWord').textContent = word;
  $('sdInfo').textContent = `${reading} - ${meaning}`;
  void showStrokeOrder($('sdBox'), word);
  if (!d.open) d.showModal();
}
$('sdClose').onclick = () => $<HTMLDialogElement>('strokeDialog').close();

/** Kanji Writing / Deck Duel: after a wrong or missed write, the correct strokes play quickly. */
/** 0.9.9.9.9.6: the strokes of the last written answer (main.ts, as it is sent) — a miss shows where they went wrong */
let lastInk: number[][][] = [];
export function noteInk(strokes: number[][][]) { lastInk = strokes.map((s) => s.map((p) => [p[0], p[1]])); }
export function showWrongStrokes(box: HTMLElement, word: string, about: { reading: string; meaning: string } = { reading: '', meaning: '' }) {
  if (!/[\p{Script=Han}々]/u.test(word)) return;
  if (lastInk.length) {
    const cmp = h('div', 'fb-compare');
    box.append(cmp);
    const ink = lastInk; lastInk = [];
    void showStrokeCompare(cmp, word, ink).then((ok) => { if (!ok) cmp.remove(); });
    keepWriteMiss({ word, ...about, ink });
  }
  const div = h('div', 'fb-strokes');
  box.append(div);
  const strokes = [...word].length;
  void showStrokeOrder(div, word, { stepMs: Math.max(90, Math.min(220, 2200 / (strokes * 6))), caption: 'How to write it' });
}

// ── 0.9.9.9.9.9 (round 7): your writing mistakes, kept ──────────────────────────────────────────────────────────
// The owner: "there is too few time to see the mistakes in between the words, so it should show again in the
// results menu and it should show more somewhere in the battle, visible but not disrupting". Each miss written on
// the pad is kept for the match (on this device only: the strokes never go to the server): the last one stays in a
// card under your health bar until the next (on a phone a chip there that opens it), and the results show them all.
interface WriteMiss { word: string; reading: string; meaning: string; ink: number[][][] }
let writeMisses: WriteMiss[] = [];
let wmOpen = true; // (open on a computer; on a phone a chip until tapped)
function keepWriteMiss(m: WriteMiss) {
  writeMisses.push(m);
  if (writeMisses.length > 40) writeMisses.shift();
  renderWriteMiss();
}
/** a new match (or back in the room): the list starts again */
export function resetWriteMisses() { writeMisses = []; wmOpen = !phoneSized(); renderWriteMiss(); }
const phoneSized = () => matchMedia('(max-width: 700px)').matches;
function writeMissEl(): HTMLElement {
  let el = document.getElementById('writeMiss');
  if (el) return el;
  el = h('aside', 'write-miss', undefined, { id: 'writeMiss', 'aria-label': 'Your last writing mistake' });
  el.hidden = true;
  const head = h('button', 'wm-head', undefined, { type: 'button', 'aria-expanded': 'false' });
  head.onclick = (e) => { e.stopPropagation(); wmOpen = !wmOpen; renderWriteMiss(false); };
  el.append(head, h('div', 'wm-body'));
  // (on a phone the opened card closes with a tap anywhere else)
  document.addEventListener('pointerdown', (e) => { if (wmOpen && phoneSized() && !el!.contains(e.target as Node)) { wmOpen = false; renderWriteMiss(false); } });
  $('battle').append(el);
  addEventListener('resize', () => { if (!el!.hidden) placeWriteMiss(el!); });
  return el;
}
/** a computer: just under your health bar, at its left end; a phone: the top left corner, beside the clock (under the
 *  health bar it covered the next word) - opened, it drops down from there */
function placeWriteMiss(el: HTMLElement) {
  const phone = phoneSized();
  const r = zrect(phone ? ($('battleClock').closest('.clock-col') ?? $('battleClock')) : $('meCard'));
  if (!r.height) return;
  const top = Math.round(phone ? r.top : r.bottom + 6);
  el.style.top = `${top}px`;
  el.style.left = phone ? '' : `${Math.round(r.left)}px`;
  el.style.maxHeight = `${Math.round(viewH() - top - 90)}px`;
}
/** the card: the newest mistake (its word, your strokes beside the kanji's, what was off) and how many so far */
function renderWriteMiss(fresh = true) {
  const el = writeMissEl();
  const last = writeMisses[writeMisses.length - 1];
  el.hidden = !last;
  if (!last) return;
  placeWriteMiss(el);
  const open = wmOpen;
  el.classList.toggle('open', open);
  const head = el.querySelector<HTMLElement>('.wm-head')!;
  head.setAttribute('aria-expanded', String(open));
  head.replaceChildren(h('span', 'wm-ico', '筆', { lang: 'ja', 'aria-hidden': 'true' }), h('span', 'wm-t', 'Last mistake'), h('span', 'wm-word', last.word, { lang: 'ja' }),
    ...(writeMisses.length > 1 ? [h('span', 'wm-n', String(writeMisses.length), { title: 'Mistakes this match' })] : []));
  if (!fresh) return;
  const body = el.querySelector<HTMLElement>('.wm-body')!;
  const about = h('div', 'wm-about');
  about.append(h('span', 'wm-k', last.word, { lang: 'ja' }), ...(last.reading ? [h('span', 'wm-r', last.reading, { lang: 'ja' })] : []), ...(last.meaning ? [h('span', 'wm-m', last.meaning)] : []));
  const cmp = h('div', 'wm-cmp');
  body.replaceChildren(about, cmp, h('p', 'wm-foot', 'All of them again in the results'));
  void showStrokeCompare(cmp, last.word, last.ink).then((ok) => { if (!ok) cmp.remove(); });
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}
/** the results: every writing mistake of the match, each with your strokes beside the kanji's */
function fillWriteMisses(show: boolean) {
  const box = $('writeMissBox');
  box.hidden = !show || !writeMisses.length;
  if (box.hidden) return;
  $('writeMissCount').textContent = String(writeMisses.length);
  $('writeMissList').replaceChildren(...writeMisses.map((m) => {
    const card = h('div', 'wml-card');
    const head = h('div', 'wml-head');
    const so = h('button', 'so-btn', '筆', { type: 'button', title: 'Stroke order', 'aria-label': 'Stroke order', lang: 'ja' });
    so.onclick = () => openStrokeDialog(m.word, m.reading, m.meaning);
    head.append(h('span', 'wm-k', m.word, { lang: 'ja' }), ...(m.reading ? [h('span', 'wm-r', m.reading, { lang: 'ja' })] : []), ...(m.meaning ? [h('span', 'wm-m', m.meaning)] : []), so);
    const cmp = h('div', 'wml-cmp');
    card.append(head, cmp);
    void showStrokeCompare(cmp, m.word, m.ink).then((ok) => { if (!ok) cmp.replaceChildren(h('p', 'sub', 'Your strokes could not be compared')); });
    return card;
  }));
}

// 0.9.9.9: the battle log is a coloured line that pops in (red: they hit, grey-violet: they fumbled, orange: the
// dragon) and fades after a few seconds — it was a faint grey line nobody noticed
let logFade = 0;
export function logLine(text: string, kanji?: string) {
  const el = $('log');
  const tone = /fumbled/.test(text) ? 'miss' : /claws|Fire breath/.test(text) ? 'boss' : /cast for/.test(text) ? 'hit' : 'info';
  const icon = { miss: '✗', boss: '▲', hit: '✦', info: '•' }[tone]; // (0.9.9.9.7.4: no emoji)
  const line = h('span', `log-line ${tone}`);
  line.append(h('span', 'log-ico', icon), h('span', 'log-t', text));
  if (kanji) line.append(h('span', 'k', kanji, { lang: 'ja' }));
  el.replaceChildren(line);
  clearTimeout(logFade);
  logFade = window.setTimeout(() => line.classList.add('fade'), 4500);
}

// ── results ─────────────────────────────────────────────────────────────────
const REASONS: Record<GameOverReason, string> = {
  ko: 'Knock-out', time: 'Time up', forfeit: 'A player left the battle',
  boss_slain: 'The Black Dragon has fallen', party_wiped: 'The party was burned to ash',
};

/** `history`: shown again from Match history (no rematch, a way back to the list instead). */
export function showResults(mode: GameMode, players: PlayerView[], you: PlayerId, winnerId: PlayerId | null, teamWon: boolean | null, reason: GameOverReason, stats: Record<PlayerId, PlayerStats>, opts: { history?: { at: number } } = {}) {
  stopCountdown();
  const outcome = mode === 'boss' ? (teamWon ? 'win' : 'loss') : winnerId === null ? 'draw' : winnerId === you ? 'win' : 'loss';
  $('resultMode').replaceChildren(modeBadge(mode), h('span', 'rm-name', MODE_LABEL[mode]), ...(opts.history ? [h('span', 'rm-date', dateTime(opts.history.at))] : []));
  const title = $('resultTitle');
  title.className = `result-title ${outcome}`;
  title.textContent = outcome === 'win' ? 'VICTORY' : outcome === 'loss' ? 'DEFEAT' : 'DRAW';
  if (mode === 'boss') $('resultReason').textContent = reason === 'time' && teamWon ? 'Time up - you held the dragon off!' : teamWon ? REASONS.boss_slain : reason === 'time' ? 'Time up - you held the dragon off!' : REASONS[reason];
  // (0.9.9.9.9.9 round 7: a forfeit says whose — you gave up, or they did)
  else $('resultReason').textContent = reason === 'time' ? 'Time up - most HP left wins' : reason === 'forfeit' && outcome !== 'draw' ? (outcome === 'loss' ? 'You forfeited' : 'Your opponent forfeited') : REASONS[reason];
  // 0.9.9.9.9.5: one row of equal tiles — Rematch · Replay · Lobby · Menu (an old match from history: Replay only). The
  // Replay tile waits, greyed, until the server says the match was kept (Deck Duel isn't recorded).
  for (const id of ['rematch', 'resultLobby', 'leave', 'rematchStatus']) $(id).hidden = !!opts.history;
  const rw = $<HTMLButtonElement>('replayWatch');
  rw.hidden = !!opts.history || mode === 'deck'; rw.disabled = true;
  $('historyBackRow').hidden = !opts.history;

  // 0.9.9.9.5: a result can lack your own numbers (a match from history saved under another id, a game you left
  // before it ended) — it crashed the screen ("reading 'damageDealt'"); an empty column instead
  const EMPTY: PlayerStats = { damageDealt: 0, attempts: 0, correct: 0, accuracy: 0, avgResponseMs: null, bestCombo: 0, words: [], struggled: [] };
  stats = Object.fromEntries(Object.entries(stats ?? {}).filter(([, v]) => !!v).map(([k, v]) => [k, { ...EMPTY, ...v, words: v.words ?? [], struggled: v.struggled ?? [] }]));
  const otherId = Object.keys(stats).find((id) => id !== you);
  const me = stats[you] ?? EMPTY;
  const other = otherId ? stats[otherId] : undefined;
  const otherName = players.find((p) => p.id === otherId)?.name ?? (mode === 'boss' ? 'Ally' : 'Opponent');
  const rows: Array<[string, (s: PlayerStats) => string]> = [
    [mode === 'boss' ? 'Damage to dragon' : 'Damage dealt', (s) => String(s.damageDealt)],
    ['Accuracy', (s) => (s.attempts ? `${Math.round(s.accuracy * 100)}% (${s.correct}/${s.attempts})` : '—')],
    ['Avg response', (s) => (s.avgResponseMs !== null ? secs(s.avgResponseMs) : '—')],
    ['Best combo', (s) => `×${s.bestCombo}`],
  ];
  const cmp = $('statCompare');
  const allies = Object.keys(stats).filter((id) => id !== you);
  cmp.classList.toggle('multi', allies.length > 1);
  if (allies.length > 1) {
    // a bigger boss party: one column per player, labels on the left
    cmp.style.gridTemplateColumns = `auto repeat(${allies.length + 1}, minmax(0, 1fr))`;
    const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? 'Ally';
    cmp.replaceChildren(h('div'), h('div', 'h me', youLabel(players, you)), ...allies.map((id) => { const p = players.find((x) => x.id === id); const el = h('div', 'h', nameOf(id)); return p ? markProfile(el, p) : el; }));
    for (const [label, fmt] of rows) cmp.append(h('div', 'lbl', label), h('div', 'v', fmt(me)), ...allies.map((id) => h('div', 'v', fmt(stats[id]))));
  } else {
    cmp.style.gridTemplateColumns = '';
    const on = h('div', 'h r', other ? otherName : '');
    const op = players.find((p) => p.id === otherId);
    if (op) markProfile(on, op);
    cmp.replaceChildren(h('div', 'h me', youLabel(players, you)), h('div'), on);
    for (const [label, fmt] of rows) cmp.append(h('div', 'v', fmt(me)), h('div', 'lbl', label), h('div', 'v r', other ? fmt(other) : ''));
  }

  const byKanji = new Map(me.words.map((w) => [w.kanji, w]));
  $('struggledBox').hidden = me.struggled.length === 0;
  $('missedSave').hidden = true; // filled in when the server reports which words it saved (decks.ts)
  $('struggled').replaceChildren(
    ...me.struggled.filter((k) => byKanji.has(k)).map((k) => {
      const w = byKanji.get(k)!;
      // a red card; once the server says which words it saved, decks.ts adds the tick (tap to keep it out of the deck)
      const so = h('button', 'so-btn', '筆', { type: 'button', title: 'Stroke order', 'aria-label': 'Stroke order', lang: 'ja' });
      so.onclick = (e) => { e.stopPropagation(); openStrokeDialog(w.kanji, w.reading, w.meaning); };
      const card = append(h('div', 'card miss-card', undefined, { tabindex: '0', 'data-kanji': w.kanji }), h('div', 'k', w.kanji, { lang: 'ja' }), h('div', 'r', w.reading, { lang: 'ja' }), h('div', 'm', w.meaning), so);
      card.onclick = () => openStrokeDialog(w.kanji, w.reading, w.meaning);
      return card;
    }),
  );

  // 0.9.9.9.8: the words of everyone in the match — yours first, then a tab for each other player (their words, how
  // they did on each, how fast); it was only your own
  const tabs = $('wordTabs');
  const who = [you, ...Object.keys(stats).filter((id) => id !== you)].filter((id) => stats[id]);
  tabs.hidden = who.length < 2;
  const showWords = (id: string) => {
    for (const b of tabs.querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-selected', String(b.dataset.who === id));
    fillWords(stats[id] ?? EMPTY);
  };
  tabs.replaceChildren(...who.map((id) => {
    const p = players.find((x) => x.id === id);
    const b = h('button', 'word-tab', id === you ? youLabel(players, you) : p?.name ?? (mode === 'boss' ? 'Ally' : 'Opponent'), { type: 'button', role: 'tab', 'aria-selected': String(id === you) });
    b.dataset.who = id;
    b.onclick = () => showWords(id);
    return b;
  }));
  showWords(you);
  fillWriteMisses(!opts.history); // (0.9.9.9.9.9 round 7: your writing mistakes again - not for an old match)
  $('xpLine').hidden = true;
  $<HTMLButtonElement>('rematch').disabled = false;
  setRematchLabel('Rematch');
  $('rematchStatus').textContent = '';
  show('results');
}

/** the results table: one player's words */
function fillWords(s: PlayerStats) {
  $('wordRows').replaceChildren(
    ...s.words.map((w) => {
      const result =
        w.attempts === 0 ? h('span', 'na', 'not seen')
        : w.correct === w.attempts ? h('span', 'ok', `✓ ${w.correct}/${w.attempts}`)
        : h('span', 'no', `✗ ${w.correct}/${w.attempts}`);
      const k = h('td', 'k clickable', w.kanji, { lang: 'ja', title: 'Stroke order' });
      k.onclick = () => openStrokeDialog(w.kanji, w.reading, w.meaning);
      return append(h('tr'),
        k, h('td', 'rd', w.reading, { lang: 'ja' }), h('td', '', w.meaning),
        append(h('td'), result), h('td', '', w.avgMs !== null ? secs(w.avgMs) : '—'));
    }),
  );
  // (a player who saw no words — they left at once — still gets a line, not an empty table)
  if (!s.words.length) $('wordRows').append(append(h('tr'), h('td', 'na', 'No words in this match', { colspan: '5' })));
}

export function showXp(gained: number, level: number, levelUp: boolean) {
  const el = $('xpLine');
  el.hidden = false;
  el.replaceChildren(h('span', '', gained > 0 ? `+${gained} XP` : 'No XP - the match was forfeited'));
  if (levelUp) el.append(h('span', 'lvup', `Level ${level}!`));
}

export function setRematchStatus(votes: PlayerId[], you: PlayerId, playerCount: number, minPlayers: number) {
  const youVoted = votes.includes(you);
  $<HTMLButtonElement>('rematch').disabled = youVoted;
  if (playerCount < minPlayers) {
    setRematchLabel('Lobby');
    $<HTMLButtonElement>('rematch').disabled = false;
    $('rematchStatus').textContent = 'Your opponent left.';
  } else if (votes.length === 0) $('rematchStatus').textContent = '';
  else $('rematchStatus').textContent = youVoted ? 'Waiting for the others to accept…' : 'Rematch requested!';
}

// ── modes, characters, other players' profiles, match history ────────────────
export const MODE_ICON: Record<GameMode, string> = { reading: '読', rapid: '速', writing: '書', boss: '竜', deck: '札', chess: '将', clash: '闘' };

/** The mode's logo (the same kanji as on the mode cards; Kanji chess: the white knight, round 3). */
export function modeBadge(mode: GameMode): HTMLElement {
  const b = h('span', `mode-badge ${mode}`, mode === 'chess' ? undefined : MODE_ICON[mode], { lang: 'ja', title: MODE_LABEL[mode], 'aria-label': MODE_LABEL[mode] });
  if (mode === 'chess') b.append(knightImg());
  return b;
}
/** 0.9.9.9.9.7 (round 3): Kanji chess's icon everywhere — the white knight piece (its 馬), not the kanji 将 */
export function knightImg(): HTMLImageElement {
  const i = document.createElement('img');
  i.src = 'chess/wn.webp'; i.alt = ''; i.className = 'knight-ic'; i.draggable = false; i.decoding = 'async';
  return i;
}

/** 0.9.9.9.9.5: the Rematch tile keeps its icon when its word changes */
function setRematchLabel(text: string) { const s = $('rematch').querySelector('span'); if (s) s.textContent = tr(text); else $('rematch').textContent = tr(text); }

/** The character someone played: a Deck Duel hero, otherwise their level's wizard. */
export function characterEl(character: string, mode: GameMode, side: 'me' | 'opp' = 'me'): HTMLElement {
  const el = h('span', 'char-sprite');
  const heroes = ['goblin', 'knight', 'witch', 'wizard'];
  el.innerHTML = mode === 'deck' && heroes.includes(character)
    ? heroSvg(character as 'goblin', side)
    : avatarSvg((['goblin', 'kid', 'human', 'knight', 'witch', 'wizard'].includes(character) ? character : 'wizard') as Avatar, side);
  el.title = character[0].toUpperCase() + character.slice(1);
  return el;
}

/** 0.9.9.9.9.8 (round 7): an AI player's name says so — a small "AI" tag after it, wherever it shows */
export const aiChip = () => h('span', 'ai-chip', 'AI', { title: tr('An AI player - it plays at its own hours and never writes') });

/** Clicking this name shows the player's profile card. */
export function markProfile(el: HTMLElement, p: { id: string; bot?: string | null; name?: string; ai?: boolean }) {
  if (!p.bot || p.ai) knowPlayer(p.id, p.name); // (0.9.9.9.6.3: "@name" in a chat now leads to them)
  el.dataset.profile = p.id;
  if (p.bot && !p.ai) el.dataset.bot = p.bot; // (round 7: an AI player has a profile of its own)
  if (p.name) el.dataset.name = p.name;
  el.classList.add('plink');
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.title = 'View profile';
  return el;
}

export const dateTime = (at: number) => new Date(at).toLocaleString(locale(), { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** A small floating card next to the clicked name. */
export interface ProfileActions { relation: 'self' | 'friend' | 'incoming' | 'outgoing' | 'none'; addFriend: () => Promise<void>; accept: () => Promise<void>; challenge: (mode: GameMode) => void; canChallenge: boolean; /** 0.9.9.9.9.6 (round 4): a game of Kanji chess */ chess?: () => void; /** and of Grammar Clash */ clash?: () => void; /** 0.9.9.9.5.2 */ remove?: () => Promise<void>;
  /** 0.9.9.9.5.5: their whole profile (look + achievements) */ view?: () => void; /** 0.9.9.9.6: Messages */ message?: () => void; /** 0.9.9.9.5.5: their lobby is open */ join?: { label: string; mode: string; go: () => void };
  /** 0.9.9.9.9: they're in a game — watch it */ watch?: () => void; /** 0.9.9.9.9.2: Block and Report */ safety?: HTMLElement | null }
export function showProfileCard(anchor: HTMLElement, p: PublicProfile | { bot: string; name: string } | 'loading' | 'missing', actions?: ProfileActions) {
  const pop = $('otherPop');
  const body: HTMLElement[] = [];
  if (p === 'loading') body.push(h('p', 'hint', 'Loading…'));
  else if (p === 'missing') body.push(h('p', 'hint', 'This player can no longer be viewed.'));
  else if ('bot' in p) {
    body.push(append(h('div', 'pp-head'), h('div', 'pp-pic', 'Bot'), append(h('div'), h('div', 'pp-name', p.name), h('div', 'pp-level', p.bot === 'BEGINNER' ? 'Bot · beginner' : `Bot · knows ${p.bot}`))),
      h('p', 'hint', 'A computer opponent. It gets words right about as often as a learner of its level would.'));
  } else {
    const pic = h('div', 'pp-pic' + (p.pic ? ' has-pic' : '') + borderCls(p.border), p.pic ? '' : p.name.slice(0, 1).toUpperCase());
    const img = picEl(p.pic, 'pic fill');
    if (img) pic.append(img);
    body.push(
      append(h('div', 'pp-head'), pic, append(h('div'), append(h('div', 'pp-name', p.name), ...(p.ai ? [aiChip()] : [])), ...(p.login ? [h('div', 'pp-login', `@${p.login}`)] : []), ...(p.status ? [statusLine(p.status)] : []), h('div', 'pp-level', `Lv ${p.level}`), ...[leagueChip(p.league), rankChip(p.rank), badgeRowFn?.(p.badges)].filter((x): x is HTMLElement => !!x))),
      statsCard({ wins: p.wins, losses: p.losses, learned: p.learned, ...(p.today !== undefined ? { today: p.today } : {}) }),
      streakCard(p.streak ?? 0, Math.max(p.bestStreak ?? 0, p.streak ?? 0)),
      h('p', 'hint pc-since', `Playing since ${new Date(p.since).toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric' })}`),
    );
    if (p.ai) body.push(h('p', 'hint pp-ai', tr('An AI player: it plays at its own hours, takes a seat in the online queue when nobody else is there, plays the Daily challenge and accepts friend requests - but it never writes. Games against it are never ranked.')));
    if (actions && actions.relation !== 'self') body.push(profileActions(p, p.ai ? { ...actions, message: undefined, canChallenge: false, chess: undefined, clash: undefined, join: undefined, watch: undefined } : actions));
  }
  pop.replaceChildren(...body);
  pop.hidden = false;
  const r = zrect(anchor);
  const w = Math.min(300, viewW() - 24);
  pop.style.width = `${w}px`;
  pop.style.left = `${Math.max(12, Math.min(viewW() - w - 12, r.left + r.width / 2 - w / 2))}px`;
  // (0.9.9.9.6.3: by the card's real height — it outgrew the old 240 px guess and ran off the bottom; above the
  // name when there's room there, otherwise as low as it fits)
  const below = r.bottom + 8, hgt = pop.offsetHeight, room = viewH() - 12;
  pop.style.top = `${below + hgt <= room ? below : r.top - 8 - hgt >= 12 ? r.top - 8 - hgt : Math.max(12, room - hgt)}px`;
}
export const hideProfileCard = () => { $('otherPop').hidden = true; };
/** keep the whole card on screen (it grows when the Challenge mode list opens) */
function clampProfileCard() {
  const pop = $('otherPop');
  const top = parseFloat(pop.style.top) || 0, hgt = pop.offsetHeight;
  if (top + hgt > viewH() - 12) pop.style.top = `${Math.max(12, viewH() - 12 - hgt)}px`;
}

const ACT_ICON: Record<string, string> = {
  view: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 20c1.2-4 4.3-6 8-6s6.8 2 8 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  message: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  challenge: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l9 9M20 4l-9 9M7 17l-3 3M17 17l3 3M5 13l6 6M19 13l-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  remove: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20c1-3.6 3.6-5.5 7-5.5 1.3 0 2.5.3 3.5.8M16 15l5 5M21 15l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
/** a button with a drawn icon; 0.9.9.9.9.3: the icon only, round, its words as the tooltip (and for screen readers) */
function actBtn(cls: string, icon: keyof typeof ACT_ICON, text: string): HTMLButtonElement {
  const b = h('button', `${cls} pp-icon`) as HTMLButtonElement;
  b.type = 'button';
  const i = h('i', 'pp-ic'); i.innerHTML = ACT_ICON[icon];
  b.append(i, h('span', 'sr', tr(text)));
  b.title = tr(text); b.setAttribute('aria-label', tr(text));
  return b;
}
/** Under someone's profile: Add friend (or accept their request), and Challenge a friend to a game. */
function profileActions(p: PublicProfile, a: ProfileActions): HTMLElement {
  const box = h('div', 'pp-actions');
  const msg = h('p', 'hint pp-msg');
  // 0.9.9.9.5.5: an open lobby — join it from here
  if (a.join) {
    const j = h('button', 'pill primary pp-join', `⇥ Join their lobby · ${a.join.label}`) as HTMLButtonElement;
    j.title = a.join.mode;
    j.onclick = () => { hideProfileCard(); a.join!.go(); };
    box.append(j);
  }
  // 0.9.9.9.9: in a game: watch it
  if (a.watch) { const w = h('button', 'pill primary pp-watch', tr('Watch their game')) as HTMLButtonElement; w.type = 'button'; w.onclick = () => a.watch!(); box.append(w); }
  // 0.9.9.9.6.2: the buttons in an even grid — two to a row, the same size, each with a drawn icon
  const grid = h('div', 'pp-grid pp-icons'); // (0.9.9.9.9.3: one row of icons)
  if (a.view) { const v = actBtn('pill pp-view', 'view', 'View profile'); v.onclick = () => a.view!(); grid.append(v); }
  if (a.message) { const m = actBtn('pill pp-msg-btn', 'message', 'Message'); m.onclick = () => a.message!(); grid.append(m); }
  box.append(grid);
  if (a.relation === 'none' || a.relation === 'incoming') {
    const b = h('button', 'pill primary', a.relation === 'incoming' ? '✓ Accept friend request' : '+ Add friend') as HTMLButtonElement;
    b.onclick = async () => {
      b.disabled = true;
      try { await (a.relation === 'incoming' ? a.accept() : a.addFriend()); b.textContent = a.relation === 'incoming' ? '✓ Friends' : '✓ Request sent'; }
      catch (e) { msg.textContent = (e as Error).message; b.disabled = false; }
    };
    box.append(b);
  } else if (a.relation === 'outgoing') box.append(h('button', 'pill', '✓ Request sent', { disabled: '' }));
  if (a.relation === 'friend') {
    const c = actBtn('pill challenge-btn', 'challenge', 'Challenge');
    const modes = h('div', 'pp-modes');
    modes.hidden = true;
    for (const m of ['reading', 'writing', 'rapid', 'boss', 'deck', 'chess', 'clash'] as GameMode[]) { // (0.9.9.9.9.6 round 5: chess and Grammar Clash in the same room)
      const mb = h('button', 'pill pp-mode', MODE_LABEL[m]) as HTMLButtonElement;
      mb.prepend(modeBadge(m));
      mb.onclick = () => { a.challenge(m); hideProfileCard(); };
      modes.append(mb);
    }
    c.disabled = !a.canChallenge;
    if (!a.canChallenge) c.title = 'Finish your game first';
    c.onclick = () => { modes.hidden = !modes.hidden; clampProfileCard(); };
    // 0.9.9.9.5.2: remove a friend — asked first (0.9.9.9.9.6: in the game's own window; the second tap went unnoticed —
    // "I press it, nothing happens, I press again and they're gone")
    const rm = actBtn('pill remove-friend-btn', 'remove', 'Remove friend');
    rm.onclick = async () => {
      if (!a.remove) return;
      if (!(await confirmBox('Remove friend?', `Remove ${p.name} from your friends?`, 'Remove', 'Cancel'))) return;
      rm.disabled = true;
      try { await a.remove(); hideProfileCard(); toast(tr(`${p.name} is no longer your friend`)); }
      catch (e) { msg.textContent = (e as Error).message; rm.disabled = false; }
    };
    grid.append(c, rm);
    box.append(modes);
  }
  if (a.safety) grid.append(...a.safety.children); // (Block and Report in the same row)
  box.append(msg);
  return box;
}

/** 0.9.9.9.5.5: "Are you sure?" — resolves true for yes (Esc / the backdrop / "Stay" is no) */
export function confirmBox(title: string, text: string, yes = 'Leave', no = 'Stay', danger = true): Promise<boolean> {
  const d = $<HTMLDialogElement>('confirmDialog');
  $('confirmYes').classList.toggle('danger', danger); // (0.9.9.9.9.5: "Save and watch" isn't a red button)
  $('confirmTitle').textContent = tr(title);
  $('confirmText').textContent = tr(text);
  $('confirmYes').textContent = tr(yes);
  $('confirmNo').textContent = tr(no);
  return new Promise((done) => {
    let answered = false;
    const finish = (v: boolean) => { if (answered) return; answered = true; d.removeEventListener('close', onClose); if (d.open) d.close(); done(v); };
    const onClose = () => finish(false);
    $('confirmYes').onclick = () => finish(true);
    $('confirmNo').onclick = () => finish(false);
    d.onclick = (e) => { if (e.target === d) finish(false); };
    d.addEventListener('close', onClose);
    if (!d.open) d.showModal();
    $('confirmNo').focus();
  });
}

/** 0.9.9.9.9.6 (round 5): a message in a window, one button (the confirm window, without its No) */
export function alertBox(title: string, text: string, ok = 'OK'): Promise<void> {
  $('confirmNo').hidden = true;
  return confirmBox(title, text, ok, '', false).then(() => { $('confirmNo').hidden = false; });
}

/** Match history: one row per game, newest first. */
export function showHistory(list: MatchSummary[] | null, onOpen: (id: string) => void) {
  const box = $('historyList');
  if (!list) box.replaceChildren(h('p', 'hint center', 'Loading…'));
  else if (!list.length) box.replaceChildren(h('p', 'hint center', 'No matches yet - your finished games will show up here.'));
  else box.replaceChildren(...list.map((m) => {
    const row = h('button', `hist-row ${m.outcome}`);
    const vs = h('span', 'hist-vs');
    m.opponents.forEach((o, i) => {
      if (i) vs.append(', ');
      vs.append(markProfile(h('span', '', o.name), { id: o.id, bot: o.bot ? (o.name.match(/(?:AI|Bot) (N\d)/)?.[1] ?? 'Bot') : null, name: o.name }));
      if (o.ai) vs.append(aiChip()); // (0.9.9.9.9.8 round 7)
    });
    row.append(
      characterEl(m.character, m.mode),
      append(h('span', 'hist-mode'), modeBadge(m.mode), append(h('span', 'hist-mode-text'), append(h('span', 'hist-mode-name', MODE_LABEL[m.mode]), h('span', `hist-ranked${m.ranked ? ' on' : ''}`, m.ranked ? 'Ranked' : 'Unranked')), m.opponents.length ? append(h('span', 'hist-vs-line'), 'vs ', vs) : h('span', 'hist-vs-line', 'solo'))),
      h('span', 'hist-result', m.outcome === 'win' ? 'VICTORY' : m.outcome === 'loss' ? 'DEFEAT' : 'DRAW'),
      h('span', 'hist-date', dateTime(m.at)),
    );
    row.onclick = (e) => { if (!(e.target as HTMLElement).closest('[data-profile]')) onOpen(m.id); };
    return row;
  }));
  show('history');
}

/** 0.9.9.9.9.5: match history → Saved: the replays saved to your account (kept for good, a few at most) */
export function showSavedReplays(list: SavedReplay[] | null, max: number, onWatch: (id: string) => void, onRemove: (id: string) => void) {
  const box = $('savedList');
  $('savedCount').textContent = list ? `${list.length}/${max}` : '';
  if (!list) { box.replaceChildren(h('p', 'hint center', 'Loading…')); return; }
  const note = h('p', 'hint saved-note', `Replays are kept for a week. Save one (the Replay button on the results) and it stays here for good - up to ${max}.`);
  if (!list.length) { box.replaceChildren(note, h('p', 'hint center', 'No saved replays yet.')); return; }
  box.replaceChildren(note, ...list.map((r) => {
    const mode = (r.mode in MODE_LABEL ? r.mode : 'reading') as GameMode;
    const row = h('div', 'hist-row saved-row');
    const watch = h('button', 'saved-watch', 'Watch', { type: 'button' });
    watch.onclick = () => onWatch(r.id);
    const del = h('button', 'saved-del', '', { type: 'button', title: 'Remove', 'aria-label': 'Remove' });
    del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/></svg>';
    del.onclick = () => onRemove(r.id);
    row.append(
      append(h('span', 'hist-mode'), modeBadge(mode), append(h('span', 'hist-mode-text'), h('span', 'hist-mode-name', MODE_LABEL[mode]), h('span', 'hist-vs-line', dateTime(r.at)))),
      watch, del,
    );
    return row;
  }));
}

/** Colour an element's combo / Omnipotence flames (sets --f0..--f3 from the flame's colour). */
export function paintFlame(el: HTMLElement, flame: string | null | undefined) {
  el.dataset.flame = flame ?? 'blue';
  flameShades(flame).forEach((c, i) => el.style.setProperty(`--f${i}`, c));
}

// 0.9.9.4.4.7: on a phone the tab rows scroll sideways — the tab you pick slides fully into view
document.addEventListener('click', (e) => {
  const tab = (e.target as Element | null)?.closest?.('.cust-tabs > button');
  if (tab) tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
});


// (screenshots in CI: kb:debugui=1 lets a scenario show the combo counter at any count)
try {
  if (localStorage.getItem('kb:debugui') === '1') (window as unknown as { __kwCombo: (n: number, flame?: string) => void }).__kwCombo = (n, flame = '#ff7a2a') => comboHud(n, flame);
} catch { /* no storage */ }
