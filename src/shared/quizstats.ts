// 0.9.9.9.5.5: your quiz records (the Quizzes screen) — kept on the server with your account, so every device shows
// the same (they were in each device's own storage: a phone and a computer showed different numbers).
export type QuizKind = 'jlpt' | 'ono' | 'passage' | 'grammar'; // (0.9.9.9.9.8 round 10: the Grammar quiz)
export const QUIZ_KINDS: readonly QuizKind[] = ['jlpt', 'ono', 'passage', 'grammar'];
/** one quiz's record: best and last score, plays, the average (correct out of 10) and the times */
export interface QuizRecord {
  best: number; bestOf: number; last: number; lastOf: number; plays: number; at: number;
  sum10?: number; bestMs?: number; lastMs?: number; sumMs?: number; timed?: number;
  /** 0.9.9.9.9.8 (round 17): plays passed (7/10 or better) and failed — counted since then (see passFail) */
  passes?: number; fails?: number;
  /** 0.9.9.9.9.9 (round 4): the pass mark the passes and fails were counted at (none: 0.7) */
  mark?: number;
}
/**
 * 0.9.9.9.9.8 (round 17, the owner: "in quiz the percentage should show the pass rate not the score, also alongside that pass
 * rate show how many times passed and how many times failed (pass is 7/10 for all)")
 */
export const PASS_SHARE = 0.7;
/**
 * 0.9.9.9.9.9 (round 4, the owner: "Reading quiz should show stats out of 8 and the pass mark should be 4/8"): a reading
 * passage passes at half (4 of its 8 blanks, as its daily task always did), and its scores read out of 8
 */
export const passShare = (kind: QuizKind) => (kind === 'passage' ? 0.5 : PASS_SHARE);
/** the number of questions a quiz's average is shown out of */
export const scoreScale = (kind: QuizKind) => (kind === 'passage' ? 8 : 10);
export const isPass = (score: number, total: number, share = PASS_SHARE) => total > 0 && score / total >= share - 1e-9;
/**
 * a record's passes and fails, and its plays from before they were counted. A record whose best is under 7/10 failed every
 * time (that much is known); otherwise the earlier plays' results weren't kept, and they are left out of the pass rate.
 */
export function passFail(r: QuizRecord, share = PASS_SHARE): { passes: number; fails: number; uncounted: number; rate: number | null } {
  let passes = r.passes ?? 0, fails = r.fails ?? 0;
  if (r.passes === undefined && r.fails === undefined) { if (!isPass(r.best, r.bestOf, share)) fails = r.plays; }
  // (0.9.9.9.9.9 round 4) counted at a higher mark than this one: its passes still pass, but a fail there may pass here, so
  // those leave the pass rate (unless even the best score fails here: then every fail did)
  else if ((r.mark ?? PASS_SHARE) > share + 1e-9 && isPass(r.best, r.bestOf, share)) fails = 0;
  const uncounted = Math.max(0, r.plays - passes - fails);
  return { passes, fails, uncounted, rate: passes + fails ? passes / (passes + fails) : null };
}
export type QuizStats = Partial<Record<QuizKind, QuizRecord>>;

export const isQuizKind = (k: unknown): k is QuizKind => typeof k === 'string' && (QUIZ_KINDS as readonly string[]).includes(k);

/** a finished quiz added to its record (a new record object; `rec` is left as it was) */
export function addPlay(rec: QuizRecord | undefined, score: number, total: number, ms = 0, at = Date.now(), share = PASS_SHARE): QuizRecord {
  const r: QuizRecord = rec ? { ...rec } : { best: 0, bestOf: total, last: 0, lastOf: total, plays: 0, at: 0 };
  // (records from 0.9.9.9.5.2 had no average: it starts from what they had, the last score for each play)
  if (r.sum10 === undefined) r.sum10 = r.plays * (r.last / Math.max(1, r.lastOf)) * 10;
  // (round 17: the passes and fails — a record from before starts with what is known of it)
  if (r.passes === undefined || r.fails === undefined || Math.abs((r.mark ?? PASS_SHARE) - share) > 1e-9) { const pf = passFail(r, share); r.passes = pf.passes; r.fails = pf.fails; }
  if (share !== PASS_SHARE) r.mark = share; else delete r.mark;
  if (r.plays === 0 || score / total > r.best / Math.max(1, r.bestOf)) { r.best = score; r.bestOf = total; }
  r.last = score; r.lastOf = total; r.plays++; r.at = at;
  r.sum10 += (score / total) * 10;
  if (isPass(score, total, share)) r.passes!++; else r.fails!++;
  // a time that makes sense (not a quiz left open overnight)
  if (ms > 2000 && ms < 45 * 60_000) {
    r.lastMs = ms; r.bestMs = Math.min(r.bestMs ?? Infinity, ms);
    r.sumMs = (r.sumMs ?? 0) + ms; r.timed = (r.timed ?? 0) + 1;
  }
  return r;
}

