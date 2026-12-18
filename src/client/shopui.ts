// 0.9.9.9.9.9 (round 14): the shop - flames and combo poses for coins. (round 15, the owner: "the shop design is very poor") Drawn again the
// way Convene is: one place, one thing at a time. The stage is you, live, wearing what you are looking at; beside it its name in the
// brush, the others in a grid, and one button. (Arenas left the shop: they are everyone's.)
import { characterOf, poseOf, type FlameId } from '../shared/progress';
import { ownsItem, SHOP, type ShopItem, type ShopKind } from '../shared/gacha';
import { SHOP_JP } from '../shared/weaponnames';
import { api, type Profile } from './api';
import { inked, upright } from './convene';
import { lendPreview } from './study';
import { poseArt } from './poseart';
import { avatarSvg } from './wizard';
import { tr } from './i18n';
import { num, pic, purseIcon, purseIn, tick, toastError } from './purse';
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
const TABS: ReadonlyArray<readonly [ShopKind, string]> = [['flame', 'Flames'], ['pose', 'Combo poses']];
let profile: Profile | null = null;
let onProfile: (p: Profile) => void = () => {};
let tab: ShopKind = 'flame';
/** what is on the stage, for each tab (none yet: what you don't have, else the first) */
const picked: Partial<Record<ShopKind, string>> = {};
/** the stage's parts, kept between drawings: the live view is not started again for every tap */
let view: HTMLElement | null = null, flat: HTMLElement | null = null;
let busy = false;

export function shopProfile(p: Profile) { profile = p; if (!$('shop').hidden) render(); }
export function openShop(p: Profile, changed: (p: Profile) => void, at?: ShopKind) {
  profile = p; onProfile = changed;
  if (at) tab = at;
  ui.show('shop');
  render(true);
}
const of = (kind: ShopKind) => SHOP.filter((x) => x.kind === kind);
const worn = (it: ShopItem, p: Profile) => (it.kind === 'flame' ? p.flame === it.id : poseOf(p.unlocks) === it.id);
const title = (it: ShopItem) => tr(it.kind === 'flame' ? `${it.name} flames` : `${it.name} pose`);
/** the flat picture: until the live view is there, and where there is no 3D */
function drawn(it: ShopItem): HTMLElement {
  const box = h('div', `sh-flat k-${it.kind}`);
  if (it.kind === 'pose') { box.innerHTML = poseArt(it.id); return box; }
  const w = h('div', 'wizard me onfire'), s = h('div', 'sprite');
  ui.paintFlame(w, it.id as FlameId);
  s.innerHTML = avatarSvg(characterOf(profile?.unlocks), 'me', profile?.staff);
  w.append(h('div', 'aura'), s); box.append(w);
  return box;
}
/** a small picture in the grid: you in that fire, or the pose (scripts/shop-pics.mts) */
function thumb(it: ShopItem): HTMLElement {
  const i = document.createElement('img');
  i.src = pic(`shop/${it.kind}-${it.id}`); i.alt = ''; i.draggable = false; i.decoding = 'async';
  return i;
}
function price(it: ShopItem): HTMLElement { const p = h('span', 'sh-price'); p.append(purseIcon('coin'), h('b', '', num(it.price))); return p; }

function render(first = false) {
  const p = profile!, pu = purseIn(p), list = of(tab), it = list.find((x) => x.id === picked[tab]) ?? list.find((x) => !ownsItem(pu, x.kind, x.id)) ?? list[0];
  picked[tab] = it.id;
  const own = ownsItem(pu, it.kind, it.id), on = own && worn(it, p);
  // the stage
  if (!view) { view = h('div', 'sh-view'); flat = h('div', 'sh-2d'); view.append(flat); }
  flat!.style.backgroundImage = `url(${pic(upright.matches ? 'room-staff-p' : 'room-staff')})`;
  flat!.replaceChildren(drawn(it));
  // its name
  const head = h('div', 'cv-head sh-head'), name = SHOP_JP[it.key];
  head.append(inked(name ?? ['', ''], first || shownKey !== it.key), h('h3', 'cv-name', title(it)));
  // the two shelves, and what is on this one
  const tabs = h('div', 'sh-tabs');
  tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', tr('The shop'));
  for (const [k, label] of TABS) {
    const b = btn(`sh-tab${k === tab ? ' on' : ''}`, tr(label));
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === tab));
    b.onclick = () => { if (k !== tab) { tab = k; render(); } };
    tabs.append(b);
  }
  const grid = h('div', `sh-grid k-${tab}`);
  for (const x of list) {
    const mine = ownsItem(pu, x.kind, x.id), b = btn(`sh-it${x === it ? ' on' : ''}${mine ? ' own' : ''}`);
    b.dataset.k = x.key; b.title = title(x);
    b.setAttribute('aria-pressed', String(x === it)); b.setAttribute('aria-label', `${title(x)}, ${mine ? tr('Owned') : tr(`${x.price} coins`)}`);
    b.append(thumb(x), ...(mine ? [tick()] : [price(x)]));
    b.onclick = () => { if (x === it) return; picked[tab] = x.id; render(); $('shBox').querySelector<HTMLElement>(`[data-k="${x.key}"]`)?.focus({ preventScroll: true }); };
    grid.append(b);
  }
  // one button: buy it, put it on, or it is on
  const go = btn(`sh-go${own ? ' own' : pu.coins < it.price ? ' short' : ''}`);
  if (own) go.append(h('span', '', tr(on ? 'Equipped ✓' : 'Equip'))); else go.append(h('span', '', tr('Buy')), price(it));
  go.disabled = on || busy;
  go.onclick = () => void act(it, own);
  const panel = h('div', 'sh-panel');
  panel.append(tabs, head, grid, go);
  const stage = h('div', 'sh-stage'); stage.append(view, panel);
  $('shBox').replaceChildren(stage);
  shownKey = it.key;
  void lendPreview(view, it.kind === 'flame' ? 'omni' : 'pose', it.id, p).then((live) => { view!.classList.toggle('live', live); });
}
let shownKey = '';
async function act(it: ShopItem, own: boolean) {
  if (busy) return;
  const short = it.price - purseIn(profile).coins;
  if (!own && short > 0) { ui.toast(tr(`You need ${num(short)} more coins. They come from chests, the daily tasks and a month's goals.`), 4000); return; }
  busy = true;
  try {
    // (bought: it is on you at once - it was bought to be worn)
    if (!own) { onProfile((await api.buy(it.key)).profile); audio.sfx.buy(); }
    onProfile((it.kind === 'flame' ? await api.setFlame(it.id) : await api.setPose(it.id)).profile);
    if (own) audio.sfx.equip();
  } catch (e) { toastError(e); }
  busy = false;
  if (!$('shop').hidden) render();
}
