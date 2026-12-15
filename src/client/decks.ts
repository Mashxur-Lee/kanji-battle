// Study decks you can open and edit (All / Struggling / Custom), adding your own words, the JLPT-style
// quiz, the reading passage, and — on the results screen — choosing where the words you missed go.
import { taskPassed } from '../shared/progress';
import { dictionaryQueries, EXTRA_WORDS, findInVocab, numberWord, pickDictWord, PREFIXED, splitCompound } from '../shared/wordlookup';
import { furigana, loadExamples } from './examples';
import { buildOnoQuiz } from '../shared/quiz';
import { readingHas } from '../shared/kana';
import { kanjiTappable, wordHooks } from './kanjihelp';
import { isStarred, starButton } from './stars';
import type { Level } from '../shared/protocol';
import { LEVEL_LABEL, type MissedWord } from '../shared/protocol';
import type { DeckId } from '../shared/srs';
import { api, ApiError, OFFLINE_TEXT, type DeckRow, type StoryData, type StoryUsage, type Profile, type QuizQuestion, type WordHit } from './api';
import { lang, locale, meaningIn, tr } from './i18n';
import { openStrokeDialog } from './ui';
import { levelBar } from './levelbar';
import { recordQuiz } from './quizzesui';
import * as ui from './ui';
import { viewH, viewW, zrect } from './zoom';

const $ = ui.$;
const el = (tag: string, cls = '', text?: string | number, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
/** the JLPT levels a word can be (the reading passage and the quiz tick them) */
const WORD_LEVELS: Level[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
export const DECK_LABEL: Record<DeckId, string> = { all: 'All spells', struggling: 'Struggling spells', custom: 'Custom spells', ono: 'Onomatopoeia' };
const STATE_LABEL: Record<string, string> = { new: 'new', learning: 'learning', relearning: 'learning', review: 'learned' };

/** Called after a deck changed, so the study screen's counts are fresh. */
let onChanged: () => void = () => {};
let backToStudy: () => void = () => {};
/** study.ts: refresh the counts after a change; how to get back to the study screen. */
export const initDecks = (o: { changed: () => void; back: () => void }) => { onChanged = o.changed; backToStudy = o.back; };

// ── a deck's word list ──────────────────────────────────────────────────────
let open: DeckId = 'all';
/** 0.9.9.9.9.6: one of your own decks (its words, in My words) */
let openSet: { id: string; name: string } | null = null;
let rows: DeckRow[] = [];
const selected = new Set<string>();

export async function openDeck(deck: DeckId, withAdd = false, set: { id: string; name: string } | null = null) {
  open = deck; openSet = set;
  selected.clear();
  $('deckTitle').textContent = set ? set.name : tr(DECK_LABEL[deck]);
  $('customPanel').hidden = !(deck === 'custom' && withAdd);
  $<HTMLInputElement>('deckFilter').value = '';
  $('customMsg').textContent = '';
  $('customHits').replaceChildren();
  $<HTMLDialogElement>('deckDialog').showModal();
  if (!$('customPanel').hidden) $<HTMLInputElement>('customSearch').focus();
  await reload();
}

async function reload() {
  try { rows = openSet ? (await api.userDeckWords(openSet.id)).words : (await api.deckWords(open)).words; } catch (e) { ui.toast((e as Error).message); rows = []; }
  for (const id of [...selected]) if (!rows.some((r) => r.vocabId === id)) selected.delete(id);
  render();
}

const dateOf = (t: number | null) => (t ? new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** sorting the list (0.9.9.3.2): tap a column — again to reverse it */
type SortKey = 'star' | 'kanji' | 'reading' | 'meaning' | 'level' | 'added' | 'state';
let sortKey: SortKey | null = null;
let sortDir = 1;
const LEVEL_ORDER = ['KANA', 'KATA', 'N5', 'N4', 'N3', 'N2', 'N1'];
const STATE_ORDER = ['new', 'learning', 'relearning', 'review'];
function sortRows(list: DeckRow[]) {
  if (!sortKey) return list;
  const key = sortKey;
  const val = (r: DeckRow): string | number => key === 'star' ? (isStarred(r.vocabId) ? 0 : 1) : key === 'kanji' ? r.kanji : key === 'reading' ? r.reading : key === 'meaning' ? meaningIn(r.meaning).toLowerCase()
    : key === 'level' ? (r.custom ? 99 : LEVEL_ORDER.indexOf(r.level)) : key === 'added' ? r.addedAt ?? 0 : STATE_ORDER.indexOf(r.state);
  return [...list].sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), lang() === 'ru' ? 'ru' : 'ja')) * sortDir; });
}
for (const th of document.querySelectorAll<HTMLElement>('#deckDialog th.sortable')) {
  th.tabIndex = 0;
  const go = () => {
    const k = th.dataset.sort as SortKey;
    if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = 1; }
    for (const o of document.querySelectorAll<HTMLElement>('#deckDialog th.sortable')) o.dataset.dir = o === th ? (sortDir > 0 ? 'asc' : 'desc') : '';
    render();
  };
  th.onclick = go;
  th.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
}

function render() {
  const f = $<HTMLInputElement>('deckFilter').value.trim().toLowerCase();
  // (0.9.9.9.9.9 round 10: the reading in romaji too, as the dictionary takes it - nikumu finds 憎む)
  const shown = sortRows(rows).filter((r) => !f || r.kanji.includes(f) || readingHas(r.reading, f) || r.meaning.toLowerCase().includes(f) || meaningIn(r.meaning).toLowerCase().includes(f));
  $('deckCount').textContent = `${rows.length} ${rows.length === 1 ? 'spell' : 'spells'}`;
  $('deckRows').replaceChildren(...shown.slice(0, 400).map((r) => {
    const box = el('input', '', undefined, { type: 'checkbox', 'aria-label': `Select ${r.kanji}` }) as HTMLInputElement;
    box.checked = selected.has(r.vocabId);
    box.onchange = () => { box.checked ? selected.add(r.vocabId) : selected.delete(r.vocabId); tools(); };
    const k = el('td', 'k clickable', r.kanji, { lang: 'ja', title: 'Stroke order' });
    k.onclick = () => openStrokeDialog(r.kanji, r.reading, r.meaning);
    const del = el('button', 'pill danger small', '✕', { title: 'Remove from this deck', 'aria-label': `Remove ${r.kanji}` });
    del.onclick = () => void remove([r.vocabId]);
    const tr_ = el('tr');
    const td = (n: Node) => { const c = el('td'); c.append(n); return c; };
    tr_.append(td(box), td(starButton(r.vocabId)), k, el('td', 'rd', r.reading, { lang: 'ja' }), el('td', 'm', r.meaning), el('td', 'dlv', r.custom ? 'Custom' : LEVEL_LABEL[r.level]),
      el('td', 'dt', dateOf(r.addedAt)), el('td', `st st-${r.state}`, STATE_LABEL[r.state] ?? r.state), td(del));
    return tr_;
  }));
  if (!rows.length) $('deckRows').replaceChildren(el('tr', 'empty', undefined));
  if (!rows.length) $('deckRows').firstElementChild!.append(Object.assign(el('td', 'hint', open === 'custom' ? 'No custom spells yet - search the dictionary above or type your own word.' : 'No spells in this deck yet.'), { colSpan: 9 }));
  tools();
}
function tools() {
  $<HTMLButtonElement>('deckRemove').disabled = selected.size === 0;
  $('deckRemove').textContent = selected.size ? `Remove selected (${selected.size})` : 'Remove selected';
  $<HTMLInputElement>('deckAllBox').checked = rows.length > 0 && selected.size === rows.length;
}

async function remove(ids: string[]) {
  if (!ids.length) return;
  if (ids.length > 1 && !(await ui.confirmBox('Remove these words?', `Remove ${ids.length} spells from ${openSet ? openSet.name : tr(DECK_LABEL[open])}? Their study progress in this deck is lost.`, 'Remove', 'Cancel'))) return;
  try {
    if (openSet) await api.userDeckRemove(openSet.id, ids); else await api.deckRemove(open, ids);
    ids.forEach((i) => selected.delete(i));
    await reload();
    onChanged();
  } catch (e) { ui.toast((e as Error).message); }
}

$('deckFilter').addEventListener('input', render);
$('deckAllBox').addEventListener('change', () => {
  if ($<HTMLInputElement>('deckAllBox').checked) rows.forEach((r) => selected.add(r.vocabId)); else selected.clear();
  render();
});
$('deckRemove').onclick = () => void remove([...selected]);
$('deckClose').onclick = () => $<HTMLDialogElement>('deckDialog').close();
for (const b of document.querySelectorAll<HTMLElement>('.deck-open[data-deck]')) b.onclick = () => void openDeck(b.dataset.deck as DeckId);
document.getElementById('customAdd')?.addEventListener('click', () => void openDeck('custom', true));

