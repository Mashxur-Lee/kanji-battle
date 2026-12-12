// 0.9.9.9.9.9 (round 6, the owner: "when someone logs in to the Grammar session first, you need to give them mini quiz to
// determine their level"): the level check's rules, apart from its page (src/client/grammarplace.ts) so the tests can check
// them — four questions from each level, N5 first; three right and it goes on, fewer and it stops there.
import { GRAMMAR_LEVELS, grammarOf, type GrammarLevel, type GrammarPoint, type GrammarQuestion } from './grammar';

export const CHECK_PER_LEVEL = 4;
export const CHECK_PASS = 3;

/** the level a check ends at: the first level with fewer than CHECK_PASS right (all passed: the last level) */
export function placedLevel(rightPerLevel: readonly number[]): GrammarLevel {
  const i = rightPerLevel.findIndex((r) => r < CHECK_PASS);
  return GRAMMAR_LEVELS[i < 0 ? GRAMMAR_LEVELS.length - 1 : i];
}

/** a level's questions for the check: different topics, one question each */
export function checkQuestions(level: GrammarLevel, rnd = Math.random): { g: GrammarPoint; q: GrammarQuestion }[] {
  const pool = grammarOf(level).filter((g) => g.questions.length);
  for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
  return pool.slice(0, CHECK_PER_LEVEL).map((g) => ({ g, q: g.questions[Math.floor(rnd() * g.questions.length)] }));
}
