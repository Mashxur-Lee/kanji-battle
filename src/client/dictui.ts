// The dictionary (0.9.9.7), Takoboto-style: one box — kanji, kana, romaji or English — and a list of matches
// with their readings, level and meanings. Open one for everything about it: every meaning by part of speech,
// the forms of a verb or adjective, an example sentence, each kanji (meaning, readings, parts, memory picture,
// stroke order) and other words written with it — and add it to any of your decks.
import { api } from './api';
import { antonymsOf, Dictionary, exactMatch, type DictData, type DictEntry } from '../shared/dict';
import { HandwritingPad } from './pad';
import { lookupDrawing, warmLookup } from './handlookup';
import type { VocabEntry } from '../shared/protocol';
import * as idb from './offline/idb';
import { getPack, packState, searchPack } from './dictpack';
import { conjugate } from './conjugate';
import { DECK_LABEL } from './decks';
import { exampleFor } from './examples';
import { lang, tr } from './i18n';
import { loadKanji, showKanji, wordHooks } from './kanjihelp';
import { LEVEL_LABEL } from '../shared/protocol';
import type { DeckId } from '../shared/srs';
import * as ui from './ui';
import { speak, voiceAvailable } from './voice';

const $ = ui.$;
const HAN = /\p{Script=Han}/u;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

let tags: Record<string, string> = {};
let lastQ = '', lastHits: DictEntry[] = [], shown = 30;
let busy = 0;
// 0.9.9.7.1: the dictionary comes with the app (cached for offline use) and is searched right here
let dictP: Promise<Dictionary> | null = null;
// 0.9.9.7.3: the whole dictionary can be kept on the device (IndexedDB) — asked once; after that it needs no internet
// at all, even in the apps (they show the website, whose cache can be emptied). DICT_V changes with the data.
const DICT_V = 'jmdict-2026-10-26+phrases';
const DICT_BYTES = 8_100_000;
const OFFLINE_PREF = 'kb:dictOffline'; // 'yes' | 'no' (asked when unset)
const offlinePref = () => { try { return localStorage.getItem(OFFLINE_PREF); } catch { return null; } };
const setOfflinePref = (v: 'yes' | 'no') => { try { localStorage.setItem(OFFLINE_PREF, v); } catch { /* private mode */ } };
type Stored = { v: string; dict: DictData; vocab: VocabEntry[] };
async function storedDict(): Promise<Stored | null> {
  const s = await idb.get<Stored>('dict:all').catch(() => undefined);
  return s && s.dict?.words?.length ? s : null;
}
/** download the dictionary (and the game's word list) with progress, and keep it on the device */
async function downloadDict(onProgress: (done: number, total: number) => void): Promise<Stored> {
  const r = await fetch(`/dict.json?v=${encodeURIComponent(DICT_V)}`, { cache: 'no-store' });
  if (!r.ok || !r.body) throw new Error(`dict ${r.status}`);
  const total = DICT_BYTES; // (round 12: its size unpacked - the server says how long it is packed, and the bar was full at a quarter)
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let done = 0;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    chunks.push(value); done += value.length; onProgress(done, Math.max(total, done));
  }
  const text = new TextDecoder().decode(await new Blob(chunks as BlobPart[]).arrayBuffer());
  const dict = JSON.parse(text) as DictData;
  const m = await import('./offline/vocab');
  await m.loadVocab().catch(() => { /* the game's words are optional */ });
  const stored: Stored = { v: DICT_V, dict, vocab: [...m.VOCAB] };
  await idb.set('dict:all', stored);
  return stored;
}
/**
 * 0.9.9.9.9.9 (round 12): a device that keeps the dictionary gets the words that came since (the ~182,000 the server alone had)
 * by itself, once it has internet that isn't a phone plan's; on mobile data the dictionary's page offers them
 */
