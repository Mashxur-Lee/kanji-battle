// 0.9.9.9.9.8 (round 19, the owner: "there was a video where the kanjis play on your lock screen, is it possible for you to do
// it? like it will show the kanji of the day in your lock screen on mobile … let the user select either the kanji of the day,
// or 10 kanjis that will rotate every 10 minutes from your decks … think through how user turn the kanji on the lock screen
// on … if not then you need to instruct properly"): Settings → Kanji on your lock screen, in the Android app. The app has a
// live wallpaper (mobile/…/KanjiWallpaper.java) that writes a kanji in light, stroke by stroke, each time the screen comes
// on. This page sends it what to show — the kanji of the day for the next 30 days, or ten kanji from a deck (the ones being
// learned first, each for ten minutes) — and opens the phone's own screen for setting it: Android lets only the person
// apply a live wallpaper, so the steps are shown first. A lock screen that takes only pictures (some makers' own) can have a
// still picture of it instead, which the app puts there itself.
import { dayNumber, dayWord, kanjiOfDay, kanjiOfDayTen } from '../shared/kanjiday';
import { sameVersionBehind, updateApp } from './appshell';
import { kun, loadKanji } from './kanjihelp';
import { strokesOfAll } from './strokes';
import { WORD_CELLS, WORD_KINDS, fittedPoints, newWordsToday, phoneWords, planDays, seededOrder, shortMeaning, wordKind, wordShape, type DayPlan, type WordKind } from '../shared/lockword';
import { fitPreviewText, lockPreview } from './lockpreview';
import { lang, tr } from './i18n';
import { api, type DeckRow } from './api';
import { DECK_LABEL } from './decks';
import * as ui from './ui';

interface Bridge { lockKanjiSave?: (json: string) => boolean; lockKanjiState?: () => string; lockKanjiOpen?: () => boolean; lockKanjiChooser?: () => boolean; lockKanjiStill?: (on: boolean) => void; lockKanjiWidget?: () => boolean; lockKanjiTurns?: () => boolean; lockKanjiWords?: () => boolean }
const bridge = () => (window as { KWAndroid?: Bridge }).KWAndroid;
/** an Android app with the wallpaper in it (older apps don't have it) */
export const lockKanjiAvailable = () => typeof bridge()?.lockKanjiState === 'function';

interface PhoneState { mode: '' | 'day' | 'deck'; until: number; today: number; home: boolean; lock: boolean; still: boolean; live: boolean; /** (0.9.9.9.9.9 round 2) */ widgets?: number; pin?: boolean;
  /** (0.9.9.9.9.9 round 8) an app that keeps a deck's days ahead, each day its own words */ deckDays?: boolean }
const phone = (): PhoneState | null => { try { return JSON.parse(bridge()?.lockKanjiState?.() ?? 'null') as PhoneState; } catch { return null; } };

/** your choice, kept on this phone: the mode, the deck, the day the deck's ten were last chosen, the language they're in —
 *  and (0.9.9.9.9.9 round 4) whether it changes each time the screen turns on ('wake') */
interface Pref { mode: 'day' | 'deck'; deck: string; at: number; lang: string; turn?: '' | 'wake'; v?: number; /** (round 6) a deck's words sent whole */ words?: boolean;
  /** 0.9.9.9.9.9 (round 7, the owner: "you should be able to select from all your decks, how much it should select word daily, how
   *  should it show, 10 minutes each or everytime you turn off and on"): the decks the words come from, and how many a day */
  decks?: string[]; count?: number;
  /** 0.9.9.9.9.9 (round 8): the words each day has had and will have (src/shared/lockword.ts, planDays) */
  dayPlan?: DayPlan;
  /** 0.9.9.9.9.9 (round 10): which words - new, learning, learned, mastered (all when not set) - and the seed of their random order */
  kinds?: WordKind[]; seed?: number }
/** (0.9.9.9.9.9 round 5: what was sent is sent again once when this goes up - the kanji of the day as ten a day) */
const PREF_V = 4; // (round 12: 3 - words saved before round 11 had their katakana in the phone's font)
const PREF = 'kw:lockKanji';
const readPref = (): Pref => { try { return { mode: 'day', deck: 'all', at: 0, lang: '', ...(JSON.parse(localStorage.getItem(PREF) ?? '{}') as Partial<Pref>) }; } catch { return { mode: 'day', deck: 'all', at: 0, lang: '' }; } };
const writePref = (p: Pref) => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* private mode */ } };
/** (round 7) the decks chosen (one, before) */
const decksOf = (p: Pref) => (p.decks?.length ? p.decks : [p.deck || 'all']);
/** (round 7) how many a day: a deck's ten, the kanji of the day's one - or its ten when it changes with the screen (as before) */
const countOf = (p: Pref) => p.count ?? (p.mode === 'deck' ? DECK_KANJI : p.turn === 'wake' ? 10 : 1);
/** (round 7) the choices: words a day from the decks; kanji a day (the kanji of the day first) */
const DECK_COUNTS = [5, 10, 15, 20, 30], DAY_COUNTS = [1, 3, 5, 10];
/** (round 7) the kanji of the day, more than one a day, every ten minutes: today's are sent as a deck's (the app turns those
 *  every ten minutes) and chosen again each day */
const dayAsDeck = (p: Pref) => p.mode === 'day' && p.turn !== 'wake' && countOf(p) > 1;