// ── adding custom spells: search the dictionary, or type your own ────────────
let searchSeq = 0;
let searchTimer = 0;
$('customSearch').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = window.setTimeout(async () => {
    const q = $<HTMLInputElement>('customSearch').value.trim();
    const seq = ++searchSeq;
    if (!q) { $('customHits').replaceChildren(); return; }
    try {
      const { words } = await api.searchWords(q);
      if (seq !== searchSeq) return;
      const have = new Set(rows.flatMap((r) => (r.custom ? [r.vocabId, r.kanji] : [r.vocabId]))); // (round 12: a kana is a card of your own, known by how it's written)
      $('customHits').replaceChildren(...(words.length ? words.map((w) => hit(w, have.has(w.id) || (/^(kana|kata):/.test(w.id) && have.has(w.kanji)))) : [el('p', 'hint', 'Not in the dictionary - add it as your own word below.')]));
      if (!words.length) { $<HTMLInputElement>('cwKanji').value = /[一-鿿ぁ-ゟァ-ヿ]/.test(q) ? q : ''; }
    } catch (e) { ui.toast((e as Error).message); }
  }, 220);
});
/** one word into a deck of yours; a word it can't take is an error with the reason (round 12: the windows said "added" anyway) */
async function intoSet(set: string, w: { kanji: string; reading: string; meaning: string }) {
  const r = await api.userDeckAddRows(set, [{ kanji: w.kanji, reading: w.reading, meaning: w.meaning }]);
  if (!r.added && r.skipped.length) throw new Error(tr(r.skipped[0].why));
  return r;
}
function hit(w: WordHit, have: boolean) {
  const b = el('button', 'hit' + (have ? ' have' : ''), undefined, { type: 'button' }) as HTMLButtonElement;
  b.append(el('b', '', w.kanji, { lang: 'ja' }), el('span', 'rd', w.reading, { lang: 'ja' }), el('span', 'm', w.meaning), el('span', 'lv', LEVEL_LABEL[w.level]), el('span', 'add', have ? '✓ added' : '+ Add'));
  b.disabled = have;
  b.onclick = async () => {
    try {
      const where = openSet ? openSet.name : tr('Custom spells');
      const added = openSet ? (await intoSet(openSet.id, w)).added > 0 : (await api.addCustom({ vocabId: w.id })).added;
      b.classList.add('have'); b.disabled = true; b.querySelector('.add')!.textContent = '✓ added';
      $('customMsg').textContent = added ? `${w.kanji} → ${where}` : `${w.kanji}: ${tr('already in')} ${where}`;
      await reload(); onChanged(); if (openSet) setChanged();
    } catch (e) { $('customMsg').textContent = (e as Error).message; }
  };
  return b;
}
$('customForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const kanji = $<HTMLInputElement>('cwKanji').value, reading = $<HTMLInputElement>('cwReading').value, meaning = $<HTMLInputElement>('cwMeaning').value;
  try {
    if (openSet) {
      const r = await intoSet(openSet.id, { kanji, reading, meaning });
      $('customMsg').textContent = r.added ? `${kanji} → ${openSet.name}` : `${kanji}: ${tr('already in')} ${openSet.name}`;
    } else {
      const r = await api.addCustom({ kanji, reading, meaning });
      $('customMsg').textContent = r.added ? `${r.word.kanji} (${r.word.reading}) added to Custom spells.` : `${r.word.kanji} is already in Custom spells.`;
    }
    for (const id of ['cwKanji', 'cwReading', 'cwMeaning']) $<HTMLInputElement>(id).value = '';
    await reload(); onChanged();
  } catch (err) { $('customMsg').textContent = (err as Error).message; }
});

// ── results: where do the words you missed go? ──────────────────────────────
/**
 * The server already put the missed words in Struggling spells (pre-ticked). Untick a word to take it
 * out again, or pick another deck to move them there. Words that were in the deck before stay put.
 */
/**
 * Makes red word cards tickable: a small tick in the corner, pre-ticked (= in the deck); tapping a card unticks it
 * (it turns see-through) and `onToggle` takes it out of the deck again. Used after a battle and the daily challenge.
 */
export function tickCards(cards: Array<{ card: HTMLElement; id: string }>, onToggle: (id: string, on: boolean) => void): (id: string, on: boolean) => void {
  const setters = new Map<string, (on: boolean) => void>();
  for (const { card, id } of cards) {
    card.classList.add('tickable', 'on');
    card.setAttribute('role', 'checkbox');
    card.setAttribute('aria-checked', 'true');
    card.title = tr('Ticked: goes to your deck. Tap to keep it out.');
    const tick = el('span', 'mc-tick', '', { 'aria-hidden': 'true' }); // (round 11: the box every choice has - its tick drawn by style.css)
    card.prepend(tick);
    const show = (on: boolean) => {
      card.classList.toggle('on', on);
      card.setAttribute('aria-checked', String(on));
    };
    setters.set(id, show);
    const flip = () => {
      const on = !card.classList.contains('on');
      show(on);
      onToggle(id, on);
    };
    card.onclick = flip;
    card.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
  }
  /** set a card's tick without saving (e.g. as it already is in the deck) */
  return (id, on) => setters.get(id)?.(on);
}

/**
 * 0.9.9.9.9.8 (round 6, the owner: "when you press add to a word, it still shows custom words, even tho we dont have them
 * anymore, instead of custom words there should be a name of the users own custom decks"): the decks a word can go to —
 * the game's own, then yours by name (Custom spells has been out of sight since 0.9.9.9.9.6: words put there were lost to
 * you). A deck of yours is 'set:<id>'.
 */
export function deckChoices(sel: HTMLSelectElement, builtins: DeckId[]) {
  for (const d of builtins) sel.append(Object.assign(el('option', '', tr(DECK_LABEL[d])), { value: d }));
  void api.userDecks().then((r) => { for (const d of r.decks) { sel.append(Object.assign(el('option', '', d.name), { value: `set:${d.id}` })); } }).catch(() => { /* offline: the game's decks */ });
}
const isSet = (v: string) => v.startsWith('set:');
/** your deck's own word ids for these written words (to take back out what was put in) */
async function setIds(set: string, kanji: string[]) {
  const want = new Set(kanji);
  return (await api.userDeckWords(set.slice(4))).words.filter((w) => want.has(w.kanji)).map((w) => w.vocabId);
}

/** After a battle: the red "struggled" cards get their ticks; a line above picks the deck they go to. */
export function showMissedSave(missed: MissedWord[]) {
  const box = $('missedSave');
  if (!missed.length) { box.hidden = true; return; }
  let deck = 'struggling'; // (a game deck, or 'set:<id>': one of yours)
  const ticked = new Set(missed.map((m) => m.id));
  const byId = new Map(missed.map((m) => [m.id, m]));
  const sel = el('select', 'ms-deck', undefined, { 'aria-label': 'Save to' }) as HTMLSelectElement;
  deckChoices(sel, ['struggling', 'all']);
  const deckName = () => sel.selectedOptions[0]?.textContent ?? tr(DECK_LABEL.struggling);
  /** into a deck: the ids that went in */
  const put = async (to: string, ids: string[]): Promise<string[]> => {
    if (!isSet(to)) return (await api.deckAdd(to as DeckId, ids)).added;
    const rows = ids.map((id) => byId.get(id)).filter((m): m is MissedWord => !!m).map((m) => ({ kanji: m.kanji, reading: m.reading, meaning: m.meaning }));
    const r = await api.userDeckAddRows(to.slice(4), rows);
    const skipped = new Set(r.skipped.map((x) => x.word));
    return ids.filter((id) => !skipped.has(byId.get(id)?.kanji ?? ''));
  };
  const take = async (from: string, ids: string[]) => {
    if (!isSet(from)) { await api.deckRemove(from as DeckId, ids); return; }
    const own = await setIds(from, ids.map((id) => byId.get(id)?.kanji ?? ''));
    if (own.length) await api.userDeckRemove(from.slice(4), own);
  };
  let ours = new Set(missed.filter((m) => m.added).map((m) => m.id)); // put in `deck` by this game (safe to take out again)
  const status = el('span', 'ms-status hint');
  const say = () => { status.textContent = `${ticked.size} / ${missed.length} → ${deckName()}`; };
  const sync = async (id: string, on: boolean) => {
    on ? ticked.add(id) : ticked.delete(id);
    say();
    try {
      if (on) (await put(deck, [id])).forEach((x) => ours.add(x));
      // untick: out of the deck again — always for Struggling (that is the point of unticking), and for the
      // other decks only if this game put it there (never delete a word you had studied before)
      else if (ours.has(id) || deck === 'struggling') { await take(deck, [id]); ours.delete(id); }
    } catch (e) { status.textContent = (e as Error).message; }
  };
  // the cards the results screen drew (ui.ts); a missed word without one gets a card of its own
  const grid = $('struggled');
  const cards = missed.map((m) => {
    let card = grid.querySelector<HTMLElement>(`.miss-card[data-kanji="${CSS.escape(m.kanji)}"]`);
    if (!card) {
      card = el('div', 'card miss-card', undefined, { tabindex: '0', 'data-kanji': m.kanji });
      card.append(el('div', 'k', m.kanji, { lang: 'ja' }), el('div', 'r', m.reading, { lang: 'ja' }), el('div', 'm', m.meaning));
      grid.append(card);
      $('struggledBox').hidden = false;
    }
    return { card, id: m.id };
  });
  tickCards(cards, (id, on) => void sync(id, on));
  sel.value = deck;
  sel.onchange = async () => {
    const to = sel.value;
    sel.disabled = true;
    try {
      if (ours.size) await take(deck, [...ours]);
      deck = to;
      ours = new Set(await put(deck, [...ticked]));
      say();
    } catch (e) { status.textContent = (e as Error).message; }
    sel.disabled = false;
  };
  const story = el('button', 'pill', 'Read them in a story');
  story.onclick = () => { storyFrom = 'missed'; openPassage(missed.map((m) => ({ kanji: m.kanji, reading: m.reading, meaning: m.meaning, id: m.id }))); };
  box.replaceChildren(el('span', 'hint', 'Ticked words go to'), sel, status, story);
  say();
  box.hidden = false;
}