let packAsked = false;
function keepPackFresh() {
  if (packAsked || !navigator.onLine) return;
  packAsked = true;
  const net = (navigator as unknown as { connection?: { type?: string; saveData?: boolean } }).connection;
  if (net?.saveData || net?.type === 'cellular') return;
  window.setTimeout(() => void packState().then((st) => (st === 'ready' ? undefined : getPack().then(() => { ui.toast(tr('182,000 more words are on this device now - the dictionary finds them offline too.'), 5000); refreshStore(); }))).catch(() => { packAsked = false; }), 4000);
}
export function dictionary(): Promise<Dictionary> {
  dictP ??= (async () => {
    const kept = await storedDict();
    if (kept) {
      keepPackFresh();
      if (kept.v !== DICT_V && navigator.onLine) void downloadDict(() => {}).then((s) => { dictP = Promise.resolve(build(s.dict, s.vocab)); }).catch(() => {}); // a newer one, quietly
      return build(kept.dict, kept.vocab);
    }
    const [data, vocab] = await Promise.all([fetch(`/dict.json?v=${encodeURIComponent(DICT_V)}`).then((r) => { if (!r.ok) throw new Error(`dict ${r.status}`); return r.json(); }), import('./offline/vocab').then(async (m) => { await m.loadVocab(); return m.VOCAB; })]);
    return build(data, vocab);
  })().catch((e) => { dictP = null; throw e; });
  return dictP;
}
function build(data: DictData, vocab: readonly VocabEntry[]) { const d = new Dictionary(data, vocab); tags = d.tags; return d; }

// 0.9.9.9.9.9 (round 9, the owner: "i wrote 夢見, but i got no results, whereas when i write in takoboto i get a ton of
// results"): the app keeps JMdict's common words; the other ~182,000 (夢見, 夢見る, 夢見心地 …) are on the server. A
// moment after you stop typing it is asked too, and what it finds joins the dictionary here (searched, opened and listed
// like the rest). Round 12: without internet they come from this device, if it keeps the dictionary (dictpack.ts).
const asked = new WeakMap<Dictionary, Map<string, Promise<number> | 'done'>>();
/** ask the server for the words this dictionary doesn't have; how many were added (0 offline, on a failure, or when
 *  they were added before - a search has them then) */
export function moreWords(d: Dictionary, q: string): Promise<number> {
  const key = q.normalize('NFKC').trim().toLowerCase();
  if (!key || (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u.test(key) && key.length < 2)) return Promise.resolve(0);
  let mine = asked.get(d);
  if (!mine) asked.set(d, mine = new Map());
  const was = mine.get(key);
  if (was === 'done') return Promise.resolve(0);
  if (was) return was;
  const p = (navigator.onLine ? api.dictMore(key) : Promise.reject(new Error('offline'))).catch(() => searchPack(key))
    .then((r) => { if (!r) { mine.delete(key); return 0; } mine.set(key, 'done'); return d.add(r.words ?? [], r.tags); }, () => { mine.delete(key); return 0; });
  mine.set(key, p);
  if (mine.size > 400) mine.delete(mine.keys().next().value!);
  return p;
}
/** after a search: wait for the typing to stop, ask the server, then `again` (when it found words and you're still there) */
export function thenMore(q: string, still: () => boolean, again: () => void) {
  window.setTimeout(() => {
    if (!still()) return;
    void dictionary().then((d) => moreWords(d, q)).then((n) => { if (n && still()) again(); }).catch(() => { /* the app's own words stay */ });
  }, 280);
}

/** 0.9.9.9.2: the words that are exactly what you typed (the gold ones) come first, the rest keep their order */
export function exactFirst(hits: DictEntry[], q: string): DictEntry[] {
  const yes: DictEntry[] = [], no: DictEntry[] = [];
  for (const w of hits) (exactMatch(w, q, ruOf(w)) ? yes : no).push(w);
  return yes.length ? [...yes, ...no] : hits;
}

