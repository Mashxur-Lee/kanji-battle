// 0.9.9.9.9.9 (round 13, the owner: "lets say player 1 reported player 2 for being racist in the chat, i have no way to verify that …
// i as admin should have access to each reported player's chat log and game history replay"): checking a report.
//   When it is sent, the report takes its evidence along: the two players' chat as it stood (a message deleted later is still
//   here), what was said in the rooms the reported player was in that day, and their last replays, which then are kept until
//   the report is done (sweepReplays / trimReplays skip them).
//   An admin opens the report: that evidence, the player's conversations and their matches, with the replays to watch.
// Everything here is asked for by a report's id: there is no way in to the chats of someone nobody has reported. The privacy
// page and the report window both say that the team may look.
import type { MatchSummary } from '../../shared/protocol';
import { levelOf } from '../../shared/progress';
import type { DirectMessage, Report, Store, UserRecord } from '../db/Store';
import { talkLog, type Talk, type TalkLog } from '../TalkLog';
import { groupKey } from './MessageService';

export class ReviewError extends Error { constructor(message: string, readonly status = 400) { super(message); } }

export interface EvidenceLine { id: string; from: string; text: string; at: number; photo?: boolean; /** deleted since (only when read) */ gone?: boolean }
export interface Evidence { chat: EvidenceLine[]; rooms: Talk[]; replays: string[] }
interface Meta { target: string; targetLogin?: string; reason?: string; message?: string | null; evidence?: Evidence }
export interface ReviewLine { id: string; from: string; name: string; text: string; at: number; media?: string; deleted?: boolean }
export interface ReviewChat { with: string; name: string; group: boolean; /** with whoever reported them */ reporter: boolean; at: number; last: string }
export interface ReviewMatch extends MatchSummary { accuracy: number | null; avgMs: number | null; correct: number }

/** RankedService's REPLAY_DAYS (not imported: this file goes in the browser's offline build too, that one can't) */
export const REPLAY_MS = 7 * 86_400_000;
const CHAT_KEPT = 40, REPLAYS_KEPT = 10, PAGE = 60, GROUP = 'g:';
const nameOf = (u: UserRecord | null) => (u ? u.nickname || u.username : '?');
export const metaOf = (r: Pick<Report, 'meta'>): Meta | null => { try { const m = JSON.parse(r.meta) as Meta; return m && typeof m.target === 'string' ? m : null; } catch { return null; } };
/** a report as the inbox lists it: without the evidence (it can be long; the report's own window asks for it) */
export function withoutEvidence(r: Report): Report {
  if (r.kind !== 'report') return r;
  const m = metaOf(r); if (!m?.evidence) return r;
  return { ...r, meta: JSON.stringify({ ...m, evidence: undefined }) };
}

/** what a new report takes along */
export async function gatherEvidence(store: Store, reporter: string, target: string, messageId: string | null, talk: TalkLog = talkLog): Promise<Evidence> {
  const said = messageId ? await store.message(messageId) : null;
  const [chat, matches] = await Promise.all([
    said?.toId.startsWith(GROUP) ? store.messagesTo(said.toId, CHAT_KEPT, said.at + 60_000) : store.messagesBetween(reporter, target, CHAT_KEPT),
    store.matches(target, REPLAYS_KEPT),
  ]);
  return {
    chat: chat.filter((m) => !m.deleted).map((m) => ({ id: m.id, from: m.fromId, text: m.text.slice(0, 400), at: m.at, ...(m.media ? { photo: true } : {}) })),
    rooms: talk.of(target),
    replays: matches.map((m) => m.replay).filter((x): x is string => !!x),
  };
}

export class ReviewService {
  constructor(private readonly store: Store) {}

  private async report(id: string) {
    const r = (await this.store.reports(500)).find((x) => x.id === id && x.kind === 'report');
    const meta = r ? metaOf(r) : null;
    if (!r || !meta) throw new ReviewError('No such report', 404);
    return { r, meta };
  }

