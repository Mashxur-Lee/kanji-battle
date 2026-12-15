/**
 * 0.9.9.9.9.9 (round 10, the owner: "the kanjis look like they were drawn on paint with a mouse, can you make them look like
 * they were written with the special pen japanese use for drawing kanji"): a stroke as a brush pen (筆ペン) writes it - a shape
 * to fill, not a line of one width.
 *
 * The brush's tip is an oval held slanted (its long side from upper left to lower right), so a stroke down to the left comes
 * out fuller than one down to the right, and every stroke starts with a slanted edge. It lands with a press (起筆), slims a
 * little along a long stroke, presses at a turn, and ends as the stroke's last part goes: down-left it sweeps away to a point
 * (払い), down-right it swells and then sweeps (the 人's second stroke), a hook (はね) or a rising stroke flicks out thin, a
 * short stroke is a dot (点) that swells to its end, anything else stops round (止め). There is no stroke type in the data,
 * so the shape of the line decides.
 *
 * The outline is the edge of the tip's ovals along the stroke: on each side the point of each oval facing out, less the
 * points that another oval covers (that is what keeps the inside of a turn clean), the front of the last oval and the back of
 * the first. The same in mobile/…/LockKanji.java (the wallpaper), step for step, so the phone and Settings' preview match.
 * Points in the 0-100 box the strokes are fitted to; `width` the stroke's width there.
 */
export type Pt = [number, number];

const TIP_A = 1.15, TIP_B = 0.85; // the tip's oval: half-widths along (1, 1) (upper left → lower right) and along (1, -1)
const R = Math.SQRT1_2;
const STEP = 0.35; // a sample every 0.35 of the width

/** the centre line, as the game draws a stroke (quadratic curves through the midpoints of its points), every `step` along it */
export function centreLine(pts: readonly (readonly number[])[], step: number): Pt[] {
  const n = pts.length;
  if (!n) return [];
  const dense: Pt[] = [[pts[0][0], pts[0][1]]];
  const line = (ax: number, ay: number, bx: number, by: number) => { for (let k = 1; k <= 8; k++) dense.push([ax + (bx - ax) * k / 8, ay + (by - ay) * k / 8]); };
  if (n < 3) { for (let i = 1; i < n; i++) line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); } else {
    let ax = pts[0][0], ay = pts[0][1];
    for (let i = 1; i < n - 1; i++) {
      const cx = pts[i][0], cy = pts[i][1], bx = (cx + pts[i + 1][0]) / 2, by = (cy + pts[i + 1][1]) / 2;
      for (let k = 1; k <= 8; k++) { const t = k / 8, m = 1 - t; dense.push([m * m * ax + 2 * m * t * cx + t * t * bx, m * m * ay + 2 * m * t * cy + t * t * by]); }
      ax = bx; ay = by;
    }
    line(ax, ay, pts[n - 1][0], pts[n - 1][1]);
  }
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const len = cum[cum.length - 1];
  if (len < 1e-6) return [dense[0]];
  const m = Math.max(2, Math.ceil(len / step));
  const out: Pt[] = [];
  let j = 1;
  for (let k = 0; k <= m; k++) {
    const s = len * k / m;
    while (j < cum.length - 1 && cum[j] < s) j++;
    const seg = cum[j] - cum[j - 1], t = seg > 0 ? (s - cum[j - 1]) / seg : 0;
    out.push([dense[j - 1][0] + (dense[j][0] - dense[j - 1][0]) * t, dense[j - 1][1] + (dense[j][1] - dense[j - 1][1]) * t]);
  }
  return out;
}

// (0.9.9.9.9.9 round 12: 'ring' - a stroke that ends where it starts: the ゜ of ピ, 〇)
export type Ending = 'stop' | 'sweep' | 'wave' | 'rise' | 'hook' | 'dot' | 'ring';

