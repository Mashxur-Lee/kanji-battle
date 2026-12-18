// 0.9.9.9.9.9 (round 14): keys and coins on the screen, the pictures of weapons and their rarity colours, and the window that says what
// arrived while you weren't looking. (The rules are in shared/gacha.ts, the chests in convene.ts, the shop in shopui.ts.)
import { STAFFS, type Rarity, type WeaponKind } from '../shared/progress';
import { addRewards, newWallet, type News, type Purse, type Reward, type ShopKind } from '../shared/gacha';
import { api, type Profile } from './api';
import { locale, tr } from './i18n';
import * as audio from './audio';
import * as ui from './ui';

const h = (tag: string, cls = '', text?: string | number): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
};
/** where the keys and the coins lead (main.ts) */
export const goTo: { convene: (kind?: WeaponKind) => void; shop: (kind?: ShopKind) => void; dailies: () => void } = { convene: () => {}, shop: () => {}, dailies: () => {} };
/** a purse for a profile that has none (an older server, or offline before the first visit) */
export const purseIn = (p: Profile | null | undefined): Purse => p?.purse ?? { ...newWallet(), news: [], points: 0, claimed: [] };

// ── pictures ──
export type PurseIcon = 'key' | 'coin' | 'xp';
const V = () => encodeURIComponent(document.documentElement.dataset.v ?? '');
const REV = 1; // (the pictures in public/convene are drawn again: one up, browsers keep them a week)
export const pic = (name: string) => `/convene/${name}.webp?v=${V()}-${REV}`;
export function purseIcon(which: PurseIcon, cls = ''): HTMLImageElement {
  const i = document.createElement('img');
  i.src = pic(which); i.alt = ''; i.draggable = false; i.className = `pi pi-${which}${cls ? ` ${cls}` : ''}`;
  return i;
}
/** scripts/convene-pics.mts draws them in this order */
const COLS = 10, ROWS = Math.ceil(STAFFS.length / COLS);
/** a weapon, or a colour of one */
export function weaponPic(id: string, cls = ''): HTMLElement {
  const i = Math.max(0, STAFFS.findIndex((s) => s.id === id)), e = h('span', `wp${cls ? ` ${cls}` : ''}`);
  e.style.backgroundImage = `url(${pic('weapons')})`;
  e.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
  e.style.backgroundPosition = `${((i % COLS) / (COLS - 1)) * 100}% ${(Math.floor(i / COLS) / (ROWS - 1)) * 100}%`;
  return e;
}
/** the same, large: the small one until the large picture is here */
export function weaponArt(id: string): HTMLElement {
  const e = weaponPic(id, 'large'), src = pic(`w/${id}`), i = new Image();
  i.onload = () => { e.style.background = `url(${src}) center / contain no-repeat`; };
  i.src = src;
  return e;
}
const STAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.2 12.6 7l6.2.7-4.6 4.2 1.3 6.2L10 15l-5.5 3.1 1.3-6.2L1.2 7.7 7.4 7z"/></svg>';
export function stars(r: Rarity): HTMLElement {
  const e = h('span', 'stars');
  e.innerHTML = STAR.repeat(r); e.setAttribute('role', 'img'); e.setAttribute('aria-label', tr(`${r} stars`));
  return e;
}
export const num = (n: number) => n.toLocaleString(locale());
/** (round 15, the owner: "make the keys and coins smaller") 20,630 on a phone is 20.6K (rounded down: never more than there is) */
const narrow = matchMedia('(max-width: 900px)');
const short = (n: number) => (narrow.matches && n >= 10_000 ? `${(Math.floor(n / 100) / 10).toLocaleString(locale(), { maximumFractionDigits: n < 100_000 ? 1 : 0 })}K` : num(n));
narrow.addEventListener('change', () => { for (const k of ['keys', 'coins'] as const) { const b = document.querySelector(`#purse .pu-${k} b`); if (b && shown) b.textContent = short(shown[k]); } });
/** (round 15) a small tick: you have it */
export function tick(): HTMLElement {
  const e = h('span', 'own-tick');
  e.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 6.4 5 8.8 9.6 3.6"/></svg>';
  return e;
}

