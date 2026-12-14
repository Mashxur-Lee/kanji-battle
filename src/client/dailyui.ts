// Daily challenge: the same 10 words for everyone today (2 each from N5 to N1). Type each reading
// (kana or romaji) within 15 s — checked on the server, one word at a time. One try a day; the board
// ranks by correct answers, then total time.

import { locale, tr } from './i18n';
import { staffSvg } from './art2d';
import { LEVEL_LABEL } from '../shared/protocol';
import * as offline from './offline';
import { api, type DailyAnswer, type DailyOverview, type DailyPast, type DailyWord } from './api';
import { leagueCrest, leagueRewards, leagueCard, showLeagueUp, showShieldSaved } from './leagueup';
import * as audio from './audio';
import * as ui from './ui';
import { tickCards } from './decks';
import { useGameKb } from './gamekb';
import { tasksChanged } from './dailytasks';

const $ = ui.$;
const el = (tag: string, cls = '', text?: string | number) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
};
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
/** 0.9.9.9.5: the words change at midnight where you are (with the daily tasks and the streak): in how long */
const nextReset = () => {
  const d = new Date(); d.setHours(24, 0, 0, 0);
  const min = Math.max(1, Math.round((d.getTime() - Date.now()) / 60_000));
  const h = Math.floor(min / 60), m = min % 60;
  return `at midnight - in ${h ? `${h} h ` : ''}${m} min`; // (Russian: a pattern in i18n.ts)
};

let me = '';
let word: DailyWord | null = null;
let timer = 0;
let busy = false;
let results: boolean[] = [];
/** 0.9.9.9.6.6: the friend you race (the best of your friends who played today's ten in your league) */
let ghost: DailyOverview['ghost'] = null;

/** Whether today's challenge is still open for you (menu badge). */
export async function dailyPending(): Promise<boolean> {
  try { return !(await api.daily()).mine; } catch { return false; }
}

export async function openDaily(userId: string) {
  me = userId;
  setWhen('today');
  ui.show('daily');
  $('dailyMain').replaceChildren(el('p', 'hint', 'Loading…'));
  // (0.9.9.9.7.1: the Daily challenge is played online only — offline, the page says so instead of "Loading…")
  try { renderOverview(await api.daily()); } catch (e) { if (offline.isOffline()) $('dailyMain').replaceChildren(el('p', 'hint', (e as Error).message)); else ui.toast((e as Error).message); }
}

