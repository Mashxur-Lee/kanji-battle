// 0.9.9.9.9.6 (round 4): Grammar Clash — the grammar quiz for 2–8 players (the server: GrammarHub). Each question: a
// sentence with a gap, four choices marked with the elements (火 水 木 金), a timer; faster right answers score more,
// a streak adds a combo, some questions are worth double; then the answer, why it fits and everyone's pick, then the
// leaderboard; at the end the podium (and the rating change, ranked).
// Round 5: no lobby or menu of its own — it is a mode of the private game (the same lobby as every mode) and of the
// online queue; this page is the game itself, and Back to lobby goes back to the room.
import { clashLevelText } from '../shared/clashlevels';
import type { ClashView, ClientMessage } from '../shared/protocol';
import { flameColor } from '../shared/progress';
import type { ClashGame } from './api';
import * as audio from './audio';
import { jpLine, patternEl } from './grammarui';
import { parseLine } from '../shared/chesslines';
import { plainJp } from '../shared/grammar';
import { lang, tr } from './i18n';
import * as ui from './ui';
import { avatarSvg } from './wizard';
import type { Avatar } from '../shared/protocol';

// 0.9.9.9.9.8 (round 12, the owner: "implement the star question in grammar clash as well"): a ★ question's choices are
// pieces of the sentence, with their readings over the kanji; once revealed, the whole sentence (the ★ piece in 【】)
const ruby = (el: HTMLElement, markup: string) => {
  for (const part of parseLine(markup)) { if (!part.reading) { el.append(part.text); continue; } const r = h('ruby'); r.append(part.text, h('rt', '', part.reading)); el.append(r); }
  return el;
};
const revealed = (x: { jp: string; filled?: string; full?: string }) => x.full ?? x.jp.replace('＿＿', `【${x.filled}】`);
// (a blank never breaks over two lines: word joiners between its marks)
const WJ = String.fromCharCode(0x2060);
const keepBlanks = (s: string) => s.replace(/[＿★]{2,}/g, (m) => [...m].join(WJ));

const $ = ui.$;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const AVATARS = new Set(['goblin', 'kid', 'human', 'knight', 'witch', 'wizard']);
const pic = (a: string, staff: string) => avatarSvg((AVATARS.has(a) ? a : 'wizard') as Avatar, 'opp', staff);
/** the four choices, each marked with an element (and its colour) */
const MARKS: Array<[string, string]> = [['火', 'fire'], ['水', 'water'], ['木', 'wood'], ['金', 'metal']];

let send: (m: ClientMessage) => void = () => {};
let myId = '';
let room: ClashView | null = null;
let skew = 0, tick = 0, lastStatus = '', lastN = 0, lastBeep = 0;

export function initClash(sender: (m: ClientMessage) => void) {
  send = sender;
  $('clashBack').onclick = () => { if (spectating) return stopSpectating(); if (room && room.status !== 'over') { void leaveGame(); return; } toLobby(); };
  $('clashAgain').onclick = () => { if (spectating) return stopSpectating(); toLobby(); };
  $('clashExit').onclick = () => { if (spectating) return stopSpectating(); room = null; stopTick(); send({ type: 'leave' }); };
  // (round 7: the chat at the side during the game too)
  for (const id of ['clashOverChatForm', 'clashChatForm']) {
    const f = $<HTMLFormElement>(id);
    f.onsubmit = (e) => { e.preventDefault(); const i = f.querySelector('input')!; const t = i.value.trim(); if (t) send({ type: 'clash_chat', text: t.slice(0, 200) }); i.value = ''; };
  }
}
/** the game is over: back to the room's lobby (Ready there for another game) */
function toLobby() { room = null; stopTick(); dispatchEvent(new Event('kw:room-lobby')); }
export function setClashUser(id: string) { myId = id; }
/**
 * 0.9.9.9.9.7 (round 3): watching a friend's Grammar Clash — the game from their seat (their score, their result),
 * the choices not pressable, the chat to read. '' = not watching
 */
let spectating = '', spectName = '';
/** whose seat the screen shows: yours, or the friend's you watch */
const seat = () => spectating || myId;
export function clashSpectate(friendId: string, name: string) {
  const was = spectating;
  spectating = friendId; spectName = name;
  $('clash').classList.toggle('spectate', !!friendId);
  $('clashBack').textContent = tr(friendId ? '← Games' : '← Lobby'); // (a watcher has no lobby here)
  if (!friendId && was) { room = null; stopTick(); if (ui.currentScreen() === 'clash') ui.show('games'); }
}
const stopSpectating = () => { send({ type: 'unwatch' }); clashSpectate('', ''); };
// (round 4's invites to a Clash room by code: rooms of the private game are invited the usual way now)
export async function onClashInvite(_from: { id: string; name: string }, _code: string) { /* no longer sent */ }
export function onClashQueue(_on: boolean, _waiting: number, _ranked: boolean) { /* the online queue's own screen says it */ }
export function onClashError(e: string) { ui.toast(tr(e), 3500); }
export function clashReconnected() {
  if (spectating) { if (room && room.status !== 'over') send({ type: 'watch', userId: spectating }); return; } // (round 3)
  if (room && room.status !== 'over') send({ type: 'clash_sync' });
}

