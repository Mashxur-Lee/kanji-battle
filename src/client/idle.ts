// 0.9.9.9.9.9 (round 14, the owner: "the monthly allowance compute is at 91%"): a page left open on the screen asked the server for the
// friends list every 20 seconds, day and night, and each question keeps the database awake (Neon sleeps after 5 quiet minutes, and its
// free hours run out). Nobody touched it for 4 minutes: it stops asking, and friends see you as away. The first touch brings all back.
export const IDLE_MS = 4 * 60_000;
let last = Date.now();
const back = new Set<() => void>();
/** nobody has touched the page for a while */
export const idle = (now = Date.now()) => now - last > IDLE_MS;
/** what to catch up on when someone is there again */
export function onBack(fn: () => void) { back.add(fn); }
export function touched(now = Date.now()) {
  const was = idle(now);
  last = now;
  if (was) for (const f of back) f();
}
if (typeof addEventListener === 'function') {
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(e, () => touched(), { passive: true, capture: true });
}
/** screens where you wait, watch or listen without touching anything */
const WATCHING = new Set(['battle', 'prep', 'deck', 'lobby', 'queue', 'chess', 'clash', 'songs']);
export const napping = (screen: string | undefined) => idle() && !WATCHING.has(screen ?? '');
