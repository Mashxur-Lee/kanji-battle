// 0.9.9.9.9.9 (round 7, the owner: "all windows and all buttons should be similar, you know like in clash of clans … some
// windows have close button on the top right, some at the bottom, thats bad, also when you press the windows on the bottom of
// main menu … when you press outside of the window, it should close that window"): one window for the whole game. Every
// <dialog>, the ones in the page and the ones made in code, gets the same frame when it opens: its title in one style, a
// round ✕ at the top right (it does what the window's own Close did - that button goes, a second way out at the bottom is
// one too many), and a press outside it closes it, as Esc already did. A window that must be answered (an email to add
// before playing on) says data-win="fixed": no ✕, no outside press. A picture or a game's replay over the whole screen
// keeps its own look (data-win="off").
import { tr } from './i18n';

/** full-screen views with their own controls */
const OFF = new Set(['chessReplay', 'photoView']);
/** a window's own Close: a ✕ or Close button (or the menu's how-to "Close") — the frame's ✕ presses it */
const CLOSER = /^(✕|×|close|закрыть|cancel|отмена)$/i;
/** an "I've read it" button: stays (it is the window's answer), and the ✕ presses it too */
const DISMISS = /^(ok|ок|got it|понятно|onward!|вперёд!|done|готово)$/i;

const X_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';

const label = (b: HTMLElement) => (b.textContent ?? '').replace(/\s+/g, ' ').trim();
/** the window's own way out, if it has one */
function closerOf(d: HTMLDialogElement): HTMLButtonElement | null {
  const btns = [...d.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.classList.contains('win-x') && !b.closest('ol, ul, .chat, [data-win-keep]'));
  return btns.find((b) => b.classList.contains('dlg-x') || b.classList.contains('dd-close') || b.classList.contains('fd-close') || b.value === 'close' || CLOSER.test(label(b))) ?? null;
}
const dismissOf = (d: HTMLDialogElement) => [...d.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.classList.contains('win-x') && !b.hidden && DISMISS.test(label(b))) ?? null;

/** nothing before it but the frame's ✕ (and what isn't shown) — up to the window */
function atTop(el: Element, d: HTMLDialogElement) {
  for (let x: Element | null = el; x && x !== d; x = x.parentElement) {
    let p = x.previousElementSibling;
    while (p && (p.classList.contains('win-x') || p.tagName === 'STYLE' || (p as HTMLElement).hidden || getComputedStyle(p).position === 'absolute')) p = p.previousElementSibling;
    if (p) return false;
  }
  return true;
}
/** the title: the window's first heading, if it is at its top (a celebration's own big title, under a line, is left alone) */
const titleOf = (d: HTMLDialogElement) => [...d.querySelectorAll<HTMLElement>('h2, h3')].find((x) => !x.closest('ol, ul, [data-win-keep]') && atTop(x, d)) ?? null;

/** each opening: the frame (a window's insides can be made anew each time it opens) */
export function frameWindow(d: HTMLDialogElement) {
  const mode = d.dataset.win;
  if (mode === 'off' || OFF.has(d.id)) return;
  d.classList.add('kw-win');
  const fixed = mode === 'fixed';
  let x = d.querySelector<HTMLButtonElement>(':scope > .win-x');
  const own = closerOf(d);
  // (its own Close goes: the ✕ does it now — a Cancel beside a Save stays hidden too, Esc and the ✕ are that)
  for (const b of d.querySelectorAll<HTMLButtonElement>('button.win-closer')) b.classList.remove('win-closer');
  if (own && !fixed) own.classList.add('win-closer');
  // (the title in the one style - a window that must be answered too)
  const t = titleOf(d);
  for (const old of d.querySelectorAll('.win-title')) if (old !== t) old.classList.remove('win-title');
  t?.classList.add('win-title');
  d.classList.toggle('win-has-title', !!t);
  if (fixed) { x?.remove(); return; }
  if (!x) {
    x = document.createElement('button');
    x.type = 'button'; x.className = 'win-x';
    x.innerHTML = X_SVG;
    d.prepend(x);
  }
  x.title = tr('Close'); x.setAttribute('aria-label', tr('Close'));
  x.onclick = () => {
    const o = closerOf(d), ok = o ? null : dismissOf(d);
    if (o) o.click(); else if (ok) ok.click();
    if (d.open && !o && !ok) d.close();
  };
}

let down = false;
/** a press outside the window (both its ends outside - a drag out of a text box doesn't close it) */
function outside(d: HTMLDialogElement, e: MouseEvent) {
  const r = d.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

export function initWindows() {
  const proto = HTMLDialogElement.prototype;
  const showModal = proto.showModal, show = proto.show;
  // (a window laid out as a flex or grid box: its ✕ sits in the corner over it, as it can't float beside the title)
  const laidOut = (d: HTMLDialogElement) => { if (d.classList.contains('kw-win')) d.classList.toggle('win-box', /flex|grid/.test(getComputedStyle(d).display)); };
  proto.showModal = function (this: HTMLDialogElement) { frameWindow(this); const r = showModal.call(this); laidOut(this); return r; };
  proto.show = function (this: HTMLDialogElement) { frameWindow(this); const r = show.call(this); laidOut(this); return r; };
  addEventListener('pointerdown', (e) => {
    const d = e.target instanceof HTMLDialogElement ? e.target : null;
    down = !!d && d.open && d.classList.contains('kw-win') && outside(d, e);
  }, true);
  addEventListener('click', (e) => {
    const d = e.target instanceof HTMLDialogElement ? e.target : null;
    const was = down; down = false;
    if (!d || !was || !d.open || !d.classList.contains('kw-win') || d.dataset.win === 'fixed' || !outside(d, e)) return;
    // (a window with a press-outside of its own - the confirm box answers No - keeps it)
    if (d.onclick) return;
    d.querySelector<HTMLButtonElement>(':scope > .win-x')?.click();
  });
}