  async open(id: string) {
    const { r, meta } = await this.report(id);
    const t = await this.store.findById(meta.target);
    if (!t) throw new ReviewError('That account is gone', 404);
    const [convs, groups, matches, all] = await Promise.all([this.store.conversations(t.id, 40), this.store.groupsOf(t.id), this.store.matches(t.id, 20), this.store.reports(500)]);
    const people = new Map<string, UserRecord | null>([[t.id, t]]);
    const know = async (who: string) => { if (!people.has(who)) people.set(who, await this.store.findById(who)); return people.get(who) ?? null; };
    const ev = meta.evidence ?? { chat: [], rooms: [], replays: [] };
    await Promise.all([...new Set([...convs.map((c) => c.other), ...ev.chat.map((l) => l.from), ...(r.userId ? [r.userId] : [])])].filter((x) => x !== 'support').map(know));
    const last = new Map((await Promise.all(groups.map(async ({ group }) => [group.id, (await this.store.messagesTo(groupKey(group.id), 1))[0]] as const))));
    const chats: ReviewChat[] = [
      ...convs.filter((c) => c.other !== 'support').map((c) => ({ with: c.other, name: nameOf(people.get(c.other) ?? null), group: false, reporter: c.other === r.userId, at: c.last.at, last: c.last.deleted ? '' : c.last.text.slice(0, 80) })),
      ...groups.map(({ group }) => ({ with: groupKey(group.id), name: group.name, group: true, reporter: false, at: last.get(group.id)?.at ?? 0, last: last.get(group.id)?.text.slice(0, 80) ?? '' })),
    ].sort((a, b) => Number(b.reporter) - Number(a.reporter) || b.at - a.at);
    const now = new Map((await Promise.all(ev.chat.map((l) => this.store.message(l.id)))).filter((m): m is DirectMessage => !!m).map((m) => [m.id, m]));
    // (a replay older than the week they are kept is gone, unless this report holds it)
    const held = (m: MatchSummary) => !!m.replay && (m.at > Date.now() - REPLAY_MS || (!r.done && ev.replays.includes(m.replay)));
    const details = await Promise.all(matches.map((m) => this.store.match(t.id, m.id)));
    return {
      id: r.id, text: r.text, at: r.at, done: r.done, reason: meta.reason ?? 'other', message: meta.message ?? null,
      by: { id: r.userId, name: nameOf(r.userId ? people.get(r.userId) ?? null : null) || r.username },
      target: { id: t.id, login: t.username, name: nameOf(t), level: levelOf(t.xp ?? 0), wins: t.wins ?? 0, losses: t.losses ?? 0, since: Number(new Date(t.createdAt)), banned: t.banned, admin: t.role === 'admin',
        reports: all.filter((x) => x.kind === 'report' && metaOf(x)?.target === t.id).length },
      evidence: {
        chat: ev.chat.map((l) => ({ ...l, name: nameOf(people.get(l.from) ?? null), ...(now.get(l.id)?.deleted || !now.has(l.id) ? { gone: true } : {}) })),
        rooms: ev.rooms,
      },
      chats,
      matches: details.map((d, i): ReviewMatch => { const s = d?.stats[d.you]; return { ...matches[i], replay: held(matches[i]) ? matches[i].replay : undefined, accuracy: s?.accuracy ?? null, avgMs: s?.avgResponseMs ?? null, correct: s?.correct ?? 0 }; }),
    };
  }

  /** one of their conversations, the newest lines before `before`, oldest first */
  async chat(id: string, other: string, before?: number): Promise<{ lines: ReviewLine[]; more: boolean }> {
    const { meta } = await this.report(id);
    const group = other.startsWith(GROUP);
    if (group && !(await this.store.groupsOf(meta.target)).some((g) => groupKey(g.group.id) === other)) throw new ReviewError('They are not in that group', 404);
    const list = group ? await this.store.messagesTo(other, PAGE, before) : await this.store.messagesBetween(meta.target, other, PAGE, before);
    const names = new Map(await Promise.all([...new Set(list.map((m) => m.fromId))].map(async (x) => [x, x === 'support' ? 'Kanji Wizards team' : nameOf(await this.store.findById(x))] as const)));
    return {
      lines: list.map((m) => ({ id: m.id, from: m.fromId, name: names.get(m.fromId) ?? '?', text: m.deleted ? '' : m.text, at: m.at, ...(m.media && !m.deleted ? { media: `/api/media/${m.media}` } : {}), ...(m.deleted ? { deleted: true } : {}) })),
      more: list.length === PAGE,
    };
  }
}
