// 0.9.9.9.9.8 (the owner: "if a friend is playing the game, it should show that they are playing, and they should be able to
// spectate"): Song lyrics is played in the browser, so the server only relays it. While you sing, your game sends a short
// state now and then (the song, where it is, the line on screen with what you've typed, your score so far); friends who
// watch get each one and play the same song along, read-only. Friends see you "Playing Song lyrics" — which also keeps
// invites from popping up in the middle of a song.
export interface SongLiveState {
  song: string;
  mode: 'easy' | 'hard' | 'pick';
  /** where the song is (s) */
  t: number;
  /** the line on screen: its index, its words' states and what has been typed in each */
  li: number;
  states: string[];
  typed: string[];
  /** 0.9.9.9.9.9 (round 13): each letter of those words: g right, b wrong, h shown, m missed */
  marks: string[];
  /** the result so far (percent), the letters right and all, and the wrong ones */
  score: number;
  right: number;
  total: number;
  typos: number;
}
interface Live { state: SongLiveState; at: number; name: string; watchers: Set<string> }

/** a state counts as live this long after the last one (the game sends one at least every few seconds) */
export const SONG_LIVE_MS = 15_000;
export const SONG_WATCHERS_MAX = 20;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };

/** a state from a client, cleaned (it is untrusted): null when it isn't one */
export function cleanSongState(raw: unknown, isSong: (id: string) => boolean): SongLiveState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const song = str(r.song, 64);
  if (!isSong(song)) return null;
  const list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, 40).map((x) => str(x, max)) : []);
  return {
    song, mode: r.mode === 'hard' || r.mode === 'pick' ? r.mode : 'easy', // (0.9.9.9.9.8 round 18: Pick too)
    t: Math.round(num(r.t, 0, 3600) * 100) / 100,
    li: Math.round(num(r.li, 0, 500)), states: list(r.states, 8), typed: list(r.typed, 40), marks: list(r.marks, 40), // (0.9.9.9.9.9 round 13: each letter right, wrong, shown or missed)
    score: Math.round(num(r.score, 0, 100)), right: Math.round(num(r.right, 0, 9999)), total: Math.round(num(r.total, 0, 9999)), typos: Math.round(num(r.typos, 0, 99_999)),
  };
}

export class SongHub {
  private live = new Map<string, Live>();
  constructor(private readonly send: (userId: string, msg: unknown) => void, private readonly isSong: (id: string) => boolean, private readonly now: () => number = Date.now) {}

  /** a singer's state: kept, and passed on to whoever watches */
  update(userId: string, name: string, raw: unknown) {
    const state = cleanSongState(raw, this.isSong);
    if (!state) return;
    const was = this.live.get(userId);
    const l: Live = { state, at: this.now(), name, watchers: was?.watchers ?? new Set() };
    this.live.set(userId, l);
    for (const w of l.watchers) this.send(w, { type: 'song_live', from: userId, name, state });
  }
  /** the song ended or was left: the watchers hear it (with the final score), and it's no longer live */
  end(userId: string, score?: unknown) {
    const l = this.live.get(userId);
    if (!l) return;
    this.live.delete(userId);
    const final = score === undefined ? null : Math.round(num(score, 0, 100));
    for (const w of l.watchers) this.send(w, { type: 'song_live', from: userId, name: l.name, state: null, score: final });
  }
  playing(userId: string): boolean {
    const l = this.live.get(userId);
    return !!l && this.now() - l.at < SONG_LIVE_MS;
  }
  /** watch a friend's song (Session checked you're friends): null, or why not */
  watch(userId: string, friendId: string, started?: () => void): string | null {
    const l = this.live.get(friendId);
    if (!l || this.now() - l.at >= SONG_LIVE_MS) return 'Your friend isn’t singing right now';
    if (userId === friendId) return 'You can’t watch yourself';
    this.unwatch(userId);
    if (l.watchers.size >= SONG_WATCHERS_MAX) return 'This game has as many watchers as it can take';
    l.watchers.add(userId);
    started?.();
    this.send(userId, { type: 'song_live', from: friendId, name: l.name, state: l.state });
    return null;
  }
  unwatch(userId: string) { for (const l of this.live.values()) l.watchers.delete(userId); }
  watchers(userId: string): number { return this.live.get(userId)?.watchers.size ?? 0; }
  /** stale states (a closed tab never says it ended) */
  sweep() { const t = this.now(); for (const [id, l] of this.live) if (t - l.at >= SONG_LIVE_MS * 4) this.end(id); }
}
