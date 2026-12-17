// 0.9.9.9.9.8 (round 18, the owner: "on pc here the bottom part feels empty, either put the cards somewhere there so that its
// not empty or come up with something cool there instead"): the main menu's kanji of the day — the same one for everyone on
// a day, from the first thousand kanji of the game's list (it starts with the N5 words' kanji). A day's number times a step
// that shares nothing with the thousand walks through all of them before one comes back: no kanji twice in 1000 days.

/** how many kanji, from the top of the list, the kanji of the day is chosen from */
export const KANJI_DAY_POOL = 1000;
/** the step between two days (a prime: never a factor of the pool) */
const STEP = 7919;

/** a calendar day (yours, not the server's) as its number since 1 January 1970 */
export const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

/** the kanji of day `day` (see dayNumber) out of the list's first KANJI_DAY_POOL */
export function kanjiOfDay(keys: readonly string[], day: number): string {
  const n = Math.min(KANJI_DAY_POOL, keys.length);
  if (!n) return '';
  return keys[(((day * STEP) % n) + n) % n];
}

/**
 * 0.9.9.9.9.9 (round 5, the owner: "it selects 10 kanji for a day and shows them on your lock screen every time you turn your
 * phone on"): a day's ten — the kanji of the day first, then the ones a tenth of the pool apart from it. The step moves the
 * first one's place by 19 in each hundred a day, so in 100 days every kanji of the thousand comes exactly once.
 */
export function kanjiOfDayTen(keys: readonly string[], day: number, count = 10): string[] {
  const n = Math.min(KANJI_DAY_POOL, keys.length);
  if (!n) return [];
  const first = (((day * STEP) % n) + n) % n, apart = Math.max(1, Math.floor(n / count)), got: string[] = [];
  for (let j = 0; got.length < Math.min(count, n); j++) { const k = keys[(first + j * apart) % n]; if (!got.includes(k)) got.push(k); else if (j > n) break; }
  return got;
}

/** a word of the game's list, as far as this needs it */
export interface DayVocab { id: string; kanji: string; reading: string; meaning: string; level: string; jlpt?: string }
const LV = ['N5', 'N4', 'N3', 'N2', 'N1'];
const HAN = /[\u3400-\u9fff\uf900-\ufaff々]/u;
/** the most characters a day's word has */
export const DAY_CELLS = 4;
/**
 * 0.9.9.9.9.9 (round 13, the owner: "it shows the 1st kanji of the kanjis that contain 2-3 kanji, which makes it a bit confusing,
 * and it also shows the main kanjis of verbs, so it either should show the main noun kanjis only, or show them fully, if its
 * verb then show the full verb"): the day's kanji as a word you can use - the kanji alone where it is a word (山), else the
 * verb or adjective written with it (会う, 高い), else the easiest word it is in (会社). null: in none of the game's words
 */
export function dayWord(ch: string, words: readonly DayVocab[]): DayVocab | null {
  let best: DayVocab | null = null, score = Infinity;
  for (const w of words) {
    if (!w.kanji.includes(ch)) continue;
    const cs = [...w.kanji];
    if (cs.length > DAY_CELLS || cs.some((c) => !HAN.test(c) && !/[\u3041-\u3096]/u.test(c))) continue;
    const kind = w.kanji === ch ? 0 : cs[0] === ch && cs.slice(1).every((c) => !HAN.test(c)) ? 1 : 2;
    const lv = LV.indexOf(w.jlpt ?? w.level);
    const s = kind * 1000 + (lv < 0 ? 9 : lv) * 10 + cs.length + (cs[0] === ch ? 0 : 0.5);
    if (s < score) { score = s; best = w; }
  }
  return best;
}
