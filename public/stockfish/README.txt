Stockfish.js 19 (lite, single-threaded WebAssembly build) — the chess engine behind Kanji Wizards' Game review.

It runs on its own, in a Web Worker, and the game talks to it only through the UCI protocol (text commands such as
"position fen …" / "go depth 14" and the engine's "info … score …" / "bestmove …" replies). These files are the
unmodified release files of stockfish.js 19.0.1 (npm package "stockfish").

License: GNU General Public License v3 — see COPYING.txt in this folder.
Source code of this exact version:
  stockfish.js 19.0.1 — https://github.com/nmrugg/stockfish.js (tag v19.0.1; npm: stockfish@19.0.1)
  Stockfish 19 — https://github.com/official-stockfish/Stockfish (tag sf_19)
  Its network: nn-61e7af4bb97d by Chris Bao (sscg13) — https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d
Copyright: Stockfish.js (c) 2026 Chess.com, LLC; Stockfish (c) T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors.
