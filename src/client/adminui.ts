// Admin: Inbox (players' bug reports and suggestions, and the game's own errors) and Stats (new players,
// daily active players, how many come back on day 1 / day 7, the tutorial funnel, games per mode).

import { openInbox } from './inbox';
import { api, type AdminAi, type AdminReport, type AdminStats, type Profile } from './api';
import { tr } from './i18n';
import { confirmBox, dateTime, toast } from './ui';
import { purseIcon } from './purse';
import * as ui from './ui';
import { openReview, resumeReview } from './review';

const $ = ui.$;
const el = (tag: string, cls = '', text?: string | number) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
};

export type AdminTab = 'users' | 'ai' | 'inbox' | 'stats';
let tab: AdminTab = 'users';
let reports: AdminReport[] = [];
export const adminTab = () => tab;

export function setAdminTab(t: AdminTab) {
  tab = t;
  for (const b of document.querySelectorAll<HTMLElement>('#adminTabs [data-atab]')) b.classList.toggle('on', b.dataset.atab === t);
  $('adminUsers').hidden = t !== 'users';
  $('adminInbox').hidden = t !== 'inbox';
  $('adminStats').hidden = t !== 'stats';
  $('adminAi').hidden = t !== 'ai';
  if (t === 'ai') void loadAi();
  if (t === 'inbox') void loadInbox();
  if (t === 'stats') void loadStats();
}

/**
 * 0.9.9.9.9.8 (round 8, the owner: "give the admin right to turn AIs off and on, instead of ban … a separate similar panel for
 * AIs only, so that they dont get messy with real users"): the AI players, each with a switch — and all of them at once
 */
async function loadAi(list?: AdminAi[]) {
  const box = $('adminAi');
  if (!list) { if (!box.childElementCount) box.replaceChildren(el('p', 'hint', tr('Loading…'))); try { list = (await api.adminAi()).ai; } catch (e) { box.replaceChildren(el('p', 'hint', (e as Error).message)); return; } }
  const on = list.filter((a) => !a.off), online = on.filter((a) => a.online).length;
  const head = el('div', 'aia-head');
  head.append(el('p', 'sub', tr('{on} of {n} on · {online} online now').replace('{on}', String(on.length)).replace('{n}', String(list.length)).replace('{online}', String(online))));
  const all = el('div', 'aia-all');
  const allBtn = (off: boolean) => {
    const b = el('button', 'pill' + (off ? ' danger' : ' primary'), tr(off ? 'Turn all off' : 'Turn all on')) as HTMLButtonElement;
    b.onclick = async () => {
      if (off && !(await confirmBox(tr('Turn every AI player off?'), tr('They go offline: no queue games, no Daily, no answers to friend requests. Their accounts stay.'), tr('Turn all off'), tr('Cancel')))) return;
      b.disabled = true;
      try { await loadAi((await api.adminAiOff('all', off)).ai); } catch (e) { ui.toast((e as Error).message); b.disabled = false; }
    };
    return b;
  };
  all.append(allBtn(false), allBtn(true));
  head.append(all);
  const hh = (h: Array<[number, number]>) => h.map(([s, l]) => `${String(s).padStart(2, '0')}:00-${String((s + l) % 24).padStart(2, '0')}:00`).join(', ');
  const rows = list.map((a) => {
    const r = el('div', 'aia-row' + (a.off ? ' off' : '') + (a.online && !a.off ? ' online' : ''));
    const who = el('div', 'aia-who');
    const name = el('b', '', a.name); name.append(ui.aiChip());
    who.append(name, el('small', '', `@${a.username} · ${tr('Lv')} ${a.level} · ${a.skill} · ${a.modes.join(', ')}`), el('small', 'aia-hours', `${tr('Online (UTC)')}: ${hh(a.hours)}`));
    const st = el('span', 'aia-state', a.off ? tr('Turned off') : a.online ? (a.activity ? tr(a.activity) : tr('Online')) : tr('Offline'));
    const sw = el('button', 'aia-switch' + (a.off ? '' : ' on'), '') as HTMLButtonElement;
    sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(!a.off)); sw.title = tr(a.off ? 'Turn on' : 'Turn off'); sw.setAttribute('aria-label', `${a.name}: ${sw.title}`);
    sw.onclick = async () => { sw.disabled = true; try { await loadAi((await api.adminAiOff(a.id, !a.off)).ai); } catch (e) { ui.toast((e as Error).message); sw.disabled = false; } };
    r.append(who, st, sw);
    return r;
  });
  box.replaceChildren(head, el('p', 'hint', tr('AI players carry an "AI" tag everywhere, play only friendly games and never write. Turned off, one goes offline and stays out of the queue.')), ...rows);
}

