// Builds public/dict.json (0.9.9.7.1: shipped with the app — the dictionary works offline) — the in-game dictionary (0.9.9.7) — from JMdict (jmdict-simplified "all" JSON):
//   node scripts/build-dict.mjs path/to/jmdict-all-*.json
// Keeps every common word plus every word of the game's own word list, with English and Russian meanings.
// JMdict © the Electronic Dictionary Research and Development Group, CC BY-SA 4.0 (see CREDITS.md).
// 0.9.9.9.9.9 (round 9, the owner: "the dictionary doesnt have many words, for example i wrote 夢見, but i got no results, whereas
// when i write in takoboto i get a ton of results"): the rest of JMdict - every word that isn't common, ~182,000 of them - goes
// to data/dict-more.br for the server (src/server/study/DictMore.ts), which finds them for a search; the app keeps the common
// ones (public/dict.json) for offline use. Too big for a phone to download and search (6 MB more, and a second a search).
import { readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

const src = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const vocab = JSON.parse(readFileSync('data/vocab.json', 'utf8'));
const ours = new Set(vocab.map((v) => `${v.kanji}|${v.reading}`));
// 0.9.9.7.1: the game's own Russian meanings, for its words JMdict has no Russian for
const ruOf = JSON.parse(readFileSync('public/meanings-ru.json', 'utf8'));
const ruByWord = new Map(vocab.filter((v) => ruOf[v.meaning]).map((v) => [`${v.kanji}|${v.reading}`, ruOf[v.meaning]]));
const POS_KEEP = new Set(), POS_MORE = new Set();
const out = [], rare = [];
for (const w of src.words) {
  const kanji = w.kanji.filter((k) => !k.tags.includes('sK') && !k.tags.includes('iK'));
  const kana = w.kana.filter((k) => !k.tags.includes('sk') && !k.tags.includes('ik'));
  const common = w.kanji.some((k) => k.common) || w.kana.some((k) => k.common);
  const mine = kanji.some((k) => kana.some((r) => ours.has(`${k.text}|${r.text}`))) || kana.some((r) => ours.has(`${r.text}|${r.text}`));
  // 0.9.9.7.2: and every expression / phrase (〜を呼ぶ, 気をつける …)
  const phrase = w.sense.some((x) => x.partOfSpeech.includes('exp'));
  const keep = common || mine || phrase;
  const en = [], ru = [];
  // 0.9.9.9.9.6: the words JMdict links to — its antonyms, and its "see also" (related words)
  const ant = new Set(), rel = new Set();
  const xref = (x) => x.filter((v) => typeof v === 'string').slice(0, 1).join('');
  for (const s of w.sense) {
    for (const x of s.antonym ?? []) { const t = xref(x); if (t) ant.add(t); }
    for (const x of s.related ?? []) { const t = xref(x); if (t) rel.add(t); }
    const g = s.gloss.filter((x) => x.lang === 'eng').map((x) => x.text);
    const gr = s.gloss.filter((x) => x.lang === 'rus').map((x) => x.text);
    if (g.length) { en.push([s.partOfSpeech, g.slice(0, 8).join('; '), [...s.field, ...s.misc].slice(0, 3), s.info.slice(0, 1).join('')]); const tagSet = keep ? POS_KEEP : POS_MORE; s.partOfSpeech.forEach((p) => tagSet.add(p)); [...s.field, ...s.misc].forEach((p) => tagSet.add(p)); }
    if (gr.length) ru.push(gr.slice(0, 6).join('; '));
  }
  if (!en.length) continue;
  const e = { k: kanji.slice(0, 4).map((k) => k.text), r: kana.slice(0, 4).map((k) => k.text), s: en.slice(0, 8) };
  if (!ru.length) { const r = kanji.flatMap((k) => kana.map((x) => ruByWord.get(`${k.text}|${x.text}`))).find(Boolean) ?? kana.map((x) => ruByWord.get(`${x.text}|${x.text}`)).find(Boolean); if (r) ru.push(r); }
  if (ru.length) e.ru = ru.slice(0, 5);
  if (common) e.c = 1;
  if (ant.size) e.a = [...ant].slice(0, 6);
  if (rel.size) e.y = [...rel].filter((t) => !ant.has(t)).slice(0, 6);
  if (e.y && !e.y.length) delete e.y;
  if (phrase) { e.x = 1; e.s = e.s.slice(0, 4); }
  if (keep) out.push(e);
  else rare.push({ k: e.k.slice(0, 3), r: e.r.slice(0, 3), s: e.s.slice(0, 5), ...(e.ru ? { ru: e.ru.slice(0, 3) } : {}) }); // (round 9: the rest, a little shorter)
}
const tags = Object.fromEntries([...POS_KEEP].sort().map((t) => [t, src.tags[t] ?? t]));
writeFileSync('public/dict.json', JSON.stringify({ source: `JMdict ${src.dictDate}`, tags, words: out }));
console.log(out.length, 'words');
// (round 9) the rest: first what it is and the names of its tags (JSON), then four parts, one line per word in each, the parts apart by a NUL - the words as JSON; what is searched
// for a Japanese word (its spellings, then its readings in hiragana); its English meanings; its Russian ones (lower case)
const hira = (t) => t.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const clean = (t) => t.replace(/[\n\0\u0001\u0002]/g, ' ');
const parts = [
  rare.map((e) => JSON.stringify(e)).join('\n'),
  rare.map((e) => clean(`${e.k.join('\u0001')}\u0002${e.r.map(hira).join('\u0001')}`)).join('\n'),
  rare.map((e) => clean(e.s.slice(0, 3).map((x) => x[1]).join(' | ').toLowerCase())).join('\n'),
  rare.map((e) => clean((e.ru ?? []).join(' | ').toLowerCase())).join('\n'),
];
const moreTags = Object.fromEntries([...POS_MORE].sort().map((t) => [t, src.tags[t] ?? t]));
writeFileSync('data/dict-more.br', brotliCompressSync(Buffer.from(`${JSON.stringify({ source: `JMdict ${src.dictDate}`, tags: moreTags })}\0${parts.join('\0')}`, 'utf8'), { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24 } }));
console.log(rare.length, 'more words for the server');