/** (0.9.9.9.9.9 round 13) "Not now" was chosen, and the words aren't on this device: the panel offers them with a small icon */
export const offlineLater = async () => offlinePref() === 'no' && !(await storedDict());
/** "Use the dictionary offline?" — asked once, the first time the side panel opens (0.9.9.9); `again`: from that icon */
export async function askOffline(into: HTMLElement = $('dictBody'), again = false): Promise<void> {
  if ((offlinePref() && !again) || await storedDict()) return;
  const card = h('div', 'dict-home dict-offline');
  card.append(h('h4', '', tr('Use the dictionary offline?')), h('p', 'hint', tr('Download every word and phrase (about 12 MB) to this device - then the dictionary works without internet, anywhere.')));
  const bar = h('div', 'dl-bar'); const fill = h('i'); bar.append(fill); bar.hidden = true;
  const yes = h('button', 'pill primary', tr('Download'), { type: 'button' }) as HTMLButtonElement;
  const no = h('button', 'pill', tr('Not now'), { type: 'button' });
  const row = h('div', 'dict-tries'); row.append(yes, no);
  card.append(row, bar);
  into.replaceChildren(card);
  await new Promise<void>((done) => {
    no.onclick = () => { setOfflinePref('no'); done(); };
    yes.onclick = async () => {
      yes.disabled = true; bar.hidden = false;
      try {
        // (round 12: the common words first, then the other 182,000 - a fifth and the rest of the bar)
        const bar = (k: number) => { fill.style.width = yes.textContent = `${Math.round(k * 100)}%`; };
        const s = await downloadDict((d, t) => bar((d / t) * 0.2));
        setOfflinePref('yes');
        dictP = Promise.resolve(build(s.dict, s.vocab));
        packAsked = true;
        await getPack((k) => bar(0.2 + k * 0.8));
        ui.toast(tr('The dictionary is on this device now - it works offline.'), 4000);
        done();
      } catch {
        yes.disabled = false; yes.textContent = tr('Download'); bar.hidden = true;
        ui.toast(tr('The download failed - check your internet and try again.'), 4000);
      }
    };
  });
}

/** the word with its reading over it */
export function headword(w: DictEntry, cls = 'dw-head') {
  const box = h('div', cls, undefined, { lang: 'ja' });
  const main = w.kanji[0];
  if (main) { const r = h('ruby'); r.append(main, h('rt', '', w.kana[0] ?? '')); box.append(r); }
  else box.append(w.kana[0] ?? '');
  return box;
}
/** a near miss (you typed koshujin): the word with its reading, the sounds you got wrong in red — 0.9.9.7.2 */
function nearWord(w: DictEntry) {
  const box = h('div', 'dh-word dh-near', undefined, { lang: 'ja' });
  const marks = new Set(w.typo ?? []);
  const reading = h('span', 'dh-near-r');
  [...(w.kana[0] ?? '')].forEach((c, i) => reading.append(marks.has(i) ? h('b', 'dh-miss', c) : c));
  if (w.kanji[0]) box.append(w.kanji[0], h('span', 'dh-sep', ' · '), reading); else box.append(reading);
  return box;
}
export function badges(w: DictEntry) {
  const row = h('div', 'dw-tags');
  if (w.level) row.append(h('span', `dw-tag lv lv-${w.level}`, LEVEL_LABEL[w.level], { 'data-no-i18n': '' }));
  if (w.phrase) row.append(h('span', 'dw-tag phrase', tr('phrase')));
  if (w.vocabId) row.append(h('span', 'dw-tag ingame', tr('game word')));
  // 0.9.9.9.9.6: already in one of your decks — in green, which one ("it should show beside the level and game word")
  void inDecks(w).then((decks) => { for (const d of decks) row.append(h('span', 'dw-tag in-deck', d, { title: tr('In your deck') })); });
  return row;
}
// ── 0.9.9.9.9.6: which of your decks each word is in (loaded once, again after you add one) ──
let deckIndex: Promise<Map<string, string[]>> | null = null;
const deckKey = (kanji: string, reading: string) => `${kanji}|${reading}`;
export function forgetDeckIndex() { deckIndex = null; }
addEventListener('kw:deck-words', forgetDeckIndex); // (0.9.9.9.9.9 round 12: a word added, or taken out again, with the +)
function loadDeckIndex(): Promise<Map<string, string[]>> {
  deckIndex ??= (async () => {
    const m = new Map<string, string[]>();
    const add = (k: string, label: string) => { const l = m.get(k) ?? []; if (!l.includes(label)) l.push(label); m.set(k, l); };
    const decks: DeckId[] = ['all', 'struggling', 'custom', 'ono'];
    const lists = await Promise.all(decks.map((d) => api.deckWords(d).then((r) => r.words).catch(() => [])));
    lists.forEach((words, n) => { for (const w of words) { add(w.vocabId, tr(DECK_LABEL[decks[n]])); add(deckKey(w.kanji, w.reading), tr(DECK_LABEL[decks[n]])); } });
    for (const extra of deckIndexExtras) await extra(add).catch(() => {});
    return m;
  })();
  return deckIndex;
}
/** more decks to look in (the decks you make yourself) — study.ts adds its own */
export const deckIndexExtras: Array<(add: (key: string, label: string) => void) => Promise<void>> = [];
async function inDecks(w: DictEntry): Promise<string[]> {
  try {
    const m = await loadDeckIndex();
    const out = new Set<string>([...(w.vocabId ? m.get(w.vocabId) ?? [] : [])]);
    for (const k of w.kanji.slice(0, 2)) for (const r of w.kana.slice(0, 2)) for (const d of m.get(deckKey(k, r)) ?? []) out.add(d);
    if (!w.kanji.length) for (const r of w.kana.slice(0, 2)) for (const d of m.get(deckKey(r, r)) ?? []) out.add(d);
    return [...out];
  } catch { return []; }
}
const posText = (pos: string[]) => pos.map((p) => tags[p] ?? p).join(', ');
export const ruOf = (w: DictEntry) => (lang() === 'ru' && w.ru.length ? w.ru : null);