async function leaveGame() {
  // (round 11: Forfeit, said the same way all through, in a ranked game)
  const ranked = !!room?.ranked;
  if (!(await ui.confirmBox(ranked ? 'Forfeit this game?' : 'Leave the game?', ranked ? 'You finish last in this ranked game.' : 'Your score stays on the board, but you can\'t come back to this game.', ranked ? 'Forfeit' : 'Leave', 'Stay'))) return;
  room = null; stopTick(); send({ type: 'leave' });
}

// ── the game, as the server tells it ──
export function onClashRoom(r: ClashView) {
  room = r; skew = r.now - Date.now();
  if (ui.currentScreen() !== 'clash') ui.show('clash');
  const changed = r.status !== lastStatus || r.n !== lastN;
  lastStatus = r.status; lastN = r.n;
  for (const id of ['clashPlay', 'clashBoard', 'clashOver']) $(id).hidden = true;
  if (r.status === 'lobby') return;
  // (round 7) the sides: the chat while the game is on; the grammar of your last mistake, until the next question
  const playing = r.status !== 'over';
  corner(r);
  $('clashChatSide').hidden = !playing;
  if (playing) chat($('clashChat'), r);
  if (r.status === 'question' || r.status === 'starting' || !playing) { $('clashWhySide').hidden = true; $('clashWhySide').replaceChildren(); }
  if (r.status === 'starting') { drawStarting(r); startTick(); if (changed) audio.sfx.chessStart(); return; }
  if (r.status === 'question' || r.status === 'reveal') { drawPlay(r, changed); startTick(); return; }
  if (r.status === 'board') { drawBoard(r); startTick(); return; }
  stopTick(); drawOver(r, changed);
}
/**
 * 0.9.9.9.9.9 (round 11, the owner: "remove the top left back to lobby, it stays even in mid-game … add either forfeit or
 * leave"): the corner button is Leave while the game is on (Forfeit in a ranked game, where leaving finishes you last), and
 * there is none at the end: the results have Back to lobby and Leave the room. A watcher keeps ← Games, and at the end Stop watching
 */
const DOOR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14"/><path d="M9.5 16.5 5 12l4.5-4.5M5 12h10.5"/></svg>';
const FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 21V4"/><path d="M5.5 4.5h11.5l-2.4 3.7 2.4 3.8H5.5"/></svg>';
function corner(r: ClashView) {
  const b = $('clashBack'), over = r.status === 'over';
  b.hidden = over;
  b.classList.toggle('gc-quit', !spectating);
  if (spectating) b.textContent = tr('← Games');
  else { b.innerHTML = r.ranked ? FLAG : DOOR; b.append(h('span', '', tr(r.ranked ? 'Forfeit' : 'Leave'))); }
  $('clashAgain').querySelector('span')!.textContent = tr(spectating ? 'Stop watching' : 'Back to lobby');
  $('clashExit').hidden = !!spectating;
}
const left = () => Math.max(0, (room?.endsAt ?? 0) - (Date.now() + skew));
function startTick() {
  if (tick) return;
  tick = window.setInterval(() => {
    if (!room) return stopTick();
    const ms = left();
    if (room.status === 'question') {
      const frac = ms / room.limitMs;
      $('clashBar').style.transform = `scaleX(${frac})`; // (round 12: no layout ten times a second)
      $('clashBar').classList.toggle('low', ms < 5000);
      $('clashSecs').textContent = String(Math.ceil(ms / 1000));
      const s = Math.ceil(ms / 1000);
      if (s <= 5 && s > 0 && s !== lastBeep && room.q?.mine === undefined) { lastBeep = s; audio.sfx.tick(); }
    } else if (room.status === 'starting') {
      $('clashCount3').textContent = String(Math.max(1, Math.ceil(ms / 1000)));
    }
  }, 100);
}
function stopTick() { clearInterval(tick); tick = 0; }

