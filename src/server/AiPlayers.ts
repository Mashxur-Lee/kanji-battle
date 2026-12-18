// 0.9.9.9.9.8 (round 7): the AI players on the server (see shared/aiplayers.ts) — their accounts, when they're online and what
// they're doing (friends see it), a seat in a queued match for someone who has waited, the Daily challenge once a day in their
// league, friend requests accepted a few minutes later, and a little XP from games of their own while they're online.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
/** (round 9) the AI players' portraits */
const AI_AVATARS = () => path.join((process as unknown as { cwd?: () => string }).cwd?.() ?? '.', 'data', 'ai-avatars'); // (offline in the browser: no files — existsSync is false there)
import { AI_PERSONAS, aiHomeLeague, aiLook, aiOnlineAt, aiUsername, type AiPersona } from '../shared/aiplayers';
import { xpForLevel } from '../shared/progress';
import { MODE_LABEL, type GameMode, type Level } from '../shared/protocol';
import { displayName, type Store, type UserRecord } from './db/Store';
import { DAILY_WORDS, DEMOTE_AT, LEAGUES, PROMOTE_AT, dailyKey, isLeague, type League } from './study/DailyService';

const MIN = 60_000;
/** how long an AI player is busy after a match starts (a battle and a rematch or two) */
export const AI_MATCH_MS = 6 * MIN;
const AI_LEVELS: Record<AiPersona['skill'], Level[]> = { BEGINNER: ['N5'], N5: ['N5'], N4: ['N5', 'N4'], N3: ['N4', 'N3'], N2: ['N3', 'N2'], N1: ['N2', 'N1'] };
/** what an AI player online but not in a match is doing (friends see it) */
/** 0.9.9.9.9.8 (round 8): the pastimes that are studying — while on one, it learns words like anyone (its profile's "spells learned" and "learned today") */
const STUDYING = new Set(['Studying spells', 'Studying kana', 'Taking a Moji goi quiz', 'Reading a passage']);
/** its words learned in all (an AI has no flashcards: the count is kept on the account) */
export const AI_LEARNED = 'ai-learned:';
/** 0.9.9.9.9.8 (round 10): which set of pictures an AI player has (a new set in data/ai-avatars: bump it) */
export const AI_PIC = 'aipic:2';
export const aiLearned = (unlocks: readonly string[] | undefined) => Number((unlocks ?? []).find((s) => s.startsWith(AI_LEARNED))?.slice(AI_LEARNED.length) ?? 0) || 0;
const PASTIMES = ['Studying spells', 'Studying kana', 'Taking a Moji goi quiz', 'Reading a passage', 'In the dictionary', 'Customizing', 'Choosing a quiz', 'Looking at their progress']; // (the labels a person shows: Session.SCREEN_ACTIVITY)
/** a level's place: how far a league is above (or below) what the player really knows */
const RANK = { BEGINNER: 0, KANA: 0, N5: 1, N4: 2, N3: 3, N2: 4, N1: 5 } as const;

/** ids of the AI accounts (any module may ask: the Daily board marks them, the friends list, a profile) */
export const aiIds = new Set<string>();
export const isAiId = (id: string) => aiIds.has(id);

export interface AiPresence { online: boolean; activity?: string; since?: number; lastSeen?: number; device?: 'web' }
export interface AiSeat { id: string; name: string; skill: AiPersona['skill']; levels: Level[]; profile: { crit: number; xp: number; pic?: string | null; staff: string; flame: string; pose: string; character: string; border: string } }

export class AiPlayers {
  private byId = new Map<string, { p: AiPersona; i: number; xp: number; pic?: string | null; /** (round 15) its account's "last seen" */ seen?: number }>();
  private busy = new Map<string, { until: number; mode: GameMode }>();
  private doing = new Map<string, { what: string; until: number }>();
  /** friend requests first seen (an AI answers a few minutes later, like someone who looks at their phone) */
  private asked = new Map<string, number>();
  /** 0.9.9.9.9.8 (round 8, the owner: "give the admin right to turn AIs off and on"): the ones an admin turned off ('aioff') —
   * never online, never in the queue, no Daily, no answers */
  private off = new Set<string>();
  /** the UTC day each played its Daily challenge */
  private dailyDone = new Map<string, string>();

  constructor(private readonly store: Store, private readonly hooks: { accepted?: (aiId: string, friendId: string, aiName: string) => void } = {}, private readonly now: () => number = Date.now, private readonly rnd: () => number = Math.random) {}

