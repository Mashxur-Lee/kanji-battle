// 0.9.9.9.9.9 (round 14, the owner: "now lets talk about gacha and daily system … the items, all weapons will be obtained this way"):
// keys open chests, chests hold weapons, coins and XP; coins buy flames and poses. Everything comes from studying: the day's
// tasks, the month's goals, the leagues. Nothing is sold and there are no ads (the owner's rule).
// The rules only - no storage, no screens: the server rolls with them, the game shows the same numbers.

import { coloursOf, FLAMES, POSE_DEFS, STAFFS, staffOf, TASK_SPELLS, weaponOf, WEAPON_KINDS, type Rarity, type StaffDef, type WeaponKind } from './progress';

// ── the purse ────────────────────────────────────────────────────────────────
/** how many chests since the last gold / the last purple (or better), on whichever banner */
export interface Pity { gold: number; purple: number }
/**
 * something that arrived while you weren't looking: shown once when the game opens. (round 15, the owner: "it adds them to their account
 * instantly before they can press collect") `due`: it comes into the purse with Collect; news without it (before round 15) were paid already
 */
export interface News { kind: 'welcome' | 'month' | 'league' | 'gift' | 'day' | 'arenas'; keys?: number; coins?: number; xp?: number; /** the month ("2026-12"), the league ("N4"), the day */ what?: string; due?: true }
/** today's tasks that no counter in the activity log shows, and the milestones taken */
export interface DayState { d: string; flags: string[]; claimed: number[] }
export interface Wallet {
  keys: number; coins: number;
  /** weapons: how many times you have pulled each (the weapon's id, not a colour's) */
  own: Record<string, number>;
  /** bought in the shop: "flame:sakura", "pose:aim", "arena:castle" */
  items: string[];
  /** (round 15, the owner: "make all banners pity the same … they should share the guarantee") one counter for the three banners */
  pity: Pity;
  day: DayState | null;
  /** months and leagues already paid */
  months: string[]; leagues: string[];
  /** gifts to everyone already taken */
  gifts: string[];
  news: News[];
  /** the last chests before round 15: "time|banner|prize", newest first (they move to the history with the next chest: WalletService) */
  log: string[];
  /** every chest ever opened */
  pulls: number;
}
/** chests kept in the history (round 15: 100 pages of five; it was 60 chests) */
export const LOG_MAX = 500;
/** a new purse: ten keys, so the first thing a new player can do is open ten chests (round 15: they are in the welcome window, with Collect) */
export const WELCOME_KEYS = 10;
export const newWallet = (): Wallet => ({ keys: 0, coins: 0, own: {}, items: [], pity: { gold: 0, purple: 0 }, day: null, months: [], leagues: [], gifts: [], news: [{ kind: 'welcome', keys: WELCOME_KEYS, due: true }], log: [], pulls: 0 });
/** the three banners' counters of round 14 as one: the furthest of them, so nobody is further from a gold than they were */
const onePity = (p: unknown): Pity => {
  const all = p && typeof p === 'object' ? ('gold' in p ? [p as Pity] : Object.values(p as Record<string, Pity>)) : [];
  return { gold: Math.max(0, ...all.map((x) => x?.gold ?? 0)), purple: Math.max(0, ...all.map((x) => x?.purple ?? 0)) };
};
/** what the database has, made whole (a field added later is simply empty) */
export const walletOf = (w: Partial<Wallet> | null | undefined): Wallet => ({ ...newWallet(), ...(w ?? {}), pity: onePity(w?.pity) });
/** what Collect brings */
export const dueOf = (news: readonly News[]): Reward => addRewards(news.filter((n) => n.due));