async function search(q: string) {
  q = q.trim();
  const body = $('dictBody');
  if (!q) { busy++; drawHome(); return; }
  const n = ++busy;
  // 0.9.9.8: while you type, the last results stay up until the new ones are ready (no flicker after every letter)
  if (!lastHits.length) body.replaceChildren(h('p', 'hint center', tr('Searching…')));
  try {
    const d = await dictionary();
    if (n !== busy) return;
    lastQ = q; lastHits = exactFirst(d.search(q, 120), q); shown = 30;
    drawList();
    // 0.9.9.9.9.9 (round 9): and the words the server has besides (the list again, unless you've moved on)
    thenMore(q, () => n === busy, () => { lastHits = exactFirst(d.search(q, 120), q); drawList(); });
  } catch {
    if (n === busy) body.replaceChildren(h('p', 'hint center', tr('The dictionary couldn’t load - open it once with internet, then it works offline too.')));
  }
}

/** the dictionary's first page again, if it's up: what this device keeps has changed */
function refreshStore() { if (document.querySelector('#dictBody .dict-store')) drawHome(); }
function drawHome() {
  const home = h('div', 'dict-home');
  home.append(h('p', 'hint', tr('Type a word in kanji, kana, romaji, English or Russian. Open a word for all its meanings, its kanji with memory pictures, example sentences - and add it to your decks.')));
  // 0.9.9.7.3: offline or not — and a way to change your mind
  const status = h('p', 'hint dict-store');
  void Promise.all([storedDict(), packState()]).then(([kept, pack]) => {
    if (kept && pack !== 'none') { status.textContent = `✓ ${tr('Saved on this device - works offline.')}`; return; }
    // (round 12: the common words are here, the 182,000 that came later aren't yet)
    if (kept) {
      const more = h('button', 'pill', tr('Get 182,000 more words for offline use (9 MB)'), { type: 'button' }) as HTMLButtonElement;
      more.onclick = async () => {
        more.disabled = true; packAsked = true;
        try { await getPack((k) => { more.textContent = `${Math.round(k * 100)}%`; }); refreshStore(); ui.toast(tr('The dictionary is on this device now - it works offline.'), 4000); } catch { refreshStore(); ui.toast(tr('The download failed - check your internet and try again.'), 4000); }
      };
      status.append(more);
      return;
    }
    const b = h('button', 'pill', tr('Save it on this device for offline use'), { type: 'button' });
    b.onclick = () => { try { localStorage.removeItem(OFFLINE_PREF); } catch { /* private mode */ } void askOffline().then(drawHome); };
    status.append(b);
  });
  home.append(status);
  $('dictBody').replaceChildren(home);
}

