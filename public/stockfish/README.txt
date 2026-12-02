Stockfish.js 18 (lite, single-threaded WebAssembly build) — the chess engine behind Kanji Wizards' Game review.

It runs on its own, in a Web Worker, and the game talks to it only through the UCI protocol (text commands such as
"position fen …" / "go depth 14" and the engine's "info … score …" / "bestmove …" replies). These files are the
unmodified release files of stockfish.js 18.0.5 (npm package "stockfish").

License: GNU General Public License v3 — see COPYING.txt in this folder.
Source code of this exact version:
  stockfish.js 18.0.5 — https://github.com/nmrugg/stockfish.js (tag v18.0.5; npm: stockfish@18.0.5)
  Stockfish 18 — https://github.com/official-stockfish/Stockfish (tag sf_18)
Copyright: Stockfish.js (c) 2026 Chess.com, LLC; Stockfish (c) T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors.
