// 0.9.9.9.9.9 (round 14): `npx tsx scripts/convene-pics.mts` draws the pictures of Convene, the shop and Customize from the game's own
// weapon models, with the installed Chrome:
//   public/convene/weapons.webp          every weapon and colour (the order of STAFFS, WEAPON_COLS in a row, 192 px each: client/purse.ts)
//   public/convene/w/<id>.webp           each of them large, for the moment it comes out of a chest
//   public/convene/{staff,sword,book}.webp   the banners' artwork
//   public/convene/{key,coin,xp}.webp    the key, the coin and the XP star
// Run it after changing a weapon (staffs3d.ts, swords3d.ts, books3d.ts) or adding one. A picture of the owner's own can simply take a
// banner's place (a square with a see-through background).
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { STAFFS } from '../src/shared/progress';

const only = process.argv.slice(2);
const want = (x: string) => !only.length || only.includes(x);
const js = (await build({ entryPoints: ['scripts/convene/pics.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'warning' })).outputFiles[0].text;
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await br.newPage();
page.on('pageerror', (e) => console.error(String(e)));
await page.setContent('<!doctype html><body></body>');
await page.addScriptTag({ content: js });
type Pics = { sheet(ids: string[], size: number, cols: number): string; single(id: string, size: number): string; art(front: string, back: string[], colour: string, runes: string, S: number): string; icon(which: 'key' | 'coin' | 'xp', size: number): string };
const run = <A>(fn: (p: Pics, a: A) => string, a: A) => page.evaluate(`(${fn.toString()})(window.pics, ${JSON.stringify(a)})`) as Promise<string>;
mkdirSync('public/convene', { recursive: true });
const save = async (name: string, url: Promise<string>) => { const b = Buffer.from((await url).split(',')[1], 'base64'); writeFileSync(`public/convene/${name}.webp`, b); console.log(name, `${Math.round(b.length / 1024)} KB`); };

if (want('weapons')) await save('weapons', run((p, ids) => p.sheet(ids, 192, 10), STAFFS.map((s) => s.id)));
if (want('large')) { mkdirSync('public/convene/w', { recursive: true }); for (const s of STAFFS) await save(`w/${s.id}`, run((p, id) => p.single(id, 560), s.id)); }
const RUNES = { staff: '火水木金土風雷光闇星月天', sword: '剣刃斬閃切刀鋼勇心技体一', book: '書読語文字言詞典章句学知' };
if (want('staff')) await save('staff', run((p, r) => p.art('storm', ['tide', 'void'], '#a98bff', r, 1400), RUNES.staff));
if (want('sword')) await save('sword', run((p, r) => p.art('dragonfang', ['saber', 'katana'], '#82c6ff', r, 1400), RUNES.sword));
if (want('book')) await save('book', run((p, r) => p.art('heaventome', ['earthtome', 'stonetome'], '#ffd98a', r, 1400), RUNES.book));
if (want('icons')) for (const w of ['key', 'coin', 'xp'] as const) await save(w, run((p, x) => p.icon(x as 'key', 160), w));
await br.close();
