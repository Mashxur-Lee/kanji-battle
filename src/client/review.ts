// 0.9.9.9.9.9 (round 13, the owner: "i as admin should have access to each reported player's chat log and game history replay …
// that way i can verify the validity of a report and act"): a player report opened. Who it is about and what was written, then
//   · When reported: the chat and the rooms' talk as they stood when it was sent (a message deleted since is still here)
//   · Messages: their conversations, the one with whoever reported them first
//   · Matches: how they answered, and the replays to watch from their side
// and Ban / Done at hand. Everything is asked for by the report's id (server/study/ReviewService.ts).
import { api, type ReportReview, type ReviewLine } from './api';
import { tr } from './i18n';
import { viewPhoto } from './photopick';
import { confirmBox, dateTime, markProfile, modeBadge, toast } from './ui';
import { MODE_LABEL } from '../shared/protocol';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string | number) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
};
/** what people wrote and their names: shown as they are, never translated */
const said = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text: string) => { const e = el(tag, cls, text); e.dataset.noI18n = ''; return e; };
const REASON: Record<string, string> = { rude: 'Rude or hurtful', spam: 'Spam', cheating: 'Cheating', name: 'Inappropriate name or picture', other: 'Something else' };

type Tab = 'then' | 'chats' | 'matches';
/** watching a replay closes the window; coming back to the Inbox opens it where it was */
let resume: { id: string; tab: Tab } | null = null;
let watch: (replay: string, side: string) => Promise<boolean> = async () => false;
/** `watch`: plays a replay; false if it could not */
export const initReview = (o: { watch: (replay: string, side: string) => Promise<boolean> }) => { watch = o.watch; };
export const reviewWaits = () => !!resume;
/** the replay was left: back to the report it is from */
export function resumeReview(changed: () => void) { const r = resume; resume = null; if (r) void openReview(r.id, changed, r.tab); }