function drawList() {
  const body = $('dictBody');
  if (!lastHits.length) { body.replaceChildren(h('p', 'hint center', `${tr('Nothing found for')} “${lastQ}”`)); return; }
  const list = h('div', 'dict-list');
  for (const w of lastHits.slice(0, shown)) {
    const card = h('button', exactMatch(w, lastQ, ruOf(w)) ? 'dict-hit exact' : 'dict-hit', undefined, { type: 'button' });
    const top = h('div', 'dh-top');
    top.append(w.typo ? nearWord(w) : headword(w, 'dh-word'), badges(w));
    if (w.form) top.append(h('span', 'dh-form', `← ${w.form.split(' · ').map((x) => tr(x)).join(' · ')}`));
    const ru = ruOf(w);
    const means = h('ol', 'dh-means');
    (ru ?? w.senses.map((s) => s[1])).slice(0, 3).forEach((m) => means.append(h('li', '', m, { 'data-no-i18n': '' })));
    card.append(top, means);
    card.onclick = () => void openWord(w.i);
    list.append(card);
  }
  const kids: Node[] = [h('p', 'hint dict-count', `${lastHits.length}${lastHits.length >= 120 ? '+' : ''} ${tr(lastHits.length === 1 ? 'match' : 'matches')}`), list];
  if (lastHits.length > shown) {
    const more = h('button', 'pill dict-more', tr('Show more'), { type: 'button' });
    more.onclick = () => { shown += 30; drawList(); };
    kids.push(more);
  }
  body.replaceChildren(...kids);
  body.scrollTop = 0;
}