// 0.9.9.8.2: a tab per league above the board (yours first selected); each shows that league's results today
let boardLeague = '';
function renderBoard(o: DailyOverview) {
  const list = $('dailyBoard');
  const show = boardLeague || o.league || 'KANA';
  const rows = o.boards?.[show] ?? (show === o.league ? o.board : []);
  let tabs = document.getElementById('dailyTabs');
  if (!tabs) { tabs = el('div', 'daily-tabs'); tabs.id = 'dailyTabs'; tabs.setAttribute('role', 'tablist'); list.before(tabs); }
  tabs.hidden = !o.boards;
  tabs.replaceChildren(...LEAGUES.map((l) => {
    const b = el('button', `dt-tab${l === show ? ' on' : ''}${l === o.league ? ' mine' : ''}`, l === 'KANA' ? 'かな' : l) as HTMLButtonElement;
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(l === show));
    b.title = LEAGUE_NAME[l];
    const n = o.boards?.[l]?.length ?? 0;
    if (n) b.append(el('small', 'dt-n', n));
    b.onclick = () => { boardLeague = l; renderBoard(o); };
    return b;
  }));
  $('dailyBoardTitle').textContent = `${tr('League')}: ${LEAGUE_NAME[show]}${show === o.league ? ` · ${tr('yours')}` : ''}`;
  if (!rows.length) { list.replaceChildren(el('li', 'hint', show === o.league ? 'Nobody has played today yet - be the first!' : tr('Nobody in this league has played today yet.'))); return; }
  // 0.9.9.9.9.9 (round 7, the owner: "in leaderboard, show promotions and demotions"): who moves up (7/10 or better) and who
  // moves down (2/10 or less) — each row marked, and a line where each group begins (none to go up from N1, down from かな)
  const at = LEAGUES.indexOf(show as never), upAt = o.promoteAt ?? 7, downAt = o.demoteAt ?? 2;
  const move = (c: number) => (c >= upAt && at < LEAGUES.length - 1 ? 'up' : c <= downAt && at > 0 ? 'down' : 'stay');
  const moves = new Set(rows.map((r) => move(r.correct)));
  const out: HTMLElement[] = [];
  let last = '';
  rows.forEach((r, i) => {
    const m = move(r.correct);
    if (m !== last && moves.size > 1) {
      const z = el('li', `db-zone db-zone-${m}`);
      z.append(el('span', 'db-zone-t', m === 'up' ? `${tr('Moving up')} · ${upAt}/${o.total}+` : m === 'down' ? `${tr('Moving down')} · ${downAt}/${o.total} ${tr('or less')}` : tr('Staying')));
      out.push(z);
    }
    last = m;
    const li = el('li', `${r.id === me ? 'me ' : ''}db-${m}`);
    const arrow = el('span', 'db-move', m === 'up' ? '▲' : m === 'down' ? '▼' : '');
    arrow.setAttribute('aria-label', m === 'up' ? tr('Moving up') : m === 'down' ? tr('Moving down') : tr('Staying'));
    li.append(el('span', 'db-rank', i + 1), el('span', 'db-name', r.name), arrow, el('span', 'db-score', `${r.correct}/${o.total}`), el('span', 'db-time', secs(r.ms)));
    if (r.ai) li.querySelector('.db-name')!.append(ui.aiChip()); // (0.9.9.9.9.8 round 7)
    out.push(li);
  });
  list.replaceChildren(...out);
}

/** the words you missed as red cards, ticked = in Struggling spells; tap one to keep it out (0.9.9.3) */
function missedBlock(o: DailyOverview): HTMLElement[] {
  const missed = (o.words ?? []).filter((w) => w.ok === false && w.id);
  if (!missed.length) return [];
  const grid = el('div', 'grid small daily-missed');
  const cards = missed.map((w) => {
    const card = el('div', 'card miss-card'); card.tabIndex = 0;
    const k = el('div', 'k', w.kanji); k.lang = 'ja';
    const r = el('div', 'r', w.reading); r.lang = 'ja';
    card.append(k, r, el('div', 'm', w.meaning));
    grid.append(card);
    return { card, id: w.id! };
  });
  const set = tickCards(cards, (id, on) => { void (on ? api.deckAdd('struggling', [id]) : api.deckRemove('struggling', [id])).catch((e) => ui.toast((e as Error).message)); });
  // as they are now: a word you unticked earlier is no longer in Struggling spells (0.9.9.3.2)
  void api.deckWords('struggling').then((r) => { const have = new Set(r.words.map((w) => w.vocabId)); for (const c of cards) set(c.id, have.has(c.id)); }).catch(() => { /* offline: keep the ticks */ });
  return [el('h4', '', 'Missed - ticked words go to Struggling spells'), grid];
}

