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
    for (const st of fittedPoints(s, 68)) pts.push(st.map(([x, y]) => [+(x + dx).toFixed(1), y]));
  });
  return { pts, glyphs, cells: chars.length };
}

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
