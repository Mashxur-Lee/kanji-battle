// 0.9.9.9.9.7 (round 2): Song lyrics — a song plays, its line shows with some words hidden, and you type them in
// romaji as it is sung. The music never stops for you (0.9.9.9.9.9 round 13; it waited at a line's end): each letter turns
// green or red and you go on, and the result is how many letters were right out of all.
// Round 3: the owner's own songs (shared/songs.ts), from easy to hard, each with what to study first.
// Round 4: played like the owner's reference — one row of letter slots, each letter green or red as you type.
// Round 6 (the owner's list):
//   · Back a line keeps what you typed in it (it was empty again); the line is heard again, its words still there.
//   · While nothing is to be typed — before a line, or once you have typed it before it ends — the words and the box
//     step aside for a visualizer of the music (bars rising from the middle, a countdown to the next line); the wave on
//     the stage is gone.
//   · Easy hides a random half of a line's words each time — real words, not の・に・は — and never the line's last one
//     (it is sung while you finish the others).
//   · Stars for the difficulty; your best beside each song; Hard opens for a song once you get 80% on its Medium.
//   · Before a song: its words you haven't studied can go into a deck called Music, and its grammar lessons are offered.
//   · An editor for admins: each line's start and end set while the song plays (or nudged), a line made "nothing to
//     type", saved on the server for everyone (shared/songs.ts stays the default).
// The game's own music is silent on this page (main.ts).
import { endWord, isStudyWord, lineWords, SONGS, songPct, songTimeline, studyForms, typeLetter, type LetterMarks, type Song, type StudyWord, type StudyGrammar, type TimedLine, pickHidden, UNLOCK_SCORE, kanjiChoices, wordSpans, type KanjiTable, type SongMode, type WordSpan } from '../shared/songs';
import { jpLine, openGrammarLesson, patternEl } from './grammarui';
import { parseLine } from '../shared/chesslines';
import { loadKanji } from './kanjihelp';
import { DECK_LABEL } from './decks';
import { openDictionary } from './dictui';
import { songTour } from './tutorial';
import type { DeckId } from '../shared/srs';
import { lang, tr } from './i18n';
import { api, type SongPlay } from './api';
import * as audio from './audio';
import * as ui from './ui';
import { celebrate } from './achievements';

const $ = ui.$;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const t = (x: { en: string; ru: string }) => (lang() === 'ru' ? x.ru : x.en);
const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard', 'Very hard', 'Hardest'];
const PREFS = 'kw:songPrefs';
/**
 * 0.9.9.9.9.8 (round 15, the owner: "add audio adjuster for song lyrics in settings"): the songs' own volume (Settings →
 * Audio, saved in this browser) — it was always 90%
 */
const SONG_VOL = 'kw:songVol';
let songVol = (() => { try { const v = localStorage.getItem(SONG_VOL); return v === null || !Number.isFinite(Number(v)) ? 0.9 : Math.max(0, Math.min(1, Number(v))); } catch { return 0.9; } })();
export const getSongVolume = () => songVol;
export function setSongVolume(v: number) {
  songVol = Math.max(0, Math.min(1, v));
  try { localStorage.setItem(SONG_VOL, String(songVol)); } catch { /* private mode */ }
  if (player && !player.paused) player.volume = songVol; // (heard at once; a fade at a line's end takes it from here)
}
/** a line shows (and can be typed) this long before it is sung */
const LEAD = 0.5;

type Mode = SongMode; // (0.9.9.9.9.8 round 18: and 'pick')
/** a mode's name on the screen */
// (round 19, the owner: "make the pick difficulity easy, easy where you write should be medium and hard stays as hard"): the
// levels' names — Pick is Easy, typing half the words is Medium (the ids stay: the scores kept on the server are theirs)
const modeName = (m: Mode) => tr(m === 'hard' ? 'Hard' : m === 'pick' ? 'Easy' : 'Medium');
/** shown: not hidden · todo: to type or pick · ok: right · hint: shown to you, or (Easy) a wrong pick · miss: typed with a wrong letter, or not in time */
type WordState = 'shown' | 'todo' | 'ok' | 'hint' | 'miss';
export { pickHidden, UNLOCK_SCORE };
interface LineState { words: string[]; state: WordState[]; /** (round 13) each word's letters as they were typed (shared/songs.ts typeLetter) */ marks: LetterMarks[]; /** Easy: the hint was asked for, the pick was wrong */ hinted: boolean[]; wrong: boolean[]; /** (round 18) Pick: each hidden word's four choices and the right one (round 19: four writings) */ choices: Array<{ choices: string[]; right: number } | null>; /** (round 19) Pick: where each word is in the line as written */ spans: Array<WordSpan | null> }
let song: Song | null = null;
let lines: TimedLine[] = [];
let ls: LineState[] = [];
let li = 0;
/** (round 6) a line heard again after Back: shown with its words, until the next one is due */
let review = -1;
let player: HTMLAudioElement | null = null;
let raf = 0;
let mode: Mode = 'easy';
let admin = false;
let showJp = true, showTr = true;
let best: Record<string, { easy?: number; hard?: number; pick?: number }> = {};
let timing: Record<string, { times: Array<number | null>; ends: Array<number | null>; unsure: boolean[] }> = {};
/** 0.9.9.9.9.8 (round 8): the songs an admin turned off — out of everyone's list (an admin still sees them, marked, to turn on again) */
let hiddenSongs = new Set<string>();
try { const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as { jp?: boolean; tr?: boolean }; showJp = p.jp !== false; showTr = p.tr !== false; } catch { /* private mode */ }
const keepPrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify({ jp: showJp, tr: showTr })); } catch { /* private mode */ } };
/** main.ts: admins may edit a song's timing */
export function setSongsAdmin(on: boolean) { admin = on; }

/** a song with the timing an admin saved in the editor (if any) */
function timed(s: Song): Song {
  const o = timing[s.id];
  if (!o || o.times.length !== s.lines.length) return s;
  return { ...s, times: o.times, ends: o.ends, lines: s.lines.map((l, i) => ({ ...l, unsure: o.unsure[i] ?? l.unsure })) };
}
const ready = (s: Song) => { const x = timed(s); return x.lines.length > 0 && !!x.times && x.times.length === x.lines.length && x.times.some((v) => v !== null); };

// ── 0.9.9.9.9.8: what you already have — your decks (for "Add to a deck"), the lessons you passed, and each song word's
// place in your decks (green once you are learning it). Loaded when the songs open, so Sing's "Before you sing" opens at
// once (it waited on three calls in a row — a second press opened it twice) ──
type Know = { rank: 0 | 1 | 2 | 3; decks: string[] }; // 0 in a deck, not started · 1 learning · 2 learned · 3 mastered (21 days or more)
interface Mine { decks: Array<{ id: string; name: string }>; passed: Set<string>; know: Map<string, Know> }
let mine: Promise<Mine> | null = null;
let mineNow: Mine | null = null;
const MUSIC_DECK = /^(music|музыка)$/i;
function loadMine(): Promise<Mine> {
  mine ??= (async () => {
    const know = new Map<string, Know>();
    const put = (kanji: string, reading: string, deck: string, row: { state: string; intervalDays: number }) => {
      const rank = (row.state === 'new' ? 0 : row.state === 'review' ? (row.intervalDays >= 21 ? 3 : 2) : 1) as Know['rank'];
      for (const k of [`${kanji}|${reading}`, kanji]) {
        const was = know.get(k);
        if (!was) know.set(k, { rank, decks: [deck] });
        else { if (rank > was.rank) was.rank = rank; if (!was.decks.includes(deck)) was.decks.push(deck); }
      }
    };
    const [decks, passed] = await Promise.all([
      api.userDecks().catch(() => ({ decks: [] as Array<{ id: string; name: string }> })),
      api.grammarPassed().catch(() => ({ passed: [] as string[] })),
    ]);
    const sys: DeckId[] = ['all', 'struggling', 'custom'];
    await Promise.all([
      ...sys.map((d) => api.deckWords(d).then((x) => { for (const w of x.words) put(w.kanji, w.reading, tr(DECK_LABEL[d]), w); }).catch(() => {})),
      ...decks.decks.map((d) => api.userDeckWords(d.id).then((x) => { for (const w of x.words) put(w.kanji, w.reading, d.name, w); }).catch(() => {})),
    ]);
    const m: Mine = { decks: decks.decks.map((d) => ({ id: d.id, name: d.name })), passed: new Set(passed.passed), know };
    mineNow = m;
    return m;
  })();
  return mine;
}
/** something changed (a word added, a deck made): load again, and redraw the song's page */
function reloadMine() { mine = null; void loadMine().then(() => { if (!$('songList').hidden) drawPicked(selected()); }); }
const knowOf = (w: StudyWord) => mineNow?.know.get(`${w.w}|${w.r}`) ?? mineNow?.know.get(w.w) ?? null;
const KNOW_LABEL = ['In a deck', 'Learning', 'Learned', 'Mastered'];
const LV_ORDER: Record<string, number> = { N5: 0, N4: 1, N3: 2, N2: 3, N1: 4 };
const levelOfGrammar = (g: StudyGrammar) => (g.lesson ? g.lesson.slice(0, 2).toUpperCase() : '');
/** back to the song menu from a lesson or the dictionary (the song you were on still picked) */
const FROM_SONGS = { label: 'Song lyrics', back: () => openSongs() };

export function openSongs() {
  stop();
  void loadMine().then(() => { if (!$('songList').hidden) drawPicked(selected()); });
  ui.show('songs');
  for (const id of ['songPlay', 'songTime']) $(id).hidden = true;
  $('songList').hidden = false;
  drawSelect(true);
  void api.songs().then((r) => { best = r.best; timing = r.timing; history = r.history ?? {}; hiddenSongs = new Set(r.hidden ?? []); if (!$('songList').hidden) drawSelect(false); justPlayed = ''; }).catch(() => { justPlayed = ''; /* offline: the built-in timings */ });
  void api.songFriends().then((r) => { friendBest = r.friends; if (!$('songList').hidden) drawPicked(selected()); }).catch(() => { /* offline, a guest: none */ });
}
/** (round 4) your friends' best on each song ("Ann got S on 白い手紙 — can you beat 96?") */
let friendBest: Array<{ id: string; name: string; best: Record<string, { easy?: number; hard?: number; pick?: number }> }> = [];

