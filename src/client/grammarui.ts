// 0.9.9.9.9.6 (round 4): Grammar — the JLPT grammar, lesson by lesson. Master Fumi explains each point (what it
// means, how it is formed and used, examples with furigana — each kanji tappable, each sentence spoken), then asks its
// questions; all but one right and the lesson is passed (kept on your account). Levels N5 → N1.
import { filledQuestion, grammarById, patternFurigana, GRAMMAR_LEVELS, passMark, plainJp, shuffled, type GrammarLevel, type GrammarPoint, type Tr } from '../shared/grammar';
import { GRAMMAR_LESSONS, drillOf, formulasOf, lessonOfPoint, lessonPassed, lessonsOf, mixedOrder, pointOfChoice, quizSize, buildOf, type GrammarLesson } from '../shared/grammarlessons';
import { grammarHaystack, normSearch } from '../shared/grammarsearch';
import { FUMI_LINES, fumiClip, fumiLessonLine, grammarClip, parseLine } from '../shared/chesslines';
import { api } from './api';
import * as audio from './audio';
import { lang, tr } from './i18n';
import { wordsTappable } from './kanjihelp';
import { guideEl, guideMood, typeText } from './tutorguide';
import * as ui from './ui';
import { playClip, say as sayWord } from './voice';
import { celebrate } from './achievements';
import { tasksChanged } from './dailytasks';
import { pieceDrag } from './piecedrag';
import { placeChildren } from './keyed';
import { grammarPath } from './grammarpath';
import { levelCheck } from './grammarplace';
import { innerBack } from './nav';
// 0.9.9.9.9.6 (round 7): Master Fumi speaks (a few words in Japanese, an old sage's voice) and every example and
// question is read by a recorded voice (VOICEVOX); the device's voice if a recording can't play
const fumiSays = (k: keyof typeof FUMI_LINES) => playClip(fumiClip(FUMI_LINES[k]), () => sayWord(plainJp(FUMI_LINES[k], true)));
const readOut = (jp: string) => playClip(grammarClip(jp), () => sayWord(plainJp(jp, true)));

const $ = ui.$;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const t = (x: { en: string; ru: string }) => (lang() === 'ru' ? x.ru : x.en);

// 0.9.9.9.9.9 (round 10, the owner: "i got N2 in my grammar level check on my admin account, then i wanted to test how guest
// works … i had my admin account level there"): what this device keeps of your grammar - the lessons passed, the level check's
// level - is kept per account. It was one copy for whoever signed in, and an account the server had no level for was even
// given this device's (sent to the server as its own). The old shared copy is dropped: the server has each account's.
let who = '';
const KEY = () => `kb:grammar:${who}`;
const PLACED_KEY = () => `kb:grammarPlaced:${who}`;
try { localStorage.removeItem('kb:grammar'); localStorage.removeItem('kb:grammarPlaced'); } catch { /* private mode */ }
const readPassed = () => new Set<string>((() => { try { return who ? JSON.parse(localStorage.getItem(KEY()) ?? '[]') as string[] : []; } catch { return []; } })());
const readPlaced = (): GrammarLevel | undefined => { try { const v = who ? localStorage.getItem(PLACED_KEY()) : null; return v && (GRAMMAR_LEVELS as string[]).includes(v) ? (v as GrammarLevel) : undefined; } catch { return undefined; } };

let level: GrammarLevel = 'N5';
let passed = readPassed();
const keep = () => { try { if (who) localStorage.setItem(KEY(), JSON.stringify([...passed])); } catch { /* private mode */ } };
// 0.9.9.9.9.9 (round 6): the level check's level (grammarplace.ts) - the levels below it count as known. undefined: not heard
// from the server yet (the check isn't offered until it has answered), null: never taken
let placed: GrammarLevel | null | undefined = readPlaced();
let levelPicked = false; // (a tab pressed this visit: the path stays on it)
const setPlaced = (l: GrammarLevel | null) => { placed = l; try { if (!who) return; if (l) localStorage.setItem(PLACED_KEY(), l); else localStorage.removeItem(PLACED_KEY()); } catch { /* private mode */ } };
/** main.ts: who is signed in - their own lessons and level from now on */
export function setGrammarUser(id: string) {
  if (id === who) return;
  who = id;
  passed = readPassed(); placed = readPlaced(); levelPicked = false; level = 'N5';
}
/** the topics passed, and those of the levels below the level check's */
function known(): Set<string> {
  const k = new Set(passed);
  const below = placed ? GRAMMAR_LEVELS.slice(0, GRAMMAR_LEVELS.indexOf(placed)) : [];
  for (const l of below) for (const lesson of lessonsOf(l)) for (const p of lesson.points) k.add(p.id);
  return k;
}