  /** every persona has its account (made once; its look and league set then) */
  async ensure() {
    try { const v = JSON.parse((await this.store.getValue('aioff')) ?? '[]') as unknown; if (Array.isArray(v)) this.off = new Set(v.filter((x): x is string => typeof x === 'string')); } catch { /* none off */ }
    for (const [i, p] of AI_PERSONAS.entries()) {
      let u = await this.store.findByUsername(aiUsername(p));
      if (!u) {
        // no password anyone could type: an AI account can't be signed into
        u = await this.store.create({ username: aiUsername(p), passwordHash: `ai-account:${randomBytes(24).toString('hex')}`, role: 'user', email: null });
        const look = aiLook(i), league = aiHomeLeague(p);
        await this.store.update(u.id, {
          nickname: p.nickname, staff: look.staff as UserRecord['staff'], flame: look.flame as UserRecord['flame'], border: look.border, tutorialDone: true,
          unlocks: ['ai', `char:${look.character}`, `pose:${look.pose}`, ...(league === 'KANA' ? [] : [`dleague:${league}`])],
        });
        const xp = xpForLevel(p.level) + Math.round(this.rnd() * 40);
        if (xp > 0) await this.store.addXp(u.id, xp);
        u = (await this.store.findById(u.id))!;
      } else if (!(u.unlocks ?? []).includes('ai')) continue; // (a person who took that login before it was kept: theirs stays theirs)
      // the games and days behind its level (a level 12 with no wins and no streak looked brand new) — once
      if (!(u.wins ?? 0) && !(u.losses ?? 0)) {
        const streak = 1 + ((i * 7) % 19);
        const yesterday = new Date(this.now() - 86_400_000).toISOString().slice(0, 10);
        await this.store.update(u.id, { wins: p.level * 4 + ((i * 5) % 11), losses: p.level * 3 + ((i * 3) % 13), streak, bestStreak: streak + ((i * 3) % 15), streakDay: yesterday });
        u = (await this.store.findById(u.id))!;
      }
      aiIds.add(u.id);
      // (round 8) the words it has learned so far, once: about what its level means
      if (!(u.unlocks ?? []).some((s) => s.startsWith(AI_LEARNED))) {
        await this.store.update(u.id, { unlocks: [...(u.unlocks ?? []), `${AI_LEARNED}${p.level * 38 + ((i * 17) % 60)}`] });
        u = (await this.store.findById(u.id))!;
      }
      // (round 9, the owner: "bots need profile pictures") its picture (data/ai-avatars/<key>.webp), once.
      // (round 10, the owner: "give AIs custom random profile pictures from internet that are usable, not their portrait": a
      // photo or painting of what its name is about — public domain or CC0, from Wikimedia Commons (CREDITS.md). AI_PIC says
      // which set it has, so a new set replaces the old one once.)
      if (!(u.unlocks ?? []).includes(AI_PIC)) {
        const pic = path.join(AI_AVATARS(), `${p.key}.webp`);
        if (existsSync(pic)) {
          await this.store.setAvatar(u.id, { mime: 'image/webp', data: readFileSync(pic) });
          u = (await this.store.findById(u.id))!;
          await this.store.update(u.id, { unlocks: [...(u.unlocks ?? []).filter((x) => !x.startsWith('aipic:')), AI_PIC] });
          u = (await this.store.findById(u.id))!;
        }
      }
      this.byId.set(u.id, { p, i, xp: u.xp, pic: u.avatarV > 0 ? `/api/avatar/${u.id}?v=${u.avatarV}` : null, seen: u.lastSeen || undefined }); // (round 9: its picture in the battle too)
    }
  }

  isAi(id: string) { return this.byId.has(id); }
  get ids() { return [...this.byId.keys()]; }

  /** what friends see: online (doing something) or when last seen (the end of its last sitting) */
  presence(id: string): AiPresence | null {
    const x = this.byId.get(id);
    if (!x) return null;
    const at = this.now();
    // 0.9.9.9.9.9 (round 15, the owner: "i turned off the AIs, but … one of my AI bot that was on my friend list, it says he was online 1 hour
    // ago"): one turned off was never online, but "last seen" still came from its hours - it stays at when it really was here
    if (this.off.has(id)) return { online: false, ...(x.seen ? { lastSeen: x.seen } : {}) };
    if (!aiOnlineAt(x.p, at)) return { online: false, lastSeen: this.lastSitting(x.p, at) };
    const b = this.busy.get(id);
    if (b && b.until > at) return { online: true, activity: `Playing ${MODE_LABEL[b.mode]}`, since: this.sittingStart(x.p, at), device: 'web' };
    let d = this.doing.get(id);
    if (!d || d.until <= at) { d = { what: PASTIMES[Math.floor(this.rnd() * PASTIMES.length)], until: at + (3 + this.rnd() * 9) * MIN }; this.doing.set(id, d); }
    return { online: true, activity: d.what, since: this.sittingStart(x.p, at), device: 'web' };
  }
  private sittingStart(p: AiPersona, at: number) {
    const d = new Date(at), h = d.getUTCHours() + d.getUTCMinutes() / 60;
    for (const [start, len] of p.hours) { const end = start + len; const inside = end <= 24 ? h >= start && h < end : h >= start || h < end - 24; if (inside) { const back = ((h - start + 24) % 24) * 3_600_000; return at - back; } }
    return at;
  }
  private lastSitting(p: AiPersona, at: number) {
    // the most recent end of a sitting before now
    let best = 0;
    for (const [start, len] of p.hours) for (const dayBack of [0, 1]) {
      const d = new Date(at); d.setUTCHours(0, 0, 0, 0);
      const end = d.getTime() - dayBack * 86_400_000 + (start + len) * 3_600_000;
      if (end <= at && end > best) best = end;
    }
    return best || at - 86_400_000;
  }

