import { LEVELS, studyLevelOf, type Level } from '../../shared/protocol';
import { GRAMMAR } from '../../shared/grammar';
import { DAILY_TASKS, MONTH_GOALS, TASK_SPELLS, seasonOf, type DailyTaskState, type MonthGoalId } from '../../shared/progress';
import type { DayActivity, Store, UserRecord } from '../db/Store';
import { VOCAB } from '../vocab';
import { now } from '../now';
import { isMasteredMark, kanaPercent } from '../../shared/kanachart';

/** How a word stands in your study set (Progress → mastery grid). */
export const Mastery = { Unseen: 0, New: 1, Learning: 2, Learned: 3, Mastered: 4 } as const;
/** A card counts as mastered once its review interval reaches three weeks. */
export const MASTERED_DAYS = 21;
/** 0–100: how far along a word is (0.9.9.4.2: the bar under each tile) — mastered at a 3-week interval. */
export function progressOf(c?: { state: string; intervalDays: number; reps: number } | null): number {
  if (!c) return 0;
  if (c.state === 'new') return 4;
  if (c.state !== 'review') return Math.min(30, 10 + c.reps * 5);
  return Math.round(35 + 65 * Math.min(1, Math.log1p(c.intervalDays) / Math.log1p(MASTERED_DAYS)));
}

export interface MonthProgress {
  month: string; // YYYY-MM
  name: string; // the season's theme
  reward: string; // 'flame:harvest' / 'staff:maple'
  goals: Array<{ id: MonthGoalId; label: string; target: number; value: number }>;
  done: boolean;
  unlocked: boolean;
}
export interface ProgressPage {
  /** last 26 weeks of activity (only days with something in them) */
  activity: DayActivity[];
  /** per level: every word as [kanji, Mastery] in the vocab order */
  mastery: Record<Level, Array<[string, number, number]>>;
  month: MonthProgress;
  /** 0.9.9.9.6.6: reviews due on each of the next 7 days (today counts what's overdue too) */
  forecast: number[];
}

const DAY_MS = 86_400_000;
/** XP for completing the day's four streak tasks */
export const STREAK_XP = 500;
export const shiftDay = (day: string, days: number) => new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * The player's day for things the server records without the browser's date (match results): their last
 * login day if it's within a day of the server's, otherwise the server's date.
 */
/** 0.9.9.9.7.1: the UTC offsets real time zones use, in minutes (UTC−12 … UTC+14) */
export const TZ_MIN = -12 * 60, TZ_MAX = 14 * 60;
/**
 * 0.9.9.9.7.1: the UTC offsets (minutes, inclusive) at which `day` is the date on the clock at the real moment `at` —
 * null when no real time zone has that date now.
 */
export function offsetsFor(day: string, at: number): [number, number] | null {
  const start = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
  if (!Number.isFinite(start)) return null;
  const lo = Math.max(TZ_MIN, Math.ceil((start - at) / 60_000));
  const hi = Math.min(TZ_MAX, Math.floor((start + DAY_MS - 1 - at) / 60_000));
  return lo <= hi ? [lo, hi] : null;
}

/**
 * The player's own date (YYYY-MM-DD from the app), if some real time zone is on that date now; else the server's.
 * (0.9.9.9.7.1: it was "within a day of the server's date" — yesterday, today and tomorrow were all taken at any hour,
 * so a daily limit could be had three times; now only the dates the world is really on at that moment — two, except
 * from 10:00 to 12:00 UTC, when UTC+14 is already on tomorrow and UTC−12 still on yesterday.)
 */
export function resolveToday(clientToday: unknown, at = now()): string {
  const server = new Date(at).toISOString().slice(0, 10);
  if (typeof clientToday !== 'string' || !offsetsFor(clientToday, at)) return server;
  return clientToday;
}

export function playerDay(u: Pick<UserRecord, 'loginDay'>, at = now()) {
  const server = new Date(at).toISOString().slice(0, 10);
  if (u.loginDay && Math.abs(Date.parse(u.loginDay) - Date.parse(server)) <= DAY_MS) return u.loginDay;
  return server;
}

/** Activity log, the Progress page and the monthly goals (with their seasonal rewards). */
export class ProgressService {
  constructor(private readonly store: Store) {}

  /** Record something the player did today, then check this month's goals. Returns a newly earned reward, if any. */
  async record(userId: string, day: string, delta: Parameters<Store['addActivity']>[2]): Promise<string | null> {
    await this.store.addActivity(userId, day, delta);
    await this.checkStreak(userId, day);
    return this.checkSeason(userId, day);
  }

  /** Today's daily tasks (Study 10 spells, a quiz, the daily challenge, a passage) and how far along each is. */
  async tasks(userId: string, day: string): Promise<DailyTaskState[]> {
    const a = (await this.store.activity(userId, day)).find((r) => r.day === day);
    // (0.9.9.9.9.9 round 6: the grammar task - a lesson, or 10 spells studied)
    const spells = (a?.reviews ?? 0) >= TASK_SPELLS ? 1 : 0;
    const value: Record<string, number> = { learn: a?.reviews ?? 0, practice: (a?.quizzes ?? 0) + (a?.passages ?? 0), daily: a?.challenges ?? 0, grammar: spells || await this.grammarToday(userId, day) };
    return DAILY_TASKS.map((t) => ({ id: t.id, label: t.label, target: t.target, value: Math.min(t.target, value[t.id] ?? 0) }));
  }