// 0.9.9.7.3: leagues — Kana → N5 → N4 → N3 → N2 → N1; 7 / 10 or better (0.9.9.9.5; was 9) moves you up one
const LEAGUES = ['KANA', 'N5', 'N4', 'N3', 'N2', 'N1'] as const;
const LEAGUE_NAME: Record<string, string> = { KANA: 'ひらがな・カタカナ', N5: 'N5', N4: 'N4', N3: 'N3', N2: 'N2', N1: 'N1' };
let league = 'KANA';
let passedNow: string[] = []; // 0.9.9.9.6.4: the leagues you've passed (their rewards are yours) — round 7: reached
// 0.9.9.9.6.1: the leagues as a track of crests — the ones behind you lit, yours big with a "you" marker, the ones
// ahead dim with what they bring under them (that league's frame on your picture; a character at N4, N3, N2)
function ladder(current: string, next?: string) {
  const row = el('div', 'lg-track');
  const ci = LEAGUES.indexOf(current as never);
  next ??= LEAGUES[ci + 1]; // (the one you're climbing to glows even before today's try)
  const fill = el('div', 'lg-track-line');
  fill.style.setProperty('--p', `${(Math.max(0, ci) / (LEAGUES.length - 1)) * 100}%`);
  row.append(fill);
  LEAGUES.forEach((l, i) => {
    const state = i < ci ? 'done' : i === ci ? 'now' : 'ahead';
    const step = el('div', `lg-step ${state}${next && next !== current && l === next ? ' next' : ''}`);
    step.append(leagueCrest(l, state === 'now' ? 'mid' : 'small'));
    const name = el('span', 'lg-name', l === 'KANA' ? 'かな' : l); name.lang = 'ja';
    step.append(name);
    if (state === 'now') step.append(el('span', 'lg-you', tr('You')));
    // (0.9.9.9.6.4: a league's rewards come when you pass it — shown on yours and the ones ahead; round 7: when you reach it —
    // on the ones ahead you haven't reached yet)
    const { border, sword } = leagueRewards(l);
    if (state === 'ahead' && !passedNow.includes(l) && (border || sword)) {
      const rw = el('div', 'lg-rw');
      if (border) { const d = el('span', `avatar lg-rw-av${ui.borderCls(border.id)}`, (ui.myName() || '✦').slice(0, 1).toUpperCase()); d.title = tr(`${border.name} border`); rw.append(d); }
      if (sword) { const c = el('span', 'lg-rw-char lg-rw-sword'); c.innerHTML = staffSvg(sword.id); c.title = sword.name; rw.append(c); } // (0.9.9.9.9.5: the league's sword)
      step.append(rw);
    }
    row.append(step);
  });
  return row;
}
function renderOverview(o: DailyOverview) {
  league = o.league ?? 'KANA';
  ghost = o.ghost ?? null;
  passedNow = o.passed ?? [];
  boardLeague = '';
  renderBoard(o);
  const main = $('dailyMain');
  const date = `Challenge of ${new Date(`${o.day}T12:00:00Z`).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}`;
  if (o.mine) {
    const words = el('div', 'daily-words');
    for (const w of o.words ?? []) {
      // right ✓ / wrong ✗ (older results without marks show neither)
      const row = el('div', 'dw' + (w.ok === true ? ' ok' : w.ok === false ? ' no' : ''));
      const k = el('span', 'dw-k', w.kanji); k.lang = 'ja';
      const r = el('span', 'dw-r', w.reading); r.lang = 'ja';
      const lv = el('span', 'dw-l', LEVEL_LABEL[w.level]);
      if (w.ok !== null) lv.prepend(el('b', 'dw-mark', w.ok ? '✓ ' : '✗ '));
      row.append(lv, k, r, el('span', 'dw-m', w.meaning));
      words.append(row);
    }
    // (round 6: tomorrow's league can be lower too — 2/10 or less moves you down)
    const step = o.nextLeague ? LEAGUES.indexOf(o.nextLeague as never) - LEAGUES.indexOf(league as never) : 0;
    const up = step > 0, down = step < 0;
    // (0.9.9.9.9.9 round 9: a score that moves you down, and you didn't move - your shield took it)
    const held = o.shield !== undefined && !up && !down && league !== 'KANA' && o.mine.correct <= (o.demoteAt ?? 2);
    const nextL = LEAGUES[LEAGUES.indexOf((o.nextLeague ?? league) as never) + 1];
    main.replaceChildren(
      el('p', 'sub', date),
      ladder(league, o.nextLeague),
      leagueCard(up ? o.nextLeague! : league, nextL, o.promoteAt ?? 7, passedNow, o.shield),
      el('div', 'daily-score', `${o.mine.correct} / ${o.total}`),
      el('p', `center league-note${up ? ' up' : down ? ' down' : held ? ' held' : ''}`, up ? `▲ ${tr('Promoted')}: ${LEAGUE_NAME[o.nextLeague!]} - ${tr('tomorrow you play in the new league')}`
        : down ? `▼ ${tr('Moved down')}: ${LEAGUE_NAME[o.nextLeague!]} - ${tr('tomorrow you play in that league')}`
        : held ? `${tr('Your shield held')}: ${LEAGUE_NAME[league]} - ${tr('you stay in your league')}`
        : `${tr('Get')} ${o.promoteAt ?? 7}/${o.total} ${tr('to move up a league')} · ${o.demoteAt ?? 2}/${o.total} ${tr('or less moves you down')}`),
      el('p', 'center', `${secs(o.mine.ms)} · rank ${o.rank} today`),
      el('p', 'hint center', `10 new words ${nextReset()}.`),
      el('h4', '', "Today's words"), words,
      ...missedBlock(o),
    );
    return;
  }
  const start = el('button', 'big', o.inProgress ? 'Continue' : 'Start') as HTMLButtonElement;
  start.onclick = () => void begin();
  const nextL = LEAGUES[LEAGUES.indexOf(league as never) + 1];
  main.replaceChildren(
    el('p', 'sub', date),
    ladder(league),
    leagueCard(league, nextL, o.promoteAt ?? 7, passedNow, o.shield),
    el('p', '', league === 'KANA'
      ? `Ten kana, the same for everyone in your league today: five hiragana, five katakana. Type each in romaji and press Enter - ${o.wordMs / 1000} s each. Get ${o.promoteAt ?? 7}/10 or better to move up to N5.`
      : `Ten ${league} words, the same for everyone in your league today, easiest first. Type the reading (kana or romaji) and press Enter - ${o.wordMs / 1000} s per word. Get ${o.promoteAt ?? 7}/10 or better to move up a league.`),
    el('p', 'hint', 'One try a day: most correct wins, then fastest. Everyone starts in the kana league.'),
    el('p', 'hint', `Every correct word gives 30 XP (+100 for a perfect 10). New words ${nextReset()}.`),
    ...(ghost ? [ghostCard(ghost)] : []),
    start,
  );
}