/** the days of kanji of the day sent at once (the wallpaper needs nothing else until they run out) */
const DAYS = 30;
/** (0.9.9.9.9.9 round 5) the days sent at once when it changes with the screen - ten kanji each */
const WAKE_DAYS = 16;
/** a deck's kanji, each shown for ten minutes */
const DECK_KANJI = 10;
/** (0.9.9.9.9.9 round 8) a deck's days sent at once to an app that keeps them: about as many words as the kanji of the day's
 *  sixteen days of ten (a word is drawn from its kanji's strokes), never fewer than three days */
const deckDaysOf = (count: number) => Math.max(3, Math.min(16, Math.floor(160 / Math.max(1, count))));

interface Item { ch: string; mean: string; on: string; kun: string; word?: string; wordRead?: string; pts: number[][][]; day?: number; level?: string; kind?: 'word'; cells?: number; glyphs?: Array<[number, string, number]> }
const HAN = /\p{Script=Han}/u;

const JLPT = ['N1', 'N2', 'N3', 'N4', 'N5'];
/**
 * 0.9.9.9.9.9 (round 4, the owner: "can you make the circle around the kanji change based on level of the word?"): the seal's
 * colour on the phone is the level's. A deck's kanji: its word's JLPT list. The kanji of the day: the easiest list a word
 * with it is on. (From the word list the game keeps for offline use.)
 */
async function levels() {
  const { VOCAB, VOCAB_BY_ID, loadVocab } = await import('./offline/vocab');
  await loadVocab();
  const ofKanji = new Map<string, string>();
  for (const v of VOCAB) {
    const lv = v.jlpt ?? v.level, i = JLPT.indexOf(lv);
    if (i >= 0) for (const c of v.kanji) if (HAN.test(c) && JLPT.indexOf(ofKanji.get(c) ?? '') < i) ofKanji.set(c, lv);
  }
  const ofWord = (id: string) => { const v = VOCAB_BY_ID.get(id); const lv = v ? v.jlpt ?? v.level : ''; return JLPT.includes(lv) ? lv : ''; };
  return { ofKanji: (c: string) => ofKanji.get(c) ?? '', ofWord };
}

/** each kanji with its first meaning, two readings of each kind and its strokes, fitted as the game's seal draws them */
async function itemsFor(chars: string[]): Promise<Item[]> {
  // 0.9.9.9.9.9 (round 13, the owner: "if its verb then show the full verb"): the word each is written in, like the menu's
  if (wordsOn()) {
    const { VOCAB, loadVocab } = await import('./offline/vocab');
    await loadVocab();
    const words = chars.map((c) => dayWord(c, VOCAB));
    const ruOfDay = lang() === 'ru' ? await fetch('/meanings-ru.json').then((r) => r.json() as Promise<Record<string, string>>).catch(() => ({} as Record<string, string>)) : {};
    const [strokes, alone] = await Promise.all([strokesOfAll(words.flatMap((w) => [...(w?.kanji ?? '')])), kanjiItems(chars)]);
    return words.map((w, i) => (!w ? alone[i] : { kind: 'word', ch: w.kanji, mean: shortMeaning(ruOfDay[w.meaning] ?? w.meaning), on: '', kun: '', wordRead: w.reading, ...wordShape([...w.kanji], (c) => strokes.get(c)) }));
  }
  return kanjiItems(chars);
}
async function kanjiItems(chars: string[]): Promise<Item[]> {
  const [info, strokes] = await Promise.all([loadKanji(), strokesOfAll(chars)]);
  const ru = lang() === 'ru';
  return chars.map((ch) => {
    const [en = '', rus = '', on = '', kn = ''] = info[ch] ?? [];
    const s = strokes.get(ch);
    return { ch, mean: (ru && rus ? rus : en).split(',')[0].trim(), on: on.split('、').slice(0, 2).join('、'), kun: kn ? kun(kn.split('、').slice(0, 2).join('、')) : '', pts: s ? fittedPoints(s, 68) : [] };
  });
}

/** (round 7) a day's kanji: the kanji of the day, then (more than one a day) the rest of that day's ten */
const dayKanji = (keys: string[], d: number, count: number) => (count > 1 ? kanjiOfDayTen(keys, d).slice(0, count) : [kanjiOfDay(keys, d)]);

async function dayData(wake: boolean, count = 10) {
  const keys = Object.keys(await loadKanji());
  const today = dayNumber(new Date());
  const days = Array.from({ length: wake ? WAKE_DAYS : DAYS }, (_, i) => today + i);
  // (0.9.9.9.9.9 round 5: changing with the screen - each day's ten, the kanji of the day first; the app goes round them;
  // round 7: as many a day as chosen)
  const plan = days.flatMap((d) => dayKanji(keys, d, wake ? count : 1).map((ch) => ({ ch, day: d })));
  const [items, lv] = await Promise.all([itemsFor(plan.map((x) => x.ch)), levels()]);
  return { mode: 'day', lang: lang(), label: '', items: items.map((it, i) => ({ ...it, day: plan[i].day, level: lv.ofKanji([...it.ch].find((c) => HAN.test(c)) ?? it.ch) }))
    // (the other nine of a day only with their strokes - 17 of the thousand have none, and would be an empty seal)
    .filter((it, i) => it.pts.length || i === 0 || plan[i - 1].day !== plan[i].day) };
}

