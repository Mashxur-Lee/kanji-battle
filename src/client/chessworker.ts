// 0.9.9.9.9.6 (round 5): the bot wizards think here, off the page — the Dragon searches for seconds, and the page (and
// its clocks and animations) must not freeze while it does. Built on its own into public/chessworker.js.
import { botMove, moveUci, parseFen, type BotId } from '../shared/chess';
import { analysePosition } from '../shared/chessreview';

self.onmessage = (e: MessageEvent<{ id: number; fen: string; bot: BotId; analyse?: { depth: number; ms: number } }>) => {
  const { id, fen, bot, analyse } = e.data;
  // 0.9.9.9.9.8 (round 8): a game review asks for a position's every move, scored
  if (analyse) { (self as unknown as { postMessage: (x: unknown) => void }).postMessage({ id, scores: analysePosition(parseFen(fen), analyse.depth, analyse.ms).scores }); return; }
  const m = botMove(parseFen(fen), bot);
  (self as unknown as { postMessage: (x: unknown) => void }).postMessage({ id, uci: m ? moveUci(m) : null });
};
