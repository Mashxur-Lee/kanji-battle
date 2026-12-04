// 0.9.9.9.9.8 (round 12, the owner: "show openings like in chess com"): the opening book — lichess's chess-openings (CC0),
// made into public/chess-openings.json by scripts/chess-openings.mts: every position along a named line, by a short hash of
// the position, with the line's ECO code and name when that position is where a named line ends ("" when it only lies on
// the way to one). A move that lands in the book is Book; the name shown is the last named position the game passed through.
import { legalMoves, posKey, type Position } from './chess';

/**
 * a 52-bit FNV-1a hash of the position (board, side to move, castling, en passant), in base 36.
 * (round 18, the owner: "it was not van geet it was a four knights d4 opening"): the en-passant square only when a pawn can
 * really take there, as lichess writes positions — after a two-square pawn move it was always there, so 1.Nc3 Nc6 2.Nf3 Nf6
 * 3.e4 e5 wasn't the Four Knights (1.e4 e5 2.Nf3 Nc6 3.Nc3 Nf6 ends on a knight's move: no en-passant square)
 */
export function openingKey(p: Position): string {
  const q = p.ep >= 0 && !legalMoves(p).some((m) => m.ep) ? { ...p, ep: -1 } : p;
  const s = posKey(q);
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < s.length; i++) { h ^= BigInt(s.charCodeAt(i)); h = (h * 0x100000001b3n) & 0xfffffffffffffn; }
  return h.toString(36);
}
export type OpeningBook = Record<string, string>;
export interface Opening { eco: string; name: string }
/** in the book: the position's entry ('' — on the way to a named line), or undefined */
export const bookEntry = (book: OpeningBook, p: Position): string | undefined => book[openingKey(p)];
export const parseOpening = (v: string): Opening | null => { if (!v) return null; const i = v.indexOf('|'); return { eco: v.slice(0, i), name: v.slice(i + 1) }; };
/** the book's lines are at most this many moves (plies) long: past it, no position is looked up */
export const BOOK_PLIES = 40;
/**
 * (round 18) the opening a game is in: the last named position it passed through (positions[0] the start, then one after each
 * move). A game that leaves the book and comes back (a transposition: 1.Nc3 Nc6 2.Nf3 Nf6 3.e4 e5 4.d4 is the Four Knights'
 * Scotch Variation) is named by where it came back — it stayed with the first name it had (Van Geet, for 1.Nc3)
 */
export function openingOf(book: OpeningBook, positions: Position[]): Opening | null {
  let op: Opening | null = null;
  for (let i = 1; i < Math.min(positions.length, BOOK_PLIES + 1); i++) { const e = bookEntry(book, positions[i]); if (e) op = parseOpening(e) ?? op; }
  return op;
}