  /**
   * someone has waited in the queue: an AI player online now (not in a match) who plays this mode takes a seat — one who
   * knows about what they picked when there is one (a beginner doesn't meet an N1 reader); `anyone`: any who's free, when
   * those who like the mode have run out (a party for the dragon). Null: nobody suitable is on.
   */
  seatFor(mode: GameMode, taken: ReadonlySet<string> = new Set(), opts: { levels?: Level[]; anyone?: boolean } = {}): AiSeat | null {
    const at = this.now();
    const free = [...this.byId.entries()].filter(([id, x]) => !taken.has(id) && !this.off.has(id) && aiOnlineAt(x.p, at) && !((this.busy.get(id)?.until ?? 0) > at));
    const likes = free.filter(([, x]) => x.p.modes.includes(mode));
    const near = opts.levels?.length ? likes.filter(([, x]) => AI_LEVELS[x.p.skill].some((l) => opts.levels!.includes(l))) : [];
    const pool = near.length ? near : likes.length ? likes : opts.anyone ? free : [];
    if (!pool.length) return null;
    const [id, x] = pool[Math.floor(this.rnd() * pool.length)];
    return this.seat(id, x);
  }
  private seat(id: string, x: { p: AiPersona; i: number; xp: number; pic?: string | null }): AiSeat {
    const look = aiLook(x.i);
    return { id, name: x.p.nickname, skill: x.p.skill, levels: AI_LEVELS[x.p.skill], profile: { crit: 0, xp: x.xp, pic: x.pic ?? null, staff: look.staff, flame: look.flame, pose: look.pose, character: look.character, border: look.border } };
  }
  /** (round 8) how many are online now (the menu's "online" counts them) */
  onlineNow() { const at = this.now(); let n = 0; for (const [id, x] of this.byId) if (!this.off.has(id) && aiOnlineAt(x.p, at)) n++; return n; }

  /** (round 8) the admin's list: each AI player — who, its skill, modes and hours, online now (doing what), on or off */
  list() {
    return [...this.byId.entries()].map(([id, x]) => {
      const pr = this.presence(id);
      return { id, username: `ai_${x.p.key}`, name: x.p.nickname, skill: x.p.skill, modes: x.p.modes, hours: x.p.hours, level: x.p.level, about: x.p.about,
        off: this.off.has(id), online: !!pr?.online, activity: pr?.online ? pr.activity : undefined };
    });
  }
  /** (round 8) an admin turns one (or every one: id 'all') off or on again */
  async setOff(id: string, off: boolean) {
    const ids = id === 'all' ? [...this.byId.keys()] : this.byId.has(id) ? [id] : [];
    if (!ids.length) throw new Error('No such AI player');
    for (const x of ids) {
      if (!off) { this.off.delete(x); continue; }
      const a = this.byId.get(x)!;
      if (!this.off.has(x)) { a.seen = aiOnlineAt(a.p, this.now()) ? this.now() : this.lastSitting(a.p, this.now()); await this.store.update(x, { lastSeen: a.seen }); } // (round 15)
      this.off.add(x); this.busy.delete(x); this.doing.delete(x);
    }
    await this.store.setValue('aioff', this.off.size ? JSON.stringify([...this.off]) : null);
    return this.list();
  }
  /** in a match now (friends see "Playing …", and it isn't offered again until it's over) */
  playing(id: string, mode: GameMode) { this.busy.set(id, { until: this.now() + AI_MATCH_MS, mode }); }

