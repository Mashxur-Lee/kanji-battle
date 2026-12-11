// 0.9.9.9.9.8 (round 8, the owner: "add engine to chess for reviews? like in chess com … a wizard that explains … if it was a
// bad move or good move, the evaluation bar, brilliant moves, blunders … the arrows, the best engine move"): a game, move by
// move, judged by how much of the mover's winning chance each move gave away.
//
// The engine is the game's own search (shared/chess.ts scoreMoves — alpha-beta, a few plies and the captures to the end), run
// in the chess worker for every position: each legal move with its score for the side to move, in centipawns. From that:
//   · the winning chance (0-100) of a score, on the curve lichess uses;
//   · each move's loss — the best move's chance minus the played one's — names it: Best, Excellent (≤ 2), Good (≤ 5),
//     Inaccuracy (≤ 10), Mistake (≤ 20), Blunder (more); Book for a sound move in the first three moves;
//   · Great: the best move when every other one loses a lot (the only move); Brilliant: a sound sacrifice — a piece left
//     where it can be taken, and it works; Miss: not punishing the opponent's mistake;
//   · accuracy per move (lichess's formula) and per player (the mean);
//   · what Master Fumi says about it (a sentence to translate, and what fills its blanks).
import { analyseMoves, colorOf, findMove, inCheck, isMateScore, kindOf, legalMoves, moveSan, moveUci, replay, type Color, type Kind, type Move, type Position } from './chess';
import { BOOK_PLIES, bookEntry, parseOpening, type Opening, type OpeningBook } from './chessopenings';

export type MoveClass = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';
/** one position's search: each legal move (uci) with its score for the side to move */
export interface PosScores { scores: Record<string, number> }
export interface MoveReview {
  ply: number; mover: Color; cls: MoveClass;
  /** winning chance given away (0-100) and this move's accuracy (0-100) */
  loss: number; accuracy: number;
  /** the engine's move here (uci, and as written), and the played one as written */
  best: string; bestSan: string; san: string;
  /** the evaluation after the move, for the bar: white's winning chance 0-100, and a label ("+1.4", "M3", "-0.5") */
  barAfter: number; labelAfter: string;
  /** what Master Fumi says: a sentence with {blanks}, and what goes in them */
  say: { text: string; vars: Record<string, string> };
  /** (round 12) the opening the game is in after this move (the last named position it passed through), if any */
  opening?: Opening | null;
}
export interface GameReview { moves: MoveReview[]; accuracy: Record<Color, number>; counts: Record<Color, Partial<Record<MoveClass, number>>>; barStart: number; labelStart: string; /** (round 12) the opening played — the last named position in the book */ opening: Opening | null }

