// 0.9.9.9.9.9 (round 14): keys, coins, chests and the shop, on the server - the game only asks and shows. Every change of a purse goes
// through the store's changeWallet, which holds it until the change is done: a chest is paid for once, whatever is pressed twice.
import { addRewards, dayIn, dayPoints, isBanner, LOG_MAX, newWallet, openChest, openMilestones, ownsItem, prizeCode, PULL_COST, SHOP, walletOf, type DailyTaskState, type News, type Prize, type Purse, type Reward, type Wallet } from '../../shared/gacha';
import { DAILY_LEAGUES, LEAGUE_KEYS, leagueReached, type WeaponKind } from '../../shared/progress';
import type { Store, UserRecord } from '../db/Store';
import { now } from '../now';

export class WalletError extends Error { constructor(message: string, readonly status = 400) { super(message); } }
/** keys and coins for everyone who had an account then (the admin's "To everyone") */
interface Gift { id: string; at: number; keys: number; coins: number }
const GIFTS = 'gifts', NEWS_MAX = 12, GRANT_MAX = 100_000;

export class WalletService {
  private giftList: Gift[] | null = null;
  /** something arrived for this player while they play: the game fetches their profile again (index.ts: over the live connection) */
  onNews: (userId: string) => void = () => {};
  constructor(private readonly store: Store, private readonly rng: () => number = Math.random) {}

  private news(w: Wallet, n: News) { w.news = [...w.news, n].slice(-NEWS_MAX); }
  private credit(w: Wallet, r: Reward) { w.keys += r.keys ?? 0; w.coins += r.coins ?? 0; }
  private async xp(userId: string, day: string, n: number) {
    if (!n) return;
    await this.store.addXp(userId, n);
    await this.store.addActivity(userId, day, { xp: n });
  }
  private async gifts(): Promise<Gift[]> {
    if (!this.giftList) { try { const v = JSON.parse((await this.store.getValue(GIFTS)) ?? '[]'); this.giftList = Array.isArray(v) ? v : []; } catch { this.giftList = []; } }
    return this.giftList!;
  }

  /**
   * The player is here on \`day\`: a new purse gets its welcome keys; a day that ended pays the milestones nobody pressed; leagues reached
   * and gifts to everyone are paid. Nothing to do (most calls): nothing is written.
   */
  async visit(u: UserRecord, day: string, tasksOn: (day: string, w: Wallet) => Promise<DailyTaskState[]>): Promise<boolean> {
    const was = u.wallet ? walletOf(u.wallet) : null, w0 = was ?? newWallet();
    const gifts = (await this.gifts()).filter((g) => g.at > Date.parse(u.createdAt) && !w0.gifts.includes(g.id));
    const leagues = DAILY_LEAGUES.filter((l) => leagueReached(l, u.unlocks) && !w0.leagues.includes(l));
    const ended = was?.day && was.day.d < day ? was.day : null;
    if (was && !ended && was.day && !gifts.length && !leagues.length) return false;
    const points = ended ? dayPoints(await tasksOn(ended.d, was!)) : 0;
    const r = await this.store.changeWallet(u.id, (w) => {
      let xp = 0;
      if (!was && !w.pulls && !w.day) this.news(w, { kind: 'welcome', keys: w.keys });
      if (ended && w.day?.d === ended.d) {
        const left = addRewards(openMilestones(points, w.day.claimed).map((m) => m.reward));
        if (left.keys || left.coins || left.xp) { this.credit(w, left); xp = left.xp ?? 0; this.news(w, { kind: 'day', ...left, what: ended.d }); }
      }
      if (!w.day || w.day.d < day) w.day = { d: day, flags: [], claimed: [] };
      for (const l of leagues) if (!w.leagues.includes(l)) { w.leagues.push(l); w.keys += LEAGUE_KEYS; this.news(w, { kind: 'league', keys: LEAGUE_KEYS, what: l }); }
      for (const g of gifts) if (!w.gifts.includes(g.id)) { w.gifts.push(g.id); this.credit(w, g); this.news(w, { kind: 'gift', keys: g.keys, coins: g.coins }); }
      return xp;
    });
    if (r?.out) await this.xp(u.id, day, r.out);
    return true;
  }

  /** the day's purse with this mark on it ("boss" won, a "song" finished …); false: it was there already */
  async mark(userId: string, day: string, flags: string[]): Promise<boolean> {
    const u = await this.store.findById(userId);
    if (!u) return false;
    const have = dayIn(walletOf(u.wallet), day).flags;
    if (flags.every((f) => have.includes(f))) return false;
    await this.store.changeWallet(userId, (w) => {
      const d = dayIn(w, day);
      // (the day before has not been paid out yet - the app stayed open over midnight: its marks stay until visit() has paid it)
      if (w.day && w.day.d < day) return;
      w.day = { ...d, flags: [...new Set([...d.flags, ...flags])] };
    });
    return true;
  }

