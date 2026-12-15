// 0.9.9.9.9.9 (round 12, the owner: "we used to download them once to be able to use it offline, but i didnt download the new ones
// when new words were added"): searching the rest of JMdict (data/dict-more.br, ~182,000 words) the same way wherever it is: on
// the server (study/DictMore.ts) and, kept for offline use, on the device (client/dictpack.ts)
import { Dictionary, type DictRaw } from './dict';
import { answerVariants, katakanaToHiragana } from './kana';
import { deinflect } from './deinflect';

const JA = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u;
const CYR = /[а-яё]/i;
/** the most lines a search reads (the best of them are what it gives back) */
export const MORE_CAP = 1500;

/** what a search gives: the words, and the names of the tags they use (the app's dictionary has only its own words' tags) */
export interface MoreWords { words: DictRaw[]; tags: Record<string, string> }
/** the file, opened: its parts are searched by line (one line a word, in every part) */
export interface MoreSource {
  tags: Record<string, string>;
  /** the lines of one part that have `needle` in them, into `out` (each line once, MORE_CAP at most) */
  find(part: 'head' | 'en' | 'ru', needle: string, out: Set<number>): void;
  word(line: number): DictRaw;
}

/** is there anything to look for? (a letter or two of English match half of it) */
export function moreQuery(raw: unknown): string | null {
  const q = String(raw ?? '').normalize('NFKC').trim().toLowerCase().slice(0, 40);
  return q && (JA.test(q) || q.length >= 2) ? q : null;
}

/** the words for what was typed, best first (scored the way the app scores its own: shared/dict.ts) */
export function searchMore(d: MoreSource, raw: unknown, limit = 40): MoreWords {
  const q = moreQuery(raw);
  if (!q) return { words: [], tags: {} };
  const ja = JA.test(q), ru = !ja && CYR.test(q);
  const hits = new Set<number>();
  if (ja) {
    const kana = katakanaToHiragana(q);
    for (const n of new Set([q, kana, ...[q, kana].flatMap((x) => deinflect(x).map((f) => f.word))])) d.find('head', n, hits);
  } else if (ru) d.find('ru', q, hits);
  else {
    d.find('en', q, hits);
    const kanas = answerVariants(q).filter((x) => x && !/[a-z]/.test(x));
    for (const n of new Set([...kanas, ...kanas.flatMap((x) => deinflect(x).map((f) => f.word))])) if (n.length >= 2) d.find('head', n, hits);
  }
  if (!hits.size) return { words: [], tags: {} };
  const words = [...hits].map((i) => d.word(i));
  const found = new Dictionary({ tags: {}, words }, []).search(q, limit).map((e) => words[e.i]);
  const tags: Record<string, string> = {};
  for (const w of found) for (const sense of w.s) for (const t of [...sense[0], ...sense[2]]) if (d.tags[t]) tags[t] = d.tags[t];
  return { words: found, tags };
}

/** the line a place is on: the last line that starts at or before it */
export function lineAt(lines: Int32Array, p: number): number {
  let lo = 0, hi = lines.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lines[mid] <= p) lo = mid; else hi = mid - 1; }
  return lo;
}
