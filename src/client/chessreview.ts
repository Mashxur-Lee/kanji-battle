// 0.9.9.9.9.8 (round 8, the owner: "analysis for chess like in chess com, where it shows your brilliant, great, best, good, miss,
// blunder moves, the arrows, the evaluation bar, the best engine move"): the Game review in the chess replay window. Every
// position is searched in the chess worker (a few of them at once), and as the answers come in the review fills:
//   · the evaluation bar beside the board (white's chance, the number on it), as it was after the move on the board;
//   · a mark on every move in the list (!!, !, ★, ✓, ?!, ?, ✕, ??) in its colour;
//   · the best move as a green arrow when the move played wasn't it; the move played in its class's colour;
//   · Master Fumi (the Grammar teacher) saying what it was and why;
//   · each side's accuracy and how many of each kind of move.
import { CLASS_LABEL, CLASS_MARK, CLASS_ORDER, reviewGame, type GameReview, type MoveClass, type PosScores } from '../shared/chessreview';
import type { OpeningBook } from '../shared/chessopenings';
import { legalMoves, replay, toFen, type Color } from '../shared/chess';
import { fumiBust } from './fumibust';
import { Stockfish } from './stockfish';
import { lang, tr } from './i18n';

const el = (tag: string, cls = '', text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
/** how hard the search looks at each position (ms; a few workers share the game) */
const MS_PER_POSITION = 450, DEPTH = 3;
/** (round 9) Stockfish: to depth 16, at most this long a position (a phone a little less) */
const SF_DEPTH = 16, SF_MS = 420, SF_MS_PHONE = 320;
const PIECE_RU_ACC: Record<string, string> = { pawn: 'пешку', knight: 'коня', bishop: 'слона', rook: 'ладью', queen: 'ферзя', king: 'короля' };
const PIECE_RU_NOM: Record<string, string> = { pawn: 'пешка', knight: 'конь', bishop: 'слон', rook: 'ладья', queen: 'ферзь', king: 'король' };

/** what Master Fumi says, in the player's language (a piece in Russian takes the case its sentence needs) */
export function sayText(say: { text: string; vars: Record<string, string> }): string {
  let t = tr(say.text);
  for (const [k, v] of Object.entries(say.vars)) {
    const val = k === 'piece' && lang() === 'ru' ? (/offered/.test(say.text) ? PIECE_RU_NOM[v] : PIECE_RU_ACC[v]) ?? v : k === 'piece' ? v : v;
    t = t.split(`{${k}}`).join(val);
  }
  return t;
}

export interface ReviewHooks {
  /** the replay's board (where the arrows go), whether it's flipped, and the move the board shows (0 = the start) */
  board: () => HTMLElement; flipped: boolean; at: () => number;
  /** redraw the replay (its board and list) — the review adds to them after */
  redraw: () => void;
  /** (round 13) show the position after move `at` (the counts by the accuracy jump to their moves) */
  go: (at: number) => void;
  /** (round 18) every move judged, the results about to show: true if the replay moved its board (and so drew it all again) */
  ready?: () => boolean;
}
/** (0.9.9.9.9.8 round 13) the analysing animation plays at least this long, so it is seen even when a short game is quick */
const MIN_ANALYSE_MS = 1400;
let running: { stop: () => void } | null = null;
// 0.9.9.9.9.8 (round 12, the owner: "show openings like in chess com"): the opening book (lichess's openings, CC0 —
// public/chess-openings.json, made by scripts/chess-openings.mts), fetched once, the first time a game is reviewed
// (round 18: ?v=2 — the book made again, positions written as lichess does; the game itself shows the opening too)
let bookLoad: Promise<OpeningBook | null> | null = null;
export const loadBook = () => (bookLoad ??= fetch('/chess-openings.json?v=2').then((r) => (r.ok ? (r.json() as Promise<OpeningBook>) : null)).catch(() => null));

/** start a review of a game in the open replay window; returns what draws its parts onto the board and the list */
export function startReview(uci: string[], me: Color, hooks: ReviewHooks) {
  running?.stop();
  const g = replay(uci);
  const n = g.positions.length;
  const an: Array<PosScores | null> = new Array(n).fill(null);
  let done = 0, review: GameReview | null = null, stopped = false, engine: 'stockfish' | 'own' | '' = '';
  let next = 0;
  const todo = g.positions.map((p, i) => (legalMoves(p).length ? i : -1)).filter((i) => i >= 0);
  done = n - todo.length;
  let book: OpeningBook | null = null;
  void loadBook().then((b) => { book = b; if (!stopped && review) { review = reviewGame(uci, an, book); paint(); } });
  const got = (i: number, sc: PosScores) => {
    if (stopped) return;
    an[i] = sc; done++;
    review = reviewGame(uci, an, book); // (every move whose position, and the next one, is searched)
    paint();
  };
  // 0.9.9.9.9.8 (round 9): Stockfish (two of them on a computer, one on a phone); if it can't start, the game's own search
  // in the chess worker as before
  const engines: Stockfish[] = [];
  const workers: Worker[] = [];
  const phone = matchMedia('(pointer: coarse)').matches;
  const count = Math.max(1, Math.min(phone ? 1 : 2, (navigator.hardwareConcurrency || 2) - 1));
  const ownSearch = () => {
    for (let k = 0; k < Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)); k++) {
      let w: Worker;
      try { w = new Worker('chessworker.js'); } catch { break; }
      const feed = () => { if (stopped || next >= todo.length) return; const i = todo[next++]; w.postMessage({ id: i, fen: toFen(g.positions[i]), bot: 'wizard', analyse: { depth: DEPTH, ms: MS_PER_POSITION } }); };
      w.onmessage = (e: MessageEvent<{ id: number; scores?: Record<string, number> }>) => { if (e.data.scores) { got(e.data.id, { scores: e.data.scores }); feed(); } };
      workers.push(w); feed();
    }
  };
  const run = async (sf: Stockfish) => {
    while (!stopped && next < todo.length) {
      const i = todo[next++];
      got(i, await sf.analyse(toFen(g.positions[i]), SF_DEPTH, phone ? SF_MS_PHONE : SF_MS));
    }
  };
  (async () => {
    try {
      for (let k = 0; k < count; k++) engines.push(new Stockfish());
      await Promise.all(engines.map((e) => e.start()));
      engine = 'stockfish';
      await Promise.all(engines.map(run));
    } catch {
      for (const e of engines) e.stop();
      engines.length = 0;
      if (!stopped) { engine = 'own'; ownSearch(); }
    }
  })();
  const stop = () => { stopped = true; for (const e of engines) e.stop(); for (const w of workers) w.terminate(); };
  running = { stop };

  // ── the parts ──
  const dlg = document.getElementById('chessReplay')!;
  const body = dlg.querySelector('.crp-body')!;
  let panel = dlg.querySelector<HTMLElement>('.crv-panel');
  if (!panel) { panel = el('div', 'crv-panel'); body.append(panel); }
  const wrap = dlg.querySelector<HTMLElement>('.crp-wrap')!;
  let bar = dlg.querySelector<HTMLElement>('.crv-bar');
  if (!bar) {
    bar = el('div', 'crv-bar'); bar.append(el('i', 'crv-fill'), el('b', 'crv-label'));
    const row = el('div', 'crv-row'); wrap.before(row); row.append(bar, wrap);
  }
  bar.classList.toggle('flipped', hooks.flipped);

  // 0.9.9.9.9.8 (round 13, the owner: "let the analyzing animation play before showing the stats, because while analyzing the
  // stats change a lot"): while the engine works, only the analysing animation — Master Fumi, a bar filling, how far it
  // is; the accuracy, the counts, the marks, the evaluation bar and the arrows wait, then come in together
  const startedAt = performance.now();
  let analysing: HTMLElement | null = null, revealed = false, minTimer = 0;
  /** the summary once it's final (kept between redraws, so its numbers can count up) and the review it was made for */
  let sumNode: HTMLElement | null = null, sumFor: GameReview | null = null;
  /** (round 13, the owner: "if you press on a great move it should show you great move, if there are more than 1 if you
   * press again it should show the next one"): which count was pressed last and which of its moves is on the board */
  let cycle: { key: string; idx: number } | null = null;
  let badgeKey = '';
  function analysingCard(pct: number): HTMLElement {
    if (!analysing) {
      analysing = el('div', 'crv-analysing');
      const face = el('div', 'crv-fumi'); face.innerHTML = fumiBust();
      const box = el('div', 'crv-an-box');
      const track = el('div', 'crv-an-track'); track.append(el('i', 'crv-an-fill'));
      const foot = el('div', 'crv-an-foot'); foot.append(el('span', 'crv-an-note', tr('Checking every move - the results come when all are done.')), el('b', 'crv-an-pct'));
      box.append(el('b', 'crv-an-title', tr('Analysing your game…')), track, foot);
      analysing.append(face, box);
    }
    analysing.querySelector<HTMLElement>('.crv-an-fill')!.style.width = `${Math.max(3, pct)}%`;
    analysing.querySelector('.crv-an-pct')!.textContent = `${pct}%`;
    return analysing;
  }
  function summary(r: GameReview): HTMLElement {
    if (sumNode && sumFor === r) return sumNode;
    const fresh = !sumNode; // (the first time: the numbers count up; a later one — the opening book came — just shows)
    sumFor = r;
    sumNode = el('div', 'crv-sum');
    for (const c of [me, me === 'w' ? 'b' : 'w'] as Color[]) {
      const row = el('div', `crv-side${c === me ? ' me' : ''}`);
      const acc = el('b', 'crv-acc', `${r.accuracy[c].toFixed(1)}%`);
      if (fresh) countUp(acc, r.accuracy[c]);
      row.append(el('span', 'crv-who', tr(c === me ? 'You' : 'Opponent')), acc);
      const counts = el('span', 'crv-counts');
      for (const k of CLASS_ORDER) {
        const v = r.counts[c][k];
        if (!v) continue;
        const ch = el('button', `crv-cnt c-${k}`, `${CLASS_MARK[k]} ${v}`) as HTMLButtonElement;
        ch.type = 'button'; ch.dataset.key = `${c}:${k}`;
        ch.title = `${tr(CLASS_LABEL[k])} - ${tr(v > 1 ? 'press to see the first, again for the next' : 'press to see it')}`;
        ch.onclick = () => jump(c, k);
        counts.append(ch);
      }
      row.append(counts);
      sumNode.append(row);
    }
    return sumNode;
  }
  /** the board to the next move of this side and kind (the first one, unless this count was the last one pressed) */
  function jump(c: Color, k: MoveClass) {
    if (!review) return;
    const list = review.moves.map((mv, j) => (mv.mover === c && mv.cls === k ? j : -1)).filter((j) => j >= 0);
    if (!list.length) return;
    const key = `${c}:${k}`;
    const idx = cycle && cycle.key === key && hooks.at() === list[cycle.idx] + 1 ? (cycle.idx + 1) % list.length : 0;
    cycle = { key, idx };
    hooks.go(list[idx] + 1);
  }

  function paint() {
    const at = hooks.at();
    const total = n;
    const pct = Math.round((done / total) * 100);
    // (round 13) the results only once every move is judged — and the animation seen for a moment at least
    const left = MIN_ANALYSE_MS - (performance.now() - startedAt);
    const ready = done >= total && !!review && left <= 0;
    if (done >= total && left > 0 && !minTimer) minTimer = window.setTimeout(() => { minTimer = 0; if (!stopped) paint(); }, left + 20);
    const head = el('h4', 'crv-h', tr('Game review'));
    if (engine) head.append(el('small', 'crv-engine', engine === 'stockfish' ? 'Stockfish 19' : tr('the game\'s own engine')));
    const board = hooks.board();
    if (!ready) {
      panel!.replaceChildren(head, analysingCard(pct));
      dlg.classList.add('crv-busy');
      bar!.classList.add('waiting');
      (bar!.firstElementChild as HTMLElement).style.height = '50%';
      (bar!.lastElementChild as HTMLElement).textContent = '';
      board.dataset.cls = '';
      board.querySelector('svg.crv-arrows')?.replaceChildren();
      board.querySelector('.crv-badge')?.remove(); badgeKey = '';
      dlg.querySelectorAll('#chessReplayMoves .crv-mark').forEach((x) => x.remove());
      return;
    }
    dlg.classList.remove('crv-busy');
    if (!revealed) {
      revealed = true; dlg.classList.add('crv-reveal'); setTimeout(() => dlg.classList.remove('crv-reveal'), 1600);
      // (round 18, the owner: "when analyze finished, it should show from the beginning of the game and not the end")
      if (hooks.ready?.()) return;
    }
    const r = review!;
    // the coach and the summary
    const m = at > 0 ? r.moves[at - 1] : null;
    const coach = el('div', 'crv-coach');
    const face = el('div', 'crv-fumi'); face.innerHTML = fumiBust();
    const bubble = el('div', 'crv-say');
    if (m) bubble.append(el('b', `crv-cls c-${m.cls}`, `${m.san} ${tr(CLASS_LABEL[m.cls])}`), el('span', '', sayText(m.say)));
    else bubble.append(el('span', '', tr(at === 0 ? 'Step through the game - I will tell you what each move did.' : 'Here is how it went.')));
    coach.append(face, bubble);
    const sum = summary(r);
    // (round 13) the count of the move on the board lit, so you see which one you're stepping through
    for (const ch of sum.querySelectorAll<HTMLElement>('.crv-cnt')) { const on = !!m && ch.dataset.key === `${m.mover}:${m.cls}`; ch.classList.toggle('on', on); ch.setAttribute('aria-pressed', String(on)); }
    // (round 12) the opening, as chess.com names it: where the game is at this move (or, at the start, the one it played)
    const op = (at > 0 ? r.moves[at - 1]?.opening : null) ?? r.opening ?? null;
    const opening = op ? el('p', 'crv-opening') : null;
    if (opening && op) { opening.append(el('small', '', tr('Opening')), el('b', '', op.name), el('span', 'crv-eco', op.eco)); opening.lang = 'en'; }
    panel!.replaceChildren(head, ...(opening ? [opening] : []), sum, coach);
    // the bar: as it was after the move on the board
    const w = at === 0 ? r.barStart : r.moves[at - 1].barAfter;
    const label = at === 0 ? r.labelStart : r.moves[at - 1].labelAfter;
    bar!.classList.remove('waiting');
    (bar!.firstElementChild as HTMLElement).style.height = `${w}%`;
    (bar!.lastElementChild as HTMLElement).textContent = label;
    bar!.classList.toggle('white-ahead', w >= 50);
    // the marks in the move list
    const cells = dlg.querySelectorAll<HTMLElement>('#chessReplayMoves .cm-mv');
    cells.forEach((cell, j) => {
      cell.querySelector('.crv-mark')?.remove();
      for (const k of CLASS_ORDER) cell.classList.remove(`c-${k}`);
      const mv = r.moves[j];
      if (mv) { cell.classList.add(`c-${mv.cls}`); const mk = el('i', `crv-mark c-${mv.cls}`, CLASS_MARK[mv.cls]); mk.title = tr(CLASS_LABEL[mv.cls]); cell.prepend(mk); }
    });
    // the board: the move played in its colour; the best one as a green arrow when it wasn't played
    board.dataset.cls = m?.cls ?? '';
    let svg = board.querySelector<SVGSVGElement>('svg.crv-arrows');
    if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.classList.add('crv-arrows'); svg.setAttribute('viewBox', '0 0 8 8'); svg.setAttribute('aria-hidden', 'true'); }
    if (svg.parentElement !== board) board.append(svg);
    svg.innerHTML = m && !['best', 'book', 'brilliant', 'great'].includes(m.cls) ? arrow(m.best, hooks.flipped) : '';
    // (round 13, the owner: "show the move icon, for example if its a blunder, the blunder icon on the edge of a piece like on
    // chess com in game review"): the move's mark on the corner of the square the piece went to (the board is redrawn on
    // every step: put back each time, its pop only when the move changes)
    const key = m ? `${at}:${m.cls}` : '';
    let badge = board.querySelector<HTMLElement>('.crv-badge');
    if (!m) { badge?.remove(); badgeKey = ''; return; }
    const pop = key !== badgeKey;
    badgeKey = key;
    if (!badge || pop) { badge?.remove(); badge = el('i', `crv-badge c-${m.cls}${pop ? ' pop' : ''}`, CLASS_MARK[m.cls]); badge.setAttribute('aria-hidden', 'true'); }
    const [x, y] = square(uci[at - 1].slice(2, 4), hooks.flipped);
    badge.style.setProperty('--bx', String(x)); badge.style.setProperty('--by', String(y));
    if (badge.parentElement !== board) board.append(badge);
  }
  return { paint, stop: () => { clearTimeout(minTimer); stop(); } };
}
export function stopReview() { running?.stop(); running = null; }