/** The number of open (not done) player reports — the badge on the Inbox tab. */
export async function refreshInboxBadge() {
  try { reports = (await api.inbox()).reports; } catch { return; }
  const open = reports.filter((r) => !r.done && r.kind !== 'error').length;
  for (const id of ['inboxBadge', 'adminBadge']) { $(id).hidden = open === 0; $(id).textContent = String(open); }
}

async function loadInbox() {
  await refreshInboxBadge();
  renderInbox();
}

/** 0.9.9.9.9.9 (round 13): a report's replay was watched to the end or left - the report again */
export function backToReport() { setAdminTab('inbox'); resumeReview(() => void loadInbox()); }

const KIND_LABEL: Record<AdminReport['kind'], string> = { bug: 'Bug report', suggestion: 'Suggestion', error: 'Error', report: 'Player report' }; // (0.9.9.9.7.4: + reports)
function renderInbox() {
  const kind = document.querySelector<HTMLInputElement>('input[name="inboxKind"]:checked')?.value ?? 'all';
  const showDone = $<HTMLInputElement>('inboxShowDone').checked;
  const list = reports.filter((r) => (kind === 'all' || r.kind === kind) && (showDone || !r.done));
  $('inboxList').replaceChildren(...(list.length ? list.map((r) => {
    const card = el('article', `inbox-item k-${r.kind}${r.done ? ' done' : ''}`);
    const head = el('div', 'ii-head');
    head.append(el('span', `ii-kind k-${r.kind}`, KIND_LABEL[r.kind]), el('b', '', r.username || (r.kind === 'error' ? 'game' : '?')), el('small', 'hint', dateTime(r.at)));
    // 0.9.9.9.5: the same error again is counted here (the latest time and details shown)
    if ((r.count ?? 1) > 1) head.append(el('span', 'ii-count', `×${r.count}`));
    const done = el('button', 'pill', r.done ? 'Reopen' : '✓ Done') as HTMLButtonElement;
    done.onclick = async () => { await api.inboxDone(r.id, !r.done); r.done = !r.done; renderInbox(); void refreshInboxBadge(); };
    const del = el('button', 'pill danger', 'Delete') as HTMLButtonElement;
    del.onclick = async () => {
      if (!(await confirmBox('Delete this report?', 'It is removed for good.', 'Delete', 'Keep'))) return; // (0.9.9.9.9.8 round 6)
      await api.inboxDelete(r.id); reports = reports.filter((x) => x.id !== r.id); renderInbox(); void refreshInboxBadge(); };
    head.append(el('span', 'ii-sp'));
    // 0.9.9.9.9.9 (round 13): a report about a player - their chats and replays, to see if it is true
    if (r.kind === 'report') {
      const check = el('button', 'pill primary', 'Check') as HTMLButtonElement;
      check.onclick = async () => { check.disabled = true; await openReview(r.id, () => void loadInbox()); check.disabled = false; };
      head.append(check);
    }
    // 0.9.9.9.6: answer the player — in their conversation with the team (Messages)
    if (r.userId && r.kind !== 'error') {
      const reply = el('button', r.kind === 'report' ? 'pill' : 'pill primary', 'Reply') as HTMLButtonElement;
      const uid = r.userId;
      reply.onclick = () => void openInbox(uid, true, r.text); // (0.9.9.9.6.1: quoting what they wrote)
      head.append(reply);
    }
    head.append(done, del);
    const text = el('p', 'ii-text', r.text);
    card.append(head, text);
    if (r.meta) { const m = el('details', 'ii-meta'); m.append(el('summary', '', 'Details'), el('pre', '', r.meta)); card.append(m); }
    return card;
  }) : [el('p', 'hint', 'Nothing here.')]));
}
for (const i of document.querySelectorAll<HTMLInputElement>('input[name="inboxKind"]')) {
  i.addEventListener('change', () => {
    for (const l of document.querySelectorAll('#adminInbox .inbox-filters .chip')) l.classList.toggle('on', !!l.querySelector('input:checked'));
    renderInbox();
  });
}
$('inboxShowDone').addEventListener('change', renderInbox);
for (const b of document.querySelectorAll<HTMLElement>('#adminTabs [data-atab]')) b.onclick = () => setAdminTab(b.dataset.atab as AdminTab);