let searchWired = false;
export function openGrammar() {
  returnTo = null; // (from the menu: back to the menu — 0.9.9.9.9.8)
  $('grammarBack').textContent = tr('← Menu');
  ui.show('grammar');
  if (!searchWired) { searchWired = true; // (0.9.9.9.9.7 round 4: the dictionary is the side panel's, as on the other pages)
    let t = 0; ($('grammarSearch') as HTMLInputElement).oninput = () => { clearTimeout(t); t = window.setTimeout(showList, 120); }; }
  if (placed && !levelPicked) level = placed;
  showList();
  const asked = who;
  void api.grammarPassed().then((r) => {
    if (asked !== who) return; // (round 10: another account by now)
    for (const id of r.passed) passed.add(id);
    keep();
    // (the server's level; one taken while it couldn't be reached is sent now)
    if (r.placed) setPlaced(r.placed);
    else if (placed) void api.placeGrammar(placed).catch(() => { /* later */ });
    else setPlaced(null);
    if (placed && !levelPicked) level = placed;
    if (!$('grammarList').hidden) showList();
  }).catch(() => { /* offline: what this device knows */ });
}

/** a Japanese line with furigana, each kanji tappable */
/** 0.9.9.9.9.7 (round 4): a grammar pattern with furigana over its kanji (in buttons and headings: not tappable) */
// 0.9.9.9.9.8 (round 12: a sweep of the Russian game found them in English): the notes in some patterns' names —
// 〜に (time, place of being) — in Russian
const PATTERN_NOTE_RU: Record<string, string> = {
  'time, place of being': 'время, где находится', 'place of an action, means': 'место действия, способ', direction: 'направление',
  because: 'потому что', but: 'но', 'and then': 'и потом', 'adjectives joined': 'прилагательные вместе', 'plain forms': 'простые формы',
  'past of adjectives': 'прошедшее прилагательных', 'whenever, if': 'всегда когда, если', can: 'мочь', 'looks like': 'выглядит как',
  'I hear': 'говорят', passive: 'страдательный залог', 'make / let': 'заставить / позволить', 'so that': 'чтобы',
  'embedded questions': 'вопрос внутри предложения', keigo: 'кэйго', without: 'без', 'command form': 'повелительная форма',
  // (0.9.9.9.9.9 round 8: the points from Minna no Nihongo)
  counting: 'счёт', 'a cause': 'причина', adverbs: 'наречия', 'verb pairs': 'пары глаголов', 'a verb before a noun': 'глагол перед существительным',
};
/** a pattern's name as shown: its note in Russian when the game is */
export const patternName = (p: string) => (lang() === 'ru' ? p.replace(/\(([^)]*[A-Za-z][^)]*)\)/g, (m, x: string) => (PATTERN_NOTE_RU[x] ? `(${PATTERN_NOTE_RU[x]})` : m)).replace(/-adjectives\b/g, '-прилагательные') : p);
export function patternEl(tag: 'b' | 'div' | 'span', cls: string, pattern: string): HTMLElement {
  const el = h(tag, cls, undefined, { lang: 'ja' });
  // (round 12: a note in Russian or English — "(время, где находится)" — in the game's own letters: the Japanese font drew
  // Cyrillic full width, a letter at a time)
  const name = patternName(pattern), at = name.search(/\s*\([^)]*[A-Za-zА-Яа-яЁё][^)]*\)\s*$/);
  const jp = at > 0 ? name.slice(0, at) : name;
  for (const part of parseLine(patternFurigana(jp))) {
    if (!part.reading) { el.append(part.text); continue; }
    const r = h('ruby');
    r.append(part.text, h('rt', '', part.reading));
    el.append(r);
  }
  if (at > 0) el.append(' ', h('span', 'pat-note', name.slice(at).trim(), { lang: lang() }));
  return el;
}
export function jpLine(s: string, cls = 'gr-jp'): HTMLElement {
  // (0.9.9.9.9.7: a word with its reading over it, tapped, opens the whole word — it split 勉強 into 勉 and 強 — and its
  // kanji from there)
  const p = h('p', cls, undefined, { lang: 'ja' });
  for (const part of parseLine(s)) {
    if (!part.reading) { p.append(part.text); continue; }
    const r = h('ruby');
    r.append(part.text, h('rt', '', part.reading));
    p.append(r);
  }
  wordsTappable(p);
  return p;
}

// ── 0.9.9.9.9.8 (round 10, the owner: "too many lessons per level … combine the lessons we can … formula for grammar,
// examples and then make a user write the sentence with suggested words … at the end 3 questions per each topic"): the
// list is of lessons (grammarlessons.ts: two to four points that belong together); a lesson takes each point in turn —
// its formula, how it is used, examples, then the sentence built from its pieces — and ends with every point's questions.
// A point is passed with all but one of its questions right (as before, kept on the account); the lesson, with all of them.
const lessonState = (l: GrammarLesson, have: ReadonlySet<string> = passed) => { const n = l.points.filter((p) => have.has(p.id)).length; return { n, all: n === l.points.length }; };

