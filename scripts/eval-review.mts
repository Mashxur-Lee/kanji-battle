// 0.9.9.9.9.9 (round 5, the owner: "blunders are broken in chess game analysis"): the Game review checked against Stockfish
// itself — games of the bots (or of Stockfish with `sf`) reviewed as the game does (Stockfish 19 lite, three lines, depth 16
// or 420 ms a position), then every position searched again on its own, deeper: a move the review called fine that gave away
// 20 or more of the winning chance is listed. The first game is printed move by move.
// Run: npx tsx scripts/eval-review.mts [seed] [games] [sf]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { botMove, legalMoves, makeMove, moveUci, toFen, START_FEN, parseFen } from '../src/shared/chess.ts';
import { reviewGame, winChance, type PosScores } from '../src/shared/chessreview.ts';
const MATE = 100000;
const sf = spawn('node', [fileURLToPath(new URL('../public/stockfish/stockfish-19-lite-single.js', import.meta.url))]);
let buf = '', onLine: ((l: string) => void) | null = null;
sf.stdout.on('data', (d) => { buf += d; let k; while ((k = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, k).trim(); buf = buf.slice(k + 1); onLine?.(l); } });
const send = (c: string) => sf.stdin.write(c + '\n');
const until = (p: (l: string) => boolean) => new Promise<void>((r) => { onLine = (l) => { if (p(l)) r(); }; });
send('uci'); await until((l) => l === 'uciok');
async function analyse(fen: string, multipv: number, depth: number, ms: number): Promise<PosScores> {
  send(`setoption name MultiPV value ${multipv}`); send('isready'); await until((l) => l === 'readyok');
  const lines = new Map<number, { cp: number; move: string }>();
  const done = new Promise<PosScores>((res) => {
    onLine = (line) => {
      if (line.startsWith('info ') && line.includes(' pv ')) {
        const mpv = Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1);
        const cp = / score cp (-?\d+)/.exec(line), mate = / score mate (-?\d+)/.exec(line);
        const move = / pv (\S+)/.exec(line)?.[1];
        if (!move || (!cp && !mate)) return;
        const n = mate ? Number(mate[1]) : 0;
        lines.set(mpv, { cp: cp ? Number(cp[1]) : n > 0 ? MATE - (2 * n - 1) : -(MATE - 2 * Math.abs(n)), move });
      } else if (line.startsWith('bestmove')) {
        const scores: Record<string, number> = {};
        for (const { cp, move } of lines.values()) if (!(move in scores)) scores[move] = cp;
        res({ scores });
      }
    };
  });
  send(`position fen ${fen}`); send(`go depth ${depth} movetime ${ms}`);
  return done;
}
let seed = Number(process.argv[2] || 7);
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const games = Number(process.argv[3] || 3);
let under = 0, total = 0;
for (let gi = 0; gi < games; gi++) {
  let p = parseFen(START_FEN); const uci: string[] = []; const positions = [p];
  for (let ply = 0; ply < 60 && legalMoves(p).length; ply++) { const m = process.argv[4] === 'sf' ? await (async () => { const s = await analyse(toFen(p), 1, 10, 200); const u = Object.keys(s.scores)[0]; return legalMoves(p).find((x) => moveUci(x) === u) ?? null; })() : botMove(p, ply % 2 ? 'wizard' : 'knight', rnd); if (!m) break; uci.push(moveUci(m)); p = makeMove(p, m); positions.push(p); }
  send('ucinewgame');
  const an: Array<PosScores | null> = [];
  for (const q of positions) an.push(legalMoves(q).length ? await analyse(toFen(q), 3, 16, 420) : null);
  const r = reviewGame(uci, an, null);
  // the truth: each position searched alone, deeper (one line)
  const deep: number[] = [];
  for (const q of positions) { if (!legalMoves(q).length) { deep.push(NaN); continue; } const s = await analyse(toFen(q), 1, 18, 1500); deep.push(Object.values(s.scores)[0] ?? 0); }
  console.log(`game ${gi}: ${uci.length} plies  accuracy white ${r.accuracy.w.toFixed(1)} black ${r.accuracy.b.toFixed(1)}  counts white ${JSON.stringify(r.counts.w)}`);
  for (const mv of r.moves) {
    const before = deep[mv.ply], after = deep[mv.ply + 1];
    if (Number.isNaN(after)) continue;
    const trueLoss = Math.max(0, winChance(before) - winChance(-after));
    total++;
    if (mv.mover === 'w' && gi === 0) console.log(`    ${mv.ply} ${mv.san.padEnd(7)} ${mv.cls.padEnd(10)} loss ${mv.loss.toFixed(1).padStart(5)} cp ${String(before).padStart(6)} -> ${String(-after).padStart(6)}`);
    if (trueLoss >= 20 && mv.loss < 10) { under++; console.log(`  ply ${mv.ply} ${mv.mover} ${mv.san}: review ${mv.cls} loss ${mv.loss.toFixed(1)}  true loss ${trueLoss.toFixed(1)} (before ${before}, after ${-after})`); }
  }
}
console.log(`moves under-called: ${under} of ${total}`);
send('quit');
