// 0.9.9.9.9.3: one way round the game, always in the same place — a sidebar on computers (icons and names; icons only
// on a narrower window), a tab bar along the bottom on phones. It shows on the pages you browse (studying, progress,
// customize, the queue…), not on the menu (it is the hub already), in a game, or in a lesson — like the big learning
// apps, so a page is never a dead end with only "← Menu" on it.
// A tab leaves the current page the way that page's own back button does (a search in the queue is cancelled, the
// Customize preview stops), then opens the page asked for with the menu's own button.
import * as ui from './ui';
import { tr } from './i18n';
import { applyUiZoom } from './zoom';
import { rise } from './motion';

const ICON: Record<string, string> = {
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h4.5v-5.5h3V20H18V9.5"/>',
  play: '<path d="M5 19 19 5M9 5H5v4M15 19h4v-4M5 5l5 5M19 19l-5-5"/>',
  study: '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>',
  daily: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/><path d="m9.5 15 2 2 3.5-4"/>',
  quiz: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .9-1 1.6v.4"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/>',
  kana: '<path d="M6 8.5h9.5M10.5 5c-.4 5-1.6 10.6-4.3 13.6M15.4 11.3c-2.6-.6-6.7 1.2-7.4 4.5-.5 2.6 2.5 3.6 4.9 1.6 2-1.7 2.8-4.6 2.5-6.1 2.1.2 3.6 1.8 3.4 3.9-.2 1.7-1.6 3-3.4 3.4"/>',
  progress: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  customize: '<path d="M12 3.5 8.5 11h7z"/><path d="M7 11h10l1.5 9.5h-13z"/>',
  history: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  // 0.9.9.9.9.6 (round 4): Grammar — an open book with a bookmark
  grammar: '<path d="M3.5 5.5c3-1 6-1 8.5 1 2.5-2 5.5-2 8.5-1v13c-3-1-6-1-8.5 1-2.5-2-5.5-2-8.5-1z"/><path d="M12 6.5v13"/><path d="M15.5 4.8v5l1.5-1 1.5 1V4.6"/>',
  // 0.9.9.9.9.9 (round 14)
  convene: '<path d="M3.4 11.2V9.600c0-2.700 2-4.600 4.600-4.600h8c2.600 0 4.600 1.900 4.600 4.600v1.600M3.400 11.200h6M14.600 11.200h6M3.400 11.200v7.200c0 .7.5 1.200 1.200 1.200h14.800c.7 0 1.200-.5 1.200-1.200v-7.200"/><path d="M12 8.600a2.300 2.300 0 0 1 1.100 4.300l.7 2.900h-3.600l.7-2.900A2.300 2.300 0 0 1 12 8.600z"/>',
  shop: '<path d="M9.200 3.600h5.600M10 3.600v4.200c0 .8-.4 1.400-1 1.900-2.500 1.900-4.400 4.200-4.400 6.800 0 2.500 1.700 4 4.200 4h6.400c2.500 0 4.200-1.500 4.200-4 0-2.600-1.900-4.900-4.400-6.800-.6-.5-1-1.100-1-1.900V3.600"/><path d="M9.500 15.500h5"/>',
  messages: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  more: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
  // 0.9.9.9.9.5: a gear (the rays read as a sun) — the same one as the menu's Settings
  settings: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M19.78 10.13 L22.51 10.59 L22.51 13.41 L19.78 13.87 L18.82 16.18 L20.43 18.43 L18.43 20.43 L16.18 18.82 L13.87 19.78 L13.41 22.51 L10.59 22.51 L10.13 19.78 L7.82 18.82 L5.57 20.43 L3.57 18.43 L5.18 16.18 L4.22 13.87 L1.49 13.41 L1.49 10.59 L4.22 10.13 L5.18 7.82 L3.57 5.57 L5.57 3.57 L7.82 5.18 L10.13 4.22 L10.59 1.49 L13.41 1.49 L13.87 4.22 L16.18 5.18 L18.43 3.57 L20.43 5.57 L18.82 7.82ZM15.60 12a3.6 3.6 0 1 0-7.2 0a3.6 3.6 0 1 0 7.2 0Z"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
};
interface Item { id: string; label: string; icon: keyof typeof ICON; btn?: string; screens: string[]; phone?: boolean }
const ITEMS: Item[] = [
  { id: 'home', label: 'Home', icon: 'home', screens: ['menu'], phone: true },
  { id: 'play', label: 'Games', icon: 'play', btn: 'gamesBtn', screens: ['games', 'queue', 'private', 'modes', 'songs'], phone: true }, // (0.9.9.9.9.6: the Games page)
  { id: 'study', label: 'Study', icon: 'study', btn: 'studyBtn', screens: ['study', 'dict'], phone: true },
  { id: 'daily', label: 'Daily', icon: 'daily', btn: 'dailyBtn', screens: ['daily'], phone: true },
  { id: 'quizzes', label: 'Quizzes', icon: 'quiz', btn: 'quizzesBtn', screens: ['quizzes', 'gquiz'] }, // (round 10: and the Grammar quiz)
  { id: 'kana', label: 'Kana', icon: 'kana', btn: 'kanaBtn', screens: ['kana'] },
  { id: 'grammar', label: 'Grammar', icon: 'grammar', btn: 'grammarBtn', screens: ['grammar'] }, // 0.9.9.9.9.6 (round 4)
  { id: 'progress', label: 'Progress', icon: 'progress', btn: 'progressBtn', screens: ['progress', 'friends'], phone: true },
  { id: 'convene', label: 'Convene', icon: 'convene', btn: 'conveneBtn', screens: ['convene'] }, // 0.9.9.9.9.9 (round 14)
  { id: 'shop', label: 'Shop', icon: 'shop', btn: 'shopBtn', screens: ['shop'] },
  { id: 'customize', label: 'Customize', icon: 'customize', btn: 'customizeBtn', screens: ['customize'] },
  { id: 'history', label: 'History', icon: 'history', btn: 'historyBtn', screens: ['history'] },
  { id: 'messages', label: 'Messages', icon: 'messages', btn: 'inboxBtn', screens: ['inbox'] },
  { id: 'settings', label: 'Settings', icon: 'settings', btn: 'menuSettingsBtn', screens: [] },
];
/**
 * 0.9.9.9.9.5: each page's seal — its own kanji, stamped beside the title like a hanko (the UI's one bold element:
 * the game is about kanji)
 */
