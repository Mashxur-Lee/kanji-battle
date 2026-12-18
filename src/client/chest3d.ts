// 0.9.9.9.9.9 (round 14, the owner: "when you press a convene … the cinematic will play with the chest, just opening, having color either
// blue ( for coins and xp) purple for a weapon, and a gold for a 5th rarity … if you pressed the 10x, then before the chest opens, it
// should have the 3 lightning strikes breaking through the chest while its closed … the rays should start breaking from insde the chest
// from the lowest rarity … the chest should be in a room that looks like a wizard's house, make a good cinematic"): that cinematic.
// The room and the chest are Blender's (scripts/chest): the room with its light painted on twice, its own and the open chest's, which is
// white and takes the prize's colour here. The bundle is public/chest3d.js; chest.ts asks for it and plays its sounds.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLAMES, GLOWS } from './chestlights';
import { keyModel } from './key3d';
import { Beam, Bolt, column, crackMaterial, flames, glows, moonShaft, motes, pool, Post, rays, ring, seam, sky, Sparks } from './chestfx';
import { chestPlan, type ChestPlan } from './chestplan';
import type { Ray } from '../shared/gacha';
import type { ChestOptions, ChestPlay, ChestScene } from './chest';

declare const __KW_CHEST__: Record<string, string>;
const file = (f: string) => { const v = __KW_CHEST__[f]; return v ? `${f}?v=${v}` : f; };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (a: number, b: number, t: number) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
const plus = (a: THREE.Color, b: THREE.Color, k: number) => { a.r += b.r * k; a.g += b.g * k; a.b += b.b * k; return a; };
const out3 = (x: number) => 1 - (1 - clamp(x)) ** 3;

/** gold is the brightest colour to the eye: a little less of it, or it washes the picture out */
const CALM: Record<Ray, number> = { blue: 1, purple: 0.95, gold: 0.74 };
/** the three lights, as the film sees them */
const LIGHT: Record<Ray, THREE.Color> = { blue: new THREE.Color(0.10, 0.36, 1.0), purple: new THREE.Color(0.50, 0.10, 1.0), gold: new THREE.Color(1.0, 0.45, 0.06) };

// ── the chest's measures (scripts/chest/chest.py, up is y here) ──
const DAIS = 0.10, W = 1.16, D = 0.76, RIM = DAIS + 0.555, HOLE = V(0, DAIS + 0.270, 0.392), MOUTH = V(0, RIM, 0);
/** a place on the lid's arch (t: 0 in front, 1 behind), `o` out of it - measured from the hinge */
const HINGE = V(0, RIM, -(D / 2 + 0.014));
const arch = (x: number, t: number, o: number) => { const a = Math.PI * t; return V(x, DAIS + 0.614 + (0.235 + o) * Math.sin(a), (D / 2 + o) * Math.cos(a)); };
const archOut = (t: number) => { const a = Math.PI * t; return V(0, Math.sin(a) / 0.235, Math.cos(a) / (D / 2)).normalize(); };

// ── the eye: where it is and what it looks at ──
type Eye = [at: number, x: number, y: number, z: number, lx: number, ly: number, lz: number];
const WAY1: Eye[] = [[0, -1.15, 1.86, 4.35, 0.05, 1.12, -0.3], [1.5, -0.34, 1.18, 2.75, 0, 0.66, 0.1], [2.4, -0.16, 1.04, 2.42, 0, 0.62, 0.1]];
const WAY10: Eye[] = [[0, -1.5, 1.95, 4.65, 0.1, 1.15, -0.3], [1.4, -0.62, 1.42, 3.45, 0, 0.86, 0], [2.4, -0.2, 1.08, 2.5, 0, 0.64, 0.1], [3.3, 0.1, 1.28, 3.35, 0, 0.92, 0]];
/** the way through the points: smooth in both place and speed (Catmull-Rom over the times they are due) */
function along(way: Eye[], t: number, o: number[]) {
  let i = 0; while (i < way.length - 2 && t > way[i + 1][0]) i++;
  const a = way[Math.max(0, i - 1)], b = way[i], c = way[i + 1], d = way[Math.min(way.length - 1, i + 2)], x = clamp((t - b[0]) / (c[0] - b[0])), h = c[0] - b[0];
  for (let k = 1; k < 7; k++) {
    const m0 = i ? ((c[k] - a[k]) / (c[0] - a[0])) * h : 0, m1 = d !== c ? ((d[k] - b[k]) / (d[0] - b[0])) * h : 0, x2 = x * x, x3 = x2 * x;
    o[k - 1] = (2 * x3 - 3 * x2 + 1) * b[k] + (x3 - 2 * x2 + x) * m0 + (-2 * x3 + 3 * x2) * c[k] + (x3 - x2) * m1;
  }
}