function avatarBox(p: ClashView['players'][number], cls = 'gc-av') {
  // (round 7) three right in a row: Omnipotence round the player — (0.9.9.9.9.7) the battle's own flames, in the colour
  // they chose in Customize → Omnipotence (it was a rainbow ring of our own)
  const b = h('span', `${cls}${p.streak >= 3 ? ' gc-omni' : ''}`);
  // (the flame's colour, light to deep, from the colour chosen in Customize)
  const [r, g, bl] = (flameColor(p.flame).match(/[0-9a-f]{2}/gi) ?? ['78', 'e6', 'ff']).map((x) => parseInt(x, 16));
  const mix = (t: number, k: number) => [r, g, bl].map((c) => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))).join(',');
  b.style.cssText = `--f0:${mix(0, 0.85)};--f1:${mix(0, 0.2)};--f2:${mix(0, -0.25)};--f3:${mix(0, -0.6)}`;
  b.innerHTML = pic(p.avatar, p.staff);
  b.prepend(h('span', 'aura'));
  return b;
}
function chat(list: HTMLElement, r: ClashView) {
  list.replaceChildren(...r.chat.map((c) => {
    const li = h('li', c.from ? (c.from === myId ? 'cc-me' : '') : 'cc-sys');
    if (c.from) li.append(h('b', '', c.name));
    li.append(h('span', '', c.from ? c.text : `${c.name} ${tr(c.text)}`));
    return li;
  }));
  list.scrollTop = list.scrollHeight;
}
function drawStarting(r: ClashView) {
  $('clashPlay').hidden = false;
  // (0.9.9.9.9.9 round 11: the players come out one by one, big, round the 3-2-1)
  const title = h('div', 'gc-title');
  title.append(h('b', '', tr(r.ranked ? 'Ranked' : r.quick ? 'Quick match' : 'Grammar Clash')), h('span', 'gc-title-sub', `${tr(clashLevelText(r.level))} · ${tr(`${r.total} questions`)}`));
  $('clashTop').replaceChildren(title);
  $('clashTop').className = 'gc-top gc-top-start';
  $('clashQ').replaceChildren(h('div', 'gc-count', undefined, { id: 'clashCount3' }));
  $('clashQ').className = 'gc-qbox gc-qbox-start';
  $('clashCount3').textContent = String(Math.ceil(left() / 1000));
  $('clashOpts').replaceChildren(...r.players.map((p, i) => {
    const s = h('div', `gc-card${p.id === seat() ? ' me' : ''}`);
    s.style.animationDelay = `${i * 120}ms`;
    s.append(avatarBox(p, 'gc-av'), h('b', '', p.name));
    return s;
  }));
  $('clashOpts').className = 'gc-roster';
  $('clashFeedback').textContent = tr('Get ready…');
  $('clashTimerRow').hidden = true;
}
/**
 * 0.9.9.9.9.9 (round 11, the owner: "can you work on the grammar clash UI, it is okay but it is very simple … the design makes
 * it look like a small casual game"): the head of a question - the questions as pips (the ×2 ones marked, the ones gone
 * filled, right or wrong for you), this one's number and seal, your score and your place; under it everyone, lit once they
 * have answered
 */
