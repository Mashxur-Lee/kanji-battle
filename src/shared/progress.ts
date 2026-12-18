import type { Avatar } from './protocol';

// ── XP & levels ────────────────────────────────────────────────────────────────
/**
 * Each level costs 1000 XP more than the last: 1000 to reach Lv 1, then 2000 more for Lv 2, 3000 more
 * for Lv 3 … so reaching level n takes 1000 × n(n+1)/2 XP in total (Lv 5 = 15k, Lv 10 = 55k, Lv 20 = 210k).
 */
export const XP_PER_LEVEL = 1000;
/** XP needed to go from level n to n+1. */
export const xpToNext = (level: number) => XP_PER_LEVEL * (level + 1);
/** Total XP at which level n starts. */
export const xpForLevel = (level: number) => (XP_PER_LEVEL * level * (level + 1)) / 2;
export function levelOf(xp: number) {
  let n = Math.floor((Math.sqrt(1 + (8 * Math.max(0, xp)) / XP_PER_LEVEL) - 1) / 2);
  while (xpForLevel(n + 1) <= xp) n++; // guard against float rounding at exact thresholds
  while (n > 0 && xpForLevel(n) > xp) n--;
  return n;
}
/**
 * Before v0.5 every level cost a flat 1000 XP. Saved XP from then is converted once so nobody loses the
 * level (and the progress inside it) they had already earned.
 */
export function legacyXpToCurrent(xp: number) {
  const level = Math.floor(Math.max(0, xp) / XP_PER_LEVEL);
  const frac = (Math.max(0, xp) % XP_PER_LEVEL) / XP_PER_LEVEL;
  return xpForLevel(level) + Math.round(frac * xpToNext(level));
}
/** XP earned inside the current level, and how much that level needs. */
export function levelXp(xp: number) {
  const level = levelOf(xp);
  return { level, into: Math.max(0, xp) - xpForLevel(level), need: xpToNext(level) };
}
export const levelProgress = (xp: number) => { const l = levelXp(xp); return l.into / l.need; };

export type MatchOutcome = 'win' | 'loss' | 'draw';
/** Win: 300 + accuracy%; loss: 50 + accuracy%; draw in between. Deck mode pays more (spec). */
export function xpFor(outcome: MatchOutcome, accuracy: number, mode: string): number {
  const acc = Math.round(Math.max(0, Math.min(1, accuracy)) * 100);
  if (mode === 'deck') return outcome === 'win' ? 4000 : outcome === 'draw' ? 2500 : 1500;
  return (outcome === 'win' ? 300 : outcome === 'draw' ? 150 : 50) + acc;
}

// ── crit ───────────────────────────────────────────────────────────────────────
/**
 * Daily crit: everyone starts the day at 1%. Every spell learned today (a flashcard passed — Hard, Okay
 * or Easy — counted once per card per day) adds +1%, up to 50%. At local midnight it drops back to 1%.
 * A crit hits ×1.5.
 */
export const CRIT_BASE = 0.01;
export const CRIT_PER_WORD = 0.01;
export const CRIT_CAP = 0.5;
export const CRIT_MULTIPLIER = 1.5;
export const critFor = (learnedToday: number) => Math.min(CRIT_CAP, CRIT_BASE + Math.max(0, learnedToday) * CRIT_PER_WORD);
/** Today's crit from the stored counter (`expiresAt` = the player's next local midnight). */
export const dailyCrit = (count: number, expiresAt: number, now = Date.now()) => (now < expiresAt ? critFor(count) : CRIT_BASE);
/** The UTC instant of the next local midnight, from the player's YYYY-MM-DD and getTimezoneOffset(). */
export function nextLocalMidnight(today: string, tzOffsetMin: number): number {
  const [y, m, d] = today.split('-').map(Number);
  return Date.UTC(y, m - 1, d + 1) + tzOffsetMin * 60_000;
}

// ── closed beta ───────────────────────────────────────────────────────────────
/** Closed beta switch: true opens every game mode and character to everyone. Off since 0.9.9.1
 *  (unlocks are earned again, with lower requirements: modes at level 1, skins at level / streak 10 at most). */
export const beta = { open: false };

// ── 0.9.9.9.9.9 (round 14): rarities ──────────────────────────────────────────────────────
// (the owner: "as all the items will be now obtainable, they need to have their rarity, and an appropriate color for their background
// based on their rarity": 2 stars green, 3 blue, 4 purple, 5 gold)
export type Rarity = 2 | 3 | 4 | 5;

