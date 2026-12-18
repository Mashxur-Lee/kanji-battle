// The day's tasks and the streak. 0.9.9.9.9.9 (round 14, the owner: "make around 7-8 tasks … each gives a different amount of points, and
// completing all of them should give around 200 points, but to get max rewards you need only 100. there will be milestones at 25, 50, 75
// and 100 … the dailies will be on a fire icon, give the dailies a proper UI like in wuthering waves' daily tasks"): eight tasks, a bar
// with four rewards to take, 25 points keep the streak. The window opens from the flame by your name, and when you log in (unless you
// tick "don't show again"). (0.9.9.3-0.9.9.9.9.9 round 13: three tasks, all of them for the day to count.)

import { kanjiNumber } from '../shared/kanjinum';
import { FLAME_WEEKS, flameOf, weekStart } from '../shared/flames';
import { addRewards, DAY_MAX, dayPoints, MILESTONES, openMilestones, STREAK_AT, type DailyTaskState } from '../shared/gacha';
import { api, type Profile } from './api';
import { tr } from './i18n';
import { num, purseIcon, purseIn, rewardNodes, toastError } from './purse';
import * as audio from './audio';
import * as ui from './ui';
import { celebrateMoment } from './achievements';

const $ = ui.$;
const NEVER = 'kb:tasksNoticeOff';
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* private mode */ } },
};
const ICON: Record<string, string> = { learn: '学', practice: '問', daily: '日', grammar: '法', online: '戦', boss: '竜', song: '歌', win: '勝' };
/** what each task's "Go" button opens (set by main.ts); `battle` (0.9.9.9.6.9): a battle against the AI */
export const taskActions: Partial<Record<string, () => void>> = {};
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/**
 * 0.9.9.9.9.9 (round 5, the owner: "when you do all the tasks pop up notification appears only when you go back to main menu"):
 * a task may have just been done where no profile comes back (the daily challenge, a grammar lesson) - the profile is
 * fetched again at once (main.ts), so the day kept shows its moment there and then
 */
export const tasksChanged = { cb: () => {} };
/** (round 5, the owner: "after completing if you go offline mode and go online mode again it shows the daily streak pop up
 *  notification again"): the day an account's moment was shown - once a day, whatever profile comes next */
const MOMENT = 'kb:streakMoment';
let last: Profile | null = null;
let lastWho = '';
let shownThisVisit = false;
// (0.9.9.9.5's folding banner went in round 18 of 0.9.9.9.9.8, with the banner)

const pointsOf = (p: Profile) => dayPoints(p.tasks ?? []);
/** the day counts for the streak */
const kept = (p: Profile) => pointsOf(p) >= STREAK_AT;
const toTake = (p: Profile) => openMilestones(pointsOf(p), purseIn(p).claimed);

// ── 0.9.9.9.6.2: the streak flame — the player's own 30 weekly flames (public/flames/week-NN.webp) ─────────────
// The fire changes every week (7 streak days): six shapes — classic, sparks, hitodama, arcane, blaze, trident — and
// then the next colour — orange, red, blue, green, purple. Week 1 is orange classic … week 30 purple trident, and it
// stays there. No streak: the grey flame. The day count stays on it, in kanji (with the plain number at its foot).
/**
 * The streak emblem. `lit`: today's tasks are done (dim until then — still yours until midnight).
 * Size by CSS (.sf's width in its container; everything inside scales with it).
 */
