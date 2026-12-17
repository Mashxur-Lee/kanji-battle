// 0.9.9.9.9.9 (round 13, the owner: "lets remove the intro cinematic, when you are in preparation mode, if you press ready, and the
// opponents presses ready, the eye close animation plays in the preparation mode, and opens in a ready battle"): the page seen
// through your own eyes. They close over the screen you are on, the next screen is put up behind them, and they open on it.
// The server's 3-2-1 goes on meanwhile. Moved with transforms only, so a busy arena doesn't hold them up.

const SHUT_MS = 360, HOLD_MS = 130, OPEN_MS = 620;
/** the longest the eyes wait for the next screen's first pictures */
const WAIT_MS = 900;

let pending: (() => void) | null = null;
let box: HTMLDivElement | null = null;
let turn = 0;

/** the next screen now, if the eyes are still closing (its first word came, or the battle is left) */
export function eyesNow() { const f = pending; pending = null; f?.(); }
/** nothing follows any more: the eyes open where you are */
export function eyesForget() { pending = null; }

function lids(): HTMLDivElement {
  if (box) return box;
  box = document.createElement('div');
  box.className = 'eyelids'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
  box.append(document.createElement('i'), document.createElement('i'));
  document.body.append(box);
  return box;
}
const frames = (n: number) => new Promise<void>((done) => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : done()); step(); });
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** close the eyes, put up the next screen, open them on it */
export async function blink(next: () => void): Promise<void> {
  eyesNow();
  if (document.hidden) { next(); return; } // (nobody looks: the animation would wait for the page)
  const mine = ++turn, el = lids(), [up, down] = [...el.children] as HTMLElement[];
  pending = next;
  el.hidden = false;
  for (const a of el.getAnimations({ subtree: true })) a.cancel();
  const shut = { duration: SHUT_MS, easing: 'cubic-bezier(.5, 0, .75, .6)', fill: 'forwards' as const };
  up.animate([{ transform: 'translateY(-106%)' }, { transform: 'translateY(0)' }], shut);
  down.animate([{ transform: 'translateY(106%)' }, { transform: 'translateY(0)' }], shut);
  el.animate([{ background: 'rgba(4, 2, 10, 0)' }, { background: 'rgba(4, 2, 10, .2)', offset: 0.7 }, { background: 'rgba(4, 2, 10, 1)' }], shut);
  await sleep(SHUT_MS + 20); // (a timer, not the animation's end: a hidden page never finishes one)
  if (mine !== turn) return;
  eyesNow();
  // (the new screen laid out and the arena's first frame drawn, behind them)
  await Promise.race([frames(3).then(() => sleep(HOLD_MS)), sleep(WAIT_MS)]);
  if (mine !== turn) return;
  // they open a little, heavy, then all the way
  const open = { duration: OPEN_MS, easing: 'linear', fill: 'forwards' as const };
  const e1 = 'cubic-bezier(.3, 0, .5, 1)', e2 = 'cubic-bezier(.35, 0, .2, 1)';
  up.animate([{ transform: 'translateY(0)', easing: e1 }, { transform: 'translateY(-26%)', offset: 0.34, easing: e2 }, { transform: 'translateY(-106%)' }], open);
  down.animate([{ transform: 'translateY(0)', easing: e1 }, { transform: 'translateY(26%)', offset: 0.34, easing: e2 }, { transform: 'translateY(106%)' }], open);
  el.animate([{ background: 'rgba(4, 2, 10, 1)' }, { background: 'rgba(4, 2, 10, .3)', offset: 0.34 }, { background: 'rgba(4, 2, 10, 0)' }], open);
  await sleep(OPEN_MS + 40);
  if (mine !== turn) return;
  for (const a of el.getAnimations({ subtree: true })) a.cancel();
  el.hidden = true;
}
