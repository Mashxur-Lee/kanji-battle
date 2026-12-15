// 0.9.9.9.9.9 (round 12, the owner: "i feel like we have too many logos now, the main menu at the top is different, during
// loading screen its different and on the lock screen it shows a different one, we need to make 1 only. Carefully create a logo
// with professionalism and creativity"): the one logo, and everything drawn from it.
//
// 漢字 written with the game's own brush pen (src/shared/brush.ts), the roof (宀) of 字 a wizard's hat with one gold band, and
// WIZARDS set under it, edge to edge. All of it outlines: no font has to load.
//
// `npx tsx scripts/logo.mts` writes
//   public/index.html   the symbol #kwLogo (menu, sign-in, waking up: <svg class="kwlogo"><use href="#kwLogo"/></svg>) and the
//                       opening (#bootScreen), between the logo:… comments
//   src/shared/logo.ts  the same outlines for the lock screen's preview
//   public/icons/logo.svg, and with the installed Chrome the Android lock screen's res/drawable-nodpi/kw_logo.png
//   the app's icon, everywhere (the owner: "just use the games own logo, the new one that you made with the hat"): the web app,
//   the browser's tab, Windows, Android (it took over from scripts/build-icons.mjs)
// Run it after changing the brush or the logo. (It took over from scripts/boot-ink.mts.)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Recognizer } from '../src/server/handwriting/recognizer';
import { fittedPoints } from '../src/shared/lockword';
import { brushOutline, outlinePath, type Pt } from '../src/shared/brush';

const W = 8; // the brush's width in a character's 100 box (the kanji fill 84 of it)
const VIEW = [4, -20, 192, 137] as const; // the whole logo: 漢 in 0…100, 字 in 100…200, the hat above them, the letters under
const INK_H = 113; // of which the kanji and the hat
const rec = Recognizer.fromFile();
const f = (n: number, d = 1) => +n.toFixed(d);