// 0.9.9.9.9.9 (round 7): Back (the navigation's and the phone's) in a lesson, its questions or the level check - one step: to
// the lessons, or to the page the lesson was opened from (it went to the main menu)
innerBack('grammar', () => {
  if ($('grammarLesson').hidden) return false;
  const r = takeGrammarReturn();
  if (r) r.back(); else { showList(); window.scrollTo({ top: 0 }); }
  return true;
});
function showList() {
  $('grammarList').hidden = false; $('grammarLesson').hidden = true;
  const have = known();
  $('grammarLevels').replaceChildren(...GRAMMAR_LEVELS.map((l) => {
    const n = lessonsOf(l).length;
    const b = h('button', `word-tab${l === level ? ' on' : ''}`, l, { type: 'button', role: 'tab', 'aria-selected': String(l === level) }) as HTMLButtonElement;
    b.dataset.level = l;
    if (!n) { b.disabled = true; b.title = tr('Coming soon'); b.append(h('small', 'gr-soon', tr('soon'))); }
    b.onclick = () => { level = l; levelPicked = true; showList(); };
    return b;
  }));
  // (0.9.9.9.9.7) a search: every level's lessons with a point that matches, each with its level; empty: this level's list
  const q = normSearch(($('grammarSearch') as HTMLInputElement).value);
  const searching = q.length > 0;
  $('grammarLevels').hidden = searching;
  const list = searching ? GRAMMAR_LESSONS.filter((l) => l.points.some((g) => grammarHaystack(g).includes(q))) : lessonsOf(level);
  const done = list.filter((l) => lessonPassed(l, have)).length;
  $('grammarProg').textContent = tr(`${done} of ${list.length} lessons passed`);
  ($('grammarBar') as HTMLElement).style.width = `${list.length ? (done / list.length) * 100 : 0}%`;
  $('grammarCheck').replaceChildren(...(searching ? [] : checkCard()));
  // 0.9.9.9.9.9 (round 6): a level is an ink path of its lessons (grammarpath.ts); a search still lists what it found
  const items = $('grammarItems');
  items.classList.toggle('gr-pathbox', !searching);
  items.dataset.level = level;
  if (!searching) {
    const nextLevel = GRAMMAR_LEVELS[GRAMMAR_LEVELS.indexOf(level) + 1];
    items.replaceChildren(grammarPath({
      lessons: list, known: have, tr,
      title: (l) => t(l.title),
      patterns: (l) => { const s = h('span', 'gr-pats'); for (const g of l.points) s.append(patternEl('span', `gr-chip${have.has(g.id) ? ' done' : ''}`, g.pattern)); return s; },
      open: (l) => openLesson(l),
      gate: nextLevel && lessonsOf(nextLevel).length ? { label: nextLevel, sub: tr('Next level'), go: () => { level = nextLevel; levelPicked = true; showList(); window.scrollTo({ top: 0, behavior: 'smooth' }); } } : undefined,
    }));
    return;
  }
  items.replaceChildren(...list.map((l, i) => {
    const st = lessonState(l, have);
    const b = h('button', `gr-item gr-lessonitem${st.all ? ' passed' : ''}`, undefined, { type: 'button' });
    const pats = h('span', 'gr-pats');
    for (const g of l.points) { const c = patternEl('span', `gr-chip${have.has(g.id) ? ' done' : ''}`, g.pattern); pats.append(c); }
    b.append(h('span', 'gr-n', searching ? l.level : String(i + 1)), h('b', 'gr-title', t(l.title)), pats,
      h('span', 'gr-state', st.all ? tr('Passed') : st.n ? `${st.n} / ${l.points.length}` : tr('Learn')));
    b.onclick = () => openLesson(l);
    return b;
  }));
}

/**
 * 0.9.9.9.9.9 (round 6): above the path - the first time (no check taken, nothing passed) the offer of the level check; after
 * it, where it placed you and a button to take it again
 */
function checkCard(): HTMLElement[] {
  if (placed === undefined) return [];
  const take = h('button', placed === null && !passed.size ? 'big' : 'pill gpath-retake', tr(placed === null ? 'Take the level check' : 'Level check again'), { type: 'button' });
  take.onclick = () => startCheck();
  if (placed === null && !passed.size) {
    const card = h('div', 'gpath-intro');
    const scratch = h('button', 'pill', tr('Start from N5'), { type: 'button' });
    scratch.onclick = () => { setPlaced('N5'); void api.placeGrammar('N5').catch(() => { /* later */ }); level = 'N5'; showList(); };
    const btns = h('div', 'gpath-intro-btns');
    btns.append(scratch, take);
    card.append(h('b', 'gpath-intro-t', tr('Find your level first')),
      h('p', 'gpath-intro-p', tr('A few questions from each level, N5 first - about two minutes. The levels you already know are marked as passed, so you start where it is new.')), btns);
    return [card];
  }
  const row = h('div', 'gpath-placed');
  if (placed && placed !== 'N5') row.append(h('span', 'gpath-placed-t', tr(`Level check: ${placed} - the levels below count as known`)));
  row.append(take);
  return [row];
}
function startCheck() {
  $('grammarList').hidden = true;
  const box = $('grammarLesson');
  box.hidden = false;
  levelCheck({
    box, jpLine,
    done: (at) => { setPlaced(at); void api.placeGrammar(at).catch(() => { /* offline: kept here, sent later */ }); level = at; levelPicked = true; showList(); window.scrollTo({ top: 0 }); },
    leave: () => showList(),
  });
}

