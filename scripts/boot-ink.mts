// 0.9.9.9.9.9 (round 10): writes the opening's 漢字 into public/index.html (the <svg class="boot-ink"> in #bootScreen) - each
// stroke a brush-pen shape (src/shared/brush.ts) uncovered along its centre line by a mask, so it is written stroke by
// stroke as a brush writes it (style.css: .bk-m, .bk-s). Plain SVG and CSS: it moves before app.js has loaded.
// `npx tsx scripts/boot-ink.mts` after changing the brush.
import { readFileSync, writeFileSync } from 'node:fs';
import { Recognizer } from '../src/server/handwriting/recognizer';
import { fittedPoints } from '../src/shared/lockword';
import { brushOutline, brushTip, centrePath, outlinePath } from '../src/shared/brush';

const W = 8; // the brush's width in a character's 100 box (the kanji fill 84 of it)
const rec = Recognizer.fromFile();
const f = (n: number) => +n.toFixed(1);
let i = 0;
const masks: string[] = [];
const groups = ['漢', '字'].map((ch, k) => {
  const strokes = fittedPoints(rec.strokes(ch)!, 84);
  const shapes = strokes.map((s) => {
    const id = `bk${i}`;
    const tip = brushTip(s, W);
    masks.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120"><path class="bk-m" pathLength="1" style="--i:${i}" d="${centrePath(s, undefined, 1)}${tip ? ` L${f(tip[0])} ${f(tip[1])}` : ''}"/></mask>`);
    i++;
    return `<path class="bk-s" mask="url(#${id})" d="${outlinePath(brushOutline(s, W), undefined, 1, 0.12)}"/>`;
  }).join('');
  return `<g transform="translate(${k * 100} 0)">${shapes}</g>`;
});
// (a mask's coordinates are those of the shape that uses it, so 字's masks follow its group's move)
const svg = `<svg class="boot-ink" viewBox="0 0 200 100"><defs>${masks.join('')}</defs>${groups.join('')}</svg>`;
const page = readFileSync('public/index.html', 'utf8');
const a = page.indexOf('<svg class="boot-ink"'), b = page.indexOf('</svg>', a) + 6;
if (a < 0) throw new Error('no boot-ink in index.html');
writeFileSync('public/index.html', page.slice(0, a) + svg + page.slice(b));
console.log(`${i} strokes, ${svg.length} characters`);