export const CLASS_ORDER: MoveClass[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
export const CLASS_LABEL: Record<MoveClass, string> = { brilliant: 'Brilliant', great: 'Great move', best: 'Best', excellent: 'Excellent', good: 'Good', book: 'Book', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder' };
export const CLASS_MARK: Record<MoveClass, string> = { brilliant: '!!', great: '!', best: '★', excellent: '✓', good: '✓', book: '▤', inaccuracy: '?!', mistake: '?', miss: '✕', blunder: '??' };

const PIECE_WORTH: Record<Kind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const PIECE_WORD: Record<Kind, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const MATE = 100000;

/** a score's winning chance for whoever it is good for, 0-100 (lichess's curve; a mate is all or nothing) */
export function winChance(cp: number): number {
  if (isMateScore(cp)) return cp > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}
/** a move's accuracy from the chance it gave away (lichess) */
export const moveAccuracy = (loss: number) => Math.max(0, Math.min(100, 103.1668100711649 * Math.exp(-0.04354415386753951 * loss) - 3.166924740191411));
/** moves to mate from a mate score (for the side the score is good for) */
const mateIn = (cp: number) => Math.ceil((MATE - Math.abs(cp)) / 2);
/** the bar's label: "+1.4" / "-0.5" (white's view), or "M3" */
export function evalLabel(whiteCp: number): string {
  if (isMateScore(whiteCp)) return `${whiteCp > 0 ? '' : '-'}M${mateIn(whiteCp)}`;
  const p = whiteCp / 100;
  return Math.abs(p) >= 9.95 ? `${p > 0 ? '+' : '-'}${Math.round(Math.abs(p))}` : `${p > 0 ? '+' : ''}${p.toFixed(1)}`; // (round 9: 10 and over without the decimal — it fits the bar)
}

const best = (s: PosScores) => Object.entries(s.scores).sort((a, b) => b[1] - a[1]);

/**
 * a piece left where it can be taken for less than it's worth (or for nothing) — the mark of a sacrifice.
 * 0.9.9.9.9.8 (round 18, the owner: "is considering simple defense moves as offerings and brilliants (Knight is not offered, its
 * protected)"): whether it was protected was asked with the mover's legal moves onto its square — onto your own piece, never
 * legal — so every piece that could be taken was "offered", a protected knight a knight could take too. Now: one of the
 * opponent's pieces put there for a moment, can the mover take it back? And what taking it would win — the piece, less what
 * is taken back, against what the move itself took: an offer gives away two or more (a knight for a pawn, the exchange,
 * a piece for nothing), not a trade or a pawn
 */
export function sacrifice(after: Position, m: Move): boolean {
  const kind = kindOf(m.promo ? (m.promo as never) : m.piece);
  const worth = PIECE_WORTH[kind];
  if (worth < 3) return false;
  const takers = legalMoves(after).filter((x) => x.to === m.to && x.captured);
  if (!takers.length) return false;
  const cheapest = Math.min(...takers.map((x) => PIECE_WORTH[kindOf(x.piece)] || 99));
  const mover = after.turn === 'w' ? 'b' : 'w';
  const probe: Position = { ...after, board: after.board.slice(), turn: mover, ep: -1 };
  probe.board[m.to] = mover === 'w' ? 'n' : 'N'; // (a piece of theirs where ours stands)
  const defended = legalMoves(probe).some((x) => x.to === m.to);
  const given = worth - (defended ? cheapest : 0), took = m.captured ? PIECE_WORTH[kindOf(m.captured)] : 0;
  return given - took >= 2;
}

/**
 * the whole game: `an[i]` is the search of the position before move i (an[n] the last one's, if the game didn't end in mate
 * or stalemate there)
 */
/**
 * `book` (round 12): the opening book (lichess's openings, CC0 — chessopenings.ts): a move that lands in it is Book (round 18:
 * coming back into it too — it was once out, never again) and the review names the opening. Without it, as before: a sound move in the first
 * eight is Book.
 */
export function reviewGame(uci: string[], an: Array<PosScores | null>, book?: OpeningBook | null): GameReview {
  const g = replay(uci);
  const out: MoveReview[] = [];
  let opening: Opening | null = null;
  const whiteCpAt = (i: number): number => {
    const s = an[i];
    const p = g.positions[i];
    if (!s || !Object.keys(s.scores).length) {
      const end = legalMoves(p);
      if (!end.length) {
        // no moves: mate (the side to move lost) or stalemate
        const mover = p.turn === 'w' ? 'b' : 'w';
        const mate = inCheck(p);
        return mate ? (mover === 'w' ? MATE - 1 : -(MATE - 1)) : 0;
      }
      return 0;
    }
    const top = best(s)[0][1];
    return p.turn === 'w' ? top : -top;
  };
  // the game judged from its end back (what a deeper search would see): a played move is worth what the next position
  // turned out to be worth; a position, its best known move — the played one at that worth, the others at their search's.
  // (A shallow search at one move can miss what the next one sees — a queen taken into a mate: this carries it back.)
  const n = g.moves.length;
  const V: number[] = new Array(n + 1).fill(0);
  const played_: string[] = g.moves.map((m) => `${sq(m.from)}${sq(m.to)}${m.promo ?? ''}`);
  const up = (v: number) => (isMateScore(v) ? -(Math.sign(v) * (Math.abs(v) - 1)) : -v); // one ply back (a mate a move further off)
  {
    const last = g.positions[n];
    const sN = an[n];
    V[n] = !legalMoves(last).length ? (inCheck(last) ? -(MATE - 1) : 0) : sN && Object.keys(sN.scores).length ? best(sN)[0][1] : 0;
  }
  const pv: number[] = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    pv[i] = up(V[i + 1]);
    const others = an[i] ? Object.entries(an[i]!.scores).filter(([u]) => u !== played_[i]).map(([, v]) => v) : [];
    V[i] = Math.max(pv[i], ...others);
  }
  let prevLoss = 0, prevBest = 50;
  for (let i = 0; i < g.moves.length; i++) {
    const p = g.positions[i], m = g.moves[i], after = g.positions[i + 1];
    const mover = p.turn;
    const s = an[i];
    const played = `${sq(m.from)}${sq(m.to)}${m.promo ?? ''}`;
    const san = moveSan(p, m, false);
    // every move's worth, the played one's from the game's end back
    const ranked = (s ? Object.entries({ ...s.scores, [played]: pv[i] }) : [[played, pv[i]] as [string, number]]).sort((a, b) => b[1] - a[1]);
    const [bestUci, bestScore] = ranked[0];
    const playedScore = pv[i];
    const wBest = winChance(bestScore), wPlayed = winChance(playedScore);
    const lost = Math.max(0, wBest - wPlayed);
    const second = ranked[1]?.[1];
    const bestMove = findMove(p, bestUci);
    const bestSan = bestMove ? moveSan(p, bestMove, false) : san;
    let cls: MoveClass;
    // 0.9.9.9.9.9 (round 5, the owner: "even tho you clearly blunder a move, it doesnt show the blunder, and the accuracy is
    // pretty high"): a blunder from 15 of the winning chance given away, as on lichess (0.3 on its -1…1 scale; it was 20 here)
    if (played === bestUci || lost < 0.5) cls = 'best';
    else if (lost <= 2) cls = 'excellent';
    else if (lost <= 5) cls = 'good';
    else if (lost <= 10) cls = 'inaccuracy';
    else if (lost < 15) cls = 'mistake';
    else cls = 'blunder';
    // (round 5) and by what it gives away while the game is still on — the chance's curve is flat far from equal: a rook hung
    // at -9.7 (to -21.7) "cost" 3 and was Good. A piece's worth (3 pawns) or walking into mate is a blunder, 1.5 a mistake —
    // unless the game was already lost before it, or is still clearly won after it
    const inPlay = !isMateScore(bestScore) && bestScore > -1000 && !(playedScore >= 500);
    const cpLost = inPlay && !isMateScore(playedScore) ? bestScore - playedScore : 0;
    const intoMate = inPlay && isMateScore(playedScore) && playedScore < 0;
    if (cls !== 'best' && (intoMate || cpLost >= 300)) cls = 'blunder';
    else if (cls !== 'best' && cpLost >= 150 && (cls === 'excellent' || cls === 'good' || cls === 'inaccuracy')) cls = 'mistake';
    // (Miss: the opponent had just slipped and this lets it go — round 5: only if it leaves you no worse off than before their
    // slip; worse than that it's your own mistake or blunder, and it was hidden as a Miss)
    if ((cls === 'mistake' || cls === 'blunder' || cls === 'inaccuracy') && prevLoss >= 10 && lost >= 8 && wBest >= 60 && wPlayed >= 100 - prevBest - 3) cls = 'miss';
    // what the move counts for in the accuracy: a blunder or a mistake by what it gave away counts as one
    const loss = Math.max(lost, cls === 'blunder' ? 15 : cls === 'mistake' ? 10 : 0);
    if (cls === 'best' || cls === 'excellent') {
      // (round 9: a sacrifice that forces mate is brilliant even from a won position — Morphy's Qb8+)
      if (loss <= 2 && sacrifice(after, m) && wPlayed >= 50 && (wBest < 97 || (isMateScore(playedScore) && playedScore > 0))) cls = 'brilliant';
      else if (cls === 'best' && second !== undefined && ranked.length > 1 && wBest - winChance(second) >= 15 && wBest >= 30 && wBest < 97) cls = 'great';
    }
    if (book) {
      // (round 18: a move that comes back into the book — a transposition — is Book again, and names the opening; it was "once
      // out, never again", so 1.Nc3 Nc6 2.Nf3 Nf6 3.e4 e5 4.d4 stayed the Van Geet Opening)
      const e = i < BOOK_PLIES ? bookEntry(book, g.positions[i + 1]) : undefined;
      if (e) opening = parseOpening(e) ?? opening;
      if (e !== undefined) cls = 'book';
    } else if (i < 8 && loss <= 10 && cls !== 'brilliant' && cls !== 'great') cls = 'book'; // (the opening: our search knows little theory — a sound move there is Book)
    // the bar after the move: the two looks at it averaged — this position's search of the move, and the next position's own
    // (a shallow search swings a little between odd and even depths; a mate is taken as it is)
    const nextV = V[i + 1], nextTurn = after.turn;
    const wcAfter = nextTurn === 'w' ? nextV : -nextV;
    const ended = !legalMoves(after).length, mated = ended && inCheck(after);
    // what Master Fumi says
    const nextBest = an[i + 1] ? best(an[i + 1]!)[0] : undefined;
    const reply = nextBest ? findMove(after, nextBest[0]) : null;
    const replySan = reply ? moveSan(after, reply, false) : '';
    let say: MoveReview['say'];
    if (mated) say = { text: 'Checkmate!', vars: {} };
    else if (isMateScore(bestScore) && bestScore > 0 && !(isMateScore(playedScore) && playedScore > 0)) say = { text: 'There was mate in {n}: {best}.', vars: { n: String(mateIn(bestScore)), best: bestSan } };
    else if (nextBest && isMateScore(nextBest[1]) && nextBest[1] > 0 && (cls === 'blunder' || cls === 'mistake' || cls === 'miss')) say = { text: 'This walks into mate in {n} - {reply}.', vars: { n: String(mateIn(nextBest[1])), reply: replySan } };
    else if (cls === 'brilliant') say = { text: 'A brilliant sacrifice: the {piece} is offered, and it works.', vars: { piece: PIECE_WORD[kindOf(m.promo ? (m.promo as never) : m.piece)] } };
    else if (cls === 'great') say = { text: 'The only good move here - well found!', vars: {} };
    else if (cls === 'best') say = { text: isMateScore(playedScore) && playedScore > 0 ? 'The best move - mate is coming.' : 'The best move.', vars: {} };
    else if (cls === 'book') say = opening ? { text: 'A book move: {name}.', vars: { name: opening.name } } : { text: 'A sound opening move.', vars: {} };
    else if (cls === 'excellent') say = { text: 'Excellent - nearly as good as {best}.', vars: { best: bestSan } };
    else if (cls === 'good') say = { text: 'A good move; {best} was a little better.', vars: { best: bestSan } };
    else if (cls === 'miss') say = bestMove?.captured ? { text: 'You missed {best} - it wins the {piece}.', vars: { best: bestSan, piece: PIECE_WORD[kindOf(bestMove.captured)] } } : { text: 'You missed {best} - your opponent had just slipped.', vars: { best: bestSan } };
    else if ((cls === 'mistake' || cls === 'blunder') && reply?.captured && colorOf(reply.captured) === mover) say = { text: 'Now {reply} wins your {piece}. {best} was better.', vars: { reply: replySan, piece: PIECE_WORD[kindOf(reply.captured)], best: bestSan } };
    else if (cls === 'inaccuracy') say = { text: 'Not the best: {best} was better.', vars: { best: bestSan } };
    else say = { text: '{best} was much stronger.', vars: { best: bestSan } };
    out.push({ ply: i, mover, cls, loss, accuracy: moveAccuracy(loss), /* (round 9: a Book move counts what it really gave away — it counted as perfect) */ best: bestUci, bestSan, san, barAfter: mated ? (mover === 'w' ? 100 : 0) : ended ? 50 : winChance(wcAfter), labelAfter: mated ? (mover === 'w' ? '1-0' : '0-1') : ended ? '½-½' : evalLabel(wcAfter), say, opening });
    prevLoss = loss; prevBest = wBest;
  }
  const start = whiteCpAt(0);
  // (round 5) lichess's weights: each move by how much the game swung around it (the spread of white's chance over a few
  // moves, 0.5 to 12) — the moves where the game was decided count most, a quiet stretch of book-like moves less
  const wp = [winChance(start), ...out.map((x) => x.barAfter)];
  const size = Math.min(8, Math.max(2, Math.floor(wp.length / 10)));
  const windows: number[][] = [];
  for (let k = 0; k < Math.min(size, wp.length) - 2; k++) windows.push(wp.slice(0, size));
  for (let k = 0; k + size <= wp.length; k++) windows.push(wp.slice(k, k + size));
  const spread = (xs: number[]) => { const m = xs.reduce((a, x) => a + x, 0) / xs.length; return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length); };
  const weight = (i: number) => Math.min(12, Math.max(0.5, windows[i] ? spread(windows[i]) : 0.5));
  const accuracy = { w: 0, b: 0 } as Record<Color, number>;
  const counts = { w: {}, b: {} } as GameReview['counts'];
  for (const c of ['w', 'b'] as Color[]) {
    const mine = out.filter((x) => x.mover === c);
    // (round 9) as lichess: the mean and the harmonic mean, halved — one blunder costs a game's accuracy what it should
    // (the plain mean left an 84% on a game chess.com gave 33)
    const wsum = mine.reduce((a, x) => a + weight(x.ply), 0);
    const mean = mine.length ? mine.reduce((a, x) => a + x.accuracy * weight(x.ply), 0) / wsum : 0; // (round 5: weighted by the swing)
    const harmonic = mine.length ? mine.length / mine.reduce((a, x) => a + 1 / Math.max(1, x.accuracy), 0) : 0;
    accuracy[c] = (mean + harmonic) / 2;
    for (const x of mine) counts[c][x.cls] = (counts[c][x.cls] ?? 0) + 1;
  }
  return { moves: out, accuracy, counts, barStart: winChance(start), labelStart: evalLabel(start), opening };
}

const sq = (i: number) => `${'abcdefgh'[i % 8]}${8 - Math.floor(i / 8)}`;

/** one position, searched: every legal move with its score for the side to move (the review runs it in the chess worker) */
export function analysePosition(p: Position, maxDepth = 5, ms = 600): PosScores {
  const scores: Record<string, number> = {};
  for (const x of analyseMoves(p, ms, 3_000_000, maxDepth)) scores[moveUci(x.move)] = x.score;
  return { scores };
}