// ── what you own ─────────────────────────────────────────────────────────────
/** copies of a weapon: the first of each kind (2 stars) is everyone's from the start */
export const MAX_COPIES = 4;
export const copiesOf = (w: Pick<Wallet, 'own'>, id: string): number => {
  const base = weaponOf(id);
  return Math.min(MAX_COPIES, (staffOf(base).rarity === 2 ? 1 : 0) + (w.own[base] ?? 0));
};
/** a weapon, or a colour of it (the 2nd copy opens its first colour, the 3rd the second, the 4th the last) */
export const ownsWeapon = (w: Pick<Wallet, 'own'>, id: string): boolean => {
  if (!STAFFS.some((s) => s.id === id)) return false;
  return copiesOf(w, id) > coloursOf(weaponOf(id)).findIndex((s) => s.id === id);
};
/** (round 15, the owner: "make the arenas available for everyone, for free and make them without stars, just an option to change") no arenas */
export type ShopKind = 'flame' | 'pose';
/** what the arenas cost in round 14: whoever bought one gets the coins back (WalletService.visit) */
export const ARENA_PAID: Record<string, number> = { swamp: 1000, plains: 1000, castle: 1500, worldtree: 2000 };
export interface ShopItem { key: string; kind: ShopKind; id: string; name: string; price: number; rarity: Rarity }
/** everything the shop sells */
export const SHOP: readonly ShopItem[] = [
  ...FLAMES.map((f) => ({ key: `flame:${f.id}`, kind: 'flame' as const, id: f.id, name: f.name, price: f.price, rarity: f.rarity })),
  ...POSE_DEFS.map((p) => ({ key: `pose:${p.id}`, kind: 'pose' as const, id: p.id as string, name: p.name, price: p.price, rarity: p.rarity })),
].filter((x) => x.price > 0);
export const ownsItem = (w: Pick<Wallet, 'items'>, kind: ShopKind, id: string): boolean => {
  const it = SHOP.find((x) => x.kind === kind && x.id === id);
  return it ? w.items.includes(it.key) : (kind === 'flame' ? FLAMES : POSE_DEFS).some((x) => x.id === id);
};
/** what a player really wears: something they don't own (everyone started over in round 14) shows as the first of its kind */
export const wornWeapon = (w: Partial<Wallet> | null | undefined, id: string | null | undefined): string => (id && ownsWeapon(walletOf(w), id) ? id : 'verdant');
export const wornItem = (w: Partial<Wallet> | null | undefined, kind: ShopKind, id: string | null | undefined): string =>
  (id && ownsItem(walletOf(w), kind, id) ? id : kind === 'flame' ? 'blue' : 'none');

// ── the chests ───────────────────────────────────────────────────────────────
// The owner: "the drops should be like around 80% for a exp, the 2nd rarity staff, coins … 10% for a 3rd and 4th rarity staff, which
// means its guaranteed to drop every 10 pulls … the [gold] should be guaranteed at around 50-60 pulls … if they are lucky enough they
// should be able to get it the very 1st pull, and then the guarantee resets from there".
export const ODDS = {
  /** a gold weapon: 1 in 100; from the 45th chest without one each adds 7 in 100, and the 60th is always gold */
  gold: 0.01, softFrom: 45, softStep: 0.07, hard: 60,
  /** a purple weapon (or better): 1 in 10, and at the latest the 10th chest */
  purple: 0.1, purpleEvery: 10,
  /**
   * of the rest, out of 100: the 3-star weapon, a colour of the 2-star one, coins, XP. The owner: "make the xp and coins 2 star, and
   * the rate of 2 star should be higher than 3 star" - the more stars, the rarer. (round 15, the owner: "odds for blue are too low": it was 15)
   */
  blue: { w3: 27, w2: 29, coins: 25, xp: 19 },
} as const;
export const PULL_COST = 1;
export const goldChance = (sinceGold: number): number => {
  const n = sinceGold + 1; // (this chest is the n-th without a gold one)
  if (n >= ODDS.hard) return 1;
  return n < ODDS.softFrom ? ODDS.gold : Math.min(1, ODDS.gold + (n - ODDS.softFrom + 1) * ODDS.softStep);
};
const COINS: ReadonlyArray<readonly [number, number]> = [[60, 55], [100, 33], [200, 12]], XPS: ReadonlyArray<readonly [number, number]> = [[100, 50], [200, 35], [300, 15]];
/** coins in place of a weapon you have in all its colours, by its stars (the owner: "just give them coins instead of the weapon") */
export const DUPLICATE: Record<Rarity, number> = { 2: 60, 3: 100, 4: 300, 5: 1000 };