// (what a search looks in - the pattern, its reading in kana and romaji, its meanings: src/shared/grammarsearch.ts)
/** 0.9.9.9.9.7 (round 3): straight into one lesson (a song's grammar) */
/**
 * 0.9.9.9.9.8 (the owner: "when you press lesson from song lyrics grammar … if you press back, it should return you to
 * your song lyrics music menu"): a lesson opened from another page (`from`) goes back there — its own button says
 * where, and Back (the page's and the navigation's) returns to it
 */
let returnTo: { label: string; back: () => void } | null = null;
export function takeGrammarReturn() { const r = returnTo; returnTo = null; $('grammarBack').textContent = tr('← Menu'); return r; }
/** (round 10) a grammar point's lesson, opened at that point */
export function openGrammarLesson(id: string, from?: { label: string; back: () => void }) {
  const l = lessonOfPoint(id);
  openGrammar();
  returnTo = from ?? null;
  $('grammarBack').textContent = from ? `← ${tr(from.label)}` : tr('← Menu');
  if (l) { level = l.level; openLesson(l, Math.max(0, l.points.findIndex((p) => p.id === id))); }
}

/** the steps across the top: a dot for each point, then the questions */
/**
 * (round 12, the owner: "you cant study lets say kara made unless you do ga arimasu … you should be able to study any grammar
 * at any time") each step is a button: any topic, or the questions, straight away. `go(i)`: topic i; the questions at the end.
 */
function stepsEl(l: GrammarLesson, at: number, go: (i: number) => void): HTMLElement {
  const s = h('ol', 'gr-steps', undefined, { 'aria-label': tr('Lesson steps') });
  l.points.forEach((g, i) => {
    const li = h('li', `${i < at ? 'done' : i === at ? 'on' : ''}${passed.has(g.id) ? ' passed' : ''}`);
    const b = h('button', 'gr-stepbtn', undefined, { type: 'button', 'aria-current': String(i === at) }) as HTMLButtonElement;
    b.append(patternEl('span', 'gr-steppat', g.pattern));
    b.onclick = () => { if (i !== at) go(i); };
    li.append(b);
    s.append(li);
  });
  const q = h('li', `gr-stepq${at >= l.points.length ? ' on' : ''}`);
  const qb = h('button', 'gr-stepbtn', tr('Questions'), { type: 'button' }) as HTMLButtonElement;
  qb.onclick = () => { if (at < l.points.length) go(l.points.length); };
  q.append(qb);
  s.append(q);
  // (round 12: on a phone the row scrolls sideways — the step you are on is brought into view)
  requestAnimationFrame(() => {
    const on = s.querySelector<HTMLElement>('li.on');
    if (!on || s.scrollWidth <= s.clientWidth) return;
    const a = s.getBoundingClientRect(), b = on.getBoundingClientRect();
    s.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
  });
  return s;
}

/** the formula: the slots (what you put in) and the fixed part — one line for each way of saying it */
function formulaEl(pattern: string): HTMLElement {
  const box = h('div', 'gr-formula', undefined, { lang: 'ja' });
  for (const f of formulasOf(pattern)) {
    const line = h('div', 'gr-fline');
    f.forEach((p, k) => {
      if (k) line.append(h('span', 'gr-plus', '+', { 'aria-hidden': 'true' }));
      if (p.slot) line.append(h('span', 'gr-slot', p.text));
      else line.append(patternEl('span', 'gr-fixed', p.text));
    });
    box.append(line);
  }
  return box;
}

/** a piece of a sentence, its kanji with their readings over them */
function tileEl(markup: string): HTMLButtonElement {
  const b = h('button', 'gr-tile', undefined, { type: 'button', lang: 'ja' }) as HTMLButtonElement;
  for (const part of parseLine(markup)) {
    if (!part.reading) { b.append(part.text); continue; }
    const r = h('ruby'); r.append(part.text, h('rt', '', part.reading)); b.append(r);
  }
  return b;
}

/**
 * the sentence to build for a point, its translation the prompt — 0.9.9.9.9.9 (round 3, the owner: "it should be a new
 * sentence which is not shown yet, and it should also explain why it was that way"): no longer the first example (it was
 * right there above it) but the sentence grammarbuild.ts names, with why it goes that way
 */
function buildTask(g: GrammarPoint): BuildTask | null {
  const b = buildOf(g);
  // (round 12: not a sentence with an English hint in it — 見ない。（not watching） — the hint fell into the pieces)
  if (!b || /[A-Za-z]/.test(plainJp(b.jp))) return null;
  return { jp: b.jp, tiles: b.tiles, prompt: t(b.tr), why: t(b.why) };
}
interface BuildTask { jp: string; tiles: string[]; prompt: string; why: string }
/**
 * "Build the sentence": the pieces shuffled below, put into the line above; Check says right or wrong — wrong, the pieces
 * stay to try again, and the answer can be shown. `done` when it's right or shown.
 * 0.9.9.9.9.9 (round 6, the owner: "the green lines after each word are weird … like in duolingo where you can hold it and put
 * in between stuff"): no slots between the pieces (round 3's) - a piece is dragged to any place in the line, the others
 * making room (piecedrag.ts), or dragged out of it; a tap still puts a piece at the end, or back.
 */