// 0.9.9.9.9.6: the words you went through (a synonym, a phrase, a word with its kanji) — Back goes to the one before
let wordTrail: number[] = [];
let shownWord = -1;
async function openWord(i: number, from = -1) {
  if (from >= 0) wordTrail.push(from); else if (from === -1) wordTrail = [];
  shownWord = i;
  busy++; // (round 9: a search still on its way doesn't cover the word)
  const body = $('dictBody');
  body.replaceChildren(h('p', 'hint center', tr('Loading…')));
  const d = await dictionary().catch(() => null);
  const w = d?.get(i);
  if (!d || !w) { body.replaceChildren(h('p', 'hint center', tr('No such word'))); return; }
  const chars0 = [...new Set([...(w.kanji[0] ?? '')].filter((c) => HAN.test(c)))];
  const r = { withKanji: Object.fromEntries(chars0.map((c) => [c, d.withKanji(c, 8).filter((x) => x.i !== w.i)])) as Record<string, DictEntry[]> };
  const page = h('article', 'dict-word');
  const prevWord = wordTrail[wordTrail.length - 1];
  const back = h('button', 'pill dict-back', `← ${tr(prevWord !== undefined ? 'Back' : 'Results')}`, { type: 'button' });
  back.onclick = () => { if (prevWord !== undefined) { wordTrail.pop(); void openWord(prevWord, -2); } else if (lastHits.length) drawList(); else drawHome(); };

  // the word: big, with its reading, romaji, tags; say it; add it to a deck
  const head = h('div', 'dw-top');
  const left = h('div', 'dw-left');
  left.append(headword(w), h('div', 'dw-romaji', w.romaji, { 'data-no-i18n': '' }));
  if (w.kana.length > 1 || w.kanji.length > 1) left.append(h('div', 'dw-alt', [...w.kanji.slice(1), ...w.kana.slice(1)].join('・'), { lang: 'ja' }));
  left.append(badges(w));
  const acts = h('div', 'dw-acts');
  if (voiceAvailable()) { const s = h('button', 'pill', tr('Listen'), { type: 'button' }); s.onclick = () => void speak(w.kana[0] ?? ''); acts.append(s); }
  acts.append(addTo(w));
  if (w.kanji[0] && HAN.test(w.kanji[0])) {
    const so = h('button', 'pill', tr('Stroke order'), { type: 'button' });
    so.onclick = () => ui.openStrokeDialog(w.kanji[0], w.kana[0] ?? '', w.senses[0]?.[1] ?? '');
    acts.append(so);
  }
  head.append(left, acts);
  page.append(back, head);

  // meanings, by part of speech
  const sec = (title: string) => { const s = h('section', 'dw-sec'); s.append(h('h4', '', tr(title))); page.append(s); return s; };
  const mean = sec('Meanings');
  let lastPos = '';
  const ol = h('ol', 'dw-senses');
  w.senses.forEach(([pos, gl, misc, info]) => {
    const p = posText(pos);
    if (p && p !== lastPos) { ol.append(h('li', 'dw-pos', p, { 'data-no-i18n': '' })); lastPos = p; }
    const li = h('li', 'dw-sense');
    li.append(h('span', '', gl, { 'data-no-i18n': '' }));
    for (const m of misc) li.append(h('span', 'dw-misc', tags[m] ?? m, { 'data-no-i18n': '' }));
    if (info) li.append(h('span', 'dw-info', info, { 'data-no-i18n': '' }));
    ol.append(li);
  });
  mean.append(ol);
  if (w.ru.length) {
    const ru = h('ol', 'dw-senses ru');
    w.ru.forEach((m) => ru.append(h('li', 'dw-sense', m, { 'data-no-i18n': '' })));
    const s = sec('In Russian');
    s.append(ru);
    if (lang() === 'ru') mean.before(s);
  }

  // 0.9.9.9.9.6: synonyms, antonyms and related words — each opens its own page
  const chipOf = (e: DictEntry) => {
    const b = h('button', 'dw-chip', undefined, { type: 'button', lang: 'ja' });
    b.append(h('b', '', e.kanji[0] ?? e.kana[0]), h('small', '', e.kanji[0] ? e.kana[0] ?? '' : ''));
    b.title = ruOf(e)?.[0] ?? e.senses[0]?.[1] ?? '';
    b.onclick = () => void openWord(e.i, shownWord);
    return b;
  };
  const words = (list: DictEntry[]) => { const row = h('div', 'dw-with dw-rel'); row.append(...list.map(chipOf)); return row; };
  const syn = d.synonymsOf(w, 8);
  const ant = antonymsOf(w).map((t) => d.byText(t)).filter((x): x is DictEntry => !!x && x.i !== w.i);
  const rel = (w.related ?? []).map((t) => d.byText(t)).filter((x): x is DictEntry => !!x && x.i !== w.i && !syn.some((s) => s.i === x.i));
  if (syn.length) sec('Synonyms').append(words(syn));
  if (ant.length) sec('Antonyms').append(words(ant));
  if (rel.length) sec('Related words').append(words(rel.slice(0, 6)));

  // an example sentence (the game's words)
  if (w.vocabId) {
    const ex = await exampleFor(w.vocabId).catch(() => null);
    if (ex) sec('Example').append(ex);
  }

  // forms of a verb / adjective — 0.9.9.7.2: always shown, each with its reading
  const pos = w.senses[0]?.[0] ?? [];
  const forms = conjugate(w.kanji[0] ?? w.kana[0] ?? '', pos);
  if (forms.length) {
    const readings = w.kanji[0] ? conjugate(w.kana[0] ?? '', pos) : [];
    const t = h('table', 'dw-table');
    forms.forEach(([label, f], n) => {
      const row = h('tr');
      const cell = h('td', '', undefined, { lang: 'ja' });
      cell.append(h('span', 'dw-f', f));
      const kana = readings[n]?.[1];
      if (kana && kana !== f) cell.append(h('span', 'dw-fk', kana));
      row.append(h('th', '', tr(label)), cell);
      t.append(row);
    });
    sec('Forms').append(t);
  }

  // phrases with the word in them (名前を呼ぶ …)
  const phrases = d.phrasesWith(w, 10);
  if (phrases.length) {
    const box = h('div', 'dw-phrases');
    for (const p of phrases) {
      const b = h('button', 'dw-phrase', undefined, { type: 'button' });
      const jp = h('span', 'dwp-jp', undefined, { lang: 'ja' });
      jp.append(p.kanji[0] ?? p.kana[0] ?? '');
      if (p.kanji[0]) jp.append(h('small', '', p.kana[0] ?? ''));
      b.append(jp, h('span', 'dwp-m', ruOf(p)?.[0] ?? p.senses[0]?.[1] ?? '', { 'data-no-i18n': '' }));
      b.onclick = () => void openWord(p.i, shownWord);
      box.append(b);
    }
    sec('Phrases').append(box);
  }

  // each kanji: meaning, readings, parts — tap for its memory picture
  const chars = [...new Set([...(w.kanji[0] ?? '')].filter((c) => HAN.test(c)))];
  if (chars.length) {
    const ks = sec('Kanji');
    const info = await loadKanji();
    const ru = lang() === 'ru';
    for (const c of chars) {
      const k = info[c];
      const card = h('div', 'dw-kanji');
      const big = h('button', 'dw-kchar', c, { type: 'button', lang: 'ja', title: tr('Memory picture') });
      big.onclick = () => void showKanji(c, big);
      const meta = h('div', 'dw-kmeta');
      if (k) {
        meta.append(h('b', '', ru && k[1] ? k[1] : k[0], { 'data-no-i18n': '' }));
        const rd = h('div', 'dw-kreads', undefined, { lang: 'ja' });
        if (k[2]) rd.append(h('span', '', `${ru ? 'он' : 'on'}: ${k[2]}`, { 'data-no-i18n': '' }));
        if (k[3]) rd.append(h('span', '', `${ru ? 'кун' : 'kun'}: ${k[3]}`, { 'data-no-i18n': '' }));
        meta.append(rd);
        if (k[4].length) meta.append(h('div', 'dw-kparts', k[4].map(([pc, pen, pru]) => `${pc ? pc + ' ' : ''}${ru && pru ? pru : pen}`).join(' + '), { 'data-no-i18n': '' }));
      }
      const pic = h('button', 'pill dw-kpic', tr('Memory picture'), { type: 'button' });
      pic.onclick = () => void showKanji(c, big);
      meta.append(pic);
      card.append(big, meta);
      const more = r.withKanji[c] ?? [];
      if (more.length) {
        const row = h('div', 'dw-with');
        row.append(h('span', 'hint', `${tr('Words with')} ${c}:`));
        for (const m of more) {
          const b = h('button', 'dw-chip', undefined, { type: 'button', lang: 'ja' });
          b.append(h('b', '', m.kanji[0] ?? m.kana[0]), h('small', '', m.kana[0] ?? ''));
          b.title = ruOf(m)?.[0] ?? m.senses[0]?.[1] ?? '';
          b.onclick = () => void openWord(m.i, shownWord);
          row.append(b);
        }
        card.append(row);
      }
      ks.append(card);
    }
  }
  page.append(h('p', 'hint dw-src', 'JMdict © EDRDG (CC BY-SA 4.0)', { 'data-no-i18n': '' }));
  body.replaceChildren(page);
  window.scrollTo({ top: 0 });
}

