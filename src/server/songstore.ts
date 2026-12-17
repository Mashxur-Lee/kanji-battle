// 0.9.9.9.9.7 (round 6): Song lyrics on the server — each player's best score per song and mode, and the timing an
// admin set in the game's timing editor (it overrides the times in shared/songs.ts for everyone, no release needed).
// Kept in the store's key-value table: 'songbest:<user>' and 'songtiming:<song>'.
import type { Store } from './db/Store';
import { SONGS } from '../shared/songs';

// (0.9.9.9.9.8 round 18: and Pick — the readings chosen, not typed)
export type SongBest = Record<string, { easy?: number; hard?: number; pick?: number }>;
/** 0.9.9.9.9.7 (round 8): one play of a song, for your history on its page ('songplays:<user>': the last 12 per song) */
// (0.9.9.9.9.9 round 13: `letters` - right and total are letters; without it they are words, as on Easy and in the plays from before)
export interface SongPlay { at: number; mode: 'easy' | 'hard' | 'pick'; score: number; right: number; total: number; typos: number; letters?: boolean }
export type SongHistory = Record<string, SongPlay[]>;
export const HISTORY_PER_SONG = 12;
export interface SongTiming { times: Array<number | null>; ends: Array<number | null>; unsure: boolean[]; at: number }

const num = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v * 100) / 100 : null);

export class SongStore {
  constructor(private readonly store: Store, private readonly now: () => number = Date.now) {}

  async best(userId: string): Promise<SongBest> {
    try { return JSON.parse((await this.store.getValue(`songbest:${userId}`)) ?? '{}') as SongBest; } catch { return {}; }
  }
  /** a finished song: the best score kept (0–100) */
  async history(userId: string): Promise<SongHistory> {
    try { return JSON.parse((await this.store.getValue(`songplays:${userId}`)) ?? '{}') as SongHistory; } catch { return {}; }
  }
  /** a finished song: the best score kept (0–100); with `stats`, the play goes into your history (round 8) */
  async score(userId: string, id: unknown, mode: unknown, score: unknown, stats?: Record<string, unknown>): Promise<SongBest> {
    const song = SONGS.find((s) => s.id === id);
    const m = mode === 'hard' || mode === 'easy' || mode === 'pick' ? mode : null;
    const sc = typeof score === 'number' && Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : null;
    const best = await this.best(userId);
    if (!song || !m || sc === null || (await this.hidden()).includes(song.id)) return best; // (round 8: not while it's turned off)
    const was = best[song.id]?.[m] ?? -1;
    if (sc > was) { best[song.id] = { ...best[song.id], [m]: sc }; await this.store.setValue(`songbest:${userId}`, JSON.stringify(best)); }
    if (stats) {
      const n = (k: string, max: number) => { const v = Number(stats[k]); return Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v * 10) / 10)) : 0; };
      const h = await this.history(userId);
      const total = Math.round(n('total', 9999));
      const play: SongPlay = { at: this.now(), mode: m, score: sc, right: Math.min(total, Math.round(n('right', 9999))), total, typos: Math.round(n('typos', 9999)), ...(stats.letters === true ? { letters: true } : {}) };
      h[song.id] = [play, ...(h[song.id] ?? [])].slice(0, HISTORY_PER_SONG);
      await this.store.setValue(`songplays:${userId}`, JSON.stringify(h));
    }
    return best;
  }

  /**
   * 0.9.9.9.9.8 (round 8, the owner: "in song lyrics i should be able to enable/disable music for everyone. if i disable noone
   * should see that music in the list"): the songs an admin turned off ('songhidden': their ids)
   */
  async hidden(): Promise<string[]> {
    try { const v = JSON.parse((await this.store.getValue('songhidden')) ?? '[]') as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && SONGS.some((s) => s.id === x)) : []; } catch { return []; }
  }
  async setHidden(id: unknown, off: boolean): Promise<string[]> {
    const song = SONGS.find((s) => s.id === id);
    if (!song) throw new Error('No such song');
    const now = (await this.hidden()).filter((x) => x !== song.id);
    const next = off ? [...now, song.id] : now;
    await this.store.setValue('songhidden', next.length ? JSON.stringify(next) : null);
    return next;
  }

  /** every song's timing set in the editor (only the songs that have one) */
  async timings(): Promise<Record<string, SongTiming>> {
    const out: Record<string, SongTiming> = {};
    for (const s of SONGS) {
      const raw = await this.store.getValue(`songtiming:${s.id}`);
      if (raw) try { out[s.id] = JSON.parse(raw) as SongTiming; } catch { /* a broken one is ignored */ }
    }
    return out;
  }
  /** an admin saves a song's timing (checked: one value per line, inside the song); null clears it back to the built-in */
  async setTiming(id: unknown, body: Record<string, unknown> | null): Promise<SongTiming | null> {
    const song = SONGS.find((s) => s.id === id);
    if (!song) throw new Error('No such song');
    if (body === null) { await this.store.setValue(`songtiming:${song.id}`, null); return null; }
    const n = song.lines.length;
    const arr = (v: unknown) => (Array.isArray(v) && v.length === n ? v.map((x) => (x === null ? null : num(x, song.length + 5))) : null);
    const times = arr(body.times), ends = arr(body.ends) ?? Array(n).fill(null);
    const unsure = Array.isArray(body.unsure) && body.unsure.length === n ? body.unsure.map((x) => x === true) : song.lines.map((l) => !!l.unsure);
    if (!times) throw new Error('A time for every line, please');
    const t: SongTiming = { times, ends, unsure, at: this.now() };
    await this.store.setValue(`songtiming:${song.id}`, JSON.stringify(t));
    return t;
  }
}