// ── backgrounds ────────────────────────────────────────────────────────────────
// (round 14: bought in the shop for coins; they came with your level)
export const BACKGROUNDS = [
  { id: 'forest', name: 'Forest', price: 0, rarity: 2 },
  { id: 'swamp', name: 'Swamp', price: 1000, rarity: 3 },
  { id: 'plains', name: 'Plains', price: 1000, rarity: 3 },
  { id: 'castle', name: 'Castle', price: 1500, rarity: 3 },
  { id: 'worldtree', name: 'World Tree', price: 2000, rarity: 4 },
] as const;
export type BackgroundId = (typeof BACKGROUNDS)[number]['id'];
export const isBackground = (x: unknown): x is BackgroundId => BACKGROUNDS.some((b) => b.id === x);

// ── seasons: each month has goals; completing them gives keys and coins (round 14: they gave a flame or a staff) ──
export const SEASONS = ['Frost', 'Sakura', 'Blossom', 'Rain', 'Jade', 'Sun', 'Abyss', 'Thunder', 'Moon', 'Harvest', 'Maple', 'Starlight'] as const;
export const MONTH_REWARD = { keys: 10, coins: 500 } as const;
/** (round 14) reaching a Daily challenge league for the first time (it gave a sword) */
export const LEAGUE_KEYS = 5;
/** The same three goals every month (counted on the player's own calendar days). */
// ── avatar borders (0.9.9.3): round your profile picture, by level ──────────────────────────────────
export interface BorderDef { id: string; name: string; rarity: Rarity; level: number; blurb: string; /** earned another way (an unlock id), not by level */ unlock?: string; /** 0.9.9.9.6: a Daily challenge league's */ league?: string }
export const BORDERS: readonly BorderDef[] = [
  { id: 'none', rarity: 2, name: 'No border', level: 0, blurb: 'Just your picture.' },
  // 0.9.9.9.6.2: the level borders (Apprentice, Adept, Master, Archmage) are gone — the Beta one and the leagues' stay
  { id: 'beta', rarity: 4, name: 'Beta', level: 0, unlock: 'border:beta', blurb: 'A platinum ring with a BETA tag - for everyone who finished the tutorial during the beta.' },
  // 0.9.9.9.6: the Daily challenge leagues — each league reached, its own frame (0.9.9.9.6.2: N5–N1 animated, painted)
  { id: 'lg-kana', rarity: 2, name: 'Kana League', level: 0, league: 'KANA', blurb: 'Cherry-blossom pink, かな at its foot - play your first Daily challenge.' },
  { id: 'lg-n5', rarity: 3, name: 'N5 League', level: 0, league: 'N5', blurb: 'Polished silver with four glinting gems - reach the N5 league.' },
  { id: 'lg-n4', rarity: 3, name: 'N4 League', level: 0, league: 'N4', blurb: 'Ice-blue crystal with sharp shards and drifting sparkles - reach the N4 league.' },
  { id: 'lg-n3', rarity: 4, name: 'N3 League', level: 0, league: 'N3', blurb: 'Gilded gold wrapped in flowing ribbons, a star gem at the crest - reach the N3 league.' },
  { id: 'lg-n2', rarity: 4, name: 'N2 League', level: 0, league: 'N2', blurb: 'An arcane ring of violet light around a horned gold frame - reach the N2 league.' },
  { id: 'lg-n1', rarity: 5, name: 'N1 League', level: 0, league: 'N1', blurb: 'The legend: a radiant crown of gold rays around a ring of runes - reach the N1 league, the highest.' },
];
/**
 * 0.9.9.9.6.4: a league's rewards (its border, and a character for some) come when you PASS it — 7 / 10 or better in
 * it, which moves you up; the top league (N1) keeps a mark, "dpassed:N1". (They used to come on reaching the league:
 * the Kana border with your very first Daily challenge.)
 */
export const leaguePassed = (league: string, unlocks: readonly string[] | null | undefined) => {
  const un = unlocks ?? [];
  const i = DAILY_LEAGUES.indexOf(leagueIn(un) as never), n = DAILY_LEAGUES.indexOf(league as never);
  return n >= 0 && (i > n || un.includes(`dpassed:${league}`));
};
/**
 * 0.9.9.9.9.9 (round 7, the owner: "return the previous league reward system, for example if you are promoted to N4 level,
 * you get the N4 rewards"): a league's rewards are yours once you REACH it (as before 0.9.9.9.6.4) — and stay yours when
 * you move down again (round 6's demotions took them back: they were read off the league you're in). The highest league
 * reached is kept in your unlocks ("dreached:N3"); the Kana league is reached with your first Daily challenge.
 */
