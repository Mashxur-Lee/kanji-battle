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
  const draw = () => {
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w || !hh) return;
    trail.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    const pts = stops.map((e) => [e.offsetLeft + e.offsetWidth / 2, e.offsetTop + e.offsetHeight / 2] as const);
    const curve = (upTo: number) => pts.slice(0, upTo + 1).map(([x, y], i) => {
      if (!i) return `M${x},${y}`;
      const [px, py] = pts[i - 1], my = (y - py) / 2;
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
  new ResizeObserver(() => draw()).observe(box);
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
  }
  return box;
}
