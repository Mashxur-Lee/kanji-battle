// 0.9.9.9.9.9 (round 5, the owner: "like a phones keyboard where you draw, it loads instantly and shows really accurate
// matches"): the dictionary's draw-to-search reads the drawing here, on the device, in a worker of its own (the page never
// waits on it) — no trip to the server after every stroke. The reference strokes (kanji-patterns.json, kept for offline use
// by the service worker) are fetched once and each kanji's shape worked out once, the first time the drawing pad opens.
// Built on its own into public/handworker.js.
import { Lookup } from '../server/handwriting/lookup';
import type { Pattern, RefPattern } from '../server/handwriting/recognizer';

let look: Promise<Lookup> | null = null;
const load = () => (look ??= fetch('kanji-patterns.json')
  .then((r) => { if (!r.ok) throw new Error(`kanji-patterns.json: ${r.status}`); return r.json() as Promise<RefPattern[]>; })
  .then((refs) => new Lookup(refs)));
const post = (x: unknown) => (self as unknown as { postMessage: (x: unknown) => void }).postMessage(x);

self.onmessage = async (e: MessageEvent<{ id: number; strokes: Pattern | null }>) => {
  const { id, strokes } = e.data;
  try {
    const l = await load();
    post({ id, chars: strokes ? l.find(strokes, 12) : [] }); // (no strokes: only made ready)
  } catch (err) {
    look = null; // (tried again next time)
    post({ id, error: String(err) });
  }
};
