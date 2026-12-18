import type { KanaProgress } from '../../shared/kanachart';
import type { RankedMode } from '../../shared/ranked';
import type { QuizStats } from '../../shared/quizstats';
import postgres from 'postgres';
import type { Level, MatchDetail, MatchSummary, Role } from '../../shared/protocol';
import type { BackgroundId, FlameId, StaffId } from '../../shared/progress';
import { walletOf, type Wallet } from '../../shared/gacha';
import { deckOf, type CardState, type CustomWord, type DeckId, type SrsCard } from '../../shared/srs';
import { createHash, randomUUID } from 'node:crypto';
import { checkObjects, type Objects } from '../objects';
import { dbDiary } from './diary';
import { forgetInReport, MATCH_HISTORY_LIMIT, REPORTS_KEPT, UsernameTakenError, EmailTakenError, type AchStats, type ActivityDelta, type GameEventRow, type Report, type DirectMessage, type ConversationRow, type MessagePatch, type ChatGroup, type GroupMember, type GroupRole, type MediaFile, DEFAULT_PERMS, type AvatarImage, type DailyResult, type DayActivity, type DailyPlan, type FriendLink, type NewUser, type SavedReplay, type Store, type UserPatch, type UserRecord } from './Store';

/**
 * Postgres store (Neon, or any Postgres). Set DATABASE_URL. Tables are created on first start.
 * Uses postgres.js (zero dependencies); all queries are parameterised by the tagged template.
 */
interface UserRow {
  id: string; username: string; password_hash: string; role: Role; banned: boolean; created_at: Date;
  xp: number; background: BackgroundId; study_levels: Level[]; last_new_date: string | null; new_notice: number;
  crit_count: number; crit_expires: string | number; wins: number; losses: number; avatar_v: number; flame: FlameId | null; staff: StaffId | null; tutorial_done: boolean | null; unlocks: string[] | null;
  login_day: string | null; streak: number | null; best_streak: number | null; streak_day: string | null; border: string | null;
  daily_new: number | null; new_today: number | null; badges: string[] | null; daily_plan: DailyPlan | null; starred: string[] | null; nickname: string | null; last_seen?: string | number | null; email?: string | null; email_key?: string | null; kana?: KanaProgress | null; push_tokens?: string[] | null; quiz_stats?: QuizStats | null;
  rating?: number | null; rated?: number | null; ratings?: UserRecord['ratings'] | null;
  wallet?: Wallet | null;
}
interface CardRow {
  vocab_id: string; state: CardState; step: number; ease: number; interval_days: number; due: string | number;
  reps: number; lapses: number; struggling: boolean; crit_day: string | null; deck: DeckId | null; added_at: string | number | null;
}

const toUser = (r: UserRow): UserRecord => ({
  id: r.id, username: r.username, passwordHash: r.password_hash, role: r.role, banned: r.banned,
  createdAt: new Date(r.created_at).toISOString(), xp: r.xp, background: r.background,
  studyLevels: r.study_levels ?? [], lastNewDate: r.last_new_date, newNotice: r.new_notice,
  critCount: r.crit_count ?? 0, critExpires: Number(r.crit_expires ?? 0),
  wins: r.wins ?? 0, losses: r.losses ?? 0, avatarV: r.avatar_v ?? 0, flame: r.flame ?? 'blue', staff: r.staff ?? 'verdant', tutorialDone: r.tutorial_done ?? true, unlocks: r.unlocks ?? [],
  loginDay: r.login_day ?? null, streak: r.streak ?? 0, bestStreak: r.best_streak ?? 0, streakDay: r.streak_day ?? null, border: r.border ?? 'none',
  dailyNew: r.daily_new ?? 25, newToday: r.new_today ?? 0, badges: r.badges ?? [], dailyPlan: r.daily_plan ?? null, starred: r.starred ?? [], nickname: r.nickname ?? null, lastSeen: r.last_seen != null ? Number(r.last_seen) : null, email: r.email ?? null, emailKey: r.email_key ?? null, kana: r.kana ?? {}, pushTokens: r.push_tokens ?? [], quizStats: r.quiz_stats ?? {},
  rating: r.rating ?? 1000, rated: r.rated ?? 0, // 0.9.9.9.9
  ratings: r.ratings ?? {}, // 0.9.9.9.9.6 (round 6)
  wallet: r.wallet ?? null, // 0.9.9.9.9.9 (round 14): changed only by changeWallet
});
const toCard = (r: CardRow): SrsCard => ({
  vocabId: r.vocab_id, state: r.state, step: r.step, ease: r.ease, intervalDays: r.interval_days,
  due: Number(r.due), reps: r.reps, lapses: r.lapses, struggling: r.deck === 'struggling', critDay: r.crit_day ?? null,
  deck: r.deck ?? 'all', addedAt: r.added_at == null ? null : Number(r.added_at),
});

const COLUMNS: Record<keyof UserPatch, string> = {
  banned: 'banned', passwordHash: 'password_hash', background: 'background',
  studyLevels: 'study_levels', lastNewDate: 'last_new_date', newNotice: 'new_notice',
  critCount: 'crit_count', critExpires: 'crit_expires', flame: 'flame', staff: 'staff', tutorialDone: 'tutorial_done', unlocks: 'unlocks',
  loginDay: 'login_day', streak: 'streak', streakDay: 'streak_day', border: 'border', bestStreak: 'best_streak', role: 'role',
  dailyNew: 'daily_new', newToday: 'new_today', badges: 'badges', dailyPlan: 'daily_plan', starred: 'starred', nickname: 'nickname', lastSeen: 'last_seen', email: 'email', emailKey: 'email_key', kana: 'kana', pushTokens: 'push_tokens', quizStats: 'quiz_stats',
  wins: 'wins', losses: 'losses', // (0.9.9.9.6.3: the admin's own test tools can reset them)
  username: 'username', // (0.9.9.9.6.9: a guest saving their account picks a login)
  rating: 'rating', rated: 'rated', // 0.9.9.9.9: the ranked ladder
  ratings: 'ratings', // 0.9.9.9.9.6 (round 6): each ranked mode's own rating
};

/**
 * Neon's copy-paste string ends in `&channel_binding=require`, a libpq-only option. postgres.js would
 * send it to the server as a setting and the server refuses to connect, so drop such options.
 */
const LIBPQ_ONLY = ['channel_binding', 'gssencmode', 'target_session_attrs'];
export function cleanUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    for (const k of LIBPQ_ONLY) u.searchParams.delete(k);
    return u.toString();
  } catch { return raw.trim(); }
}

export class PgStore implements Store {
  readonly name = 'postgres';
  private readonly sql: postgres.Sql;

  /** `objects`: where pictures are kept (round 13: Cloudflare R2); null - in the database */
  constructor(rawUrl: string, private readonly objects: Objects | null = null) {
    const url = cleanUrl(rawUrl);
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const sql = postgres(url, { ssl: local ? false : 'require', max: 5, idle_timeout: 20, onnotice: () => {} });
    // 0.9.9.9.9.9 (round 15): every question is noted (not its text), so the admin sees what keeps the database awake (diary.ts)
    this.sql = new Proxy(sql, {
      apply: (f, self, args) => { dbDiary.ask(); return Reflect.apply(f, self, args); },
      get: (f, k) => { if (k === 'begin') dbDiary.ask(); return Reflect.get(f, k) as unknown; },
    });
  }

  /**
   * 0.9.9.9.7.3: the tables are brought up to date only when this code's schema changed since the last start: its
   * fingerprint (a hash of `migrate`'s own source — any change to it counts) is kept in kw_values. Every start ran
   * all ~80 statements, a round trip each to the database: a second or two more on every cold start.
   */
  async init() {
    await this.sql`create table if not exists kw_values (key text primary key, value text not null)`;
    const schema = createHash('sha256').update(PgStore.prototype.migrate.toString()).digest('hex').slice(0, 16); // (the class's own code)
    if ((await this.getValue('schema')) === schema) return;
    await this.migrate();
    await this.setValue('schema', schema);
  }