function buildEl(task: BuildTask, guide: HTMLElement, said: HTMLElement, done: () => void): HTMLElement {
  const box = h('section', 'gr-build');
  box.append(h('h4', 'gr-sub', tr('Build the sentence')), h('p', 'gr-prompt', task.prompt));
  const slots = h('div', 'gr-answer', undefined, { 'aria-label': tr('Your sentence') });
  const pool = h('div', 'gr-pool');
  let order = task.tiles.map((_, i) => i);
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  if (order.every((x, i) => x === i) && order.length > 1) order = [...order.slice(1), order[0]]; // (never already in order)
  const placed: number[] = [];
  const check = h('button', 'big gr-check', tr('Check'), { type: 'button' }) as HTMLButtonElement;
  const show = h('button', 'pill', tr('Show the answer'), { type: 'button' }) as HTMLButtonElement;
  show.hidden = true;
  const hint = h('p', 'gr-hint gr-gaphint', tr('Hold a piece and drag it anywhere in the line - or out of it.'));
  const why = h('div', 'gr-why-slot');
  let finished = false, tries = 0;
  const changed = () => { slots.classList.remove('wrong'); paint(); };
  const drag = pieceDrag({
    line: slots,
    linePieces: () => placed.map((i) => inLine[i]),
    live: () => !finished,
    drop: (from, i, at) => {
      if (from === 'line') { placed.splice(placed.indexOf(i), 1); if (at !== null) placed.splice(at, 0, i); }
      else if (at !== null && !placed.includes(i)) placed.splice(at, 0, i);
      changed();
    },
  });
  // (each piece's two elements made once - in the line, and its place in the pool - and moved, not made again)
  const inLine = task.tiles.map((t, i) => {
    const b = tileEl(t);
    b.onclick = () => { if (finished) return; placed.splice(placed.indexOf(i), 1); changed(); };
    drag.bind(b, 'line', i);
    return b;
  });
  const inPool = task.tiles.map((t, i) => {
    const b = tileEl(t);
    b.onclick = () => { if (finished || placed.includes(i)) return; placed.push(i); changed(); };
    drag.bind(b, 'pool', i);
    return b;
  });
  const empty = h('span', 'gr-hint gr-linehint', tr('Tap the pieces, or drag them here'));
  const paint = () => {
    placeChildren(slots, placed.length ? placed.map((i) => inLine[i]) : [empty]);
    hint.hidden = finished || placed.length < 2;
    placeChildren(pool, order.map((i) => inPool[i]));
    for (const i of order) { const used = placed.includes(i); inPool[i].disabled = finished || used; inPool[i].classList.toggle('used', used); }
    check.disabled = finished || placed.length !== task.tiles.length;
  };
  const finish = (right: boolean, line: string) => {
    finished = true;
    placed.splice(0, placed.length, ...task.tiles.map((_, i) => i));
    slots.classList.remove('wrong'); slots.classList.add(right ? 'right' : 'shown'); check.hidden = true; show.hidden = true;
    paint();
    pool.hidden = true; // (the sentence is whole: the used pieces go)
    // (round 3: why it goes that way — said, and kept under the sentence)
    const w = h('div', 'gr-why ok');
    const r = h('div', 'gr-why-row gr-why-yes');
    const top = h('p', 'gr-why-top');
    top.append(h('span', 'gr-why-lbl', tr('Why it goes this way')));
    r.append(top, h('p', 'gr-why-rule', task.why));
    w.append(r);
    why.replaceChildren(w);
    typeText(said, `${line} ${task.why}`, guide);
    void readOut(task.jp);
    done();
  };
  check.onclick = () => {
    // (the same piece twice — は, は — either one can go in either place: the words are compared)
    const ok = placed.map((i) => plainJp(task.tiles[i])).join('|') === task.tiles.map((x) => plainJp(x)).join('|');
    tries++;
    if (ok) { audio.sfx.correct(1); guideMood(guide, 'cheer'); finish(true, tr('Right!')); return; }
    audio.sfx.wrong(); guideMood(guide, 'think'); slots.classList.add('wrong');
    typeText(said, tr('Not quite - look at the formula and try again.'), guide);
    show.hidden = tries < 1;
  };
  show.onclick = () => finish(false, tr('Here it is - read it once more.'));
  const btns = h('div', 'gr-buildbtns');
  btns.append(show, check);
  box.append(slots, hint, pool, btns, why);
  paint();
  return box;
}

