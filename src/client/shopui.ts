// 0.9.9.9.9.9 (round 14, the owner: "we will have a shop, where you can buy the combo animations, the omnipotence effect, the poses and the
// arena"): the shop - flames, combo poses and arenas for coins. Tap one to see it large; what you own can be put on from here.
import { characterOf, FLAMES, POSE_DEFS, poseOf, type BackgroundId, type FlameId } from '../shared/progress';
import { ownsItem, SHOP, type ShopItem, type ShopKind } from '../shared/gacha';
import { api, type Profile } from './api';
import { backgroundThumb, getTimePref, resolveTime } from './backgrounds';
import { poseArt } from './poseart';
import { avatarSvg } from './wizard';
import { tr } from './i18n';
import { num, purseIcon, purseIn, stars, toastError } from './purse';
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
const TABS: ReadonlyArray<readonly [ShopKind | 'all', string]> = [['all', 'Everything'], ['flame', 'Omnipotence'], ['pose', 'Combo poses'], ['arena', 'Arenas']];
let profile: Profile | null = null;
let tab: ShopKind | 'all' = 'all';
let onProfile: (p: Profile) => void = () => {};

export function shopProfile(p: Profile) { profile = p; if (!$('shop').hidden) render(); }
export function openShop(p: Profile, changed: (p: Profile) => void, at?: ShopKind) {
  profile = p; onProfile = changed;
  if (at) tab = at;
  render();
  ui.show('shop');
}
const worn = (it: ShopItem, p: Profile) => (it.kind === 'flame' ? p.flame === it.id : it.kind === 'pose' ? poseOf(p.unlocks) === it.id : p.background === it.id);
const title = (it: ShopItem) => tr(it.kind === 'flame' ? `${it.name} flames` : it.kind === 'pose' ? `${it.name} pose` : `${it.name} arena`);
const about = (it: ShopItem) => tr(it.kind === 'flame' ? 'Your fire at 5 casts in a row, and while your Omnipotence burns in Deck Duel. Everyone sees it.'
  : it.kind === 'pose' ? POSE_DEFS.find((d) => d.id === it.id)!.blurb : 'The scene behind your battles, and its sounds in the menus.');
/** what it looks like: you on fire, the pose, the arena */
function picture(it: ShopItem, large = false): HTMLElement {
  const box = h('div', `sh-pic k-${it.kind}`);
  if (it.kind === 'arena') box.innerHTML = backgroundThumb(it.id as BackgroundId, resolveTime(getTimePref()), !large);
  else if (it.kind === 'pose') box.innerHTML = poseArt(it.id);
  else {
    const w = h('div', 'wizard me onfire'), s = h('div', 'sprite');
    ui.paintFlame(w, it.id as FlameId);
    s.innerHTML = avatarSvg(characterOf(profile?.unlocks), 'me', profile?.staff);
    w.append(h('div', 'aura'), s); box.append(w);
    box.style.setProperty('--fl', FLAMES.find((f) => f.id === it.id)!.color);
  }
  return box;
}
function price(it: ShopItem): HTMLElement { const p = h('span', 'sh-price'); p.append(purseIcon('coin'), h('b', '', num(it.price))); return p; }

function render() {
  const p = profile!, pu = purseIn(p), items = SHOP.filter((x) => tab === 'all' || x.kind === tab);
  const tabs = h('div', 'sh-tabs');
  tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', tr('The shop'));
  for (const [k, label] of TABS) {
    const b = btn(`word-tab`, tr(label));
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === tab));
    b.onclick = () => { tab = k; render(); };
    tabs.append(b);
  }
  const grid = h('div', 'sh-grid');
  for (const it of items) {
    const own = ownsItem(pu, it.kind, it.id), on = own && worn(it, p);
    const b = btn(`sh-card rar r${it.rarity}${own ? ' own' : ''}${!own && pu.coins < it.price ? ' far' : ''}`);
    const foot = h('span', 'sh-foot');
    foot.append(own ? h('span', 'sh-own', tr(on ? 'Equipped ✓' : 'Yours')) : price(it));
    b.append(picture(it), h('b', 'sh-name', title(it)), stars(it.rarity), foot);
    b.onclick = () => look(it);
    grid.append(b);
  }
  $('shBox').replaceChildren(tabs, grid);
}

/** one thing, large: buy it, or put it on */
function look(it: ShopItem) {
  const d = document.createElement('dialog');
  d.className = `friend-dialog sh-dialog rar r${it.rarity}`;
  d.setAttribute('aria-label', title(it));
  const row = h('div', 'ng-btns'), x = btn('big alt', tr('Close'));
  x.onclick = () => d.close();
  const draw = () => {
    const p = profile!, own = ownsItem(purseIn(p), it.kind, it.id), coins = purseIn(p).coins;
    const go = btn('big sh-buy');
    if (own) {
      go.append(tr(worn(it, p) ? 'Equipped ✓' : 'Equip')); go.disabled = worn(it, p);
      go.onclick = async () => {
        go.disabled = true;
        try { onProfile((it.kind === 'flame' ? await api.setFlame(it.id) : it.kind === 'pose' ? await api.setPose(it.id) : await api.setBackground(it.id as BackgroundId)).profile); draw(); } catch (e) { go.disabled = false; toastError(e); }
      };
    } else {
      go.append(tr('Buy'), price(it));
      const short = it.price - coins;
      if (short > 0) go.disabled = true;
      note.textContent = short > 0 ? tr(`You need ${num(short)} more coins. They come from chests, the daily tasks and a month's goals.`) : '';
      note.hidden = short <= 0;
      go.onclick = async () => {
        go.disabled = true;
        try { onProfile((await api.buy(it.key)).profile); audio.sfx.heal(); d.classList.add('got'); draw(); } catch (e) { go.disabled = false; toastError(e); }
      };
    }
    if (own) note.hidden = true;
    row.replaceChildren(x, go);
  };
  const note = h('p', 'hint sh-short');
  draw();
  d.append(picture(it, true), h('h3', 'ng-h', title(it)), stars(it.rarity), h('p', 'sh-about', about(it)), note, row);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