  private async migrate() {
    await this.sql`
      create table if not exists kw_users (
        id uuid primary key default gen_random_uuid(),
        username text not null unique,
        password_hash text not null,
        role text not null default 'user' check (role in ('user', 'admin')),
        banned boolean not null default false,
        created_at timestamptz not null default now(),
        xp integer not null default 0,
        background text not null default 'forest',
        study_levels text[] not null default '{}',
        last_new_date text,
        new_notice integer not null default 0
      )`;
    await this.sql`
      create table if not exists kw_cards (
        user_id uuid not null references kw_users(id) on delete cascade,
        vocab_id text not null,
        state text not null,
        step integer not null,
        ease integer not null,
        interval_days integer not null,
        due bigint not null,
        reps integer not null,
        lapses integer not null,
        struggling boolean not null default false,
        primary key (user_id, vocab_id)
      )`;
    await this.sql`create index if not exists kw_cards_due on kw_cards (user_id, due)`;
    // v0.5 made levels steeper. Rows saved before that (xp_scheme 1) get their XP converted once, so
    // everyone keeps the level they had. Nothing is ever dropped or reset by an update.
    await this.sql`alter table kw_users add column if not exists xp_scheme integer not null default 1`;
    // v0.6.3 daily crit (added columns only; existing data untouched)
    await this.sql`alter table kw_users add column if not exists crit_count integer not null default 0`;
    await this.sql`alter table kw_users add column if not exists crit_expires bigint not null default 0`;
    await this.sql`alter table kw_cards add column if not exists crit_day text`;
    // v0.7.5 wins/losses and profile pictures (pictures in their own table so user lookups stay small)
    await this.sql`alter table kw_users add column if not exists wins integer not null default 0`;
    await this.sql`alter table kw_users add column if not exists losses integer not null default 0`;
    await this.sql`alter table kw_users add column if not exists avatar_v integer not null default 0`;
    await this.sql`
      create table if not exists kw_avatars (
        user_id uuid primary key references kw_users(id) on delete cascade,
        mime text not null,
        data bytea not null
      )`;
    // v0.9.2 colour of the combo flames
    await this.sql`alter table kw_users add column if not exists flame text not null default 'blue'`;
    await this.sql`alter table kw_users add column if not exists last_seen bigint`; // 0.9.9.9
    // 0.9.9.9.6.6: the email, and its mailbox key — one account per mailbox
    await this.sql`alter table kw_users add column if not exists email text`;
    await this.sql`alter table kw_users add column if not exists email_key text`;
    await this.sql`create unique index if not exists kw_users_email_key on kw_users (email_key) where email_key is not null`;
    // v0.9.3 login streaks
    await this.sql`alter table kw_users add column if not exists login_day text`;
    await this.sql`alter table kw_users add column if not exists streak integer not null default 0`;
    await this.sql`alter table kw_users add column if not exists best_streak integer not null default 0`;
    // v0.9.5 magic staff skin
    await this.sql`alter table kw_users add column if not exists staff text not null default 'verdant'`;
    // v0.9.6 first-run tutorial (existing accounts count as done), seasonal unlocks, activity, daily challenge, friends
    await this.sql`alter table kw_users add column if not exists tutorial_done boolean not null default true`;
    await this.sql`alter table kw_users add column if not exists unlocks text[] not null default '{}'`;
    await this.sql`
      create table if not exists kw_activity (
        user_id uuid not null references kw_users(id) on delete cascade,
        day text not null,
        login boolean not null default false,
        reviews integer not null default 0,
        games integer not null default 0,
        wins integer not null default 0,
        xp integer not null default 0,
        primary key (user_id, day)
      )`;
    // v0.9.9.3 the daily streak counts days with all four daily tasks done; avatar borders
    await this.sql`alter table kw_activity add column if not exists quizzes integer not null default 0`;
    await this.sql`alter table kw_activity add column if not exists challenges integer not null default 0`;
    await this.sql`alter table kw_activity add column if not exists passages integer not null default 0`;
    await this.sql`alter table kw_activity add column if not exists study_xp integer not null default 0`;
    await this.sql`alter table kw_activity add column if not exists recalled integer not null default 0`; // 0.9.9.9.6.6
    await this.sql`alter table kw_activity add column if not exists forgot integer not null default 0`;
    await this.sql`alter table kw_users add column if not exists streak_day text`;
    await this.sql`alter table kw_users add column if not exists border text not null default 'none'`;
    // 0.9.9.9.9: the ranked ladder, and match replays (kept two weeks)
    await this.sql`alter table kw_users add column if not exists rating integer not null default 1000`;
    await this.sql`alter table kw_users add column if not exists rated integer not null default 0`;
    await this.sql`alter table kw_users add column if not exists ratings jsonb not null default '{}'::jsonb`; // (0.9.9.9.9.6 round 6)
    await this.sql`alter table kw_users add column if not exists wallet jsonb`; // 0.9.9.9.9.9 (round 14): keys, coins, what they brought
    await this.sql`create index if not exists kw_users_ladder on kw_users (rating desc) where rated > 0`;
    await this.sql`create table if not exists kw_replays (id text primary key, at bigint not null, data bytea not null)`;
    await this.sql`create index if not exists kw_replays_at on kw_replays (at)`;
    // 0.9.9.9.9.5: replays saved to an account are kept for good (the sweep and the trim skip them)
    await this.sql`create table if not exists kw_saved_replays (
        user_id uuid not null references kw_users(id) on delete cascade,
        replay_id text not null,
        saved_at bigint not null,
        at bigint not null,
        mode text not null,
        label text not null default '',
        primary key (user_id, replay_id)
      )`;
    await this.sql`create index if not exists kw_saved_replays_id on kw_saved_replays (replay_id)`;
    // 0.9.9.9.9.6: the AI memory pictures — one per kanji, for everyone
    await this.sql`create table if not exists kw_mnemonic_pics (kanji text primary key, mime text not null, data bytea not null, at bigint not null)`;
    await this.sql`update kw_users set streak_day = login_day where streak_day is null and login_day is not null`; // a running streak carries on
    await this.sql`
      create table if not exists kw_daily (
        day text not null,
        user_id uuid not null references kw_users(id) on delete cascade,
        correct integer not null,
        ms integer not null,
        primary key (day, user_id)
      )`;
    await this.sql`create index if not exists kw_daily_rank on kw_daily (day, correct desc, ms asc)`;
    await this.sql`alter table kw_daily add column if not exists marks text not null default ''`;
    // 0.9.8.5: player reports (bugs, suggestions), game errors, and measurement events
    await this.sql`
      create table if not exists kw_reports (
        id uuid primary key,
        kind text not null,
        user_id uuid references kw_users(id) on delete set null,
        username text not null default '',
        text text not null,
        meta text not null default '',
        at bigint not null,
        done boolean not null default false
      )`;
    await this.sql`create index if not exists kw_reports_at on kw_reports (at desc)`;
    await this.sql`alter table kw_reports add column if not exists count integer not null default 1`; // 0.9.9.9.5: repeats on one row
    // 0.9.9.9.6: the messenger (from / to: a player's id, or 'support' for the team)
    await this.sql`
      create table if not exists kw_messages (
        id uuid primary key,
        from_id text not null,
        to_id text not null,
        text text not null,
        at bigint not null,
        read_at bigint,
        kind text,
        by_id text
      )`;
    await this.sql`create index if not exists kw_messages_to on kw_messages (to_id, at desc)`;
    await this.sql`create index if not exists kw_messages_from on kw_messages (from_id, at desc)`;
    // 0.9.9.9.6.4: edits, reactions, photos, forwards; group chats (their messages go "to" g:<group id>)
    await this.sql`alter table kw_messages add column if not exists edited_at bigint`;
    await this.sql`alter table kw_messages add column if not exists reactions text`;
    await this.sql`alter table kw_messages add column if not exists media text`;
    await this.sql`alter table kw_messages add column if not exists fwd text`;
    await this.sql`alter table kw_messages add column if not exists deleted boolean not null default false`;
    await this.sql`
      create table if not exists kw_groups (
        id uuid primary key,
        name text not null,
        pic text,
        owner_id uuid not null,
        created_at bigint not null,
        perms text not null default '{}'
      )`;
    await this.sql`
      create table if not exists kw_group_members (
        group_id uuid not null references kw_groups(id) on delete cascade,
        user_id uuid not null references kw_users(id) on delete cascade,
        role text not null default 'member',
        joined_at bigint not null,
        last_read bigint not null default 0,
        primary key (group_id, user_id)
      )`;
    await this.sql`create index if not exists kw_group_members_user on kw_group_members (user_id)`;
    await this.sql`
      create table if not exists kw_media (
        id text primary key,
        owner_id uuid references kw_users(id) on delete cascade,
        mime text not null,
        data bytea not null,
        at bigint not null
      )`;
    await this.sql`create index if not exists kw_media_owner on kw_media (owner_id, at)`;
    // 0.9.9.9.9.9 (round 13): a picture kept in R2 - its name there (its bytes are not here then: `data` is empty), and how big it is
    await this.sql`alter table kw_avatars add column if not exists obj text`;
    await this.sql`alter table kw_media add column if not exists obj text`;
    await this.sql`alter table kw_media add column if not exists size integer`;
    await this.sql`
      create table if not exists kw_events (
        user_id uuid references kw_users(id) on delete cascade,
        name text not null,
        at bigint not null
      )`;
    await this.sql`create index if not exists kw_events_at on kw_events (at)`;
    // 0.9.9.9.7.1: what must survive a restart (codes on their way, a half-played Daily run, the Daily's seed day)
    await this.sql`create table if not exists kw_values (key text primary key, value text not null)`;
    await this.sql`
      create table if not exists kw_friends (
        user_id uuid not null references kw_users(id) on delete cascade,
        friend_id uuid not null references kw_users(id) on delete cascade,
        status text not null check (status in ('pending', 'accepted')),
        primary key (user_id, friend_id)
      )`;
    // v0.7.7 match history (one row per player per match; the result screen is kept as JSON)
    await this.sql`
      create table if not exists kw_matches (
        id bigserial primary key,
        user_id uuid not null references kw_users(id) on delete cascade,
        played_at bigint not null,
        data jsonb not null
      )`;
    await this.sql`create index if not exists kw_matches_user on kw_matches (user_id, id desc)`;
    // v0.9.3: only the newest MATCH_HISTORY_LIMIT games per player are kept — clear out older ones once
    await this.sql`delete from kw_matches m using (
      select id, row_number() over (partition by user_id order by id desc) as n from kw_matches) r
      where m.id = r.id and r.n > ${MATCH_HISTORY_LIMIT}`;
    // one atomic statement (same maths as legacyXpToCurrent): level L = xp div 1000 keeps its progress
    const converted = await this.sql`
      update kw_users
      set xp = 500 * (xp / 1000) * (xp / 1000 + 1) + round((xp % 1000)::numeric * (xp / 1000 + 1)),
          xp_scheme = 2
      where xp_scheme < 2
      returning id`;
    if (converted.length) console.log(`Converted XP of ${converted.length} account(s) to the new level curve`);
    // v0.9.9: separate decks (All / Struggling / Custom), new words a day, profile badges, custom words
    await this.sql`alter table kw_users add column if not exists daily_new integer not null default 25`;
    await this.sql`alter table kw_users add column if not exists new_today integer not null default 0`;
    await this.sql`alter table kw_users add column if not exists badges text[] not null default '{}'`;
    // 0.9.9.5: starred words (the reading passage uses them first)
    await this.sql`alter table kw_users add column if not exists starred text[] not null default '{}'`;
    // 0.9.9.9.5: the Kana section's progress
    await this.sql`alter table kw_users add column if not exists kana jsonb not null default '{}'::jsonb`;
    await this.sql`alter table kw_users add column if not exists push_tokens jsonb not null default '[]'::jsonb`;
    // 0.9.9.9.5.5: the quiz records, with the account (they were on each device)
    await this.sql`alter table kw_users add column if not exists quiz_stats jsonb not null default '{}'::jsonb`;
    // 0.9.9.6: a nickname others see (the login stays for signing in)
    await this.sql`alter table kw_users add column if not exists nickname text`;
    await this.sql`alter table kw_cards add column if not exists added_at bigint`;
    await this.sql`alter table kw_cards add column if not exists deck text not null default 'all'`;
    const [pk] = await this.sql<{ n: string }[]>`
      select count(*) as n from information_schema.key_column_usage where table_name = 'kw_cards' and constraint_name = 'kw_cards_pkey'`;
    if (Number(pk?.n) === 2) {
      // one card per word until now: the deck joins the key, and every struggling word also gets its own
      // card in Struggling spells (the original stays in All spells) — nothing is lost
      await this.sql`alter table kw_cards drop constraint kw_cards_pkey`;
      await this.sql`alter table kw_cards add primary key (user_id, deck, vocab_id)`;
      const moved = await this.sql`
        insert into kw_cards (user_id, vocab_id, state, step, ease, interval_days, due, reps, lapses, struggling, crit_day, deck)
        select user_id, vocab_id, state, step, ease, interval_days, due, reps, lapses, true, crit_day, 'struggling'
        from kw_cards where deck = 'all' and struggling on conflict do nothing`;
      await this.sql`update kw_cards set struggling = false where deck = 'all'`;
      console.log(`Study decks split: ${moved.count} struggling card(s) now in their own deck`);
    }
    await this.sql`
      create table if not exists kw_custom_words (
        id text not null,
        user_id uuid not null references kw_users(id) on delete cascade,
        kanji text not null,
        reading text not null,
        meaning text not null,
        created_at bigint not null,
        primary key (user_id, id)
      )`;
    // v0.9.9.4.4: new words a day per level
    await this.sql`alter table kw_users add column if not exists daily_plan jsonb`;
    // 0.9.9.9.7.3: unused photos are swept away (sweepMedia looks messages up by their photo)
    await this.sql`create index if not exists kw_messages_media on kw_messages (media) where media is not null`;
  }

