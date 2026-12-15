// 0.9.9.9.9.9 (round 9, the owner: "the dictionary doesnt have many words, for example i wrote 夢見, but i got no results,
// whereas when i write in takoboto i get a ton of results"): the rest of JMdict - the ~182,000 words that aren't common
// (夢見, 夢見る, 夢見心地 …), written by scripts/build-dict.mjs to data/dict-more.br - kept here and searched along with the
// app's own dictionary, which keeps the common words (public/dict.json, offline). Too big to keep open on a phone: 42 MB unpacked
// (round 12: a device that uses the dictionary offline keeps it packed - client/dictpack.ts).
// Unpacked on the first search and let go after a quiet spell; nothing here touches the database.
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { brotliDecompress, createBrotliDecompress } from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';
import type { DictRaw } from '../../shared/dict';
import { lineAt, MORE_CAP, moreQuery, searchMore, type MoreSource, type MoreWords } from '../../shared/dictmore';

const unbrotli = promisify(brotliDecompress);
/** one part of the file: where it starts and ends, and where each of its lines starts (one line a word, in every part) */
interface Part { from: number; to: number; lines: Int32Array }
interface Loaded { buf: Buffer; tags: Record<string, string>; json: Part; head: Part; en: Part; ru: Part }
export class DictMore {
  private data: Loaded | null = null;
  private loading: Promise<Loaded | null> | null = null;
  private idle: NodeJS.Timeout | null = null;
  constructor(private readonly file = path.resolve(__dirname, '../../../data/dict-more.br'), private readonly keepMs = 10 * 60_000) {}

  /** how many words it has (0 when the file isn't there) */
  async size(): Promise<number> { return (await this.load())?.json.lines.length ?? 0; }

  /** the words for what was typed, best first (shared/dictmore.ts) */
  async search(raw: unknown, limit = 40): Promise<MoreWords> {
    if (!moreQuery(raw)) return { words: [], tags: {} };
    const d = await this.load();
    if (!d) return { words: [], tags: {} };
    const src: MoreSource = {
      tags: d.tags,
      find: (part, needle, out) => this.find(d, d[part], needle, out),
      word: (i) => JSON.parse(d.buf.toString('utf8', d.json.lines[i], this.end(d.json, i))) as DictRaw,
    };
    return searchMore(src, raw, limit);
  }
  /**
   * 0.9.9.9.9.9 (round 12): the file itself, for a device that keeps the whole dictionary (GET /dict-more): as it is (Brotli)
   * where the browser takes it, unpacked on the way for one that doesn't - never all of it in the server's memory
   */
  send(accept: string, res: import('node:http').ServerResponse): void {
    const br = /\bbr\b/.test(accept);
    const file = createReadStream(this.file);
    file.on('error', () => { if (!res.headersSent) res.writeHead(404); res.end(); });
    file.once('open', () => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=2592000', Vary: 'Accept-Encoding', ...(br ? { 'Content-Encoding': 'br' } : {}) });
      if (br) file.pipe(res); else file.pipe(createBrotliDecompress()).on('error', () => res.destroy()).pipe(res);
    });
    res.on('close', () => file.destroy());
  }

  /** the lines of one part that have `needle` in them (each line once) */
  private find(d: Loaded, part: Part, needle: string, out: Set<number>) {
    const nb = Buffer.from(needle, 'utf8');
    let p = part.from;
    while (out.size < MORE_CAP) {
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
