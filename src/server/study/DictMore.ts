// 0.9.9.9.9.9 (round 9, the owner: "the dictionary doesnt have many words, for example i wrote 夢見, but i got no results,
// whereas when i write in takoboto i get a ton of results"): the rest of JMdict - the ~182,000 words that aren't common
// (夢見, 夢見る, 夢見心地 …), written by scripts/build-dict.mjs to data/dict-more.br - kept here and searched along with the
// app's own dictionary, which keeps the common words (public/dict.json, offline). Too big for a phone: 42 MB unpacked.
// Unpacked on the first search and let go after a quiet spell; nothing here touches the database.
import { readFile } from 'node:fs/promises';
import { brotliDecompress } from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';
import { Dictionary, type DictRaw } from '../../shared/dict';
import { answerVariants, katakanaToHiragana } from '../../shared/kana';
import { deinflect } from '../../shared/deinflect';

const unbrotli = promisify(brotliDecompress);
const JA = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u;
const CYR = /[а-яё]/i;
/** the most lines a search reads (the best of them are what it gives back) */
const CAP = 1500;

/** one part of the file: where it starts and ends, and where each of its lines starts (one line a word, in every part) */
interface Part { from: number; to: number; lines: Int32Array }
interface Loaded { buf: Buffer; tags: Record<string, string>; json: Part; head: Part; en: Part; ru: Part }
/** what a search gives: the words, and the names of the tags they use (the app's dictionary has only its own words' tags) */
export interface MoreWords { words: DictRaw[]; tags: Record<string, string> }

export class DictMore {
  private data: Loaded | null = null;
  private loading: Promise<Loaded | null> | null = null;
  private idle: NodeJS.Timeout | null = null;
  constructor(private readonly file = path.resolve(__dirname, '../../../data/dict-more.br'), private readonly keepMs = 10 * 60_000) {}

  /** how many words it has (0 when the file isn't there) */
  async size(): Promise<number> { return (await this.load())?.json.lines.length ?? 0; }

  /** the words for what was typed, best first (scored the way the app scores its own: shared/dict.ts) */
  async search(raw: unknown, limit = 40): Promise<MoreWords> {
    const none = { words: [], tags: {} };
    const q = String(raw ?? '').normalize('NFKC').trim().toLowerCase().slice(0, 40);
    const ja = JA.test(q), ru = !ja && CYR.test(q);
    if (!q || (!ja && q.length < 2)) return none;
    const d = await this.load();
    if (!d) return none;
    const hits = new Set<number>();
    if (ja) {
      const kana = katakanaToHiragana(q);
      for (const n of new Set([q, kana, ...[q, kana].flatMap((x) => deinflect(x).map((f) => f.word))])) this.find(d, d.head, n, hits);
    } else if (ru) this.find(d, d.ru, q, hits);
    else {
      this.find(d, d.en, q, hits);
      const kanas = answerVariants(q).filter((x) => x && !/[a-z]/.test(x));
      for (const n of new Set([...kanas, ...kanas.flatMap((x) => deinflect(x).map((f) => f.word))])) if (n.length >= 2) this.find(d, d.head, n, hits);
    }
    if (!hits.size) return none;
    const words = [...hits].map((i) => JSON.parse(d.buf.toString('utf8', d.json.lines[i], this.end(d.json, i))) as DictRaw);
    const found = new Dictionary({ tags: {}, words }, []).search(q, limit).map((e) => words[e.i]);
    const tags: Record<string, string> = {};
    for (const w of found) for (const sense of w.s) for (const t of [...sense[0], ...sense[2]]) if (d.tags[t]) tags[t] = d.tags[t];
    return { words: found, tags };
  }

  /** the lines of one part that have `needle` in them (each line once) */
  private find(d: Loaded, part: Part, needle: string, out: Set<number>) {
    const nb = Buffer.from(needle, 'utf8');
    let p = part.from;
    while (out.size < CAP) {
      p = d.buf.indexOf(nb, p);
      if (p < 0 || p >= part.to) return;
      const i = lineAt(part.lines, p);
      out.add(i);
      p = i + 1 < part.lines.length ? part.lines[i + 1] : part.to; // (on to the next line)
    }
  }
  private end(part: Part, i: number) { return i + 1 < part.lines.length ? part.lines[i + 1] - 1 : part.to; }

  private load(): Promise<Loaded | null> {
    this.keep();
    if (this.data) return Promise.resolve(this.data);
    this.loading ??= (async () => {
      try {
        const buf = await unbrotli(await readFile(this.file));
        const cut: number[] = [];
        for (let p = buf.indexOf(0); p >= 0 && cut.length < 4; p = buf.indexOf(0, p + 1)) cut.push(p);
        if (cut.length < 4) return null;
        const head = JSON.parse(buf.toString('utf8', 0, cut[0])) as { tags?: Record<string, string> };
        const part = (from: number, to: number): Part => {
          const starts = [from];
          for (let p = buf.indexOf(10, from); p >= 0 && p < to; p = buf.indexOf(10, p + 1)) starts.push(p + 1);
          return { from, to, lines: Int32Array.from(starts) };
        };
        const loaded: Loaded = { buf, tags: head.tags ?? {}, json: part(cut[0] + 1, cut[1]), head: part(cut[1] + 1, cut[2]), en: part(cut[2] + 1, cut[3]), ru: part(cut[3] + 1, buf.length) };
        this.data = loaded;
        return loaded;
      } catch { return null; } finally { this.loading = null; }
    })();
    return this.loading;
  }
  /** let the words go after a quiet spell (the server has little memory) */
  private keep() {
    if (this.idle) clearTimeout(this.idle);
    this.idle = setTimeout(() => { this.data = null; this.idle = null; }, this.keepMs);
    this.idle.unref?.();
  }
}

/** the line a byte is on: the last line that starts at or before it */
function lineAt(lines: Int32Array, p: number): number {
  let lo = 0, hi = lines.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lines[mid] <= p) lo = mid; else hi = mid - 1; }
  return lo;
}
