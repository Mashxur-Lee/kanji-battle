// 0.9.9.9.9.9 (round 14): keys, chests and the day's tasks, the way a player meets them - the welcome keys, ten chests, an empty
// purse, a task done and its key taken.
import { expect, test } from '@playwright/test';
import { lessonsOf } from '../src/shared/grammarlessons';
import { api, closeDialogs, openPage, signedIn, watchErrors } from './helpers';

test('the welcome keys open ten chests; what came out is kept, and with no keys left the game says where keys come from', async ({ page }) => {
  const errors = watchErrors(page);
  const { token } = await signedIn(page, { news: true });
  await expect(page.locator('#purse .pu-keys b')).toHaveText('10');
  // "You received": at the menu, after "Confirm your email" is closed, and one press from the chests
  await expect.poll(() => page.evaluate(() => {
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]:not(.news-got)')) d.close();
    return !!document.querySelector('.news-got[open]');
  }), { timeout: 15_000 }).toBe(true);
  await page.locator('.news-got .big.alt').click();
  await expect(page.locator('#convene')).toBeVisible();
  await page.locator('#convene .cv-pull.n10').click();
  await page.locator('.pull-show .ps-skip').click();
  await expect(page.locator('.pr-all .pr-card')).toHaveCount(10);
  await page.locator('.pr-all .pr-ok').click();
  await expect(page.locator('.pull-show')).toHaveCount(0);
  await expect(page.locator('#purse .pu-keys b')).toHaveText('0');
  // the server's word for it: ten in the history, and an eleventh is refused
  const log = await api<{ log: { prize: { rarity: number } }[] }>(page, token, 'GET', '/api/gacha/log');
  expect(log.json.log).toHaveLength(10);
  expect(log.json.log.some((x) => x.prize.rarity >= 4), 'ten chests always hold a 4-star weapon or better').toBe(true);
  expect((await api(page, token, 'POST', '/api/gacha/pull', { banner: 'staff', n: 1 })).status).toBe(409);
  await page.locator('#convene .cv-pull.n1').click();
  await expect(page.locator('.need-keys')).toBeVisible();
  await closeDialogs(page);
  await page.reload();
  await expect(page.locator('#purse .pu-keys b')).toHaveText('0');
  expect(errors).toEqual([]);
});

test('a grammar lesson passed: its points show in the day\'s tasks, and the key of the first milestone is taken once', async ({ page }) => {
  const errors = watchErrors(page);
  const { token } = await signedIn(page);
  const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  expect((await api<{ ok: boolean }>(page, token, 'POST', '/api/grammar/pass', { id: lessonsOf('N5')[0].points[0].id, right: 9, today })).json.ok).toBe(true);
  await page.reload();
  await closeDialogs(page, 1500);
  await page.locator('#streakTopBtn').click();
  await expect(page.locator('#tasksDialog')).toBeVisible();
  await page.locator('#tasksTop .dt-ms[data-at="25"].can').click();
  await expect(page.locator('#tasksTop .dt-ms[data-at="25"]')).toHaveClass(/got/);
  await expect(page.locator('#purse .pu-keys b')).toHaveText('11');
  expect((await api(page, token, 'POST', '/api/dailies/claim', { at: 25 })).status).toBeGreaterThanOrEqual(400);
  expect(errors).toEqual([]);
});

test('Convene and the Shop open from the menu and go back to it', async ({ page }) => {
  const errors = watchErrors(page);
  await signedIn(page);
  for (const [button, screen] of [['conveneBtn', 'convene'], ['shopBtn', 'shop']]) {
    await openPage(page, button, screen);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${screen} is no wider than the screen`).toBeLessThanOrEqual(0);
    await page.evaluate((id) => document.getElementById(id)!.click(), `${screen}Back`);
    await expect(page.locator('#menu')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
