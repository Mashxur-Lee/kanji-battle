// 0.9.9.9.9.8 (round 10, the owner: "add a grammar quiz in quizzes section, and make a JLPT level grammar quizzes, like tests
// for ni, he, no, de. tests like stars in jlpt"): the Grammar quiz — ten questions at a JLPT level, in the test's own kinds:
//  · form     (文法形式の判断) a sentence with a gap, four forms — the lessons' questions;
//  · particle (助詞) a particle taken out of a sentence (に, へ, の, で, を, が…), four particles to choose from;
//  · star     (文の組み立て) four pieces of a sentence in a row of blanks, one marked ★ — which piece goes there.
// The particle and ★ questions are made from the sentences' pieces (grammar-tiles.ts), so there are hundreds of them.
import { GRAMMAR, GRAMMAR_LEVELS, filledQuestion, plainJp, type GrammarLevel, type Tr } from './grammar';
import { tilesOf } from './grammarlessons';
import { BUILD } from './grammarbuild';

export type GqKind = 'mixed' | 'forms' | 'particles' | 'star';
export const GQ_KINDS: GqKind[] = ['mixed', 'particles', 'star', 'forms'];
export interface GqQuestion {
  type: 'form' | 'particle' | 'star';
  /** the sentence round the blanks ({漢字|かな} markup) */
  before: string; after: string;
  /** how many blanks (4 for ★), and which one is ★ (-1: none) */
  blanks: number; star: number;
  /** the choices (markup) and the right one */
  options: string[]; answer: number;
  /** the whole sentence, and what it means */
  full: string; tr: Tr; pointId: string;
  /** (round 12) a ★ question's four pieces in the sentence's own order (Grammar Clash shows the sentence with them) */
  order?: string[];
}

/** the particles a question can take out; pairs that are often both right are never each other's wrong answers */
const PARTICLES = ['は', 'が', 'を', 'に', 'へ', 'で', 'と', 'も', 'の', 'から', 'まで', 'より', 'や'];
/** は, が, を and も stand in for one another often (宿題をしなければ / 宿題はしなければ): never each other's wrong answers */
const CORE = ['は', 'が', 'を', 'も'];
const BOTH_RIGHT: Record<string, string[]> = { に: ['へ'], へ: ['に'], と: ['や'], や: ['と'] };
const wrongFor = (p: string) => (CORE.includes(p) ? ['に', 'で', 'へ', 'と', 'の', 'から'] : ['を', 'が', 'に', 'で', 'へ', 'と', 'の', 'から']).filter((x) => x !== p && !(BOTH_RIGHT[p] ?? []).includes(x));
const strip = (t: string) => plainJp(t).replace(/[。、！？!?]+$/, '');

function shuffle<T>(a: T[], rnd: () => number): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
const upTo = (level: GrammarLevel) => GRAMMAR_LEVELS.slice(0, GRAMMAR_LEVELS.indexOf(level) + 1);

/**
 * the sentences of these levels the quiz may cut up, in their pieces. 0.9.9.9.9.9 (round 4, the owner: "It feels like the
 * questions for grammar are the sentences from example, it shouldnt be like that"): only sentences no lesson shows - the
 * topics' own question sentences, not the examples (they were most of the particle and ★ questions) and not the one each
 * topic's "Build the sentence" uses
 */
const LATIN = /[A-Za-z]/;
function sentences(levels: readonly GrammarLevel[]) {
  const out: { tiles: string[]; full: string; tr: Tr; pointId: string }[] = [];
  for (const g of GRAMMAR) {
    if (!levels.includes(g.level)) continue;
    const built = BUILD[g.id]?.[0];
    // (round 12: a sentence with an English hint in it — 見ない。（not watching） — isn't cut up: the hint fell into the pieces)
    g.questions.forEach((q, i) => { if (i === built) return; const jp = filledQuestion(q); const t = tilesOf(jp, `${g.id}:q${i}`); if (t && !LATIN.test(plainJp(jp))) out.push({ tiles: t, full: jp, tr: { en: q.en, ru: q.ru }, pointId: g.id }); });
  }
  return out;
}

