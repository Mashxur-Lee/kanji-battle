// The JLPT-style quiz (shared since 0.9.9.4 so it also runs offline in the app): reading, meaning or
// "which kanji" questions about words you studied, 4 choices each, the wrong ones looking like the right one.

import { KANA_BY_CHAR, kanaCells, lookalikes } from './kanachart';
import { firstGloss, pickDistractors, posOf } from './distract';
import { fakeReadings, fakeSpellings, type FactsOf } from './fakes';
import { ONO_TYPES, type Level, type OnoType, type VocabEntry } from './protocol';
import { displayReading } from './vocab';

export interface QuizWord { id: string; kanji: string; reading: string; meaning: string; level: Level }
export interface QuizQuestion {
  kind: 'reading' | 'meaning' | 'kanji' | 'usage' | OnoKind; vocabId: string; level: Level; prompt: string; sub?: string; choices: string[]; answer: number;
  /** shown after answering (0.9.9.4): the whole word, so a right guess still teaches its meaning */
  word?: { kanji: string; reading: string; meaning: string };
  /** 0.9.9.9.9.9 (round 4): a usage question's right sentence, in English and Russian (shown after answering) */
  ex?: { en: string; ru: string };
}

/**
 * 0.9.9.9.9.9 (round 4, the owner: "in jlpt quizz add a new quiz type, that is when you have the kanji, and you are given 4
 * sentences with the use of that word, and you have to pick the right one"): the test's 用法 (usage) question. The right
 * sentence is the word's own example; each wrong one is another verb's example with this verb put in its place, as the test
 * makes them. Verbs only: a noun or an adjective put in another's sentence too often still makes sense (部屋 for 教室 in
 * 教室で勉強します). And only a sentence where the other verb has a different particle before it than this one has in its own
 * (を here, に there: 駅に書く), of a meaning that shares nothing with this one's and no kanji with it, so the frame is wrong
 * as well as the sense. The verb takes the sentence's form: the dictionary form, or the same ending when the two bend alike
 * (歩いて → 書いて, 食べます → 見ます). Sentences are in the examples' markup: [漢字|かな] furigana, 【the word】.
 */
