// 0.9.9.9.9.8 (round 10, the owner: "make a user write the sentence with suggested words"; "tests like stars in jlpt"): every
// grammar example and question sentence cut into the pieces a learner puts in order — a particle its own piece, a verb
// with its endings (食べませんでした), a て-form apart from what follows (書いて | も | いい), a noun with its suffix
// (田中さん) — cut by kuromoji (IPADIC), a word with furigana never split. Written to src/shared/grammar-tiles.ts as cut
// points in each sentence's own markup ("3,4,9"), keyed "<point id>:e<n>" (an example) and ":q<n>" (a question, its gap
// filled with the right answer).
//   npx tsx scripts/grammar-tiles.mts <folder with node_modules/kuromoji>     (kuromoji isn't one of the game's packages)
import { createRequire } from 'node:module';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { GRAMMAR, filledQuestion, plainJp } from '../src/shared/grammar';

const where = process.argv[2];
if (!where) { console.error('usage: npx tsx scripts/grammar-tiles.mts <folder with node_modules/kuromoji>'); process.exit(1); }
const require = createRequire(path.join(path.resolve(where), 'x.js'));
const kuromoji = require('kuromoji') as { builder(o: { dicPath: string }): { build(cb: (e: Error | null, t: Tokenizer) => void): void } };
interface Token { surface_form: string; pos: string; pos_detail_1: string; basic_form: string; word_position: number }
interface Tokenizer { tokenize(s: string): Token[] }
const dicPath = path.join(path.dirname(require.resolve('kuromoji/package.json')), 'dict');
const tokenizer = await new Promise<Tokenizer>((res, rej) => kuromoji.builder({ dicPath }).build((e, t) => (e ? rej(e) : res(t))));

const PUNCT = /^[。、！？!?．，,.「」『』（）()…・〜~ー]+$/;
/** a て-form's て, ば, たり, ながら: the verb's own ending */
const STICK = new Set(['て', 'で', 'ば', 'たり', 'だり', 'ながら', 'つつ', 'ちゃ', 'じゃ']);

/** kuromoji's tokens → the learner's pieces (in the plain text) */
function chunks(plain: string): string[] {
  const toks = tokenizer.tokenize(plain);
  const out: { text: string; kind: string }[] = [];
  const last = () => out[out.length - 1];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], prev = last(), s = t.surface_form;
    if (t.pos === '記号' || PUNCT.test(s)) { if (prev) prev.text += s; else out.push({ text: s, kind: 'p' }); continue; }
    const pk = prev?.kind;
    // お / ご on the next word
    if (pk === 'prefix') { prev!.text += s; prev!.kind = t.pos === '動詞' ? 'v' : t.pos === '形容詞' ? 'a' : 'n'; continue; }
    if (t.pos === '接頭詞') { out.push({ text: s, kind: 'prefix' }); continue; }
    if (t.pos === '名詞') {
      // a suffix (さん, たち, 語) or a number's counter stays on its noun; a 非自立 noun (こと, の, ため) is its own piece
      if (pk === 'n' && (t.pos_detail_1 === '接尾' || (t.pos_detail_1 === '数' && /^\d|[一二三四五六七八九十百千万]$/.test(prev!.text)))) { prev!.text += s; continue; }
      out.push({ text: s, kind: 'n' }); continue;
    }
    if (t.pos === '助動詞') {
      // after a verb or an adjective (or another ending): its ending (ます, た, ない, たい, られる)
      if (pk === 'v' || pk === 'a' || pk === 'aux') { prev!.text += s; prev!.kind = pk === 'aux' ? 'aux' : pk; continue; }
      out.push({ text: s, kind: 'aux' }); continue; // (です after a noun: a piece of its own)
    }
    if (t.pos === '助詞') {
      if (STICK.has(s) && t.pos_detail_1 === '接続助詞' && (pk === 'v' || pk === 'a' || pk === 'aux')) { prev!.text += s; continue; }
      if (pk === 'part') { prev!.text += s; continue; } // (two particles in a row, one piece: には, では, からは, までに)
      out.push({ text: s, kind: 'part' }); continue;
    }
    if (t.pos === '動詞') {
      // いる / ある / しまう / おく / みる after a て-form: its own piece (食べて | います); じゃ / では + ある: じゃありません
      if (pk === 'part' && (prev!.text === 'じゃ' || prev!.text === 'では') && t.basic_form === 'ある') { prev!.text += s; prev!.kind = 'v'; continue; }
      if (t.pos_detail_1 === '接尾' && (pk === 'v' || pk === 'n')) { prev!.text += s; prev!.kind = 'v'; continue; } // (られる, させる as suffixes)
      out.push({ text: s, kind: 'v' }); continue;
    }
    if (t.pos === '形容詞') {
      if (t.pos_detail_1 === '非自立' && (pk === 'v' || pk === 'a')) { prev!.text += s; prev!.kind = 'a'; continue; } // (食べにくい, 読みやすい)
      if (t.pos_detail_1 === '接尾' && pk) { prev!.text += s; prev!.kind = 'a'; continue; } // (〜っぽい, 〜らしい)
      out.push({ text: s, kind: 'a' }); continue;
    }
    out.push({ text: s, kind: 'w' });
  }
  return out.map((x) => x.text);
}

