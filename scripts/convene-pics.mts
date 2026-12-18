// 0.9.9.9.9.9 (round 14): `npx tsx scripts/convene-pics.mts` draws the pictures of Convene, the shop and Customize from the game's own
// weapon models, with the installed Chrome:
//   public/convene/weapons.webp          every weapon and colour (the order of STAFFS, WEAPON_COLS in a row, 192 px each: client/purse.ts)
//   public/convene/w/<id>.webp           each of them large, for the moment it comes out of a chest
//   public/convene/room-{staff,sword,book}{,-p,-s}.webp   the banners' places in the wizard's tower (whole, for a phone, for the list): `rooms <folder>` takes
//                                        them from what Blender rendered there (scripts/chest/room.py … banner 2160 320)
//   public/convene/{key,coin,xp}.webp    the key, the coin and the XP star
// Run it after changing a weapon (staffs3d.ts, swords3d.ts, books3d.ts) or adding one. A picture of the owner's own can simply take a
// room's place.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
type Pics = { sheet(ids: string[], size: number, cols: number): string; single(id: string, size: number): string; icon(which: 'key' | 'coin' | 'xp', size: number): string };
const run = <A>(fn: (p: Pics, a: A) => string, a: A) => page.evaluate(`(${fn.toString()})(window.pics, ${JSON.stringify(a)})`) as Promise<string>;
mkdirSync('public/convene', { recursive: true });
const save = async (name: string, url: Promise<string>) => { const b = Buffer.from((await url).split(',')[1], 'base64'); writeFileSync(`public/convene/${name}.webp`, b); console.log(name, `${Math.round(b.length / 1024)} KB`); };

if (want('weapons')) await save('weapons', run((p, ids) => p.sheet(ids, 192, 10), STAFFS.map((s) => s.id)));
if (want('large')) { mkdirSync('public/convene/w', { recursive: true }); for (const s of STAFFS) await save(`w/${s.id}`, run((p, id) => p.single(id, 900), s.id)); }
// (the weapon hangs at 30% from the left: a phone gets the part round it, the list a narrow strip)
if (only.includes('rooms')) for (const k of ['staff', 'sword', 'book']) {
  const src = `data:image/png;base64,${readFileSync(`${only[only.indexOf('rooms') + 1]}/banner-${k}.png`).toString('base64')}`;
  for (const [tag, x, y, w, h, W, q] of [['', 0, 0, 1, 1, 2160, 0.82], ['-p', 0, 0, 0.62, 1, 1100, 0.8], ['-s', 0.04, 0.2, 0.56, 0.36, 440, 0.82]] as const)
    await save(`room-${k}${tag}`, page.evaluate(async ([src, x, y, w, h, W, q]) => {
      const i = new Image(); i.src = src as string; await i.decode(); const [X, Y, A, B] = [+x * i.width, +y * i.height, +w * i.width, +h * i.height], c = document.createElement('canvas'); c.width = +W; c.height = Math.round(+W * B / A);
      const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(i, X, Y, A, B, 0, 0, c.width, c.height); return c.toDataURL('image/webp', +q);
    }, [src, x, y, w, h, W, q]));
}
if (want('icons')) for (const w of ['key', 'coin', 'xp'] as const) await save(w, run((p, x) => p.icon(x as 'key', 160), w));
await br.close();