// 0.9.9.9.6.3: phones get a lighter copy of the moving flame (smaller, half the frames — the full one was the menu's
// biggest single cost there), and the small previews a still picture
const PHONE = matchMedia('(pointer: coarse)').matches;
// 0.9.9.9.9.8 (round 9, the owner: "the fire streaks have low fps animation"): the moving flames remade with twice the frames
// (40 fps; scripts/streak-flames.mjs), phones' too (they had half — 8-10 fps); `?f=2`: a new address (browsers keep them a week)
// (round 10: ?f=3 — the ?f=2 ones came out on black, and browsers keep them a week)
const FLAMES_V = '?f=3';
const flameSrc = (src: string, still: boolean) => (still ? src.replace('/flames/', '/flames/s/').replace(/\.webp$/, '.png') : (PHONE ? src.replace('/flames/', '/flames/m/') : src) + FLAMES_V);
export function streakFlame(n: number, lit: boolean, still = false): HTMLElement {
  const fl = flameOf(n);
  const k = kanjiNumber(n);
  const box = document.createElement('span');
  box.className = `sf sf2 s-${fl.shape}${fl.colour ? ` c-${fl.colour}` : ' lost'}${lit ? ' lit' : ''} k${Math.min(5, [...k].length)}`;
  box.style.setProperty('--fc', fl.hex);
  box.title = fl.week ? `${tr(fl.name)} · ${tr(`week ${fl.week}`)} · ${tr(`${n} days`)}` : tr('No streak yet - do today\'s tasks to light the flame');
  const img = document.createElement('img');
  img.className = 'sf-img'; img.src = flameSrc(fl.src, still); img.alt = ''; img.decoding = 'async'; img.draggable = false;
  const kan = document.createElement('b');
  kan.className = 'sf-k'; kan.lang = 'ja'; kan.textContent = k; kan.setAttribute('aria-hidden', 'true');
  const num = document.createElement('i');
  num.className = 'sf-n';
  num.textContent = String(n);
  box.append(img, kan, num);
  return box;
}

/** The flame by your name, the profile card line and the open streak window; called on every profile update. */
let wasAll: boolean | null = null;
export function renderTasks(p: Profile, who = lastWho) {
  last = p; lastWho = who;
  const tasks = p.tasks ?? [];
  if (!tasks.length) return;
  const all = kept(p), points = pointsOf(p);
  const moment = `${who}|${localDay()}`;
  const justDone = wasAll === false && all && store.get(MOMENT) !== moment;
  if (all) store.set(MOMENT, moment); // (kept already when the game opened: no moment later either)
  // just finished the last task: 0.9.9.9.9.6 — a moment like an achievement's (the flame bursting, the day count), not a
  // line of text at the top ("it should show like an achievement, in a cool way with the flame animation and day")
  if (justDone) {
    const days = p.streak ?? 0;
    celebrateMoment((box) => {
      box.style.setProperty('--ac', flameOf(days).hex);
      const rays = document.createElement('div'); rays.className = 'ach-rays';
      const fl = streakFlame(days, true); fl.classList.add('burst', 'sk-flame');
      const txt = document.createElement('div'); txt.className = 'ach-text';
      const k = document.createElement('small'); k.textContent = tr('Daily streak kept!');
      const n = document.createElement('b'); n.textContent = tr(`Day ${days}`);
      const h = document.createElement('span'); h.textContent = tr('Your key is waiting in the daily tasks');
      txt.append(k, n, h);
      box.append(rays, fl, txt);
      box.classList.add('streak-moment');
      setTimeout(() => box.classList.remove('streak-moment'), 4300);
    });
  }
  wasAll = all;
  // 0.9.9.9.9.8 (round 18, the owner: "if you dont have the daily streaks done, remove the orange one with required tasks and just
  // leave the gray one near the profile, and when pressed, it should show and orange's menu, Where it shows your best streaks flame
  // preview, and the next flame's preview"): no banner on the menu any more — the flame by your name is the way in, and the window
  // it opens has the tasks, the Today button and both flames
  const top = $('streakTopBtn');
  // (round 13, the owner: "just big fire emoji itself without anything"): the flame alone, bigger — no box, no number (the number
  // is in its name for a screen reader, and in the window it opens). (round 14: the moving flame, with its kanji — made again
  // only when it changes: a profile update would start its fire over)
  // (round 16): beside your name, there every day — lit once the day is kept. (round 18, the owner: "the gray dying streak near
  // the profile is weird, so maybe just use the orange window's gray streak"): until then the banner's own flame, moving and
  // greyed (it was a still grey picture flickering slowly)
  top.hidden = false;
  const key = `${p.streak ?? 0}${all ? ' lit' : ''}`;
  if (top.dataset.n !== key || !top.querySelector('.st-flame')) {
    const flame = streakFlame(p.streak ?? 0, all);
    flame.classList.add('st-flame');
    if (justDone) flame.classList.add('burst');
    top.replaceChildren(flame);
    top.dataset.n = key;
  }
  top.style.setProperty('--fc', flameOf(p.streak ?? 0).hex);
  const topName = `${tr('Daily streak')}: ${tr(`${p.streak ?? 0} days`)}${all ? '' : ` - ${tr('not kept today yet')}`}`;
  top.classList.toggle('gift', toTake(p).length > 0); // (round 14: a reward to take)
  top.setAttribute('aria-label', topName); top.title = topName;
  $('ppTasks').textContent = `${tr('Today\'s tasks')}: ${Math.min(points, DAY_MAX)}/${DAY_MAX} ›`;
  if (!$<HTMLDialogElement>('tasksDialog').open) return;
  fill(p);
}

