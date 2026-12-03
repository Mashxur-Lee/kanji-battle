// CASTLE arena (port of Castle.txt): a glowing slab arena in the middle of a battlefield — a castle on each
// side (both players see one) with lit windows, gate torches and waving flags, a road to each gate, braziers
// and red banners round the arena, duelling warrior silhouettes that clash, the fallen, a distant army that
// surges forward, dead grass and drifting embers.
import * as THREE from 'three';
import {
  MB, clamp01, dayTheme, disposeGroup, drifters, emitMat, fbm2, flameGeo, glowMat, grass, ground, lerp3, mul3, noise2, pingpong, rad, rand,
  skyRig, slabArena, sph, sstep, stoneAt, vcMat, type C3, type Env, type P3, type Theme,
} from './kit';

const THEMES: Record<'SUNSET' | 'NIGHT', Theme> = {
  SUNSET: {
    body: 'sun', body_az: 62, body_el: 6, body_r: 0.055, body_span: 4.8, body_tint: [1, 0.72, 0.5], body_halo: [0.8, 0.15, 0.1], body_rings: [[2.4, 0.14], [4.5, 0.08]], exposure: 1,
    stops: [[-90, [0.03, 0.01, 0.02]], [-2, [0.1, 0.04, 0.05]], [0, [0.3, 0.12, 0.14]], [3, [0.4, 0.1, 0.08]], [8, [0.3, 0.05, 0.06]], [16, [0.12, 0.02, 0.04]], [30, [0.05, 0.008, 0.025]], [55, [0.02, 0.005, 0.02]], [90, [0.012, 0.004, 0.015]]],
    glow: [[0.6, 0.22, [0.8, 0.15, 0.08]], [0.2, 0.45, [0.9, 0.3, 0.12]], [0.06, 1.2, [1, 0.6, 0.3]]],
    hw0: 0.6, anti: 0, anti_col: [0, 0, 0], stars: 0.15, star_n: 800,
    far1: [0.12, 0.08, 0.1], far2: [0.07, 0.04, 0.06],
    cloud_scale: 1.6, cov0: 0.52, cov1: 0.72, cloud_opacity: 0.9, cloud_max: 0.7,
    cloud_lit_near: [0.45, 0.16, 0.15], cloud_lit_far: [0.3, 0.1, 0.13], cloud_shadow: [0.1, 0.03, 0.06], cloud_rim: [0.6, 0.25, 0.2],
    g_near: [0.03, 0.014, 0.024], g_far: [0.008, 0.004, 0.01], g_road: [0.06, 0.035, 0.035],
    stone: [[0.2, 0.15, 0.18], [0.24, 0.18, 0.21], [0.17, 0.13, 0.16], [0.27, 0.21, 0.23]], rim_stone: [0.25, 0.19, 0.21], moss: [0.04, 0.025, 0.025],
    cs_stone: [0.045, 0.032, 0.045], cs_roof: [0.02, 0.012, 0.022], win_col: [1, 0.65, 0.2], win_emit: 3, flag_col: [0.45, 0.03, 0.07], torch_col: [1, 0.45, 0.12],
    sil: [0.012, 0.006, 0.012], sil_rim: [0.3, 0.1, 0.07], banner: [0.4, 0.03, 0.06],
    glow_col: [0.95, 0.35, 0.1], line_col: [1, 0.5, 0.15], rune_col: [1, 0.72, 0.3],
    grass_tip: [0.12, 0.05, 0.06], grass_base: [0.02, 0.01, 0.015], ember_col: [1, 0.5, 0.15],
    emit: 0.9, sparkles: 5, world: [0.15, 0.06, 0.08], fog: [0.3, 0.12, 0.14],
    key_col: [1, 0.5, 0.25], key_e: 3, fill_col: [0.55, 0.3, 0.6], arena_col: [1, 0.55, 0.25],
  },
  NIGHT: {
    body: 'moon', body_az: 62, body_el: 38, body_r: 0.034, body_span: 3.5, body_tint: [1, 0.88, 0.72], body_halo: [0.55, 0.45, 0.7], body_rings: [[1.75, 0.1], [3.25, 0.06]], exposure: 1,
    stops: [[-90, [0.004, 0.003, 0.01]], [-2, [0.02, 0.02, 0.05]], [0, [0.06, 0.05, 0.12]], [5, [0.04, 0.03, 0.1]], [15, [0.02, 0.015, 0.07]], [40, [0.008, 0.006, 0.04]], [90, [0.003, 0.002, 0.02]]],
    glow: [[0.5, 0.006, [0.45, 0.4, 0.8]], [0.11, 0.012, [0.7, 0.62, 0.85]], [0.03, 0.04, [0.9, 0.8, 0.8]]],
    hw0: 0.8, anti: 0, anti_col: [0, 0, 0], stars: 1, star_n: 4000,
    far1: [0.025, 0.022, 0.055], far2: [0.012, 0.01, 0.03],
    cloud_scale: 1.6, cov0: 0.55, cov1: 0.76, cloud_opacity: 0.6, cloud_max: 0.7,
    cloud_lit_near: [0.1, 0.1, 0.2], cloud_lit_far: [0.05, 0.05, 0.12], cloud_shadow: [0.01, 0.01, 0.03], cloud_rim: [0.14, 0.14, 0.26],
    g_near: [0.014, 0.012, 0.028], g_far: [0.004, 0.004, 0.012], g_road: [0.03, 0.026, 0.045],
    stone: [[0.14, 0.13, 0.2], [0.17, 0.16, 0.24], [0.12, 0.11, 0.17], [0.2, 0.18, 0.27]], rim_stone: [0.17, 0.16, 0.23], moss: [0.02, 0.03, 0.03],
    cs_stone: [0.03, 0.026, 0.05], cs_roof: [0.012, 0.01, 0.025], win_col: [1, 0.7, 0.25], win_emit: 4, flag_col: [0.25, 0.02, 0.05], torch_col: [1, 0.5, 0.15],
    sil: [0.006, 0.005, 0.012], sil_rim: [0.08, 0.09, 0.2], banner: [0.2, 0.02, 0.05],
    glow_col: [0.3, 0.4, 1], line_col: [0.4, 0.55, 1], rune_col: [0.65, 0.8, 1],
    grass_tip: [0.05, 0.07, 0.15], grass_base: [0.01, 0.01, 0.03], ember_col: [1, 0.5, 0.15],
    emit: 1, sparkles: 8, world: [0.01, 0.01, 0.04], fog: [0.05, 0.05, 0.12],
    key_col: [0.6, 0.65, 1], key_e: 1.2, fill_col: [0.3, 0.25, 0.6], arena_col: [0.55, 0.6, 1],
  },
};

const CASTLE_DIST = 78, CASTLE_ANGLES = [90, 270];

