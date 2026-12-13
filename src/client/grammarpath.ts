// 0.9.9.9.9.9 (round 6, the owner: "the grammar menu … is very dull … give them a creative design like duolingo with circles that
// go downwards, but ours should be different, something creative"): a level's lessons as an ink path down the page — each
// lesson an ensō (the brush circle), its number in kanji inside, its ring filling with gold as its topics are passed; a passed
// lesson gets the red 済 seal; a winding ink trail joins them (gold as far as you have come), the lesson to do next glows,
// and a gate at the bottom leads to the next level.
import type { GrammarLesson } from '../shared/grammarlessons';
import { kanjiNumber } from '../shared/kanjinum';

export interface PathOpts {
  lessons: readonly GrammarLesson[];
  /** the topics passed (or known from the level check) */
  known: ReadonlySet<string>;
  /** a lesson's title, in the game's language */
  title: (l: GrammarLesson) => string;
  /** its topics' patterns (for the line under the title) */
  patterns: (l: GrammarLesson) => HTMLElement;
  open: (l: GrammarLesson) => void;
  /** the gate at the bottom: the next level */
  gate?: { label: string; sub: string; go: () => void };
  /** words */
  tr: (s: string) => string;
}

const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
/** how far each node sits from the middle (-1 … 1): a slow meander, never twice the same */
export const swayOf = (i: number) => Math.round(Math.sin(i * 0.95) * 100) / 100;
/**
 * 0.9.9.9.9.9 (round 7, the owner: "on pc the sidebars are not empty so how about you make the circles go from left to right
 * instead of top to bottom"): on a wide screen the path runs across - lessons left to right in rows, the trail turning at the
 * row's end and coming back along the next, as a path on a board does (so it never jumps across the page). The columns: as many
 * as fit, 3 to 6. Row r, place c -> the grid's cell.
 */
export const WIDE_AT = 860;
export const colsFor = (width: number) => Math.max(3, Math.min(6, Math.floor(Math.min(width, 1180) / 190)));
export const cellOf = (i: number, cols: number) => { const r = Math.floor(i / cols), c = i % cols; return { row: r + 1, col: r % 2 ? cols - c : c + 1 }; };
/** the ring of an ensō: a circle left open at the top right, as a brush leaves it */
const RING_LEN = 2 * Math.PI * 30;

function enso(done: number, total: number): SVGSVGElement {
  const s = svg('svg', { viewBox: '0 0 72 72', class: 'gpath-enso', 'aria-hidden': 'true' }) as SVGSVGElement;
  // the brush ring (its gap where the stroke started), then the gold over it for the topics passed
  s.append(svg('circle', { cx: 36, cy: 36, r: 30, class: 'gpath-ring', 'stroke-dasharray': `${RING_LEN * 0.9} ${RING_LEN}`, transform: 'rotate(-62 36 36)' }));
  // (none passed: no gold at all - a stroke of no length still draws its round end, a dot)
  if (done > 0 && total > 0) s.append(svg('circle', { cx: 36, cy: 36, r: 30, class: 'gpath-fill', 'stroke-dasharray': `${RING_LEN * 0.9 * (done / total)} ${RING_LEN}`, transform: 'rotate(-62 36 36)' }));
  return s;
}