/** how a stroke ends, from its centre line (`c`, evenly spaced), and where its hook turns (as a fraction of its length) */
export function ending(c: readonly Pt[], width: number): { kind: Ending; hookAt: number; corners: number[] } {
  const m = c.length - 1;
  if (m < 1) return { kind: 'dot', hookAt: 1, corners: [] };
  const step = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), len = step * m;
  if (len < 2.4 * width) return { kind: 'dot', hookAt: 1, corners: [] };
  if (Math.hypot(c[m][0] - c[0][0], c[m][1] - c[0][1]) < 0.5 * width) return { kind: 'ring', hookAt: 1, corners: [] };
  // the turns: where the line bends more than ~57° over a width's span
  const q = Math.max(1, Math.round(0.6 * width / Math.max(step, 1e-6)));
  const bend = c.map((p, k) => {
    if (k - q < 0 || k + q > m) return 0;
    const ax = p[0] - c[k - q][0], ay = p[1] - c[k - q][1], bx = c[k + q][0] - p[0], by = c[k + q][1] - p[1];
    const d = Math.hypot(ax, ay) * Math.hypot(bx, by);
    return d > 0 ? Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / d))) : 0;
  });
  const corners: number[] = [];
  for (let k = 1; k < m; k++) if (bend[k] > 1 && bend[k] >= bend[k - 1] && bend[k] > bend[k + 1]) corners.push(k / m);
  const last = corners[corners.length - 1];
  if (last !== undefined && (1 - last) * len < Math.min(0.35 * len, 4 * width) && (1 - last) * len > 0.3 * width) return { kind: 'hook', hookAt: last, corners: corners.slice(0, -1) };
  const back = c[Math.max(0, Math.round(m - Math.min(0.25 * len, 3 * width) / step))];
  const dx = c[m][0] - back[0], dy = c[m][1] - back[1], dl = Math.hypot(dx, dy) || 1;
  const ex = dx / dl, ey = dy / dl;
  // (a short one down to the right is a dot that ends heavy - 氵's first - not a sweep)
  const kind: Ending = ex < -0.35 && ey > 0.2 ? 'sweep' : ex > 0.35 && ey > 0.35 ? (len < 5 * width ? 'dot' : 'wave') : ey < -0.35 ? 'rise' : 'stop';
  return { kind, hookAt: 1, corners };
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** the brush's width at `x` along a stroke of length `len` (1 = the stroke's width) */
export function brushWidth(x: number, len: number, width: number, e: { kind: Ending; hookAt: number; corners: number[] }): number {
  if (e.kind === 'dot') return 0.45 + 0.8 * Math.pow(clamp01(x / Math.max(len, 1e-6)), 0.8);
  // (round 12: a ring, a little fuller on its way down; a small one with the tip of the brush, or its middle would close)
  if (e.kind === 'ring') return (len < 8 * width ? 0.52 : 0.95) * (1 + 0.14 * Math.sin(2 * Math.PI * x / Math.max(len, 1e-6)));
  const land = x / (1.1 * width);
  let w = land < 1 ? 0.7 + 0.45 * (1 - (1 - land) * (1 - land)) : 1 + 0.15 * Math.max(0, 1 - (x - 1.1 * width) / (1.6 * width));
  if (len > 6 * width) w *= 1 - 0.07 * Math.sin(Math.PI * x / len);
  const t = x / len;
  for (const c of e.corners) w *= 1 + 0.12 * Math.max(0, 1 - Math.abs(x - c * len) / (0.8 * width));
  switch (e.kind) {
    case 'stop': w *= 1 + 0.08 * ease(clamp01((x - (len - 1.2 * width)) / (1.2 * width))); break;
    case 'sweep': w *= 1 - 0.9 * Math.pow(clamp01((t - 0.5) / 0.5), 1.4); break;
    case 'wave': w *= (1 + 0.3 * ease(clamp01((t - 0.35) / 0.45))) * (1 - 0.88 * Math.pow(clamp01((t - 0.8) / 0.2), 0.9)); break;
    case 'rise': w *= 1 - 0.85 * Math.pow(clamp01((t - 0.3) / 0.7), 1.1); break;
    case 'hook': {
      const h = e.hookAt * len;
      w *= 1 + 0.15 * Math.max(0, 1 - Math.abs(x - h) / width);
      if (x > h) w *= 1 - 0.85 * Math.pow(clamp01((x - h) / Math.max(len - h, 1e-6)), 0.8);
      break;
    }
  }
  return Math.max(0.06, w);
}