export function formQuestions(level: GrammarLevel, rnd = Math.random): GqQuestion[] {
  // (0.9.9.9.9.9 round 4: not the sentence the lesson has you build)
  return GRAMMAR.filter((g) => g.level === level).flatMap((g) => g.questions.filter((_q, i) => i !== BUILD[g.id]?.[0]).map((q): GqQuestion => {
    const [before, after = ''] = q.jp.split('＿＿');
    const options = shuffle([...q.options], rnd);
    return { type: 'form', before, after, blanks: 1, star: -1, options, answer: options.indexOf(q.options[0]), full: filledQuestion(q), tr: { en: q.en, ru: q.ru }, pointId: g.id };
  }));
}

export function particleQuestions(level: GrammarLevel, rnd = Math.random): GqQuestion[] {
  const out: GqQuestion[] = [];
  for (const s of sentences(upTo(level))) {
    s.tiles.forEach((tile, i) => {
      const p = strip(tile);
      if (i === 0 || !PARTICLES.includes(p) || tile !== p) return; // (only a piece that is just the particle)
      const wrong = shuffle(wrongFor(p), rnd).slice(0, 3);
      const options = shuffle([p, ...wrong], rnd);
      out.push({ type: 'particle', before: s.tiles.slice(0, i).join(''), after: s.tiles.slice(i + 1).join(''), blanks: 1, star: -1, options, answer: options.indexOf(p), full: s.full, tr: s.tr, pointId: s.pointId });
    });
  }
  return out;
}

export function starQuestions(level: GrammarLevel, rnd = Math.random): GqQuestion[] {
  const out: GqQuestion[] = [];
  for (const s of sentences([level])) {
    const n = s.tiles.length;
    if (n < 5) continue;
    // four pieces in a row, not the last one (it carries the 。), all different
    const starts: number[] = [];
    // (a word and its particle twice — 教室 に 先生 が — could go either way round: not asked)
    const isP = (t: string) => PARTICLES.includes(strip(t)) || /^(には|では|にも|とは|からは|までに)$/.test(strip(t));
    for (let a = 0; a + 4 <= n - 1; a++) {
      const w = s.tiles.slice(a, a + 4);
      if (new Set(w.map(strip)).size < 4) continue;
      if (!isP(w[0]) && isP(w[1]) && !isP(w[2]) && isP(w[3])) continue;
      starts.push(a);
    }
    if (!starts.length) continue;
    const a = starts[Math.floor(rnd() * starts.length)];
    const four = s.tiles.slice(a, a + 4);
    const star = 1 + Math.floor(rnd() * 3); // (★ is never the first blank — as in the test, mostly the second or third)
    const options = shuffle(four, rnd);
    out.push({ type: 'star', before: s.tiles.slice(0, a).join(''), after: s.tiles.slice(a + 4).join(''), blanks: 4, star, options, answer: options.indexOf(four[star]), full: s.full, tr: s.tr, pointId: s.pointId, order: four });
  }
  return out;
}

/** a quiz of `n` questions: one kind, or "mixed" — forms, then particles, then ★, as the test runs */
/** (round 12, the owner: "in grammar quiz i should be able to choose multiple levels") one level, or several mixed */
export function grammarQuiz(levels: GrammarLevel | readonly GrammarLevel[], kind: GqKind, n = 10, rnd = Math.random): GqQuestion[] {
  const lv = (typeof levels === 'string' ? [levels] : [...levels]).filter((l, i, a) => a.indexOf(l) === i);
  if (!lv.length) lv.push('N5');
  const all = (f: (l: GrammarLevel, r: () => number) => GqQuestion[]) => lv.flatMap((l) => f(l, rnd));
  // (particles: each level's own up to it would repeat the easier ones — the highest level picked brings those below)
  const particles = () => particleQuestions(lv.reduce((a, b) => (GRAMMAR_LEVELS.indexOf(b) > GRAMMAR_LEVELS.indexOf(a) ? b : a)), rnd);
  const take = (list: GqQuestion[], k: number) => shuffle(list, rnd).slice(0, k);
  if (kind === 'forms') return take(all(formQuestions), n);
  if (kind === 'particles') return take(particles(), n);
  if (kind === 'star') return take(all(starQuestions), n);
  const s = Math.round(n * 0.3), p = Math.round(n * 0.3), f = n - s - p;
  return [...take(all(formQuestions), f), ...take(particles(), p), ...take(all(starQuestions), s)];
}
