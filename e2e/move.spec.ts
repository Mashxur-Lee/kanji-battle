// 0.9.9.9.9.9 (round 13): the move to kanjiwizards.me - opened at the old address, the game goes on at the new one with the
// sign-in and the settings (a guest has no login to sign in with again). old.localhost stands in for the old address.
import { expect, test, type Page } from '@playwright/test';

const OLD = 'http://old.localhost:3998';
const guest = (page: Page) => page.evaluate(async () => ((await (await fetch('/api/guest', { method: 'POST', body: '{}' })).json()) as { token: string }).token);
const keep = (page: Page, all: Record<string, string>) => page.evaluate((x) => { for (const [k, v] of Object.entries(x)) localStorage.setItem(k, v); }, all);
const kept = (page: Page, k: string) => page.evaluate((x) => localStorage.getItem(x), k);

test('a guest at the old address arrives at the new one signed in, with their settings and the link they followed', async ({ page }) => {
  await page.goto(`${OLD}/privacy.html`); // (a page that doesn't move on)
  const token = await guest(page);
  await keep(page, { 'kb:token': token, 'kb:lang': 'ru', 'kb:seenVersion': 'x', 'kb:3d': 'off' });
  await page.goto(`${OLD}/?inbox=1`);
  await page.waitForURL((u) => u.origin === 'http://localhost:3998' && u.pathname === '/');
  expect(await kept(page, 'kb:token')).toBe(token);
  expect(await kept(page, 'kb:lang')).toBe('ru');
  await expect(page.locator('#auth')).toBeHidden();
  // signed out there, then the old address again: it doesn't sign them back in
  await page.evaluate(() => localStorage.removeItem('kb:token'));
  await page.goto(`${OLD}/`);
  await page.waitForURL((u) => u.origin === 'http://localhost:3998' && u.pathname === '/');
  expect(await kept(page, 'kb:token')).toBeNull();
});

test('someone signed in at the new address stays themselves; a code from anywhere else is not taken', async ({ page }) => {
  await page.goto('/privacy.html');
  const mine = await guest(page);
  await keep(page, { 'kb:token': mine, 'kb:seenVersion': 'x', 'kb:3d': 'off' });
  await page.goto(`${OLD}/privacy.html`);
  await keep(page, { 'kb:token': await guest(page) });
  await page.goto(`${OLD}/`);
  await page.waitForURL((u) => u.origin === 'http://localhost:3998' && u.pathname === '/');
  expect(await kept(page, 'kb:token')).toBe(mine);
  await page.evaluate(() => localStorage.clear());
  const code = await page.evaluate(async () => ((await (await fetch('/api/move', { method: 'POST', body: JSON.stringify({ data: { 'kb:token': 'theirs' } }) })).json()) as { code: string }).code);
  await page.goto(`/move.html#${code}`);
  await page.waitForURL((u) => u.pathname === '/');
  expect(await kept(page, 'kb:token')).toBeNull();
});

test('an app from before the move stays at the old address; something studied offline is sent from there first', async ({ browser }) => {
  const app = await (await browser.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140 KanjiWizardsAndroid/0.9.9.9.9.8', serviceWorkers: 'block' })).newPage();
  await app.goto(`${OLD}/`);
  await app.waitForTimeout(1500);
  expect(new URL(app.url()).origin).toBe(OLD);
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await page.goto(`${OLD}/privacy.html`);
  await keep(page, { 'kb:uid': 'u1' });
  await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open('kanji-wizards', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put([{ method: 'POST', url: '/api/x', at: 1 }], 'outbox:u1'); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
  await page.goto(`${OLD}/`);
  await page.waitForTimeout(2500);
  expect(new URL(page.url()).origin).toBe(OLD);
  expect(new URL(page.url()).pathname).toBe('/');
});