// ── JLPT-style quiz · onomatopoeia quiz (0.9.9.4.4: the same screen, other questions) ──────────────────
const ASK: Record<QuizQuestion['kind'], [string, string]> = {
  reading: ['＿＿のことばの読み方として最もよいものを選びなさい。', 'Choose the best reading for the word.'],
  meaning: ['このことばの意味として最もよいものを選びなさい。', 'Choose the best meaning for the word.'],
  kanji: ['＿＿のことばを漢字で書くとき、最もよいものを選びなさい。', 'Choose the right kanji for the word.'],
  onomean: ['このオノマトペの意味として最もよいものを選びなさい。', 'Choose the best meaning for the onomatopoeia.'],
  onoword: ['この意味のオノマトペとして最もよいものを選びなさい。', 'Which onomatopoeia has this meaning?'],
  onoctx: ['＿＿＿に入れるのに最もよいものを選びなさい。', 'Choose the word that fits the sentence.'],
  // 0.9.9.9.9.9 (round 4): the test's 用法 question — which sentence uses the word right
  usage: ['次のことばの使い方として最もよいものを選びなさい。', 'Choose the sentence that uses the word correctly.'],
};
let quiz: QuizQuestion[] = [];
let qi = 0;
let score = 0;
let answered = false;
const wrong: QuizQuestion[] = [];
let mode: 'jlpt' | 'ono' = 'jlpt';
/** which quiz is on the quiz screen (main.ts tells friends "Taking an onomatopoeia quiz") */
export const quizMode = () => mode;

/** 10 onomatopoeia questions: the ones you studied first, then any (built here — they need no server) */
async function onoQuestions(n: number): Promise<QuizQuestion[]> {
  const [{ VOCAB, VOCAB_BY_ID, loadVocab }, examples] = await Promise.all([import('./offline/vocab'), loadExamples()]);
  await loadVocab();
  let studied: string[] = [];
  try { studied = (await api.deckWords('ono')).words.filter((w) => w.state !== 'new').map((w) => w.vocabId); } catch { /* offline, or no deck yet */ }
  const mix = <T>(a: T[]) => a.sort(() => Math.random() - 0.5);
  const mine = mix(studied.map((id) => VOCAB_BY_ID.get(id)).filter((v): v is NonNullable<typeof v> => !!v && v.level === 'ONO'));
  const rest = mix(VOCAB.filter((v) => v.level === 'ONO' && !studied.includes(v.id)));
  const words = [...mine, ...rest].slice(0, n);
  const ja = new Map([...examples].map(([id, ex]) => [id, ex[0]]));
  return buildOnoQuiz(mix(words), VOCAB, Math.random, ja);
}

// 0.9.9.9.5: the JLPT quiz has the reading passage's settings — which deck its words come from, and which levels
const QUIZ_DECK_KEY = 'kw:quiz-deck', QUIZ_LEVELS_KEY = 'kw:quiz-levels';
const QUIZ_DECKS: DeckId[] = ['all', 'struggling', 'custom'];
function quizDeck(): DeckId {
  try { const v = localStorage.getItem(QUIZ_DECK_KEY); if (v && QUIZ_DECKS.includes(v as DeckId)) return v as DeckId; } catch { /* none saved */ }
  return 'all';
}
/** 0.9.9.9.5.1: "Kana" (hiragana and katakana) besides the JLPT levels — a かな beginner starts on it */
const QUIZ_LEVEL_CHOICES: Level[] = ['KANA', ...WORD_LEVELS];
function quizLevels(): Level[] {
  try { const v = JSON.parse(localStorage.getItem(QUIZ_LEVELS_KEY) ?? 'null'); if (Array.isArray(v)) { const l = QUIZ_LEVEL_CHOICES.filter((x) => v.includes(x)); if (l.length) return l; } } catch { /* none saved */ }
  return ui.kanaBeginner() ? ['KANA'] : [...WORD_LEVELS];
}
let loadingQuiz = 0;
/** a setting changed: before the first answer the quiz starts over with it; later it's for the next quiz */
function quizSettingChanged() {
  drawQuizLevels();
  const fresh = mode === 'jlpt' && !$('quiz').hidden && (!$('quizDone').hidden || (qi === 0 && !answered));
  if (fresh) void startQuiz('jlpt');
  else $('quizSetTip').textContent = tr('Changes apply to the next quiz');
}
function drawQuizLevels() {
  const box = $('quizLevels');
  const on = quizLevels();
  // (0.9.9.9.9.9 round 12: the same picker as everywhere; its KANA is both alphabets)
  const name = (l: Level) => (l === 'KANA' ? 'BOTH' : l);
  levelBar(box, QUIZ_LEVEL_CHOICES.map((l) => ({ v: name(l), on: on.includes(l) })), { title: 'Your words from', change: (ls) => {
    try { localStorage.setItem(QUIZ_LEVELS_KEY, JSON.stringify(QUIZ_LEVEL_CHOICES.filter((l) => ls.includes(name(l))))); } catch { /* private mode: this visit only */ }
    quizSettingChanged();
  } });
}
{
  const sel = $<HTMLSelectElement>('quizDeck');
  for (const d of QUIZ_DECKS) sel.append(Object.assign(el('option', '', DECK_LABEL[d]), { value: d }));
  sel.value = quizDeck();
  sel.onchange = () => { try { localStorage.setItem(QUIZ_DECK_KEY, sel.value); } catch { /* private mode */ } quizSettingChanged(); };
  $('quizList').onclick = () => void openDeck(quizDeck());
  drawQuizLevels();
}

export async function startQuiz(which: 'jlpt' | 'ono' = 'jlpt') {
  mode = which;
  ui.show('quiz');
  const jlpt = which === 'jlpt';
  $('quizSettings').hidden = !jlpt;
  for (const x of document.querySelectorAll<HTMLElement>('#quiz .q-from')) x.hidden = !jlpt;
  $('quizSetTip').textContent = tr('Your own words always count');
  $<HTMLSelectElement>('quizDeck').value = quizDeck();
  drawQuizLevels();
  $('quizDone').hidden = true;
  $('quizCard').hidden = false;
  $('quizCard').classList.add('loading');
  $('quizPrompt').textContent = '…';
  $('quizChoices').replaceChildren();
  $('quizProgress').textContent = ''; $('quizScore').textContent = '';
  const ticket = ++loadingQuiz; // (settings changed while loading: only the latest quiz is shown)
  let got: QuizQuestion[];
  try { got = jlpt ? (await api.quiz(10, quizDeck(), quizLevels())).questions : await onoQuestions(10); } catch (e) { ui.toast((e as Error).message); got = []; }
  if (ticket !== loadingQuiz) return;
  $('quizCard').classList.remove('loading');
  quiz = got;
  qi = 0; score = 0; wrong.length = 0; answered = false;
  if (quiz.length < 1) {
    $('quizCard').hidden = true; $('quizDone').hidden = false;
    $('quizResult').textContent = jlpt
      ? tr(`No studied words in “${DECK_LABEL[quizDeck()]}” at the levels you ticked - tick more levels, pick another deck, or study some spells first.`)
      : tr('Study some spells first - the quiz uses the words you have studied.');
    $('quizMissed').replaceChildren();
    return;
  }
  quizStartedAt = Date.now(); // (0.9.9.9.5.3: the Quizzes page keeps your times)
  question();
}
let quizStartedAt = 0, passageShownAt = 0;

/** a choice (or the prompt) as the player reads it */
function shown(q: QuizQuestion, text: string, isPrompt = false): Node[] {
  if (isPrompt ? q.kind === 'onoword' : q.kind === 'meaning' || q.kind === 'onomean') return [document.createTextNode(meaningIn(text))];
  if (isPrompt && q.kind === 'onoctx') return furigana(text).map((x) => (typeof x === 'string' ? document.createTextNode(x) : x));
  // 0.9.9.9.9.9 (round 4): a usage choice is a sentence, with furigana, the word in it marked
  if (!isPrompt && q.kind === 'usage') return text.split(/(【[^】]+】)/).filter(Boolean).flatMap((part) => {
    if (!part.startsWith('【')) return furigana(part).map((x) => (typeof x === 'string' ? document.createTextNode(x) : x));
    const m = el('u', 'qu-w'); m.append(...furigana(part.slice(1, -1))); return [m];
  });
  return [document.createTextNode(text)];
}
const isJa = (q: QuizQuestion, prompt: boolean) => (prompt ? q.kind !== 'onoword' : !['meaning', 'onomean'].includes(q.kind));

function question() {
  const q = quiz[qi];
  answered = false;
  $('quizProgress').textContent = `Question ${qi + 1} of ${quiz.length}`;
  $('quizScore').textContent = `${score} correct`;
  const [ja, en] = ASK[q.kind];
  $('quizAsk').replaceChildren(el('span', 'ja', ja, { lang: 'ja' }), el('small', '', en));
  const prompt = $('quizPrompt');
  prompt.replaceChildren(...shown(q, q.prompt, true));
  prompt.lang = isJa(q, true) ? 'ja' : 'en';
  prompt.toggleAttribute('data-no-i18n', !isJa(q, true));
  prompt.classList.toggle('underline', q.kind === 'reading' || q.kind === 'kanji');
  prompt.classList.toggle('long', q.kind === 'onoctx' || q.kind === 'onoword');
  $('quizSub').textContent = q.kind === 'usage' ? q.word?.reading ?? '' : q.sub ? meaningIn(q.sub) : ''; // (a usage question: the word's reading)
  $('quizChoices').classList.toggle('sentences', q.kind === 'usage');
  $('quizFeedback').textContent = '';
  $('quizFeedback').className = 'quiz-feedback';
  $('quizWord').hidden = true;
  $('quizNext').hidden = true;
  $('quizChoices').replaceChildren(...q.choices.map((c, i) => {
    const b = el('button', 'quiz-choice', undefined, { type: 'button' }) as HTMLButtonElement;
    const t = el('span', 't', undefined, isJa(q, false) ? { lang: 'ja' } : { 'data-no-i18n': '' });
    t.append(...shown(q, c));
    b.append(el('span', 'n', String(i + 1)), t);
    b.onclick = () => choose(i);
    return b;
  }));
}

