// 0.9.9.9.9.9 (round 15, the owner: "the all sounds of weapons, pulls, obtaining, wrong correct need rework, they should be a better
// quality" … "satisfying, the user should want to hear it more"): the recorded sounds. public/sounds/fx/*.mp3 are real instruments and real
// things recorded, mixed and tuned by scripts/sounds. They come a few at a time, for the screen you are on (warm), and only so many stay
// in memory. One that is not here yet is waited for, for a moment; after that the old sound made by the browser plays in its place.

/** (the sounds were made again: one up, so that no device keeps the old ones) */
const REV = 1;
const url = (name: string) => `/sounds/fx/${name}.mp3?r=${REV}`;
/** how long a sound may be late for what it belongs to */
const PATIENCE = 170;
const CAP = matchMedia('(pointer: coarse)').matches ? 36e6 : 80e6;

interface Kept { buf: AudioBuffer; lead: number; bytes: number }
const kept = new Map<string, Kept>(), asked = new Map<string, Promise<Kept | null>>(), failed = new Map<string, number>();
let held = 0;

/** (some browsers leave the few hundredths of a second of silence an MP3 starts with) */
function leadOf(b: AudioBuffer): number {
  const n = Math.min(b.length, Math.round(b.sampleRate * 0.06)), ch = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i));
  for (let i = 0; i < n; i++) if (ch.some((d) => Math.abs(d[i]) > 0.0008)) return Math.max(0, i / b.sampleRate - 0.001);
  return 0;
}
function get(c: BaseAudioContext, name: string): Promise<Kept | null> {
  const have = kept.get(name); if (have) return Promise.resolve(have);
  let p = asked.get(name); if (p) return p;
  if (performance.now() - (failed.get(name) ?? -1e9) < 30_000) return Promise.resolve(null);
  p = (async () => {
    try {
      const r = await fetch(url(name)); if (!r.ok) throw new Error(String(r.status));
      const buf = await c.decodeAudioData(await r.arrayBuffer()), k = { buf, lead: leadOf(buf), bytes: buf.length * buf.numberOfChannels * 4 };
      kept.set(name, k); held += k.bytes;
      for (const [n, x] of kept) { if (held <= CAP) break; if (n !== name) { kept.delete(n); held -= x.bytes; } } // (the one not heard for longest goes first)
      return k;
    } catch { failed.set(name, performance.now()); return null; } finally { asked.delete(name); }
  })();
  asked.set(name, p);
  return p;
}

export interface How { gain?: number; rate?: number; /** this many seconds of it are skipped */ from?: number; /** it grows out of nothing for this many seconds */ grow?: number; /** seconds from now */ after?: number }
function start(c: BaseAudioContext, out: AudioNode, name: string, k: Kept, o: How) {
  kept.delete(name); kept.set(name, k);
  const s = c.createBufferSource(); s.buffer = k.buf; if (o.rate) s.playbackRate.value = o.rate;
  const g = c.createGain(), at = c.currentTime + (o.after ?? 0); g.gain.value = o.gain ?? 1;
  s.connect(g).connect(out);
  if (o.grow || o.from) { g.gain.setValueAtTime(0.03, at); g.gain.exponentialRampToValueAtTime(o.gain ?? 1, at + (o.grow ?? 0.12)); } // (into the middle of a sound: no click)
  s.start(at, k.lead + (o.from ?? 0));
}
export const has = (name: string) => kept.has(name);
/** plays a sound; `instead` plays if it can't come in time */
export function play(c: BaseAudioContext, out: AudioNode, name: string, instead?: () => void, o: How = {}) {
  const k = kept.get(name); if (k) { start(c, out, name, k, o); return; }
  const t0 = performance.now(); let over = false;
  const late = setTimeout(() => { over = true; instead?.(); }, PATIENCE);
  void get(c, name).then((x) => {
    if (over) return; over = true; clearTimeout(late);
    if (!x) { instead?.(); return; }
    const lost = (performance.now() - t0) / 1000;
    start(c, out, name, x, { ...o, after: Math.max(0, (o.after ?? 0) - lost), from: o.from ? o.from + lost : undefined });
  });
}
/** fetches sounds before they are needed, three at a time */
export function warm(c: BaseAudioContext, names: string[]) {
  const q = names.filter((n) => !kept.has(n)), next = async (): Promise<void> => { const n = q.shift(); if (!n) return; await get(c, n); return next(); };
  for (let i = 0; i < 3; i++) void next();
}
/** lets go of sounds that won't be needed for a while */
export function drop(prefix: string) { for (const [n, k] of kept) if (n.startsWith(prefix)) { kept.delete(n); held -= k.bytes; } }
