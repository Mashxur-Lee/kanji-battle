// 0.9.9.9.9.9 (round 11): every character's strokes from KanjiVG, as points - for the lock screen, the kanji of the day,
// the stroke order and anything else that draws a character stroke by stroke.
//
// The owner: "the lockscreen kanji are now kinda weird, they are sometimes the old font, sometimes default pc font and
// sometimes new". The strokes came from the handwriting recogniser's reference patterns: 2,284 characters, every point
// some 20 units apart. A word with 騙, a katakana, a small ゅ or 々 had none, so the phone typed it in its own font; and
// the strokes it had were coarse (駆's curves were corners). KanjiVG (the patterns' own source) has 6,700 characters,
// kana and small kana and 々 and ー among them, each stroke a smooth curve.
//
//   gh release download r20260714 -R KanjiVG/kanjivg -p 'kanjivg-*.xml.gz'   (then gunzip it)
//   npx tsx scripts/kanjivg-strokes.mts <kanjivg-….xml>
//
// writes data/kanji-strokes.br: brotli of one line per character, "<char>\t<strokes as JSON>", each stroke a list of
// [x, y] points in KanjiVG's 109 box (its curves walked a unit at a time, then thinned to within 0.25 of them).
// KanjiVG by Ulrich Apel, CC BY-SA 3.0 (CREDITS.md).
import { readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

const src = process.argv[2];
if (!src) { console.error('usage: npx tsx scripts/kanjivg-strokes.mts <kanjivg.xml>'); process.exit(1); }
const xml = readFileSync(src, 'utf8');

type P = [number, number];

/** an SVG path's points: its lines and curves walked a unit at a time (KanjiVG uses M, C, S and their small forms) */
function walk(d: string): P[] {
  const toks = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const out: P[] = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx2 = 0, cy2 = 0, prev = '';
  const num = () => Number(toks[i++]);
  const push = (p: P) => { const l = out[out.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 1e-6) out.push(p); };
  const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    const len = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
    const n = Math.max(2, Math.ceil(len));
    for (let k = 1; k <= n; k++) {
      const t = k / n, u = 1 - t;
      push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    cx2 = x2; cy2 = y2; x = x3; y = y3;
  };
  const line = (nx: number, ny: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(nx - x, ny - y)));
    for (let k = 1; k <= n; k++) push([x + ((nx - x) * k) / n, y + ((ny - y) * k) / n]);
    x = nx; y = ny;
  };
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M': { x = num() + ox; y = num() + oy; sx = x; sy = y; push([x, y]); cmd = rel ? 'l' : 'L'; break; }
      case 'L': line(num() + ox, num() + oy); break;
      case 'H': line(num() + ox, y); break;
      case 'V': line(x, num() + oy); break;
      case 'C': { const a = [num() + ox, num() + oy, num() + ox, num() + oy, num() + ox, num() + oy] as const; cubic(...a); break; }
      case 'S': {
        const [rx, ry] = /^[CS]$/i.test(prev) ? [2 * x - cx2, 2 * y - cy2] : [x, y];
        const a = [num() + ox, num() + oy, num() + ox, num() + oy] as const;
        cubic(rx, ry, ...a);
        break;
      }
      case 'Z': line(sx, sy); break;
      default: throw new Error(`path command ${cmd} in ${d}`);
    }
    prev = cmd;
  }
  return out;
}

/** Ramer–Douglas–Peucker: the fewest points that stay within `eps` of the walked curve */
function thin(pts: P[], eps: number): P[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    let worst = -1, at = -1;
    for (let k = a + 1; k < b; k++) {
      // (round 12: a stroke that ends where it starts - the ゜ of ピ, an O - has no line between its ends: the distance from
      // the point itself. Every ゜ had come out as one dot)
      const dd = L < 1e-6 ? Math.hypot(pts[k][0] - ax, pts[k][1] - ay) : Math.abs((pts[k][0] - ax) * dy - (pts[k][1] - ay) * dx) / L;
      if (dd > worst) { worst = dd; at = k; }
    }
    if (worst > eps) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, k) => keep[k]);
}

const lines: string[] = [];
let strokesN = 0, pointsN = 0;
for (const m of xml.matchAll(/<kanji id="kvg:kanji_([0-9a-f]+)">([\s\S]*?)<\/kanji>/g)) {
  const ch = String.fromCodePoint(parseInt(m[1], 16));
  // (round 12: the Latin letters and the digits too - Ｔシャツ, ２０歳 on the lock screen; the signs under 0x80 are left out)
  if (ch.codePointAt(0)! < 0x80 && !/[0-9A-Za-z]/.test(ch)) continue;
  // the strokes in their order (s1, s2, … - the ids say it; document order is the same)
  const paths = [...m[2].matchAll(/<path id="kvg:[0-9a-f]+(?:-[A-Za-z]+)?-s(\d+)"[^>]*\sd="([^"]+)"/g)].sort((a, b) => Number(a[1]) - Number(b[1]));
  if (!paths.length) continue;
  const strokes = paths.map((p) => thin(walk(p[2]), 0.25).map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]));
  strokesN += strokes.length; pointsN += strokes.reduce((n, s) => n + s.length, 0);
  lines.push(`${ch}\t${JSON.stringify(strokes)}`);
}
const raw = Buffer.from(lines.join('\n'), 'utf8');
const br = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
writeFileSync(new URL('../data/kanji-strokes.br', import.meta.url), br);
console.log(`${lines.length} characters, ${strokesN} strokes, ${pointsN} points: ${(raw.length / 1e6).toFixed(2)} MB, ${(br.length / 1e6).toFixed(2)} MB packed`);