function choose(i: number) {
  if (answered) return;
  answered = true;
  const q = quiz[qi];
  const ok = i === q.answer;
  if (ok) score++; else wrong.push(q);
  const btns = [...document.querySelectorAll<HTMLButtonElement>('#quizChoices .quiz-choice')];
  btns.forEach((b, j) => { b.disabled = true; b.classList.toggle('right', j === q.answer); b.classList.toggle('wrong', j === i && !ok); });
  const right = q.choices[q.answer];
  $('quizFeedback').textContent = ok ? '✓ Correct!' : `✗ The answer is ${q.kind === 'usage' ? q.answer + 1 : q.kind === 'meaning' || q.kind === 'onomean' ? meaningIn(right) : right}`;
  $('quizFeedback').className = `quiz-feedback ${ok ? 'ok' : 'no'}`;
  // 0.9.9.4: the whole word after every answer — a right guess still shows what it means
  if (q.word) $('quizWord').replaceChildren(el('b', '', q.word.kanji, { lang: 'ja' }), el('span', 'rd', q.word.reading, { lang: 'ja' }), el('span', 'm', meaningIn(q.word.meaning)));
  // (0.9.9.9.9.9 round 4: and a usage question's right sentence in English or Russian)
  if (q.word && q.ex) $('quizWord').append(el('span', 'ex', lang() === 'ru' && q.ex.ru ? q.ex.ru : q.ex.en, { 'data-no-i18n': '' }));
  $('quizWord').hidden = !q.word;
  $('quizScore').textContent = `${score} correct`;
  $('quizNext').hidden = false;
  $('quizNext').focus();
}

function nextQuestion() {
  if (!answered) return;
  qi++;
  if (qi < quiz.length) return question();
  $('quizCard').hidden = true;
  $('quizDone').hidden = false;
  $('quizResult').textContent = `${score} / ${quiz.length} correct${score === quiz.length ? ' - perfect!' : ''}`;
  recordQuiz(mode === 'ono' ? 'ono' : 'jlpt', score, quiz.length, Date.now() - quizStartedAt); // (the Quizzes screen's best / last / times)
  // (0.9.9.9.9.6 round 5: the onomatopoeia quiz counts for the daily task too — "7/10 in any quiz")
  {
    void api.task('quiz', score, quiz.length).then((p) => onTaskDone.cb(p)).catch(() => { /* offline */ }); // a daily streak task (7/10 or better)
    if (!taskPassed('quiz', score, quiz.length)) ui.toast('For the daily task, get 7 out of 10 or better - try another quiz!', 5000);
  }
  const box = $('quizMissed');
  // (missed kana go back to the Kana section, not into a deck)
  const words = wrong.filter((q) => !/^(kana|kata):/.test(q.vocabId));
  if (!words.length) { box.replaceChildren(); return; }
  const sel = el('select', 'ms-deck') as HTMLSelectElement;
  deckChoices(sel, mode === 'ono' ? ['ono', 'struggling'] : ['struggling', 'all']); // (round 6: and your decks)
  const save = el('button', 'pill', 'Add the ones I missed') as HTMLButtonElement;
  const msg = el('span', 'hint');
  save.onclick = async () => {
    const to = sel.value, name = sel.selectedOptions[0]?.textContent ?? '';
    try {
      const n = isSet(to)
        ? (await api.userDeckAddRows(to.slice(4), words.filter((q) => q.word).map((q) => ({ kanji: q.word!.kanji, reading: q.word!.reading.split(' · ')[0], meaning: q.word!.meaning })))).added
        : (await api.deckAdd(to as DeckId, words.map((q) => q.vocabId))).added.length;
      msg.textContent = `${n} ${tr('added to')} ${name}.`; save.disabled = true; onChanged();
    }
    catch (e) { msg.textContent = (e as Error).message; }
  };
  const head = el('div', 'ms-head');
  head.append(el('span', '', `You missed ${words.length}:`), sel, save, msg);
  const list = el('div', 'ms-words');
  list.append(...words.map((q) => el('span', 'ms-word on', q.word?.kanji ?? (q.kind === 'kanji' ? q.choices[q.answer] : q.prompt), { lang: 'ja' })));
  box.replaceChildren(head, list);
}

$('quizNext').onclick = nextQuestion;
$('quizAgain').onclick = () => void startQuiz(mode);
$('quizBack').onclick = () => backToStudy();
$('quizDoneBack').onclick = () => backToStudy();
$('quizBtn').onclick = () => void startQuiz('jlpt');
$('onoQuizBtn').onclick = () => void startQuiz('ono');
addEventListener('keydown', (e) => {
  if ($('quiz').hidden || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  const n = ['1', '2', '3', '4'].indexOf(e.key);
  if (n >= 0 && !answered) { e.preventDefault(); choose(n); }
  else if ((e.key === 'Enter' || e.key === ' ') && answered) { e.preventDefault(); nextQuestion(); }
});

// ── reading passage ─────────────────────────────────────────────────────────
// 0.9.9.4.4: a screen of its own (it was a window), and the words are learned in context: every blank sits in
// the word's own example sentence (data/examples), e.g. 寺で＿＿ → 祈る "pray at the temple". No furigana over the
// blank — the sentence around it is the clue. Tap any word for its meaning (a ✕ closes the box), and any kanji
// in that box for its parts.

type PWord = { kanji: string; reading: string; meaning: string; id?: string; level?: Level; custom?: boolean };
let passageWords: PWord[] = [];

/** the blanks: which word sits in each (null = empty), which blank is selected, and whether it has been checked */
let blanks: Array<{ answer: PWord; form: string; put: PWord | null; el: HTMLButtonElement }> = [];
let picked = 0;
let checked = false;
/** the sentences of this passage: the words its blanks hold (in order) and [ja, en, ru] — 0.9.9.4.4.5: a story
 * sentence may hold two words or none; an example sentence holds its one word */
let lines: Array<{ ws: PWord[]; ex: [string, string, string] }> = [];
/** the story's title when the passage is one story (null: separate example sentences) */
type StoryTitle = { ja: string; en: string; ru: string };
let storyTitle: StoryTitle | null = null;
let passageBuild = 0;

/** [漢字|かな] → ruby; when `tap`, each word is a button that shows its meaning */
function rubyBits(text: string, tap: boolean): Node[] {
  const out: Node[] = [];
  const bits = text.split(/(\[[^\]|]+\|[^\]]+\])/);
  bits.forEach((bit, k) => {
    const m = /^\[([^\]|]+)\|([^\]]+)\]$/.exec(bit);
    if (!m) { if (bit) out.push(document.createTextNode(bit)); return; }
    const r = el('ruby'); r.append(m[1], el('rt', '', m[2]));
    if (!tap) { out.push(r); return; }
    const b = el('button', 'p-tok', undefined, { type: 'button' });
    b.append(r);
    const after = bits[k + 1] ?? '';
    b.onclick = () => void glossWord(m[1], m[2], after, b);
    out.push(b);
  });
  return out;
}

function jaLine(n: number) {
  const { ws, ex } = lines[n];
  let k = 0;
  // a story (0.9.9.4.4.1) runs on as one text; example sentences are numbered, one per line
  const p = el(storyTitle ? 'span' : 'p', storyTitle ? 'p-sent' : 'p-line');
  if (!storyTitle) p.append(el('span', 'p-n', String(n + 1)));
  for (const part of ex[0].split(/(【[^】]+】)/)) {
    if (!part) continue;
    if (part.startsWith('【')) {
      const i = blanks.length;
      const b = el('button', 'p-blank', undefined, { type: 'button', 'data-i': String(i), title: 'Tap, then pick a word below' }) as HTMLButtonElement;
      b.onclick = () => tapBlank(i);
      blanks.push({ answer: ws[Math.min(k++, ws.length - 1)], form: part.slice(1, -1), put: null, el: b });
      p.append(b);
    } else p.append(...rubyBits(part, true));
  }
  return p;
}

// the word box on the study cards' example sentences uses the same look-up and "+ Add to…" (0.9.9.5)
wordHooks.lookup = (b, r, a) => lookup(b, r, a);
wordHooks.addTo = (w, id, entry) => addButton(w, id, entry); // (0.9.9.9.9.9 round 9: a + that opens the decks)

/** a word of a sentence: looked up in the dictionary by its written form and reading (verbs: 回って → 回る / 回す) */
async function lookup(base: string, reading: string, after: string): Promise<PWord | null> {
  // 0.9.9.9.9.7 (shared/wordlookup.ts): the words the game's own lines use that the dictionary lacks, a number with its
  // counter, then the game's words in their dictionary form (勝った → 勝つ), then the full dictionary
  const ru = lang() === 'ru';
  const extra = EXTRA_WORDS[`${base}|${reading}`];
  if (extra) return { kanji: extra.kanji, reading: extra.reading, meaning: ru ? extra.ru : extra.en };
  const num = numberWord(base);
  if (num) return { kanji: base, reading, meaning: ru ? num.ru : num.en };
  const { VOCAB, loadVocab } = await import('./offline/vocab');
  try { await loadVocab(); } catch { return null; }
  // (ご飯, お客様: the prefix is outside the furigana)
  const pre = PREFIXED[`${base}|${reading}`];
  const w = pre ? VOCAB.find((x) => x.kanji === pre) : null;
  if (w) return { kanji: w.kanji, reading: w.reading, meaning: w.meaning, id: w.id };
  const v = findInVocab(VOCAB, base, reading, after);
  if (v) return { kanji: v.kanji, reading: v.reading, meaning: v.meaning, id: v.id };
  return (await fromDictionary(pre ?? base, reading, after)) ?? (await asCompound(base, reading, VOCAB));
}
/**
 * 0.9.9.9: not one of the game's words — the full dictionary (JMdict, the one on the dictionary page) instead; most
 * words of a story aren't in the game's list, and tapping them only said "tap the kanji".
 */
