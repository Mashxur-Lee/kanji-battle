import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { VocabEntry } from '../shared/protocol';
import { rebinByStrokes } from '../shared/rebin';
import type { FactsOf, KanjiFacts } from '../shared/fakes';
import type { ExampleOf } from '../shared/quiz';

export { JLPT_WEIGHT, rebinByStrokes } from '../shared/rebin';

/** All words (built by scripts/build-vocab.ts), levels re-sorted by stroke count. Loaded once at startup. */
export const VOCAB: readonly VocabEntry[] = rebinByStrokes(JSON.parse(readFileSync(path.resolve(__dirname, '../../data/vocab.json'), 'utf8')));
export const VOCAB_BY_ID: ReadonlyMap<string, VocabEntry> = new Map(VOCAB.map((v) => [v.id, v]));

/** 0.9.9.9.5: each kanji's readings and parts (KANJIDIC / KanjiVG) — the quiz's made-up near misses */
const KANJI: Record<string, { on: string[]; kun: string[]; p: string[]; s?: number[] | null }> = JSON.parse(readFileSync(path.resolve(__dirname, '../../data/kanji/base.json'), 'utf8')).kanji;
/** 0.9.9.9.9.6 (round 4): a kanji's first Chinese reading (in hiragana) — an import guesses a compound's reading from it */
export const kanjiOn = (ch: string): string | null => KANJI[ch]?.on?.[0]?.replace(/[.-]/g, '') ?? null;
const FACTS = new Map<string, KanjiFacts>();
export const kanjiFacts: FactsOf = (ch) => {
  let f = FACTS.get(ch);
  const d = KANJI[ch];
  if (!f && d) FACTS.set(ch, (f = { on: d.on, kun: d.kun, parts: d.p.filter((x) => !x.startsWith('CDP')), strokes: d.s?.length ?? 0 }));
  return f;
};

/** 0.9.9.9.9.9 (round 3): the words' example sentences (data/examples/*.tsv, as the build puts them in examples.json) —
 *  the quiz's usage questions are made of them. Read on first use. */
let EXAMPLES: Map<string, readonly [string, string, string]> | null = null;
export const exampleOf: ExampleOf = (id) => {
  if (!EXAMPLES) {
    EXAMPLES = new Map();
    const dir = path.resolve(__dirname, '../../data/examples');
    for (const f of readdirSync(dir).filter((x: string) => x.endsWith('.tsv')).sort()) {
      for (const line of readFileSync(path.join(dir, f), 'utf8').split('\n')) {
        const [i, ja, en, ru] = line.split('\t');
        if (i && ja && en) EXAMPLES.set(i, [ja, en, ru ?? '']);
      }
    }
  }
  return EXAMPLES.get(id);
};
