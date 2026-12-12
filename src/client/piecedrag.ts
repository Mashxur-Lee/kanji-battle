// 0.9.9.9.9.9 (round 6, the owner: "In sentence builder in grammar, the green lines after each word are weird, cant you make it
// like in duolingo where you can hold it and put in between stuff? Like where you grab them and put wherever you like"):
// pieces picked up with a finger or the mouse and put down anywhere in a line - the line's pieces slide apart where it
// will go. A piece dragged out of the line goes back; a tap still works as before (a tap is a move under a few pixels).
import { uiScale } from './zoom';

export type PieceFrom = 'line' | 'pool';
export interface PieceDragOpts {
  /** the line the pieces are put in */
  line: HTMLElement;
  /** the line's pieces as they stand now, in order (the one being dragged among them, if it's from the line) */
  linePieces: () => HTMLElement[];
  /** let go: into the line at `at` (counted among the line's other pieces), or outside it (null) */
  drop: (from: PieceFrom, piece: number, at: number | null) => void;
  /** whether pieces can be picked up now (not once the sentence is done) */
  live: () => boolean;
}

const START_PX = 6; // (moved less than this: a tap)
const NEAR_PX = 28; // (this close to the line counts as over it)

interface Drag {
  el: HTMLElement; from: PieceFrom; piece: number; id: number;
  x0: number; y0: number; dx: number; dy: number;
  started: boolean; float?: HTMLElement; hole?: HTMLElement; at: number | null;
}

export function pieceDrag(o: PieceDragOpts) {
  let d: Drag | null = null;
  let swallowClick: HTMLElement | null = null;

  /** the line's pieces other than the one moving (and its hole) */
  const others = () => o.linePieces().filter((e) => e !== d?.el && e !== d?.hole);
  /** where in the line a piece let go at (x, y) would go - pieces in reading order, row by row */
  const slotAt = (x: number, y: number): number => {
    const list = others();
    for (let k = 0; k < list.length; k++) {
      const r = list[k].getBoundingClientRect();
      if (y < r.top) return k; // (above this piece's row: before it)
      if (y <= r.bottom && x < r.left + r.width / 2) return k;
    }
    return list.length;
  };
  const overLine = (x: number, y: number) => {
    const r = o.line.getBoundingClientRect();
    return x > r.left - NEAR_PX && x < r.right + NEAR_PX && y > r.top - NEAR_PX && y < r.bottom + NEAR_PX;
  };
  /** the line's pieces glide to where they are now from where they were (FLIP) */
  const glide = (move: () => void) => {
    const list = others();
    const was = list.map((e) => e.getBoundingClientRect());
    move();
    const s = uiScale();
    list.forEach((e, k) => {
      const r = e.getBoundingClientRect();
      const mx = (was[k].left - r.left) / s, my = (was[k].top - r.top) / s;
      if (!mx && !my) return;
      e.style.transition = 'none';
      e.style.transform = `translate(${mx}px, ${my}px)`;
      requestAnimationFrame(() => { e.style.transition = 'transform .16s ease-out'; e.style.transform = ''; });
    });
  };
  /** the gap for the piece in the line at `at` (null: not in the line) */
  const showHole = (at: number | null) => {
    if (!d || at === d.at) return;
    const cur = d;
    glide(() => {
      cur.at = at;
      const hole = cur.from === 'line' ? cur.el : (cur.hole ??= makeHole(cur.el));
      if (at === null) { if (cur.from === 'line') hole.classList.add('out'); else hole.remove(); return; }
      hole.classList.remove('out');
      o.line.insertBefore(hole, others()[at] ?? null);
    });
  };
  const makeHole = (el: HTMLElement) => {
    const r = el.getBoundingClientRect(), s = uiScale();
    const hole = document.createElement('span');
    hole.className = 'gr-tile gr-hole';
    hole.style.width = `${r.width / s}px`; hole.style.height = `${r.height / s}px`;
    return hole;
  };

  const move = (e: PointerEvent) => {
    if (!d || e.pointerId !== d.id) return;
    if (!d.started) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < START_PX) return;
      start(d);
    }
    e.preventDefault();
    const s = uiScale();
    d.float!.style.left = `${(e.clientX - d.dx) / s}px`;
    d.float!.style.top = `${(e.clientY - d.dy) / s}px`;
    showHole(overLine(e.clientX, e.clientY) ? slotAt(e.clientX, e.clientY) : null);
  };
  const start = (cur: Drag) => {
    cur.started = true;
    const r = cur.el.getBoundingClientRect(), s = uiScale();
    const f = cur.el.cloneNode(true) as HTMLElement;
    f.classList.add('gr-float');
    f.removeAttribute('id');
    f.style.width = `${r.width / s}px`; f.style.height = `${r.height / s}px`;
    f.style.left = `${r.left / s}px`; f.style.top = `${r.top / s}px`;
    document.body.append(f);
    cur.float = f;
    cur.el.classList.add(cur.from === 'line' ? 'held' : 'used', 'lifted');
    cur.at = cur.from === 'line' ? o.linePieces().indexOf(cur.el) : null;
    document.body.classList.add('piece-dragging');
    try { navigator.vibrate?.(8); } catch { /* no buzz */ }
  };
  const end = (e: PointerEvent) => {
    if (!d || e.pointerId !== d.id) return;
    const cur = d;
    d = null;
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    if (!cur.started) return; // (a tap: the piece's click does it)
    swallowClick = cur.el;
    setTimeout(() => { if (swallowClick === cur.el) swallowClick = null; }, 400);
    document.body.classList.remove('piece-dragging');
    const at = e.type === 'pointerup' ? cur.at : cur.from === 'line' ? cur.at : null;
    // (the floating piece flies into its place, then the line is drawn as it now is)
    const target = at !== null ? (cur.from === 'line' ? cur.el : cur.hole) : cur.from === 'pool' ? cur.el : null;
    const f = cur.float!;
    const finish = () => { f.remove(); cur.hole?.remove(); cur.el.classList.remove('held', 'lifted', 'out'); o.drop(cur.from, cur.piece, at); };
    if (target && target.isConnected) {
      const r = target.getBoundingClientRect(), s = uiScale();
      f.classList.add('landing');
      f.style.left = `${r.left / s}px`; f.style.top = `${r.top / s}px`;
      setTimeout(finish, 140);
    } else finish();
  };

  /** makes `el` (a piece in the line or in the pool) one that can be dragged */
  function bind(el: HTMLElement, from: PieceFrom, piece: number) {
    el.addEventListener('pointerdown', (e) => {
      if (d || !o.live() || (el as HTMLButtonElement).disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const r = el.getBoundingClientRect();
      d = { el, from, piece, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, started: false, at: null };
      addEventListener('pointermove', move, { passive: false });
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    });
    // (the click that follows a drag isn't a tap)
    el.addEventListener('click', (e) => { if (swallowClick === el) { swallowClick = null; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  return { bind };
}