  /** 0.9.9.9.9.7 (round 2): a grammar lesson passed today — or every lesson passed already (nothing left to do) */
  async grammarToday(userId: string, day: string): Promise<number> {
    if ((await this.store.getValue(`grammarday:${userId}`)) === day) return 1;
    let passed: unknown = [];
    try { passed = JSON.parse((await this.store.getValue(`grammar:${userId}`)) ?? '[]'); } catch { /* none */ }
    return Array.isArray(passed) && passed.length >= GRAMMAR.length ? 1 : 0;
  }
  async grammarPassedToday(userId: string, day: string) {
    await this.store.setValue(`grammarday:${userId}`, day);
    await this.checkStreak(userId, day);
  }

  /** All the tasks done today → the streak goes up (once a day; a missed day starts it over). */
  async checkStreak(userId: string, day: string) {
    if (!(await this.tasks(userId, day)).every((t) => t.value >= t.target)) return;
    const u = await this.store.findById(userId);
    if (!u || u.streakDay === day) return;
    const streak = u.streakDay === shiftDay(day, -1) ? (u.streak ?? 0) + 1 : 1;
    await this.store.update(userId, { streakDay: day, streak, bestStreak: Math.max(u.bestStreak ?? 0, streak) });
    // the day's reward (0.9.9.3.3)
    await this.store.addXp(userId, STREAK_XP);
    await this.store.addActivity(userId, day, { xp: STREAK_XP });
  }

  async month(u: UserRecord, day: string): Promise<MonthProgress> {
    const first = `${day.slice(0, 8)}01`;
    const rows = await this.store.activity(u.id, first);
    const inMonth = rows.filter((r) => r.day.slice(0, 7) === day.slice(0, 7));
    const value: Record<MonthGoalId, number> = {
      days: inMonth.filter((r) => r.login || r.games > 0 || r.reviews > 0).length,
      wins: inMonth.reduce((n, r) => n + r.wins, 0),
      reviews: inMonth.reduce((n, r) => n + r.reviews, 0),
    };
    const season = seasonOf(day);
    const goals = MONTH_GOALS.map((g) => ({ id: g.id, label: g.label, target: g.target, value: Math.min(g.target, value[g.id]) }));
    return { month: day.slice(0, 7), name: season.name, reward: season.reward, goals, done: goals.every((g) => g.value >= g.target), unlocked: (u.unlocks ?? []).includes(season.reward) };
  }

  /** All three goals done → this month's reward is added to the player's unlocks (once). */
  async checkSeason(userId: string, day: string): Promise<string | null> {
    const u = await this.store.findById(userId);
    if (!u) return null;
    const m = await this.month(u, day);
    if (!m.done || m.unlocked) return null;
    await this.store.update(u.id, { unlocks: [...(u.unlocks ?? []), m.reward] });
    return m.reward;
  }

  async page(u: UserRecord, day: string): Promise<ProgressPage> {
    // a word can be in several decks: its best card counts (furthest along, longest interval)
    const score = (c: { state: string; intervalDays: number }) => (c.state === 'review' ? 1000 + c.intervalDays : c.state === 'new' ? 0 : 1);
    const cards = new Map<string, Awaited<ReturnType<Store['cards']>>[number]>();
    for (const c of await this.store.cards(u.id)) { const was = cards.get(c.vocabId); if (!was || score(c) > score(was)) cards.set(c.vocabId, c); }
    const mastery = Object.fromEntries([...LEVELS, 'ONO' as const].map((l) => [l, [] as Array<[string, number, number]>])) as Record<Level, Array<[string, number, number]>>;
    for (const v of VOCAB) {
      // 0.9.9.9.5: hiragana and katakana come from the Kana section
      if (v.level === 'KANA' || v.level === 'KATA') {
        const k = u.kana?.[v.kanji];
        mastery[v.level].push([v.kanji, !k ? Mastery.Unseen : isMasteredMark(k) ? Mastery.Mastered : k.s > 0 ? Mastery.Learning : Mastery.New, k ? (isMasteredMark(k) ? 100 : kanaPercent(k)) : 0]); // (0.9.9.9.6.3: 10 stars to master)
        continue;
      }
      const c = cards.get(v.id);
      const m = !c ? Mastery.Unseen
        : c.state === 'new' ? Mastery.New
        : c.state === 'review' ? (c.intervalDays >= MASTERED_DAYS ? Mastery.Mastered : Mastery.Learned)
        : Mastery.Learning;
      mastery[studyLevelOf(v)]?.push([v.kanji, m, progressOf(c)]);
    }
    // 0.9.9.9.6.6: what's coming — every card (each deck keeps its own schedule), by the day it's due
    const forecast = Array.from({ length: 7 }, () => 0);
    const dayStart = Date.parse(`${day}T00:00:00Z`);
    for (const c of await this.store.cards(u.id)) {
      if (c.state === 'new') continue;
      const i = Math.max(0, Math.floor((c.due - dayStart) / DAY_MS));
      if (i < 7) forecast[i]++;
    }
    return { activity: await this.store.activity(u.id, shiftDay(day, -26 * 7)), mastery, month: await this.month(u, day), forecast };
  }
}
