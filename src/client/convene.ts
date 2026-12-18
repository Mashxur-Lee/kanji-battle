// 0.9.9.9.9.9 (round 14, the owner: "We need separate menu for gacha, where you select your weapon type banner, and try either 1x or 10x
// convene. On banner there will be the beautiful weapon artwork"): Convene - three banners (staffs, swords, spell books), a chest for one
// key or ten for ten, the odds as they are, your last chests. The chest itself opens in chest3d.ts; what was inside is shown here.
import { coloursOf, staffOf, weaponOf, WEAPON_KINDS, type Rarity, type WeaponKind } from '../shared/progress';
import { complete, copiesOf, DUPLICATE, goldChance, ODDS, raysOf, rayOf, weaponsIn, type Prize } from '../shared/gacha';
import { api, type Profile } from './api';
import { tr, locale } from './i18n';
import { strokesOfAll } from './strokes';
import { fittedPoints } from '../shared/lockword';
import { brushOutline, outlinePath, type Pt } from '../shared/brush';
import { WEAPON_JP } from '../shared/weaponnames';
import { needKeys, num, pic, purseIcon, purseIn, rewardNodes, stars, tick, toastError, weaponArt, weaponPic } from './purse';
import { playChest, preloadChest } from './chest';
import * as audio from './audio';
import * as ui from './ui';

const $ = ui.$;
const h = (tag: string, cls = '', text?: string | number): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
};
const btn = (cls: string, text = '') => { const b = h('button', cls, text) as HTMLButtonElement; b.type = 'button'; return b; };
export const KIND_NAME: Record<WeaponKind, string> = { staff: 'Staffs', sword: 'Swords', book: 'Spell books' };
const KEY = 'kb:banner';
let profile: Profile | null = null;
let kind: WeaponKind = 'staff';
/** the weapon on the banner, in one of its colours; null: its gold one */
let seen: string | null = null;
/** the guarantee as last drawn: after a chest it counts down to the new number (round 15: one for the three banners) */
let counted: number | null = null;
let onProfile: (p: Profile) => void = () => {};
let pulling = false;
try { const k = localStorage.getItem(KEY); if (WEAPON_KINDS.includes(k as WeaponKind)) kind = k as WeaponKind; } catch { /* private mode */ }

/** the profile changed (main.ts): a gift, a purchase - the numbers on the page follow */
export function conveneProfile(p: Profile) { profile = p; if (!$('convene').hidden && !pulling) render(); }
export function openConvene(p: Profile, changed: (p: Profile) => void, at?: WeaponKind) {
  profile = p; onProfile = changed; lines = null;
  if (at) pick(at, false);
  render();
  ui.show('convene');
  for (const k of WEAPON_KINDS) if (k !== kind) { const i = new Image(); i.src = pic(upright.matches ? `room-${k}-p` : `room-${k}`); } // (the other banners: no wait on a tap)
  setTimeout(preloadChest, 600);
}
function pick(k: WeaponKind, draw = true) {
  kind = k; seen = null;
  try { localStorage.setItem(KEY, k); } catch { /* private mode */ }
  if (draw) render(true);
}

/** puts a weapon (or a colour of it) on the banner */
function look(id: string, from: string) {
  seen = id;
  audio.sfx.cast(id, 1);
  render(true);
  $('cvBox').querySelector<HTMLElement>(`.${from}[data-w="${id}"]`)?.focus({ preventScroll: true });
}
/**
 * The weapon's colours (the owner: "instead of the 4 rainbow symbols … make color buttons, and if you press, it changes the color"): each
 * button is the weapon itself in that colour, and says which copy opens it.
 */
