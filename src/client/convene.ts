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
import { needKeys, num, pic, purseIcon, purseIn, rewardNodes, stars, toastError, weaponArt, weaponPic } from './purse';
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
/** the guarantees as last drawn: after a chest they count down to the new number */
const counted: Record<string, number> = {};
let onProfile: (p: Profile) => void = () => {};
let pulling = false;
try { const k = localStorage.getItem(KEY); if (WEAPON_KINDS.includes(k as WeaponKind)) kind = k as WeaponKind; } catch { /* private mode */ }

/** the profile changed (main.ts): a gift, a purchase - the numbers on the page follow */
export function conveneProfile(p: Profile) { profile = p; if (!$('convene').hidden && !pulling) render(); }
export function openConvene(p: Profile, changed: (p: Profile) => void, at?: WeaponKind) {
  profile = p; onProfile = changed;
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
    const b = btn(`cv-col${c.id === cur ? ' on' : ''}${i < have ? ' own' : ''}`), say = tr(i < have ? 'Owned' : `Copy ${i + 1}`);
    b.dataset.w = c.id; b.title = c.name;
    b.setAttribute('aria-pressed', String(c.id === cur)); b.setAttribute('aria-label', `${tr(c.name)} - ${say}`);
    b.append(weaponPic(c.id), h('small', '', say));
    b.onclick = () => { if (c.id !== cur) look(c.id, 'cv-col'); };
    row.append(b);
  });
  return row;
}
/** how many chests are left to the sure one, counting down on the banner (the owner: "it should show 5 star at 50 pulls, and after 10 pulls … at 40") */
function guarantee(left: number, of: number, full: boolean): HTMLElement {
  const p = h('p', 'cv-sure'), n = h('b'), t = h('span'), bar = h('i'), was = counted[kind] ?? left;
  const say = (x: number) => { const m = /^(\S+) (.*)$/.exec(tr(full ? `${x} chests to a certain ${num(DUPLICATE[5])} coins` : `${x} chests to a certain 5-star weapon`))!; n.textContent = m[1]; t.textContent = m[2]; };
  counted[kind] = left;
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
const upright = matchMedia('(max-width: 900px)');
upright.addEventListener('change', () => { if (profile && ui.currentScreen() === 'convene' && !pulling) render(); });
function inked(id: string, write: boolean): HTMLElement {
  const [name, reading] = WEAPON_JP[id] ?? ['', ''], box = h('div', 'cv-jp'), down = upright.matches, chars = [...name];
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
  const pity = { gold: 0, purple: 0, ...(pu.pity[kind] ?? {}) }, cur = staffOf(seen ?? gold.id), first = !box.childElementCount;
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
  head.append(inked(cur.id, change || first), title, h('p', 'cv-blurb', cur.base ? tr(`A colour of the ${staffOf(cur.base).name}. Copy ${coloursOf(cur.base).indexOf(cur) + 1} opens it.`) : cur.blurb));
  const also = h('div', 'cv-also');
  for (const s of [...list].sort((a, b) => b.rarity - a.rarity)) {
    const on = weaponOf(cur.id) === s.id, t = btn(`cv-it r${s.rarity}${on ? ' on' : ''}`);
    t.append(weaponPic(s.id));
    t.title = s.name; t.dataset.w = s.id; t.setAttribute('aria-pressed', String(on)); t.setAttribute('aria-label', `${tr(s.name)}, ${tr(`${s.rarity} stars`)}`);
    t.onclick = () => { if (cur.id !== s.id) look(s.id, 'cv-it'); };
    also.append(t);
  }
  const tools = h('div', 'cv-tools');
  tools.append(tool('odds', tr('Odds'), showOdds), tool('log', tr('History'), () => void showLog()));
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
    for (const p of r.prizes) if (p.kind === 'weapon' && (n === 1 || p.rarity === 5)) weaponArt(p.gives!); // (its large picture, while the chest opens)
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
  if (p.kind === 'weapon') c.append(stars(p.rarity));
  if (w.tag) c.append(h('span', 'pr-tag', w.tag));
  return c;
}
/** the chest, then what was in it: a gold weapon (or the one of a single chest) has the screen to itself first, ten end side by side */
async function reveal(prizes: Prize[], n: 1 | 10) {
  const top = prizes.reduce((a, b) => (b.rarity > a.rarity ? b : a));
  const scr = h('div', 'pull-show');
  scr.setAttribute('role', 'dialog'); scr.setAttribute('aria-modal', 'true'); scr.setAttribute('aria-label', tr('Your chest'));
  document.body.append(scr); document.body.classList.add('pulling');
  // (a tap anywhere goes on, but not in the first moment - the tap before it may still be falling; a button meant for it works at once)
  const tap = (el: HTMLElement, ok?: HTMLElement) => new Promise<void>((done) => {
    const go = (e: Event) => { if (e instanceof KeyboardEvent && !['Enter', ' ', 'Escape'].includes(e.key)) return; if ((e.target as HTMLElement).closest?.('.ps-equip')) return; over = true; el.removeEventListener('click', go); removeEventListener('keydown', go); done(); };
    let over = false;
    ok?.addEventListener('click', go);
    setTimeout(() => { if (over) return; el.addEventListener('click', go); addEventListener('keydown', go); ok?.focus({ preventScroll: true }); }, 350);
  });
  try {
    const skipped = await playChest(scr, { n, rays: raysOf(prizes), top: rayOf(top) });
    const solo = n === 1 ? prizes : skipped ? [] : prizes.filter((p) => p.rarity === 5);
    for (const p of solo) {
      scr.replaceChildren(one(p));
      p.kind === 'weapon' ? audio.sfx.cast(p.gives!, p.rarity) : audio.sfx.heal();
      await tap(scr);
    }
    if (n === 10) {
      const box = h('div', 'pr-all'), grid = h('div', 'pr-grid'), ok = btn('big pr-ok', tr('Continue'));
      grid.append(...prizes.map(card));
      const coins = prizes.reduce((s, p) => s + (p.kind === 'coins' ? p.amount ?? 0 : 0), 0), xp = prizes.reduce((s, p) => s + (p.kind === 'xp' ? p.amount ?? 0 : 0), 0);
      const sum = h('div', 'pr-sum'); sum.append(...rewardNodes({ coins, xp }));
      box.append(place(), grid, sum, ok);
      scr.replaceChildren(box);
      audio.sfx.heal();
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
    (upright.matches ? box : t).append(inked(s.id, true));
    t.append(h('h2', '', w.name), stars(p.rarity), ...(s.base ? [] : [h('p', 'po-blurb', s.blurb)])); // (the description is of its first colour)
    const note = h('p', 'po-note');
    note.append(p.gives === p.id ? tr('New weapon') : tr(`A new colour of the ${staffOf(p.id!).name}`));
    t.append(note);
    if (p.gives) {
      const eq = btn('pill primary ps-equip', tr('Equip'));
      eq.onclick = async () => { eq.disabled = true; try { onProfile((await api.setStaff(p.gives!)).profile); eq.textContent = tr('Equipped ✓'); } catch (e) { eq.disabled = false; toastError(e); } };
      t.append(eq);
    }
  } else t.append(h('h2', '', w.name));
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
    [2, '2-star weapon', rest * b.w2 / all, tr('You have the first one already: these are its other colours.')],
  ];
  const t = h('div', 'od-rows');
  for (const [r, label, p, note] of rows) {
    const row = h('div', `od-row rar r${r}`);
    row.append(stars(r), h('b', '', tr(label)), h('span', 'od-p', pct(p)));
    if (note) row.append(h('small', '', note));
    t.append(row);
  }
  for (const [icon, label, p] of [['coin', 'Coins', rest * b.coins / all], ['xp', 'XP', rest * b.xp / all]] as const) {
    const row = h('div', 'od-row rar r2'), name = h('b', 'od-n');
    name.append(purseIcon(icon), h('span', '', tr(label)));
    row.append(stars(2), name, h('span', 'od-p', pct(p)));
    t.append(row);
  }
  const dup = h('p', 'hint', tr(`Copies 2, 3 and 4 of a weapon open its other colours. A weapon you have in every colour doesn\'t come any more: its chests hold ${DUPLICATE[2]}, ${DUPLICATE[3]}, ${num(DUPLICATE[4])} or ${num(DUPLICATE[5])} coins instead, by its stars.`));
  const fair = h('p', 'hint', tr('Each banner counts on its own. Keys can\'t be bought: they only come from studying.'));
  const pity = purseIn(profile).pity[kind]?.gold ?? 0;
  const now = h('p', 'od-now', tr(`Your next chest on this banner: ${pct(goldChance(pity))} for a 5-star weapon.`));
  win('od-dialog', tr('Odds'), t, now, dup, fair);
}
async function showLog() {
  let log: Awaited<ReturnType<typeof api.pullLog>>['log'];
  try { ({ log } = await api.pullLog()); } catch (e) { toastError(e); return; }
  const list = h('ul', 'lg-list');
  for (const x of log) {
    const w = words({ ...x.prize }), li = h('li', `rar r${x.prize.rarity}`), pc = h('span', 'll-pic');
    pc.append(w.pic);
    const when = new Date(x.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    li.append(pc, h('b', '', w.name), h('span', 'll-b', tr(KIND_NAME[x.banner])), h('time', '', when));
    list.append(li);
  }
  win('log-dialog', tr('Your last chests'), log.length ? list : h('p', 'hint', tr('No chests opened yet.')));
}