const num = (v: unknown, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : undefined);
/** a record as sent by a device, checked (anything odd is dropped) */
export function cleanRecord(x: unknown): QuizRecord | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const plays = num(o.plays, 1e6), bestOf = num(o.bestOf, 1000), lastOf = num(o.lastOf, 1000);
  if (!plays || !bestOf || !lastOf) return null;
  const best = Math.min(num(o.best, 1000) ?? 0, bestOf), last = Math.min(num(o.last, 1000) ?? 0, lastOf);
  const r: QuizRecord = { best, bestOf, last, lastOf, plays: Math.round(plays), at: num(o.at, 1e14) ?? 0 };
  const sum10 = num(o.sum10, plays * 10); if (sum10 !== undefined) r.sum10 = sum10;
  const passes = num(o.passes, plays), fails = num(o.fails, plays); // (round 17)
  if (passes !== undefined && fails !== undefined && passes + fails <= plays) { r.passes = Math.round(passes); r.fails = Math.round(fails); }
  const mark = num(o.mark, 1); if (mark && r.passes !== undefined) r.mark = mark; // (0.9.9.9.9.9 round 4)
  const timed = num(o.timed, plays);
  if (timed) {
    r.timed = Math.round(timed);
    const bm = num(o.bestMs, 45 * 60_000), lm = num(o.lastMs, 45 * 60_000), sm = num(o.sumMs, timed * 45 * 60_000);
    if (bm) r.bestMs = bm; if (lm) r.lastMs = lm; if (sm) r.sumMs = sm;
  }
  return r;
}
export function cleanStats(x: unknown): QuizStats {
  const out: QuizStats = {};
  if (!x || typeof x !== 'object') return out;
  for (const k of QUIZ_KINDS) { const r = cleanRecord((x as Record<string, unknown>)[k]); if (r) out[k] = r; }
  return out;
}

/** two records of the same quiz (another device's) as one: plays add up, the best is the better, the last the latest */
export function mergeRecord(a: QuizRecord | undefined, b: QuizRecord | undefined, share = PASS_SHARE): QuizRecord | undefined {
  if (!a?.plays) return b?.plays ? { ...b } : a;
  if (!b?.plays) return { ...a };
  const avg = (r: QuizRecord) => r.sum10 ?? r.plays * (r.last / Math.max(1, r.lastOf)) * 10;
  const better = b.best / Math.max(1, b.bestOf) > a.best / Math.max(1, a.bestOf) ? b : a;
  const later = b.at > a.at ? b : a;
  const r: QuizRecord = { best: better.best, bestOf: better.bestOf, last: later.last, lastOf: later.lastOf, plays: a.plays + b.plays, at: later.at, sum10: avg(a) + avg(b) };
  // (round 17) the passes and fails add up (a record from before brings what is known of its own)
  const pa = passFail(a, share), pb = passFail(b, share);
  r.passes = pa.passes + pb.passes; r.fails = pa.fails + pb.fails;
  if (share !== PASS_SHARE) r.mark = share;
  const timed = (a.timed ?? 0) + (b.timed ?? 0);
  if (timed) {
    r.timed = timed; r.sumMs = (a.sumMs ?? 0) + (b.sumMs ?? 0);
    const bm = Math.min(a.bestMs ?? Infinity, b.bestMs ?? Infinity); if (Number.isFinite(bm)) r.bestMs = bm;
    const lm = later.lastMs ?? (later === a ? b : a).lastMs; if (lm) r.lastMs = lm;
  }
  return r;
}
export function mergeStats(a: QuizStats, b: QuizStats): QuizStats {
  const out: QuizStats = {};
  for (const k of QUIZ_KINDS) { const r = mergeRecord(a[k], b[k], passShare(k)); if (r?.plays) out[k] = r; }
  return out;
}