// ── the pieces ──
const kan = fittedPoints(rec.strokes('漢')!, 84) as Pt[][];
// (子 stands a little lower and shorter than in 字, so the brim clears it)
const KO_TOP = 44;
const ko = (fittedPoints(rec.strokes('字')!, 84) as Pt[][]).slice(3).map((s) => s.map(([x, y]): Pt => [x + 100, 92 - (92 - y) * (92 - KO_TOP) / 60]));
const CROWN = 'M130.6 15.2C133.4 4.4 137.6 -5 144.6 -11.8C152 -18.8 164.6 -20.6 176.6 -12.6C169 -13.6 162.8 -11.4 160.4 -6C164.6 .4 167.4 7.6 169.4 14.8C156.6 18.4 143.2 18.6 130.6 15.2Z';
const BAND = 'M129.6 18.6C143 22.2 157.2 22 170.4 18.2L171.6 22.8C157.4 26.8 142.6 27 128.4 23.2Z';
const BRIM = 'M105.4 36.8C109.4 28.8 117 23.8 125.4 22.8C125.8 25 126.4 25.9 127.6 26.3C142 30.3 158.6 29.9 172.4 25.7C173.6 25.2 174.2 24.4 174.4 22.4C183 23.6 190.8 28.6 194.6 36.4C195.2 37.8 193.8 39 192.4 38.2C181.6 32.6 166.6 33.8 150 33.8C133.4 33.8 118.4 33 107.6 38.6C106.2 39.4 104.8 38.2 105.4 36.8Z';
// WIZARDS in Dela Gothic One (OFL), the letters spread from the 漢's left edge to the hat's right
const LETTERS = [
  'M17.23 103.80L18.60 111.72L19.51 103.80L23.78 103.80L21.44 116.50L16.06 116.50L14.87 109.41L13.49 116.50L8.35 116.50L6 103.80L10.27 103.80L11.16 111.62L12.56 103.80',
  'M48.45 103.80L48.45 107.28Q46.36 107.17 45.37 107.16L45.37 113.14Q46.38 113.12 48.45 113.02L48.45 116.50L38.28 116.50L38.28 113.02Q40.29 113.12 41.34 113.14L41.34 107.16Q40.29 107.17 38.28 107.28L38.28 103.80',
  'M68.75 113.05Q69.75 113.03 73.90 112.91Q74.42 112.89 75.12 112.86Q75.82 112.83 76.68 112.81Q76.56 113.63 76.53 114.45Q76.51 115.28 76.51 116.50L63.08 116.50L63.08 112.60Q64.05 112.06 65.18 111.26Q66.32 110.46 68.12 109.17Q69.80 107.94 70.56 107.42Q69.17 107.44 65.01 107.61Q63.57 107.68 63.08 107.70Q63.08 106.40 63.06 105.53Q63.03 104.65 62.94 103.80L76.51 103.80L76.51 107.72Q75.58 108.33 73.08 110.09Q70.28 112.09 68.75 113.05',
  'M107.45 116.50L102.92 116.50Q102.59 115.50 102.03 114L96.45 114L95.57 116.50L91.18 116.50L96.08 103.80L102.52 103.80L107.45 116.50M97.44 111.27L101.03 111.27Q100.37 109.43 99.67 107.59L99.25 106.45Q98.63 108.05 97.44 111.27',
  'M136.01 108.03Q136.01 109.55 135.26 110.60Q134.52 111.65 132.72 112.13Q132.93 112.41 133.01 112.56L135.85 116.50L131.09 116.50Q130.32 115.06 128.66 112.44L126.08 112.44L126.08 116.50L121.95 116.50Q122.09 113.11 122.09 110.15Q122.09 107.19 121.95 103.80L126.08 103.80L126.08 103.81L129.67 103.81Q133.21 103.81 134.61 104.95Q136.01 106.09 136.01 108.03M128.45 107.17L126.08 107.17L126.08 109.17L128.45 109.17Q129.93 109.17 130.69 109.07Q131.46 108.97 131.75 108.77Q132.05 108.55 132.05 108.15Q132.05 107.77 131.77 107.56Q131.49 107.35 130.72 107.26Q129.95 107.17 128.45 107.17',
  'M156.10 103.60Q159.39 103.60 161.30 104.40Q163.21 105.19 163.97 106.60Q164.73 108.01 164.73 110.06Q164.73 112 163.86 113.45Q162.98 114.91 161.23 115.70Q159.48 116.50 156.93 116.50Q155.37 116.50 153.76 116.50Q152.15 116.50 150.50 116.48Q150.64 113.03 150.64 110.06Q150.64 107.05 150.50 103.78Q152.59 103.60 156.10 103.60M154.88 113.02L157.42 113.02Q159.04 113.02 159.59 112.23Q160.13 111.44 160.13 110.06Q160.13 108.73 159.56 107.91Q158.99 107.08 157.42 107.08Q155.72 107.08 154.88 107.19',
  'M179.23 115Q179.82 114.10 180.22 113.33Q180.61 112.56 180.98 111.55Q182.22 112.27 183.87 112.67Q185.51 113.07 186.93 113.07Q188.38 113.07 188.98 112.82Q189.57 112.56 189.57 112.27Q189.57 111.20 186.32 111.20Q182.75 111.20 181.14 110.45Q179.53 109.71 179.53 108.05Q179.53 105.69 181.49 104.56Q183.45 103.44 186.58 103.44Q188.40 103.44 190.32 103.91Q192.23 104.37 193.77 105.18Q193.27 106.33 192.71 108Q192.60 108.34 192.53 108.52Q191.64 107.80 189.84 107.32Q188.03 106.84 186.65 106.84Q184.99 106.84 184.41 107.06Q183.83 107.28 183.83 107.70Q183.83 108.12 184.63 108.37Q185.43 108.63 186.93 108.63Q190.64 108.63 192.32 109.47Q194 110.32 194 112.07Q194 114.52 192.22 115.60Q190.43 116.67 186.81 116.67Q184.87 116.67 182.85 116.25Q180.84 115.82 179.23 115'
];
const shape = (s: Pt[]) => outlinePath(brushOutline(s, W), undefined, 1, 0.1);
const strokes = [...kan, ...ko];
const INK = strokes.map(shape).join(''), HAT = CROWN + BRIM, NAME = LETTERS.join('Z') + 'Z';

