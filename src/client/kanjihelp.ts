// Tap a kanji to learn it (0.9.9.4.4): on a flipped study card (the word and its example sentence) and in the
// reading passage, every kanji can be tapped for its meaning, on- and kun-readings and the parts it is built
// from; "Memory picture" draws the kanji with each part in its own colour, with a short story that ties the
// parts to the meaning (休 = a person 亻 leaning against a tree 木 → rest).
// Data: public/kanji.json, built from KANJIDIC (meanings, readings), KanjiVG (parts) and data/kanji/notes.

import { lang, meaningIn, tr } from './i18n';
import { partsPicture, strokesOf } from './strokes';
import { api } from './api';
import { openStrokeDialog } from './ui';

/** [meanings, ru, on, kun, parts [char, en, ru][], story en, story ru, part of each stroke | null] */
type KanjiInfo = [string, string, string, string, Array<[string, string, string]>, string, string, number[] | null];
let loading: Promise<Record<string, KanjiInfo>> | null = null;
export function loadKanji(): Promise<Record<string, KanjiInfo>> {
  loading ??= fetch('/kanji.json').then((r) => (r.ok ? r.json() : {})).catch(() => { loading = null; return {}; });
  return loading;
}

const HAN = /[\p{Script=Han}]/u;
const tappable = (ch: string) => HAN.test(ch) && ch !== '々'; // (々 repeats the kanji before it)
const COLOURS = ['#e8590c', '#1c7ed6', '#2b8a3e', '#ae3ec9', '#e67700', '#0c8599'];

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

/**
 * Make every kanji inside `root` tappable (furigana in <rt> is left alone). Taps don't reach the card underneath
 * (no flip, no swipe).
 */
export function kanjiTappable(root: Element) {
  void loadKanji();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if ((n.parentElement as Element | null)?.closest('rt, .kj')) continue;
    if (HAN.test(n.nodeValue ?? '')) texts.push(n as Text);
  }
  for (const t of texts) {
    const frag = document.createDocumentFragment();
    for (const ch of [...(t.nodeValue ?? '')]) {
      if (!tappable(ch)) { frag.append(ch); continue; }
      const s = h('span', 'kj', ch, { role: 'button', tabindex: '0', lang: 'ja', title: tr('Tap for this kanji') });
      const open = (e: Event) => { e.stopPropagation(); e.preventDefault(); void showKanji(ch, s); };
      s.addEventListener('click', open);
      s.addEventListener('pointerdown', (e) => e.stopPropagation());
      s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
      frag.append(s);
    }
    t.replaceWith(frag);
  }
}

// ── whole words (0.9.9.5): in an example sentence a word with furigana (帽子) is one tap, not one per kanji ──
type Word = { kanji: string; reading: string; meaning: string; id?: string };
/** decks.ts fills these in (dictionary look-up, "+ Add to…") — they live there, and decks.ts imports this file */
export const wordHooks: { lookup?: (base: string, reading: string, after: string) => Promise<Word | null>; addTo?: (word: string, id?: string, entry?: { kanji: string; reading: string; meaning: string }) => HTMLElement } = {};

/** Every word with furigana inside `root` becomes one tappable word: its meaning, its kanji and "+ Add to…". */
export function wordsTappable(root: Element) {
  void loadKanji();
  for (const r of root.querySelectorAll('ruby')) {
    if (r.closest('.kw') || !HAN.test(r.firstChild?.textContent ?? '')) continue;
    const base = [...r.childNodes].filter((n) => n.nodeName !== 'RT').map((n) => n.textContent).join('');
    const reading = r.querySelector('rt')?.textContent ?? '';
    // the kana right after the word (its okurigana / ending) helps find the dictionary form: 行った → 行く
    let after = '';
    for (let n = r.nextSibling; n && after.length < 4; n = n.nextSibling) { if (n.nodeType !== Node.TEXT_NODE) break; after += n.textContent ?? ''; }
    r.classList.add('kw');
    r.setAttribute('role', 'button'); r.setAttribute('tabindex', '0'); r.setAttribute('title', tr('Tap for this word'));
    const open = (e: Event) => { e.stopPropagation(); e.preventDefault(); void showWord(base, reading, after, r as HTMLElement); };
    r.addEventListener('click', open);
    r.addEventListener('pointerdown', (e) => e.stopPropagation());
    r.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') open(e); });
  }
}

