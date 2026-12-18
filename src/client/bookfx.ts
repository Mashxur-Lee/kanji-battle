// 0.9.9.9.9.9 (round 13, the owner: "when successfully cast, the very first 2 books will shoot a laser beam, the 3rd will collect a lot
// of dirt and cover the enemy with very thick layers making a round shape then explode (you know it will be a rinnegan skill from
// naruto reference) the 4th book will do the same but with stones instead and the 5th one will launch a laser beam from the sky
// (like brimstone ult from the valorant)"): the spell books' spells.
//   Apprentice Primer    a beam of light from the palm, straight through them
//   Azure Codex          a thicker one, two ribbons of light wound round it, rings running along it
//   Tome of Earth        the ground tears open round them, clods fly in and pack into a ball in three thick layers; it shakes,
//                        its cracks light up, it bursts
//   Stone Folio          the same with boulders, and light breaking out between them before it blows apart
//   Scripture of Heaven  a circle on the ground and one in the sky, and a pillar of light comes down between them
// cast() starts one and says in how many seconds it lands (the arena waits that long with the damage, the knock-back and the KO).
// Each spell's objects are kept and used again: a new material is a new shader to compile, a battle standing still.
import * as THREE from 'three';
import { BOOK_LOOKS, circleTex } from './books3d';
import type { HitDeps } from './staffhits';
import { addColours } from '../shared/tint';
import { weaponOf } from '../shared/progress';

export interface BookCast {
  id: string;
  /** where it leaves from, now (the palm moves while the beam is held) */
  from: () => THREE.Vector3;
  /** the ground under them, their chest, how tall they are */
  ground: THREE.Vector3; chest: THREE.Vector3; height: number;
  /** at you, in first person: small, low and to the side, under the word you are reading */
  firstPerson: boolean;
  crit: boolean;
  /** they can't be seen inside the ball of earth (true: hide them, false: they are back) */
  cover?: (hidden: boolean) => void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const out3 = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** seconds from the cast to the hit */
export const BOOK_LANDS: Record<string, number> = { primer: 0.14, codex: 0.16, earthtome: 1.2, stonetome: 1.25, heaventome: 0.62 };
addColours(BOOK_LANDS, 'book', (b) => b); // 0.9.9.9.9.9 (round 14): a colour of a book casts as the book does

/** one spell playing: its things, shown and hidden, used again by the next */
interface Rig { busy: boolean; root: THREE.Group; start(c: BookCast): void; /** false: it is over */ step(t: number, dt: number): boolean; stop(): void }

/** light in a tube: white in the middle of it, the colour at its edges, streaks running along it, its two ends soft */
function beamMaterial(color: THREE.ColorRepresentation, axis: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uPower: { value: 1 }, uWhite: { value: 1 }, uSpeed: { value: 1 }, uEnds: { value: new THREE.Vector2(0.02, 0.02) }, uAxis: { value: axis }, uSolid: { value: 0 } },
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.FrontSide,
    // light added to what is behind it; uSolid: how much of that it covers (the pillar stays gold before a white sky)
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    // (how near the middle of the tube you look: measured across it - a beam going away from you is seen almost end on)
    vertexShader: 'uniform vec3 uAxis; varying vec3 vN, vV; varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 a = normalize((modelViewMatrix * vec4(uAxis, 0.0)).xyz); vN = normalize(normalMatrix * normal); vec3 v = normalize(-p.xyz); vV = v - a * dot(v, a) + vec3(1e-5); gl_Position = projectionMatrix * p; }',
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime, uPower, uWhite, uSpeed, uSolid; uniform vec2 uEnds; varying vec3 vN, vV; varying vec2 vUv;
      void main() {
        float f = abs(dot(normalize(vN), normalize(vV)));
        float body = pow(f, 1.7), core = pow(f, 7.0) * uWhite;
        float a = vUv.x * 6.2832;
        float run = 0.72 + 0.28 * sin(a * 3.0 + vUv.y * 26.0 - uTime * 34.0 * uSpeed) * sin(a * 2.0 - vUv.y * 15.0 - uTime * 21.0 * uSpeed);
        float ends = smoothstep(0.0, uEnds.x, vUv.y) * smoothstep(0.0, uEnds.y, 1.0 - vUv.y);
        gl_FragColor = vec4((uColor * body * run * 1.15 + vec3(1.0) * core) * uPower * ends, uSolid * min(1.0, body * 1.3) * ends);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
/** a tube one long along +z, its foot at the origin (uv.y along it) */
const tubeGeo = (r0: number, r1: number) => new THREE.CylinderGeometry(r1, r0, 1, 28, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);

/** a lump of earth, or a boulder: a ball of facets with its corners pushed in and out */
function lump(seed: number, detail: number, rough: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position as THREE.BufferAttribute;
  const push = new Map<string, number>();
  let n = seed; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffffff) / 0x1000000; };
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let f = push.get(k); if (f === undefined) { f = 1 - rough + r() * rough * 2; push.set(k, f); }
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  return g;
}

