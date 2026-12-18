// The page scripts/convene-pics.mts opens in Chrome: the game's own weapons, the key and the coin, drawn with three.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStaff, type Staff } from '../../src/client/staffs3d';
import { isSword } from '../../src/client/swords3d';
import { bookOf, isBook } from '../../src/client/books3d';

const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function glowTexture() {
  const c = canvas(128), g = c.getContext('2d')!, grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const gl = canvas(16);
const R = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, preserveDrawingBuffer: true });
R.toneMapping = THREE.ACESFilmicToneMapping; R.setClearColor(0, 0);
const glow = glowTexture();
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.55;
const hemi = new THREE.HemisphereLight(0xdfe6ff, 0x2a2040, 1.1); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 3, 4); scene.add(key);
const rim = new THREE.DirectionalLight(0xa08cff, 2.6); rim.position.set(-3, 2, -3); scene.add(rim);
const cam = new THREE.PerspectiveCamera(14, 1, 0.1, 80);

function boxOf(o: THREE.Object3D, keep: (m: THREE.Mesh) => boolean = () => true) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  o.updateMatrixWorld(true);
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (!m.isMesh || !m.visible || (x as THREE.InstancedMesh).isInstancedMesh || !keep(m)) return;
    if ((m.material as THREE.Material)?.blending === THREE.AdditiveBlending) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    box.union(b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
  });
  return box;
}
/** one weapon on a transparent square: \`tilt\` its lean, \`from\` how much of it is cut off at the bottom */
export interface Shot { size: number; tilt: number; turn: number; from?: number; fill?: number; open?: number; w?: number; h?: number; exposure?: number; lit?: number; charge?: number; gem?: number }
function draw(id: string, o: Shot): HTMLCanvasElement {
  const s: Staff = buildStaff(id, glow), bk = bookOf(s);
  const spin = new THREE.Group(), lean = new THREE.Group();
  spin.add(s.group); lean.add(spin); scene.add(lean);
  // (its own upright size first, then leaning)
  const up = bk ? new THREE.Box3(new THREE.Vector3(-bk.def.w * 0.6, -bk.def.h * 0.6, -0.1), new THREE.Vector3(bk.def.w * 0.6, bk.def.h * 0.6, 0.1)) : boxOf(s.group);
  const H = up.max.y - up.min.y, lo = up.min.y + H * (o.from ?? 0), mid = (lo + up.max.y) / 2, len = up.max.y - lo;
  s.group.position.y = -mid;
  spin.rotation.y = o.turn; lean.rotation.z = o.tilt;
  for (let i = 0; i < 40; i++) s.update(1.2 + i * 0.03, 0.03, o.charge ?? (isSword(id) ? 0.8 : isBook(id) ? o.open ?? 0 : 0.3));
  s.gemMat.emissiveIntensity = o.gem ?? 1.2;
  const lit = o.lit ?? 1; hemi.intensity = 0.9 * lit; key.intensity = 2.1 * lit; rim.intensity = 2.4 * lit; scene.environmentIntensity = 0.32 * lit;
  const gem = new THREE.PointLight(s.color, 1.6 * lit, 3, 2); gem.position.set(0.3, 0.6, 0.7); lean.add(gem);
  const w = o.w ?? o.size, h = o.h ?? o.size;
  R.setPixelRatio(1); R.setSize(w, h, false); R.toneMappingExposure = o.exposure ?? 0.95;
  cam.aspect = w / h;
  const c = Math.abs(Math.cos(o.tilt)), sn = Math.abs(Math.sin(o.tilt)), wide = bk ? up.max.x - up.min.x : Math.max(0.2, (up.max.x - up.min.x));
  const needH = (len * c + wide * sn), needW = (len * sn + wide * c), t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const d = Math.max(needH / 2 / t, needW / 2 / (t * cam.aspect)) / (o.fill ?? 0.9);
  cam.position.set(0, 0, d); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  R.clear(); R.render(scene, cam);
  const out = canvas(w, h); out.getContext('2d')!.drawImage(gl, 0, 0);
  scene.remove(lean);
  return out;
}
const shotFor = (id: string, size: number): Shot => (isBook(id) ? { size, tilt: -0.1, turn: 0.5, fill: 0.9 }
  : isSword(id) ? { size, tilt: -Math.PI / 4, turn: 0.3, fill: 0.98 }
    : { size, tilt: -Math.PI / 4.4, turn: 0.7, from: 0.42, fill: 1 });