// ── 0.9.9.9.9.9 (round 6, the owner: "i am N2 learner, and i struglled with a word tsukinami, which translates as common, but
// it shows me the tsuki kanji, the moon kanji, which is N5 level, and i dont really need it, so redesign the circle and show
// the kanji from your deck fully, so you remember that word"): a deck's ten are its words, whole — 月並み, not 月. The app
// writes a word's characters side by side in one seal (a circle drawn out sideways, LockKanji.Seal), stroke by stroke;
// a character with no strokes (katakana, 々) shows as text once the ones before it are written. Only an app that can
// (lockKanjiWords) gets words; an older one still gets the kanji one at a time ──
// (the layout of a word, its meaning made short: src/shared/lockword.ts)
const wordsOn = () => typeof bridge()?.lockKanjiWords === 'function';

/** (round 7) today's kanji of the day, several, each for ten minutes: sent as a deck's kanji */
async function todayData(count: number) {
  const keys = Object.keys(await loadKanji());
  const chars = dayKanji(keys, dayNumber(new Date()), count);
  const [items, lv] = await Promise.all([itemsFor(chars), levels()]);
  return { mode: 'deck', lang: lang(), label: tr('Kanji of the day'), items: items.filter((it) => it.pts.length).map((it) => ({ ...it, level: lv.ofKanji([...it.ch].find((c) => HAN.test(c)) ?? it.ch) })) };
}

/** a deck's words with a kanji in them, at most WORD_CELLS long, as the app writes them */
async function wordItems(rows: DeckRow[], count = DECK_KANJI): Promise<Item[]> {
  // (0.9.9.9.9.9 round 9: a kana word too - the Onomatopoeia deck's; deckRows chose them)
  const pick = rows.filter(onPhone).slice(0, count);
  const [strokes, lv] = await Promise.all([strokesOfAll(pick.flatMap((w) => [...w.kanji])), levels()]);
  // (in Russian: the dictionary's meaning, where it has one)
  let ruMeaning: (w: DeckRow) => string | null = () => null;
  if (lang() === 'ru') {
    try {
      const { dictionary, ruOf } = await import('./dictui');
      const d = await dictionary();
      ruMeaning = (w) => { const hit = d.search(w.kanji, 8).find((x) => x.kanji.includes(w.kanji) || (!x.kanji.length && x.kana.includes(w.kanji))); return hit ? ruOf(hit)?.[0] ?? null : null; };
    } catch { /* (the English one) */ }
  }
  return pick.map((w) => ({
    // (a kana word is its own reading - and the Onomatopoeia deck keeps it in romaji: not under it)
    kind: 'word', ch: w.kanji, mean: shortMeaning(ruMeaning(w) ?? w.meaning), on: '', kun: '', wordRead: HAN.test(w.kanji) ? w.reading : '',
    level: lv.ofWord(w.vocabId) || (JLPT.includes(w.level) ? w.level : ''),
    ...wordShape([...w.kanji], (c) => strokes.get(c)),
  }));
}

/** (round 10) the kinds of words chosen (all of them until some are unticked) */
const kindsOf = (p: Pref): WordKind[] => { const k = (p.kinds ?? []).filter((x) => (WORD_KINDS as readonly string[]).includes(x)); return k.length ? k : [...WORD_KINDS]; };
/** (round 10) the seed of the decks' random order - made once, and kept with the choice */
const seedOf = (p: Pref) => (p.seed ??= Math.floor(Math.random() * 2 ** 31));
/** nothing to show: why (round 10: the kinds ticked may have none) */
const noWords = (p: Pref) => tr(p.mode === 'deck' && kindsOf(p).length < WORD_KINDS.length ? 'Those decks have no words of the kinds ticked.'
  : p.mode === 'deck' && wordsOn() ? 'Those decks have no words yet - add some words first.' : 'Those decks have no words with kanji yet - add some words first.');
/** what a deck's days are planned for: another choice plans them again */
const planKey = (p: Pref, count: number) => JSON.stringify([decksOf(p), count, kindsOf(p)]);

/** a deck's words (round 7: from every deck chosen, each word once) - round 10: of the kinds chosen, in a random order of their own
 *  (it was the ones being learned first, then the ones due soonest: words never studied have no due day, so in a big deck they
 *  came round in the same order, all new ones) */
async function deckRows(decks: string[], p: Pref) {
  const lists = await Promise.all(decks.map(async (deck) => {
    const set = deck.startsWith('set:');
    const r: { name?: string; words: DeckRow[] } = set ? await api.userDeckWords(deck.slice(4)) : await api.deckWords(deck as keyof typeof DECK_LABEL);
    return { label: set ? r.name ?? '' : tr(DECK_LABEL[deck as keyof typeof DECK_LABEL] ?? 'All spells'), words: r.words };
  }));
  const seen = new Set<string>(), rows: DeckRow[] = [];
  // (0.9.9.9.9.9 round 9: each deck's words with kanji - or, in a deck with none (Onomatopoeia), its kana words)
  for (const l of lists) for (const w of phoneWords(l.words)) if (!seen.has(w.kanji)) { seen.add(w.kanji); rows.push(w); }
  const kinds = new Set<WordKind>(kindsOf(p));
  const counts: Record<WordKind, number> = { new: 0, learning: 0, learned: 0, mastered: 0 };
  for (const w of rows) counts[wordKind(w)]++;
  return { label: lists.map((l) => l.label).filter(Boolean).join(' · '), rows: seededOrder(rows.filter((w) => kinds.has(wordKind(w))), seedOf(p)), counts };
}
/** a word the phone can show: at most WORD_CELLS long (round 9: which ones a deck gives is phoneWords') */
const onPhone = (w: DeckRow) => !!w.kanji && [...w.kanji].length <= WORD_CELLS;
/** (round 8) the deck's words for today and the days ahead: each day its own (see planDays); the plan is saved once sent */
const deckPlan = (rows: DeckRow[], p: Pref, count: number, days: number) =>
  planDays(rows.filter(onPhone), count, dayNumber(new Date()), days, planKey(p, count), p.dayPlan);