const mk = (tag: string, cls = '', text: string | number = '') => Object.assign(document.createElement(tag), { className: cls, textContent: String(text) });
/** hours and minutes to the next day's tasks (they follow your own clock) */
function resetIn(): string {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), m = Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60_000));
  return tr(m < 60 ? `New tasks in ${m} min` : `New tasks in ${Math.floor(m / 60)} h ${m % 60} min`);
}
let claiming = false;
async function take(at?: number) {
  if (claiming || !last) return;
  claiming = true;
  try {
    const r = await api.claimDaily(at);
    audio.sfx.heal();
    onClaim(r.profile);
    for (const n of document.querySelectorAll<HTMLElement>(at === undefined ? '#tasksTop .dt-ms.got' : `#tasksTop .dt-ms[data-at="${at}"]`)) n.classList.add('pop');
  } catch (e) { toastError(e); }
  claiming = false;
}
let onClaim: (p: Profile) => void = () => {};
/** main.ts: the profile after a reward */
export function onTaskClaim(fn: (p: Profile) => void) { onClaim = fn; }

function fill(p: Profile) {
  const tasks = p.tasks ?? [], pu = purseIn(p), points = pointsOf(p), shown = Math.min(points, DAY_MAX), open = toTake(p);
  // what you have, and when the next ones come
  const have = mk('div', 'dt-have');
  have.append(mk('span', 'dt-reset', resetIn()), purseIcon('key'), mk('b', '', num(pu.keys)), purseIcon('coin'), mk('b', '', num(pu.coins)));
  $('tasksHave').replaceChildren(...have.childNodes);
  // the bar: today's points, and the four rewards on it
  const top = $('tasksTop'), n = mk('div', 'dt-points');
  n.append(mk('b', '', shown), mk('span', '', `/ ${DAY_MAX}`), mk('small', '', tr('points today')));
  const bar = mk('div', 'dt-bar'), fl = mk('i', 'dt-fill');
  const was = Number(top.dataset.p ?? shown);
  bar.style.setProperty('--p', String(was / DAY_MAX));
  requestAnimationFrame(() => bar.style.setProperty('--p', String(shown / DAY_MAX)));
  top.dataset.p = String(shown);
  bar.append(fl);
  for (const m of MILESTONES) {
    const got = pu.claimed.includes(m.at), can = open.includes(m);
    const b = mk('button', `dt-ms${got ? ' got' : can ? ' can' : ''}`) as HTMLButtonElement;
    b.type = 'button'; b.dataset.at = String(m.at); b.style.setProperty('--x', String(m.at / DAY_MAX));
    const box = mk('span', 'dt-gift'); box.append(...rewardNodes(m.reward));
    b.append(box, mk('span', 'dt-at', m.at), mk('span', 'dt-say', tr(got ? 'Taken ✓' : can ? 'Claim' : m.at === STREAK_AT ? 'Keeps the streak' : '')));
    b.disabled = !can;
    b.onclick = () => void take(m.at);
    bar.append(b);
  }
  const all = mk('button', 'big dt-all', tr('Claim all')) as HTMLButtonElement;
  all.type = 'button'; all.hidden = open.length < 2; all.onclick = () => void take();
  const sum = addRewards(open.map((m) => m.reward));
  all.title = [sum.keys ? tr(`${sum.keys} keys`) : '', sum.xp ? `${sum.xp} XP` : '', sum.coins ? tr(`${sum.coins} coins`) : ''].filter(Boolean).join(', ');
  top.replaceChildren(n, bar, all);
  // the tasks: the ones still to do first
  const isDone = (t: DailyTaskState) => t.value >= t.target;
  $('tasksList').replaceChildren(...[...tasks].sort((a, b) => Number(isDone(a)) - Number(isDone(b))).map((t) => {
    const li = mk('li', isDone(t) ? 'ok' : ''), ok = isDone(t);
    const ic = mk('span', 'tk-ic', ICON[t.id] ?? '・'); ic.lang = 'ja';
    const body = mk('span', 'tk-body');
    body.append(mk('span', 'tk-label', tr(t.label)));
    if (t.target > 1) { const pr = mk('span', 'tk-prog'), i = mk('i'); pr.style.setProperty('--p', String(Math.min(1, t.value / t.target))); pr.append(i, mk('small', '', `${Math.min(t.value, t.target)}/${t.target}`)); body.append(pr); }
    const pts = mk('span', 'tk-pts', `+${t.points}`); pts.title = tr(`${t.points} points`);
    li.append(ic, body, pts);
    const go = taskActions[t.id];
    if (ok) li.append(mk('span', 'tk-done', tr('Done ✓')));
    else if (go) {
      const b = mk('button', 'pill tk-go', tr('Go')) as HTMLButtonElement; b.type = 'button';
      b.onclick = () => { $<HTMLDialogElement>('tasksDialog').close(); go(); };
      li.append(b);
    }
    return li;
  }));
  // the streak: its flame and days, the best one, the next flame
  const streak = p.streak ?? 0, f = flameOf(streak), best = Math.max(p.bestStreak ?? 0, streak);
  const days = mk('div', 'dt-days'); days.style.setProperty('--fc', f.hex);
  days.append(mk('b', '', tr(`${streak} ${streak === 1 ? 'day' : 'days'} in a row`)), mk('span', '', kept(p) ? tr('Kept today') : tr(`${STREAK_AT - points} more points keep it today`)));
  const bits: HTMLElement[] = [streakFlame(streak, kept(p)), days];
  const bit = (label: string, value: string, pic?: HTMLElement) => { const d = mk('div', 'dt-bit'); if (pic) d.append(pic); const t = mk('span'); t.append(mk('small', '', label), mk('b', '', value)); d.append(t); return d; };
  bits.push(bit(tr('Best streak'), tr(`${best} ${best === 1 ? 'day' : 'days'}`)));
  const nextWeek = f.week < FLAME_WEEKS ? f.week + 1 : 0;
  if (nextWeek) { const at = weekStart(nextWeek), left = at - streak; bits.push(bit(tr('Next flame'), tr(`in ${left} ${left === 1 ? 'day' : 'days'}`), streakFlame(at, true, true))); }
  $('tasksStreak').replaceChildren(...bits);
}

