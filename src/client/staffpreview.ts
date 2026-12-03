// Customize → Magic staff: a slowly turning 3D staff, and close-up thumbnails of every staff's head.
// Part of the arena bundle (public/arena3d.js), so Three.js is only loaded when it's needed.

import * as THREE from 'three';
import { buildStaff, GEM_Y, type Staff } from './staffs3d';
import { isSword } from './swords3d';

export interface StaffPreview {
  show(id: string): void;
  /** PNG data URLs, one per staff: the head of the staff, three-quarter view */
  thumbs(ids: readonly string[], w: number, h: number): string[];
  dispose(): void;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStaffPreview(canvas: HTMLCanvasElement): StaffPreview | null {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return null; }
  renderer.debug.checkShaderErrors = location.search.includes('debug3d'); // (0.9.9.9.7.4: see arena3d.ts)
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x2a2040, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9f8cff, 2); rim.position.set(-3, 2, -3); scene.add(rim);
  const gemLight = new THREE.PointLight(0xffffff, 3, 3, 2); scene.add(gemLight);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const glowTex = glowTexture();
  const holder = new THREE.Group(); holder.rotation.z = 0.12;
  scene.add(holder);

  let staff: Staff | null = null, shownId = '';
  function use(id: string) {
    if (staff && shownId === id) return staff;
    if (staff) { holder.remove(staff.group); staff.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.()); }
    staff = buildStaff(id, glowTex);
    shownId = id;
    holder.add(staff.group);
    gemLight.color.copy(staff.color); gemLight.position.set(0.3, GEM_Y + 0.2, 0.6);
    return staff;
  }
  let sizedW = -1, sizedH = -1; // (0.9.9.9.5.4: what the picture was made for — remade when the box changes)
  function size() {
    sizedW = canvas.clientWidth; sizedH = canvas.clientHeight;
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 420;
    // (0.9.9.9.9.8 round 13: in the zoomed page its own size is bigger than it shows — drawn at the pixels it shows, as the arena)
    const k = canvas.clientWidth > 0 ? canvas.getBoundingClientRect().width / canvas.clientWidth : 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * (k > 0.2 && k < 5 ? k : 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // the whole staff fits, whatever the box's shape
    const d = 1.55 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect * 1.6);
    camera.position.set(0, 0.35, d); camera.lookAt(0, 0.3, 0);
    camera.updateProjectionMatrix();
  }

  let raf = 0, last = performance.now(), time = 0;
  const visible = () => canvas.isConnected && !canvas.closest('[hidden]') && canvas.clientWidth > 0;
  function frame(now: number) {
    if (!visible()) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    if (!staff) return;
    if (canvas.clientWidth !== sizedW || canvas.clientHeight !== sizedH) size(); // (coming back to Customize: it was stretched)
    holder.rotation.y += dt * 0.6;
    holder.position.y = Math.sin(time * 1.3) * 0.04;
    staff.gem.rotation.y += dt * 1.5;
    staff.gemMat.emissiveIntensity = 1.4 + Math.sin(time * 3) * 0.4;
    // (0.9.9.9.9.7 round 5: a sword is grey steel until you write — here it fills with its colour and drains again)
    staff.update(time, dt, isSword(shownId) ? 0.5 - 0.5 * Math.cos(time * 0.9) : 0.25);
    renderer.render(scene, camera);
  }

  return {
    show(id) {
      use(id);
      size();
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    },
    thumbs(ids, w, h) {
      const out: string[] = [];
      const keep = shownId;
      const rot = holder.rotation.y, py = holder.position.y;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.set(0.35, GEM_Y + 0.12, 1.6); camera.lookAt(0, GEM_Y - 0.02, 0);
      camera.updateProjectionMatrix();
      holder.rotation.y = 0.6; holder.position.y = 0;
      for (const id of ids) {
        // (0.9.9.9.9.5: a sword whole, its flat to the camera — the staff's close-up of the gem showed only its tip)
        if (isSword(id)) { camera.position.set(0.05, 0.68, 3.5); camera.lookAt(0, 0.68, 0); camera.updateProjectionMatrix(); holder.rotation.y = 0.25; } // (round 5: longer blades)
        else { camera.position.set(0.35, GEM_Y + 0.12, 1.6); camera.lookAt(0, GEM_Y - 0.02, 0); camera.updateProjectionMatrix(); holder.rotation.y = 0.6; }
        const s = use(id);
        s.update(1.2, 0, isSword(id) ? 0.85 : 0); // (round 5: a sword's picture in its colours — at rest they are all grey)
        renderer.render(scene, camera);
        out.push(canvas.toDataURL('image/webp', 0.86)); // (0.9.9.9.5.5: small webp — they're kept between visits)
      }
      holder.rotation.y = rot; holder.position.y = py;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      if (keep) use(keep);
      size();
      return out;
    },
    dispose() { cancelAnimationFrame(raf); raf = 0; renderer.dispose(); },
  };
}