/** (round 7) the words a day that go on the phone, as they will be shown (for the window's "Today"; round 8: today's own) */
const shownWords = (rows: DeckRow[], p: Pref, count: number) => deckPlan(rows, p, count, 1).days[0][1].map((w) => w.kanji);

/** a deck's ten (round 6: whole; before, the kanji of them; round 8:
 *  a new ten each day, and the days ahead to an app that keeps them) - and the plan to keep */
async function deckData(p: Pref, count = DECK_KANJI): Promise<{ data: { mode: string; lang: string; label: string; items: Item[] }; keep: DayPlan }> {
  const { label, rows } = await deckRows(decksOf(p), p);
  const ahead = wordsOn() && !!phone()?.deckDays;
  const { days, keep } = deckPlan(rows, p, count, ahead ? deckDaysOf(count) : 1);
  const today = days[0][1];
  if (wordsOn()) {
    const all = days.flatMap(([day, ws]) => ws.map((w) => ({ w, day })));
    const items = await wordItems(all.map((x) => x.w), all.length);
    return { data: { mode: 'deck', lang: lang(), label, items: items.map((it, i) => ({ ...it, day: ahead ? all[i].day : 0 })) }, keep };
  }
  const info = await loadKanji();
  const from = new Map<string, DeckRow>();
  for (const w of today) for (const c of w.kanji) if (HAN.test(c) && c !== '々' && info[c] && !from.has(c)) from.set(c, w);
  const chars = [...from.keys()].slice(0, count);
  const [items, lv] = await Promise.all([itemsFor(chars), levels()]);
  return { data: { mode: 'deck', lang: lang(), label, items: items.map((it) => { const w = from.get(it.ch)!; return { ...it, word: w.kanji === it.ch ? '' : w.kanji, wordRead: w.kanji === it.ch ? '' : w.reading, level: lv.ofWord(w.vocabId) || lv.ofKanji(it.ch) }; }) }, keep };
}

/** made and sent to the app; '' when it worked, else why not */
async function send(p: Pref): Promise<string> {
  try {
    const n = countOf(p), wake = p.turn === 'wake';
    const deck = p.mode === 'deck' ? await deckData(p, n) : null;
    const data = { ...(deck ? deck.data : dayAsDeck(p) ? await todayData(n) : await dayData(wake, n)), turn: wake ? 'wake' : '' };
    if (!data.items.length) return deck ? noWords(p) : tr('Those decks have no words with kanji yet - add some words first.');
    if (!bridge()?.lockKanjiSave?.(JSON.stringify(data))) return tr('The app could not save it.');
    if (deck) p.dayPlan = deck.keep; // (the window's choice too: sent again from it, the same days)
    writePref({ ...p, at: dayNumber(new Date()), lang: lang(), v: PREF_V, words: wordsOn() });
    return '';
  } catch (e) { return (e as Error).message || tr('You\'re offline'); }
}

/** at each start of the app: the days ahead topped up, a deck's ten chosen again each day, in the game's language */
// (0.9.9.9.9.9 round 2: a widget added from the phone's own widget list, before anything was chosen, gets the kanji of the day)
async function refresh() {
  const s = phone();
  if (!s?.mode && !s?.widgets) return;
  const saved = localStorage.getItem(PREF) !== null;
  const p = readPref(), today = dayNumber(new Date());
  // (round 7: the choice kept here - the phone says 'deck' for the kanji of the day sent as today's few)
  const mode = saved ? p.mode : s.mode || p.mode, q = { ...p, mode };
  const daily = mode === 'deck' || dayAsDeck(q);
  // (round 6: an app updated to one that shows words whole gets the deck's words at once)
  const stale = !s.mode || p.lang !== lang() || (p.v ?? 0) < PREF_V || (daily ? p.at !== today || !!p.words !== wordsOn() : s.until < today + 10);
  if (stale) await send(q);
}

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

/** where it is now, in words */
function statusText(s: PhoneState | null): string {
  if (!s) return '';
  if (s.home && s.lock) return tr('On your lock screen and home screen.');
  if (s.still) return tr('A still picture of it is on your lock screen. It changes by itself.');
  if (s.home) return tr('On your home screen. Your lock screen still has its own picture - use a still picture there.');
  if (!s.live) return tr('This phone has no live wallpapers - use a still picture on the lock screen.');
  return tr('Not on your phone yet.');
}

/**
 * 0.9.9.9.9.9 (round 7, the owner: "a separate small icon near messages in main menu only for the lock screen wallpaper, and put
 * all the settings there, make the settings clear and neatly … select from all your decks, how much it should select word daily,
 * how should it show, 10 minutes each or everytime you turn off and on"): its own window, one question at a time - what to
 * show, from which decks, how many a day, when it changes - with today's words under them, then the one button that puts it
 * on the phone. The rarer ways (a still picture, the widget, turning it off) are folded under Other ways.
 */
