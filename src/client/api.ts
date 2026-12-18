import type { QuizStats } from '../shared/quizstats';
import type { GrammarLevel } from '../shared/grammar'; // 0.9.9.9.9.9 (round 6)
import type { DictRaw } from '../shared/dict'; // 0.9.9.9.9.9 (round 9)
/** 0.9.9.9.9.7 (round 8): one play of a song (server/songstore.ts) */
export interface SongPlay { at: number; mode: 'easy' | 'hard' | 'pick'; score: number; right: number; total: number; typos: number; letters?: boolean }
import type { DmView, PlayerStatus } from '../shared/protocol';
/** 0.9.9.9.6: one conversation of the messenger */
export interface Conversation { id: string; name: string; pic: string | null; online: boolean; support: boolean; last: DmView; unread: number; friend: boolean; muted?: boolean;
  /** 0.9.9.9.6.4 */ notify?: NotifyMode; group?: { members: number; online: number; role: GroupRole }; status?: PlayerStatus }
export type NotifyMode = 'all' | 'mentions' | 'none';
export type GroupRole = 'owner' | 'admin' | 'member';
export interface GroupPerms { invite: 'all' | 'admins'; info: 'all' | 'admins'; send: 'all' | 'admins' }
export interface GroupMemberView { id: string; name: string; login: string; pic: string | null; role: GroupRole; online: boolean; status?: PlayerStatus; friend: boolean }
export interface GroupInfo { id: string; name: string; pic: string | null; perms: GroupPerms; createdAt: number; role: GroupRole; members: GroupMemberView[]; notify: NotifyMode }
import type { KanaProgress } from '../shared/kanachart';
import type { RankedMode, RankView } from '../shared/ranked';
import type { PlayerId, ServerMessage } from '../shared/protocol';
/** 0.9.9.9.9: the ranked ladder */
export interface LadderRow extends RankView { id: string; name: string; login: string; pic: string | null; place: number }
export interface LadderView { top: LadderRow[]; me: RankView & { id: string }; friends: LadderRow[]; /** (round 6) whose ladder, and your rank in every ranked mode */ mode?: RankedMode; modes?: Record<RankedMode, RankView> }
/** 0.9.9.9.9.5: a replay saved to your account */
/** 0.9.9.9.9.6 (round 4): a game of Kanji chess, as kept in Match history → Chess */
export interface ChessGame { at: number; vs: string; vsBot?: string; /** (round 6) from the queue's Ranked side */ ranked?: boolean; color: 'w' | 'b'; result: 'win' | 'loss' | 'draw'; reason: string; moves: string[]; times: number[]; base: number; inc: number }
/** 0.9.9.9.9.6 (round 7): a game of Grammar Clash, as kept in Match history */
export interface ClashGame {
  at: number; ranked: boolean; level: string; place: number;
  players: Array<{ id: string; name: string; avatar: string; score: number; right: number; best: number }>;
  rounds: Array<{ jp: string; options: string[]; answer: number; filled: string; en: string; ru: string; pattern: string; double: boolean; /** (round 12) a ★ question's whole sentence */ full?: string;
    picks: Record<string, { k: number | null; right: boolean; points: number }>; standings: Array<{ id: string; score: number }> }>;
}
export interface SavedReplay { id: string; savedAt: number; at: number; mode: string; label: string }
/** 0.9.9.9.9.6: a GIF to send */
export interface GifItem { id: string; url: string; w: number; h: number; preview: string }
export interface ReplayView { v: 1; mode: string; at: number; tape: Array<[number, PlayerId | null, ServerMessage]> }
import type { AdminUserRow, Device, Level, MatchDetail, MatchSummary, OnoType, PublicProfile, PublicUser } from '../shared/protocol';
import type { BackgroundId, FlameId, StaffId, WeaponKind } from '../shared/progress';
import type { DailyTaskState, Prize, Purse, Reward } from '../shared/gacha'; // 0.9.9.9.9.9 (round 14)
import type { CardState, DeckId, Rating } from '../shared/srs';

export interface Profile { xp: number; level: number; crit: number; learned: number; learnedToday: number; wins: number; losses: number; pic: string | null; background: BackgroundId; studyLevels: Level[]; flame: FlameId; staff: StaffId; strugglingDue: number; streak: number; bestStreak: number;
  tutorialDone: boolean; unlocks: string[]; month: MonthProgress; dailyNew?: number; badges?: string[];
  tasks?: DailyTaskState[]; streakDay?: string | null; border?: string; starred?: string[]; kana?: KanaProgress; /** 0.9.9.9.5.5 */ quizStats?: QuizStats; /** 0.9.9.9.9.9 (round 14): keys, coins, weapons, what the shop sold you, today's points */ purse?: Purse }
