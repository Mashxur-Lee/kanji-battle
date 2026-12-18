// First-run tutorial: a few short cards (with a "try it" box), then a guided first battle against a
// beginner AI, with tips on each screen. Also: which modes are unlocked at your level (gradual unlocks).

import { MODE_LABEL, type GameMode } from '../shared/protocol';
import { MODE_LEVEL, modeUnlocked, xpForLevel } from '../shared/progress';
import { isCorrectReading } from '../shared/kana';
import { api } from './api';
import { lang, tr, useRussianNow } from './i18n';
import * as audio from './audio';
import * as ui from './ui';
import { viewH, viewW, zrect } from './zoom';
import { PAGE_TOURS } from './pagetours';
import { GUIDE_JP, GUIDE_NAME, GUIDE_READING, guideEl, guideMood, typeText } from './tutorguide';

const $ = ui.$;
const el = (tag: string, cls = '', text?: string | number) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
};

// ── gradual unlocks ─────────────────────────────────────────────────────────
let access = { level: 0, admin: false, beginner: false };
export function setModeAccess(level: number, admin: boolean, beginner = false) {
  access = { level, admin, beginner };
  for (const card of document.querySelectorAll<HTMLElement>('.mode-card[data-mode]')) {
    const mode = card.dataset.mode as GameMode;
    const locked = !canPlay(mode);
    card.classList.toggle('locked', locked);
    card.dataset.lock = !locked ? '' : beginnerLocked(mode) ? 'Master hiragana first' : `Unlocks at level ${MODE_LEVEL[mode]}`;
  }
}
const beginnerLocked = (_mode: GameMode) => false; // 0.9.9.3.4: every mode is open from the start
export const canPlay = (mode: GameMode) => !beginnerLocked(mode) && modeUnlocked(mode, xpForLevel(access.level), access.admin);
export const lockText = (mode: GameMode) => beginnerLocked(mode)
  ? 'Deck Duel is all kanji - tick "I\'ve mastered hiragana" in Settings first.'
  : `${MODE_LABEL[mode]} unlocks at level ${MODE_LEVEL[mode]} - win a few games first. (A friend can still invite you.)`;

// ── the tutorial ────────────────────────────────────────────────────────────
// 0.9.9.9.6: shorter, and it shows the game itself. Four cards (language; welcome + "do you read hiragana?";
// cast your first spell — 山, with the answer written out big; then a tour of the menu, a light on each part with a
// line on what it is and why), then a short battle against a beginner AI: the answer is shown under every word,
// the battle screen is explained (paused while it is), and the AI casts only once for every two of your spells.
// (0.9.9.9.9.9 round 10: 'after' - the first battle is over or skipped, Master Fumi shows round the rest)
type Stage = 'off' | 'cards' | 'tour' | 'battle' | 'after';
let stage: Stage = 'off';
let hooks: { firstBattle: () => void; kana: (mastered: boolean) => Promise<void>; pause?: (on: boolean) => void; /** 0.9.9.9.9.6 (round 4): out of the first battle */ skipBattle?: () => void;
  /** (round 10) from the results to the menu; a guest? saving a guest's progress */ toMenu?: () => void; guest?: () => boolean; saveGuest?: () => void };
export function initTutorial(h: typeof hooks) { hooks = h; }
export const inTutorialBattle = () => stage === 'battle';
/** the battle screen's tour is on: the game is paused, quietly (no pause screen) */
export const tutorialTouring = () => touring;
let touring = false;