function hud(r: ClashView) {
  const me = r.players.find((p) => p.id === seat());
  const order = ranking(r), place = order.findIndex((p) => p.id === seat()) + 1;
  const head = h('div', 'gc-hud');
  const pips = h('div', 'gc-pips', undefined, { 'aria-label': `${r.n} / ${r.total}` });
  for (let i = 1; i <= r.total; i++) pips.append(h('i', i < r.n || (i === r.n && r.status !== 'question') ? 'done' : i === r.n ? 'now' : ''));
  const num = h('div', 'gc-qnum');
  num.append(h('span', 'gc-qnum-k', `第${r.n}問`, { lang: 'ja' }), h('b', '', `${r.n} / ${r.total}`));
  if (r.q?.double) num.append(h('span', 'gc-double', '×2'));
  const mine = h('div', 'gc-me');
  const pts = h('b', 'gc-myscore', String(me?.score ?? 0));
  mine.append(h('span', 'gc-me-l', tr('Score')), pts);
  if (place > 0 && r.players.length > 1) mine.append(h('span', `gc-place-chip${place === 1 ? ' first' : ''}`, `#${place}`));
  const left = h('div', 'gc-hud-l'); left.append(num, pips);
  head.append(left, mine);
  const strip = h('div', 'gc-strip');
  for (const p of order) {
    const c = h('div', `gc-pl${p.id === seat() ? ' me' : ''}${p.left ? ' gone' : ''}${r.status === 'question' && p.answered ? ' in' : ''}${r.status === 'reveal' && p.last ? (p.last.right ? ' ok' : ' no') : ''}`);
    c.append(avatarBox(p, 'gc-av xs'), h('span', 'gc-pl-n', p.name), h('b', 'gc-pl-s', String(p.score)));
    strip.append(c);
  }
  return [head, strip];
}
function drawPlay(r: ClashView, changed: boolean) {
  $('clashPlay').hidden = false;
  const q = r.q!;
  const me = r.players.find((p) => p.id === seat());
  const answered = r.players.filter((p) => p.answered || p.last).length, live = r.players.filter((p) => !p.left).length;
  void answered; void live;
  $('clashTop').replaceChildren(...hud(r));
  $('clashTop').className = 'gc-top';
  $('clashQ').className = `gc-qbox${q.double ? ' double' : ''}`;
  $('clashTimerRow').hidden = r.status !== 'question';
  if (changed) {
    $('clashQ').replaceChildren(jpLine(r.status === 'question' ? keepBlanks(q.jp) : revealed(q), q.star && r.status === 'question' ? 'gc-q gc-q-star' : 'gc-q'));
    if (r.status === 'question' && q.double) { audio.sfx.go(); }
  } else if (r.status === 'reveal') $('clashQ').replaceChildren(jpLine(revealed(q), 'gc-q'));
  const opts = $('clashOpts');
  opts.className = `gc-opts${q.star ? ' gc-star' : ''}`;
  opts.replaceChildren(...q.options.map((o, k) => {
    const [mark, el] = MARKS[k];
    const b = h('button', `gc-opt gc-${el}`, undefined, { type: 'button', 'data-mark': mark }) as HTMLButtonElement; // (round 11: the element large behind it)
    b.append(h('span', 'gc-mark', mark), ruby(h('span', 'gc-text'), o));
    b.querySelector('.gc-mark')!.setAttribute('lang', 'ja'); b.querySelector('.gc-text')!.setAttribute('lang', 'ja');
    if (r.status === 'question') {
      if (q.mine !== undefined) { b.disabled = true; b.classList.toggle('mine', q.mine === k); b.classList.toggle('dim', q.mine !== k); }
      else if (spectating) b.disabled = true; // (round 3: watching)
      else b.onclick = () => { send({ type: 'clash_answer', i: r.n - 1, k }); audio.sfx.flip(); for (const x of opts.querySelectorAll<HTMLButtonElement>('button')) { x.disabled = true; x.classList.toggle('dim', x !== b); } b.classList.add('mine'); $('clashFeedback').textContent = tr('Waiting for the others…'); };
    } else {
      b.disabled = true;
      if (k === q.answer) b.classList.add('right'); else b.classList.add('dim');
      if (q.mine === k && k !== q.answer) b.classList.add('wrong');
      // who picked it: their faces on the choice
      const who = h('span', 'gc-who');
      for (const p of r.players) if (p.last?.k === k) who.append(avatarBox(p, 'gc-av xs'));
      b.append(who);
    }
    return b;
  }));
  // (0.9.9.9.9.7: the sentence's translation while you answer, under the hint)
  if (r.status === 'question') { $('clashFeedback').replaceChildren(h('span', 'gc-hint', spectating ? tr('Watching {name}').replace('{name}', spectName) : tr(q.mine !== undefined ? 'Waiting for the others…' : q.star ? 'Put the four pieces in order - which one goes in ★?' : 'Choose what goes in the gap.')), h('span', 'gc-tr', lang() === 'ru' ? (q.ru ?? '') : (q.en ?? ''))); }
  else {
    const last = me?.last;
    const fb = $('clashFeedback');
    fb.replaceChildren();
    if (last?.right) { fb.append(h('b', 'gc-good', `+${last.points}`)); if ((me?.streak ?? 0) >= 2) fb.append(h('span', 'gc-combo', tr(`Combo ×${me!.streak}`))); }
    else fb.append(h('b', 'gc-bad', tr(last?.k === null ? 'Too late' : 'Not this time')));
    fb.append(h('span', 'gc-tr', lang() === 'ru' ? (q.ru ?? '') : (q.en ?? '')));
    if ((me?.streak ?? 0) >= 3 && changed && last?.right) fb.append(h('span', 'gc-omni-note', tr('Omnipotence!')));
    // (round 5) the right answer, and why it is the one: its grammar point, what it means, how it is used.
    // (round 7) after a mistake it goes to the side, and stays there until the next question
    if (q.why && !last?.right) {
      const why = h('div', 'gc-why');
      const t = (x: { en: string; ru: string }) => (lang() === 'ru' ? x.ru : x.en);
      const head = h('div', 'gc-why-head');
      head.append(h('span', 'gc-why-lbl', tr('Why')), ruby(h('b', 'gc-why-ans'), q.filled ?? ''), patternEl('span', 'gc-why-pat', q.why.pattern), h('span', 'gc-why-lvl', q.why.level));
      head.querySelector('.gc-why-ans')!.setAttribute('lang', 'ja'); head.querySelector('.gc-why-pat')!.setAttribute('lang', 'ja');
      why.append(head, h('p', 'gc-why-mean', t(q.why.meaning)));
      if (q.why.rule) why.append(h('p', 'gc-why-rule', t(q.why.rule)));
      const side = $('clashWhySide');
      side.replaceChildren(h('h4', '', tr(spectating ? 'The answer' : 'Your mistake')), jpLine(revealed(q), 'gc-q gc-q-sm'), why);
      side.hidden = false;
    }
    if (changed && !spectating) { if (last?.right) audio.sfx.correct(Math.min(5, me?.streak ?? 1)); else audio.sfx.wrong(); }
  }
}
function ranking(r: ClashView) { return [...r.players].sort((a, b) => Number(a.left) - Number(b.left) || b.score - a.score || b.right - a.right); }
/** (round 11) the score before the last question */
const before = (p: ClashView['players'][number]) => p.score - (p.last?.right ? p.last.points : 0);
let boardDrawn = '';
/**
 * 0.9.9.9.9.9 (round 11, the owner: "between the round during the results, you can show who overtakes who with animations"):
 * the board opens as it stood before the question, then the points come in, then the rows move to their new places;
 * whoever climbed gets ▲, the leader a crown, and a banner says the moment (you took the lead, you passed someone,
 * someone passed you).
 * Round 12 (the owner: "the overtaking animations are very laggy and low fps", "after the very first question it shouldn't
 * show the overtaking animation"): one thing after another - the points, then the places - and every move is a transform or
 * an opacity run by the browser's compositor (no width, no shadow, no blur to paint again on each frame, the numbers in a
 * dozen steps); after the first question there is nobody to overtake: the rows come in at their places
 */
