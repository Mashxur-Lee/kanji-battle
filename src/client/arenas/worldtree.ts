// WORLD TREE arena (port of "World tree.txt"): the arena sits on a small round of earth on top of a giant tree —
// a trunk with bark ridges and faint glowing veins falls away into seas of cloud, far tree crowns rise out
// of them; six standing stones with orbs, round bushes and a dark hedge along the edge, fireflies.
import * as THREE from 'three';
import {
  MB, additiveMat, clamp01, dayTheme, disposeGroup, drifters, emitMat, fbm2, lerp3, mul3, noise2, orbs, pingpong, rad, rand,
  skyFn, skyRig, slabArena, sph, sstep, stoneAt, tone, vcMat, wash, type C3, type Env, type P3, type Theme,
} from './kit';

const THEMES: Record<'SUNSET' | 'NIGHT', Theme> = {
  NIGHT: {
    body: 'moon', body_az: 62, body_el: 47, body_r: 0.034, body_span: 3.5, body_tint: [1, 0.88, 0.72], body_halo: [0.55, 0.5, 0.7], exposure: 1,
    stops: [[-90, [0.01, 0.008, 0.015]], [-2, [0.05, 0.07, 0.1]], [0, [0.085, 0.12, 0.17]], [4, [0.06, 0.08, 0.15]], [10, [0.035, 0.035, 0.11]], [22, [0.018, 0.01, 0.07]], [40, [0.01, 0.004, 0.045]], [65, [0.006, 0.003, 0.028]], [90, [0.004, 0.002, 0.02]]],
    glow: [[0.5, 0.006, [0.45, 0.4, 0.7]], [0.11, 0.012, [0.7, 0.62, 0.75]], [0.03, 0.04, [0.9, 0.8, 0.7]]],
    hw0: 0.8, anti: 0, anti_col: [0, 0, 0], stars: 1, star_n: 3800, milky: 0.018, milky_w: 0.3, milky_col: [0.2, 0.5, 0.5], far1: [0.012, 0.02, 0.03], far2: [0.012, 0.02, 0.03],
    cloud_scale: 2, cov0: 0.62, cov1: 0.8, cloud_opacity: 0.55, cloud_max: 0.42,
    cloud_lit_near: [0.12, 0.13, 0.22], cloud_lit_far: [0.07, 0.08, 0.15], cloud_shadow: [0.02, 0.02, 0.05], cloud_rim: [0.15, 0.16, 0.26],
    bark: [0.04, 0.026, 0.03], bark_hi: [0.1, 0.075, 0.075], vein: [0.1, 0.8, 0.55], moss: [0.015, 0.07, 0.045],
    earth_a: [0.012, 0.008, 0.01], earth_b: [0.03, 0.02, 0.022], bush_lo: [0.01, 0.075, 0.05], bush_hi: [0.03, 0.2, 0.13],
    hedge_lo: [0.004, 0.022, 0.018], hedge_hi: [0.012, 0.06, 0.045], can_col: [0.006, 0.028, 0.022], sea_col: [0.1, 0.12, 0.22], sea_a: 0.45,
    stone: [[0.16, 0.15, 0.22], [0.19, 0.18, 0.26], [0.13, 0.12, 0.19], [0.22, 0.2, 0.29]], rim_stone: [0.19, 0.18, 0.25],
    glow_col: [0.1, 0.6, 0.42], line_col: [0.15, 0.75, 0.52], rune_col: [0.3, 1, 0.75],
    fire_col: [0.55, 0.95, 0.8], fire_k: 1, orb_col: [0.55, 0.95, 0.8], orb_k: 1,
    emit: 1, sparkles: 8, world: [0.012, 0.008, 0.03], fog: [0.18, 0.2, 0.32],
    key_col: [0.85, 0.75, 0.65], key_e: 1.1, fill_col: [0.3, 0.22, 0.6], arena_col: [0.35, 0.85, 0.65], orb_light_col: [0.5, 0.95, 0.8], wash_col: [0.55, 0.85, 0.75],
  },
  SUNSET: {
    body: 'sun', body_az: 62, body_el: 9, body_r: 0.03, body_span: 1.4, body_tint: [1, 0.8, 0.5], body_halo: [1, 0.6, 0.3], exposure: 1,
    stops: [[-90, [0.02, 0.015, 0.03]], [-2, [0.25, 0.12, 0.12]], [0, [0.55, 0.22, 0.15]], [3, [0.8, 0.3, 0.14]], [8, [0.55, 0.2, 0.22]], [16, [0.28, 0.1, 0.28]], [30, [0.1, 0.05, 0.22]], [55, [0.03, 0.02, 0.1]], [90, [0.01, 0.008, 0.05]]],
    glow: [[0.55, 0.3, [1, 0.35, 0.1]], [0.16, 0.55, [1, 0.5, 0.15]], [0.045, 1.5, [1, 0.75, 0.4]]],
    hw0: 0.55, anti: 0.25, anti_col: [0.4, 0.15, 0.3], stars: 0.25, star_n: 1000, milky: 0, milky_w: 0.3, milky_col: [0.2, 0.5, 0.5], far1: [0.08, 0.05, 0.07], far2: [0.08, 0.05, 0.07],
    cloud_scale: 1.8, cov0: 0.55, cov1: 0.76, cloud_opacity: 0.8, cloud_max: 0.5,
    cloud_lit_near: [1, 0.45, 0.18], cloud_lit_far: [0.55, 0.22, 0.35], cloud_shadow: [0.07, 0.03, 0.1], cloud_rim: [1, 0.6, 0.25],
    bark: [0.06, 0.035, 0.035], bark_hi: [0.3, 0.15, 0.08], vein: [0.5, 0.8, 0.3], moss: [0.03, 0.08, 0.04],
    earth_a: [0.02, 0.012, 0.012], earth_b: [0.06, 0.035, 0.03], bush_lo: [0.015, 0.08, 0.05], bush_hi: [0.06, 0.22, 0.12],
    hedge_lo: [0.01, 0.03, 0.025], hedge_hi: [0.03, 0.08, 0.05], can_col: [0.02, 0.04, 0.035], sea_col: [0.6, 0.3, 0.3], sea_a: 0.4,
    stone: [[0.26, 0.22, 0.28], [0.3, 0.26, 0.31], [0.22, 0.19, 0.25], [0.33, 0.29, 0.34]], rim_stone: [0.3, 0.25, 0.28],
    glow_col: [0.2, 0.7, 0.4], line_col: [0.3, 0.85, 0.5], rune_col: [0.6, 1, 0.6],
    fire_col: [1, 0.85, 0.35], fire_k: 0.8, orb_col: [1, 0.85, 0.35], orb_k: 0.8,
    emit: 0.7, sparkles: 5, world: [0.15, 0.07, 0.12], fog: [0.4, 0.2, 0.2],
    key_col: [1, 0.58, 0.3], key_e: 3, fill_col: [0.5, 0.35, 0.7], arena_col: [0.7, 0.9, 0.5], orb_light_col: [1, 0.85, 0.35], wash_col: [1, 0.75, 0.5],
  },
};

