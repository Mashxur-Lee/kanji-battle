// 0.9.9.9.9.9 (round 14): keys, chests and the day's tasks, the way a player meets them - the welcome keys, ten chests, an empty
// purse, a task done and its key taken.
import { expect, test } from '@playwright/test';
import { lessonsOf } from '../src/shared/grammarlessons';
import { api, closeDialogs, openPage, signedIn, watchErrors } from './helpers';

test('the welcome keys open ten chests; what came out is kept, and with no keys left the game says where keys come from', async ({ page }) => {
  const errors = watchErrors(page);
  const { token } = await signedIn(page, { news: true });
  await expect(page.locator('#purse .pu-keys b')).toHaveText('0');
  // "You received": at the menu, after "Confirm your email" is closed; its one button brings the keys (round 15)
  await expect.poll(() => page.evaluate(() => {
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]:not(.news-got)')) d.close();
    return !!document.querySelector('.news-got[open]');
  }), { timeout: 15_000 }).toBe(true);
  await expect(page.locator('.news-got button')).toHaveCount(1);
  await page.locator('.news-got button').click();
  await expect(page.locator('#purse .pu-keys b')).toHaveText('10');
  await openPage(page, 'conveneBtn', 'convene');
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

test('a grammar lesson passed: its points show in the day\'s tasks, and the reward of the first milestone is taken once', async ({ page }) => {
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

// (round 15, the owner: "it should show the obtained items in order, once at a time, you press anywhere for next item, there will still be a skip button")
test('ten chests: what came out is shown one at a time, in order; Skip goes to all ten', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  const { token } = await signedIn(page);
  await openPage(page, 'conveneBtn', 'convene');
  await page.locator('#convene .cv-pull.n10').click();
  const one = page.locator('.pull-show .pr-one'), at = one.locator('.po-tap b');
  await expect(at).toHaveText('1 / 10', { timeout: 90_000 });
  const order = (await api<{ log: { prize: { rarity: number } }[] }>(page, token, 'GET', '/api/gacha/log')).json.log.reverse().map((x) => x.prize.rarity);
  for (let i = 1; i <= 3; i++) {
    await expect(at).toHaveText(`${i} / 10`);
    await expect(one).toHaveClass(new RegExp(`\\br${order[i - 1]}\\b`));
    await page.waitForTimeout(400);
    await one.locator('.po-tap').click();
  }
  await expect(at).toHaveText('4 / 10');
  await page.locator('.pull-show .ps-skip').click();
  await expect(page.locator('.pr-all .pr-card')).toHaveCount(10);
  await page.locator('.pr-all .pr-ok').click();
  await expect(page.locator('.pull-show')).toHaveCount(0);
  expect(errors).toEqual([]);
});

// (round 15: "if you exceed 100 it should keep adding it, like 150/100 or 200/100", and no Claim button: any reward reached takes them all)
test('the day\'s tasks all done: 200 / 100, and one reward pressed takes the four', async ({ page }) => {
  const errors = watchErrors(page), asked: string[] = [];
  await signedIn(page);
  const done = (o: unknown): unknown => { if (o && typeof o === 'object') { const x = o as { tasks?: { points?: number; value: number; target: number }[] }; if (Array.isArray(x.tasks) && x.tasks[0]?.points) for (const t of x.tasks) t.value = t.target; for (const v of Object.values(o)) done(v); } return o; };
  let me: { profile?: { purse?: { claimed: number[] } } } = {};
  await page.route(/\/api\/me\?/, async (r) => { const x = await r.fetch(); me = done(await x.json()) as typeof me; await r.fulfill({ response: x, json: me }); });
  await page.route('**/api/dailies/claim', async (r) => { asked.push(r.request().postData() ?? ''); const p = structuredClone(me.profile!); p.purse!.claimed = [25, 50, 75, 100]; await r.fulfill({ json: { got: {}, profile: p } }); });
  await page.reload();
  await closeDialogs(page, 1500);
  await page.locator('#streakTopBtn').click();
  await expect(page.locator('#tasksTop .dt-points')).toContainText('200/ 100');
  await expect(page.locator('#tasksTop .dt-ms.can')).toHaveCount(4);
  const size = () => page.locator('#tasksDialog').evaluate((d) => [(d as HTMLElement).offsetWidth, (d as HTMLElement).offsetHeight]), before = await size();
  await page.locator('#tasksTop .dt-ms[data-at="50"]').click();
  await expect(page.locator('#tasksTop .dt-ms.got')).toHaveCount(4);
  expect(asked).toHaveLength(1); expect(asked[0]).not.toContain('"at"');
  expect(await size(), 'nothing moves').toEqual(before);
  expect(errors).toEqual([]);
});
