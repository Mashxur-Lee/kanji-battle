import { clashLevels, cleanClashLevel } from '../shared/clashlevels';
import { PausableClock } from './clock';
import { Bot, botLevels, botName, isBotLevel, type BotHost, type BotLevel } from './Bot';
import { borderOf, FLAMES, POSES, STAFFS } from '../shared/progress';
import { CHAT_MAX_LENGTH, MODE_LABEL, type BossView, type MatchDetail, type MissedWord, type ChatMessage, type DrawnChar, type GameMode, type Level, type PlayerId, type PlayerView, type ServerMessage, type VocabEntry } from '../shared/protocol';
import { CHARACTERS, levelOf, type MatchOutcome } from '../shared/progress';
import { BOSS_PARTY_SIZE, BOSS_PLAYER_HP, bossHp, hpAgainst, rapidHp } from './Balance';
import { DEFAULT_CONFIG, Game, WRITING_CONFIG, type GameConfig, type GameEvent, type Match, type WritingJudge } from './Game';
import { RapidGame } from './RapidGame';
import { buildDraftPool, DeckGame } from './DeckGame';
import { VOCAB } from './vocab';
import { pickPool, pickPoolFrom, shuffle } from './VocabPool';
import { toRomaji } from '../shared/kana';
import type { PlayerStats, RatingChange } from '../shared/protocol';
import { talkLog } from './TalkLog';

/** Transport-agnostic: Room only needs something it can send messages to. */
/** a game against the AI waits this long for you when the app is in the background (0.9.9.9.2) */
export const SOLO_PARK_MS = 30 * 60_000;
/** 0.9.9.9.9: the messages watchers get and a replay keeps (the battle as everyone sees it) */
const WATCHED = new Set<ServerMessage['type']>(['battle_start', 'battle_update', 'typing', 'game_over', 'paused', 'notice']);
export interface Client { send(msg: ServerMessage): void }

export interface RoomOptions {
  maxPlayers: number;
  poolSize: number;
  game: GameConfig;
  writingGame: GameConfig;
  /** How long a disconnected player keeps their seat (phones drop sockets when you switch apps). */
  graceLobbyMs: number;
  graceGameMs: number;
  /** 0.9.9.9.6: the tutorial's first battle — the answer is shown under each word, and the AI casts only once
   * for every two of your spells (you learn, and you win) */
  tutorial?: boolean;
}
export const DEFAULT_ROOM_OPTIONS: RoomOptions = {
  maxPlayers: 2, poolSize: 10, game: DEFAULT_CONFIG, writingGame: WRITING_CONFIG,
  graceLobbyMs: 5 * 60_000, graceGameMs: 60_000,
};
export const DEFAULT_LEVELS: Level[] = ['N3', 'N2'];
export const BOSS_NAME = 'Black Dragon';

/** Per-player progress the room shows and uses (crit chance, account level). */
export interface MemberProfile { crit: number; xp: number; pic?: string | null; flame?: string; staff?: string; border?: string; pose?: string; /** 0.9.9.9.5.2: Customize → Character */ character?: string }

/** `forfeited`: someone gave up or left — nobody gets XP (stops win-trading between accounts). */
export interface MatchResult {
  id: PlayerId; outcome: MatchOutcome; accuracy: number; missed: string[]; forfeited: boolean; vsAi: boolean;
  /** 0.9.9.9.9: a ranked 1v1 from the online queue (the room's first game, two people) — the ratings move */
  ranked?: boolean;
  /** words met in the match that join the player's All spells (Deck Duel) */
  seen?: string[];
  /** what goes into the player's match history */
  record?: Omit<MatchDetail, 'id'>;
}
export type MatchEndHook = (mode: GameMode, results: MatchResult[]) => Promise<Record<PlayerId, { gained: number; xp: number; crit: number; achievements?: string[]; missed?: MissedWord[]; rating?: RatingChange }>>;
/**
 * 0.9.9.9.9.2: too fast to be a person — right answers this fast on average (read the kanji, think, type its
 * reading), over at least this many words: a script, most likely. A ranked match like that doesn't move anyone's
 * rating, and the team hears of it (a person answers in 1.5–4 s; a quick one, now and then, under 1 s).
 */
/** 0.9.9.9.9.6 (round 5): Grammar Clash is for 2 to 8 */
export const CLASH_ROOM_MAX = 8;
export const TOO_FAST = { ms: 700, words: 8 } as const;
export interface Suspect { id: PlayerId; name: string; avgMs: number; correct: number }
export function tooFast(stats: PlayerStats | undefined): boolean {
  return !!stats && stats.correct >= TOO_FAST.words && stats.avgResponseMs !== null && stats.avgResponseMs < TOO_FAST.ms;
}

/** 0.9.9.9.9: a match's tape — what everyone saw, and each player's own words and answers (`to`), with the time */
export type TapeEntry = [ms: number, to: PlayerId | null, msg: ServerMessage];
export interface ReplayData { v: 1; mode: GameMode; at: number; tape: TapeEntry[] }
/** the longest tape kept (a long Boss fight); a match that goes on past it is replayed up to there */
export const TAPE_MAX = 6000;

/** Things the Room needs from the outside world. */
export interface RoomDeps {
  onEmpty: () => void;
  onMemberLeft?: (id: PlayerId) => void;
  onMatchEnd?: MatchEndHook;
  /** measurement: a game began (the human players) */
  onGameStart?: (mode: GameMode, playerIds: PlayerId[]) => void;
  judgeWriting?: WritingJudge;
  /** Deck Duel's extra-forgiving judge (falls back to judgeWriting) */
  judgeDeck?: WritingJudge;
  writableFilter?: (v: VocabEntry) => boolean;
  /** 0.9.9.4.4: a player's "All spells" word ids (Deck Duel drafts from them) */
  spellIds?: (id: PlayerId) => Promise<ReadonlySet<string>>;
  /** 0.9.9.9.9: keep a match's replay; resolves to its id (null: not kept) */
  saveReplay?: (data: ReplayData) => Promise<string | null>;
  /** 0.9.9.9.9.2: a ranked match not counted — someone answered faster than a person can (the team is told) */
  onSuspect?: (who: Suspect[], mode: GameMode) => void;
  /**
   * 0.9.9.9.9.6 (round 5): Kanji chess and Grammar Clash are played outside the room (ChessHub, GrammarHub): the room
   * gathers the players (its lobby, the online queue), hands them over, and is back in its lobby when the game ends
   */
  external?: (mode: 'chess' | 'clash', players: ExternalPlayer[], opts: { ranked: boolean; settings: RoomSettings }, onEnd: () => void) => void;
  /** a player left the room during such a game */
  externalLeave?: (mode: 'chess' | 'clash', id: PlayerId) => void;
}
export interface ExternalPlayer { id: PlayerId; name: string; avatar: string; staff: string; flame?: string; /** (0.9.9.9.9.7 round 2) an AI player's level (Grammar Clash) */ bot?: BotLevel }
/** 0.9.9.9.9.6 (round 5): the host's settings for chess (the clock) and Grammar Clash (the level, how many questions) */
export interface RoomSettings { base: number; inc: number; level: string; count: number }
export const isExternal = (m: GameMode): m is 'chess' | 'clash' => m === 'chess' || m === 'clash';

