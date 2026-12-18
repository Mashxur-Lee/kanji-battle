// 0.9.9.9.9.9 (round 14): keys, coins, chests and the shop, on the server - the game only asks and shows. Every change of a purse goes
// through the store's changeWallet, which holds it until the change is done: a chest is paid for once, whatever is pressed twice.
import { addRewards, ARENA_PAID, dayIn, dayPoints, dueOf, isBanner, LOG_MAX, newWallet, openChest, openMilestones, ownsItem, prizeCode, prizeFrom, PULL_COST, SHOP, walletOf, type DailyTaskState, type News, type Prize, type Purse, type Reward, type Wallet } from '../../shared/gacha';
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
  /** (round 15) a gift to everyone: whoever is here now sees it now, not with their next visit */
  onGiftToAll: () => void = () => {};
  /** (round 15) a player's history is written one change after another: two chests at once lost one */
  private writing = new Map<string, Promise<void>>();
  constructor(private readonly store: Store, private readonly rng: () => number = Math.random) {}

  /**
   * (round 15, the owner: "when you give someone coins/keys as admin, it adds them to their account instantly before they can press
   * collect") whatever arrives while you don't look waits in its window: Collect brings it into the purse (collect()). More than NEWS_MAX:
   * the two oldest become one line, so nothing is lost
   */
  private give(w: Wallet, n: News) {
    w.news = [...w.news, { ...n, due: true }];
    while (w.news.length > NEWS_MAX) {
      const [a, b, ...rest] = w.news, sum = dueOf([a, b]);
      w.news = [{ kind: b.kind, ...(b.what ? { what: b.what } : {}), ...sum, due: true }, ...rest];
    }
  }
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
   * The player is here on `day`: a day that ended brings the milestones nobody pressed; leagues reached and gifts to everyone arrive (all
   * of it with Collect, see give()). Nothing to do (most calls): nothing is written.
   */
  async visit(u: UserRecord, day: string, tasksOn: (day: string, w: Wallet) => Promise<DailyTaskState[]>): Promise<boolean> {
    const was = u.wallet ? walletOf(u.wallet) : null, w0 = was ?? newWallet();
    const gifts = (await this.gifts()).filter((g) => g.at > Date.parse(u.createdAt) && !w0.gifts.includes(g.id));
    const leagues = DAILY_LEAGUES.filter((l) => leagueReached(l, u.unlocks) && !w0.leagues.includes(l));
    const ended = was?.day && was.day.d < day ? was.day : null;
    const arenas = was?.items.some((x) => x.startsWith('arena:'));
    if (was && !ended && was.day && !gifts.length && !leagues.length && !arenas) return false;
    const points = ended ? dayPoints(await tasksOn(ended.d, was!)) : 0;
    await this.store.changeWallet(u.id, (w) => {
      if (ended && w.day?.d === ended.d) {
        const left = addRewards(openMilestones(points, w.day.claimed).map((m) => m.reward));
        if (left.keys || left.coins || left.xp) this.give(w, { kind: 'day', ...left, what: ended.d });
      }
      if (!w.day || w.day.d < day) w.day = { d: day, flags: [], claimed: [] };
      for (const l of leagues) if (!w.leagues.includes(l)) { w.leagues.push(l); this.give(w, { kind: 'league', keys: LEAGUE_KEYS, what: l }); }
      for (const g of gifts) if (!w.gifts.includes(g.id)) { w.gifts.push(g.id); this.give(w, { kind: 'gift', keys: g.keys, coins: g.coins }); }
      // (round 15: arenas are everyone's now - the coins somebody paid for them come back)
      const paid = w.items.filter((x) => x.startsWith('arena:'));
      if (paid.length) { w.items = w.items.filter((x) => !x.startsWith('arena:')); this.give(w, { kind: 'arenas', coins: paid.reduce((n, x) => n + (ARENA_PAID[x.slice(6)] ?? 0), 0) }); }
    });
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
      const lines = [...prizes.map((p) => `${t}|${banner}|${prizeCode(p)}`).reverse(), ...w.log];
      w.log = []; // (the purse is read with every call of the game: the history is kept apart)
      return { prizes, lines };
    });
    if (!r) throw new WalletError('No such account', 404);
    const { prizes, lines } = r.out;
    await Promise.all([this.remember(u.id, lines), this.xp(u.id, day, prizes.reduce((s, p) => s + (p.kind === 'xp' ? p.amount ?? 0 : 0), 0))]);
    return prizes;
  }

  // ── (round 15) the history: "chests:<user>" in kw_values, a chest a line, the newest first (an account removed takes it along) ──
  private async kept(userId: string) { return ((await this.store.getValue(`chests:${userId}`)) ?? '').split('\n').filter(Boolean); }
  private async remember(userId: string, lines: string[]) {
    const before = this.writing.get(userId) ?? Promise.resolve();
    const mine = before.then(async () => { await this.store.setValue(`chests:${userId}`, [...lines, ...(await this.kept(userId))].slice(0, LOG_MAX).join('\n')); }).catch(() => { /* (the chests are in the purse; only their line is lost) */ });
    this.writing.set(userId, mine);
    await mine;
    if (this.writing.get(userId) === mine) this.writing.delete(userId);
  }
  async history(u: UserRecord): Promise<Array<{ at: number; banner: string; prize: Prize }>> {
    return [...walletOf(u.wallet).log, ...(await this.kept(u.id))].flatMap((x) => { const [at, banner, code] = x.split('|'), prize = prizeFrom(code ?? ''); return prize ? [{ at: Number(at), banner, prize }] : []; });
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
      w.months = [...w.months, month]; this.give(w, { kind: 'month', ...reward, what: month });
      return true;
    });
    if (r?.out) this.onNews(userId);
    return !!r?.out;
  }

  /** (round 15) Collect: the first `n` things that arrived (those the window showed) go into the purse */
  async collect(userId: string, day: string, n?: unknown): Promise<Reward> {
    const r = await this.store.changeWallet(userId, (w) => {
      const upTo = typeof n === 'number' && n > 0 ? Math.floor(n) : w.news.length, sum = dueOf(w.news.slice(0, upTo));
      this.credit(w, sum); w.news = w.news.slice(upTo);
      return sum;
    });
    if (!r) throw new WalletError('No such account', 404);
    await this.xp(userId, day, r.out.xp ?? 0);
    return r.out;
  }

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
      // (taking away is at once; what is given waits for Collect)
      w.keys = Math.max(0, w.keys + Math.min(0, keys)); w.coins = Math.max(0, w.coins + Math.min(0, coins));
      if (keys > 0 || coins > 0) this.give(w, { kind: 'gift', ...(keys > 0 ? { keys } : {}), ...(coins > 0 ? { coins } : {}) });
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
    this.onGiftToAll();
  }
}

/** the purse as the game shows it */
export const purseOf = (u: Pick<UserRecord, 'wallet'>, day: string, tasks: readonly DailyTaskState[]): Purse => {
  const w = walletOf(u.wallet);
  return { keys: w.keys, coins: w.coins, own: w.own, items: w.items, pity: w.pity, points: dayPoints(tasks), claimed: dayIn(w, day).claimed, news: w.news };
};
