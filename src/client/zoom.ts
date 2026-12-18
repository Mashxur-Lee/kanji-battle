// UI size: the whole interface is drawn at a chosen zoom (default 80% again since 0.9.9.9; 100% from 0.9.9.5; it was 80% on computers, so Deck Duel's HP and
// mana stay on screen even with the IME candidate list open). The 3D arena stays full-screen.
//
// CSS `zoom` also shrinks vh/vw lengths, so style.css uses var(--vh) / var(--vw) / var(--dvh), scaled back
// up by --vfix (measured here, so a browser that doesn't zoom viewport units isn't over-corrected).
// Code that positions things from getBoundingClientRect (visual pixels) uses zrect() to get the page's own
// CSS pixels.

const KEY = 'kb:uizoom';
export const UI_ZOOMS = [0.7, 0.8, 0.9, 1] as const;

let scale = 1; // the zoom actually in effect (1 where the browser has no CSS zoom)
export const uiScale = () => scale;

/**
 * 0.9.9.9.9.8 (round 12, the owner: "UI scaling works wrong, it changes only some windows and menus … remove the option to
 * change from the settings and make it 90% for everyone, the new default"): one size for everyone, 90%; the choice is gone
 * from Settings (and any old choice is set aside) until it scales everything alike.
 * (Then, the owner: "if there are too much bugs like these, just make the UI 80%": 80% — the default every page was made
 * at; at 90% a 360-pixel phone in Russian ran the menu's labels out of their circles and broke Match history's tabs.)
 */
export const UI_ZOOM = 0.8;
export function uiZoomPref(): number { return UI_ZOOM; }

export function setUiZoomPref(z: number) {
  try { localStorage.setItem(KEY, String(z)); } catch { /* private mode */ }
  applyUiZoom(z);
}

/**
 * 0.9.9.4.4.1: on a computer the UI keeps the same proportions on every monitor — the chosen size is for a
 * 1920×1080 screen (a browser window about 1920×940) and scales with the window, so a laptop and a 4K monitor
 * show the same layout, just smaller or bigger. Phones, tablets and narrow windows are drawn at the size chosen.
 */
const REF_W = 1920, REF_H = 940;
export function screenFactor(): number {
  if (innerWidth < 900 || matchMedia('(pointer: coarse)').matches) return 1;
  return Math.max(0.72, Math.min(2.2, Math.min(innerWidth / REF_W, innerHeight / REF_H)));
}

/**
 * 0.9.9.9.9.9 (round 14, the owner: "fix responsiveness, on big monitors the texts are too small"): 80% was chosen for phones and for
 * Deck Duel's board, and a computer got it too: on a 1920x1080 monitor most of the text was 11-12 pixels, the small print 9, and
 * on a bigger one the same share of the screen - with a third of every page empty. A computer's screens are drawn a fifth bigger;
 * Deck Duel, whose board fills the window, stays as it was. The pages with the navigation never shrink with a small window, so on a
 * laptop they grow less (at 1366x650 not at all: the navigation's last lines went under the edge).
 */
const COMPUTER = 1.2;
const computer = () => innerWidth >= 900 && !matchMedia('(pointer: coarse)').matches;
const fullBoard = () => document.body?.dataset.screen === 'deck';
let lastPref = 0;
/**
 * 0.9.9.9.9.5: the pages with the navigation (Quizzes, History, Study…) scroll — they don't have to fit the window like
 * the menu or a battle, so they never shrink below the size chosen in Settings. On a laptop (1280×650) everything was
 * drawn at 58% and the pages sat tiny in the middle of a big empty screen.
 */