function drawBoard(r: ClashView) {
  $('clashBoard').hidden = false;
  $('clashBoardTitle').textContent = tr(`After question ${r.n} of ${r.total}`);
  const key = `${r.id}:${r.n}`;
  if (boardDrawn === key) return; // (the same board again - a chat line came: no second show)
  boardDrawn = key;
  const list = ranking(r), opening = r.n <= 1;
  const was = opening ? list : [...r.players].sort((a, b) => Number(a.left) - Number(b.left) || before(b) - before(a) || b.right - a.right);
  const wasAt = new Map(was.map((p, i) => [p.id, i]));
  const top = Math.max(1, list[0]?.score ?? 1);
  const part = (n: number) => Math.max(0.03, n / top);
  const crown = (cls: string) => h('span', cls, '', { 'aria-hidden': 'true' });
  const rows = list.map((p, i) => {
    const at = wasAt.get(p.id) ?? i, moved = at - i;
    const row = h('div', `gc-row${p.id === seat() ? ' me' : ''}${p.left ? ' gone' : ''}${at === 0 && !opening ? ' lead' : ''}`);
    const bar = h('span', 'gc-bar'); const fill = h('i'); fill.style.transform = `scaleX(${part(before(p))})`; bar.append(fill);
    const pts = h('span', 'gc-pts', String(before(p)));
    // (its place and the crown as they were; both change as the rows move)
    const place = h('span', 'gc-place', String(at + 1));
    if (at === 0 && !opening) place.append(crown('gc-crown'));
    row.append(place, avatarBox(p, 'gc-av sm'), h('b', 'gc-name', p.name), bar, pts);
    // (0.9.9.9.9.7 round 6, the owner: the +score messed the table up): every row has every cell, empty or not, in columns
    // of a fixed width — the numbers stay in line whoever just scored
    row.append(h('span', 'gc-gain', p.last?.right && p.last.points ? `+${p.last.points}` : ''), h('span', `gc-move${moved > 0 ? ' up' : moved < 0 ? ' down' : ''}`, moved > 0 ? `▲${moved}` : moved < 0 ? `▼${-moved}` : ''), h('span', 'gc-combo', p.streak >= 2 ? `×${p.streak}` : ''));
    return { row, p, moved, fill, pts, place, i, at };
  });
  const listEl = $('clashBoardList');
  listEl.classList.remove('scored', 'moved');
  listEl.replaceChildren(...rows.map((x) => x.row));
  const step = rows.length > 1 ? rows[1].row.offsetTop - rows[0].row.offsetTop : 0;
  const ease = 'cubic-bezier(.22, 1, .36, 1)';
  // the rows come in, in the old order; each waits where it was (the second animation holds it there) until it moves
  const MOVE = 1150;
  for (const x of rows) {
    const from = `translate3d(0, ${x.moved * step}px, 0)`;
    x.row.animate([{ opacity: 0, transform: `${from} translate3d(0, 14px, 0)` }, { opacity: 1, transform: from }], { duration: 320, delay: x.at * 45, easing: ease, fill: 'backwards' });
    if (!x.moved) continue;
    x.row.style.zIndex = x.moved > 0 ? '2' : '1'; // (whoever climbs passes over the others)
    x.row.animate(x.moved > 0
      ? [{ transform: from }, { transform: `translate3d(0, ${x.moved * step * 0.5}px, 0) scale(1.035)`, offset: 0.45 }, { transform: 'translate3d(0, 0, 0)' }]
      : [{ transform: from }, { transform: 'translate3d(0, 0, 0)' }], { duration: 720, delay: MOVE, easing: 'cubic-bezier(.45, .05, .2, 1)', fill: 'backwards' });
  }
  const banner = boardBanner(r, list, was);
  $('clashBoardTitle').after(banner);
  const same = () => boardDrawn === key && !$('clashBoard').hidden;
  setTimeout(() => { // the points come in
    if (!same()) return;
    listEl.classList.add('scored');
    for (const x of rows) {
      x.fill.style.transform = `scaleX(${part(x.p.score)})`;
      countUp(x.pts, before(x.p), x.p.score, 520);
    }
  }, 480);
  setTimeout(() => { // the places change
    if (!same()) return;
    for (const x of rows) {
      const old = x.place.firstChild!; old.textContent = String(x.i + 1);
      x.row.classList.toggle('lead', x.i === 0);
      const worn = x.place.querySelector('.gc-crown');
      if (x.i === 0 && !worn) x.place.append(crown('gc-crown pop')); else if (x.i !== 0) worn?.remove();
    }
    listEl.classList.add('moved');
    if (banner.textContent) { banner.classList.add('on'); if (rows.some((x) => x.moved > 0 && x.p.id === seat())) audio.sfx.correct(3); }
  }, MOVE + 330);
}
/** a number counted up to its value (round 12: in a dozen steps - enough to read as counting, and little to paint) */
function countUp(el: HTMLElement, from: number, to: number, ms: number) {
  if (from === to) return;
  const N = 12; let i = 0;
  const go = () => { i++; const k = i / N; el.textContent = String(Math.round(from + (to - from) * (1 - (1 - k) ** 2))); if (i < N && el.isConnected) setTimeout(go, ms / N); };
  go();
}
/** (round 11) the moment of this board, in one line: the lead taken, someone passed (you, or by you) */
function boardBanner(r: ClashView, now: ClashView['players'], was: ClashView['players']) {
  const b = h('div', 'gc-banner');
  document.querySelector('#clashBoard .gc-banner')?.remove();
  const nowAt = new Map(now.map((p, i) => [p.id, i])), wasAt = new Map(was.map((p, i) => [p.id, i]));
  const me = spectating ? '' : seat(); // (watching: whose moment it is, not "you")
  const passed = (a: string) => was.filter((o) => o.id !== a && (wasAt.get(o.id)! < wasAt.get(a)!) && (nowAt.get(o.id)! > nowAt.get(a)!));
  const names = (ps: ClashView['players']) => ps.map((p) => p.name).join(', ');
  let text = '', kind = '';
  if (r.n > 1 && now[0] && was[0] && now[0].id !== was[0].id) {
    text = now[0].id === me ? tr('You took the lead!') : tr('{name} takes the lead!').replace('{name}', now[0].name); kind = now[0].id === me ? 'good' : 'lead';
  } else if (r.n > 1 && passed(me).length) { text = tr('You overtook {names}!').replace('{names}', names(passed(me))); kind = 'good'; }
  else {
    const by = r.n > 1 ? now.find((p) => p.id !== me && passed(p.id).some((o) => o.id === me)) : undefined;
    if (by) { text = tr('{name} overtook you!').replace('{name}', by.name); kind = 'bad'; }
    else {
      const hot = [...now].sort((a, c) => c.streak - a.streak)[0];
      if (hot && hot.streak >= 3) { text = (hot.id === me ? tr('You are on fire: {n} in a row') : tr('{name} is on fire: {n} in a row').replace('{name}', hot.name)).replace('{n}', String(hot.streak)); kind = 'fire'; }
    }
  }
  b.textContent = text;
  if (kind) b.classList.add(kind);
  return b;
}
let overDrawn = '';
/** (round 12) the reveal that is running: its timers, and what finishes it at once */
let reveal: { id: string; timers: number[]; end: () => void } | null = null;
function stopReveal() { for (const t of reveal?.timers ?? []) clearTimeout(t); reveal = null; }
/**
 * 0.9.9.9.9.9 (round 12, the owner: "after final question, can it announce on the podium 3rd place first, then 2nd, and
 * finally with drums the 1st one? Just like in kahoot, then it shows the rest"): the three steps rise one after another,
 * the third place first, each with its player; a roll of drums while the first step climbs and the others dim, then the
 * winner, the crown and the confetti; only then how you finished, your numbers and everyone's places. A tap on the stage
 * shows it all at once. (The "spotlights" of round 11 are gone: "the lights in grammar clash results are kinda weird")
 */