/**
 * "+ Add to…": any deck — a word that isn't one of the game's goes in as your own word first. 0.9.9.9.9.9 (round 12): the same
 * list as every + (it was a plain dropdown): the decks the word is in ticked, five seconds to undo
 */
export function addTo(w: DictEntry) {
  const word = w.kanji[0] ?? w.kana[0] ?? '';
  const meaning = ((lang() === 'ru' && w.ru[0]) || w.senses.slice(0, 2).map((s) => s[1]).join('; ')).slice(0, 120);
  return wordHooks.addTo?.(word, w.vocabId, { kanji: word, reading: w.kana[0] ?? word, meaning }) ?? h('span');
}

/** 0.9.9.8: the full page for one word (from the dictionary side panel) */
export function openDictWord(i: number) {
  rememberReturn();
  ui.show('dict');
  void openWord(i);
}
// ── 0.9.9.9.9.6: the big dictionary from anywhere — the side panel's full-screen button, Study spells — and its Exit
// goes back to where you were ──
let returnTo = '';
function rememberReturn() { const s = ui.currentScreen() ?? ''; if (s && s !== 'dict') returnTo = s; }
export function openDictionary(q = '') {
  rememberReturn();
  ui.show('dict');
  const box = $<HTMLInputElement>('dictQ');
  box.value = q;
  if (q.trim()) void search(q); else drawHome();
  if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => box.focus(), 60);
}
// ── 0.9.9.9.9.6: look a kanji up by drawing it ("use our pad as an entry") — each character you pick from the closest
// matches goes into the search, then Search ──
let drawPad: HandwritingPad | null = null;
let drawDone: ((text: string) => void) | null = null;
let drawT = 0, drawN = 0;
/** 0.9.9.9.9.6 (round 7): the characters picked so far — each with its own ✕ (a wrong one picked by mistake goes alone;
 *  Clear wipes only the drawing — it took the picked characters with it) */
