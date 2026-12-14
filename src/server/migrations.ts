// 0.9.9.9.6.3: one-off changes to the data, each done once (a mark in the account's unlocks says it's done).
import type { Store, UserPatch, UserRecord } from './db/Store';
import { playerDay } from './study/ProgressService';
import { CHARACTER_DEFS, characterOf, characterUnlocked, DAILY_LEAGUES, leagueBest, leaguePassed, levelOf } from '../shared/progress';
import { PROMOTE_AT } from './study/DailyService';

/** the game's owner (the admin account, "FrenZyy"): whose test data the one-off fixes are for */
export const isOwner = (u: UserRecord) => u.role === 'admin' && (u.username.toLowerCase() === 'admin' || [u.username, u.nickname ?? ''].some((n) => n.trim().toLowerCase() === 'frenzyy'));

const OWNER_TEST_0963 = 'mig:0.9.9.9.6.3-owner';
const REWARDS_09995 = 'mig:0.9.9.9.9.5-rewards';
const REACHED_099999 = 'mig:0.9.9.9.9.9-7-reached';

/**
 * 0.9.9.9.6.3, asked by the owner: a 20-day streak to see the new weekly flames in the game, and the win/loss record
 * wiped (about 120 forfeits during test sessions). Once — the next restart leaves it alone.
 */
export async function runMigrations(store: Store, now = Date.now()) {
  for (const u of await store.list()) {
    if (!isOwner(u) || (u.unlocks ?? []).includes(OWNER_TEST_0963)) continue;
    const today = playerDay(u, now);
    await store.update(u.id, {
      streak: 20, streakDay: today, bestStreak: Math.max(u.bestStreak ?? 0, 20),
      wins: 0, losses: 0,
      unlocks: [...(u.unlocks ?? []), OWNER_TEST_0963],
    });
    console.log(`[migrations] ${u.username}: a 20-day streak, wins and losses reset (0.9.9.9.6.3)`);
  }
  // 0.9.9.9.9.5: characters come with levels now and the swords with the leagues — what anyone already earned stays
  // theirs: a character whose league they passed ("own:char:<id>"), a sword whose old level they reached ("staff:<id>")
  const OLD_CHAR_LEAGUE: Record<string, string> = { knight: 'N5', witch: 'N3', wizard: 'N2' };
  const OLD_SWORD_LEVEL: Record<string, number> = { iron: 3, longsword: 6, saber: 10, katana: 15, dragonfang: 20 };
  for (const u of await store.list()) {
    const un = u.unlocks ?? [];
    if (un.includes(REWARDS_09995)) continue;
    const add = [
      ...Object.entries(OLD_CHAR_LEAGUE).filter(([, l]) => leaguePassed(l, un)).map(([c]) => `own:char:${c}`),
      ...Object.entries(OLD_SWORD_LEVEL).filter(([, lv]) => levelOf(u.xp) >= lv).map(([s]) => `staff:${s}`),
    ].filter((x) => !un.includes(x));
    await store.update(u.id, { unlocks: [...un, ...add, REWARDS_09995] });
    if (add.length) console.log(`[migrations] ${u.username}: kept ${add.join(', ')} (0.9.9.9.9.5)`);
  }
  // 0.9.9.9.9.9 (round 7, the owner: "if you get demoted, your rewards should not be taken back"): the highest Daily league each
  // player ever reached — one they played in, or the one above a league they scored 7/10 in — kept as "dreached:<league>"
  // (a league's rewards were read off the league you are in now, so round 6's demotions took them away). Once.
  if (!(await store.getValue(REACHED_099999))) {
    const best = new Map<string, number>();
    for (const r of await store.dailyLeagues()) {
      const i = DAILY_LEAGUES.indexOf(r.league as never);
      if (i < 0) continue;
      const up = r.best >= PROMOTE_AT ? Math.min(i + 1, DAILY_LEAGUES.length - 1) : i;
      best.set(r.userId, Math.max(best.get(r.userId) ?? 0, up));
    }
    for (const [id, b] of best) {
      const u = await store.findById(id);
      if (!u || b <= leagueBest(u.unlocks)) continue;
      await store.update(id, { unlocks: [...(u.unlocks ?? []).filter((x) => !x.startsWith('dreached:')), `dreached:${DAILY_LEAGUES[b]}`] });
      console.log(`[migrations] ${u.username}: reached the ${DAILY_LEAGUES[b]} league before - its rewards are theirs again (0.9.9.9.9.9 round 7)`);
    }
    await store.setValue(REACHED_099999, '1');
  }
  // 0.9.9.9.6.4: a character worn without having earned it goes back to the Goblin (admins keep theirs: they can wear
  // anything). (round 7: a league border is never taken off any more — a league's rewards stay yours once reached)
  for (const u of await store.list()) {
    if (u.role === 'admin') continue;
    const patch: UserPatch = {};
    const c = characterOf(u.unlocks);
    if (CHARACTER_DEFS.some((d) => d.id === c && d.level > 0) && !characterUnlocked(c, (await store.findById(u.id))?.unlocks ?? u.unlocks, u.xp)) patch.unlocks = (u.unlocks ?? []).filter((x) => x !== `char:${c}`);
    if (Object.keys(patch).length) { await store.update(u.id, patch); console.log(`[migrations] ${u.username}: a league reward not yet earned taken off (0.9.9.9.6.4)`); }
  }
}