// ── stats ───────────────────────────────────────────────────────────────────
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const FUNNEL_LABEL: Record<string, string> = {
  signup: 'Signed up', tutorial_start: 'Started the tutorial', tutorial_kana_yes: 'Knows hiragana', tutorial_kana_no: 'Hiragana beginner',
  tutorial_battle: 'Started the first battle', tutorial_done: 'Finished the tutorial', tutorial_skip: 'Skipped the tutorial',
};
async function loadStats() {
  const box = $('adminStats');
  box.replaceChildren(el('p', 'hint', 'Loading…'));
  let s: AdminStats;
  try { s = await api.adminStats(); } catch (e) { box.replaceChildren(el('p', 'error', (e as Error).message)); return; }
  const tiles = el('div', 'stat-tiles');
  const tile = (n: string | number, label: string, sub = '') => { const t = el('div', 'stat-tile'); t.append(el('b', '', n), el('span', '', label)); if (sub) t.append(el('small', 'hint', sub)); return t; };
  const today = s.daily[s.daily.length - 1];
  tiles.append(
    tile(s.onlineNow, 'online now'),
    tile(today?.active ?? 0, 'active today'),
    tile(s.players, 'accounts'),
    tile(pct(s.day1.returned, s.day1.players), 'back on day 1', `${s.day1.returned} of ${s.day1.players} (last 30 days)`),
    tile(pct(s.day7.returned, s.day7.players), 'back on day 7', `${s.day7.returned} of ${s.day7.players}`),
    tile(s.push?.on ? 'on' : 'off', 'phone push', s.push?.on ? `${s.push.phones} phones can get invites` : 'set FIREBASE_SERVICE_ACCOUNT on the server'),
  );
  // last 14 days: bars for active players, a dot count for sign-ups
  const max = Math.max(1, ...s.daily.map((d) => d.active));
  const chart = el('div', 'stat-chart');
  for (const d of s.daily) {
    const col = el('div', 'sc-col');
    const bar = el('i', 'sc-bar'); bar.style.height = `${(d.active / max) * 100}%`;
    col.title = `${d.day}: ${d.active} active, ${d.signups} new`;
    col.append(el('b', 'sc-n', d.active || ''), bar, el('span', 'sc-new', d.signups ? `+${d.signups}` : ''), el('small', '', d.day.slice(8)));
    chart.append(col);
  }
  const funnel = el('table', 'stat-table');
  const signups = s.funnel.find((f) => f.name === 'signup')?.players ?? 0;
  funnel.append(...s.funnel.map((f) => { const tr = el('tr'); tr.append(el('td', '', FUNNEL_LABEL[f.name] ?? f.name), el('td', 'num', f.players), el('td', 'num hint', pct(f.players, signups))); return tr; }));
  const modes = el('table', 'stat-table');
  const rows = Object.entries(s.modes);
  modes.append(...(rows.length ? rows.map(([m, v]) => { const tr = el('tr'); tr.append(el('td', '', m), el('td', 'num', `${v.started} started`), el('td', 'num', `${v.finished} finished`)); return tr; }) : [el('tr')]));
  box.replaceChildren(
    tiles,
    el('h3', '', 'Active players (bars) and new players (+n), last 14 days'), chart,
    el('div', 'stat-cols'),
  );
  const cols = box.lastElementChild!;
  const c1 = el('section'); c1.append(el('h3', '', 'Tutorial funnel (last 30 days)'), funnel);
  const c2 = el('section'); c2.append(el('h3', '', 'Games this week'), rows.length ? modes : el('p', 'hint', 'No games yet.'));
  cols.append(c1, c2);
  if (s.db) box.append(dbSection(s.db));
  box.append(selfTest());
}

/**
 * 0.9.9.9.9.9 (round 15, the owner: "i turned off the AIs, but the computes are still high"): how long the database has been awake since
 * the server started, and what woke it. Neon counts every minute awake, and it stays awake five minutes after each question.
 */
const WOKE: ReadonlyArray<readonly [RegExp, string]> = [
  [/\/api\/notify/, "A phone's reminder"], [/\/api\/(me|login|auth|guest|register|session)\b/, 'Somebody opened the game'], [/\/api\/admin/, 'An admin page'],
  [/\/api\/(word|kanji|dict|strokes|lock)/, 'A lock screen or the dictionary'], [/^(GET|POST|PUT|DELETE|PATCH) /, 'Something on a page'],
];
const wokeBy = (by: string) => WOKE.find(([re]) => re.test(by))?.[1] ?? by;
function dbSection(db: NonNullable<AdminStats['db']>) {
  const sec = el('section', 'st-db'), h = (ms: number) => Math.round(ms / 360_000) / 10;
  const up = Math.max(1, Date.now() - db.since), by = new Map<string, number>();
  for (const x of db.by) by.set(wokeBy(x.by), (by.get(wokeBy(x.by)) ?? 0) + x.n);
  sec.append(el('h3', '', 'Database since the last restart'),
    el('p', '', tr(`Awake ${h(db.awakeMs)} of ${h(up)} hours: about ${Math.round(db.awakeMs / 3_600_000 * 2.5) / 10} compute hours`)),
    el('p', 'hint', 'It falls asleep after five quiet minutes. What woke it, and how many times:'));
  const ul = el('ul');
  ul.append(...[...by].sort((a, b) => b[1] - a[1]).map(([what, n]) => { const li = el('li'); li.append(el('span', '', what), el('b', '', n)); return li; }));
  sec.append(ul);
  return sec;
}