/** what was in a chest */
export interface Prize {
  kind: 'weapon' | 'coins' | 'xp'; rarity: Rarity;
  /** weapon: which one, and what it gave: itself ("new") or a colour of it */
  id?: string; gives?: string;
  /** weapon: how many copies you have now */ copy?: number;
  /** coins or XP */ amount?: number;
}
const pick = (table: ReadonlyArray<readonly [number, number]>, r: number): number => {
  let x = r * table.reduce((n, t) => n + t[1], 0);
  for (const [v, w] of table) { x -= w; if (x < 0) return v; }
  return table[table.length - 1][0];
};
/** the weapons of a banner, weakest first */
export const weaponsIn = (kind: WeaponKind): StaffDef[] => STAFFS.filter((s) => s.kind === kind && !s.base);

/**
 * one chest opened on this banner: changes the purse (not its keys) and says what was inside. (round 15, the owner: "purple should be at
 * least once in 10 pulls, but i had all 10 green a lot of times": the coins that come for a complete weapon looked like any coins - they
 * keep that weapon's stars now, its light and its colour)
 */
export function openChest(w: Wallet, kind: WeaponKind, rng: () => number): Prize {
  const pity = w.pity, pool = weaponsIn(kind);
  const gold = rng() < goldChance(pity.gold);
  const purple = !gold && (pity.purple + 1 >= ODDS.purpleEvery || rng() < ODDS.purple);
  w.pity = { gold: gold ? 0 : pity.gold + 1, purple: gold || purple ? 0 : pity.purple + 1 };
  w.pulls++;
  const coins = (amount: number, rarity: Rarity = 2): Prize => { w.coins += amount; return { kind: 'coins', rarity, amount }; };
  const weapon = (r: Rarity): Prize => {
    const open = pool.filter((s) => s.rarity === r && copiesOf(w, s.id) < MAX_COPIES); // (of two purples, the one you don't have complete)
    if (!open.length) return coins(DUPLICATE[r], r);
    const s = open[Math.min(open.length - 1, Math.floor(rng() * open.length))], had = copiesOf(w, s.id);
    w.own = { ...w.own, [s.id]: (w.own[s.id] ?? 0) + 1 };
    return { kind: 'weapon', rarity: r, id: s.id, gives: coloursOf(s.id)[had].id, copy: had + 1 };
  };
  if (gold) return weapon(5);
  if (purple) return weapon(4);
  const b = ODDS.blue, x = rng() * (b.w3 + b.w2 + b.coins + b.xp);
  if (x < b.w3) return weapon(3);
  if (x < b.w3 + b.w2) return weapon(2);
  if (x < b.w3 + b.w2 + b.coins) return coins(pick(COINS, rng()));
  return { kind: 'xp', rarity: 2, amount: pick(XPS, rng()) };
}
/** every weapon of these stars on the banner is there in all its colours: its chests hold coins */
export const complete = (w: Pick<Wallet, 'own'>, kind: WeaponKind, r: Rarity): boolean => weaponsIn(kind).every((s) => s.rarity !== r || copiesOf(w, s.id) >= MAX_COPIES);
/** the light out of a chest: blue (2 and 3 stars), purple or gold */
export type Ray = 'blue' | 'purple' | 'gold';
export const rayOf = (p: Pick<Prize, 'rarity'>): Ray => (p.rarity === 5 ? 'gold' : p.rarity === 4 ? 'purple' : 'blue');
/** ten chests: three rays break out, the rarest three of them, the lowest first ("if there is 1 gold, then the gold ray should be 3rd") */
export function raysOf(prizes: ReadonlyArray<Pick<Prize, 'rarity'>>): Ray[] {
  const order: Ray[] = ['blue', 'purple', 'gold'];
  return prizes.map(rayOf).sort((a, b) => order.indexOf(b) - order.indexOf(a)).slice(0, 3).reverse();
}
/** a prize as one short text for the log, and back */
export const prizeCode = (p: Prize): string => (p.kind === 'weapon' ? `w:${p.id}:${p.gives}` : `${p.kind}:${p.amount}${p.rarity === 2 ? '' : `:${p.rarity}`}`);
export function prizeFrom(code: string): Prize | null {
  const [k, a, b] = code.split(':');
  if (k === 'w') { const s = STAFFS.find((x) => x.id === a); return s ? { kind: 'weapon', rarity: s.rarity, id: s.id, gives: b || s.id } : null; }
  return k === 'coins' || k === 'xp' ? { kind: k, rarity: ([3, 4, 5].find((r) => r === Number(b)) ?? 2) as Rarity, amount: Number(a) || 0 } : null;
}
export const isBanner = (x: unknown): x is WeaponKind => WEAPON_KINDS.includes(x as WeaponKind);