// ── 0.9.9.9.9.7 (round 8, the owner: "there should not be any buttons on the song window, when you press on it, on the
// left side the stats and your history of this music should appear … in the center the required words and grammar …
// and the music itself on the right side, make it in osu style"): a song select. The songs are cards on the right, the
// one picked slid out and lit (its chorus plays); its cover fills the page behind, blurred; the left shows your best on
// Easy and Hard and every play you made of it; the middle, its words and grammar to study; a bar at the bottom holds
// Easy / Hard and a big round Sing button that beats at the song's tempo. The cards have no buttons — a tap picks one,
// a tap on the picked one starts or stops its chorus; ↑ ↓ move, Enter sings. ──
const SEL_KEY = 'kw:songSel';
let selId = (() => { try { return localStorage.getItem(SEL_KEY) ?? ''; } catch { return ''; } })();
let selMode: Mode = 'pick'; // (round 19: Easy, the first level, picked to begin with)
let history: Record<string, SongPlay[]> = {};
const songsInOrder = () => [...SONGS].filter((s) => admin || !hiddenSongs.has(s.id)).sort((a, b) => a.difficulty - b.difficulty);
const selected = () => songsInOrder().find((s) => s.id === selId) ?? songsInOrder()[0];
const hardOpen = (s: Song) => (best[s.id]?.easy ?? 0) >= UNLOCK_SCORE;
const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`;

function drawSelect(first: boolean) {
  if (justPlayed) selId = justPlayed;
  const s = selected();
  selId = s.id;
  if (selMode === 'hard' && !hardOpen(s)) selMode = 'easy';
  // the cards, on the right
  medalMode = selMode;
  $('songCards').replaceChildren(...songsInOrder().map((x) => songCard(x, x.id === s.id)));
  drawPicked(s);
  if (first) requestAnimationFrame(() => $('songCards').querySelector<HTMLElement>('.ssc.on')?.scrollIntoView({ block: 'center' }));
}

/**
 * 0.9.9.9.9.9 (the owner: "the best grade beside the song name in song lyrics music list should show only for that
 * difficulity, for example if you have A as best in Easy and B as best in hard, if you swtich to hard it should show B"):
 * a card's medal is your best on the level picked below the page (it was the best of the hardest level played)
 */
function cardMedal(s: Song): HTMLElement | null {
  const v = best[s.id]?.[selMode];
  if (v === undefined) return null;
  const m = h('span', 'ssc-medal', undefined, { title: `${tr('Best')} (${modeName(selMode)}): ${v}%` });
  m.innerHTML = ring(v);
  return m;
}
/** the level the list's medals show (they change with it) */
let medalMode: Mode | '' = '';
function drawMedals() {
  if (medalMode === selMode) return;
  medalMode = selMode;
  for (const c of $('songCards').querySelectorAll<HTMLElement>('.ssc')) {
    c.querySelector('.ssc-medal')?.remove();
    const s = SONGS.find((x) => x.id === c.dataset.song), m = s && cardMedal(s);
    if (m) c.append(m);
  }
}

/** a song's card in the list: cover, title, stars, your best — no buttons */
function songCard(s: Song, on: boolean): HTMLElement {
  const c = h('div', `ssc d${s.difficulty}${on ? ' on' : ''}${ready(s) ? '' : ' soon'}${hiddenSongs.has(s.id) ? ' off' : ''}`, undefined, { role: 'option', tabindex: on ? '0' : '-1', 'aria-selected': String(on), 'data-song': s.id });
  const cover = h('span', 'sc-cover-btn', undefined, { 'data-song': s.id });
  cover.append(h('img', 'sc-cover', undefined, { src: `songs/${s.id}.webp`, alt: '', loading: 'lazy', decoding: 'async' }));
  const ring = h('span', 'sc-ring');
  ring.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="scr-track" cx="50" cy="50" r="${RING_R}"/><circle class="scr-fill" cx="50" cy="50" r="${RING_R}" stroke-dasharray="${RING_LEN.toFixed(2)}" stroke-dashoffset="${RING_LEN.toFixed(2)}"/></svg>`
    + '<span class="scr-icon"><svg class="scr-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg><svg class="scr-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg></span>';
  cover.append(ring);
  if (preview?.id === s.id) { preview.btn = cover; cover.classList.add('on'); }
  const text = h('span', 'ssc-text');
  text.append(h('b', 'ssc-jp', s.title.jp, { lang: 'ja' }), h('span', 'ssc-sub', `${s.title.romaji} · ${t(s.title)}`), stars(s.difficulty, 'sc-stars ssc-stars'));
  if (hiddenSongs.has(s.id)) text.append(h('span', 'ssc-off', tr('Turned off for everyone'))); // (round 8: an admin sees it, marked)
  c.append(cover, text);
  const m = cardMedal(s);
  if (m) c.append(m);
  // 0.9.9.9.9.9 (the owner: "the song preview should play only when you press on the song's cover image, and not the song
  // name"): the name picks the song (another song's preview stops); its cover plays the preview or stops it
  cover.setAttribute('role', 'button');
  cover.setAttribute('aria-label', tr('Listen to the chorus'));
  cover.title = tr('Listen to the chorus');
  cover.onclick = (e) => {
    e.stopPropagation();
    if (selId !== s.id) pick(s.id, false);
    if (preview?.id === s.id) stopPreview(); else if (ready(s)) startPreview(s, cover);
  };
  c.onclick = () => { if (selId !== s.id) pick(s.id, false); };
  c.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const list = songsInOrder(); const i = list.findIndex((x) => x.id === selId); const nx = list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; pick(nx.id, false); }
    else if (e.key === 'Enter') { e.preventDefault(); sing(); }
  };
  return c;
}
/** pick a song: its card slides out, its page fills in, its chorus plays */
function pick(id: string, listen: boolean) {
  selId = id;
  try { localStorage.setItem(SEL_KEY, id); } catch { /* private mode */ }
  const s = selected();
  if (selMode === 'hard' && !hardOpen(s)) selMode = 'easy';
  for (const el of $('songCards').querySelectorAll<HTMLElement>('.ssc')) { const on = el.dataset.song === id; el.classList.toggle('on', on); el.setAttribute('aria-selected', String(on)); el.tabIndex = on ? 0 : -1; }
  const el = $('songCards').querySelector<HTMLElement>('.ssc.on');
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  drawPicked(s);
  const cover = el?.querySelector<HTMLElement>('.sc-cover-btn');
  if (preview && preview.id !== id) stopPreview(); // (0.9.9.9.9.9: the song shown is the one you hear, or none)
  if (listen && cover && ready(s)) startPreview(s, cover);
}
/** the picked song's page: the cover behind, the title on top, your scores on the left, what to study in the middle */
function drawPicked(s: Song) {
  drawMedals(); // (0.9.9.9.9.9: the list's medals for the level picked)
  const bg = $<HTMLImageElement>('ssBg');
  if (!bg.src.endsWith(`songs/${s.id}.webp`)) { bg.classList.remove('in'); bg.src = `songs/${s.id}.webp`; bg.onload = () => bg.classList.add('in'); }
  $('songList').style.setProperty('--beat', `${(60 / s.bpm).toFixed(3)}s`);
  // the title and what kind of song it is
  const sung = timed(s).times?.filter((x) => x !== null).length ?? 0;
  const head = $('ssHead');
  head.replaceChildren(h('b', 'ssh-jp', s.title.jp, { lang: 'ja' }), h('span', 'ssh-sub', `${s.title.romaji} · ${t(s.title)}`));
  const meta = h('div', 'ssh-meta');
  meta.append(h('span', 'sc-lvl', s.level), stars(s.difficulty), h('span', 'ssh-chip', tr(DIFFICULTY[s.difficulty])), h('span', 'ssh-chip', `${s.bpm} BPM`), h('span', 'ssh-chip', mmss(s.length)), h('span', 'ssh-chip', tr('{n} lines').replace('{n}', String(sung))));
  head.append(meta);
  // your scores
  const left = $('ssLeft');
  const my = best[s.id] ?? {};
  const bests = h('div', 'ssl-bests');
  for (const m of ['pick', 'easy', 'hard'] as const) { // (round 18: Pick between them; round 19: Pick is Easy, first)
    const box = h('div', `ssl-best ${m}${m === 'hard' && !hardOpen(s) ? ' locked' : ''}`);
    const v = my[m];
    const pic = h('span', 'ssl-medal');
    if (v !== undefined) pic.innerHTML = ring(v); else pic.append(m === 'hard' && !hardOpen(s) ? lockIcon() : h('span', 'ssl-none', '—'));
    box.append(pic, h('small', '', modeName(m)), h('b', '', v !== undefined ? '' : m === 'hard' && !hardOpen(s) ? tr('Get {n}% on Medium to unlock Hard').replace('{n}', String(UNLOCK_SCORE)) : tr('Not played yet')));
    bests.append(box);
  }
  // (0.9.9.9.9.8 round 5, the owner: "the hard and easy results should be separate, because if someone plays a lot they can
  // confuse the results"): the plays, and their numbers, of the mode picked in the bar below (Easy / Hard)
  const allPlays = history[s.id] ?? [];
  const plays = allPlays.filter((p) => p.mode === selMode);
  const selName = modeName(selMode);
  const stat = (label: string, value: string) => { const x = h('span', 'ssl-stat'); x.append(h('b', '', value), h('small', '', label)); return x; };
  const stats = h('div', 'ssl-stats');
  const avg = plays.length ? Math.round(plays.reduce((a, p) => a + p.score, 0) / plays.length) : null;
  stats.append(stat(tr('Plays'), String(plays.length)), stat(tr('Average'), avg === null ? '—' : `${avg}%`));
  const list = h('ol', 'ssl-history');
  if (!plays.length) list.append(h('li', 'ssl-empty', allPlays.length ? tr('No plays on {mode} yet').replace('{mode}', selName) : tr('No plays yet - sing it once and your results show here')));
  plays.forEach((p, i) => {
    const row = h('li', `ssl-play${i === 0 && justPlayedAt && p.at >= justPlayedAt ? ' new' : ''}`);
    const pic = h('span', 'ssl-mini'); pic.innerHTML = ring(p.score);
    const main = h('span', 'ssl-main');
    main.append(h('b', '', `${p.score}%`), h('i', `ssl-mode ${p.mode}`, modeName(p.mode)));
    // (round 13: letters; a play from before it counted words)
    const sub = h('span', 'ssl-sub', tr(p.letters ? '{r} of {n} letters' : '{r} of {n} words').replace('{r}', String(p.right)).replace('{n}', String(p.total)));
    const when = h('time', 'ssl-when', new Date(p.at).toLocaleDateString(lang() === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' }), { datetime: new Date(p.at).toISOString() });
    row.append(pic, main, when, sub);
    list.append(row);
  });
  const how = h('button', 'ssl-how', tr('How the result works'), { type: 'button' }) as HTMLButtonElement; // (0.9.9.9.9.8)
  how.onclick = () => scoringGuide();
  const bestHead = h('div', 'ssl-headrow');
  bestHead.append(h('h3', 'ssl-h', tr('Your best')), how);
  // (round 4, the owner agreed: "per-song leaderboards … 'Your friend Ann got S on 白い手紙. Beat her?'"): (round 13: {name} got 92%) your friends' best on
  // this song and mode, the best first, and the one to beat
  const fr = friendBest.map((f) => ({ name: f.name, v: f.best[s.id]?.[selMode] })).filter((x): x is { name: string; v: number } => x.v !== undefined).sort((a, b) => b.v - a.v);
  const friends: HTMLElement[] = [];
  if (fr.length) {
    const mine = my[selMode] ?? -1, top = fr[0];
    const fl = h('ol', 'ssl-friends');
    for (const f of fr.slice(0, 5)) {
      const row = h('li', `ssl-friend${f.v > mine ? ' ahead' : ''}`);
      const pic = h('span', 'ssl-mini'); pic.innerHTML = ring(f.v);
      row.append(pic, h('span', 'ssl-fname', f.name), h('b', '', `${f.v}%`));
      fl.append(row);
    }
    friends.push(h('h3', 'ssl-h', tr('Friends')));
    if (top.v > mine) friends.push(h('p', 'ssl-beat', tr('{name} got {n}% on {song} - can you beat it?').replace('{name}', top.name).replace('{song}', s.title.jp).replace('{n}', String(top.v))));
    friends.push(fl);
  }
  left.replaceChildren(bestHead, bests, ...friends, h('h3', 'ssl-h', `${tr('History')} · ${selName}`), stats, list);
  // what to study: the words and the grammar
  const mid = $('ssMid');
  // (0.9.9.9.9.8: N5 first; a tap opens the word — add it to a deck; green once you're learning it, its words still clear)
  const words = h('div', 'ssm-words');
  for (const w of [...s.words].sort((a, b) => (LV_ORDER[a.level] ?? 5) - (LV_ORDER[b.level] ?? 5))) {
    const k = knowOf(w);
    const tile = h('button', `ssm-word lv-${w.level.toLowerCase()}${k ? (k.rank >= 1 ? ' known' : ' in-deck') : ''}`, undefined, { type: 'button', title: tr('Add to a deck') });
    tile.append(h('b', '', w.w, { lang: 'ja' }), h('span', 'ssm-r', w.r, { lang: 'ja' }), h('span', 'ssm-m', t(w)), h('i', 'ssm-lv', w.level));
    if (k) tile.append(h('span', 'ssm-state', tr(KNOW_LABEL[k.rank])));
    tile.onclick = () => wordCard(w);
    words.append(tile);
  }
  // (0.9.9.9.9.8: each with its level, N5 first; a lesson comes back to this song)
  const gram = h('div', 'ssm-grammar');
  for (const g of [...s.grammar].sort((a, b) => (LV_ORDER[levelOfGrammar(a)] ?? 5) - (LV_ORDER[levelOfGrammar(b)] ?? 5))) {
    const lv = levelOfGrammar(g);
    const gc = h('div', `ssm-gram${g.lesson && mineNow?.passed.has(g.lesson) ? ' passed' : ''}`);
    const top = h('div', 'ssm-gtop');
    top.append(patternEl('b', 'ssm-pat', g.pattern));
    if (lv) top.append(h('i', `ssm-glv lv-${lv.toLowerCase()}`, lv));
    gc.append(top, jpLine(g.example, 'ssm-ex'), h('span', 'ssm-m', t(g)));
    if (g.lesson) { const b = h('button', 'pill ssm-lesson', tr(mineNow?.passed.has(g.lesson) ? 'Lesson passed' : 'Lesson'), { type: 'button' }) as HTMLButtonElement; b.onclick = () => { stop(); openGrammarLesson(g.lesson!, FROM_SONGS); }; gc.append(b); }
    gram.append(gc);
  }
  mid.replaceChildren(h('p', 'ssm-about', t(s.about)), h('h3', 'ssl-h', `${tr('Words to know')} · ${s.words.length}`), words, ...(s.grammar.length ? [h('h3', 'ssl-h', `${tr('Grammar')} · ${s.grammar.length}`), gram] : []));
  // the bar: Easy / Hard, Sing, the editor for admins
  const ok = ready(s);
  const easyB = $<HTMLButtonElement>('ssEasy'), hardB = $<HTMLButtonElement>('ssHard');
  for (const [b, m] of [[easyB, 'easy'], [$<HTMLButtonElement>('ssPick'), 'pick'], [hardB, 'hard']] as const) { b.classList.toggle('on', selMode === m); b.setAttribute('aria-pressed', String(selMode === m)); }
  hardB.classList.toggle('locked', !hardOpen(s));
  hardB.title = hardOpen(s) ? tr('Every word but the last one or two of each line') : tr('Get {n}% on Medium to unlock Hard').replace('{n}', String(UNLOCK_SCORE));
  const singB = $<HTMLButtonElement>('ssSing');
  singB.disabled = !ok;
  $('ssSingText').textContent = ok ? tr('Sing') : tr(s.lines.length ? 'Coming soon' : 'Lyrics coming soon');
  $('ssEdit').hidden = !(admin && s.lines.length);
  // (round 8) an admin: this song on or off for everyone
  const vis = $<HTMLButtonElement>('ssHide');
  vis.hidden = !admin;
  const off = hiddenSongs.has(s.id);
  vis.textContent = tr(off ? 'Turn on for everyone' : 'Turn off for everyone');
  vis.classList.toggle('danger', !off);
  vis.onclick = async () => {
    if (!off && !(await ui.confirmBox(tr('Turn this song off?'), tr('Nobody sees it in the list until you turn it on again. Scores and plays are kept.'), tr('Turn off'), tr('Keep it on')))) return;
    vis.disabled = true;
    try { hiddenSongs = new Set((await api.songHidden(s.id, !off)).hidden); ui.toast(tr(off ? 'The song is back in everyone’s list' : 'The song is turned off for everyone')); drawSelect(false); }
    catch (e) { ui.toast((e as Error).message); }
    finally { vis.disabled = false; }
  };
}
function sing() { const s = selected(); if (ready(s)) void beforePlay(s, selMode); }

/** 0.9.9.9.9.8: a song word, opened from its card — where it is in your decks, and Add to a deck */
function wordCard(w: StudyWord) {
  const d = h('dialog', 'friend-dialog ssw-dialog') as HTMLDialogElement;
  const box = h('div', 'ssw');
  const k = knowOf(w);
  const head = h('div', `ssw-head lv-${w.level.toLowerCase()}${k && k.rank >= 1 ? ' known' : ''}`);
  head.append(h('b', 'ssw-w', w.w, { lang: 'ja' }), h('span', 'ssw-r', w.r, { lang: 'ja' }), h('p', 'ssw-m', t(w)), h('i', 'ssw-lv', w.level));
  box.append(head);
  box.append(h('p', 'ssw-state', k ? `${tr(KNOW_LABEL[k.rank])} · ${k.decks.join(', ')}` : tr('Not in your decks yet')));
  const acts = h('div', 'ssw-acts');
  const meaning = t(w).slice(0, 120);
  const add = (label: string, fn: () => Promise<string>) => {
    const b = h('button', 'pill', `+ ${label}`, { type: 'button' }) as HTMLButtonElement;
    b.onclick = async () => {
      b.disabled = true;
      try { ui.toast(await fn()); reloadMine(); d.close(); } catch (e) { ui.toast((e as Error).message); b.disabled = false; }
    };
    acts.append(b);
  };
  // (0.9.9.9.9.8 round 6: your own decks by name, or a new Music deck — Custom spells is no longer shown anywhere)
  for (const dk of mineNow?.decks ?? []) add(dk.name, async () => { const x = await api.userDeckAddRows(dk.id, [{ kanji: w.w, reading: w.r, meaning }]); return x.added ? `${w.w} → ${dk.name}` : `${w.w}: ${tr('already in')} ${dk.name}`; });
  if (!(mineNow?.decks ?? []).some((x) => MUSIC_DECK.test(x.name.trim()))) add(tr('A new Music deck'), async () => { const dk = (await api.userDeckCreate(tr('Music'))).deck; await api.userDeckAddRows(dk.id, [{ kanji: w.w, reading: w.r, meaning }]); return `${w.w} → ${tr('Music')}`; });
  const foot = h('div', 'ssw-foot');
  const dict = h('button', 'pill', tr('Open in the dictionary'), { type: 'button' }) as HTMLButtonElement;
  dict.onclick = () => { d.close(); stop(); openDictionary(w.w); };
  const close = h('button', 'big', tr('Close'), { type: 'button' }) as HTMLButtonElement;
  close.onclick = () => d.close();
  foot.append(dict, close);
  box.append(h('small', 'ssw-h', tr('Add to a deck')), acts, foot);
  d.append(box);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

/** 0.9.9.9.9.8 (the owner: "we need a tutorial for the song lyrics"): what the result is (round 13: the letters right, no more) */
function scoringGuide() {
  const d = h('dialog', 'friend-dialog ssg-dialog') as HTMLDialogElement;
  const box = h('div', 'ssg');
  box.append(h('h3', '', tr('How the result works')));
  box.append(h('p', 'ssg-lead', tr('Your result is how many letters you got right, out of all the hidden ones.')));
  const ul = h('ul', 'ssg-list');
  for (const line of [
    'The music never stops. A letter turns green or red as you type it, and you go on with the next one.',
    'Each line waits for your letters until the next line is sung. What you did not type by then is missed.',
    'Any common spelling is right: shi or si, tsu or tu, a long vowel written or not.',
    'Letters shown to you (the hint, or Esc) are not counted as right.',
    'On Easy you pick words, so there it is the words you picked right, out of all.',
  ]) ul.append(h('li', '', tr(line)));
  box.append(ul, h('p', 'ssg-note', tr('Get {n}% on Medium to open Hard for that song.').replace('{n}', String(UNLOCK_SCORE))));
  const ok = h('button', 'big', tr('Got it'), { type: 'button' }) as HTMLButtonElement;
  ok.onclick = () => d.close();
  box.append(ok);
  d.append(box);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

/** five stars, the song's difficulty filled */
function stars(n: number, cls = 'sc-stars') {
  const s = h('span', cls, undefined, { role: 'img', 'aria-label': `${tr(DIFFICULTY[n])} (${n}/5)` });
  for (let i = 1; i <= 5; i++) { const st = h('i', i <= n ? 'on' : ''); st.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.9 6.2 20.1l1.4-6.4L2.7 9.3l6.5-.7z" fill="currentColor"/></svg>'; s.append(st); }
  return s;
}
// ── 0.9.9.9.9.9 (round 13, the owner: "desmiss the current grading system, the final result should be how many of the letters
// are correct out of all"): a result is a ring filled to its percent, the number in it (it was a medal from S to F) ──
const RING = 2 * Math.PI * 43;
/** `fill`: the ring's share (0..1) — the end screen starts it at 0 and fills it */
export function ring(pct: number, fill = pct / 100) {
  return `<svg class="sring${pct >= 100 ? ' full' : ''}" viewBox="0 0 100 100" role="img" aria-label="${pct}%"><circle class="sr-track" cx="50" cy="50" r="43"/><circle class="sr-arc" cx="50" cy="50" r="43" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="${(RING * (1 - fill)).toFixed(2)}" transform="rotate(-90 50 50)"/><text class="sr-n" x="50" y="52">${pct}</text></svg>`;
}
/** the song just played, lit in the list when you come back to it */
let justPlayed = '', justPlayedAt = 0;

// ── 0.9.9.9.9.7 (round 6): the chorus preview on the covers ──
const PREVIEW_S = 10, RING_R = 46, RING_LEN = 2 * Math.PI * RING_R;
let preview: { id: string; a: HTMLAudioElement; btn: HTMLElement; from: number; raf: number } | null = null;
/** where a song's chorus starts: its first sung Chorus line (the editor's timing first), a beat before it */
export function chorusAt(s: Song): number {
  const x = timed(s);
  if (typeof s.preview === 'number') return s.preview;
  const i = x.lines.findIndex((l, k) => /chorus/i.test(l.part ?? '') && !/pre/i.test(l.part ?? '') && typeof x.times?.[k] === 'number');
  const at = i >= 0 ? (x.times![i] as number) : x.length * 0.4;
  return Math.max(0, Math.min(at - 0.08, x.length - PREVIEW_S)); // (round 7: right on its first word — 0.4 s early caught the held end of the line before it, which sounded like a second start)
}
function startPreview(s: Song, btn: HTMLElement) {
  stopPreview(); // (another cover's preview stops completely first)
  const a = new Audio(`songs/${s.id}.mp3`);
  a.preload = 'auto'; a.volume = 0;
  const from = chorusAt(s);
  const p = { id: s.id, a, btn, from, raf: 0 };
  preview = p;
  btn.classList.add('on', 'loading');
  const go = () => {
    if (preview !== p) return;
    a.currentTime = from;
    void a.play().then(() => btn.classList.remove('loading')).catch(() => { if (preview === p) stopPreview(); });
  };
  if (a.readyState >= 1) go(); else a.addEventListener('loadedmetadata', go, { once: true });
  a.addEventListener('error', () => { if (preview === p) { stopPreview(); ui.toast(tr('The song could not be loaded')); } }, { once: true });
  const tick = () => {
    if (preview !== p) return;
    p.raf = requestAnimationFrame(tick);
    const el = Math.max(0, a.currentTime - from), k = a.paused && el === 0 ? 0 : Math.min(1, el / PREVIEW_S);
    // a soft start and end
    a.volume = songVol * Math.min(1, el / 0.2, Math.max(0, PREVIEW_S - el) / 0.9);
    p.btn.querySelector<SVGCircleElement>('.scr-fill')?.setAttribute('stroke-dashoffset', (RING_LEN * (1 - k)).toFixed(2));
    if (el >= PREVIEW_S || a.ended) stopPreview();
  };
  p.raf = requestAnimationFrame(tick);
}
function stopPreview() {
  const p = preview;
  if (!p) return;
  preview = null;
  cancelAnimationFrame(p.raf);
  p.a.pause(); p.a.removeAttribute('src'); p.a.load(); // (stopped and let go: no more downloading)
  p.btn.classList.remove('on', 'loading');
  p.btn.querySelector<SVGCircleElement>('.scr-fill')?.setAttribute('stroke-dashoffset', RING_LEN.toFixed(2));
}

function lockIcon() { const i = h('span', 'sc-lock'); i.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M7 10V7.5a5 5 0 0 1 10 0V10h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2 0h6V7.5a3 3 0 0 0-6 0z" fill="currentColor"/></svg>'; return i; }

// ── before a song: its words and grammar ──
/**
 * the song's words not yet in your Music deck and its grammar lessons not passed: offered before it starts (once a
 * song is "ready" — or the player says not to ask for it again — it starts at once)
 */
/** (0.9.9.9.9.8) a Sing in progress: a second press (or Enter) waits instead of opening a second window */
let prepping = false;
async function beforePlay(s: Song, m: Mode) {
  if (prepping || !$('songPlay').hidden || document.querySelector('dialog.song-prep[open]')) return;
  // (0.9.9.9.9.8 round 19) Easy's look-alike kanji: the kanji list fetched first, the Sing button busy meanwhile (a second
  // press waits; leaving the songs meanwhile starts nothing)
  if (m === 'pick' && !kanjiTable) {
    prepping = true; $('ssSing').classList.add('busy');
    try { kanjiTable = await loadKanji(); } finally { prepping = false; $('ssSing').classList.remove('busy'); }
    if (ui.currentScreen() !== 'songs' || !$('songPlay').hidden) return;
  }
  const quiet =(() => { try { return localStorage.getItem(`kw:songStudyAsked:${s.id}`) === '1'; } catch { return false; } })();
  if (quiet) return start(s, m);
  prepping = true;
  $('ssSing').classList.add('busy');
  let mm: Mine | null = null;
  try { mm = mineNow ?? await Promise.race([loadMine(), new Promise<null>((res) => setTimeout(() => res(null), 2500))]); }
  finally { prepping = false; $('ssSing').classList.remove('busy'); }
  if (!mm) return start(s, m); // (offline or slow: straight in)
  // words you don't have in any deck yet, and lessons not passed (it asked about the Music deck only)
  const missing = s.words.filter((w) => !knowOf(w));
  const notPassed = s.grammar.filter((g) => g.lesson && !mm!.passed.has(g.lesson));
  if (!missing.length && !notPassed.length) return start(s, m);
  const d = h('dialog', 'friend-dialog song-prep') as HTMLDialogElement;
  const box = h('div', 'sp-prep');
  box.append(h('h3', '', tr('Before you sing')));
  if (missing.length) {
    const row = h('div', 'sp-prep-row');
    row.append(h('p', '', tr('{n} of this song\'s words aren\'t in your decks yet.').replace('{n}', String(missing.length))));
    const b = h('button', 'pill primary', tr('Put them in a Music deck'), { type: 'button' }) as HTMLButtonElement;
    b.onclick = async () => {
      b.disabled = true;
      try {
        const decks = await api.userDecks();
        let music = decks.decks.find((x) => /^(music|музыка)$/i.test(x.name.trim()));
        if (!music) music = { ...(await api.userDeckCreate(tr('Music'))).deck, count: 0, due: 0, fresh: 0, learning: 0 };
        const r = await api.userDeckAddRows(music.id, missing.map((w) => ({ kanji: w.w, reading: w.r, meaning: t(w) })));
        b.textContent = tr('Added {n} - study them in Study spells').replace('{n}', String(r.added));
        reloadMine();
      } catch (e) { ui.toast((e as Error).message); b.disabled = false; }
    };
    row.append(b);
    box.append(row);
  }
  if (notPassed.length) {
    const row = h('div', 'sp-prep-row');
    row.append(h('p', '', tr('Grammar in this song you haven\'t passed yet:')));
    const gl = h('div', 'sp-prep-gram');
    for (const g of notPassed) { const b = h('button', 'pill', undefined, { type: 'button' }) as HTMLButtonElement; b.append(patternEl('span', '', g.pattern)); b.onclick = () => { d.close(); stop(); openGrammarLesson(g.lesson!, FROM_SONGS); }; gl.append(b); }
    row.append(gl);
    box.append(row);
  }
  const quietBox = h('label', 'sp-prep-quiet');
  const cb = h('input', '', undefined, { type: 'checkbox' }) as HTMLInputElement;
  quietBox.append(cb, ' ', tr('Don\'t ask again for this song'));
  const acts = h('div', 'sp-prep-acts');
  const later = h('button', 'pill', tr('Not now'), { type: 'button' }) as HTMLButtonElement;
  const go = h('button', 'big', tr('Sing now'), { type: 'button' }) as HTMLButtonElement;
  const remember = () => { if (cb.checked) try { localStorage.setItem(`kw:songStudyAsked:${s.id}`, '1'); } catch { /* private mode */ } };
  later.onclick = () => { remember(); d.close(); };
  go.onclick = () => { remember(); d.close(); start(s, m); };
  acts.append(later, go);
  box.append(quietBox, acts);
  d.append(box);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

// ── playing ──
/** Easy: about half the real words, the song's words to know first (never particles, never the line's last word); Hard: every word */

/** (round 19) the kanji list Pick's look-alikes come from (kanji.json, fetched once) */
let kanjiTable: KanjiTable | null = null;
function start(s0: Song, m: Mode) {
  if (m === 'pick' && !kanjiTable) { void loadKanji().then((t) => { kanjiTable = t; if (ui.currentScreen() === 'songs') start(s0, m); }); return; } // (a start not through Sing)
  stop();
  const s = timed(s0);
  song = s; mode = m; lines = songTimeline(s); li = 0; review = -1; slipUntil = 0; boxWas = ''; gap = false;
  // (0.9.9.9.9.8 round 3: Easy hides the song's words to know first — the ones you type are the ones you learn)
  const forms = studyForms(s.words);
  ls = lines.map((l) => {
    const words = lineWords(l), state = pickHidden(words, m, !!l.unsure, Math.random, forms, l.jp);
    // (round 18) Pick: each hidden word's four choices, made once for the play (round 19: its writing and three look-alikes)
    const spans = m === 'pick' ? wordSpans(words, l.jp) : [];
    const choices = words.map((_, i) => { const sp = spans[i]; return m === 'pick' && state[i] === 'todo' && sp ? kanjiChoices(sp.surface, kanjiTable ?? {}, Math.random) : null; });
    return { words, state, marks: words.map(() => ''), hinted: words.map(() => false), wrong: words.map(() => false), choices, spans };
  });
  $('songPlay').classList.toggle('pick', m === 'pick'); pickGone = [];
  $('songChoices').classList.remove('flash-ok', 'flash-bad'); $('songPickList').replaceChildren(); $('songPicks').classList.remove('has'); // (0.9.9.9.9.9)
  const hintB = $('songHint'), hintT = tr(m === 'pick' ? 'Take away two wrong answers' : 'Show the next letter');
  hintB.title = hintT; hintB.setAttribute('aria-label', hintT);
  $('songList').hidden = true;
  $('songPlay').hidden = false;
  $('songPlay').classList.remove('gap');
  $('songTitle').replaceChildren(h('b', '', s.title.jp, { lang: 'ja' }), h('span', '', `${s.title.romaji} · ${modeName(m)}`));
  for (const id of ['songCover', 'songCoverBg']) $<HTMLImageElement>(id).src = `songs/${s.id}.webp`;
  $('songDone').hidden = true;
  player = new Audio(`songs/${s.id}.mp3`);
  player.volume = songVol;
  player.onended = () => finish();
  player.onplay = player.onpause = () => drawToggle();
  viz.attach(player);
  void player.play().catch(() => drawToggle());
  const input = $<HTMLInputElement>('songInput');
  input.value = '';
  input.disabled = false;
  drawToggles();
  draw();
  input.focus();
  // (0.9.9.9.9.8) the score so far, from 0; your friends see you singing (and may watch); the first song's tour
  liveShown = 0; liveTarget = 0; drawLive(true);
  document.body.classList.add('song-playing');
  liveOn = true; liveSig = ''; pushLive(true);
  songTour('songplay', { start: () => player?.pause(), end: () => { if (player && !watch) void player.play().catch(() => {}); } });
  loop();
}

/**
 * 0.9.9.9.9.8 (round 3, the owner: "restart button in song lyrics while playing"): the song from the top, a fresh score —
 * asked first once you have sung something (the song is paused while you decide)
 */
async function restart() {
  if (!song || watch) return;
  const input = $<HTMLInputElement>('songInput');
  if (ls.some((x) => x.marks.some((m) => m !== '') || x.state.some((v) => v !== 'shown' && v !== 'todo'))) {
    const was = !!player && !player.paused;
    player?.pause();
    const ok = await ui.confirmBox('Start the song again?', 'Your result so far starts again from 0.', 'Restart', 'Keep singing', false);
    if (!ok) { if (was && player) void player.play().catch(() => {}); input.focus(); return; }
    if (!song) return;
  }
  start(SONGS.find((x) => x.id === song!.id) ?? song, mode);
}

// ── 0.9.9.9.9.8 (round 4, the owner agreed: "Nothing makes the words stick after the song … a short recap at the end: 'You
// typed 雨, 消える, 涙', with one button to add the missed ones to your review deck and a 30-second quiz on them") ──
/** the song's words you had to type this time: clean (every letter right, no help) or to look at again */
function recapWords(): Array<{ w: StudyWord; clean: boolean }> {
  if (!song) return [];
  const per = song.words.map((w) => ({ w, f: studyForms([w]) }));
  const out = new Map<string, { w: StudyWord; clean: boolean }>();
  for (const s of ls) s.words.forEach((word, i) => {
    if (s.state[i] === 'shown') return;
    const hit = per.find((p) => isStudyWord(word, p.f));
    if (!hit) return;
    const clean = s.state[i] === 'ok' && !s.hinted[i];
    out.set(hit.w.w, { w: hit.w, clean: (out.get(hit.w.w)?.clean ?? true) && clean });
  });
  return [...out.values()].sort((a, b) => Number(a.clean) - Number(b.clean));
}
/** the missed ones into My words (those not in a deck yet): how many went in */
/** (round 6: the missed ones into one of your decks, by name, or a new Music deck — they went to the hidden Custom spells) */
function addMissedButton(missed: StudyWord[]): HTMLElement | null {
  const toAdd = missed.filter((w) => !knowOf(w));
  if (!toAdd.length) return null;
  const decks = mineNow?.decks ?? [];
  const sel = h('select', 'pill sr-add', undefined, { 'aria-label': tr('Add to a deck') }) as HTMLSelectElement;
  sel.append(Object.assign(h('option', '', tr('+ Add the {n} missed to…').replace('{n}', String(toAdd.length))), { value: '' }));
  for (const dk of decks) sel.append(Object.assign(h('option', '', dk.name), { value: dk.id }));
  if (!decks.some((x) => MUSIC_DECK.test(x.name.trim()))) sel.append(Object.assign(h('option', '', tr('A new Music deck')), { value: 'new' }));
  sel.onchange = async () => {
    if (!sel.value) return;
    sel.disabled = true;
    try {
      const fresh = sel.value === 'new';
      const id = fresh ? (await api.userDeckCreate(tr('Music'))).deck.id : sel.value;
      const name = fresh ? tr('Music') : sel.selectedOptions[0]?.textContent ?? '';
      const r = await api.userDeckAddRows(id, toAdd.map((w) => ({ kanji: w.w, reading: w.r, meaning: t(w).slice(0, 120) })));
      reloadMine();
      sel.replaceWith(h('span', 'hint sr-added', tr('Added {n} to {deck}').replace('{n}', String(r.added)).replace('{deck}', name)));
    } catch (e) { ui.toast((e as Error).message); sel.disabled = false; sel.value = ''; }
  };
  return sel;
}
function drawRecap() {
  const box = $('songRecap'), list = recapWords();
  box.hidden = !list.length;
  if (!list.length) { box.replaceChildren(); return; }
  const missed = list.filter((x) => !x.clean).map((x) => x.w);
  const chips = h('div', 'sr-words');
  for (const { w, clean } of list) {
    const c = h('span', `sr-word ${clean ? 'ok' : 'miss'}`, undefined, { title: t(w) });
    c.append(h('b', '', w.w, { lang: 'ja' }), h('small', '', w.r, { lang: 'ja' }));
    chips.append(c);
  }
  const btns = h('div', 'sr-btns');
  const add = addMissedButton(missed);
  if (add) btns.append(add);
  const quiz = h('button', 'pill sr-quiz', tr('30-second quiz'), { type: 'button' }) as HTMLButtonElement;
  quiz.onclick = () => songQuiz(list);
  btns.append(quiz);
  box.replaceChildren(h('h4', 'sr-h', tr(missed.length ? 'You typed these - the amber ones need another look' : 'You typed these - every one clean')), chips, btns);
}
/** 30 seconds: what does each word mean? Four choices, the ones you missed first (then more of the song's words) */
function songQuiz(list: Array<{ w: StudyWord; clean: boolean }>) {
  if (!song) return;
  const s = song;
  const qs = list.map((x) => x.w);
  for (const w of s.words) if (qs.length < 6 && !qs.includes(w)) qs.push(w);
  qs.splice(8);
  const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const d = h('dialog', 'friend-dialog srq-dialog') as HTMLDialogElement;
  const box = h('div', 'srq');
  const bar = h('div', 'srq-time'), fill = h('i');
  bar.append(fill);
  const count = h('span', 'srq-count'), q = h('div', 'srq-q'), opts = h('div', 'srq-opts');
  box.append(h('h3', '', tr('30-second quiz')), bar, count, q, opts);
  d.append(box);
  document.body.append(d);
  d.showModal();
  const T = 30_000, t0 = performance.now();
  const results = new Map<StudyWord, boolean>();
  let i = 0, raf2 = 0, done = false, wait = 0;
  const end = () => {
    if (done) return;
    done = true; cancelAnimationFrame(raf2); clearTimeout(wait);
    const right = [...results.values()].filter(Boolean).length;
    const rows = h('div', 'sr-words');
    for (const w of qs) { const ok = results.get(w) === true; const c = h('span', `sr-word ${ok ? 'ok' : 'miss'}`); c.append(h('b', '', w.w, { lang: 'ja' }), h('small', '', t(w))); rows.append(c); }
    const btns = h('div', 'sr-btns');
    const add = addMissedButton(qs.filter((w) => results.get(w) !== true));
    if (add) btns.append(add);
    const close = h('button', 'big', tr('Close'), { type: 'button' }) as HTMLButtonElement;
    close.onclick = () => d.close();
    btns.append(close);
    box.replaceChildren(h('h3', '', tr('{r} of {n} right').replace('{r}', String(right)).replace('{n}', String(qs.length))), rows, btns);
    if (right === qs.length) audio.sfx.win();
  };
  const tick = () => {
    const left = Math.max(0, T - (performance.now() - t0));
    fill.style.width = `${(left / T) * 100}%`;
    if (left <= 0) { end(); return; }
    raf2 = requestAnimationFrame(tick);
  };
  const next = () => {
    if (done) return;
    if (i >= qs.length) { end(); return; }
    const w = qs[i];
    count.textContent = `${i + 1} / ${qs.length}`;
    q.replaceChildren(h('b', 'srq-kanji', w.w, { lang: 'ja' }), h('span', 'srq-r', w.r, { lang: 'ja' }), h('small', '', tr('What does it mean?')));
    const others = [...new Set(s.words.filter((x) => x !== w).map((x) => t(x)).filter((m) => m !== t(w)))];
    const choices = shuffle([t(w), ...shuffle(others).slice(0, 3)]);
    opts.replaceChildren(...choices.map((c) => {
      const b = h('button', 'pill srq-opt', c, { type: 'button' }) as HTMLButtonElement;
      b.onclick = () => {
        const ok = c === t(w);
        results.set(w, ok);
        for (const x of opts.querySelectorAll<HTMLButtonElement>('button')) { x.disabled = true; if (x.textContent === t(w)) x.classList.add('ok'); }
        if (!ok) { b.classList.add('bad'); audio.sfx.zap(); }
        wait = window.setTimeout(() => { i++; next(); }, ok ? 450 : 1000);
      };
      return b;
    }));
  };
  d.addEventListener('close', () => { done = true; cancelAnimationFrame(raf2); clearTimeout(wait); d.remove(); });
  next();
  tick();
}

function stop() {
  stopPreview();
  if (liveOn) { liveOn = false; sendLink?.({ type: 'song_end' }); } // (0.9.9.9.9.8: a song left mid-way)
  document.body.classList.remove('song-playing');
  cancelAnimationFrame(raf); raf = 0;
  if (player) { player.onended = null; player.onplay = player.onpause = null; player.pause(); player = null; }
  viz.detach();
  editor = null;
}

const lineDone = (i: number) => ls[i]?.state.every((s) => s !== 'todo') ?? true;
/** the word being typed: the first one still to type in the current line */
const target = () => ls[li]?.state.findIndex((s) => s === 'todo') ?? -1;
/** nothing to type right now: before the current line is due, after the last one — the visualizer's moment */
let gap = false;

/** (round 13) what the bar, the clock and the gap's note show now */
let shownBar = '', shownClock = '', shownNote = '';
/**
 * 0.9.9.9.9.9 (round 13): when line `i` gives way to the next: typed, as the next one is due; not typed, at its own end (an
 * end set past the next line's start leaves that much more time for it) — the music goes on either way
 */
const leavesAt = (i: number) => { const due = lines[i + 1].start - LEAD; return lineDone(i) ? due : Math.max(due, lines[i].end); };
/** the line's time is up: what isn't typed or picked is missed */
function closeLine(i: number) {
  const x = ls[i];
  if (!x || lineDone(i)) return;
  x.state.forEach((st, k) => { if (st === 'todo') endTheWord(i, k, 'm'); });
}
/** each frame: the line gives way to the next when its time is up; the bar, the clock, the visualizer */
function loop() {
  raf = requestAnimationFrame(loop);
  if (!player || !song) return;
  const now = player.currentTime, dur = player.duration || song.length;
  // a line heard again after Back: back to the line being typed once the next one is due
  if (review >= 0 && now >= (lines[review + 1]?.start ?? Infinity) - LEAD) { review = -1; draw(); }
  // 0.9.9.9.9.8 (the owner: "in 運命を叩き起こせ … only the first line plays till the end unless you manually press next
  // line. Same with 限界の先へ"): a line with nothing (left) to type gives way to the next once that one is due
  // (round 13: and so does one with words left — "the music doesnt stop, it keeps going")
  if (review < 0 && !watch) {
    let moved = false;
    while (li < lines.length - 1 && now >= leavesAt(li)) {
      if (!lineDone(li)) { closeLine(li); slipUntil = performance.now() + SLIP_MS; clearBox(); }
      li++; moved = true;
    }
    if (moved) draw();
  }
  const l = lines[li];
  if (player.volume !== songVol) player.volume = songVol;
  // (0.9.9.9.9.8 round 13, the owner: "song lyrics lagging": the bar, the clock and the note written only when they change —
  // each write had the page laid out again, every frame)
  const bar = `${Math.min(100, (now / dur) * 100).toFixed(1)}%`;
  if (bar !== shownBar) { shownBar = bar; $<HTMLElement>('songBar').style.width = bar; }
  const clk = `${clock(now)} / ${clock(dur)}`;
  if (clk !== shownClock) { shownClock = clk; $('songClock').textContent = clk; }
  // (round 6: the words and the box step aside while nothing is to be typed)
  const g = review < 0 && (!l || now < l.start - LEAD);
  if (g !== gap) { gap = g; $('songPlay').classList.toggle('gap', g); if (!g) $<HTMLInputElement>('songInput').focus(); drawChoices(); }
  if (g) {
    const left = l ? l.start - now : 0;
    const note = l ? (left > 1.2 ? tr('Next line in {s}').replace('{s}', String(Math.ceil(left - 0.2))) : tr('Get ready')) : tr('Listen to the end');
    if (note !== shownNote) { shownNote = note; $('songGapNote').textContent = note; }
  }
  viz.draw(g);
  stageJp(); revealTr(); // (round 3: the Japanese appears as it is sung; round 4: the line the music is on)
  // (0.9.9.9.9.8) the score so far, counting up to where you stand; your song, for friends who watch
  if (!watch) liveTarget = songPct(countRight(), countHidden());
  drawLive(false);
  pushLive(false);
}

// ── 0.9.9.9.9.8 (the owner: "there should be live evaluation as you sing, make it rise from 0"): the letters right so far,
// out of all the song's (round 13): it starts at 0 and climbs to the result ──
let liveShown = 0, liveTarget = 0, liveDrawn = -1;
function drawLive(now: boolean) {
  liveShown = now ? liveTarget : liveShown + (liveTarget - liveShown) * 0.12;
  if (Math.abs(liveTarget - liveShown) < 0.5) liveShown = liveTarget;
  const v = Math.round(liveShown);
  if (v === liveDrawn && !now) return;
  liveDrawn = v;
  $('songLiveScore').textContent = String(v);
}

// ── 0.9.9.9.9.8: your song, live, for friends who watch (main.ts hands over the socket) ──
let sendLink: ((m: { type: 'song_live'; state: unknown } | { type: 'song_end'; score?: number }) => void) | null = null;
export function setSongLink(send: NonNullable<typeof sendLink>) { sendLink = send; }
let liveOn = false, liveSig = '', liveSentAt = 0;
function pushLive(force: boolean) {
  if (!sendLink || !song || !liveOn || watch) return;
  if (!force && performance.now() - liveSentAt < 250) return; // (round 13: nothing built at all between two sends)
  const l = ls[li];
  const state = { song: song.id, mode, t: Math.round((player?.currentTime ?? 0) * 100) / 100, li, states: l?.state ?? [], marks: l?.marks ?? [],
    // (a friend still on the version before: the letters themselves, a wrong one as a dash)
    typed: l?.marks.map((m, i) => [...m].map((x, k) => (x === 'g' || x === 'h' ? l.words[i][k] : '-')).join('')) ?? [], score: Math.round(liveTarget), right: countRight(), total: countHidden(), typos: countWrong() };
  const sig = JSON.stringify([state.li, state.states, state.marks, state.score, state.typos, song.id]);
  const at = performance.now();
  if (!force && (at - liveSentAt < 250 || (sig === liveSig && at - liveSentAt < 3000))) return;
  liveSig = sig; liveSentAt = at;
  sendLink({ type: 'song_live', state });
}

// ── 0.9.9.9.9.8: watching a friend sing — the same song plays here, in time with theirs; their line, their letters as they
// type them, their score; nothing to type, no controls ──
interface WatchState { song: string; mode: Mode; t: number; li: number; states: string[]; marks?: string[]; score: number; right?: number; total?: number; typos: number }
/** (round 13) their letters so far: right, all, wrong */
let theirs = { right: 0, total: 0, wrong: 0 };
let watch: { friend: string; name: string; leave: () => void } | null = null;
export const songWatching = () => !!watch;
export function watchSong(friend: string, name: string, leave: () => void) {
  stop();
  watch = { friend, name, leave };
  song = null;
  ui.show('songs');
  $('songList').hidden = true; $('songTime').hidden = true; $('songPlay').hidden = false; $('songDone').hidden = true;
  $('songPlay').classList.add('watching');
  $('songWatchBar').hidden = false;
  $('songWatchName').textContent = tr('Watching {name}').replace('{name}', name || tr('your friend'));
  $<HTMLInputElement>('songInput').disabled = true;
  $('songLine').replaceChildren(h('p', 'sl-tr', tr('Waiting for their song…')));
  document.body.classList.add('song-playing');
}
export function songLive(m: { from: string; name: string; state: unknown; score?: number | null }) {
  if (!watch || m.from !== watch.friend) return;
  if (!m.state) { watchEnded(m.score ?? null); return; }
  const st = m.state as WatchState;
  const s0 = SONGS.find((x) => x.id === st.song);
  if (!s0) return;
  if (!song || song.id !== st.song || mode !== st.mode || !player) {
    // their song: set up here, playing from where they are
    if (player) { player.pause(); player = null; }
    cancelAnimationFrame(raf); raf = 0;
    const s = timed(s0);
    song = s; mode = st.mode === 'hard' || st.mode === 'pick' ? st.mode : 'easy'; lines = songTimeline(s); li = 0; review = -1; gap = false;
    ls = lines.map((l) => { const words = lineWords(l); return { words, state: words.map(() => 'shown' as WordState), marks: words.map(() => ''), hinted: words.map(() => false), wrong: words.map(() => false), choices: words.map(() => null), spans: [] }; });
    $('songPlay').classList.toggle('pick', mode === 'pick');
    $('songDone').hidden = true;
    $('songTitle').replaceChildren(h('b', '', s.title.jp, { lang: 'ja' }), h('span', '', `${s.title.romaji} · ${modeName(mode)}`));
    for (const id of ['songCover', 'songCoverBg']) $<HTMLImageElement>(id).src = `songs/${s.id}.webp`;
    player = new Audio(`songs/${s.id}.mp3`);
    player.volume = songVol;
    viz.attach(player);
    player.currentTime = st.t;
    liveShown = 0;
    loop();
  }
  li = Math.max(0, Math.min(lines.length - 1, st.li));
  const cur = ls[li];
  if (cur && st.states.length === cur.words.length) {
    cur.state = st.states.map((x) => (['shown', 'todo', 'ok', 'hint', 'miss'].includes(x) ? x : 'shown') as WordState);
    cur.marks = cur.words.map((w, i) => (st.marks?.[i] ?? '').replace(/[^gbhm]/g, '').slice(0, w.length));
  }
  for (let i = 0; i < li; i++) ls[i].state = ls[i].state.map((x) => (x === 'todo' ? 'ok' : x)); // (lines behind: done)
  theirs = { right: st.right ?? 0, total: st.total ?? 0, wrong: st.typos };
  liveTarget = st.score;
  // in time with theirs: caught up if more than a moment apart
  if (player) { if (Math.abs(player.currentTime - st.t) > 0.8) player.currentTime = st.t; if (player.paused) void player.play().catch(() => {}); }
  draw();
}
function watchEnded(score: number | null) {
  if (!watch) return;
  if (player) player.pause();
  $('songDone').hidden = false;
  $('songPlay').classList.remove('gap');
  const v = score ?? Math.round(liveTarget);
  $('songDoneRing').innerHTML = ring(v);
  $('songDoneCount').textContent = theirs.total ? countText(theirs.right, theirs.total) : `${v}%`;
  $('songDoneNote').textContent = score === null ? tr('{name} left the song').replace('{name}', watch.name) : tr('{name} finished the song').replace('{name}', watch.name);
  $('songDoneNote').classList.remove('hot');
  $('songDoneStats').replaceChildren();
}
/** main.ts: the watch is over (they left, or you did) */
export function unwatchSong() {
  if (!watch) return;
  watch = null;
  $('songPlay').classList.remove('watching');
  $('songWatchBar').hidden = true;
  stop();
  song = null;
  if (ui.currentScreen() === 'songs') openSongs();
}
const clock = (s: number) => { const x = Math.max(0, Math.floor(s)); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

/**
 * a word as a row of letter slots: hidden letters are dots; a letter typed right is green; a wrong one (round 13) shows the
 * letter it should have been, in red, and the next slot is judged on its own; one not typed in time is amber
 */
function wordEl(lsi: LineState, i: number, current: boolean): HTMLElement {
  const word = lsi.words[i], st = lsi.state[i];
  const el = h('span', `sw sw-${st}${current ? ' cur' : ''}`);
  // (round 19) Pick: a blank shows its reading in red, and once chosen (or shown) the word as the line writes it
  const sp = mode === 'pick' ? lsi.spans[i] : null;
  if (mode === 'pick') {
    if (st === 'todo') { el.classList.add('sw-q'); el.lang = 'ja'; el.append(h('i', `sl${current ? ' at' : ''}`, sp?.reading ?? '?')); return el; }
    if (sp && st !== 'shown') { el.classList.add('sw-kj'); el.lang = 'ja'; el.textContent = sp.surface; return el; }
    el.textContent = word; return el;
  }
  if (st === 'shown') { el.textContent = word; return el; }
  const marks = lsi.marks[i];
  for (let k = 0; k < word.length; k++) {
    const m = marks[k];
    el.append(m ? h('i', `sl ${MARK_CLASS[m] ?? 'miss'}`, word[k]) : h('i', `sl${current && k === marks.length ? ' at' : ''}`, '•'));
  }
  return el;
}
const MARK_CLASS: Record<string, string> = { g: 'good', b: 'bad', h: 'help', m: 'miss' };

/**
 * 0.9.9.9.9.8 (round 3, the owner: "make the lyrics in japanese pop up as they say, not full line from the bat, to prevent
 * them typing beforehand"): the line in Japanese on the cover, each character appearing as the song reaches it (spread over
 * the line's time)
 * (round 4, the owner: "the japanese lyrics … disappear when you finish writing the line, they should be independent from
 * you finishing and should switch along the line with the music"): the line on the cover is the one the music is on — the
 * last one started by the song's clock - not the one being typed (typing a line early moved it on to the next, still
 * unsung, so the cover went blank); it stays whole after it is sung until the next one starts
 */
let jpChars: HTMLElement[] = [], jpFor = -1, jpShown = -1, jpKey = '';
/** the line the music is on: the last one whose start the song has reached (-1 before the first) */
function sungLine(): number {
  if (!player) return -1;
  const now = player.currentTime + 0.05;
  let k = -1;
  for (let i = 0; i < lines.length && lines[i].start <= now; i++) k = i;
  return k;
}
function stageJp() {
  const el = $('songJpStage');
  const k = sungLine(), l = lines[k];
  if (!l || !showJp) { if (jpFor !== -1 || el.firstChild) { el.replaceChildren(); jpChars = []; jpFor = -1; } return; }
  // (round 19, the owner: "in the lyrics make the kanji that should be picked in hiragana, and make it a different color, lets
  // say red, so that they see the reading"): on Easy (Pick) a word still to be chosen is written in its reading, in red — its
  // kanji would give the answer away; once chosen it is written as the line writes it
  const st = mode === 'pick' ? ls[k] : null;
  const key = st ? st.state.map((x) => (x === 'todo' ? 1 : 0)).join('') : '';
  if (jpFor !== k || !jpChars.length || jpKey !== key) {
    jpFor = k; jpKey = key; jpShown = -1;
    const text = parseLine(l.jp).map((x) => x.text).join('');
    const red = st ? st.spans.filter((sp, i): sp is WordSpan => !!sp && st.state[i] === 'todo').sort((a, b) => a.from - b.from) : [];
    jpChars = [];
    let p = 0;
    for (const sp of red) {
      for (const c of text.slice(p, sp.from)) jpChars.push(h('i', '', c));
      for (const c of sp.reading) jpChars.push(h('i', 'jp-pick', c));
      p = sp.to;
    }
    for (const c of text.slice(p)) jpChars.push(h('i', '', c));
    el.replaceChildren(...jpChars);
  }
  revealJp();
}
let trEl: HTMLElement | null = null, trFor = -1;
function revealTr() {
  const l = lines[trFor];
  if (!trEl || !l) return;
  const st = ls[trFor]?.state ?? [];
  const typedAll = st.some((x) => x !== 'shown') && st.every((x) => x !== 'todo');
  trEl.classList.toggle('on', review >= 0 || trFor < li || typedAll || !player || player.currentTime >= l.end - 0.15);
}
function revealJp() {
  const l = lines[jpFor];
  if (!jpChars.length || !l || !player) return;
  const p = Math.max(0, Math.min(1, (player.currentTime - l.start + 0.1) / Math.max(0.6, (l.end - l.start) * 0.85)));
  const n = Math.ceil(p * jpChars.length);
  if (n === jpShown) return;
  jpShown = n;
  jpChars.forEach((c, i) => c.classList.toggle('on', i < n));
}

function draw() {
  if (!song) return;
  const k = review >= 0 ? review : li;
  const l = lines[k];
  const box = $('songLine');
  $('songCount').textContent = `${Math.min(k + 1, lines.length)} / ${lines.length}`;
  $('songPart').textContent = l?.part ? tr(l.part) : '';
  stageJp();
  // (0.9.9.9.9.8 round 13: counted before the end's early return — the last word typed, the line said "51 of 52 words"
  // under the "Song finished!" that counted 52 of 52)
  const c = watch ? theirs : { right: countRight(), total: countHidden(), wrong: countWrong() };
  $('songScore').textContent = (c.total ? countText(c.right, c.total) : '') + (c.wrong ? ` · ${tr('{n} wrong').replace('{n}', String(c.wrong))}` : '');
  drawChoices();
  if (!l) { box.replaceChildren(); return; }
  const s = ls[k], cur = review >= 0 ? -1 : target();
  const row = h('p', 'sl-row');
  s.words.forEach((_, i) => { row.append(wordEl(s, i, i === cur)); if (i < s.words.length - 1) row.append(' '); });
  // (0.9.9.9.9.8 round 3, the owner: "put the japanese language lyrics in the blurred place under the music name, and remove
  // the furigana"): the Japanese is on the cover, under the title, plain (stageJp); the words to type and the translation
  // stay here
  // (round 4, the owner: "the English translation shows in full from the start, which hints at meaning … it could appear after
  // the line is sung"): it waits — its place kept — until the line has been sung or its words typed (revealTr)
  trEl = showTr ? h('p', 'sl-tr', t(l)) : null; trFor = k;
  // (round 13: the music doesn't wait, so a line can go before you have seen how it went: the last one stays above, small,
  // its letters as you typed them and the missed ones filled in)
  const last = review < 0 ? ls[k - 1] : undefined;
  const prev = last && last.state.some((x) => x !== 'shown') ? h('p', 'sl-prev', undefined, { 'aria-hidden': 'true' }) : null;
  if (prev) last!.words.forEach((_, i) => { prev.append(wordEl(last!, i, false)); if (i < last!.words.length - 1) prev.append(' '); });
  box.replaceChildren(...(prev ? [prev] : []), row, ...(trEl ? [trEl] : []));
  revealTr();
}
/** what the song asks for, what was right, what was wrong: letters, or on Easy the words picked (round 13) */
const sumWords = (of: (x: LineState, i: number) => number) => ls.reduce((n, x) => n + x.words.reduce((a, _, i) => a + (x.state[i] === 'shown' ? 0 : of(x, i)), 0), 0);
const lettersIn = (marks: string, m: string) => { let n = 0; for (const c of marks) if (c === m) n++; return n; };
const countHidden = () => sumWords((x, i) => (mode === 'pick' ? 1 : x.words[i].length));
const countRight = () => sumWords((x, i) => (mode === 'pick' ? Number(x.state[i] === 'ok') : lettersIn(x.marks[i], 'g')));
const countWrong = () => sumWords((x, i) => (mode === 'pick' ? Number(x.wrong[i]) : lettersIn(x.marks[i], 'b')));
const countText = (right: number, total: number) => tr(mode === 'pick' ? '{r} of {n} words' : '{r} of {n} letters').replace('{r}', String(right)).replace('{n}', String(total));

/** the line is typed: on to the next one */
function advance() {
  // (0.9.9.9.9.8: one line on — a following line with nothing to type is shown in its turn, then the loop moves past it;
  // skipping every done line at once hid lines like "Ready, go!" altogether)
  if (li < lines.length && lineDone(li)) li++;
  if (li >= lines.length && player?.ended) finish();
  draw();
}

// ── 0.9.9.9.9.8 (round 18, the owner: "yes i like your idea with pick the reading, but they should be similar tho otherwise it
// will be too simple, and dont change the speed, it is already fine"): Pick — the word being sung is chosen from four
// readings in kana (a tap, or 1-4), the wrong three a sound away from it. The same words as Easy, the same song.
// A wrong reading shows the word (it counts as shown); the hint takes two wrong readings away ──
/** which readings the hint took away, for the word now: [line, word, …the ones gone] */
let pickGone: number[] = [];
// 0.9.9.9.9.9 (the owner: "the wrong choice makes you wait for around 1 seconds, so i think we need to put either the stats on
// the either left or right side of the screen, or somewhere else, so that after you choose and option even if you are wrong
// it switches to the next option instantly"): no more holding the four after a wrong pick — the next word's four come at
// once, the bar only flashes, and what you picked goes into "Your picks" (beside the song on a computer, one line above the
// choices on a phone): the word as written, its reading, and a wrong pick struck through
function drawChoices() {
  const bar = $('songChoices');
  if (mode !== 'pick' || !song) { if (bar.firstChild) bar.replaceChildren(); return; }
  const i = review >= 0 || gap || !$('songDone').hidden ? -1 : target();
  const c = i >= 0 ? ls[li].choices[i] : null;
  const gone = pickGone[0] === li && pickGone[1] === i ? pickGone.slice(2) : [];
  const key = c ? `${li}:${i}:${gone.join(',')}` : '';
  if (bar.dataset.key === key && bar.childElementCount === 4) return;
  bar.dataset.key = key;
  // (0.9.9.9.9.9, the owner: "the options are on eachorther"): the writing sized to its button — four in a row, two for a
  // long word (合わせられない)
  const len = Math.max(1, ...(c?.choices ?? []).map((x) => [...x].length));
  bar.style.setProperty('--len', String(len));
  bar.classList.toggle('sc-long', len >= 5);
  bar.replaceChildren(...[0, 1, 2, 3].map((k) => {
    const b = h('button', 'sc-choice', undefined, { type: 'button' }) as HTMLButtonElement;
    const txt = c?.choices[k] ?? '';
    b.append(h('small', '', String(k + 1)), h('b', '', txt, { lang: 'ja' }));
    b.disabled = !txt || gone.includes(k);
    if (gone.includes(k)) b.classList.add('gone');
    b.onclick = () => pickReading(k);
    return b;
  }));
}
/** a reading chosen for the word being sung */
function pickReading(k: number) {
  const i = target();
  if (mode !== 'pick' || i < 0 || !song || gap || review >= 0 || watch || player?.paused) return;
  const s = ls[li], c = s.choices[i];
  if (!c || !c.choices[k]) return;
  const ok = k === c.right;
  if (ok) s.state[i] = s.hinted[i] ? 'hint' : 'ok';
  else { s.state[i] = 'hint'; s.wrong[i] = true; audio.sfx.zap(); }
  logPick(c.choices[c.right], s.spans[i]?.reading ?? '', ok ? '' : c.choices[k], ok && s.hinted[i]);
  const bar = $('songChoices');
  bar.classList.remove('flash-ok', 'flash-bad');
  void bar.offsetWidth; // (the flash again, a pick after a pick)
  bar.classList.add(ok ? 'flash-ok' : 'flash-bad');
  if (lineDone(li)) advance(); else draw();
}
/** (0.9.9.9.9.9) "Your picks": the newest first, the last eight */
function logPick(right: string, reading: string, wrongPick: string, helped: boolean) {
  const box = $('songPicks'), list = $('songPickList');
  const row = h('li', wrongPick ? 'spp-bad' : helped ? 'spp-help' : 'spp-ok');
  row.append(h('b', '', right, { lang: 'ja' }), h('small', '', reading, { lang: 'ja' }));
  if (wrongPick) row.append(h('s', '', wrongPick, { lang: 'ja', title: tr('Your pick') }));
  list.prepend(row);
  while (list.childElementCount > 8) list.lastElementChild!.remove();
  box.classList.add('has');
}
/** the hint on Pick: two wrong readings taken away (the word then counts as helped) */
function pickHint(i: number) {
  const c = ls[li].choices[i];
  if (!c || (pickGone[0] === li && pickGone[1] === i)) return;
  const wrong = [0, 1, 2, 3].filter((k) => k !== c.right && c.choices[k]);
  for (let n = wrong.length - 1; n > 0; n--) { const j = Math.floor(Math.random() * (n + 1)); [wrong[n], wrong[j]] = [wrong[j], wrong[n]]; }
  pickGone = [li, i, ...wrong.slice(0, 2)];
  ls[li].hinted[i] = true;
  drawChoices();
}

// ── 0.9.9.9.9.9 (round 13, the owner: "the user has to type as music goes, if the letter is wrong, it should just make the
// letter red and thats it, even if 1st letter is wrong but the 2nd is right, it should make the 2nd green and it should keep
// going"): each letter typed takes the next slot and stays as it landed; the word is over with its last slot ──
/** for this long after a line went with words left, a wrong letter is the old line's, still in your fingers: not counted */
const SLIP_MS = 450;
let slipUntil = 0;
/** what the box held after the last letter (the new letters are what came after it) */
let boxWas = '';
const clearBox = () => { $<HTMLInputElement>('songInput').value = ''; boxWas = ''; };
/** a word is over: what isn't typed is marked, and how it went */
function endTheWord(line: number, i: number, mark: 'm' | 'h') {
  const x = ls[line];
  if (mode === 'pick') {
    x.state[i] = mark === 'h' ? 'hint' : 'miss';
    const c = x.choices[i];
    if (c) logPick(c.choices[c.right], x.spans[i]?.reading ?? '', '', true);
    return;
  }
  x.marks[i] = endWord(x.words[i], x.marks[i], mark);
  x.state[i] = /^g*$/.test(x.marks[i]) ? 'ok' : x.marks[i].includes('h') ? 'hint' : 'miss';
}
/** a letter (or a space: on to the next word); true when the word or the line changed */
function letter(ch: string) {
  let i = target();
  if (i < 0 || review >= 0 || !player || player.currentTime < lines[li].start - LEAD) return;
  const x = ls[li];
  if (/\s/.test(ch)) { if (x.marks[i]) endTheWord(li, i, 'm'); }
  else {
    for (;;) {
      const r = typeLetter(x.words[i], x.marks[i], ch);
      if (!x.marks[i] && r.marks === 'b' && performance.now() < slipUntil) return;
      x.marks[i] = r.marks;
      if (r.marks.length >= x.words[i].length) endTheWord(li, i, 'm');
      if (r.used || (i = target()) < 0) break; // (the word was over without it: it is the next word's first)
    }
  }
  if (lineDone(li)) advance();
}
/** what's in the box: the letters that are new in it, one by one */
function typed(raw: string) {
  const v = raw.toLowerCase();
  if (target() < 0 || !song || gap || review >= 0 || watch || player?.paused) { clearBox(); return; }
  let k = 0; while (k < v.length && k < boxWas.length && v[k] === boxWas[k]) k++;
  const add = v.length > boxWas.length || k < v.length ? v.slice(k).replace(/[^a-z\s]/g, '') : ''; // (a Backspace takes nothing back)
  boxWas = v;
  const word = `${li}:${target()}`;
  for (const ch of add) letter(ch);
  if (`${li}:${target()}` !== word) clearBox(); // (a word over: the box is empty for the next)
  draw();
}
/** the next letter, shown to you (it isn't counted as right) */
function hint() {
  const i = target();
  if (i < 0 || gap || review >= 0) return;
  if (mode === 'pick') { pickHint(i); return; }
  const x = ls[li];
  x.marks[i] += 'h';
  if (x.marks[i].length >= x.words[i].length) { endTheWord(li, i, 'h'); clearBox(); }
  if (lineDone(li)) advance(); else draw();
  $<HTMLInputElement>('songInput').focus();
}
/** the word you're stuck on, shown (Esc) */
function skipWord() {
  const i = target();
  if (i < 0 || gap || review >= 0) return;
  endTheWord(li, i, 'h');
  clearBox();
  if (lineDone(li)) advance(); else draw();
}

/** hear the line you're on again (Tab) */
function replayLine() {
  const l = lines[review >= 0 ? review : li] ?? lines[lines.length - 1];
  if (!l || !player || $<HTMLInputElement>('songInput').disabled) return;
  player.currentTime = Math.max(0, l.start - 0.4);
  if (player.paused) void player.play();
}
/** back a line: it is heard again, with the words you typed in it (round 6: they were wiped) */
function prevLine() {
  if (!player) return;
  const k = (review >= 0 ? review : Math.min(li, lines.length)) - 1;
  if (k < 0) return replayLine();
  if (lineDone(k)) review = k; // (typed already: shown as it is, nothing to type)
  else { review = -1; li = k; }
  clearBox();
  player.currentTime = Math.max(0, lines[k].start - 0.4);
  if (player.paused) void player.play();
  draw();
}
/** on to the next line: the rest of this one is shown, and the song moves on if it hadn't got there yet */
function nextLine() {
  if (!player || li >= lines.length) return;
  if (review >= 0) { review = -1; draw(); return; }
  ls[li].state.forEach((x, k) => { if (x === 'todo') endTheWord(li, k, 'h'); });
  clearBox();
  const next = lines[li + 1];
  if (next && player.currentTime < next.start - 0.4) player.currentTime = next.start - 0.4;
  advance();
}
function togglePlay() {
  if (!player) return;
  if (player.paused) void player.play(); else player.pause();
}
function drawToggle() {
  const playing = !!player && !player.paused;
  const b = $('songToggle');
  b.dataset.state = playing ? 'playing' : 'paused';
  b.setAttribute('aria-label', tr(playing ? 'Pause' : 'Play'));
  b.title = tr(playing ? 'Pause' : 'Play');
}
function drawToggles() {
  $('songShowJp').setAttribute('aria-pressed', String(showJp));
  $('songShowTr').setAttribute('aria-pressed', String(showTr));
}

/** the song is over: how many letters were right out of all (round 13), your best, what to look at again */
function finish() {
  if (!song || watch) return;
  cancelAnimationFrame(raf); raf = 0;
  for (let i = Math.max(0, li); i < ls.length; i++) closeLine(i);
  const total = countHidden(), right = countRight(), wrong = countWrong();
  const score = songPct(right, total);
  const was = best[song.id]?.[mode] ?? -1;
  drawChoices();
  $('songDone').hidden = false;
  $('songPlay').classList.remove('gap');
  $<HTMLInputElement>('songInput').disabled = true;
  // (round 7: the ring fills to the result as the number counts up)
  $('songDoneRing').innerHTML = ring(score, 0);
  const arc = $('songDoneRing').querySelector<SVGCircleElement>('.sr-arc'), num = $('songDoneRing').querySelector<SVGTextElement>('.sr-n');
  $('songDoneCount').textContent = countText(right, total);
  const t0 = performance.now();
  const count = () => {
    const k = Math.min(1, (performance.now() - t0) / 1300), e = 1 - (1 - k) ** 3;
    if (num) num.textContent = String(Math.round(score * e));
    arc?.setAttribute('stroke-dashoffset', (RING * (1 - (score / 100) * e)).toFixed(2));
    if (k < 1 && !$('songDone').hidden) requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
  const chip = (label: string, value: string) => { const x = h('span', 'sd-chip'); x.append(h('small', '', label), h('b', '', value)); return x; };
  $('songDoneStats').replaceChildren(chip(tr('Right'), String(right)), chip(tr('Wrong'), String(wrong)), chip(tr('Missed'), String(Math.max(0, total - right - wrong))));
  justPlayed = song.id; justPlayedAt = Date.now() - 60_000;
  if (liveOn) { liveOn = false; sendLink?.({ type: 'song_end', score }); } // (0.9.9.9.9.8: friends watching see the end)
  document.body.classList.remove('song-playing');
  const unlocked = mode === 'easy' && score >= UNLOCK_SCORE && (best[song.id]?.easy ?? 0) < UNLOCK_SCORE;
  $('songDoneNote').textContent = unlocked ? tr('Great! Hard is open for this song') : score > was ? tr('A new best!') : was >= 0 ? `${tr('Best')}: ${was}%` : '';
  $('songDoneNote').classList.toggle('hot', unlocked || score > was);
  best[song.id] = { ...best[song.id], [mode]: Math.max(score, was) };
  // (round 8) the play goes into your history on the song's page
  const play: SongPlay = { at: Date.now(), mode, score, right, total, typos: wrong, ...(mode === 'pick' ? {} : { letters: true }) };
  history[song.id] = [play, ...(history[song.id] ?? [])].slice(0, 12);
  void api.songScore(song.id, mode, score, { right, total, typos: wrong, letters: mode !== 'pick' }).then((r) => { best = r.best; if (r.history) history = r.history; for (const a of r.achievements ?? []) celebrate(a); /* (round 8) */ }).catch(() => { /* offline: kept here for now */ });
  drawRecap();
  // (round 4) where you stand among your friends on this song
  const theirs = friendBest.map((f) => ({ name: f.name, v: f.best[song!.id]?.[mode] })).filter((x): x is { name: string; v: number } => x.v !== undefined);
  const next = theirs.filter((f) => f.v > score).sort((a, b) => a.v - b.v)[0], passed = theirs.filter((f) => f.v < score && f.v >= was).sort((a, b) => b.v - a.v)[0];
  const fn = $('songDoneFriend');
  fn.textContent = passed ? tr('You passed {name} ({n}%)!').replace('{name}', passed.name).replace('{n}', String(passed.v)) : next ? tr('{name} has {n}% on this song - {d}% more to pass').replace('{name}', next.name).replace('{n}', String(next.v)).replace('{d}', String(next.v - score)) : theirs.length ? tr('The best of your friends on this song!') : '';
  fn.hidden = !fn.textContent; fn.classList.toggle('hot', !!passed || (!next && theirs.length > 0));
  drawToggle();
  if (score >= UNLOCK_SCORE) audio.sfx.win();
}

// ── the visualizer: the music's bars, rising from the middle, while nothing is to be typed ──
const viz = (() => {
  let ac: AudioContext | null = null, an: AnalyserNode | null = null, freq: Uint8Array<ArrayBuffer> | null = null;
  const BARS = 56;
  const level = new Float32Array(BARS);
  let phase = 0;
  // (round 13) the canvas watched for its size, that size in pixels, and its colours
  let ro: ResizeObserver | null = null, sized: HTMLCanvasElement | null = null, vw = 0, vh = 0, c1 = '#4fd1c5', c2 = '#a48bff';
  return {
    attach(p: HTMLAudioElement) {
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        const src = ac.createMediaElementSource(p);
        an = ac.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.78;
        src.connect(an); an.connect(ac.destination);
        freq = new Uint8Array(new ArrayBuffer(an.frequencyBinCount));
        void ac.resume().catch(() => { /* a tap */ });
      } catch { ac = null; an = null; freq = null; }
    },
    detach() { try { void ac?.close(); } catch { /* fine */ } ac = null; an = null; freq = null; level.fill(0); },
    draw(on: boolean) {
      phase += 0.016;
      const cv = document.getElementById('songViz') as HTMLCanvasElement | null;
      if (!cv || !on) return;
      // (0.9.9.9.9.8 round 13, the owner: "song lyrics lagging": its size and colours were asked of the page every frame —
      // offsetParent, getBoundingClientRect, getComputedStyle — each one laying the page out again: two thirds of the
      // time a song took. A ResizeObserver tells the size, and the colours are read when it changes)
      if (sized !== cv) {
        ro?.disconnect(); sized = cv; vw = 0; vh = 0;
        ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
          // (asked here the page is laid out already: nothing extra to work out — the size on the screen, zoom and all)
          const d = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
          vw = Math.round(r.width * d); vh = Math.round(r.height * d);
          const css = getComputedStyle(cv);
          c1 = css.getPropertyValue('--viz-a').trim() || '#4fd1c5'; c2 = css.getPropertyValue('--viz-b').trim() || '#a48bff';
        }) : null;
        ro?.observe(cv);
      }
      if (vw < 2 || vh < 2) return; // (not on the screen: nothing to draw)
      const w = vw, hh = vh;
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      const g = cv.getContext('2d');
      if (!g) return;
      if (an && freq) an.getByteFrequencyData(freq);
      const playing = !!player && !player.paused;
      g.clearRect(0, 0, w, hh);
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, c1); grad.addColorStop(0.5, c2); grad.addColorStop(1, c1);
      const mid = hh / 2, gapX = w / BARS, bw = Math.max(2, gapX * 0.55);
      // the low notes in the middle, spreading out to both sides (a mirror) — each bar eases to its level
      for (let i = 0; i < BARS; i++) {
        const k = Math.abs(i - (BARS - 1) / 2) / (BARS / 2); // 0 middle … 1 edge
        const bin = freq ? Math.min(freq.length - 1, Math.floor(2 + k * k * freq.length * 0.6)) : 0;
        const raw = freq && playing ? freq[bin] / 255 : 0.06 + 0.04 * Math.sin(phase * 3 + i * 0.5);
        const want = raw * (1 - 0.35 * k);
        level[i] += (want - level[i]) * (want > level[i] ? 0.5 : 0.12);
        const bh = Math.max(bw, level[i] * hh * 0.9);
        const x = i * gapX + (gapX - bw) / 2;
        g.globalAlpha = 0.35 + 0.65 * (1 - k * 0.6);
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x, mid - bh / 2, bw, bh, bw / 2);
        g.fill();
      }
      g.globalAlpha = 1;
    },
  };
})();

// ── 0.9.9.9.9.7 (round 6): the timing editor (admins) ──
// The song plays; pick a line (click it, or ↑ ↓), then S sets its start and E its end at the moment you hear it; the
// − / + buttons nudge by a tenth of a second; "Typed" decides whether the line has words to type; "Sung" whether the
// cut sings it at all. The timeline above shows every line; a click on it jumps there. Save: for everyone, now.
interface EdLine { start: number | null; end: number | null; typed: boolean }
let editor: { s: Song; rows: EdLine[]; sel: number } | null = null;
// (round 7, the owner: "can you also add ctrl+z function to timing editor?"): every change saves the lines first —
// Ctrl+Z steps back, Ctrl+Y / Ctrl+Shift+Z forward again
let undoStack: string[] = [], redoStack: string[] = [];
const edSnap = () => { if (!editor) return; undoStack.push(JSON.stringify(editor.rows)); if (undoStack.length > 200) undoStack.shift(); redoStack = []; };
function edUndo(back: boolean) {
  if (!editor) return;
  const from = back ? undoStack : redoStack, to = back ? redoStack : undoStack;
  const prev = from.pop();
  if (prev === undefined) { ui.toast(tr(back ? 'Nothing to undo' : 'Nothing to redo')); return; }
  to.push(JSON.stringify(editor.rows));
  editor.rows = JSON.parse(prev) as EdLine[];
  drawEditor();
}
function openEditor(s0: Song) {
  stop();
  const s = timed(s0);
  editor = { s: s0, sel: 0, rows: s.lines.map((l, i) => ({ start: s.times?.[i] ?? null, end: s.ends?.[i] ?? null, typed: !l.unsure })) };
  // (round 7, the owner: "when you press + or - it affects the line before as well, they all should be individual"): a
  // line without its own end ended where the next one starts — so moving a start moved the line before's end too. Each
  // line gets its own end here (the same moment it had), and from then on every line moves alone
  undoStack = []; redoStack = [];
  const rows = editor.rows;
  rows.forEach((r, i) => { if (r.start !== null && r.end === null) { let nx: number | null = null; for (let k = i + 1; k < rows.length && nx === null; k++) nx = rows[k].start; r.end = Math.round((nx ?? s.length) * 100) / 100; } });
  $('songList').hidden = true;
  $('songTime').hidden = false;
  $('edTitle').textContent = `${s.title.jp} · ${s.title.romaji}`;
  player = new Audio(`songs/${s.id}.mp3`);
  player.onplay = player.onpause = () => { $('edPlay').textContent = tr(player && !player.paused ? 'Pause' : 'Play'); };
  drawEditor();
  edLoop();
}
const fmt = (x: number | null) => (x === null ? '—' : x.toFixed(2));
function edLoop() {
  raf = requestAnimationFrame(edLoop);
  if (!editor || !player) return;
  const now = player.currentTime, dur = player.duration || editor.s.length;
  $('edNow').textContent = `${now.toFixed(2)} / ${dur.toFixed(1)} s`;
  const head = document.getElementById('edHead');
  if (head) head.style.left = `${(now / dur) * 100}%`;
  // the line being sung now, lit in the list
  const sung = editor.rows.findIndex((r, i) => r.start !== null && now >= r.start && now < (r.end ?? nextStart(i) ?? dur));
  for (const el of document.querySelectorAll('#edLines .ed-row')) el.classList.toggle('now', Number((el as HTMLElement).dataset.i) === sung);
}
const nextStart = (i: number) => { if (!editor) return null; for (let k = i + 1; k < editor.rows.length; k++) if (editor.rows[k].start !== null) return editor.rows[k].start; return null; };
/** the timeline: a block per sung line (round 8: drawn on its own — holding + / − redraws it, not the whole list) */
function drawTimeline() {
  if (!editor) return;
  const { s, rows, sel } = editor;
  const dur = player?.duration || s.length;
  const tl = $('edTimeline');
  tl.replaceChildren(h('i', 'ed-head', undefined, { id: 'edHead' }), ...rows.map((r, i) => {
    if (r.start === null) return h('span', 'ed-none');
    const end = r.end ?? nextStart(i) ?? dur;
    const b = h('span', `ed-block${r.typed ? '' : ' shown'}${i === sel ? ' sel' : ''}`, String(i + 1));
    b.style.left = `${(r.start / dur) * 100}%`; b.style.width = `${Math.max(0.6, ((end - r.start) / dur) * 100)}%`;
    b.onclick = (e) => { e.stopPropagation(); editor!.sel = i; drawEditor(); };
    return b;
  }));
  tl.onclick = (e) => { if (!player) return; const rr = tl.getBoundingClientRect(); player.currentTime = ((e.clientX - rr.left) / rr.width) * dur; };
}
function drawEditor() {
  if (!editor) return;
  const { s, rows, sel } = editor;
  drawTimeline();

  // the lines
  $('edLines').replaceChildren(...rows.map((r, i) => {
    const row = h('div', `ed-row${i === sel ? ' sel' : ''}${r.start === null ? ' off' : ''}`, undefined, { 'data-i': String(i) });
    row.onclick = () => { editor!.sel = i; drawEditor(); };
    const t0 = h('div', 'ed-text');
    t0.append(h('b', '', String(i + 1)), jpLine(s.lines[i].jp, 'ed-jp'), h('small', '', s.lines[i].part ?? ''));
    const time = (key: 'start' | 'end', label: string) => {
      const c = h('div', 'ed-time');
      const minus = h('button', 'pill', '−', { type: 'button', title: '−0.1 s' }), plus = h('button', 'pill', '+', { type: 'button', title: '+0.1 s' });
      const set = h('button', 'pill primary', label, { type: 'button', title: key === 'start' ? 'S' : 'E' });
      const val = h('span', 'ed-val', fmt(r[key]));
      // (round 8, the owner: "i need to press multiple times to move the line, if you hold it it should speed up"): a press
      // moves it 0.1 s; held, it repeats — faster and in bigger steps the longer you hold (0.1 → 0.2 → 0.5 s). Only the
      // number and the timeline are redrawn meanwhile (the whole list was, which also ended the hold)
      const hold = (btn: HTMLElement, dir: number) => {
        let timer = 0, n = 0;
        const step = () => {
          if (n === 0) edSnap();
          const size = n > 16 ? 0.5 : n > 7 ? 0.2 : 0.1;
          const v = r[key] ?? player?.currentTime ?? 0;
          r[key] = Math.max(0, Math.round((v + dir * size) * 100) / 100);
          val.textContent = fmt(r[key]);
          drawTimeline();
          n++;
          timer = window.setTimeout(step, n === 1 ? 350 : Math.max(40, 120 - n * 6));
        };
        const end = () => { if (timer) { clearTimeout(timer); timer = 0; } };
        btn.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); try { btn.setPointerCapture(e.pointerId); } catch { /* fine */ } end(); n = 0; step(); };
        btn.onpointerup = btn.onpointercancel = btn.onlostpointercapture = end;
        btn.onclick = (e) => e.stopPropagation();
        btn.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); n = 0; step(); end(); } };
      };
      hold(minus, -1); hold(plus, 1);
      set.onclick = (e) => { e.stopPropagation(); editor!.sel = i; setNow(key); };
      c.append(minus, val, plus, set);
      return c;
    };
    const play = h('button', 'pill', tr('Play'), { type: 'button' });
    play.onclick = (e) => { e.stopPropagation(); if (player && r.start !== null) { player.currentTime = Math.max(0, r.start - 1); void player.play(); } };
    const typedT = h('button', `pill ed-tog${r.typed ? ' on' : ''}`, tr(r.typed ? 'Typed' : 'Shown'), { type: 'button', title: tr('Typed: the player types its words. Shown: nothing to type in it') });
    typedT.onclick = (e) => { e.stopPropagation(); edSnap(); r.typed = !r.typed; drawEditor(); };
    const sungT = h('button', `pill ed-tog${r.start !== null ? ' on' : ''}`, tr(r.start !== null ? 'Sung' : 'Not sung'), { type: 'button', title: tr('Not sung: the cut leaves this line out') });
    sungT.onclick = (e) => { e.stopPropagation(); edSnap(); r.start = r.start === null ? Math.round((player?.currentTime ?? 0) * 100) / 100 : null; r.end = r.start === null ? null : Math.round((r.start + 3) * 100) / 100; drawEditor(); }; // (round 7: a line put back gets its own end)
    const ctl = h('div', 'ed-ctl');
    ctl.append(time('start', tr('Start')), time('end', tr('End')), play, typedT, sungT);
    row.append(t0, ctl);
    return row;
  }));
  document.querySelector('#edLines .ed-row.sel')?.scrollIntoView({ block: 'nearest' });
}
function setNow(key: 'start' | 'end') {
  if (!editor || !player) return;
  edSnap();
  const r = editor.rows[editor.sel];
  r[key] = Math.round(player.currentTime * 100) / 100;
  // (a start set: on to the next line, as you would tap along with the song)
  if (key === 'start' && editor.sel < editor.rows.length - 1) editor.sel++;
  drawEditor();
}
function edKey(e: KeyboardEvent) {
  if (!editor || $('songTime').hidden || (e.target as HTMLElement)?.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y' || k === 'я' || k === 'н')) { e.preventDefault(); edUndo((k === 'z' || k === 'я') && !e.shiftKey); return; } // (я, н: the same keys on a Russian layout)
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 's' || k === 'e') { e.preventDefault(); setNow(k === 's' ? 'start' : 'end'); }
  else if (k === ' ') { e.preventDefault(); if (player) { if (player.paused) void player.play(); else player.pause(); } }
  else if (k === 'arrowdown' || k === 'arrowup') { e.preventDefault(); editor.sel = Math.max(0, Math.min(editor.rows.length - 1, editor.sel + (k === 'arrowdown' ? 1 : -1))); drawEditor(); }
}
function edBody() {
  const rows = editor!.rows;
  return { times: rows.map((r) => r.start), ends: rows.map((r) => r.end), unsure: rows.map((r) => !r.typed) };
}
async function edSave() {
  if (!editor) return;
  try {
    await api.songTiming(editor.s.id, edBody());
    timing[editor.s.id] = edBody();
    ui.toast(tr('Saved - everyone plays it with this timing now'));
  } catch (e) { ui.toast((e as Error).message); }
}
async function edReset() {
  if (!editor || !(await ui.confirmBox('Back to the built-in timing?', 'The timing saved in the editor for this song is removed.', 'Reset', 'Keep'))) return;
  const s = editor.s;
  try { await api.songTiming(s.id, { clear: true }); delete timing[s.id]; openEditor(s); } catch (e) { ui.toast((e as Error).message); }
}