// 0.9.9.9.9.6 (round 4): Master Fumi says them (the guide, tutorguide.ts), and one more card — how a battle is won and
// where the words you miss go
const CARDS: Array<{ title: string; body: string; extra?: () => HTMLElement; choice?: true; language?: true; tryit?: true }> = [
  { title: 'Language · Язык', body: 'Choose the language for the game and this tutorial. · Выберите язык игры и обучения. (You can change it later in Settings.)', language: true },
  { title: 'Welcome, apprentice!', body: 'I am Master Fumi, keeper of the written word. Here every spell is a Japanese word: read it right and it strikes your opponent. First tell me - can you read hiragana (あいうえお)? If not, we start with kana, and kanji open later.', choice: true },
  { title: 'Cast your first spell', body: 'Watch: a word appears. Type how it is read - in romaji with any keyboard, or in hiragana - and press Enter.', extra: tryIt, tryit: true },
  { title: 'How a duel is won', body: 'Right answers in a row build a combo - each one hits harder. A wrong one breaks it, and Esc skips a word you don\'t know. The words you miss are not lost: they wait in Struggling spells, and Study spells brings them back until they stick.', extra: duelChips },
];
/** three chips: what wins a duel */
function duelChips() {
  const box = el('div', 'tut-chips');
  for (const [k, t] of [['速', 'Fast and right: a combo'], ['誤', 'Wrong: the combo breaks'], ['学', 'Missed: studied later']] as const) {
    const c = el('div', 'tut-chip');
    const g = el('b', '', k); g.lang = 'ja';
    c.append(g, el('span', '', t));
    box.append(c);
  }
  return box;
}

/** The practice box: 山, its answer written out big, and a clear "type this" right above the box. */
function tryIt() {
  const box = el('div', 'tut-try');
  const k = el('span', 'tut-k', '山'); k.lang = 'ja';
  const ans = el('div', 'tut-ans');
  const kana = el('b', 'tut-ans-k', 'やま'); kana.lang = 'ja';
  ans.append(kana, el('span', 'tut-ans-r', 'yama'), el('span', 'tut-ans-m', '· mountain'));
  const say = el('div', 'tut-say');
  say.append(el('span', '', 'Type '), el('b', 'tut-say-w', 'yama'), el('span', '', ' and press Enter ↵'));
  const input = el('input', 'tut-in') as HTMLInputElement;
  input.placeholder = 'yama'; input.lang = 'ja'; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('autocapitalize', 'off');
  input.setAttribute('aria-label', 'Type yama');
  const go = el('button', 'pill primary tut-cast', 'Cast ↵') as HTMLButtonElement;
  go.type = 'button';
  const msg = el('span', 'tut-msg hint', '');
  const cast = () => {
    if (isCorrectReading(input.value, ['やま'])) {
      msg.textContent = '✓ やま - your first spell!'; msg.className = 'tut-msg ok'; audio.sfx.correct(1);
      box.classList.add('done');
      guideMood(document.querySelector<HTMLElement>('#tutorial .tg'), 'cheer'); // (round 4)
      setTimeout(() => (document.querySelector('#tutorial .tut-actions .big:not([hidden])') as HTMLButtonElement | null)?.focus(), 400);
    } else { msg.textContent = 'Almost - type yama (or やま)'; msg.className = 'tut-msg no'; audio.sfx.wrong(); input.select(); }
  };
  input.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.stopPropagation(); e.preventDefault(); cast(); });
  go.onclick = cast;
  const row = el('div', 'tut-row'); row.append(input, go);
  box.append(k, ans, say, row, msg);
  setTimeout(() => input.focus(), 60);
  return box;
}

export function startTutorial() {
  if (stage !== 'off') return;
  stage = 'cards';
  void api.event('tutorial_start');
  show(0);
}

