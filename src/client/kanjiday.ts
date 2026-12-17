// 0.9.9.9.9.8 (round 18, the owner: "on pc here the bottom part feels empty, either put the cards somewhere there so that its
// not empty or come up with something cool there instead"): the kanji of the day, in the empty band under the main menu's
// cards on a computer. It is written in light inside a seal, stroke by stroke in the right order, each time you come back
// to the menu; its meaning, readings and memory story sit beside it, and a tap opens its whole card (parts, the memory
// picture). The same kanji for everyone on a day (shared/kanjiday.ts). Shown only where it fits: a wide screen with room
// between the cards and the links at the bottom.

import { dayNumber, dayWord, kanjiOfDay, type DayVocab } from '../shared/kanjiday';
import { loadKanji, showKanji } from './kanjihelp';
import { strokesOfAll } from './strokes';
import { PITCH, wordShape } from '../shared/lockword';
import { brushOutline, brushTip, centrePath, outlinePath } from '../shared/brush';
import { lang, tr } from './i18n';
import * as ui from './ui';
import { zrect } from './zoom';

const NS = 'http://www.w3.org/2000/svg';
/** one stroke's turn, and how long before the first one starts (the cards come in first) */
const STEP_MS = 380, FIRST_MS = 450;
/** the room it needs under the cards, in the page's own pixels (0.9.9.9.9.9 round 11: a phone's band is smaller - the owner:
 *  "there is an empty space now between the cards and the buttons ... put the daily kanji like on pc on that spot") */
const NEED = 250, NEED_PHONE = 104; // (round 13: a phone's is one compact row)
const phone = () => innerWidth < 901;
/** the brush's width (the lock screen's, LockKanji.BRUSH) */
const BRUSH = 4.8;

let today: { day: number; ch: string; info: Awaited<ReturnType<typeof loadKanji>>[string]; word: DayVocab | null; shape: ReturnType<typeof wordShape> } | null = null;
let asked = -1;

const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

/** the seal: two thin rings with ticks between them, the kanji's faint shape, and its strokes written in light, in order -
 *  (round 11) with the brush pen, as the lock screen writes them: each stroke's shape uncovered along its line */
function seal({ pts, glyphs, cells }: ReturnType<typeof wordShape>): SVGSVGElement {
  // (round 13: a whole word - the seal drawn out sideways, a character after another, as on the lock screen)
  const wide = (cells - 1) * PITCH, x0 = -wide / 2;
  const s = svg('svg', { viewBox: `${x0} 0 ${120 + wide} 120`, class: 'kd-svg', 'aria-hidden': 'true' });
  const rings = svg('g', { class: 'kd-rings' });
  rings.append(svg('rect', { x: x0 + 3, y: 3, width: 114 + wide, height: 114, rx: 57 }), svg('rect', { x: x0 + 8.5, y: 8.5, width: 103 + wide, height: 103, rx: 51.5, class: 'kd-in' }));
  if (cells === 1) for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, r0 = i % 3 ? 53.5 : 52.5;
    rings.append(svg('line', { x1: (60 + Math.cos(a) * r0).toFixed(2), y1: (60 + Math.sin(a) * r0).toFixed(2), x2: (60 + Math.cos(a) * 55.5).toFixed(2), y2: (60 + Math.sin(a) * 55.5).toFixed(2) }));
  }
  s.append(rings);
  const g = svg('g', { transform: 'translate(10 10)' });
  for (const [i, c] of glyphs) {
    const t = svg('text', { x: 50 + (i - (cells - 1) / 2) * PITCH, y: 53, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'kd-glyph' });
    t.textContent = c;
    g.append(t);
  }
  if (pts.length) {
    const ghost = svg('g', { class: 'kd-ghost' }), ink = svg('g', { class: 'kd-ink' }), defs = svg('defs');
    const id = `kd${Math.random().toString(36).slice(2, 7)}`;
    pts.forEach((p, i) => {
      const shape = outlinePath(brushOutline(p, BRUSH)), tip = brushTip(p, BRUSH);
      ghost.append(svg('path', { d: shape }));
      const m = svg('mask', { id: `${id}${i}`, maskUnits: 'userSpaceOnUse', x: x0 - 10, y: -10, width: 120 + wide, height: 120 });
      m.append(svg('path', { class: 'kd-m', d: centrePath(p) + (tip ? ` L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}` : ''), pathLength: 1, style: `animation-delay:${FIRST_MS + i * STEP_MS}ms;animation-duration:${Math.round(STEP_MS * 0.9)}ms` }));
      defs.append(m);
      ink.append(svg('path', { d: shape, mask: `url(#${id}${i})` }));
    });
    g.append(defs, ghost, ink);
  }
  s.append(g);
  // (once written: a slow breath of light through the whole kanji)
  s.style.setProperty('--kd-done', `${FIRST_MS + pts.length * STEP_MS}ms`);
  return s;
}