/** The word box: the word, its reading and meaning, "+ Add to…", and its kanji — each one tap away. */
export async function showWord(base: string, reading: string, after: string, at?: HTMLElement) {
  const [w, info] = await Promise.all([wordHooks.lookup?.(base, reading, after) ?? null, loadKanji()]);
  const p = pop();
  const ru = lang() === 'ru';
  document.querySelectorAll('.kj.on, .kw.on').forEach((x) => x.classList.remove('on'));
  at?.classList.add('on');
  const head = h('div', 'kp-head kp-word');
  head.append(h('span', 'kp-char', base, { lang: 'ja' }));
  const meta = h('div', 'kp-meta');
  const rd = h('div', 'kp-wrs');
  rd.append(h('span', 'kp-wr', reading, { lang: 'ja' }));
  if (w && w.kanji !== base) rd.append(h('span', 'kp-wr dict', `→ ${w.kanji}`, { lang: 'ja' }));
  meta.append(rd, h('span', 'kp-mean', w ? meaningIn(w.meaning) : tr('Not in the dictionary - tap a kanji below'), { 'data-no-i18n': '' }));
  head.append(meta);
  const row = h('div', 'kp-parts kp-kanji');
  row.append(h('span', 'kp-lbl', tr('Kanji')));
  [...base].filter(tappable).forEach((ch, i) => {
    const k = info[ch];
    const chip = h('button', 'kp-part', undefined, { type: 'button', style: `--pc:${COLOURS[i % COLOURS.length]}` });
    chip.append(h('span', 'kp-pc', ch, { lang: 'ja' }));
    if (k) chip.append(h('span', 'kp-pm', (ru && k[1] ? k[1] : k[0]).split(/[,;]/)[0], { 'data-no-i18n': '' }));
    chip.onclick = () => void showKanji(ch, at, () => void showWord(base, reading, after, at));
    if (i) row.append(h('span', 'kp-plus', '+'));
    row.append(chip);
  });
  p.replaceChildren(tools(w && wordHooks.addTo ? wordHooks.addTo(w.kanji, w.id) : null), head, row);
  p.hidden = false;
}

/**
 * 0.9.9.9.9.9 (round 9, the owner: "the kanji description window with add button is weird, can you sort the things out more
 * accurately, put a + icon instead of add to and overall work on the UI and UX"): the box's two buttons together in its corner -
 * + (into a deck) and ✕ - so the kanji, its meaning and readings read as one block beside its big character, its parts in
 * a row under it, and what you can open (the memory picture, the stroke order) at the bottom
 */
function tools(add: HTMLElement | null, back?: () => void) {
  const bar = h('div', 'kp-tools');
  if (back) bar.append(Object.assign(h('button', 'pill kp-back', `← ${tr('Word')}`, { type: 'button' }), { onclick: back }));
  if (add) bar.append(add);
  const close = h('button', 'pill kp-x', '', { type: 'button', 'aria-label': tr('Close'), title: tr('Close') });
  close.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  close.onclick = hideKanji;
  bar.append(close);
  return bar;
}

/** "なが.い" → "なが(い)", "-あ.け" → "〜あ(け)" */
export const kun = (s: string) => s.split('、').map((r) => r.replace(/^-/, '〜').replace(/-$/, '〜').replace(/\.(.+)$/, '($1)')).join('、');

function pop(): HTMLElement {
  let p = document.getElementById('kanjiPop');
  if (p) return p;
  p = h('div', 'kanji-pop', undefined, { id: 'kanjiPop', role: 'dialog', 'aria-label': 'Kanji' });
  p.hidden = true;
  document.body.append(p);
  document.addEventListener('pointerdown', (e) => {
    const q = document.getElementById('kanjiPop');
    if (q && !q.hidden && !(e.target as Element).closest('#kanjiPop, .kj, .kw, .csel-menu, .kp-addmenu, #strokeDialog')) hideKanji();
  });
  // (round 9: Escape with the decks open closes only them)
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('.kp-addmenu')) hideKanji(); }, true);
  return p;
}
export function hideKanji() {
  document.querySelector('.kp-addmenu')?.remove();
  const p = document.getElementById('kanjiPop');
  if (p) p.hidden = true;
  document.querySelectorAll('.kj.on, .kw.on').forEach((x) => x.classList.remove('on'));
}