function drawOver(r: ClashView, changed: boolean) {
  $('clashOver').hidden = false;
  chat($('clashOverChat'), r);
  $('clashAgain').hidden = false; // (round 5: Back to lobby — the room's)
  // (round 11: drawn again only when something on it changed - a chat line doesn't start the show over)
  const key = `${r.id}:${Object.keys(r.ratings ?? {}).length}:${(r.order ?? []).join(',')}`;
  if (overDrawn === key) return;
  const first = !overDrawn.startsWith(`${r.id}:`);
  overDrawn = key;
  if (!first && reveal?.id === r.id) return; // (the ratings came in mid-show: `rest` draws them from the room as it is then)
  stopReveal();
  const list = finalOrder(r);
  const pod = $('clashPodium');
  const pods = [1, 0, 2].filter((i) => list[i]).map((i) => {
    const p = list[i];
    const c = h('div', `gc-pod p${i + 1}${p.id === seat() ? ' me' : ''}`);
    const who = h('div', 'gc-pod-who'), pts = h('span', 'gc-pts', String(p.score));
    if (i === 0) who.append(h('span', 'gc-crown big', '', { 'aria-hidden': 'true' }));
    who.append(avatarBox(p, 'gc-av lg'), h('b', '', p.name), pts);
    c.append(who, h('span', 'gc-step', String(i + 1)));
    return { c, i, p, pts };
  });
  pod.replaceChildren(...pods.map((x) => x.c));
  pod.className = 'gc-podium';
  const over = $('clashOver');
  /** what comes after the podium: how you finished, your numbers, the places (and the ratings, ranked) */
  const rest = () => { over.classList.remove('gc-showing'); drawRest(room?.id === r.id ? room : r); };
  const finale = () => { pod.append(confetti()); if (changed && !spectating && finalOrder(r)[0]?.id === seat()) audio.sfx.win(); else audio.sfx.podium(1); };
  if (!first || !changed) { for (const x of pods) x.c.classList.add('in', 'still'); rest(); return; }
  over.classList.add('gc-showing');
  $('clashOverTitle').textContent = tr('And the winners are…');
  scrollTo({ top: 0 });
  const R = { id: r.id, timers: [] as number[], end: () => {} };
  reveal = R;
  audio.warmPodium(); // (round 15: its sounds are ready by the first place called)
  const at = (ms: number, fn: () => void) => { R.timers.push(window.setTimeout(() => { if (reveal === R) fn(); }, ms)); };
  const show = (i: number) => { const x = pods.find((q) => q.i === i); if (!x) return; x.c.classList.add('in'); countUp(x.pts, 0, x.p.score, 600); };
  let t = 700;
  for (const i of [2, 1]) if (list[i]) { at(t, () => { show(i); audio.sfx.podium(i + 1); }); t += 1700; }
  const ROLL = 2300;
  at(t, () => { pod.classList.add('drums'); pods.find((x) => x.i === 0)?.c.classList.add('rising'); audio.sfx.drumroll(ROLL / 1000); });
  t += ROLL;
  at(t, () => { pod.classList.remove('drums'); show(0); finale(); });
  at(t + 1500, () => { reveal = null; rest(); });
  R.end = () => { stopReveal(); audio.sfx.drumroll(0); pod.classList.remove('drums'); for (const x of pods) { x.c.classList.add('in', 'still'); x.pts.textContent = String(x.p.score); } finale(); rest(); };
  pod.onclick = () => { if (reveal === R) R.end(); };
}
const finalOrder = (r: ClashView) => (r.order ?? ranking(r).map((p) => p.id)).map((id) => r.players.find((p) => p.id === id)!).filter(Boolean);
function confetti() {
  const fx = h('div', 'gc-confetti', undefined, { 'aria-hidden': 'true' });
  const cols = ['#ffd479', '#e8563f', '#2f7fe0', '#2fa55a', '#b993ff', '#fff'];
  for (let k = 0; k < 36; k++) { const c = h('i'); c.style.cssText = `--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.9).toFixed(2)}s;--t:${(2.2 + Math.random() * 1.6).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;background:${cols[k % cols.length]}`; fx.append(c); }
  return fx;
}
function drawRest(r: ClashView) {
  const list = finalOrder(r);
  const mine = list.findIndex((p) => p.id === seat());
  // (round 11) your game in numbers
  const meP = list[mine];
  document.querySelector('#clashOver .gc-stats')?.remove();
  if (meP) {
    const stats = h('div', 'gc-stats');
    const card = (n: string, l: string) => { const c = h('div', 'gc-stat'); c.append(h('b', '', n), h('span', '', tr(l))); return c; };
    stats.append(card(`${mine + 1} / ${list.length}`, 'Place'), card(String(meP.score), 'Points'), card(`${meP.right} / ${r.total}`, 'Right answers'), card(`×${meP.best}`, 'Best combo'));
    $('clashPodium').after(stats);
  }
  $('clashOverTitle').textContent = spectating ? tr('{name} won!').replace('{name}', list[0]?.name ?? '') : tr(mine === 0 ? 'You won!' : `You finished ${mine + 1} of ${list.length}`);
  $('clashOverList').replaceChildren(...list.map((p, i) => {
    const row = h('div', `gc-row${p.id === seat() ? ' me' : ''}`);
    row.style.animationDelay = `${i * 60}ms`;
    row.append(h('span', 'gc-place', String(i + 1)), avatarBox(p, 'gc-av sm'), h('b', 'gc-name', p.name), h('span', 'hint', tr(`${p.right} right · best combo ${p.best}`)), h('span', 'gc-pts', String(p.score)));
    const ch = r.ratings?.[p.id];
    if (ch) { const d = ch.after - ch.before; row.append(h('span', `gc-rate ${d >= 0 ? 'up' : 'down'}`, `${d >= 0 ? '+' : ''}${d}`)); }
    return row;
  }));
}