// ── 0.9.9.9.6.6: race a friend — their run word by word beside yours ──
function ghostCard(g: NonNullable<DailyOverview['ghost']>) {
  const c = el('div', 'daily-ghost');
  const who = el('span', 'dg-who'); who.append(el('i', 'dg-ic', '影'), el('b', '', g.name));
  c.append(el('small', 'dg-lbl', tr('Race a friend')), who, el('span', 'dg-score', `${g.correct}/10 · ${secs(g.ms)}`));
  return c;
}
/** while you play: your dots and theirs, up to the word you're on */
function ghostRace(g: NonNullable<DailyOverview['ghost']>, index: number, total: number) {
  const box = el('div', 'daily-race');
  const row = (name: string, marks: Array<boolean | null>, cls: string) => {
    const r = el('div', `dr-row ${cls}`);
    const d = el('span', 'dr-dots');
    for (let i = 0; i < total; i++) d.append(el('i', marks[i] === true ? 'ok' : marks[i] === false ? 'no' : ''));
    r.append(el('span', 'dr-name', name), d, el('b', 'dr-n', String(marks.filter((x) => x === true).length)));
    return r;
  };
  const theirs = Array.from({ length: total }, (_, i) => (i < index ? g.marks[i] === '1' : null));
  const yours = Array.from({ length: total }, (_, i) => (i < results.length ? results[i] : null));
  box.append(row(tr('You'), yours, 'me'), row(g.name, theirs, 'them'));
  return box;
}

async function begin() {
  if (busy) return;
  busy = true;
  results = [];
  try { word = (await api.dailyStart()).word; } catch (e) { ui.toast((e as Error).message); busy = false; return void openDaily(me); }
  busy = false;
  renderPlay(null);
}

