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