export type ExampleOf = (id: string) => readonly [ja: string, en: string, ru: string] | undefined;
const plainMark = (s: string) => s.replace(/\[([^\]|]+)\|[^\]]+\]/g, '$1');
const HAN = /[一-鿿々]/;
const HIRA = /[ぁ-ゟ]/;
/** the word in markup: its kanji with their reading, the kana after them as they are (届ける → [届|とど]ける) */
export function wordMarkup(kanji: string, reading: string): string {
  if (!HAN.test(kanji) || kanji === reading) return kanji;
  const tail = /[ぁ-ゟ]+$/.exec(kanji)?.[0] ?? '';
  const head = tail ? kanji.slice(0, -tail.length) : kanji;
  if (!HIRA.test(head) && reading.endsWith(tail) && reading.length > tail.length) return `[${head}|${reading.slice(0, reading.length - tail.length)}]${tail}`;
  return kanji;
}
const glossWords = (m: string) => new Set(m.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[^a-z']+/).filter((w) => w.length > 2 && !['the', 'and', 'for', 'one', 'someone', 'something', 'with', 'get'].includes(w)));
/** verbs that bend their own way, and る-verbs that bend like 帰る though they look like 食べる */
const IRREGULAR = new Set(['する', '来る', '行く', '逝く', '有る', '問う', '請う', '乞う', '在る']);
const GODAN_RU = ['帰る', '入る', '走る', '知る', '切る', '要る', '減る', '滑る', '喋る', '限る', '握る', '練る', '蹴る', '茂る', '散る', '参る', '混じる', '交じる', '照る', '焦る', '捻る', '齧る', '覆る', '甦る', '蘇る', '遮る', '罵る', '嘲る', '湿る', '陥る', '翻る', '弄る', '詰る', '煎る', '炒る', '侮る', '契る', '脂ぎる', '漲る', '迸る', '陰る', '翳る', '耽る', '捩る', '謗る', '毟る', '抓る', '野次る', '競る', '湿気る'];
/** how a verb bends: 'ichi' (食べる), 'g' + its last kana (書く: gく, 作る: gる) — null for one that doesn't bend regularly.
 *  A compound bends as its last verb does (気に入る as 入る, 持って行く as 行く). */
export function verbClass(kanji: string, reading: string): string | null {
  if (!HAN.test(kanji) || [...IRREGULAR].some((x) => kanji.endsWith(x)) || kanji.endsWith('する') || kanji.endsWith('くる')) return null;
  const last = kanji.slice(-1);
  if (!/[うくぐすつぬぶむる]/.test(last)) return null;
  if (last !== 'る') return `g${last}`;
  if (GODAN_RU.some((x) => kanji.endsWith(x))) return 'gる';
  return /[えけげせぜてでねへべぺめれいきぎしじちぢにひびぴみり]る$/.test(reading) ? 'ichi' : 'gる';
}
/** the kana an ending after the stem may start with, by how the verb bends (書か/書き/書いて, 食べ+ます/ない/た…) */
const ENDS: Record<string, string> = {
  ichi: 'るられろまなたてよさずそぬ', gう: 'わいうえおっ', gく: 'かきくけこい', gぐ: 'がぎぐげごい', gす: 'さしすせそ',
  gつ: 'たちつてとっ', gぬ: 'なにぬねのん', gぶ: 'ばびぶべぼん', gむ: 'まみむめもん', gる: 'らりるれろっ',
};
/** the verb's form in a sentence slot, as its ending after the stem ('' for the dictionary form), or null when it isn't the verb bent its own way */
function endingIn(was: string, kanji: string, cls: string): string | null {
  if (was === kanji) return '';
  const stem = kanji.slice(0, -1);
  if (!was.startsWith(stem) || was.length <= stem.length) return null;
  const end = was.slice(stem.length);
  return ENDS[cls]?.includes(end[0]) ? end : null;
}
/** a verb by its meaning too ("to …"), not just by its look: 全く ends in く but isn't one */
const isVerb = (v: { kanji: string; meaning: string }) => /^to /.test(firstGloss(v.meaning)) && posOf(v.kanji, v.meaning) === 'verb';
/** the sentence before the word, without its furigana */
const before = (sentence: string) => plainMark(sentence.slice(0, Math.max(0, sentence.indexOf('【'))));
/** what before a particle makes it no frame at all: a word in kana (そんなに, ここに, ために, ないで), an adverb (急に, 一緒に,
 *  丁寧に), a time (六時に, 日曜日に) or "by oneself" (一人で, みんなで) — nearly any verb fits after those */
const LOOSE = /(?:[ぁ-ゟ]|急|特|先|次|実|常|共|主|別|順|既|更|遂|本当|一緒|非常|十分|同時|簡単|丁寧|真剣|正直|自由|元気|大切|熱心|上手|綺麗|静か|確か|一度|最初|最後|的|一人|二人|自分|全部|全員|皆|時|分|秒|日|月|年|朝|晩|夜|週|頃)$/;
/** the particle just before the word in a sentence ('' if none, or if it follows one of those) */
const particleBefore = (sentence: string) => { const b = before(sentence), c = b.slice(-1); return c && 'をにでがはへとも'.includes(c) && !LOOSE.test(b.slice(0, -1)) ? c : ''; };
/** this verb in the other verb's place in its sentence, in the same form — or null when that can't be done cleanly */
function swapInto(sentence: string, other: VocabEntry, w: QuizWord, cls: string): string | null {
  const m = /【([^】]+)】/.exec(sentence);
  if (!m || sentence.indexOf('【', m.index + 1) >= 0) return null;
  const was = plainMark(m[1]);
  const oc = verbClass(other.kanji, other.reading);
  const end = oc ? endingIn(was, other.kanji, oc) : null;
  // the dictionary form fits any verb; another form only one that bends the same way
  if (end === null || (end !== '' && oc !== cls)) return null;
  const form = end === '' ? wordMarkup(w.kanji, w.reading) : wordMarkup(w.kanji, w.reading).slice(0, -1) + end;
  return sentence.slice(0, m.index) + `【${form}】` + sentence.slice(m.index + m[0].length);
}
/** `avoid`: the other verbs whose sentences this quiz already used, so its usage questions don't share a wrong sentence */
export function usageQuestion(w: QuizWord, vocab: readonly VocabEntry[], exampleOf: ExampleOf, rng: () => number = Math.random, avoid?: Set<string>): QuizQuestion | null {
  const own = exampleOf(w.id);
  const cls = verbClass(w.kanji, w.reading);
  const slot = own && /【([^】]+)】/.exec(own[0]);
  // the word's own sentence must show it bent the way we think it bends (else 気に入る taken for 食べる gives 気に入て)
  if (!own || !cls || !isVerb(w) || !slot || endingIn(plainMark(slot[1]), w.kanji, cls) === null) return null;
  const mine = glossWords(w.meaning), han = [...w.kanji].filter((c) => HAN.test(c)), pOwn = particleBefore(own[0]), takesObject = before(own[0]).includes('を');
  const gives = /\b(give|show|tell|notify|inform|teach|send|lend|hand|pass|report|convey|present|introduce|ask|request|explain|return|deliver|offer|sell|write|say|lend|entrust|leave|apply|submit|confess)\b/.test(w.meaning.toLowerCase());
  const fits = (v: VocabEntry) => v.id !== w.id && !avoid?.has(v.id) && v.level !== 'ONO' && v.level !== 'KANA' && v.level !== 'KATA' && isVerb(v)
    && !!verbClass(v.kanji, v.reading) && !han.some((c) => v.kanji.includes(c)) && ![...glossWords(v.meaning)].some((x) => mine.has(x));
  // the same JLPT level first (sentences at the learner's level), then any
  const pool = [...shuffle(vocab.filter((v) => fits(v) && v.level === w.level), rng), ...shuffle(vocab.filter((v) => fits(v) && v.level !== w.level), rng)];
  const wrong: string[] = [], from: string[] = [];
  for (const v of pool) {
    const ex = exampleOf(v.id);
    if (!ex) continue;
    const p = particleBefore(ex[0]);
    // only を, に and へ: は, も, と and が before a verb fit nearly any verb (少女は這って下を向きました, 赤ちゃんが
    // 書いています), and で any that's done somewhere (図書館で脱いではいけません). A verb that takes an object only goes
    // where there's none (an object and a に fit any verb that gives: この手紙を先生に示してください), and one that gives or
    // tells not after a に at all (私は母に見せています), so its wrong sentences are wrong in their frame, not only in their sense.
    if (!p || p === pOwn || !'をにへ'.includes(p) || (takesObject && before(ex[0]).includes('を')) || (gives && p === 'に')) continue;
    const s = swapInto(ex[0], v, w, cls);
    if (s && s !== own[0] && !wrong.includes(s)) { wrong.push(s); from.push(v.id); }
    if (wrong.length === 3) break;
  }
  if (wrong.length < 3) return null;
  for (const id of from) avoid?.add(id);
  const choices = shuffle([own[0], ...wrong], rng);
  return {
    kind: 'usage', vocabId: w.id, level: w.level, prompt: w.kanji, choices, answer: choices.indexOf(own[0]),
    word: { kanji: w.kanji, reading: w.reading, meaning: w.meaning }, ex: { en: own[1], ru: own[2] },
  };
}

/**
 * 0.9.9.9.5.1: a kana question for the JLPT quiz's "Kana" level — "あ → a" or "a → あ", the wrong kana being
 * look-alikes (ぬ for め, ちゃ for きゃ) and the wrong readings those of look-alikes.
 */
export function kanaQuestion(ch: string, rng: () => number = Math.random): QuizQuestion | null {
  const cell = KANA_BY_CHAR.get(ch);
  if (!cell) return null;
  const pool = kanaCells(cell.script);
  const same = pool.filter((c) => c.set === cell.set && c.ch !== ch);
  const near = [...lookalikes(ch).map((x) => KANA_BY_CHAR.get(x)).filter((c): c is NonNullable<typeof c> => !!c && c.script === cell.script), ...shuffle([...same], rng)];
  const wrong: typeof pool = [];
  for (const c of near) if (!wrong.some((w) => w.romaji === c.romaji) && c.romaji !== cell.romaji) { wrong.push(c); if (wrong.length === 3) break; }
  if (wrong.length < 3) return null;
  const pick = rng() < 0.5;
  const choices = shuffle([cell, ...wrong].map((c) => (pick ? c.ch : c.romaji)), rng);
  const level = cell.script === 'hira' ? 'KANA' : 'KATA';
  return {
    kind: pick ? 'kanji' : 'reading', vocabId: `${cell.script === 'hira' ? 'kana' : 'kata'}:${ch}`, level, prompt: pick ? cell.romaji : ch,
    sub: pick ? (cell.script === 'hira' ? 'hiragana' : 'katakana') : undefined, choices, answer: choices.indexOf(pick ? cell.ch : cell.romaji),
    word: { kanji: ch, reading: cell.romaji, meaning: cell.script === 'hira' ? 'hiragana' : 'katakana' },
  };
}

const shuffle = <T>(a: T[], rng: () => number) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
// a single hiragana (meaning "hiragana", "hiragana (voiced)" …) is asked by its romaji — their "meanings"
// are all alike, so a meaning question had one choice, or several that only differed in "(voiced)"
const kanaChar = (v: { meaning: string; romaji?: string }) => !!v.romaji && /^(hiragana|katakana)/.test(v.meaning);

/**
 * Questions for `words` (already picked and shuffled), wrong answers from `vocab`. With `facts` (each kanji's
 * readings and parts — 0.9.9.9.5) the reading and "which kanji" questions get JLPT-style made-up near misses
 * (対戦: 戦対, 大線, 大戦 · たいせん: だいせん, たいせい), real look-alike words filling any gap.
 */
export function buildQuiz(words: QuizWord[], vocab: readonly VocabEntry[], rng: () => number = Math.random, byId?: (id: string) => VocabEntry | undefined, facts?: FactsOf, exampleOf?: ExampleOf): QuizQuestion[] {
  const find = byId ?? ((id: string) => vocab.find((v) => v.id === id));
  const kinds: QuizQuestion['kind'][] = ['reading', 'meaning', 'kanji'];
  let verbs = 0, usages = 0;
  const usedFrames = new Set<string>();
  return words.map((w, i) => {
    const ve = find(w.id);
    const asRomaji = !!ve && kanaChar(ve);
    // 0.9.9.9.9.9 (round 4): every other verb is asked how it is used (when it can be), up to three a quiz
    if (exampleOf && !asRomaji && usages < 3 && isVerb(w) && verbs++ % 2 === 0) {
      const u = usageQuestion(w, vocab, exampleOf, rng, usedFrames);
      if (u) { usages++; return u; }
    }
    const kind = asRomaji ? 'reading' : w.kanji === w.reading ? 'meaning' : kinds[i % 3];
    const field = kind === 'reading' ? 'reading' : kind === 'meaning' ? 'meaning' : 'kanji';
    const right = asRomaji ? ve!.romaji! : w[field];
    const same = asRomaji ? vocab.filter(kanaChar) : vocab.filter((v) => v.level === w.level && v.id !== w.id && (field !== 'meaning' || !kanaChar(v)));
    const base = same.length > 20 ? same : vocab.filter((x) => !kanaChar(x) && x.id !== w.id);
    // wrong answers that look like the right one (shared kana / kanji, same kind of meaning)
    const pool = base
      .filter((v) => field !== 'kanji' || (v.kanji !== v.reading && v.reading !== w.reading)) // no kana-only words; no homophones
      .filter((v) => field !== 'reading' || v.kanji !== w.kanji);
    const text = (v: VocabEntry) => asRomaji ? v.romaji! : field === 'reading' ? displayReading(v) : v[field];
    const posBy = new Map(pool.map((v) => [text(v), posOf(v.kanji, v.meaning)]));
    const made = facts && !asRomaji && field !== 'meaning' && /[\u4e00-\u9fff]/.test(w.kanji)
      ? (field === 'kanji' ? fakeSpellings : fakeReadings)({ kanji: w.kanji, reading: ve?.reading ?? w.reading, meaning: w.meaning }, vocab, facts, rng).filter((x) => x !== right)
      : [];
    const real = pickDistractors(asRomaji ? 'romaji' : field, right, pool.map(text).filter((x) => !made.includes(x)), rng, 3 - made.length, asRomaji ? undefined : { right: posOf(w.kanji, w.meaning), of: (x) => posBy.get(x) });
    const wrong = [...made, ...real].slice(0, 3);
    const choices = shuffle([right, ...wrong], rng);
    return {
      kind, vocabId: w.id, level: w.level, choices, answer: choices.indexOf(right),
      prompt: kind === 'kanji' ? w.reading : w.kanji,
      sub: kind === 'kanji' ? w.meaning : undefined,
      word: { kanji: w.kanji, reading: asRomaji ? `${w.reading} · ${ve!.romaji}` : w.reading, meaning: w.meaning },
    };
  });
}

// ── the onomatopoeia quiz (0.9.9.4.4) ────────────────────────────────────────
/** what it means · which word means this · which word fits the sentence (0.9.9.4.4.7: no "which kind is it" — the kind is shown on the cards, not tested) */
export type OnoKind = 'onomean' | 'onoword' | 'onoctx';
export const onoTypeLabel = (t: OnoType) => `${ONO_TYPES[t].ja} (${ONO_TYPES[t].romaji}) - ${ONO_TYPES[t].en}`;

/**
 * Questions about onomatopoeia `words` (picked and shuffled), wrong answers from the other onomatopoeia in `vocab`.
 * `examples` (vocab id → sentence with the word in 【】) adds "which word fits" questions.
 */
export function buildOnoQuiz(words: readonly VocabEntry[], vocab: readonly VocabEntry[], rng: () => number = Math.random, examples?: ReadonlyMap<string, string>): QuizQuestion[] {
  const ono = vocab.filter((v) => v.level === 'ONO');
  const kinds: OnoKind[] = ['onomean', 'onoword', 'onoctx'];
  return words.map((w, i) => {
    let kind = kinds[i % kinds.length];
    const ex = examples?.get(w.id);
    if (kind === 'onoctx' && !ex) kind = 'onoword';
    const others = shuffle(ono.filter((v) => v.id !== w.id && v.reading !== w.reading && v.meaning !== w.meaning), rng);
    // wrong words of the same kind first (harder), then any
    const near = [...others.filter((v) => v.ono === w.ono), ...others.filter((v) => v.ono !== w.ono)];
    const word = { kanji: w.kanji, reading: `${w.romaji ?? w.reading} · ${onoTypeLabel(w.ono ?? 'tai')}`, meaning: w.meaning };
    const right = kind === 'onomean' ? w.meaning : w.kanji;
    const pick = (kind === 'onomean' ? near.map((v) => v.meaning) : near.map((v) => v.kanji)).filter((x, k, a) => x !== right && a.indexOf(x) === k).slice(0, 3);
    const choices = shuffle([right, ...pick], rng);
    const prompt = kind === 'onomean' ? w.kanji : kind === 'onoword' ? w.meaning : (ex ?? '').replace(/【[^】]+】/, '＿＿＿');
    return { kind, vocabId: w.id, level: w.level, prompt, sub: kind === 'onoctx' ? w.meaning : undefined, choices, answer: choices.indexOf(right), word };
  });
}