export function openLockKanji() {
  const p = readPref();
  if (!p.decks?.length) p.decks = [p.deck || 'all'];
  p.count = countOf(p);
  const d = h('dialog', 'friend-dialog lkw-dialog') as HTMLDialogElement;
  d.setAttribute('aria-label', tr('Kanji on your lock screen'));
  const head = h('div', 'lkw-head');
  head.append(h('h3', '', tr('Kanji on your lock screen')), h('p', 'hint lkw-intro', tr('A kanji written in light, stroke by stroke, each time your screen comes on.')));
  const status = h('p', 'lkw-status', '', { role: 'status' });
  const sec = (title: string, ...kids: HTMLElement[]) => { const x = h('section', 'lkw-sec'); x.append(h('h4', 'lkw-h', tr(title)), ...kids); return x; };
  /** a choice that reads as a card: a ring, its name, a line under it */
  const choice = (name: string, sub: string, icon: string) => {
    const b = h('button', 'lkw-opt', undefined, { type: 'button', role: 'radio' }) as HTMLButtonElement;
    const ic = h('span', 'lkw-opt-ic', undefined, { 'aria-hidden': 'true' }); ic.innerHTML = icon;
    const txt = h('span', 'lkw-opt-t'); txt.append(h('b', '', tr(name)), h('small', '', tr(sub)));
    b.append(ic, txt, h('i', 'lkw-opt-dot', undefined, { 'aria-hidden': 'true' }));
    return b;
  };
  const SEAL = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 9.5h8M12 6.5v11M8.5 14.5h7"/></svg>';
  const CARDS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3.5" y="6" width="12" height="14" rx="2"/><path d="M8.5 3.5h10a2 2 0 0 1 2 2v12"/></svg>';
  const TIMER = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';
  const POWER = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 3v8"/><path d="M7 6.3a8 8 0 1 0 10 0"/></svg>';
  // 1. what
  const dayB = choice('Kanji of the day', 'The same kanji as everyone - a new one every day.', SEAL);
  const deckB = choice('Words from my decks', 'The words you are learning, written whole.', CARDS);
  const whatBox = h('div', 'lkw-opts', undefined, { role: 'radiogroup', 'aria-label': tr('What to show') });
  whatBox.append(dayB, deckB);
  // 2. which decks (all of them: the game's and your own)
  const deckList = h('div', 'lkw-decks', undefined, { role: 'group', 'aria-label': tr('Decks') });
  const deckRow = (id: string, name: string) => {
    const l = h('label', 'lkw-deck');
    const c = h('input', '', undefined, { type: 'checkbox', value: id }) as HTMLInputElement;
    c.checked = decksOf(p).includes(id);
    c.onchange = () => {
      const on = [...deckList.querySelectorAll<HTMLInputElement>('input:checked')].map((x) => x.value);
      if (!on.length) { c.checked = true; ui.toast(tr('Pick at least one deck')); return; }
      p.decks = on; draw();
    };
    l.append(c, h('span', 'lkw-deck-box', undefined, { 'aria-hidden': 'true' }), h('span', 'lkw-deck-n', name));
    return l;
  };
  for (const id of ['all', 'struggling', 'custom', 'ono'] as const) deckList.append(deckRow(id, tr(DECK_LABEL[id])));
  void api.userDecks().then((r) => { for (const x of r.decks) deckList.append(deckRow(`set:${x.id}`, x.name)); }).catch(() => { /* offline: the game's decks */ });
  const decksSec = sec('Decks', deckList);
  // 2b. 0.9.9.9.9.9 (round 10): which words - new, learning, learned, mastered (any of them; each with how many the decks have)
  const kindList = h('div', 'lkw-decks lkw-kinds', undefined, { role: 'group', 'aria-label': tr('Which words') });
  const KIND_LABEL: Record<WordKind, string> = { new: 'New', learning: 'Learning', learned: 'Learned', mastered: 'Mastered' };
  const kindN = new Map<WordKind, HTMLElement>();
  for (const k of WORD_KINDS) {
    const l = h('label', 'lkw-deck lkw-kind');
    l.dataset.kind = k;
    const c = h('input', '', undefined, { type: 'checkbox', value: k }) as HTMLInputElement;
    c.checked = kindsOf(p).includes(k);
    c.onchange = () => {
      const on = [...kindList.querySelectorAll<HTMLInputElement>('input:checked')].map((x) => x.value as WordKind);
      if (!on.length) { c.checked = true; ui.toast(tr('Pick at least one')); return; }
      p.kinds = on.length === WORD_KINDS.length ? undefined : on; draw();
    };
    const n = h('span', 'lkw-kind-n');
    kindN.set(k, n);
    l.append(c, h('span', 'lkw-deck-box', undefined, { 'aria-hidden': 'true' }), h('span', 'lkw-deck-n', tr(KIND_LABEL[k])), n);
    kindList.append(l);
  }
  const kindsSec = sec('Which words', kindList);
  // 3. how many a day
  const countSeg = h('div', 'seg lkw-count', undefined, { role: 'radiogroup', 'aria-label': tr('How many a day') });
  const countSec = sec('How many a day', countSeg);
  // 4. when it changes
  const tenB = choice('Every 10 minutes', 'The next one every ten minutes, round and round.', TIMER);
  const wakeB = choice('Each time the screen turns on', 'Turn your phone off and on - the next one.', POWER);
  const whenBox = h('div', 'lkw-opts', undefined, { role: 'radiogroup', 'aria-label': tr('When it changes') });
  whenBox.append(tenB, wakeB);
  const whenNote = h('p', 'hint lkw-note');
  const whenSec = sec('When it changes', whenBox, whenNote);
  // today's - 0.9.9.9.9.9 (round 9, the owner: "show a preview"; "there should be an update button if you want 10 new words"): at
  // the top, your phone's lock screen as it will look, with today's words under it - tap one to see it there - and New words
  const chips = h('div', 'lkw-chips', undefined, { lang: 'ja', role: 'group', 'aria-label': tr('Today') });
  const REFRESH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 20.5V16h-4.5"/></svg>';
  const newB = h('button', 'pill lkw-new', undefined, { type: 'button' }) as HTMLButtonElement;
  newB.innerHTML = REFRESH; newB.append(h('span', '', tr('New words')));
  const CHEV = (d: string) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const prevB = h('button', 'pill lkp-nav', undefined, { type: 'button', 'aria-label': tr('Previous'), title: tr('Previous') }) as HTMLButtonElement;
  const nextB = h('button', 'pill lkp-nav', undefined, { type: 'button', 'aria-label': tr('Next'), title: tr('Next') }) as HTMLButtonElement;
  prevB.innerHTML = CHEV('M15 5l-7 7 7 7'); nextB.innerHTML = CHEV('M9 5l7 7-7 7');
  const phoneBox = h('div', 'lkp-phone', undefined, { role: 'button', tabindex: '0', title: tr('Tap to write it again') });
  const stage = h('div', 'lkp-stage');
  stage.append(prevB, phoneBox, nextB);
  const counter = h('p', 'lkp-count hint');
  const todayHead = h('div', 'lkw-today-head');
  todayHead.append(h('h4', 'lkw-h', tr('Today')), newB);
  const todaySec = h('section', 'lkw-sec lkw-today');
  todaySec.append(todayHead, stage, counter, chips);
  // (round 4: an app from before the screen-on choice can't; round 5: one from before the ten a day is told to update)
  const turns = typeof bridge()?.lockKanjiTurns === 'function';
  const oldApp = h('div', 'lkw-old');
  const updB = h('button', 'pill', tr('Update the app'), { type: 'button' }) as HTMLButtonElement;
  updB.onclick = () => updateApp();
  oldApp.append(h('span', 'hint', tr('Needs the newest app')), updB);
  oldApp.hidden = turns && !sameVersionBehind();
  const steps = h('ol', 'lkw-steps');
  for (const x of ['Tap Set as wallpaper below. Your phone shows the kanji wallpaper.', 'Tap Set wallpaper (on some phones: Apply).', 'Choose Home screen and lock screen.']) steps.append(h('li', '', tr(x)));
  const go = h('button', 'big lkw-go', '', { type: 'button' }) as HTMLButtonElement;
  const acts = h('div', 'dlg-actions');
  acts.append(go);
  // other ways
  const more = h('details', 'lkw-more');
  more.append(h('summary', '', tr('Other ways')));
  const stillBox = h('div', 'lkw-way');
  const stillHint = h('p', 'hint', tr('Lock screen still shows its own picture? Some phones keep their own lock screen. A still picture of the kanji can go there instead - it replaces the lock screen picture.'));
  const stillB = h('button', 'pill', '', { type: 'button' }) as HTMLButtonElement;
  stillBox.append(stillHint, stillB);
  // 0.9.9.9.9.9 (round 2): the same kanji as a widget - on the home screen, and on lock screens that take widgets
  const widgetBox = h('div', 'lkw-way');
  const widgetHint = h('p', 'hint');
  const widgetB = h('button', 'pill', tr('Add the widget'), { type: 'button' }) as HTMLButtonElement;
  widgetBox.append(widgetHint, widgetB);
  widgetBox.hidden = typeof bridge()?.lockKanjiWidget !== 'function';
  const offBox = h('div', 'lkw-way');
  const off = h('button', 'pill danger', tr('Turn it off'), { type: 'button' }) as HTMLButtonElement;
  offBox.append(h('p', 'hint', tr('Take the kanji off your phone - choose another wallpaper.')), off);
  more.append(stillBox, widgetBox, offBox);
  d.append(head, status, todaySec, sec('What to show', whatBox), decksSec, kindsSec, countSec, whenSec, oldApp, steps, acts, more);

  // (round 9) the words shown today, the one in the preview, and what the preview needs to draw each
  let previewFor = '', pvList: string[] = [], pvAt = 0, pvLabel = '', pvTotal = 0;
  let pvRows = new Map<string, DeckRow>();
  const pvItems = new Map<string, Promise<Item | null>>();
  const itemOf = (w: string): Promise<Item | null> => {
    const k = `${p.mode}|${w}|${lang()}`;
    let got = pvItems.get(k);
    if (!got) {
      const row = pvRows.get(w);
      got = (p.mode === 'deck' ? (row ? wordItems([row], 1).then((x) => x[0] ?? null) : Promise.resolve(null))
        : Promise.all([itemsFor([w]), levels()]).then(([x, lv]) => (x[0] ? { ...x[0], level: lv.ofKanji(w) } : null))).catch(() => null);
      pvItems.set(k, got);
    }
    return got;
  };
  const showAt = async (i: number) => {
    if (!pvList.length) { phoneBox.replaceChildren(); stage.hidden = true; counter.textContent = ''; return; }
    stage.hidden = false;
    pvAt = (i + pvList.length) % pvList.length;
    chips.querySelectorAll('.lkw-chip').forEach((c, k) => { c.classList.toggle('on', k === pvAt); c.setAttribute('aria-pressed', String(k === pvAt)); });
    counter.textContent = `${pvAt + 1} / ${pvList.length}`;
    for (const b of [prevB, nextB]) b.style.visibility = pvList.length < 2 ? 'hidden' : ''; // (the phone stays in the middle)
    const w = pvList[pvAt], it = await itemOf(w);
    if (pvList[pvAt] !== w) return;
    if (!it) { phoneBox.replaceChildren(h('span', 'hint', tr('You\'re offline'))); return; }
    const svg = lockPreview(it, pvLabel, { ru: lang() === 'ru' });
    phoneBox.replaceChildren(svg);
    fitPreviewText(svg);
  };
  prevB.onclick = () => void showAt(pvAt - 1);
  nextB.onclick = () => void showAt(pvAt + 1);
  phoneBox.onclick = () => void showAt(pvAt); // (written again)
  phoneBox.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void showAt(pvAt); } };
  const preview = async () => {
    const key = JSON.stringify([p.mode, decksOf(p), countOf(p), p.turn, kindsOf(p), p.dayPlan?.seen.length ?? 0, p.dayPlan?.plan[0]?.[1][0] ?? '']);
    if (key === previewFor) return;
    previewFor = key;
    const was = pvList[pvAt];
    chips.replaceChildren(h('span', 'hint', tr('Getting it ready…')));
    try {
      let words: string[];
      if (p.mode === 'deck') {
        const { label, rows, counts } = await deckRows(decksOf(p), p);
        for (const [k, n] of kindN) n.textContent = String(counts[k]); // (round 10: how many of each the decks have)
        pvRows = new Map(rows.map((r) => [r.kanji, r]));
        pvLabel = label || tr('From your deck');
        pvTotal = rows.filter(onPhone).length;
        words = shownWords(rows, p, countOf(p));
      } else {
        pvLabel = tr('Kanji of the day');
        words = dayKanji(Object.keys(await loadKanji()), dayNumber(new Date()), countOf(p));
      }
      if (previewFor !== key) return;
      pvList = words;
      chips.replaceChildren(...(words.length ? words.map((w, i) => {
        const c = h('button', 'lkw-chip', w, { type: 'button', 'aria-pressed': 'false' }) as HTMLButtonElement;
        c.onclick = () => void showAt(i);
        return c;
      }) : [h('span', 'hint', noWords(p))]));
      // (New words: a deck's, while it has more than a day's)
      newB.hidden = p.mode !== 'deck' || !words.length;
      newB.disabled = pvTotal <= words.length;
      newB.title = tr(newB.disabled ? 'These decks have no other words yet' : 'Today\'s words have had their turn - the next ones in your decks');
      void showAt(Math.max(0, words.indexOf(was)));
    } catch { if (previewFor === key) { pvList = []; void showAt(0); chips.replaceChildren(h('span', 'hint', tr('You\'re offline'))); } }
  };
  // New words: today's count as had - the next ones in the decks' order, on the phone at once when it shows them
  newB.onclick = async () => {
    if (newB.disabled) return;
    newB.disabled = true; newB.classList.add('spin');
    try {
      p.dayPlan = newWordsToday(p.dayPlan, dayNumber(new Date()), pvList, planKey(p, countOf(p)));
      pvAt = 0; pvList = [];
      await preview();
      const s = phone();
      if (s?.mode === 'deck' && (s.home || s.still || !!s.widgets)) {
        const err = await send(p);
        ui.toast(err || tr('New words on your lock screen.'), err ? 5000 : 3000);
      } else writePref({ ...readPref(), dayPlan: p.dayPlan }); // (kept for when it goes on the phone)
    } finally { newB.classList.remove('spin'); newB.disabled = pvTotal <= pvList.length; }
  };
  const draw = () => {
    const s = phone();
    const deck = p.mode === 'deck';
    for (const [b, on] of [[dayB, !deck], [deckB, deck]] as const) { b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on); }
    decksSec.hidden = !deck;
    kindsSec.hidden = !deck; // (round 10)
    // how many: a deck's words, or the kanji of the day (one, or the first of that day's ten)
    const counts = deck ? DECK_COUNTS : DAY_COUNTS;
    if (!counts.includes(countOf(p))) p.count = deck ? DECK_KANJI : 1;
    countSec.querySelector('.lkw-h')!.textContent = tr(deck ? 'Words a day' : 'Kanji a day');
    countSeg.replaceChildren(...counts.map((n) => {
      const b = h('button', countOf(p) === n ? 'on' : '', String(n), { type: 'button', role: 'radio', 'aria-checked': String(countOf(p) === n) }) as HTMLButtonElement;
      b.onclick = () => { p.count = n; draw(); };
      return b;
    }));
    // when: one a day stays all day; more - every ten minutes or with the screen
    const one = !deck && countOf(p) === 1;
    const wake = turns && p.turn === 'wake';
    whenBox.hidden = one;
    for (const [b, on] of [[tenB, !wake], [wakeB, wake]] as const) { b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on); }
    wakeB.disabled = !turns;
    whenNote.textContent = one ? tr('One kanji all day - a new one at midnight.') : !turns ? tr('Each time the screen turns on needs the newest app.') : '';
    whenNote.hidden = !whenNote.textContent;
    status.textContent = statusText(s);
    status.classList.toggle('on', !!s && (s.home || s.still));
    const on = !!s && (s.home || s.still);
    steps.hidden = on || !s?.live;
    go.textContent = tr(on ? 'Save' : s?.live === false ? 'Use a still picture' : 'Set as wallpaper');
    stillBox.hidden = !s || s.lock && !s.still || !s.live;
    stillB.textContent = tr(s?.still ? 'Stop the still picture' : 'Use a still picture instead');
    widgetB.textContent = tr(s?.widgets ? 'Add another widget' : 'Add the widget');
    widgetHint.textContent = tr(s?.widgets ? 'The widget is on your phone. It shows the kanji you choose here.' : 'Or as a widget: the kanji with its meaning and readings on your home screen - and on your lock screen, on phones that allow widgets there.');
    offBox.hidden = !on;
    more.hidden = stillBox.hidden && widgetBox.hidden && offBox.hidden;
    void preview();
  };
  const busy = async (b: HTMLButtonElement, fn: () => Promise<void>) => {
    const was = b.textContent;
    b.disabled = true; b.textContent = tr('Getting it ready…');
    try { await fn(); } finally { b.disabled = false; b.textContent = was; draw(); }
  };
  dayB.onclick = () => { p.mode = 'day'; draw(); };
  deckB.onclick = () => { p.mode = 'deck'; draw(); };
  tenB.onclick = () => { p.turn = ''; draw(); };
  wakeB.onclick = () => { if (turns) { p.turn = 'wake'; draw(); } };
  go.onclick = () => void busy(go, async () => {
    const err = await send(p);
    if (err) { ui.toast(err, 5000); return; }
    const s = phone();
    if (s?.home || s?.still) { ui.toast(tr('Saved - your wallpaper shows it now.')); return; }
    if (s?.live === false) { bridge()?.lockKanjiStill?.(true); ui.toast(tr('The kanji is on your lock screen.')); return; }
    if (!bridge()?.lockKanjiOpen?.()) ui.toast(tr('Your phone could not open its wallpaper screen.'), 5000);
  });
  stillB.onclick = () => void busy(stillB, async () => {
    const s = phone();
    if (s?.still) { bridge()?.lockKanjiStill?.(false); ui.toast(tr('The still picture is off.')); return; }
    if (!s?.mode) { const err = await send(p); if (err) { ui.toast(err, 5000); return; } }
    bridge()?.lockKanjiStill?.(true);
    ui.toast(tr('The kanji is on your lock screen.'));
  });
  widgetB.onclick = () => void busy(widgetB, async () => {
    const err = await send(p); // (the widget shows what is chosen here)
    if (err) { ui.toast(err, 5000); return; }
    if (!bridge()?.lockKanjiWidget?.()) ui.toast(tr("Your phone can't add it from here: touch and hold your home screen, tap Widgets, then Kanji Wizards."), 7000);
  });
  off.onclick = () => {
    const s = phone();
    if (s?.still) bridge()?.lockKanjiStill?.(false);
    if (s?.home) { bridge()?.lockKanjiChooser?.(); ui.toast(tr('Choose another wallpaper - that turns this one off.'), 5000); }
    setTimeout(draw, 400);
  };
  // (back from the phone's wallpaper screen: where it is now)
  const back = () => { if (document.visibilityState === 'visible') setTimeout(draw, 300); };
  document.addEventListener('visibilitychange', back);
  d.addEventListener('close', () => { document.removeEventListener('visibilitychange', back); d.remove(); });
  document.body.append(d);
  draw();
  d.showModal();
}