// ── a reward, as pictures and numbers: "2 keys, 150 coins, 500 XP" ──
const PARTS = [['keys', 'key'], ['coins', 'coin'], ['xp', 'xp']] as const;
export function rewardNodes(r: Reward, cls = 'rw-chip'): HTMLElement[] {
  return PARTS.filter(([k]) => r[k]).map(([k, icon]) => {
    const c = h('span', `${cls} ${k}`);
    c.append(purseIcon(icon), h('b', '', num(r[k]!)));
    c.title = tr(k === 'xp' ? `${r.xp} XP` : `${r[k]} ${k}`);
    return c;
  });
}

// ── the purse at the top: on every page but a battle, a quiz, a lesson (style.css hides it there by body[data-screen]) ──
let shown: { keys: number; coins: number } | null = null;
export function renderPurse(p: Profile | null) {
  const box = document.getElementById('purse');
  if (!box) return;
  box.hidden = !p?.purse;
  if (!p?.purse) { shown = null; return; }
  if (!box.childElementCount) {
    for (const [k, icon, label, go] of [['keys', 'key', 'Keys - they open chests in Convene', () => goTo.convene()], ['coins', 'coin', 'Coins - spend them in the shop', () => goTo.shop()]] as const) {
      const b = h('button', `pu-b pu-${k}`) as HTMLButtonElement;
      b.type = 'button'; b.title = tr(label); b.onclick = go;
      b.append(purseIcon(icon), h('b', '', ''));
      box.append(b);
    }
  }
  const was = shown;
  shown = { keys: p.purse.keys, coins: p.purse.coins };
  for (const k of ['keys', 'coins'] as const) {
    const b = box.querySelector<HTMLElement>(`.pu-${k}`)!, n = b.querySelector('b')!, to = shown[k], from = was ? was[k] : to;
    b.setAttribute('aria-label', tr(k === 'keys' ? `${to} keys` : `${to} coins`));
    cancelAnimationFrame(Number(b.dataset.raf ?? 0));
    b.title = `${num(to)} - ${tr(k === 'keys' ? 'Keys - they open chests in Convene' : 'Coins - spend them in the shop')}`;
    if (from === to) { n.textContent = short(to); continue; }
    // (it counts to the new number, and the picture hops when there is more)
    if (to > from) b.querySelector('img')!.animate([{ translate: '0 0' }, { translate: '0 -5px', offset: 0.35 }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
    const t0 = performance.now(), step = (t: number) => {
      const q = Math.min(1, (t - t0) / 700), e = 1 - (1 - q) ** 3;
      n.textContent = short(Math.round(from + (to - from) * e));
      if (q < 1) b.dataset.raf = String(requestAnimationFrame(step));
    };
    b.dataset.raf = String(requestAnimationFrame(step));
  }
}

// ── news: welcome keys, a month's goals, a league, a gift, yesterday's rewards nobody took ──
const leaguesShown = new Set<string>();
/** the league-up screen showed this league's keys already */
export const leagueShown = (league: string) => { leaguesShown.add(league); };
const LEAGUE: Record<string, string> = { KANA: 'Kana' };
function why(n: News): string {
  if (n.kind === 'welcome') return tr('Welcome! Your first keys open your first chests in Convene.');
  if (n.kind === 'month') return tr('This month\'s goals are done');
  if (n.kind === 'league') return tr(`You reached the ${LEAGUE[n.what ?? ''] ?? n.what} league`);
  if (n.kind === 'gift') return tr('A gift from the Kanji Wizards team');
  if (n.kind === 'arenas') return tr('Arenas are free for everyone now: the coins you paid for yours are back');
  return tr('Rewards you earned and didn\'t collect');
}
let asking = 0, timer = 0, later: (() => void) | null = null;
/**
 * shows the news at the menu, once nothing else is open (the league-up screen, an unlock, the tutorial). (round 15) What arrived comes
 * into the purse with Collect, and only then: a window closed some other way (the phone's Back) opens again at the next visit to the menu
 */
export function checkNews(p: Profile, free: () => boolean, changed: (p: Profile) => void) {
  const news = (p.purse?.news ?? []).filter((n) => !(n.kind === 'league' && n.what && leaguesShown.has(n.what)));
  clearTimeout(timer); later = null;
  if (!(p.purse?.news ?? []).length || Date.now() < asking) return;
  const all = p.purse!.news.length, collect = async () => { asking = Date.now() + 4000; const r = await api.collect(all); newsOpen = null; changed(r.profile); };
  if (!news.length) { void collect().catch(() => {}); return; }
  const open = () => {
    if (ui.currentScreen() !== 'menu') { later = open; return; } // (never over a lesson or a page opened meanwhile: back at the menu)
    later = null;
    if (!free() || document.querySelector('dialog[open], .tutorial-overlay:not([hidden])')) { timer = window.setTimeout(open, 900); return; }
    if (newsOpen?.isConnected) return;
    showNews(news, collect);
  };
  timer = window.setTimeout(open, 500);
}
let newsOpen: HTMLDialogElement | null = null;
// (a page or a game that opens meanwhile is not covered by it)
ui.onScreen((s) => {
  if (s === 'menu' && later) { clearTimeout(timer); timer = window.setTimeout(later, 700); }
  if (s !== 'menu') newsOpen?.close();
});
export function showNews(news: News[], collect: () => Promise<void>) {
  const d = document.createElement('dialog');
  newsOpen = d;
  d.className = 'friend-dialog news-got';
  d.dataset.win = 'fixed'; // (round 15, the owner: "the window that says kanji wizards gives you should have only collect button")
  d.addEventListener('cancel', (e) => e.preventDefault());
  d.setAttribute('aria-label', tr('You received'));
  const sum = addRewards(news), box = h('div', 'ng-sum');
  box.append(...rewardNodes(sum, 'ng-it'));
  d.append(h('h3', 'ng-h', tr('You received')), box);
  const list = h('ul', 'ng-list');
  // (the same reason twice is one line: two months, two gifts)
  for (const n of news) { const li = h('li'); li.append(h('span', '', why(n)), ...(news.length > 1 ? rewardNodes(n) : [])); list.append(li); }
  const ok = h('button', 'big ng-ok', tr('Collect')) as HTMLButtonElement;
  ok.type = 'button';
  ok.onclick = async () => {
    ok.disabled = true;
    try { await collect(); audio.sfx.coins(); d.close(); } catch (e) { ok.disabled = false; toastError(e); }
  };
  d.append(list, ok);
  d.addEventListener('close', () => { if (newsOpen === d) newsOpen = null; d.remove(); });
  document.body.append(d);
  d.showModal();
  audio.sfx.gift();
}

/** "3 keys a day…": where keys come from, when there are too few */
export function needKeys(have: number, want: number) {
  const d = document.createElement('dialog');
  d.className = 'friend-dialog need-keys';
  d.setAttribute('aria-label', tr('Not enough keys'));
  const ul = h('ul', 'nk-list');
  for (const [r, text] of [[{ keys: 3 }, 'a day from the daily tasks'], [{ keys: 10 }, 'for a month\'s goals (Progress)'], [{ keys: 5 }, 'for each league you reach']] as const) {
    const li = h('li'); li.append(...rewardNodes(r), h('span', '', tr(text))); ul.append(li);
  }
  const row = h('div', 'ng-btns');
  const go = h('button', 'big', tr('Today\'s tasks')) as HTMLButtonElement, x = h('button', 'big alt', tr('Close')) as HTMLButtonElement;
  go.type = x.type = 'button'; go.onclick = () => { d.close(); goTo.dailies(); }; x.onclick = () => d.close();
  row.append(x, go);
  d.append(h('h3', 'ng-h', tr('Not enough keys')), h('p', 'hint', tr(`You have ${have}, and this takes ${want}. Keys come from studying:`)), ul, row);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
export const toastError = (e: unknown) => ui.toast(tr((e as Error).message));