function render() {
  const box = document.getElementById('kanjiDay');
  if (!box || !today) return;
  const { ch, info, word, shape } = today;
  const ru = lang() === 'ru';
  const [en, rus, , , , sen, sru] = info;
  const sealBtn = h('button', 'kd-seal', undefined, { type: 'button', title: tr('Learn it'), 'aria-label': `${tr('Kanji of the day')}: ${word?.kanji ?? ch}` });
  sealBtn.append(seal(shape));
  sealBtn.style.setProperty('--cells', String(shape.cells));
  const open = () => void showKanji(ch);
  sealBtn.onclick = open;
  const text = h('div', 'kd-text');
  const head = h('small', 'kd-lbl', tr('Kanji of the day'));
  // the first meaning ("Meeting, Meet, Party" → "Meeting"): the card has them all
  // (round 13: the word's own - in Russian the page swaps it, like every word's - and how it is read)
  const mean = word ? word.meaning.split(';')[0].trim() : (ru && rus ? rus : en).split(',')[0].trim();
  const meanEl = h('p', 'kd-mean', word ? word.meaning : mean, word ? {} : { 'data-no-i18n': '' });
  if (word && !ru) meanEl.textContent = mean;
  const reads = h('div', 'kd-reads');
  if (word) reads.append(h('span', 'kd-read', word.reading, { lang: 'ja' }));
  const story = (ru && sru ? sru : sen) || '';
  const learn = h('button', 'pill kd-learn', tr('Learn it'), { type: 'button' });
  learn.onclick = open;
  text.append(head, meanEl, reads);
  if (story) text.append(h('p', 'kd-story', story, { 'data-no-i18n': '' }));
  // 0.9.9.9.9.9 (round 12, the owner: "on mobile … the top part became too crowded with too many buttons"): the lock-screen
  // kanji's button sits here, with the kanji it is about, not in the top bar (there only where this card has no room)
  const acts = h('div', 'kd-acts'), lock = document.getElementById('lockBtn');
  acts.append(learn);
  if (lock && !lock.hidden) {
    const b = h('button', 'pill kd-lock', undefined, { type: 'button', title: tr('Kanji on your lock screen') });
    b.innerHTML = lock.innerHTML; b.append(h('span', '', tr('Lock screen')));
    b.onclick = () => lock.click();
    acts.append(b);
  }
  text.append(acts);
  box.replaceChildren(sealBtn, text);
}

/** shown only where there is room for it, under the cards (measured with it hidden: the free band) */
function fit() {
  const box = document.getElementById('kanjiDay');
  if (!box) return;
  const menu = document.getElementById('menu');
  const deck = menu?.querySelector('.mc-deck') ?? menu?.querySelector('.mc-cards'), foot = menu?.querySelector('.menu-foot');
  if (!today || !menu || menu.hidden || !deck || !foot) { box.hidden = true; return; }
  box.hidden = true;
  const room = zrect(foot).top - zrect(deck).bottom;
  box.hidden = room < (phone() ? NEED_PHONE : NEED);
  // (its size from the room it has: the seal about three fifths of the band, 172 to 250 pixels — the words with it; on a
  //  phone 96 to 150, beside its words)
  box.style.setProperty('--kd', `${Math.round(phone() ? Math.max(84, Math.min(140, room * 0.72)) : Math.max(172, Math.min(250, room * 0.58)))}px`);
}

/** the day's kanji, its details and strokes (the details file is fetched once, after the menu has settled) */
async function prepare() {
  const day = dayNumber(new Date());
  if (asked === day) return;
  asked = day;
  const [all, { VOCAB, loadVocab }] = await Promise.all([loadKanji(), import('./offline/vocab')]);
  await loadVocab().catch(() => { /* the kanji alone, then */ });
  const ch = kanjiOfDay(Object.keys(all), day);
  if (!ch || !all[ch]) return;
  const word = dayWord(ch, VOCAB), chars = [...(word?.kanji ?? ch)];
  const strokes = await strokesOfAll(chars).catch(() => null);
  if (!strokes) asked = 0; // (0.9.9.9.9.9 round 12: not fetched - asked for again the next time the menu is shown)
  today = { day, ch, info: all[ch], word, shape: wordShape(chars, (c) => strokes?.get(c)) };
}

async function showToday() {
  if (ui.currentScreen() !== 'menu') return;
  await prepare();
  if (ui.currentScreen() !== 'menu') return;
  render(); // (made again: its strokes are written again)
  fit();
}

export function initKanjiDay() {
  let t = 0;
  ui.onScreen((s) => {
    clearTimeout(t);
    if (s !== 'menu') return;
    t = window.setTimeout(() => void showToday(), today ? 60 : 1200);
  });
  addEventListener('resize', () => { if (ui.currentScreen() === 'menu') { if (!today) void showToday(); else fit(); } });
  if (ui.currentScreen() === 'menu') t = window.setTimeout(() => void showToday(), 1200);
}
