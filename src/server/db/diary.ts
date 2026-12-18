// 0.9.9.9.9.9 (round 15, the owner: "i turned off the AIs, but the computes are still high"): how long the database has been awake and what
// woke it. Neon counts the time a database is awake, and it goes to sleep after five quiet minutes: one question at night costs as much as
// five minutes of playing. Kept in memory since the server started (writing it down would wake the database), shown in the admin's Stats.

/** Neon's free plan: asleep after this long without a question */
export const SLEEPS_AFTER = 5 * 60_000;
const KEEP = 60;

export interface DbReport { since: number; awakeMs: number; asked: number; wakes: Array<{ at: number; by: string }>; by: Array<{ by: string; n: number }> }
export class DbDiary {
  private since: number; private last = -Infinity; private awake = 0; private asked = 0;
  private cause = 'The server started';
  private wakes: Array<{ at: number; by: string }> = [];
  private times = new Map<string, number>();
  constructor(private readonly now: () => number = Date.now) { this.since = now(); }
  /** what is going on now (a call, a message, a timer): the next question to the database is its */
  why(by: string) { this.cause = by; }
  /** the database was asked something */
  ask() {
    const t = this.now(), quiet = t - this.last;
    this.asked++;
    if (quiet > SLEEPS_AFTER) {
      this.awake += SLEEPS_AFTER; // (it stays awake that long after this one, whatever comes)
      this.wakes = [...this.wakes, { at: t, by: this.cause }].slice(-KEEP);
      this.times.set(this.cause, (this.times.get(this.cause) ?? 0) + 1);
    } else this.awake += quiet;
    this.last = t;
  }
  report(): DbReport {
    const t = this.now(), tail = Math.max(0, SLEEPS_AFTER - (t - this.last)); // (the part of the last five minutes that has not passed yet)
    return { since: this.since, awakeMs: Math.max(0, this.awake - (Number.isFinite(tail) ? tail : 0)), asked: this.asked, wakes: [...this.wakes].reverse(), by: [...this.times].map(([by, n]) => ({ by, n })).sort((a, b) => b.n - a.n) };
  }
}
export const dbDiary = new DbDiary();