export const leagueBest = (unlocks: readonly string[] | null | undefined): number => {
  const un = unlocks ?? [];
  let best = DAILY_LEAGUES.indexOf(leagueIn(un) as never);
  for (const x of un) {
    const l = x.startsWith('dreached:') ? x.slice('dreached:'.length) : x.startsWith('dpassed:') ? x.slice('dpassed:'.length) : null;
    if (l) best = Math.max(best, DAILY_LEAGUES.indexOf(l as never));
  }
  return best;
};
export const leagueReached = (league: string, unlocks: readonly string[] | null | undefined) => {
  const n = DAILY_LEAGUES.indexOf(league as never), un = unlocks ?? [];
  if (n < 0) return false;
  const best = leagueBest(un);
  return n === 0 ? best > 0 || un.some((x) => x.startsWith('dplayed:')) : n <= best;
};
export const isBorder = (b: unknown): b is string => typeof b === 'string' && BORDERS.some((x) => x.id === b);
/** 0.9.9.9.6.2: what's shown for a saved border — one that no longer exists (an old level border) is none */
export const borderOf = (b: unknown): string => (isBorder(b) ? b : 'none');
export const borderUnlocked = (id: string, level: number, unlocks: readonly string[] = []) => {
  const b = BORDERS.find((x) => x.id === id);
  if (b?.league) return leagueReached(b.league, unlocks); // (round 7: reached, not passed)
  return !!b && (b.unlock ? unlocks.includes(b.unlock) : b.level <= level);
};
/** the beta border: given to every account that has finished the tutorial */
export const BETA_BORDER = 'border:beta';

// (the daily tasks and their points: shared/gacha.ts, since round 14)
/** 0.9.9.9.9.9 (round 6): the spells studied that make the Study task */
export const TASK_SPELLS = 10;
/** 0.9.9.4.3: a quiz counts for the daily task at 7/10 or better, a passage at 4/8 (the same share of a shorter one) */
export const TASK_PASS = { quiz: 0.7, passage: 0.5 } as const;
export const taskPassed = (task: 'quiz' | 'passage', score: number, total: number) => total > 0 && score / total >= TASK_PASS[task] - 1e-9;
export const MONTH_GOALS = [
  { id: 'days', label: 'Play on 12 different days', target: 12 },
  { id: 'wins', label: 'Win 10 games', target: 10 },
  { id: 'reviews', label: 'Pass 150 flashcards in Study spells', target: 150 },
] as const;
export type MonthGoalId = (typeof MONTH_GOALS)[number]['id'];
export const seasonOf = (day: string): string => SEASONS[Number(day.slice(5, 7)) - 1] ?? SEASONS[0];

// ── combo flames (5+ in a row, and Deck Duel powers) ───────────────
// (round 14: bought in the shop for coins; Purple came at level 5, the others were months' rewards)
export interface FlameDef { id: string; name: string; price: number; rarity: Rarity; color: string }
export const FLAMES: readonly FlameDef[] = [
  { id: 'blue', name: 'Light blue', price: 0, rarity: 2, color: '#6ee7ff' },
  { id: 'purple', name: 'Purple', price: 800, rarity: 3, color: '#b26bff' },
  { id: 'sakura', name: 'Sakura', price: 800, rarity: 3, color: '#ff8ccf' },
  { id: 'rain', name: 'Rain', price: 800, rarity: 3, color: '#3fd9c4' },
  { id: 'sun', name: 'Sun', price: 800, rarity: 3, color: '#ffd23f' },
  { id: 'thunder', name: 'Thunder', price: 800, rarity: 3, color: '#e8e2ff' },
  { id: 'harvest', name: 'Harvest', price: 800, rarity: 3, color: '#ff8a2a' },
  { id: 'starlight', name: 'Starlight', price: 800, rarity: 3, color: '#fff0a0' },
];
export type FlameId = string;
export const isFlame = (x: unknown): x is FlameId => FLAMES.some((f) => f.id === x);
export const flameColor = (f: string | null | undefined) => (FLAMES.find((x) => x.id === f) ?? FLAMES[0]).color;
/** The four fire shades (tips → base, "r,g,b") the 2D flames are drawn with, from a flame's colour. */
export function flameShades(f: string | null | undefined): [string, string, string, string] {
  const hex = flameColor(f).slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const hue = h * 60;
  const pale = l > 0.85; // starlight / thunder: a whiter fire
  const rgb = (s: number, li: number) => {
    const c = (1 - Math.abs(2 * li - 1)) * s, x = c * (1 - Math.abs(((hue / 60) % 2) - 1)), m = li - c / 2;
    const [a, bb, cc] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
    return [a, bb, cc].map((v) => Math.round((v + m) * 255)).join(',');
  };
  return pale
    ? [rgb(1, 0.97), rgb(1, 0.86), rgb(0.85, 0.7), rgb(0.7, 0.45)]
    : [rgb(1, 0.93), rgb(1, 0.72), rgb(0.9, 0.55), rgb(0.85, 0.36)];
}

