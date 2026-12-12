// 0.9.9.9.9.8 (round 19, the owner: "there was a video where the kanjis play on your lock screen, is it possible for you to do
// it? like it will show the kanji of the day in your lock screen on mobile … let the user select either the kanji of the day,
// or 10 kanjis that will rotate every 10 minutes from your decks … think through how user turn the kanji on the lock screen
// on … if not then you need to instruct properly"): Settings → Kanji on your lock screen, in the Android app. The app has a
// live wallpaper (mobile/…/KanjiWallpaper.java) that writes a kanji in light, stroke by stroke, each time the screen comes
// on. This page sends it what to show — the kanji of the day for the next 30 days, or ten kanji from a deck (the ones being
// learned first, each for ten minutes) — and opens the phone's own screen for setting it: Android lets only the person
// apply a live wallpaper, so the steps are shown first. A lock screen that takes only pictures (some makers' own) can have a
// still picture of it instead, which the app puts there itself.
import { dayNumber, kanjiOfDay, kanjiOfDayTen } from '../shared/kanjiday';
import { sameVersionBehind, updateApp } from './appshell';
import { kun, loadKanji } from './kanjihelp';
import { strokesOfAll } from './strokes';
import { WORD_CELLS, fittedPoints, shortMeaning, wordShape } from '../shared/lockword';
import { lang, tr } from './i18n';
import { api, type DeckRow } from './api';
import { DECK_LABEL, deckChoices } from './decks';
import * as ui from './ui';

interface Bridge { lockKanjiSave?: (json: string) => boolean; lockKanjiState?: () => string; lockKanjiOpen?: () => boolean; lockKanjiChooser?: () => boolean; lockKanjiStill?: (on: boolean) => void; lockKanjiWidget?: () => boolean; lockKanjiTurns?: () => boolean; lockKanjiWords?: () => boolean }
const bridge = () => (window as { KWAndroid?: Bridge }).KWAndroid;
/** an Android app with the wallpaper in it (older apps don't have it) */
export const lockKanjiAvailable = () => typeof bridge()?.lockKanjiState === 'function';

interface PhoneState { mode: '' | 'day' | 'deck'; until: number; today: number; home: boolean; lock: boolean; still: boolean; live: boolean; /** (0.9.9.9.9.9 round 2) */ widgets?: number; pin?: boolean }
const phone = (): PhoneState | null => { try { return JSON.parse(bridge()?.lockKanjiState?.() ?? 'null') as PhoneState; } catch { return null; } };

/** your choice, kept on this phone: the mode, the deck, the day the deck's ten were last chosen, the language they're in —
 *  and (0.9.9.9.9.9 round 4) whether it changes each time the screen turns on ('wake') */
interface Pref { mode: 'day' | 'deck'; deck: string; at: number; lang: string; turn?: '' | 'wake'; v?: number; /** (round 6) a deck's words sent whole */ words?: boolean }
/** (0.9.9.9.9.9 round 5: what was sent is sent again once when this goes up - the kanji of the day as ten a day) */
const PREF_V = 2;
const PREF = 'kw:lockKanji';
const readPref = (): Pref => { try { return { mode: 'day', deck: 'all', at: 0, lang: '', ...(JSON.parse(localStorage.getItem(PREF) ?? '{}') as Partial<Pref>) }; } catch { return { mode: 'day', deck: 'all', at: 0, lang: '' }; } };
const writePref = (p: Pref) => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* private mode */ } };

/** the days of kanji of the day sent at once (the wallpaper needs nothing else until they run out) */
const DAYS = 30;
/** (0.9.9.9.9.9 round 5) the days sent at once when it changes with the screen - ten kanji each */
const WAKE_DAYS = 16;
/** a deck's kanji, each shown for ten minutes */
const DECK_KANJI = 10;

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
  const [info, strokes] = await Promise.all([loadKanji(), strokesOfAll(chars)]);
  const ru = lang() === 'ru';
  return chars.map((ch) => {
    const [en = '', rus = '', on = '', kn = ''] = info[ch] ?? [];
    const s = strokes.get(ch);
    return { ch, mean: (ru && rus ? rus : en).split(',')[0].trim(), on: on.split('、').slice(0, 2).join('、'), kun: kn ? kun(kn.split('、').slice(0, 2).join('、')) : '', pts: s ? fittedPoints(s, 68) : [] };
  });
}