/** (round 7) on an Android phone - the app, or a phone's browser (where it leads to the app) */
const onAndroid = () => !!bridge() || /Android|KanjiWizardsAndroid/i.test(navigator.userAgent);

export function initLockKanji() {
  const row = document.getElementById('lockKanjiRow'), btn = document.getElementById('lockKanjiBtn'), note = document.getElementById('lockKanjiNote');
  // 0.9.9.9.9.9 (round 7): the main menu's own button beside Messages - on Android phones (a computer has the Settings row,
  // which says it is for the Android app)
  const menuBtn = document.getElementById('lockBtn');
  if (menuBtn) {
    menuBtn.hidden = !onAndroid();
    menuBtn.onclick = () => { if (lockKanjiAvailable()) openLockKanji(); else btn?.click(); };
  }
  if (!row || !btn) return;
  row.hidden = false;
  // 0.9.9.9.9.9 (the owner: "mention that on settings that is it mobile only so that pc people wont confuse"): where it
  // can't be used, the row says why and leads to the app — "Get the app" on a computer or in a browser, "Update the app" in
  // an Android app from before it (both through the menu's app button, which knows how)
  if (!lockKanjiAvailable()) {
    const oldApp = !!bridge() || /KanjiWizardsAndroid/.test(navigator.userAgent);
    if (note) { note.textContent = tr(oldApp ? 'Needs the newest app' : 'Android app only'); note.hidden = false; }
    btn.textContent = tr(oldApp ? 'Update the app' : 'Get the app');
    btn.onclick = () => document.getElementById('appBtn')?.click();
    return;
  }
  btn.onclick = () => openLockKanji();
  // (once signed in and on the menu: the days ahead topped up, a deck's ten chosen again; round 8: once a day, not once a
  // session - the app is often left open for days - and when it comes back to the front on another day)
  let doneDay = -1;
  const again = () => { const today = dayNumber(new Date()); if (doneDay === today) return; doneDay = today; setTimeout(() => void refresh(), 5000); };
  ui.onScreen((s) => { if (s === 'menu') again(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && doneDay >= 0) again(); });
}
