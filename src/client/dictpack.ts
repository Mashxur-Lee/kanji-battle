// 0.9.9.9.9.9 (round 12, the owner: "we used to download them once to be able to use it offline, but i didnt download the new ones
// when new words were added, did it upload new words itself or did you forget about that"): it was forgotten - offline the
// dictionary had only the common words; the other ~182,000 (夢見, 夢見心地 …) were on the server alone. A device that keeps
// the dictionary keeps them too: the server's own file (about 9 MB to download), packed again here (gzip, ~13 MB), opened only
// when there is no internet and let go after a while (42 MB unpacked: too much to keep open on a phone).
import type { DictRaw } from '../shared/dict';
import { lineAt, MORE_CAP, searchMore, type MoreSource, type MoreWords } from '../shared/dictmore';
import * as idb from './offline/idb';

/** changes when the file does (scripts/build-dict.mjs) */
const MORE_V = 'jmdict-2026-10-26';
/** its size unpacked, for the progress bar (the server sends it packed, without saying how long it is) */
const MORE_BYTES = 42_000_000;
const KEY = 'dict:more';
interface Kept { v: string; gz: boolean; data: Blob }

const stored = () => idb.get<Kept>(KEY).catch(() => undefined);
/** are the words on this device, and the newest ones? */
export async function packState(): Promise<'none' | 'old' | 'ready'> {
  const k = await stored();
  return !k?.data?.size ? 'none' : k.v === MORE_V ? 'ready' : 'old';
}

let getting: Promise<void> | null = null;
/** download them and keep them here */
export function getPack(onProgress: (part: number) => void = () => {}): Promise<void> {
  getting ??= (async () => {
    const r = await fetch(`/dict-more?v=${MORE_V}`, { cache: 'no-store' }); // (kept below, not twice)
    if (!r.ok || !r.body) throw new Error(`dict-more ${r.status}`);
    let done = 0;
    const counted = r.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, out) { done += chunk.length; onProgress(Math.min(0.99, done / MORE_BYTES)); out.enqueue(chunk); },
    }));
    const gz = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
    const data = await new Response(gz ? counted.pipeThrough(new CompressionStream('gzip')) : counted).blob();
    if (done < MORE_BYTES / 4) throw new Error('dict-more: cut short');
    await idb.set(KEY, { v: MORE_V, gz, data } satisfies Kept);
    open = null;
    onProgress(1);
  })().finally(() => { getting = null; });
  return getting;
}

let open: Promise<MoreSource | null> | null = null;
let idle = 0;
function source(): Promise<MoreSource | null> {
  clearTimeout(idle);
  idle = window.setTimeout(() => { open = null; }, 4 * 60_000);
  open ??= (async (): Promise<MoreSource | null> => {
    const k = await stored();
    if (!k?.data?.size) return null;
    const buf = new Uint8Array(await new Response(k.gz ? k.data.stream().pipeThrough(new DecompressionStream('gzip')) : k.data).arrayBuffer());
    const cut: number[] = [];
    for (let p = buf.indexOf(0); p >= 0 && cut.length < 4; p = buf.indexOf(0, p + 1)) cut.push(p);
    if (cut.length < 4) return null;
    const text = new TextDecoder();
    const tags = (JSON.parse(text.decode(buf.subarray(0, cut[0]))) as { tags?: Record<string, string> }).tags ?? {};
    // the words themselves stay as bytes (read one by one); what is searched is text: the browser's own indexOf is quick on it
    const json = buf.slice(cut[0] + 1, cut[1]);
    const lines = (n: number, next: (from: number) => number) => { const at = [0]; for (let p = next(0); p >= 0 && p < n; p = next(p + 1)) at.push(p + 1); return Int32Array.from(at); };
    const words = lines(json.length, (p) => json.indexOf(10, p));
    const part = (from: number, to: number) => { const t = text.decode(buf.subarray(from, to)); return { t, at: lines(t.length, (p) => t.indexOf('\n', p)) }; };
    const parts = { head: part(cut[1] + 1, cut[2]), en: part(cut[2] + 1, cut[3]), ru: part(cut[3] + 1, buf.length) };
    return {
      tags,
      find(name, needle, out) {
        const { t, at } = parts[name];
        for (let p = t.indexOf(needle); p >= 0 && out.size < MORE_CAP;) {
          const i = lineAt(at, p);
          out.add(i);
          if (i + 1 >= at.length) return;
          p = t.indexOf(needle, at[i + 1]); // (on to the next line)
        }
      },
      word: (i) => JSON.parse(text.decode(json.subarray(words[i], i + 1 < words.length ? words[i + 1] - 1 : json.length))) as DictRaw,
    };
  })().catch(() => null);
  return open;
}
/** the words for what was typed, from this device; null when they aren't kept here */
export async function searchPack(q: string): Promise<MoreWords | null> {
  const d = await source();
  if (!d) { open = null; return null; }
  return searchMore(d, q);
}