// ── weapons: staffs, swords and spell books ──────────
// 0.9.9.9.9.9 (round 14, the owner: "the items, all weapons will be obtained this way. the very 1st raritys of each weapon type will be
// available for players as they log in, others will be obtained through a gacha pulling ... If you pull the same weapon multiple times,
// you will unlock the new color variant"): five of each kind, 2 to 5 stars, and three more colours of every one (`base`: the weapon
// it is a colour of; copies 2, 3 and 4 open them in this order). Staffs came with streaks and months before, swords with leagues,
// spell books with the spells you had learned.
export type WeaponKind = 'staff' | 'sword' | 'book';
export const WEAPON_KINDS: readonly WeaponKind[] = ['staff', 'sword', 'book'];
export interface StaffDef { id: string; name: string; kind: WeaponKind; rarity: Rarity; gem: string; blurb: string;
  /** a colour of this weapon: its blade, cover or wood leans to `tint`, its metal is `metal`, its light is `gem` */
  base?: string; tint?: string; metal?: string;
  /** 0.9.9.9.9.5: a blade (it fills with light as you write and casts a slash wave); round 13: a spell book, opened while you write */
  sword?: boolean; book?: boolean }
const weapon = (kind: WeaponKind, rarity: Rarity, id: string, name: string, gem: string, blurb: string, colours: Array<[id: string, name: string, tint: string, gem: string, metal?: string]>): StaffDef[] => {
  const of = { kind, rarity, blurb, ...(kind === 'sword' ? { sword: true } : kind === 'book' ? { book: true } : {}) };
  return [{ id, name, gem, ...of }, ...colours.map(([cid, cname, tint, cgem, metal]) => ({ id: cid, name: cname, gem: cgem, ...of, base: id, tint, ...(metal ? { metal } : {}) }))];
};
export const STAFFS: readonly StaffDef[] = [
  ...weapon('staff', 2, 'verdant', 'Verdant Staff', '#6dff6a', 'Carved from an ancient tree. It channels the natural energy of the earth and life.',
    [['blossom', 'Blossom Staff', '#ffb8d8', '#ff7ab8'], ['moon', 'Moon Staff', '#f2f0ff', '#fff6c8'], ['wisteria', 'Wisteria Staff', '#c3a2ff', '#a06bff']]),
  ...weapon('staff', 3, 'ember', 'Ember Staff', '#ff7a1a', 'Forged from volcanic rock and blessed by fire spirits.',
    [['jade', 'Jade Staff', '#7dffb0', '#3dff8a'], ['maple', 'Maple Staff', '#ff5a3a', '#ff3a2a'], ['foxfire', 'Foxfire Staff', '#8fd8ff', '#43b9ff']]),
  ...weapon('staff', 4, 'tide', 'Tide Staff', '#3fb8ff', 'Crafted from crystal and oceanic runes. It flows with the tides.',
    [['frost', 'Frost Staff', '#d8f4ff', '#bfefff'], ['abyss', 'Abyss Staff', '#3a5cff', '#2a4dff'], ['coral', 'Coral Staff', '#ffb3a0', '#ff7a6b']]),
  ...weapon('staff', 4, 'storm', 'Storm Staff', '#b26bff', 'A relic of the sky temples. It channels lightning.',
    [['redstorm', 'Crimson Storm Staff', '#ffb0a8', '#ff4136'], ['skystorm', 'Sky Storm Staff', '#b8f4ff', '#38d8ff'], ['goldstorm', 'Golden Storm Staff', '#ffe9a0', '#ffc928']]),
  // (the owner: "the storm staff is not 5 star, it is a 4 star weapon, only void staff of all staffs is 5 star, same for celestial and the white book")
  ...weapon('staff', 5, 'void', 'Void Staff', '#4a7dff', 'An ancient, otherworldly artifact. It bends reality and commands the unknown.',
    [['nebula', 'Nebula Staff', '#ff9be8', '#ff4fd0'], ['eclipse', 'Eclipse Staff', '#ffcf6a', '#ffb52e'], ['aurora', 'Aurora Staff', '#9effc9', '#2effa0']]),
  // 0.9.9.9.9.5: swords, each better than the last
  ...weapon('sword', 2, 'iron', 'Iron Blade', '#c9a8ff', 'A plain steel blade with a violet gem. Its slash flies true.',
    [['bronze', 'Bronze Blade', '#e3a56c', '#ffb066', '#8a5a34'], ['jadeblade', 'Jade Blade', '#a6e3bd', '#5fe89a', '#6b7a4c'], ['blackiron', 'Black Iron Blade', '#565a68', '#ff5a5a', '#2e2c36']]),
  ...weapon('sword', 3, 'longsword', 'Crystal Longsword', '#5fe2ff', 'An ice-blue crystal blade with winged guards. It hums when it fills with light.',
    [['rubysword', 'Ruby Longsword', '#ff9aa8', '#ff4f6a', '#c77a86'], ['emeraldsword', 'Emerald Longsword', '#9af0b8', '#3df08a', '#6fb78c'], ['ambersword', 'Amber Longsword', '#ffd89a', '#ffb02e', '#c99a5a']]),
  ...weapon('sword', 4, 'saber', 'Amethyst Saber', '#b46cff', 'A violet blade with a horned guard and a ribbon of light winding up it.',
    [['rosesaber', 'Rose Saber', '#f6a3c4', '#ff5fa2', '#d8b0a0'], ['tealsaber', 'Teal Saber', '#8fe3dc', '#2fe0d0', '#b9c7c9'], ['obsidiansaber', 'Obsidian Saber', '#4a4660', '#ff8a2a', '#8c6a3a']]),
  ...weapon('sword', 4, 'katana', 'Halo Blade', '#7fefff', 'A pale moonlit blade with a glowing hamon. Its slash is silver and cyan.',
    [['sakurablade', 'Sakura Blade', '#ffd9e8', '#ff8cc0', '#5a2f40'], ['bloodmoon', 'Blood Moon Blade', '#e8c2c2', '#ff3b3b', '#2a1a1c'], ['midnight', 'Midnight Blade', '#5b6496', '#8a7bff', '#1a1c30']]),
  ...weapon('sword', 5, 'dragonfang', 'Celestial Blade', '#b48cff', 'A wavy blade, a crescent-moon guard inlaid with enamel and gold, and stars. The grandest blade of all.',
    [['solarblade', 'Solar Blade', '#ffe3a8', '#ffb021', '#e0a03c'], ['dragonfire', 'Dragonfire Blade', '#ffb3a0', '#ff4a2a', '#b8862f'], ['northstar', 'North Star Blade', '#c2f6ee', '#3ff0d0', '#cfd8e6']]),
  // 0.9.9.9.9.9 (round 13, the owner: "lets make a new gun types, a spell books, so there will be 5 thick books, from the simplest
  // design one to the big well designed book with aura")
  ...weapon('book', 2, 'primer', 'Apprentice Primer', '#ff9a6b', 'A worn leather primer. Its first spell is a beam of light, straight from the palm.',
    [['mossprimer', 'Moss Primer', '#4a6b3a', '#8fe060'], ['indigoprimer', 'Indigo Primer', '#3a4278', '#7f9bff'], ['scarletprimer', 'Scarlet Primer', '#8a2f36', '#ff6b7a']]),
  ...weapon('book', 3, 'codex', 'Azure Codex', '#46b8ff', 'Blue cloth, silver corners and a sapphire. Two ribbons of light wind round its beam.',
    [['rubycodex', 'Crimson Codex', '#8f1f34', '#ff4f6a', '#e6cfa0'], ['emeraldcodex', 'Emerald Codex', '#14633f', '#37e08a', '#d8d2a8'], ['ivorycodex', 'Ivory Codex', '#d9cfba', '#ffc46b', '#b98a4e']]),
  ...weapon('book', 4, 'earthtome', 'Tome of Earth', '#e0a04a', 'Bound in clay and moss. The ground rises, closes round the enemy in thick layers, and bursts.',
    [['claytome', 'Tome of Red Clay', '#9a4a30', '#ff7a45'], ['mosstome', 'Tome of the Deep Forest', '#3e5a34', '#86e05a'], ['ashtome', 'Tome of Ash', '#55525a', '#c9b8ff']]),
  ...weapon('book', 4, 'stonetome', 'Stone Folio', '#7dffc9', 'Covers of carved slate, banded with iron. Boulders bury the enemy, and the light inside breaks them apart.',
    [['lavafolio', 'Lava Folio', '#3a3236', '#ff6a2a', '#241d20'], ['marblefolio', 'Marble Folio', '#d8dae0', '#6fb8ff', '#8c92a0'], ['rosefolio', 'Rose Quartz Folio', '#c99aa8', '#ff8cc8', '#6a4a58']]),
  ...weapon('book', 5, 'heaventome', 'Scripture of Heaven', '#ffe08a', 'Ivory and gold, with a light of its own. It calls a pillar of light down from the sky.',
    [['nightscripture', 'Scripture of Night', '#23264e', '#9fb0ff', '#cfd6ea'], ['dawnscripture', 'Scripture of Dawn', '#f3c4c0', '#ff9a8a', '#e7b85a'], ['seascripture', 'Scripture of the Sea', '#0f5f6b', '#4ff0e0', '#e6cf8a']]),
];
export type StaffId = string;
export const isStaff = (x: unknown): x is StaffId => STAFFS.some((s) => s.id === x);
/** 0.9.9.9.9.5: a sword, not a staff (no three.js needed to ask) */
export const isSwordId = (s: string | null | undefined) => !!s && !!STAFFS.find((x) => x.id === s)?.sword;
/** 0.9.9.9.9.9 (round 13): a spell book, not a staff */
export const isBookId = (s: string | null | undefined) => !!s && !!STAFFS.find((x) => x.id === s)?.book;
export const staffOf = (s: string | null | undefined) => STAFFS.find((x) => x.id === s) ?? STAFFS[0];
/** 0.9.9.9.9.9 (round 14): the weapon a colour belongs to (itself, when it is one) */
export const weaponOf = (s: string | null | undefined): string => { const d = staffOf(s); return d.base ?? d.id; };
/** its colours, in the order the copies open them: [the weapon, 2nd copy, 3rd, 4th] */
export const coloursOf = (base: string): StaffDef[] => STAFFS.filter((x) => x.id === base || x.base === base);

