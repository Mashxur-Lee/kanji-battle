// 0.9.9.9.9.6 (round 7): learning, from start to finish — a grammar lesson passed and kept, study cards and their XP,
// a reload in the middle of a lesson, an answer pressed twice.
import { expect, test, type Page } from '@playwright/test';
import { plainJp } from '../src/shared/grammar';
import { drillOf, lessonsOf, quizSize } from '../src/shared/grammarlessons';
import { api, openPage, signedIn, watchErrors } from './helpers';

// (0.9.9.9.9.8 round 12: a lesson has two to four topics since round 10, three questions on each, and its steps go straight
// to the questions)
const firstLesson = () => lessonsOf('N5')[0];
/** the question on screen, found in the lesson's data — its right answer is the data's first choice */
async function rightAnswer(page: Page) {
  const shown = await page.locator('#grammarLesson .gr-q').first().evaluate((el) => { const c = el.cloneNode(true) as HTMLElement; c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent ?? ''; });
  // (0.9.9.9.9.9 round 3: a lesson's final questions are its drill - the same choices every time, the sentence says which)
  const drill = drillOf(firstLesson());
  if (drill) {
    const d = drill.questions.find((x) => plainJp(x.jp) === shown);
    expect(d, `question "${shown}" is in the lesson's drill`).toBeTruthy();
    return drill.choices[d!.answer];
  }
  const q = firstLesson().points.flatMap((g) => g.questions).find((x) => plainJp(x.jp) === shown);
  expect(q, `question "${shown}" is in the lesson`).toBeTruthy();
  return q!.options[0];
}

// (0.9.9.9.9.9 round 6: a level's lessons are an ink path - .gpath-node opens one, its row is .done once passed; the
// search still lists .gr-item)
test('a grammar lesson: read, answered right, passed — and still passed after a reload', async ({ page }) => {
  const errors = watchErrors(page);
  const { token } = await signedIn(page);
  await openPage(page, 'grammarBtn', 'grammar');
  const lesson = firstLesson(), first = lesson.points[0];
  await page.locator('.gpath-node').first().click();
  await expect(page.locator('#grammarLesson .gr-pattern')).toHaveText(first.pattern);
  await page.locator('#grammarLesson .gr-stepq .gr-stepbtn').click();
  const count = quizSize(lesson);
  for (let i = 0; i < count; i++) {
    const right = await rightAnswer(page);
    // (round 3: the choice that reads exactly so - a drill's short choices can sit inside longer ones: は in では)
    const opts = page.locator('#grammarLesson .gr-opt');
    const texts = await opts.allTextContents();
    expect(texts.map((x) => x.trim()), `"${right}" among the choices`).toContain(right);
    await opts.nth(texts.findIndex((x) => x.trim() === right)).click();
    await expect(page.locator('#grammarLesson .gr-opt.right')).toHaveCount(1);
    await page.locator('#grammarLesson .gr-next').click();
  }
  await expect(page.locator('.gr-result.pass')).toBeVisible();
  // kept on the account: the server says so, and the list shows it after a reload
  for (const g of lesson.points) await expect.poll(async () => (await api<{ passed: string[] }>(page, token, 'GET', '/api/grammar')).json?.passed ?? []).toContain(g.id);
  await page.reload();
  await openPage(page, 'grammarBtn', 'grammar');
  await expect(page.locator('.gpath-row').first()).toHaveClass(/done/);
  expect(errors).toEqual([]);
});

test('a reload in the middle of a lesson\'s questions: the game comes back, and the lesson is not counted as passed', async ({ page }) => {
  const errors = watchErrors(page);
  const { token } = await signedIn(page);
  await openPage(page, 'grammarBtn', 'grammar');
  await page.locator('.gpath-node').first().click();
  await page.locator('#grammarLesson .gr-stepq .gr-stepbtn').click();
  await page.locator('#grammarLesson .gr-opt').first().click();
  await page.reload();
  await expect(page.locator('#menu')).toBeVisible();
  const passed = (await api<{ passed: string[] }>(page, token, 'GET', '/api/grammar')).json?.passed ?? [];
  expect(passed).toEqual([]);
  expect(errors).toEqual([]);
});

test('study cards: new words a day set, a card answered, its XP counted once even if the answer is pressed twice', async ({ page }) => {
  const errors = watchErrors(page);
  const { token } = await signedIn(page);
  // five new N5 words a day (the API the Study page's − / + and Apply use)
  const set = await api(page, token, 'PUT', '/api/study/daily-levels', { levels: { N5: 5 } });
  expect(set.status).toBeLessThan(400);
  await page.reload();
  await openPage(page, 'studyBtn', 'study');
  await page.locator('#studyAll').click();
  await expect(page.locator('#review')).toBeVisible();
  await page.locator('#showAnswer').click();
  await expect(page.locator('#rateRow')).toBeVisible();
  await page.locator('#rateRow .rate.good').dblclick();
  // one answer: +5 XP (a card), not +10
  // (0.9.9.9.9.8 round 17: asked for the player's own day, as the game asks — after midnight here and before it in UTC the
  // server's day was yesterday's, and the card's XP, counted on the player's day, read 0)
  const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  await expect.poll(async () => (await api<{ studyXpToday?: number }>(page, token, 'GET', `/api/study?today=${today}`)).json?.studyXpToday ?? 0).toBe(5);
  expect(errors).toEqual([]);
});

test('grammar search: by romaji, by meaning, across every level; cleared, back to the level list', async ({ page }) => {
  const errors = watchErrors(page);
  await signedIn(page);
  await openPage(page, 'grammarBtn', 'grammar');
  const search = page.locator('#grammarSearch');
  await search.fill('nagara');
  await expect(page.locator('.gr-item', { hasText: 'ながら' }).first()).toBeVisible();
  await expect(page.locator('#grammarLevels')).toBeHidden();
  await search.fill('according to');
  await expect(page.locator('.gr-item', { hasText: 'によると' })).toHaveCount(1);
  await search.fill('');
  await expect(page.locator('#grammarLevels')).toBeVisible();
  expect(errors).toEqual([]);
});