/** 0.9.9.9.6.3: testing on your own account — set your streak (to see its flame), wipe your wins and losses */
function selfTest() {
  const sec = el('section', 'admin-self');
  sec.append(el('h3', '', 'Testing - your own account'));
  const row = el('div', 'admin-self-row');
  const inp = el('input') as HTMLInputElement;
  inp.type = 'number'; inp.min = '0'; inp.max = '3650'; inp.value = '20'; inp.className = 'admin-self-n';
  const set = el('button', 'pill', 'Set my streak') as HTMLButtonElement;
  const wipe = el('button', 'pill danger', 'Reset my wins & losses') as HTMLButtonElement;
  const note = el('span', 'hint', '');
  const run = async (b: { streak?: number; resetRecord?: boolean }, done: string) => {
    set.disabled = wipe.disabled = true;
    try { const r = await api.adminSelfTest(b); onSelfTest(r.profile); note.textContent = done; } catch (e) { note.textContent = (e as Error).message; }
    finally { set.disabled = wipe.disabled = false; }
  };
  set.onclick = () => void run({ streak: Number(inp.value) }, `Streak set to ${Number(inp.value)} days.`);
  wipe.onclick = () => void run({ resetRecord: true }, 'Wins and losses are 0 now.');
  row.append(inp, set, wipe, note);
  sec.append(row);
  // 0.9.9.9.9.9 (round 14, the owner: "make the admin give himself or send pulls to users as it is in a beta test stage")
  const gifts = el('div', 'admin-self-row');
  const mine = el('button', 'pill', 'Give keys or coins') as HTMLButtonElement;
  mine.onclick = () => void api.me().then((r) => giveDialog({ id: r.user.id, name: r.user.username }));
  gifts.append(mine, el('span', 'hint', 'One player: Give keys beside their name in Users.'));
  sec.append(gifts);
  return sec;
}
/** keys and coins for one player, or with the tick for everyone (round 15, the owner: "just make a tick for give keys window that says give to everybody") */
export function giveDialog(to: { id: string; name: string }, done: () => void = () => {}) {
  const d = document.createElement('dialog');
  d.className = 'friend-dialog give-dialog';
  const field = (icon: 'key' | 'coin', label: string, value: number) => {
    const w = el('label', 'gv-field'), i = el('input') as HTMLInputElement;
    i.type = 'number'; i.min = '0'; i.max = '100000'; i.value = String(value); i.inputMode = 'numeric';
    w.append(purseIcon(icon), el('span', '', tr(label)), i);
    return [w, i] as const;
  };
  const [kw, keys] = field('key', 'Keys', 10), [cw, coins] = field('coin', 'Coins', 0);
  const all = el('label', 'check gv-all'), tickAll = el('input') as HTMLInputElement, note = el('p', 'hint'), head = el('h3');
  tickAll.type = 'checkbox'; all.append(tickAll, el('span', '', tr('Give to everybody')));
  const say = () => {
    head.textContent = tickAll.checked ? tr('Give everyone keys or coins') : tr(`Give ${to.name} keys or coins`);
    note.textContent = tickAll.checked ? tr('Every account there is now gets this: players online right away, the others with their next visit.') : tr('It is in their purse once they press Collect.');
  };
  tickAll.onchange = say; say();
  const ok = el('button', 'big', tr('Give')) as HTMLButtonElement; ok.type = 'button';
  ok.onclick = async () => {
    ok.disabled = true;
    try {
      await api.grant(tickAll.checked ? null : to.id, Number(keys.value) || 0, Number(coins.value) || 0);
      d.close(); done();
      toast(tickAll.checked ? tr('Sent to everyone') : tr(`Sent to ${to.name}`));
    } catch (e) { ok.disabled = false; note.textContent = tr((e as Error).message); }
  };
  d.append(head, kw, cw, all, note, ok);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
let onSelfTest: (p: Profile) => void = () => {};
/** main.ts: what to do with the profile afterwards (the menu's banner, your card) */
export function onAdminSelfTest(fn: (p: Profile) => void) { onSelfTest = fn; }