function colourButtons(cur: string): HTMLElement {
  const base = weaponOf(cur), have = copiesOf(purseIn(profile), base), row = h('div', 'cv-cols');
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', tr('Colours'));
  coloursOf(base).forEach((c, i) => {
    // (round 15, the owner: "instead of changing their texts to owned, put a tick for that weapon somewhere")
    const b = btn(`cv-col${c.id === cur ? ' on' : ''}${i < have ? ' own' : ''}`), say = tr(`Copy ${i + 1}`);
    b.dataset.w = c.id; b.title = c.name;
    b.setAttribute('aria-pressed', String(c.id === cur)); b.setAttribute('aria-label', `${tr(c.name)} - ${say}${i < have ? `, ${tr('Owned')}` : ''}`);
    b.append(weaponPic(c.id), h('small', '', say), ...(i < have ? [tick()] : []));
    b.onclick = () => { if (c.id !== cur) look(c.id, 'cv-col'); };
    row.append(b);
  });
  return row;
}
/** how many chests are left to the sure one, counting down on the banner (the owner: "it should show 5 star at 50 pulls, and after 10 pulls … at 40") */
function guarantee(left: number, of: number, full: boolean): HTMLElement {
  const p = h('p', 'cv-sure'), n = h('b'), t = h('span'), bar = h('i'), was = counted ?? left;
  const say = (x: number) => { const m = /^(\S+) (.*)$/.exec(tr(full ? `${x} chests to a certain ${num(DUPLICATE[5])} coins` : `${x} chests to a certain 5-star weapon`))!; n.textContent = m[1]; t.textContent = m[2]; };
  counted = left;
  bar.style.setProperty('--p', String((of - left) / of));
  p.append(n, t, bar);
  say(was);
  if (was !== left) {
    const t0 = performance.now(), step = (now: number) => { const q = Math.min(1, Math.max(0, now - t0 - 350) / 700); say(Math.round(was + (left - was) * (1 - (1 - q) ** 2))); if (q < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  return p;
}
/**
 * The weapon's Japanese name, written with the game's own brush (the logo's, src/shared/brush.ts), its reading beside it: across on a
 * computer, downwards on a phone. Without its strokes (offline) it is set in a Japanese font.
 */
const SVG = 'http://www.w3.org/2000/svg', INK = 8.4, PITCH = 94;
export const upright = matchMedia('(max-width: 900px)');
upright.addEventListener('change', () => { if (profile && ui.currentScreen() === 'convene' && !pulling) render(); });
export function inked([name, reading]: readonly [string, string], write: boolean): HTMLElement {
  const box = h('div', 'cv-jp'), down = upright.matches, chars = [...name];
  box.lang = 'ja'; box.dataset.noI18n = '';
  const plain = h('span', 'cv-jp-t', name);
  box.append(h('small', '', reading), plain);
  if (!name) return box;
  void strokesOfAll(chars).then((all) => {
    if (chars.some((c) => !all.get(c)?.length)) return;
    const svg = document.createElementNS(SVG, 'svg'), long = chars.length * PITCH;
    svg.setAttribute('viewBox', down ? `3 3 94 ${long}` : `3 3 ${long} 94`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', name); svg.style.setProperty('--n', String(chars.length));
    chars.forEach((c, i) => {
      const p = document.createElementNS(SVG, 'path'), at = i * PITCH, kana = /[ぁ-ん]/u.test(c);
      p.setAttribute('d', (fittedPoints(all.get(c)!, kana ? 62 : 84) as Pt[][]).map((st) => outlinePath(brushOutline(st, INK), down ? ([x, y]) => [x, y + at] : ([x, y]) => [x + at, y], 1, 0.1)).join(''));
      svg.append(p);
      if (write) p.animate([{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, clipPath: 'inset(0 0 -4% 0)' }], { duration: 300, delay: 120 + i * 110, easing: 'cubic-bezier(.3, .1, .3, 1)', fill: 'backwards' });
    });
    plain.replaceWith(svg);
  }, () => { /* (the plain name stays) */ });
  return box;
}
const ICON = {
  odds: '<path d="M4 19.5h16M6.5 19.5v-5M12 19.5V9M17.5 19.5V4.5"/>',
  log: '<path d="M4.2 12a7.8 7.8 0 1 0 2.4-5.6M4 4.5v3.6h3.6M12 7.8V12l3 2"/>',
};
function tool(icon: keyof typeof ICON, text: string, go: () => void) {
  const b = btn('cv-tool');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[icon]}</svg>`;
  b.append(h('span', '', text)); b.onclick = go;
  return b;
}
/**
 * The page is the tower itself: each banner is a place in it (rendered from the cinematic's own room), the weapon hanging in front, and
 * over it only what is needed - the owner: "your design very much looks like AI slop, not the placement, but the designing".
 */
function render(change = false) {
  const pu = purseIn(profile), box = $('cvBox'), list = weaponsIn(kind), gold = list.find((s) => s.rarity === 5)!;
  const pity = pu.pity, cur = staffOf(seen ?? gold.id), first = !box.childElementCount;
  // the three banners
  const tabs = h('div', 'cv-tabs');
  tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', tr('Banner'));
  for (const k of WEAPON_KINDS) {
    const b = btn(`cv-tab${k === kind ? ' on' : ''}`);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === kind));
    b.style.backgroundImage = `url(${pic(`room-${k}-s`)})`;
    b.append(weaponPic(weaponsIn(k).find((s) => s.rarity === 5)!.id), h('b', '', tr(KIND_NAME[k])));
    b.onclick = () => { if (k !== kind) { audio.sfx.cast(weaponsIn(k).find((s) => s.rarity === 5)!.id, 1); pick(k); } };
    tabs.append(b);
  }
  // its place in the tower, and the weapon in it
  const room = h('div', 'cv-room');
  room.style.backgroundImage = `url(${pic(upright.matches ? `room-${kind}-p` : `room-${kind}`)})`;
  const art = h('div', 'cv-art'), view = h('div', `cv-view ${kind}`);
  view.append(weaponArt(cur.id));
  art.append(view, colourButtons(cur.id));
  if (change) view.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  // what it is, and what else is inside
  const info = h('div', 'cv-info'), head = h('div', `cv-head r${cur.rarity}`), title = h('div', 'cv-title');
  title.append(h('h3', 'cv-name', cur.name), stars(cur.rarity));
  head.append(inked(WEAPON_JP[cur.id] ?? ['', ''], change || first), title, h('p', 'cv-blurb', cur.base ? tr(`A colour of the ${staffOf(cur.base).name}. Copy ${coloursOf(cur.base).indexOf(cur) + 1} opens it.`) : cur.blurb));
  const also = h('div', 'cv-also');
  for (const s of [...list].sort((a, b) => b.rarity - a.rarity)) {
    const on = weaponOf(cur.id) === s.id, own = copiesOf(pu, s.id) > 0, t = btn(`cv-it r${s.rarity}${on ? ' on' : ''}${own ? ' own' : ''}`);
    t.append(weaponPic(s.id), ...(own ? [tick()] : []));
    t.title = s.name; t.dataset.w = s.id; t.setAttribute('aria-pressed', String(on)); t.setAttribute('aria-label', `${tr(s.name)}, ${tr(`${s.rarity} stars`)}${own ? `, ${tr('Owned')}` : ''}`);
    t.onclick = () => { if (cur.id !== s.id) look(s.id, 'cv-it'); };
    also.append(t);
  }
  const tools = h('div', 'cv-tools');
  tools.append(tool('odds', tr('Odds'), showOdds), tool('log', tr('History'), showLog));
  const pulls = h('div', 'cv-pulls');
  for (const n of [1, 10] as const) {
    const b = btn(`cv-pull n${n}${pu.keys < n ? ' short' : ''}`), cost = h('span', 'cv-cost');
    cost.append(purseIcon('key'), h('b', '', n));
    b.append(h('span', 'cv-pull-t', tr(`Convene ×${n}`)), cost);
    b.setAttribute('aria-label', tr(n === 1 ? 'Open one chest for 1 key' : 'Open ten chests for 10 keys'));
    b.onclick = () => void pull(n);
    pulls.append(b);
  }
  info.append(head, also, guarantee(ODDS.hard - pity.gold, ODDS.hard, complete(pu, kind, 5)));
  const stage = h('div', 'cv-stage');
  stage.append(room, art, tools, info, pulls);
  box.replaceChildren(tabs, stage);
}

// ── opening ──
async function pull(n: 1 | 10) {
  if (pulling || !profile) return;
  const have = purseIn(profile).keys;
  if (have < n) { needKeys(have, n); return; }
  pulling = true;
  for (const b of document.querySelectorAll<HTMLButtonElement>('.cv-pull')) b.disabled = true;
  try {
    const was = purseIn(profile), r = await api.pull(kind, n);
    lines = null;
    for (const p of r.prizes) if (p.kind === 'weapon') weaponArt(p.gives!); // (its large picture, while the chest opens)
    onProfile({ ...r.profile, purse: { ...r.profile.purse!, coins: was.coins } }); // (the coins inside count up when you have seen them)
    await reveal(r.prizes, n);
    onProfile(r.profile);
  } catch (e) { toastError(e); }
  pulling = false;
  render();
}

/** what a prize is called, and what it is for you */
function words(p: Prize): { name: string; tag: string; pic: HTMLElement } {
  if (p.kind !== 'weapon') { const k = p.kind === 'coins' ? 'coin' : 'xp'; return { name: p.kind === 'coins' ? tr(`${p.amount} coins`) : `${p.amount} XP`, tag: '', pic: purseIcon(k) }; }
  return { name: staffOf(p.gives!).name, tag: tr(p.gives === p.id ? 'New' : 'New colour'), pic: weaponPic(p.gives!) };
}
function card(p: Prize, i = 0): HTMLElement {
  const w = words(p), c = h('div', `pr-card rar r${p.rarity} ${p.kind}`);
  c.style.setProperty('--i', String(i));
  const pc = h('div', 'pr-pic'); pc.append(w.pic);
  c.append(pc, h('b', 'pr-name', w.name));
  if (p.kind === 'weapon' || p.rarity > 2) c.append(stars(p.rarity)); // (round 15: coins for a complete weapon keep its stars)
  if (w.tag) c.append(h('span', 'pr-tag', w.tag));
  return c;
}
/**
 * the chest, then what was in it, one at a time in the order they came - a tap for the next - and at the end the ten side by side. Skip, in
 * the chest's scene or after it, goes straight to the ten. (round 15, the owner: "it should show the obtained items in order, once at a time,
 * you press anywhere for next item, there will still be a skip button"; only a gold weapon had the screen to itself)
 */
async function reveal(prizes: Prize[], n: 1 | 10) {
  const top = prizes.reduce((a, b) => (b.rarity > a.rarity ? b : a));
  const scr = h('div', 'pull-show');
  scr.setAttribute('role', 'dialog'); scr.setAttribute('aria-modal', 'true'); scr.setAttribute('aria-label', tr('Your chest'));
  document.body.append(scr); document.body.classList.add('pulling');
  // (a tap anywhere goes on, but not in the first moment - the tap before it may still be falling; a button meant for it works at once)
  // (true: Skip was pressed)
  const tap = (el: HTMLElement, ok?: HTMLElement, wait = 350) => new Promise<boolean>((done) => {
    const go = (e: Event) => {
      if (e instanceof KeyboardEvent && (!['Enter', ' ', 'Escape'].includes(e.key) || e.repeat)) return; const on = e.target as HTMLElement; if (on.closest?.('.ps-equip')) return;
      if (e instanceof KeyboardEvent) e.preventDefault(); over = true; el.removeEventListener('click', go); removeEventListener('keydown', go); done(!!ok?.classList.contains('ps-skip') && (!!on.closest?.('.ps-skip') || (e as KeyboardEvent).key === 'Escape'));
    };
    let over = false;
    ok?.addEventListener('click', go);
    setTimeout(() => { if (over) return; el.addEventListener('click', go); addEventListener('keydown', go); if (!ok?.classList.contains('ps-skip')) ok?.focus({ preventScroll: true }); }, wait);
  });
  try {
    const skipped = await playChest(scr, { n, rays: raysOf(prizes), top: rayOf(top) });
    let seen = n === 1 || !skipped;
    if (seen) for (const [i, p] of prizes.entries()) {
      const box = one(p), skip = n === 10 ? btn('pill ps-skip', tr('Skip')) : undefined;
      if (skip) { box.querySelector('.po-tap')!.prepend(h('b', '', `${i + 1} / ${n}`)); box.append(skip); }
      scr.replaceChildren(box);
      audio.sfx.got(p.rarity);
      if (await tap(scr, skip, i ? 180 : 350)) { seen = false; break; }
    }
    if (n === 10) {
      const box = h('div', 'pr-all'), grid = h('div', 'pr-grid'), ok = btn('big pr-ok', tr('Continue'));
      grid.append(...prizes.map(card));
      const coins = prizes.reduce((s, p) => s + (p.kind === 'coins' ? p.amount ?? 0 : 0), 0), xp = prizes.reduce((s, p) => s + (p.kind === 'xp' ? p.amount ?? 0 : 0), 0);
      const sum = h('div', 'pr-sum'); sum.append(...rewardNodes({ coins, xp }));
      box.append(place(), grid, sum, ok);
      scr.replaceChildren(box);
      if (seen) audio.sfx.equip(); else audio.sfx.got(top.rarity); // (round 15: skipped - the best of the ten is heard)
      await tap(scr, ok);
    }
  } finally {
    document.body.classList.remove('pulling');
    scr.classList.add('out');
    setTimeout(() => scr.remove(), 260);
  }
}
/** the banner's place in the tower, behind what came out */
function place() { const r = h('div', 'po-room'); r.style.backgroundImage = `url(${pic(upright.matches ? `room-${kind}-p` : `room-${kind}`)})`; return r; }
function one(p: Prize): HTMLElement {
  const w = words(p), box = h('div', `pr-one rar r${p.rarity} ${p.kind}`);
  const pc = h('div', 'po-pic'); pc.append(p.kind === 'weapon' ? weaponArt(p.gives!) : w.pic);
  const t = h('div', 'po-txt');
  if (p.kind === 'weapon') {
    const s = staffOf(p.gives!);
    (upright.matches ? box : t).append(inked(WEAPON_JP[s.id] ?? ['', ''], true));
    t.append(h('h2', '', w.name), stars(p.rarity), ...(s.base ? [] : [h('p', 'po-blurb', s.blurb)])); // (the description is of its first colour)
    const note = h('p', 'po-note');
    note.append(p.gives === p.id ? tr('New weapon') : tr(`A new colour of the ${staffOf(p.id!).name}`));
    t.append(note);
    if (p.gives) {
      const eq = btn('pill primary ps-equip', tr('Equip'));
      eq.onclick = async () => { eq.disabled = true; try { onProfile((await api.setStaff(p.gives!)).profile); eq.textContent = tr('Equipped ✓'); } catch (e) { eq.disabled = false; toastError(e); } };
      t.append(eq);
    }
  } else {
    t.append(h('h2', '', w.name));
    if (p.rarity > 2) t.append(stars(p.rarity), h('p', 'po-note', tr(`You have every ${p.rarity}-star weapon of this banner in all its colours`)));
  }
  box.append(place(), pc, t, h('p', 'po-tap', tr('Tap to continue')));
  return box;
}

// ── the odds, from the very numbers the server rolls with ──
const pct = (x: number) => `${(x * 100).toLocaleString(locale(), { maximumFractionDigits: 1 })}%`;
function win(cls: string, title: string, ...body: Array<Node | string>) {
  const d = document.createElement('dialog');
  d.className = `friend-dialog ${cls}`;
  d.setAttribute('aria-label', title);
  const x = btn('big alt', tr('Close')); x.onclick = () => d.close();
  d.append(h('h3', 'ng-h', title), ...body, x);
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}
function showOdds() {
  const rest = (1 - ODDS.gold) * (1 - ODDS.purple), b = ODDS.blue, all = b.w3 + b.w2 + b.coins + b.xp;
  const rows: Array<[Rarity, string, number, string]> = [
    [5, '5-star weapon', ODDS.gold, tr(`The chance grows from chest ${ODDS.softFrom}, and chest ${ODDS.hard} always has one. Then the count starts again.`)],
    [4, '4-star weapon', (1 - ODDS.gold) * ODDS.purple, tr('At least one (or a 5-star) in every ten chests.')],
    [3, '3-star weapon', rest * b.w3 / all, ''],
    [2, 'Coins, XP or a 2-star weapon', rest * (b.w2 + b.coins + b.xp) / all, tr(`Coins ${pct(rest * b.coins / all)}, XP ${pct(rest * b.xp / all)}, another colour of your first weapon ${pct(rest * b.w2 / all)}.`)],
  ];
  const t = h('div', 'od-rows');
  for (const [r, label, p, note] of rows) {
    const row = h('div', `od-row rar r${r}`);
    row.append(stars(r), h('b', '', tr(label)), h('span', 'od-p', pct(p)));
    if (note) row.append(h('small', '', note));
    t.append(row);
  }
  const dup = h('p', 'hint', tr(`Copies 2, 3 and 4 of a weapon open its other colours. A weapon you have in every colour doesn\'t come any more: its chests hold ${DUPLICATE[2]}, ${DUPLICATE[3]}, ${num(DUPLICATE[4])} or ${num(DUPLICATE[5])} coins instead, by its stars.`));
  const fair = h('p', 'hint', tr('The three banners share one count. Keys can\'t be bought: they only come from studying.'));
  const now = h('p', 'od-now', tr(`Your next chest: ${pct(goldChance(purseIn(profile).pity.gold))} for a 5-star weapon.`));
  win('od-dialog', tr('Odds'), t, now, dup, fair);
}

// ── the history (round 15, the owner: "design the convene history like in gacha games (all items are the same height, and are by pages of 5
// items, that way its easier to see and count", with Wuthering Waves' Convene Records) ──
type Line = Awaited<ReturnType<typeof api.pullLog>>['log'][number];
const PER_PAGE = 5;
/** the chests as last told by the server (a new chest, or the page opened again: asked for anew) */
let lines: Line[] | null = null;
const ARROW = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
/** the window is there at once, its rows empty until the answer is here (the owner: "you can press twice while it opens and you will have 2 windows") */
function showLog() {
  if (document.querySelector('.log-dialog')) return;
  let page = 0, of: WeaponKind | 'all' = 'all', failed = '';
  const tabs = h('div', 'lg-tabs'), table = h('table', 'lg-table'), body = h('tbody'), head = h('tr');
  const prev = btn('lg-go'), next = btn('lg-go'), count = h('b', 'lg-page'), pager = h('div', 'lg-pager');
  prev.innerHTML = ARROW('M15 5l-7 7 7 7'); next.innerHTML = ARROW('M9 5l7 7-7 7');
  prev.setAttribute('aria-label', tr('Newer')); next.setAttribute('aria-label', tr('Older')); count.setAttribute('aria-live', 'polite');
  for (const [cls, t] of [['lg-type', 'Item type'], ['lg-name', 'Name'], ['lg-n', 'Amount'], ['lg-at', 'Time']] as const) { const c = h('th', cls, tr(t)); c.setAttribute('scope', 'col'); head.append(c); }
  const top = h('thead'); top.append(head); table.append(top, body); pager.append(prev, count, next);
  const draw = () => {
    const all = (lines ?? []).filter((x) => of === 'all' || x.banner === of), pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    page = Math.min(Math.max(0, page), pages - 1);
    body.replaceChildren(...Array.from({ length: PER_PAGE }, (_, i) => {
      const x = all[page * PER_PAGE + i], row = h('tr', x ? `r${x.prize.rarity}` : lines || failed ? '' : 'wait');
      if (!x) {
        const c = h('td') as HTMLTableCellElement; c.colSpan = 4;
        if (!i && (failed || (lines && !all.length))) c.textContent = failed || tr('No chests opened yet.');
        row.append(c); return row;
      }
      const p = x.prize, w = words(p), name = h('td', 'lg-name'), in1 = h('span');
      in1.append(w.pic, h('b', '', p.kind === 'weapon' ? w.name : tr(p.kind === 'coins' ? 'Coins' : 'XP'))); name.append(in1);
      const at = new Date(x.at), when = h('time');
      when.append(h('span', '', at.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })), ' ', h('span', '', at.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })));
      const time = h('td', 'lg-at'); time.append(when);
      row.append(h('td', 'lg-type', tr(p.kind === 'weapon' ? 'Weapon' : 'Reward')), name, h('td', 'lg-n', num(p.kind === 'weapon' ? 1 : p.amount ?? 0)), time);
      return row;
    }));
    count.textContent = `${page + 1} / ${pages}`;
    prev.disabled = page === 0; next.disabled = page >= pages - 1;
    for (const t of tabs.children) { const on = (t as HTMLElement).dataset.k === of; t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); }
  };
  for (const k of ['all', ...WEAPON_KINDS] as const) { const t = btn('lg-tab', tr(k === 'all' ? 'All banners' : KIND_NAME[k])); t.dataset.k = k; t.onclick = () => { of = k; page = 0; draw(); }; tabs.append(t); }
  prev.onclick = () => { page--; draw(); }; next.onclick = () => { page++; draw(); };
  draw();
  const d = win('log-dialog', tr('Convene history'), tabs, table, pager);
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' && !prev.disabled) prev.click(); else if (e.key === 'ArrowRight' && !next.disabled) next.click(); });
  void api.pullLog().then((r) => { lines = r.log; }, (e: Error) => { if (!lines) failed = tr(e.message); }).then(draw);
}