const pageMode = () => document.body?.classList.contains('page-zoom') ?? false; // (the pages with the navigation, and the private room)
export function applyUiZoom(pref = uiZoomPref()) {
  lastPref = pref;
  const f = screenFactor();
  const more = !computer() || fullBoard() ? 1 : pageMode() ? 1 + (COMPUTER - 1) * Math.max(0, Math.min(1, (f - 0.7) / 0.28)) : COMPUTER;
  const z = Math.round(pref * more * (pageMode() ? Math.max(1, f) : f) * 1000) / 1000;
  const root = document.documentElement;
  root.style.setProperty('--ui-zoom', String(z));
  root.style.setProperty('--vfix', '1');
  // measure what the browser really does
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:0;top:0;width:100px;height:100vh;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const r = probe.getBoundingClientRect();
  probe.remove();
  scale = r.width > 0 ? r.width / 100 : 1;
  const vfix = r.height > 0 ? innerHeight / r.height : 1;
  root.style.setProperty('--vfix', String(Math.round(vfix * 1000) / 1000));
  // 0.9.9.9.3: widths get their own factor, measured on a width. They used the height's — and in a phone's browser
  // 100vh is the height with the address bar hidden, so while it shows the factor was below 1: the background was a
  // few percent narrower than the screen (an empty strip on the right that moved as you scrolled)
  const wprobe = document.createElement('div');
  wprobe.style.cssText = 'position:absolute;left:0;top:0;width:100vw;height:1px;visibility:hidden;pointer-events:none';
  document.body.append(wprobe);
  const ww = wprobe.getBoundingClientRect().width;
  wprobe.remove();
  root.style.setProperty('--vfixw', String(ww > 0 ? Math.round((innerWidth / ww) * 1000) / 1000 : 1));
  // layout switches that follow the page's own size (not the monitor's): a short page squeezes Deck Duel
  root.classList.toggle('eff-short', viewH() <= 900);
  refit();
}
/**
 * 0.9.9.9.1: the phone's keyboard opening or closing (same width, only the height changes, a text field in use) is
 * not a new window size: measuring and centring everything again then made the whole page jump behind the
 * dictionary panel ("the app glitches out") — at 80%, the default again, pages are centred on phones too.
 */
let seenW = innerWidth;
let kbResize = false; // the last resize was the keyboard (read by centerScreens' listener, which runs after this one)
function keyboardResize() {
  const same = innerWidth === seenW;
  seenW = innerWidth;
  const typing = document.activeElement?.matches('input:not([type=range]):not([type=checkbox]), textarea, [contenteditable="true"]') ?? false;
  return (kbResize = same && typing && matchMedia('(pointer: coarse)').matches);
}
{
  let t = 0;
  addEventListener('resize', () => {
    if (keyboardResize()) return;
    clearTimeout(t); t = window.setTimeout(() => { if (lastPref) applyUiZoom(lastPref); }, 150);
  });
}

/** getBoundingClientRect in the page's own CSS pixels (for positioning things inside the zoomed page). */
export function zrect(el: Element) {
  const r = el.getBoundingClientRect();
  const s = scale;
  return { left: r.left / s, top: r.top / s, right: r.right / s, bottom: r.bottom / s, width: r.width / s, height: r.height / s };
}
/** The window size in the page's own CSS pixels. */
export const viewW = () => innerWidth / scale;
export const viewH = () => innerHeight / scale;

/**
 * 0.9.9.5: at a smaller UI size (70–90%) a page that is shorter than the window sits in the middle of it, not
 * at the top. The battle screens, the main menu and the sign-in page keep their own layouts; at 100% nothing moves.
 */
const KEEP = new Set(['battle', 'deck', 'prep', 'menu', 'auth', 'clash']); // (0.9.9.9.9.9 round 12: Grammar Clash too - every phase is another height, and it jumped up and down, measured again in the middle of the overtakes)
export function centerScreens() {
  const fit = (el: HTMLElement) => {
    if (el.hidden || KEEP.has(el.id)) return;
    const was = Number(el.dataset.lift ?? 0);
    // how tall the page's content is (the screen itself is at least as tall as the window)
    const top = zrect(el).top;
    let bottom = 0;
    for (const k of el.children) {
      if ((k as HTMLElement).hidden || getComputedStyle(k).position === 'fixed') continue;
      bottom = Math.max(bottom, zrect(k).bottom - top);
    }
    const used = bottom - was + parseFloat(getComputedStyle(el).paddingBottom || '0');
    const extra = lastPref < 1 ? Math.max(0, Math.floor((viewH() - used) / 2)) : 0;
    if (Math.abs(extra - was) < 2) return;
    el.dataset.lift = String(extra);
    el.style.setProperty('--lift', `${extra}px`);
  };
  let queued = 0;
  refit = () => {
    if (queued) return;
    queued = requestAnimationFrame(() => { queued = 0; document.querySelectorAll<HTMLElement>('.screen:not([hidden])').forEach(fit); });
  };
  // a page changes height when its content arrives (or a section opens): fit again, once per frame at most
  // (0.9.9.9.9.8 round 13, the owner: "song lyrics lagging": not for a text alone — a song's clock, its score, a timer change
  // their text every frame, and the page was measured again each time, laid out on the spot: a third of a song's time)
  const grows = (recs: MutationRecord[]) => recs.some((r) => r.type === 'attributes' || [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType === 1));
  for (const s of document.querySelectorAll<HTMLElement>('.screen')) {
    new MutationObserver((recs) => { if (grows(recs)) refit(); }).observe(s, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });
  }
  addEventListener('resize', () => { if (!kbResize) refit(); });
  refit();
}
let refit = () => {};