export function grammarPath(o: PathOpts): HTMLElement {
  const box = document.createElement('div');
  box.className = 'gpath-path';
  const state = o.lessons.map((l) => { const d = l.points.filter((p) => o.known.has(p.id)).length; return { d, all: d === l.points.length }; });
  const next = state.findIndex((s) => !s.all);
  // the trail: through the nodes' centres as they stand on the page (a row is as tall as its lesson's label), drawn again
  // when the path changes size
  const trail = svg('svg', { class: 'gpath-trail', 'aria-hidden': 'true' });
  box.append(trail);
  const stops: HTMLElement[] = [];
  const rows: HTMLElement[] = [];
  let gateRow: HTMLElement | null = null;
  /** (round 7) across on a wide screen, down on a narrow one */
  let wideCols = 0, watched: HTMLElement | null = null;
  const layout = () => {
    // (the room it has: its box's - the path itself is narrower while it runs down)
    if (box.parentElement && box.parentElement !== watched) { watched = box.parentElement; ro.observe(watched); }
    const avail = box.parentElement?.clientWidth ?? 0;
    const cols = avail >= WIDE_AT ? colsFor(avail) : 0;
    if (cols === wideCols) return;
    wideCols = cols;
    box.classList.toggle('wide', !!cols);
    box.style.setProperty('--cols', String(cols || 1));
    rows.forEach((r, i) => { const c = cols ? cellOf(i, cols) : null; r.style.gridRow = c ? String(c.row) : ''; r.style.gridColumn = c ? String(c.col) : ''; });
    if (gateRow) { gateRow.style.gridRow = cols ? String(Math.ceil(rows.length / cols) + 1) : ''; gateRow.style.gridColumn = cols ? '1 / -1' : ''; }
  };
  const draw = () => {
    layout();
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w || !hh) return;
    trail.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    const pts = stops.map((e) => [e.offsetLeft + e.offsetWidth / 2, e.offsetTop + e.offsetHeight / 2] as const);
    const curve = (upTo: number) => pts.slice(0, upTo + 1).map(([x, y], i) => {
      if (!i) return `M${x},${y}`;
      const [px, py] = pts[i - 1], my = (y - py) / 2, mx = (x - px) / 2;
      // (round 7, across: along a row the trail leaves sideways; at a row's end it turns in a loop outside it)
      if (wideCols && Math.abs(x - px) > 8) return `C${px + mx},${py} ${x - mx},${y} ${x},${y}`;
      // (out past the column's labels: a curve reaches 3/4 of the way to its control points)
      if (wideCols && i < rows.length) { const out = (x > w / 2 ? 1 : -1) * (rows[i].offsetWidth / 2 + 14) * 4 / 3; return `C${px + out},${py + my / 4} ${x + out},${y - my / 4} ${x},${y}`; }
      return `C${px},${py + my} ${x},${y - my} ${x},${y}`;
    }).join(' ');
    const paths: SVGElement[] = [];
    if (pts.length > 1) {
      paths.push(svg('path', { d: curve(pts.length - 1), class: 'gpath-ink' }));
      // gold as far as you have come: up to the lesson to do next
      const reach = next < 0 ? pts.length - 1 : next;
      if (reach > 0) paths.push(svg('path', { d: curve(reach), class: 'gpath-ink gold' }));
    }
    trail.replaceChildren(...paths);
  };
  const ro = new ResizeObserver(() => draw());
  ro.observe(box);
  o.lessons.forEach((l, i) => {
    const st = state[i];
    const row = document.createElement('div');
    const sway = swayOf(i);
    row.className = `gpath-row${sway >= 0 ? ' right' : ' left'}${st.all ? ' done' : ''}${i === next ? ' next' : ''}`;
    row.style.setProperty('--sway', String(sway));
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'gpath-node';
    node.setAttribute('aria-label', `${o.tr('Lesson')} ${i + 1}: ${o.title(l)}${st.all ? ` - ${o.tr('Passed')}` : ''}`);
    const num = document.createElement('b');
    num.className = 'gpath-num'; num.lang = 'ja'; num.textContent = kanjiNumber(i + 1);
    node.append(enso(st.d, l.points.length), num);
    if (st.all) { const seal = document.createElement('i'); seal.className = 'gpath-seal'; seal.lang = 'ja'; seal.textContent = '済'; seal.setAttribute('aria-hidden', 'true'); node.append(seal); }
    if (i === next) { const tag = document.createElement('span'); tag.className = 'gpath-next'; tag.textContent = o.tr(st.d ? 'Continue' : 'Next'); node.append(tag); }
    node.onclick = () => o.open(l);
    stops.push(node);
    // (its words open it too - not a second button: the node is the one Tab reaches)
    const label = document.createElement('div');
    label.className = 'gpath-label';
    const t = document.createElement('b'); t.className = 'gpath-title'; t.textContent = o.title(l);
    const sub = document.createElement('span'); sub.className = 'gpath-sub';
    sub.textContent = st.all ? o.tr('Passed') : st.d ? `${st.d} / ${l.points.length}` : o.tr(`${l.points.length} topics`);
    label.append(t, o.patterns(l), sub);
    label.onclick = () => o.open(l);
    row.append(node, label);
    box.append(row);
    rows.push(row);
  });
  if (o.gate) {
    const g = o.gate;
    const row = document.createElement('div');
    row.className = 'gpath-row gpath-gaterow';
    const gate = document.createElement('button');
    gate.type = 'button';
    gate.className = 'gpath-gate';
    gate.innerHTML = '<span class="gpath-torii" aria-hidden="true"><i class="kasagi"></i><i class="nuki"></i><i class="hashira l"></i><i class="hashira r"></i></span>';
    const lab = document.createElement('span'); lab.className = 'gpath-gatelbl';
    lab.append(Object.assign(document.createElement('b'), { textContent: g.label }), Object.assign(document.createElement('small'), { textContent: g.sub }));
    gate.append(lab);
    gate.onclick = g.go;
    stops.push(gate.querySelector<HTMLElement>('.gpath-torii')!);
    row.append(gate);
    box.append(row);
    gateRow = row;
  }
  return box;
}
