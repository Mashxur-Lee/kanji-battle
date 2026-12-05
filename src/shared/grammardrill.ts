// 0.9.9.9.9.9 (round 3, the owner, in the lesson "Looks like, I hear, it seems, maybe": "let's make all 4 options そうです,
// ようです, みたいです and かもしれない, and they will not change, the questions will change and the user will choose based on
// what's needed - don't forget about explaining after each answer"; then: "did you implement the similar options mechanic only
// for N4 souda, mitai and etc or for all topics? because all topics should be that way"): every lesson's final questions are a
// drill - the lesson's own forms as the choices, the same ones in the same order every time, and sentences where the Japanese
// itself shows which one fits (a stem, だ, の or な before the gap, まるで, いつも, a reply that agrees…). The translation comes
// after the answer (it would often give it away). Each question says why this one and not the others. As many questions per
// topic as the topic's own questions, so a topic is passed the same way (all but one right). The drills: grammardrills-n5.ts
// to grammardrills-n1.ts.
import type { Tr } from './grammar';

export interface DrillQuestion extends Tr {
  /** the sentence, ＿＿ for the gap */
  jp: string;
  /** the right choice (its place in `choices`) and the topic it is */
  answer: number; point: string;
  /** why this one - and not the others */
  why: Tr;
}
export interface LessonDrill {
  /** two to six forms, shown in this order every time */
  choices: string[];
  /** the topic each choice stands for (null: more than one - そうです is "looks like" after a stem, "I hear" after だ) */
  points: Array<string | null>;
  questions: DrillQuestion[];
}

/** a level's drill builder: point ids without the level ("wa-desu" for "n5-wa-desu") */
export function drillKit(level: string) {
  const id = (p: string) => `${level}-${p}`;
  return {
    /** a lesson's drill: its choices, each choice's topic (null: several), its questions */
    drill: (choices: string[], points: Array<string | null>, questions: DrillQuestion[]): LessonDrill => ({ choices, points: points.map((p) => (p ? id(p) : null)), questions }),
    /** one question: the sentence, the right choice, its topic, the translation (en, ru) and why (en, ru) */
    q: (jp: string, answer: number, point: string, en: string, ru: string, whyEn: string, whyRu: string): DrillQuestion => ({ jp, answer, point: id(point), en, ru, why: { en: whyEn, ru: whyRu } }),
  };
}
