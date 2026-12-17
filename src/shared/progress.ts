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
/** Closed beta switch: true opens every background, flame, staff and game mode to everyone. Off since 0.9.9.1
 *  (unlocks are earned again, with lower requirements: modes at level 1, skins at level / streak 10 at most). */
export const beta = { open: false };

// ── backgrounds ────────────────────────────────────────────────────────────────
export const BACKGROUNDS = [
  { id: 'forest', name: 'Forest', level: 0 },
  { id: 'swamp', name: 'Swamp', level: 3 },
  { id: 'plains', name: 'Plains', level: 5 },
  { id: 'castle', name: 'Castle', level: 8 },
  { id: 'worldtree', name: 'World Tree', level: 10 },
] as const;
export type BackgroundId = (typeof BACKGROUNDS)[number]['id'];
export const isBackground = (x: unknown): x is BackgroundId => BACKGROUNDS.some((b) => b.id === x);
export const unlocked = (bg: BackgroundId, xp: number) => beta.open || levelOf(xp) >= BACKGROUNDS.find((b) => b.id === bg)!.level;

// ── seasons: each month has goals; completing them unlocks that month's reward (a flame or a staff) ──
/** Twelve themes, one per calendar month; even months give a flame, odd months a staff. */
export const SEASONS = [
  { month: 1, name: 'Frost', reward: 'staff:frost' },
  { month: 2, name: 'Sakura', reward: 'flame:sakura' },
  { month: 3, name: 'Blossom', reward: 'staff:blossom' },
  { month: 4, name: 'Rain', reward: 'flame:rain' },
  { month: 5, name: 'Jade', reward: 'staff:jade' },
  { month: 6, name: 'Sun', reward: 'flame:sun' },
  { month: 7, name: 'Abyss', reward: 'staff:abyss' },
  { month: 8, name: 'Thunder', reward: 'flame:thunder' },
  { month: 9, name: 'Moon', reward: 'staff:moon' },
  { month: 10, name: 'Harvest', reward: 'flame:harvest' },
  { month: 11, name: 'Maple', reward: 'staff:maple' },
  { month: 12, name: 'Starlight', reward: 'flame:starlight' },
] as const;
/** The same three goals every month (counted on the player's own calendar days). */
// ── avatar borders (0.9.9.3): round your profile picture, by level ──────────────────────────────────
export interface BorderDef { id: string; name: string; level: number; blurb: string; /** earned another way (an unlock id), not by level */ unlock?: string; /** 0.9.9.9.6: a Daily challenge league's */ league?: string }
export const BORDERS: readonly BorderDef[] = [
  { id: 'none', name: 'No border', level: 0, blurb: 'Just your picture.' },
  // 0.9.9.9.6.2: the level borders (Apprentice, Adept, Master, Archmage) are gone — the Beta one and the leagues' stay
  { id: 'beta', name: 'Beta', level: 0, unlock: 'border:beta', blurb: 'A platinum ring with a BETA tag - for everyone who finished the tutorial during the beta.' },
  // 0.9.9.9.6: the Daily challenge leagues — each league reached, its own frame (0.9.9.9.6.2: N5–N1 animated, painted)
  { id: 'lg-kana', name: 'Kana League', level: 0, league: 'KANA', blurb: 'Cherry-blossom pink, かな at its foot - play your first Daily challenge.' },
  { id: 'lg-n5', name: 'N5 League', level: 0, league: 'N5', blurb: 'Polished silver with four glinting gems - reach the N5 league.' },
  { id: 'lg-n4', name: 'N4 League', level: 0, league: 'N4', blurb: 'Ice-blue crystal with sharp shards and drifting sparkles - reach the N4 league.' },
  { id: 'lg-n3', name: 'N3 League', level: 0, league: 'N3', blurb: 'Gilded gold wrapped in flowing ribbons, a star gem at the crest - reach the N3 league.' },
  { id: 'lg-n2', name: 'N2 League', level: 0, league: 'N2', blurb: 'An arcane ring of violet light around a horned gold frame - reach the N2 league.' },
  { id: 'lg-n1', name: 'N1 League', level: 0, league: 'N1', blurb: 'The legend: a radiant crown of gold rays around a ring of runes - reach the N1 league, the highest.' },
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

// ── the daily streak (0.9.9.3): a day counts once all four tasks are done ───────────────────────────────
// 0.9.9.9.9.6: two tasks — the owner: "remove the 10 spell learning for daily tasks, only quiz and daily challenge"
// (both done: the streak goes up and +500 XP)
export const DAILY_TASKS = [
  // 0.9.9.7.1: the JLPT quiz OR a reading passage — one task (three a day, not four)
  { id: 'practice', label: '7/10 in any quiz', target: 1 }, // (0.9.9.9.9.6 round 5: the JLPT or the onomatopoeia quiz; a reading passage at 4/8 still counts)
  { id: 'daily', label: 'Play the daily challenge', target: 1 },
  // 0.9.9.9.9.7 (round 2, the owner: "one grammar lesson for the daily streak — and if they have completed all of them, it
  // is done automatically")
  // (0.9.9.9.9.9 round 6, the owner: "in daily tasks, you should either do grammar lesson, or study 10 spells")
  { id: 'grammar', label: 'Pass a grammar lesson or study 10 spells', target: 1 },
] as const;
/** 0.9.9.9.9.9 (round 6): the spells studied that do the grammar task instead of a lesson */
export const TASK_SPELLS = 10;
/** 0.9.9.4.3: a quiz counts for the daily task at 7/10 or better, a passage at 4/8 (the same share of a shorter one) */
export const TASK_PASS = { quiz: 0.7, passage: 0.5 } as const;
export const taskPassed = (task: 'quiz' | 'passage', score: number, total: number) => total > 0 && score / total >= TASK_PASS[task] - 1e-9;
export type DailyTaskId = (typeof DAILY_TASKS)[number]['id'];
export interface DailyTaskState { id: DailyTaskId; label: string; target: number; value: number }

export const MONTH_GOALS = [
  { id: 'days', label: 'Play on 12 different days', target: 12 },
  { id: 'wins', label: 'Win 10 games', target: 10 },
  { id: 'reviews', label: 'Pass 150 flashcards in Study spells', target: 150 },
] as const;
export type MonthGoalId = (typeof MONTH_GOALS)[number]['id'];
export const seasonOf = (day: string) => SEASONS[Number(day.slice(5, 7)) - 1] ?? SEASONS[0];

// ── combo flames (5+ in a row, and Deck Duel powers): by level, or a month's reward ───────────────
export interface FlameDef { id: string; name: string; level: number; color: string; season?: number }
export const FLAMES: readonly FlameDef[] = [
  { id: 'blue', name: 'Light blue', level: 0, color: '#6ee7ff' },
  { id: 'purple', name: 'Purple', level: 5, color: '#b26bff' },
  { id: 'sakura', name: 'Sakura', level: 0, color: '#ff8ccf', season: 2 },
  { id: 'rain', name: 'Rain', level: 0, color: '#3fd9c4', season: 4 },
  { id: 'sun', name: 'Sun', level: 0, color: '#ffd23f', season: 6 },
  { id: 'thunder', name: 'Thunder', level: 0, color: '#e8e2ff', season: 8 },
  { id: 'harvest', name: 'Harvest', level: 0, color: '#ff8a2a', season: 10 },
  { id: 'starlight', name: 'Starlight', level: 0, color: '#fff0a0', season: 12 },
];
export type FlameId = string;
export const isFlame = (x: unknown): x is FlameId => FLAMES.some((f) => f.id === x);
export const flameUnlocked = (f: FlameId, xp: number, unlocks: readonly string[] = []) => {
  const d = FLAMES.find((x) => x.id === f);
  if (!d) return false;
  if (beta.open) return true;
  return d.season ? unlocks.includes(`flame:${d.id}`) : levelOf(xp) >= d.level;
};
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

// ── magic staffs: by best login streak, or a month's reward (a recoloured classic staff) ──────────
/** 0.9.9.9.9.5: `sword` — a blade, the reward for passing a Daily challenge `league` (it fills with light as you write and casts a slash wave) */
export interface StaffDef { id: string; name: string; streak: number; gem: string; blurb: string; season?: number; base?: string; tint?: string; sword?: boolean; league?: string;
  /** 0.9.9.9.9.9 (round 13): a spell book, opened while you write - yours once you have learned that many spells */
  book?: boolean; learned?: number }
export const STAFFS: readonly StaffDef[] = [
  { id: 'verdant', name: 'Verdant Staff', streak: 0, gem: '#6dff6a', blurb: 'Carved from an ancient tree. It channels the natural energy of the earth and life.' },
  { id: 'ember', name: 'Ember Staff', streak: 3, gem: '#ff7a1a', blurb: 'Forged from volcanic rock and blessed by fire spirits.' },
  { id: 'tide', name: 'Tide Staff', streak: 5, gem: '#3fb8ff', blurb: 'Crafted from crystal and oceanic runes. It flows with the tides.' },
  { id: 'storm', name: 'Storm Staff', streak: 8, gem: '#b26bff', blurb: 'A relic of the sky temples. It channels lightning.' },
  { id: 'void', name: 'Void Staff', streak: 10, gem: '#4a7dff', blurb: 'An ancient, otherworldly artifact. It bends reality and commands the unknown.' },
  { id: 'frost', name: 'Frost Staff', streak: 0, season: 1, base: 'tide', tint: '#d8f4ff', gem: '#bfefff', blurb: 'January reward. Rimed with ice that never melts.' },
  { id: 'blossom', name: 'Blossom Staff', streak: 0, season: 3, base: 'verdant', tint: '#ffb8d8', gem: '#ff7ab8', blurb: 'March reward. A branch that flowers whenever it casts.' },
  { id: 'jade', name: 'Jade Staff', streak: 0, season: 5, base: 'ember', tint: '#7dffb0', gem: '#3dff8a', blurb: 'May reward. Carved from one piece of temple jade.' },
  { id: 'abyss', name: 'Abyss Staff', streak: 0, season: 7, base: 'tide', tint: '#3a5cff', gem: '#2a4dff', blurb: 'July reward. Pulled from the deepest trench of the sea.' },
  { id: 'moon', name: 'Moon Staff', streak: 0, season: 9, base: 'verdant', tint: '#f2f0ff', gem: '#fff6c8', blurb: 'September reward. Silver light of the harvest moon.' },
  { id: 'maple', name: 'Maple Staff', streak: 0, season: 11, base: 'ember', tint: '#ff5a3a', gem: '#ff3a2a', blurb: 'November reward. Burning red like autumn leaves.' },
  // 0.9.9.9.9.5: swords, each better than the last — by level
  { id: 'iron', name: 'Iron Blade', streak: 0, sword: true, league: 'KANA', gem: '#c9a8ff', blurb: 'A plain steel blade with a violet gem. Its slash flies true.' },
  { id: 'longsword', name: 'Crystal Longsword', streak: 0, sword: true, league: 'N5', gem: '#5fe2ff', blurb: 'An ice-blue crystal blade with winged guards. It hums when it fills with light.' },
  { id: 'saber', name: 'Amethyst Saber', streak: 0, sword: true, league: 'N4', gem: '#b46cff', blurb: 'A violet blade with a horned guard and a ribbon of light winding up it.' },
  { id: 'katana', name: 'Halo Blade', streak: 0, sword: true, league: 'N3', gem: '#7fefff', blurb: 'A pale moonlit blade with a glowing hamon. Its slash is silver and cyan.' },
  { id: 'dragonfang', name: 'Celestial Blade', streak: 0, sword: true, league: 'N2', gem: '#b48cff', blurb: 'A wavy blade, a crescent-moon guard inlaid with enamel and gold, and stars. The grandest blade of all.' }, // (0.9.9.9.9.7 round 9: the crescent guard of round 6/7)
  // 0.9.9.9.9.9 (round 13, the owner: "lets make a new gun types, a spell books, so there will be 5 thick books, from the simplest
  // design one to the big well designed book with aura"): by the spells you have learned - a book fills with what you know
  { id: 'primer', name: 'Apprentice Primer', streak: 0, book: true, learned: 25, gem: '#ff9a6b', blurb: 'A worn leather primer. Its first spell is a beam of light, straight from the palm.' },
  { id: 'codex', name: 'Azure Codex', streak: 0, book: true, learned: 75, gem: '#46b8ff', blurb: 'Blue cloth, silver corners and a sapphire. Two ribbons of light wind round its beam.' },
  { id: 'earthtome', name: 'Tome of Earth', streak: 0, book: true, learned: 150, gem: '#e0a04a', blurb: 'Bound in clay and moss. The ground rises, closes round the enemy in thick layers, and bursts.' },
  { id: 'stonetome', name: 'Stone Folio', streak: 0, book: true, learned: 300, gem: '#7dffc9', blurb: 'Covers of carved slate, banded with iron. Boulders bury the enemy, and the light inside breaks them apart.' },
  { id: 'heaventome', name: 'Scripture of Heaven', streak: 0, book: true, learned: 500, gem: '#ffe08a', blurb: 'Ivory and gold, with a light of its own. It calls a pillar of light down from the sky.' },
];
export type StaffId = string;
export const isStaff = (x: unknown): x is StaffId => STAFFS.some((s) => s.id === x);
/** Classic staffs unlock by your best login streak (a broken streak never takes one away); seasonal ones by monthly goals. */
export const staffUnlocked = (s: StaffId, bestStreak: number, unlocks: readonly string[] = [], xp = 0, learned = 0) => {
  const d = STAFFS.find((x) => x.id === s);
  if (!d) return false;
  if (beta.open) return true;
  if (d.league) return leagueReached(d.league, unlocks) || unlocks.includes(`staff:${d.id}`); // (0.9.9.9.9.5: the swords — a league's; or kept from before. round 7: reaching it)
  void xp;
  if (d.book) return learned >= (d.learned ?? Infinity) || unlocks.includes(`staff:${d.id}`); // (0.9.9.9.9.9 round 13: the spell books)
  return d.season ? unlocks.includes(`staff:${d.id}`) : (bestStreak ?? 0) >= d.streak;
};
/** 0.9.9.9.9.5: a sword, not a staff (no three.js needed to ask) */
export const isSwordId = (s: string | null | undefined) => !!s && !!STAFFS.find((x) => x.id === s)?.sword;
/** 0.9.9.9.9.9 (round 13): a spell book, not a staff */
export const isBookId = (s: string | null | undefined) => !!s && !!STAFFS.find((x) => x.id === s)?.book;
export const staffOf = (s: string | null | undefined) => STAFFS.find((x) => x.id === s) ?? STAFFS[0];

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
export interface CharacterDef { id: CharacterId; name: string; level: number; blurb: string }
export const CHARACTER_DEFS: readonly CharacterDef[] = [
  { id: 'goblin', name: 'Goblin', level: 0, blurb: 'Small, quick and up to mischief - every wizard-to-be starts out as a goblin.' },
  { id: 'knight', name: 'Knight', level: 5, blurb: 'Plate armour, a red plume and a steady hand on the staff.' },
  { id: 'witch', name: 'Witch', level: 10, blurb: 'A wide hat, a moon at her belt and a robe the colour of night.' },
  { id: 'wizard', name: 'Wizard', level: 15, blurb: 'The tall hat and the long cloak - a master of the kanji arts.' },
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
/** `learned`: unlocks once you have learned that many spells (0.9.9.7.1 — it was a level) */
export interface PoseDef { id: PoseId; name: string; learned: number; blurb: string }
export const POSE_DEFS: readonly PoseDef[] = [
  { id: 'none', name: 'Standing', learned: 0, blurb: 'Your usual stance - feet on the ground, the staff at your side.' },
  // 0.9.9.8.2: Channel first (100), Levitation last (300)
  { id: 'twohand', name: 'Channel', learned: 100, blurb: 'Both hands on the staff, upright in front of you, gathering power.' },
  { id: 'aim', name: 'Duelist', learned: 200, blurb: 'Side-on to your opponent, the staff held out straight at them, its core pointed their way.' },
  { id: 'float', name: 'Levitation', learned: 300, blurb: 'You rise into the air, one leg bent, as if the magic lifts you.' },
];

/** the pose kept in your unlocks as "pose:<id>" (no new column needed) */
export const poseOf = (unlocks: readonly string[] | null | undefined): PoseId => { const p = (unlocks ?? []).find((x) => x.startsWith('pose:'))?.slice(5); return isPose(p) ? p : 'none'; };
export const poseUnlocked = (id: PoseId, learned: number) => learned >= (POSE_DEFS.find((d) => d.id === id)?.learned ?? Infinity);