  /** takes the milestone at \`at\` points (or every one reached) */
  async claim(u: UserRecord, day: string, tasks: DailyTaskState[], at?: number): Promise<Reward> {
    const points = dayPoints(tasks);
    const r = await this.store.changeWallet(u.id, (w) => {
      const d = dayIn(w, day), open = openMilestones(points, d.claimed).filter((m) => at === undefined || m.at === at);
      if (!open.length) throw new WalletError(at !== undefined && d.claimed.includes(at) ? 'You already have this reward' : 'Not enough points yet');
      const sum = addRewards(open.map((m) => m.reward));
      this.credit(w, sum);
      w.day = { ...d, claimed: [...d.claimed, ...open.map((m) => m.at)] };
      return sum;
    });
    if (!r) throw new WalletError('No such account', 404);
    await this.xp(u.id, day, r.out.xp ?? 0);
    return r.out;
  }

  /** opens \`n\` chests (1 or 10) of a banner */
  async pull(u: UserRecord, banner: unknown, n: unknown, day: string): Promise<Prize[]> {
    if (!isBanner(banner)) throw new WalletError('Unknown banner');
    if (n !== 1 && n !== 10) throw new WalletError('One chest or ten');
    const r = await this.store.changeWallet(u.id, (w) => {
      const cost = n * PULL_COST;
      if (w.keys < cost) throw new WalletError('Not enough keys', 409);
      w.keys -= cost;
      const prizes = Array.from({ length: n }, () => openChest(w, banner as WeaponKind, this.rng)), t = now();
      w.log = [...prizes.map((p) => `${t}|${banner}|${prizeCode(p)}`).reverse(), ...w.log].slice(0, LOG_MAX);
      return prizes;
    });
    if (!r) throw new WalletError('No such account', 404);
    await this.xp(u.id, day, r.out.reduce((s, p) => s + (p.kind === 'xp' ? p.amount ?? 0 : 0), 0));
    return r.out;
  }

  async buy(u: UserRecord, key: unknown) {
    const it = SHOP.find((x) => x.key === key);
    if (!it) throw new WalletError('The shop has no such thing');
    const r = await this.store.changeWallet(u.id, (w) => {
      if (ownsItem(w, it.kind, it.id)) throw new WalletError('You already have it', 409);
      if (w.coins < it.price) throw new WalletError('Not enough coins', 409);
      w.coins -= it.price; w.items = [...w.items, it.key];
    });
    if (!r) throw new WalletError('No such account', 404);
    return it;
  }

  /** a month's goals done (once a month) */
  async month(userId: string, month: string, reward: Reward): Promise<boolean> {
    const r = await this.store.changeWallet(userId, (w) => {
      if (w.months.includes(month)) return false;
      w.months = [...w.months, month]; this.credit(w, reward); this.news(w, { kind: 'month', ...reward, what: month });
      return true;
    });
    if (r?.out) this.onNews(userId);
    return !!r?.out;
  }

  async seen(userId: string) { await this.store.changeWallet(userId, (w) => { w.news = []; }); }

  // ── the admin (the owner: "make the admin give himself or send pulls to users as it is in a beta test stage") ──
  private amounts(raw: { keys?: unknown; coins?: unknown }) {
    const n = (x: unknown) => { const v = Math.round(Number(x ?? 0)); if (!Number.isFinite(v) || Math.abs(v) > GRANT_MAX) throw new WalletError(`A number up to ${GRANT_MAX}`); return v; };
    const keys = n(raw.keys), coins = n(raw.coins);
    if (!keys && !coins) throw new WalletError('How many keys or coins?');
    return { keys, coins };
  }
  async grant(userId: string, raw: { keys?: unknown; coins?: unknown }): Promise<Wallet> {
    const { keys, coins } = this.amounts(raw);
    const r = await this.store.changeWallet(userId, (w) => {
      w.keys = Math.max(0, w.keys + keys); w.coins = Math.max(0, w.coins + coins);
      if (keys > 0 || coins > 0) this.news(w, { kind: 'gift', ...(keys > 0 ? { keys } : {}), ...(coins > 0 ? { coins } : {}) });
    });
    if (!r) throw new WalletError('No such player', 404);
    this.onNews(userId);
    return r.wallet;
  }
  /** to everyone with an account now: each gets it with their next visit */
  async grantAll(raw: { keys?: unknown; coins?: unknown }): Promise<void> {
    const { keys, coins } = this.amounts(raw);
    if (keys < 0 || coins < 0) throw new WalletError('A gift can only give');
    const t = now(), list = [...(await this.gifts()), { id: t.toString(36), at: t, keys, coins }].slice(-40);
    await this.store.setValue(GIFTS, JSON.stringify(list));
    this.giftList = list;
  }
}

/** the purse as the game shows it */
export const purseOf = (u: Pick<UserRecord, 'wallet'>, day: string, tasks: readonly DailyTaskState[]): Purse => {
  const w = walletOf(u.wallet);
  return { keys: w.keys, coins: w.coins, own: w.own, items: w.items, pity: w.pity, points: dayPoints(tasks), claimed: dayIn(w, day).claimed, news: w.news };
};