const PR = 24, RT = PR + 1.6, TRUNK_DEPTH = 160;

export function buildWorldTree(time: 'day' | 'sunset' | 'night', lite: boolean): Env {
  const TH = time === 'night' ? THEMES.NIGHT : time === 'day'
    ? { ...dayTheme(THEMES.SUNSET), sea_col: [0.92, 0.94, 0.98], sea_a: 0.55, fire_k: 0, orb_k: 0.4, vein: [0.4, 0.75, 0.3], wash_col: [1, 0.97, 0.85] }
    : THEMES.SUNSET;
  const E = TH.emit, G = E * 0.75;
  const R = rand(31), R2 = rand(55);
  const group = new THREE.Group();
  const BODIES = [sph(TH.body_az, TH.body_el)];
  const sky = skyFn(TH, BODIES);
  const hzA = rad(TH.body_az + 180);
  const HAZE_C = sky(Math.cos(hzA) * Math.cos(0.02), Math.sin(hzA) * Math.cos(0.02), Math.sin(0.02)).map((v) => tone(v, TH.exposure)) as C3;
  const MA = rad(TH.body_az);
  const WIND: P3 = (() => { const v = new THREE.Vector3(0.8, 0.6, 0).normalize(); return [v.x, v.y, 0]; })();
  const STONES: C3[] = TH.stone;
  const rig = skyRig({ th: TH, W: lite ? 512 : 1024, bodies: BODIES, ridges: [], body: { kind: TH.body, r: TH.body_r, span: TH.body_span, size: TH.body === 'moon' ? 384 : 256, opts: TH.body === 'moon' ? { tint: TH.body_tint, halo: TH.body_halo, rings: [[1.75, 0.1], [3.25, 0.06]], moonGain: 1.15 } : { tint: [1, 0.97, 0.88] } }, sparkles: TH.sparkles ?? 0, bigShare: 0.25 });
  group.add(rig.group);

  // ── the earth on top of the tree, the giant trunk, the cloud seas ──
  const trunkR = (z: number) => RT * (1 + 0.25 * (1 - Math.exp(z / 60)));
  const earthH = (x: number, y: number) => 0.12 * Math.sin(x * 0.33) * Math.cos(y * 0.29) * sstep(8, 14, Math.hypot(x, y));
  const earthColor = (x: number, y: number) => lerp3(lerp3(TH.earth_a, TH.earth_b, clamp01(fbm2(x * 0.12 + 5, y * 0.12 - 3, 3) * 1.4 - 0.2)), TH.moss, clamp01((noise2(x * 0.4, y * 0.4) - 0.62) * 3) * 0.6);
  {
    const mb = new MB();
    const RR = [8, 10, 12, 14, 16, 18, 20, 22, PR - 1, PR, PR + 0.6, PR + 1.2, PR + 1.6], LIP: Record<number, number> = { [PR + 0.6]: 0.3, [PR + 1.2]: 0.15, [PR + 1.6]: -0.4 }, WS = 72;
    const rows = RR.map((r) => Array.from({ length: WS }, (_, s) => {
      const a = (2 * Math.PI * s) / WS, x = r * Math.cos(a), y = r * Math.sin(a);
      return mb.v([x, y, LIP[r] ?? earthH(x, y)], r <= PR + 0.01 ? earthColor(x, y) : lerp3(TH.bark, TH.moss, 0.5 + 0.3 * noise2(x * 0.5, y * 0.5)));
    }));
    for (let k = 0; k < RR.length - 1; k++) for (let s = 0; s < WS; s++) { const s2 = (s + 1) % WS; mb.f(rows[k][s], rows[k + 1][s], rows[k + 1][s2], rows[k][s2]); }
    group.add(new THREE.Mesh(mb.geo(), vcMat({ flat: false })));
  }
  {
    const mb = new MB();
    const N = lite ? 28 : 40, TS = lite ? 48 : 72;
    const rows = Array.from({ length: N }, (_, k) => {
      const z = -0.4 - TRUNK_DEPTH * (k / (N - 1)) ** 1.6;
      return Array.from({ length: TS }, (_, s) => {
        const th = (2 * Math.PI * s) / TS, r = trunkR(z) * (1 + 0.04 * Math.sin(14 * th + 0.8 * Math.sin(0.05 * z)) + 0.025 * Math.sin(5 * th + 0.02 * z));
        const rid = Math.sin(14 * th + 0.8 * Math.sin(0.05 * z));
        let c = lerp3(TH.bark, TH.bark_hi, clamp01(0.5 + 0.5 * rid) * 0.5);
        c = lerp3(c, TH.bark_hi, 0.4 * Math.max(0, Math.cos(th - MA)));
        c = lerp3(c, TH.moss, clamp01(1 + z / 25) * clamp01((noise2(th * 3, z * 0.15) - 0.4) * 2.5) * 0.8);
        const s7 = Math.abs(Math.sin(7 * th + 1.5 * Math.sin(0.04 * z + 3 * th)));
        c = lerp3(c, TH.vein, clamp01(1 - s7 * 7) * (0.4 + 0.6 * noise2(z * 0.05, th * 2)) * 0.9);
        return mb.v([r * Math.cos(th), r * Math.sin(th), z], lerp3(c, mul3(HAZE_C, 0.6), clamp01((-z - 15) / 110) ** 1.2));
      });
    });
    for (let k = 0; k < N - 1; k++) for (let s = 0; s < TS; s++) { const s2 = (s + 1) % TS; mb.f(rows[k][s], rows[k + 1][s], rows[k + 1][s2], rows[k][s2]); }
    group.add(new THREE.Mesh(mb.geo(), vcMat({ emit: 0.3, flat: false })));
  }
  const seas: Array<{ m: THREE.Mesh; s: number }> = [];
  ([[-26, TH.sea_a], [-52, TH.sea_a * 0.8]] as const).forEach(([z, alpha], idx) => {
    const mb = new MB(true), rin = trunkR(z) - 0.3;
    const RR = [rin, rin + 4, rin + 10, rin + 20, rin + 32, rin + 46, rin + 64, rin + 84, rin + 106, 150], SG = 64;
    const rows = RR.map((r) => Array.from({ length: SG }, (_, s) => {
      const a = (2 * Math.PI * s) / SG, x = r * Math.cos(a), y = r * Math.sin(a);
      const al = alpha * (0.55 + 0.45 * fbm2(x * 0.03 + idx * 7, y * 0.03, 3)) * sstep(0, 6, r - rin);
      return mb.v([x, y, z], [...lerp3(TH.sea_col, HAZE_C, sstep(60, 150, r)), al]);
    }));
    for (let k = 0; k < RR.length - 1; k++) for (let s = 0; s < SG; s++) { const s2 = (s + 1) % SG; mb.f(rows[k][s], rows[k + 1][s], rows[k + 1][s2], rows[k][s2]); }
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
    mat.color.setScalar(1.7);
    const m = new THREE.Mesh(mb.geo(), mat); m.renderOrder = 2;
    group.add(m); seas.push({ m, s: R2.choice([-1, 1]) * R2.uniform(0.15, 0.3) });
  });

  // ── the arena, six standing stones with glowing runes ──
  group.add(slabArena({ th: TH, r: R2, z0: -0.4, h: 1, rimZ0: -0.6, rimH: 0.95, glowZ0: -0.3, glowH: 0.75, lineCol: TH.line_col, runeCol: TH.rune_col, glowCol: TH.glow_col, glow: G }));
  const stone = new MB(), rune = new MB();
  const monoTops: P3[] = [];
  for (const deg of [0, 60, 120, 180, 240, 300]) {
    const a = rad(deg), radius = 12.5, h = R2.uniform(5, 8), w = 1.8, d = 1.2;
    const x0 = radius * Math.cos(a), y0 = radius * Math.sin(a), z0 = -0.4, rz = a - Math.PI / 2, cz = Math.cos(rz), sz = Math.sin(rz);
    const base: C3 = R2.choice(STONES), seed = R2.uniform(0, 50);
    const jit = new Map<string, P3>();
    const vert = (u: number, v: number, wv: number) => {
      const key = `${u},${v},${wv}`;
      let j = jit.get(key); if (!j) { j = [R2.uniform(-0.07, 0.07), R2.uniform(-0.07, 0.07), R2.uniform(-0.05, 0.05)]; jit.set(key, j); }
      let lx = u * w, ly = v * d; const lz = (wv + 0.5) * h;
      if (lz > h * 0.5) { const f = 1 - 0.18 * ((lz - h * 0.5) / (h * 0.5)); lx *= f; ly *= f; }
      lx += j[0]; ly += j[1]; const z = lz + j[2];
      return stone.v([x0 + lx * cz - ly * sz, y0 + lx * sz + ly * cz, z0 + z], stoneAt(base, z / h, lx, z * 0.7, seed, TH.moss));
    };
    const Gd = 4, g = (k: number) => -0.5 + k / Gd;
    const face = (fn: (i: number, j: number) => [number, number, number]) => { for (let i = 0; i < Gd; i++) for (let j = 0; j < Gd; j++) stone.f(vert(...fn(i, j)), vert(...fn(i + 1, j)), vert(...fn(i + 1, j + 1)), vert(...fn(i, j + 1))); };
    face((i, j) => [g(i), -0.5, g(j)]); face((i, j) => [g(j), 0.5, g(i)]); face((i, j) => [-0.5, g(j), g(i)]); face((i, j) => [0.5, g(i), g(j)]); face((i, j) => [g(j), g(i), 0.5]);
    for (const [zf, rw, rh] of [[0.32, 0.5, 0.07], [0.42, 0.12, 0.45], [0.55, 0.6, 0.07], [0.66, 0.12, 0.3]]) {
      const ly = -d / 2 - 0.02, lz = h * zf, cx = x0 - ly * sz, cy = y0 + ly * cz;
      rune.f(...[[-rw / 2, -rh / 2], [rw / 2, -rh / 2], [rw / 2, rh / 2], [-rw / 2, rh / 2]].map(([ux, uz]) => rune.v([cx + ux * cz, cy + ux * sz, z0 + lz + uz], [1, 1, 1])));
    }
    monoTops.push([x0, y0, h - 0.4]);
  }
  group.add(new THREE.Mesh(stone.geo(), vcMat({ surface: 'stone' })), new THREE.Mesh(rune.geo(), emitMat(TH.rune_col, 1.4 * G)));

  // ── bushes on the earth, the hedge along the edge, far crowns out of the clouds ──
  const dome = (mb: MB, c: P3, rx: number, ry: number, rz: number, segs: number, rows: number, col: (t: number, th: number) => readonly number[], sway = true) => {
    const rings = Array.from({ length: rows }, (_, i) => {
      const el = ((Math.PI / 2) * i) / rows, t = i / rows;
      return Array.from({ length: segs }, (_, j) => { const th = (2 * Math.PI * j) / segs, k = 0.1 * t * t * rz; return mb.v([c[0] + rx * Math.cos(el) * Math.cos(th), c[1] + ry * Math.cos(el) * Math.sin(th), c[2] + rz * Math.sin(el)], col(t, th), sway ? [[WIND[0] * k, WIND[1] * k, 0]] : undefined); });
    });
    const apex = mb.v([c[0], c[1], c[2] + rz], col(1, 0), sway ? [[WIND[0] * 0.1 * rz, WIND[1] * 0.1 * rz, 0]] : undefined);
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < segs; j++) { const j2 = (j + 1) % segs; mb.f(rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]); }
    for (let j = 0; j < segs; j++) mb.f(rings[rows - 1][j], rings[rows - 1][(j + 1) % segs], apex);
  };
  const bushes = (items: Array<[number, number, number, number]>, lo: readonly number[], hi: readonly number[], segs: number, rows: number) => {
    const mb = new MB(false, 1);
    for (const [cx, cy, br, np] of items) {
      const tint = R2.uniform(0.85, 1.15), z0 = earthH(cx, cy) - 0.2;
      const col = (t: number, th: number) => mul3(lerp3(lo, hi, clamp01(t * (0.75 + 0.25 * Math.cos(th - MA))) ** 0.9), tint);
      for (let p = 0; p < np; p++) {
        const ang = R2.uniform(0, 6.283), dd = p ? R2.uniform(0, 0.6) * br : 0, rr = br * R2.uniform(0.7, 1);
        dome(mb, [cx + dd * Math.cos(ang), cy + dd * Math.sin(ang), z0], rr, rr, rr * 0.85, segs, rows, col);
      }
    }
    const m = new THREE.Mesh(mb.geo(), vcMat({ flat: false, morph: true })); m.morphTargetInfluences = [0]; group.add(m); return m;
  };
  const items: Array<[number, number, number, number]> = [];
  for (let tries = 0; items.length < (lite ? 40 : 70) && tries < 3000; tries++) {
    const a = R2.uniform(0, 2 * Math.PI), r = R2.uniform(11.5, PR - 1.5);
    if (((a * 180) / Math.PI) % 360 > 255 && ((a * 180) / Math.PI) % 360 < 285 && r > 15) continue;
    const x = r * Math.cos(a), y = r * Math.sin(a);
    if (monoTops.some(([mx, my]) => Math.hypot(x - mx, y - my) < 2.8)) continue;
    items.push([x, y, R2.uniform(1, 2.2), R2.int(2, 4)]);
  }
  const bushM = bushes(items, TH.bush_lo, TH.bush_hi, 12, 3);
  const hedge: Array<[number, number, number, number]> = Array.from({ length: 30 }, (_, i) => { const a = (2 * Math.PI * (i + R2.uniform(-0.3, 0.3))) / 30, r = PR - 0.6 + R2.uniform(-0.8, 0.8); return [r * Math.cos(a), r * Math.sin(a), R2.uniform(2, 3.5), 2]; });
  const hedgeM = bushes(hedge, TH.hedge_lo, TH.hedge_hi, 16, 4);
  /** 0.9.9.9.9.8 (round 2): a far tree's crown — a rounded mass of leafy lumps (bumps in its outline), lit from the sun */
  const crown = (mb: MB, c: P3, rx: number, rz: number, seed: number, col: (t: number, lit: number) => readonly number[]) => {
    const SEG = 22, ROWS = 9;
    const bump = (th: number, el: number) => 1 + 0.13 * Math.max(0, Math.sin(6 * th + seed) * Math.sin(5 * el + seed * 0.7)) + 0.09 * (noise2(th * 2.2 + seed, el * 3) - 0.5);
    const rings = Array.from({ length: ROWS }, (_, i) => {
      const el = ((Math.PI / 2) * i) / ROWS, t = i / ROWS;
      return Array.from({ length: SEG }, (_, j) => {
        const th = (2 * Math.PI * j) / SEG, b = bump(th, el), lit = clamp01(0.5 + 0.5 * Math.cos(th - MA) * Math.cos(el) + 0.35 * Math.sin(el));
        return mb.v([c[0] + rx * b * Math.cos(el) * Math.cos(th), c[1] + rx * b * Math.cos(el) * Math.sin(th), c[2] + rz * (0.25 + 0.75 * b) * Math.sin(el) + rz * 0.12 * (b - 1) * 4], col(t, lit));
      });
    });
    const apex = mb.v([c[0], c[1], c[2] + rz], col(1, 0.9));
    for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < SEG; j++) { const j2 = (j + 1) % SEG; mb.f(rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]); }
    for (let j = 0; j < SEG; j++) mb.f(rings[ROWS - 1][j], rings[ROWS - 1][(j + 1) % SEG], apex);
  };
  {
    const mb = new MB();
    ([62, 85, 112, 140] as const).forEach((radius, idx) => {
      const k_ = 1 + 0.25 * idx;
      for (let i = 0; i < (lite ? 12 : 20); i++) {
        const a = (2 * Math.PI * (i + R.uniform(-0.4, 0.4))) / 20 + idx * 0.4, r = radius + R.uniform(-6, 6);
        const ad = ((a * 180) / Math.PI % 360 + 360) % 360;
        if (ad > 62 && ad < 118) continue; // (0.9.9.9.9.5: the World Tree stands there)
        for (let p = 0; p < 2; p++) {
          const off = p ? R.uniform(-9, 9) : 0, cx = r * Math.cos(a) - off * Math.sin(a), cy = r * Math.sin(a) + off * Math.cos(a);
          // (0.9.9.9.9.8 round 2: crowns, not cones — they stood as smooth grey peaks; rounder, in leafy lumps, lit on
          // the sun's side)
          const rr = R.uniform(11, 18) * k_ * (p ? 0.7 : 1), rz = R.uniform(20, 32) * k_ * (p ? 0.75 : 1), hz = 0.35 + 0.15 * idx, tint = R.uniform(0.85, 1.15);
          crown(mb, [cx, cy, -22], rr, rz, R.uniform(0, 50), (t, lit) => lerp3(mul3(TH.can_col, tint * (0.8 + 0.45 * lit)), mul3(HAZE_C, 0.7), clamp01(hz + 0.25 * t)));
        }
      }
    });
    group.add(new THREE.Mesh(mb.geo(), vcMat({ emit: 0.85, flat: false })));
  }

  // ── 0.9.9.9.9.5: the World Tree itself, as in the painting — straight ahead on the horizon, rising out of the clouds:
  // a huge ridged trunk that splits into boughs under a vast round crown (the 3D arena only had the tree under your
  // feet, so the place didn't look like its picture) ──
  {
    const TX = 0, TY = 118, BASE = -30;
    const LEAF = time === 'day' ? { lo: [0.07, 0.2, 0.05], hi: [0.36, 0.66, 0.17] } : time === 'sunset' ? { lo: [0.035, 0.05, 0.04], hi: [0.55, 0.36, 0.12] } : { lo: [0.006, 0.02, 0.018], hi: [0.04, 0.13, 0.1] };
    const haze = (c: readonly number[], k: number) => lerp3(c, HAZE_C, k);
    // the trunk: a ridged column that flares into roots at the bottom and splits into four boughs at the top
    const bark = new MB();
    const trunkRad = (z: number) => 9 + 8 * Math.exp(-(z - BASE) / 6) - 2 * sstep(BASE + 26, BASE + 44, z);
    const TS = lite ? 20 : 32, N = 14, H = 44;
    const rows = Array.from({ length: N }, (_, k) => {
      const z = BASE + (H * k) / (N - 1);
      return Array.from({ length: TS }, (_, s) => {
        const th = (2 * Math.PI * s) / TS, rid = Math.sin(9 * th + 0.15 * z), r = trunkRad(z) * (1 + 0.06 * rid + 0.03 * Math.sin(4 * th + 0.3 * z));
        let c = lerp3(TH.bark, TH.bark_hi, clamp01(0.5 + 0.5 * rid) * 0.45 + 0.4 * Math.max(0, Math.cos(th - MA)));
        c = lerp3(c, TH.moss, clamp01(noise2(th * 2, z * 0.1) - 0.45) * 1.2);
        return bark.v([TX + r * Math.cos(th), TY + r * Math.sin(th), z], haze(c, 0.18));
      });
    });
    for (let k = 0; k < N - 1; k++) for (let s = 0; s < TS; s++) { const s2 = (s + 1) % TS; bark.f(rows[k][s], rows[k + 1][s], rows[k + 1][s2], rows[k][s2]); }
    // boughs (0.9.9.9.9.5: grown out of the trunk, not stuck through it — they crossed each other and poked out of it):
    // each starts deep inside the trunk on its own side and curves up and outwards in its own direction, so no two
    // cross; the trunk's own ridges and light run along them, so the joins don't show
    const TOP = BASE + H;
    const bough = (az: number, reach: number, rise: number, r0: number, r1: number) => {
      const ca = Math.cos(az), sa = Math.sin(az), tr = trunkRad(TOP - 10);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(TX + ca * tr * 0.35, TY + sa * tr * 0.35, TOP - 16),
        new THREE.Vector3(TX + ca * tr * 0.55, TY + sa * tr * 0.55, TOP - 4),
        new THREE.Vector3(TX + ca * (tr * 0.7 + reach * 0.35), TY + sa * (tr * 0.7 + reach * 0.35) * 0.6, TOP + rise * 0.55),
        new THREE.Vector3(TX + ca * (tr * 0.6 + reach), TY + sa * (tr * 0.6 + reach) * 0.5, TOP + rise),
      ]);
      const SEG = 14, S = lite ? 10 : 14;
      const frames = curve.computeFrenetFrames(SEG, false);
      const rings = Array.from({ length: SEG + 1 }, (_, k) => {
        const t = k / SEG, p = curve.getPointAt(t), rad = r0 + (r1 - r0) * t ** 0.8;
        return Array.from({ length: S }, (_, j) => {
          const a = (2 * Math.PI * j) / S, nrm = frames.normals[k].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[k], Math.sin(a));
          const q = p.clone().addScaledVector(nrm, rad);
          const th = Math.atan2(q.y - TY, q.x - TX), rid = Math.sin(9 * th + 0.15 * q.z);
          let c = lerp3(TH.bark, TH.bark_hi, clamp01(0.5 + 0.5 * rid) * 0.45 + 0.4 * Math.max(0, Math.cos(th - MA)) * (0.6 + 0.4 * Math.max(0, nrm.z)));
          c = lerp3(c, TH.moss, clamp01(noise2(th * 2, q.z * 0.1) - 0.45) * 1.2);
          return bark.v([q.x, q.y, q.z], haze(c, 0.18));
        });
      });
      for (let k = 0; k < SEG; k++) for (let j = 0; j < S; j++) { const j2 = (j + 1) % S; bark.f(rings[k][j], rings[k + 1][j], rings[k + 1][j2], rings[k][j2]); }
    };
    // spread round the trunk (azimuths at least 50° apart), the long ones to the sides where the crown is widest
    for (const [deg, reach, rise, r1] of [[180, 26, 14, 2.2], [0, 25, 15, 2.2], [235, 15, 19, 2.4], [305, 15, 19, 2.4], [125, 17, 12, 2], [55, 17, 12, 2]] as const)
      bough((deg * Math.PI) / 180, reach, rise, 4.6, r1);
    const trunkMat = vcMat({ flat: false, surface: 'wood' }); trunkMat.fog = false;
    group.add(new THREE.Mesh(bark.geo(), trunkMat));
    // the crown: leafy domes in a big flattened ball, lit from the sun's side, darker underneath
    const leaves = new MB(false, 1);
    const RL = rand(77), CZ = TOP + 16;
    for (let i = 0; i < (lite ? 50 : 90); i++) {
      const u = RL.uniform(0, 2 * Math.PI), v = RL.uniform(-0.2, 1) * Math.PI / 2, k = Math.sqrt(RL.random());
      const cx = TX + Math.cos(u) * Math.cos(v) * 42 * k, cy = TY + Math.sin(u) * Math.cos(v) * 20 * k - 8, cz = CZ + Math.sin(v) * 15 * k;
      const rr = RL.uniform(7, 11) * (1.15 - 0.3 * k), tint = RL.uniform(0.88, 1.12);
      dome(leaves, [cx, cy, cz - rr * 0.35], rr, rr * 0.9, rr * 0.85, 12, 5, (t, th) => {
        const lit = clamp01(t * 0.8 + 0.35 * Math.cos(th - MA) + (cz - CZ) / 50);
        return haze(mul3(lerp3(LEAF.lo, LEAF.hi, lit), tint), 0.12);
      });
    }
    const leafMat = vcMat({ flat: false, morph: true }); leafMat.fog = false; // (round and soft, like the painting's crown)
    const crown = new THREE.Mesh(leaves.geo(), leafMat); crown.morphTargetInfluences = [0];
    crown.name = 'world-tree-crown';
    group.add(crown);
  }

  // ── light: orbs over the stones and the earth, fireflies above and below the edge, the veil ──
  const orbList: Array<{ p: P3; k: number; amp: number }> = [];
  for (let i = 0; i < Math.round(18 * TH.orb_k * (lite ? 0.6 : 1)); i++) { const a = R2.uniform(0, 6.283), r = 10.5 + (PR - 8.5) * Math.sqrt(R2.random()); orbList.push({ p: [r * Math.cos(a), r * Math.sin(a), R2.uniform(1, 6)], k: R2.uniform(0.8, 1.5), amp: R2.uniform(0.15, 0.4) }); }
  for (const [px, py, pz] of monoTops) orbList.push({ p: [px, py, pz + 0.9], k: 1.4, amp: R2.uniform(0.15, 0.4) });
  const wisps = orbs({ list: orbList, col: TH.orb_col, gain: 1.2 });
  group.add(wisps.group);
  const nf = Math.round(160 * TH.fire_k * (lite ? 0.5 : 1)), nb = Math.round(40 * TH.fire_k * (lite ? 0.5 : 1));
  let fi = 0;
  const flies = drifters({ r: R2, n: nf + nb, at: () => {
    if (fi++ < nf) { const a = R2.uniform(0, 6.283), r = (PR + 4) * Math.sqrt(R2.random()); return [r * Math.cos(a), r * Math.sin(a), 0.3 + 8.7 * R2.random() ** 1.6]; }
    const a = R2.uniform(0, 6.283), r = R2.uniform(PR + 2, PR + 14); return [r * Math.cos(a), r * Math.sin(a), R2.uniform(-45, -2)];
  }, move: () => [R2.uniform(-2, 2), R2.uniform(-2, 2), R2.uniform(0.3, 1.2)], col: TH.fire_col, size: 0.3, twinkle: true });
  if (nf + nb > 0) group.add(flies.obj);
  const washMb = new MB(true);
  wash(washMb, 9.4, 0.7, (x, y) => { const r = Math.hypot(x, y); return r < 0.01 ? 1 : sstep(0, 3, 9.4 - r) * (0.7 + 0.3 * noise2(r * 0.4, Math.atan2(y, x) * 6.4)); }, TH.wash_col, 0.28 * 0.5);
  group.add(new THREE.Mesh(washMb.geo(), additiveMat()));

  return {
    group, floor: 0.6,
    update(f) {
      rig.update(f);
      bushM.morphTargetInfluences![0] = pingpong(f, 60, 0.15, 1, 1);
      hedgeM.morphTargetInfluences![0] = pingpong(f, 90, 0.15, 1, 1);
      const crown = group.getObjectByName('world-tree-crown') as THREE.Mesh | undefined;
      if (crown?.morphTargetInfluences) crown.morphTargetInfluences[0] = pingpong(f, 140, 0, 0.6, 1); // (the crown breathes in the wind)
      const d = Math.sin(((f % 3600) / 3600) * Math.PI);
      for (const s of seas) s.m.rotation.z = s.s * d;
      wisps.update(f); flies.update(f);
    },
    sky: () => rig.envMap(), accent: [0.45, 1, 0.62], // (0.9.9.9.9.5)
    key: { dir: BODIES[0], color: TH.key_col, intensity: TH.key_e },
    ambient: { sky: mul3(TH.fill_col, 0.6), ground: TH.earth_b, intensity: time === 'night' ? 0.4 : time === 'day' ? 0.8 : 0.5 },
    fog: { color: TH.fog, near: 50, far: 150 },
    lights: [{ pos: [0, 0, 3.5], color: TH.arena_col, intensity: 0.45, dist: 14 }, ...monoTops.slice(0, 4).map((p) => ({ pos: [p[0], p[1], p[2] + 0.9] as P3, color: TH.orb_light_col as C3, intensity: 0.35, dist: 8, flicker: 0.2 }))],
    dispose() { rig.dispose(); disposeGroup(group); },
  };
}
