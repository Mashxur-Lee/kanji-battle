// 0.9.9.9.9.9 (round 13, the owner: "lets remove the intro cinematic, when you are in preparation mode, if you press ready, and the
// opponents presses ready, the eye close animation plays in the preparation mode, and opens in a ready battle"): the page seen
// through your own eyes. They close over the screen you are on, the next screen is put up behind them, and they open on it.
// The server's 3-2-1 goes on meanwhile.
// The opening is an almond, as the owner drew it ("eyes dont close and open like this … yours is the inversed one"): widest in the
// middle, the two lids meeting in a corner at each side of the screen, its edge soft. Moved with transforms only, so a busy arena
// doesn't hold it up: each lid is its curved edge (a picture, stretched flat as the eye shuts) and a plain block that follows it.

const SHUT_MS = 430, HOLD_MS = 130, OPEN_MS = 820;
/** the longest the eyes wait for the next screen's first pictures */
const WAIT_MS = 900;

let pending: (() => void) | null = null;
let box: HTMLDivElement | null = null;
let turn = 0;

/** the next screen now, if the eyes are still closing (its first word came, or the battle is left) */
export function eyesNow() { const f = pending; pending = null; f?.(); }
/** nothing follows any more: the eyes open where you are */
export function eyesForget() { pending = null; }

/** the curve's picture reaches this far above its highest point (1 = from the corners to there) */
const REACH = 1.15;
/** one lid's edge: see-through inside the almond (below an arch from corner to corner), dark outside it, soft between */
function arch(): HTMLCanvasElement {
  const W = 480, H = 276, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = ((x + 0.5) / W) * 2 - 1, v = (1 - (y + 0.5) / H) * REACH; // u: -1 … 1 from corner to corner; v: up from the line the lids meet on
    const d = (v - (1 - u * u)) / Math.hypot(1, 1.6 * u); // (how far outside the arch)
    const k = Math.max(0, Math.min(1, (d + 0.13) / 0.14)), i = (y * W + x) * 4;
    im.data[i] = 4; im.data[i + 1] = 2; im.data[i + 2] = 10; im.data[i + 3] = 255 * k * k * (3 - 2 * k);
  }
  g.putImageData(im, 0, 0);
  return c;
}
function lids(): HTMLDivElement {
  if (box) return box;
  box = document.createElement('div');
  box.className = 'eyelids'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
  for (const side of ['up', 'down']) {
    const lid = document.createElement('div'), edge = arch(); lid.className = side;
    lid.append(document.createElement('i'), edge); box.append(lid);
  }
  document.body.append(box);
  return box;
}
const frames = (n: number) => new Promise<void>((done) => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : done()); step(); });
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** how far open (1: the almond touches the top and the bottom of the screen), how wide (1: its corners at the sides), when, how it goes on */
type Key = [open: number, wide: number, offset: number, easing?: string];
/** wide open is past the screen on every side */
const OPEN: [number, number] = [2.15, 1.9];
function move(el: HTMLElement, keys: Key[], duration: number) {
  const o = { duration, easing: 'linear', fill: 'forwards' as const };
  // (on a tall phone an eye from side to side would be a leaf on its end: it stays an eye, its corners past the sides)
  const tall = innerHeight / Math.max(1, innerWidth) / 0.62;
  keys = keys.map(([k, w, ...rest]) => [k, Math.max(w, k * tall), ...rest] as Key);
  for (const lid of el.children) {
    const [block, edge] = [...lid.children] as HTMLElement[], s = lid.className === 'up' ? -1 : 1;
    block.animate(keys.map(([k, , offset, easing]) => ({ transform: `translateY(${s * k * 100}%)`, offset, ...(easing && { easing }) })), o);
    edge.animate(keys.map(([k, w, offset, easing]) => ({ transform: `scale(${w}, ${-s * k})`, offset, ...(easing && { easing }) })), o);
  }
}

/** close the eyes, put up the next screen, open them on it */
export async function blink(next: () => void): Promise<void> {
  eyesNow();
  if (document.hidden) { next(); return; } // (nobody looks: the animation would wait for the page)
  const mine = ++turn, el = lids();
  pending = next;
  el.hidden = false;
  for (const a of el.getAnimations({ subtree: true })) a.cancel();
  move(el, [[...OPEN, 0, 'cubic-bezier(.3, 0, .8, .8)'], [0.92, 1, 0.42, 'cubic-bezier(.3, .25, .5, 1)'], [0, 1, 1]], SHUT_MS);
  const shut = el.animate([{ background: 'rgba(4, 2, 10, 0)' }, { background: 'rgba(4, 2, 10, .12)', offset: 0.75 }, { background: 'rgba(4, 2, 10, 1)' }], { duration: SHUT_MS, fill: 'forwards' });
  // (shut on the screen, not by the clock: an animation starts with the next picture drawn, and putting up the battle while the
  // lids were still a slit apart held them there; the clock is for a hidden page, which never finishes one)
  await Promise.race([shut.finished.then(() => frames(2)).catch(() => {}), sleep(SHUT_MS + 500)]);
  if (mine !== turn) return;
  eyesNow();
  // (the new screen laid out and the arena's first frame drawn, behind them)
  await Promise.race([frames(3).then(() => sleep(HOLD_MS)), sleep(WAIT_MS)]);
  if (mine !== turn) return;
  // they open a little, heavy, then all the way
  move(el, [[0, 1, 0, 'cubic-bezier(.3, 0, .4, 1)'], [0.34, 1, 0.36, 'cubic-bezier(.5, 0, .8, .75)'], [0.95, 1, 0.7, 'cubic-bezier(.2, .3, .5, 1)'], [...OPEN, 1]], OPEN_MS);
  el.animate([{ background: 'rgba(4, 2, 10, 1)' }, { background: 'rgba(4, 2, 10, .25)', offset: 0.3 }, { background: 'rgba(4, 2, 10, 0)', offset: 0.7 }, { background: 'rgba(4, 2, 10, 0)' }], { duration: OPEN_MS, fill: 'forwards' });
  await sleep(OPEN_MS + 40);
  if (mine !== turn) return;
  for (const a of el.getAnimations({ subtree: true })) a.cancel();
  el.hidden = true;
}