async function fromDictionary(base: string, reading: string, after: string): Promise<PWord | null> {
  try {
    const { dictionary, ruOf } = await import('./dictui');
    const d = await dictionary();
    let hit = null;
    for (const q of dictionaryQueries(base, after)) { hit = pickDictWord(d.search(q, 12), q, base, reading); if (hit) break; }
    if (!hit) return null;
    const meaning = (ruOf(hit) ?? hit.senses.map((x) => x[1])).slice(0, 3).join('; ');
    return { kanji: hit.kanji[0] ?? base, reading: hit.kana[0] ?? reading, meaning };
  } catch { return null; }
}
/** 0.9.9.9.9.7: a compound the dictionary doesn't list as one word (参加費 = 参加 + 費): its two halves' meanings */
async function asCompound(base: string, reading: string, vocab: ReadonlyArray<{ kanji: string; meaning: string }>): Promise<PWord | null> {
  try {
    const { dictionary, ruOf } = await import('./dictui');
    const d = await dictionary();
    const ru = lang() === 'ru';
    const split = splitCompound(base, (part) => {
      const v = vocab.find((x) => x.kanji === part);
      if (v && !ru) return v.meaning.split(/[;,]/)[0];
      const hit = d.search(part, 8).find((w) => w.kanji.includes(part));
      return hit ? ((ru ? ruOf(hit)?.[0] : null) ?? hit.senses[0]?.[1] ?? '').split(/[;,]/)[0] || null : v ? v.meaning.split(/[;,]/)[0] : null;
    });
    if (!split) return null;
    return { kanji: base, reading, meaning: split.parts.map((p, i) => `${p} (${split.meanings[i]})`).join(' + ') };
  } catch { return null; }
}
function showGloss(at: HTMLElement | null, ...kids: Node[]) {
  document.querySelectorAll('.passage-text .on').forEach((x) => x.classList.remove('on'));
  at?.classList.add('on');
  const g = $('passageGloss');
  const x = el('button', 'kp-x', '✕', { type: 'button', 'aria-label': 'Close', title: 'Close' });
  x.onclick = hideGloss;
  const body = el('div', 'pg-body');
  body.append(...kids);
  for (const b of body.querySelectorAll('b')) kanjiTappable(b);
  g.replaceChildren(x, body);
  g.hidden = false;
}
function hideGloss() {
  $('passageGloss').hidden = true;
  document.querySelectorAll('.passage-text .on').forEach((x) => x.classList.remove('on'));
}
async function glossWord(base: string, reading: string, after: string, at: HTMLElement) {
  const w = await lookup(base, reading, after);
  if (!w) { showGloss(at, el('b', '', base, { lang: 'ja' }), el('span', 'rd', reading, { lang: 'ja' }), el('span', 'm hint', 'Tap the kanji for its meaning')); return; }
  const dict = w.kanji !== base ? el('span', 'rd', `→ ${w.kanji}`, { lang: 'ja' }) : el('span');
  showGloss(at, el('b', '', base, { lang: 'ja' }), el('span', 'rd', reading, { lang: 'ja' }), dict, el('span', 'm', meaningIn(w.meaning)), addToDeck(w.kanji, w.id));
}
/**
 * "+ Add to…": put a word of the passage into any of your decks (0.9.9.3.2). A word without a known id is looked up
 * in the dictionary by its written form first.
 */
function addToDeck(word: string, id?: string) {
  const sel = el('select', 'p-add', undefined, { 'aria-label': 'Add to a deck' }) as HTMLSelectElement;
  sel.append(Object.assign(el('option', '', '+ Add to…'), { value: '' }));
  deckChoices(sel, ['struggling', 'all']); // (round 6: and your decks, by name)
  sel.onchange = async () => {
    const deck = sel.value as DeckId;
    if (!deck) return;
    sel.disabled = true;
    try { const r = await addWordTo(deck, sel.selectedOptions[0]?.textContent ?? '', word, id); if (r.undo) ui.toastUndo(r.text, undoAdd(r.undo, r.word)); else ui.toast(r.text); } catch (e) { ui.toast((e as Error).message); }
    sel.value = ''; sel.disabled = false;
  };
  return sel;
}
/**
 * 0.9.9.9.9.9 (round 12): the word of the dictionary an add puts in a deck - the one with this id, or the one written so; for a
 * kanji alone (椅) that is a word with it (椅子). The + menu looks it up before it opens its list, so the decks that word is in
 * are the ones ticked: it asked about 椅, which is in no deck ("i added a word to my all spells already but when i press + …")
 */
async function wordFor(word: string, id?: string): Promise<Entry | null> {
  const hits = (await api.searchWords(word)).words;
  return (id ? hits.find((w) => w.id === id) : undefined) ?? hits.find((w) => w.kanji === word) ?? (id ? { id, kanji: word, reading: '', meaning: '' } : hits[0]) ?? null;
}
type Entry = { id?: string; kanji: string; reading: string; meaning: string };
type Added = { text: string; word: string; /** takes it out again (only when it went in) */ undo?: () => Promise<unknown> };
/** a word into a deck (a game deck, or 'set:<id>' - one of yours, called `name`): what to say, and how to take it back */
async function addWordTo(deck: string, name: string, word: string, id?: string, found?: Entry | null): Promise<Added> {
  const hit = found ?? (id && !isSet(deck) ? { id, kanji: word, reading: '', meaning: '' } : await wordFor(word, id));
  if (!hit) throw new Error(tr('That word is not in the dictionary'));
  if (isSet(deck)) {
    if (!hit.reading) throw new Error(tr('That word is not in the dictionary'));
    const set = deck.slice(4);
    const r = await intoSet(set, hit);
    const ids = r.ids ?? [];
    // (0.9.9.9.9.8 round 19: the word that went in — a kanji's card puts in its word)
    return { text: r.added ? `${hit.kanji} → ${name}` : `${hit.kanji}: ${tr('already in')} ${name}`, word: hit.kanji, undo: ids.length ? () => api.userDeckRemove(set, ids) : undefined };
  }
  // (a word of the big dictionary that isn't one of the game's: made a word of yours first)
  let vid = hit.id, own = false;
  if (!vid && hit.reading) { const c = await api.addCustom({ kanji: hit.kanji, reading: hit.reading, meaning: hit.meaning }); vid = c.word.id; own = c.added; }
  if (!vid) throw new Error(tr('That word is not in the dictionary'));
  if (/^(kana|kata):/.test(vid)) throw new Error(tr('Kana go in a deck of your own - the Kana section teaches them')); // (round 12: it said "already in")
  const r = await api.deckAdd(deck as DeckId, [vid]);
  const label = tr(DECK_LABEL[deck as DeckId]);
  return { text: r.added.length ? `${hit.kanji} → ${label}` : `${hit.kanji}: ${tr('already in')} ${label}`, word: hit.kanji, undo: r.added.length ? async () => { await api.deckRemove(deck as DeckId, r.added); if (own) await api.deckRemove('custom', r.added); } : undefined };
}
/** Undo of an add: the word out of that deck again (and the open menu's tick gone) */
const undoAdd = (undo: () => Promise<unknown>, word: string) => async () => {
  try { await undo(); dispatchEvent(new Event('kw:deck-words')); ui.toast(tr('{word}: taken out again').replace('{word}', word), 2000); } catch (e) { ui.toast((e as Error).message); }
};

/**
 * 0.9.9.9.9.9 (round 9, the owner: "the kanji description window with add button is weird … put a + icon instead of add to"):
 * the word and kanji boxes' "+ Add to…" dropdown became a round + beside the ✕ - tap it for your decks, tap one and the word
 * is in (a tick in the list, and the + turns into a tick for a moment).
 * Round 12 (the owner: "the window with your decks appear somewhere far, and are not connected to the + icon"): the list hangs
 * from the + itself, with a tip pointing at it, and moves with it - it was placed in the screen's pixels on a page drawn at
 * 80%, so it landed a fifth of the way off
 */
const PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function addButton(word: string, id?: string, entry?: Omit<Entry, 'id'>): HTMLElement {
  const b = el('button', entry ? 'pill kp-add dw-add' : 'pill kp-add', undefined, { type: 'button', 'aria-label': tr('Add to a deck'), title: tr('Add to a deck'), 'aria-haspopup': 'menu', 'aria-expanded': 'false' }) as HTMLButtonElement;
  addFace(b, false);
  b.onclick = (e) => { e.stopPropagation(); const own = b.getAttribute('aria-expanded') === 'true'; closeAddMenu(); if (!own) openAddMenu(b, word, id, entry); };
  return b;
}
/** the + (in the dictionary with its words), or the tick of a word just added */
const addFace = (b: HTMLElement, done: boolean) => { b.innerHTML = done ? TICK : PLUS; b.classList.toggle('added', done); if (b.classList.contains('dw-add')) b.append(el('span', '', tr('Add to…'))); };
function closeAddMenu() {
  document.querySelector('.kp-addmenu')?.remove();
  document.querySelectorAll('.kp-add[aria-expanded="true"]').forEach((x) => x.setAttribute('aria-expanded', 'false'));
}
function openAddMenu(b: HTMLButtonElement, word: string, id?: string, entry?: Omit<Entry, 'id'>) {
  closeAddMenu();
  const menu = el('div', 'kp-addmenu', undefined, { role: 'menu', 'aria-label': tr('Add to a deck') });
  const head = el('div', 'kp-am-h', tr('Add to a deck')), list = el('div', 'kp-am-list');
  menu.append(el('i', 'kp-am-tip', undefined, { 'aria-hidden': 'true' }), head, list);
  const found: Promise<Entry | null> = entry ? Promise.resolve({ id, ...entry }) : wordFor(word, id).catch(() => null); // (offline: null - the add itself then says what is wrong)
  // 0.9.9.9.9.9 (round 11, the owner: "after pressing + icon again you can see that you can add it again, so if that word is
  // already in any deck, it should be pre ticked"): the decks it is in come ticked
  let have: Set<string> | null = null;
  const mark = (it: HTMLElement) => { const on = !!have?.has(it.dataset.deck ?? ''); it.classList.toggle('done', on); it.setAttribute('aria-checked', String(on)); };
  const item = (deck: string, name: string) => {
    const it = el('button', 'kp-am-it', undefined, { type: 'button', role: 'menuitemcheckbox', 'aria-checked': 'false' }) as HTMLButtonElement;
    it.dataset.deck = deck;
    it.append(el('span', 'kp-am-n', name), el('span', 'kp-am-ok', '', { 'aria-hidden': 'true' }));
    mark(it);
    it.onclick = async (e) => {
      e.stopPropagation();
      if (it.classList.contains('done')) { ui.toast(`${(await found)?.kanji ?? word}: ${tr('already in')} ${name}`); return; }
      it.disabled = true; it.classList.add('busy');
      try {
        const r = await addWordTo(deck, name, word, id, await found);
        (have ??= new Set()).add(deck); mark(it); dispatchEvent(new Event('kw:deck-words'));
        if (r.undo) ui.toastUndo(r.text, undoAdd(r.undo, r.word)); else ui.toast(r.text);
        addFace(b, true);
        setTimeout(() => addFace(b, false), 1800);
        setTimeout(closeAddMenu, 450);
      } catch (err) { ui.toast((err as Error).message); it.disabled = false; }
      it.classList.remove('busy');
    };
    return it;
  };
  for (const d of ['struggling', 'all'] as const) list.append(item(d, tr(DECK_LABEL[d])));
  void api.userDecks().then((r) => { if (menu.isConnected) for (const d of r.decks) list.append(item(`set:${d.id}`, d.name)); place(); }).catch(() => { /* offline: the game's decks */ });
  void found.then(async (w) => {
    if (w && w.kanji !== word) { head.append(el('b', '', w.kanji, { lang: 'ja' })); place(); } // (椅's + puts in 椅子: it says so)
    ticks();
  });
  // (asked again when a word is added or taken out meanwhile: Undo can come with the list open again)
  const ticks = async () => {
    const w = await found;
    const r = await api.decksWith(w?.kanji ?? word, w?.id).catch(() => null); // (offline: none ticked)
    if (!r || !menu.isConnected) return;
    have = new Set(r.decks);
    menu.querySelectorAll<HTMLButtonElement>('.kp-am-it').forEach((it) => { mark(it); it.disabled = false; });
  };
  addEventListener('kw:deck-words', ticks);
  document.body.append(menu);
  b.setAttribute('aria-expanded', 'true');
  // under the + and its tip on the +'s middle (above it when there's no room below)
  const place = () => {
    if (!b.isConnected || !b.offsetWidth) { closeAddMenu(); return; }
    const r = zrect(b), w = menu.offsetWidth, hh = menu.offsetHeight, mid = r.left + r.width / 2;
    const left = Math.max(8, Math.min(r.right + 10 - w, viewW() - 8 - w));
    const below = viewH() - r.bottom - 14 >= hh || r.top - 14 < hh;
    menu.classList.toggle('up', !below);
    menu.style.left = `${left}px`;
    menu.style.top = `${below ? r.bottom + 9 : r.top - 9 - hh}px`;
    menu.style.setProperty('--tip', `${Math.max(16, Math.min(w - 16, mid - left))}px`);
  };
  place();
  (menu.querySelector('.kp-am-it') as HTMLElement | null)?.focus({ preventScroll: true });
  const away = (e: Event) => { if (!menu.contains(e.target as Node) && e.target !== b && !b.contains(e.target as Node)) { closeAddMenu(); off(); } };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeAddMenu(); off(); b.focus(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const list = [...menu.querySelectorAll<HTMLElement>('.kp-am-it')], at = list.indexOf(document.activeElement as HTMLElement);
      list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
    }
  };
  const off = () => { document.removeEventListener('pointerdown', away, true); removeEventListener('keydown', key, true); removeEventListener('scroll', moved, true); removeEventListener('resize', place); removeEventListener('kw:deck-words', ticks); };
  // (the box scrolled, the window turned, the box closed: it stays at its +, or goes with it)
  const moved = (e: Event) => { if (!menu.contains(e.target as Node)) place(); };
  addEventListener('scroll', moved, true); addEventListener('resize', place);
  setTimeout(() => { document.addEventListener('pointerdown', away, true); addEventListener('keydown', key, true); });
  new MutationObserver((_, o) => { if (menu.isConnected && !b.isConnected) closeAddMenu(); if (!menu.isConnected) { off(); o.disconnect(); } }).observe(document.body, { childList: true });
}
function drawBlank(i: number) {
  const b = blanks[i];
  b.el.replaceChildren();
  b.el.classList.toggle('sel', !checked && i === picked);
  b.el.classList.toggle('filled', !!b.put);
  if (checked) {
    const ok = b.put?.kanji === b.answer.kanji;
    b.el.classList.add(ok ? 'right' : 'wrong');
    b.el.append(...rubyBits(b.form, false));
    if (!ok && b.put) b.el.append(el('s', 'p-was', b.put.kanji));
    b.el.onclick = () => showGloss(b.el, el('b', '', b.answer.kanji, { lang: 'ja' }), el('span', 'rd', b.answer.reading, { lang: 'ja' }), el('span', 'm', meaningIn(b.answer.meaning))); // (it's from your deck already: no "Add to")
    return;
  }
  // 0.9.9.4.4: no reading over the blank any more — the sentence is the clue
  b.el.append(el('span', 'p-num', String(i + 1)), el('span', 'p-slot', b.put ? b.put.kanji : '＿＿', { lang: 'ja' }));
}
function drawBank() {
  const used = new Set(blanks.filter((b) => b.put).map((b) => b.put!.kanji));
  for (const c of document.querySelectorAll<HTMLButtonElement>('#passageWords .p-chip')) c.disabled = checked || used.has(c.dataset.k!);
  const left = blanks.filter((b) => !b.put).length;
  const check = document.getElementById('passageCheck') as HTMLButtonElement | null;
  if (check) { check.disabled = checked || left === blanks.length; check.textContent = left ? `Check (${left} empty)` : 'Check'; }
}
function tapBlank(i: number) {
  if (checked) return;
  if (blanks[i].put && picked === i) blanks[i].put = null; // tap a filled, selected blank again: back to the bank
  picked = i;
  blanks.forEach((_, k) => drawBlank(k));
  drawBank();
}
function putWord(w: PWord) {
  if (checked || !blanks.length) return;
  blanks[picked].put = w;
  queueMicrotask(saveLast);
  const next = blanks.findIndex((b, k) => !b.put && k > picked);
  picked = next >= 0 ? next : Math.max(0, blanks.findIndex((b) => !b.put));
  blanks.forEach((_, k) => drawBlank(k));
  drawBank();
}
function closeTranslation() { const d = document.querySelector<HTMLDetailsElement>('.passage-tr'); if (d) { d.open = false; d.classList.remove('shown'); } }
function drawTranslation() {
  const ru = lang() === 'ru';
  const out = lines.map(({ ex }, i) => el('p', '', `${storyTitle ? '' : `${i + 1}. `}${ru && ex[2] ? ex[2] : ex[1]}`, { 'data-no-i18n': '' }));
  if (storyTitle) out.unshift(el('p', 'p-tr-title', ru ? storyTitle.ru : storyTitle.en, { 'data-no-i18n': '' }));
  $('passageTr').replaceChildren(...out);
}
/** called when a passage is checked (the daily tasks count it) */
export const passageHooks: { done?: (score: number, total: number) => void } = {};
/** a daily task was recorded: the fresh profile (main.ts shows it) */
export const onTaskDone = { cb: (_p: Profile) => {} };
function check(restored = false) {
  checked = true;
  hideGloss();
  blanks.forEach((_, k) => drawBlank(k));
  const right = blanks.filter((b) => b.put?.kanji === b.answer.kanji).length;
  drawTranslation();
  const list = lines.flatMap((l) => l.ws).map((w) => {
    const row = el('div', 'pw');
    row.append(el('b', '', w.kanji, { lang: 'ja' }), el('span', 'rd', w.reading, { lang: 'ja' }), el('span', 'm', meaningIn(w.meaning)));
    return row;
  });
  const res = $('passageResult');
  res.replaceChildren(el('h4', '', 'Words in this passage'), ...list);
  // 0.9.9.5: the words you got wrong go to Struggling spells, like the words you miss in a battle
  const missed = [...new Set(blanks.filter((b) => b.put?.kanji !== b.answer.kanji && b.answer.id).map((b) => b.answer.id!))];
  if (missed.length && !restored) {
    const msg = el('p', 'hint p-missed', `${missed.length} missed → ${tr('Struggling spells')}`);
    res.append(msg);
    void api.deckAdd('struggling', missed).then((r) => { msg.textContent = r.added.length ? `${tr('Added to Struggling spells')}: ${r.added.length}` : tr('Already in Struggling spells'); onChanged(); })
      .catch(() => { msg.textContent = tr('Couldn’t add them to Struggling spells (offline?)'); });
  }
  res.hidden = false;
  // 0.9.9.7: the translation opens by itself when you finish, highlighted, and comes into view
  const trBox = document.querySelector<HTMLDetailsElement>('.passage-tr');
  if (trBox) { trBox.open = true; trBox.classList.add('shown'); setTimeout(() => trBox.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350); }
  const again = el('button', 'big', 'New passage', { type: 'button' }) as HTMLButtonElement;
  again.onclick = buildPassage;
  $('passageWords').replaceChildren(el('div', 'p-score', `${right} / ${blanks.length}`), el('p', 'hint center', right === blanks.length ? 'Perfect - every word in its place!' : 'Green: right. Red: the right word, with yours crossed out.'), again);
  if (restored) return; // (brought back from last time: already counted)
  saveLast();
  recordQuiz('passage', right, blanks.length, passageShownAt ? Date.now() - passageShownAt : 0);
  passageHooks.done?.(right, blanks.length);
  void api.task('passage', right, blanks.length).then((p) => onTaskDone.cb(p)).catch(() => { /* offline */ }); // a daily streak task (4/8 or better)
  if (!taskPassed('passage', right, blanks.length)) ui.toast('For the daily task, get half the blanks right (4 of 8) - try a new passage!', 5000);
}