export interface MonthProgress { month: string; name: string; /** (round 14: keys and coins, it was a staff or flames of the month) */ reward: { keys: number; coins: number }; goals: Array<{ id: string; label: string; target: number; value: number }>; done: boolean; unlocked: boolean }
export interface DayActivity { day: string; login: boolean; reviews: number; games: number; wins: number; xp: number; /** 0.9.9.9.6.6 */ recalled?: number; forgot?: number }
/** 0.9.9.7: a dictionary word (server/study/DictService.ts) */
export interface DictEntry { i: number; kanji: string[]; kana: string[]; romaji: string; senses: Array<[string[], string, string[], string]>; ru: string[]; common: boolean; vocabId?: string; level?: Level }
export interface ProgressPage { /** 0.9.9.9.6.6 */ forecast?: number[]; activity: DayActivity[]; mastery: Record<Level, Array<[kanji: string, mastery: number, progress: number]>>; month: MonthProgress; achCounts?: Partial<Record<string, number>> }
export interface DailyWord { index: number; total: number; kanji: string; level: Level; timeLimitMs: number }
export interface DailyDone { correct: number; ms: number; rank: number; players: number; xp: number; league?: string; promoted?: string | null; /** 0.9.9.9.6.4 */ passed?: string | null; /** 0.9.9.9.9.7 round 6 */ demoted?: string | null; /** 0.9.9.9.9.9 round 7: the leagues reached for the first time (their rewards) */ reached?: string[]; /** round 9: a move down your shield stopped (the league you kept), and whether you hold a shield now */ shielded?: string | null; shield?: boolean }
export interface DailyOverview { /** 0.9.9.9.6.6: the friend you race today (null: none of your friends played yet) */ ghost?: { name: string; correct: number; ms: number; marks: string } | null; league?: string; nextLeague?: string; promoteAt?: number; /** 0.9.9.9.9.7 round 6 */ demoteAt?: number; /** 0.9.9.9.6.4: the leagues you've passed (their rewards are yours) — round 7: reached */ passed?: string[]; /** 0.9.9.9.9.9 round 9: your League shield (the league it was earned in), null: none */ shield?: string | null; day: string; total: number; wordMs: number; mine: { correct: number; ms: number } | null; rank: number | null; inProgress: boolean;
  board: Array<{ id: string; name: string; correct: number; ms: number; ai?: boolean }>;
  /** 0.9.9.8.2: every league's board */
  boards?: Record<string, Array<{ id: string; name: string; correct: number; ms: number; ai?: boolean }>>; words: Array<{ id?: string; kanji: string; reading: string; meaning: string; level: Level; ok: boolean | null }> | null }
export interface DailyPast { day: string; total: number; played: string | null; league: string;
  leagues: Record<string, { board: Array<{ id: string; name: string; correct: number; ms: number; ai?: boolean }>; words: Array<{ id?: string; kanji: string; reading: string; meaning: string; level: Level; ok: boolean | null }>; mine: { correct: number; ms: number } | null }> }
export interface DailyAnswer { correct: boolean; kanji: string; reading: string; meaning: string; ms: number; next: DailyWord | null; done: DailyDone | null }
/** 0.9.9.9.9.8 (round 8): an AI player in the admin's list */
export interface AdminAi { id: string; username: string; name: string; skill: string; modes: string[]; hours: Array<[number, number]>; level: number; about: string; off: boolean; online: boolean; activity?: string }
export interface Friend { id: string; username: string; name?: string; /** 0.9.9.9.9.8 (round 7): one of the AI players */ ai?: boolean; /** 0.9.9.9.6.4: words learned today */ today?: number; status: 'accepted' | 'incoming' | 'outgoing'; online: boolean; away?: boolean; activity?: string; lastSeen?: number | null; pic?: string | null; level?: number; device?: Device; /** 0.9.9.9.5: has the app with push — an invite reaches their phone */ push?: boolean; /** 0.9.9.9.5.5: the room they're in (a code when it's open to friends) */ party?: { size: number; max: number; mode: string; code?: string; /** 0.9.9.9.6.3: the room (not its code) and who's in it */ id?: string; members?: string[] } }
export interface DeckCounts { new: number; learning: number; due: number; total: number }
export interface StudySummary { studyLevels: Level[]; notice: number; decks: Record<DeckId, DeckCounts>; dailyNew: number; onoDaily?: number; dailyByLevel?: Partial<Record<Level, number>>; studyXpToday?: number; profile: Profile; /** 0.9.9.9.6.3 */ paused?: { all: boolean; ono: boolean; struggling: boolean } }
export interface StudyCard { vocabId: string; kanji: string; reading: string; meaning: string; level: Level; state: CardState; intervals: Record<Rating, string>; custom?: boolean; ono?: OnoType }
export interface DeckRow { vocabId: string; kanji: string; reading: string; meaning: string; level: Level; custom: boolean; state: CardState; addedAt: number | null; due: number; intervalDays: number; starred?: boolean }
export interface WordHit { id: string; kanji: string; reading: string; meaning: string; level: Level; custom: boolean }
export type { QuizQuestion } from '../shared/quiz';
import type { QuizQuestion } from '../shared/quiz';
/** The player's local calendar date (daily new cards follow their day, not the server's). */
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const TOKEN_KEY = 'kb:token';
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) ?? ''; } catch { return ''; } };
export const setToken = (t: string) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } };

import * as offline from './offline';
export interface StoryUsage { enabled: boolean; used: number; limit: number }
export interface StoryData { title: { ja: string; en: string; ru: string }; lines: Array<{ ja: string; en: string; ru: string; words: number[] }> }

export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }

export interface AdminReport { id: string; kind: 'bug' | 'suggestion' | 'error' | 'report'; userId: string | null; username: string; text: string; meta: string; at: number; done: boolean; count?: number }
// 0.9.9.9.9.9 (round 13): a player report opened by an admin (server/study/ReviewService.ts)
export interface ReviewLine { id: string; from: string; name: string; text: string; at: number; media?: string; photo?: boolean; deleted?: boolean; gone?: boolean }
export interface ReportReview {
  id: string; text: string; at: number; done: boolean; reason: string; message: string | null; by: { id: string | null; name: string };
  target: { id: string; login: string; name: string; level: number; wins: number; losses: number; since: number; banned: boolean; admin: boolean; reports: number };
  evidence: { chat: ReviewLine[]; rooms: Array<{ where: string; lines: Array<{ from: string; name: string; text: string; at: number }> }> };
  chats: Array<{ with: string; name: string; group: boolean; reporter: boolean; at: number; last: string }>;
  matches: Array<MatchSummary & { accuracy: number | null; avgMs: number | null; correct: number }>;
}
export interface AdminStats {
  onlineNow: number; players: number; daily: Array<{ day: string; signups: number; active: number }>;
  day1: { players: number; returned: number }; day7: { players: number; returned: number };
  funnel: Array<{ name: string; players: number }>; modes: Record<string, { started: number; finished: number }>;
  /** 0.9.9.9.5.1: push to the Android app set up on the server; accounts with a phone that can get it */
  push?: { on: boolean; phones: number };
  /** 0.9.9.9.9.9 (round 15): how long the database has been awake since the server started, and what woke it (null: no database) */
  db?: { since: number; awakeMs: number; asked: number; wakes: Array<{ at: number; by: string }>; by: Array<{ by: string; n: number }> } | null;
}
/** Network trouble (no answer at all), as opposed to the server saying no. */
const isNetworkError = (e: unknown) => e instanceof TypeError || (e instanceof DOMException && e.name === 'AbortError');