async function dayData(wake: boolean) {
  const keys = Object.keys(await loadKanji());
  const today = dayNumber(new Date());
  const days = Array.from({ length: wake ? WAKE_DAYS : DAYS }, (_, i) => today + i);
  // (0.9.9.9.9.9 round 5: changing with the screen - each day's ten, the kanji of the day first; the app goes round them)
  const plan = days.flatMap((d) => (wake ? kanjiOfDayTen(keys, d) : [kanjiOfDay(keys, d)]).map((ch) => ({ ch, day: d })));
  const [items, lv] = await Promise.all([itemsFor(plan.map((x) => x.ch)), levels()]);
  return { mode: 'day', lang: lang(), label: '', items: items.map((it, i) => ({ ...it, day: plan[i].day, level: lv.ofKanji(it.ch) }))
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

/** a deck's words with a kanji in them, at most WORD_CELLS long, as the app writes them */
async function wordItems(rows: DeckRow[]): Promise<Item[]> {
  const pick = rows.filter((w) => HAN.test(w.kanji) && [...w.kanji].length <= WORD_CELLS).slice(0, DECK_KANJI);
  const [strokes, lv] = await Promise.all([strokesOfAll(pick.flatMap((w) => [...w.kanji])), levels()]);
  // (in Russian: the dictionary's meaning, where it has one)
  let ruMeaning: (w: DeckRow) => string | null = () => null;
  if (lang() === 'ru') {
    try {
      const { dictionary, ruOf } = await import('./dictui');
      const d = await dictionary();
      ruMeaning = (w) => { const hit = d.search(w.kanji, 8).find((x) => x.kanji.includes(w.kanji)); return hit ? ruOf(hit)?.[0] ?? null : null; };
    } catch { /* (the English one) */ }
  }
  return pick.map((w) => ({
    kind: 'word', ch: w.kanji, mean: shortMeaning(ruMeaning(w) ?? w.meaning), on: '', kun: '', wordRead: w.reading,
    level: lv.ofWord(w.vocabId) || (JLPT.includes(w.level) ? w.level : ''),
    ...wordShape([...w.kanji], (c) => strokes.get(c)),
  }));
}

/** a deck's ten: the words being learned first, then the ones due soonest (round 6: whole; before, the kanji of them) */
async function deckData(deck: string) {
  const set = deck.startsWith('set:');
  const r: { name?: string; words: DeckRow[] } = set ? await api.userDeckWords(deck.slice(4)) : await api.deckWords(deck as keyof typeof DECK_LABEL);
  const label = set ? r.name ?? '' : tr(DECK_LABEL[deck as keyof typeof DECK_LABEL] ?? 'All spells');
  const learning = (w: DeckRow) => (w.state === 'learning' || w.state === 'relearning' ? 0 : 1);
  const rows = [...r.words].sort((a, b) => learning(a) - learning(b) || (a.due || Infinity) - (b.due || Infinity));
  if (wordsOn()) return { mode: 'deck', lang: lang(), label, items: await wordItems(rows) };
  const info = await loadKanji();
  const from = new Map<string, DeckRow>();
  for (const w of rows) for (const c of w.kanji) if (HAN.test(c) && c !== '々' && info[c] && !from.has(c)) from.set(c, w);
  const chars = [...from.keys()].slice(0, DECK_KANJI);
  const [items, lv] = await Promise.all([itemsFor(chars), levels()]);
  return { mode: 'deck', lang: lang(), label, items: items.map((it) => { const w = from.get(it.ch)!; return { ...it, word: w.kanji === it.ch ? '' : w.kanji, wordRead: w.kanji === it.ch ? '' : w.reading, level: lv.ofWord(w.vocabId) || lv.ofKanji(it.ch) }; }) };
}

/** made and sent to the app; '' when it worked, else why not */
async function send(p: Pref): Promise<string> {
  try {
    const data = { ...(p.mode === 'deck' ? await deckData(p.deck) : await dayData(p.turn === 'wake')), turn: p.turn === 'wake' ? 'wake' : '' };
    if (!data.items.length) return tr('That deck has no kanji yet - add some words to it first.');
    if (!bridge()?.lockKanjiSave?.(JSON.stringify(data))) return tr('The app could not save it.');
    writePref({ ...p, at: dayNumber(new Date()), lang: lang(), v: PREF_V, words: wordsOn() });
    return '';
  } catch (e) { return (e as Error).message || tr('You\'re offline'); }
}

/** at each start of the app: the days ahead topped up, a deck's ten chosen again each day, in the game's language */
// (0.9.9.9.9.9 round 2: a widget added from the phone's own widget list, before anything was chosen, gets the kanji of the day)
async function refresh() {
  const s = phone();
  if (!s?.mode && !s?.widgets) return;
  const p = readPref(), today = dayNumber(new Date()), mode = s.mode || p.mode;
  // (round 6: an app updated to one that shows words whole gets the deck's words at once)
  const stale = !s.mode || p.lang !== lang() || (p.v ?? 0) < PREF_V || (mode === 'day' ? s.until < today + 10 : p.at !== today || !!p.words !== wordsOn());
  if (stale) await send({ ...p, mode });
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

export function openLockKanji() {
  const p = readPref();
  const d = h('dialog', 'friend-dialog lk-dialog') as HTMLDialogElement;
  const box = h('div', 'lk');
  const mode = h('div', 'seg lk-mode', undefined, { role: 'group', 'aria-label': tr('What to show') });
  const dayB = h('button', '', tr('Kanji of the day'), { type: 'button' }), deckB = h('button', '', tr('From a deck'), { type: 'button' });
  mode.append(dayB, deckB);
  const deckRow = h('label', 'lk-deck', tr('Deck'));
  const sel = h('select', '', undefined, { 'aria-label': tr('Deck') }) as HTMLSelectElement;
  deckChoices(sel, ['all', 'struggling']);
  deckRow.append(sel);
  const what = h('p', 'hint lk-what');
  // 0.9.9.9.9.9 (round 4, the owner: "is it possible for the kanji to change every time you turn your phone off and on"): yes —
  // the live wallpaper's next kanji each time the screen has been off (a still picture and the widget keep their own times)
  const wakeRow = h('label', 'toggle-row lk-wake');
  const wakeBox = h('input', '', undefined, { type: 'checkbox' }) as HTMLInputElement;
  wakeRow.append(wakeBox, h('span', '', tr('A new kanji each time the screen turns on')));
  wakeBox.onchange = () => { p.turn = wakeBox.checked ? 'wake' : ''; draw(); };
  const status = h('p', 'lk-status');
  const steps = h('ol', 'lk-steps');
  for (const s of ['Tap Set as wallpaper below. Your phone shows the kanji wallpaper.', 'Tap Set wallpaper (on some phones: Apply).', 'Choose Home screen and lock screen.']) steps.append(h('li', '', tr(s)));
  const go = h('button', 'big', '', { type: 'button' }) as HTMLButtonElement;
  const close = h('button', 'big alt', tr('Close'), { type: 'button' }) as HTMLButtonElement;
  const acts = h('div', 'fb-actions');
  acts.append(go, close);
  const stillBox = h('div', 'lk-still');
  const stillHint = h('p', 'hint', tr('Lock screen still shows its own picture? Some phones keep their own lock screen. A still picture of the kanji can go there instead - it replaces the lock screen picture.'));
  const stillB = h('button', 'pill', '', { type: 'button' }) as HTMLButtonElement;
  stillBox.append(stillHint, stillB);
  const off = h('button', 'link lk-off', tr('Turn it off'), { type: 'button' }) as HTMLButtonElement;
  // 0.9.9.9.9.9 (round 2, the owner: "can't we do the lock screen widget as well?"): the same kanji as a widget — on the home
  // screen, and on the lock screen on phones that allow widgets there (only an app from this version has it)
  const widgetBox = h('div', 'lk-widget');
  const widgetHint = h('p', 'hint', tr('Or as a widget: the kanji with its meaning and readings on your home screen - and on your lock screen, on phones that allow widgets there.'));
  const widgetB = h('button', 'pill', tr('Add the widget'), { type: 'button' }) as HTMLButtonElement;
  widgetBox.append(widgetHint, widgetB);
  widgetBox.hidden = typeof bridge()?.lockKanjiWidget !== 'function';
  // (0.9.9.9.9.9 round 4: only an app that can - one made earlier this version would ignore it)
  const turns = typeof bridge()?.lockKanjiTurns === 'function';
  wakeBox.disabled = !turns;
  // (round 5, the owner: "you need to release a new apk and an update button if needed"): an app built before the ten a day
  // shows the choice too, with the way to the new one, instead of hiding it
  const oldApp = h('div', 'lk-old');
  const updB = h('button', 'pill', tr('Update the app'), { type: 'button' }) as HTMLButtonElement;
  updB.onclick = () => updateApp();
  oldApp.append(h('span', 'hint', tr('Needs the newest app')), updB);
  oldApp.hidden = turns && !sameVersionBehind();
  box.append(h('h3', '', tr('Kanji on your lock screen')), h('p', 'hint', tr('A kanji written in light, stroke by stroke, each time your screen comes on.')), mode, deckRow, what, wakeRow, oldApp, status, steps, acts, stillBox, widgetBox, off);
  d.append(box);

  const draw = () => {
    const s = phone();
    dayB.setAttribute('aria-selected', String(p.mode === 'day')); dayB.classList.toggle('on', p.mode === 'day');
    deckB.setAttribute('aria-selected', String(p.mode === 'deck')); deckB.classList.toggle('on', p.mode === 'deck');
    deckRow.hidden = p.mode !== 'deck';
    const wake = turns && p.turn === 'wake';
    wakeBox.checked = wake;
    // (round 6: an app that shows words whole - the deck's ten words, not their kanji one by one)
    what.textContent = tr(p.mode === 'deck'
      ? wordsOn()
        ? (wake ? 'Ten words from the deck, written whole - the ones you are learning first. The next one each time your screen turns on.' : 'Ten words from the deck, written whole - the ones you are learning first. Each one stays for 10 minutes, then the next.')
        : (wake ? 'Ten kanji from the deck - the words you are learning first. The next one each time your screen turns on.' : 'Ten kanji from the deck - the words you are learning first. Each one stays for 10 minutes, then the next.')
      : (wake ? 'Ten kanji a day - the next one each time your screen turns on, the kanji of the day first. None twice in 100 days.' : 'A new kanji every day - the same one as everyone\'s, and none twice in 1000 days.'));
    status.textContent = statusText(s);
    const on = !!s && (s.home || s.still);
    steps.hidden = on || !s?.live;
    go.textContent = tr(on ? 'Save' : s?.live === false ? 'Use a still picture' : 'Set as wallpaper');
    stillBox.hidden = !s || s.lock && !s.still || !s.live;
    stillB.textContent = tr(s?.still ? 'Stop the still picture' : 'Use a still picture instead');
    widgetB.textContent = tr(s?.widgets ? 'Add another widget' : 'Add the widget');
    widgetHint.textContent = tr(s?.widgets ? 'The widget is on your phone. It shows the kanji you choose here.' : 'Or as a widget: the kanji with its meaning and readings on your home screen - and on your lock screen, on phones that allow widgets there.');
    off.hidden = !on;
  };
  const busy = async (b: HTMLButtonElement, fn: () => Promise<void>) => {
    const was = b.textContent;
    b.disabled = true; b.textContent = tr('Getting it ready…');
    try { await fn(); } finally { b.disabled = false; b.textContent = was; draw(); }
  };
  dayB.onclick = () => { p.mode = 'day'; draw(); };
  deckB.onclick = () => { p.mode = 'deck'; draw(); };
  sel.onchange = () => { p.deck = sel.value; };
  setTimeout(() => { if ([...sel.options].some((o) => o.value === p.deck)) sel.value = p.deck; }, 600); // (your decks come in a moment later)
  go.onclick = () => void busy(go, async () => {
    if (p.mode === 'deck') p.deck = sel.value || p.deck;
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
    if (p.mode === 'deck') p.deck = sel.value || p.deck;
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
  close.onclick = () => d.close();
  // (back from the phone's wallpaper screen: where it is now)
  const back = () => { if (document.visibilityState === 'visible') setTimeout(draw, 300); };
  document.addEventListener('visibilitychange', back);
  d.addEventListener('close', () => { document.removeEventListener('visibilitychange', back); d.remove(); });
  document.body.append(d);
  draw();
  d.showModal();
}

export function initLockKanji() {
  const row = document.getElementById('lockKanjiRow'), btn = document.getElementById('lockKanjiBtn'), note = document.getElementById('lockKanjiNote');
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
  // (once signed in and on the menu: the days ahead topped up, a deck's ten chosen again)
  let done = false;
  ui.onScreen((s) => { if (s !== 'menu' || done) return; done = true; setTimeout(() => void refresh(), 5000); });
}
