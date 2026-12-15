// 0.9.9.9.9.9 (round 11, the owner: "the lockscreen kanji are now kinda weird, they are sometimes the old font, sometimes
// default pc font and sometimes new"): every character's strokes, from KanjiVG (scripts/kanjivg-strokes.mts writes
// data/kanji-strokes.br) - 6,600 characters, kana, small kana, 々 and ー among them, each stroke a smooth line of points.
// Before, /api/strokes gave the recogniser's reference patterns: 2,284 characters (no 騙, no katakana, no ゅ), their
// points 20 units apart (curves came out as corners). Unpacked on the first ask (~5 MB of text, a line a character, kept
// as text until asked for) and kept; nothing here touches the database.
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import path from 'node:path';

export type Strokes = number[][][];

// 0.9.9.9.9.9 (round 12, the owner: "the copy katakana text is in the pc font tho, are all kana in written brush form as well?
// becuase they should be"): the two that KanjiVG has no strokes for and a word can have - 〇 (a circle written from its top,
// to the left) and 〜 (one wave) - and ・, which KanjiVG draws round its edge: a dot here
const circle = Array.from({ length: 33 }, (_, i) => { const a = (-90 - i * 11.25) * (Math.PI / 180); return [+(54.5 + 35 * Math.cos(a)).toFixed(1), +(54.5 + 35 * Math.sin(a)).toFixed(1)]; });
const wave = Array.from({ length: 25 }, (_, i) => [+(16 + i * 3.2).toFixed(1), +(54.5 - 10 * Math.sin((i / 24) * 2 * Math.PI)).toFixed(1)]);
const MADE: Record<string, Strokes> = { '〇': [circle], '〜': [wave], '～': [wave], '・': [[[51, 51.5], [57, 57]]] };

export class StrokeData {
  private lines: Map<string, string> | null = null;
  constructor(private readonly file = path.resolve(__dirname, '../../../data/kanji-strokes.br')) {}

  private load(): Map<string, string> {
    if (this.lines) return this.lines;
    const m = new Map<string, string>();
    try {
      const text = brotliDecompressSync(readFileSync(this.file)).toString('utf8');
      for (const line of text.split('\n')) {
        const tab = line.indexOf('\t');
        if (tab > 0) m.set(line.slice(0, tab), line.slice(tab + 1));
      }
    } catch { /* no file (a checkout without data): the recogniser's strokes answer alone */ }
    return (this.lines = m);
  }

  /** how many characters it has */
  get size(): number { return this.load().size; }

  /** a character's strokes in stroke order (points in KanjiVG's 109 box), or null when it has none */
  strokes(ch: string): Strokes | null {
    // (round 12: a full-width letter or digit and a half-width katakana - Ｔ, ２, ｺ - are written as the plain ones)
    const m = this.load();
    if (m.size && MADE[ch]) return MADE[ch];
    const s = m.get(ch) ?? m.get(ch.normalize('NFKC'));
    return s ? (JSON.parse(s) as Strokes) : null;
  }
}