export function openPassage(words: PWord[]) {
  passageWords = words.filter((w) => w.kanji);
  ui.show('passage');
  showIntro();
  void api.storyUsage().then(showQuota).catch(() => { /* offline: no counter */ });
  showStart();
}

/**
 * 0.9.9.5.1: nothing is written until you ask — set your word levels and the story level first, then
 * "Write the story".
 */
function showStart() {
  ++passageBuild; // (a story still on its way for an older passage is dropped)
  blanks = []; lines = []; storyTitle = null; checked = false;
  hideGloss();
  $('passageResult').hidden = true;
  $('passageResult').replaceChildren();
  $('passageNote').hidden = true;
  $('passageWords').replaceChildren();
  $('passageTr').replaceChildren();
  closeTranslation();
  const fromDeck = storyFrom.startsWith('deck:');
  const n = new Set((fromDeck ? passageWords.filter(storyWord) : passageWords).map((w) => w.kanji)).size;
  const box = el('div', 'p-start');
  box.append(el('p', 'hint', fromDeck
    ? tr(`Pick which of your words go in and the story level above, then start. ${n} words of “${DECK_LABEL[passageDeck]}” fit.`)
    : tr('The words you missed go into a story - set the story level above, then start.')));
  const go = el('button', 'big p-go', storyUsage?.enabled === false ? 'Make the passage' : 'Write the story', { type: 'button' }) as HTMLButtonElement;
  go.onclick = () => { if (!limitHit()) void buildPassage(); };
  box.append(go);
  const last = loadLast();
  if (last) {
    const when = new Date(last.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const b = el('button', 'pill p-last', `↺ ${tr('Your last passage')} · ${when}${last.score ? ` · ${last.score[0]} / ${last.score[1]}` : ''}`, { type: 'button' });
    b.onclick = () => restoreLast(last);
    box.append(b);
  }
  $('passageText').replaceChildren(box);
  drawLimit();
}

// ── 0.9.9.5: which of your words (by level) and how hard the story itself is ──
const LEVELS_KEY = 'kw:passage-levels', STORY_LEVEL_KEY = 'kw:passage-story-level';
const HAN_RE = /[\p{Script=Han}]/u;
function pickedLevels(): Level[] {
  try { const v = JSON.parse(localStorage.getItem(LEVELS_KEY) ?? 'null'); if (Array.isArray(v)) return WORD_LEVELS.filter((l) => v.includes(l)); } catch { /* none saved */ }
  return [...WORD_LEVELS];
}
function storyLevel(): string {
  try { const v = localStorage.getItem(STORY_LEVEL_KEY); if (v && WORD_LEVELS.includes(v as Level)) return v; } catch { /* none saved */ }
  return 'N4';
}
/** a word that can go in a story: has kanji, isn't a かな / onomatopoeia card, and is of a ticked level (your own typed words always) */
const storyWord = (w: PWord) => passageDeck === 'ono'
  ? w.level === 'ONO' // 0.9.9.8: the onomatopoeia deck: its words are kana (no levels to tick)
  : HAN_RE.test(w.kanji) && (w.custom || (!!w.level && pickedLevels().includes(w.level)));
{
  const box = $('passageLevels');
  const draw = () => {
    const on = pickedLevels();
    levelBar(box, WORD_LEVELS.map((l) => ({ v: l, on: on.includes(l) })), { title: 'Your words from', change: (ls) => {
      try { localStorage.setItem(LEVELS_KEY, JSON.stringify(ls)); } catch { /* private mode: this visit only */ }
      if (document.querySelector('#passageText .p-start')) showStart(); // (the word count)
    } });
  };
  draw();
  const sel = $<HTMLSelectElement>('passageStoryLevel');
  for (const l of WORD_LEVELS) sel.append(Object.assign(el('option', '', `${l} ${tr(l === 'N5' ? '- easiest' : l === 'N1' ? '- hardest' : '')}`.trim()), { value: l }));
  sel.value = storyLevel();
  sel.onchange = () => { try { localStorage.setItem(STORY_LEVEL_KEY, sel.value); } catch { /* private mode */ } };
}
$('passageList').onclick = () => void openDeck(passageDeck);

// ── 0.9.9.5.1: writing the story in the background, and how long it usually takes ──
type StoryAnswer = { story: StoryData | null; why?: string; usage?: StoryUsage };
/** asks the server to write the story, then asks for it every 2 s (a dropped request doesn't lose it) */
async function writeStory(words: Array<{ id?: string; kanji: string; reading: string; meaning: string }>, level: string, limitMs: number): Promise<StoryAnswer> {
  const until = Date.now() + limitMs;
  let start: Awaited<ReturnType<typeof api.storyStart>>;
  try { start = await api.storyStart(words, level); } catch (e) { return { story: null, why: (e as Error).message }; }
  if (!start.job) return { story: start.story ?? null, why: start.why, usage: start.usage }; // (an older server answers at once)
  if (start.usage) showQuota(start.usage);
  let lastError = '';
  while (Date.now() < until) {
    await new Promise((ok) => setTimeout(ok, 2000));
    try {
      const j = await api.storyJob(start.job);
      if (!j.pending) return { story: j.story ?? null, why: j.why, usage: j.usage };
    } catch (e) {
      lastError = (e as Error).message;
      if (e instanceof ApiError && e.status === 404) return { story: null, why: lastError };
      // a network blip: keep asking
    }
  }
  return { story: null, why: lastError && lastError !== OFFLINE_TEXT ? lastError : 'timeout' };
}
const TIMES_KEY = 'kw:story-times';
function storyEstimate(): number {
  try { const t = JSON.parse(localStorage.getItem(TIMES_KEY) ?? '[]') as number[]; if (t.length) return Math.max(4, Math.min(60, t.reduce((a, b) => a + b, 0) / t.length)); } catch { /* none yet */ }
  return 15;
}
function rememberStoryTime(s: number) {
  try { const t = (JSON.parse(localStorage.getItem(TIMES_KEY) ?? '[]') as number[]).slice(-4); t.push(Math.round(s * 10) / 10); localStorage.setItem(TIMES_KEY, JSON.stringify(t)); } catch { /* private mode */ }
}

// ── 0.9.9.4.4.5: AI stories — the counter, the first-time explainer, and why there's no story ──
const f1 = (n: number) => n.toFixed(1);
let storyUsage: StoryUsage | null = null;
function showQuota(u: StoryUsage) {
  storyUsage = u;
  const q = $('passageQuota');
  q.hidden = !u.enabled;
  const left = Math.max(0, u.limit - u.used);
  q.textContent = `${tr('AI stories left today')}: ${left} / ${u.limit}`;
  q.title = tr('Each new AI story counts once; the same words again come free. The count starts over at midnight.');
  q.classList.toggle('low', left <= 5);
  drawLimit();
  $('passageIntroQuota').hidden = !u.enabled;
  $('passageIntroQuota').textContent = tr(`You can have up to ${u.limit} new AI stories a day - the counter next to New passage shows how many are left. After that (or offline), the passage uses your words’ example sentences instead.`);
}
const INTRO_KEY = 'kw:passage-intro';
function showIntro() {
  let seen = false;
  try { seen = localStorage.getItem(INTRO_KEY) === '1'; } catch { /* private mode: show it */ }
  $('passageIntro').hidden = seen;
}
$('passageIntroOk').onclick = () => { $('passageIntro').hidden = true; try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* private mode */ } };
/** what to tell the player when the AI didn't write the story */
function storyWhy(why: string): string {
  if (why === 'off') return tr('AI stories are switched off on the server - here are your words’ example sentences instead.');
  if (why === 'limit') return tr('You’ve used all of today’s AI stories - here are your words’ example sentences instead. New stories tomorrow!');
  if (why === 'wait') return tr('Your last story is still being written - try “New passage” again in a moment.');
  if (why === 'busy') return tr('Today’s AI stories for everyone are used up - here are your words’ example sentences instead.');
  if (why === 'timeout') return tr('The story took too long - here are your words’ example sentences instead. Try “New passage” again.');
  if (why === 'few words') return tr('Too few words for a story - here are their example sentences.');
  if (why === OFFLINE_TEXT) return tr('You’re offline - here are your words’ example sentences instead.');
  return `${tr('The AI couldn’t write a story this time - here are your words’ example sentences instead. Try “New passage” again.')} (${why.slice(0, 120)})`;
}
async function buildPassage() {
  $('passageResult').hidden = true;
  $('passageResult').replaceChildren();
  hideGloss();
  closeTranslation();
  const examples = await loadExamples();
  const build = ++passageBuild;
  const text = $('passageText');
  // 0.9.9.5: from a deck, only kanji words (no かな) of the levels you ticked — at least 8 of them
  const usable = storyFrom.startsWith('deck:') ? passageWords.filter(storyWord) : passageWords;
  if (storyFrom.startsWith('deck:') && new Set(usable.map((w) => w.kanji)).size < 8) {
    blanks = []; lines = []; storyTitle = null;
    $('passageNote').hidden = true;
    $('passageWords').replaceChildren();
    $('passageTr').replaceChildren();
    const have = new Set(usable.map((w) => w.kanji)).size;
    text.replaceChildren(el('p', 'hint p-few', passageDeck === 'ono'
      ? tr(`A story needs at least 8 words - your Onomatopoeia deck has ${have}. Study a few more onomatopoeia first.`)
      : tr(`A story needs at least 8 kanji words - “${DECK_LABEL[passageDeck]}” has ${have} of the levels you ticked. Tick more levels, pick another deck, or study more words.`)));
    return;
  }
  // starred words first, then the rest at random (words with an example sentence before those without — the
  // fallback needs them); no two that look the same (the bank would be ambiguous)
  const seen = new Set<string>();
  const mixed = [...usable].sort(() => Math.random() - 0.5).filter((w) => !seen.has(w.kanji) && !!seen.add(w.kanji));
  const star = mixed.filter((w) => isStarred(w.id)), rest = mixed.filter((w) => !isStarred(w.id));
  // 0.9.9.7.1: starred words come first but don't fill the whole story — up to 6 of the 8, the rest from your other words
  const others = [...rest.filter((w) => !!w.id && examples.has(w.id)), ...rest.filter((w) => !w.id || !examples.has(w.id))];
  const nStar = Math.min(star.length, others.length >= 2 ? 6 : 8 - others.length);
  const pool = [...star.slice(0, nStar), ...others, ...star.slice(nStar)].slice(0, 8);
  blanks = []; picked = 0; checked = false; lines = []; storyTitle = null;
  $('passageWords').replaceChildren();
  // 0.9.9.4.4.1: one story with all the words, written by a small AI on the server; the words' example sentences
  // when it is off, offline, slow or not good enough
  const note = $('passageNote');
  note.hidden = true;
  if (pool.length >= 2 && storyUsage?.enabled !== false) {
    // 0.9.9.4.4.5: a bar while the story is written — it fills quickly at first, then slows (it never claims 100%
    // before the story is there); the seconds tick under it
    const bar = el('i');
    const sec = el('span', '', '0');
    const msg = el('p', 'hint');
    msg.append(`${tr('Writing a story with your words…')} `, sec, ' s');
    const box = el('div', 'p-load', undefined, { lang: lang() });
    box.append(Object.assign(el('div', 'p-load-bar'), { role: 'progressbar' }), msg);
    box.firstElementChild!.append(bar);
    text.replaceChildren(box);
    const t0 = Date.now();
    // one story at a time: "New passage" waits until this one is there
    const again = $<HTMLButtonElement>('passageNew');
    again.disabled = true;
    // 0.9.9.5.1: the bar follows how long stories usually take here (it fills to the end when the story is there)
    const est = storyEstimate();
    const tick = window.setInterval(() => {
      const t = (Date.now() - t0) / 1000;
      const k = t / est;
      const pct = k < 1 ? 90 * (1 - (1 - k) * (1 - k)) : 90 + 8 * (1 - Math.exp(-(k - 1) * 1.5)); // quick at first, slows near the end
      bar.style.width = `${f1(pct)}%`;
      sec.textContent = String(Math.floor(t));
    }, 200);
    const words = pool.map((w) => ({ id: w.id, kanji: w.kanji, reading: w.reading, meaning: w.meaning }));
    const r = await writeStory(words, storyLevel(), 165_000); // 0.9.9.8: the server keeps trying for up to 2½ min
    clearInterval(tick);
    again.disabled = false;
    drawLimit();
    if (build !== passageBuild) return; // a newer passage was asked for meanwhile
    if (r.usage) showQuota(r.usage);
    if (r.story) {
      rememberStoryTime((Date.now() - t0) / 1000);
      bar.style.width = '100%';
      await new Promise((ok) => setTimeout(ok, 380)); // let the bar reach the end
      if (build !== passageBuild) return;
      storyTitle = r.story.title;
      lines = r.story.lines.map((l) => ({ ws: l.words.map((i) => pool[i]), ex: [l.ja, l.en, l.ru] as [string, string, string] }));
    } else if (r.why) {
      note.textContent = storyWhy(r.why);
      note.hidden = false;
    }
  }
  else if (storyUsage?.enabled === false) { note.textContent = storyWhy('off'); note.hidden = false; }
  if (!lines.length) lines = pool.filter((w) => !!w.id && examples.has(w.id)).map((w) => ({ ws: [w], ex: examples.get(w.id!)! }));
  renderPassage();
  saveLast();
}
/** draws the passage in `lines` (a new one, or the last one brought back) with empty blanks and the word bank */
function renderPassage() {
  if (!checked) passageShownAt = Date.now();
  const text = $('passageText');
  const title = storyTitle ? el('p', 'p-title') : null;
  if (title && storyTitle) title.append(...rubyBits(storyTitle.ja, true)); // 0.9.9.5: the title's words can be tapped too
  const body = storyTitle ? el('p', 'p-story') : null;
  const sents = lines.map((_, i) => jaLine(i));
  if (body) body.append(...sents);
  text.replaceChildren(...(title && body ? [title, body] : sents));
  blanks.forEach((_, k) => drawBlank(k));
  drawTranslation();
  // the word bank: every word of the passage, shuffled; tap one to put it in the selected blank
  const bank = el('div', 'p-bank');
  for (const w of lines.flatMap((l) => l.ws).sort(() => Math.random() - 0.5)) {
    const c = el('button', 'p-chip', w.kanji, { type: 'button', lang: 'ja', 'data-k': w.kanji }) as HTMLButtonElement;
    c.onclick = () => putWord(w);
    bank.append(c);
  }
  const go = el('button', 'big', 'Check', { id: 'passageCheck', type: 'button' }) as HTMLButtonElement;
  go.onclick = () => check();
  $('passageWords').replaceChildren(el('h4', '', 'Your words - tap a blank, then a word'), bank, go);
  drawBank();
  if (!lines.length) { text.replaceChildren(el('p', 'hint', 'No words with example sentences in this deck yet - pick another deck above, or study some spells first.')); $('passageWords').replaceChildren(); }
}