  async findByUsername(username: string) {
    const [r] = await this.sql<UserRow[]>`select * from kw_users where username = ${username.toLowerCase()}`;
    return r ? toUser(r) : null;
  }
  async findByEmailKey(key: string) {
    const [r] = await this.sql<UserRow[]>`select * from kw_users where email_key = ${key}`;
    return r ? toUser(r) : null;
  }
  async findById(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null; // not a uuid → no such user (avoids a cast error)
    const [r] = await this.sql<UserRow[]>`select * from kw_users where id = ${id}`;
    return r ? toUser(r) : null;
  }
  async create(u: NewUser) {
    try {
      const [r] = await this.sql<UserRow[]>`
        insert into kw_users (username, password_hash, role, xp_scheme, tutorial_done, email, email_key) values (${u.username.toLowerCase()}, ${u.passwordHash}, ${u.role}, 2, false, ${u.email ?? null}, ${u.emailKey ?? null})
        returning *`;
      return toUser(r);
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw /email/.test(String((e as { constraint_name?: string }).constraint_name ?? '')) ? new EmailTakenError() : new UsernameTakenError();
      throw e;
    }
  }
  async list() { return (await this.sql<UserRow[]>`select * from kw_users order by created_at`).map(toUser); }
  async usersWithPushToken(token: string) { return (await this.sql<UserRow[]>`select * from kw_users where push_tokens @> ${this.sql.json([token])}`).map(toUser); }
  async deleteUser(id: string) {
    // every other table refers to kw_users with "on delete cascade" (reports: set null)
    const pics = await this.sql<{ obj: string }[]>`select obj from kw_avatars where user_id = ${id} and obj is not null union all select obj from kw_media where owner_id = ${id} and obj is not null`;
    const r = await this.sql`delete from kw_users where id = ${id}`;
    if (r.count > 0) await this.dropObjects(pics.map((p) => p.obj)); // (round 13: their pictures in R2)
    if (r.count > 0) await this.sql`delete from kw_messages where from_id = ${id} or to_id = ${id}`;
    if (r.count > 0) await this.sql`delete from kw_values where right(key, ${id.length + 1}) = ${`:${id}`}`; // (0.9.9.9.9.6: their own decks; 0.9.9.9.9.9 round 14: and everything else kept by their id - lessons, songs, games)
    // 0.9.9.9.9.9 (round 13): …and what the player reports kept of them
    if (r.count > 0) for (const p of await this.sql<{ id: string; meta: string }[]>`select id, meta from kw_reports where kind = 'report' and position(${id} in meta) > 0`) {
      const meta = forgetInReport(p.meta, id);
      if (meta === null) await this.sql`delete from kw_reports where id = ${p.id}`; else await this.sql`update kw_reports set meta = ${meta} where id = ${p.id}`;
    }
    return r.count > 0;
  }
  async update(id: string, patch: UserPatch) {
    const set: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) set[COLUMNS[k as keyof UserPatch]] = (k === 'dailyPlan' || k === 'kana' || k === 'pushTokens' || k === 'quizStats' || k === 'ratings') && v !== null ? this.sql.json(v as never) : v;
    if (Object.keys(set).length === 0) return this.findById(id);
    try {
      const [r] = await this.sql<UserRow[]>`update kw_users set ${this.sql(set)} where id = ${id} returning *`;
      return r ? toUser(r) : null;
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw /email/.test(String((e as { constraint_name?: string }).constraint_name ?? '')) ? new EmailTakenError() : new UsernameTakenError();
      throw e;
    }
  }
  async addXp(id: string, delta: number) {
    const [r] = await this.sql<{ xp: number }[]>`update kw_users set xp = greatest(0, xp + ${Math.round(delta)}) where id = ${id} returning xp`;
    return r?.xp ?? 0;
  }
  async changeWallet<T>(id: string, change: (w: Wallet) => T): Promise<{ wallet: Wallet; out: T } | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null; // (not a uuid: no such user, as in findById)
    const box = await this.sql.begin(async (tx) => {
      const [r] = await tx<{ wallet: Partial<Wallet> | null }[]>`select wallet from kw_users where id = ${id} for update`; // (the row is held until the end)
      if (!r) return null;
      const wallet = walletOf(r.wallet), out = change(wallet);
      await tx`update kw_users set wallet = ${tx.json(wallet as never)} where id = ${id}`;
      return { wallet, out };
    });
    return box as { wallet: Wallet; out: T } | null;
  }
  async cards(userId: string) {
    return (await this.sql<CardRow[]>`select * from kw_cards where user_id = ${userId}`).map(toCard);
  }
  async card(userId: string, deck: DeckId, vocabId: string) {
    const [r] = await this.sql<CardRow[]>`select * from kw_cards where user_id = ${userId} and deck = ${deck} and vocab_id = ${vocabId}`;
    return r ? toCard(r) : null;
  }
  private row(userId: string, c: SrsCard) {
    const deck = deckOf(c);
    return {
      user_id: userId, vocab_id: c.vocabId, state: c.state, step: c.step, ease: c.ease, interval_days: c.intervalDays,
      due: c.due, reps: c.reps, lapses: c.lapses, struggling: deck === 'struggling', crit_day: c.critDay ?? null, deck, added_at: c.addedAt ?? null,
    };
  }
  async saveCard(userId: string, c: SrsCard) {
    const row = this.row(userId, c);
    await this.sql`
      insert into kw_cards ${this.sql(row)}
      on conflict (user_id, deck, vocab_id) do update set
        state = excluded.state, step = excluded.step, ease = excluded.ease, interval_days = excluded.interval_days,
        due = excluded.due, reps = excluded.reps, lapses = excluded.lapses, struggling = excluded.struggling, crit_day = excluded.crit_day`;
  }
  async addCards(userId: string, cards: SrsCard[]) {
    if (cards.length === 0) return [];
    const rows = cards.map((c) => this.row(userId, c));
    const res = await this.sql<{ vocab_id: string }[]>`insert into kw_cards ${this.sql(rows)} on conflict do nothing returning vocab_id`;
    return res.map((r) => r.vocab_id);
  }
  async removeCards(userId: string, deck: DeckId, vocabIds: string[]) {
    if (vocabIds.length === 0) return 0;
    const res = await this.sql`delete from kw_cards where user_id = ${userId} and deck = ${deck} and vocab_id in ${this.sql(vocabIds)}`;
    return res.count;
  }
  async markStruggling(userId: string, vocabIds: string[], now: number) {
    const ids = [...new Set(vocabIds)];
    if (ids.length === 0) return [];
    const rows = ids.map((id) => ({
      user_id: userId, vocab_id: id, state: 'new', step: 0, ease: 2500, interval_days: 0, due: now, reps: 0, lapses: 0, struggling: true, deck: 'struggling', added_at: now,
    }));
    // xmax = 0 → the row was inserted (not updated): a word that is new in Struggling spells
    const res = await this.sql<{ vocab_id: string; inserted: boolean }[]>`
      insert into kw_cards ${this.sql(rows)} on conflict (user_id, deck, vocab_id) do update set due = least(kw_cards.due, excluded.due)
      returning vocab_id, (xmax = 0) as inserted`;
    return res.filter((r) => r.inserted).map((r) => r.vocab_id);
  }
  async customWords(userId: string) {
    const rows = await this.sql<{ id: string; kanji: string; reading: string; meaning: string; created_at: string }[]>`
      select * from kw_custom_words where user_id = ${userId} order by created_at`;
    return rows.map((r): CustomWord => ({ id: r.id, kanji: r.kanji, reading: r.reading, meaning: r.meaning, createdAt: Number(r.created_at) }));
  }
  async addCustomWord(userId: string, w: CustomWord) {
    await this.sql`insert into kw_custom_words (id, user_id, kanji, reading, meaning, created_at) values (${w.id}, ${userId}, ${w.kanji}, ${w.reading}, ${w.meaning}, ${w.createdAt})
      on conflict (user_id, id) do update set kanji = excluded.kanji, reading = excluded.reading, meaning = excluded.meaning`;
  }
  async deleteCustomWord(userId: string, id: string) { await this.sql`delete from kw_custom_words where user_id = ${userId} and id = ${id}`; }
  async learnedCount(userId: string) {
    const [r] = await this.sql<{ n: string }[]>`select count(distinct vocab_id) as n from kw_cards where user_id = ${userId} and (state = 'review' or crit_day is not null)`;
    return Number(r.n);
  }
  async cardStats() {
    const rows = await this.sql<{ user_id: string; cards: string; learned: string }[]>`
      select user_id, count(*) as cards, count(distinct vocab_id) filter (where state = 'review' or crit_day is not null) as learned from kw_cards group by user_id`;
    return Object.fromEntries(rows.map((r) => [r.user_id, { cards: Number(r.cards), learned: Number(r.learned) }]));
  }
  async addResult(id: string, outcome: 'win' | 'loss' | 'draw') {
    if (outcome === 'win') await this.sql`update kw_users set wins = wins + 1 where id = ${id}`;
    else if (outcome === 'loss') await this.sql`update kw_users set losses = losses + 1 where id = ${id}`;
  }
  // ── 0.9.9.9.9.9 (round 13): pictures in R2 (src/server/objects.ts) ──
  /** (for the server's log) */
  /** where pictures go, for the server's log - R2 is tried first, so a wrong key shows there at once */
  async picturesIn(): Promise<string> {
    if (!this.objects) return 'in the database (R2 is not set up - docs/SETUP.md)';
    const bad = await checkObjects(this.objects);
    return bad ? `R2 is set up but does NOT work: ${bad}. New pictures go into the database until it does` : 'Cloudflare R2 works (a test file was written, read back and deleted)';
  }
  /** keeps a picture in R2; null: it goes into the database (no R2, or it did not take it) */
  private async keep(kind: 'avatars' | 'media', data: Buffer, mime: string): Promise<string | null> {
    if (!this.objects) return null;
    const key = `${kind}/${randomUUID()}`; // (a new name each time: a picture never changes under its name)
    try { await this.objects.put(key, data, mime); return key; } catch (e) { console.error('[pictures] kept in the database instead -', String((e as Error)?.message ?? e)); return null; }
  }
  private async bytes(data: Buffer, obj: string | null): Promise<Buffer | null> { return obj ? (await this.objects?.get(obj)) ?? null : Buffer.from(data); }
  private async dropObjects(keys: Array<string | null | undefined>) {
    for (const k of keys) if (k) await this.objects?.del(k).catch((e) => console.error('[pictures] not deleted from R2 -', String((e as Error)?.message ?? e)));
  }
  /** the pictures still in the database go to R2, one at a time (at start, once R2 is set up); how many went */
  async moveImages(): Promise<number> {
    let n = 0;
    for (const kind of this.objects ? (['avatars', 'media'] as const) : []) {
      const table = this.sql(kind === 'avatars' ? 'kw_avatars' : 'kw_media'), col = this.sql(kind === 'avatars' ? 'user_id' : 'id');
      for (const { id } of await this.sql<{ id: string }[]>`select ${col}::text as id from ${table} where obj is null`) {
        const [p] = await this.sql<{ mime: string; data: Buffer }[]>`select mime, data from ${table} where ${col} = ${id} and obj is null`;
        if (!p) continue;
        const key = await this.keep(kind, Buffer.from(p.data), p.mime);
        if (!key) return n; // (R2 does not answer: the next start goes on)
        const empty = Buffer.alloc(0);
        // (only if it is still the same picture: a new one may have been uploaded meanwhile)
        const r = kind === 'avatars' ? await this.sql`update kw_avatars set obj = ${key}, data = ${empty} where user_id = ${id} and obj is null and data = ${p.data}`
          : await this.sql`update kw_media set obj = ${key}, size = octet_length(data), data = ${empty} where id = ${id} and obj is null`;
        if (r.count) n++; else await this.dropObjects([key]);
      }
    }
    return n;
  }
  async setAvatar(id: string, img: AvatarImage | null) {
    const [old] = await this.sql<{ obj: string | null }[]>`select obj from kw_avatars where user_id = ${id}`;
    if (!img) {
      await this.sql`delete from kw_avatars where user_id = ${id}`;
      await this.dropObjects([old?.obj]);
      // 0.9.9.9.2: the version is kept (negative = no picture). Back to 0, the next picture got version 1 again —
      // the same address as your very first one, which the browser had kept: removing and uploading showed that old one
      await this.sql`update kw_users set avatar_v = -abs(avatar_v) where id = ${id}`;
      return 0;
    }
    const obj = await this.keep('avatars', img.data, img.mime);
    await this.sql`insert into kw_avatars (user_id, mime, data, obj) values (${id}, ${img.mime}, ${obj ? Buffer.alloc(0) : img.data}, ${obj})
      on conflict (user_id) do update set mime = excluded.mime, data = excluded.data, obj = excluded.obj`;
    await this.dropObjects([old?.obj]);
    const [r] = await this.sql<{ avatar_v: number }[]>`update kw_users set avatar_v = greatest(abs(avatar_v) + 1, ${Math.floor(Date.now() / 1000)}) where id = ${id} returning avatar_v`;
    return r?.avatar_v ?? 0;
  }
  async getAvatar(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const [r] = await this.sql<{ mime: AvatarImage['mime']; data: Buffer; obj: string | null }[]>`select mime, data, obj from kw_avatars where user_id = ${id}`;
    const data = r && await this.bytes(r.data, r.obj);
    return data ? { mime: r.mime, data } : null;
  }
  async addMatch(userId: string, m: Omit<MatchDetail, 'id'>) {
    await this.sql`insert into kw_matches (user_id, played_at, data) values (${userId}, ${m.at}, ${this.sql.json(m as never)})`;
    await this.sql`delete from kw_matches where user_id = ${userId} and id not in (
      select id from kw_matches where user_id = ${userId} order by id desc limit ${MATCH_HISTORY_LIMIT})`;
  }
  async matches(userId: string, limit: number): Promise<MatchSummary[]> {
    const rows = await this.sql<{ id: string; data: MatchSummary }[]>`
      select id, data - 'players' - 'stats' as data from kw_matches where user_id = ${userId} order by id desc limit ${limit}`;
    return rows.map((r) => ({ ...r.data, id: String(r.id) }));
  }
  async match(userId: string, id: string): Promise<MatchDetail | null> {
    if (!/^\d{1,18}$/.test(id)) return null;
    const [r] = await this.sql<{ id: string; data: MatchDetail }[]>`select id, data from kw_matches where user_id = ${userId} and id = ${id}`;
    return r ? { ...r.data, id: String(r.id) } : null;
  }
  async addActivity(userId: string, day: string, d: ActivityDelta) {
    await this.sql`
      insert into kw_activity (user_id, day, login, reviews, games, wins, xp, quizzes, challenges, passages, study_xp, recalled, forgot)
      values (${userId}, ${day}, ${!!d.login}, ${d.reviews ?? 0}, ${d.games ?? 0}, ${d.wins ?? 0}, ${d.xp ?? 0}, ${d.quizzes ?? 0}, ${d.challenges ?? 0}, ${d.passages ?? 0}, ${d.studyXp ?? 0}, ${d.recalled ?? 0}, ${d.forgot ?? 0})
      on conflict (user_id, day) do update set
        login = kw_activity.login or excluded.login,
        reviews = kw_activity.reviews + excluded.reviews, games = kw_activity.games + excluded.games,
        wins = kw_activity.wins + excluded.wins, xp = kw_activity.xp + excluded.xp,
        quizzes = kw_activity.quizzes + excluded.quizzes, challenges = kw_activity.challenges + excluded.challenges, passages = kw_activity.passages + excluded.passages, study_xp = kw_activity.study_xp + excluded.study_xp,
        recalled = kw_activity.recalled + excluded.recalled, forgot = kw_activity.forgot + excluded.forgot`;
  }
  async activity(userId: string, fromDay: string): Promise<DayActivity[]> {
    return this.sql<DayActivity[]>`select day, login, reviews, games, wins, xp, quizzes, challenges, passages, study_xp as "studyXp", recalled, forgot from kw_activity where user_id = ${userId} and day >= ${fromDay} order by day`;
  }
  async saveDaily(day: string, userId: string, correct: number, ms: number, marks = '') {
    const r = await this.sql`insert into kw_daily (day, user_id, correct, ms, marks) values (${day}, ${userId}, ${correct}, ${ms}, ${marks}) on conflict do nothing returning day`;
    return r.length > 0;
  }
  async daily(day: string, userId: string) {
    const [r] = await this.sql<{ correct: number; ms: number; marks: string }[]>`select correct, ms, marks from kw_daily where day = ${day} and user_id = ${userId}`;
    return r ? { correct: r.correct, ms: r.ms, marks: r.marks } : null;
  }
  async dailyBoard(day: string, limit: number): Promise<DailyResult[]> {
    const rows = await this.sql<{ user_id: string; username: string; correct: number; ms: number }[]>`
      select d.user_id, coalesce(nullif(u.nickname, ''), u.username) as username, d.correct, d.ms from kw_daily d join kw_users u on u.id = d.user_id
      where d.day = ${day} order by d.correct desc, d.ms asc limit ${limit}`;
    return rows.map((r) => ({ userId: r.user_id, username: r.username, correct: r.correct, ms: r.ms }));
  }
  async achStats(userId: string, masteredDays: number): Promise<AchStats> {
    const [[a], [c], [f]] = await Promise.all([
      this.sql<Array<Record<string, number>>>`
        select coalesce(sum(reviews), 0)::int as reviews, coalesce(sum(games), 0)::int as games, coalesce(sum(quizzes), 0)::int as quizzes,
          coalesce(sum(passages), 0)::int as passages, coalesce(sum(challenges), 0)::int as challenges,
          (count(*) filter (where login or reviews > 0 or games > 0))::int as active_days, greatest(coalesce(max(reviews), 0), 0)::int as best_day
        from kw_activity where user_id = ${userId}`,
      this.sql<Array<Record<string, number>>>`
        select (count(distinct vocab_id) filter (where state = 'review' and interval_days >= ${masteredDays}))::int as mastered,
          (count(*) filter (where deck = 'custom'))::int as custom
        from kw_cards where user_id = ${userId}`,
      this.sql<Array<{ n: number }>>`select count(*)::int as n from kw_friends f join kw_users u on u.id = f.friend_id where f.user_id = ${userId} and f.status = 'accepted'`,
    ]);
    return { reviews: a.reviews, games: a.games, quizzes: a.quizzes, passages: a.passages, challenges: a.challenges, activeDays: a.active_days, bestDay: a.best_day, mastered: c.mastered, custom: c.custom, friends: f.n };
  }
  async dailyLeagues() {
    // (0.9.9.9.9.9 round 7) a day's key is "<day>:<league>" — the oldest results, before the leagues, have none
    const rows = await this.sql<{ user_id: string; league: string; best: number }[]>`select user_id, split_part(day, ':', 2) as league, max(correct) as best from kw_daily where day like '%:%' group by 1, 2`;
    return rows.map((r) => ({ userId: r.user_id, league: r.league, best: Number(r.best) }));
  }
  async dailyCount(day: string) {
    const [r] = await this.sql<{ n: string }[]>`select count(*) as n from kw_daily where day = ${day}`;
    return Number(r.n);
  }
  async dailyOf(day: string, userIds: string[]) {
    const out = new Map<string, { correct: number; ms: number; marks?: string }>();
    if (!userIds.length) return out;
    const rows = await this.sql<{ user_id: string; correct: number; ms: number; marks: string }[]>`select user_id, correct, ms, marks from kw_daily where day = ${day} and user_id in ${this.sql(userIds)}`;
    for (const r of rows) out.set(r.user_id, { correct: r.correct, ms: r.ms, marks: r.marks });
    return out;
  }
  async dailyBetter(day: string, correct: number, ms: number) {
    const [r] = await this.sql<{ n: string }[]>`select count(*) as n from kw_daily where day = ${day} and (correct > ${correct} or (correct = ${correct} and ms < ${ms}))`;
    return Number(r.n);
  }
  async addReport(r: Omit<Report, 'id' | 'done'>) {
    // 0.9.9.9.5: the same error again while its row is still open: counted on that row instead of a new one
    if (r.kind === 'error') {
      const bumped = await this.sql`
        update kw_reports set count = count + 1, at = ${r.at}, meta = ${r.meta}, user_id = ${r.userId}, username = ${r.username}
        where id = (select id from kw_reports where kind = 'error' and not done and text = ${r.text} order by at desc limit 1)`;
      if (bumped.count > 0) return;
    }
    await this.sql`insert into kw_reports (id, kind, user_id, username, text, meta, at) values (${randomUUID()}, ${r.kind}, ${r.userId}, ${r.username}, ${r.text}, ${r.meta}, ${r.at})`;
    await this.sql`delete from kw_reports where id in (select id from kw_reports order by at desc offset ${REPORTS_KEPT})`;
  }
  async reports(limit: number): Promise<Report[]> {
    const rows = await this.sql<{ id: string; kind: Report['kind']; user_id: string | null; username: string; text: string; meta: string; at: string; done: boolean; count: number }[]>`
      select id, kind, user_id, username, text, meta, at, done, count from kw_reports order by at desc limit ${limit}`;
    return rows.map((r) => ({ id: r.id, kind: r.kind, userId: r.user_id, username: r.username, text: r.text, meta: r.meta, at: Number(r.at), done: r.done, count: Number(r.count) || 1 }));
  }
  // ── 0.9.9.9.6: the messenger ──
  async addMessage(m: Omit<DirectMessage, 'id' | 'readAt'>): Promise<DirectMessage> {
    const id = randomUUID();
    await this.sql`insert into kw_messages (id, from_id, to_id, text, at, kind, by_id, media, fwd) values (${id}, ${m.fromId}, ${m.toId}, ${m.text}, ${m.at}, ${m.kind ?? null}, ${m.by ?? null}, ${m.media ?? null}, ${m.fwd ?? null})`;
    return { ...m, id, readAt: null };
  }
  async messagesBetween(a: string, b: string, limit: number, before = Number.MAX_SAFE_INTEGER): Promise<DirectMessage[]> {
    const rows = await this.sql<MsgRow[]>`
      select * from kw_messages where ((from_id = ${a} and to_id = ${b}) or (from_id = ${b} and to_id = ${a})) and at < ${before}
      order by at desc limit ${limit}`;
    return rows.map(toMsg).reverse();
  }
  async conversations(me: string, limit: number): Promise<ConversationRow[]> {
    const last = await this.sql<Array<MsgRow & { other: string }>>`
      select * from (
        select distinct on (other) *, case when from_id = ${me} then to_id else from_id end as other
        from kw_messages where (from_id = ${me} or to_id = ${me}) and to_id not like 'g:%' order by other, at desc
      ) x order by at desc limit ${limit}`;
    const unread = await this.sql<Array<{ from_id: string; n: number }>>`
      select from_id, count(*)::int as n from kw_messages where to_id = ${me} and read_at is null group by from_id`;
    const u = new Map(unread.map((x) => [x.from_id, Number(x.n)]));
    return last.map((r) => ({ other: r.other, last: toMsg(r), unread: u.get(r.other) ?? 0 }));
  }
  async markRead(me: string, other: string, at: number) {
    const r = await this.sql`update kw_messages set read_at = ${at} where to_id = ${me} and from_id = ${other} and read_at is null`;
    return r.count;
  }
  async unreadMessages(me: string) {
    const [r] = await this.sql<Array<{ n: number }>>`select count(*)::int as n from kw_messages where to_id = ${me} and read_at is null`;
    return Number(r?.n ?? 0);
  }
  // ── 0.9.9.9.6.4: edits, reactions, photos, group chats ──
  async message(id: string): Promise<DirectMessage | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const [r] = await this.sql<MsgRow[]>`select * from kw_messages where id = ${id}`;
    return r ? toMsg(r) : null;
  }
  async updateMessage(id: string, patch: MessagePatch) {
    const set: Record<string, unknown> = {};
    if (patch.text !== undefined) set.text = patch.text;
    if (patch.editedAt !== undefined) set.edited_at = patch.editedAt;
    if (patch.reactions !== undefined) set.reactions = patch.reactions && Object.keys(patch.reactions).length ? JSON.stringify(patch.reactions) : null;
    if (patch.deleted !== undefined) set.deleted = patch.deleted;
    if (patch.media !== undefined) set.media = patch.media;
    if (!Object.keys(set).length) return;
    await this.sql`update kw_messages set ${this.sql(set)} where id = ${id}`;
  }
  async messagesFromBetween(fromId: string, after: number, before: number): Promise<DirectMessage[]> {
    const rows = await this.sql<MsgRow[]>`select * from kw_messages where from_id = ${fromId} and at between ${after} and ${before} order by at`;
    return rows.map(toMsg);
  }
  async messagesTo(toId: string, limit: number, before = Number.MAX_SAFE_INTEGER): Promise<DirectMessage[]> {
    const rows = await this.sql<MsgRow[]>`select * from kw_messages where to_id = ${toId} and at < ${before} order by at desc limit ${limit}`;
    return rows.map(toMsg).reverse();
  }
  async groupSummaries(groups: Array<{ to: string; since: number }>, me: string) {
    const out = new Map<string, { last: DirectMessage | null; unread: number }>();
    if (!groups.length) return out;
    const tos = groups.map((g) => g.to);
    const last = await this.sql<MsgRow[]>`select distinct on (to_id) * from kw_messages where to_id in ${this.sql(tos)} order by to_id, at desc`;
    const lastBy = new Map(last.map((r) => [r.to_id, toMsg(r)]));
    await Promise.all(groups.map(async (g) => {
      const [r] = await this.sql<Array<{ n: number }>>`select count(*)::int as n from kw_messages where to_id = ${g.to} and at > ${g.since} and from_id <> ${me} and not deleted`;
      out.set(g.to, { last: lastBy.get(g.to) ?? null, unread: Number(r?.n ?? 0) });
    }));
    return out;
  }
  async createGroup(g: Omit<ChatGroup, 'id'>, members: Array<Omit<GroupMember, 'groupId'>>): Promise<ChatGroup> {
    const id = randomUUID();
    await this.sql.begin(async (tx) => {
      await tx`insert into kw_groups (id, name, pic, owner_id, created_at, perms) values (${id}, ${g.name}, ${g.pic}, ${g.ownerId}, ${g.createdAt}, ${JSON.stringify(g.perms)})`;
      for (const m of members) await tx`insert into kw_group_members (group_id, user_id, role, joined_at, last_read) values (${id}, ${m.userId}, ${m.role}, ${m.joinedAt}, ${m.lastRead}) on conflict do nothing`;
    });
    return { ...g, id };
  }
  async group(id: string): Promise<ChatGroup | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const [r] = await this.sql<GroupRow[]>`select * from kw_groups where id = ${id}`;
    return r ? toGroup(r) : null;
  }
  async updateGroup(id: string, patch: Partial<Pick<ChatGroup, 'name' | 'pic' | 'ownerId' | 'perms'>>) {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.pic !== undefined) set.pic = patch.pic;
    if (patch.ownerId !== undefined) set.owner_id = patch.ownerId;
    if (patch.perms !== undefined) set.perms = JSON.stringify(patch.perms);
    if (Object.keys(set).length) await this.sql`update kw_groups set ${this.sql(set)} where id = ${id}`;
  }
  async deleteGroup(id: string) {
    await this.sql`delete from kw_messages where to_id = ${`g:${id}`}`;
    await this.sql`delete from kw_groups where id = ${id}`;
  }
  async groupMembers(groupId: string): Promise<GroupMember[]> {
    const rows = await this.sql<MemberRow[]>`select * from kw_group_members where group_id = ${groupId} order by joined_at`;
    return rows.map(toMember);
  }
  async groupsOf(userId: string) {
    const rows = await this.sql<Array<GroupRow & { m_role: string; m_joined: string; m_read: string }>>`
      select g.*, m.role as m_role, m.joined_at as m_joined, m.last_read as m_read from kw_group_members m join kw_groups g on g.id = m.group_id where m.user_id = ${userId}`;
    return rows.map((r) => ({ group: toGroup(r), me: { groupId: r.id, userId, role: r.m_role as GroupRole, joinedAt: Number(r.m_joined), lastRead: Number(r.m_read) } }));
  }
  async addGroupMember(m: GroupMember) {
    await this.sql`insert into kw_group_members (group_id, user_id, role, joined_at, last_read) values (${m.groupId}, ${m.userId}, ${m.role}, ${m.joinedAt}, ${m.lastRead}) on conflict do nothing`;
  }
  async updateGroupMember(groupId: string, userId: string, patch: Partial<Pick<GroupMember, 'role' | 'lastRead'>>) {
    if (patch.role !== undefined) await this.sql`update kw_group_members set role = ${patch.role} where group_id = ${groupId} and user_id = ${userId}`;
    if (patch.lastRead !== undefined) await this.sql`update kw_group_members set last_read = greatest(last_read, ${patch.lastRead}) where group_id = ${groupId} and user_id = ${userId}`;
  }
  async removeGroupMember(groupId: string, userId: string) { await this.sql`delete from kw_group_members where group_id = ${groupId} and user_id = ${userId}`; }
  async addMedia(m: MediaFile) {
    const obj = await this.keep('media', m.data, m.mime);
    await this.sql`insert into kw_media (id, owner_id, mime, data, at, obj, size) values (${m.id}, ${m.ownerId}, ${m.mime}, ${obj ? Buffer.alloc(0) : m.data}, ${m.at}, ${obj}, ${m.data.length})`;
  }
  async media(id: string): Promise<MediaFile | null> {
    const [r] = await this.sql<Array<{ id: string; owner_id: string; mime: string; data: Buffer; at: string; obj: string | null }>>`select * from kw_media where id = ${id}`;
    const data = r && await this.bytes(r.data, r.obj);
    return data ? { id: r.id, ownerId: r.owner_id, mime: r.mime, data, at: Number(r.at) } : null;
  }
  async mediaCountSince(ownerId: string, since: number) {
    const [r] = await this.sql<Array<{ n: number }>>`select count(*)::int as n from kw_media where owner_id = ${ownerId} and at >= ${since}`;
    return Number(r?.n ?? 0);
  }
  async mediaBytesSince(ownerId: string, since: number) {
    const [r] = await this.sql<Array<{ n: string | null }>>`select sum(coalesce(size, octet_length(data))) as n from kw_media where owner_id = ${ownerId} and at >= ${since}`;
    return Number(r?.n ?? 0);
  }
  async sweepMedia(before: number) {
    const r = await this.sql<{ obj: string | null }[]>`
      delete from kw_media m where m.at < ${before}
        and not exists (select 1 from kw_messages x where x.media = m.id and not x.deleted)
        and not exists (select 1 from kw_groups g where g.pic = m.id)
      returning m.obj`;
    await this.dropObjects(r.map((x) => x.obj));
    return r.length;
  }
  // 0.9.9.9.9: the ladder and replays
  async ladder(limit: number, minGames: number) {
    return (await this.sql<UserRow[]>`select * from kw_users where not banned and rated >= ${minGames} order by rating desc, username asc limit ${limit}`).map(toUser);
  }
  // 0.9.9.9.9.6 (round 6): one ranked mode's ladder (mode is one of RANKED_MODES: checked before it gets here)
  async ladderIn(mode: RankedMode, limit: number, minGames: number) {
    return (await this.sql<UserRow[]>`select * from kw_users where not banned and coalesce((ratings -> ${mode} ->> 'g')::int, 0) >= ${minGames}
      order by coalesce((ratings -> ${mode} ->> 'r')::int, 1000) desc, username asc limit ${limit}`).map(toUser);
  }
  async ratedAboveIn(mode: RankedMode, rating: number, minGames: number) {
    const [r] = await this.sql<Array<{ n: string }>>`select count(*) as n from kw_users where not banned and coalesce((ratings -> ${mode} ->> 'g')::int, 0) >= ${minGames} and coalesce((ratings -> ${mode} ->> 'r')::int, 1000) > ${rating}`;
    return Number(r?.n ?? 0);
  }
  async ratedAbove(rating: number, minGames: number) {
    const [r] = await this.sql<Array<{ n: string }>>`select count(*) as n from kw_users where not banned and rated >= ${minGames} and rating > ${rating}`;
    return Number(r?.n ?? 0);
  }
  async saveReplay(id: string, at: number, data: Buffer) { await this.sql`insert into kw_replays (id, at, data) values (${id}, ${at}, ${data}) on conflict (id) do nothing`; }
  async replay(id: string) { const [r] = await this.sql<Array<{ data: Buffer }>>`select data from kw_replays where id = ${id}`; return r ? Buffer.from(r.data) : null; }
  async sweepReplays(before: number) { return (await this.sql`delete from kw_replays r where r.at < ${before} and not exists (select 1 from kw_saved_replays s where s.replay_id = r.id) and not exists (select 1 from kw_reports p where p.kind = 'report' and not p.done and position(r.id in p.meta) > 0)`).count; }
  async trimReplays(keep: number) { return (await this.sql`delete from kw_replays where id in (select r.id from kw_replays r where not exists (select 1 from kw_saved_replays s where s.replay_id = r.id) and not exists (select 1 from kw_reports p where p.kind = 'report' and not p.done and position(r.id in p.meta) > 0) /* (0.9.9.9.9.9 round 13: an open report's evidence) */ order by r.at desc offset ${Math.max(0, keep)})`).count; }
  // 0.9.9.9.9.5: replays saved to accounts
  async savedReplays(userId: string) {
    const rows = await this.sql<Array<{ replay_id: string; saved_at: string; at: string; mode: string; label: string }>>`select replay_id, saved_at, at, mode, label from kw_saved_replays where user_id = ${userId} order by saved_at desc`;
    return rows.map((r) => ({ id: r.replay_id, savedAt: Number(r.saved_at), at: Number(r.at), mode: r.mode, label: r.label }));
  }
  async addSavedReplay(userId: string, r: SavedReplay) {
    return (await this.sql`insert into kw_saved_replays (user_id, replay_id, saved_at, at, mode, label) values (${userId}, ${r.id}, ${r.savedAt}, ${r.at}, ${r.mode}, ${r.label}) on conflict do nothing`).count > 0;
  }
  async mnemonicPic(ch: string) { const [r] = await this.sql<Array<{ mime: string; data: Buffer }>>`select mime, data from kw_mnemonic_pics where kanji = ${ch}`; return r ? { mime: r.mime, data: Buffer.from(r.data) } : null; }
  async saveMnemonicPic(ch: string, mime: string, data: Buffer) { await this.sql`insert into kw_mnemonic_pics (kanji, mime, data, at) values (${ch}, ${mime}, ${data}, ${Date.now()}) on conflict (kanji) do nothing`; }
  async removeSavedReplay(userId: string, replayId: string) { return (await this.sql`delete from kw_saved_replays where user_id = ${userId} and replay_id = ${replayId}`).count > 0; }
  async setReportDone(id: string, done: boolean) { await this.sql`update kw_reports set done = ${done} where id = ${id}`; }
  async deleteReport(id: string) { await this.sql`delete from kw_reports where id = ${id}`; }
  async addEvent(userId: string | null, name: string, at = Date.now()) { await this.sql`insert into kw_events (user_id, name, at) values (${userId}, ${name}, ${at})`; }
  async events(since: number): Promise<GameEventRow[]> {
    const rows = await this.sql<{ user_id: string | null; name: string; at: string }[]>`select user_id, name, at from kw_events where at >= ${since}`;
    return rows.map((r) => ({ userId: r.user_id, name: r.name, at: Number(r.at) }));
  }
  async activityAll(fromDay: string) {
    const rows = await this.sql<{ user_id: string; day: string; games: number }[]>`select user_id, day, games from kw_activity where day >= ${fromDay}`;
    return rows.map((r) => ({ userId: r.user_id, day: r.day, games: r.games }));
  }
  async friends(userId: string): Promise<FriendLink[]> {
    const rows = await this.sql<{ id: string; username: string; name: string; status: FriendLink['status'] }[]>`
      select f.friend_id as id, u.username, coalesce(nullif(u.nickname, ''), u.username) as name, case when f.status = 'accepted' then 'accepted' else 'outgoing' end as status
        from kw_friends f join kw_users u on u.id = f.friend_id where f.user_id = ${userId}
      union all
      select f.user_id as id, u.username, coalesce(nullif(u.nickname, ''), u.username) as name, 'incoming' as status
        from kw_friends f join kw_users u on u.id = f.user_id where f.friend_id = ${userId} and f.status = 'pending'
      order by name`;
    return rows.map((r) => ({ id: r.id, username: r.username, name: r.name, status: r.status }));
  }
  async requestFriend(from: string, to: string) {
    const [mine] = await this.sql`select 1 from kw_friends where user_id = ${from} and friend_id = ${to}`;
    if (mine) return 'exists' as const;
    const [theirs] = await this.sql<{ status: string }[]>`select status from kw_friends where user_id = ${to} and friend_id = ${from}`;
    if (theirs?.status === 'pending') {
      await this.sql`update kw_friends set status = 'accepted' where user_id = ${to} and friend_id = ${from}`;
      await this.sql`insert into kw_friends (user_id, friend_id, status) values (${from}, ${to}, 'accepted') on conflict do nothing`;
      return 'accepted' as const;
    }
    await this.sql`insert into kw_friends (user_id, friend_id, status) values (${from}, ${to}, 'pending') on conflict do nothing`;
    return 'requested' as const;
  }
  async acceptFriend(userId: string, fromId: string) {
    const r = await this.sql`update kw_friends set status = 'accepted' where user_id = ${fromId} and friend_id = ${userId} and status = 'pending' returning 1`;
    if (!r.length) return false;
    await this.sql`insert into kw_friends (user_id, friend_id, status) values (${userId}, ${fromId}, 'accepted') on conflict (user_id, friend_id) do update set status = 'accepted'`;
    return true;
  }
  async removeFriend(userId: string, otherId: string) {
    await this.sql`delete from kw_friends where (user_id = ${userId} and friend_id = ${otherId}) or (user_id = ${otherId} and friend_id = ${userId})`;
  }
  async getValue(key: string) {
    const [r] = await this.sql<{ value: string }[]>`select value from kw_values where key = ${key}`;
    return r?.value ?? null;
  }
  async setValue(key: string, value: string | null) {
    if (value === null) await this.sql`delete from kw_values where key = ${key}`;
    else await this.sql`insert into kw_values (key, value) values (${key}, ${value}) on conflict (key) do update set value = excluded.value`;
  }
  async close() { await this.sql.end({ timeout: 5 }); }
}