/** the cards' pictures: every weapon and colour, in rows of \`cols\` */
export function sheet(ids: string[], size: number, cols: number): string {
  const c = canvas(size * cols, size * Math.ceil(ids.length / cols)), g = c.getContext('2d')!;
  ids.forEach((id, i) => {
    const big = draw(id, shotFor(id, size * 2));
    g.imageSmoothingQuality = 'high';
    const x = (i % cols) * size, y = Math.floor(i / cols) * size;
    g.save(); g.beginPath(); g.rect(x, y, size, size); g.clip();
    g.drawImage(big, x, y, size, size); g.restore();
  });
  return c.toDataURL('image/webp', 0.88);
}

// ── the banner's artwork: the gold weapon in front of its magic circle, the two purple ones crossed behind it ──
function circle(g: CanvasRenderingContext2D, S: number, colour: string, runes: string) {
  const cx = S / 2, cy = S / 2;
  g.save(); g.translate(cx, cy); g.strokeStyle = colour; g.fillStyle = colour; g.shadowColor = colour; g.shadowBlur = S * 0.012;
  const ring = (r: number, w: number, a = 1) => { g.globalAlpha = a; g.lineWidth = w * S; g.beginPath(); g.arc(0, 0, r * S, 0, 7); g.stroke(); };
  ring(0.44, 0.0028, 0.9); ring(0.425, 0.0012, 0.7); ring(0.355, 0.0018, 0.8); ring(0.2, 0.0014, 0.6);
  for (let k = 0; k < 2; k++) { // (two squares turned: the eight points)
    g.globalAlpha = 0.55; g.lineWidth = 0.0016 * S; g.beginPath();
    for (let i = 0; i <= 4; i++) { const a = (i * Math.PI) / 2 + (k * Math.PI) / 4 + Math.PI / 8; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.355 * S, Math.sin(a) * 0.355 * S); }
    g.stroke();
  }
  g.font = `${0.042 * S}px "Yu Mincho", "Noto Serif JP", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...runes].forEach((ch, i, all) => { g.save(); g.globalAlpha = 0.85; g.rotate((i / all.length) * Math.PI * 2); g.translate(0, -0.39 * S); g.fillText(ch, 0, 0); g.restore(); });
  for (let i = 0; i < 72; i++) { g.save(); g.globalAlpha = i % 6 ? 0.35 : 0.8; g.rotate((i / 72) * Math.PI * 2); g.fillRect(-0.0008 * S, -0.456 * S, 0.0016 * S, (i % 6 ? 0.008 : 0.016) * S); g.restore(); }
  g.restore();
}
/** the lower end of a staff that is cut off melts away */
function fade(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!, S = c.height, k = g.createLinearGradient(0, S * 0.72, 0, S * 0.97);
  k.addColorStop(0, '#000'); k.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.globalCompositeOperation = 'destination-in'; g.fillStyle = k; g.fillRect(0, 0, S, S); g.restore();
}
export function art(front: string, back: string[], colour: string, runes: string, S: number): string {
  const c = canvas(S), g = c.getContext('2d')!;
  const halo = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.47);
  halo.addColorStop(0, `${colour}66`); halo.addColorStop(0.45, `${colour}22`); halo.addColorStop(1, `${colour}00`);
  g.fillStyle = halo; g.fillRect(0, 0, S, S);
  circle(g, S, colour, runes);
  const bk = isBook(front);
  back.forEach((id, i) => {
    const side = i ? 1 : -1;
    const p = draw(id, bk ? { size: Math.round(S * 0.5), tilt: side * -0.24, turn: side > 0 ? 0.6 : 0.4, fill: 0.84, exposure: 0.72 }
      : isSword(id) ? { size: Math.round(S * 0.94), tilt: side * -0.72, turn: 0.4, fill: 0.92, exposure: 0.72, charge: 0.6 }
        : { size: Math.round(S * 0.94), tilt: side * -0.8, turn: 0.4, from: 0.22, fill: 0.98, exposure: 0.8 });
    if (!bk && !isSword(id)) fade(p);
    g.save(); g.globalAlpha = 0.95;
    if (bk) g.drawImage(p, S * (i ? 0.53 : -0.03), S * (i ? 0.26 : 0.2), p.width, p.height);
    else g.drawImage(p, S * 0.03, S * 0.03);
    g.restore();
  });
  // (a shade between them, so the gold one stands clear)
  const sh = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.3);
  sh.addColorStop(0, 'rgba(12,6,34,.5)'); sh.addColorStop(1, 'rgba(12,6,34,0)');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'source-over';
  const f = draw(front, bk ? { size: S, tilt: -0.07, turn: 0.5, fill: 0.66, exposure: 0.86, lit: 0.9 } : isSword(front) ? { size: S, tilt: -0.1, turn: 0.25, fill: 0.99, exposure: 0.8, charge: 0.42, lit: 0.95 } : { size: S, tilt: -0.16, turn: 0.5, from: 0.3, fill: 1, exposure: 0.95 });
  if (!bk && !isSword(front)) fade(f);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = bk ? 0.3 : 0.4; g.filter = `blur(${S * 0.022}px) saturate(1.6)`; g.drawImage(f, 0, 0); g.restore();
  g.drawImage(f, 0, 0);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = bk ? 0 : 0.12; g.filter = `blur(${S * 0.006}px)`; g.drawImage(f, 0, 0); g.restore();
  return c.toDataURL('image/webp', 0.9);
}

// ── the key and the coin ──
const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc04a, metalness: 1, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.2 });
const deep = new THREE.MeshPhysicalMaterial({ color: 0xd98a1e, metalness: 1, roughness: 0.36 });
const gemM = new THREE.MeshPhysicalMaterial({ color: 0x8a4dff, emissive: 0x6a22ff, emissiveIntensity: 0.75, metalness: 0.1, roughness: 0.08, clearcoat: 1, flatShading: true });
const ext = (s: THREE.Shape, depth: number, bevel: number) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 40 }); g.translate(0, 0, -depth / 2); return g; };
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p?: (x: THREE.Mesh) => void) => { const x = new THREE.Mesh(g, m); p?.(x); return x; };
function keyModel() {
  const k = new THREE.Group();
  // the bow: a ring with the wizard's star of eight rays round an amethyst
  const ring = new THREE.Shape(); ring.absarc(0, 0, 0.74, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 0, 0.53, 0, Math.PI * 2, true); ring.holes.push(hole);
  k.add(mesh(ext(ring, 0.13, 0.04), gold, (m) => { m.position.y = 1.02; }));
  for (let i = 0; i < 4; i++) { // (its claws)
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.add(mesh(new THREE.ConeGeometry(0.075, 0.3, 4), deep, (m) => { m.position.set(Math.cos(a) * 0.4, 1.02 + Math.sin(a) * 0.4, 0); m.rotation.z = a + Math.PI / 2; }));
  }
  k.add(mesh(new THREE.OctahedronGeometry(0.44, 0), gemM, (m) => { m.position.y = 1.02; m.scale.set(0.92, 1.12, 0.62); m.rotation.y = 0.35; }));
  for (const [x, y, r] of [[0, 1.84, 0.14], [-0.8, 1.02, 0.12], [0.8, 1.02, 0.12]] as const) k.add(mesh(new THREE.SphereGeometry(r, 24, 18), gold, (m) => m.position.set(x, y, 0)));
  // the shaft: turned, with collars
  const prof = [[0.22, 0.3], [0.26, 0.24], [0.18, 0.17], [0.25, 0.1], [0.17, 0.03], [0.155, -0.72], [0.23, -0.77], [0.23, -0.86], [0.16, -0.91], [0, -0.96]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  k.add(mesh(new THREE.LatheGeometry(prof, 36), gold));
  // the bit: three teeth cut like a kanji's strokes
  const bit = new THREE.Shape(); const pts = [[0, -0.14], [0.6, -0.14], [0.6, -0.34], [0.36, -0.34], [0.36, -0.44], [0.7, -0.44], [0.7, -0.68], [0, -0.68]];
  pts.forEach(([x, y], i) => bit[i ? 'lineTo' : 'moveTo'](x, y)); bit.closePath();
  k.add(mesh(ext(bit, 0.15, 0.03), gold));
  return k;
}
function coinModel() {
  const c = new THREE.Group();
  // the face: the wizard's hat raised in the middle, a ring of beads round it
  const S = 1024, b = canvas(S), g = b.getContext('2d')!;
  g.fillStyle = '#555'; g.fillRect(0, 0, S, S); g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; g.beginPath(); g.arc(S / 2 + Math.cos(a) * 425, S / 2 + Math.sin(a) * 425, 15, 0, 7); g.fill(); }
  g.lineWidth = 10; g.beginPath(); g.arc(S / 2, S / 2, 385, 0, 7); g.stroke();
  g.save(); g.translate(S / 2, S / 2 + 34); g.scale(8.4, 8.4); g.translate(-150, -8.5); // (the logo's hat: scripts/logo.mts)
  g.fill(new Path2D('M130.6 15.2C133.4 4.4 137.6 -5 144.6 -11.8C152 -18.8 164.6 -20.6 176.6 -12.6C169 -13.6 162.8 -11.4 160.4 -6C164.6 .4 167.4 7.6 169.4 14.8C156.6 18.4 143.2 18.6 130.6 15.2Z'));
  g.fill(new Path2D('M105.4 36.8C109.4 28.8 117 23.8 125.4 22.8C125.8 25 126.4 25.9 127.6 26.3C142 30.3 158.6 29.9 172.4 25.7C173.6 25.2 174.2 24.4 174.4 22.4C183 23.6 190.8 28.6 194.6 36.4C195.2 37.8 193.8 38.4 192.6 37.6C168 28 132 28 107.4 37.8C106 38.4 104.8 38 105.4 36.8Z'));
  g.restore();
  const soft = canvas(S), sg = soft.getContext('2d')!; sg.filter = 'blur(5px)'; sg.drawImage(b, 0, 0);
  const bump = new THREE.CanvasTexture(soft);
  const tint = canvas(S), tg = tint.getContext('2d')!; tg.fillStyle = '#d9981f'; tg.fillRect(0, 0, S, S); tg.globalCompositeOperation = 'lighter'; tg.globalAlpha = 0.62; tg.filter = 'blur(3px)'; tg.drawImage(b, 0, 0); tg.globalCompositeOperation = 'multiply'; tg.globalAlpha = 1; tg.fillStyle = '#ffe6a8'; tg.fillRect(0, 0, S, S);
  const map = new THREE.CanvasTexture(tint); map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshPhysicalMaterial({ map, metalness: 0.7, roughness: 0.32, bumpMap: bump, bumpScale: 14, clearcoat: 0.4 });
  c.add(mesh(new THREE.CircleGeometry(0.9, 96), face, (m) => { m.position.z = 0.1; }));
  const prof = [[0.9, 0.09], [0.91, 0.15], [0.96, 0.17], [1.02, 0.15], [1.05, 0.1], [1.05, -0.1], [1.0, -0.16], [0, -0.16]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  c.add(mesh(new THREE.LatheGeometry(prof, 96), gold, (m) => { m.rotation.x = Math.PI / 2; }));
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; c.add(mesh(new THREE.BoxGeometry(0.03, 0.05, 0.19), deep, (m) => { m.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0); m.rotation.z = a; })); }
  return c;
}
/** XP: a cut crystal star, four long rays and four short */
function xpModel() {
  const g = new THREE.Group(), pts: THREE.Vector3[] = [], idx: number[] = [], N = 16;
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + Math.PI / 2, r = i % 4 === 0 ? 1.06 : i % 2 === 0 ? 0.84 : 0.52; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
  pts.push(new THREE.Vector3(0, 0, 0.42), new THREE.Vector3(0, 0, -0.42));
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(i, j, N, j, i, N + 1); }
  const b = new THREE.BufferGeometry().setFromPoints(pts); b.setIndex(idx);
  const flat = b.toNonIndexed(); flat.computeVertexNormals();
  g.add(mesh(flat, new THREE.MeshPhysicalMaterial({ color: 0x1f9dff, emissive: 0x1450ff, emissiveIntensity: 0.35, metalness: 0.05, roughness: 0.1, clearcoat: 1, flatShading: true })));
  g.add(mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xbfeaff, emissiveIntensity: 0.9, roughness: 0.1, flatShading: true }), (m) => { m.position.z = 0.34; m.rotation.z = Math.PI / 4; }));
  return g;
}
export function icon(which: 'key' | 'coin' | 'xp', size: number): string {
  const o = which === 'key' ? keyModel() : which === 'coin' ? coinModel() : xpModel(), hold = new THREE.Group();
  hold.add(o); scene.add(hold);
  if (which === 'key') { o.position.y = -0.4; hold.rotation.set(0.1, -0.42, -0.72); } else if (which === 'coin') hold.rotation.set(-0.16, -0.46, 0.1); else hold.rotation.set(-0.1, 0.28, 0);
  scene.environmentIntensity = 1.15;
  const N = size * 2;
  R.setSize(N, N, false); R.toneMappingExposure = 1.15; cam.aspect = 1;
  const b = boxOf(hold), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const d = (Math.max(s.x, s.y) / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / 0.96;
  cam.position.set(c.x, c.y, d + c.z); cam.lookAt(c); cam.updateProjectionMatrix();
  R.clear(); R.render(scene, cam);
  scene.remove(hold); scene.environmentIntensity = 0.55;
  const out = canvas(size), g = out.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(gl, 0, 0, size, size);
  return out.toDataURL('image/webp', 0.92);
}
/** one weapon, large (the screen a single chest ends on) */
export const single = (id: string, size: number) => { const c = canvas(size, size), g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(draw(id, shotFor(id, size * 2)), 0, 0, size, size); return c.toDataURL('image/webp', 0.86); };
(window as unknown as { pics: object }).pics = { sheet, single, art, icon };