export async function openReview(id: string, changed: () => void, tab: Tab = 'then') {
  let r: ReportReview;
  try { r = (await api.reportReview(id)).review; } catch (e) { toast((e as Error).message, 5000); return; }
  const d = el('dialog', 'review-dialog');
  d.addEventListener('close', () => d.remove());
  const t = r.target;

  // who, and what was written about them
  const title = el('h2'); title.append(el('span', '', 'Report about'), ' ', markProfile(said('span', 'rv-name', t.name), { id: t.id, name: t.name }));
  const facts = el('p', 'rv-facts');
  const games = t.wins + t.losses;
  for (const f of [`@${t.login}`, `${tr('Level')} ${t.level}`, `${tr('Wins:')} ${t.wins} · ${tr('Losses:')} ${t.losses}${games ? ` (${Math.round((t.wins / games) * 100)}%)` : ''}`,
    `${tr('Joined')} ${dateTime(t.since).replace(/,? \d{1,2}:\d\d.*$/, '')}`, `${tr('Reports about them:')} ${t.reports}`]) facts.append(said('span', '', f));
  const banned = el('span', 'rv-banned', 'Banned'); banned.hidden = !t.banned; facts.append(banned);
  const about = el('div', 'rv-about');
  const by = el('div', 'rv-by');
  by.append(el('b', `rv-why w-${r.reason}`, REASON[r.reason] ?? r.reason), el('span', '', 'reported by'), said('b', '', r.by.name), el('small', 'hint', dateTime(r.at)));
  about.append(by, said('p', 'rv-text', r.text));

  // three views
  const tabs = el('div', 'seg rv-tabs'); tabs.setAttribute('role', 'tablist');
  const body = el('div', 'rv-body');
  const then = r.evidence.chat.length + r.evidence.rooms.reduce((a, x) => a + x.lines.length, 0);
  const views: Array<[Tab, string, number]> = [['then', 'When reported', then], ['chats', 'Messages', r.chats.length], ['matches', 'Matches', r.matches.length]];
  const btns = views.map(([k, label, n]) => {
    const b = el('button'); b.type = 'button'; b.setAttribute('role', 'tab');
    b.append(el('span', '', label), el('small', '', n));
    b.onclick = () => show(k);
    return [k, b] as const;
  });
  tabs.append(...btns.map(([, b]) => b));

  const row = (l: ReviewLine & { gone?: boolean }) => {
    const li = el('div', `rv-line${l.from === t.id ? ' them' : ''}${l.id && l.id === r.message ? ' reported' : ''}`);
    const head = el('div', 'rv-lh');
    head.append(said('b', '', l.name), el('small', '', dateTime(l.at)));
    if (l.id && l.id === r.message) head.append(el('em', 'rv-flag', 'the reported message'));
    if (l.gone) head.append(el('em', 'rv-gone', 'deleted since'));
    li.append(head);
    if (l.deleted) li.append(el('p', 'hint', 'Message deleted'));
    else if (l.text) li.append(said('p', '', l.text));
    if (l.media) { const i = el('img', 'rv-photo'); i.src = l.media; i.alt = tr('Photo'); i.loading = 'lazy'; i.onclick = () => viewPhoto(l.media!); li.append(i); }
    else if (l.photo) li.append(el('p', 'hint', 'Photo'));
    return li;
  };
  const empty = (text: string) => el('p', 'hint rv-empty', text);

  const showThen = () => {
    const out: HTMLElement[] = [];
    if (r.evidence.chat.length) { const s = el('section', 'rv-sec'); s.append(el('h3', '', 'Their chat'), ...r.evidence.chat.map(row)); out.push(s); }
    for (const x of r.evidence.rooms) {
      const s = el('section', 'rv-sec'), h = el('h3');
      h.append(el('span', '', x.where), el('small', 'hint', 'room chat'));
      s.append(h, ...x.lines.map((l) => row({ id: '', ...l }))); out.push(s);
    }
    body.replaceChildren(...(out.length ? out : [empty('Nothing was said between them, or in the rooms they were in that day.')]));
  };

  const showChats = () => {
    if (!r.chats.length) { body.replaceChildren(empty('They have written to nobody.')); return; }
    const wrap = el('div', 'rv-chats'), list = el('div', 'rv-list'), thread = el('div', 'rv-thread');
    const items = r.chats.map((c) => {
      const b = el('button', 'rv-chat'); b.type = 'button';
      const n = el('span', 'rv-cn'); n.append(said('b', '', c.name));
      if (c.group) n.append(el('i', '', 'group'));
      if (c.reporter) n.append(el('i', 'rep', 'reported them'));
      b.append(n, said('small', '', c.last || '…'));
      b.onclick = () => void open(c.with, b);
      return b;
    });
    list.append(...items);
    const open = async (other: string, b: HTMLElement) => {
      for (const x of items) x.classList.toggle('on', x === b);
      wrap.classList.add('open');
      const back = el('button', 'pill rv-back', '← All chats'); back.type = 'button'; back.onclick = () => wrap.classList.remove('open');
      const lines = el('div', 'rv-lines'), more = el('button', 'pill rv-more', 'Older messages'); more.type = 'button'; more.hidden = true;
      thread.replaceChildren(back, more, lines);
      let first: number | undefined;
      const load = async () => {
        more.disabled = true;
        try {
          const p = await api.reviewChat(id, other, first);
          if (!thread.contains(lines)) return;
          const from = thread.scrollHeight - thread.scrollTop;
          lines.prepend(...p.lines.map(row));
          if (!lines.childElementCount) lines.append(empty('No messages yet'));
          thread.scrollTop = first === undefined ? thread.scrollHeight : thread.scrollHeight - from; // (older lines come in above: what you read stays where it is)
          first = p.lines[0]?.at ?? first; more.hidden = !p.more;
        } catch (e) { lines.append(empty((e as Error).message)); }
        more.disabled = false;
      };
      more.onclick = () => void load();
      await load();
    };
    wrap.append(list, thread);
    body.replaceChildren(wrap);
    if (matchMedia('(min-width: 760px)').matches) void open(r.chats[0].with, items[0]);
  };

  const showMatches = () => {
    if (!r.matches.length) { body.replaceChildren(empty('No matches yet.')); return; }
    body.replaceChildren(el('p', 'hint rv-note', 'Replays are kept for a week; the ones from before this report stay until it is done. Look for answers that are always fast and never wrong.'), ...r.matches.map((m) => {
      const li = el('div', `rv-match ${m.outcome}`);
      const who = el('div', 'rv-mw');
      const top = el('b'); top.append(el('span', 'rv-res', m.outcome === 'win' ? 'VICTORY' : m.outcome === 'loss' ? 'DEFEAT' : 'DRAW'), ' ', el('span', '', MODE_LABEL[m.mode] ?? m.mode));
      const vs = el('small'); vs.append(said('span', '', m.opponents.map((o) => o.name).join(', ')), ' · ', dateTime(m.at));
      who.append(top, vs);
      const nums = el('div', 'rv-nums');
      const num = (v: string, label: string) => { const s = el('span'); s.append(el('b', '', v), el('small', '', label)); return s; };
      nums.append(num(m.accuracy === null ? '-' : `${Math.round(m.accuracy * 100)}%`, 'accuracy'), num(m.avgMs === null ? '-' : `${(m.avgMs / 1000).toFixed(1)} ${tr('sec')}`, 'per answer'), num(String(m.correct), 'correct'));
      const go = el('button', 'pill primary', m.replay ? 'Watch' : 'No replay'); go.type = 'button'; go.disabled = !m.replay;
      go.onclick = async () => {
        go.disabled = true;
        resume = { id, tab: 'matches' };
        if (await watch(m.replay!, t.id)) d.close(); else { resume = null; go.disabled = false; }
      };
      li.append(modeBadge(m.mode), who, nums, go);
      return li;
    }));
  };

  const show = (k: Tab) => {
    for (const [x, b] of btns) b.setAttribute('aria-selected', String(x === k));
    body.dataset.view = k; body.scrollTop = 0;
    (k === 'then' ? showThen : k === 'chats' ? showChats : showMatches)();
  };

  // what to do about it
  const acts = el('div', 'fb-actions rv-acts');
  const ban = el('button', t.banned ? 'pill' : 'pill danger', t.banned ? 'Unban' : 'Ban'); ban.type = 'button'; ban.hidden = t.admin;
  ban.onclick = async () => {
    if (!t.banned && !(await confirmBox('Ban this player?', 'They are signed out at once and can’t sign in again until you unban them.', 'Ban', 'Cancel'))) return;
    ban.disabled = true;
    try {
      t.banned = (await api.setBanned(t.id, !t.banned)).user.banned;
      ban.textContent = t.banned ? 'Unban' : 'Ban'; ban.className = t.banned ? 'pill' : 'pill danger'; banned.hidden = !t.banned;
    } catch (e) { toast((e as Error).message, 5000); }
    ban.disabled = false;
  };
  const done = el('button', 'big', r.done ? 'Reopen' : 'Mark as checked'); done.type = 'button';
  done.onclick = async () => {
    done.disabled = true;
    try { await api.inboxDone(id, !r.done); changed(); d.close(); } catch (e) { done.disabled = false; toast((e as Error).message, 5000); }
  };
  acts.append(ban, done);

  d.append(title, facts, about, tabs, body, acts);
  document.body.append(d);
  show(tab);
  d.showModal();
}