function renderPlay(last: DailyAnswer | null) {
  if (!word) return;
  const main = $('dailyMain');
  const dots = el('div', 'daily-dots');
  for (let i = 0; i < word.total; i++) dots.append(el('i', i < results.length ? (results[i] ? 'ok' : 'no') : i === word.index ? 'now' : ''));
  const k = el('div', 'daily-kanji', word.kanji); k.lang = 'ja';
  const bar = el('div', 'timer thin'); const fill = el('div'); bar.append(fill);
  const input = el('input', 'daily-input') as HTMLInputElement;
  input.lang = 'ja'; input.autocomplete = 'off'; input.spellcheck = false; input.placeholder = tr(league === 'KANA' ? 'romaji' : 'reading (かな or romaji)');
  input.addEventListener('paste', (e) => e.preventDefault());
  const skip = el('button', 'pill', 'Skip') as HTMLButtonElement;
  const fb = el('div', 'daily-fb');
  if (last) {
    fb.className = `daily-fb ${last.correct ? 'ok' : 'no'}`;
    const kk = el('span', 'rk', last.kanji); kk.lang = 'ja';
    const rr = el('span', 'rr', last.reading); rr.lang = 'ja';
    fb.append(el('b', '', last.correct ? '✓' : '✗'), kk, rr, el('span', '', last.meaning));
  }
  main.replaceChildren(el('div', 'daily-head', `Word ${word.index + 1} of ${word.total} · ${LEVEL_LABEL[word.level]}`), ghost ? ghostRace(ghost, word.index, word.total) : dots, k, bar, input, skip, fb);
  input.focus();
  useGameKb(input, { skip: () => void submit('') }); // 0.9.9.7: phones type with the game keyboard here too
  // the clock (the server keeps the real one)
  const t0 = performance.now(), limit = word.timeLimitMs;
  clearInterval(timer);
  timer = window.setInterval(() => {
    const left = Math.max(0, limit - (performance.now() - t0));
    fill.style.width = `${(left / limit) * 100}%`;
    if (left <= 0) void submit('');
  }, 100);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) void submit(input.value); });
  skip.onclick = () => void submit('');
}

async function submit(text: string) {
  if (busy || !word) return;
  busy = true;
  clearInterval(timer);
  try {
    const r = await api.dailyAnswer(text);
    results.push(r.correct);
    if (r.correct) audio.sfx.correct(1); else audio.sfx.wrong();
    if (r.next) { word = r.next; busy = false; renderPlay(r); return; }
    word = null;
    busy = false;
    useGameKb(null);
    const o = await api.daily();
    renderOverview(o);
    if (r.done) {
      tasksChanged.cb(); // (0.9.9.9.9.9 round 5: a streak task - the day kept shows its moment now, not back on the menu)
      ui.toast(`Daily challenge: ${r.done.correct}/10 · rank ${r.done.rank} of ${r.done.players}${r.done.xp ? ` · +${r.done.xp} XP` : ''}`, 6000); // (0.9.9.9.7.1: always online now)
      // 0.9.9.9.6: a league up is a moment — its own screen, with the rewards (it was a toast)
      // (0.9.9.9.6.4: with the rewards of the league you just passed — the top one has no next league)
      // (0.9.9.9.9.9 round 7: with the rewards of the league you reached — up to N4, N4's; your first challenge, the Kana league's)
      if (r.done.promoted || r.done.reached?.length) { const up = r.done.promoted ?? null, got = r.done.reached ?? []; setTimeout(() => void showLeagueUp(me, up, got), 1200); }
      if (r.done.correct === 10) audio.sfx.go();
      if (r.done.demoted) setTimeout(() => ui.toast(`▼ ${tr('Moved down')}: ${LEAGUE_NAME[r.done!.demoted!]} - ${tr('tomorrow you play in that league')}`, 6000), 1400); // (round 6)
      if (r.done.shielded) { const kept = r.done.shielded; setTimeout(() => showShieldSaved(kept), 1400); } // (round 9: the shield took it)
    }
  } catch (e) {
    busy = false;
    ui.toast((e as Error).message);
    void openDaily(me);
  }
}

$('dailyBack').onclick = () => { clearInterval(timer); word = null; ui.show('menu'); };