const load = (() => { let p: Promise<{ room: THREE.Object3D; chest: THREE.Object3D }> | null = null; return () => (p ??= Promise.all([new GLTFLoader().loadAsync(file('/models/chest-room.glb')), new GLTFLoader().loadAsync(file('/models/chest.glb'))]).then(([a, b]) => ({ room: a.scene, chest: b.scene })).catch((e) => { p = null; throw e; })); })();
const picture = (f: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => { void i.decode().then(() => ok(i), () => ok(i)); }; i.onerror = () => no(new Error(f)); i.src = file(f); });

async function open(canvas: HTMLCanvasElement, opt: ChestOptions): Promise<ChestScene | null> {
  const lite = opt.lite, low = lite ? '-low' : '';
  const [models, ...im] = await Promise.all([load(), ...[`/textures/chest-room${low}.webp`, `/textures/chest-glow${low}.webp`, '/textures/chest-skin.webp', '/textures/chest-orm.webp', '/textures/chest-env.webp'].map(picture)]);
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.62; R.setClearColor(0x020106, 1);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(44, 1, 0.08, 30), post = new Post(R, lite);
  const aniso = Math.min(lite ? 2 : 8, R.capabilities.getMaxAnisotropy());
  const tex = (i: HTMLImageElement, srgb = false) => { const t = new THREE.Texture(i); t.flipY = false; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const clones: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { clones.push(x); return x; };

  // ── the room: its two lights, painted on (the square root of them: 4 at the brightest) ──
  const roomAt = { a: { value: own(tex(im[0])) }, b: { value: own(tex(im[1])) }, k1: { value: new THREE.Color(1, 1, 1) }, k2: { value: new THREE.Color(0, 0, 0) } };
  const roomMat = own(new THREE.ShaderMaterial({ uniforms: roomAt, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D a,b; uniform vec3 k1,k2; void main(){ vec3 p=texture2D(a,v).rgb, q=texture2D(b,v).rgb; gl_FragColor=vec4((p*p*k1+q*q*k2)*4.,1.); }' }));
  const room = models.room.clone(true); room.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = roomMat; }); sc.add(room);

  // ── what the gold mirrors: the same room, all round ──
  const pm = new THREE.PMREMGenerator(R);
  const env = (() => {
    const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false }); rt.texture.mapping = THREE.EquirectangularReflectionMapping;
    const t = tex(im[4]); t.flipY = true;
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: t } }, depthTest: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ vec3 c=texture2D(t,v).rgb; gl_FragColor=vec4(c*c*16.,1.); }' }));
    q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); R.setRenderTarget(rt); R.render(s, new THREE.Camera()); R.setRenderTarget(null);
    const e = pm.fromEquirectangular(rt.texture); rt.dispose(); t.dispose(); q.geometry.dispose(); (q.material as THREE.Material).dispose();
    return own(e);
  })();
  pm.dispose();
  sc.environment = env.texture;
  // (Blender's picture starts in front, three.js' at +x)
  sc.environmentRotation.y = 0;

  // ── the chest ──
  const skin = own(tex(im[2], true)), orm = own(tex(im[3]));
  const body = own(new THREE.MeshStandardMaterial({ map: skin, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, envMapIntensity: 1 }));
  // (the kanji: brass until the light runs through them, from the lock outwards)
  const runeAt = { uRun: { value: -0.1 }, uLit: { value: new THREE.Color(0, 0, 0) } };
  const runeMat = own(new THREE.MeshStandardMaterial({ color: 0xe8b65a, metalness: 0.9, roughness: 0.38 }));
  runeMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, runeAt);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOut=abs((modelMatrix*vec4(position,1.)).x);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOut; uniform float uRun; uniform vec3 uLit;').replace('#include <emissivemap_fragment>', 'float lit_=smoothstep(uRun,uRun-.07,vOut); float edge_=exp(-pow((vOut-uRun)/.05,2.)); totalEmissiveRadiance+=uLit*(lit_+edge_*2.5);');
  };
  const gemMat = own(new THREE.MeshPhysicalMaterial({ color: 0xbfd8ff, roughness: 0.06, metalness: 0, clearcoat: 1, emissive: 0x000000, flatShading: true }));
  const chest = new THREE.Group(); chest.position.y = DAIS; sc.add(chest);
  const raw = models.chest.clone(true), lid = new THREE.Group(); lid.position.copy(HINGE).setY(HINGE.y - DAIS);
  raw.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const n = (m.material as THREE.Material).name; m.material = n.startsWith('rune') ? runeMat : n.startsWith('gem') ? gemMat : body; });
  for (const n of [...raw.children]) { if (n.name === 'lid') { n.position.set(0, 0, 0); lid.add(n); } else chest.add(n); }
  chest.add(lid);

  // ── light that falls on it ──
  const key = new THREE.DirectionalLight(0xffc48a, 1.1); key.position.set(-2.4, 3.0, 3.2); sc.add(key);
  const moon = new THREE.DirectionalLight(0x86a4ff, 1.7); moon.position.set(0.3, 3.2, -2.6); sc.add(moon);
  const inner = new THREE.PointLight(0xffffff, 0, 5, 2); inner.position.set(0, RIM + 0.10, 0.02); sc.add(inner);
  const front = new THREE.PointLight(0xffffff, 0, 5, 2); front.position.set(0, 0.8, 1.2); sc.add(front);

  // ── what moves in the room ──
  const fl = flames(FLAMES); sc.add(fl);
  const gc = [[0.05, 0.42, 0.11], [0.52, 0.24, 1.0], ...GLOWS.slice(2).map(() => [1.0, 0.52, 0.18])];
  const gl = glows(GLOWS, gc); sc.add(gl);
  const dust = motes(lite ? 130 : 300); sc.add(dust);
  const shaft = moonShaft(); sc.add(shaft);
  const night = sky(); sc.add(night);

  // ── the chest's own light ──
  const sm = seam(W, D, RIM); sc.add(sm);
  const col = column(W - 0.16, D - 0.16, RIM - 0.02, 3.6); sc.add(col);
  const pl = pool(W - 0.15, D - 0.15); pl.position.y = RIM - 0.05; sc.add(pl);
  const rg = ring(); rg.position.y = DAIS + 0.006; sc.add(rg);
  const ry = rays(); (ry.material as THREE.ShaderMaterial).uniforms.o.value.set(0, RIM + 0.25, 0); sc.add(ry);
  const at = (m: THREE.Object3D) => ((m as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;

  // ── the three places it breaks at: its front, the lid to the right, the top of the lid ──
  const breaks = [
    { p: V(-0.335, DAIS + 0.335, D / 2 + 0.004), n: V(0, 0, 1), dir: V(-0.72, 0.92, 0.50), to: [V(-1.9, 2.7, 1.3), V(-1.6, 1.5, 1.8), V(-0.9, 3.0, 1.0)], s: 0.40 },
    { p: arch(0.31, 0.27, 0.006), n: archOut(0.27), dir: V(0.62, 1.05, 0.38), to: [V(1.9, 2.8, 0.7), V(1.7, 1.7, 1.4), V(0.9, 3.3, 0.2)], s: 0.44 },
    { p: arch(0, 0.36, 0.006), n: archOut(0.36), dir: V(0.0, 1.1, 0.26), to: [V(0.1, 4.2, 0.1), V(-1.7, 3.0, 0.5), V(1.7, 3.0, 0.5)], s: 0.74 },
  ].map((b, i) => {
    b.dir.normalize();
    const m = crackMaterial(), g = new THREE.PlaneGeometry(b.s, b.s, i ? 14 : 1, i ? 14 : 1), q = new THREE.Mesh(g, m);
    if (i) { // (bent over the lid)
      const t0 = i === 1 ? 0.27 : 0.36, p = g.attributes.position, run = Math.PI * 0.31; // (how far one whole t is, along the arch)
      for (let k = 0; k < p.count; k++) { const a = arch(b.p.x + p.getX(k), t0 + p.getY(k) / run, 0.007); p.setXYZ(k, a.x, a.y - HINGE.y, a.z - HINGE.z); }
      g.computeBoundingSphere(); lid.add(q);
    } else { q.position.copy(b.p).setY(b.p.y - DAIS); chest.add(q); }
    q.renderOrder = 6; own(m); own(g);
    const beam = new Beam(); sc.add(beam.mesh);
    const bolts = b.to.slice(0, lite ? 2 : 3).map(() => { const x = new Bolt(); sc.add(x.mesh); return x; });
    const sp = new Sparks(lite ? 90 : 190, 2.3, 2.0, 1.5, 0.020); sp.throw(b.p, V(0.05, 0.03, 0.02), b.n.clone().multiplyScalar(1.6).add(V(b.dir.x, 0.2, 0.3)), LIGHT.blue, 4.2); sc.add(sp.mesh);
    return { ...b, crack: m, beam, bolts, sp };
  });
  const burst = new Sparks(lite ? 260 : 640, 4.0, 1.5, 2.9, 0.026); sc.add(burst.mesh);
  const puff = new Sparks(60, 1.2, 0.9, 0.8, 0.012); puff.throw(HOLE, V(0.01, 0.01, 0.01), V(0, 0, 1.0), LIGHT.gold, 2.4); sc.add(puff.mesh);

  // ── the keys (ten of them fly as one mesh each of gold, dark gold and amethyst) ──
  const kmats = { gold: own(new THREE.MeshPhysicalMaterial({ color: 0xffc04a, metalness: 1, roughness: 0.2, clearcoat: 0.4, envMapIntensity: 1.5 })), deep: own(new THREE.MeshStandardMaterial({ color: 0xd98a1e, metalness: 1, roughness: 0.36 })), gem: own(new THREE.MeshPhysicalMaterial({ color: 0x7a3cff, emissive: 0x6a22ff, emissiveIntensity: 1.5, roughness: 0.08, flatShading: true })) };
  const km = keyModel(kmats, 20); km.updateMatrixWorld(true);
  const keys = (['gold', 'deep', 'gem'] as const).map((n) => {
    const gs: THREE.BufferGeometry[] = [];
    km.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === kmats[n]) { const g = m.geometry.clone().applyMatrix4(m.matrixWorld), f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); gs.push(f); } });
    const x = new THREE.InstancedMesh(own(mergeGeometries(gs)!), kmats[n], 10); x.frustumCulled = false; x.count = 0; sc.add(x); return x;
  });
  km.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); });

  // ── its size ──
  let w = 0, h = 0, fast = 1;
  function size() {
    const box = canvas.getBoundingClientRect(), cw = Math.max(2, box.width || innerWidth), ch = Math.max(2, box.height || innerHeight);
    let k = Math.min(devicePixelRatio || 1, 2); const most = (lite ? 1.1e6 : 2.6e6) * fast; k = Math.min(k, Math.sqrt(most / (cw * ch)));
    if (Math.round(cw * k) === w && Math.round(ch * k) === h) return;
    w = Math.round(cw * k); h = Math.round(ch * k);
    R.setPixelRatio(1); R.setSize(w, h, false); post.size(w, h);
    const a = w / h, half = Math.min(Math.max(0.405, 0.37 / a), 0.95 / Math.sqrt(1 + a * a)); // (a phone held upright sees the whole chest too)
    cam.aspect = a; cam.fov = THREE.MathUtils.radToDeg(Math.atan(half)) * 2; cam.updateProjectionMatrix();
    const px = h / (2 * half); at(dust).px.value = px; for (const b of breaks) b.sp.px(px); burst.px(px); puff.px(px);
  }

  // ── the film ──
  let play: ChestPlay | null = null, T = 0, raf = 0, last = 0, done: (() => void) | null = null, shakeA = 0, gone = false, slow = 0;
  let marks: ChestPlan = { turn: 0, hits: [], flips: [], open: 0, end: 0 };
  const said = new Set<string>(), cue = (id: string, t: number, name: string, ray?: Ray) => { if (T >= t && !said.has(id)) { said.add(id); opt.cue(name, ray, marks.open - T); } };
  const C = new THREE.Color(), K = new THREE.Color(), eye: number[] = [0, 0, 0, 0, 0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = V(0, 0, 0), S = V(1, 1, 1), E = new THREE.Euler();
  const boltAt: number[][] = breaks.map((b) => b.to.map(() => -1));

  function frame(dt: number) {
    const p = play!, t = T, m = marks, ten = p.n === 10, o = t - m.open, opened = o >= 0;
    // the colour of the moment
    let ci = 0; while (ci < m.flips.length - 1 && t >= m.flips[ci + 1][0]) ci++;
    const now = m.flips[ci], was = m.flips[Math.max(0, ci - 1)];
    C.copy(LIGHT[was[1]]).lerp(LIGHT[now[1]], clamp((t - now[0]) / 0.16));
    const turned = t - m.turn, grow = turned < 0 ? 0 : clamp(turned / Math.max(0.1, m.open - m.turn));
    const flip = !ten && ci > 0 ? Math.exp(-Math.max(0, t - now[0]) * 5) : 0; // (the light just changed)

    // the strikes
    let flash = 0, dark = 0; K.setRGB(0, 0, 0);
    breaks.forEach((b, i) => {
      const hit = m.hits[i], r = ten ? p.rays[i] : 'blue', c = LIGHT[r], q = hit == null ? -1 : t - hit, big = r === 'gold' ? 1.45 : r === 'purple' ? 1.15 : 1;
      const live = q >= 0 ? Math.exp(-q * 3.2) : 0, on = q >= 0 ? 1 : 0, rest = opened ? Math.exp(-o * 7) : 1;
      const un = b.crack.uniforms; un.c.value.copy(c); un.open.value = on * (0.35 + 0.75 * out3(q / 0.25)); un.k.value = on * rest * (0.75 + 1.7 * live + 0.22 * Math.sin(t * 23 + i * 2));
      b.beam.set(on * rest * (0.42 + 1.5 * live) * big * smooth(q / 0.08), c, b.p, b.dir, t + i * 9, 0.016, (0.30 + i * 0.05) * big, 3.2);
      b.bolts.forEach((x, k) => {
        const from = k * 0.07, l = q - from, long = 0.34 + 0.16 * big, power = l >= 0 && l < long ? (1 - l / long) ** 0.6 * (0.55 + 0.45 * Math.abs(Math.sin(l * 71))) : 0;
        x.set(power * (k ? 0.6 : 1) * big, c);
        const step = Math.floor(l / 0.052);
        if (power > 0.01 && boltAt[i][k] !== step) { boltAt[i][k] = step; const e = b.to[k]; P.set(e.x * clamp(cam.aspect * 0.95, 0.42, 1), e.y, e.z); x.strike(b.p, P, (k ? 0.030 : 0.052) * big, cam.position); }
      });
      b.sp.set(q, 1.5);
      if (q >= 0) { flash += Math.exp(-q * 8) * big * (0.75 + 0.25 * Math.sin(q * 90)); plus(K, c, live * big * 0.85 + 0.10 * rest); }
      if (hit != null && q < 0 && q > -0.55) dark = Math.max(dark, (r === 'gold' ? 1 : 0.5) * ease(-0.55, -0.12, q)); // (it draws its breath)
      if (hit != null && q >= 0 && q - dt < 0) shakeA = Math.max(shakeA, 0.75 * big);
    });

    // the lid: shut, rattling as it fills, flung open, settling back
    let ang = 0;
    if (opened) { const x = o / 0.95; ang = 108 * (x >= 1 ? 1 : 1 - (1 - x) ** 3 * (1 - 0)) + Math.sin(clamp(o / 1.25) * Math.PI * 2.4) * 5 * Math.exp(-o * 3.1) * clamp(o * 3); }
    else { const rattle = grow ** 2 * (ten ? 0.35 : 1); ang = Math.max(0, rattle * (0.7 + 0.9 * Math.sin(t * 47)) + breaks.reduce((s, _, i) => { const q = t - (m.hits[i] ?? 99); return s + (q >= 0 ? 5.5 * Math.exp(-q * 9) * Math.abs(Math.cos(q * 26)) : 0); }, 0) + flip * 3); }
    lid.rotation.x = -THREE.MathUtils.degToRad(ang);

    // the chest itself jumps
    const hop = breaks.reduce((s, _, i) => { const q = t - (m.hits[i] ?? 99); return s + (q >= 0 && q < 0.5 ? Math.abs(Math.sin(q * 12)) * Math.exp(-q * 9) * (i === 2 ? 1.5 : 1) : 0); }, 0) + flip * 0.6 * Math.abs(Math.sin((t - now[0]) * 14));
    const tremble = opened ? 0 : grow ** 3 * 0.0035;
    chest.position.set(Math.sin(t * 91) * tremble, DAIS + hop * 0.030 + Math.abs(Math.sin(t * 77)) * tremble * 0.6, Math.cos(t * 83) * tremble * 0.6);
    chest.rotation.set(0, Math.sin(t * 67) * tremble * 0.7, Math.sin(t * 13 + 1) * hop * 0.016 + Math.sin(t * 59) * tremble * 0.6);

    // the kanji light from the lock outwards, the crystal, the seam
    const run = turned < 0 ? -0.1 : out3(turned / (ten ? 1.0 : 0.8)) * 0.75;
    runeAt.uRun.value = run; runeAt.uLit.value.copy(C).multiplyScalar((1.6 + 4.5 * grow + flip * 8 + flash * 4) * (turned < 0 ? 0 : 1));
    gemMat.emissive.copy(C).multiplyScalar(turned < 0 ? 0.04 : 0.8 + grow * 3 + flip * 5 + flash * 3);
    const sk = opened ? Math.exp(-o * 9) : turned < 0 ? 0 : (0.10 + 0.9 * grow ** 1.6) * (0.85 + 0.15 * Math.sin(t * 31)) + flip * 0.8 + flash * 0.7;
    sm.visible = sk > 0.01; at(sm).k.value = sk; at(sm).c.value.copy(C); at(sm).t.value = t;

    // out it comes
    const up = opened ? out3(o / 0.5) : 0, calm = CALM[p.top];
    pl.visible = ang > 0.4; at(pl).k.value = opened ? 0.55 + up * 1.1 : clamp(ang / 6) * 0.5; at(pl).c.value.copy(C); at(pl).t.value = t;
    col.visible = opened; at(col).k.value = up * 1.25; at(col).dim.value = calm; at(col).c.value.copy(C); at(col).t.value = t;
    ry.visible = opened; at(ry).k.value = up * 0.3 * calm; at(ry).c.value.copy(C); at(ry).t.value = t; at(ry).s.value = 0.8 + out3(o / 1.3) * 2.0;
    rg.visible = opened && o < 1.3; at(rg).q.value = out3(o / 1.2) * 0.95; at(rg).k.value = Math.exp(-o * 2.2) * 2.2; at(rg).c.value.copy(C);
    if (opened && o - dt < 0) { burst.throw(V(0, RIM, 0), V(0.42, 0.02, 0.24), V(0, 0.4, 0.5), LIGHT[p.top], 2.3); shakeA = Math.max(shakeA, p.top === 'gold' ? 1.2 : 0.9); }
    burst.set(o, 2.9);
    puff.set(turned, 0.8);

    // the room: its own light sinks as the chest takes over, and comes and goes with the candles
    const flick = 1 + 0.018 * Math.sin(t * 9.1) + 0.014 * Math.sin(t * 13.7 + 1) + 0.01 * Math.sin(t * 23.3);
    const own_ = (1 - 0.40 * grow - 0.30 * dark - (opened ? 0.33 * up : 0)) * flick * ease(0, 0.55, t);
    roomAt.k1.value.setRGB(own_, own_ * (1 - 0.03 * grow), own_ * (1 + 0.04 * grow));
    const pour = opened ? up * (0.75 + 0.45 * Math.exp(-o * 3)) * (0.35 + 0.65 * calm) : 0;
    plus(roomAt.k2.value.copy(K).multiplyScalar(0.62), C, pour + grow * 0.05 * (opened ? 0 : 1) + flip * 0.35);
    sc.environmentIntensity = 0.95 * own_ + 0.05; key.intensity = 1.1 * own_; moon.intensity = 1.7 * own_;
    inner.color.copy(C); inner.intensity = opened ? 7 * up : 0;
    plus(front.color.copy(K), C, 0.2 * grow + flip); front.intensity = (0.5 + flash * 2.4) * (turned < 0 ? 0 : 1) + (opened ? 0.45 * up * calm : 0);
    at(fl).t.value = t; at(fl).k.value = own_ * (1 - 0.25 * dark); at(fl).wind.value = (opened ? Math.exp(-o * 2) * Math.min(1, o * 9) : 0) * 1.5 + flash * 0.5;
    at(gl).t.value = t; at(gl).k.value = own_; at(night).t.value = t; at(night).k.value = 0.35 + 0.65 * own_; at(shaft).t.value = t; at(shaft).k.value = own_; at(dust).t.value = t; at(dust).k.value = 0.9 * ease(0, 1, t); at(dust).pull.value = opened ? -0.25 * up : grow * 0.8; at(dust).tint.value.setRGB(1, 0.72, 0.42).lerp(C, opened ? up * 0.8 : grow * 0.5);

    // the keys
    keyFrame(t, p, ten, turned);

    // the eye
    along(ten ? WAY10 : WAY1, t, eye);
    const back = opened ? out3(o / 0.55) * (1 - ease(0.5, m.end - m.open, o)) : 0, into = opened ? ease(0.55, m.end - m.open + 0.1, o) : 0, drift = ten ? 0 : 0;
    cam.position.set(eye[0] * (1 - into), eye[1] + back * 0.16 + into * 0.42 + drift, eye[2] + back * 0.62 - into * (eye[2] - 1.35) * 0.62);
    if (ten && !opened) cam.position.z -= ease(m.hits[2] + 0.35, m.open, t) * 0.55; // (closer, before it opens)
    shakeA *= Math.exp(-dt * 4.2);
    const sh = shakeA * shakeA * 0.055 + (opened ? 0 : grow ** 3 * 0.0035);
    cam.position.x += (Math.sin(t * 61) + Math.sin(t * 37.3) * 0.7) * sh; cam.position.y += (Math.sin(t * 53 + 2) + Math.sin(t * 43.1) * 0.7) * sh;
    P.set(eye[3], eye[4] + back * 0.10 + into * -0.10, eye[5]); cam.lookAt(P); cam.rotateZ(Math.sin(t * 47) * sh * 0.35);

    // the last step
    const a = post.at; P.copy(opened ? V(0, RIM + 0.12, 0) : MOUTH).project(cam); a.from.value.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5);
    a.shaft.value = opened ? up * 0.13 * calm : clamp(sk * 0.35 + flash * 0.45 + breaks.reduce((s, _, i) => s + (t > (m.hits[i] ?? 99) ? 0.10 : 0), 0));
    a.bloom.value = (opened ? 0.50 - 0.14 * up : 0.50) + flash * 0.12; a.dark.value = dark * 0.55 + grow * 0.10; a.split.value = 0.012 + shakeA * 0.035; a.time.value = t;
    const end = ease(m.end - 0.75, m.end, t); plus(a.flash.value.copy(C).multiplyScalar(flash * 0.05 + flip * 0.03), LIGHT[p.top], end * end * 2.6); a.flash.value.r += end ** 3 * 2.4; a.flash.value.g += end ** 3 * 2.4; a.flash.value.b += end ** 3 * 2.4;

    // what is heard
    cue('start', 0, ten ? 'keys' : 'key'); if (ten) cue('merge', 1.26, 'merge'); cue('lock', m.turn - 0.22, 'lock'); cue('turn', m.turn, 'turn'); cue('rise', m.turn + 0.12, 'rise');
    if (!ten) for (let i = 1; i < m.flips.length; i++) cue(`flip${i}`, m.flips[i][0], 'flip', m.flips[i][1]);
    m.hits.forEach((x, i) => cue(`hit${i}`, x, 'strike', p.rays[i])); cue('open', m.open, 'open', p.top);
  }

  /** one key glides in, turns to the lock and goes in; ten circle first, and become one */
  function keyFrame(t: number, p: ChestPlay, ten: boolean, turned: number) {
    const gather = ten ? 1.3 : 0, inAt = marks.turn - 0.22, opened = t >= marks.open, n = !ten ? 1 : t < gather ? 10 : 1;
    for (const k of keys) k.count = opened ? 0 : n;
    if (opened) return;
    const wait = V(0, 0.74, 0.40).lerp(cam.position, ten ? 0.46 : 0.40);
    // (they come in between the eye and the chest, and stay in the picture while the eye moves)
    const near = cam.getWorldDirection(V(0, 0, 0)).multiplyScalar(1.75).add(cam.position); near.y -= 0.03;
    for (let i = 0; i < n; i++) {
      let size = 0.066, spin = 0;
      if (ten && n === 10) {
        const a = (i / 10) * Math.PI * 2 + t * 1.6 + ease(0.5, 1.3, t) * 4.5, born = out3((t - i * 0.05) / 0.5), r = 0.40 * (0.35 + 0.65 * born) * (1 - ease(0.75, 1.28, t)) * Math.min(1, cam.aspect * 1.1) + 0.002;
        if (!i) ring0.copy(near).lerp(wait, ease(0.7, 1.3, t)); near.copy(ring0);
        P.set(near.x + Math.cos(a) * r, near.y + Math.sin(a) * r * 0.9, near.z + Math.sin(a) * 0.12); size = 0.070 * born;
        E.set(0.15, 0.5 + t * 2.4 + i, -Math.cos(a) * 0.35 - 0.2); Q.setFromEuler(E);
      } else {
        // (the last stretch: from where it hung to the lock, straight in)
        const come = ten ? 1 : out3(t / 0.95), go = ease(inAt - 0.56, inAt - 0.10, t), push = ease(inAt - 0.14, inAt + 0.05, t);
        size = (ten ? 0.120 : 0.100) * (1 - go) + 0.060 * go; if (ten) size *= 1 + 0.35 * Math.exp(-(t - gather) * 6);
        P.copy(wait); if (!ten) { P.lerp(near, 1 - ease(0.25, 1.15, t)); P.x += (1 - come) * 0.55; P.y += (1 - come) * -0.5 + Math.sin(t * 2.2) * 0.012; }
        const out = V(HOLE.x, HOLE.y, HOLE.z + 0.96 * size + 0.10); P.lerp(out, go); P.z -= push * (0.10 + size * 0.62);
        spin = -Math.PI / 2 - out3(turned / 0.16) * (turned > 0 ? Math.PI / 2 : 0);
        E.set(0.1, (ten ? (1 - out3((t - gather) / 0.75)) * 6.6 : (1 - out3(t / 1.2)) * 7) + 0.30, -0.32); Q.setFromEuler(E);
        Q2.setFromEuler(E.set(Math.PI / 2, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), spin)); Q.slerp(Q2, go);
        if (turned > 0) { P.x += chest.position.x; P.y += chest.position.y - DAIS; size *= 1; }
      }
      // (its middle, not its bow, is what moves: 0.4 up the model)
      S.setScalar(Math.max(0.0001, size)); M.compose(P, Q, S); for (const k of keys) { k.setMatrixAt(i, M); k.instanceMatrix.needsUpdate = true; }
    }
    kmats.gem.emissiveIntensity = 1.5 + (turned > 0 ? 3 : 0) + (ten ? 8 * Math.exp(-Math.abs(t - gather) * 8) : 0);
    kmats.gold.emissive.setRGB(1, 0.5, 0.1).multiplyScalar(ten ? 1.6 * Math.exp(-Math.abs(t - gather) * 12) : 0);
  }
  const ring0 = V(0, 0, 0);
  const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

  function loop(n: number) {
    raf = requestAnimationFrame(loop);
    const real = Math.min(0.05, (n - last) / 1000 || 0.016); last = n;
    // (a weak device: a smaller picture, not a slow one)
    if (real > 0.028 && T > 0.15) { if (++slow > 14 && fast > 0.4) { fast *= 0.72; slow = 0; } } else if (slow) slow--;
    T += real; size(); frame(real); post.render(sc, cam);
    if (T >= marks.end && done) { const d = done; done = null; d(); }
  }
  function reset(p: ChestPlay) {
    play = p; marks = chestPlan(p); T = 0; shakeA = 0; said.clear(); slow = 0; for (const b of boltAt) b.fill(-1);
    breaks.forEach((b, i) => { if (p.n === 10) (b.sp.mesh.material as THREE.ShaderMaterial).uniforms.c.value.copy(LIGHT[p.rays[i]]); });
  }
  // one frame with everything in it, unseen: its shaders and pictures are on the card before the first chest
  size(); reset({ n: 10, rays: ['blue', 'purple', 'gold'], top: 'gold' }); T = 6.2; opt.cue = ((c) => { const real = c; return (...a) => { if (raf) real(...a); }; })(opt.cue);
  frame(0.001); sc.traverse((o) => { o.visible = true; }); for (const k of keys) k.count = 1; R.compile(sc, cam); post.render(sc, cam);

  const scene: ChestScene = {
    play(p, onEnd) { cancelAnimationFrame(raf); reset(p); done = onEnd; last = performance.now(); raf = requestAnimationFrame(loop); },
    stop() { cancelAnimationFrame(raf); raf = 0; done = null; },
    dispose() {
      if (gone) return; gone = true; cancelAnimationFrame(raf); raf = 0;
      sc.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints) { if (m.material !== roomMat && !models.chest.getObjectById(o.id)) { for (const x of Array.isArray(m.material) ? m.material : [m.material]) x.dispose(); } m.geometry?.dispose(); } });
      for (const c of clones) c.dispose(); post.dispose(); R.dispose(); R.forceContextLoss();
    },
  };
  if (opt.debug) (globalThis as unknown as { __chest: object }).__chest = { at(p: ChestPlay, t: number) { cancelAnimationFrame(raf); raf = 0; reset(p); T = 0; size(); for (let s = 0; s < t; s += 1 / 60) { T = s; frame(1 / 60); } T = t; frame(1 / 60); post.render(sc, cam); return marks; }, marks: () => marks, R, cam, sc, post };
  return scene;
}


(globalThis as unknown as { KWChest: object }).KWChest = { open };