// 0.9.9.9.9.8 (round 17): the battle's figures, moved in the vertex shader (see "the battle round the arena" below).
// kwRoot: the feet and the way the figure faces; kwAnim: kind (0 a duel with sword or axe, 1 with a spear, 2 the far
// army, 3 a runner, 4 a rider, 9 still), phase, speed, seed (a duellist's side; a standard bearer's is 10 or more);
// kwPivot: the joint its limb turns about, and which limb.
const CROWD_HEAD = /* glsl */ `
uniform float kwT;
attribute vec4 kwRoot;
attribute vec4 kwAnim;
attribute vec4 kwPivot;
vec3 kwRot(vec3 v, vec3 a, float an) { float c = cos(an), s = sin(an); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
float kwHash(float n) { return fract(sin(n) * 43758.5453); }
float kwGround(vec2 p) { // (the arena's ground, as gh() makes it)
  float r = length(p);
  float h = clamp((r - 12.0) / 10.0, 0.0, 1.0) * 0.35 * (sin(p.x * 0.09) + cos(p.y * 0.11) + 0.5 * sin((p.x + p.y) * 0.19));
  h += clamp((r - 60.0) / 60.0, 0.0, 1.0) * 3.0 * sin(p.x * 0.05 + 1.0) * cos(p.y * 0.04);
  return h * smoothstep(22.0, 40.0, length(p - vec2(0.0, ${CASTLE_DIST.toFixed(1)}))) * smoothstep(22.0, 40.0, length(p - vec2(0.0, -${CASTLE_DIST.toFixed(1)})));
}`;
const CROWD_MOVE = /* glsl */ `
{
  float kwKind = kwAnim.x, kwPart = kwPivot.w;
  vec3 kwFeet = kwRoot.xyz, kwF = vec3(cos(kwRoot.w), sin(kwRoot.w), 0.0), kwS = vec3(sin(kwRoot.w), -cos(kwRoot.w), 0.0), kwZ = vec3(0.0, 0.0, 1.0);
  float aArm = 0.0, aShield = 0.0, aLeg = 0.0, aFore = 0.0, aHind = 0.0, kwFwd = 0.0, kwLean = 0.0, kwBob = 0.0, kwThrust = 0.0, kwSpin = 0.0;
  vec2 kwAt = kwFeet.xy;
  if (kwKind > 8.5) {
  } else if (kwKind < 1.5) { // a duel, bout after bout: who strikes is drawn for each (now and then neither)
    float t = kwT * kwAnim.z + kwAnim.y, n = floor(t), u = fract(t), h = kwHash(n * 12.9898 + kwAnim.y * 78.233);
    float who = h < 0.15 ? -1.0 : (h < 0.575 ? 0.0 : 1.0);
    float hit = smoothstep(0.35, 0.52, u) - smoothstep(0.6, 1.0, u);
    if (abs(who - kwAnim.w) < 0.5) { // striking: over the head and down, or the spear thrust; a step in
      if (kwKind > 0.5) { kwThrust = 0.6 * hit; aArm = 0.15 * hit; }
      else aArm = 0.9 * smoothstep(0.0, 0.4, u) - 2.0 * smoothstep(0.4, 0.52, u) + 1.1 * smoothstep(0.6, 1.0, u);
      kwFwd = 0.35 * hit; kwLean = -0.12 * hit; aLeg = 0.3 * hit;
    } else if (who > -0.5) { // the shield up, a step back
      float back = smoothstep(0.48, 0.58, u) - smoothstep(0.7, 1.0, u);
      aShield = 0.8 * (smoothstep(0.25, 0.42, u) - smoothstep(0.65, 0.95, u));
      kwFwd = -0.25 * back; kwLean = 0.1 * back; aLeg = -0.25 * back; aArm = 0.2 * sin(u * 6.2832);
    } else { // both wary, weapons up
      aArm = 0.3 + 0.1 * sin(u * 6.2832); aShield = 0.35; aLeg = 0.15 * sin(u * 6.2832);
    }
    kwBob = 0.025 * sin(t * 12.566);
    kwSpin = 0.5 * sin(kwT * 0.21 + kwAnim.y * 3.0); kwAt = kwFeet.xy + kwF.xy; // (the pair circles)
  } else if (kwKind < 2.5) { // the army: the clump surges and falls back, walking; now and then a cry, spears up
    float t = kwT * kwAnim.z + kwAnim.y, go = abs(cos(t)), w = kwT * 6.0 + kwAnim.w * 6.2832;
    kwFwd = (0.8 + 0.6 * fract(kwAnim.w * 7.0)) * sin(t);
    aLeg = 0.5 * go * sin(w); kwBob = 0.04 * go * abs(sin(w)); kwLean = -0.1 * go;
    aArm = kwAnim.w > 9.5 ? 0.25 * sin(kwT * 1.3 + kwAnim.w) : 1.3 * smoothstep(0.6, 0.95, sin(kwT * 0.31 + kwAnim.w * 40.0)) + 0.2 * go * sin(w);
    aShield = 0.3 * go;
  } else { // runners and riders, round the field
    kwSpin = kwT * kwAnim.z; kwAt = vec2(0.0);
    if (kwKind < 3.5) { float w = kwT * 9.0 + kwAnim.w * 6.2832; aLeg = 0.75 * sin(w); aArm = -0.5 * sin(w); aShield = 0.5 * sin(w); kwLean = -0.18; kwBob = 0.07 * abs(cos(w)); }
    else { float w = kwT * 7.5 + kwAnim.w * 6.2832; aFore = 0.6 * sin(w); aHind = 0.6 * sin(w + 1.7); kwBob = 0.1 * sin(2.0 * w); kwLean = 0.05 * sin(w); aArm = 0.12 * sin(w); }
  }
  vec3 kwP = transformed, kwPv = kwPivot.xyz;
  if (kwPart > 0.5) {
    float an = kwPart < 1.5 ? aArm : kwPart < 2.5 ? aShield : kwPart < 3.5 ? aLeg : kwPart < 4.5 ? -aLeg : kwPart < 5.5 ? aFore : aHind;
    kwP = kwPv + kwRot(kwP - kwPv, kwS, an);
    if (kwPart < 1.5) kwP += kwF * kwThrust;
  }
  kwP = kwFeet + kwRot(kwP - kwFeet, kwS, kwLean) + kwF * kwFwd + kwZ * kwBob;
  if (kwSpin != 0.0) {
    vec3 c = vec3(kwAt, 0.0);
    kwP = c + kwRot(kwP - c, kwZ, kwSpin);
    if (kwKind > 2.5) { vec3 f2 = c + kwRot(vec3(kwFeet.xy, 0.0) - c, kwZ, kwSpin); kwP.z += kwGround(f2.xy) - kwFeet.z; }
  }
  transformed = kwP;
}`;