type Phase = 'lobby' | 'game' | 'results';
interface Member {
  id: PlayerId; name: string; levels: Level[]; online: boolean; profile: MemberProfile; ready: boolean;
  graceTimer?: ReturnType<typeof setTimeout>;
  rtt?: number; // last measured round trip (ms)
  bot?: Bot; // an AI player (no socket)
  /** 0.9.9.9.9.8 (round 7): one of the AI players with an account of its own (shared/aiplayers.ts) — its id is that account's */
  ai?: boolean;
  lastChatAt?: number;
}

/**
 * Lobby → game → results → (rematch) game … Owns who is in the room, who is host, who picked which
 * levels, and who is temporarily disconnected. Seats are keyed by account id, so reconnecting
 * (same account) takes the seat back.
 */
export class Room {
  private roster: Member[] = [];
  private clients = new Map<PlayerId, Client>();
  /** Deck Duel: each player's All spells, loaded when they join */
  private spells = new Map<PlayerId, ReadonlySet<string>>();
  /** Rapid: which player's spells a word came from (by kanji) */
  private readonly rapidOwner = new Map<string, PlayerId>();
  /** 0.9.9.7.2: spells still on their way (a queue game starts the moment it's made — it waits for them) */
  private spellsPending = new Map<PlayerId, Promise<void>>();
  private loadSpells(id: PlayerId) {
    if (!this.deps.spellIds) return; // 0.9.9.4.4.2: every mode plays your own words
    const p = this.deps.spellIds(id).then((s) => { this.spells.set(id, s); }, () => { /* random words then */ }).finally(() => { if (this.spellsPending.get(id) === p) this.spellsPending.delete(id); });
    this.spellsPending.set(id, p);
  }
  private starting = false;
  private hostId: PlayerId | null = null;
  private phase: Phase = 'lobby';
  /** lobby / game / results — for the admin's "who is online" view */
  get stage(): string { return this.phase; }
  private game?: Match;
  private clock = new PausableClock();
  private rematchVotes = new Set<PlayerId>();
  private chatLog: ChatMessage[] = [];
  /** 0.9.9.9.5.5: open to friends (they can join from the host's profile) — or closed: invite / code only */
  private isOpen = false;
  get open() { return this.isOpen; }
  /** people in the room (not the AI) — friends see "+1" beside them */
  get size() { return this.roster.filter((p) => !p.bot).length; }
  /** 0.9.9.9.6.3: who's in it (not the AI) — friends in the same room are shown together, "Playing with you" */
  get memberIds(): PlayerId[] { return this.roster.filter((p) => !p.bot).map((p) => p.id); }
  /** 0.9.9.9.6.3: a name for the room that isn't its code (the code lets people in) */
  readonly partyId = Math.random().toString(36).slice(2, 10);
  private nextChatId = 1;
  private lastGameOver?: ServerMessage;
  /** 0.9.9.9.9: a room made by the online queue for a 1v1 — its first game is ranked (a rematch isn't) */
  ranked = false;
  /** 0.9.9.9.9.9 (round 7): made by the online queue — leaving it goes back to the queue (it went to the private game) */
  queued = false;
  private gamesPlayed = 0;
  /** 0.9.9.9.9.6 (round 5): chess's clock, Grammar Clash's level and length (the host's) */
  private settings: RoomSettings = { base: 300_000, inc: 0, level: 'N5', count: 10 };
  /** 0.9.9.9.9: the match being recorded (replays); its start (ms) */
  private tape: TapeEntry[] | null = null;
  private tapeAt = 0;
  private record(to: PlayerId | null, msg: ServerMessage) {
    if (!this.tape || this.tape.length >= TAPE_MAX) return;
    this.tape.push([Date.now() - this.tapeAt, to, msg]);
  }
  /** 0.9.9.9.9: people watching (friends of a player): they see what everyone sees, never anyone's word before it's cast */
  private watchers = new Map<PlayerId, Client>();
  get watching() { return this.watchers.size; }
  /** start watching: null, or why not */
  watch(id: PlayerId, client: Client, name: string, target?: PlayerId): string | null {
    if (this.mode === 'deck') return 'Deck Duel can’t be watched';
    if (this.opts.tutorial) return 'This game can’t be watched';
    if (this.roster.some((p) => p.id === id)) return 'You’re playing in this game';
    if (this.watchers.size >= 8 && !this.watchers.has(id)) return 'This game has as many watchers as it can take';
    this.watchers.set(id, client);
    client.send({ type: 'watching', on: true, code: this.code, mode: this.mode, players: this.view(), name, ...(target ? { target } : {}) });
    if (this.phase === 'results' && this.lastGameOver) client.send(this.lastGameOver);
    else if (this.phase === 'game' && this.game && !(this.game instanceof DeckGame)) {
      const snap = this.game.snapshot(this.roster.find((p) => !p.bot)?.id ?? this.roster[0]?.id);
      if (snap.battle) client.send({ type: 'battle_start', mode: this.mode, players: this.view(), boss: this.bossView(), durationMs: snap.battle.leftMs, countdownMs: snap.battle.countdownLeftMs });
      // (0.9.9.9.9.5: still studying — say so; the battle comes to the watcher by itself when it starts. Nothing happened)
      else if (snap.prep) client.send({ type: 'watch_wait', leftMs: snap.prep.leftMs });
    }
    this.tellWatchers();
    return null;
  }
  unwatch(id: PlayerId) { if (this.watchers.delete(id)) this.tellWatchers(); }
  /** the players see how many are watching */
  private tellWatchers() { const n = this.watchers.size; for (const c of this.clients.values()) c.send({ type: 'watchers', count: n }); }

  constructor(
    readonly code: string,
    private roomMode: GameMode,
    private readonly deps: RoomDeps,
    private readonly opts: RoomOptions = DEFAULT_ROOM_OPTIONS,
  ) {}
  /** the game mode — 0.9.9.9.6.5: the host may change it in the lobby (setMode) */
  get mode(): GameMode { return this.roomMode; }