async function call<T>(method: string, url: string, body?: unknown, again?: { op?: string }): Promise<T> {
  // 0.9.9.4.2: every change that also works offline carries an id; if it times out here and is done again
  // offline (and later replayed), the server recognises the id and doesn't do it twice
  const op = again ? again.op : method !== 'GET' && offline.handles(method, url) ? uuid() : undefined;
  // 0.9.9.4: offline → the calls that work alone are answered by the app itself (offline/), the rest can't
  if (offline.isOffline()) return local<T>(method, url, body, op);
  let res: Response;
  try {
    // a call that hangs (no signal, or the server still waking up) gives up after a while when we can go offline
    const ctl = new AbortController();
    const t = offline.handles(method, url) ? window.setTimeout(() => ctl.abort(), method === 'GET' ? 12_000 : 10_000) : 0;
    res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...(op ? { 'X-KW-Op': op } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    }).finally(() => clearTimeout(t));
  } catch (e) {
    // 0.9.9.4.3: in the background (or just back from it) a phone's connection blips — that isn't "offline":
    // try once more when the app is on screen, and only then switch
    if (isNetworkError(e) && offline.handles(method, url) && await stillDown()) {
      if (await offline.goOffline()) return local<T>(method, url, body, op);
    } else if (isNetworkError(e) && offline.handles(method, url) && !again && (method === 'GET' || op)) return call<T>(method, url, body, { op });
    if (isNetworkError(e)) throw new ApiError(OFFLINE_TEXT, 0);
    throw e;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Error ${res.status}`, res.status);
  offline.changedOnline(method, url, body);
  return data as T;
}
/** Is the server really gone? Waits until the app is visible, gives the network a moment, then asks the server. */
async function stillDown(): Promise<boolean> {
  if (document.visibilityState !== 'visible') await new Promise<void>((r) => { const f = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', f); r(); } }; document.addEventListener('visibilitychange', f); });
  if (!navigator.onLine) return true;
  await new Promise((r) => setTimeout(r, 1500));
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000); // (no AbortSignal.timeout: older WebViews)
  try { return !(await fetch('/api/online', { cache: 'no-store', signal: ctl.signal })).ok; } catch { return true; } finally { clearTimeout(t); }
}
/** crypto.randomUUID needs https; plain-http LAN testing gets a random fallback */
export const uuid = () => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, () => (Math.random() * 16 | 0).toString(16)));
export const OFFLINE_TEXT = 'You\'re offline - this needs an internet connection.';
async function local<T>(method: string, url: string, body?: unknown, op?: string): Promise<T> {
  if (!offline.handles(method, url)) throw new ApiError(OFFLINE_TEXT, 0);
  const out = await offline.call(method, url, body, op);
  if (out.status >= 400) throw new ApiError(out.body?.error ?? `Error ${out.status}`, out.status);
  return out.body as T;
}

export const api = {
  login: (username: string, password: string) => call<{ token: string; user: PublicUser }>('POST', '/api/login', { username, password }),
  // 0.9.9.9.6.9: play as a guest; later make it your account
  guest: () => call<{ token: string; user: PublicUser }>('POST', '/api/guest'),
  claim: (username: string, password: string, email: string) => call<{ token: string; user: PublicUser; pending?: string }>('POST', '/api/guest/claim', { username, password, email }),
  register: (username: string, password: string, email: string) => call<{ token: string; user: PublicUser; pending?: string }>('POST', '/api/register', { username, password, email }),
  /** 0.9.9.9.6.6: your email (with your password); forgot your password → a code by email → a new one */
  setEmail: (email: string, password = '') => call<{ user: PublicUser; pending: string | null }>('PUT', '/api/me/email', { email, password }),
  /** 0.9.9.9.7: an email is yours once you enter the code sent to it */
  confirmEmail: (code: string) => call<{ user: PublicUser }>('POST', '/api/me/email/confirm', { code }),
  resendEmail: () => call<{ pending: string }>('POST', '/api/me/email/resend'),
  forgotPassword: (login: string) => call<{ sent: boolean }>('POST', '/api/password/forgot', { login }),
  resetPassword: (login: string, code: string, password: string) => call<{ token: string; user: PublicUser }>('POST', '/api/password/reset', { login, code, password }),
  me: () => call<{ user: PublicUser; profile: Profile }>('GET', `/api/me?today=${today()}`),
  setAvatar: (image: string) => call<{ profile: Profile }>('PUT', '/api/me/avatar', { image }),
  removeAvatar: () => call<{ profile: Profile }>('DELETE', '/api/me/avatar'),
  setPose: (pose: string) => call<{ profile: Profile }>('PUT', '/api/me/pose', { pose }),
  setCharacter: (character: string) => call<{ profile: Profile }>('PUT', '/api/me/character', { character }),
  setFlame: (flame: FlameId) => call<{ profile: Profile }>('PUT', '/api/me/flame', { flame }),
  setStaff: (staff: StaffId) => call<{ profile: Profile }>('PUT', '/api/me/staff', { staff }),
  setBackground: (background: BackgroundId) => call<{ profile: Profile }>('PUT', '/api/me/background', { background }),
  study: () => call<StudySummary>('GET', `/api/study?today=${today()}`),
  setStudyLevels: (levels: Level[]) => call<StudySummary>('PUT', '/api/study/levels', { levels, today: today() }),
  queue: (deck: DeckId, set?: string) => call<{ cards: StudyCard[] }>('GET', `/api/study/queue?deck=${deck}${set ? `&set=${encodeURIComponent(set)}` : ''}&today=${today()}`),
  // 0.9.9.9.9.6: decks of your own
  /** 0.9.9.9.9.9 (round 11) the decks a word is in already: 'all', 'struggling', 'set:<id>' */
  decksWith: (w: string, id = '') => call<{ decks: string[] }>('GET', `/api/decks/has?w=${encodeURIComponent(w)}${id ? `&id=${encodeURIComponent(id)}` : ''}`),
  userDecks: () => call<{ decks: Array<{ id: string; name: string; count: number; due: number; fresh: number; learning: number }>; max: number }>('GET', '/api/decks'),
  userDeckAddRows: (id: string, rows: Array<{ kanji: string; reading: string; meaning: string }>) => call<{ added: number; ids?: string[]; skipped: Array<{ line: number; word: string; why: string }> }>('POST', `/api/decks/${encodeURIComponent(id)}/words`, { rows }),
  userDeckCreate: (name: string) => call<{ deck: { id: string; name: string } }>('POST', '/api/decks', { name }),
  userDeckRename: (id: string, name: string) => call<{ deck: { id: string; name: string } }>('PUT', `/api/decks/${encodeURIComponent(id)}`, { name }),
  userDeckDelete: (id: string) => call<{ removed: boolean }>('DELETE', `/api/decks/${encodeURIComponent(id)}`),
  userDeckWords: (id: string) => call<{ name: string; words: DeckRow[] }>('GET', `/api/decks/${encodeURIComponent(id)}/words`),
  /** 0.9.9.9.9.6 (round 4): an import's cards, filled in from the game and the dictionary (the preview) */
  userDeckPreview: (cards: Array<{ kanji: string; reading: string; meaning: string }>, lang: string) => call<{ cards: Array<{ kanji: string; reading: string; meaning: string; from: 'game' | 'dict' | 'guess' | 'none' }> }>('POST', '/api/decks/preview', { cards, lang }),
  userDeckAddPreview: (id: string, rows: Array<{ kanji: string; reading: string; meaning: string }>) => call<{ added: number; skipped: Array<{ line: number; word: string; why: string }> }>('POST', `/api/decks/${encodeURIComponent(id)}/words`, { rows, preview: true }),
  userDeckAdd: (id: string, text: string) => call<{ added: number; skipped: Array<{ line: number; word: string; why: string }> }>('POST', `/api/decks/${encodeURIComponent(id)}/words`, { text }),
  userDeckImport: (id: string, data: string) => call<{ added: number; skipped: Array<{ line: number; word: string; why: string }> }>('POST', `/api/decks/${encodeURIComponent(id)}/import`, { data }),
  userDeckRemove: (id: string, words: string[]) => call<{ deck: unknown }>('POST', `/api/decks/${encodeURIComponent(id)}/remove`, { words }),
  review: (vocabId: string, rating: Rating, deck: DeckId = 'all') => call<{ crit: number; xp?: number }>('POST', '/api/study/review', { vocabId, rating, deck, today: today(), tz: new Date().getTimezoneOffset() }),
  undo: (vocabId: string, deck: DeckId = 'all') => call<{ crit: number }>('POST', '/api/study/undo', { vocabId, deck }),
  deckWords: (deck: DeckId) => call<{ words: DeckRow[] }>('GET', `/api/study/deck?deck=${deck}`),
  deckRemove: (deck: DeckId, ids: string[]) => call<{ removed: number }>('POST', '/api/study/deck/remove', { deck, ids }),
  deckAdd: (deck: DeckId, ids: string[]) => call<{ added: string[] }>('POST', '/api/study/deck/add', { deck, ids }),
  dict: (q: string, tags = false) => call<{ words: DictEntry[]; tags?: Record<string, string> }>('GET', `/api/dict?q=${encodeURIComponent(q)}${tags ? '&tags=1' : ''}`),
  /** 0.9.9.9.9.9 (round 9): the words the app's dictionary doesn't have (the rest of JMdict, on the server) */
  dictMore: (q: string) => call<{ words: DictRaw[]; tags?: Record<string, string> }>('GET', `/api/dict/more?q=${encodeURIComponent(q)}`),
  dictWord: (i: number) => call<{ word: DictEntry; withKanji: Record<string, DictEntry[]> }>('GET', `/api/dict/${i}`),
  searchWords: (q: string) => call<{ words: WordHit[] }>('GET', `/api/study/search?q=${encodeURIComponent(q)}`),
  // the app names a new custom word itself (0.9.9.4), so one added offline keeps its id on the server
  addCustom: (w: { vocabId?: string; kanji?: string; reading?: string; meaning?: string }) => call<{ added: boolean; word: WordHit }>('POST', '/api/study/custom', { ...w, id: `u:${uuid().slice(0, 13)}` }),
  /** 0.9.9.9.5: the Android app's push token (friends' invites while the app is closed) */
  pushRegister: (token: string, lang?: string) => call<{ ok: boolean }>('PUT', '/api/push', { token, lang }),
  // (0.9.9.9.9.8 round 5: sent with keepalive — at log out the page reloads at once, and the call still reaches the server)
  pushUnregister: (token: string) => fetch('/api/push', { method: 'DELETE', keepalive: true, headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) }, body: JSON.stringify({ token }) })
    .then((r) => { if (!r.ok) throw new ApiError('Could not turn notifications off', r.status); return { ok: true }; }),
  /** 0.9.9.9.5.2: a test push to this account's phones, and what happened */
  quiz: (n = 10, deck?: string, levels?: string[]) => call<{ questions: QuizQuestion[] }>('GET', `/api/study/quiz?n=${n}${deck ? `&deck=${deck}` : ''}${levels?.length ? `&levels=${levels.join(',')}` : ''}`),
  /** 0.9.9.4.4.1: one story with these words (null when the AI is off or failed) */
  story: (words: Array<{ id?: string; kanji: string; reading: string; meaning: string }>, level?: string) => call<{ story: { title: { ja: string; en: string; ru: string }; lines: Array<{ ja: string; en: string; ru: string; words: number[] }> } | null; why?: string; usage?: StoryUsage }>('POST', '/api/study/story', { words, level, today: today() }),
  /** 0.9.9.5.1: start a story in the background (returns a job id), then ask for it until it's there */
  storyStart: (words: Array<{ id?: string; kanji: string; reading: string; meaning: string }>, level?: string) => call<{ job?: string; story?: StoryData | null; why?: string; usage?: StoryUsage }>('POST', '/api/study/story', { words, level, today: today(), async: true }),
  storyJob: (id: string) => call<{ pending?: boolean; story?: StoryData | null; why?: string; usage?: StoryUsage }>('GET', `/api/study/story/job?id=${encodeURIComponent(id)}&today=${today()}`),
  /** 0.9.9.5: ★ a word (the reading passage uses starred words first) */
  setStar: (vocabId: string, on: boolean) => call<{ starred: string[] }>('PUT', '/api/study/star', { vocabId, on }),
  /** 0.9.9.4.4.5: AI stories today — how many you've had and the daily cap */
  storyUsage: () => call<StoryUsage>('GET', `/api/study/story?today=${today()}`),
  /** a daily task done here (the quiz, a passage): counts towards today's streak */
  task: (task: 'quiz' | 'passage', score: number, total: number) => call<Profile>('POST', '/api/study/task', { task, today: today(), score, total }),
  setDailyNew: (n: number) => call<StudySummary>('PUT', '/api/study/daily-new', { n, today: today() }),
  /** 0.9.9.4.4: new words a day per level */
  setOnoDaily: (n: number) => call<StudySummary>('PUT', '/api/study/ono-daily', { n, today: today() }),
  /** 0.9.9.9.6.3: pause / resume a deck's new words */
  setPaused: (deck: 'all' | 'ono' | 'struggling', on: boolean) => call<StudySummary>('PUT', '/api/study/pause', { deck, on, today: today() }),
  setDailyLevels: (levels: Partial<Record<Level, number>>) => call<StudySummary>('PUT', '/api/study/daily-levels', { levels, today: today() }),
  /** 0.9.9.9.6.5: every other device is signed out; this one gets a new token */
  deleteMe: (password: string) => call<{ ok: true }>('DELETE', '/api/me', { password }), // 0.9.9.9.9.5
  signOutOthers: () => call<{ token: string }>('POST', '/api/me/signout-others'), // 0.9.9.9.8
  changePassword: (current: string, password: string) => call<{ token: string }>('PUT', '/api/me/password', { current, password }),
  setBorder: (border: string) => call<{ profile: Profile }>('PUT', '/api/me/border', { border }),
  setBadges: (badges: string[]) => call<{ badges: string[] }>('PUT', '/api/me/badges', { badges }),
  matches: () => call<{ matches: MatchSummary[] }>('GET', '/api/matches'),
  ladder: (mode: RankedMode = 'rapid') => call<LadderView>('GET', `/api/ladder?mode=${mode}`), // 0.9.9.9.9 (round 6: one mode's)
  replay: (id: string) => call<{ replay: ReplayView }>('GET', `/api/replays/${encodeURIComponent(id)}`),
  // 0.9.9.9.9.5: replays saved to your account (kept for good; a few at most) — the rest are kept a week
  savedReplays: () => call<{ saved: SavedReplay[]; max: number }>('GET', '/api/me/replays'),
  saveReplay: (id: string, label: string) => call<{ saved: SavedReplay[]; max: number }>('PUT', `/api/me/replays/${encodeURIComponent(id)}`, { label }),
  unsaveReplay: (id: string) => call<{ saved: SavedReplay[]; max: number }>('DELETE', `/api/me/replays/${encodeURIComponent(id)}`),
  // 0.9.9.9.9.6 (round 4): your Kanji chess games; a game against a wizard is sent here when it ends
  // 0.9.9.9.9.6 (round 4): the grammar lessons passed
  grammarPassed: () => call<{ passed: string[]; placed?: GrammarLevel | null }>('GET', '/api/grammar'),
  // 0.9.9.9.9.9 (round 6): the grammar level check's result
  placeGrammar: (level: GrammarLevel) => call<{ placed: GrammarLevel }>('POST', '/api/grammar/placement', { level }),
  // 0.9.9.9.9.7 (round 6): Song lyrics — your best scores, the editor's timings; a finished song's score; an admin's timing
  songs: () => call<{ best: Record<string, { easy?: number; hard?: number; pick?: number }>; timing: Record<string, { times: Array<number | null>; ends: Array<number | null>; unsure: boolean[]; at: number }>; history?: Record<string, SongPlay[]>; hidden?: string[] }>('GET', '/api/songs'),
  /** 0.9.9.9.9.8 (round 4): your friends' best score on each song */
  songFriends: () => call<{ friends: Array<{ id: string; name: string; best: Record<string, { easy?: number; hard?: number; pick?: number }> }> }>('GET', '/api/songs/friends'),
  songScore: (id: string, mode: string, score: number, stats?: { right: number; total: number; typos: number; letters: boolean }) => call<{ best: Record<string, { easy?: number; hard?: number; pick?: number }>; history?: Record<string, SongPlay[]>; achievements?: string[] }>('POST', '/api/songs/score', { id, mode, score, stats }),
  /** 0.9.9.9.9.8 (round 8): an admin turns a song off for everyone, or on again */
  songHidden: (id: string, off: boolean) => call<{ hidden: string[] }>('PUT', `/api/admin/songs/${id}/hidden`, { off }),
  /** 0.9.9.9.9.8 (round 8): the admin's AI players tab */
  adminAi: () => call<{ ai: AdminAi[] }>('GET', '/api/admin/ai'),
  adminAiOff: (id: string, off: boolean) => call<{ ai: AdminAi[] }>('PUT', `/api/admin/ai/${id}`, { off }),
  songTiming: (id: string, body: { times: Array<number | null>; ends: Array<number | null>; unsure: boolean[] } | { clear: true }) => call<{ timing: unknown }>('PUT', `/api/admin/songs/${id}/timing`, body),
  passGrammar: (id: string, right: number) => call<{ passed: string[]; ok: boolean; achievements?: string[] }>('POST', '/api/grammar/pass', { id, right, today: today() }),
  /** 0.9.9.9.9.6 (round 5): an admin writes to every player as the team */
  broadcast: (text: string) => call<{ sent: number }>('POST', '/api/messages/broadcast', { text }),
  chessGames: () => call<{ games: ChessGame[] }>('GET', '/api/chess/games'),
  clashGames: () => call<{ games: ClashGame[] }>('GET', '/api/clash/games'), // (round 7)
  saveChessGame: (g: { bot: string; color: 'w' | 'b'; moves: string[]; times: number[]; base: number; inc: number; reason: string; result: string }) => call<{ ok: true; achievements?: string[] }>('POST', '/api/chess/games', g),
  match: (id: string) => call<{ match: MatchDetail }>('GET', `/api/matches/${encodeURIComponent(id)}`),
  player: (id: string) => call<{ profile: PublicProfile }>('GET', `/api/users/${encodeURIComponent(id)}`),
  /** 0.9.9.9.6.3: an @mention's login → their profile */
  playerByLogin: (login: string) => call<{ profile: PublicProfile }>('GET', `/api/users/by-login/${encodeURIComponent(login)}`),
  users: () => call<{ users: AdminUserRow[]; storage: string; persistent: boolean }>('GET', '/api/admin/users'),
  inbox: () => call<{ reports: AdminReport[] }>('GET', '/api/admin/inbox'),
  inboxDone: (id: string, done: boolean) => call<{ ok: boolean }>('POST', `/api/admin/inbox/${encodeURIComponent(id)}`, { done }),
  reportReview: (id: string) => call<{ review: ReportReview }>('GET', `/api/admin/reports/${encodeURIComponent(id)}`),
  reviewChat: (id: string, other: string, before?: number) => call<{ lines: ReviewLine[]; more: boolean }>('GET', `/api/admin/reports/${encodeURIComponent(id)}/chat?with=${encodeURIComponent(other)}${before ? `&before=${before}` : ''}`),
  inboxDelete: (id: string) => call<{ ok: boolean }>('DELETE', `/api/admin/inbox/${encodeURIComponent(id)}`),
  adminStats: () => call<AdminStats>('GET', '/api/admin/stats'),
  /** 0.9.9.9.6.3: an admin's own account, for testing — a streak of any length, or the win/loss record wiped */
  adminSelfTest: (b: { streak?: number; resetRecord?: boolean }) => call<{ user: PublicUser; profile: Profile }>('POST', '/api/admin/self-test', b),
  // 0.9.9.9.6: the messenger (?as=support: an admin, the team's conversations)
  conversations: (support = false) => call<{ conversations: Conversation[]; unread: number; mutedAll?: boolean }>('GET', `/api/messages${support ? '?as=support' : ''}`),
  muteMessages: (who: string, on: boolean) => call<{ muted: boolean }>('PUT', '/api/messages/mute', { who, on }),
  messagesUnread: () => call<{ unread: number; support?: number }>('GET', '/api/messages/unread'),
  thread: (other: string, support = false, before?: number) => call<{ messages: DmView[]; with: Conversation | null; people?: Record<string, { name: string; pic: string | null; login: string }> }>('GET', `/api/messages/${encodeURIComponent(other)}?${support ? 'as=support&' : ''}${before ? `before=${before}` : ''}`),
  sendMessage: (other: string, text: string, support = false, media?: string) => call<{ message: DmView }>('POST', `/api/messages/${encodeURIComponent(other)}${support ? '?as=support' : ''}`, { text, ...(media ? { media } : {}) }),
  // 0.9.9.9.9.6: GIFs (GIPHY, through our server)
  gifs: (q: string, offset = 0, lang = 'en') => call<{ gifs: GifItem[] }>('GET', `/api/gifs?q=${encodeURIComponent(q)}&offset=${offset}&lang=${lang}`),
  sendGif: (other: string, gif: string, support = false) => call<{ message: DmView }>('POST', `/api/messages/${encodeURIComponent(other)}${support ? '?as=support' : ''}`, { text: '', gif }),
  // 0.9.9.9.6.4: the messenger, like Telegram
  setNotify: (who: string, mode: NotifyMode) => call<{ notify: NotifyMode }>('PUT', '/api/messages/notify', { who, mode }),
  uploadPhoto: (image: string) => call<{ id: string; url: string }>('POST', '/api/messages/media', { image }),
  editMessage: (id: string, text: string) => call<{ message: DmView }>('PATCH', `/api/messages/m/${id}`, { text }),
  deleteMessage: (id: string) => call<{ message: DmView }>('DELETE', `/api/messages/m/${id}`),
  react: (id: string, emoji: string | null) => call<{ message: DmView }>('PUT', `/api/messages/m/${id}/react`, { emoji }),
  forward: (id: string, to: string[]) => call<{ messages: DmView[] }>('POST', `/api/messages/m/${id}/forward`, { to }),
  createGroup: (name: string, members: string[], pic?: string) => call<{ id: string }>('POST', '/api/groups', { name, members, ...(pic ? { pic } : {}) }),
  group: (id: string) => call<{ group: GroupInfo }>('GET', `/api/groups/${encodeURIComponent(id)}`),
  updateGroup: (id: string, patch: { name?: string; pic?: string | null; perms?: Partial<GroupPerms> }) => call<{ group: GroupInfo }>('PATCH', `/api/groups/${encodeURIComponent(id)}`, patch),
  addToGroup: (id: string, ids: string[]) => call<{ group: GroupInfo }>('POST', `/api/groups/${encodeURIComponent(id)}/members`, { ids }),
  removeFromGroup: (id: string, who: string) => call<{ group: GroupInfo }>('DELETE', `/api/groups/${encodeURIComponent(id)}/members/${who}`),
  setGroupRole: (id: string, who: string, role: GroupRole) => call<{ group: GroupInfo }>('PUT', `/api/groups/${encodeURIComponent(id)}/members/${who}`, { role }),
  leaveGroup: (id: string) => call<{ left: boolean }>('POST', `/api/groups/${encodeURIComponent(id)}/leave`),
  deleteGroup: (id: string) => call<{ deleted: boolean }>('DELETE', `/api/groups/${encodeURIComponent(id)}`),
  feedback: (kind: 'bug' | 'suggestion', text: string, meta: string) => call<{ ok: boolean }>('POST', '/api/feedback', { kind, text, meta }),
  event: (name: string) => call<{ ok: boolean }>('POST', '/api/event', { name }).catch(() => ({ ok: false })),
  online: () => call<{ online: number }>('GET', '/api/online'),
  tutorialDone: () => call<{ ok: boolean }>('PUT', '/api/me/tutorial'),
  /** 0.9.9.6: for reminders — today's tasks, the Daily challenge, reviews due */
  notifyStatus: () => call<{ day: string; tasksLeft: number; tasksTotal: number; challengeDone: boolean; allDue: number; streak: number }>('GET', `/api/notify/status?today=${today()}`),
  /** 0.9.9.6: the name others see (empty: your login) */
  setNickname: (nickname: string) => call<{ user: PublicUser }>('PUT', '/api/me/nickname', { nickname }),
  /** 0.9.9.9.5.5: the Quizzes screen's records, with the account */
  recordQuiz: (kind: string, score: number, total: number, ms: number) => call<{ quizStats: QuizStats }>('POST', '/api/me/quiz', { kind, score, total, ms }),
  mergeQuizStats: (stats: QuizStats) => call<{ quizStats: QuizStats }>('PUT', '/api/me/quizstats', { stats }),
  setKana: (mastered: boolean) => call<{ profile: Profile }>('PUT', '/api/me/kana', { mastered }),
  /** 0.9.9.9.5: the Kana section's stars (only the kana that changed) */
  saveKana: (changes: KanaProgress) => call<{ kana: KanaProgress; xp: number }>('PUT', '/api/kana', { kana: changes, today: today() }),
  // 0.9.9.9.9.9 (round 14): the chests, the shop, the day's rewards
  pull: (banner: WeaponKind, n: 1 | 10) => call<{ prizes: Prize[]; profile: Profile }>('POST', '/api/gacha/pull', { banner, n }),
  pullLog: () => call<{ log: Array<{ at: number; banner: WeaponKind; prize: Prize }> }>('GET', '/api/gacha/log'),
  buy: (key: string) => call<{ bought: string; profile: Profile }>('POST', '/api/shop/buy', { key }),
  claimDaily: (at?: number) => call<{ got: Reward; profile: Profile }>('POST', '/api/dailies/claim', { at, today: today() }),
  /** (round 15) Collect: the first `n` things that arrived come into the purse */
  collect: (n: number) => call<{ ok: boolean; got: Reward; profile: Profile }>('POST', '/api/purse/seen', { n, today: today() }),
  grant: (id: string | null, keys: number, coins: number) => call<{ keys?: number; coins?: number; ok?: boolean }>('POST', id ? `/api/admin/users/${encodeURIComponent(id)}/purse` : '/api/admin/purse', { keys, coins }),
  progress: () => call<ProgressPage>('GET', `/api/progress?today=${today()}`),
  // 0.9.9.9.9.6: the dictionary's draw-a-kanji search
  paintKanji: (ch: string) => call<{ url: string }>('POST', `/api/kanji-pic/${encodeURIComponent(ch)}`), // 0.9.9.9.9.6: an AI memory picture
  recognize: (strokes: number[][][]) => call<{ chars: string[] }>('POST', '/api/recognize', { strokes }),
  strokes: (chars: string) => call<{ strokes: Record<string, number[][][] | null> }>('GET', `/api/strokes?k=${encodeURIComponent(chars)}`),
  daily: () => call<DailyOverview>('GET', `/api/daily?today=${today()}`), // (0.9.9.9.5: your own date)
  dailyStart: () => call<{ word: DailyWord }>('POST', '/api/daily/start', { today: today() }),
  /** 0.9.9.9.6: an earlier day (yesterday by default), every league */
  dailyPast: (day?: string) => call<DailyPast>('GET', `/api/daily/past?today=${today()}${day ? `&day=${day}` : ''}`),
  dailyAnswer: (text: string) => call<DailyAnswer>('POST', '/api/daily/answer', { text }),
  dailyFinish: () => call<{ done: DailyDone | null }>('POST', '/api/daily/finish'),
  friends: () => call<{ friends: Friend[] }>('GET', '/api/friends'),
  addFriend: (username: string) => call<{ result: 'requested' | 'accepted' | 'exists'; friends: Friend[] }>('POST', '/api/friends', { username }),
  acceptFriend: (id: string) => call<{ friends: Friend[] }>('POST', `/api/friends/${encodeURIComponent(id)}/accept`),
  removeFriend: (id: string) => call<{ friends: Friend[] }>('DELETE', `/api/friends/${encodeURIComponent(id)}`),
  /** 0.9.9.9.7.4: block / unblock a player; report one to the team */
  block: (id: string, on: boolean) => call<{ blocked: string[] }>('PUT', '/api/block', { id, on }),
  report: (id: string, reason: string, text: string, messageId?: string) => call<{ ok: true }>('POST', '/api/report', { id, reason, text, messageId }),
  setRole: (id: string, role: 'admin' | 'user') => call<{ user: AdminUserRow }>('POST', `/api/admin/users/${encodeURIComponent(id)}/role`, { role }),
  deleteUser: (id: string) => call<{ ok: boolean }>('DELETE', `/api/admin/users/${encodeURIComponent(id)}`),
  setBanned: (id: string, banned: boolean) => call<{ user: AdminUserRow }>('POST', `/api/admin/users/${encodeURIComponent(id)}/ban`, { banned }),
};