const SEALS: Record<string, string> = { convene: '召', shop: '店', games: '遊', queue: '戦', private: '友', modes: '術', kana: 'か', progress: '進', daily: '日', friends: '友', history: '史', dict: '辞', study: '学', inbox: '文', quizzes: '問', customize: '装', admin: '管', grammar: '法', gquiz: '法' };
/** the pages that show it */
export const NAV_SCREENS = new Set(['convene', 'shop', 'games', 'queue', 'private', 'modes', 'kana', 'progress', 'daily', 'friends', 'history', 'dict', 'study', 'inbox', 'quizzes', 'customize', 'admin', 'grammar', 'gquiz']);

const svg = (k: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

let jumpT = 0;
/** 0.9.9.9.9.5: on the way from one page to another (through the menu, for a moment) */
let jumping = false;
/** where you came from, page by page (for Back) — the menu passed through on the way is not a step */
const trail: string[] = [];
const endJump = () => { jumping = false; document.body.classList.remove('nav-jump'); };
/**
 * leave the page as its own back button would (a "← Menu" kind: it cleans up after itself). `onward`: another page
 * opens next — the menu stays hidden in between (0.9.9.9.9.5: Home is the menu itself, shown at once: it waited 1.5 s)
 */
function leaveCurrent(onward = false) {
  const s = ui.currentScreen();
  if (!s || s === 'menu') return;
  if (onward) {
    jumping = true;
    document.body.classList.add('nav-jump');
    // (and if the next page never came — it said no — the menu is shown properly after all)
    clearTimeout(jumpT); jumpT = window.setTimeout(() => { const was = jumping; endJump(); if (was && ui.currentScreen() === 'menu') ui.show('menu'); }, 1500);
  }
  // (0.9.9.9.9.5: hidden or not — on these pages "← Menu" is hidden behind the navigation, and was skipped, so its
  // clean-up (a search in the queue cancelled, the Customize preview stopped) didn't happen)
  const back = [...document.querySelectorAll<HTMLElement>(`#${s} > .back, #${s} [id$="Back"]`)].find((b) => !b.hidden && !(b as HTMLButtonElement).disabled && /menu|меню/i.test(b.textContent ?? ''));
  if (back) back.click(); else ui.show('menu');
}

/**
 * 0.9.9.9.9.9 (round 7, the owner: "in the lesson if you press back, it sends you to the very main menu instead of grammar
 * menu, back button of both device and the one above the menu button … should work as 1 action back button"): a page's own
 * step back inside it (a grammar lesson → its lessons), asked before the trail. true: it took the step
 */
const inner = new Map<string, () => boolean>();
export function innerBack(screen: string, step: () => boolean) { inner.set(screen, step); }

/** (round 11) the tab highlight placed on the tab you are on */
let placeInd: (pop: boolean) => void = () => {};
export function initNav() {
  const nav = document.createElement('nav');
  nav.id = 'appNav'; nav.className = 'app-nav'; nav.hidden = true;
  nav.setAttribute('aria-label', tr('Main menu'));
  // 0.9.9.9.9.5: Back — a page's own step back (Choose a mode → Private game), or the page you came from, or Home
  const backBtn = document.createElement('button');
  backBtn.type = 'button'; backBtn.className = 'an-back'; backBtn.title = tr('Back'); backBtn.setAttribute('aria-label', tr('Back'));
  backBtn.innerHTML = `${svg('back')}<span>${tr('Back')}</span>`;
  backBtn.onclick = () => {
    const s = ui.currentScreen() ?? '';
    if (inner.get(s)?.()) return; // (round 7: a lesson, the level check, a quiz - back to the page they are in)
    const own = [...document.querySelectorAll<HTMLElement>(`#${s} > .back:not(.to-menu)`)].find((b) => !b.hidden && !(b as HTMLButtonElement).disabled);
    if (own) { own.click(); return; }
    // the screen before this one (0.9.9.9.9.5: it went Home — the menu passed through on every jump wiped the trail;
    // 0.9.9.9.9.6: exactly one step — the menu and the results are steps too: "Back should be one action back")
    if (trail[trail.length - 1] === s) trail.pop();
    const prev = trail.pop();
    if (prev === 'results') { leaveCurrent(true); ui.show('results'); return; }
    const it = prev && prev !== 'menu' ? ITEMS.find((x) => x.id !== 'home' && x.screens.includes(prev)) : undefined;
    if (it?.btn) { leaveCurrent(true); document.getElementById(it.btn)?.click(); return; }
    leaveCurrent();
  };
  nav.append(backBtn);
  for (const it of ITEMS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `an-item${it.phone ? ' an-phone' : ''}`; b.dataset.nav = it.id;
    b.title = tr(it.label); b.setAttribute('aria-label', tr(it.label));
    b.innerHTML = `${svg(it.icon)}<span>${tr(it.label)}</span>`;
    b.onclick = () => {
      if (it.id === 'settings') { document.getElementById('menuSettingsBtn')?.click(); return; }
      const s = ui.currentScreen() ?? '';
      if (it.screens.includes(s) && it.id !== 'play') return; // (already here)
      leaveCurrent(!!it.btn);
      // 0.9.9.9.9.9 (round 13, the owner: "press home … it just goes back, so home button should take you to the very main menu
      // regardless of where you are"): a page opened from Games closes to Games - Home goes on to the menu
      if (it.id === 'home' && ui.currentScreen() !== 'menu') ui.show('menu');
      if (it.btn) document.getElementById(it.btn)?.click();
    };
    nav.append(b);
  }
  // 0.9.9.9.9.5: phones — five tabs fit; More opens the rest (Quizzes, Kana, Customize, History, Messages, Settings)
  const more = document.createElement('button');
  more.type = 'button'; more.className = 'an-item an-more'; more.dataset.nav = 'more';
  more.title = tr('More'); more.setAttribute('aria-label', tr('More')); more.setAttribute('aria-expanded', 'false');
  more.innerHTML = `${svg('more')}<span>${tr('More')}</span>`;
  const sheet = document.createElement('div');
  sheet.className = 'an-sheet'; sheet.hidden = true;
  for (const b of nav.querySelectorAll<HTMLButtonElement>('.an-item:not(.an-phone)')) {
    const c = b.cloneNode(true) as HTMLButtonElement;
    c.classList.add('an-in-sheet');
    c.onclick = () => { setMore(false); b.click(); };
    sheet.append(c);
  }
  const setMore = (on: boolean) => {
    sheet.hidden = !on; more.setAttribute('aria-expanded', String(on)); more.classList.toggle('open', on); document.body.classList.toggle('nav-more', on);
    if (on) rise([...sheet.children], { step: 22, from: 12, max: 8 }); // (round 11: its pages rise in one after another)
  };
  more.onclick = (e) => { e.stopPropagation(); setMore(sheet.hidden); };
  addEventListener('click', (e) => { if (!sheet.hidden && !sheet.contains(e.target as Node)) setMore(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { setMore(false); more.focus(); } }); // (the keyboard too)
  nav.append(more, sheet);
  // 0.9.9.9.9.8 (round 11, the owner: "proper mobile animations and transitions"): phones — a highlight that glides to the tab
  // you are on (it jumped: one tab lit, the next unlit), and the tab's icon pops as it arrives
  const ind = document.createElement('span');
  ind.className = 'an-ind'; ind.setAttribute('aria-hidden', 'true');
  nav.prepend(ind);
  let indOn: HTMLElement | null = null;
  placeInd = (pop: boolean) => {
    const on = [...nav.querySelectorAll<HTMLElement>(':scope > .an-item.on')].find((b) => b.offsetParent !== null) ?? null;
    nav.classList.toggle('ind-off', !on);
    if (!on) { indOn = null; return; }
    // (offsets in the page's own pixels, from the bar's edge: the UI scale doesn't move it)
    nav.style.setProperty('--ix', `${on.offsetLeft}px`); nav.style.setProperty('--iy', `${on.offsetTop}px`);
    nav.style.setProperty('--iw', `${on.offsetWidth}px`); nav.style.setProperty('--ih', `${on.offsetHeight}px`);
    if (!indOn) nav.classList.add('ind-jump'); // (the first time it appears where it is, without gliding there)
    else nav.classList.remove('ind-jump');
    if (pop && on !== indOn) on.querySelector('svg')?.animate([{ scale: '1' }, { scale: '1.24' }, { scale: '1' }], { duration: 440, easing: 'cubic-bezier(.3, 1.5, .55, 1)' });
    indOn = on;
  };
  addEventListener('resize', () => placeInd(false));
  document.body.append(nav);
  // the seals: wrapped round each page's title once; stamped in each time the page opens
  for (const [id, k] of Object.entries(SEALS)) {
    const t = document.querySelector<HTMLElement>(`#${id} h2`);
    if (!t || t.closest('.seal-head')) continue;
    const head = document.createElement('div'); head.className = 'seal-head';
    const seal = document.createElement('span'); seal.className = 'seal'; seal.lang = 'ja'; seal.setAttribute('aria-hidden', 'true'); seal.textContent = k;
    t.before(head); head.append(seal, t);
  }
  // "← Menu" buttons: the nav's Home does that now (where the nav shows)
  for (const b of document.querySelectorAll<HTMLElement>('.screen > .back')) if (/menu|меню/i.test(b.textContent ?? '')) b.classList.add('to-menu');
  let wasBoard = false;
  ui.onScreen((s) => {
    if (s === 'menu' && jumping) return; // (just passing through: no zoom change, no step in the trail)
    const seal = document.querySelector<HTMLElement>(`#${s} .seal-head .seal`);
    if (seal) { seal.classList.remove('stamp'); void seal.offsetWidth; seal.classList.add('stamp'); }
    if (s !== 'menu') endJump();
    const on = NAV_SCREENS.has(s);
    nav.hidden = !on;
    document.body.classList.toggle('has-nav', on);
    // (0.9.9.9.9.5: the pages — and the private room — are drawn at the size chosen in Settings, not smaller)
    const page = on || s === 'lobby' || s === 'results' || s === 'chess' || s === 'clash'; // (0.9.9.9.9.5: and the results; 0.9.9.9.9.6: Kanji chess)
    const board = s === 'deck'; // (round 14: Deck Duel's board fills the window, its scale is its own - zoom.ts)
    if (document.body.classList.contains('page-zoom') !== page || board !== wasBoard) { document.body.classList.toggle('page-zoom', page); wasBoard = board; applyUiZoom(); }
    setMore(false);
    // (0.9.9.9.9.6: the menu and the results are steps too; a battle or a lobby isn't one to go back to — it starts over)
    if (s === 'battle' || s === 'lobby') trail.length = 0;
    else if ((on || s === 'menu' || s === 'results') && trail[trail.length - 1] !== s) {
      // 0.9.9.9.9.6 (round 7): a page you were on before — the trail goes back to it (Match history → a result → back
      // to Match history, then Back opened the result again, and again: a loop)
      const at = trail.indexOf(s);
      if (at >= 0) trail.length = at + 1;
      else { trail.push(s); if (trail.length > 20) trail.shift(); }
    }
    for (const b of nav.querySelectorAll<HTMLElement>('.an-item:not(.an-more)')) b.classList.toggle('on', ITEMS.find((x) => x.id === b.dataset.nav)!.screens.includes(s));
    // (More lights up when the page is one of its own)
    more.classList.toggle('on', ITEMS.some((x) => !x.phone && x.screens.includes(s)));
    requestAnimationFrame(() => placeInd(true)); // (round 11: after the page's layout)
  });
}