function openLesson(l: GrammarLesson, at = 0) {
  $('grammarList').hidden = true;
  const box = $('grammarLesson');
  box.hidden = false;
  const g = l.points[at];
  const guide = guideEl('big');
  const said = h('p', 'tut-said gr-said');
  const head = h('div', 'gr-head');
  head.append(h('span', 'gr-lvl', l.level), h('p', 'gr-ltitle', `${t(l.title)} · ${tr(`Topic ${at + 1} of ${l.points.length}`)}`), patternEl('div', 'gr-pattern', g.pattern), h('p', 'gr-meaning', t(g.meaning)));
  head.querySelector('.gr-pattern')!.setAttribute('lang', 'ja');
  const rules = h('ol', 'gr-rules');
  for (const r of g.rules) rules.append(h('li', '', t(r)));
  const ex = h('div', 'gr-examples');
  for (const e of g.examples) {
    const card = h('div', 'gr-ex');
    const play = h('button', 'gr-say', undefined, { type: 'button', 'aria-label': tr('Listen') });
    play.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" fill="currentColor"/></svg>';
    play.onclick = () => readOut(e.jp);
    card.append(play, jpLine(e.jp), h('p', 'gr-tr', t(e)));
    ex.append(card);
  }
  const back = h('button', 'pill', '← Lessons', { type: 'button' });
  back.onclick = () => showList();
  const last = at === l.points.length - 1;
  // (round 3: a quiz left halfway says where you were)
  const left = unfinished?.id === l.id && unfinished.i < unfinished.qs.length ? unfinished : null;
  const nextB = h('button', 'big gr-ask', last ? (left ? `${tr('Back to the questions')} (${left.i + 1} / ${left.qs.length})` : `${tr('Questions')} (${quizSize(l)})`) : `${tr('Next')}: ${patternName(l.points[at + 1].pattern)}`, { type: 'button' }) as HTMLButtonElement;
  nextB.onclick = () => (last ? quiz(l, guide, said) : openLesson(l, at + 1));
  const task = buildTask(g);
  // (the next step once the sentence is built — or straight away for a point read before)
  // (round 12: the next step is always open — building the sentence is there to practise, not a gate)
  const main = h('div', 'gr-main');
  main.append(head, h('h4', 'gr-sub', tr('Formula')), formulaEl(g.pattern), h('h4', 'gr-sub', tr('How it is used')), rules, h('h4', 'gr-sub', tr('Examples')), ex);
  if (task) main.append(buildEl(task, guide, said, () => { /* built */ }));
  const top = h('div', 'gr-top');
  const talk = h('div', 'gr-talk');
  talk.append(said);
  top.append(guide, talk);
  const foot = h('div', 'gr-foot');
  foot.append(back);
  if (at > 0) { const prev = h('button', 'pill', `← ${patternName(l.points[at - 1].pattern)}`, { type: 'button' }); prev.onclick = () => openLesson(l, at - 1); foot.append(prev); }
  foot.append(nextB);
  if (returnTo) { const r = returnTo; const home = h('button', 'pill', `← ${tr(r.label)}`, { type: 'button' }); home.onclick = () => { takeGrammarReturn(); r.back(); }; foot.prepend(home); } // (0.9.9.9.9.8)
  box.replaceChildren(top, stepsEl(l, at, (i) => (i >= l.points.length ? quiz(l, guide, said) : openLesson(l, i))), main, foot);
  window.scrollTo({ top: 0 });
  // (0.9.9.9.9.7 round 2: the point's own name, in Japanese)
  { const line = fumiLessonLine(g.pattern, passed.has(g.id)); playClip(fumiClip(line), () => sayWord(plainJp(line, true))); }
  typeText(said, at === 0
    ? `${tr(lessonPassed(l, passed) ? 'Again? Good - a lesson read twice stays.' : 'Today\'s lesson:')} ${t(l.title)}. ${tr('One topic at a time: the formula, how it is used, examples - then you build a sentence yourself.')}`
    : `${patternName(g.pattern)} - ${t(g.meaning)}. ${tr('Read it through, then build the sentence.')}`, guide);
}

// 0.9.9.9.9.9 (round 2, the owner: "in the final quiz about all topics, shuffle the order … if they make a mistake you need
// to explain why it is not the other one"): mixedOrder and pointOfChoice are in grammarlessons.ts
/**
 * (round 2) after an answer: the topic it was — and, after a wrong one, the topic the wrong choice belongs to.
 * (round 3) `note`: a drill question's own why, first (after a right answer too: "don't forget about explaining after each
 * answer")
 */