const body = (ink: string, gold: string) => `<path fill="${ink}" d="${INK}${HAT}${NAME}"/><path fill="${gold}" d="${BAND}"/>`;
const symbol = `<svg class="kwlogo-src" aria-hidden="true"><symbol id="kwLogo" viewBox="${VIEW.join(' ')}">${body('currentColor', 'var(--logo-gold, #ffd479)')}</symbol></svg>`;

// ── the opening ──
// (the owner: "i love the new loading screen … but it lags during the animation": it moved masks and dashes, which the page
// itself draws frame by frame - and the page is busy just then, reading 5 MB of game. Every part is now a picture that the
// graphics chip only slides, turns or fades (transform, opacity), so it runs on while the page works.)
// A stroke is uncovered along its own direction: a window slides in over it (.bs > i) while the stroke inside slides back as
// much (.bs > i > i), so it stands still and appears as the brush goes.
const STEP = 0.058, FIRST = 0.5;
const pct = (n: number, of: number) => `${f(n / of * 100, 2)}%`;
const ink = strokes.map((s, i) => {
  const poly = brushOutline(s, W), [a, b] = [s[0], s[s.length - 1]];
  const th = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(th), sn = Math.sin(th);
  const us = poly.map(([x, y]) => x * c + y * sn), vs = poly.map(([x, y]) => -x * sn + y * c);
  const u0 = Math.min(...us) - .6, u1 = Math.max(...us) + .6, v0 = Math.min(...vs) - .6, v1 = Math.max(...vs) + .6;
  const w = u1 - u0, h = v1 - v0, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, cx = um * c - vm * sn, cy = um * sn + vm * c, deg = f(th * 180 / Math.PI, 1);
  const box = `left:${pct(cx - w / 2 - VIEW[0], VIEW[2])};top:${pct(cy - h / 2 - VIEW[1], INK_H)};width:${pct(w, VIEW[2])};height:${pct(h, INK_H)};rotate:${deg}deg;--d:${f(FIRST + i * STEP, 3)}s;--t:${f(Math.min(.3, .14 + w * .0022), 2)}s`;
  return `<i class="bs" style="${box}"><i><i><svg viewBox="0 0 ${f(w, 2)} ${f(h, 2)}"><path transform="translate(${f(w / 2, 2)} ${f(h / 2, 2)}) rotate(${-deg}) translate(${f(-cx, 2)} ${f(-cy, 2)})" d="${shape(s)}"/></svg></i></i></i>`;
}).join('');
const inkBox = `${VIEW[0]} ${VIEW[1]} ${VIEW[2]} ${INK_H}`;
// (what moves is always a plain box with the drawing inside: Chrome doesn't hand a moving <svg> to the graphics chip)
const hat = `<i class="boot-hat"><svg viewBox="${inkBox}"><path d="${HAT}"/><path class="lg" d="${BAND}"/></svg></i>`;
const still = `<svg class="boot-glow" viewBox="${inkBox}"><path d="${INK}${HAT}"/><path class="lg" d="${BAND}"/></svg>`;
// the ring draws itself: two half rings, each turned out from behind the other half of its window
const half = (side: 'r' | 'l') => {
  const arc = side === 'r' ? 'M120 224A104 104 0 0 1 120 16' : 'M120 16A104 104 0 0 1 120 224';
  return `<i class="br-h ${side}"><i><svg viewBox="0 0 240 240"><path class="br-g2" d="${arc}"/><path class="br-g1" d="${arc}"/><path class="br-line" d="${arc}"/></svg></i></i>`;
};
const NB = [VIEW[0], 102, VIEW[2], 16] as const;
const name = LETTERS.map((d, i) => {
  const n = (d.match(/-?[\d.]+/g) ?? []).map(Number);
  // (x's of the outline: M, L, Q are pairs)
  const xs = n.filter((_, k) => k % 2 === 0), x0 = Math.min(...xs) - .4, x1 = Math.max(...xs) + .4;
  return `<i style="left:${pct(x0 - NB[0], NB[2])};width:${pct(x1 - x0, NB[2])};--i:${i}"><svg viewBox="${f(x0, 2)} ${NB[1]} ${f(x1 - x0, 2)} ${NB[3]}"><path d="${d}Z"/></svg></i>`;
}).join('');
const boot = `<div class="boot-stage" aria-hidden="true">
    <div class="boot-ring">${half('r')}${half('l')}<svg class="br-full" viewBox="0 0 240 240"><circle class="br-g2" cx="120" cy="120" r="104"/><circle class="br-g1" cx="120" cy="120" r="104"/><circle class="br-line" cx="120" cy="120" r="104"/></svg><i class="br-dash"><svg viewBox="0 0 240 240"><circle cx="120" cy="120" r="93"/></svg></i><i class="br-head"></i></div>
    <div class="boot-halo"></div>
    <div class="boot-ink">${ink}${hat}${still}</div>
  </div>
  <div class="boot-name" aria-hidden="true">${name}</div>`;

