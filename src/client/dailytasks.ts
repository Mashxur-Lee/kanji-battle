// The daily streak (0.9.9.3): a day counts once the tasks are done — study 10 spells, a JLPT quiz or a reading
// passage (one task since 0.9.9.7.1), and the daily challenge. Shown when you log in (unless you tick "don't show again"), from the menu,
// and in your profile card.

import { kanjiNumber } from '../shared/kanjinum';
import { FLAME_WEEKS, flameOf, weekStart } from '../shared/flames';
import type { Profile } from './api';
import { tr } from './i18n';
import * as ui from './ui';
import { celebrateMoment } from './achievements';

const $ = ui.$;
const NEVER = 'kb:tasksNoticeOff';
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* private mode */ } },
};
const ICON: Record<string, string> = { learn: '学', practice: '問', daily: '日', grammar: '法' };
/** what each task's "Go" button opens (set by main.ts); `battle` (0.9.9.9.6.9): a battle against the AI */
export const taskActions: Partial<Record<string, () => void>> = {};
// ── 0.9.9.9.6.9: "Today" — one button that takes you through the day: the streak tasks in order, then one battle.
// Each press opens the next thing still to do; coming back to the menu, the button says what's next.
const BATTLE_DAY = 'kb:todayBattle';
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** a battle finished today (main.ts, at the end of a game) */
export function noteBattle() { store.set(BATTLE_DAY, localDay()); if (last) renderTasks(last, lastWho); }
/**
 * 0.9.9.9.9.9 (round 5, the owner: "when you do all the tasks pop up notification appears only when you go back to main menu"):
 * a task may have just been done where no profile comes back (the daily challenge, a grammar lesson) - the profile is
 * fetched again at once (main.ts), so the day kept shows its moment there and then
 */
export const tasksChanged = { cb: () => {} };
/** (round 5, the owner: "after completing if you go offline mode and go online mode again it shows the daily streak pop up
 *  notification again"): the day an account's moment was shown - once a day, whatever profile comes next */
const MOMENT = 'kb:streakMoment';
// (0.9.9.9.9.6: the streak's two tasks only — a battle isn't one, and "Next today: a battle" said it was)
const TODAY_ORDER = ['practice', 'grammar', 'daily'] as const;
const NEXT_LABEL: Record<string, string> = { learn: 'Study', practice: 'A quiz', daily: 'Daily challenge', battle: 'A battle', grammar: 'A grammar lesson' };
/** the next step of today, or null when all of it is done */
export function todayNext(p: Profile): { id: string; label: string } | null {
  const tasks = p.tasks ?? [];
  for (const id of TODAY_ORDER) { const t = tasks.find((x) => x.id === id); if (t && t.value < t.target) return { id, label: NEXT_LABEL[id]! }; }
  return null;
}

let last: Profile | null = null;
let lastWho = '';
let shownThisVisit = false;
// (0.9.9.9.5's folding banner went in round 18 of 0.9.9.9.9.8, with the banner)

const doneCount = (p: Profile) => (p.tasks ?? []).filter((t) => t.value >= t.target).length;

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
  const n = doneCount(p), all = n === tasks.length;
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
      const h = document.createElement('span'); h.textContent = '+500 XP';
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
  top.setAttribute('aria-label', topName); top.title = topName;
  $('ppTasks').textContent = `${tr('Today’s streak tasks')}: ${n}/${tasks.length} ›`;
  if (!$<HTMLDialogElement>('tasksDialog').open) return;
  fill(p);
}