function whyEl(g: GrammarPoint, right: string, chosen: string | null, other: GrammarPoint | null, note: Tr | null = null): HTMLElement {
  const box = h('div', `gr-why${chosen === null ? ' ok' : ''}`);
  const row = (cls: string, label: string, word: string, p: GrammarPoint | null) => {
    const r = h('div', `gr-why-row ${cls}`);
    const top = h('p', 'gr-why-top');
    top.append(h('span', 'gr-why-lbl', tr(label)), h('b', 'gr-why-word', word, { lang: 'ja' }));
    if (p) top.append(patternEl('span', 'gr-why-pat', p.pattern), h('span', 'gr-why-mean', t(p.meaning)));
    r.append(top);
    // (its first two rules: what sets two topics apart is often the second — この needs a noun after it)
    for (const x of p?.rules.slice(0, 2) ?? []) r.append(h('p', 'gr-why-rule', t(x)));
    return r;
  };
  if (note) box.append(h('p', 'gr-why-note', t(note)));
  if (chosen !== null) box.append(row('gr-why-no', 'You chose', chosen, other));
  box.append(row('gr-why-yes', chosen === null ? 'The topic' : 'Here it is', right, g));
  return box;
}

/** one final question: its sentence, its choices and the right one, and (a drill's) why */
interface QuizItem { g: GrammarPoint; jp: string; options: string[]; answer: number; tr: Tr; why: Tr | null; filled: string; pointOf: (k: number) => GrammarPoint | null }

/**
 * 0.9.9.9.9.9 (round 3, the owner: "if you are halfway through the quiz and want to revisit the grammar you just studied, and
 * then come back to the questions, it restarts from the 1st question"): the quiz you left — its questions in their order,
 * the next one and the score — picked up again when you come back to it; a finished quiz (or Try again) starts afresh
 */
let unfinished: { id: string; qs: QuizItem[]; i: number; right: Map<string, number> } | null = null;