// ── 0.9.9.9: your last passage is kept on this device — close the app and it's still there (with how you did) ──
const LAST_KEY = 'kb:lastPassage';
interface SavedPassage { at: number; title: StoryTitle | null; lines: Array<{ ws: PWord[]; ex: [string, string, string] }>; put: Array<string | null>; checked: boolean; score?: [number, number] }
function saveLast() {
  if (!lines.length) return;
  const save: SavedPassage = { at: Date.now(), title: storyTitle, lines, put: blanks.map((b) => b.put?.kanji ?? null), checked,
    ...(checked ? { score: [blanks.filter((b) => b.put?.kanji === b.answer.kanji).length, blanks.length] as [number, number] } : {}) };
  try { localStorage.setItem(LAST_KEY, JSON.stringify(save)); } catch { /* full or private: not kept */ }
}
function loadLast(): SavedPassage | null {
  try { const v = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') as SavedPassage | null; return v && Array.isArray(v.lines) && v.lines.length ? v : null; } catch { return null; }
}
/** the last passage, as you left it: the blanks you filled, and the result if you had checked it */
function restoreLast(v: SavedPassage) {
  ++passageBuild;
  storyTitle = v.title; lines = v.lines; blanks = []; picked = 0; checked = false;
  $('passageNote').hidden = true;
  renderPassage();
  const all = lines.flatMap((l) => l.ws);
  v.put.forEach((k, i) => { if (blanks[i] && k) blanks[i].put = all.find((w) => w.kanji === k) ?? null; });
  picked = Math.max(0, blanks.findIndex((b) => !b.put));
  blanks.forEach((_, k) => drawBlank(k));
  drawBank();
  if (v.checked) check(true);
}
$('passageNew').onclick = () => { if (!limitHit()) void buildPassage(); };
/** 0.9.9.6: today's AI stories are used up — the buttons say so instead of starting a story */
function limitHit(): boolean {
  if (!(storyUsage?.enabled && storyUsage.used >= storyUsage.limit)) return false;
  ui.toast(tr(`You’ve used all ${storyUsage.limit} of today’s AI stories - new ones tomorrow!`), 5000);
  return true;
}
function drawLimit() {
  const hit = !!(storyUsage?.enabled && storyUsage.used >= storyUsage.limit);
  for (const b of [$('passageNew'), document.querySelector<HTMLElement>('#passageText .p-go')]) {
    if (!b) continue;
    b.classList.toggle('blocked', hit);
    b.setAttribute('aria-disabled', String(hit));
  }
}
$('passageBack').onclick = () => { hideGloss(); backToStudy(); };
/** the deck the passage takes its words from (0.9.9.3.2: any deck, not only Struggling spells) */
// 0.9.9.5: All spells by default; only the chosen deck's words (no topping up from another deck)
let passageDeck: DeckId = 'all';
async function passageFrom(deck: DeckId) {
  passageDeck = deck;
  $<HTMLSelectElement>('passageDeck').value = deck;
  $('passageLevels').closest<HTMLElement>('.p-set-row')!.hidden = deck === 'ono'; // (onomatopoeia have no JLPT level)
  try {
    const words = (await api.deckWords(deck)).words;
    const mapped = words.map((w) => ({ kanji: w.kanji, reading: w.reading, meaning: w.meaning, id: w.vocabId, level: w.level, custom: w.custom }));
    if ($('passage').hidden) openPassage(mapped);
    else { passageWords = mapped; showStart(); }
  } catch (e) { ui.toast((e as Error).message); }
}
{
  const sel = $<HTMLSelectElement>('passageDeck');
  for (const d of ['all', 'struggling', 'custom', 'ono'] as DeckId[]) sel.append(Object.assign(el('option', '', DECK_LABEL[d]), { value: d }));
  sel.onchange = () => { storyFrom = `deck:${sel.value}`; void passageFrom(sel.value as DeckId); };
}
// 0.9.9.4.3: the passage stays until "New passage" (going back to look something up and coming back kept nothing)
let storyFrom = '';
$('passageBtn').onclick = () => {
  if (storyFrom === `deck:${passageDeck}` && lines.length) { ui.show('passage'); return; }
  storyFrom = `deck:${passageDeck}`;
  void passageFrom(passageDeck);
};

/** 0.9.9.9.9.6: a deck of your own's words — the same window as Custom spells had (search the dictionary, type a word) */
let setChanged: () => void = () => {};
export function openUserDeck(set: { id: string; name: string }, changed: () => void) { setChanged = changed; void openDeck('custom', true, set); }
$<HTMLDialogElement>('deckDialog').addEventListener('close', () => { if (openSet) { openSet = null; setChanged(); } });
