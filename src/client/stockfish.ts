// 0.9.9.9.9.8 (round 9, the owner: "you can use stockfish.js as engine, maybe wasm (web assembly) version? as it is the fastest"):
// the Game review's engine — Stockfish 19 (stockfish.js 19.0.1, the lite single-threaded WebAssembly build, GPL v3; round 18, the
// owner: "maybe its because its stockfish 18? and the latest is 19" — it was 18.0.5; the new one is a quarter the size to download), run as a
// program of its own in a Web Worker (public/stockfish/, its files unmodified, its licence and source links beside them), and
// spoken to only in UCI: "position fen …", "go depth … movetime …", and its "info … multipv … score … pv …" / "bestmove"
// lines read back. The single-threaded build needs no cross-origin isolation headers (the multi-threaded one would).
import type { PosScores } from '../shared/chessreview';

export const STOCKFISH_URL = '/stockfish/stockfish-19-lite-single.js';
const MATE = 100000;

/** one Stockfish, one position at a time */
export class Stockfish {
  private w: Worker;
  private ready: Promise<void>;
  private lines = new Map<number, { cp: number; move: string }>();
  private onDone: ((s: PosScores) => void) | null = null;
  private dead = false;

  constructor() {
    this.w = new Worker(STOCKFISH_URL);
    let up!: () => void, fail!: (e: unknown) => void;
    this.ready = new Promise<void>((res, rej) => { up = res; fail = rej; });
    const t = window.setTimeout(() => fail(new Error('Stockfish did not start')), 15000);
    this.w.onerror = (e) => { this.dead = true; window.clearTimeout(t); fail(e); };
    this.w.onmessage = (e: MessageEvent<string>) => {
      const line = typeof e.data === 'string' ? e.data : '';
      if (line === 'uciok') { this.send('setoption name MultiPV value 3'); this.send('setoption name Hash value 16'); this.send('ucinewgame'); this.send('isready'); return; } // (one game: the hash carries from move to move)
      if (line === 'readyok') { window.clearTimeout(t); up(); return; }
      if (line.startsWith('info ') && line.includes(' pv ')) {
        const mpv = Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1);
        const cp = / score cp (-?\d+)/.exec(line), mate = / score mate (-?\d+)/.exec(line);
        const move = / pv (\S+)/.exec(line)?.[1];
        if (!move || (!cp && !mate)) return;
        // (a mate in N for the side to move: MATE less the plies to it; against it, the other way)
        const n = mate ? Number(mate[1]) : 0;
        const score = cp ? Number(cp[1]) : n > 0 ? MATE - (2 * n - 1) : -(MATE - 2 * Math.abs(n));
        this.lines.set(mpv, { cp: score, move });
        return;
      }
      if (line.startsWith('bestmove')) {
        const scores: Record<string, number> = {};
        for (const { cp, move } of this.lines.values()) if (!(move in scores)) scores[move] = cp;
        const done = this.onDone; this.onDone = null; this.lines.clear();
        done?.({ scores });
      }
    };
    this.send('uci');
  }
  private send(cmd: string) { if (!this.dead) this.w.postMessage(cmd); }
  /** started (or failed) */
  start() { return this.ready; }
  /** a position's best lines (up to three) with their scores for the side to move */
  async analyse(fen: string, depth: number, ms: number): Promise<PosScores> {
    await this.ready;
    return new Promise<PosScores>((res) => {
      this.onDone = res;
      this.lines.clear();
      this.send(`position fen ${fen}`);
      this.send(`go depth ${depth} movetime ${ms}`);
    });
  }
  stop() { this.dead = true; this.w.terminate(); }
}