// ── gradual unlocks: new players start with Reading and Rapid ──────────────────────────────────
/** Level needed to create a room or queue for a mode (joining a friend's room by code or invite is always allowed).
 *  Since 0.9.9 every mode is open from the start (only kana beginners wait for Deck Duel). */
export const MODE_LEVEL: Record<string, number> = { reading: 0, rapid: 0, writing: 0, boss: 0, deck: 0, chess: 0, clash: 0 };
export const modeUnlocked = (mode: string, xp: number, admin = false) => beta.open || admin || levelOf(xp) >= (MODE_LEVEL[mode] ?? 0);

/** More "Struggling spells" waiting than this → the game modes lock until you study them. */
export const STUDY_LOCK = 100;

// ── characters ─────────────────────────────────────────────────────────────────
export type { Avatar };
/**
 * 0.9.9.9.5.2: your character is yours to choose (Customize → Character) — it was decided by the hardest level you
 * picked (hiragana: a goblin … N1: a wizard). Everyone starts as the Goblin; climbing the Daily challenge leagues
 * unlocks the Knight (N5; 0.9.9.9.6.2 — it was N4), the Witch (N3) and the Wizard (N2).
 */
export const CHARACTERS = ['goblin', 'knight', 'witch', 'wizard'] as const;
export type CharacterId = (typeof CHARACTERS)[number];
export const isCharacter = (x: unknown): x is CharacterId => CHARACTERS.includes(x as CharacterId);
/** 0.9.9.9.9.5: a character comes with a `level` (it was a Daily challenge league's — the swords are those now) */
export interface CharacterDef { id: CharacterId; name: string; rarity: Rarity; level: number; blurb: string }
export const CHARACTER_DEFS: readonly CharacterDef[] = [
  { id: 'goblin', rarity: 2, name: 'Goblin', level: 0, blurb: 'Small, quick and up to mischief - every wizard-to-be starts out as a goblin.' },
  { id: 'knight', rarity: 3, name: 'Knight', level: 5, blurb: 'Plate armour, a red plume and a steady hand on the staff.' },
  { id: 'witch', rarity: 4, name: 'Witch', level: 10, blurb: 'A wide hat, a moon at her belt and a robe the colour of night.' },
  { id: 'wizard', rarity: 5, name: 'Wizard', level: 15, blurb: 'The tall hat and the long cloak - a master of the kanji arts.' },
];
/** the Daily challenge leagues, low to high (as the server's DailyService) */
export const DAILY_LEAGUES = ['KANA', 'N5', 'N4', 'N3', 'N2', 'N1'] as const;
/** your league, from your unlocks ("dleague:N4"; none = the Kana league) */
export const leagueIn = (unlocks: readonly string[] | null | undefined): string => {
  const l = (unlocks ?? []).find((x) => x.startsWith('dleague:'))?.slice(8);
  return l && (DAILY_LEAGUES as readonly string[]).includes(l) ? l : 'KANA';
};
/** 0.9.9.9.9.5: by your level (a character earned in a league before stays yours: "own:char:<id>") */
export const characterUnlocked = (id: CharacterId, unlocks: readonly string[] | null | undefined, xp = 0) => {
  const need = CHARACTER_DEFS.find((d) => d.id === id)?.level ?? 0;
  return beta.open || need <= 0 || levelOf(xp) >= need || (unlocks ?? []).includes(`own:char:${id}`);
};
/** the character kept in your unlocks as "char:<id>" (no new column); the Goblin until you pick another */
export const characterOf = (unlocks: readonly string[] | null | undefined): CharacterId => {
  const c = (unlocks ?? []).find((x) => x.startsWith('char:'))?.slice(5);
  return isCharacter(c) ? c : 'goblin';
};