/** the point of the tip's oval (centre `p`, half-size `h`) that faces direction (dx, dy) */
function facing(p: Pt, h: number, dx: number, dy: number): Pt {
  const d1 = (dx + dy) * R, d2 = (dx - dy) * R;
  const a = TIP_A * d1, b = TIP_B * d2, l = Math.hypot(a, b) || 1;
  return ovalAt(p, h, Math.atan2(b / l, a / l));
}
function ovalAt(p: Pt, h: number, phi: number): Pt {
  const a = TIP_A * Math.cos(phi) * h, b = TIP_B * Math.sin(phi) * h;
  return [p[0] + (a + b) * R, p[1] + (a - b) * R];
}
const angleOf = (dx: number, dy: number) => Math.atan2(TIP_B * (dx - dy) * R, TIP_A * (dx + dy) * R);
/** is `q` inside the oval at `p` of half-size `h` (a little inside its edge) */
function inside(q: Pt, p: Pt, h: number): boolean {
  const x = q[0] - p[0], y = q[1] - p[1];
  const a = (x + y) * R / (TIP_A * h), b = (x - y) * R / (TIP_B * h);
  return a * a + b * b < 0.94;
}
/** the oval's edge from angle `from` to `to`, the way that passes `via`, without its two ends */
function arc(p: Pt, h: number, from: number, to: number, via: number, out: Pt[]) {
  const TAU = Math.PI * 2, norm = (a: number) => ((a % TAU) + TAU) % TAU;
  let span = norm(to - from);
  if (norm(via - from) > span) span -= TAU; // the other way round
  for (let k = 1; k < 8; k++) out.push(ovalAt(p, h, from + span * k / 8));
}

/** the centre line the brush follows and how it ends - a hook flicks on past its end as the brush lifts (the data's hook is
 * shorter than the brush is wide, so it never showed), a sweep or a rising stroke a little */
function brushLine(pts: readonly (readonly number[])[], width: number): { c: Pt[]; e: ReturnType<typeof ending> } {
  const c = centreLine(pts, width * STEP);
  const e = ending(c, width);
  const more = e.kind === 'hook' ? 1.1 : e.kind === 'sweep' || e.kind === 'rise' ? 0.35 : 0;
  if (more && c.length > 2) {
    const z = c.length - 1, step = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), b = c[Math.max(0, z - Math.max(1, Math.round(0.5 * width / step)))];
    const dx = c[z][0] - b[0], dy = c[z][1] - b[1], dl = Math.hypot(dx, dy) || 1, k = Math.round(more * width / step);
    for (let i = 1; i <= k; i++) c.push([c[z][0] + dx / dl * step * i, c[z][1] + dy / dl * step * i]);
    if (e.kind === 'hook') e.hookAt = e.hookAt * z / (c.length - 1);
    e.corners = e.corners.map((x) => x * z / (c.length - 1));
  }
  return { c, e };
}

/** where the brush leaves the paper, when that is past the stroke's last point (a hook's flick): what writes the stroke reaches it */
export function brushTip(pts: readonly (readonly number[])[], width: number): Pt | null {
  const { c, e } = brushLine(pts, width);
  return e.kind === 'hook' || e.kind === 'sweep' || e.kind === 'rise' ? c[c.length - 1] : null;
}

/**
 * the brush outline of a stroke (its points in the 0-100 box, `width` there) as a closed polygon; `upTo` (0-1): only the part
 * written so far, its front the tip where it is now
 */