let chosen: string[] = [];
function paintChosen() {
  const typed = $('drawTyped');
  typed.replaceChildren(...chosen.map((c, i) => {
    const chip = h('span', 'dd-chip', undefined, { lang: 'ja' });
    const x = h('button', 'dd-chip-x', '✕', { type: 'button', 'aria-label': tr('Remove') });
    x.onclick = () => { chosen.splice(i, 1); paintChosen(); };
    chip.append(x, h('b', '', c));
    return chip;
  }));
  typed.scrollLeft = typed.scrollWidth; // (0.9.9.9.9.9 round 6: one line that scrolls - the newest in sight; it wrapped and moved the pad)
}
export function openDraw(onSearch: (text: string) => void, start = '') {
  const d = $<HTMLDialogElement>('drawDialog');
  drawDone = onSearch;
  chosen = [...start];
  paintChosen();
  const cands = $('drawCands');
  const hint = () => cands.replaceChildren(h('span', 'hint', tr('Draw one character - the closest ones show here')));
  const guess = async () => {
    const strokes = drawPad!.ink();
    if (!strokes.length) { hint(); return; }
    const n = ++drawN;
    try {
      // (0.9.9.9.9.9 round 5: read on the device - handlookup.ts - not by the server after every stroke)
      const chars = await lookupDrawing(strokes);
      if (n !== drawN) return;
      cands.replaceChildren(...chars.map((c) => {
        const b = h('button', 'dd-cand', c, { type: 'button', lang: 'ja' });
        b.onclick = () => { chosen.push(c); paintChosen(); drawPad!.clear(); hint(); };
        return b;
      }));
    } catch (e) { if (n === drawN) cands.replaceChildren(h('span', 'hint', (e as Error).message)); }
  };
  if (!drawPad) {
    drawPad = new HandwritingPad($<HTMLCanvasElement>('drawPad'), () => { clearTimeout(drawT); drawT = window.setTimeout(() => void guess(), 40); }); // (round 5: at once - it's read here now)
    drawPad.inkColour = '#f1effb'; // (dark like the rest of the game — it was a white sheet)
    $('drawUndo').onclick = () => drawPad!.undo();
    $('drawClear').onclick = () => { drawPad!.clear(); hint(); };
    $('drawClose').onclick = () => d.close();
    $('drawSearch').onclick = () => { const t = chosen.join(''); d.close(); if (t) drawDone?.(t); };
  }
  drawPad.clear();
  hint();
  warmLookup(); // (round 5: the reference strokes ready before the first stroke is finished)
  if (!d.open) d.showModal();
}


$('dictForm').onsubmit = (e) => { e.preventDefault(); void search($<HTMLInputElement>('dictQ').value); };
{
  let t = 0;
  $('dictQ').addEventListener('input', () => { clearTimeout(t); t = window.setTimeout(() => void search($<HTMLInputElement>('dictQ').value), 90); }); // (after every letter)
  $('dictQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); void search($<HTMLInputElement>('dictQ').value); } });
}
$('dictBack').onclick = () => { const to = returnTo; returnTo = ''; ui.show((to && to !== 'dict' ? to : 'menu') as Parameters<typeof ui.show>[0]); };
$('dictDraw').onclick = () => openDraw((t) => { const box = $<HTMLInputElement>('dictQ'); box.value = t; void search(t); }, '');