// ── the day's tasks ──────────────────────────────────────────────────────────
// The owner: "make around 7-8 tasks … each gives a different amount of points, and completing all of them should give around 200
// points, but to get max rewards you need only 100. there will be milestones at 25, 50, 75 and 100. 25 gives you 1 key, and your daily
// streak will be kept. 50 gives you xp, 75 gives you coins, and 100 gives you 2 keys."
export const DAILY_TASKS = [
  { id: 'practice', label: '7/10 in any quiz', points: 30, target: 1 },
  { id: 'daily', label: 'Play the daily challenge', points: 30, target: 1 },
  { id: 'grammar', label: 'Pass a grammar lesson', points: 30, target: 1 },
  { id: 'learn', label: 'Study 10 spells', points: 25, target: TASK_SPELLS },
  { id: 'online', label: 'Play an online match', points: 25, target: 1 },
  { id: 'boss', label: 'Win a boss fight', points: 25, target: 1 },
  { id: 'song', label: 'Finish a song in Song lyrics', points: 20, target: 1 },
  { id: 'win', label: 'Win a battle', points: 15, target: 1 },
] as const;
export type DailyTaskId = (typeof DAILY_TASKS)[number]['id'];
export interface DailyTaskState { id: DailyTaskId; label: string; points: number; target: number; value: number }
/** the tasks the activity log has no counter for: marked in the purse's day */
export type DayFlag = 'grammar' | 'online' | 'boss' | 'song' | 'win';
export interface Reward { keys?: number; coins?: number; xp?: number }
export const MILESTONES: ReadonlyArray<{ at: number; reward: Reward }> = [
  { at: 25, reward: { keys: 1 } },
  { at: 50, reward: { xp: 500 } },
  { at: 75, reward: { coins: 150 } },
  { at: 100, reward: { keys: 2 } },
];
/** the points that keep the streak */
export const STREAK_AT = 25;
export const DAY_MAX = 100;
export const dayPoints = (tasks: ReadonlyArray<Pick<DailyTaskState, 'points' | 'target' | 'value'>>): number => tasks.reduce((n, t) => n + (t.value >= t.target ? t.points : 0), 0);
/** the milestones reached and not taken yet */
export const openMilestones = (points: number, claimed: readonly number[]) => MILESTONES.filter((m) => points >= m.at && !claimed.includes(m.at));
export const addRewards = (list: readonly Reward[]): Reward => list.reduce((s, r) => ({ keys: (s.keys ?? 0) + (r.keys ?? 0), coins: (s.coins ?? 0) + (r.coins ?? 0), xp: (s.xp ?? 0) + (r.xp ?? 0) }), { keys: 0, coins: 0, xp: 0 });
/** the purse's day as it stands on \`day\` (nothing done yet when the purse is still on an earlier one) */
export const dayIn = (w: Pick<Wallet, 'day'>, day: string): DayState => (w.day && w.day.d >= day ? w.day : { d: day, flags: [], claimed: [] });

/** what the game is told about your purse (with your profile) */
export interface Purse { keys: number; coins: number; own: Record<string, number>; items: string[]; pity: Pity; points: number; claimed: number[]; news: News[] }