export function initSongs() {
  const input = $<HTMLInputElement>('songInput');
  // 0.9.9.9.9.8 (round 5, the owner: "on mobile, while playing song lyrics, the keyboard keeps popping up and out … make it so
  // that it is always on"): a tap on the song's buttons (pause, back, the hint, Japanese…) no longer takes the focus from
  // the box — the phone closed its keyboard for the button, and opened it again as the box got the focus back
  const keep = (e: Event) => { if ((e.target as Element).closest('button') && document.activeElement === input && !input.disabled) e.preventDefault(); };
  $('songPlay').addEventListener('pointerdown', keep);
  $('songPlay').addEventListener('mousedown', keep);
  input.addEventListener('input', () => typed(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); skipWord(); }
    else if (e.key === 'Tab') { e.preventDefault(); replayLine(); }
    else if (e.key === 'Enter') { e.preventDefault(); typed(`${input.value} `); } // (Enter, like a space: on to the next word)
  });
  $('songSkip').onclick = () => { skipWord(); input.focus(); };
  $('songShow').onclick = () => { skipWord(); input.focus(); }; // (round 5, the owner: "on mobile there is no such thing" as Esc)
  $('songReplay').onclick = () => { replayLine(); input.focus(); };
  $('songPrev').onclick = () => { prevLine(); input.focus(); };
  $('songNext').onclick = () => { nextLine(); input.focus(); };
  $('songToggle').onclick = () => { togglePlay(); input.focus(); };
  $('songHint').onclick = () => hint();
  $('songShowJp').onclick = () => { showJp = !showJp; keepPrefs(); drawToggles(); draw(); input.focus(); };
  $('songShowTr').onclick = () => { showTr = !showTr; keepPrefs(); drawToggles(); draw(); input.focus(); };
  $('songAgain').onclick = () => { if (song) start(SONGS.find((x) => x.id === song!.id) ?? song, mode); };
  $('songRestart').onclick = () => void restart();
  $('songBackList').onclick = () => openSongs();
  // (0.9.9.9.9.8) watching a friend: Stop watching
  $('songWatchStop').onclick = () => { if (watch) watch.leave(); };
  // (round 8) the song select's bar
  $('ssEasy').onclick = () => { selMode = 'easy'; drawPicked(selected()); };
  $('ssPick').onclick = () => { selMode = 'pick'; drawPicked(selected()); }; // (round 18)
  $('ssHard').onclick = () => { const x = selected(); if (!hardOpen(x)) { ui.toast(tr('Get {n}% on Medium to unlock Hard').replace('{n}', String(UNLOCK_SCORE))); return; } selMode = 'hard'; drawPicked(x); };
  $('ssSing').onclick = () => sing();
  $('ssEdit').onclick = () => openEditor(selected());
  $('songsBack').onclick = () => { if (!$('songPlay').hidden || !$('songTime').hidden) { openSongs(); return; } stop(); ui.show('games'); };
  $('songLine').onclick = () => input.focus();
  // the timing editor
  addEventListener('keydown', edKey);
  // (round 18) Pick: 1-4 choose a reading, Esc shows the word, Tab hears the line again
  addEventListener('keydown', (e) => {
    if (mode !== 'pick' || $('songPlay').hidden || !song || watch || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as Element | null)?.closest?.('input, textarea, select')) return;
    const n = '1234'.indexOf(e.key);
    if (n >= 0) { e.preventDefault(); pickReading(n); }
    else if (e.key === 'Escape') { e.preventDefault(); skipWord(); }
    else if (e.key === 'Tab') { e.preventDefault(); replayLine(); }
  });
  $('edPlay').onclick = () => { if (player) { if (player.paused) void player.play(); else player.pause(); } };
  $('edBack5').onclick = () => { if (player) player.currentTime = Math.max(0, player.currentTime - 5); };
  $('edSave').onclick = () => void edSave();
  $('edReset').onclick = () => void edReset();
  $('edCopy').onclick = () => { if (editor) void navigator.clipboard?.writeText(JSON.stringify(edBody())).then(() => ui.toast(tr('Copied'))).catch(() => { /* fine */ }); };
  $('edClose').onclick = () => openSongs();
}
/** main.ts: the page was left — the song stops */
export function songsLeft() { if (watch) { const w = watch; watch = null; $('songPlay').classList.remove('watching'); $('songWatchBar').hidden = true; w.leave(); } stop(); }