function fill(p: Profile) {
  const tasks = p.tasks ?? [];
  const n = doneCount(p), all = n === tasks.length;
  // 0.9.9.9.6.3: the flame, and beside it the days in a row and which flame it is (week N)
  const streak = p.streak ?? 0;
  const fl = flameOf(streak);
  const txt = document.createElement('div');
  txt.className = 'ts-txt';
  txt.append(
    Object.assign(document.createElement('b'), { className: 'ts-n', textContent: String(streak) }),
    Object.assign(document.createElement('span'), { className: 'ts-l', textContent: tr(streak === 1 ? 'day in a row' : 'days in a row') }),
    Object.assign(document.createElement('small'), { className: 'ts-f', textContent: fl.week ? `${tr(fl.name)} · ${tr(`week ${fl.week}`)}` : tr('No flame yet') }),
  );
  txt.style.setProperty('--fc', fl.hex);
  $('tasksStreak').replaceChildren(streakFlame(streak, all), txt);
  // (round 12) the stats: the best streak, and the next flame and how far it is. (round 18, the owner: "Where it shows your best
  // streaks flame preview, and the next flame's preview"): each with its flame — the one your best streak reached, and the next
  // one with its name, the days to it and a bar (it was on the banner)
  const mk = (tag: string, cls: string, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
  const card = (cls: string, pic: HTMLElement, lbl: string, name: string, sub: string, c: string) => {
    const d = mk('div', `ts-stat ts-flame ${cls}`);
    d.style.setProperty('--nc', c);
    pic.classList.add('tf-pic');
    const t = mk('span', 'tf-text');
    t.append(mk('small', 'tf-lbl', tr(lbl)), mk('b', 'tf-name', name), mk('span', 'tf-sub', sub));
    d.append(pic, t);
    return d;
  };
  const best = Math.max(p.bestStreak ?? 0, streak), bf = flameOf(best);
  const stats = [card('ts-best', streakFlame(best, best > 0), 'Best streak', tr(`${best} ${best === 1 ? 'day' : 'days'}`), bf.week ? tr(bf.name) : tr('No flame yet'), bf.hex)];
  const nextWeek = fl.week < FLAME_WEEKS ? fl.week + 1 : 0;
  if (nextWeek) {
    const at = weekStart(nextWeek), nx = flameOf(at), left = at - streak, from = fl.week ? weekStart(fl.week) - 1 : 0;
    const c = card('ts-next', streakFlame(at, true), 'Next flame', tr(nx.name), tr(`in ${left} ${left === 1 ? 'day' : 'days'}`), nx.hex);
    c.style.setProperty('--np', `${Math.round(((streak - from) / Math.max(1, at - from)) * 100)}%`);
    c.append(Object.assign(mk('span', 'tn-bar'), { innerHTML: '<i></i>' }));
    stats.push(c);
  } else stats.push(card('ts-next', streakFlame(streak, true), 'Your flame', tr(fl.name), tr('The last flame - the highest'), fl.hex));
  $('tasksStats').replaceChildren(...stats);
  $('tasksTitle').textContent = tr(all ? 'Streak kept today - well done!' : 'Keep your daily streak');
  $('tasksList').replaceChildren(...tasks.map((t) => {
    const li = document.createElement('li');
    const ok = t.value >= t.target;
    li.className = ok ? 'ok' : '';
    const ic = Object.assign(document.createElement('span'), { className: 'tk-ic', textContent: ok ? '✓' : ICON[t.id] ?? '•' });
    ic.lang = 'ja';
    const label = Object.assign(document.createElement('span'), { className: 'tk-label', textContent: tr(t.label) });
    const prog = Object.assign(document.createElement('span'), { className: 'tk-prog', textContent: `${t.value}/${t.target}` });
    li.append(ic, label, prog);
    const go = taskActions[t.id];
    if (!ok && go) {
      const b = Object.assign(document.createElement('button'), { className: 'pill', textContent: tr('Go'), type: 'button' });
      b.onclick = () => { $<HTMLDialogElement>('tasksDialog').close(); go(); };
      li.append(b);
    }
    return li;
  }));
  // (round 18) Today — the next step in one press (0.9.9.9.6.9; it was on the banner): gone once the day is kept
  const next = todayNext(p);
  const today = $<HTMLButtonElement>('tasksToday');
  today.hidden = !next;
  if (next) {
    today.replaceChildren(mk('small', 'tg-lbl', tr(n ? 'Next today' : 'Play today')), mk('b', 'tg-what', tr(next.label)), mk('span', 'tg-n', `${n}/${tasks.length}`));
    today.title = tr('Today, in one go: a quiz and the daily challenge');
  }
}

export function openTasks() {
  if (!last) return;
  fill(last);
  $<HTMLInputElement>('tasksNever').checked = store.get(NEVER) === '1';
  const d = $<HTMLDialogElement>('tasksDialog');
  if (!d.open) d.showModal();
}

/** At login: once per visit, unless switched off or today's tasks are all done. */
export function tasksAtLogin(p: Profile) {
  if (shownThisVisit || store.get(NEVER) === '1' || !(p.tasks ?? []).length || doneCount(p) === (p.tasks ?? []).length) return;
  shownThisVisit = true;
  last = p;
  openTasks();
}

export function initTasks() {
  // (screenshots of every streak colour: the harness draws the banner itself — only with this local flag)
  if (store.get('kb:debugui') === '1') (window as unknown as { __kwRenderTasks: typeof renderTasks }).__kwRenderTasks = (p) => { wasAll = null; renderTasks(p); };
  $('streakTopBtn').onclick = openTasks; // (round 12; round 18: the only way in from the menu — the banner went)
  $('tasksToday').onclick = () => { const nx = last && todayNext(last); if (!nx) return; $<HTMLDialogElement>('tasksDialog').close(); (taskActions[nx.id] ?? taskActions.learn)?.(); };
  $('ppTasks').onclick = () => { $('profilePop').hidden = true; openTasks(); };
  $('tasksOk').onclick = () => $<HTMLDialogElement>('tasksDialog').close();
  $<HTMLInputElement>('tasksNever').onchange = (e) => store.set(NEVER, (e.target as HTMLInputElement).checked ? '1' : '');
}

// 0.9.9.9.5.4: the profile cards (yours and your friends') show the streak flames too
ui.useStreakFlame(streakFlame);