  /**
   * 0.9.9.9.6.5: the host switches the room to another game mode, in the lobby. People who don't fit (a party of
   * four can't play a duel) stop it; AI players who don't fit leave. Everyone confirms Ready again, and Rapid's
   * shared levels become the host's. Returns an error to show the host, or null.
   */
  setMode(by: PlayerId, mode: GameMode): string | null {
    if (by !== this.hostId) return 'Only the host can change the mode';
    if (this.phase !== 'lobby') return 'Change the mode in the lobby';
    if (this.opts.tutorial || mode === this.roomMode) return null;
    const max = mode === 'boss' ? BOSS_PARTY_SIZE : mode === 'clash' ? CLASH_ROOM_MAX : mode === 'chess' ? 2 : this.opts.maxPlayers;
    // (round 5) no AI players in chess or Grammar Clash
    if (mode === 'chess') for (const b of this.roster.filter((p) => p.bot)) { b.bot!.dispose(); this.roster = this.roster.filter((p) => p !== b); }
    if (this.humans.length > max) return `Too many players for ${MODE_LABEL[mode]} - it is for ${max}`;
    while (this.roster.length > max) {
      const b = [...this.roster].reverse().find((p) => p.bot);
      if (!b) break;
      b.bot!.dispose();
      this.roster = this.roster.filter((p) => p !== b);
    }
    this.roomMode = mode;
    const host = this.roster.find((p) => p.id === by);
    for (const p of this.roster) if (!p.bot) p.ready = false;
    if (mode === 'rapid' && host) for (const p of this.roster) if (!p.bot) p.levels = [...host.levels];
    for (const [id, c] of this.clients) {
      c.send({ type: 'joined', code: this.code, you: id, mode });
      if (id !== by) c.send({ type: 'notice', message: `${host?.name ?? 'The host'} switched the game to ${MODE_LABEL[mode]}` });
    }
    this.broadcastLobby();
    this.broadcastNet();
    return null;
  }

  /** Boss mode is a party of up to 4 against the dragon; the duels are 1v1. */
  get maxPlayers() { return this.mode === 'boss' ? BOSS_PARTY_SIZE : this.mode === 'clash' ? CLASH_ROOM_MAX : this.mode === 'chess' ? 2 : this.opts.maxPlayers; }
  get minPlayers() { return this.mode === 'boss' ? 1 : this.mode === 'clash' || this.mode === 'chess' ? 2 : this.opts.maxPlayers; }
  has(id: PlayerId) { return this.roster.some((m) => m.id === id); }

  join(id: PlayerId, name: string, client: Client, levels?: Level[], profile: MemberProfile = { crit: 0, xp: 0 }): { ok: true } | { ok: false; error: string } {
    if (this.has(id)) { this.setProfile(id, profile); this.reconnect(id, client); return { ok: true }; }
    if (this.phase !== 'lobby') return { ok: false, error: 'That battle has already started' };
    if (this.roster.length >= this.maxPlayers) return { ok: false, error: 'Room is full' };
    const shared = this.mode === 'rapid' ? this.roster.find((p) => !p.bot)?.levels : undefined; // Rapid: join the room's levels
    this.roster.push({ id, name: name.slice(0, 32) || 'Player', levels: shared ? [...shared] : levels?.length ? levels : [...DEFAULT_LEVELS], online: true, profile, ready: false });
    this.clients.set(id, client);
    this.loadSpells(id);
    this.hostId ??= id;
    client.send({ type: 'joined', code: this.code, you: id, mode: this.mode, ...(this.queued ? { queued: true } : {}) });
    if (this.chatLog.length) client.send({ type: 'chat', messages: [...this.chatLog] });
    if (this.humans.length > 1) this.sysChat(id, this.roster[this.roster.length - 1].name, 'join'); // 0.9.9.9.5.5
    this.broadcastLobby();
    this.broadcastNet();
    return { ok: true };
  }

  setProfile(id: PlayerId, profile: MemberProfile) {
    const m = this.roster.find((p) => p.id === id);
    if (m) m.profile = profile;
  }

  /** Same account came back (new socket): hand them the seat and catch them up. */
  reconnect(id: PlayerId, client: Client) {
    const m = this.roster.find((p) => p.id === id);
    if (!m) return;
    clearTimeout(m.graceTimer);
    m.online = true;
    this.clients.set(id, client);
    client.send({ type: 'joined', code: this.code, you: id, mode: this.mode, ...(this.queued ? { queued: true } : {}) });
    if (this.chatLog.length) client.send({ type: 'chat', messages: [...this.chatLog] });
    this.broadcastNet();
    if (this.phase === 'lobby') return this.broadcastLobby();
    if (this.phase === 'results') {
      if (this.lastGameOver) client.send(this.lastGameOver);
      return client.send({ type: 'rematch_status', votes: [...this.rematchVotes] });
    }
    // 0.9.9.9: back in a running game: the battle as it stands (not a fresh start), and whether it's paused — a
    // phone that came back from the background into a paused game sat on a dead pause screen
    this.sendSnapshot(id, client, true);
    client.send({ type: 'paused', on: this.clock.paused });
  }

  /** Socket dropped (app switched, network blip). Keep the seat for a while. */
  disconnect(id: PlayerId, client: Client) {
    if (this.clients.get(id) !== client) return; // an older socket closing after a reconnect
    const m = this.roster.find((p) => p.id === id);
    if (!m) return;
    // 0.9.9.9.2: you alone against the AI and the app went to the background (it closes its connection there): the
    // game pauses itself and waits — up to half an hour — exactly as it was; back in the app it's paused, Resume goes on
    const solo = this.canPause(id);
    if (solo && !this.clock.paused) this.clock.pause();
    this.clients.delete(id);
    m.online = false;
    const grace = solo ? SOLO_PARK_MS : this.phase === 'game' ? this.opts.graceGameMs : this.opts.graceLobbyMs;
    m.graceTimer = setTimeout(() => this.leave(id), grace);
    this.broadcastNet();
    if (this.phase === 'lobby') this.broadcastLobby();
  }

  /**
   * Every player picks their own levels — they decide their own words and how hard they hit.
   * Rapid is the exception: both race on the same kanji, so the room has one shared set of levels
   * (whoever changes it changes it for everyone).
   */
  setLevels(id: PlayerId, levels: Level[]) {
    const m = this.roster.find((p) => p.id === id);
    if (!m || this.phase === 'game' || levels.length === 0) return;
    if (this.mode === 'rapid') {
      for (const p of this.roster) if (!p.bot) { p.levels = [...levels]; p.ready = false; } // shared levels: everyone confirms again
    } else m.levels = levels;
    if (this.phase === 'lobby') this.broadcastLobby();
  }

  /** 0.9.9.9.9.6 (round 5): the host sets chess's clock or Grammar Clash's level and length; everyone confirms again */
  setSettings(by: PlayerId, raw: Record<string, unknown>) {
    if (by !== this.hostId || this.phase !== 'lobby') return;
    const s = { ...this.settings };
    if (typeof raw.base === 'number' && typeof raw.inc === 'number') {
      const base = Math.round(raw.base), inc = Math.round(raw.inc);
      if ((base === 0 && inc === 0) || (base >= 60_000 && base <= 3_600_000 && inc >= 0 && inc <= 60_000)) { s.base = base; s.inc = inc; }
    }
    if (typeof raw.level === 'string' && clashLevels(raw.level).length) s.level = cleanClashLevel(raw.level); // (0.9.9.9.9.7 round 4: several levels)
    if ([5, 10, 15, 20].includes(Number(raw.count))) s.count = Number(raw.count);
    this.settings = s;
    for (const p of this.roster) if (!p.bot && p.id !== by) p.ready = false;
    this.broadcastLobby();
  }

  start(by: PlayerId) {
    if (by !== this.hostId || this.phase !== 'lobby' || this.mode === 'deck') return; // Deck Duel starts on Ready
    if (this.roster.length < this.minPlayers) return this.clients.get(by)?.send({ type: 'error', message: 'Waiting for an opponent' });
    this.startGame();
  }