export function buildCastle(time: 'day' | 'sunset' | 'night', lite: boolean): Env {
  const TH = time === 'night' ? THEMES.NIGHT : time === 'day'
    ? { ...dayTheme(THEMES.SUNSET), win_emit: 1, sil_rim: [0.35, 0.35, 0.4], sil: [0.05, 0.05, 0.06], banner: [0.55, 0.05, 0.08], flag_col: [0.6, 0.05, 0.1], glow_col: [0.95, 0.5, 0.2], // (0.9.9.9.9.5: light grey stone, slate roofs, a green meadow and a dirt road, as in the painting — it was a dark keep on brown grass)
      grass_tip: [0.36, 0.56, 0.17], grass_base: [0.08, 0.15, 0.05], g_near: [0.17, 0.31, 0.09], g_far: [0.15, 0.27, 0.1], g_road: [0.36, 0.3, 0.21], cs_stone: [0.5, 0.48, 0.46], cs_roof: [0.24, 0.27, 0.34] }
    : THEMES.SUNSET;
  const E = TH.emit, G = E * 0.75;
  const R = rand(13), R2 = rand(41);
  const group = new THREE.Group();
  const BODIES = [sph(TH.body_az, TH.body_el)];
  const CPOS = CASTLE_ANGLES.map((a) => [CASTLE_DIST * Math.cos(rad(a)), CASTLE_DIST * Math.sin(rad(a))]);
  const SUN_AZ = rad(TH.body_az), SUN_H = [Math.cos(SUN_AZ), Math.sin(SUN_AZ)];
  const WIND: P3 = (() => { const v = new THREE.Vector3(0.8, 0.6, 0).normalize(); return [v.x, v.y, 0]; })();
  const lane = (deg: number, r: number, rmin: number) => { const d = ((deg % 360) + 360) % 360; return d > 255 && d < 285 && r > rmin; };
  const STONES: C3[] = TH.stone;
  const gh = (x: number, y: number) => {
    const r = Math.hypot(x, y);
    let h = clamp01((r - 12) / 10) * 0.35 * (Math.sin(x * 0.09) + Math.cos(y * 0.11) + 0.5 * Math.sin((x + y) * 0.19));
    h += clamp01((r - 60) / 60) * 3 * Math.sin(x * 0.05 + 1) * Math.cos(y * 0.04);
    for (const [cx, cy] of CPOS) h *= sstep(22, 40, Math.hypot(x - cx, y - cy));
    return h;
  };
  const roadW = (x: number, y: number) => {
    let w = 0;
    for (const deg of CASTLE_ANGLES) {
      const a = rad(deg), dx = Math.cos(a), dy = Math.sin(a), al = x * dx + y * dy, lat = Math.abs(-x * dy + y * dx);
      if (al > 9) w = Math.max(w, Math.exp(-((lat / 4) ** 2)) * sstep(9, 16, al) * (1 - sstep(CASTLE_DIST - 10, CASTLE_DIST - 2, al)));
    }
    return w;
  };
  const groundColor = (x: number, y: number): C3 => {
    const t = clamp01((Math.hypot(x, y) - 10) / 70) ** 0.8, n = fbm2(x * 0.06 + 3, y * 0.06 - 7, 3);
    return lerp3(mul3(lerp3(TH.g_near, TH.g_far, t), 0.75 + 0.5 * n), TH.g_road, roadW(x, y) * 0.8);
  };
  group.add(new THREE.Mesh(ground([0, 4, 8, 10, 12, 13, 14, 16, 18, 21, 24, 28, 33, 40, 48, 57, 65, 72, 90, 110, 140], 64, gh, groundColor), vcMat({ flat: false, surface: 'ground' })));

  // ── the arena, braziers, banners ──
  group.add(slabArena({ th: TH, r: R2, z0: -0.4, h: 1, rimZ0: -0.6, rimH: 0.95, glowZ0: -0.3, glowH: 0.75, lineCol: TH.line_col, runeCol: TH.rune_col, glowCol: TH.glow_col, glow: G }));
  const stone = new MB();
  const cyl = (r: number, z0: number, h: number, seg: number, base: readonly number[], at: [number, number]) => {
    const seed = R2.uniform(0, 50);
    const col = (p: P3, t: number) => stoneAt(base, t, p[0], p[1], seed, TH.moss);
    const ring = (z: number, t: number) => Array.from({ length: seg }, (_, s) => { const a = (2 * Math.PI * s) / seg, p: P3 = [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a), z]; return stone.v(p, col(p, t)); });
    const b = ring(z0, 0), t = ring(z0 + h, 1), b2 = ring(z0, 0), t2 = ring(z0 + h, 1);
    for (let s = 0; s < seg; s++) { const s2 = (s + 1) % seg; stone.f(b2[s], b2[s2], t2[s2], t2[s]); }
    stone.f(...t); stone.f(...[...b].reverse());
  };
  const flames: Array<{ m: THREE.Mesh; keys: Array<[number, number, number]> }> = [];
  const flameG = flameGeo(), flameM = glowMat({ gain: 1.05 });
  const lights: Env['lights'] = [];
  for (const deg of [45, 135, 225, 315]) {
    const a = rad(deg), x = 9.35 * Math.cos(a), y = 9.35 * Math.sin(a);
    cyl(0.4, 0.3, 1.1, 12, STONES[3], [x, y]); cyl(0.55, 1.4, 0.3, 12, STONES[0], [x, y]);
    const m = new THREE.Mesh(flameG, flameM); m.position.set(x, y, 1.75); group.add(m);
    flames.push({ m, keys: Array.from({ length: 451 }, () => [R.uniform(0.7, 0.95), R.uniform(0.7, 0.95), R.uniform(1.3, 1.9)]) });
    lights.push({ pos: [x, y, 2.5], color: TH.torch_col, intensity: 0.7, dist: 9, flicker: 0.25 });
  }
  const poles = new MB(), cloth = new MB(false, 2);
  const boxInto = (mb: MB, c: P3, s: P3, rotz: number, col: (p: P3) => readonly number[]) => {
    const cz = Math.cos(rotz), sz = Math.sin(rotz);
    const V = (x: number, y: number, z: number) => { const lx = x * s[0], ly = y * s[1]; const p: P3 = [c[0] + lx * cz - ly * sz, c[1] + lx * sz + ly * cz, c[2] + z * s[2]]; return mb.v(p, col(p)); };
    for (const f of [[[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]], [[-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5]], [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]], [[0.5, 0.5, -0.5], [-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5]], [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]], [[-0.5, 0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5]]]) mb.f(...f.map(([x, y, z]) => V(x, y, z)));
  };
  const nBanners = lite ? 6 : 10;
  for (let i = 0; i < nBanners; i++) {
    const a = (2 * Math.PI * (i + R2.uniform(-0.2, 0.2))) / nBanners, r = R2.uniform(14, 20), x = r * Math.cos(a), y = r * Math.sin(a), z0 = gh(x, y), H = R2.uniform(6, 9);
    const sc = () => TH.cs_stone;
    boxInto(poles, [x, y, z0 + (H - 0.2) / 2], [0.2, 0.2, H + 0.2], Math.PI / 4, sc);
    const ang = R2.uniform(0, 3.14), tang = [-Math.sin(ang), Math.cos(ang)], nrm = [Math.cos(ang), Math.sin(ang)];
    boxInto(poles, [x, y, z0 + H - 0.2], [0.08, 1.3, 0.08], ang, sc);
    const top: P3 = [x, y, z0 + H - 0.3];
    const wave = (rr: number, ph: number): [number, number, number] => { const k = (0.35 * Math.sin(1.4 * rr + ph) * rr) / 5; return [nrm[0] * k + WIND[0] * (0.15 * rr) / 5, nrm[1] * k + WIND[1] * (0.15 * rr) / 5, 0]; };
    const rows = Array.from({ length: 6 }, (_, rr) => Array.from({ length: 3 }, (_, c) => cloth.v([top[0] + tang[0] * (c - 1) * 0.6, top[1] + tang[1] * (c - 1) * 0.6, top[2] - rr * 0.6], mul3(TH.banner, 1 - (0.35 * rr) / 5), [wave(rr, 0), wave(rr, Math.PI)])));
    const tip = cloth.v([top[0], top[1], top[2] - 3.6], mul3(TH.banner, 0.6), [wave(6, 0), wave(6, Math.PI)]);
    for (let rr = 0; rr < 5; rr++) for (let c = 0; c < 2; c++) cloth.f(rows[rr][c], rows[rr][c + 1], rows[rr + 1][c + 1], rows[rr + 1][c]);
    cloth.f(rows[5][0], rows[5][1], tip); cloth.f(rows[5][1], rows[5][2], tip);
  }
  const clothMat = vcMat({ double: true, morph: true });
  const banners = new THREE.Mesh(cloth.geo(), clothMat); banners.morphTargetInfluences = [0, 0];
  group.add(new THREE.Mesh(poles.geo(), vcMat({ surface: 'wood' })), banners, new THREE.Mesh(stone.geo(), vcMat({ surface: 'stone' })));

  // ── the castles ──
  // 0.9.9.9.9.8 (round 17, the owner: "the castle on castle arena is very low poly and poorly designed, can you make it
  // look like a really good castle?"): it was a box of a wall between two square towers and a square keep, each under a
  // four-sided roof. Now round corner towers stand on battered feet, with galleries on corbels (machicolations) under
  // tall flared cones with dormers; the gate is a pointed arch of cut stones between two round towers, its doors behind a
  // half-raised portcullis, a banner over it and the drawbridge down; curtain walls with arrow slits and machicolated
  // parapets go all round; the keep has a turret at each corner, a hipped roof and a stair tower with the tallest spire;
  // the roofs of a hall and a chapel (a rose window, a bell-cote) show over the wall, and two towers at the back. The
  // windows are pointed lancets, lit at dusk and at night (by day most are dark glass). Still flat, vertex-coloured shapes
  // in a few meshes with the same materials (bricks, roof tiles, planks); the phones' light mode leaves out the small parts.
  const castleFlags: THREE.Mesh[] = [];
  const SEG = lite ? 14 : 28;
  const litShare = time === 'day' ? 0.3 : 0.8;
  const WOOD: C3 = time === 'day' ? [0.2, 0.12, 0.07] : [0.04, 0.025, 0.02];
  const GLASS: C3 = time === 'day' ? [0.05, 0.06, 0.08] : [0.005, 0.005, 0.008];
  const CUBE: Array<[number[][], P3]> = [
    [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]],
    [[[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [0, -1, 0]],
    [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [0, 1, 0]],
    [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [1, 0, 0]],
    [[[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [-1, 0, 0]],
    [[[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]], [0, 0, -1]],
  ];
  type Col = (p: P3) => readonly number[];
  type UV = Array<[number, number]>;
  const flat = (c: readonly number[]): Col => () => c;
  /** a pointed window (across, up), w wide, its sides h tall */
  const lancet = (w: number, h: number): UV => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [w * 0.28, h + w * 0.45], [0, h + w * 0.62], [-w * 0.28, h + w * 0.45], [-w / 2, h]];
  const rect = (u0: number, u1: number, v0: number, v1: number): UV => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  CASTLE_ANGLES.forEach((deg, idx) => {
    const body = new MB(), roofs = new MB(), wins = new MB(), gate = new MB(), torches = new MB(), flags = new MB(false, 2);
    const RC = rand(71 + idx);
    const a = rad(deg), loc: P3 = [CASTLE_DIST * Math.cos(a), CASTLE_DIST * Math.sin(a), 0], rz = a - Math.PI / 2, cz = Math.cos(rz), sz = Math.sin(rz);
    // (in the castle's own frame: x across, y away from the arena, z up)
    const W = (p: P3): P3 => [loc[0] + p[0] * cz - p[1] * sz, loc[1] + p[0] * sz + p[1] * cz, p[2]];
    /** the stone: worn (noise), darker at the foot and in the shade (`shade`); `k` sets one building apart */
    const scol = (k = 1, shade = 0): Col => (p) => {
      const n = noise2(p[0] * 0.55 + p[1] * 0.4 + idx * 10, p[2] * 0.55), ao = 0.6 + 0.4 * clamp01(p[2] / 4);
      return mul3(TH.cs_stone, k * ao * (1 - shade) * (0.78 + 0.44 * n) * (0.85 + 0.3 * clamp01(p[2] / 32)));
    };
    const rcol = (k = 1): Col => (p) => mul3(TH.cs_roof, k * (0.8 + 0.3 * noise2(p[0] * 0.5 + idx * 7, p[2] * 0.5 + p[1] * 0.3)) * (0.85 + 0.3 * clamp01((p[2] - 18) / 22)));
    const DARK = flat(mul3(TH.cs_stone, 0.12)), IRON = flat(mul3(TH.cs_stone, 0.22)), SOFFIT = flat(mul3(TH.cs_roof, 0.7));
    /** a flat polygon (convex), turned to face `out` */
    const poly = (mb: MB, pts: P3[], out: readonly number[], col: Col) => {
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
      }
      const ps = nx * out[0] + ny * out[1] + nz * out[2] < 0 ? [...pts].reverse() : pts;
      mb.f(...ps.map((p) => mb.v(W(p), col(p))));
    };
    /** a roof plane and its underside (seen from below past the eaves) */
    const slab = (pts: P3[], out: readonly number[], col: Col) => { poly(roofs, pts, out, col); poly(roofs, pts, out.map((v) => -v), SOFFIT); };
    /** a box: centre, size, turned `rot` about z; `foot` pushes the bottom of its −y side out (a battered wall), `taper`
     *  narrows its top, `under` closes its bottom (seen from below) */
    const box = (mb: MB, c: P3, s: P3, col: Col, o: { rot?: number; foot?: number; taper?: number; under?: boolean } = {}) => {
      const cr = Math.cos(o.rot ?? 0), sr = Math.sin(o.rot ?? 0);
      const P = (x: number, y: number, z: number): P3 => {
        const k = z > 0 ? 1 - (o.taper ?? 0) : 1, lx = (x * s[0] * k) / 2;
        let ly = (y * s[1] * k) / 2;
        if (o.foot && y < 0 && z < 0) ly -= o.foot;
        return [c[0] + lx * cr - ly * sr, c[1] + lx * sr + ly * cr, c[2] + (z * s[2]) / 2];
      };
      for (const [f, n] of CUBE) if (n[2] >= 0 || o.under) poly(mb, f.map(([x, y, z]) => P(x, y, z)), [n[0] * cr - n[1] * sr, n[0] * sr + n[1] * cr, n[2]], col);
    };
    /** a band round (x, y) from (z0, r0) to (z1, r1): a wall, a cone, a ring seen from above (z0 = z1, r1 < r0) or below
     *  (r1 > r0); it faces outwards when it rises, inwards when z1 < z0 */
    const tube = (mb: MB, x: number, y: number, z0: number, z1: number, r0: number, r1: number, col: Col, o: { seg?: number; a0?: number; a1?: number } = {}) => {
      const n = o.seg ?? SEG, a0 = o.a0 ?? 0, a1 = o.a1 ?? 2 * Math.PI;
      const ring = (z: number, r: number) => Array.from({ length: n + 1 }, (_, s) => { const t = a0 + ((a1 - a0) * s) / n, p: P3 = [x + r * Math.cos(t), y + r * Math.sin(t), z]; return mb.v(W(p), col(p)); });
      const b = ring(z0, r0), t = ring(z1, r1);
      for (let s = 0; s < n; s++) mb.f(b[s], b[s + 1], t[s + 1], t[s]);
    };
    /** a piece of a ring (a merlon, a corbel) between the angles t0 and t1 */
    const sector = (mb: MB, x: number, y: number, rIn: number, rOut: number, t0: number, t1: number, z0: number, z1: number, col: Col, under = false) => {
      const o = { seg: Math.max(1, Math.round(((t1 - t0) * rOut) / 0.9)), a0: t0, a1: t1 };
      tube(mb, x, y, z0, z1, rOut, rOut, col, o); tube(mb, x, y, z1, z0, rIn, rIn, col, o); tube(mb, x, y, z1, z1, rOut, rIn, col, o);
      if (under) tube(mb, x, y, z0, z0, rIn, rOut, col, o);
      for (const [t, sg] of [[t0, -1], [t1, 1]]) {
        const c = Math.cos(t), s = Math.sin(t);
        poly(mb, [[x + rIn * c, y + rIn * s, z0], [x + rOut * c, y + rOut * s, z0], [x + rOut * c, y + rOut * s, z1], [x + rIn * c, y + rIn * s, z1]], [-s * sg, c * sg, 0], col);
      }
    };
    /** a polygon of (across, up) points on a face at (x, y) whose outward direction is the angle th, `off` in front of it */
    const onFace = (mb: MB, x: number, y: number, th: number, off: number, z: number, pts: UV, col: Col) => {
      const nx = Math.cos(th), ny = Math.sin(th);
      poly(mb, pts.map(([u, v]): P3 => [x + nx * off - ny * u, y + ny * off + nx * u, z + v]), [nx, ny, 0], col);
    };
    /** a lancet window: its recess, then the glass (lit, or dark glass); off: 0.04 on a flat face, more on a round one */
    const windowAt = (x: number, y: number, th: number, z: number, w: number, h: number, off = 0.04) => {
      onFace(body, x, y, th, off, z - 0.15, lancet(w + 0.3, h + 0.2), scol(0.42));
      const on = RC.random() < litShare;
      onFace(on ? wins : body, x, y, th, off + 0.04, z, lancet(w, h), on ? flat([1, 1, 1]) : flat(GLASS));
    };
    /** an arrow slit, its foot splayed (a cross looked like a grave's from afar) */
    const slit = (x: number, y: number, th: number, z: number, off = 0.05) => onFace(body, x, y, th, off, z, [[-0.2, 0], [0.2, 0], [0.1, 0.22], [0.1, 1.6], [-0.1, 1.6], [-0.1, 0.22]], DARK);
    /** the frame of a line p0 → p1 (its outside on the right): s along it, o outwards */
    const along = (p0: readonly number[], p1: readonly number[]) => {
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, rot = Math.atan2(dy, dx);
      const at = (s: number, o: number): [number, number] => [p0[0] + ux * s + uy * o, p0[1] + uy * s - ux * o];
      const bx = (mb: MB, s0: number, s1: number, o0: number, o1: number, z0: number, z1: number, col: Col, x: { under?: boolean; foot?: number } = {}) => {
        const [cx, cy] = at((s0 + s1) / 2, (o0 + o1) / 2);
        box(mb, [cx, cy, (z0 + z1) / 2], [s1 - s0, o1 - o0, z1 - z0], col, { rot, ...x });
      };
      return { L, at, bx, out: Math.atan2(-ux, uy) };
    };
    /** merlons along a line, o0 … o1 across it */
    const merlons = (p0: readonly number[], p1: readonly number[], o0: number, o1: number, z: number, h: number, col: Col) => {
      const A = along(p0, p1), g = 0.75, n = Math.max(1, Math.round((A.L + g) / (1.15 + g))), m = (A.L - g * (n - 1)) / n;
      for (let i = 0; i < n; i++) A.bx(body, i * (m + g), i * (m + g) + m, o0, o1, z, z + h, col);
    };
    /** a machicolated parapet along a face line (outside on the right) whose wall ends at z: corbels, the parapet standing
     *  out past them, merlons */
    const machi = (p0: readonly number[], p1: readonly number[], z: number, k = 1) => {
      const A = along(p0, p1);
      if (!lite) for (let s = 0.55; s < A.L - 0.3; s += 1.45) A.bx(body, s - 0.2, s + 0.2, -0.1, 0.6, z - 1, z, scol(k * 0.9), { under: true });
      A.bx(body, -0.2, A.L + 0.2, -0.2, 0.6, z, z + 1.3, scol(k), { under: true });
      merlons(p0, p1, -0.1, 0.6, z + 1.3, 1.15, scol(k));
    };
    /** a curtain wall along its middle line c0 → c1 (outside on the right), th thick, h to its wall-walk */
    const wall = (c0: readonly number[], c1: readonly number[], th: number, h: number, k = 1) => {
      const A = along(c0, c1);
      A.bx(body, 0, A.L, -th / 2, th / 2, 0, 2.6, scol(k), { foot: 0.7 });
      A.bx(body, 0, A.L, -th / 2, th / 2, 2.6, h, scol(k));
      A.bx(body, 0, A.L, th / 2 - 0.1, th / 2 + 0.15, 2.55, 2.85, scol(k * 1.05), { under: true }); // (a string course)
      for (let s = 3.2; s < A.L - 2.5; s += 3.6) { const [x, y] = A.at(s, th / 2); slit(x, y, A.out, 5.6); }
      machi(A.at(0, th / 2), A.at(A.L, th / 2), h, k);
    };
    /** a conical roof on a round top of radius r at z: flared eaves standing out `eave`, `h` tall; returns its peak */
    const cone = (x: number, y: number, z: number, r: number, eave: number, h: number, seg = SEG) => {
      tube(roofs, x, y, z, z, r - 0.02, r + eave, SOFFIT, { seg });
      tube(roofs, x, y, z, z + eave * 0.75, r + eave, r + 0.05, rcol(), { seg });
      tube(roofs, x, y, z + eave * 0.75, z + h, r + 0.05, 0, rcol(), { seg });
      return z + h;
    };
    /** a swallow-tailed flag from (x0, y0), z0 up to z0 + h, w long, waving */
    const flag = (x0: number, y0: number, z0: number, w: number, h: number) => {
      const us = [0, 0.2, 0.4, 0.6, 0.82];
      const dl = (u: number, ph: number): [number, number, number] => { const wv = 0.5 * h * Math.sin(7 * u + ph) * u, wz = 0.1 * h * Math.sin(5 * u + ph) * u; return [-wv * sz, wv * cz, wz]; };
      const V = (x: number, z: number, u: number) => flags.v(W([x, y0, z]), TH.flag_col, [dl(u, 0), dl(u, Math.PI)]);
      const top = us.map((u) => V(x0 + w * u, z0 + h, u)), bot = us.map((u) => V(x0 + w * u, z0, u));
      const tt = V(x0 + w, z0 + h, 1), tb = V(x0 + w, z0, 1), nt = V(x0 + 0.9 * w, z0 + h / 2, 0.9);
      for (let k = 0; k < 4; k++) flags.f(bot[k], bot[k + 1], top[k + 1], top[k]);
      flags.f(top[4], tt, nt); flags.f(bot[4], nt, tb); flags.f(top[4], nt, bot[4]);
    };
    /** a flagpole on a peak, its flag at the top */
    const flagAt = (x: number, y: number, z: number, w: number, h: number) => { box(body, [x, y, z + 1.6], [0.11, 0.11, 3.4], flat(mul3(TH.cs_stone, 0.35))); flag(x, y, z + 3.2 - h, w, h); };
    /** a dormer window on a cone (radius rc at its foot z, peak at top), facing the angle th */
    const dormer = (x: number, y: number, z: number, rc: number, top: number, th: number) => {
      const zd = z + (top - z) * 0.2, rd = (rc * (top - zd)) / (top - z), nx = Math.cos(th), ny = Math.sin(th), tx = -ny, ty = nx;
      const P = (rr: number, t: number, zz: number): P3 => [x + nx * rr + tx * t, y + ny * rr + ty * t, zz];
      box(body, P(rd - 0.25, 0, zd + 0.6), [1.1, 1.6, 1.2], scol(1.02), { rot: th + Math.PI / 2 });
      for (const sg of [-1, 1]) slab([P(rd + 0.65, sg * 0.68, zd + 1.15), P(rd - 1.3, sg * 0.68, zd + 1.15), P(rd - 1.3, 0, zd + 1.85), P(rd + 0.65, 0, zd + 1.85)], [tx * sg, ty * sg, 1], rcol(0.95));
      poly(body, [P(rd + 0.56, -0.55, zd + 1.2), P(rd + 0.56, 0.55, zd + 1.2), P(rd + 0.56, 0, zd + 1.75)], [nx, ny, 0], scol(1.02));
      const [fx, fy] = P(rd + 0.55, 0, 0);
      const on = RC.random() < litShare;
      onFace(on ? wins : body, fx, fy, th, 0.03, zd + 0.2, lancet(0.5, 0.5), on ? flat([1, 1, 1]) : flat(GLASS));
    };
    /** a round tower: battered foot, string courses, a gallery on corbels, then a cone `roof` m tall, or merlons */
    const roundTower = (x: number, y: number, r: number, h: number, o: { roof?: number; k?: number; courses?: number[]; dormer?: boolean } = {}) => {
      const k = o.k ?? 1, c = scol(k), g = r + 0.7;
      tube(body, x, y, 0, 3.2, r * 1.2, r, c);
      tube(body, x, y, 3.2, h - 1.1, r, r, c);
      for (const zc of o.courses ?? []) {
        tube(body, x, y, zc, zc, r, r + 0.18, scol(k, 0.3)); tube(body, x, y, zc, zc + 0.3, r + 0.18, r + 0.18, scol(k * 1.05)); tube(body, x, y, zc + 0.3, zc + 0.3, r + 0.18, r, c);
      }
      tube(body, x, y, h - 1.1, h, r, r, scol(k, 0.45)); // (in the gallery's shade)
      if (!lite) {
        const n = Math.round((2 * Math.PI * r) / 1.45);
        for (let i = 0; i < n; i++) { const t = (2 * Math.PI * (i + 0.5)) / n, dt = 0.2 / r; sector(body, x, y, r - 0.05, g, t - dt, t + dt, h - 1.1, h, scol(k * 0.9), true); }
      }
      tube(body, x, y, h, h, r, g, scol(k, 0.5)); // (the gallery's floor, seen from below)
      tube(body, x, y, h, h + 1.5, g, g, c);
      if (o.roof) {
        const top = cone(x, y, h + 1.5, g, 0.55, o.roof);
        if (o.dormer && !lite) dormer(x, y, h + 1.5 + 0.6, g + 0.05, top, -Math.PI / 2);
        return top;
      }
      tube(body, x, y, h + 1.5, h + 0.6, g - 0.6, g - 0.6, c); // (the parapet's inside)
      tube(body, x, y, h + 1.5, h + 1.5, g, g - 0.6, c);
      const m = Math.round((2 * Math.PI * g) / 1.9), half = (Math.PI / m) * 0.58;
      for (let i = 0; i < m; i++) { const t = -Math.PI / 2 + (2 * Math.PI * i) / m; sector(body, x, y, g - 0.6, g, t - half, t + half, h + 1.5, h + 2.65, c); }
      return h + 2.65;
    };
    /** a gabled roof over x0 … x1 × y0 … y1, its eaves at z (standing out o) and its ridge at zt, along x or along y */
    const gable = (x0: number, x1: number, y0: number, y1: number, z: number, zt: number, alongX: boolean, o: number, k: number) => {
      if (alongX) {
        const yc = (y0 + y1) / 2, e = z - (o * (zt - z)) / (yc - y0);
        slab([[x0 - o, y0 - o, e], [x1 + o, y0 - o, e], [x1 + o, yc, zt], [x0 - o, yc, zt]], [0, -1, 1], rcol());
        slab([[x1 + o, y1 + o, e], [x0 - o, y1 + o, e], [x0 - o, yc, zt], [x1 + o, yc, zt]], [0, 1, 1], rcol());
        poly(body, [[x0, y0, z], [x0, y1, z], [x0, yc, zt]], [-1, 0, 0], scol(k)); poly(body, [[x1, y0, z], [x1, y1, z], [x1, yc, zt]], [1, 0, 0], scol(k));
      } else {
        const xc = (x0 + x1) / 2, e = z - (o * (zt - z)) / (xc - x0);
        slab([[x0 - o, y1 + o, e], [x0 - o, y0 - o, e], [xc, y0 - o, zt], [xc, y1 + o, zt]], [-1, 0, 1], rcol());
        slab([[x1 + o, y0 - o, e], [x1 + o, y1 + o, e], [xc, y1 + o, zt], [xc, y0 - o, zt]], [1, 0, 1], rcol());
        poly(body, [[x0, y0, z], [x1, y0, z], [xc, y0, zt]], [0, -1, 0], scol(k)); poly(body, [[x1, y1, z], [x0, y1, z], [xc, y1, zt]], [0, 1, 0], scol(k));
      }
    };
    const FRONT = -Math.PI / 2; // (the way to the arena)

    // the walls all round, the corner towers, the towers at the back
    wall([-21, 0], [-5, 0], 3, 11); wall([5, 0], [21, 0], 3, 11);
    wall([21, 0.5], [15, 24], 2.6, 11, 0.97); wall([-15, 24], [-21, 0.5], 2.6, 11, 0.97); wall([15, 24], [-15, 24], 2.6, 11, 0.95);
    for (const sx of [-1, 1]) {
      const x = 21 * sx, r = 4.4, top = roundTower(x, 0.5, r, 21, { roof: 11, courses: [9.5, 15.5], dormer: true, k: 1 + 0.03 * sx });
      flagAt(x, 0.5, top, 3.2, 1.7);
      const at = (th: number): [number, number] => [x + r * Math.cos(th), 0.5 + r * Math.sin(th)];
      slit(...at(FRONT), FRONT, 5.8, 0.08);
      windowAt(...at(FRONT), FRONT, 11.4, 0.8, 1.5, 0.1); windowAt(...at(FRONT), FRONT, 17.2, 0.8, 1.6, 0.1);
      if (!lite) { const th = FRONT + 0.8 * sx; windowAt(...at(th), th, 13.8, 0.75, 1.4, 0.1); }
      const rx = 15 * sx, rtop = roundTower(rx, 24, 3.4, 19, { roof: 9.5, courses: [12], k: 0.95 });
      if (sx > 0) flagAt(rx, 24, rtop, 2.6, 1.4);
    }

    // the gatehouse: a block between two round towers, the arch, doors, portcullis, banner, drawbridge, torches
    const GY = -4.4; // (its face)
    box(body, [0, (GY + 1.5) / 2, 7.2], [10, 1.5 - GY, 14.4], scol(0.98));
    machi([-5, GY], [5, GY], 14.4, 0.98);
    for (const sx of [-1, 1]) {
      const x = 5 * sx, r = 3;
      roundTower(x, -3, r, 16, { courses: [9], k: 0.98 });
      const at = (th: number): [number, number] => [x + r * Math.cos(th), -3 + r * Math.sin(th)];
      slit(...at(FRONT), FRONT, 5.4, 0.08);
      windowAt(...at(FRONT), FRONT, 10.6, 0.7, 1.3, 0.1);
      if (!lite) { const th = FRONT + 0.75 * sx; windowAt(...at(th), th, 12.6, 0.65, 1.2, 0.1); }
    }
    {
      const hw = 1.75, spring = 4.2, R = hw * 1.3, cA = R - hw;
      /** the arch's curve, `ext` wider: from the right springing over to the left */
      const arc = (ext: number): UV => {
        const Rr = R + ext, e = Math.acos(cA / Rr), pts: UV = [];
        for (let i = 0; i <= 8; i++) { const f = (e * i) / 8; pts.push([-cA + Rr * Math.cos(f), spring + Rr * Math.sin(f)]); }
        for (let i = 7; i >= 0; i--) { const f = (e * i) / 8; pts.push([cA - Rr * Math.cos(f), spring + Rr * Math.sin(f)]); }
        return pts;
      };
      const apex = spring + Math.sqrt(R * R - cA * cA);
      const halfAt = (z: number) => (z <= spring ? hw : Math.sqrt(Math.max(0, R * R - (z - spring) ** 2)) - cA); // (the opening's half width at z)
      const G = (mb: MB, off: number, pts: UV, col: Col) => onFace(mb, 0, GY, FRONT, off, 0, pts, col);
      G(gate, 0.04, [[-hw, 0], [hw, 0], ...arc(0)], flat(WOOD)); // the doors
      G(gate, 0.08, rect(-0.05, 0.05, 0, apex), IRON);
      for (const z of [1.2, 3.1]) G(gate, 0.08, rect(-hw, hw, z, z + 0.14), IRON);
      // the portcullis, half raised
      for (let u = -1.5; u <= 1.51; u += 0.375) {
        const t = spring + Math.sqrt(Math.max(0, R * R - (Math.abs(u) + cA) ** 2)) - 0.06;
        G(gate, 0.14, rect(u - 0.05, u + 0.05, 2.5, t), IRON);
        G(gate, 0.14, [[u - 0.06, 2.5], [u + 0.06, 2.5], [u, 2.15]], IRON);
      }
      for (const z of [3, 4.1, 5.2, 6.1]) { const w = halfAt(z + 0.05) - 0.05; if (w > 0.1) G(gate, 0.14, rect(-w, w, z, z + 0.1), IRON); }
      // the arch's stones, the jambs' quoins, the keystone
      const inner = arc(0), outer = arc(0.55);
      for (let i = 0; i < inner.length - 1; i++) G(body, 0.07, [inner[i], inner[i + 1], outer[i + 1], outer[i]], scol(i % 2 ? 1.12 : 0.98));
      for (const sg of [-1, 1]) for (let z = 0, j = 0; z < spring - 0.05; z += 0.7, j++) {
        const w = j % 2 ? 0.55 : 0.75;
        G(body, 0.07, sg < 0 ? rect(-hw - w, -hw, z, Math.min(spring, z + 0.7)) : rect(hw, hw + w, z, Math.min(spring, z + 0.7)), scol(j % 2 ? 1.1 : 0.96));
      }
      G(body, 0.1, rect(-0.28, 0.28, apex + 0.05, apex + 0.8), scol(1.15));
      // the banner over the arch: it sways a little out from the wall
      const bt = 13.6, bb = 8.6, bw = 0.95, by = GY - 0.22;
      const dl = (u: number, ph: number): [number, number, number] => { const k = 0.28 * u * Math.sin(2.5 * u + ph), k2 = 0.08 * u * Math.sin(3 * u + ph + 1); return [k * sz + k2 * cz, -k * cz + k2 * sz, 0]; };
      const BV = (x: number, u: number, c: readonly number[] = TH.flag_col, dy = 0) => flags.v(W([x, by - dy, bt - (bt - bb) * u]), c, [dl(u, 0), dl(u, Math.PI)]);
      const rows = [0, 0.25, 0.5, 0.75, 1].map((u) => [BV(-bw, u), BV(0, u), BV(bw, u)]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) flags.f(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
      const tail = BV(0, 0.84); // (the swallow tail: the middle of the bottom is cut up)
      flags.f(rows[4][0], tail, rows[3][1]); flags.f(tail, rows[4][2], rows[3][1]);
      const GOLD: C3 = [0.72, 0.52, 0.14], e = [BV(0, 0.18, GOLD, 0.03), BV(0.5, 0.36, GOLD, 0.03), BV(0, 0.54, GOLD, 0.03), BV(-0.5, 0.36, GOLD, 0.03)];
      flags.f(e[0], e[1], e[2], e[3]);
      // the drawbridge, down, and its chains
      poly(gate, [[-2.5, GY - 0.05, 0.45], [2.5, GY - 0.05, 0.45], [2.7, -12.5, 0.05], [-2.7, -12.5, 0.05]], [0, 0, 1], flat(mul3(WOOD, 1.2)));
      for (const sx of [-1, 1]) poly(gate, [[sx * 2.2, GY - 0.1, 7.4], [sx * 2.3, GY - 0.1, 7.4], [sx * 2.55, -12.3, 0.15], [sx * 2.45, -12.3, 0.15]], [0, -1, 1], IRON);
      // the torches either side
      for (const sx of [-2.55, 2.55]) {
        box(body, [sx, -5.05, 4.75], [0.14, 0.5, 0.14], IRON);
        const ico = new THREE.IcosahedronGeometry(0.33, 1), q = ico.attributes.position;
        for (let k = 0; k < q.count; k += 3) torches.f(...[0, 1, 2].map((j) => torches.v(W([sx + q.getX(k + j), -5.3 + q.getY(k + j), 5.3 + q.getZ(k + j) * 1.5]), [1, 1, 1])));
        ico.dispose();
        if (idx === 0) lights.push({ pos: W([sx, -6, 5.6]), color: TH.torch_col, intensity: 0.6, dist: 12, flicker: 0.3 });
      }
    }

    { // the keep: corner turrets, a machicolated parapet, a hipped roof, a chimney; its stair tower with the tallest spire
      const ky = 10, hs = 5.5, kh = 29, k = 1.04;
      box(body, [0, ky, 1.5], [hs * 2 + 1.6, hs * 2 + 1.6, 3], scol(k), { taper: 1.6 / (hs * 2 + 1.6) });
      box(body, [0, ky, (3 + kh) / 2], [hs * 2, hs * 2, kh - 3], scol(k));
      for (const zc of [12, 21]) box(body, [0, ky, zc], [hs * 2 + 0.36, hs * 2 + 0.36, 0.3], scol(k * 1.05), { under: true });
      const C = [[-hs, ky - hs], [hs, ky - hs], [hs, ky + hs], [-hs, ky + hs]];
      for (let i = 0; i < 4; i++) machi(C[i], C[(i + 1) % 4], kh, k);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const tx = sx * (hs + 0.5), ty = ky + sy * (hs + 0.5), tr = 1.35, tz = kh - 0.4, seg = lite ? 10 : 18;
        tube(body, tx, ty, tz - 2.3, tz, 0.15, tr, scol(k * 0.9), { seg }); // (its corbelled foot)
        tube(body, tx, ty, tz, tz + 3.6, tr, tr, scol(k), { seg });
        if (!lite) for (const th of [FRONT, Math.atan2(sy, sx)]) slit(tx + tr * Math.cos(th), ty + tr * Math.sin(th), th, tz + 1, 0.08);
        const top = cone(tx, ty, tz + 3.6, tr, 0.35, 4.6, seg);
        box(body, [tx, ty, top + 0.5], [0.08, 0.08, 1.2], flat(mul3(TH.cs_stone, 0.35)));
      }
      const rx = hs - 0.6, z0 = kh + 0.6, zt = kh + 8.6, ridge = 1.8;
      slab([[-rx, ky - rx, z0], [rx, ky - rx, z0], [ridge, ky, zt], [-ridge, ky, zt]], [0, -1, 1], rcol());
      slab([[rx, ky + rx, z0], [-rx, ky + rx, z0], [-ridge, ky, zt], [ridge, ky, zt]], [0, 1, 1], rcol());
      slab([[-rx, ky + rx, z0], [-rx, ky - rx, z0], [-ridge, ky, zt]], [-1, 0, 1], rcol());
      slab([[rx, ky - rx, z0], [rx, ky + rx, z0], [ridge, ky, zt]], [1, 0, 1], rcol());
      box(body, [2.6, ky + 2.2, zt - 1.6], [0.9, 0.9, 5], scol(k * 0.9)); box(body, [2.6, ky + 2.2, zt + 1], [1.25, 1.25, 0.3], scol(k), { under: true });
      for (const wx of [-2.6, 2.6]) {
        slit(wx, ky - hs, FRONT, 8);
        for (const [z, h] of [[15.4, 1.6], [19.8, 1.6], [24.4, 1.8]]) windowAt(wx, ky - hs, FRONT, z, 0.85, h);
      }
      if (!lite) for (const sx of [-1, 1]) for (const wy of [ky - 2.4, ky + 2.4]) windowAt(sx * hs, wy, sx > 0 ? 0 : Math.PI, 24.4, 0.8, 1.7);
      // the stair tower on its left side
      const sx = -6.7, sy = 8.4, r = 2.1, h = 34;
      tube(body, sx, sy, 0, h, r, r, scol(1.01));
      tube(body, sx, sy, h, h + 0.8, r, r + 0.45, scol(0.92)); // (a corbelled cornice)
      tube(body, sx, sy, h + 0.8, h + 1.7, r + 0.45, r + 0.45, scol(1.01));
      const stop = cone(sx, sy, h + 1.7, r + 0.45, 0.5, 8.2);
      flagAt(sx, sy, stop, 3.6, 1.9);
      for (let i = 0; i < 5; i++) { const th = FRONT + (i % 2 ? 0.55 : -0.3), z = 15.5 + i * 3.7; windowAt(sx + r * Math.cos(th), sy + r * Math.sin(th), th, z, 0.5, 0.9, 0.1); }
    }

    { // the hall: its roof and the tops of its windows over the wall
      const x0 = 7.6, x1 = 16.6, y0 = 3.2, y1 = 10, h = 17, k = 0.93;
      box(body, [(x0 + x1) / 2, (y0 + y1) / 2, h / 2], [x1 - x0, y1 - y0, h], scol(k));
      gable(x0, x1, y0, y1, h, 22, true, 0.45, k);
      for (let wx = x0 + 1.1; wx < x1 - 0.5; wx += 1.75) windowAt(wx, y0, FRONT, 14.9, 0.55, 1.0);
      box(body, [x1 - 2, y1 - 1.6, 21.5], [0.9, 0.9, 4], scol(k * 0.9));
    }
    { // the chapel: its gable to the front, a rose window, a bell-cote
      const x0 = -17.2, x1 = -10.2, y0 = 4, y1 = 15, h = 16, zt = 23.5, k = 1.08, xc = (x0 + x1) / 2;
      box(body, [xc, (y0 + y1) / 2, h / 2], [x1 - x0, y1 - y0, h], scol(k));
      gable(x0, x1, y0, y1, h, zt, false, 0.4, k);
      const ring = (r: number, n = 16): UV => Array.from({ length: n }, (_, i) => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
      onFace(body, xc, y0, FRONT, 0.04, 18.6, ring(1.4), scol(0.42));
      const on = time !== 'day' || RC.random() < 0.5;
      onFace(on ? wins : body, xc, y0, FRONT, 0.08, 18.6, ring(1.12), on ? flat([1, 1, 1]) : flat(GLASS));
      for (let i = 0; i < 4; i++) { // (its tracery)
        const t = (Math.PI * i) / 4, c = Math.cos(t), s = Math.sin(t), w = 0.05;
        onFace(body, xc, y0, FRONT, 0.12, 18.6, [[-1.12 * c + w * s, -1.12 * s - w * c], [1.12 * c + w * s, 1.12 * s - w * c], [1.12 * c - w * s, 1.12 * s + w * c], [-1.12 * c - w * s, -1.12 * s + w * c]], scol(0.6));
      }
      const bz = zt - 0.1, byc = y0 + 0.35;
      box(body, [xc, byc, bz + 1.1], [1.3, 0.9, 2.2], scol(k));
      onFace(body, xc, byc - 0.45, FRONT, 0.03, bz + 0.45, lancet(0.55, 0.75), DARK);
      const B: P3[] = [[xc - 0.85, byc - 0.65, bz + 2.2], [xc + 0.85, byc - 0.65, bz + 2.2], [xc + 0.85, byc + 0.65, bz + 2.2], [xc - 0.85, byc + 0.65, bz + 2.2]], ap: P3 = [xc, byc, bz + 3.7];
      for (let i = 0; i < 4; i++) { const p = B[i], q = B[(i + 1) % 4]; slab([p, q, ap], [(p[0] + q[0]) / 2 - xc, (p[1] + q[1]) / 2 - byc, 0.5], rcol()); }
    }

    group.add(new THREE.Mesh(body.geo(), vcMat({ surface: 'brick' })), new THREE.Mesh(roofs.geo(), vcMat({ surface: 'tiles' })), new THREE.Mesh(gate.geo(), vcMat({ double: true, surface: 'planks' })));
    group.add(new THREE.Mesh(wins.geo(), emitMat(TH.win_col, Math.min(1.6, 0.5 + 0.3 * TH.win_emit * E))), new THREE.Mesh(torches.geo(), emitMat(TH.torch_col, 1.5)));
    const fm = new THREE.Mesh(flags.geo(), vcMat({ double: true, morph: true })); fm.morphTargetInfluences = [0, 0];
    group.add(fm); castleFlags.push(fm);
  });

  // ── the battle round the arena ──
  // 0.9.9.9.9.8 (round 17, the owner: "dont forget about the crowd in castle arena, make them more alive, give them
  // different animations, make them move"): the duels only leaned in and out (two poses, blended), the far army only
  // slid forward and back. Now every figure is moved on the graphics card, all of them in one mesh: each carries its
  // feet, the way it faces, what it does and its own rhythm, and each limb its joint. A duel goes bout after bout —
  // who strikes is drawn for each (a swing over the head, a spear's thrust, a step in) while the other takes it on the
  // shield and gives ground, now and then both hold back — and the pair circles round each other. The army's clumps
  // surge and fall back, walking, and raise their spears with a cry, a standard swaying in each. Squads run round the
  // battlefield and riders gallop round it the other way, over the ground's rises. The fallen lie still.
  type Limb = (a: P3, b: P3, r0: number, r1: number, sides: number, part?: number, pivot?: P3) => void;
  type Sheet = (pts: P3[], col: C3, part?: number, pivot?: P3) => void;
  class Crowd {
    pos: number[] = []; col: number[] = []; root: number[] = []; anim: number[] = []; piv: number[] = []; idx: number[] = [];
    /** a figure at its feet, facing yaw (0: +x), doing act = [kind, phase, speed, seed]; it draws itself in its own frame
     *  (x right, y forward, z up): parts 0 the body, 1 the weapon arm, 2 the shield arm, 3 / 4 the legs, 5 / 6 a horse's
     *  fore and hind legs, each turning about its joint */
    figure(feet: THREE.Vector3, yaw: number, act: readonly number[], draw: (limb: Limb, sheet: Sheet) => void) {
      const Rm = new THREE.Matrix4().makeRotationZ(yaw - Math.PI / 2), c = feet.clone().add(new THREE.Vector3(0, 0, 1));
      const P = (q: P3) => feet.clone().add(new THREE.Vector3(...q).applyMatrix4(Rm));
      const shade = (v: THREE.Vector3) => {
        const off = new THREE.Vector2(v.x - c.x, v.y - c.y), lit = off.length() > 1e-6 ? 0.5 + 0.5 * off.normalize().dot(new THREE.Vector2(SUN_H[0], SUN_H[1])) : 0.5;
        return lerp3(TH.sil, TH.sil_rim, 0.45 * lit * lit);
      };
      const V = (v: THREE.Vector3, col: readonly number[], part: number, pv: THREE.Vector3) => {
        this.pos.push(v.x, v.y, v.z); this.col.push(col[0], col[1], col[2]);
        this.root.push(feet.x, feet.y, feet.z, yaw); this.anim.push(act[0], act[1], act[2], act[3]); this.piv.push(pv.x, pv.y, pv.z, part);
        return this.pos.length / 3 - 1;
      };
      const fan = (vs: number[]) => { for (let i = 1; i < vs.length - 1; i++) this.idx.push(vs[0], vs[i], vs[i + 1]); };
      draw((a, b, r0, r1, sides, part = 0, pivot = [0, 0, 0]) => {
        const p0 = P(a), p1 = P(b), pv = P(pivot), d = p1.clone().sub(p0);
        if (d.length() < 1e-6) return;
        const T = d.normalize(), ref = Math.abs(T.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
        const N = T.clone().cross(ref).normalize(), B = T.clone().cross(N);
        const rings = ([[p0, r0], [p1, r1]] as Array<[THREE.Vector3, number]>).map(([p, r]) => Array.from({ length: sides }, (_, s) => {
          const an = (2 * Math.PI * s) / sides, v = p.clone().addScaledVector(N, Math.cos(an) * r).addScaledVector(B, Math.sin(an) * r);
          return V(v, shade(v), part, pv);
        }));
        for (let s = 0; s < sides; s++) { const s2 = (s + 1) % sides; fan([rings[0][s], rings[0][s2], rings[1][s2], rings[1][s]]); }
        fan([...rings[0]].reverse()); fan(rings[1]);
      }, (pts, col, part = 0, pivot = [0, 0, 0]) => { const pv = P(pivot); fan(pts.map((q) => V(P(q), col, part, pv))); });
    }
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      g.setAttribute('kwRoot', new THREE.Float32BufferAttribute(this.root, 4));
      g.setAttribute('kwAnim', new THREE.Float32BufferAttribute(this.anim, 4));
      g.setAttribute('kwPivot', new THREE.Float32BufferAttribute(this.piv, 4));
      g.setIndex(this.idx);
      g.computeVertexNormals(); g.computeBoundingSphere();
      return g;
    }
  }
  const SH_R: P3 = [0.27, 0.1, 1.42], SH_L: P3 = [-0.27, 0.1, 1.42], HIP_L: P3 = [-0.11, 0, 0.95], HIP_R: P3 = [0.11, 0, 0.95];
  /** a fighter: `stance` — feet apart, the left one forward (a duel); else standing straight (running) */
  const warrior = (limb: Limb, sheet: Sheet, kind: string, stance: boolean) => {
    const legs: Array<[P3, P3, P3, number]> = stance
      ? [[[-0.17, 0.35, 0.5], [-0.22, 0.38, 0], HIP_L, 3], [[0.17, -0.05, 0.5], [0.22, -0.3, 0], HIP_R, 4]]
      : [[[-0.14, 0.06, 0.5], [-0.15, 0, 0], HIP_L, 3], [[0.14, 0.06, 0.5], [0.15, 0, 0], HIP_R, 4]];
    for (const [knee, foot, hip, part] of legs) { limb(hip, knee, 0.1, 0.075, 4, part, hip); limb(knee, foot, 0.075, 0.06, 4, part, hip); }
    limb([0, 0, 0.95], [0, 0.1, 1.48], 0.2, 0.23, 6); limb([0, 0.16, 1.58], [0, 0.16, 1.74], 0.11, 0.11, 6); limb([0, 0.16, 1.74], [0, 0.16, 1.92], 0.12, 0.02, 6);
    limb([-0.27, 0.1, 1.42], [-0.4, 0.38, 1.25], 0.07, 0.06, 4, 2, SH_L); limb([-0.4, 0.38, 1.25], [-0.3, 0.62, 1.3], 0.06, 0.05, 4, 2, SH_L);
    if (kind !== 'spear') limb([-0.35, 0.62, 1.2], [-0.35, 0.7, 1.2], 0.42, 0.42, 8, 2, SH_L);
    limb([0.27, 0.1, 1.42], [0.42, 0.3, 1.6], 0.07, 0.06, 4, 1, SH_R); limb([0.42, 0.3, 1.6], [0.3, 0.5, 1.85], 0.06, 0.05, 4, 1, SH_R);
    if (kind === 'sword') limb([0.3, 0.5, 1.85], [0.3, 1.25, 2.45], 0.03, 0.02, 4, 1, SH_R);
    else if (kind === 'axe') { limb([0.3, 0.5, 1.7], [0.3, 1, 2.35], 0.035, 0.035, 4, 1, SH_R); limb([0.3, 0.95, 2.28], [0.3, 1.12, 2.45], 0.16, 0.02, 4, 1, SH_R); }
    else { limb([0.3, -0.2, 1.4], [0.3, 2, 2.1], 0.03, 0.025, 4, 1, SH_R); limb([0.3, 2, 2.1], [0.3, 2.3, 2.2], 0.06, 0, 4, 1, SH_R); }
    sheet([[-0.22, -0.05, 1.45], [0.22, -0.05, 1.45], [0.28, -0.55, 0.8], [-0.28, -0.55, 0.8]], TH.sil);
  };
  /** a soldier of the far army (fewer sides): a spear, a shield, or the clump's standard */
  const soldier = (limb: Limb, sheet: Sheet, kind: string) => {
    for (const [hip, part] of [[HIP_L, 3], [HIP_R, 4]] as Array<[P3, number]>) limb(hip, [hip[0] * 1.2, 0, 0], 0.09, 0.06, 4, part, hip);
    limb([0, 0, 0.92], [0, 0, 1.45], 0.24, 0.2, 4); limb([0, 0.05, 1.45], [0, 0.05, 1.65], 0.12, 0.12, 4);
    if (kind === 'standard') {
      limb([0.27, 0.05, 1.4], [0.3, 0.15, 1.2], 0.06, 0.05, 4, 1, SH_R); limb([0.3, 0.15, 0.2], [0.3, 0.15, 3.7], 0.035, 0.03, 4, 1, SH_R);
      sheet([[0.32, 0.15, 3.6], [1.35, 0.15, 3.55], [1.25, 0.15, 2.85], [0.32, 0.15, 2.8]], TH.banner, 1, SH_R);
      return;
    }
    limb([0.27, 0.05, 1.4], [0.3, 0.25, 1.15], 0.06, 0.05, 4, 1, SH_R); limb([0.3, -0.3, 0.9], [0.3, 2, 2.4], 0.03, 0.025, 4, 1, SH_R);
    if (kind === 'shield') limb([-0.32, 0.22, 1.1], [-0.32, 0.28, 1.1], 0.36, 0.36, 6, 2, SH_L);
  };
  /** a rider on a galloping horse, a lance up */
  const rider = (limb: Limb, sheet: Sheet) => {
    const FORE: P3 = [0, 0.62, 1.2], HIND: P3 = [0, -0.62, 1.2];
    limb([0, -0.85, 1.38], [0, 0.85, 1.42], 0.36, 0.38, 6); limb([0, 0.75, 1.5], [0, 1.15, 2.0], 0.19, 0.14, 4); limb([0, 1.12, 2.02], [0, 1.55, 1.78], 0.13, 0.07, 4);
    limb([0, -0.86, 1.5], [0, -1.15, 0.85], 0.08, 0.03, 4);
    for (const sx of [-0.2, 0.2]) { limb([sx, 0.62, 1.2], [sx, 0.68, 0], 0.075, 0.05, 4, 5, FORE); limb([sx, -0.62, 1.2], [sx, -0.7, 0], 0.08, 0.05, 4, 6, HIND); }
    limb([0, 0, 1.75], [0, 0.05, 2.35], 0.18, 0.21, 6); limb([0, 0.08, 2.45], [0, 0.08, 2.64], 0.11, 0.11, 6); limb([0, 0.08, 2.64], [0, 0.08, 2.8], 0.12, 0.02, 6);
    for (const sx of [-0.2, 0.2]) limb([sx, 0, 1.75], [sx * 2.1, 0.12, 1.2], 0.08, 0.06, 4);
    const SH: P3 = [0.25, 0.05, 2.25];
    limb(SH, [0.32, 0.3, 2.0], 0.06, 0.05, 4, 1, SH); limb([0.32, -0.8, 1.9], [0.32, 2.4, 2.7], 0.035, 0.02, 4, 1, SH);
    sheet([[0.32, 2.1, 2.62], [0.32, 1.65, 2.5], [0.32, 1.8, 2.3]], TH.banner, 1, SH);
  };
  const crowd = new Crowd();
  const nCl = lite ? 5 : 8;
  for (let i = 0; i < nCl; i++) { // duels, three to a knot
    let ang = (2 * Math.PI * (i + R2.uniform(-0.3, 0.3))) / nCl;
    const r = R2.uniform(17, 32);
    if (lane((ang * 180) / Math.PI, r, 15)) ang += 0.6;
    const cx = r * Math.cos(ang), cy = r * Math.sin(ang);
    for (let k = 0; k < 3; k++) {
      const a = R2.uniform(0, 6.283), dc = new THREE.Vector3(cx + R2.uniform(-4.5, 4.5), cy + R2.uniform(-4.5, 4.5), 0), dirv = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), gap = R2.uniform(0.9, 1.1);
      const phase = R.uniform(0, 100), speed = 1 / R.uniform(1.5, 2.8);
      for (const [team, sg] of [[0, -1], [1, 1]]) {
        const pos = dc.clone().addScaledVector(dirv, gap * sg); pos.z = gh(pos.x, pos.y);
        const kind = R2.choice(['sword', 'sword', 'axe', 'spear']);
        crowd.figure(pos, team === 0 ? a : a + Math.PI, [kind === 'spear' ? 1 : 0, phase, speed, team], (l, s) => warrior(l, s, kind, true));
      }
    }
  }
  { // the fallen
    for (let i = 0; i < 16; i++) {
      const a = R2.uniform(0, 6.283), r = R2.uniform(13, 45);
      if (lane((a * 180) / Math.PI, r, 14)) continue;
      const pos = new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0); pos.z = gh(pos.x, pos.y);
      crowd.figure(pos, R2.uniform(0, 6.283), [9, 0, 0, 0], (limb, sheet) => {
        limb([0, -0.4, 0.18], [0, 0.45, 0.2], 0.2, 0.22, 6); limb([0, 0.55, 0.18], [0, 0.7, 0.2], 0.11, 0.11, 6);
        limb([-0.1, -0.4, 0.12], [-0.2, -1.2, 0.1], 0.09, 0.07, 4); limb([0.1, -0.4, 0.12], [0.25, -1.1, 0.12], 0.09, 0.07, 4);
        limb([-0.25, 0.35, 0.18], [-0.6, 0.1, 0.12], 0.06, 0.05, 4); limb([0.25, 0.35, 0.18], [0.55, 0.7, 0.1], 0.06, 0.05, 4);
        limb([0.7, 0.2, 0], [0.9, 0.2, 1.8], 0.03, 0.025, 4); limb([-0.9, 0, 0.05], [-0.9, 0, 0.12], 0.4, 0.4, 8);
        void sheet;
      });
    }
  }
  { // the army further out, in clumps
    const clumps: THREE.Vector3[] = [];
    for (let k = 0; k < 6; k++) { let a = R2.uniform(0, 6.283); const r = R2.uniform(52, 90); if (lane((a * 180) / Math.PI, r, 40)) a += 0.8; clumps.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0)); }
    const surge = clumps.map(() => ({ p: R.uniform(0, 6.28), w: (2 * Math.PI) / R.uniform(3, 5.7) }));
    const n = lite ? 70 : 120;
    for (let i = 0; i < n; i++) {
      const j = i % clumps.length, cc = clumps[j], pos = cc.clone().add(new THREE.Vector3(R2.uniform(-9, 9), R2.uniform(-9, 9), 0)); pos.z = gh(pos.x, pos.y);
      const yaw = Math.atan2(cc.y - pos.y, cc.x - pos.x) + R2.uniform(-0.5, 0.5), bearer = i < clumps.length, kind = bearer ? 'standard' : R2.random() < 0.4 ? 'shield' : 'spear';
      crowd.figure(pos, yaw, [2, surge[j].p + R.uniform(-0.3, 0.3), surge[j].w, (bearer ? 10 : 0) + R.random()], (l, s) => soldier(l, s, kind));
    }
  }
  { // squads running round the field, riders galloping round it the other way
    const squads = lite ? 2 : 3;
    for (let q = 0; q < squads; q++) {
      const r0 = 39.5 + 1.4 * q, th0 = (2 * Math.PI * q) / squads + R2.uniform(-0.3, 0.3), w = 3.3 / r0;
      for (let i = 0; i < (lite ? 4 : 6); i++) {
        const r = r0 + R2.uniform(-1.1, 1.1), th = th0 - (i * 1.7) / r0, pos = new THREE.Vector3(r * Math.cos(th), r * Math.sin(th), 0); pos.z = gh(pos.x, pos.y);
        const kind = R2.choice(['sword', 'axe', 'spear']);
        crowd.figure(pos, th + Math.PI / 2, [3, 0, w, R.random()], (l, s) => warrior(l, s, kind, false));
      }
    }
    for (let q = 0; q < (lite ? 1 : 2); q++) {
      const r0 = 46.5, th0 = Math.PI * q + 0.8, w = -6.5 / r0;
      for (let i = 0; i < 3; i++) {
        const r = r0 + R2.uniform(-1.2, 1.2), th = th0 + (i * 2.8) / r0, pos = new THREE.Vector3(r * Math.cos(th), r * Math.sin(th), 0); pos.z = gh(pos.x, pos.y);
        crowd.figure(pos, th - Math.PI / 2, [4, 0, w, R.random()], rider);
      }
    }
  }
  const crowdT = { value: 0 };
  const crowdMat = vcMat({ double: true });
  crowdMat.onBeforeCompile = (sh) => {
    sh.uniforms.kwT = crowdT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${CROWD_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${CROWD_MOVE}`);
  };
  crowdMat.customProgramCacheKey = () => 'kwcrowd';
  const crowdMesh = new THREE.Mesh(crowd.geo(), crowdMat);
  crowdMesh.frustumCulled = false; // (runners and riders leave where they were built)
  group.add(crowdMesh);

  // ── dead grass, embers ──
  const grassM = new THREE.Mesh(grass({ r: R, tufts: lite ? 320 : 600, rmin: 11.5, rspan: 55, gh, h: [0.45, 1.1], skip: (deg, r) => lane(deg, r, 16), base: (r) => mul3(TH.grass_base, 1 - 0.6 * clamp01((r - 12) / 55)), tip: (r) => mul3(TH.grass_tip, 1 - 0.6 * clamp01((r - 12) / 55)) }), vcMat({ emit: 0.1, double: true, morph: true }));
  grassM.morphTargetInfluences = [0]; group.add(grassM);
  const embers = drifters({ r: R2, n: lite ? 24 : 40, at: () => { const a = R2.uniform(0, 6.283), r = 30 * Math.sqrt(R2.random()); return [r * Math.cos(a), r * Math.sin(a), R2.uniform(0.5, 9)]; }, move: () => [R2.uniform(-1, 1), 0, R2.uniform(1.5, 3.5)], col: TH.ember_col, size: 0.4 });
  if (time !== 'day') group.add(embers.obj);

  const rig = skyRig({ th: TH, W: lite ? 512 : 1024, bodies: BODIES, body: { kind: TH.body, r: TH.body_r, span: TH.body_span, size: 384, opts: { tint: TH.body_tint, halo: TH.body_halo, rings: TH.body_rings, sunInner: [0.9, 0.5, 0.32], sunHalo: 0.5, moonGain: 1.15 } }, sparkles: TH.sparkles ?? 0, bigShare: 0.25 });
  group.add(rig.group);
  return {
    group, floor: 0.6,
    update(f) {
      rig.update(f);
      crowdT.value = f / 30; // (seconds)
      const w = pingpong(f, 90);
      banners.morphTargetInfluences![0] = w; banners.morphTargetInfluences![1] = 1 - w;
      for (const fm of castleFlags) { fm.morphTargetInfluences![0] = w; fm.morphTargetInfluences![1] = 1 - w; }
      grassM.morphTargetInfluences![0] = pingpong(f, 45);
      const ff = f % 3600, k = Math.floor(ff / 8), t = (ff - k * 8) / 8, e = t * t * (3 - 2 * t);
      for (const fl of flames) { const a = fl.keys[k % 450], b = fl.keys[(k + 1) % 450]; fl.m.scale.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e); }
      embers.update(f);
    },
    sky: () => rig.envMap(), accent: [1, 0.74, 0.32], // (0.9.9.9.9.5)
    key: { dir: BODIES[0], color: TH.key_col, intensity: TH.key_e },
    ambient: { sky: mul3(TH.fill_col, 0.6), ground: TH.g_near, intensity: time === 'night' ? 0.45 : time === 'day' ? 0.8 : 0.55 },
    fog: { color: TH.fog, near: 60, far: 160 },
    lights: [{ pos: [0, 0, 3.5], color: TH.arena_col, intensity: 0.45, dist: 14 }, ...lights],
    dispose() { rig.dispose(); disposeGroup(group); },
  };
}