// ── hiragana first: a new player who hasn't mastered かな yet only gets かな words (Settings → "I've mastered hiragana") ──
export const KANA_BEGINNER = 'flag:kana-beginner';
export const isKanaBeginner = (unlocks?: readonly string[] | null) => !!unlocks?.includes(KANA_BEGINNER);
/** A beginner's levels: only the kana ones — hiragana, and katakana if picked (and at least hiragana). */
export function levelsFor<T extends string>(levels: readonly T[], beginner: boolean): T[] {
  if (!beginner) return [...levels];
  const kana = levels.filter((l) => l === 'KANA' || l === 'KATA');
  return kana.length ? kana : ['KANA' as T];
}

/** ISO week number of a day ('YYYY-MM-DD'): weeks start on Monday, week 1 holds the year's first Thursday. */
export function isoWeek(day: string): number {
  const d = new Date(`${day}T00:00:00Z`);
  const dow = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dow); // the Thursday of this week decides the year
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

// ── 0.9.9.7: combo poses (Customize → Combo pose): what your character does while on fire ─────────────
export const POSES = ['none', 'float', 'aim', 'twohand'] as const; // 0.9.9.7.1: Lotus removed
export type PoseId = (typeof POSES)[number];
export const isPose = (x: unknown): x is PoseId => POSES.includes(x as PoseId);
/** 0.9.9.9.9.9 (round 14): bought in the shop for coins (they came with the spells you had learned) */
export interface PoseDef { id: PoseId; name: string; price: number; rarity: Rarity; blurb: string }
export const POSE_DEFS: readonly PoseDef[] = [
  { id: 'none', name: 'Standing', price: 0, rarity: 2, blurb: 'Your usual stance - feet on the ground, the staff at your side.' },
  { id: 'twohand', name: 'Channel', price: 1500, rarity: 3, blurb: 'Both hands on the staff, upright in front of you, gathering power.' },
  { id: 'aim', name: 'Duelist', price: 1500, rarity: 3, blurb: 'Side-on to your opponent, the staff held out straight at them, its core pointed their way.' },
  { id: 'float', name: 'Levitation', price: 1500, rarity: 3, blurb: 'You rise into the air, one leg bent, as if the magic lifts you.' },
];

/** the pose kept in your unlocks as "pose:<id>" (no new column needed) */
export const poseOf = (unlocks: readonly string[] | null | undefined): PoseId => { const p = (unlocks ?? []).find((x) => x.startsWith('pose:'))?.slice(5); return isPose(p) ? p : 'none'; };
