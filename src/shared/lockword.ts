// 0.9.9.9.9.9 (round 6): how the phone's lock-screen kanji is drawn, without the page - a kanji's strokes fitted into the
// seal's 100 box, and (the owner: "i struggled with a word tsukinami … but it shows me the tsuki kanji … show the kanji from
// your deck fully") a deck's whole word laid out in a row for one seal drawn out sideways (LockKanji.Seal on the phone).
// Kept here, apart from the page's code, so the tests can check it (src/client/lockkanji.ts sends what this makes).

/** a character's strokes: each a list of [x, y] points */
export type Strokes = number[][][];

/** the most characters a word on the lock screen has (a longer one is left out) */
export const WORD_CELLS = 6;
/** how far apart the app puts a word's characters (LockKanji.PITCH on the phone; a character is 68 of them wide) */
export const PITCH = 76;

/** the strokes' points fitted into a 100 box (`fill` of it, the proportions kept) — what the phone draws through */
export function fittedPoints(strokes: Strokes, fill = 76): Strokes {
  const all = strokes.flat();
  if (!all.length) return [];
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = fill / Math.max(x1 - x0, y1 - y0, 1);
  const ox = 50 - ((x0 + x1) / 2) * scale, oy = 50 - ((y0 + y1) / 2) * scale;
  return strokes.map((s) => s.map(([x, y]) => [+(x * scale + ox).toFixed(1), +(y * scale + oy).toFixed(1)]));
}

/**
 * a word as the app writes it: each character's strokes fitted as one kanji's are (68 wide), moved to its place in the row
 * (the row's middle at 50, where a kanji's is); a character without strokes (katakana, 々) is a glyph —
 * [its cell, the character, how many strokes come before it] — shown as text once those are written
 */
export function wordShape(chars: readonly string[], strokesOf: (c: string) => Strokes | null | undefined) {
  const pts: Strokes = [], glyphs: Array<[number, string, number]> = [];
  chars.forEach((c, i) => {
    const s = strokesOf(c);
    const dx = (i - (chars.length - 1) / 2) * PITCH;
    if (!s?.length) { glyphs.push([i, c, pts.length]); return; }
    // (0.9.9.9.9.9 round 11: a small kana - the ゅ of ぎゅう, the っ of 駆けっこ - is written small and low, as in print;
    // fitted like the others it came out as big as a kanji)
    const small = SMALL_KANA.test(c);
    // (round 12: a letter, a digit, ・ keep the size they have in their own box - fitted, a dot came out as big as a kanji)
    if (IN_BOX.test(c)) { for (const st of s) pts.push(st.map(([x, y]) => [+(50 + (x - 54.5) * 0.9 + dx).toFixed(1), +(50 + (y - 54.5) * 0.9).toFixed(1)])); return; }
    for (const st of fittedPoints(s, small ? 40 : REPEAT.test(c) ? 46 : 68)) pts.push(st.map(([x, y]) => [+(x + dx).toFixed(1), small ? +(y + 13).toFixed(1) : y]));
  });
  return { pts, glyphs, cells: chars.length };
}

/** 0.9.9.9.9.9 (round 11): the small kana (ゃ ゅ ょ っ, ァ ィ …), drawn smaller and lower in a word */
export const SMALL_KANA = /^[ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰ-ㇿ]$/u;

/** 0.9.9.9.9.9 (round 12): drawn at the size they have in their own box (letters, digits, marks), and the kana's repeat marks */
const IN_BOX = /^[A-Za-z0-9Ａ-Ｚａ-ｚ０-９・、。]$/u;
const REPEAT = /^[ゝゞヽヾ]$/u;

/** a word's meaning short enough for the lock screen: its first sense (and the next, when that one is short) */
export function shortMeaning(m: string): string {
  const parts = m.split(';').map((x) => x.trim()).filter(Boolean);
  const first = parts[0] ?? '';
  const out = first.length <= 14 && parts[1] ? `${first}, ${parts[1]}` : first;
  return out.length > 40 ? `${out.slice(0, 39).trimEnd()}…` : out;
}

/**
 * 0.9.9.9.9.9 (round 8, the owner: "i selected all spells on my lock screen, but the same 10 keep appearing for the 3rd day, it
 * should show the new 10 from my deck the next day"): a deck's words were its first ten in order - the ones being learned,
 * then the ones due soonest - and a word not studied yet has no due day, so the order never moved and the same ten came back
 * every day. Now each day has its own: the next words in that order that haven't had a day yet; once every word has had one,
 * it goes round again. The days planned are kept (on the phone, with the choice), so a day's words stay the same however
 * often they are sent - and an app that keeps the days ahead changes them at midnight without the game being opened.
 */