function show(i: number) {
  const c = CARDS[i];
  const box = $('tutorial');
  const dots = el('div', 'tut-dots');
  CARDS.forEach((_, j) => dots.append(el('i', j === i ? 'on' : '')));
  const card = el('div', 'tut-card');
  const actions = el('div', 'tut-actions');
  const last = i === CARDS.length - 1;
  const next = el('button', 'big', last ? 'Next: a quick look around' : 'Next') as HTMLButtonElement;
  const guide = guideEl('big'); // (round 4: Master Fumi)
  const skip = el('button', 'pill', 'Skip tutorial') as HTMLButtonElement;
  if (c.language) {
    // first of all: the language — the rest of the tutorial follows it
    const en = el('button', 'big' + (lang() === 'en' ? '' : ' alt'), 'English') as HTMLButtonElement;
    const ru = el('button', 'big' + (lang() === 'ru' ? '' : ' alt'), 'Русский') as HTMLButtonElement;
    en.dataset.noI18n = ''; ru.dataset.noI18n = '';
    en.onclick = () => show(i + 1);
    ru.onclick = () => { if (lang() !== 'ru') useRussianNow(); const sel = document.getElementById('langSel') as HTMLSelectElement | null; if (sel) sel.value = 'ru'; show(i + 1); };
    next.hidden = true;
    actions.classList.add('tut-choice');
    queueMicrotask(() => actions.append(en, ru));
  }
  if (c.choice) {
    // two answers instead of Next: they decide which levels this player starts with
    const yes = el('button', 'big', 'Yes - I read hiragana') as HTMLButtonElement;
    const no = el('button', 'big alt', 'Not yet - I\'m a beginner') as HTMLButtonElement;
    const pickKana = (mastered: boolean) => { yes.disabled = no.disabled = true; void api.event(mastered ? 'tutorial_kana_yes' : 'tutorial_kana_no'); void hooks.kana(mastered).finally(() => show(i + 1)); };
    yes.onclick = () => pickKana(true);
    no.onclick = () => pickKana(false);
    next.hidden = true;
    actions.classList.add('tut-choice'); // 0.9.9.9.6.7: the two answers side by side on one line, Skip under them
    queueMicrotask(() => actions.append(no, yes)); // after "Skip tutorial"
  }
  next.onclick = () => {
    if (!last) return show(i + 1);
    box.hidden = true;
    void startTour();
  };
  skip.onclick = () => { void api.event('tutorial_skip'); finish(); };
  actions.append(skip, next);
  const said = el('p', 'tut-said');
  const who = el('div', 'tut-who');
  const nm = el('b', '', GUIDE_NAME);
  const jp = document.createElement('ruby'); jp.lang = 'ja'; jp.append(GUIDE_JP, el('rt', '', GUIDE_READING));
  who.append(nm, jp);
  const main = el('div', 'tut-main');
  main.append(dots, el('h2', '', c.title), who, said, ...(c.extra ? [c.extra()] : []), actions);
  card.append(guide, main);
  card.classList.add('tut-guided');
  card.classList.toggle('tut-wide', !!c.tryit);
  queueMicrotask(() => typeText(said, tr(c.body), guide));
  if (i === 0) setTimeout(() => guideMood(guide, 'bow'), 200);
  box.replaceChildren(card);
  box.hidden = false;
  if (!c.tryit) next.focus();
}

