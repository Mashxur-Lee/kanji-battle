// 0.9.9.9.9.8 (round 12, the owner: "show openings like in chess com"; "cant you use the one chess com or lichess uses?"): the
// named openings, from lichess's chess-openings (https://github.com/lichess-org/chess-openings, CC0 — public domain): each
// line played out with the game's own rules, and every position it reaches kept with the name of the line (the longest
// line through a position names it). The Game review calls a move that lands on one of them Book, and shows its name.
//   npx tsx scripts/chess-openings.mts <folder with a.tsv … e.tsv>
// Writes public/chess-openings.json: { "<openingKey>": "<ECO>|<name>" } — '' for a position on the way to a named line.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { START_FEN, legalMoves, makeMove, moveSan, parseFen, type Position } from '../src/shared/chess';
import { openingKey } from '../src/shared/chessopenings';

const dir = process.argv[2];
if (!dir) { console.error('usage: npx tsx scripts/chess-openings.mts <folder with a.tsv … e.tsv>'); process.exit(1); }
const out: Record<string, { eco: string; name: string; plies: number }> = {};
let lines = 0, bad = 0;
const strip = (s: string) => s.replace(/[+#!?]/g, '');
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = readFileSync(path.join(dir, `${f}.tsv`), 'utf8').split(/\r?\n/).slice(1).filter(Boolean);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const sans = pgn.replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean);
    let p: Position = parseFen(START_FEN), ok = true;
    for (const [i, san] of sans.entries()) {
      const m = legalMoves(p).find((x) => strip(moveSan(p, x)) === strip(san));
      if (!m) { ok = false; break; }
      p = makeMove(p, m);
      // (each position along the line: the last line through it, the longest, names it — "Sicilian Defense" then its variations)
      const k = openingKey(p), at = out[k];
      if (i === sans.length - 1) { if (!at || !at.name || at.plies <= sans.length) out[k] = { eco, name, plies: sans.length }; }
      else if (!at) out[k] = { eco: '', name: '', plies: 0 }; // (on the way: in the book, not named here)
    }
    if (ok) lines++; else bad++;
  }
}
const json = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.name ? `${v.eco}|${v.name}` : '']));
writeFileSync('public/chess-openings.json', JSON.stringify(json));
console.log(`${lines} lines (${bad} not played), ${Object.keys(json).length} positions`);