export function brushOutline(pts: readonly (readonly number[])[], width: number, upTo = 1): Pt[] {
  const { c, e } = brushLine(pts, width);
  if (!c.length) return [];
  const m = c.length - 1, len = m > 0 ? Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) * m : 0;
  // the samples and their half-widths, up to where the tip is
  const at = clamp01(upTo) * m, cut = Math.floor(at);
  const ps: Pt[] = c.slice(0, cut + 1), hs: number[] = ps.map((_, k) => width / 2 * brushWidth(m ? len * k / m : 0, len, width, e));
  if (at > cut && cut < m) {
    const f = at - cut;
    ps.push([c[cut][0] + (c[cut + 1][0] - c[cut][0]) * f, c[cut][1] + (c[cut + 1][1] - c[cut][1]) * f]);
    hs.push(width / 2 * brushWidth(len * at / m, len, width, e));
  }
  const n = ps.length;
  if (n === 1) { const out: Pt[] = []; for (let k = 0; k < 16; k++) out.push(ovalAt(ps[0], hs[0], k / 16 * Math.PI * 2)); return out; }
  const tx: number[] = [], ty: number[] = [];
  for (let k = 0; k < n; k++) {
    const a = ps[Math.max(0, k - 1)], b = ps[Math.min(n - 1, k + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    tx.push(dx / l); ty.push(dy / l);
  }
  const covered = (q: Pt, k: number) => { for (let j = 0; j < n; j++) if (j !== k && inside(q, ps[j], hs[j])) return true; return false; };
  const left: Pt[] = [], right: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const l = facing(ps[k], hs[k], -ty[k], tx[k]), r = facing(ps[k], hs[k], ty[k], -tx[k]);
    if (k === 0 || k === n - 1 || !covered(l, k)) left.push(l);
    if (k === 0 || k === n - 1 || !covered(r, k)) right.push(r);
  }
  const out: Pt[] = [...left];
  const z = n - 1; // the front of the last oval, from its left side round to its right
  arc(ps[z], hs[z], angleOf(-ty[z], tx[z]), angleOf(ty[z], -tx[z]), angleOf(tx[z], ty[z]), out);
  for (let k = right.length - 1; k >= 0; k--) out.push(right[k]);
  arc(ps[0], hs[0], angleOf(ty[0], -tx[0]), angleOf(-ty[0], tx[0]), angleOf(-tx[0], -ty[0]), out); // the back of the first
  return out;
}

/**
 * a closed polygon as a smooth SVG path (quadratic curves through the midpoints of its sides), `map` placing each point;
 * `digits` after the point, and a point less than `tol` off the line between its neighbours left out (for markup)
 */
export function outlinePath(poly: readonly Pt[], map: (p: Pt) => Pt = (p) => p, digits = 2, tol = 0): string {
  let q = poly.map(map);
  if (tol > 0) {
    const keep: Pt[] = [];
    for (let i = 0; i < q.length; i++) {
      const a = keep.length ? keep[keep.length - 1] : q[q.length - 1], p = q[i], c = q[(i + 1) % q.length];
      const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy);
      if (l > 0 && Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l < tol && Math.hypot(p[0] - a[0], p[1] - a[1]) < l) continue;
      keep.push(p);
    }
    q = keep;
  }
  if (q.length < 3) return '';
  const n = q.length, f = (v: number) => +v.toFixed(digits);
  const mid = (a: Pt, b: Pt) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
  let d = `M${mid(q[n - 1], q[0])}`;
  for (let i = 0; i < n; i++) d += `Q${f(q[i][0])} ${f(q[i][1])} ${mid(q[i], q[(i + 1) % n])}`;
  return d + 'Z';
}

/** the centre line as a path (for what writes the stroke: the halo, the mask that uncovers the shape) - as the game draws it */
export function centrePath(pts: readonly (readonly number[])[], map: (p: Pt) => Pt = (p) => p, digits = 2): string {
  if (!pts.length) return '';
  const f = (v: number) => +v.toFixed(digits), q = pts.map((p) => map([p[0], p[1]]));
  let d = `M${f(q[0][0])} ${f(q[0][1])}`;
  if (q.length < 3) { for (const p of q.slice(1)) d += ` L${f(p[0])} ${f(p[1])}`; return d; }
  for (let i = 1; i < q.length - 1; i++) d += ` Q${f(q[i][0])} ${f(q[i][1])} ${f((q[i][0] + q[i + 1][0]) / 2)} ${f((q[i][1] + q[i + 1][1]) / 2)}`;
  const last = q[q.length - 1];
  return `${d} L${f(last[0])} ${f(last[1])}`;
}