export async function showKanji(ch: string, at?: HTMLElement, back?: () => void) {
  const info = (await loadKanji())[ch];
  const p = pop();
  const ru = lang() === 'ru';
  document.querySelectorAll('.kj.on').forEach((x) => x.classList.remove('on'));
  at?.classList.add('on');
  const head = h('div', 'kp-head');
  head.append(h('span', 'kp-char', ch, { lang: 'ja' }));
  const meta = h('div', 'kp-meta');
  if (!info) {
    meta.append(h('span', 'kp-mean', tr('No details for this kanji yet')));
    head.append(meta);
    p.replaceChildren(tools(null, back), head);
    p.hidden = false;
    return;
  }
  const [en, rus, on, kn, parts, sen, sru, seq] = info;
  meta.append(h('span', 'kp-mean', ru && rus ? rus : en, { 'data-no-i18n': '' }));
  const rd = h('div', 'kp-reads');
  if (on) { const r = h('span', 'kp-r'); r.append(h('b', '', ru ? 'он' : 'on', { 'data-no-i18n': '' }), h('span', '', on, { lang: 'ja' })); rd.append(r); }
  if (kn) { const r = h('span', 'kp-r'); r.append(h('b', '', ru ? 'кун' : 'kun', { 'data-no-i18n': '' }), h('span', '', kun(kn), { lang: 'ja' })); rd.append(r); }
  meta.append(rd);
  // 0.9.9.9.9.8 (round 19, the owner: "when you press learn the kanji of the day, there should be an option to add it to the
  // deck"): + Add to… on every kanji's card — its word goes in (the kanji itself where it is a word, 雨; else the dictionary's
  // first word with it, 慌てる), as a word's card does
  head.append(meta);
  const kids: Node[] = [tools(wordHooks.addTo ? wordHooks.addTo(ch) : null, back), head];
  if (parts.length) {
    const row = h('div', 'kp-parts');
    row.append(h('span', 'kp-lbl', tr('Parts')));
    parts.forEach(([c, pen, pru], i) => {
      const chip = h('button', 'kp-part', undefined, { type: 'button', style: `--pc:${COLOURS[i % COLOURS.length]}` });
      if (c) chip.append(h('span', 'kp-pc', c, { lang: 'ja' }));
      chip.append(h('span', 'kp-pm', ru && pru ? pru : pen, { 'data-no-i18n': '' }));
      chip.onclick = () => { if (c && HAN.test(c)) void showKanji(c); };
      if (i) row.append(h('span', 'kp-plus', '+'));
      row.append(chip);
    });
    kids.push(row);
  }
  const story = ru && sru ? sru : sen;
  // (round 9) at the bottom, what you can open: the memory picture, the stroke order
  const foot = h('div', 'kp-foot');
  const icon = (b: HTMLElement, svg: string) => { b.insertAdjacentHTML('afterbegin', svg); return b; };
  const so = icon(h('button', 'pill kp-so', tr('Stroke order'), { type: 'button' }), '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20c3-1 5-3 6.5-5.5"/><path d="M14.5 4.5l5 5-8 8-5-5z"/></svg>');
  so.onclick = () => openStrokeDialog(ch, (on || kun(kn)).split('、')[0] ?? '', (ru && rus ? rus : en).split(/[,;]/)[0]);
  if (story) {
    const btn = icon(h('button', 'pill kp-pic', tr('Memory picture'), { type: 'button', 'aria-expanded': 'false' }), '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5L6 19.5"/></svg>');
    const box = h('div', 'kp-story');
    box.hidden = true;
    btn.onclick = async () => {
      box.hidden = !box.hidden;
      btn.setAttribute('aria-expanded', String(!box.hidden));
      btn.classList.toggle('on', !box.hidden);
      if (box.hidden || box.childElementCount) return;
      const pic = h('div', 'kp-picture');
      const text = h('p', 'kp-tale', story, { 'data-no-i18n': '' });
      box.append(pic, text);
      const strokes = await strokesOf(ch);
      if (strokes && seq && seq.length === strokes.length) pic.append(partsPicture(strokes, seq, COLOURS));
      else pic.append(h('span', 'kp-big', ch, { lang: 'ja' }));
      void aiPicture(ch, pic); // 0.9.9.9.9.6
    };
    foot.append(btn);
    foot.append(so);
    kids.push(foot, box);
  } else { foot.append(so); kids.push(foot); }
  p.replaceChildren(...kids);
  p.hidden = false;
}

// ── 0.9.9.9.9.6: the memory picture painted by an AI — kept on the server, one per kanji for everyone; the first person
// to open a kanji's picture has it painted (a moment), then it is there for all. Not set up: the parts picture stays. ──
const AI_PIC = (ch: string) => `/api/kanji-pic/${encodeURIComponent(ch)}`;
// (0.9.9.9.9.9 round 9: a kana's too - its key is its hook's, shared/kanahooks.ts kanaPicKey; `shown` once it is there)
export async function aiPicture(ch: string, box: HTMLElement, shown?: () => void) {
  const show = (src: string) => {
    const img = document.createElement('img');
    img.className = 'kp-ai'; img.alt = ''; img.decoding = 'async'; img.src = src;
    img.onload = () => { box.replaceChildren(img); box.classList.add('has-ai'); shown?.(); };
  };
  try {
    const r = await fetch(AI_PIC(ch));
    if (r.ok) { show(AI_PIC(ch)); return; }
    const info = (await r.json().catch(() => ({}))) as { can?: boolean };
    if (!info.can) return;
    const note = h('span', 'kp-painting', tr('Painting a picture of this story…'));
    box.append(note);
    try { await api.paintKanji(ch); show(AI_PIC(ch)); }
    catch (e) { note.textContent = (e as Error).message; setTimeout(() => note.remove(), 4000); }
  } catch { /* offline: the parts picture */ }
}