/** (round 13) a square's column and row on the board as drawn (0-7 from the top left) */
function square(s: string, flipped: boolean): readonly [number, number] {
  const f = s.charCodeAt(0) - 97, r = 8 - Number(s[1]); const i = r * 8 + f; const n = flipped ? 63 - i : i;
  return [n % 8, Math.floor(n / 8)] as const;
}
/** (round 13) an accuracy counting up from 0 as the review comes in */
function countUp(el: HTMLElement, to: number) {
  const t0 = performance.now(), ms = 900;
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms), e = 1 - (1 - k) ** 3;
    el.textContent = `${(to * e).toFixed(1)}%`;
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
    else el.textContent = `${to.toFixed(1)}%`;
  };
  el.textContent = '0.0%';
  requestAnimationFrame(step);
}
/** an arrow from one square to another (uci "e2e4"), on an 8 × 8 board */
function arrow(uci: string, flipped: boolean): string {
  const at = (s: string) => { const [x, y] = square(s, flipped); return [x + 0.5, y + 0.5] as const; };
  const [x1, y1] = at(uci.slice(0, 2)), [x2, y2] = at(uci.slice(2, 4));
  const dx = x2 - x1, dy = y2 - y1;
  const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
  const pts: Array<[number, number]> = knight ? (Math.abs(dy) === 2 ? [[x1, y1], [x1, y2], [x2, y2]] : [[x1, y1], [x2, y1], [x2, y2]]) : [[x1, y1], [x2, y2]];
  const [px, py] = pts[pts.length - 2], len = Math.hypot(x2 - px, y2 - py), ux = (x2 - px) / len, uy = (y2 - py) / len;
  const head = 0.42, w = 0.36, tipX = x2 - ux * 0.08, tipY = y2 - uy * 0.08, bx = tipX - ux * head, by = tipY - uy * head;
  const line = [...pts.slice(0, -1), [bx, by]].map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)}`).join(' ');
  const tri = `${tipX.toFixed(3)},${tipY.toFixed(3)} ${(bx - uy * w).toFixed(3)},${(by + ux * w).toFixed(3)} ${(bx + uy * w).toFixed(3)},${(by - ux * w).toFixed(3)}`;
  return `<path d="${line}" class="crv-line"/><polygon points="${tri}" class="crv-head"/>`;
}
export type { MoveClass };