// ── 0.9.9.9.6: the spotlight — one part of the screen lit, the rest dimmed, a bubble saying what it is ──────────
import type { Step } from './pagetours';
const MENU_TOUR: Step[] = [
  { sel: '#whoBtn', title: 'You', text: 'Your name and level. Tap it for your stats, your picture and today’s streak tasks.' },
  // (0.9.9.9.9.8 round 18: the flame by your name — the banner went)
  { sel: '#streakTopBtn:not([hidden])', title: 'Daily streak', text: 'Your streak flame. Tap it for today’s tasks: 25 points keep it alight, and every reward brings keys or coins for new gear.' },
  // (0.9.9.9.9.9 round 10: the cards one by one after the battle - AFTER_TOUR)
  { sel: '.mc-nav', title: 'Your wizard', text: 'Customize your hero, see your Progress and past matches, and Settings (language, sound, theme).' },
  { sel: '#railFab:not([hidden]), #friendRail:not([hidden])', title: 'Friends', text: 'Who is online, invites to your room, and their profiles.' },
  { sel: '#inboxBtn', title: 'Messages', text: 'Chat with friends - and write to the team: bugs, ideas, questions. We answer here.' },
];
const BATTLE_TOUR: Step[] = [
  { sel: '#kanji', title: 'The spell', text: 'The word to cast. Read it…' },
  { sel: '#tutHint:not([hidden])', title: 'The answer', text: '…and here is how - only in this first battle. Type the romaji (or the kana).' },
  { sel: '#answer', title: 'Cast here', text: 'Type it and press Enter. Don’t know a word? Esc skips it.' },
  { sel: '#meCard', title: 'You', text: 'Your health. The bot’s spells take it down.' },
  { sel: '#oppCard', title: 'Your opponent', text: 'Its health - bring it to zero to win. Right and fast in a row (a combo) hits harder.' },
];
const PAGE_KEY = 'kw:pageTours';
function toured(): string[] { try { return JSON.parse(localStorage.getItem(PAGE_KEY) ?? '[]') as string[]; } catch { return []; } }
function markToured(...pages: string[]) { try { localStorage.setItem(PAGE_KEY, JSON.stringify([...new Set([...toured(), ...pages])])); } catch { /* private mode */ } }
let pageTourTimer = 0, pageTouring = false;
/** a page opened: its tour, the first time (not during the tutorial, a game, or another tour) */
function pageTour(screen: string, onScreen = screen, hooks?: { start?: () => void; end?: () => void }) {
  clearTimeout(pageTourTimer);
  const steps = PAGE_TOURS[screen];
  if (!steps || stage !== 'off' || tourAbort || toured().includes(screen)) return;
  pageTourTimer = window.setTimeout(() => {
    if (stage !== 'off' || tourAbort || ui.currentScreen() !== onScreen || document.querySelector('dialog[open]')) return;
    if (!steps.some((s) => pick(s.sel))) return;
    markToured(screen);
    pageTouring = true;
    hooks?.start?.();
    // (Skip: no more page tours at all; Settings → "Show the page tours again" brings them back)
    void spotlight(steps, { finalLabel: 'Got it', onSkip: () => markToured(...Object.keys(PAGE_TOURS)) }).finally(() => { pageTouring = false; hooks?.end?.(); });
  }, 900);
}
/** 0.9.9.9.9.8: a tour of part of a page, started by the page (Song lyrics: the first song you play — paused while it runs) */
export function songTour(key: string, hooks?: { start?: () => void; end?: () => void }) { pageTour(key, 'songs', hooks); }
/** settings: the page tours again */
export function resetPageTours() { try { localStorage.removeItem(PAGE_KEY); } catch { /* fine */ } }
let tourAbort: (() => void) | null = null;
/** the first of the selector's choices that is really on screen (a hidden rail is still in the page, off to the side) */
function pick(sel: string): HTMLElement | null {
  for (const one of sel.split(',')) {
    const e = document.querySelector<HTMLElement>(one.trim());
    if (!e || !e.getClientRects().length) continue;
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth) return e;
  }
  return null;
}
async function spotlight(steps: Step[], opts: { finalLabel: string; onSkip?: () => void }): Promise<'done' | 'skip'> {
  const live = steps.filter((s) => !!pick(s.sel));
  const spot = el('div', 'tut-spot');
  const hole = el('div', 'tut-hole');
  const bub = el('div', 'tut-bubble');
  spot.append(hole, bub);
  document.body.append(spot);
  return new Promise((done) => {
    let i = 0;
    const end = (how: 'done' | 'skip') => { removeEventListener('resize', place); spot.remove(); tourAbort = null; done(how); };
    tourAbort = () => end('skip');
    const place = () => {
      const s = live[i];
      const t = s && pick(s.sel);
      if (!t) return;
      const r = zrect(t), pad = 8;
      const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(viewW() - x - 4, r.width + pad * 2), hh = Math.min(viewH() - y - 4, r.height + pad * 2);
      Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hh}px` });
      const bw = Math.min(340, viewW() - 24);
      bub.style.width = `${bw}px`;
      bub.style.left = `${Math.max(12, Math.min(viewW() - bw - 12, x + w / 2 - bw / 2))}px`;
      const below = y + hh + 12;
      const bh = bub.offsetHeight || 150;
      bub.style.top = `${below + bh < viewH() - 8 ? below : Math.max(8, y - bh - 12)}px`;
    };
    const render = () => {
      const s = live[i];
      if (!s) return end('done');
      const lastStep = i === live.length - 1;
      const n = el('small', 'tb-step', `${i + 1} / ${live.length}`);
      const nx = el('button', 'pill primary', lastStep ? opts.finalLabel : 'Next') as HTMLButtonElement;
      const sk = el('button', 'pill', 'Skip') as HTMLButtonElement;
      nx.type = sk.type = 'button';
      nx.onclick = () => { i++; if (i >= live.length) end('done'); else render(); };
      sk.onclick = () => { opts.onSkip?.(); end('skip'); };
      const acts = el('div', 'tb-acts'); acts.append(sk, nx);
      const peek = guideEl('small'); // (round 4: Master Fumi points it out)
      guideMood(peek, 'point');
      bub.replaceChildren(peek, n, el('b', 'tb-title', s.title), el('p', '', s.text), acts);
      bub.classList.add('tb-guided');
      // (a part below the fold — the menu's foot on a phone — is scrolled to first)
      const t = pick(s.sel);
      const tr = t?.getBoundingClientRect();
      if (t && tr && (tr.bottom > innerHeight - 20 || tr.top < 0)) { t.scrollIntoView({ block: 'center' }); setTimeout(place, 350); }
      place();
      requestAnimationFrame(place);
      nx.focus();
    };
    addEventListener('resize', place);
    // 0.9.9.9.9.7 (round 4, the owner: on phones the tour sometimes pointed at the wrong thing): the light follows its
    // part while the page still moves under it — cards sliding in, pictures loading, a scroll — instead of staying where
    // the part was when the step opened
    // (it stops by itself once the tour is gone)
    const follow = () => { if (!spot.isConnected) { removeEventListener('scroll', follow, true); clearInterval(watch); return; } place(); };
    addEventListener('scroll', follow, true);
    const watch = window.setInterval(follow, 300);
    render();
  });
}

async function startTour() {
  stage = 'tour';
  void api.event('tutorial_tour');
  ui.show('menu');
  await new Promise((r) => setTimeout(r, 350));
  const how = await spotlight(MENU_TOUR, { finalLabel: 'Got it' });
  if (stage !== 'tour') return;
  void how;
  // the last card: the short battle
  const box = $('tutorial');
  const card = el('div', 'tut-card');
  const actions = el('div', 'tut-actions');
  const go = el('button', 'big', 'Start the battle') as HTMLButtonElement;
  const later = el('button', 'pill', 'Skip the battle') as HTMLButtonElement;
  go.onclick = () => { stage = 'battle'; box.hidden = true; void api.event('tutorial_battle'); hooks.firstBattle(); };
  later.onclick = () => { void api.event('tutorial_skip_battle'); box.hidden = true; stage = 'after'; menuTour(); }; // (round 10: the cards, one by one)
  actions.append(later, go);
  const guide = guideEl('big');
  const said = el('p', 'tut-said');
  const main = el('div', 'tut-main');
  main.append(el('h2', '', 'Your first battle'), said, actions);
  card.append(guide, main);
  card.classList.add('tut-guided');
  queueMicrotask(() => typeText(said, tr('A short duel with a beginner bot. You get 20 seconds to look at the words first - then, in the battle, the answer is written under every word. Or skip it: the Games page is always open.'), guide));
  box.replaceChildren(card);
  box.hidden = false;
  go.focus();
}

/** Done (or skipped): never shown again. */
export function finish() {
  stage = 'off';
  tourAbort?.();
  if (touring) { touring = false; hooks.pause?.(false); }
  $('tutorial').hidden = true;
  coach(null);
  void api.tutorialDone().catch(() => {});
}

/** main.ts: a word came up in the battle — the first time, the battle screen is explained (the game waits) */
let battleToured = false;
export function tutorialChallenge() {
  if (stage !== 'battle' || battleToured) return;
  battleToured = true;
  coach(null);
  touring = true;
  hooks.pause?.(true);
  setTimeout(() => {
    void spotlight(BATTLE_TOUR, { finalLabel: 'Fight!' }).then((how) => {
      if (how === 'skip' && stage === 'battle') { touring = false; hooks.pause?.(false); return; }
      touring = false;
      hooks.pause?.(false);
      ($('answer') as HTMLInputElement).focus();
    });
  }, 250);
}

/** Tips on each screen during the first battle. */
export function tutorialScreen(screen: string) {
  if (pageTouring) tourAbort?.(); // (a page's tour ends when you leave the page)
  pageTour(screen);
  if (stage === 'after') {
    if (screen === 'menu') menuTour();
    else if (screen !== 'results') finish(); // (off somewhere else - a rematch: the tour can wait for the page tours)
    return;
  }
  if (stage !== 'battle') return;
  if (screen === 'prep') coach('These are the words of the battle - a quick look (no need to learn them now: the answers will be shown). Press Ready when you like.');
  else if (screen === 'battle') coach(null);
  else if (screen === 'results') { void api.event('tutorial_done'); coach(null); afterBattle(); }
  else if (screen === 'menu') { stage = 'after'; menuTour(); }
}

// ── 0.9.9.9.9.9 (round 10, the owner: "after battle, i didnt see the master fumi explaining me the progress, daily challange and
// any other menus"): the first battle was the end of it - a tip on the results, and the tutorial was over. Now Master Fumi goes
// on: what the results say (the experience, the words to review), then back on the menu card by card - the Daily challenge,
// Study spells, Grammar, Quizzes, Kana, Progress - and, for a guest, that their progress is lost unless they save it. The same
// when the battle is skipped. (The tour before the battle no longer passes over all the cards in one step.) ──
const RESULTS_TOUR: Step[] = [
  { sel: '#resultTitle', title: 'Your first battle!', text: 'Well cast, apprentice. Win or lose, every battle teaches you something.' },
  { sel: '#xpLine:not([hidden])', title: 'Experience', text: 'Every battle gives experience - more for a win and a long combo. New levels open staffs, characters and arenas in Customize.' },
  { sel: '#struggledBox:not([hidden])', title: 'Words to review', text: 'The words you missed go to Struggling spells, and Study spells brings them back until they stick. Tap a card to leave it out.' },
  { sel: '#leave', title: 'And now', text: 'Back to the menu - let me show you the rest of the school.' },
];
const AFTER_TOUR: Step[] = [
  { sel: '#dailyBtn', title: 'Daily challenge', text: 'Ten words a day, the same for everyone. Do well and you climb the leagues - from Kana up to N1.' },
  { sel: '#studyBtn', title: 'Study spells', text: 'Your words as flashcards. A few minutes a day: each word comes back just before you would forget it.' },
  { sel: '#grammarBtn', title: 'Grammar', text: 'Lessons from N5 to N1 - I explain each one, then test you. A short level check finds where you start.' },
  { sel: '#quizzesBtn', title: 'Quizzes', text: 'Questions like the real JLPT, sound words like ドキドキ, and short stories to read.' },
  { sel: '#kanaBtn', title: 'Kana', text: 'Hiragana and katakana, each with a picture to remember it by.' },
  { sel: '#progressBtn', title: 'Progress', text: 'Your level, the days you studied, your achievements, and how well you know every word.' },
  // 0.9.9.9.9.9 (round 14)
  { sel: '#conveneBtn', title: 'Convene', text: 'Keys open chests, and chests hold new staffs, swords and spell books. You start with ten keys.' },
  { sel: '#shopBtn', title: 'Shop', text: 'Coins from the chests buy flames, poses and arenas here.' },
  { sel: '#guestWarn:not([hidden])', title: 'Save your progress', text: 'You are playing as a guest. Save your progress here - or after 7 days away, everything you did is deleted.' },
  { sel: '#gamesBtn', title: 'Games', text: 'And battles whenever you like - online, with friends, or with bots. Good luck, apprentice!' },
];
let afterStarted = false;
/** the results of the first battle: what they say, then on to the menu */
function afterBattle() {
  stage = 'after';
  void api.tutorialDone().catch(() => {}); // (the tutorial is done - the tour is a bonus, not shown again if left)
  setTimeout(() => {
    if (stage !== 'after' || ui.currentScreen() !== 'results') return;
    void spotlight(RESULTS_TOUR, { finalLabel: 'Show me' }).then((how) => {
      if (stage !== 'after') return;
      if (how === 'skip') { finish(); guestNudge(); return; }
      if (ui.currentScreen() === 'results') hooks.toMenu?.(); else menuTour();
    });
  }, 900);
}
/** the menu, card by card (once), then a guest is asked to save */
function menuTour() {
  if (stage !== 'after' || afterStarted) return;
  afterStarted = true;
  setTimeout(() => {
    if (stage !== 'after') return;
    if (ui.currentScreen() !== 'menu') { finish(); return; }
    void spotlight(AFTER_TOUR, { finalLabel: 'Got it' }).then(() => { if (stage === 'after') { finish(); guestNudge(); } });
  }, 600);
}
/** 0.9.9.9.9.9 (round 10, the owner: "when someone starts playing as guest, mention them, in a maximum noticable way, that if they
 *  dont save the progress … their account progress will be deleted"): Master Fumi's last word to a guest, in his own window */
function guestNudge() {
  if (!hooks.guest?.()) return;
  const box = $('tutorial');
  const card = el('div', 'tut-card tut-guest');
  const guide = guideEl('big');
  const said = el('p', 'tut-said');
  const actions = el('div', 'tut-actions');
  const later = el('button', 'pill', 'Later') as HTMLButtonElement;
  const save = el('button', 'big', 'Save progress') as HTMLButtonElement;
  later.onclick = () => { box.hidden = true; };
  save.onclick = () => { box.hidden = true; hooks.saveGuest?.(); };
  actions.append(later, save);
  const main = el('div', 'tut-main');
  main.append(el('h2', '', 'Keep what you learn'), said, actions);
  card.append(guide, main);
  card.classList.add('tut-guided');
  queueMicrotask(() => typeText(said, tr('One more thing, apprentice: you are playing as a guest. Save your progress - a login, a password and your email. If you don’t, after 7 days away everything you did here is deleted for good.'), guide));
  setTimeout(() => guideMood(guide, 'think'), 200);
  box.replaceChildren(card);
  box.hidden = false;
  save.focus();
}

function coach(text: string | null) {
  const c = $('coach');
  if (!text) { c.hidden = true; return; }
  const close = el('button', 'pill', 'Got it') as HTMLButtonElement;
  close.onclick = () => { c.hidden = true; };
  // 0.9.9.9.9.6 (round 4): Master Fumi gives the tip; in the first battle it can be skipped
  const peek = guideEl('small');
  const btns = el('div', 'coach-btns');
  if (stage === 'battle') {
    const skip = el('button', 'pill', 'Skip the battle') as HTMLButtonElement;
    skip.onclick = () => skipTutorialBattle();
    btns.append(skip);
  }
  btns.append(close);
  c.replaceChildren(peek, el('b', '', 'Tip'), el('span', '', text), btns);
  c.classList.add('coach-guided');
  c.hidden = false;
}
/** 0.9.9.9.9.6 (round 4): out of the first battle — straight back to the menu, the tutorial done */
export function skipTutorialBattle() {
  if (stage !== 'battle') return;
  void api.event('tutorial_skip_battle');
  // (0.9.9.9.9.9 round 10: then the rest of the school, as after the battle)
  stage = 'after';
  void api.tutorialDone().catch(() => {});
  coach(null);
  if (touring) { touring = false; hooks.pause?.(false); }
  hooks.skipBattle?.();
  setTimeout(() => { if (stage === 'after' && !afterStarted) { if (ui.currentScreen() !== 'menu') ui.show('menu'); menuTour(); } }, 1500);
}