/** the plain pieces mapped onto the markup: the cut points in the markup string (never inside a {漢字|かな} group) */
function cutsIn(markup: string, pieces: string[]): number[] | null {
  // each plain character's start in the markup, and the group it belongs to
  const map: { at: number; group: [number, number] | null }[] = [];
  for (let i = 0; i < markup.length;) {
    if (markup[i] === '{') {
      const bar = markup.indexOf('|', i), end = markup.indexOf('}', i);
      const base = markup.slice(i + 1, bar);
      for (let k = 0; k < base.length; k++) map.push({ at: i, group: [i, end + 1] });
      i = end + 1;
    } else { map.push({ at: i, group: null }); i++; }
  }
  const cuts: number[] = [];
  let pos = 0;
  for (const p of pieces.slice(0, -1)) {
    pos += p.length;
    const m = map[pos];
    if (!m) return null;
    let at = m.at;
    // inside a group (its second character or later): the cut moves to the group's end
    const before = map[pos - 1];
    if (m.group && before?.group && before.group[0] === m.group[0]) at = m.group[1];
    if (!cuts.length || at > cuts[cuts.length - 1]) cuts.push(at);
  }
  return cuts.filter((c) => c > 0 && c < markup.length);
}

const lines: string[] = [];
let n = 0, pieces = 0;
for (const g of GRAMMAR) {
  const sentences: [string, string][] = [...g.examples.map((e, i): [string, string] => [`${g.id}:e${i}`, e.jp]), ...g.questions.map((q, i): [string, string] => [`${g.id}:q${i}`, filledQuestion(q)])];
  for (const [key, markup] of sentences) {
    const plain = plainJp(markup);
    const ch = chunks(plain);
    if (ch.join('') !== plain) { console.error('mismatch', key, plain, ch); continue; }
    const cuts = cutsIn(markup, ch);
    if (!cuts) { console.error('no cuts', key); continue; }
    lines.push(`  '${key}': '${cuts.join(',')}',`);
    n++; pieces += cuts.length + 1;
  }
}
writeFileSync('src/shared/grammar-tiles.ts', `// 0.9.9.9.9.8 (round 10): made by scripts/grammar-tiles.mts — don't edit by hand. Each grammar sentence's pieces, as cut
// points in its markup: "<point id>:e<n>" an example, ":q<n>" a question with its gap filled (see grammar.ts tilesOf).
export const TILE_CUTS: Record<string, string> = {
${lines.join('\n')}
};
`);
console.log(`${n} sentences, ${pieces} pieces (${(pieces / n).toFixed(1)} each)`);