export function createBookFx(d: HitDeps & { kick: (amount: number) => void }) {
  const { scene } = d;
  const rigs = new Map<string, Rig[]>(), live: Array<{ rig: Rig; t: number }> = [];
  const light = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, ...o });
  const haze = (color: THREE.ColorRepresentation, parent: THREE.Object3D, order = 5) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: d.sparkTex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); s.renderOrder = order; parent.add(s); return s; };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, order = 4) => { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; parent.add(o); return o; };
  const n = (x: number) => Math.max(1, Math.round(d.lite() ? x * 0.5 : x));
  const pale = (c: THREE.ColorRepresentation, k = 0.5) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k);

  // ── a soft ring, a puff of dust: painted once ──
  const paint = (size: number, draw: (g: CanvasRenderingContext2D, h: number) => void) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d')!, size / 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  let ringTex: THREE.Texture | null = null, dustTex: THREE.Texture | null = null, crackTex: THREE.Texture | null = null;
  const ringT = () => (ringTex ??= paint(256, (g, h) => { const r = g.createRadialGradient(h, h, h * 0.6, h, h, h); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.6, 'rgba(255,255,255,.95)'); r.addColorStop(0.75, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, h * 2, h * 2); }));
  const dustT = () => (dustTex ??= paint(128, (g, h) => { for (let i = 0; i < 9; i++) { const x = h + rnd(-1, 1) * h * 0.36, y = h + rnd(-1, 1) * h * 0.36, q = h * rnd(0.36, 0.6), r = g.createRadialGradient(x, y, 0, x, y, q); r.addColorStop(0, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, h * 2, h * 2); } }));
  /** the ground torn open: cracks running out from the middle (normal blending, dark) */
  const crackT = () => (crackTex ??= paint(512, (g, h) => {
    const r = g.createRadialGradient(h, h, 0, h, h, h); r.addColorStop(0, 'rgba(26,15,8,.95)'); r.addColorStop(0.42, 'rgba(40,24,12,.75)'); r.addColorStop(0.75, 'rgba(50,32,16,.22)'); r.addColorStop(1, 'rgba(50,32,16,0)');
    g.fillStyle = r; g.fillRect(0, 0, h * 2, h * 2); g.strokeStyle = 'rgba(10,5,2,.95)'; g.lineCap = 'round';
    for (let i = 0; i < 17; i++) {
      let a = (i / 17) * TAU + Math.random() * 0.3, q = h * 0.2, w = 9; const far = h * rnd(0.72, 0.98);
      let x = h + Math.cos(a) * q, y = h + Math.sin(a) * q;
      while (q < far) { q += rnd(14, 34); a += rnd(-0.22, 0.22); const x1 = h + Math.cos(a) * q, y1 = h + Math.sin(a) * q; g.lineWidth = Math.max(1.4, w); w *= 0.84; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); x = x1; y = y1; }
    }
  }));

  /** dust rolling out of a place: a few big soft puffs, kept with their rig */
  function puffs(count: number, color: THREE.ColorRepresentation, parent: THREE.Object3D) {
    const list = Array.from({ length: count }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustT(), color, transparent: true, opacity: 0, depthWrite: false })); s.renderOrder = 3; parent.add(s); return { s, v: new THREE.Vector3(), t: 9, life: 1, size: 1, peak: 0.5 }; });
    let next = 0;
    return {
      blow(at: THREE.Vector3, v: THREE.Vector3, size: number, life: number, peak = 0.55) { const p = list[next++ % list.length]; p.s.position.copy(at); p.v.copy(v); p.t = 0; p.life = life; p.size = size; p.peak = peak; p.s.material.rotation = Math.random() * TAU; },
      step(dt: number) { for (const p of list) { p.t += dt; const k = p.t / p.life; p.s.visible = k < 1; if (k >= 1) continue; p.v.multiplyScalar(Math.max(0, 1 - dt * 2.2)); p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(p.size * (0.5 + 0.9 * out3(k))); p.s.material.opacity = p.peak * Math.min(1, k * 8) * (1 - k) ** 1.4; } },
      clear() { for (const p of list) { p.t = 9; p.s.visible = false; } },
    };
  }

  // ── 1, 2: a beam from the palm ────────────────────────────────────────────────────────────────────────
  function beam(id: string): Rig {
    const def = BOOK_LOOKS[id], rich = weaponOf(id) === 'codex', root = new THREE.Group();
    const dir = new THREE.Group(); root.add(dir);
    const inner = beamMaterial(def.glow, Z), outer = beamMaterial(def.glow, Z); outer.uniforms.uWhite.value = 0; outer.uniforms.uEnds.value.set(0.06, 0.04); inner.uniforms.uEnds.value.set(0.03, 0.015);
    const tube = mesh(tubeGeo(rich ? 0.5 : 0.62, 1), inner, dir, 5), veil = mesh(tubeGeo(0.45, 1.1), outer, dir, 4); // (narrower at the palm: there it is right before your eyes)
    // the Codex: two ribbons wound round it, and rings running along it
    const ribbons = !rich ? [] : [0, Math.PI].map((o) => {
      const pts = Array.from({ length: 121 }, (_, i) => { const u = i / 120, a = u * TAU * 4.5 + o, r = (0.5 + 0.5 * u) * Math.min(1, u * 14) * Math.min(1, (1 - u) * 14); return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, u); });
      return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.05, 5, false), light({ color: def.glow }), dir, 5);
    });
    const rings = !rich ? [] : [0, 1, 2].map(() => mesh(new THREE.TorusGeometry(1, 0.06, 6, 40), light({ color: def.glow }), dir, 5));
    const muzzle = haze(def.glow, root), hot = haze(0xffffff, root, 6), end = haze(def.glow, root), core = haze(0xffffff, root, 6), wave = mesh(new THREE.PlaneGeometry(1, 1), light({ map: ringT(), color: pale(def.glow, 0.3) }), root, 5);
    let c!: BookCast, R = 0.1, hit = false, sparks = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
    const lands = BOOK_LANDS[id], hold = rich ? 0.62 : 0.5, gone = hold + 0.2;
    return {
      busy: false, root,
      start(cast) { c = cast; hit = false; sparks = 0; R = (rich ? 0.125 : 0.085) * (c.crit ? 1.35 : 1) * (c.firstPerson ? 0.4 : Math.min(1.6, Math.max(1, c.height / 2))); },
      step(t, dt) {
        a.copy(c.from()); b.copy(c.chest);
        const reach = smooth(t / lands), fade = t > hold ? 1 - smooth((t - hold) / (gone - hold)) : 1;
        v.copy(b).sub(a); const len = v.length() * reach + 0.01; v.normalize();
        dir.position.copy(a); dir.quaternion.setFromUnitVectors(Z, v);
        const shiver = 1 + 0.09 * Math.sin(t * 83) + 0.05 * Math.sin(t * 131), r = R * shiver * (t < lands ? 0.5 + 0.5 * reach : 1 + 0.55 * Math.max(0, 1 - (t - lands) / 0.16)) * (0.12 + 0.88 * fade);
        tube.scale.set(r, r, len); veil.scale.set(r * 2.5, r * 2.5, len);
        inner.uniforms.uTime.value = outer.uniforms.uTime.value = t; inner.uniforms.uPower.value = (c.firstPerson ? 0.6 : rich ? 0.58 : 1) * fade; outer.uniforms.uPower.value = (c.firstPerson ? 0.16 : rich ? 0.2 : 0.36) * fade;
        ribbons.forEach((o, i) => { o.scale.set(r * 2.1, r * 2.1, len); o.rotation.z = -t * 15 + i * 0.001; (o.material as THREE.MeshBasicMaterial).opacity = 0.55 * fade; });
        rings.forEach((o, i) => { const u = (t * 2.6 + i / 3) % 1; o.position.z = u * len; o.scale.setScalar(r * (0.9 + 2 * u)); (o.material as THREE.MeshBasicMaterial).opacity = 0.5 * fade * Math.sin(u * Math.PI); });
        muzzle.position.copy(a); hot.position.copy(a); end.position.copy(a).addScaledVector(v, len); core.position.copy(end.position);
        muzzle.scale.setScalar(R * 6 * shiver); muzzle.material.opacity = 0.5 * fade; hot.scale.setScalar(R * 2.6 * shiver); hot.material.opacity = (c.firstPerson ? 0.5 : 0.8) * fade;
        const on = t >= lands ? fade : 0;
        end.scale.setScalar(R * 13 * shiver); end.material.opacity = (c.firstPerson ? 0.3 : 0.65) * on; core.scale.setScalar(R * 5.5 * shiver); core.material.opacity = (c.firstPerson ? 0.45 : 1) * on;
        if (!hit && t >= lands) { hit = true; d.flash(def.glow, b, c.firstPerson ? 3 : 22, 320); if (!c.firstPerson) d.kick(0.05); }
        const k = (t - lands) / 0.45; wave.visible = k > 0 && k < 1 && !c.firstPerson;
        if (wave.visible) { wave.position.copy(b); wave.lookAt(d.camera.position); wave.scale.setScalar(0.4 + (rich ? 3.4 : 2.5) * out3(k) * Math.max(1, c.height / 2)); (wave.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - k) ** 1.4; }
        // sparks thrown back off them while it burns
        if (on > 0.2) for (sparks += dt * (c.firstPerson ? 40 : n(110)); sparks > 1; sparks--) { const s = v.clone().multiplyScalar(-rnd(0.6, 3.4)).add(new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).multiplyScalar(c.firstPerson ? 0.9 : 2.3)); d.spark(b.clone(), Math.random() < 0.35 ? 0xffffff : def.glow, { size: rnd(0.03, 0.1) * (c.firstPerson ? 0.6 : 1), vel: s, life: rnd(0.2, 0.5), gravity: -5 }); }
        return t < Math.max(gone, lands + 0.45);
      },
      stop() { /* nothing of its own outside `root` */ },
    };
  }

  // ── 3, 4: the ground packs round them into a ball, and bursts ──────────────────────────────────────────
  function tomb(id: string): Rig {
    const def = BOOK_LOOKS[id], stone = weaponOf(id) === 'stonetome', root = new THREE.Group();
    const N = stone ? 84 : 170, lands = BOOK_LANDS[id], END = lands + 1.5;
    const rock = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: stone ? 0.06 : 0, flatShading: true, emissive: new THREE.Color(def.glow), emissiveIntensity: 0 });
    const tints = (stone ? [0x787a7d, 0x606266, 0x8d8f92, 0x4d4f53, 0x7d7a74] : [0x6b4a2c, 0x55391f, 0x7d5934, 0x44301c, 0x5c4a28]).map((x) => new THREE.Color(x));
    const kinds = [lump(11, stone ? 0 : 1, 0.24), lump(29, stone ? 1 : 0, 0.28)].map((g) => { const m = new THREE.InstancedMesh(g, rock, Math.ceil(N / 2)); m.frustumCulled = false; m.castShadow = true; for (let i = 0; i < m.count; i++) m.setColorAt(i, tints[(i * 7) % tints.length]); root.add(m); return m; });
    // what is inside, so no light shows through before it should
    const heart = mesh(lump(5, 2, 0.07), new THREE.MeshStandardMaterial({ color: tints[1], roughness: 1, flatShading: true, emissive: new THREE.Color(def.glow), emissiveIntensity: 0 }), root, 0), heartM = heart.material as THREE.MeshStandardMaterial;
    const crack = mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: crackT(), color: stone ? 0x9aa4b4 : 0xffffff, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), root, 1), crackM = crack.material as THREE.MeshBasicMaterial;
    const seal = mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), light({ map: circleTex(id, 1), color: def.glow }), root, 2), sealM = seal.material as THREE.MeshBasicMaterial;
    const ray = light({ color: pale(def.glow, 0.4) }), rays = Array.from({ length: stone ? 14 : 9 }, () => mesh(new THREE.ConeGeometry(0.09, 1, 5, 1, true).translate(0, 0.5, 0), ray, root, 4));
    const glow = haze(def.glow, root), white = haze(0xffffff, root, 6), wave = mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), light({ map: ringT(), color: pale(def.glow, 0.25) }), root, 3), waveM = wave.material as THREE.MeshBasicMaterial;
    const dust = puffs(18, stone ? 0x8d929c : 0x8a6a48, root);
    interface Bit { from: THREE.Vector3; via: THREE.Vector3; to: THREE.Vector3; at: number; dur: number; size: number; spin: THREE.Vector3; pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Euler; in: boolean }
    const bits: Bit[] = Array.from({ length: N }, () => ({ from: new THREE.Vector3(), via: new THREE.Vector3(), to: new THREE.Vector3(), at: 0, dur: 0.4, size: 1, spin: new THREE.Vector3(), pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), in: false }));
    let c!: BookCast, R = 1, used = N, burst = false, covered = false, last = 0;
    const C = new THREE.Vector3(), o = new THREE.Object3D(), tmp = new THREE.Vector3(), toCam = new THREE.Vector3();
    const hide = () => { if (covered) { covered = false; c.cover?.(false); } };
    return {
      busy: false, root,
      start(cast) {
        c = cast; burst = false; last = 0; covered = false;
        R = c.firstPerson ? 0.26 * Math.max(0.62, Math.min(1, (d.camera as THREE.PerspectiveCamera).aspect * 1.1)) /* (a phone is narrow) */ : Math.min(2.9, c.height * 0.6);
        C.copy(c.firstPerson ? c.chest : c.ground); if (!c.firstPerson) C.y = c.height * 0.53;
        used = c.firstPerson ? Math.round(N * 0.4) : d.lite() ? Math.round(N * 0.62) : N;
        dust.clear(); toCam.copy(d.camera.position).sub(C).setY(0).normalize();
        bits.forEach((b, i) => {
          const u = i / used, layer = u < 0.26 ? 0 : u < 0.58 ? 1 : 2; // (three layers, each further out than the last)
          const a = ((i * 0.5698402910) % 1) * TAU, y = 1 - 2 * ((i * 0.7548776662) % 1), q = Math.sqrt(Math.max(0, 1 - y * y)); // (spread evenly over a ball)
          b.to.set(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(R * [0.62, 0.78, 0.92][layer]);
          const g = a + rnd(-0.5, 0.5), near = Math.cos(g) * toCam.x + Math.sin(g) * toCam.z; // (fewer steps off on your side: they flew past your eyes)
          const away = rnd(1.5, stone ? 3.1 : 3.6) * R * (0.8 + layer * 0.16) * (near > 0 ? 1 - 0.5 * near : 1);
          b.from.set(Math.cos(g) * away, (c.firstPerson ? -0.5 * R : -C.y - 0.1), Math.sin(g) * away);
          b.via.copy(b.from).multiplyScalar(0.92).setY(rnd(0.5, 1.7) * R);
          b.at = [0.04, 0.26, 0.5][layer] * lands + rnd(0, 0.2) * lands; b.dur = rnd(0.2, 0.28) * lands * (stone ? 0.95 : 1.1);
          b.size = R * (stone ? rnd(0.24, 0.4) : rnd(0.17, 0.31)) * (d.lite() || c.firstPerson ? 1.25 : 1);
          b.spin.set(rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)); b.rot.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); b.in = false;
        });
        rays.forEach((r, i) => { const a = i * 2.39996, y = 1 - 2 * (i + 0.5) / rays.length, q = Math.sqrt(1 - y * y); r.quaternion.setFromUnitVectors(UP, tmp.set(Math.cos(a) * q, y, Math.sin(a) * q)); });
        for (const p of [crack, seal, wave]) p.position.set(C.x, c.firstPerson ? C.y - R : 0.03 + (p === seal ? 0.012 : p === wave ? 0.02 : 0), C.z);
      },
      step(t, dt) {
        const pack = smooth((t - lands * 0.28) / (lands * 0.55)), warn = smooth((t - lands * 0.74) / (lands * 0.26)), after = t - lands, small = c.firstPerson;
        // it shakes, lifts off the ground a little, and then swells
        const lift = small ? 0 : R * 0.16 * smooth((t - lands * 0.5) / (lands * 0.4)), shake = warn * R * 0.028;
        tmp.set(C.x + Math.sin(t * 97) * shake, C.y + lift + Math.sin(t * 121 + 1) * shake, C.z + Math.sin(t * 83 + 2) * shake);
        if (!burst && after >= 0) {
          burst = true; hide();
          for (let i = 0; i < used; i++) { const b = bits[i]; b.pos.copy(b.to).multiplyScalar(1.02).add(tmp); b.vel.copy(b.to).normalize().multiplyScalar(rnd(2.2, stone ? 6.4 : 5.4) * Math.max(0.5, R)).add(new THREE.Vector3(rnd(-0.8, 0.8), rnd(0.8, 3), rnd(-0.8, 0.8)).multiplyScalar(R)); }
          d.flash(def.glow, tmp, small ? 2.5 : 26, 260); if (!small) d.kick(stone ? 0.16 : 0.13);
          for (let i = 0; i < (small ? 5 : 14); i++) { const a = rnd(0, TAU); dust.blow(tmp.clone().add(new THREE.Vector3(Math.cos(a) * R * 0.5, rnd(-0.6, 0.3) * R, Math.sin(a) * R * 0.5)), new THREE.Vector3(Math.cos(a) * rnd(1.4, 3.4) * R, rnd(0.2, 1.6) * R, Math.sin(a) * rnd(1.4, 3.4) * R), R * rnd(1.3, 2.3), rnd(0.7, 1.4), small ? 0.22 : 0.5); }
          for (let i = 0; i < n(small ? 10 : 46); i++) d.spark(tmp.clone(), Math.random() < 0.3 ? 0xffffff : def.glow, { size: rnd(0.04, 0.12) * Math.max(0.4, R), vel: new THREE.Vector3(rnd(-1, 1), rnd(-0.4, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 6.5) * R), life: rnd(0.3, 0.8), gravity: -5 });
        }
        for (const m of kinds) m.count = 0;
        for (let i = 0; i < used; i++) {
          const b = bits[i]; let s = b.size;
          if (!burst) {
            const k = (t - b.at) / b.dur;
            if (k <= 0) continue;
            const e = k >= 1 ? 1 : k * k * (2.2 - 1.2 * k); // (torn loose slowly, then pulled in hard)
            b.pos.copy(b.from).lerp(b.via, e).lerp(o.position.copy(b.via).lerp(b.to, e), e).add(tmp); // (o.position: a spare vector here)
            if (k < 1) { b.rot.x += b.spin.x * dt; b.rot.y += b.spin.y * dt; s *= 0.35 + 0.65 * Math.min(1, k * 3); }
            else if (!b.in) { b.in = true; if (!small && i % (stone ? 5 : 11) === 0) { dust.blow(b.pos, b.to.clone().multiplyScalar(0.5), R * 0.8, 0.5, 0.3); if (stone) d.kick(0.02); } }
          } else {
            b.vel.y -= 9.5 * Math.max(0.5, R) * dt; b.pos.addScaledVector(b.vel, dt); b.rot.x += b.spin.x * dt * 1.6; b.rot.y += b.spin.y * dt * 1.6;
            const floor = small ? -99 : 0.06; if (b.pos.y < floor) { b.pos.y = floor; b.vel.multiplyScalar(0.45); b.vel.y = Math.abs(b.vel.y) * 0.4; b.spin.multiplyScalar(0.6); }
            s *= 1 - smooth((after - 0.75) / 0.6);
          }
          s *= clamp01((b.pos.distanceTo(d.camera.position) - R * 0.7) / (R * 1.6)); // (one coming at your eyes shrinks away: it covered the view)
          if (s <= 0.001) continue;
          o.position.copy(b.pos); o.rotation.copy(b.rot); o.scale.setScalar(s); o.updateMatrix();
          const m = kinds[i % 2]; m.setMatrixAt(m.count++, o.matrix);
        }
        for (const m of kinds) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; }
        heart.visible = !burst && pack > 0.01; heart.position.copy(tmp); heart.scale.setScalar(R * 0.86 * pack); heart.rotation.y = t * 0.6;
        if (!covered && !burst && pack > 0.82 && !small) { covered = true; c.cover?.(true); }
        // the light inside works its way out
        const gl = burst ? Math.max(0, 1 - after / 0.35) : warn; heartM.emissiveIntensity = warn * warn * 0.5; rock.emissiveIntensity = burst ? (small ? 0.1 : 0.22) * gl : warn * warn * (stone ? 0.16 : 0.12);
        ray.opacity = gl * (stone ? 0.75 : 0.5); for (const [i, r] of rays.entries()) { r.visible = gl > 0.02; r.position.copy(tmp); r.scale.set(R * (0.8 + gl), R * (1.0 + 1.2 * gl * (0.6 + 0.4 * Math.sin(i * 5 + t * 20))) * (burst ? 1 + after * 6 : 1), R * (0.8 + gl)); }
        glow.position.copy(tmp); glow.scale.setScalar(R * (2.6 + 2.2 * gl + (burst ? 5 * after : 0))); glow.material.opacity = gl * (small ? 0.16 : burst ? 0.6 : 0.4);
        white.position.copy(tmp); white.scale.setScalar(R * 4.2 * (burst ? 1 + after * 3 : 0)); white.material.opacity = burst ? Math.max(0, 1 - after / 0.16) * (small ? 0.16 : 0.9) : 0;
        crack.visible = !small; crack.scale.setScalar(R * 5.4 * out3(t / (lands * 0.4))); crackM.opacity = Math.min(1, t * 9) * (1 - smooth((t - END + 0.7) / 0.7));
        seal.visible = !burst; seal.scale.setScalar(R * 4 * out3(t / 0.35)); seal.rotation.y = t * 1.4; sealM.opacity = (small ? 0.35 : 0.8) * Math.min(1, t * 6) * (1 - 0.6 * pack);
        const k = after / 0.6; wave.visible = k > 0 && k < 1; if (wave.visible) { wave.scale.setScalar(R * (1.5 + 8 * out3(k))); waveM.opacity = (small ? 0.35 : 0.85) * (1 - k) ** 1.5; }
        // dust where the ground tears
        if (!burst && !small && t - last > 0.07 && t < lands * 0.75) { last = t; const a = rnd(0, TAU), q = rnd(1.3, 3) * R; dust.blow(new THREE.Vector3(C.x + Math.cos(a) * q, 0.15, C.z + Math.sin(a) * q), new THREE.Vector3(-Math.cos(a) * 0.5, rnd(0.6, 1.5), -Math.sin(a) * 0.5), R * rnd(0.9, 1.5), 0.8, 0.4); if (Math.random() < 0.5) d.kick(0.02); }
        dust.step(dt);
        return t < END;
      },
      stop() { hide(); dust.clear(); },
    };
  }

  // ── 5: a pillar of light from the sky ─────────────────────────────────────────────────────────────────
  function pillar(id: string): Rig {
    const def = BOOK_LOOKS[id], root = new THREE.Group(), lands = BOOK_LANDS[id], H = 15, drop = lands - 0.12, hold = lands + 0.95, gone = hold + 0.4;
    const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
    const gold = '#ffbe3c', inner = beamMaterial(gold, UP), outer = beamMaterial(gold, UP); outer.uniforms.uWhite.value = 0; inner.uniforms.uWhite.value = 0.5; for (const m of [inner, outer]) { m.uniforms.uEnds.value.set(0.004, 0.22); m.uniforms.uSpeed.value = -0.8; }
    const tall = (r0: number, r1: number) => new THREE.CylinderGeometry(r1, r0, 1, 40, 1, true).translate(0, 0.5, 0);
    const tube = mesh(tall(1, 1), inner, root, 5), veil = mesh(tall(1.15, 0.9), outer, root, 4);
    const layer = (part: 0 | 1 | 2) => { const m = light({ map: circleTex(id, part), color: def.glow }); return { o: mesh(flat(new THREE.PlaneGeometry(1, 1)), m, root, 3), m }; };
    const down = [layer(0), layer(1), layer(2)], sky = [layer(0), layer(1)];
    const floor = mesh(flat(new THREE.PlaneGeometry(1, 1)), light({ map: d.sparkTex, color: def.glow }), root, 2), floorM = floor.material as THREE.MeshBasicMaterial;
    const waves = [0, 1, 2].map(() => { const m = light({ map: ringT(), color: pale(def.glow, 0.3) }); return { o: mesh(flat(new THREE.PlaneGeometry(1, 1)), m, root, 3), m }; });
    const high = haze(def.glow, root), foot = haze(0xffffff, root, 6);
    let c!: BookCast, R = 1, hit = false, sparks = 0; const at = new THREE.Vector3();
    return {
      busy: false, root,
      start(cast) { c = cast; hit = false; sparks = 0; at.copy(c.firstPerson ? c.chest : c.ground); if (c.firstPerson) at.y -= 0.35; else at.y = 0.03; R = c.firstPerson ? 0.17 : Math.min(2.3, Math.max(0.95, c.height * 0.52)) * (c.crit ? 1.15 : 1); },
      step(t, dt) {
        const small = c.firstPerson, h = small ? 4 : H, come = out3(t / 0.32), fade = t > hold ? 1 - smooth((t - hold) / (gone - hold)) : 1;
        const fall = smooth((t - drop) / 0.12), wide = t < drop ? 0 : 0.14 + 0.86 * smooth((t - lands + 0.02) / 0.13), pulse = 1 + 0.035 * Math.sin(t * 46) + 0.02 * Math.sin(t * 71);
        // it starts as a thread of light, then opens
        const r = R * wide * pulse * (0.06 + 0.94 * fade);
        tube.visible = veil.visible = t >= drop; const len = h * Math.max(0.001, fall);
        for (const [o, k] of [[tube, 1], [veil, 1.7]] as const) { o.position.set(at.x, at.y + h - len, at.z); o.scale.set(r * k, len, r * k); }
        inner.uniforms.uTime.value = outer.uniforms.uTime.value = t; inner.uniforms.uPower.value = (small ? 0.4 : 0.62) * fade; outer.uniforms.uPower.value = (small ? 0.12 : 0.16) * fade; inner.uniforms.uSolid.value = (small ? 0.2 : 0.72) * fade;
        // the circle under them, and the one it comes from
        down.forEach(({ o, m }, i) => { o.position.copy(at); o.position.y += 0.01 * i; o.scale.setScalar(R * (i === 0 ? 4.4 : i === 1 ? 3.4 : 1.4) * come * (hit ? 1.06 : 1)); o.rotation.y = t * [0.8, -1.3, 0.3][i]; m.opacity = (small ? 0.4 : 1) * come * fade; });
        sky.forEach(({ o, m }, i) => { o.position.set(at.x, at.y + h, at.z); o.scale.setScalar(R * (i ? 5 : 6.6) * come); o.rotation.y = t * (i ? 1.1 : -0.7); m.opacity = 0.9 * come * fade; });
        high.position.set(at.x, at.y + h, at.z); high.scale.setScalar(R * 7 * come); high.material.opacity = 0.6 * come * fade;
        floor.position.set(at.x, at.y + 0.02, at.z); floor.scale.setScalar(R * 7.5 * (hit ? 1 : 0.5)); floorM.opacity = (hit ? 0.16 : 0.2 * come) * fade * (small ? 0.4 : 1);
        foot.position.set(at.x, at.y + 0.15 * R, at.z); foot.scale.set(R * 5 * pulse, R * 2.6, 1); foot.material.opacity = hit ? (small ? 0.2 : 0.12) * fade : 0;
        if (!hit && t >= lands) { hit = true; d.flash(def.glow, at.clone().setY(at.y + (small ? 1.6 : 2.6)), small ? 10 : 7, 900); if (!small) d.kick(0.17); }
        waves.forEach(({ o, m }, i) => { const k = (t - lands - i * 0.24) / 0.7; o.visible = k > 0 && k < 1; if (!o.visible) return; o.position.set(at.x, at.y + 0.03, at.z); o.scale.setScalar(R * (2 + 8 * out3(k))); m.opacity = (small ? 0.3 : 0.5) * (1 - k) ** 1.5; });
        // light streams up off the ground round it
        if (hit && fade > 0.3) {
          if (!small) d.kick(0.025);
          for (sparks += dt * n(small ? 30 : 80); sparks > 1; sparks--) { const a = rnd(0, TAU), q = R * rnd(0.8, 1.7); d.spark(at.clone().add(new THREE.Vector3(Math.cos(a) * q, 0.05, Math.sin(a) * q)), Math.random() < 0.4 ? 0xffffff : def.glow, { size: rnd(0.03, 0.1) * (small ? 0.5 : 1), vel: new THREE.Vector3(Math.cos(a) * rnd(0.2, 1.6), rnd(1.5, 5.5), Math.sin(a) * rnd(0.2, 1.6)).multiplyScalar(small ? 0.3 : 1), life: rnd(0.35, 0.8), opacity: 0.95 }); }
        }
        return t < gone + 0.35;
      },
      stop() { /* nothing of its own outside `root` */ },
    };
  }

  const make = (id: string): Rig => (weaponOf(id) === 'heaventome' ? pillar(id) : weaponOf(id) === 'earthtome' || weaponOf(id) === 'stonetome' ? tomb(id) : beam(id in BOOK_LOOKS ? id : 'primer'));
  const finish = (i: number) => { const [f] = live.splice(i, 1); f.rig.stop(); f.rig.busy = false; scene.remove(f.rig.root); };
  return {
    /** start a book's spell; how many seconds until it lands */
    cast(c: BookCast): number {
      const list = rigs.get(c.id) ?? rigs.set(c.id, []).get(c.id)!;
      let rig = list.find((r) => !r.busy);
      if (!rig) { rig = make(c.id); list.push(rig); }
      rig.busy = true; rig.start(c); scene.add(rig.root); live.push({ rig, t: 0 }); rig.step(0, 0);
      return BOOK_LANDS[c.id] ?? 0.2;
    },
    step(dt: number) { for (let i = live.length - 1; i >= 0; i--) { const f = live[i]; f.t += dt; if (!f.rig.step(f.t, dt)) finish(i); } },
    /** a new battle: every spell still playing ends at once */
    clear() { for (let i = live.length - 1; i >= 0; i--) finish(i); },
    get running() { return live.length; },
  };
}