/** every point's questions, mixed (round 2) — or the lesson's drill (round 3); a point passed with all but one right */
function quiz(l: GrammarLesson, guide: HTMLElement, said: HTMLElement, fresh = false) {
  const box = $('grammarLesson');
  const drill = drillOf(l);
  const items: QuizItem[] = drill
    ? drill.questions.map((q): QuizItem => ({
      g: grammarById(q.point)!, jp: q.jp, options: drill.choices, answer: q.answer, tr: q, why: q.why,
      filled: q.jp.replace('＿＿', drill.choices[q.answer]),
      pointOf: (k) => { const id = drill.points[k]; return id && id !== q.point ? grammarById(id) : null; },
    }))
    : l.points.flatMap((g) => g.questions.map((q): QuizItem => {
      const { options, answer } = shuffled(q);
      return { g, jp: q.jp, options, answer, tr: q, why: null, filled: filledQuestion(q), pointOf: (k) => pointOfChoice(options[k], g, l) };
    }));
  const back = !fresh && unfinished?.id === l.id ? unfinished : null;
  const st = back ?? { id: l.id, qs: mixedOrder(items), i: 0, right: new Map<string, number>(l.points.map((g) => [g.id, 0])) };
  unfinished = st;
  const { qs, right } = st;
  let i = st.i;
  const area = h('div', `gr-quiz${drill ? ' drill' : ''}`);
  const top = box.querySelector('.gr-top')!;
  box.replaceChildren(top, stepsEl(l, l.points.length, (i) => openLesson(l, i)), area);
  // (a drill: the same choices every time — the sentence says which one)
  if (back) typeText(said, `${tr('Back to the questions')}: ${i + 1} / ${qs.length}.`, guide);
  else typeText(said, tr(drill ? 'The same choices every time - the sentence shows which one fits.' : 'Choose what goes in the gap.'), guide);
  fumiSays('quiz');
  const next = () => {
    if (i >= qs.length) return void end();
    const it = qs[i], { g, options, answer } = it;
    const step = h('p', 'gr-step', `${i + 1} / ${qs.length}`);
    // (round 2: the topic isn't named before you answer — with the topics mixed it would give the answer away; it is named
    // in the explanation under the choices once you have answered)
    const sentence = jpLine(it.jp, 'gr-q');
    // (round 3: a drill's translation after the answer — "it looks like" / "I hear" would give it away)
    const trn = h('p', 'gr-tr', drill ? '' : t(it.tr));
    trn.hidden = !!drill;
    const opts = h('div', 'gr-opts');
    const go = h('button', 'big gr-next', tr(i === qs.length - 1 ? 'Finish' : 'Next'), { type: 'button' }) as HTMLButtonElement;
    go.hidden = true;
    // 0.9.9.9.9.9 (round 3, the owner: "after you solve the final question it takes a bit for Master Fumi to announce
    // finishing the quiz, so if you press Finish multiple times it plays the finish sound multiple times"): once only
    go.onclick = () => { if (go.disabled) return; go.disabled = true; i++; next(); };
    options.forEach((o, k) => {
      const b = h('button', 'gr-opt', o, { type: 'button', lang: 'ja' }) as HTMLButtonElement;
      b.onclick = () => {
        for (const x of opts.querySelectorAll<HTMLButtonElement>('button')) x.disabled = true;
        const ok = k === answer;
        st.i = i + 1; // (answered: coming back, the next one)
        b.classList.add(ok ? 'right' : 'wrong');
        opts.children[answer].classList.add('right');
        const filled = jpLine(it.jp.replace('＿＿', `【${options[answer]}】`), 'gr-q');
        sentence.replaceWith(filled);
        if (drill) { trn.textContent = t(it.tr); trn.hidden = false; }
        // (round 2: which topic the wrong choice belongs to, and why this one is right)
        const other = ok ? null : it.pointOf(k);
        if (ok) { right.set(g.id, (right.get(g.id) ?? 0) + 1); audio.sfx.correct(1); guideMood(guide, 'cheer'); typeText(said, tr('Right!'), guide); }
        else {
          audio.sfx.wrong(); guideMood(guide, 'think');
          typeText(said, `${tr('Not quite - it is')} ${options[answer]}.${other ? ` ${o} ${tr('is another topic:')} ${patternName(other.pattern)}.` : ''}`, guide);
        }
        const whyBox = whyEl(g, options[answer], ok ? null : o, other, it.why);
        // 0.9.9.9.9.9 (round 4, the owner: "after every mistake tell the grammar that was guessed wrong and have a link to that
        // grammar"): the topic's page, one press away (the questions wait where you left them)
        if (!ok) {
          const read = h('button', 'pill gr-why-go', `${tr('Read the topic')}: ${patternName(g.pattern)}`, { type: 'button' });
          read.onclick = () => openLesson(l, Math.max(0, l.points.indexOf(g)));
          whyBox.append(read);
        }
        why.replaceWith(whyBox);
        if (ok) void readOut(it.filled).then(() => { if (box.contains(opts)) void fumiSays('right'); });
        else void fumiSays('wrong');
        go.hidden = false; go.focus();
      };
      opts.append(b);
    });
    const why = h('div', 'gr-why-slot');
    area.replaceChildren(step, sentence, trn, opts, why, go);
  };
  let ended = false;
  const end = async () => {
    // (round 3: the result at once — it used to wait for each topic to be saved, the Finish button still there to press again)
    if (ended) return;
    ended = true;
    if (unfinished === st) unfinished = null;
    const okOf = (g: GrammarPoint) => (right.get(g.id) ?? 0) >= passMark(g);
    for (const g of l.points) if (okOf(g)) passed.add(g.id);
    keep();
    const all = lessonPassed(l, passed);
    const total = [...right.values()].reduce((a, b) => a + b, 0);
    if (all) { audio.sfx.win(); guideMood(guide, 'cheer'); } else guideMood(guide, 'think');
    fumiSays(all ? 'passed' : 'failed');
    const weak = l.points.filter((g) => !passed.has(g.id));
    typeText(said, all ? `${tr('Lesson passed!')} ${total} / ${qs.length}.` : `${total} / ${qs.length}. ${tr('Read these topics once more and try again:')} ${weak.map((g) => patternName(g.pattern)).join(', ')}`, guide);
    const perPoint = (g: GrammarPoint) => qs.filter((x) => x.g === g).length;
    const rowsEl = () => {
      const rows = h('div', 'gr-topicres');
      for (const g of l.points) {
        const ok = okOf(g) || passed.has(g.id);
        const row = h('div', `gr-trow ${ok ? 'pass' : 'fail'}`);
        row.append(h('span', 'gr-tmark', ok ? '✓' : '✗', { 'aria-hidden': 'true' }), patternEl('span', 'gr-tpat', g.pattern), h('span', 'gr-tscore', `${right.get(g.id) ?? 0} / ${perPoint(g)}`));
        rows.append(row);
      }
      return rows;
    };
    let rows = rowsEl();
    const list = lessonsOf(l.level);
    const after = list[list.indexOf(l) + 1];
    const again = h('button', 'pill', all ? '← Lessons' : 'Read it again', { type: 'button' });
    again.onclick = () => (all ? showList() : openLesson(l, Math.max(0, l.points.findIndex((g) => !passed.has(g.id)))));
    const res = h('div', `gr-result ${all ? 'pass' : 'fail'}`);
    res.append(h('b', '', tr(all ? 'Passed' : 'Not yet')), h('span', '', `${total} / ${qs.length}`));
    const foot = h('div', 'gr-foot');
    foot.append(again);
    if (all && after) { const nx = h('button', 'big', `${tr('Next lesson')}: ${t(after.title)}`, { type: 'button' }); nx.onclick = () => openLesson(after); foot.append(nx); }
    else if (!all) { const retry = h('button', 'big', 'Try again', { type: 'button' }); retry.onclick = () => quiz(l, guide, said, true); foot.append(retry); }
    area.replaceChildren(res, rows, foot);
    // each point kept on the account (all but one right) — and the day's grammar task, the achievements; then the marks
    // again (a topic passed before on another device shows as passed)
    for (const g of l.points) {
      try { const r = await api.passGrammar(g.id, right.get(g.id) ?? 0); for (const id of r.passed) passed.add(id); for (const a of r.achievements ?? []) celebrate(a); } catch { /* offline: kept on this device */ }
    }
    tasksChanged.cb(); // (0.9.9.9.9.9 round 5: the day's grammar task - the streak's moment now if it was the last)
    keep();
    if (area.contains(rows)) { const fresh = rowsEl(); rows.replaceWith(fresh); rows = fresh; }
  };
  next();
}