  /** every minute: friend requests answered, the Daily challenge played, a little XP from games of their own */
  async tick() {
    const at = this.now(), day = new Date(at).toISOString().slice(0, 10);
    for (const [id, x] of this.byId) {
      if (this.off.has(id)) continue; // (round 8: turned off by an admin)
      const on = aiOnlineAt(x.p, at);
      try {
        // friend requests: yes, a few minutes after they came — online 1-6 min; away 5-20 min, as if it checked its phone
        // (round 8, the owner: "i sent an AI a friend request … it doesnt look like accepting any time soon": an AI away
        // for the night never looked)
        for (const f of await this.store.friends(id)) {
          if (f.status !== 'incoming') continue;
          const key = `${id}:${f.id}`, seen = this.asked.get(key);
          if (seen === undefined) { this.asked.set(key, at + (on ? 1 + this.rnd() * 5 : 5 + this.rnd() * 15) * MIN); continue; }
          if (at >= seen && await this.store.acceptFriend(id, f.id)) { this.asked.delete(key); this.hooks.accepted?.(id, f.id, x.p.nickname); }
        }
        if (!on) continue;
        // (round 8) studying: a few words learned this minute (its "learned today" and "spells learned" grow like a person's)
        const doing = this.doing.get(id);
        if (doing && doing.until > at && STUDYING.has(doing.what) && !((this.busy.get(id)?.until ?? 0) > at) && this.rnd() < 0.6) {
          const u = await this.store.findById(id);
          if (u) {
            const n = 1 + Math.floor(this.rnd() * 3), newDay = at >= u.critExpires;
            const midnight = Date.parse(`${day}T00:00:00Z`) + 86_400_000;
            const rest = (u.unlocks ?? []).filter((s) => !s.startsWith(AI_LEARNED));
            await this.store.update(id, { critCount: newDay ? n : u.critCount + n, critExpires: newDay ? midnight : u.critExpires, unlocks: [...rest, `${AI_LEARNED}${aiLearned(u.unlocks) + n}`] });
            x.xp = await this.store.addXp(id, n * 5);
          }
        }
        // the Daily challenge, once a day
        if (this.dailyDone.get(id) !== day && this.rnd() < 0.25) await this.playDaily(id, x.p, day);
        // a game of its own now and then (its level grows like anyone's)
        if (this.rnd() < 0.08) {
          const won = this.rnd() < 0.5, gain = Math.round(15 + this.rnd() * 30);
          x.xp = await this.store.addXp(id, gain);
          const u = await this.store.findById(id);
          if (u) await this.store.update(id, won ? { wins: (u.wins ?? 0) + 1 } : { losses: (u.losses ?? 0) + 1 });
        }
        await this.store.update(id, { lastSeen: at }); x.seen = at;
      } catch { /* the next minute */ }
    }
  }

  /** its Daily: a score that suits what it knows against its league (moving up and down by the game's rules), its XP */
  private async playDaily(id: string, p: AiPersona, day: string) {
    const u = await this.store.findById(id);
    if (!u) return;
    this.dailyDone.set(id, day);
    // (played already today — before the server started again: the account says so, as a person's does)
    if ((u.unlocks ?? []).some((s) => s.startsWith(`dplayed:${day}:`))) return;
    const lg = (u.unlocks ?? []).find((s) => s.startsWith('dleague:'))?.slice(8);
    const league: League = isLeague(lg) ? lg : 'KANA';
    // above what it knows: fewer right; below: most of them
    const gap = RANK[p.skill] - RANK[league];
    const mean = gap >= 1 ? 8.6 : gap === 0 ? 6.4 : gap === -1 ? 3.8 : 2.2;
    const correct = Math.max(0, Math.min(DAILY_WORDS, Math.round(mean + (this.rnd() - 0.5) * 4)));
    const marks = Array.from({ length: DAILY_WORDS }, (_, i) => (i < correct ? '1' : '0')).sort(() => this.rnd() - 0.5).join('');
    const ms = Math.round(DAILY_WORDS * (2_600 + this.rnd() * 4_000) * (1.2 - RANK[p.skill] * 0.08));
    const saved = await this.store.saveDaily(dailyKey(day, league), id, correct, ms, marks);
    if (!saved) return;
    const i = LEAGUES.indexOf(league);
    const next = correct >= PROMOTE_AT && i < LEAGUES.length - 1 ? LEAGUES[i + 1] : correct <= DEMOTE_AT && i > 0 ? LEAGUES[i - 1] : league;
    const rest = (u.unlocks ?? []).filter((s) => !s.startsWith('dleague:') && !s.startsWith('dplayed:'));
    await this.store.update(id, { unlocks: [...rest, ...(next === 'KANA' ? [] : [`dleague:${next}`]), `dplayed:${day}:${league}`] });
    // its streak: a day more when it played yesterday too
    const yesterday = new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    if (u.streakDay !== day) { const streak = u.streakDay === yesterday ? (u.streak ?? 0) + 1 : 1; await this.store.update(id, { streak, streakDay: day, bestStreak: Math.max(u.bestStreak ?? 0, streak) }); }
    const xp = correct * 30 + (correct === DAILY_WORDS ? 100 : 0);
    if (xp) { const x = this.byId.get(id); const total = await this.store.addXp(id, xp); if (x) x.xp = total; }
  }

  /** the name an AI account shows */
  static nameOf(u: UserRecord) { return displayName(u); }
}

