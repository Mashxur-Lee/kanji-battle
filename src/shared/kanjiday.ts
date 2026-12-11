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