  ready(id: PlayerId) { this.game?.markReady(id); }

  // ── AI players ────────────────────────────────────────────────────────────
  private nextBot = 0;
  /** Host adds an AI player (knowledge N5–N1) to the lobby: an opponent in duels, a teammate vs the dragon. */
  addBot(by: PlayerId, level: unknown) {
    if (by !== this.hostId || this.phase !== 'lobby' || !isBotLevel(level)) return;
    // (0.9.9.9.9.7 round 2: Grammar Clash takes AI players too — they answer like the battles' AIs, by their level)
    if (this.mode === 'chess') return this.clients.get(by)?.send({ type: 'error', message: 'Play the wizards on the Kanji chess page' });
    if (this.roster.length >= this.maxPlayers) return this.clients.get(by)?.send({ type: 'error', message: 'Room is full' });
    const id = `ai-${this.code}-${++this.nextBot}`;
    const bot = new Bot(id, level, this.botHost());
    this.roster.push({ id, name: botName(this.nextBot - 1, level), levels: botLevels(level), online: true, profile: { crit: 0, xp: 0, staff: STAFFS[Math.floor(Math.random() * STAFFS.length)].id, flame: FLAMES[Math.floor(Math.random() * FLAMES.length)].id, pose: POSES.filter((x) => x !== 'none')[Math.floor(Math.random() * (POSES.length - 1))], character: CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)] }, ready: true, rtt: 1, bot }); // each AI holds a random staff (and flame colour), and is a random character
    // 0.9.9.9.9.7 (round 6, the owner: ready alone, then Add AI — it should start, not wait for Ready again): the same
    // check as Ready's — everyone (the AI is always ready) ready and enough of them: the game begins
    if (this.roster.length >= this.minPlayers && this.roster.every((p) => p.ready)) { this.broadcastNet(); return this.startGame(); }
    this.broadcastLobby();
    this.broadcastNet();
  }
  /**
   * 0.9.9.9.9.8 (round 7): the online queue seats one of the AI players — its own account (id, name, look, level), playing like
   * the battles' AIs at what it knows. (A game with an AI in it is never ranked.)
   */
  addAiPlayer(seat: { id: PlayerId; name: string; skill: string; levels: Level[]; profile: MemberProfile }): boolean {
    if (this.phase !== 'lobby' || this.roster.length >= this.maxPlayers || this.roster.some((p) => p.id === seat.id) || !isBotLevel(seat.skill)) return false;
    const bot = new Bot(seat.id, seat.skill, this.botHost());
    this.roster.push({ id: seat.id, name: seat.name, levels: seat.levels, online: true, profile: seat.profile, ready: true, rtt: 40, bot, ai: true });
    this.broadcastLobby();
    return true;
  }
  removeBot(by: PlayerId, botId: unknown) {
    const m = this.roster.find((p) => p.id === botId && p.bot && !p.ai); // (0.9.9.9.9.8 round 7: an AI player is a player — not removed like a bot)
    if (by !== this.hostId || this.phase !== 'lobby' || !m) return;
    m.bot!.dispose();
    this.roster = this.roster.filter((p) => p !== m);
    this.broadcastLobby();
  }
  private botHost(): BotHost {
    return {
      mode: () => this.mode,
      peek: (id) => this.game?.peek(id) ?? null,
      deckView: (id) => (this.game instanceof DeckGame ? this.game.viewFor(id) : null),
      ready: (id) => this.ready(id),
      answer: (id, cid, text) => this.answer(id, cid, text),
      skip: (id, cid) => this.skip(id, cid),
      deckCharacter: (id, ch) => this.deckCharacter(id, ch),
      deckPick: (id, c) => this.deckPick(id, c),
      deckPlay: (id, c) => this.deckPlay(id, c),
      deckAbility: (id) => this.deckAbility(id),
      deckCastReady: (id, c) => this.deckCastReady(id, c),
      deckCastGo: (id, c) => this.deckCastGo(id, c),
      timers: () => this.clock,
      ...(this.opts.tutorial ? { tutorialHits: () => this.humanHits } : {}),
    };
  }
  private get humans() { return this.roster.filter((p) => !p.bot); }

  /** Connection quality for everyone in the room (shown as signal bars next to names). */
  setRtt(id: PlayerId, rtt: number) {
    const m = this.roster.find((p) => p.id === id);
    if (!m) return;
    m.rtt = Math.round(rtt);
    this.broadcastNet();
  }
  private broadcastNet() {
    this.broadcast({ type: 'net', rtt: Object.fromEntries(this.roster.map((p) => [p.id, p.online && p.rtt !== undefined ? p.rtt : null])) });
  }

  /** Room chat (shown in Deck Duel). Plain text only, short, and at most ~1 message per 0.7 s per player. */
  chat(id: PlayerId, raw: string, now = Date.now()) {
    const m = this.roster.find((p) => p.id === id);
    if (!m) return;
    const text = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LENGTH);
    if (!text || (m.lastChatAt !== undefined && now - m.lastChatAt < 700)) return;
    m.lastChatAt = now;
    const msg: ChatMessage = { id: this.nextChatId++, from: id, name: m.name, text, at: now };
    this.chatLog.push(msg);
    if (this.chatLog.length > 50) this.chatLog.shift();
    this.broadcast({ type: 'chat', messages: [msg] });
    talkLog.add(`room:${this.code}`, 'Deck Duel', { from: id, name: m.name, text, at: now }); // (0.9.9.9.9.9 round 13: for a report)
  }

  /** Ready / Not ready in the lobby (0.9.9.7.1: every mode, not only Deck Duel). Starts once everyone is ready. */
  setLobbyReady(id: PlayerId, ready: boolean) {
    const m = this.roster.find((p) => p.id === id);
    if (!m || this.phase !== 'lobby') return;
    m.ready = !!ready;
    if (this.roster.length >= this.minPlayers && this.roster.every((p) => p.ready)) return this.startGame();
    this.broadcastLobby();
  }
  deckCharacter(id: PlayerId, ch: unknown) { if (!this.clock.paused && this.game instanceof DeckGame) this.game.chooseCharacter(id, ch); }
  deckPick(id: PlayerId, cardId: unknown) { if (!this.clock.paused && this.game instanceof DeckGame) this.game.pick(id, cardId); }
  deckPlay(id: PlayerId, cardId: unknown) { if (!this.clock.paused && this.game instanceof DeckGame) this.game.play(id, cardId); }
  deckAbility(id: PlayerId) { if (!this.clock.paused && this.game instanceof DeckGame) this.game.ability(id); }
  deckCastReady(id: PlayerId, castId: unknown) { if (!this.clock.paused && this.game instanceof DeckGame) this.game.castReady(id, castId); }
  deckCastGo(id: PlayerId, castId: unknown) { if (!this.clock.paused && this.game instanceof DeckGame) this.game.castGo(id, castId); }
  private lastInk = new Map<PlayerId, number>();
  /** Relay a player's handwriting (in progress) to the others, so they can watch the spell being written. */
  deckInk(id: PlayerId, castId: number, strokes: DrawnChar, cells: number) {
    if (!(this.game instanceof DeckGame) || !this.game.canShareInk(id, castId)) return;
    const now = Date.now();
    if (now - (this.lastInk.get(id) ?? 0) < 80) return; // at most ~12 updates a second
    this.lastInk.set(id, now);
    const msg: ServerMessage = { type: 'deck_ink', castId, strokes, cells: Math.max(1, Math.min(4, Math.round(cells))) };
    for (const [pid, c] of this.clients) if (pid !== id) c.send(msg);
  }
  /** 0.9.9.9.5.5: typing in the chat — relayed to the others (a few times a minute at most per player) */
  private lastChatTyping = new Map<PlayerId, number>();
  chatTyping(id: PlayerId, on: boolean, now = Date.now()) {
    const m = this.roster.find((p) => p.id === id);
    if (!m || m.bot) return;
    if (on && now - (this.lastChatTyping.get(id) ?? -Infinity) < 1500) return;
    if (on) this.lastChatTyping.set(id, now); else this.lastChatTyping.delete(id);
    const msg: ServerMessage = { type: 'chat_typing', id, name: m.name, on };
    for (const [pid, c] of this.clients) if (pid !== id) c.send(msg);
  }
  /** 0.9.9.9.5.5: the host opens / closes the lobby */
  setOpen(by: PlayerId, open: boolean) {
    if (by !== this.hostId || this.phase !== 'lobby') return;
    this.isOpen = open;
    this.broadcastLobby();
  }
  /** a line from the game in the chat: "Ann joined" / "Ann left the lobby" */
  private sysChat(from: PlayerId, name: string, sys: 'join' | 'leave', now = Date.now()) {
    const msg: ChatMessage = { id: this.nextChatId++, from, name, text: '', at: now, sys };
    this.chatLog.push(msg);
    if (this.chatLog.length > 50) this.chatLog.shift();
    for (const [pid, c] of this.clients) if (pid !== from) c.send({ type: 'chat', messages: [msg] }); // (not to whoever it is about)
  }

  /** 0.9.9.7.2: typing / writing — relayed to the others (a game must be on) */
  typing(id: PlayerId, on: boolean) {
    if (!this.game) return;
    const msg: ServerMessage = { type: 'typing', id, on };
    for (const [pid, c] of this.clients) if (pid !== id) c.send(msg);
  }
  /** 3D mouse look: relayed to the others in the room (a game must be on; at most ~8 a second per player) */
  private lastLook = new Map<PlayerId, number>();
  look(id: PlayerId, yaw: number, pitch: number, now = Date.now()) {
    if (!this.game || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
    if (now - (this.lastLook.get(id) ?? 0) < 110) return;
    this.lastLook.set(id, now);
    const clamp = (v: number, m: number) => Math.round(Math.max(-m, Math.min(m, v)) * 1000) / 1000;
    const msg: ServerMessage = { type: 'look', id, yaw: clamp(yaw, 0.5), pitch: clamp(pitch, 0.3) };
    for (const [pid, c] of this.clients) if (pid !== id) c.send(msg);
  }
  answer(id: PlayerId, challengeId: number, text: string) { if (this.clock.paused) return; this.game?.submit(id, challengeId, text); }
  write(id: PlayerId, challengeId: number, chars: DrawnChar[]) { if (this.clock.paused) return; this.game?.submitWriting(id, challengeId, chars); }
  skip(id: PlayerId, challengeId: number) { if (this.clock.paused) return; this.game?.skip(id, challengeId); }

  /** Give up the battle but stay in the room: everyone goes to the results screen (mistakes + rematch). */
  forfeit(id: PlayerId) {
    if (this.clock.paused) { this.clock.resume(); this.broadcast({ type: 'paused', on: false }); } // giving up ends the pause
    if (this.phase !== 'game' || !this.has(id)) return;
    this.game?.forfeit(id);
    // boss mode: once every human has given up (or fallen), the AI teammates give up too
    if (this.game && !this.game.isOver && this.humans.every((h) => this.game!.getHp(h.id) <= 0)) {
      for (const p of this.roster) if (p.bot) this.game.forfeit(p.id);
    }
  }

  /** "Back" during the study phase: the match is called off and everyone returns to the lobby. */
  backToLobby(id: PlayerId) {
    // results screen: the room goes back to its lobby (the others see a "Back to lobby" button, not a jump)
    if (this.phase === 'results') {
      this.phase = 'lobby';
      this.rematchVotes.clear();
      this.game?.dispose();
      this.game = undefined;
      this.broadcastLobby();
      const who = this.roster.find((p) => p.id === id)?.name ?? 'Someone';
      this.broadcast({ type: 'notice', message: `${who} went back to the lobby.` });
      return;
    }
    if (this.phase !== 'game' || !this.game) return;
    // study phase of the classic modes, or hero pick / first draft of a Deck Duel (nothing played yet)
    const early = this.game instanceof DeckGame ? this.game.canReturnToLobby() : this.game.snapshot(id).phase === 'prep';
    if (!early) return;
    this.callOff(id);
  }

  /** 0.9.9.8: only you (against AI, or a solo Boss run): Leave ends the game and you're back in the lobby — no forfeit. */
  leaveGame(id: PlayerId) {
    // (0.9.9.9.9.9 round 7: not against one of the AI players from the queue — that is a match like any other: Forfeit)
    if (this.phase !== 'game' || !this.game || !this.has(id) || this.humans.length !== 1 || this.withAiPlayer) return;
    if (this.clock.paused) this.clock.resume();
    this.callOff(id, true);
  }

  private callOff(id: PlayerId, quiet = false) {
    if (!this.game) return;
    this.game.dispose();
    for (const p of this.roster) p.bot?.dispose();
    this.game = undefined;
    this.phase = 'lobby';
    const name = this.roster.find((p) => p.id === id)?.name ?? 'Someone';
    this.broadcastLobby();
    if (!quiet) this.broadcast({ type: 'notice', message: `${name} went back to the lobby.` });
  }

  rematch(id: PlayerId) {
    if (this.phase !== 'results') return;
    if (this.roster.length < this.minPlayers) {
      // Opponent left: go back to the lobby so someone new can join with the same code.
      this.phase = 'lobby';
      this.rematchVotes.clear();
      return this.broadcastLobby();
    }
    this.rematchVotes.add(id);
    for (const p of this.roster) if (p.bot) this.rematchVotes.add(p.id); // AI is always up for another round
    this.broadcast({ type: 'rematch_status', votes: [...this.rematchVotes] });
    if (this.rematchVotes.size === this.roster.length) this.startGame();
  }

  leave(id: PlayerId) {
    const m = this.roster.find((p) => p.id === id);
    if (!m) return;
    clearTimeout(m.graceTimer);
    this.clients.delete(id);
    // Forfeit while the leaver is still on the roster, so the results screen can name them.
    const wasInGame = this.phase === 'game';
    if (wasInGame) { if (isExternal(this.mode)) this.deps.externalLeave?.(this.mode, id); else this.game?.forfeit(id); }
    this.roster = this.roster.filter((p) => p.id !== id);
    this.rematchVotes.delete(id);
    if (!m.bot && this.humans.length && !wasInGame) this.sysChat(m.id, m.name, 'leave'); // 0.9.9.9.5.5: the others see they left
    if (this.hostId === id) this.hostId = this.humans[0]?.id ?? null;
    this.deps.onMemberLeft?.(id);

    if (this.humans.length === 0) {
      // only AI left: close the room
      for (const p of this.roster) p.bot?.dispose();
      this.roster = [];
      this.game?.dispose();
      for (const c of this.watchers.values()) c.send({ type: 'watching', on: false, reason: 'The game is over' }); // (0.9.9.9.9)
      this.watchers.clear();
      return this.deps.onEmpty();
    }
    // (0.9.9.9.9.7 round 3: a Grammar Clash goes on for whoever stays — its room stays "Playing" until the game's own end)
    if (wasInGame && isExternal(this.mode)) { if (this.mode === 'chess' && this.humans.length < 2) { this.phase = 'lobby'; this.broadcastLobby(); } return; }
    if (wasInGame && this.phase !== 'lobby') return;
    if (this.phase === 'lobby') this.broadcastLobby();
    else this.broadcast({ type: 'rematch_status', votes: [...this.rematchVotes] });
  }

  /** 0.9.9.9.9.6 (round 5): chess / Grammar Clash — the players go to the game's hub; back to the lobby when it ends */
  private startExternal(mode: 'chess' | 'clash') {
    if (!this.deps.external) { for (const c of this.clients.values()) c.send({ type: 'error', message: 'This game needs the internet' }); return; }
    // (round 2: Grammar Clash's AI players come along, with their level)
    const players = (mode === 'clash' ? this.roster : this.humans).map((p) => ({ id: p.id, name: p.name, avatar: p.profile.character ?? 'wizard', staff: p.profile.staff ?? 'verdant', flame: p.profile.flame ?? 'blue', ...(p.bot ? { bot: p.bot.level } : {}) }));
    this.phase = 'game';
    this.gamesPlayed++;
    for (const p of this.roster) p.ready = false;
    this.deps.onGameStart?.(mode, players.map((p) => p.id));
    const ranked = this.ranked && this.gamesPlayed === 1;
    let ended = false;
    this.deps.external(mode, players, { ranked, settings: { ...this.settings } }, () => {
      if (ended) return;
      ended = true;
      if (this.phase !== 'game') return;
      this.phase = 'lobby';
      this.broadcastLobby();
    });
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /** Duels: your HP is set by how hard your opponents hit (their levels). Boss mode: everyone has 1000. */
  private hpFor(id: PlayerId): number {
    if (this.mode === 'boss') return BOSS_PLAYER_HP;
    if (this.mode === 'rapid') return rapidHp(this.unionLevels());
    const opponents = this.roster.filter((p) => p.id !== id);
    if (opponents.length === 0) return hpAgainst(DEFAULT_LEVELS);
    const hp = Math.round(opponents.reduce((s, o) => s + hpAgainst(o.levels), 0) / opponents.length);
    // 0.9.9.9.6: the tutorial's AI goes down in about half the spells (a first battle should be short)
    return this.opts.tutorial && this.roster.find((p) => p.id === id)?.bot ? Math.round(hp * 0.5) : hp;
  }

  /** Rapid's shared levels (AI players don't add their own: they only decide how much the AI knows). */
  private unionLevels(): Level[] {
    const humans = this.roster.filter((p) => !p.bot);
    return [...new Set((humans.length ? humans : this.roster).flatMap((p) => p.levels))];
  }

  private startGame() {
    // every player's own words first: wait for any still loading (at most 3 s), then start
    const waiting = this.roster.filter((p) => !p.bot && this.spellsPending.has(p.id)).map((p) => this.spellsPending.get(p.id)!);
    if (waiting.length) {
      if (this.starting) return;
      this.starting = true;
      void Promise.race([Promise.all(waiting), new Promise((ok) => setTimeout(ok, 3000))]).then(() => {
        this.starting = false;
        if (this.phase !== 'game' && this.roster.length >= this.minPlayers) this.startGameNow();
      });
      return;
    }
    this.startGameNow();
  }
  private startGameNow() {
    if (isExternal(this.mode)) return this.startExternal(this.mode);
    this.game?.dispose();
    this.rematchVotes.clear();
    this.lastGameOver = undefined;
    for (const p of this.roster) p.ready = !!p.bot; // AI is always ready
    const emit = (e: GameEvent) => this.onGameEvent(e);
    this.clock.dispose();
    const clock = (this.clock = new PausableClock());
    this.deps.onGameStart?.(this.mode, this.roster.filter((p) => !p.bot).map((p) => p.id)); // a fresh game clock (pausable against the AI)
    this.gamesPlayed++; // (0.9.9.9.9: only a ranked room's first game is ranked)
    this.tape = this.mode !== 'deck' && !this.opts.tutorial && this.deps.saveReplay ? [] : null;
    this.tapeAt = Date.now();
    if (this.mode === 'deck') {
      const judge = this.deps.judgeDeck ?? this.deps.judgeWriting;
      if (!judge) return;
      const writable = this.deps.writableFilter ?? (() => true);
      this.phase = 'game';
      // 0.9.8.3: no critical hits any more (crit: 0 for everyone)
      // 0.9.9.4.4: the cards come from both players' All spells (an AI's share: random words)
      for (const p of this.roster) if (!p.bot) this.loadSpells(p.id); // fresh for the next draft round
      const spells = () => this.roster.map((p) => this.spells.get(p.id) ?? new Set<string>());
      this.game = new DeckGame(this.roster.map((p) => ({ id: p.id, name: p.name, crit: 0, pic: p.profile.pic ?? null, flame: p.profile.flame ?? 'blue', staff: p.profile.staff ?? 'verdant', pose: p.profile.pose ?? 'none' })), () => buildDraftPool(VOCAB, writable, Math.random, undefined, spells()), emit, judge, Math.random, clock.now, undefined, clock,
        { vocab: VOCAB, writable, spells: (id) => this.spells.get(id) });
      this.game.start();
      return;
    }
    for (const p of this.roster) if (!p.bot) this.loadSpells(p.id); // fresh for the next game
    if (this.mode === 'rapid') {
      // 0.9.9.4.4.2: the first 10 rounds are 5 words from each player's All spells (of the shared levels), shuffled
      // — the round says whose word it is; then random words of those levels
      const levels = this.unionLevels();
      this.rapidOwner.clear();
      const own: VocabEntry[] = [];
      const solo = this.humans.length === 1 ? this.humans[0] : null;
      if (solo) {
        // 0.9.9.8: against the AI, every word is one of yours (All spells, your levels first; random words only if you have too few)
        const mine = this.spells.get(solo.id) ?? new Set<string>();
        const inLv = shuffle(VOCAB.filter((v) => levels.includes(v.level) && mine.has(v.id)), Math.random);
        const other = inLv.length >= 20 ? [] : shuffle(VOCAB.filter((v) => !levels.includes(v.level) && mine.has(v.id)), Math.random);
        own.push(...[...inLv, ...other].slice(0, 40)); // (no "From your spells" label: they all are)
      } else for (const p of this.roster) {
        const mine = this.spells.get(p.id);
        if (!mine?.size) continue;
        const words = shuffle(VOCAB.filter((v) => levels.includes(v.level) && mine.has(v.id) && !own.includes(v)), Math.random).slice(0, 5);
        for (const v of words) { own.push(v); this.rapidOwner.set(v.kanji, p.id); }
      }
      const rest = pickPool(levels, 40).filter((v) => !own.includes(v));
      const pool = [...shuffle(own, Math.random), ...rest].slice(0, 40);
      this.phase = 'game';
      this.game = new RapidGame(this.roster.map((p) => ({ id: p.id, maxHp: this.hpFor(p.id), crit: 0 })), pool, emit, this.opts.game, Math.random, clock.now, clock, own.length);
      this.game.start();
      return;
    }
    const filter = this.mode === 'writing' ? this.deps.writableFilter : undefined;
    // 0.9.9.4.4.2: each player's words come from their own All spells (of their levels), random words fill the rest
    const setups = this.roster.map((p) => ({ id: p.id, pool: pickPoolFrom(p.levels, this.opts.poolSize, this.spells.get(p.id), Math.random, undefined, filter), maxHp: this.hpFor(p.id), crit: 0, mine: this.spells.get(p.id) }));
    // a level combination with no writable words would leave someone with an empty pool
    for (const s of setups) {
      if (s.pool.length === 0) {
        const name = this.roster.find((p) => p.id === s.id)?.name;
        this.broadcast({ type: 'error', message: `${name}'s levels have no words for this mode - pick other levels` });
        return;
      }
    }
    this.phase = 'game';
    this.game = new Game(
      setups, emit,
      this.mode === 'writing' ? this.opts.writingGame : this.opts.game,
      Math.random, clock.now,
      {
        mode: this.mode,
        boss: this.mode === 'boss' ? { name: BOSS_NAME, maxHp: bossHp(this.roster.map((p) => p.levels)) } : undefined,
        judgeWriting: this.deps.judgeWriting,
      },
      clock,
    );
    this.game.start();
    // 0.9.9.9.2: the AI is always ready in the preparation too (it never pressed Ready, so the battle waited for the
    // timer even after you were done); the screen counts only the people
    for (const p of this.roster) if (p.bot) this.game.markReady(p.id);
  }

  /** Pausing: only when you are the one human in the room (against the AI, or a solo Boss run). */
  canPause(id: PlayerId) {
    const humans = this.roster.filter((p) => !p.bot);
    return this.phase === 'game' && !!this.game && humans.length === 1 && humans[0].id === id && !this.withAiPlayer; // (round 7: an AI player waits for no one)
  }
  /**
   * 0.9.9.9.9.9 (round 7, the owner: "if you press forfeit against an AI in online match, it should be counted as playing
   * against a player"): one of the AI players the queue seats is a player — no pause, Forfeit (results, match history), full XP
   */
  private get withAiPlayer() { return this.roster.some((p) => p.ai); }
  get paused() { return this.clock.paused; }
  setPaused(id: PlayerId, on: boolean): string | null {
    if (!this.canPause(id)) return 'You can pause only a private game against bots (or a solo Boss run)';
    if (on === this.clock.paused) return null;
    if (on) this.clock.pause();
    else this.clock.resume();
    this.broadcast({ type: 'paused', on });
    // back from the pause: everyone gets the clocks again (they stood still on the server)
    if (!on) for (const [pid, client] of this.clients) this.sendSnapshot(pid, client, true);
    return null;
  }

  private sendSnapshot(id: PlayerId, client: Client, resume = false) {
    if (!this.game) return;
    if (this.game instanceof DeckGame) return client.send({ type: 'deck_state', view: this.game.viewFor(id) });
    const snap = this.game.snapshot(id);
    if (snap.prep) {
      client.send({ type: 'prep', pool: snap.prep.pool, durationMs: snap.prep.leftMs, readyIds: snap.prep.readyIds, players: this.view() });
    } else if (snap.battle) {
      client.send({
        type: 'battle_start', mode: this.mode, players: this.view(), boss: this.bossView(),
        durationMs: snap.battle.leftMs, countdownMs: snap.battle.countdownLeftMs, ...(resume ? { resume: true } : {}),
      });
      if (snap.challenge) {
        const c = snap.challenge;
        client.send({ type: 'challenge', id: c.id, kanji: c.kanji, answer: c.answerMode, timeLimitMs: c.timeLimitMs, meaning: c.meaning, reading: c.reading, charCount: c.charCount, flashMs: c.flashMs, ...this.hintFor(id) });
      }
    }
  }

  /** 0.9.9.9.6: the tutorial's answer under the word: its kana, its romaji and its meaning */
  private hintFor(id: PlayerId): { hint?: { kana: string; romaji: string; meaning: string } } {
    if (!this.opts.tutorial || this.roster.find((p) => p.id === id)?.bot) return {};
    const e = this.game?.peek(id)?.entry;
    if (!e) return {};
    const kana = e.reading;
    return { hint: { kana, romaji: e.romaji ?? toRomaji(kana), meaning: e.meaning } };
  }
  /** 0.9.9.9.6: how many spells the people here have cast (the tutorial's AI waits for two of them per cast) */
  private humanHits = 0;
  private onGameEvent(e: GameEvent) {
    if (e.type === 'answer_result' && e.correct && !this.roster.find((p) => p.id === e.playerId)?.bot) this.humanHits++;
    for (const p of this.roster) p.bot?.onEvent(e); // AI players react (always with a delay)
    switch (e.type) {
      case 'prep':
        return this.clients.get(e.playerId)?.send({ type: 'prep', pool: e.pool, durationMs: e.durationMs, readyIds: [], players: this.view() });
      case 'prep_ready':
        return this.broadcast({ type: 'prep_ready', readyIds: e.readyIds });
      case 'battle_start':
        return this.broadcast({ type: 'battle_start', mode: this.mode, players: this.view(), boss: this.bossView(), durationMs: e.durationMs, countdownMs: e.countdownMs });
      case 'challenge': {
        const owner = this.mode === 'rapid' ? this.rapidOwner.get(e.kanji) : undefined;
        const from = owner ? (owner === e.playerId ? 'you' : this.roster.find((p) => p.id === owner)?.name) : undefined;
        const msg: ServerMessage = {
          type: 'challenge', id: e.id, kanji: e.kanji, answer: e.answerMode, timeLimitMs: e.timeLimitMs,
          meaning: e.meaning, reading: e.reading, charCount: e.charCount, flashMs: e.flashMs, ...(from ? { from } : {}), ...this.hintFor(e.playerId),
        };
        if (!this.roster.find((p) => p.id === e.playerId)?.bot) this.record(e.playerId, msg); // (0.9.9.9.9: the replay shows each player's words)
        return this.clients.get(e.playerId)?.send(msg);
      }
      case 'answer_result': {
        const { entry } = e;
        const msg: ServerMessage = {
          type: 'answer_result', challengeId: e.challengeId, correct: e.correct, timedOut: e.timedOut, skipped: e.skipped,
          kanji: entry.kanji, reading: entry.romaji ?? entry.reading, meaning: entry.meaning,
          damage: e.damage, combo: e.combo, responseMs: e.responseMs, nextInMs: e.nextInMs, recognized: e.recognized,
          crit: e.crit, retry: e.retry, beaten: e.beaten, vocabId: entry.id, // (0.9.9.9.6.9: for the example sentence)
        };
        if (!this.roster.find((p) => p.id === e.playerId)?.bot) this.record(e.playerId, msg);
        return this.clients.get(e.playerId)?.send(msg);
      }
      case 'deck_state':
        return this.clients.get(e.playerId)?.send({ type: 'deck_state', view: e.view });
      case 'deck_event':
        return this.broadcast({ type: 'deck_event', event: e.event });
      case 'battle_update':
        return this.broadcast({ type: 'battle_update', players: this.view(), boss: this.bossView(), event: e.event });
      case 'game_over': {
        this.phase = 'results';
        const msg: ServerMessage = {
          type: 'game_over', mode: this.mode, winnerId: e.winnerId, teamWon: e.teamWon, reason: e.reason,
          players: this.view(), boss: this.bossView(), stats: e.stats,
        };
        this.lastGameOver = msg;
        this.broadcast(msg);
        const tape = this.tape;
        this.tape = null;
        void this.keepReplay(tape).then((replay) => this.awardProgress(e, replay));
        return;
      }
    }
  }

  /** 0.9.9.9.9: the match's replay, kept (its id) — or null */
  private async keepReplay(tape: TapeEntry[] | null): Promise<string | null> {
    if (!tape?.length || !this.deps.saveReplay) return null;
    try { return await this.deps.saveReplay({ v: 1, mode: this.mode, at: this.tapeAt, tape }); } catch { return null; }
  }

  /** XP for everyone (win/loss + accuracy), missed words into each player's "Struggling spells". */
  private async awardProgress(e: Extract<GameEvent, { type: 'game_over' }>, replay: string | null = null) {
    if (!this.deps.onMatchEnd) return;
    const vsAi = this.roster.some((p) => p.bot && !p.ai); // (round 7: an AI player from the queue counts as a person)
    const humans = this.roster.filter((p) => !p.bot);
    const rankable = this.ranked && this.gamesPlayed === 1 && !vsAi && humans.length === 2 && this.mode !== 'boss';
    // 0.9.9.9.9.2: answers faster than a person can give them: not counted for rating, and the team is told
    const suspects = rankable ? humans.filter((p) => tooFast(e.stats[p.id])) : [];
    const ranked = rankable && suspects.length === 0;
    if (suspects.length) this.deps.onSuspect?.(suspects.map((p) => ({ id: p.id, name: p.name, avgMs: Math.round(e.stats[p.id].avgResponseMs ?? 0), correct: e.stats[p.id].correct })), this.mode);
    const players = this.view();
    const at = Date.now();
    const characterOf = (id: PlayerId) => this.game?.heroOf?.(id) ?? players.find((v) => v.id === id)?.avatar ?? 'wizard';
    const results: MatchResult[] = this.roster.filter((p) => e.stats[p.id] && !p.bot).map((p) => {
      const outcome: MatchOutcome = e.teamWon !== null ? (e.teamWon ? 'win' : 'loss') : e.winnerId === null ? 'draw' : e.winnerId === p.id ? 'win' : 'loss';
      return {
        id: p.id,
        outcome,
        accuracy: e.stats[p.id].accuracy,
        missed: e.missed[p.id] ?? [],
        seen: e.seen ?? [],
        forfeited: e.reason === 'forfeit',
        vsAi,
        ranked,
        record: {
          mode: this.mode, outcome, character: characterOf(p.id), at,
          opponents: this.roster.filter((o) => o.id !== p.id).map((o) => ({ id: o.id, name: o.name, bot: !!o.bot && !o.ai, ...(o.ai ? { ai: true } : {}), character: characterOf(o.id) })), // (round 7: an AI player has a profile)
          you: p.id, players, winnerId: e.winnerId, teamWon: e.teamWon, reason: e.reason, stats: e.stats,
          ...(replay ? { replay } : {}), ...(ranked ? { ranked: true } : {}),
        },
      };
    });
    try {
      const out = await this.deps.onMatchEnd(this.mode, results);
      for (const [id, r] of Object.entries(out)) {
        const m = this.roster.find((p) => p.id === id);
        const before = m ? levelOf(m.profile.xp) : 0;
        if (m) m.profile = { ...m.profile, crit: r.crit, xp: r.xp };
        this.clients.get(id)?.send({ type: 'progress', gained: r.gained, xp: r.xp, level: levelOf(r.xp), levelUp: levelOf(r.xp) > before, crit: r.crit, achievements: r.achievements ?? [], missed: r.missed ?? [], ...(replay ? { replay } : {}), ...(r.rating ? { rating: r.rating } : {}) });
      }
    } catch (err) {
      console.error('could not save match results', err);
    }
  }

  private bossView(): BossView | null { return this.game?.bossView() ?? null; }

  private view(): PlayerView[] {
    const inGame = this.game && this.phase !== 'lobby';
    return this.roster.map((p) => {
      const maxHp = inGame ? this.game!.getMaxHp(p.id) || this.hpFor(p.id) : this.hpFor(p.id);
      return {
        id: p.id,
        name: p.name,
        hp: inGame ? this.game!.getHp(p.id) : maxHp,
        maxHp,
        combo: inGame ? this.game!.getCombo(p.id) : 0,
        levels: p.levels,
        online: p.online,
        avatar: (p.profile.character as PlayerView['avatar'] | undefined) ?? 'goblin', // 0.9.9.9.5.2: the one they picked (it was by level)
        crit: p.profile.crit,
        level: levelOf(p.profile.xp),
        bot: p.bot?.level ?? null,
        ...(p.ai ? { ai: true } : {}), // (round 7)
        pic: p.profile.pic ?? null,
        flame: p.profile.flame ?? 'blue',
        staff: p.profile.staff ?? 'verdant',
        border: borderOf(p.profile.border),
        pose: p.profile.pose ?? 'none',
        ready: p.ready,
      };
    });
  }

  private broadcastLobby() {
    if (!this.hostId) return;
    this.broadcast({ type: 'lobby', players: this.view(), hostId: this.hostId, maxPlayers: this.maxPlayers, minPlayers: this.minPlayers, mode: this.mode, open: this.isOpen, ...(isExternal(this.mode) ? { settings: this.settings } : {}) });
  }

  private broadcast(msg: ServerMessage) {
    for (const c of this.clients.values()) c.send(msg);
    // 0.9.9.9.9: what watchers see and what goes on the tape: the battle as everyone sees it
    if (WATCHED.has(msg.type)) {
      for (const c of this.watchers.values()) c.send(msg);
      this.record(null, msg);
    }
  }
}