let page = readFileSync('public/index.html', 'utf8');
const put = (key: string, html: string) => {
  const a = `<!-- logo:${key} (scripts/logo.mts) -->`, b = `<!-- /logo:${key} -->`, i = page.indexOf(a), j = page.indexOf(b);
  if (i < 0 || j < i) throw new Error(`no ${a} … ${b} in index.html`);
  page = page.slice(0, i + a.length) + html + page.slice(j);
};
put('symbol', symbol); put('boot', boot);
writeFileSync('public/index.html', page);
writeFileSync('src/shared/logo.ts', `// written by scripts/logo.mts (0.9.9.9.9.9 round 12): the game's one logo as outlines - 漢字 with a wizard's hat, WIZARDS under it
export const LOGO_VIEW = [${VIEW.join(', ')}] as const;
export const LOGO_INK = '${INK}${HAT}${NAME}';
export const LOGO_GOLD = '${BAND}';
`);
const file = (inkCol: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW.join(' ')}" width="${VIEW[2] * 5}" height="${VIEW[3] * 5}">${body(inkCol, '#ffd479')}</svg>\n`;
writeFileSync('public/icons/logo.svg', file('#f7f3ff'));
console.log(`index.html: symbol ${symbol.length}, opening ${boot.length} characters`);

// ── the app's icon ── the logo on the opening's night; small ones (a browser's tab, the list of apps) the kanji and the hat alone
const NIGHT = '<defs><radialGradient id="n" cx="50%" cy="44%" r="72%"><stop offset="0" stop-color="#3d2a94"/><stop offset=".6" stop-color="#1f1656"/><stop offset="1" stop-color="#110c33"/></radialGradient></defs><rect width="512" height="512" fill="url(#n)"/>';
const GOLD = '#ffd479', WHITE = '#f7f3ff';
/** the logo `wide` of the icon's 512 across, in its middle; `letters` with WIZARDS under it */
const mark = (wide: number, letters: boolean) => {
  const h = letters ? VIEW[3] : INK_H, k = wide / VIEW[2];
  return `<g transform="translate(${f(256 - (VIEW[0] + VIEW[2] / 2) * k, 2)} ${f(256 - (VIEW[1] + h / 2) * k, 2)}) scale(${f(k, 4)})"><path fill="${WHITE}" d="${INK}${HAT}${letters ? NAME : ''}"/><path fill="${GOLD}" d="${BAND}"/></g>`;
};
const icon = (inner: string, cut = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${cut ? `<clipPath id="e">${cut}</clipPath><g clip-path="url(#e)">${inner}</g>` : inner}</svg>`;
const SQUARE = '<rect width="512" height="512" rx="112"/>', ROUND = '<circle cx="256" cy="256" r="256"/>';
const ICON = { square: icon(NIGHT + mark(404, true), SQUARE), full: icon(NIGHT + mark(404, true)), safe: icon(NIGHT + mark(332, true)), round: icon(NIGHT + mark(372, true), ROUND), tab: icon(NIGHT + mark(452, false), SQUARE) };
writeFileSync('assets/icon.svg', ICON.full + '\n');
writeFileSync('public/favicon.svg', ICON.tab + '\n');

try {
  const { chromium } = await import('playwright-core');
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  const png = async (art: string, w: number, h = w) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style>${art}`);
    return p.screenshot({ omitBackground: true });
  };
  const out = async (art: string, size: number, to: string) => writeFileSync(to, await png(art, size));
  const res = 'mobile/android/app/src/main/res';
  mkdirSync(`${res}/drawable-nodpi`, { recursive: true });
  writeFileSync(`${res}/drawable-nodpi/kw_logo.png`, await png(file(WHITE), VIEW[2] * 4, VIEW[3] * 4));

  mkdirSync('public/icons', { recursive: true }); mkdirSync('desktop/build', { recursive: true });
  await out(ICON.square, 192, 'public/icons/icon-192.png');
  await out(ICON.square, 512, 'public/icons/icon-512.png');
  await out(ICON.safe, 512, 'public/icons/maskable-512.png'); // (a launcher cuts its own shape out of it)
  await out(ICON.full, 180, 'public/icons/apple-touch-icon.png');
  await out(ICON.tab, 32, 'public/icons/favicon-32.png');
  await out(ICON.tab, 64, 'public/icons/favicon-64.png');
  // (an .ico is a list of pngs: its head, one entry each, then the pngs)
  const sizes = [16, 32, 48, 64], pics: Buffer[] = []; for (const n of sizes) pics.push(await png(ICON.tab, n));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let at = head.length;
  sizes.forEach((n, k) => { const e = 6 + 16 * k; head[e] = n; head[e + 1] = n; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(pics[k].length, e + 8); head.writeUInt32LE(at, e + 12); at += pics[k].length; });
  writeFileSync('public/favicon.ico', Buffer.concat([head, ...pics]));
  await out(ICON.square, 1024, 'desktop/build/icon.png');
  await out(ICON.square, 1024, 'desktop/icon.png');

  // Android: a round-cornered legacy icon, a round one, and an adaptive icon (Android 8+: the system cuts its own shape out of the
  // middle 72 of 108, and is sure to keep the middle 66) - the logo alone in front, the night's violet behind; the same logo in
  // one colour for Android 13's themed icons
  const front = icon(mark(512 * 55 / 108, true)), flat = front.replaceAll(GOLD, WHITE);
  for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    mkdirSync(`${res}/mipmap-${d}`, { recursive: true });
    await out(ICON.square, Math.round(48 * k), `${res}/mipmap-${d}/ic_launcher.png`);
    await out(ICON.round, Math.round(48 * k), `${res}/mipmap-${d}/ic_launcher_round.png`);
    await out(front, Math.round(108 * k), `${res}/mipmap-${d}/ic_launcher_foreground.png`);
    await out(flat, Math.round(108 * k), `${res}/mipmap-${d}/ic_launcher_flat.png`);
  }
  await out(ICON.square, 192, 'mobile/android/app/src/main/assets/icon.png');
  const adaptive = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/icon_bg" />\n    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n    <monochrome android:drawable="@mipmap/ic_launcher_flat" />\n</adaptive-icon>\n';
  mkdirSync(`${res}/mipmap-anydpi-v26`, { recursive: true });
  for (const n of ['ic_launcher', 'ic_launcher_round']) writeFileSync(`${res}/mipmap-anydpi-v26/${n}.xml`, adaptive);
  await b.close();
  console.log('icons and kw_logo.png drawn');
} catch (e) { console.warn('the pictures were not drawn again (no Chrome):', (e as Error).message); }