// ── 0.9.9.9.9.6 (round 7): Match history → Grammar Clash: the games, and each one's rounds (no replay) ──
export function showClashHistory(el: HTMLElement, games: ClashGame[] | null) {
  if (!games) { el.replaceChildren(h('p', 'hint', tr('Loading…'))); return; }
  if (!games.length) { el.replaceChildren(h('p', 'hint', tr('No Grammar Clash games yet - play one from the online queue or a private room.'))); return; }
  // (0.9.9.9.9.7: drawn like a match in Matches)
  el.replaceChildren(...games.map((g) => {
    const res = g.place === 1 ? 'win' : 'loss';
    const b = h('button', `hist-row ${res}`, undefined, { type: 'button' });
    const me = g.players.find((p) => p.id === myId) ?? g.players[g.place - 1];
    const fig = h('span', 'char-sprite'); fig.innerHTML = pic(me?.avatar ?? 'wizard', 'verdant');
    const text = h('span', 'hist-mode-text');
    const name = h('span', 'hist-mode-name', tr('Grammar Clash'));
    name.append(h('span', `hist-ranked${g.ranked ? ' on' : ''}`, tr(g.ranked ? 'Ranked' : 'Unranked')));
    const others = g.players.filter((p) => p.id !== me?.id).map((p) => p.name).join(', ');
    text.append(name, h('span', 'hist-vs-line', `vs ${others} · ${tr(clashLevelText(g.level))} · ${g.rounds.length} ${tr('questions')}`));
    const mode = h('span', 'hist-mode'); mode.append(ui.modeBadge('clash'), text);
    b.append(fig, mode, h('span', 'hist-result', g.place === 1 ? tr('VICTORY') : `#${g.place} / ${g.players.length}`), h('span', 'hist-date', ui.dateTime(g.at)));
    b.onclick = () => openClashGame(g);
    return b;
  }));
}
function openClashGame(g: ClashGame) {
  const d = h('dialog', 'friend-dialog clash-game-dialog') as HTMLDialogElement;
  const name = new Map(g.players.map((p) => [p.id, p.name]));
  const close = h('button', 'pill', tr('Close'), { type: 'button' }); close.onclick = () => d.close();
  const head = h('div', 'ld-head'); head.append(h('h3', '', tr('Grammar Clash')), close);
  const final = h('ol', 'gcg-final');
  for (const p of g.players) { const li = h('li', p.id === myId ? 'me' : ''); li.append(h('b', '', p.name), h('span', 'hint', tr(`${p.right} right · best combo ${p.best}`)), h('span', 'gc-pts', String(p.score))); final.append(li); }
  const rounds = h('div', 'gcg-rounds');
  g.rounds.forEach((r, i) => {
    const card = h('div', 'gcg-round');
    const top = h('div', 'gcg-top'); top.append(h('b', '', `${i + 1}`), ...(r.double ? [h('span', 'gc-double', '×2')] : []), patternEl('span', 'gc-why-pat', r.pattern));
    card.append(top, jpLine(revealed(r), 'gc-q gc-q-sm'), h('p', 'gc-tr', lang() === 'ru' ? r.ru : r.en));
    const picks = h('ul', 'gcg-picks');
    for (const [id, p] of Object.entries(r.picks)) {
      const li = h('li', `${p.right ? 'ok' : 'no'}${id === myId ? ' me' : ''}`);
      li.append(h('b', '', name.get(id) ?? '?'), h('span', '', p.k === null ? tr('no answer') : plainJp(r.options[p.k] ?? '')), h('span', 'gc-pts', p.right ? `+${p.points}` : '0'));
      li.querySelector('span')!.setAttribute('lang', 'ja');
      picks.append(li);
    }
    const stand = h('p', 'hint gcg-stand', `${tr('After this round')}: ${r.standings.map((s, k) => `${k + 1}. ${name.get(s.id) ?? '?'} ${s.score}`).join(' · ')}`);
    card.append(picks, stand);
    rounds.append(card);
  });
  d.append(head, final, rounds);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
