// 0.9.9.9.6: moving up a Daily challenge league is a moment — a screen of its own: the new league's crest with
// rays behind it, and what it brings (that league's border on your picture, and a character at N4, N3 and N2),
// each with its own Equip button. The daily page also shows what the next league brings.
import { BORDERS, STAFFS, type StaffDef } from '../shared/progress';
import { staffSvg } from './art2d';
import { api, type Profile } from './api';
import { markRewardsSeen } from './rewards';
import { tr } from './i18n';
import * as audio from './audio';
import * as ui from './ui';

function h(tag: string, cls = '', text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
export const LEAGUE_LABEL: Record<string, string> = { KANA: 'かな', N5: 'N5', N4: 'N4', N3: 'N3', N2: 'N2', N1: 'N1' };
const LEAGUE_TITLE: Record<string, string> = { KANA: 'Kana', N5: 'N5', N4: 'N4', N3: 'N3', N2: 'N2', N1: 'N1' };

/** what reaching this league brings */
export function leagueRewards(league: string) {
  const border = BORDERS.find((b) => b.league === league) ?? null;
  // 0.9.9.9.9.5: a sword for Kana, N5, N4, N3 and N2 (the characters come with levels now)
  const sword: StaffDef | null = STAFFS.find((s) => s.sword && s.league === league) ?? null;
  return { border, sword };
}

/** a league's crest: a round seal with its name (bigger and grander for the higher leagues) */
export function leagueCrest(league: string, cls = '') {
  const c = h('span', `lg-crest lg-${league.toLowerCase()} ${cls}`);
  const t = h('b', '', LEAGUE_LABEL[league] ?? league);
  t.lang = 'ja';
  c.append(h('i', 'lg-rays'), t);
  return c;
}

/** your picture in the league's border (or your initial) */
function borderPreview(p: Profile | null, border: string) {
  const d = h('div', `pp-pic big${p?.pic ? ' has-pic' : ''}${ui.borderCls(border)}`);
  if (p?.pic) { const img = ui.picEl(p.pic, 'pic fill'); if (img) d.append(img); } else d.textContent = (ui.myName() || '✦').slice(0, 1).toUpperCase();
  return d;
}

/** 0.9.9.9.6.2: the daily page — your league, big (crest, name), and the next one small under it with how to get
 * there and what it brings (the next league's big card made it look like the league you're in) */
export function leagueCard(current: string, next: string | undefined, promoteAt = 7, passed: readonly string[] = [], shield?: string | null): HTMLElement {
  const card = h('div', `lg-mine lg-${current.toLowerCase()}`);
  const head = h('div', 'lg-mine-head');
  const t = h('div', 'lg-mine-txt');
  t.append(h('small', 'lg-mine-k', tr('Your league')), h('b', 'lg-mine-n', tr(`${LEAGUE_TITLE[current] ?? current} league`)) /* (0.9.9.9.9.8 round 8: "Kana лига" in Russian) */);
  head.append(leagueCrest(current, 'mid'), t);
  // 0.9.9.9.9.9 (round 9): your League shield beside your league - held, or how to earn one (undefined: an older server)
  if (shield !== undefined) head.append(shieldChip(shield));
  card.append(head);
  // 0.9.9.9.6.4: what passing THIS league brings — 0.9.9.9.9.9 (round 7): a league's rewards come when you reach it again, so
  // what the next league brings (yours are yours already); before your first challenge, the Kana league's
  const target = !passed.includes(current) ? current : next && !passed.includes(next) ? next : null;
  const { border, sword } = target ? leagueRewards(target) : { border: null, sword: null };
  if (target && (border || sword)) {
    const pr = h('div', 'lg-pass');
    pr.append(h('span', 'lg-pass-how', target === current ? tr('Play your first challenge to get:') : tr(`Reach ${LEAGUE_TITLE[target] ?? target} - ${promoteAt}/10 or better - to get:`)));
    // (0.9.9.9.6.5: each reward big enough to see, with its name — it was a tiny circle in an empty box)
    const rw = h('span', 'lg-pass-rw');
    if (border) {
      const it = h('span', 'lg-pass-it');
      const d = h('span', `avatar lg-pass-av${ui.borderCls(border.id)}`, (ui.myName() || '✦').slice(0, 1).toUpperCase());
      it.append(d, h('b', '', tr(`${border.name} border`))); rw.append(it);
    }
    if (sword) {
      const it = h('span', 'lg-pass-it');
      const c = h('span', 'lg-pass-char lg-pass-sword'); c.innerHTML = staffSvg(sword.id);
      it.append(c, h('b', '', sword.name)); rw.append(it);
    }
    pr.append(rw);
    card.append(pr);
  }
  if (next) {
    const nx = h('div', 'lg-nx');
    const lbl = h('span', 'lg-nx-l');
    lbl.append(h('small', '', tr('Next')), leagueCrest(next, 'tiny'), h('b', '', LEAGUE_TITLE[next] ?? next));
    nx.append(lbl, h('span', 'lg-nx-how', tr(`Score ${promoteAt}/10 or better to move up`)));
    card.append(nx);
  } else card.append(h('p', 'lg-nx-top', tr('The highest league - stay on top!')));
  return card;
}

// ── 0.9.9.9.9.9 (round 9, the owner: "when you get promoted in daily challenge leagues, you should get a shield, that will save
// you from getting demoted ONCE, and a promotion should update the shield. Make a nice design, put somewhere visible and explain
// that to players"): the League shield - a heater shield of amethyst with a gold rim and 守 (to protect) on it. Held, it
// glows beside your league on the Daily page; not held, it's an outline that says how to earn one; tap it for the rules. Moving
// up shows it among your rewards; the day it saves you has a moment of its own, the shield cracking. ──
const SHIELD_PATH = 'M32 4 L56 11 C56 33 49 50 32 60 C15 50 8 33 8 11 Z';
/** the shield: 'on' held, 'off' not (an outline), 'broken' the day it saved you */
export function shieldSvg(state: 'on' | 'off' | 'broken' = 'on') {
  const id = `sh${Math.random().toString(36).slice(2, 7)}`;
  const wrap = h('span', `lg-shield-ic ${state}`);
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<svg viewBox="0 0 64 64" width="100%" height="100%">
    <defs><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b48cff"/><stop offset=".55" stop-color="#6d3fe0"/><stop offset="1" stop-color="#3b1d8f"/></linearGradient>
    <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".5" stop-color="#f2b33d"/><stop offset="1" stop-color="#b8741a"/></linearGradient></defs>
    <path class="sh-body" d="${SHIELD_PATH}" fill="url(#${id}f)" stroke="url(#${id}r)" stroke-width="3.2" stroke-linejoin="round"/>
    <path class="sh-shine" d="M32 9 L51 14.5 C51 22 49.5 28 47 33 C40 24 32 18 14 15.5 L13 14.5 Z" fill="#fff" opacity=".16"/>
    <text class="sh-k" x="32" y="40.5" text-anchor="middle" font-size="22" font-weight="700" fill="#fff">守</text>
    <path class="sh-crack" d="M33 5 L29 20 L36 27 L28 39 L34 47 L31 59" fill="none" stroke="#1a0c40" stroke-width="2.6" stroke-linejoin="round"/>
  </svg>`;
  return wrap;
}
/** the Daily page's shield, beside your league: held (and where it was earned), or how to get one - tap for the rules */
export function shieldChip(shield: string | null) {
  const on = !!shield;
  const b = h('button', `lg-shield${on ? ' on' : ''}`) as HTMLButtonElement;
  b.type = 'button';
  b.title = tr('League shield - what it does');
  const t = h('span', 'lg-shield-t');
  t.append(h('b', '', tr(on ? 'Shield ready' : 'No shield')), h('small', '', tr(on ? 'Saves you once from moving down' : 'Move up a league to earn one')));
  b.append(shieldSvg(on ? 'on' : 'off'), t);
  b.onclick = () => explainShield(on);
  return b;
}
/** what the shield does, in three lines */
export function explainShield(on: boolean) {
  const d = document.createElement('dialog');
  d.className = 'friend-dialog lg-shield-dlg';
  d.setAttribute('aria-label', tr('League shield'));
  const big = shieldSvg(on ? 'on' : 'off'); big.classList.add('big');
  const steps = h('ol', 'lg-sh-steps');
  for (const [k, text] of [['▲', 'Move up a league: you get a League shield.'], ['守', 'A day of 2/10 or less would move you down: the shield breaks instead, and you stay in your league.'], ['1', 'One shield at a time - each move up gives you a whole one again.']] as const) {
    const li = h('li');
    li.append(h('i', 'lg-sh-n', k), h('span', '', tr(text)));
    steps.append(li);
  }
  const ok = h('button', 'big', tr('Got it')) as HTMLButtonElement;
  ok.type = 'button'; ok.onclick = () => d.close();
  d.append(big, h('h3', '', tr('League shield')), h('p', 'lg-sh-now', tr(on ? 'You have one: your next bad day won\'t move you down.' : 'You have none yet.')), steps, ok);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
/** the day the shield saved you: it cracks, and you stay */
export function showShieldSaved(league: string) {
  const d = document.createElement('dialog');
  d.className = 'friend-dialog league-up lg-shield-saved';
  d.setAttribute('aria-label', tr('Your shield held'));
  const head = h('div', 'lu-head');
  head.append(h('small', 'lu-kicker', tr('Daily challenge')), h('h2', 'lu-title', tr('Your shield held!')));
  const sh = shieldSvg('broken'); sh.classList.add('big');
  const ok = h('button', 'big', tr('Onward!')) as HTMLButtonElement;
  ok.type = 'button'; ok.onclick = () => d.close();
  d.append(h('div', 'lu-burst'), head, sh, h('p', 'lu-sub', tr(`A score that low would have moved you down - the shield broke instead, and you stay in the ${LEAGUE_TITLE[league] ?? league} league.`)), h('p', 'hint lg-sh-next', tr('Move up a league to earn a new one.')), ok);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  audio.sfx.go();
}

/**
 * 0.9.9.9.6.4: `league` is where you are now (null: you passed the top league), `passed` the league you just passed —
 * its rewards are the ones on this screen. 0.9.9.9.9.9 (round 7): `league` the one you moved up to (null: not moved — your
 * first challenge), `got` the leagues reached for the first time — their rewards are the ones on this screen
 */
export async function showLeagueUp(uid: string, league: string | null, got: readonly string[]) {
  const first = got[0] ?? league ?? 'KANA';
  let p: Profile | null = null;
  try { p = (await api.me()).profile; } catch { /* offline: the initial */ }
  let d = document.getElementById('leagueUpDialog') as HTMLDialogElement | null;
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'leagueUpDialog';
    d.className = 'friend-dialog league-up';
    d.setAttribute('aria-label', 'League up');
    document.body.append(d);
  }
  const dlg = d;
  const body: HTMLElement[] = [];
  body.push(h('div', 'lu-burst'));
  const head = h('div', 'lu-head');
  head.append(h('small', 'lu-kicker', tr('Daily challenge')), h('h2', 'lu-title', tr(league ? 'League up!' : 'Your first league!')));
  body.push(head, leagueCrest(league ?? first, 'big'));
  body.push(h('p', 'lu-sub', league ? tr(`You're in the ${LEAGUE_TITLE[league]} league now - tomorrow's ten words come from it.`) : tr('Your first Daily challenge - the Kana league\'s rewards are yours. Score 7/10 or better to move up.')));
  const rewards = h('div', 'lu-rewards');
  const keys: string[] = [];
  const card = (title: string, pic: HTMLElement, equip: (() => Promise<{ profile: Profile }>) | null, isOn: boolean) => {
    const c = h('div', 'lu-card');
    c.append(h('span', 'lu-new', tr('New')), pic, h('b', '', title));
    if (equip) {
      const b = h('button', 'pill primary', isOn ? tr('Equipped ✓') : tr('Equip')) as HTMLButtonElement;
      b.type = 'button'; b.disabled = isOn;
      b.onclick = async () => {
        b.disabled = true;
        try { const r = await equip(); onEquipped(r.profile); b.textContent = tr('Equipped ✓'); } catch (e) { b.disabled = false; ui.toast((e as Error).message); }
      };
      c.append(b);
    }
    rewards.append(c);
  };
  for (const l of got) { // (round 7: each league reached — the first challenge that moves you up reaches two)
    const { border, sword } = leagueRewards(l);
    if (border) {
      keys.push(`border:${border.id}`);
      card(tr(`${border.name} border`), borderPreview(p, border.id), () => api.setBorder(border.id), (p?.border ?? 'none') === border.id);
    }
    if (sword) {
      keys.push(`staff:${sword.id}`);
      const pic = h('div', 'lu-char lu-sword'); pic.innerHTML = staffSvg(sword.id);
      card(sword.name, pic, () => api.setStaff(sword.id), (p?.staff ?? '') === sword.id);
    }
  }
  // (round 9: moving up gives a League shield - a whole one again if you had one)
  if (league) {
    const c = h('div', 'lu-card lu-shield');
    const pic = shieldSvg('on'); pic.classList.add('lu-sh');
    c.append(h('span', 'lu-new', tr('New')), pic, h('b', '', tr('League shield')), h('small', 'lu-sh-t', tr('Saves you once from moving down')));
    c.onclick = () => explainShield(true);
    rewards.prepend(c);
  }
  if (rewards.childElementCount) body.push(h('h4', 'lu-rw-title', tr('Your rewards')), rewards);
  const ok = h('button', 'big', tr('Onward!')) as HTMLButtonElement;
  ok.type = 'button';
  ok.onclick = () => dlg.close();
  body.push(ok);
  dlg.replaceChildren(...body);
  markRewardsSeen(uid, keys);
  if (!dlg.open) dlg.showModal();
  dlg.classList.remove('pop'); void dlg.offsetWidth; dlg.classList.add('pop');
  audio.sfx.go();
}

let onEquipped: (p: Profile) => void = () => {};
/** main.ts: what to do with the profile after equipping (the menu, Customize…) */
export function onLeagueEquip(fn: (p: Profile) => void) { onEquipped = fn; }

// (screenshots in CI: kb:debugui=1 lets a scenario open the league-up screen)
try {
  if (localStorage.getItem('kb:debugui') === '1') (window as unknown as { __kwLeagueUp: (l: string) => void }).__kwLeagueUp = (l) => { const order = ['KANA', 'N5', 'N4', 'N3', 'N2', 'N1']; const i = order.indexOf(l); void showLeagueUp('debug', i > 0 ? l : null, [l]); };
} catch { /* no storage */ }
