// 0.9.9.9.9.9 (round 15): `npx tsx scripts/shop-pics.mts <address of a local server>` takes the shop's small pictures (public/convene/shop/
// flame-*.webp and pose-*.webp) from the shop's own live view: a wizard in each fire, in each pose. It needs the installed Chrome and a
// local server (npm run dev) - it plays there as a new guest. Run it after changing a flame, a pose or the characters, and put REV in
// src/client/purse.ts one up.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { SHOP } from '../src/shared/gacha';

const at = process.argv[2] ?? 'http://localhost:3000', only = process.argv.slice(3), SIDE = 240;
if (!/^http:\/\/(localhost|127\.)/.test(at)) throw new Error('only a local server');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await br.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
const { token } = await (await fetch(`${at}/api/guest`, { method: 'POST', body: '{}' })).json() as { token: string };
await fetch(`${at}/api/me/tutorial`, { method: 'PUT', headers: { Authorization: `Bearer ${token}` } });
await ctx.addInitScript((t) => { localStorage.setItem('kb:token', t); localStorage.setItem('kb:seenVersion', 'x'); localStorage.setItem('kb:tasksNoticeOff', '1'); localStorage.setItem('kb:dictOffline', 'no'); localStorage.setItem('kw:pageTours', '["menu","shop"]'); }, token);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error(String(e)));
// (the model of the pictures: the Wizard with the first staff, in the castle - whatever the guest has)
await page.route('**/api/**', async (route) => {
  const r = await route.fetch().catch(() => null); if (!r) return route.abort();
  if (!r.headers()['content-type']?.includes('json')) return route.fulfill({ response: r });
  const j = await r.json(), p = j?.profile ?? (j?.user?.unlocks ? j.user : null);
  if (p) { p.unlocks = [...(p.unlocks ?? []).filter((x: string) => !x.startsWith('char:')), 'char:wizard']; p.background = 'castle'; }
  return route.fulfill({ response: r, json: j });
});
await page.goto(at); await sleep(6000);
const tidy = () => page.evaluate(() => { document.querySelectorAll<HTMLElement>('.ng-ok').forEach((b) => b.click()); document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close()); });
await tidy(); await sleep(1500); await tidy();
await page.evaluate(() => document.getElementById('shopBtn')!.click()); await sleep(9000); await tidy();
mkdirSync('public/convene/shop', { recursive: true });
for (const kind of ['flame', 'pose'] as const) {
  await page.evaluate((i) => (document.querySelectorAll('.sh-tab')[i] as HTMLElement).click(), kind === 'flame' ? 0 : 1); await sleep(2500);
  for (const it of SHOP.filter((x) => x.kind === kind && (!only.length || only.includes(x.id)))) {
    await page.evaluate((k) => (document.querySelector(`.sh-it[data-k="${k}"]`) as HTMLElement).click(), it.key); await sleep(3200);
    const b = (await page.locator('.sh-view').boundingBox())!, s = Math.min(b.width, b.height) * (kind === 'flame' ? 0.62 : 0.74);
    await page.addStyleTag({ content: 'body > *:not(main):not(#app) { visibility: hidden !important } .sh-head { visibility: hidden }' });
    const png = await page.screenshot({ clip: { x: b.x + b.width / 2 - s / 2, y: b.y + b.height * (kind === 'flame' ? 0.5 : 0.49) - s / 2, width: s, height: s } });
    const url = await page.evaluate(async ([src, n]) => { const i = new Image(); i.src = src as string; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = +n; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, +n, +n); return c.toDataURL('image/webp', 0.86); }, [`data:image/png;base64,${png.toString('base64')}`, SIDE] as const);
    const out = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`public/convene/shop/${kind}-${it.id}.webp`, out); console.log(kind, it.id, `${Math.round(out.length / 1024)} KB`);
  }
}
await br.close();