interface MsgRow { id: string; from_id: string; to_id: string; text: string; at: string | number; read_at: string | number | null; kind: string | null; by_id: string | null; edited_at?: string | number | null; reactions?: string | null; media?: string | null; fwd?: string | null; deleted?: boolean }
function toMsg(r: MsgRow): DirectMessage {
  let reactions: Record<string, string[]> | null = null;
  try { reactions = r.reactions ? JSON.parse(r.reactions) : null; } catch { /* a broken one: none */ }
  return { id: r.id, fromId: r.from_id, toId: r.to_id, text: r.text, at: Number(r.at), readAt: r.read_at === null ? null : Number(r.read_at), kind: r.kind, by: r.by_id,
    editedAt: r.edited_at == null ? null : Number(r.edited_at), reactions, media: r.media ?? null, fwd: r.fwd ?? null, deleted: !!r.deleted };
}
interface GroupRow { id: string; name: string; pic: string | null; owner_id: string; created_at: string | number; perms: string }
function toGroup(r: GroupRow): ChatGroup {
  let perms = { ...DEFAULT_PERMS };
  try { perms = { ...DEFAULT_PERMS, ...JSON.parse(r.perms || '{}') }; } catch { /* the defaults */ }
  return { id: r.id, name: r.name, pic: r.pic, ownerId: r.owner_id, createdAt: Number(r.created_at), perms };
}
interface MemberRow { group_id: string; user_id: string; role: string; joined_at: string | number; last_read: string | number }
const toMember = (r: MemberRow): GroupMember => ({ groupId: r.group_id, userId: r.user_id, role: r.role as GroupRole, joinedAt: Number(r.joined_at), lastRead: Number(r.last_read) });
