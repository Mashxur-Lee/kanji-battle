// 0.9.9.9.9.9 (round 5): a drawing read on the device (handworker.ts) — the server's reading only if the worker can't start
// or can't get its reference strokes
import { api } from './api';

type Reply = { id: number; chars?: string[]; error?: string };
let worker: Worker | null = null, broken = false, seq = 0;
const waiting = new Map<number, (r: Reply) => void>();

function ask(strokes: number[][][] | null): Promise<Reply> {
  if (!worker) {
    worker = new Worker('handworker.js');
    worker.onmessage = (e: MessageEvent<Reply>) => { waiting.get(e.data.id)?.(e.data); waiting.delete(e.data.id); };
    worker.onerror = () => { broken = true; for (const f of waiting.values()) f({ id: -1, error: 'worker' }); waiting.clear(); worker?.terminate(); worker = null; };
  }
  const id = ++seq;
  return new Promise<Reply>((res) => { waiting.set(id, res); worker!.postMessage({ id, strokes }); });
}

/** the reference strokes fetched and their shapes worked out ahead (the drawing pad opened) */
export function warmLookup() { if (!broken) try { void ask(null); } catch { broken = true; } }

/** the closest characters to a drawing, best first */
export async function lookupDrawing(strokes: number[][][]): Promise<string[]> {
  if (!broken) {
    try { const r = await ask(strokes); if (r.chars) return r.chars; } catch { broken = true; }
  }
  return (await api.recognize(strokes)).chars;
}