let clock = 0;
export function openTasks() {
  if (!last) return;
  fill(last);
  $<HTMLInputElement>('tasksNever').checked = store.get(NEVER) === '1';
  const d = $<HTMLDialogElement>('tasksDialog');
  if (!d.open) d.showModal();
  clearInterval(clock);
  clock = window.setInterval(() => { if (!d.open) return clearInterval(clock); const r = $('tasksHave').querySelector('.dt-reset'); if (r) r.textContent = resetIn(); }, 20_000);
}

/** At login: once per visit, unless switched off or the day is kept and every reward of it taken. */
export function tasksAtLogin(p: Profile) {
  if (shownThisVisit || store.get(NEVER) === '1' || !(p.tasks ?? []).length || (kept(p) && !toTake(p).length)) return;
  shownThisVisit = true;
  last = p;
  openTasks();
}

export function initTasks() {
  // (screenshots of every streak colour: the harness draws the banner itself — only with this local flag)
  if (store.get('kb:debugui') === '1') (window as unknown as { __kwRenderTasks: typeof renderTasks }).__kwRenderTasks = (p) => { wasAll = null; renderTasks(p); };
  $('streakTopBtn').onclick = openTasks; // (round 12; round 18: the only way in from the menu — the banner went)
  $('ppTasks').onclick = () => { $('profilePop').hidden = true; openTasks(); };
  $<HTMLInputElement>('tasksNever').onchange = (e) => store.set(NEVER, (e.target as HTMLInputElement).checked ? '1' : '');
}

// 0.9.9.9.5.4: the profile cards (yours and your friends') show the streak flames too
ui.useStreakFlame(streakFlame);