export interface DayPlan {
  /** the words that have had their day, this time round */
  seen: string[];
  /** the days planned: [day, its words] */
  plan: Array<[number, string[]]>;
  /** what they were planned for (the decks and how many a day): another choice plans again */
  key: string;
}
export function planDays<W extends { kanji: string }>(words: readonly W[], count: number, today: number, days: number, key: string, kept?: Partial<DayPlan>): { days: Array<[number, W[]]>; keep: DayPlan } {
  let seen = new Set(kept?.seen ?? []);
  // (the days gone by had their words, whatever was chosen since)
  for (const [d, ws] of kept?.plan ?? []) if (d < today) for (const w of ws) seen.add(w);
  const old = kept?.key === key ? kept.plan ?? [] : [];
  const byWord = new Map(words.map((w) => [w.kanji, w]));
  const planned = new Set<string>(), out: Array<[number, W[]]> = [];
  for (let d = today; d < today + days; d++) {
    // (a day already planned keeps its words, those still in the decks)
    // (as they were - a word on two days of it came round again)
    const day = (old.find(([x]) => x === d)?.[1] ?? []).map((k) => byWord.get(k)).filter((w): w is W => !!w).slice(0, count);
    for (const w of day) planned.add(w.kanji);
    while (day.length < count) {
      let next = words.find((w) => !seen.has(w.kanji) && !planned.has(w.kanji));
      if (!next && (seen.size > 0 || planned.size > day.length)) {
        // every word has had its day: round again (not with the ones this day has already)
        seen = new Set();
        planned.clear();
        for (const w of day) planned.add(w.kanji);
        next = words.find((w) => !planned.has(w.kanji));
      }
      if (!next) break;
      day.push(next);
      planned.add(next.kanji);
    }
    out.push([d, day]);
  }
  return { days: out, keep: { seen: [...seen], plan: out.map(([d, ws]) => [d, ws.map((w) => w.kanji)]), key } };
}

/**
 * 0.9.9.9.9.9 (round 9, the owner: "in todays words in lock screen settings menu, there should be an update button if you want
 * 10 new words, you should be able to update them any time"): New words - today's count as had, and today and the days after
 * it are planned again, so the next words in the deck's order take today's place (the days gone by stay as they were). Give
 * what comes back to planDays as `kept`.
 */
export function newWordsToday(kept: Partial<DayPlan> | undefined, today: number, todays: readonly string[], key: string): DayPlan {
  const seen = new Set(kept?.seen ?? []);
  for (const w of todays) seen.add(w);
  return { seen: [...seen], plan: (kept?.plan ?? []).filter(([d]) => d < today), key };
}

/**
 * 0.9.9.9.9.9 (round 10, the owner: "it feels like it shows only new ones … it shouldnt matter whether its new, learning, learned
 * or mastered, it should show random 10, oh in fact you should be able to multi select the words, like should they be new,
 * learning, learned or mastered"): where a word stands - new, being learned, learned, or mastered (three weeks between reviews,
 * as Progress counts it, ProgressService's MASTERED_DAYS) - and the decks' words in a random order of their own (the same
 * order every time for one seed, so a day's words don't change each time they're sent).
 */
export const WORD_KINDS = ['new', 'learning', 'learned', 'mastered'] as const;
export type WordKind = (typeof WORD_KINDS)[number];
export function wordKind(w: { state: string; intervalDays?: number }): WordKind {
  if (w.state === 'new') return 'new';
  if (w.state === 'review') return (w.intervalDays ?? 0) >= 21 ? 'mastered' : 'learned';
  return 'learning'; // (learning, relearning)
}
/** the words, shuffled by `seed` (FNV-1a of the seed and the word: a word added later finds its own place) */
export function seededOrder<W extends { kanji: string }>(words: readonly W[], seed: number): W[] {
  const hash = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };
  return words.map((w) => [hash(`${seed}|${w.kanji}`), w] as const).sort((a, b) => a[0] - b[0] || (a[1].kanji < b[1].kanji ? -1 : 1)).map(([, w]) => w);
}

/**
 * 0.9.9.9.9.9 (round 9, the owner: "if i pick onomatopoeia in lock screen, it says this deck has no kanji, which is weird"): which
 * of a deck's words go on the phone. A deck with kanji words gives those (it is "Kanji on your lock screen"); a deck with none
 * - Onomatopoeia, all kana, or a deck of your own kana words - gives its kana words, written the same way (hiragana stroke by
 * stroke, katakana as letters of light).
 */
const HAN_W = /\p{Script=Han}/u;
const JA_ONLY = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々〆ヶ]+$/u;
export function phoneWords<W extends { kanji: string }>(words: readonly W[]): W[] {
  const fits = words.filter((w) => !!w.kanji && [...w.kanji].length <= WORD_CELLS);
  const han = fits.filter((w) => HAN_W.test(w.kanji));
  return han.length ? han : fits.filter((w) => JA_ONLY.test(w.kanji));
}
