// 0.9.9.9.9.8 (round 12, the owner: "show openings like in chess com"): the opening book — lichess's chess-openings (CC0),
// made into public/chess-openings.json by scripts/chess-openings.mts: every position along a named line, by a short hash of
// the position, with the line's ECO code and name when that position is where a named line ends ("" when it only lies on
// the way to one). A move that lands in the book is Book; the name shown is the last named position the game passed through.
import { posKey, type Position } from './chess';

/** a 52-bit FNV-1a hash of the position (board, side to move, castling, en passant), in base 36 */
export function openingKey(p: Position): string {
  const s = posKey(p);
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < s.length; i++) { h ^= BigInt(s.charCodeAt(i)); h = (h * 0x100000001b3n) & 0xfffffffffffffn; }
  return h.toString(36);
}
export type OpeningBook = Record<string, string>;
export interface Opening { eco: string; name: string }
/** in the book: the position's entry ('' — on the way to a named line), or undefined */
export const bookEntry = (book: OpeningBook, p: Position): string | undefined => book[openingKey(p)];
export const parseOpening = (v: string): Opening | null => { if (!v) return null; const i = v.indexOf('|'); return { eco: v.slice(0, i), name: v.slice(i + 1) }; };