// ── 0.9.9.9.6: earlier days — each league's ten words (with readings and meanings), its board, and how you did ──
let pastDay = '';
let pastLeague = '';
function setWhen(w: 'today' | 'past') {
  for (const b of document.querySelectorAll<HTMLElement>('#dailyWhen [data-when]')) b.setAttribute('aria-selected', String(b.dataset.when === w));
  $('dailyToday').hidden = w !== 'today';
  $('dailyPast').hidden = w !== 'past';
}
const dayShift = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function openPast(day?: string) {
  setWhen('past');
  if (word) return; // (not in the middle of today's run)
  const box = $('dailyPast');
  box.replaceChildren(el('p', 'hint', 'Loading…'));
  let o: DailyPast;
  try { o = await api.dailyPast(day); } catch (e) { box.replaceChildren(el('p', 'hint', (e as Error).message)); return; }
  pastDay = o.day;
  if (!pastLeague || !o.leagues[pastLeague]) pastLeague = o.played ?? o.league ?? 'KANA';
  renderPast(o);
}
function renderPast(o: DailyPast) {
  const box = $('dailyPast');
  const today = localToday();
  const nav = el('div', 'dp-nav');
  const prev = el('button', 'pill', '‹') as HTMLButtonElement;
  const next = el('button', 'pill', '›') as HTMLButtonElement;
  prev.type = next.type = 'button';
  prev.setAttribute('aria-label', tr('Earlier')); next.setAttribute('aria-label', tr('Later'));
  const back = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${o.day}T12:00:00Z`)) / 86_400_000);
  prev.disabled = back >= 7; next.disabled = back <= 1;
  prev.onclick = () => void openPast(dayShift(pastDay, -1));
  next.onclick = () => void openPast(dayShift(pastDay, 1));
  // 0.9.9.9.6.1: the date opens a calendar (the game's own, not the browser's)
  const title = el('button', 'dp-day', '') as HTMLButtonElement;
  title.type = 'button';
  title.append(el('span', 'dp-cal-ic', '暦'), el('span', '', back === 1 ? tr('Yesterday') : new Date(`${o.day}T12:00:00Z`).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })), el('span', 'dp-caret', '▾'));
  title.setAttribute('aria-haspopup', 'dialog');
  title.onclick = (e) => { e.stopPropagation(); toggleCalendar(nav, o.day); };
  nav.append(prev, title, next);
  const tabs = el('div', 'daily-tabs');
  tabs.setAttribute('role', 'tablist');
  for (const l of LEAGUES) {
    const b = el('button', `dt-tab${l === pastLeague ? ' on' : ''}${l === o.played ? ' mine' : ''}`, l === 'KANA' ? 'かな' : l) as HTMLButtonElement;
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(l === pastLeague));
    if (l === o.played) b.title = tr('You played this one');
    b.onclick = () => { pastLeague = l; renderPast(o); };
    tabs.append(b);
  }
  const lg = o.leagues[pastLeague];
  const left = el('div', 'prog-card dp-words');
  left.append(el('h3', '', `${tr('League')}: ${LEAGUE_NAME[pastLeague]}`));
  if (lg.mine) left.append(el('p', 'dp-mine', `${tr('You')}: ${lg.mine.correct} / ${o.total} · ${secs(lg.mine.ms)}`));
  const words = el('div', 'daily-words');
  for (const w of lg.words) {
    const row = el('div', 'dw' + (w.ok === true ? ' ok' : w.ok === false ? ' no' : ''));
    const k = el('span', 'dw-k', w.kanji); k.lang = 'ja';
    const rd = el('span', 'dw-r', w.reading); rd.lang = 'ja';
    const lv = el('span', 'dw-l', LEVEL_LABEL[w.level]);
    if (w.ok !== null) lv.prepend(el('b', 'dw-mark', w.ok ? '✓ ' : '✗ '));
    row.append(lv, k, rd, el('span', 'dw-m', w.meaning));
    words.append(row);
  }
  left.append(words);
  const right = el('div', 'prog-card daily-side');
  right.append(el('h3', '', tr('Results')));
  const ol = el('ol', 'daily-board');
  if (!lg.board.length) ol.append(el('li', 'hint', tr('Nobody played this league that day.')));
  lg.board.forEach((r, i) => {
    const li = el('li', r.id === me ? 'me' : '');
    li.append(el('span', 'db-rank', i + 1), el('span', 'db-name', r.name), el('span', 'db-score', `${r.correct}/${o.total}`), el('span', 'db-time', secs(r.ms)));
    if (r.ai) li.querySelector('.db-name')!.append(ui.aiChip()); // (0.9.9.9.9.8 round 7)
    ol.append(li);
  });
  right.append(ol);
  const body = el('div', 'daily-body dp-body');
  body.append(left, right);
  box.replaceChildren(nav, tabs, body);
}
// ── 0.9.9.9.6.1: the calendar — this month in kanji (十一月), the days you can look at lit, the chosen one gold ──
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
const MONTH_K = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
let calMonth = '';
function toggleCalendar(anchor: HTMLElement, chosen: string) {
  const open = document.getElementById('dpCal');
  if (open) { open.remove(); return; }
  calMonth = chosen.slice(0, 7);
  const cal = el('div', 'dp-cal');
  cal.id = 'dpCal';
  cal.setAttribute('role', 'dialog'); cal.setAttribute('aria-label', tr('Pick a day'));
  anchor.append(cal);
  drawCalendar(cal, chosen);
  setTimeout(() => document.addEventListener('pointerdown', function away(e) {
    if (!cal.isConnected) return document.removeEventListener('pointerdown', away);
    if (!(e.target as Element).closest('#dpCal, .dp-day')) { cal.remove(); document.removeEventListener('pointerdown', away); }
  }), 0);
}
function drawCalendar(cal: HTMLElement, chosen: string) {
  const today = localToday();
  const first = dayShift(today, -7), last = dayShift(today, -1); // (the days the server shows)
  const [y, m] = calMonth.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1)), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const head = el('div', 'dp-cal-head');
  const pm = el('button', 'dp-cal-nav', '‹') as HTMLButtonElement, nm = el('button', 'dp-cal-nav', '›') as HTMLButtonElement;
  pm.type = nm.type = 'button';
  const prevMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  pm.disabled = prevMonth < first.slice(0, 7); nm.disabled = nextMonth > last.slice(0, 7);
  pm.onclick = () => { calMonth = prevMonth; drawCalendar(cal, chosen); };
  nm.onclick = () => { calMonth = nextMonth; drawCalendar(cal, chosen); };
  const t = el('div', 'dp-cal-title');
  const mk = el('b', 'dp-cal-k', MONTH_K[m - 1]); mk.lang = 'ja';
  t.append(mk, el('span', '', `${new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(locale(), { month: 'long', timeZone: 'UTC' })} ${y}`));
  head.append(pm, t, nm);
  const grid = el('div', 'dp-cal-grid');
  for (const w of WEEK) { const c = el('span', `dp-cal-w${w === '日' ? ' sun' : w === '土' ? ' sat' : ''}`, w); c.lang = 'ja'; grid.append(c); }
  for (let i = 0; i < start.getUTCDay(); i++) grid.append(el('span', 'dp-cal-pad'));
  for (let d = 1; d <= days; d++) {
    const iso = `${calMonth}-${String(d).padStart(2, '0')}`;
    const ok = iso >= first && iso <= last;
    const b = el('button', `dp-cal-d${iso === chosen ? ' on' : ''}${iso === today ? ' today' : ''}${ok ? ' ok' : ''}`, d) as HTMLButtonElement;
    b.type = 'button'; b.disabled = !ok;
    if (ok) b.onclick = () => { cal.remove(); void openPast(iso); };
    grid.append(b);
  }
  cal.replaceChildren(head, grid, el('p', 'dp-cal-note', tr('The last 7 days can be looked at')));
}
for (const b of document.querySelectorAll<HTMLElement>('#dailyWhen [data-when]')) {
  b.onclick = () => {
    if (word) return ui.toast(tr('Finish today’s challenge first'), 2500);
    if (b.dataset.when === 'past') void openPast(pastDay || undefined);
    else setWhen('today');
  };
}
