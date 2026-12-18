// The 3D arena, in first person, drawn with Three.js behind the normal game UI.
//
// You see your own hand holding your magic staff (your chosen skin); the opponent (a low-poly 3D model —
// wizard, witch, goblin, knight, apprentice or adventurer — holding their staff) faces you across a
// torch-lit stone arena; your chosen background is painted far behind, with grass and trees bridging it to
// the ground. The camera follows the mouse a little (parallax). While you write or type, the staff charges
// and traces a figure-eight; a cast launches its gem with the spell. Spells are kanji that fly across with a
// trail; hits flash and shake the camera; Deck Duel cards have their own effects (lightning, frost, fire).
//
// This file is bundled on its own (public/arena3d.js) and only loaded when the 3D arena is switched on,
// so the menus stay light. It knows nothing about the game rules: the UI calls the effects below.

import { ARM_REST } from './charkit';
import * as THREE from 'three';
import { buildCharacter, kindFor, type Character } from './models3d';
import { buildDragon, buildGlbCharacter, loadModel, onModelLoaded, preloadModels, type Dragon, type GlbKind } from './glbchars';
import { buildStaff, GEM_Y, type Staff } from './staffs3d';
import { createHits } from './staffhits';
import { buildFpHand, FP_WRIST, type FpHand } from './hand3d'; // (0.9.9.9.9.9 round 14: one hand, one skin)
import { createPost, createWeather, floorWear, roomLight, shadowsFor, type Post, type Weather, type Weather3D } from './arenalook';
import { staffOf } from '../shared/progress';
import { createStaffPreview } from './staffpreview';
import { buildEnv, type Env } from './arenas';
import { envShapesReady, loadEnvShapes } from './arenas/envshapes';
import { wetStone } from './arenas/kit';
import { isSword, swordTurn } from './swords3d';
import { bookOf, isBook } from './books3d'; // 0.9.9.9.9.9 (round 13): the spell books -
import { bookFighter, createBookHands } from './bookhands'; // how they are held,
import { BOOK_LANDS, createBookFx } from './bookfx'; // and what they cast
import { applyPose, isPose, notePose, type PoseId } from './poses3d';

export type Who = 'me' | 'opp' | 'boss' | 'self' | `ally:${string}`; // ('self', round 12: you seen from outside, on stage only in the finisher)
export type TimeOfDay = 'day' | 'sunset' | 'night';
/** A fighter: a 3D character model (character = deck hero or level avatar), or a pixel sprite (the dragon). */
export interface FighterArt { id: string; name?: string; character?: string; svg?: string; flame?: string; staff?: string; pose?: string; bot?: boolean }
export interface ArenaSetup {
  /** battle screens: you stand left, the opponent right of the centre panel; Deck Duel: you bottom-right */
  layout: 'battle' | 'deck';
  bgSvg: string; // the chosen background: the painted picture's address (0.9.9.9.5.1) or SVG markup, shown far behind the arena
  bgKey: string;
  time: TimeOfDay;
  me: FighterArt;
  opp: FighterArt | null;
  allies: FighterArt[];
  boss: FighterArt | null; // the dragon
  /** 0.9.9.9.9.1: the place's weather (as in the menu): rain, snow, leaves… in 3D round the arena */
  weather?: string;
}
export type SpellFx = 'bolt' | 'frost' | 'fire';
export interface ArenaApi {
  setup(s: ArenaSetup): void;
  /** 0.9.9.9.7.3: build the coming battle's arena now, unseen (the study phase) — its first frames are quick then */
  prime(s: ArenaSetup): Promise<boolean>; // (round 9: whether it built it — not while the arena is in use, or once a battle took over)
  setActive(on: boolean): void;
  cast(from: Who, to: Who, kanji: string, o?: { damage?: number; crit?: boolean; kind?: 'attack' | 'heal' | 'mana'; fx?: SpellFx }): Promise<void>;
  /**
   * 0.9.9.9.9.9 (round 12): the last hit of a battle as a short scene; `hit` when it lands, `ms` how long the whole scene is.
   * null: not played (no 3D models yet, cinematics off) - the hit is then an ordinary cast
   */
  finisher(from: Who, to: Who, kanji: string, o?: { damage?: number; crit?: boolean }): { hit: Promise<void>; ms: number; /** when the spell leaves (its sound, for a sword or a book) */ castIn: number } | null;
  fizzle(who: Who): void;
  /** knocked out: lies down (you, in first person: your staff is gone) */
  ko(who: Who): void;
  /** 0.9.9.9.9.1: how close their enemy is to falling (0 … 1): their staff feels it */
  fury(who: Who, k: number): void;
  /** combo flames (5+ in a row) or a Deck Duel power: flames in the player's colour around them */
  onfire(who: Who, on: boolean, color?: string): void;
  /** 0.9.9.7: change someone's combo pose (Customize preview) */
  setPose(who: Who, pose: string): void;
  /** Customize preview: bring the camera up close to the opponent (no hand and staff in view) */
  focusOpp(on: boolean): void;
  /** 0.9.9.9.5.3: Customize (the Hero Locker): you turn slowly, as on a pedestal */
  spin(on: boolean): void;
  /** 0.9.9.9.5.5: Customize with nothing picked — the camera swings slowly round you (with focusOpp) */
  orbit?(on: boolean): void;
  /** 0.9.9.7.1: Customize → Combo pose: a small first-person view in the corner, next to you seen from outside */
  setInset(on: boolean): void;
  /** 0.9.9.9.9.9 (round 11): the next frame drawn, as a picture (Customize keeps one, to show at once next time) */
  snapshot?(): Promise<Blob | null>;
  /** change only the arena and the time of day (the fighters stay) */
  setBackground(bgKey: string, time: TimeOfDay, bgSvg: string): void;
  /** Customize: build these arenas ahead, one at a time while the browser is idle, so picking one is instant */
  prewarm(arenas: string[], time: TimeOfDay): void;
  /** a burst of light from their glowing eyes (a Deck Duel Omnipotence going off) */
  flashEyes(who: Who): void;
  channel(level: number): void;
  /** you drew a stroke / typed a letter: the staff moves */
  twitch(): void;
  /** "CAST!" pressed: the staff thrusts forward with a flash (the spell itself comes on the answer) */
  thrust(): void;
  oppChannel(on: boolean): void;
  /** 0.9.9.7.2: one player typing / writing (their staff traces ∞ only then); `auto`: always (the AI) */
  typing(who: Who, on: boolean): void;
  inhale(on: boolean): void;
  /** 0.9.9.9.5.3: the whole arena trembles (someone reached a 30× combo — Godlike) */
  tremble(seconds: number): void;
  breath(victims: Who[], damage: number): void;
  claw(victim: Who, damage: number): void;
  float(who: Who, text: string, color?: string): void;
  /** where another player is looking (their mouse look, from the network): their model turns its head */
  look(who: Who, yaw: number, pitch: number): void;
  /** lighter rendering for small screens / phones (less grass and particles, lower resolution) */
  setLite(on: boolean): void;
  dispose(): void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
// 0.9.9.9.6.2: nothing follows the system's reduce-motion setting any more (Windows "animation effects: off"),
// not even the screen shake — players with it off asked for every animation

// ── textures drawn on canvases ──────────────────────────────────────────────
function canvasTex(c: HTMLCanvasElement, pixel = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}
function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner); grd.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '.55)')); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
}
function ringTexture(color: string) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.translate(256, 256);
  g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 18; g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, 230, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 196, 0, Math.PI * 2); g.stroke();
  // runes around the ring
  g.font = '900 30px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  const runes = '火水木金土日月山風雷光闇星天地夢';
  for (let i = 0; i < runes.length; i++) {
    g.save(); g.rotate((i / runes.length) * Math.PI * 2); g.fillText(runes[i], 0, -213); g.restore();
  }
  // a star in the middle
  g.lineWidth = 2; g.beginPath();
  for (let i = 0; i <= 5; i++) { const a = (i * 4 * Math.PI) / 5 - Math.PI / 2; const x = Math.cos(a) * 180, y = Math.sin(a) * 180; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  return canvasTex(c);
}
function numberTexture(text: string, color: string) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.font = '900 84px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, 128, 64);
  g.fillStyle = color; g.fillText(text, 128, 64);
  return canvasTex(c);
}
/** Stone tiles for the arena floor, with a worn glowing circle. */
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6d6a72'; g.fillRect(0, 0, 1024, 1024);
  for (let ring = 0; ring < 9; ring++) {
    const r0 = ring * 56, r1 = r0 + 56, n = 6 + ring * 6;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const shade = 88 + Math.random() * 40;
      g.fillStyle = `rgb(${shade},${shade - 4},${shade + 6})`;
      g.beginPath(); g.arc(512, 512, r1, a0, a1); g.arc(512, 512, Math.max(r0, 1), a1, a0, true); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(30,26,40,.85)'; g.lineWidth = 4; g.stroke();
    }
  }
  // speckles / wear
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.08})`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2); }
  const t = canvasTex(c);
  t.anisotropy = 4;
  return t;
}
/** SVG → texture (async: the image has to load). */
function svgTexture(svg: string, onReady: (t: THREE.Texture, aspect: number) => void) {
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  const w = vb ? Number(vb[1]) : 16, h = vb ? Number(vb[2]) : 20;
  const scale = 1024 / Math.max(w, h); // (0.9.9.3: the sprites are vector paintings now — draw them big and smooth)
  const url = URL.createObjectURL(new Blob([svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" `)], { type: 'image/svg+xml' }));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    onReady(canvasTex(c), w / h);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}
/** The 2D background as a big picture (and the average colour of its ground, for the fog) — the classic arena's backdrop: an SVG scene, or (0.9.9.9.5.1) the painted picture's address */
function backgroundTexture(svg: string, onReady: (t: THREE.Texture, ground: THREE.Color, sky: THREE.Color) => void) {
  const picture = svg.startsWith('/');
  const url = picture ? svg : URL.createObjectURL(new Blob([svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1152" ')], { type: 'image/svg+xml' }));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1152;
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0, 2048, 1152);
    if (!picture) URL.revokeObjectURL(url);
    const avg = (y0: number, y1: number) => {
      const d = g.getImageData(0, y0, 2048, y1 - y0).data;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4 * 37) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      return new THREE.Color(r / n / 255, gg / n / 255, b / n / 255).convertSRGBToLinear();
    };
    onReady(canvasTex(c), avg(980, 1150), avg(40, 300));
  };
  img.onerror = () => { if (!picture) URL.revokeObjectURL(url); };
  img.src = url;
}

// ── lighting presets per time of day ────────────────────────────────────────
const LIGHT: Record<TimeOfDay, { sky: number; ground: number; hemi: number; sun: number; sunInt: number; sunPos: [number, number, number]; spriteTint: number; torch: number; motes: number; bloom: string }> = {
  day: { sky: 0xdbe9ff, ground: 0x5a4a38, hemi: 1.6, sun: 0xfff1d6, sunInt: 2.2, sunPos: [6, 12, 4], spriteTint: 0xffffff, torch: 6, motes: 0xfff6d8, bloom: '255,250,230' },
  sunset: { sky: 0xffb38a, ground: 0x3a2440, hemi: 1.15, sun: 0xff9a5c, sunInt: 2.0, sunPos: [-10, 4, -6], spriteTint: 0xffeadb, torch: 14, motes: 0xffc27a, bloom: '255,190,120' },
  night: { sky: 0x5a6cc0, ground: 0x10101c, hemi: 0.55, sun: 0x9fb4ff, sunInt: 0.8, sunPos: [-6, 10, -8], spriteTint: 0xd0d6f2, torch: 26, motes: 0xd8ff8a, bloom: '200,255,150' },
};


interface Fighter {
  key: string;
  group: THREE.Group; // position on the floor
  model: Character | null; // 3D character …
  sprite: THREE.Sprite | null; // … or a pixel sprite (the dragon, until its model has loaded)
  /** 0.9.9.9.5.2: the Black Dragon's model */
  dragon?: Dragon | null;
  /** what they look like (to swap the stand-in for the model once it has loaded), and whether the model is in */
  art: FighterArt; glb: boolean;
  spriteMat: THREE.SpriteMaterial | null;
  height: number;
  ko: boolean;
  flame: THREE.Color | null; // combo flames / power aura
  aura: THREE.Sprite;
  hurtUntil: number; lungeUntil: number; /** (round 13) a book's spell is closing round them until then: no gestures */ spellUntil?: number; frostUntil: number; burnUntil: number;
  /** 0.9.9.9.7: hit by a spell — when, how hard, and which way it pushed them (they lean back and step away) */
  hitAt: number; hitPow: number; hitDir: THREE.Vector3;
  /** 0.9.9.9.7.3: the leg that steps back (0 / 1 — the other one each hit) */
  hitLeg: number;
  /** 0.9.9.9.7.4: the staff arm's eased turn (a hit's jolt goes on top of it, not into it) */
  armX?: number;
  frosted: boolean;
  /** 0.9.9.8.2: their staff (its attack effect) and the colours a staff's fire / frost tints them with */
  staffId?: string; burnTint?: THREE.Color; frostTint?: THREE.Color;
  /** 0.9.9.9.9.1: how close their enemy is to falling — their staff feels it */
  fury?: number;
  /** glowing eyes: a bright flash until then (an Omnipotence going off) */
  eyesFlashUntil: number;
  /** where they look: target (from the network, or an idle wander) and the current, eased head turn */
  look: { yaw: number; pitch: number; at: number; curYaw: number; curPitch: number; seed: number };
  /** 0.9.9.7: the combo pose and how far into it they are (0 → 1) */
  pose: PoseId; poseK: number;
  /** 0.9.9.9.9.8 (round 14): the pose to go into once the one held has eased out (a change of pose animates through standing) */
  poseNext?: PoseId;
  /** 0.9.9.7.2: typing / writing right now (the AI: always while a word is up) */
  typing: boolean;
}
interface Particle { sprite: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; grow: number; gravity: number }

const TREE_BGS = ['forest', 'swamp', 'worldtree'];
/** 0.9.9.9.5.2: the dragon model (4.5 m tall, 8.5 m nose to tail) a little bigger in the arena: it is far back */
const DRAGON_SCALE = 1.2;
/** 0.9.9.9.6.8: filming the trailer (localStorage kb:filming = 1): a steady camera and full quality all the way */
const filming = (() => { try { return localStorage.getItem('kb:filming') === '1'; } catch { return false; } })();

export function createArena(canvas: HTMLCanvasElement, opts: { lite?: boolean; preview?: boolean } = {}): ArenaApi | null {
  let renderer: THREE.WebGLRenderer;
  let lite = !!opts.lite;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: lite ? 'default' : 'high-performance' });
    // 0.9.9.9.7.4: no shader error check outside ?debug3d — it reads every shader's compile log, so each one is waited
    // for in turn (the profile of opening Customize on a phone: most of its time in getProgramInfoLog / getShaderInfoLog)
    renderer.debug.checkShaderErrors = location.search.includes('debug3d');
  } catch { return null; }
  let lowRes = false; // slow even in Lite: render at ¾ resolution
  let softRes = false; // (0.9.9.9.9.9 round 14) a little slow on High: ¾ of its resolution, before anything else is taken away
  // 0.9.9.9.9.8 (round 13, the owner: "high graphics still very laggy, revert to how it was"): the canvas sits in the zoomed
  // page (body { zoom: --ui-zoom }), so its own size is the window's ÷ the zoom — at the UI's 80% (60% on a 1440 window) it
  // was drawn 1.25-1.7× wider and taller than it shows: 2400×1500 pixels, glow and all, for a 1440×900 window. Now the
  // pixels it draws are the ones on the screen.
  const shownScale = () => { const cw = canvas.clientWidth; const k = cw > 0 ? canvas.getBoundingClientRect().width / cw : 1; return k > 0.2 && k < 5 ? k : 1; };
  const pixelRatio = () => (lowRes ? 0.75 : lite ? 1 : Math.min(devicePixelRatio || 1, 1.5) * (softRes ? 0.75 : 1)) * shownScale();
  renderer.setPixelRatio(pixelRatio());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15; // 0.9.7.1: a little brighter
  // 0.9.9.9.9.1: soft shadows (High only — the lights cast them then; see look())
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // 0.9.9.9.9.1: light from all round (a soft studio, reflected): metal and stone aren't flat colours any more
  try { scene.environment = roomLight(renderer); scene.environmentIntensity = 0.3; } catch { /* without it */ }
  // 0.9.9.9.9.8 (round 16): the sky's blur for wet stone (bakeEnvMaps) — its shaders compiled now, in the background, not
  // waited on in the study phase
  let pmrem: THREE.PMREMGenerator | null = null;
  try { pmrem = new THREE.PMREMGenerator(renderer); pmrem.compileEquirectangularShader(); } catch { pmrem = null; }
  scene.fog = new THREE.Fog(0x1a1630, 20, 58);
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.05, 200);
  const dbg: { cam?: { pos: [number, number, number]; at: [number, number, number] } } | null = /[?&]kwdebug/.test(location.search) ? {} : null;
  // (round 11: every view in __kw3dAll — the battle's, Customize's, the arena picker's; __kw3d a preview's when there is one)
  if (dbg) {
    const w = window as unknown as { __kw3d?: unknown; __kw3dAll?: unknown[] }, me = { dbg, scene, camera, THREE, preview: !!opts.preview, get renderer() { return renderer; }, get state() { return { warm, compiling, active, inset, focus }; }, get api() { return api; } /* (round 17: the arena and its time, set from a test) */ };
    (w.__kw3dAll ??= []).push(me);
    if (opts.preview || !w.__kw3d) w.__kw3d = me;
  }
  const CAM = new THREE.Vector3(0, 1.75, 7.2);
  const LOOK = new THREE.Vector3(0, 1.45, 0);
  camera.position.copy(CAM);
  scene.add(camera);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(hemi, sun);
  const fill = new THREE.PointLight(0xffffff, 6, 9, 2); // lights your character from the camera side
  fill.position.set(0, 3, 7.5);
  scene.add(fill);
  // a soft stage light from the front, so the opponent, your party and the dragon read clearly (strongest at night)
  const stage = new THREE.DirectionalLight(0xfff4e6, 0.8);
  stage.position.set(1.5, 5, 9); stage.target.position.set(0, 1, -3);
  scene.add(stage, stage.target);

  // the classic arena (a painted background, grass, a tiled floor, torch pillars) — used when the background
  // has no 3D arena; the five arenas built from the Blender models replace all of it
  const classic = new THREE.Group();
  scene.add(classic);
  // ── far background: the player's chosen scene on a huge curved screen, its own ground at the horizon ──
  const bgMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: THREE.DoubleSide });
  const bgMesh = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 66, 48, 1, true, Math.PI - 0.95, 1.9), bgMat);
  bgMesh.scale.set(-1, 1, 1);
  bgMesh.position.set(0, 13, 6);
  classic.add(bgMesh);

  // ── ground: grass all around the arena, fading into the fog ──
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x2a3a24, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 48), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02;
  classic.add(ground);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f7a3a, roughness: 0.9, flatShading: true });
  const GRASS = 2600;
  const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.42, 3), grassMat, GRASS);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const col = new THREE.Color();
    for (let i = 0; i < GRASS; i++) {
      const r = 9.9 + Math.pow(Math.random(), 0.7) * 30, a = Math.random() * Math.PI * 2;
      v.set(Math.cos(a) * r, 0.18, Math.sin(a) * r - 1);
      e.set(rnd(-0.25, 0.25), Math.random() * 3, rnd(-0.25, 0.25)); q.setFromEuler(e);
      const k = rnd(0.7, 1.6); sc.set(k, k * rnd(0.8, 1.5), k);
      m.compose(v, q, sc); grass.setMatrixAt(i, m);
      grass.setColorAt(i, col.setHSL(rnd(0.22, 0.32), rnd(0.35, 0.6), rnd(0.3, 0.5)));
    }
  }
  classic.add(grass);
  // trees / bushes / rocks between the grass and the painted background, so nothing seems to float
  const propsGroup = new THREE.Group();
  classic.add(propsGroup);
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x1e3b2a, roughness: 1, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5866, roughness: 1, flatShading: true });
  function buildProps(bgId: string) {
    propsGroup.clear();
    const trees = TREE_BGS.includes(bgId);
    const n = trees ? 70 : 34;
    for (let i = 0; i < n; i++) {
      const a = rnd(Math.PI * 1.08, Math.PI * 1.92); // the far side (in view)
      const r = rnd(24, 48);
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 1;
      if (trees) {
        const h = rnd(6, 13);
        const t = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, h * 0.3, 6), trunkMat); trunk.position.y = h * 0.15;
        t.add(trunk);
        for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * (0.32 - k * 0.07), h * 0.5, 7), treeMat); c.position.y = h * (0.42 + k * 0.2); t.add(c); }
        t.position.set(x, 0, z);
        propsGroup.add(t);
      } else {
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(0.8, 2.6), 0), Math.random() < 0.5 ? rockMat : treeMat);
        rock.position.set(x, 0.3, z); rock.scale.y = rnd(0.5, 0.9); rock.rotation.y = Math.random() * 3;
        propsGroup.add(rock);
      }
    }
  }

  // ── the stone arena ──
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9.5, 64), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.92, metalness: 0.02 }));
  floor.rotation.x = -Math.PI / 2;
  classic.add(floor);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.18, 8, 96), new THREE.MeshStandardMaterial({ color: 0x4b4656, roughness: 0.85 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.05;
  classic.add(rim);
  // (0.9.9.9.9.5: drawn white, coloured by the arena — blue in the forest, gold at the castle… as in the paintings)
  const RUNE_PURPLE = new THREE.Color('#a98bff');
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: ringTexture('#ffffff'), color: RUNE_PURPLE, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }));
  rune.rotation.x = -Math.PI / 2; rune.position.y = 0.03; rune.scale.x = -1;
  scene.add(rune); // the rotating kanji circle the fighters stand on — kept in the 3D arenas too
  const wear = floorWear(); // (0.9.9.9.9.1: wear on the floor, every arena)
  wear.position.y = 0.012;
  scene.add(wear);

  // pillars with torches around the far half
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x5a5466, roughness: 0.9 });
  const fireGlow = glowTexture('rgba(255,170,80,1)', 'rgba(255,120,40,0)');
  const torches: Array<{ light: THREE.PointLight; flame: THREE.Sprite; base: number; phase: number }> = [];
  for (const a of [-2.35, -1.65, -1.15, 1.15, 1.65, 2.35]) {
    const ang = a - Math.PI / 2;
    const x = Math.cos(ang) * 10.4, z = Math.sin(ang) * 10.4 - 1.5;
    const p = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4.2, 10), pillarMat); shaft.position.y = 2.1;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.2), pillarMat); cap.position.y = 4.35;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x2d2a33, metalness: 0.6, roughness: 0.4 })); bowl.position.y = 4.65;
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireGlow, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    flame.position.y = 5.05; flame.scale.set(1.3, 1.8, 1);
    const light = new THREE.PointLight(0xff9a4a, 10, 14, 2); light.position.y = 5.1;
    p.add(shaft, cap, bowl, flame, light);
    p.position.set(x, 0, z);
    classic.add(p);
    torches.push({ light, flame, base: 1, phase: Math.random() * 10 });
  }

  // drifting motes
  const MOTES = 260;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(MOTES * 3), moteSeed = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) { motePos[i * 3] = rnd(-14, 14); motePos[i * 3 + 1] = rnd(0, 7); motePos[i * 3 + 2] = rnd(-12, 6); moteSeed[i] = Math.random() * 100; }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({ size: 0.12, map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff, sizeAttenuation: true });
  classic.add(new THREE.Points(moteGeo, moteMat));

  // ── 0.9.9.9.9.1: the look on High — the glow, the shadows (Low and the previews: as before) ──
  let post: Post | null = null;
  function applyLook() {
    const high = !lite && !opts.preview;
    if (high && !post) { try { post = createPost(renderer, scene, camera); } catch { post = null; } }
    if (!high && post) { post.dispose(); post = null; }
    for (const l of [envKey, sun]) {
      l.castShadow = high;
      l.shadow.mapSize.set(2048, 2048);
      const c = l.shadow.camera as THREE.OrthographicCamera;
      c.left = -15; c.right = 15; c.top = 15; c.bottom = -15; c.near = 1; c.far = 150; c.updateProjectionMatrix();
      l.shadow.bias = -0.0005; l.shadow.normalBias = 0.04;
    }
    if (post) { const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); post.setSize(sz.x, sz.y); } // (round 15: in the canvas's pixels)
  }
  // the weather of the place, round the arena (not in the Customize previews)
  let weather: Weather | null = null;
  const WEATHERS = new Set(['clear', 'leaves', 'rain', 'storm', 'snow', 'petals', 'seeds', 'spores']);
  function setWeather(w: string | undefined) {
    const kind = (opts.preview || !w || !WEATHERS.has(w) ? 'clear' : w) as Weather3D;
    if (weather?.kind === kind) return;
    weather?.dispose(); weather = null;
    if (kind !== 'clear') weather = createWeather(scene, kind, lite, (p) => { const was = hemi.intensity; hemi.intensity = was * (1 + 2.5 * p); setTimeout(() => { hemi.intensity = was; }, 110); });
  }

  // ── fighters ───────────────────────────────────────────────────────────────
  const sparkTex = glowTexture();
  const shadowTex = glowTexture('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)');
  const auraTex = glowTexture('rgba(150,120,255,1)', 'rgba(120,80,255,0)');
  const fighters = new Map<string, Fighter>(); // 'me', 'opp', 'boss', 'ally:<id>'
  function makeFighter(key: string, art: FighterArt): Fighter {
    const group = new THREE.Group();
    let model: Character | null = null, sprite: THREE.Sprite | null = null, spriteMat: THREE.SpriteMaterial | null = null;
    let dragon: Dragon | null = null;
    let height = 1.95, glb = false;
    // 0.9.9.9.5.2: the dragon as a model (its picture until the model has loaded)
    if (key === 'boss' && (dragon = buildDragon())) {
      dragon.root.scale.setScalar(DRAGON_SCALE);
      height = dragon.height * DRAGON_SCALE; glb = true;
      group.add(dragon.root);
    } else if (art.svg) {
      height = 4.6;
      spriteMat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.05 });
      sprite = new THREE.Sprite(spriteMat);
      sprite.center.set(0.5, 0);
      sprite.scale.set(height * 1.33, height, 1);
      svgTexture(art.svg, (t, aspect) => { spriteMat!.map = t; spriteMat!.needsUpdate = true; sprite!.scale.set(height * aspect, height, 1); });
      group.add(sprite);
    } else {
      const built = buildModel(key, art);
      model = built; glb = !!built.glb;
      notePose(built);
      height = model.height;
      group.add(model.root);
    }
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(height * 0.7, height * 0.32), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
    group.add(shadow);
    if (key !== 'me' && key !== 'self') {
      const circle = new THREE.Mesh(new THREE.PlaneGeometry(height * 1.1, height * 1.1), new THREE.MeshBasicMaterial({ map: ringTexture(key === 'boss' ? '#5dff8a' : '#ff8a8a'), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
      circle.rotation.x = -Math.PI / 2; circle.position.y = 0.04; circle.name = 'circle';
      group.add(circle);
    }
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    aura.scale.set(height * 1.2, height * 1.2, 1); aura.position.y = height * 0.5;
    group.add(aura);
    scene.add(group);
    castFrom(group);
    const f: Fighter = { key, group, model, sprite, spriteMat, height, ko: false, flame: null, aura, hurtUntil: 0, lungeUntil: 0, frostUntil: 0, burnUntil: 0, hitAt: -1e9, hitPow: 1, hitDir: new THREE.Vector3(0, 0, -1), hitLeg: 0, frosted: false, eyesFlashUntil: 0, look: { yaw: 0, pitch: 0, at: -1e9, curYaw: 0, curPitch: 0, seed: Math.random() * 100 }, pose: isPose(art.pose) ? art.pose : 'none', poseK: 0, typing: !!art.bot, staffId: art.staff, dragon, art, glb };
    fighters.set(key, f);
    // 0.9.9.9.9.9 (round 3, the owner: "when it loads 3d models for a split second i can see the old models"): a fighter
    // whose model hasn't come yet — the shapes built in code, or the dragon's picture, standing in — isn't shown until it has
    // (onModelLoaded swaps it in and shows it); the stand-in only if the model can't load, or takes over 10 s
    const pending = key === 'boss' ? !dragon && !!sprite : !!model && !glb;
    if (pending) {
      group.visible = false;
      const reveal = () => { if (fighters.get(key) === f && key !== 'self') group.visible = true; };
      void loadModel(key === 'boss' ? 'dragon' : kindFor(art.character ?? 'wizard') as GlbKind).then((ok) => { if (!ok) reveal(); });
      setTimeout(reveal, 10000);
    }
    if (key === 'self') group.visible = false; // (round 12: waits in the wings for the finisher, its shaders built with the rest)
    return f;
  }
  function clearFighters() {
    for (const f of fighters.values()) {
      scene.remove(f.group);
      disposeTree(f.group);
    }
    fighters.clear();
  }
  // (a model's shape is shared by every copy of it: only its own materials go)
  function disposeTree(o: THREE.Object3D) {
    o.traverse((x) => { const m = x as THREE.Mesh; if (!m.geometry?.userData?.shared) m.geometry?.dispose?.(); drop(m.material as THREE.Material | undefined); });
  }
  /**
   * 0.9.9.9.9.8 (round 13, the owner: "high graphics still very laggy"): a material let go — but one is kept for each shader,
   * so the shader stays. three.js deletes a shader when the last material using it goes: the fighters set up again at the
   * end of the study phase (its practice spells cleared) took their shaders with them, and the battle built them all again
   * on the spot — 1.5-3 s frozen; and each kind of spark, when the last one faded, the same, spell after spell. Kept, the
   * next material of the kind finds its shader ready. (A few hundred at most: one per shader, not per spark.)
   */
  const keepers = new Map<string, THREE.Material>();
  function drop(m: THREE.Material | undefined | null) {
    if (!m) return;
    const progs = (renderer.properties.get(m) as { programs?: Map<string, unknown> }).programs;
    let keep = false;
    if (progs) for (const k of progs.keys()) if (!keepers.has(k)) { keepers.set(k, m); keep = true; }
    if (!keep) m.dispose();
  }
  /** 0.9.9.9.5.2: a character from its model (the shapes built in code while it loads) */
  function buildModel(key: string, art: FighterArt): Character & { glb?: boolean } {
    // (0.9.9.9.5.3: allies look like you — no green team clothes)
    const kind = kindFor(art.character ?? 'wizard'), side = key === 'me' || key === 'self' || key.startsWith('ally:') ? 'me' : 'opp';
    const m = kind === 'kid' || kind === 'human' ? null : buildGlbCharacter(kind, side, sparkTex, art.staff);
    return m ? Object.assign(m, { glb: true }) : buildCharacter(kind, side, sparkTex, art.staff);
  }
  // a model that arrives after the battle started: the stand-in is swapped for it where it stands
  onModelLoaded((k: GlbKind) => {
    for (const [key, f] of fighters) {
      if (f.glb || f.ko) continue;
      if (k === 'dragon' && key === 'boss' && f.sprite) {
        const d = buildDragon();
        if (!d) continue;
        d.root.scale.setScalar(DRAGON_SCALE);
        f.group.remove(f.sprite); f.spriteMat?.map?.dispose(); f.spriteMat?.dispose();
        f.sprite = null; f.spriteMat = null; f.dragon = d; f.glb = true;
        f.group.add(d.root);
        f.group.visible = true; // (round 3: kept hidden while it was the stand-in)
        placeFighters();
      } else if (f.model && k !== 'dragon' && kindFor(f.art.character ?? 'wizard') === k) {
        const old = f.model;
        const m = buildModel(key, f.art);
        if (!m.glb) continue;
        notePose(m);
        m.root.rotation.copy(old.root.rotation);
        m.staff.group.visible = old.staff.group.visible;
        f.group.remove(old.root); disposeTree(old.root);
        f.group.add(m.root);
        castFrom(m.root);
        f.model = m; f.glb = true; f.frosted = false;
        f.group.visible = key !== 'self'; // (round 3: kept hidden while it was the stand-in)
        if (m.eyes && old.eyes) m.eyes.visible = old.eyes.visible;
      }
    }
  });
  void preloadModels();
  // 0.9.9.9.9.8 (round 11): the scanned rocks and logs (arenas/envshapes.ts) — an arena built before they came (a preview
  // opened at once) is built again with them; the ones kept for switching too. Not in a battle under way: no pop.
  void loadEnvShapes().then(() => {
    if (!envShapesReady()) return;
    for (const [k, e] of envCache) if (e !== env) { e.dispose(); envCache.delete(k); }
    if (envPlain && envArgs && (opts.preview || !active)) { const [id, time] = envArgs; if (env && opts.preview) { envCache.clear(); scene.remove(env.group); env.dispose(); env = null; } setEnv(id, time); }
  });
  /** 0.9.9.9.9.1: a fighter (and the staff in their hand) casts a shadow */
  function castFrom(o: THREE.Object3D) { o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.castShadow = true; }); }

  // ── you, in first person: your hand holding your staff (sleeve and skin after your character) ──
  const fp = new THREE.Group();
  camera.add(fp);
  // Deck Duel: smaller, in the free corner under the chat
  const FP_BATTLE = new THREE.Vector3(1.08, -0.52, -1.6), FP_DECK = new THREE.Vector3(1.14, -0.6, -1.6);
  fp.scale.setScalar(0.72);
  const TWO_UP = 0.2; // (round 12: how much higher the Channel pose holds the staff than standing)
  const fpBase = FP_BATTLE.clone();
  const staffGroup = new THREE.Group(); // pivots at the hand: the staff and the fingers around it
  const fpArm = new THREE.Group(), fpArmRest = new THREE.Quaternion();
  // 0.9.9.9.9.8 (round 2, the owner, a picture of the hand: "the 1st person hand is weirdly attached to arm, there is an
  // emptiness"): the hand turns with the staff (thrusts, the ∞, the Duelist's aim, a sword's cuts) and the forearm stayed
  // where it was, so the two came apart at the wrist. The wrist — the bottom of the palm, in the hand's space — and the
  // forearm starts there every frame.
  const armToWrist = () => { fpArm.position.copy(FP_WRIST).applyQuaternion(staffGroup.quaternion).add(staffGroup.position); };
  let fpStretch = 1; // (how much longer than usual the sleeve is, on a long reach)
  fp.add(staffGroup);
  let staff: Staff = buildStaff('verdant', sparkTex);
  let staffSkin = 'verdant';
  staffGroup.add(staff.group);
  // 0.9.9.9.9.8 (round 15, the owner: "the high graphics is still cooked, at least when you first start a battle"): the gem's
  // light is in the scene itself, put where the gem is for each frame (see the frame) — in your hand it went when the hand
  // was hidden (a cinematic, a KO, the opponent in focus): one light fewer, and every lit shader was built again for it
  let gemAt = GEM_Y;
  // 0.9.9.9.9.9 (round 13): a spell book has hands of its own - one under it, one held out at them
  const bookHands = createBookHands();
  fp.add(bookHands.group);
  let bookMe = false, handKind = 'wizard';
  const gemLight = new THREE.PointLight(staff.color, 0.6, 4, 2);
  scene.add(gemLight);
  function setStaffSkin(id: string) {
    if (id === staffSkin) return;
    staffSkin = id;
    if (!bookMe) staffGroup.remove(staff.group);
    staff.group.traverse((o) => { (o as THREE.Mesh).geometry?.dispose?.(); });
    staff = buildStaff(id, sparkTex);
    if (isSword(id)) staff.group.rotation.y = swordTurn(id); // (0.9.9.9.9.5: your blade shows you its flat, not its edge; round 6: per sword)
    bookMe = isBook(id);
    if (bookMe) bookHands.hold(staff, handKind); else { bookHands.hold(null, handKind); staffGroup.add(staff.group); }
    staffGroup.visible = fpArm.visible = !bookMe; bookHands.group.visible = bookMe;
    gemLight.color.copy(staff.color);
    gemAt = staff.gem.position.y; // (0.9.9.9.9.5: at a sword's tip)
  }
  // the forearm runs from the wrist down to the bottom-right corner (it doesn't turn with the staff — but it starts where
  // the wrist is now: see armToWrist)
  fpArm.position.copy(FP_WRIST).applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.2); fpArm.rotation.set(-0.55, 0, 0.62); fp.add(fpArm);
  fpArmRest.copy(fpArm.quaternion);
  // 0.9.9.7: your other hand — it comes up onto the staff in the two-handed combo poses (0.9.9.9.9.8 round 2: your hand,
  // mirrored)
  const fpLeft = new THREE.Group(), fpLeftM = new THREE.Group(), fpLeftFore = new THREE.Group();
  fpLeftM.scale.x = -1; fpLeft.add(fpLeftM);
  fpLeftFore.position.set(0.09, -0.08, 0.03); fpLeftFore.rotation.set(-0.5, 0, 0.75); fpLeftM.add(fpLeftFore);
  fpLeft.position.set(0, 0.26, 0);
  fpLeft.visible = false;
  staffGroup.add(fpLeft);
  // 0.9.9.9.9.8 (round 2, the owner: "make every character individual hands"): the hand, the sleeve and the cuff after
  // your character — a Wizard's thin pale hand in a robe, a Witch's nails, a Goblin's veins, a Knight's gauntlet
  // (hand3d.ts); built when you change character, not each battle
  let hands: { kind: string; right: FpHand; left: FpHand } | null = null;
  function setHand(kind: string) {
    if (hands?.kind === kind) return;
    handKind = kind; if (bookMe) bookHands.hold(staff, kind);
    if (hands) {
      staffGroup.remove(hands.right.hand); fpLeftM.remove(hands.left.hand);
      hands.right.dispose(); hands.left.dispose();
    }
    const right = buildFpHand(kind), left = buildFpHand(kind);
    staffGroup.add(right.hand); fpLeftM.add(left.hand);
    left.aim(new THREE.Vector3(0, -1, 0).applyQuaternion(fpLeftFore.quaternion));
    hands = { kind, right, left }; aimArm();
  }
  /** (round 14) the right forearm the way fpArm stands, whatever way the staff turns the hand: the wrist bends between them */
  const armDir = new THREE.Vector3(), armQ = new THREE.Quaternion();
  function aimArm() { hands?.right.aim(armDir.set(0, -1, 0).applyQuaternion(fpArm.quaternion).applyQuaternion(armQ.copy(staffGroup.quaternion).invert()), fpStretch); }
  setHand('wizard');
  const handLight = new THREE.PointLight(0xffffff, 1.4, 3, 2); handLight.position.set(0.3, 0.3, -0.5); camera.add(handLight);
  // the gem: launched with each spell, then gone until you start writing / typing again, when it builds up
  let thrustAt = -1e9;
  // 0.9.9.9.9.5: a sword's three slashes — from / to: [x, y, roll, pitch(, yaw)] offsets of your hand and blade
  // 0.9.9.9.9.5: a FULL swing — the whole arm, not the wrist: the hand lifts the sword up and back over the shoulder
  // (wind-up), sweeps across most of the screen as the arm rolls through (the cut), holds, and comes back to the guard.
  // Each pose: [hand x, hand y (offsets in the hand's space, ~1.6 to the screen's edge), arm roll, blade pitch];
  // `tilt`: the angle of the cut — the wave it sends flies at that angle
  const SWING_MS = 900;
  const SWINGS = [
    // (round two, from the owner's reference video of first-person sword attacks: the cut there is ~0.1 s and huge — the
    // hand goes up off the top right, then the whole arm crosses the screen and leaves it at the bottom, the wrist leading
    // with the blade still up and then whipping down past it; the arm stays out of view a moment, then rises back to the
    // guard. Mine was a slow 0.2 s sweep inside the screen with a fixed wrist: "it just moves the arm, I don't feel it".)
    // `wp`/`wr`: the wrist's pitch and roll [cocked on the wind-up, whipped at the end of the cut]; `lean`: the view's lean
    { from: [0.25, 1.15, 0.2, 0.25], to: [-1.3, -1.95, -0.25, -0.7], tilt: -1.25, wp: [0.35, -1.6], wr: [0.15, -0.2], lean: 0.6 },   // an overhead chop, top right to bottom middle
    // 0.9.9.9.9.7 (round 6, the owner: "the vertical swing is really good, but horizontals are mid"; the reference again,
    // frame by frame): in a side cut the blade turns in ONE plane — flat for the sweep, at 45° for the diagonal — while
    // the arm carries it across: it points off to the right on the wind-up, at the foe mid-cut and off to the left at
    // the end. Mine fanned in the screen's plane and rolled the wrist ~3 rad, so the blade flipped over mid-cut, then
    // dragged back across the screen. `plane`: that plane's roll (the blade's twist is kept to it whatever the arm
    // does); the 4th number turns the blade in it (−π/2: at the foe); `drop`: the arm leaves the view downwards before
    // it comes back to the guard
    // (round 8, the owner: "the hard left swing shows the very long hand, and is aiming to the top … the 45 degree swing
    // goes to the right corner and the swing is not visible. Make the swings cross the center"): the hand travels a short
    // way low on the right, its forearm rising from the corner (not laid across the screen), and the BLADE does the
    // crossing — its length sweeps through the middle of the view
    // (0.9.9.9.9.9 round 14, the owner: "here in this screenshot the hand is super long … there is no need for the hand to be that
    // long": the hand still went to the middle of the screen, over a metre from its shoulder, and the sleeve stretched 2.6 times to
    // follow. It stays on your right, within an arm's reach, and the blade alone crosses the middle)
    { from: [0.38, 1.3, 0.6, -2.2], to: [-0.5, -0.12, 0.9, -0.1], tilt: -0.62, wp: [0.1, -0.1], wr: [0, 0], lean: 1, plane: 2.36, drop: true },   // a diagonal cut, top right to bottom left
    { from: [0.5, 0.62, 0.95, -2.3], to: [-0.48, 0.32, 1.25, -0.1], tilt: 0, wp: [0.1, -0.1], wr: [0, 0], lean: 1, plane: 1.571, drop: true },  // a flat sweep, right to left, through the middle
  ] as const;
  // the swing's beats (fractions of SWING_MS): wind-up ends, the cut starts, the cut ends (the hand off the screen), it
  // starts coming back
  const SW_UP = 0.2, SW_CUT = 0.27, SW_END = 0.4, SW_BACK = 0.6;
  const smoothstep = (e0: number, e1: number, x: number) => { const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };
  // the light the blade leaves through the air on a cut: a ribbon between its base and tip over the last frames
  const TRAIL_N = 14;
  const trailPos = new Float32Array(TRAIL_N * 2 * 3), trailCol = new Float32Array(TRAIL_N * 2 * 4);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 4));
  trailGeo.setIndex(Array.from({ length: TRAIL_N - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2]).flat());
  const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  trail.frustumCulled = false; trail.renderOrder = 6; trail.visible = false;
  scene.add(trail);
  const trailPts: Array<[THREE.Vector3, THREE.Vector3]> = [];
  let swingNo = 0, swingW = 0; // (how far your arm is into a swing: the forearm reaches back to the shoulder)
  let gemState: 'ready' | 'gone' | 'growing' = 'ready';
  let growAt = 0;
  const GROW_MS = 900;
  const wantGem = () => { if (gemState === 'gone') { gemState = 'growing'; growAt = performance.now(); } };
  // the figure-eight (∞) the staff traces while you cast
  let eightAmp = 0, eightPhase = 0;
  let myFlame: THREE.Color | null = null;
  let myPose: PoseId = 'none', myPoseK = 0; // 0.9.9.7: your combo pose, in first person
  let myPoseNext: PoseId | null = null; // (round 14: as a fighter's poseNext)
  let inset = false;
  let meDown = false;

  // ── your flames (5× combo / Omnipotence): mana fire flowing along the bottom of the screen ──
  const fireU = {
    uTime: { value: 0 }, uAmount: { value: 0 },
    uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() },
  };
  const fireBand = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: fireU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime, uAmount; uniform vec3 uC0, uC1, uC2, uC3; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main() {
        vec2 uv = vUv;
        // tongues of fire licking upwards, and a current of mana running sideways along the bottom
        float tongues = fbm(vec2(uv.x * 9.0, uv.y * 1.6 - uTime * 2.3));
        float flow = fbm(vec2(uv.x * 4.0 - uTime * 1.2, uv.y * 2.2 - uTime * 0.9));
        float wisps = fbm(vec2(uv.x * 16.0 + uTime * 0.5, uv.y * 4.0 - uTime * 3.0));
        float f = (1.0 - uv.y) * 1.6 + (tongues - 0.5) * 1.6 + (flow - 0.5) * 0.9 + (wisps - 0.5) * 0.5 - 0.38;
        f = smoothstep(0.0, 0.85, f);
        float heat = f * (0.6 + 0.4 * tongues); // brighter in the tongues, not a flat band
        vec3 col = mix(uC3, uC2, smoothstep(0.0, 0.35, heat));
        col = mix(col, uC1, smoothstep(0.3, 0.6, heat));
        col = mix(col, uC0, smoothstep(0.7, 0.95, heat));
        gl_FragColor = vec4(col * min(f, 0.75) * uAmount * 0.55, 1.0); // added on top of the scene: glows, never hides it
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  fireBand.renderOrder = 30;
  fireBand.frustumCulled = false;
  camera.add(fireBand);
  function placeFireBand() {
    const d = 1.2, halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    const h = halfH * 0.55; // the lower ~quarter of the screen
    fireBand.scale.set(halfH * camera.aspect * 2.05, h, 1);
    fireBand.position.set(0, -halfH + h / 2, -d);
  }
  function setFireColor(c: THREE.Color) {
    const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
    fireU.uC0.value.setHSL(hsl.h, 1, 0.82); // bright tips
    fireU.uC1.value.setHSL(hsl.h, 1, 0.6);
    fireU.uC2.value.setHSL(hsl.h, 0.95, 0.45);
    fireU.uC3.value.setHSL((hsl.h + 0.03) % 1, 0.9, 0.22); // deep base
  }

  const tmp = new THREE.Vector3();
  function pointOf(who: Who, part: 'chest' | 'head' | 'staff' | 'mouth' = 'chest'): THREE.Vector3 {
    if (who === 'me') {
      // (0.9.9.9.9.5: during a cinematic the camera — and your hand on it — is elsewhere: a spell of yours still leaves
      // from where you stand, bottom-right of your own view; it flew in from the cinematic's side)
      if ((part === 'staff' || part === 'head') && cine && cineW > 0.05) return new THREE.Vector3(CAM.x + 0.55, CAM.y - 0.45, CAM.z - 1.2);
      if (part === 'staff' || part === 'head') { staff.gem.getWorldPosition(tmp); return tmp.clone(); }
      return camera.localToWorld(new THREE.Vector3(rnd(-0.15, 0.15), -0.1, -1.4)); // spells at you fly at the camera
    }
    const f = fighters.get(who);
    if (!f) return new THREE.Vector3(0, 1.4, -3);
    if (f.model && part === 'staff') { f.model.crystal.getWorldPosition(tmp); return tmp.clone(); }
    const p = f.group.position.clone();
    const h = f.height * f.group.scale.y;
    if (f.dragon) { f.group.updateMatrixWorld(true); return part === 'mouth' ? f.dragon.mouth(new THREE.Vector3()) : part === 'head' ? f.dragon.head(new THREE.Vector3()) : p.add(new THREE.Vector3(0, h * 0.45, 0)); }
    if (who === 'boss' && part === 'mouth') return p.add(new THREE.Vector3(-f.height * 0.55, f.height * 0.62, 0.3));
    return p.add(new THREE.Vector3(0, h * (part === 'head' ? 0.85 : 0.6), 0));
  }

  // ── short-lived effects ─────────────────────────────────────────────────────
  const particles: Particle[] = [];
  let sparkN = 0;
  /**
   * 0.9.9.9.9.9 (round 5, the owner: "on high graphics, on mobile it freezes, and when someone reaches combo, it becomes 1 fps"):
   * a spark's sprite, kept for the next one when it fades. Every spark was a new material, and each new material was
   * compiled on its own (a walk of the whole arena for its lights) with the frame held for it - on a phone without parallel
   * compiling, held every time: combo flames make dozens a second, and the battle stood still while the page ran on. The
   * kept ones are the same materials, compiled once.
   */
  const sparkPool = { glow: [] as THREE.Sprite[], solid: [] as THREE.Sprite[] };
  const SPARK_POOL = 600;
  function sparkSprite(solid: boolean): THREE.Sprite {
    const kept = (solid ? sparkPool.solid : sparkPool.glow).pop();
    if (kept) return kept;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.userData.sparkSolid = solid;
    return s;
  }
  /** a spark gone: its sprite kept for the next (a few hundred at most), the rest let go as before */
  function sparkGone(s: THREE.Sprite) {
    scene.remove(s);
    const pool = s.userData.sparkSolid === true ? sparkPool.solid : s.userData.sparkSolid === false ? sparkPool.glow : null;
    if (pool && pool.length < SPARK_POOL) pool.push(s); else drop(s.material as THREE.Material);
  }
  function spark(at: THREE.Vector3, color: THREE.ColorRepresentation, o: { size?: number; vel?: THREE.Vector3; life?: number; grow?: number; gravity?: number; opacity?: number; solid?: boolean } = {}) {
    if (lite && (sparkN++ & 1)) return; // Lite: half the particles
    // solid: normal blending (shows on bright daylight scenes); otherwise an additive glow
    const s = sparkSprite(!!o.solid), sm = s.material as THREE.SpriteMaterial;
    sm.color.set(color); sm.opacity = o.opacity ?? 1;
    s.position.copy(at); s.scale.setScalar(o.size ?? 0.25);
    scene.add(s);
    particles.push({ sprite: s, vel: o.vel ?? new THREE.Vector3(), life: 0, max: o.life ?? 0.6, grow: o.grow ?? 0, gravity: o.gravity ?? 0 });
  }
  function burst(at: THREE.Vector3, color: THREE.ColorRepresentation, n = 26, speed = 3.2, size = 0.22) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(speed * 0.4, speed));
      spark(at, color, { vel: v, size: rnd(size * 0.6, size * 1.4), life: rnd(0.4, 0.9), gravity: -3 });
    }
    spark(at, color, { size: 0.6, grow: 6, life: 0.35, opacity: 0.9 });
  }
  /** flames rising around a fighter (combo / power / Inferno) */
  function flames(f: Fighter, color: THREE.ColorRepresentation, amount = 1) {
    const base = f.group.position;
    const w = f.model ? 0.45 : f.height * 0.35;
    for (let i = 0; i < amount; i++) {
      const k = f.group.scale.y;
      // tongues of flame: big soft blobs that rise, shrink and fade, with bright sparks in between
      spark(new THREE.Vector3(base.x + rnd(-w, w) * k, base.y + rnd(0.05, f.height * 0.45) * k, base.z + rnd(-w, w) * 0.5 * k), color,
        { size: rnd(0.35, 0.7) * k, vel: new THREE.Vector3(rnd(-0.1, 0.1), rnd(1.4, 2.6), 0), life: rnd(0.35, 0.65), grow: -0.9, opacity: 0.75, solid: true });
      spark(new THREE.Vector3(base.x + rnd(-w, w) * 0.6 * k, base.y + rnd(0.05, f.height * 0.35) * k, base.z), color, { size: rnd(0.3, 0.5) * k, vel: new THREE.Vector3(0, rnd(1.2, 2), 0), life: 0.4, grow: -1 });
      if (Math.random() < 0.5) spark(new THREE.Vector3(base.x + rnd(-w, w) * k, base.y + rnd(0.2, f.height * 0.9) * k, base.z), 0xffffff, { size: rnd(0.05, 0.1) * k, vel: new THREE.Vector3(0, rnd(1.5, 3), 0), life: 0.5 });
    }
  }
  // lightning bolts (Bolt card)
  const bolts: Array<{ line: THREE.Line; life: number }> = [];
  function lightning(to: THREE.Vector3, color: THREE.ColorRepresentation = 0xbfe6ff, core: THREE.ColorRepresentation = 0x9fd8ff) {
    for (let k = 0; k < 2; k++) {
      const pts: THREE.Vector3[] = [];
      const top = to.clone().add(new THREE.Vector3(rnd(-1.5, 1.5), 9, rnd(-1, 1)));
      for (let i = 0; i <= 12; i++) {
        const p = top.clone().lerp(to, i / 12);
        if (i > 0 && i < 12) p.add(new THREE.Vector3(rnd(-0.45, 0.45), rnd(-0.2, 0.2), rnd(-0.3, 0.3)));
        pts.push(p);
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: k ? 0xffffff : core, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(line);
      bolts.push({ line, life: 0 });
      // 0.9.9.9.9.1: forks branching off the main bolt, thinner, dying out in the air
      if (k === 0) for (let f = 0; f < (lite ? 1 : 3); f++) {
        const from = pts[2 + Math.floor(Math.random() * 7)], fork = [from.clone()];
        const dir = new THREE.Vector3(rnd(-1, 1), -rnd(0.6, 1.2), rnd(-0.5, 0.5)).normalize();
        for (let i = 0; i < 4; i++) fork.push(fork[i].clone().addScaledVector(dir, rnd(0.35, 0.6)).add(new THREE.Vector3(rnd(-0.18, 0.18), rnd(-0.1, 0.1), rnd(-0.12, 0.12))));
        const fl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(fork), new THREE.LineBasicMaterial({ color: core, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        scene.add(fl);
        bolts.push({ line: fl, life: 0.04 });
        for (let i = 0; i < fork.length - 1; i++) for (let dd = 0; dd < 1; dd += 0.25) spark(fork[i].clone().lerp(fork[i + 1], dd), core, { size: 0.16 * (1 - i / fork.length), life: 0.22, opacity: 0.6 });
      }
      // lines are 1 px in WebGL: glowing beads along the bolt give it body
      for (let i = 0; i < pts.length - 1; i++) {
        const seg = pts[i].distanceTo(pts[i + 1]);
        for (let d = 0; d < seg; d += 0.09) {
          spark(pts[i].clone().lerp(pts[i + 1], d / seg), k ? 0xffffff : core, { size: k ? 0.12 : 0.3, life: 0.28, opacity: k ? 1 : 0.7 });
        }
      }
    }
    // 0.9.9.8.2: one flash light that is always in the scene (adding a light makes three.js recompile every material —
    // the first Bolt of a Deck Duel froze the game for a moment before the lightning showed)
    flashAt(color, to.clone().add(new THREE.Vector3(0, 2, 1)), 60, 160);
    burst(to, color, 30, 4, 0.18);
  }
  const flashLight = new THREE.PointLight(0xbfe6ff, 0, 16, 2);
  scene.add(flashLight);
  let flashUntil = 0;
  /**
   * 0.9.9.9.9.8 (round 17, the owner: "yes you can try the lights, but dont make the arena too dark"): every light is in every
   * lit shader, for each of its pixels, even one that is dark — and the flash light was dark but for a fifth of a second
   * a hit. In a 3D arena the flash borrows the arena's steady light over the ring (its glow is lost under the flash's
   * anyway), put back after it; only the classic arena keeps a light of its own for it (flashLight, shown with it).
   */
  let flashing: THREE.PointLight | null = null;
  const flashHome = { color: new THREE.Color(), pos: new THREE.Vector3(), intensity: 0, distance: 0 };
  function flashAt(color: THREE.ColorRepresentation, at: THREE.Vector3, power: number, ms: number) {
    const l = envLights.find((x) => !x.userData.flicker) ?? flashLight;
    if (flashing !== l) {
      flashEnd();
      if (l !== flashLight) { flashHome.color.copy(l.color); flashHome.pos.copy(l.position); flashHome.intensity = l.intensity; flashHome.distance = l.distance; }
      flashing = l;
    }
    l.color.set(color); l.position.copy(at); l.intensity = power; l.distance = 16;
    flashUntil = performance.now() + ms;
  }
  /** the flash over: the borrowed light back as it was */
  function flashEnd() {
    const l = flashing;
    flashing = null;
    if (!l) return;
    if (l === flashLight) { l.intensity = 0; return; }
    l.color.copy(flashHome.color); l.position.copy(flashHome.pos); l.intensity = flashHome.intensity; l.distance = flashHome.distance;
  }
  // (and a line that is always there, invisible, so the lightning's line shader is ready before the first bolt)
  {
    const warm = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -50, 0), new THREE.Vector3(0, -50.01, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    warm.frustumCulled = false;
    scene.add(warm);
  }
  const floats: Array<{ sprite: THREE.Sprite; life: number }> = [];
  function float(who: Who, text: string, color = '#ffd479') {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: numberTexture(text, color), transparent: true, depthWrite: false, depthTest: false }));
    s.position.copy(pointOf(who, 'head')).add(new THREE.Vector3(rnd(-0.3, 0.3), 0.4, 0.3));
    const sc = who === 'me' ? 0.9 : 1.3;
    s.scale.set(sc, sc / 2, 1);
    s.renderOrder = 10;
    scene.add(s);
    floats.push({ sprite: s, life: 0 });
  }

  // screen overlays for hits on you
  const overlay = document.createElement('div');
  overlay.className = 'arena3d-hit';
  document.body.append(overlay);
  function screenHit(color = '255,40,60', cls = '') {
    // 0.9.9.9.9.9 (round 6): not for the unseen warm-up while you study (prime() casts a spell of each kind at you, and
    // the bolt's flash showed on the screen's edge in the preparation)
    if (!active || warmingUp) return;
    overlay.style.setProperty('--hit', color);
    overlay.className = 'arena3d-hit';
    void overlay.offsetWidth;
    overlay.className = `arena3d-hit on ${cls}`;
  }
  let shake = 0;
  let spinning = false; // (Customize: you turn round on the pedestal)
  let orbiting = false, orbitT = 0, orbitK = 0;
  let trembleUntil = 0, trembleFor = 1; // (0.9.9.9.5.3: a long rumble, on top of the short kicks)
  const kick = (amount: number) => { if (!filming) shake = Math.max(shake, amount); };

  // spells in flight
  interface Flight { sprite: THREE.Sprite; from: THREE.Vector3; to: THREE.Vector3; mid: THREE.Vector3; t: number; dur: number; color: THREE.Color; size: number; done: () => void; trailAt: number; gem?: THREE.Mesh; incoming?: boolean; target?: Who; wave?: THREE.Mesh; tilt?: number; launch?: () => THREE.Vector3; /** (round 13) only the wait for a book's spell to land: nothing of it is seen */ unseen?: boolean }
  const flights: Flight[] = [];
  const koWait = new Set<Who>(); // knocked out, waiting for the spell that did it to land
  let koGen = 0; // (0.9.9.9.9.2: a new setup — a replay jumping back — drops the knock-outs still waiting)
  /** a soft glowing ball in a colour (shared per colour) */
  const orbs = new Map<string, THREE.Texture>();
  function orbTexture(color: string): THREE.Texture {
    const hit = orbs.get(color);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.22, color); grad.addColorStop(0.5, `${color}88`); grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    orbs.set(color, tex);
    return tex;
  }
  /** 0.9.9.9.9.5: a sword's slash wave — a glowing crescent (white at the edge, the blade's colour behind), one per colour */
  const crescents = new Map<string, THREE.Texture>();
  function crescentTexture(color: string): THREE.Texture {
    const hit = crescents.get(color);
    if (hit) return hit;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d')!;
    g.shadowColor = color; g.shadowBlur = 18;
    g.beginPath(); g.arc(128, 150, 116, Math.PI * 1.08, Math.PI * 1.92); g.arc(128, 176, 112, Math.PI * 1.86, Math.PI * 1.14, true); g.closePath();
    const grad = g.createLinearGradient(0, 30, 0, 80); grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, color); grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad; g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    crescents.set(color, tex);
    return tex;
  }
  function fly(from: THREE.Vector3, to: THREE.Vector3, kanji: string, color: string, size: number, dur: number, incoming = false, slash = false, tilt?: number, launch?: () => THREE.Vector3, wait = 0): Promise<void> {
    // 0.9.9.6: a glowing orb flies, not the kanji (the word is on screen already; the orb is the spell)
    void kanji;
    const tex = orbTexture(color);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size * 0.42, size * 0.42, 1);
    s.position.copy(from);
    s.renderOrder = 5;
    scene.add(s);
    // 0.9.9.5: a spell coming at you (first person) flies in low and off to the side, under the question — not
    // over the middle of the screen where the word you're answering is
    const mid = incoming
      ? from.clone().lerp(to, 0.5).add(new THREE.Vector3(screenSpot(0.28, from.clone().lerp(to, 0.5).z) - from.clone().lerp(to, 0.5).x, -0.15, 0))
      : from.clone().lerp(to, 0.5).add(new THREE.Vector3(rnd(-0.6, 0.6), 1.2 + from.distanceTo(to) * 0.08, 0));
    if (slash) {
      // a sword: the wave flies almost straight, low, as wide as a person, its arc facing the way it goes
      s.visible = false;
      mid.copy(from).lerp(to, 0.5).add(new THREE.Vector3(0, 0.12, 0));
      const wave = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: crescentTexture(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      wave.renderOrder = 5; wave.position.copy(from);
      scene.add(wave);
      wave.visible = wait <= 0;
      // (0.9.9.9.9.5: at the angle of the cut, and — your own — leaving the blade at the moment of the cut, from where it is then)
      return new Promise((done) => flights.push({ sprite: s, from, to, mid, t: -wait / (dur * 0.8), dur: dur * 0.8, color: new THREE.Color(color), size, done, trailAt: 0, incoming, wave, tilt: tilt ?? [-0.62, 0, 0.62][Math.floor(Math.random() * 3)], launch }));
    }
    return new Promise((done) => flights.push({ sprite: s, from, to, mid, t: 0, dur, color: new THREE.Color(color), size, done, trailAt: 0, incoming }));
  }

  // ── state set by the game ───────────────────────────────────────────────────
  let layout: ArenaSetup['layout'] = 'battle';
  let bgKey = '', bgKeyClassic = '';
  // ── the 3D arena of the chosen background (Forest, Swamp, Plains, Castle, World tree) ──
  let env: Env | null = null;
  const envCache = new Map<string, Env>();
  const envLights: THREE.PointLight[] = [];
  const envKey = new THREE.DirectionalLight(0xffffff, 1);
  envKey.visible = false;
  scene.add(envKey, envKey.target);
  applyLook(); // (0.9.9.9.9.1)
  const fromBlender = (p: readonly number[], floor: number) => new THREE.Vector3(p[0], p[2] - floor, -p[1]);
  /** (round 17) a lantern this far towards the camera (it stands at z 7.2) is behind or beside it */
  const NEAR_LANTERN_Z = 2;
  /** (round 11) the arena on show, and whether it was built before the scanned rocks had come */
  let envArgs: [string, TimeOfDay] | null = null, envPlain = false;
  function setEnv(id: string, time: TimeOfDay) {
    envArgs = [id, time]; envPlain = !envShapesReady();
    if (env) { scene.remove(env.group); if (!opts.preview) env.dispose(); env = null; }
    flashEnd(); // (round 17: a borrowed light goes with its arena)
    for (const l of envLights) scene.remove(l);
    envLights.length = 0;
    // a Customize preview keeps the arenas it has built: switching back and forth is instant (0.9.9.3.3)
    const ck = `${id}-${time}-${lite}`;
    try { env = (opts.preview && envCache.get(ck)) || buildEnv(id, time, lite); } catch (e) { console.warn('3D arena failed, using the classic one', e); env = null; }
    if (env && opts.preview) envCache.set(ck, env);
    classic.visible = !env;
    flashLight.visible = !env; // (round 17: a 3D arena's flash borrows its light — see flashAt)
    rune.position.y = env ? 0.1 : 0.03;
    wear.position.y = env ? 0.06 : 0.012;
    envKey.visible = !!env;
    if (!env) { bgKeyClassic = ''; return; }
    env.group.rotation.x = -Math.PI / 2; env.group.position.y = -env.floor;
    scene.add(env.group);
    // 0.9.9.9.9.9 (round 3, the owner: "for a split second i can see the old models"): an arena built before the scanned rocks
    // and logs have come is built again when they do (the old twenty-sided rocks showed for a moment) — not shown till then;
    // as it is if they can't come or take over 5 s (or a battle has started meanwhile, which isn't rebuilt)
    if (envPlain && (opts.preview || !active)) {
      const shown = env;
      shown.group.visible = false;
      void Promise.race([loadEnvShapes(), new Promise((r) => setTimeout(r, 5000))]).then(() => { if (env === shown) shown.group.visible = true; });
    }
    shadowsFor(env.group); // (0.9.9.9.9.1)
    env.group.traverse((o) => { if (o.name === 'centre-pattern') o.visible = false; });
    // 0.9.9.9.9.5: the kanji circle in the arena's colour; on High the floor is wet stone mirroring the sky
    (rune.material as THREE.MeshBasicMaterial).color.copy(env.accent ? new THREE.Color(...env.accent) : RUNE_PURPLE);
    (rune.material as THREE.MeshBasicMaterial).opacity = env.accent ? 0.5 : 0.38;
    const sky = !lite && env.sky ? env.sky() : null;
    if (sky) env.group.traverse((o) => {
      if (o.name !== 'arena-floor') return;
      const m = o as THREE.Mesh;
      (m.material as THREE.Material).dispose();
      m.material = wetStone(sky, !m.userData.smooth, time === 'day' ? 0.3 : time === 'sunset' ? 0.5 : 0.9, time === 'sunset' ? 0.72 : 0.42); // (a bright day sky, or a low sun, glared off it — at sunset a rougher floor spreads the sun's glint)
    });
    // (0.9.9.9.9.8 round 17, the owner: "yes you can try the lights, but dont make the arena too dark": on High the lanterns on
    // the camera's side are left out — beside and behind you, never in sight in a battle, their light only reached the near
    // floor; the ones across the ring, whose pools you see, stay)
    const far = (l: Env['lights'][number]) => !l.flicker || fromBlender(l.pos, env!.floor).z < NEAR_LANTERN_Z;
    for (const l of lite ? env.lights.slice(0, 2) : env.lights.filter(far)) { // Lite: only the main glow lights
      const p = new THREE.PointLight(new THREE.Color(...l.color), l.intensity * 8, l.dist, 2);
      p.position.copy(fromBlender(l.pos, env.floor));
      p.userData.base = p.intensity; p.userData.flicker = l.flicker ?? 0;
      scene.add(p); envLights.push(p);
    }
  }
  function applyEnvLight(e: Env) {
    const d = e.key.dir;
    envKey.color.setRGB(...e.key.color); envKey.intensity = e.key.intensity * 0.35;
    envKey.position.set(d[0] * 50, d[2] * 50, -d[1] * 50); envKey.target.position.set(0, 0, 0);
    hemi.color.setRGB(...e.ambient.sky); hemi.groundColor.setRGB(...e.ambient.ground); hemi.intensity = e.ambient.intensity;
    sun.intensity = 0; // the env's own key light replaces the generic sun
    stage.intensity *= 0.45; fill.intensity *= 0.5; // still lights the fighters, without flooding the stone
    const fog = scene.fog as THREE.Fog;
    fog.color.setRGB(...e.fog.color); fog.near = e.fog.near; fog.far = e.fog.far;
    if (current?.time === 'day') { fog.near *= 1.4; fog.far *= 1.7; } // (0.9.9.9.9.5: a clear day — the far hills keep their colour)
    // (0.9.9.9.9.1: the light from all round, softer at night; the key light a little stronger on High, now that it casts shadows)
    scene.environmentIntensity = current?.time === 'night' ? 0.12 : current?.time === 'sunset' ? 0.18 : 0.22;
    if (post) envKey.intensity *= 1.35;
    renderer.setClearColor(fog.color);
  }
  let channelLevel = 0, channelShown = 0;
  let twitchAmp = 0;
  const twitchRot = new THREE.Euler(), twitchTarget = new THREE.Euler();
  let oppChannelOn = false;
  let inhaling = false;
  let dragonInhale = 0, dragonBreathUntil = 0; // (the dragon model: rearing back, jaws wide on the fire)
  let spriteTint = new THREE.Color(0xffffff);
  let current: ArenaSetup | null = null;

  function screenSpot(fx: number, depthZ: number) {
    const dist = CAM.z - depthZ;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    return fx * halfH * camera.aspect;
  }
  /** Places everyone (and turns them to face their foe), whatever the window size. */
  function placeFighters() {
    if (!current) return;
    const s = current;
    const opp = fighters.get('opp');
    if (opp?.model) opp.group.scale.setScalar(1.3); // across the arena: a little larger than life, so you can see them
    // (0.9.9.9.6.9: in a duel they stand closer — they looked small and far away)
    const oz = s.layout === 'deck' ? -2.2 : -0.9;
    // 0.9.9.9.9.5: on a computer the kanji is at the bottom now — the opponent straight ahead, in the middle (it stood to
    // the right of a word in the middle of the screen); an upright phone: near the middle, clear of your hand
    const wide = camera.aspect >= 1 && s.layout !== 'deck';
    if (opp) opp.group.position.set(screenSpot(camera.aspect < 1 ? 0.08 : s.layout === 'deck' ? 0.36 : 0, wide ? -1.3 : oz), 0, wide ? -1.3 : oz);
    fighters.get('self')?.group.position.set(0, 0, s.boss ? -0.4 : SELF_Z); // (the dragon stands further off)
    const boss = fighters.get('boss');
    if (boss) boss.group.position.set(screenSpot(camera.aspect < 1 ? 0.15 : 0, -5.5), 0, -5.5);
    s.allies.forEach((a, i) => {
      const f = fighters.get(`ally:${a.id}`);
      // (0.9.9.9.9.5: on a computer your teammates stand beside you — left, right, then further left — a step ahead)
      // (0.9.9.9.9.5: fixed spots on the floor near you — left, right, further left — pulled in on a narrow screen so they
      // stay in view, and never past the arena's edge: placed by the screen's width they stood outside it on wide ones)
      let x: number, z: number;
      if (wide) { [x, z] = ([[-2.7, 1.6], [3.1, 1.0], [-4.0, 0.0]] as const)[i % 3]; const lim = Math.abs(screenSpot(0.82, z)); x = Math.max(-lim, Math.min(lim, x)); }
      else { z = -0.6 - i * 1.1; x = screenSpot(-0.36 + i * 0.13, z); }
      const rr = Math.hypot(x, z); if (rr > 8) { x *= 8 / rr; z *= 8 / rr; }
      if (f) f.group.position.set(x, 0, z);
    });
    // everyone faces their target: you face the opponent / dragon, the opponent faces you
    const foe = (boss ?? opp)?.group.position;
    for (const [key, f] of fighters) {
      if (f.dragon) { f.dragon.root.rotation.y = Math.atan2(CAM.x - f.group.position.x, CAM.z - f.group.position.z); continue; }
      if (!f.model) continue;
      const target = key === 'opp' ? CAM : foe ?? new THREE.Vector3(0, 0, -3);
      f.model.root.rotation.y = Math.atan2(target.x - f.group.position.x, target.z - f.group.position.z);
    }
  }

  /**
   * 0.9.9.9.9.8 (round 2, the owner: "sometimes when you quit and start a lot you can see the green default verdant hit
   * animation behind the enemy in intro cinematic"): what the last battle left in the air. Leaving a battle stops the
   * frame loop, so a spell still flying stayed where it was and flew on into the next battle's fly-in, where it landed
   * (its hit after a caster who wasn't there any more: the green Verdant one by default) with its damage number and the
   * screen's hit flash. All of it goes now, and a cast still waiting for its spell never goes on.
   */
  let fxGen = 0;
  function clearEffects() {
    fxGen++;
    for (const fl of flights.splice(0)) {
      scene.remove(fl.sprite); drop(fl.sprite.material as THREE.Material);
      if (fl.gem) scene.remove(fl.gem);
      if (fl.wave) { scene.remove(fl.wave); fl.wave.geometry.dispose(); drop(fl.wave.material as THREE.Material); }
      // (its done() is never called: the cast waiting on it was the old battle's)
    }
    for (const p of particles.splice(0)) sparkGone(p.sprite);
    for (const b of bolts.splice(0)) { scene.remove(b.line); b.line.geometry.dispose(); drop(b.line.material as THREE.Material); }
    for (const f of floats.splice(0)) { scene.remove(f.sprite); (f.sprite.material as THREE.SpriteMaterial).map?.dispose(); drop(f.sprite.material as THREE.Material); }
    hits.clear(); bookFx.clear();
    trailPts.length = 0; trail.visible = false;
    shake = 0; flashUntil = 0; dragonBreathUntil = 0; inhaling = false; thrustAt = -1e9;
  }
  function setup(s: ArenaSetup) {
    clearEffects();
    current = s;
    layout = s.layout;
    clearFighters();
    setHand(kindFor(s.me.character ?? 'wizard')); // (0.9.9.9.9.8 round 2: each character's own hand)
    placeHand();
    setStaffSkin(s.me.staff ?? 'verdant');
    meDown = false; fp.visible = true; gemState = 'ready';
    cine = null; cineW = 0; // (0.9.9.9.9.9 round 13: no fly-in any more - your eyes close in the study phase and open here, eyelids.ts)
    koGen++; koWait.clear(); endFinisher();
    myFlame = null; fireU.uAmount.value = 0; fireBand.visible = false; // a new game starts without last game's flames
    myPose = isPose(s.me.pose) ? s.me.pose : 'none'; myPoseK = 0; myPoseNext = null;
    if (s.opp) makeFighter('opp', s.opp);
    if (s.boss) makeFighter('boss', s.boss);
    for (const a of s.allies) makeFighter(`ally:${a.id}`, a);
    if (!opts.preview && cinemaOn && s.layout !== 'deck' && (s.opp || s.boss)) makeFighter('self', s.me); // (round 12: for the finisher)
    placeFighters();
    applyBackground(s);
  }
  /** the arena, its light and the time of day (also on its own: Customize switching arenas, 0.9.9.3.3) */
  function applyBackground(s: ArenaSetup) {
    setWeather(s.weather);
    const L = LIGHT[s.time];
    hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi * 1.25;
    stage.intensity = s.time === 'night' ? 1.3 : s.time === 'sunset' ? 1 : 0.7;
    sun.color.set(L.sun); sun.intensity = L.sunInt; sun.position.set(...L.sunPos);
    fill.intensity = s.time === 'night' ? 9 : 5;
    for (const t of torches) t.base = L.torch;
    moteMat.color.set(L.motes);
    spriteTint = new THREE.Color(L.spriteTint);
    if (bgKey !== s.bgKey) {
      bgKey = s.bgKey;
      setEnv(s.bgKey.split('-')[0], s.time);
    }
    if (env) applyEnvLight(env);
    else if (bgKeyClassic !== s.bgKey) {
      bgKeyClassic = s.bgKey;
      (scene.fog as THREE.Fog).near = 20; (scene.fog as THREE.Fog).far = 58;
      buildProps(s.bgKey.split('-')[0]);
      backgroundTexture(s.bgSvg, (tex, groundCol, skyCol) => {
        bgMat.map?.dispose(); bgMat.map = tex; bgMat.needsUpdate = true;
        (scene.fog as THREE.Fog).color.copy(groundCol).lerp(skyCol, 0.35);
        groundMat.color.copy(groundCol).multiplyScalar(0.9);
        grassMat.color.copy(groundCol).lerp(new THREE.Color(0x4f8a3a), 0.45).multiplyScalar(1.15);
        treeMat.color.copy(groundCol).lerp(new THREE.Color(0x173a24), 0.5);
        renderer.setClearColor(skyCol);
      });
    }
  }

  // ── input: mouse look ───────────────────────────────────────────────────────
  // Full 3D: you turn your head where the mouse points (left → you look left), and the other players see your
  // model turn its head. Lite: the old, cheaper parallax (the camera slides a little). Moves made while drawing
  // a stroke, or over the writing pad, buttons and cards, are ignored — the view must not swing while you write.
  const mouse = new THREE.Vector2(), look = new THREE.Vector2();
  const LOOK_YAW = 0.32, LOOK_PITCH = 0.13; // how far you can look (radians)
  const myLook = { yaw: 0, pitch: 0, sentYaw: 0, sentPitch: 0, sentAt: 0 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons) return; // not while drawing (or on a phone)
    // 0.9.9.9.9.6: a replay (or a friend's game) is watched, not played — the view doesn't follow your mouse
    if (document.body.dataset.watch) { mouse.set(0, 0); return; }
    const t = e.target as Element | null;
    if (t?.closest?.('.pad, canvas:not(#arena3d):not(#arenaPreview), input, textarea, button, select, .dkc, .deck-hand, .challenge, dialog')) return; // (0.9.9.9.5.5: the Customize preview follows the mouse over it too)
    mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };
  addEventListener('pointermove', onMove, { passive: true });
  // ── phones: turn or tilt the phone to look around (0.9.9.3) — the same look as the mouse.
  // 0.9.9.8: from where the BACK of the phone points (its camera direction), worked out from the phone's orientation
  // as a whole — like aiming a camera: swing it right and you look right, tilt it up and you look up, however you
  // hold it (upright, sideways, tipped back). Before, the rotation-rate axes were mixed up on some phones (browsers
  // disagree which of alpha/beta/gamma is which axis), so a swing right went up and down. Where you point slowly
  // becomes "straight ahead" again, so it never drifts and any comfortable angle works.
  const turn = { yaw: 0, pitch: 0, refYaw: NaN, refPitch: 0, at: 0, live: 0 };
  const D2R = Math.PI / 180;
  const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
  const onOrient = (e: DeviceOrientationEvent) => {
    if (e.alpha === null || e.beta === null || e.gamma === null || !active) return;
    const now = performance.now();
    const dt = turn.at ? Math.min(0.1, (now - turn.at) / 1000) : 0;
    turn.at = now; turn.live = now;
    const a = e.alpha * D2R, b = e.beta * D2R, g = e.gamma * D2R;
    // the back of the phone (−z) in the earth's frame (x east, y north, z up): Rz(α)·Rx(β)·Ry(γ)·(0, 0, −1)
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
    const fx = -sg * ca - cg * sb * sa, fy = -sg * sa + cg * sb * ca, fz = -cg * cb;
    const elev = Math.asin(Math.max(-1, Math.min(1, fz))) / D2R; // + = pointing up
    const flat = Math.abs(fz) > 0.96; // lying flat: no meaningful left/right
    const heading = Math.atan2(fx, fy) / D2R; // + = turned right (clockwise from above)
    if (Number.isNaN(turn.refYaw) || !dt) { turn.refYaw = heading; turn.refPitch = elev; }
    const settle = 1 - Math.exp(-dt / 2.2); // "straight ahead" catches up in a couple of seconds
    if (flat) turn.refYaw = heading;
    const dy = wrap(heading - turn.refYaw), dp = elev - turn.refPitch;
    turn.refYaw = wrap(turn.refYaw + dy * settle);
    turn.refPitch += dp * settle;
    turn.yaw = flat ? turn.yaw * (1 - settle) : dy;
    turn.pitch = dp;
    mouse.set(Math.max(-1, Math.min(1, turn.yaw / 16)), Math.max(-1, Math.min(1, -turn.pitch / 14)));
  };
  const touchy = matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window;
  // iOS asks for permission, and only from a tap: ask at the first tap on the arena
  const askTilt = () => {
    removeEventListener('touchend', askTilt);
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (D.requestPermission) void D.requestPermission().then((res) => { if (res === 'granted') addEventListener('deviceorientation', onOrient); }).catch(() => { /* declined */ });
  };
  if (touchy) {
    if ((DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission) addEventListener('touchend', askTilt, { passive: true });
    else addEventListener('deviceorientation', onOrient);
  }
  /** Your hand and staff, bottom-right — moved in on a narrow (upright phone) screen so they stay in view. */
  function placeHand() {
    const base = layout === 'deck' ? FP_DECK : FP_BATTLE, size = layout === 'deck' ? 0.56 : 0.72;
    if (camera.aspect >= 1.2) { fpBase.copy(base); fp.scale.setScalar(size); return; }
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * -base.z, halfW = halfH * camera.aspect;
    fpBase.set(halfW * 0.78, -halfH * 0.62, base.z);
    fp.scale.setScalar(size * Math.max(0.5, Math.min(1, camera.aspect * 0.9)));
  }
  let lastW = 0, lastH = 0; // (the canvas size the picture was last made for)
  function resize() {
    // 0.9.9.9.5.4: a canvas not laid out yet (hidden, just shown) has no size: wait for the ResizeObserver. It used to
    // take the window's size then, and the observer, still remembering the last size, never put it right — coming
    // back to Customize, the preview came out stretched (very wide or very thin).
    lastW = canvas.clientWidth; lastH = canvas.clientHeight;
    if (opts.preview && (!lastW || !lastH)) return;
    const w = lastW || innerWidth, h = lastH || innerHeight;
    // (round 13: the zoom may have changed with the window) 0.9.9.9.9.8 (round 15, the owner: "the high graphics is still
    // cooked, at least when you first start a battle"): the size and the pixel ratio at once, and only when the canvas's pixels
    // change — the ratio set first made the canvas (and the glow's 13 buffers) again at a size in between, then again at the
    // very size they had: the battle's start set the page's zoom (0.6 × 2400 = 1 × 1440)
    const pr = pixelRatio(), had = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (Math.floor(w * pr) !== had.x || Math.floor(h * pr) !== had.y) renderer.setDrawingBufferSize(w, h, pr);
    const px = renderer.getDrawingBufferSize(new THREE.Vector2());
    post?.setSize(px.x, px.y);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 60 : camera.aspect < 1.3 ? 66 : 55; // upright phone: the sides are cropped, the arena a bit closer
    camera.updateProjectionMatrix();
    placeFighters();
    placeFireBand();
    placeHand();
  }
  addEventListener('resize', resize);
  // the canvas can also change size on its own (phone keyboard, browser bars)
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    if (!active || (canvas.clientWidth === lastW && canvas.clientHeight === lastH)) return;
    resize();
  }) : null;
  ro?.observe(canvas);

  // ── materials on a model: hurt flash, frost, burning ───────────────────────
  const KO_GREY = new THREE.Color(0x6a6a78), RED = new THREE.Color(0xff2a2a), ICE = new THREE.Color(0x8fdcff), ICE_GLOW = new THREE.Color(0x2a7cff), BURN = new THREE.Color(0xff6a1a);
  function tintModel(f: Fighter, now: number) {
    const hurt = now < f.hurtUntil, frost = now < f.frostUntil, burn = now < f.burnUntil;
    const mats = f.model?.materials ?? f.dragon?.materials;
    if (mats && f.ko) {
      for (const m of mats) { m.mat.color.copy(m.color).lerp(KO_GREY, 0.55); m.mat.emissive.setRGB(0, 0, 0); }
      return;
    }
    if (mats) {
      if (frost !== f.frosted) {
        f.frosted = frost;
        for (const m of mats) { m.mat.opacity = frost ? 0.5 : 1; m.mat.depthWrite = !frost; }
      }
      for (const m of mats) {
        m.mat.color.copy(m.color);
        if (frost) m.mat.color.lerp(f.frostTint ?? ICE, 0.75);
        if (hurt) { m.mat.emissive.copy(RED); m.mat.emissiveIntensity = 0.6; }
        else if (frost) { m.mat.emissive.copy(f.frostTint ?? ICE_GLOW); m.mat.emissiveIntensity = 0.45; }
        else if (burn) { const b = f.burnTint ?? BURN; m.mat.color.lerp(b, 0.35); m.mat.emissive.copy(b); m.mat.emissiveIntensity = 0.55 + 0.3 * Math.sin(now / 40); }
        else { m.mat.emissive.copy(m.emissive); m.mat.emissiveIntensity = 1; }
      }
    } else if (f.spriteMat) {
      f.spriteMat.color.copy(hurt ? new THREE.Color(1, 0.35, 0.35) : frost ? ICE : burn ? new THREE.Color(1, 0.7, 0.5) : spriteTint);
      f.spriteMat.opacity = frost ? 0.6 : f.ko ? f.spriteMat.opacity : 1;
    }
  }

  // ── the frame loop ─────────────────────────────────────────────────────────
  let active = false, raf = 0, last = performance.now(), time = 0;
  // ── 0.9.9.9.6.9: the cinematic camera — a short side shot when a big spell of yours
  // lands (a critical, or on fire), a slow orbit round the fallen foe when you win. Smooth eases only; then back in
  // your eyes. localStorage kb:cinema = off turns it off.
  // (0.9.9.9.7: a shot's time is counted in drawn frames, each at most 1/20 s — the first frames of a battle can take
  // a second each while the arena is built, and on the clock the fly-in was over before anything showed)
  // (0.9.9.9.9.9 round 14, the owner: "remove the mid battle cinematic where it flies close to an enemy, thats not needed": the side
  // shot of your big spells is gone - in a battle you see with your own eyes until its last hit)
  type Cine = { kind: 'victory' | 'finisher'; t: number; who?: Who; a0?: number };
  /** 0.9.9.9.7.3 (?debug3d only, for screenshots): a fighter held at this moment of a hit's reaction */
  let heldHit: { who: string; ms: number } | null = null;
  let cine: Cine | null = null, cineW = 0;
  const cinemaOn = (() => { try { return localStorage.getItem('kb:cinema') !== 'off'; } catch { return true; } })();
  const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  const cineTmp = new THREE.PerspectiveCamera(); // (a camera: lookAt points its -Z at the target, like the real one)
  /** where the camera wants to be for the current shot, and how much of it (0: your eyes … 1: all the shot) */
  function cinePose(): { pos: THREE.Vector3; look: THREE.Vector3; w: number } | null {
    if (!cine) return null;
    const t = cine.t;
    if (cine.kind === 'finisher') return finisherPose();
    const f = cine.who ? fighters.get(cine.who) : undefined;
    if (!f) { cine = null; return null; }
    const at = f.group.position, big = cine.who === 'boss';
    // victory: round the fallen foe, slowly, until the battle closes
    const w = smooth(t / 0.9);
    const a = (cine.a0 ?? 0) + t * 0.22, R = big ? 7.5 : 3.4;
    return { pos: at.clone().add(new THREE.Vector3(Math.sin(a) * R, big ? 3.2 : 1.55, Math.cos(a) * R)), look: at.clone().add(new THREE.Vector3(0, big ? 1.4 : 0.7, 0)), w };
  }
  /**
   * 0.9.9.9.9.9 (round 12, the owner: "we can add a finisher cutscene, when final hit is cast, the cutscene plays, for example it
   * shows the winners face close up then camera goes backwards fast, behind the enemy, but under a certain angle where the winner
   * is also visible and shows the hit being cast and enemy taking hit and kneeling"): the winner's face, the staff filling with
   * light beside it; the camera flies back past the enemy as the spell leaves; from behind the enemy, over their shoulder, the
   * spell lands and they go down on one knee. You are seen from outside in it (the 'self' fighter), whichever of the two you
   * are. Counted on the clock, not in frames: the results follow it.
   */
  const SELF_Z = 2.5; // where you stand in it: nearer than your own eyes are, so both are in one picture
  const FIN = { pull: 1.2, pullFor: 0.62, cast: 1.28, end: 4.7, bigEnd: 5.3 };
  let fin: { winner: string; victim: string; t0: number; landed: boolean; charge: number; big: boolean; castAt: number; /** the cast, until its moment comes */ go: (() => void) | null } | null = null;
  let finBars: HTMLDivElement | null = null;
  function endFinisher() {
    if (!fin) return;
    fin = null; cine = null; cineW = 0;
    const self = fighters.get('self'); if (self) self.group.visible = false;
    if (finBars) finBars.hidden = true;
    document.body.classList.remove('finisher');
    resize(); // (the lens as it was)
  }
  function finisherPose(): { pos: THREE.Vector3; look: THREE.Vector3; w: number } | null {
    const A = fin && fighters.get(fin.winner), B = fin && fighters.get(fin.victim);
    if (!fin || !A || !B) { cine = null; return null; }
    const t = (performance.now() - fin.t0) / 1000, up = camera.aspect < 1, big = fin.big;
    // (round 13: a book's circle grows as the camera flies back - the arm held out would be before the face)
    fin.charge = t >= fin.castAt ? 0 : fin.castAt > FIN.cast ? smooth((t - FIN.cast) / 0.45) : smooth(t / 0.9);
    const a = A.group.position, b = B.group.position, hA = A.height * A.group.scale.y, hB = B.height * B.group.scale.y;
    const axis = b.clone().sub(a).setY(0).normalize(), side = new THREE.Vector3(-axis.z, 0, axis.x);
    // the face, a little from the side and from below, coming slowly closer
    const face = a.clone().add(new THREE.Vector3(0, hA * 0.84, 0));
    const near = hA * (0.52 - 0.1 * smooth(t / FIN.pull));
    const c0 = face.clone().addScaledVector(axis, near).addScaledVector(side, near * 0.42); c0.y -= hA * 0.05;
    // behind the enemy, over the shoulder
    const past = Math.max(0, t - FIN.pull - FIN.pullFor);
    const th = (big ? 1.02 : up ? 0.36 : 0.56) + past * 0.05, D = hB * (big ? (up ? 1.55 : 1.22) : up ? 1.9 : 1.6) - past * 0.06;
    const c1 = b.clone().addScaledVector(axis, Math.cos(th) * D).addScaledVector(side, Math.sin(th) * D); c1.y = hB * (big ? 0.86 : 0.84);
    const sink = fin.landed ? smooth((past - 0.3) / 1.2) : 0; // (it follows them down)
    const l1 = b.clone().lerp(a, big ? 0.55 : 0.3); l1.y = hB * (big ? 0.5 - 0.1 * sink : 0.46 - 0.1 * sink);
    const x = Math.max(0, Math.min(1, (t - FIN.pull) / FIN.pullFor)), u = x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    const via = a.clone().lerp(b, 0.6).addScaledVector(side, big ? hB * 0.9 : 1.9); via.y = big ? hB * 0.6 : 1.8;
    const pos = c0.multiplyScalar((1 - u) * (1 - u)).addScaledVector(via, 2 * u * (1 - u)).addScaledVector(c1, u * u);
    // the lens: long for the face, wide in the rush back, then as in the battle
    const base = up ? 60 : camera.aspect < 1.3 ? 66 : 55, close = up ? 46 : 32;
    camera.fov = close + (base - close) * u + 16 * Math.sin(Math.PI * u);
    camera.updateProjectionMatrix();
    return { pos, look: face.lerp(l1, smooth(u)), w: 1 };
  }
  // ── 0.9.9.9.7: a hit lands — they feel it: a snap back at the waist and the head, a step away, then they settle
  function react(f: Fighter, from: THREE.Vector3 | null, pow: number) {
    f.hitAt = performance.now(); f.hitPow = pow;
    f.hitLeg = 1 - f.hitLeg; // (0.9.9.9.7.3: one leg steps back — the other one next time)
    const d = f.group.position.clone().sub(from ?? camera.position); d.y = 0;
    if (d.lengthSq() > 1e-6) f.hitDir.copy(d.normalize());
  }
  /** 0 → 1 → 0: up in `rise` ms, held to `hold`, back by `end` */
  const hitCurve = (ms: number, rise: number, hold: number, end: number) => (ms < 0 || ms > end ? 0 : ms < rise ? smooth(ms / rise) : ms < hold ? 1 : 1 - smooth((ms - hold) / (end - hold)));
  function startCine(c: Cine) { if (!opts.preview && cinemaOn) cine = c; }
  let focusOn = false, focus = 0;
  // adaptive quality: a slow machine drops to Lite (then lower resolution) by itself, instead of lagging
  // 0.9.9.9.9.9 (round 14, the owner: "whenever you start your first battle on 3d arena on high settings, it lags out hardly, then it says
  // the settings lowered, then it starts working fine"): an average over 2.5 s called a fast computer slow for one hitch of a second (a
  // battle's first seconds have a few), and going to Lite built every shader again on the spot - a 4 s freeze, the lag itself. Now the
  // battle's first seconds don't count, nor do a window's three longest frames; it takes two slow windows in a row; High first gives
  // up a quarter of its resolution (nothing to build again, nothing said), and Lite's shaders are built behind the painting (setLite).
  let perfTime = 0, perfWait = 0, perfHeld = 0, perfSlow = 0, perfMs: number[] = [];
  const perfReset = (wait: number) => { perfWait = wait; perfTime = 0; perfHeld = 0; perfMs = []; perfSlow = 0; };
  function watchPerf(ms: number) {
    if (lowRes || document.hidden || filming || warmingUp) { perfHeld = 0; return; } // (round 9: not the unseen warm-up's frames)
    if (perfWait > 0) { perfWait -= Math.min(ms, 250); perfHeld = 0; return; }
    perfMs.push(ms); perfTime += ms;
    if (perfTime < 2500) return;
    const perfFrames = perfMs.length, kept = perfMs.sort((a, b) => a - b).slice(0, Math.max(1, perfFrames - 3));
    const fps = (kept.length * 1000) / Math.max(1, kept.reduce((a, b) => a + b, 0));
    // (0.9.9.9.9.9 round 5: a held frame isn't drawn - the page ran at 60 while the battle showed one picture a second, and
    // it never went to Lite. Held for most of the time counts as slow; a model's one wait of up to 1.5 s doesn't)
    const held = perfHeld > perfFrames * 0.75;
    perfMs = []; perfTime = 0; perfHeld = 0;
    if (fps >= (lite ? 22 : 34) && !held) { perfSlow = 0; return; }
    if (++perfSlow < 2) return;
    perfReset(2500);
    if (!lite && !softRes) { softRes = true; perfSlow = 1; renderer.setPixelRatio(pixelRatio()); resize(); return; }
    if (!lite) api.setLite(true); else { lowRes = true; renderer.setPixelRatio(pixelRatio()); resize(); }
    dispatchEvent(new CustomEvent('kw:arena-lite', { detail: { fps: Math.round(fps), lowRes } }));
  }
  /**
   * 0.9.9.9.9.8 (round 9): the shaders, compiled before the arena is drawn. A battle's first frames waited on the graphics
   * driver to finish compiling them — 4.9 s of one phone-speed run spent in getProgramParameter: 1-3 fps, then fine. Now
   * every material in the scene (hidden ones too: the hand, the effects, whatever is switched off at the time) is compiled
   * with compileAsync, which waits without blocking the page; until it's done the arena isn't drawn (the canvas fades in).
   * Started by prime (the study phase) or, if the battle got here first, by setActive.
   */
  let warm = true, warmGen = 0, warmedFor: unknown = null, primeGen = 0, warmingUp = false;
  /** (0.9.9.9.9.9 round 5) the shader programs seen ready - never waited on again */
  const builtProgs = new WeakSet<object>();
  /**
   * 0.9.9.9.9.8 (round 10): compileAsync's own wait threw ("reading 'isReady'") when a material it was waiting on was
   * disposed meanwhile — the arena rebuilt in the warm-up, a preview swapping models — and its promise never settled: the
   * arena wasn't drawn until the 6-8 s cap. The same compile, waited on here: a material gone (no program) counts as ready.
   */
  /**
   * (round 12) compile `root` (the whole scene, or one new object in it — with the scene's lights) and wait without blocking
   * until its programs are ready. `ready`: nothing new had to be compiled — every program was there already (a spark's
   * material is new, its shader isn't): nothing to wait for.
   */
  function compileAll(root: THREE.Object3D = scene, rt: THREE.WebGLRenderTarget | null = null, lit: THREE.Scene = scene): { ready: boolean; job: Promise<void> } {
    let mats: Set<THREE.Material>;
    // (round 13) with the target the frame is drawn into bound: its shaders are another kind (see compileEvery)
    const was = renderer.getRenderTarget();
    try { renderer.setRenderTarget(rt); mats = renderer.compile(root, camera, lit) as unknown as Set<THREE.Material>; } catch { return { ready: true, job: Promise.resolve() }; } finally { try { renderer.setRenderTarget(was); } catch { /* fine */ } }
    if (!(mats instanceof Set)) return { ready: true, job: Promise.resolve() };
    // (round 13) the programs this compile made, kept now: the next compile of the same material (another kind) replaces
    // the material's own — asking it later asked about the wrong one
    type Prog = { program?: unknown; isReady(): boolean; getUniforms?(): unknown };
    const progs = new Set<Prog>();
    for (const m of mats) { const p = (renderer.properties.get(m) as { currentProgram?: Prog }).currentProgram; if (p && !builtProgs.has(p)) progs.add(p); }
    // 0.9.9.9.9.9 (round 5): only programs never seen ready are waited on - a new material with a shader built before (a
    // spell's second flight) is ready at once. Without the parallel-compile extension (many phones) it was always "not ready
    // yet": every such frame was held, and the next new one held the next.
    if (!progs.size) return { ready: true, job: Promise.resolve() };
    // (round 11: a program deleted meanwhile — its material changed or went — counts as ready: asking about it only filled the
    // console with "Program object expected"; and the waiting ends after 8 s whatever happens: it could go on for ever)
    const until = performance.now() + 8000;
    const ext = !!renderer.extensions.get('KHR_parallel_shader_compile');
    // (0.9.9.9.9.9 round 14: for at most `budget` ms at a time - read all at once, sixty programs held the page for 0.65 s)
    const sweep = (budget = Infinity) => {
      const t0 = performance.now();
      for (const prog of progs) {
        if (performance.now() - t0 > budget) break;
        let ready = true;
        try { ready = !prog.program || prog.isReady(); } catch { /* gone: ready */ }
        if (!ready) continue;
        // 0.9.9.9.9.8 (round 16, the owner: "without any lags or freezes"): a program's uniforms, read as soon as it's built.
        // three.js reads them on the program's first draw, a wait on the graphics driver each time, so the warm-up's first
        // frame (every program's first draw) held the page for 0.45 s. Read here, they come a few at a time.
        try { if (prog.program) prog.getUniforms?.(); } catch { /* read on its first draw, as before */ }
        progs.delete(prog); builtProgs.add(prog);
      }
      return progs.size === 0;
    };
    // (with the parallel-compile extension asking doesn't block: what was compiled before is ready at once)
    if (ext && sweep()) return { ready: true, job: Promise.resolve() };
    const job = new Promise<void>((resolve) => {
      const check = () => { if (!sweep(10) && performance.now() < until) setTimeout(check, 40); else resolve(); };
      // (without the extension asking blocks: a moment's wait first, as three.js does. 0.9.9.9.9.9 round 14: with it too while the
      // graphics process is busy building - asked at once, the page stood still for 0.4 s; asked later, the answer is there)
      setTimeout(check, progs.size > 12 ? 250 : 10);
    });
    return { ready: false, job };
  }
  /**
   * 0.9.9.9.9.8 (round 13, the owner: "high graphics still very laggy"): compiled for every way a frame is drawn. On High
   * the scene goes into the glow's buffer — shaders of another kind (linear colour, no tone mapping) than the screen's, and
   * only the screen's were compiled: the first frame on High built the rest on the spot, 3-6 s of a frozen battle; every new
   * spell's shader the same, in the battle. The first-person picture and Lite draw to the screen. And your hand (its
   * staff's light) hidden — a cinematic, the opponent in focus — is one light fewer: every lit shader built again.
   * (The light count is in every shader's name, even one no light shines on: drawn the other way, it was built again too.)
   */
  function compileEvery(root: THREE.Object3D = scene): { ready: boolean; job: Promise<void> } {
    // [where it is drawn, your hand in view]: on High the glow's buffer, with your hand and without, and the first-person
    // picture (always with it); on Lite the screen, with and without
    // (round 15: one way — your hand hidden is no longer another kind (its light stays: placeGemLight), and on High the battle
    // is never drawn straight onto the screen (the warm-up's own draws were: drawFrame) — two thirds of the 180 shaders the
    // warm-up built were for nothing; Customize's preview, with its corner picture, has no glow)
    const ways: Array<THREE.WebGLRenderTarget | null> = post ? [post.target] : [null];
    const handWas = fp.visible, jobs: Promise<void>[] = [];
    let ready = true;
    try {
      fp.visible = true;
      for (const rt of ways) { const r = compileAll(root, rt); if (!r.ready) { ready = false; jobs.push(r.job); } }
    } finally { fp.visible = handWas; }
    return { ready, job: ready ? Promise.resolve() : Promise.all(jobs).then(() => undefined) };
  }
  /**
   * (round 13) the glow's own shaders — its bright-pass, five blurs, the grade, the vignette — built in the background: the
   * first frame through the glow built them all on the spot (0.6-0.9 s frozen). Each pass draws a square with no lights,
   * into a buffer (the last one onto the screen): compiled so, in a scene of their own.
   */
  let glowFor: unknown = null;
  function compileGlow(): Promise<void> {
    if (!post || glowFor === post) return Promise.resolve();
    glowFor = post;
    const tmp = new THREE.Scene(), geo = new THREE.PlaneGeometry(2, 2);
    for (const m of post.materials()) tmp.add(new THREE.Mesh(geo, m));
    const jobs = [compileAll(tmp, post.target, tmp).job, compileAll(tmp, null, tmp).job];
    return Promise.all(jobs).then(() => { tmp.clear(); geo.dispose(); });
  }
  /**
   * 0.9.9.9.9.8 (round 16, the owner: "please optimize the game, without any lags or freezes. and optimize the highest graphics to
   * the fullest"): a sky mirrored in water or wet stone is a flat picture that three.js turns into a cube (or, for stone, its
   * blurred PMREM) on first use — inside the warm-up's compile, after the shaders it had already sent off, so it waited for
   * all of them: 0.9 s of the study phase's freeze. Turned here, before the compile, with nothing waiting: a few ms. Each
   * picture once; let go with it.
   */
  const bakedCube = new WeakMap<THREE.Texture, THREE.Texture>(), bakedBlur = new WeakMap<THREE.Texture, THREE.Texture>();
  function bakeEnvMaps(root: THREE.Object3D = scene) {
    root.traverse((o) => {
      for (const m of matsOf(o) as Array<THREE.Material & { envMap?: THREE.Texture | null; isMeshStandardMaterial?: boolean }>) {
        const src = m.envMap;
        if (!src || (src.mapping !== THREE.EquirectangularReflectionMapping && src.mapping !== THREE.EquirectangularRefractionMapping)) continue;
        const pbr = !!m.isMeshStandardMaterial, cache = pbr ? bakedBlur : bakedCube;
        let out = cache.get(src);
        if (!out) {
          try {
            if (pbr) {
              if (!pmrem) continue;
              const rt = pmrem.fromEquirectangular(src);
              out = rt.texture;
              src.addEventListener('dispose', () => rt.dispose());
            } else {
              const rt = new THREE.WebGLCubeRenderTarget(Math.max(16, (src.image as { height?: number } | null)?.height ?? 512));
              rt.fromEquirectangularTexture(renderer, src);
              if (src.mapping === THREE.EquirectangularRefractionMapping) rt.texture.mapping = THREE.CubeRefractionMapping;
              out = rt.texture;
              src.addEventListener('dispose', () => rt.dispose());
            }
          } catch { continue; } // (three.js turns it on first use, as before)
          cache.set(src, out);
        }
        m.envMap = out; m.needsUpdate = true;
      }
    });
  }
  function warmUp(then?: () => void) {
    const gen = ++warmGen;
    warm = false; warmedFor = current;
    canvas.classList.add('warming');
    try { bakeEnvMaps(); } catch { /* fine: turned on first use */ }
    // (0.9.9.9.9.8 round 12, the owner: "on high graphics the fps is very low, and it is insanely laggy, unplayable": the
    // hidden things were shown for this compile — and with them the hidden lights (the classic arena's four torches): every
    // shader was compiled for lights that are never on, and the first real frame compiled all of them again, on the spot —
    // a 10-13 s freeze. three.js compiles hidden objects' materials anyway; the lights are taken as they are.)
    let job: Promise<unknown>;
    // (round 13: every kind a frame uses, and the glow's own. Round 16: still all at once. Sent a few at a time, with each few
    // waited on, the warm-up took 6-9 s and a battle that started meanwhile froze on the rest; without the waits, the page froze)
    try { job = Promise.all([compileEvery().job, compileGlow()]); } catch { job = Promise.resolve(); }
    const done = () => { if (gen !== warmGen) return; warm = true; canvas.classList.remove('warming'); perfReset(4000); then?.(); };
    void Promise.race([job, new Promise((r) => setTimeout(r, 8000))]).then(() => drawInParts(gen)).then(done, done);
  }
  /**
   * 0.9.9.9.9.9 (round 14, the owner: "it lags out hardly … happens only first games"): the arena's first frame sent every texture and
   * every model to the graphics card at once and made it finish every shader - 0.4 s on a fast computer, over a second on a slower one.
   * Now they go in parts of a few ms each, unseen, before that frame: the textures, then the models, a few more in each part as
   * long as they go quickly. (A part is drawn through a camera layer of its own, with every light on it, so its shaders are the battle's.)
   */
  async function drawInParts(gen: number) {
    const pause = () => new Promise<void>((r) => { setTimeout(r, 4); });
    const gone = () => gen !== warmGen || (renderer.getContext() as WebGLRenderingContext).isContextLost();
    const texs = new Set<THREE.Texture>(), items: THREE.Object3D[] = [], lights: THREE.Object3D[] = [];
    const take = (v: unknown) => { const t = v as THREE.Texture | null; if (t?.isTexture && !(t as { isRenderTargetTexture?: boolean }).isRenderTargetTexture && t.image) texs.add(t); };
    scene.traverseVisible((o) => {
      if ((o as THREE.Light).isLight) lights.push(o);
      const ms = matsOf(o);
      if (ms.length) items.push(o);
      for (const m of ms) { for (const v of Object.values(m)) take(v); for (const u of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) take(u?.value); }
    });
    let t0 = performance.now();
    for (const t of texs) {
      try { renderer.initTexture(t); } catch { /* uploaded on its first draw */ }
      if (performance.now() - t0 > 8) { await pause(); if (gone()) return; t0 = performance.now(); }
    }
    const LAYER = 31;
    for (let i = 0, n = 1; i < items.length;) {
      const part = items.slice(i, i + n), was = part.map((o) => [o.layers.mask, o.frustumCulled] as const), lit = lights.map((l) => l.layers.mask), cam = camera.layers.mask, rt = renderer.getRenderTarget();
      const a = performance.now();
      try {
        for (const o of part) { o.layers.set(LAYER); o.frustumCulled = false; }
        for (const l of lights) l.layers.enable(LAYER);
        camera.layers.set(LAYER);
        renderer.setRenderTarget(post ? post.target : null);
        renderer.render(scene, camera);
      } catch { /* drawn with the first frame */ } finally {
        part.forEach((o, k) => { o.layers.mask = was[k][0]; o.frustumCulled = was[k][1]; });
        lights.forEach((l, k) => { l.layers.mask = lit[k]; });
        camera.layers.mask = cam; renderer.setRenderTarget(rt);
      }
      const took = performance.now() - a;
      i += n; n = took < 10 ? Math.min(64, n * 2) : took > 30 ? Math.max(1, n >> 1) : n;
      await pause(); if (gone()) return;
    }
  }
  /** (round 9) the materials the renderer has compiled (a material object once seen compiled, never checked again) */
  const compiled = new WeakSet<THREE.Material>();
  let compiling = false, holdSince = 0; // (round 13: when the frames began to be held, 0 when they are not)
  const matsOf = (o: THREE.Object3D) => { const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; return !mat ? [] : Array.isArray(mat) ? mat : [mat]; };
  /** the visible objects with a material never seen compiled */
  function freshObjects() { const out: THREE.Object3D[] = []; scene.traverseVisible((o) => { if (matsOf(o).some((m) => !compiled.has(m))) out.push(o); }); return out; }
  /**
   * (round 12, the owner: "on high graphics the fps is very low … unplayable", "in customization cant preview omnipotence and
   * combo pose") new objects compiled — only them, not the whole scene each time — and the frame held back only if a shader
   * really had to be built. Every spark is a new material (the staff while you type, the Omnipotence flames): the scene was
   * compiled again on each one and the frame skipped, so the previews were never drawn and battles stuttered. And a frame
   * is held back at most 20 times in a row.
   */
  function compileFresh(objs: THREE.Object3D[]) {
    let waiting = false;
    const jobs: Promise<void>[] = [];
    for (const o of objs) {
      // (round 13: every way it is drawn — the screen's kind was compiled, and High drew into the glow's buffer)
      const r = compileEvery(o);
      if (r.ready) { for (const m of matsOf(o)) compiled.add(m); continue; }
      waiting = true;
      jobs.push(r.job.then(() => { for (const m of matsOf(o)) compiled.add(m); }));
    }
    if (!waiting) return;
    compiling = true;
    const done = () => { compiling = false; };
    void Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 6000))]).then(done, done);
  }
  /** (round 15) the gem's light where the gem is, or dark while your hand is hidden — the light count never changes; returns its own brightness */
  function placeGemLight() {
    const was = gemLight.intensity;
    if (fp.visible && bookMe) staff.gem.getWorldPosition(gemLight.position);
    else if (fp.visible) { staffGroup.updateWorldMatrix(true, false); gemLight.position.set(0, gemAt, 0).applyMatrix4(staffGroup.matrixWorld); } else gemLight.intensity = 0;
    return was;
  }
  /** (round 15) a frame drawn as every frame is: on High through the glow — straight onto the screen it needs shaders of another kind */
  function drawFrame() { if (post) post.render(); else renderer.render(scene, camera); }
  /** (round 11) the Levitation pose in first person: how high you hover now, and how far the view leans */
  const floatLift = (t: number) => 0.34 + Math.sin(t * 1.25) * 0.075;
  // (0.9.9.9.9.9 round 12, the owner: "the way the 1st person view rotates not only vertically but horizontally is too much … make the
  // player dizzy … the vertical floatation is enough": the view no longer sways from side to side)
  /** (round 11) someone waiting for a picture of the next frame */
  let snapWant: ((b: Blob | null) => void) | null = null;
  function frame(nowMs: number) {
    raf = requestAnimationFrame(frame);
    if (!warm) { last = nowMs; return; } // (round 9: the shaders aren't ready yet — nothing drawn, nothing waited on)
    if (!opts.preview && (document.body.classList.contains('paused') || document.body.classList.contains('replay-paused'))) { if (fin) fin.t0 += nowMs - last; last = nowMs; return; } // 0.9.9.7: a paused game is a still picture (0.9.9.9.9.1: a paused replay too)
    if (!opts.preview) watchPerf(nowMs - last); // a Customize preview never switches the game to Lite
    const realDt = Math.min(1, Math.max(0, (nowMs - last) / 1000));
    const dt = Math.min(0.05, realDt); last = nowMs; time += dt;
    if (fin?.go && performance.now() - fin.t0 >= fin.castAt * 1000) { const go = fin.go; fin.go = null; go(); }
    const now = performance.now();
    const still = false; // ambient motion always runs (see `reduced`)

    look.lerp(mouse, still ? 1 : performance.now() - turn.live < 300 ? Math.min(1, realDt * 14) : 0.05); // the phone's turn follows quickly; the mouse eases
    const sway = still ? 0 : Math.sin(time * 0.7) * 0.025;
    if (lite) {
      // Lite: parallax — the camera slides towards the mouse a little
      camera.position.set(CAM.x + look.x * 0.12, CAM.y - look.y * 0.05 + sway, CAM.z);
      camera.lookAt(LOOK.clone().add(new THREE.Vector3(look.x * 1.5, -look.y * 0.75, 0)));
      myLook.yaw = 0; myLook.pitch = 0;
    } else {
      // Full 3D: you turn your head (left → look left, up → look up); others see your model do the same
      myLook.yaw = -look.x * LOOK_YAW; myLook.pitch = -look.y * LOOK_PITCH;
      camera.position.set(CAM.x, CAM.y + sway, CAM.z);
      const dir = LOOK.clone().sub(CAM).applyAxisAngle(new THREE.Vector3(0, 1, 0), myLook.yaw);
      const right = dir.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
      dir.applyAxisAngle(right, myLook.pitch);
      camera.lookAt(CAM.clone().add(dir));
    }
    // a Customize preview: the camera walks up to the opponent (you, as others see you) — 0.9.9.3.2
    focus += ((focusOn ? 1 : 0) - focus) * Math.min(1, dt * 4);
    const fo = fighters.get('opp');
    if (focus > 0.001 && fo) {
      const p = fo.group.position;
      const k = focus * focus * (3 - 2 * focus);
      // (0.9.9.9.5.3: on the Hero Locker's pedestal — turning — straight on, the whole of you in view)
      // (0.9.9.9.5.5: nothing picked — the camera swings round you, 70° each way, slowly; eased in and out)
      orbitK += ((orbiting ? 1 : 0) - orbitK) * Math.min(1, dt * 2);
      if (orbitK > 0.001) orbitT += dt;
      const a = Math.sin(orbitT * 0.32) * 1.22 * orbitK;
      const R = 3.0 + 0.25 * orbitK;
      const base = spinning ? new THREE.Vector3(p.x + 0.15, 1.45 + sway, p.z + 3.0) : new THREE.Vector3(p.x + 1.1, 1.75 + sway, p.z + 3.4);
      const round = new THREE.Vector3(p.x + Math.sin(a) * R, 1.5 + sway + 0.12 * Math.sin(orbitT * 0.21), p.z + Math.cos(a) * R);
      // (0.9.9.9.5.5: up close the mouse still moves the view a little — it went dead over the preview)
      const par = opts.preview ? new THREE.Vector3(look.x * 0.35, -look.y * 0.16, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), a) : new THREE.Vector3();
      camera.position.lerp(base.lerp(round, orbitK).add(par), k);
      camera.lookAt(new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(4).add(camera.position).lerp(new THREE.Vector3(p.x - 0.1 * (1 - orbitK), spinning ? 1.3 : 1.45 - 0.17 * orbitK, p.z), k));
    }
    if (!opts.preview && active && current && (current.opp || current.allies.length) && nowMs - myLook.sentAt > 150 && (Math.abs(myLook.yaw - myLook.sentYaw) > 0.02 || Math.abs(myLook.pitch - myLook.sentPitch) > 0.02)) {
      myLook.sentAt = nowMs; myLook.sentYaw = myLook.yaw; myLook.sentPitch = myLook.pitch;
      dispatchEvent(new CustomEvent('kw:look', { detail: { yaw: +myLook.yaw.toFixed(3), pitch: +myLook.pitch.toFixed(3) } }));
    }
    // 0.9.9.9.6.9: the cinematic camera (see cinePose)
    if (cine) cine.t += dt;
    const shot = cinePose();
    cineW = shot ? shot.w : 0;
    if (shot && shot.w > 0.001) {
      cineTmp.position.copy(shot.pos); cineTmp.lookAt(shot.look);
      camera.position.lerp(shot.pos, shot.w);
      camera.quaternion.slerp(cineTmp.quaternion, shot.w);
    }
    if (trembleUntil > now) {
      // the ground rumbles: strong at first, then fading out
      // (0.9.9.9.5.5: about half as strong, a slower roll — it lasts longer now)
      const k = (trembleUntil - now) / trembleFor, amp = 0.026 * Math.min(1, k * 2.2) * (0.75 + 0.25 * Math.sin(now * 0.009));
      camera.position.add(new THREE.Vector3(Math.sin(now * 0.043) * amp, Math.sin(now * 0.057 + 1) * amp * 0.8, 0));
      camera.rotation.z += Math.sin(now * 0.031) * amp * 0.1;
    }
    if (shake > 0) {
      camera.position.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(shake));
      camera.rotation.z += rnd(-1, 1) * shake * 0.15;
      shake = Math.max(0, shake - dt * 1.1);
    }

    channelShown += (channelLevel - channelShown) * Math.min(1, dt * 6);
    twitchAmp = Math.max(0, twitchAmp - dt * 2.2);
    twitchRot.x += (twitchTarget.x - twitchRot.x) * Math.min(1, dt * 14);
    twitchRot.y += (twitchTarget.y - twitchRot.y) * Math.min(1, dt * 14);
    twitchRot.z += (twitchTarget.z - twitchRot.z) * Math.min(1, dt * 14);
    if (twitchAmp <= 0) twitchTarget.set(0, 0, 0);
    const pulse = 0.5 + 0.5 * Math.sin(time * 6);

    // your hand and staff: writing / typing charges it (tilted back a little, the gem glowing) and the staff
    // traces a figure-eight (∞) in the air; a cast thrusts it forward and launches the gem
    {
      const th = Math.max(0, 1 - (now - thrustAt) / 380); // 1 → 0 after a thrust
      const thrust = th > 0 ? Math.sin(th * Math.PI) : 0;
      const charge = Math.min(1, channelShown);
      const swordMe = isSword(staffSkin);
      eightAmp += ((charge > 0.05 && !still && !swordMe && !bookMe ? Math.min(1, 0.5 + charge * 0.6) : 0) - eightAmp) * Math.min(1, dt * 3);
      eightPhase += dt * (2.6 + charge * 1.4);
      const ex = Math.sin(eightPhase), ey = Math.sin(eightPhase * 2) / 2;
      fp.position.set(
        fpBase.x - look.x * 0.04 + ex * 0.06 * eightAmp,
        fpBase.y + look.y * 0.03 + (still ? 0 : Math.sin(time * 1.6) * 0.008) + charge * 0.03 + ey * 0.11 * eightAmp,
        fpBase.z - thrust * 0.35,
      );
      staffGroup.rotation.set(
        charge * 0.25 - thrust * 0.75 + twitchRot.x * 0.3 + ey * 0.18 * eightAmp,
        twitchRot.y * 0.3,
        0.2 - ex * 0.24 * eightAmp + twitchRot.z * 0.3,
      );
      fp.rotation.z = 0; swingW = 0; // (a sword's swing rolls it; a staff never does)
      if (!swordMe && trail.visible) { trail.visible = false; trailPts.length = 0; }
      if (swordMe) {
        // 0.9.9.9.9.5: a sword is held still and trembles as you write (more as its blade fills with light) — no ∞ — and
        // a cast is one of three slashes, taking turns: a wind-up, a fast cut, a held follow-through and a smooth return
        // to the guard (it snapped back from the end of the cut: the swing looked broken)
        const tr = still ? 0 : charge;
        fp.position.set(fpBase.x - look.x * 0.04 + Math.sin(time * 57) * 0.006 * tr, fpBase.y + look.y * 0.03 + (still ? 0 : Math.sin(time * 1.6) * 0.008) + Math.sin(time * 71 + 1) * 0.005 * tr, fpBase.z);
        staffGroup.rotation.order = 'XYZ'; // (a side cut turns it to Z·X·Y for its length)
        staffGroup.rotation.set(0.1 + charge * 0.25 + twitchRot.x * 0.3, twitchRot.y * 0.3, 0.2 + Math.sin(time * 63) * 0.028 * tr + twitchRot.z * 0.3);
        const u = Math.min(1, (now - thrustAt) / SWING_MS);
        fp.rotation.z = 0; swingW = 0;
        if (u < 1) {
          const sw = SWINGS[swingNo];
          const sm = (x: number) => x * x * (3 - 2 * x);
          // rest → wind-up → a held beat → the cut (~120 ms, speeding up, off the screen) → out of view → back up to the guard
          const rest = [0, 0, 0, 0];
          let A: readonly number[] = rest, B: readonly number[] = sw.from, k = sm(Math.min(1, u / SW_UP));
          const c = Math.max(0, Math.min(1, (u - SW_CUT) / (SW_END - SW_CUT)));
          if (u >= SW_CUT && u < SW_END) { A = sw.from; B = sw.to; k = c ** 1.6; }
          // (round 6: a side cut's arm drops out of view while it is held, and comes back up from below — level with
          // the screen's bottom, not across it)
          const planed = 'plane' in sw;
          const low = planed ? [sw.to[0] * 0.15, -2.9, sw.to[2] * 0.3, -0.6] : sw.to;
          if (u >= SW_END && u < SW_BACK) { A = sw.to; B = low; k = planed ? sm((u - SW_END) / (SW_BACK - SW_END)) : 1; }
          else if (u >= SW_BACK) { A = low; B = rest; k = sm((u - SW_BACK) / (1 - SW_BACK)); }
          const dropping = planed && u >= SW_END && u < SW_BACK;
          const at = (i: number) => {
            // dropping: down first, then across (below the screen)
            // cutting: the blade turns ahead of the arm (already lying across when the hand is mid-screen)
            const kk = dropping ? (i === 1 ? sm(Math.min(1, k * 2)) : i === 0 ? sm(Math.max(0, k * 2 - 1)) : k)
              : planed && i === 3 && u >= SW_CUT && u < SW_END ? c ** 0.6 : k;
            return A[i] + (B[i] - A[i]) * kk;
          };
          const cut = u >= SW_CUT && u < SW_BACK ? Math.sin(Math.min(1, (u - SW_CUT) / (SW_BACK - SW_CUT)) * Math.PI) : 0;
          // the hand travels on an arc (a little closer to you in the middle of it, as an arm swings round the shoulder)
          fp.position.x += at(0); fp.position.y += at(1) + cut * 0.1; fp.position.z = fpBase.z - cut * 0.08;
          swingW = Math.min(1, Math.hypot(at(0), at(1)) * 2.5 + Math.abs(at(2)));
          fp.rotation.z = at(2); // the forearm rolls with it
          staffGroup.rotation.x += at(3); // raised back on the wind-up, reaching toward the foe on the cut
          // the wrist: cocked back with the wind-up; on the cut the blade lags the hand (still up as the hand comes down),
          // then whips past it
          const wristAt = (w: readonly [number, number]) => {
            if (u < SW_CUT) return w[0] * sm(Math.min(1, u / SW_UP));
            if (u < SW_END) { const lag = c < 0.45 ? 0.08 * (c / 0.45) : 0.08 + 0.92 * sm((c - 0.45) / 0.55); return w[0] + (w[1] - w[0]) * lag; }
            if (u < SW_BACK) return w[1];
            return w[1] * (1 - sm((u - SW_BACK) / (1 - SW_BACK)));
          };
          staffGroup.rotation.x += wristAt(sw.wp);
          staffGroup.rotation.z += wristAt(sw.wr);
          // (round 6) a side cut: the blade's twist is the plane's, whatever the arm's roll — and it turns IN that plane
          // (the twist applied after the turn: rotation order Z·X·Y)
          if ('plane' in sw) {
            staffGroup.rotation.order = 'ZXY';
            const pe = u < SW_CUT ? sm(Math.min(1, u / SW_UP)) : u < SW_BACK ? 1 : 1 - sm((u - SW_BACK) / (1 - SW_BACK));
            staffGroup.rotation.z += (sw.plane - fp.rotation.z - staffGroup.rotation.z) * pe;
          }
          camera.rotation.z += cut * 0.05 * sw.lean; // the view leans into it
          // the trail: base and tip of the blade, in the world, through the cut and a moment after
          if (u >= SW_CUT && u < SW_END + 0.06 && trail.parent) {
            staff.group.updateWorldMatrix(true, false);
            trailPts.unshift([staff.group.localToWorld(new THREE.Vector3(0, 0.75, 0)), staff.group.localToWorld(new THREE.Vector3(0, 1.2, 0))]);
            if (trailPts.length > TRAIL_N) trailPts.length = TRAIL_N;
          }
        }
        // the trail fades from its tail; gone soon after the cut
        if (trail.parent) {
          if ((u >= SW_END + 0.06 || u >= 1) && trailPts.length) { trailPts.pop(); if (trailPts.length) trailPts.pop(); }
          trail.visible = trailPts.length > 1;
          if (trail.visible) {
            const c = staff.color;
            for (let i = 0; i < TRAIL_N; i++) {
              const pt = trailPts[Math.min(i, trailPts.length - 1)], a = i < trailPts.length ? (1 - i / TRAIL_N) ** 1.5 : 0;
              trailPos.set([pt[0].x, pt[0].y, pt[0].z, pt[1].x, pt[1].y, pt[1].z], i * 6);
              trailCol.set([c.r, c.g, c.b, a * 0.1, 0.55 + c.r * 0.45, 0.55 + c.g * 0.45, 0.55 + c.b * 0.45, a * 0.35], i * 8);
            }
            trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.color.needsUpdate = true;
          }
        }
      }
      // 0.9.9.7: your combo pose, as you see it — floating lifts your view; Duelist points the staff's core
      // straight ahead; Channel and Lotus bring the staff to the middle, upright, in both hands
      // 0.9.9.9.9.8 (round 14, the owner: "when you switch between the 3 poses other than standard, they don't have the
      // animation"): a new pose waits for the old one to ease out (quicker), then comes in as from standing
      if (myPoseNext !== null && myPoseK < 0.03) { myPose = myPoseNext; myPoseNext = null; }
      myPoseK += ((myPoseNext === null && myFlame && myPose !== 'none' && !meDown ? 1 : 0) - myPoseK) * Math.min(1, realDt * (myPoseNext === null ? 3 : 7));
      const pk0 = myPoseK * myPoseK * (3 - 2 * myPoseK);
      // 0.9.9.9.9.7 (round 5, the owner: "with a sword, in the Duelist pose the animations are weird"): the pose held the
      // arm and blade still at full strength, fighting every slash — it steps aside for the swing and comes back after
      const swingU = Math.min(1, (now - thrustAt) / SWING_MS);
      const swingEnv = swordMe && swingU < 1 ? Math.min(1, swingU / 0.12, (1 - swingU) / 0.25) : 0;
      const pk = pk0 * (1 - smoothstep(0, 1, swingEnv));
      fpLeft.visible = pk > 0.02 && myPose === 'twohand';
      // 0.9.9.9.9.6: a sword is held by its handle — the left hand under the right one, not up on the blade (where it
      // sits on a staff's shaft); and a cut is one-handed: the left hand lets go (it floated in front of the swing)
      // (0.9.9.9.9.9 round 11, the owner: "in channel combo pose, the left hand just appears on the staff from nowhere, so how
      // about we make the hand hold the staff normally, like from the bottom": it grew out of nothing up on the shaft. Now it
      // holds the staff below your right hand, and comes up from below the screen as the pose comes in - back down as it ends)
      { const away = 1 - pk; fpLeft.position.set(-0.16 * away, (swordMe ? -0.115 : -0.27) - 1.15 * away, 0.12 * away); fpLeft.scale.setScalar(1); }
      if (swordMe && now - thrustAt < SWING_MS) fpLeft.visible = false;
      armToWrist(); // (0.9.9.9.9.8 round 2: the forearm from where the wrist is now)
      if (myPose !== 'aim' || pk <= 0.001) { fpArm.quaternion.copy(fpArmRest); fpStretch = 1; }
      if (swingW > 0.001) {
        // 0.9.9.9.9.5: mid-swing the forearm reaches back to a shoulder off the bottom-right corner, stretching as the hand
        // goes across (it rolled round with the hand and stuck out sideways like a stick)
        fp.updateMatrix();
        const wrist = fp.position.clone().add(fpArm.position.clone().applyQuaternion(fp.quaternion).multiplyScalar(fp.scale.x));
        const shoulder = new THREE.Vector3(fpBase.x + 0.4, fpBase.y - 1.1, fpBase.z + 0.6);
        const toShoulder = shoulder.sub(wrist);
        const dir = toShoulder.clone().normalize().applyQuaternion(fp.quaternion.clone().invert());
        fpArm.quaternion.copy(fpArmRest).slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir), swingW);
        fpStretch = 1 + (Math.max(1, Math.min(1.25, toShoulder.length() / (0.95 * fp.scale.x))) - 1) * swingW;
      }
      if (pk > 0.001) {
        // (0.9.9.9.9.9 round 11, the owner: "in combo pose i think levitation 1st person preview is not working, but it just feels
        // like it": a lift of 0.2 with a quiver of 0.04 - hardly anything. Now you hover: higher, rising and sinking slowly, the
        // view swaying a little, your hand a beat behind. Seen from outside (Customize) only the hand: the camera isn't yours)
        if (myPose === 'float') {
          if (focus < 0.5) camera.position.y += floatLift(time) * pk;
          fp.position.y += Math.sin(time * 1.25 - 1.1) * 0.035 * pk;
        }
        if (myPose === 'aim') {
          // 0.9.9.8.2: like aiming a pistol — the arm stretched out from the bottom-right corner towards the opponent,
          // the hand gripping the staff like a handle and the staff pointed straight at them, its core first (it was
          // bent aside so it wouldn't cover them, and didn't look like aiming at all)
          const hand = new THREE.Vector3(fpBase.x * 0.74, fpBase.y * 0.72, fpBase.z - 0.05);
          fp.position.lerp(hand, pk);
          const foe = fighters.get('opp') ?? fighters.get('boss');
          camera.updateMatrixWorld(true);
          const t = foe ? camera.worldToLocal(foe.group.position.clone().add(new THREE.Vector3(0, foe.height * 0.55, 0))) : new THREE.Vector3(0, -0.1, -8);
          const d = t.sub(fp.position).normalize(); // hand → opponent, in the camera's space (fp turns with it)
          // (round 5: a sword en garde — its point raised at the opponent's face, not levelled like a staff's core)
          if (swordMe) { d.y += 0.42; d.normalize(); }
          // the staff's axis (+y) along d; the back of the hand to the right, the thumb on top — a pistol grip
          const x = new THREE.Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize();
          const z = new THREE.Vector3().crossVectors(x, d);
          const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d, z));
          staffGroup.quaternion.slerp(want, pk);
          armToWrist();
          // the forearm: from the wrist back past the bottom-right corner of the screen, long enough to leave it
          const wrist = fp.position.clone().add(fpArm.position.clone().multiplyScalar(fp.scale.x));
          const shoulder = new THREE.Vector3(fpBase.x * 0.95, fpBase.y * 2.1, -0.1);
          const armDir = shoulder.sub(wrist).normalize();
          fpArm.quaternion.copy(fpArmRest).slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), armDir), pk);
          fpStretch = 1 + 1.3 * pk;
        } else if (myPose === 'twohand') {
          // upright in both hands — to the right of the middle and a little low, so the staff's top never stands
          // behind the kanji you have to read (0.9.9.7.1)
          // (0.9.9.9.9.9 round 12, the owner: "the left hand is not visible, i mean i can see it but barely, its at the very bottom
          // of the screen": both hands higher, and closer together on the staff; they were lower than in the standing pose)
          // (on an upright phone 0.62 is past the right edge: the staff and both hands left the screen. There: nearer the
          // middle than standing, the hands just under the answer's box)
          const slim = camera.aspect < 1.2;
          fp.position.x += ((slim ? Math.min(0.62, fpBase.x * 0.64) : 0.62) - fpBase.x) * pk; fp.position.y += (slim ? 0 : TWO_UP) * pk;
          staffGroup.rotation.x += (0.05 - staffGroup.rotation.x) * pk * 0.8; staffGroup.rotation.z += (0 - staffGroup.rotation.z) * pk;
          armToWrist();
        }
      }
      if (!bookMe) aimArm();
      let gemScale = gemState === 'ready' ? 1 : 0;
      if (bookMe) { // (round 13: its hands move in the view's own space; a cinematic still lowers them with the rest)
        const bobY = myPose === 'float' ? Math.sin(time * 1.25 - 1.1) * 0.035 * pk : 0;
        fp.position.set(0, bobY, 0); fp.rotation.z = 0; bookHands.group.scale.setScalar(1 / fp.scale.x);
        bookHands.frame({ time, dt, charge, since: now - thrustAt, look, base: fpBase, size: fp.scale.x, still, pose: myPose, pk, twitch: twitchRot, deck: layout === 'deck' });
      }
      if (gemState === 'growing') {
        const t = Math.min(1, (now - growAt) / GROW_MS);
        gemScale = t * t * (3 - 2 * t);
        if (t >= 1) gemState = 'ready';
        else if (!still) {
          // energy gathering into the new gem
          staff.gem.getWorldPosition(tmp);
          for (let k = 0; k < 2; k++) {
            const from = tmp.clone().add(new THREE.Vector3(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4)));
            spark(from, staff.color, { size: rnd(0.025, 0.06), vel: tmp.clone().sub(from).multiplyScalar(2.8), life: 0.36 });
          }
        }
      }
      staff.gem.scale.setScalar(gemScale);
      // (0.9.9.9.9.5: softer — the staffs glowed too much. 0.9.9.9.9.9 round 12, the owner: "the glow on staffs' core is too much":
      // about half of that again, so the core's own shape shows; it still fills with light as you write)
      staff.gemMat.emissiveIntensity = 0.28 + charge * (0.5 + pulse * 0.3) + thrust * 1.2;
      gemLight.intensity = (0.18 + charge * 1.2 + thrust * 2.6) * (bookMe ? 0.8 : gemScale);
      staff.glow.scale.setScalar((0.24 + charge * (0.2 + pulse * 0.1) + thrust * 0.45) * gemScale);
      (staff.glow.material as THREE.SpriteMaterial).opacity = 0.07 + charge * 0.12 + thrust * 0.12;
      staff.gem.rotation.y += dt * (0.8 + charge * 6);
      staff.update(time, dt, charge, still ? 0 : myFury);
      if (gemScale > 0.9 && !still && fp.visible && (!bookMe || charge > 0.2)) {
        staff.gem.getWorldPosition(tmp);
        // the ∞ drawn in the air by the gem
        if (eightAmp > 0.25) spark(tmp.clone(), staff.color, { size: rnd(0.03, 0.05), life: 0.55, opacity: 0.9 });
        if (charge > 0.2 && Math.random() < charge * 0.8) {
          const from = tmp.clone().add(new THREE.Vector3(rnd(-0.35, 0.35), rnd(-0.35, 0.35), rnd(-0.35, 0.35)));
          spark(from, staff.color.clone().lerp(new THREE.Color(0xffffff), 0.4), { size: rnd(0.02, 0.05), vel: tmp.clone().sub(from).multiplyScalar(2.6), life: 0.38 });
        }
      }
      // (0.9.9.9.9.2: your staff no longer burns with your combo / Omnipotence flames — they covered it, and stayed in
      // the side shot of a big hit, floating where your hand had been; the mana fire along the bottom stays)
      // the mana fire along the bottom of the screen fades in and out
      fireU.uTime.value = still ? 0 : time;
      fireU.uAmount.value += ((myFlame && !inset && (fp.visible || focusOn) ? 1 : 0) - fireU.uAmount.value) * Math.min(1, realDt * 3);
      fireBand.visible = fireU.uAmount.value > 0.01;
    }

    for (const [key, f] of fighters) {
      if (key === 'self' && !f.group.visible) continue; // (round 12: not on stage)
      const circle = f.group.getObjectByName('circle');
      if (circle) circle.rotation.z += dt * 0.4;
      tintModel(f, now);
      if (f.ko) continue;
      const lunge = Math.min(1, Math.max(0, f.lungeUntil - now) / 450);
      if (f.model) {
        const m = f.model;
        m.body.position.y = still ? 0 : Math.sin(time * 2 + f.height * 3) * 0.02;
        // where they look: the player's own mouse look (from the network), or — for the AI, or a player who
        // hasn't moved the mouse for a while — a slow idle glance around
        const L = f.look;
        const idle = now - L.at > 4000;
        const ty = idle ? 0.22 * Math.sin(time * 0.31 + L.seed) * Math.sin(time * 0.13 + L.seed * 2) : L.yaw;
        const tp = idle ? 0.06 * Math.sin(time * 0.23 + L.seed * 3) : L.pitch;
        L.curYaw += (ty - L.curYaw) * Math.min(1, dt * 7); L.curPitch += (tp - L.curPitch) * Math.min(1, dt * 7);
        m.head.rotation.set(-L.curPitch * 0.8, L.curYaw * 0.7, 0);
        m.body.rotation.y = L.curYaw * 0.3; // the shoulders follow a little
        // casting: a short wind-up (staff tip back), then the staff is thrust forward at the target — like yours
        const p = 1 - lunge; // 0 → 1 over the cast
        const thrust = lunge <= 0 ? 0 : p < 0.18 ? -0.35 * (p / 0.18) : p < 0.4 ? -0.35 + 1.35 * ((p - 0.18) / 0.22) : 1 - ((p - 0.4) / 0.6) ** 2;
        m.body.rotation.x = Math.max(0, thrust) * 0.2;
        m.staffPivot.rotation.x = thrust * 1.9;
        // the staff arm: raised to cast, held forward while writing, with little random moves as you write
        const writing = fin?.winner === key ? fin.charge * 0.2 /* (round 12: only the staff fills; a raised hand was before the face) */ : key === 'me' ? channelShown : (key === 'opp' || key.startsWith('ally:')) && oppChannelOn && (layout === 'deck' || f.typing) ? (layout === 'deck' ? 0.7 : 0.45) : 0;
        // while they type or write, the staff traces a figure-eight (∞) in the air — like yours
        const swordF = isSword(key === 'me' ? staffSkin : f.staffId); // (0.9.9.9.9.5: a sword trembles instead of drawing the ∞, and slashes across)
        const bookF = isBook(key === 'me' ? staffSkin : f.staffId); // (0.9.9.9.9.9 round 13)
        const inf = key === 'me' || swordF || bookF ? 0 : writing * (1 - Math.max(0, thrust));
        const ax = -0.15 - writing * 0.75 - Math.max(0, thrust) * 0.9 + (key === 'me' ? twitchRot.x : 0) + Math.sin(time * 4.4) * 0.22 * inf;
        // (0.9.9.9.7.4: the arm eases on a value of its own — a hit's offset added to the arm's turn fed back into this
        // easing every frame and ran away with the hand)
        f.armX = (f.armX ?? m.arm.rotation.x) + (ax - (f.armX ?? m.arm.rotation.x)) * Math.min(1, dt * 10);
        m.arm.rotation.x = f.armX;
        m.arm.rotation.z = ARM_REST + (key === 'me' ? twitchRot.z : 0) + Math.sin(time * 2.2) * 0.32 * inf
          + (swordF ? Math.sin(time * 60 + f.height) * 0.04 * writing + (lunge > 0 ? 0.7 - 1.6 * p * p * (3 - 2 * p) : 0) : 0);
        m.arm.rotation.y = key === 'me' ? twitchRot.y : 0;
        const glowLevel = key === 'me' ? channelShown : fin?.winner === key ? fin.charge : writing;
        const bookOut = fin?.winner === key ? (now - fin.t0 > (fin.castAt - 0.65) * 1000 ? 1 : 0) : 1; // (the finisher's close-up: the book waits at the side)
        m.crystalMat.emissiveIntensity = 0.35 + glowLevel * (0.8 + pulse * 0.5) + lunge * 1.3; // (0.9.9.9.9.5: softer; round 12: half of that)
        m.glow.scale.setScalar(0.32 + glowLevel * (0.28 + pulse * 0.14) + lunge * 0.45);
        (m.glow.material as THREE.SpriteMaterial).opacity = 0.16 + glowLevel * 0.2 + lunge * 0.2;
        m.crystal.rotation.y += dt * (0.8 + glowLevel * 6);
        m.staff.update(time, dt, bookF ? Math.min(1, glowLevel * 1.6) * bookOut : glowLevel, f.fury ?? 0); // (a book's circle: nearly whole at the level an opponent writes at)
        // 0.9.9.7: on fire, they strike their combo pose (Customize)
        // (round 14: a change of pose eases the old one out first — quicker — then the new one in, as from standing)
        if (f.poseNext !== undefined && f.poseK < 0.03) { f.pose = f.poseNext; f.poseNext = undefined; }
        f.poseK += ((f.poseNext === undefined && f.flame && f.pose !== 'none' && fin?.winner !== key ? 1 : 0) - f.poseK) * Math.min(1, dt * (f.poseNext === undefined && fin?.winner !== key ? 3 : 7));
        // (round 5: a sword's slash isn't fought by the pose — it steps aside for the swing)
        const swingEnv3 = swordF && lunge > 0 ? Math.min(1, Math.sin(Math.PI * (1 - lunge)) * 1.8) : 0;
        applyPose(m, bookF && f.pose !== 'float' ? 'none' : f.pose, f.poseK * (1 - swingEnv3), time, swordF); // (always: back to standing resets the last pose — 0.9.9.7.3)
        if (bookF) bookFighter(m, time, dt, fin?.winner === key ? fin.charge : writing, Math.min(1, Math.max(0, f.lungeUntil - now) / 900), f.pose, f.poseK, bookOut);
        // 0.9.9.9.7.4: a hit, as a body takes one (the way hit reactions are animated): the impact snaps the chest back
        // and the head a beat later; the knees give and the hips drop to absorb it; the weight goes back, so one foot
        // steps back to catch it — lifted, then planted — and the torso turns a little to that side; the arms jolt with
        // it but keep their grip; then a small sway forward as they recover. Every part has its own timing (one curve
        // for all looked mechanical). Before: the whole body tipped back ~55° (goofy), and the staff arm ran away.
        const since = heldHit?.who === key ? heldHit.ms : now - f.hitAt;
        const pow = f.hitPow;
        const hit = hitCurve(since, 60, 110, 520) * pow; // the jolt: chest, arms
        const head = hitCurve(since - 40, 60, 120, 560) * pow; // the head, a beat later
        const absorb = hitCurve(since, 110, 230, 780) * pow; // knees give, hips drop
        const step = hitCurve(since, 150, 340, 1000) * pow; // the catch step, and the body carried back with it
        const lift = since > 0 && since < 320 ? Math.sin((Math.PI * since) / 320) * pow : 0; // that foot off the floor
        const rebound = hitCurve(since - 430, 150, 200, 650) * pow; // a sway forward as they recover
        const side = f.hitLeg === 0 ? 1 : -1;
        // the upper body: the rigged models bend at the spine (m.flinch, after breathe below); the older ones lean whole
        m.body.rotation.x += (m.flinch ? -0.04 : -0.2) * hit + 0.06 * rebound;
        m.body.rotation.y += 0.1 * side * hit;
        m.body.position.y -= 0.025 * absorb;
        m.head.rotation.x -= (m.flinch ? 0.1 : 0.18) * head;
        m.arm.rotation.x -= 0.15 * hit; m.arm.rotation.z += 0.06 * hit; // (the arm's turn is set afresh each frame above)
        if (m.leftArm) m.leftArm.rotation.x -= 0.18 * hit;
        m.root.rotation.x = 0; m.root.rotation.z = 0.035 * side * step;
        m.root.position.x = f.hitDir.x * 0.28 * step; m.root.position.z = f.hitDir.z * 0.28 * step;
        // the legs (applyPose has just stood them straight, so this goes on top)
        const legs = m.legs;
        if (legs?.length === 2 && (step > 0.001 || absorb > 0.001)) {
          const back = legs[f.hitLeg], front = legs[1 - f.hitLeg];
          back.hip.rotation.x += 0.38 * step + 0.15 * lift - 0.08 * absorb;
          back.knee.rotation.x += 0.12 * step + 0.55 * lift + 0.16 * absorb;
          front.hip.rotation.x -= 0.05 * step + 0.1 * absorb;
          front.knee.rotation.x += 0.2 * absorb;
        }
        if (glowLevel > 0.5 && Math.random() < glowLevel * 0.6) {
          m.crystal.getWorldPosition(tmp);
          spark(tmp.clone().add(new THREE.Vector3(rnd(-0.1, 0.1), rnd(-0.1, 0.1), rnd(-0.1, 0.1))), m.staff.color.getHex(), { size: rnd(0.03, 0.08), vel: new THREE.Vector3(rnd(-0.2, 0.2), rnd(0.2, 0.6), 0), life: 0.7 });
        }
        if (spinning && key === 'opp' && !f.ko) m.root.rotation.y += dt * 0.5;
        if (!f.ko) m.breathe?.(still ? 0 : time); // 0.9.9.9.5.4: the rigged models breathe
        // 0.9.9.9.9.8 (round 8): blinks, smiles, the weight shifting; (round 9) gestures at rest — not while casting, hit or posing
        // (0.9.9.9.9.9 round 12: nor in the finisher - a gesture raised the arm before the winner's face)
        if (!f.ko) m.face?.(time, fin || lunge > 0 || hit > 0.02 || f.poseK > 0.05 || (key === 'me' && writing > 0.4) || now < (f.spellUntil ?? 0) ? 0 : 1, !!opts.preview);
        m.flinch?.(hit); // 0.9.9.9.7.3: a hit snaps the chest back (after breathe: it sets the same bones)
        m.groundFix?.(); // 0.9.9.9.6.3: feet never under the floor (poses, the bob, the kneel)
      } else if (f.dragon) {
        dragonInhale += ((inhaling ? 1 : 0) - dragonInhale) * Math.min(1, dt * 2.5);
        const left = Math.max(0, dragonBreathUntil - now) / 1300; // 1 → 0 over the fire
        const breathK = left > 0 ? Math.min(1, (1 - left) * 6, left * 3) : 0; // jaws snap open, hold, close
        f.dragon.update(time, dt, { inhale: dragonInhale, breath: breathK, lunge: Math.sin(Math.min(1, lunge) * Math.PI), still });
        // 0.9.9.9.7: even the dragon is pushed back a little by a hit
        const dstep = hitCurve(now - f.hitAt, 150, 300, 1100) * f.hitPow;
        f.dragon.root.position.x = f.hitDir.x * 0.5 * dstep; f.dragon.root.position.z = f.hitDir.z * 0.5 * dstep;
      } else if (f.sprite) {
        f.sprite.position.y = still ? 0 : Math.abs(Math.sin(time * 2)) * 0.05;
        f.sprite.position.z = lunge * 0.4 + f.hitDir.z * 0.3 * hitCurve(now - f.hitAt, 150, 320, 1150); // (0.9.9.9.7: and pushed back)
      }
      const auraOn = (key === 'opp' && oppChannelOn && layout === 'deck') || (key === 'boss' && inhaling);
      const am = f.aura.material as THREE.SpriteMaterial;
      am.opacity += ((auraOn ? 0.55 + 0.2 * Math.sin(time * 5) : f.flame ? 0.35 : 0) - am.opacity) * Math.min(1, dt * 5);
      am.color.copy(key === 'boss' ? new THREE.Color(0xff7a2a) : f.flame ?? new THREE.Color(0xb48cff));
      if (f.flame) flames(f, f.flame, 2);
      // glowing eyes: a slow pulse, a big flare right after an Omnipotence
      const eyes = f.model?.eyes;
      if (eyes?.visible) {
        const flash = Math.max(0, f.eyesFlashUntil - now) / 1400;
        const k = 1 + 0.25 * Math.sin(time * 7) + flash * 3.5;
        for (const c of eyes.children) if ((c as THREE.Sprite).isSprite) c.scale.setScalar(0.06 * k);
        if ((!f.flame && flash <= 0) || fin?.winner === key) eyes.visible = false; // (round 12: not in the finisher - this close, their glow hid the face)
      }
      if (now < f.burnUntil) flames(f, Math.random() < 0.5 ? 0xff5a1a : 0xffb030, 3);
      if (now < f.frostUntil && Math.random() < 0.3) flames(f, 0xcff2ff, 1);
      if (key === 'boss' && inhaling && Math.random() < 0.8) {
        const mo = pointOf('boss', 'mouth');
        const from = mo.clone().add(new THREE.Vector3(rnd(-1.5, 1.5), rnd(-1, 1), rnd(-1, 1)));
        spark(from, 0xff9a3a, { size: 0.12, vel: mo.clone().sub(from).multiplyScalar(1.6), life: 0.55 });
      }
    }

    for (const t of torches) {
      const k = 0.85 + 0.15 * Math.sin(time * 9 + t.phase) + 0.08 * Math.sin(time * 23 + t.phase * 2);
      t.light.intensity = t.base * k;
      t.flame.scale.set(1.2 * k, 1.8 * (0.9 + 0.2 * k), 1);
    }
    rune.rotation.z += dt * 0.05;
    if (env) {
      env.update(time * 30);
      for (const l of envLights) if (l.userData.flicker) l.intensity = l.userData.base * (1 - l.userData.flicker * (0.5 + 0.5 * Math.sin(time * 9 + l.position.x) * Math.sin(time * 23 + l.position.z)));
    }

    const pos = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < MOTES; i++) {
      let y = pos.getY(i) + dt * (0.12 + (moteSeed[i] % 1) * 0.2);
      if (y > 7.5) y = 0;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(time * 0.5 + moteSeed[i]) * dt * 0.15);
    }
    pos.needsUpdate = true;
    moteMat.opacity = 0.55 + 0.35 * Math.sin(time * 1.3);

    for (let i = flights.length - 1; i >= 0; i--) {
      const fl = flights[i];
      const before = fl.t;
      fl.t += dt / fl.dur;
      if (fl.t < 0) continue; // (a sword's wave waits for the cut)
      if (before < 0 && fl.launch) { fl.from.copy(fl.launch()); fl.mid.copy(fl.from).lerp(fl.to, 0.5).add(new THREE.Vector3(0, 0.12, 0)); if (fl.wave) fl.wave.visible = true; }
      const t = Math.min(1, fl.t);
      const e = t * t * (1.6 - 0.6 * t);
      const a = fl.from.clone().lerp(fl.mid, e), b = fl.mid.clone().lerp(fl.to, e);
      fl.sprite.position.copy(a.lerp(b, e));
      if (fl.gem) { fl.gem.position.copy(fl.sprite.position); fl.gem.rotation.y += dt * 12; fl.gem.rotation.x += dt * 7; }
      if (fl.wave) {
        // (0.9.9.9.9.5: the slash wave faces the way it flies, tilted like the cut, growing as it goes)
        fl.wave.position.copy(fl.sprite.position);
        fl.wave.lookAt(fl.to); fl.wave.rotateZ(fl.tilt ?? -0.5);
        fl.wave.scale.setScalar(fl.size * (0.6 + 0.7 * e));
        (fl.wave.material as THREE.MeshBasicMaterial).opacity = fl.incoming ? 1 - 0.7 * Math.max(0, (t - 0.4) / 0.6) : 1;
      }
      const grow = fl.incoming ? 0.55 + e * 0.25 : 0.55 + e * 0.8;
      const mat = fl.sprite.material as THREE.SpriteMaterial;
      // an incoming spell fades as it gets close (the hit flash and the damage number say what happened)
      if (fl.incoming) mat.opacity = 1 - 0.75 * Math.max(0, Math.min(1, (t - 0.35) / 0.5));
      fl.sprite.scale.set(fl.size * 0.42 * grow, fl.size * 0.42 * grow, 1);
      fl.trailAt -= dt;
      if (fl.trailAt <= 0 && !still && !fl.unseen) {
        fl.trailAt = 0.016;
        spark(fl.sprite.position, fl.color, { size: rnd(0.05, 0.13) * fl.size, life: 0.35, opacity: 0.8, vel: new THREE.Vector3(rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3)) });
      }
      if (t >= 1) {
        scene.remove(fl.sprite); drop(mat); // (the orb texture is shared)
        if (fl.gem) scene.remove(fl.gem);
        if (fl.wave) { scene.remove(fl.wave); fl.wave.geometry.dispose(); drop(fl.wave.material as THREE.Material); }
        flights.splice(i, 1);
        fl.done();
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.max) { sparkGone(p.sprite); particles.splice(i, 1); continue; }
      p.vel.y += p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      if (p.grow) p.sprite.scale.multiplyScalar(1 + p.grow * dt);
      (p.sprite.material as THREE.SpriteMaterial).opacity = 1 - p.life / p.max;
    }
    if (flashing && performance.now() > flashUntil) flashEnd();
    hits.step(dt); // (0.9.9.9.9.1: the staffs' hits)
    bookFx.step(dt); // (0.9.9.9.9.9 round 13: the books' spells)
    weather?.update(dt);
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life += dt;
      (b.line.material as THREE.LineBasicMaterial).opacity = b.life < 0.08 || (b.life > 0.14 && b.life < 0.2) ? 1 : 0.15;
      if (b.life > 0.32) { scene.remove(b.line); b.line.geometry.dispose(); drop(b.line.material as THREE.Material); bolts.splice(i, 1); }
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.life += dt;
      f.sprite.position.y += dt * 0.8;
      (f.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, 2.2 - f.life * 2);
      if (f.life > 1.1) { scene.remove(f.sprite); (f.sprite.material as THREE.SpriteMaterial).map?.dispose(); drop(f.sprite.material as THREE.Material); floats.splice(i, 1); }
    }
    if (cineW > 0.001) fp.position.y -= cineW * 1.6; // (your hand out of the shot)
    // 0.9.9.9.9.7 (round 6, the owner: "you can see the swing in cinematic hit"): a swing lifts the hand back into the
    // shot (it goes up to the top of the screen) and its light trail hangs in the arena — neither belongs in a
    // cinematic: hidden for the frame while a shot is on
    const inCine = cineW > 0.02, fpShown = fp.visible, trailShown = trail.visible;
    if (inCine && (cineW > 0.5 || performance.now() - thrustAt < SWING_MS)) fp.visible = false;
    if (inCine) trail.visible = false;
    // 0.9.9.9.9.8 (round 9): a debug camera for checking models up close (only with ?kwdebug in the address — never for players)
    if (dbg?.cam) { camera.position.set(...dbg.cam.pos); camera.lookAt(...dbg.cam.at); camera.updateMatrixWorld(); }
    // (round 9) a material not yet compiled (a model that came late, a spell's first flight): compiled in the background,
    // this frame not drawn — the last one stays — instead of the page waiting on the driver for a second or three
    if (!compiling) { const fresh = freshObjects(); if (fresh.length) compileFresh(fresh); }
    // (round 13: held for up to 1.5 s, not 20 frames — drawn sooner, the page waited on the driver for the rest, a frozen page;
    // with the shaders kept and compiled for every way a frame is drawn, a hold is rare and short)
    const hold = compiling && (holdSince === 0 || now - holdSince < 1500);
    holdSince = hold ? holdSince || now : 0;
    const gemWas = placeGemLight(); // (round 15)
    if (!hold) drawFrame(); // (0.9.9.9.9.1: on High, through the glow)
    else perfHeld++; // (round 5)
    // (round 11: a picture of it, taken now - after this task the drawing buffer is cleared)
    if (snapWant && !hold && !inset) { const give = snapWant; snapWant = null; try { canvas.toBlob((b) => give(b), 'image/webp', 0.82); } catch { give(null); } }
    gemLight.intensity = gemWas;
    fp.visible = fpShown; trail.visible = trailShown;
    if (inset && focus > 0.5 && !hold) {
      // the same moment as you see it yourself: the camera back in your eyes, your hand and staff in front
      const pos = camera.position.clone(), quat = camera.quaternion.clone(), fpWas = fp.visible;
      camera.position.set(CAM.x, CAM.y + (camera.position.y - CAM.y) * 0, CAM.z);
      if (myPose === 'float') camera.position.y += floatLift(time) * myPoseK; // (round 11: hovering, as in a battle)
      camera.lookAt(LOOK);
      fp.visible = true;
      camera.updateMatrixWorld(true);
      const sz = renderer.getSize(new THREE.Vector2());
      const iw = Math.round(sz.x * 0.42), ih = Math.round(sz.y * 0.42);
      renderer.setScissorTest(true);
      renderer.setViewport(sz.x - iw - 8, 8, iw, ih); renderer.setScissor(sz.x - iw - 8, 8, iw, ih);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, sz.x, sz.y);
      fp.visible = fpWas;
      camera.position.copy(pos); camera.quaternion.copy(quat);
    }
  }

  /** what a Deck Duel card does to its target, on impact */
  function cardEffect(to: Who, fx: SpellFx | undefined, at: THREE.Vector3) {
    const t = fighters.get(to);
    const now = performance.now();
    if (t && fx) { t.burnTint = undefined; t.frostTint = undefined; }
    if (fx === 'bolt') { lightning(t ? pointOf(to, 'head') : at); if (to === 'me') screenHit('190,230,255', 'bolt'); }
    if (fx === 'frost') { if (t) t.frostUntil = now + 1100; burst(at, 0xcff2ff, 30, 2.5, 0.16); if (to === 'me') screenHit('140,210,255', 'frost'); }
    if (fx === 'fire') { if (t) t.burnUntil = now + 1100; burst(at, 0xff7a2a, 36, 3.4, 0.24); if (to === 'me') screenHit('255,120,30', 'fire'); }
  }

  // ── 0.9.9.8.2: what your staff's spell does when it lands (every mode but Deck Duel, whose cards have their own) ──
  // 0.9.9.9.9.1: remade in staffhits.ts — every staff's hit in its own colours (Jade's fire is green), and the Void's
  // a black hole. The seasonal staffs do what their classic staff does.
  const hits = createHits({
    scene, camera, sparkTex, lite: () => lite, spark, burst,
    flash: (c, at, power, ms) => flashAt(c, at.clone().add(new THREE.Vector3(0, 1.2, 1)), power, ms), // (round 17)
  });
  // 0.9.9.9.9.9 (round 13): what a spell book casts - beams, a ball of earth or stone, a pillar from the sky
  const bookFx = createBookFx({ scene, camera, sparkTex, lite: () => lite, spark, burst, flash: (c, at, power, ms) => flashAt(c, at.clone().add(new THREE.Vector3(0, 0.6, 1)), power, ms), kick });
  const staffIdOf = (who: Who) => (who === 'me' ? staffSkin : fighters.get(who)?.staffId) ?? 'verdant';
  /** the colour a staff's spell flies in (its gem), as a CSS colour */
  const spellColour = (who: Who) => `#${new THREE.Color(staffOf(staffIdOf(who)).gem).getHexString()}`;
  /** the impact of a normal attack, after the caster's staff (not Deck Duel, not the dragon) */
  function staffImpact(from: Who, to: Who, at: THREE.Vector3, tilt?: number) {
    if (layout === 'deck' || from === 'boss') return;
    const def = staffOf(staffIdOf(from));
    const kind = def.base ?? def.id;
    if (def.book) { // (round 13: its spell is its own - here only what they feel)
      const c = new THREE.Color(def.gem);
      if (to === 'me') screenHit(`${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`, kind === 'earthtome' || kind === 'stonetome' ? 'leaf' : 'bolt');
      return;
    }
    const main = new THREE.Color(def.gem), tint = new THREE.Color(def.tint ?? def.gem);
    const t = fighters.get(to);
    const now = performance.now();
    const firstPerson = to === 'me' && fp.visible;
    const rgb = (c: THREE.Color) => `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
    const ground = t ? t.group.position.clone().setY(0) : new THREE.Vector3(at.x, 0, at.z);
    const chest = firstPerson ? at.clone().add(new THREE.Vector3(0, 0.2, 0)) : pointOf(to, 'chest');
    const height = t ? t.height * t.group.scale.y : 1.6;
    hits.impact(kind, { ground, chest, height, main, tint, seasonal: !!def.base, firstPerson, tilt }, lightning);
    // their body takes the colour of it a moment (burning, frozen) — the staff's colour
    const g = fxGen;
    if (t && kind === 'ember') { t.burnTint = def.base ? main.clone() : undefined; t.burnUntil = now + 1100; for (let k = 0; k < 4; k++) setTimeout(() => { if (g === fxGen) flames(t, main, 2); }, k * 90); }
    if (t && kind === 'tide') { t.frostTint = def.base ? tint.clone() : undefined; t.frostUntil = now + 1100; }
    if (to === 'me') screenHit(rgb(kind === 'tide' ? tint : main), kind === 'ember' ? 'fire' : kind === 'storm' ? 'bolt' : kind === 'tide' ? 'frost' : kind === 'void' ? 'rift' : 'leaf');
  }

  let myFury = 0;
  const api: ArenaApi = {
    setup,
    fury(who, k) { if (who === 'me') myFury = k; else { const f = fighters.get(who); if (f) f.fury = k; } },
    async prime(s) {
      // 0.9.9.9.7.3: the arena, its fighters, every shader and texture, drawn once off screen — while you study.
      // Built at the start of the battle, its first frames took a second each: the fly-in ran on into the battle
      // (counted in frames), your word wasn't on screen yet, and the AI was already casting.
      if (active) return false;
      // (round 9) the fighters' models first (built without them, the fighters were stand-ins, rebuilt when the models came
      // — often in the battle, every material compiled again there)
      const gen = ++primeGen;
      const GLB = new Set<string>(['goblin', 'knight', 'witch', 'wizard']);
      const kinds = [s.me.character, s.opp?.character, ...s.allies.map((a) => a.character)].filter((k): k is GlbKind => !!k && GLB.has(k));
      if (s.boss) kinds.push('dragon');
      await Promise.race([Promise.all([...[...new Set(kinds)].map((k) => loadModel(k)), loadEnvShapes()]), new Promise((r) => setTimeout(r, 6000))]); // (round 11: and the scanned rocks)
      if (active || gen !== primeGen) return false;
      setup(s);
      // (0.9.9.9.9.8 round 16, "without any lags or freezes": a frame drawn between the arena's build and its shaders, two
      // short pauses instead of one long one)
      await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 60); });
      if (active || gen !== primeGen) return false;
      // every shader compiled off the page's thread; then a spell of each kind, drawn once unseen (their shaders too), and
      // the arena set fresh for the battle
      warmUp(() => {
        if (active || gen !== primeGen) return;
        const self = fighters.get('self'); if (self) self.group.visible = true; // (round 12: drawn once now, so the finisher doesn't wait for its textures)
        try {
          drawFrame(); // (round 15: through the glow on High, as the battle is — not onto the screen)
          if (s.opp || s.boss) {
            const to: Who = s.opp ? 'opp' : 'boss';
            for (const fx of [undefined, 'bolt', 'frost', 'fire'] as const) { void api.cast('me', to, '火', { damage: 0, fx }).catch(() => {}); void api.cast(to, 'me', '水', { damage: 0, fx }).catch(() => {}); }
          }
        } catch { /* the first battle frames compile what's left */ }
        // the arena's own loop for a moment, unseen: the spells fly and land (their shaders compile now, not in the battle)
        warmingUp = true;
        const end = performance.now() + 1400;
        const loop = (t: number) => {
          if (active || gen !== primeGen) {
            // (0.9.9.9.9.9 round 14: the battle began meanwhile - you, drawn here for the finisher's sake, stood in the middle of it with
            // your back to yourself, and the warm-up's spells flew on)
            warmingUp = false;
            if (gen === primeGen) { const me = fighters.get('self'); if (me && !fin) me.group.visible = false; clearEffects(); }
            return;
          }
          try { frame(t); } catch { /* fine */ }
          cancelAnimationFrame(raf);
          if (t < end) { requestAnimationFrame(loop); return; }
          warmingUp = false;
          setup(s); // (the warm-up's spells and hits gone)
          try { drawFrame(); } catch { /* fine */ }
        };
        requestAnimationFrame(loop);
      });
      return true;
    },
    setActive(on) {
      if (on === active) return;
      active = on;
      // (0.9.9.9.9.9 round 14, the owner: "i got this funny bug where your model is in the center"): you, drawn in the study phase so the
      // finisher is quick, wait in the wings again before the first frame of the battle, however it began
      if (on && !fin) { const self = fighters.get('self'); if (self) self.group.visible = false; }
      canvas.classList.toggle('on', on);
      if (on && warmedFor !== current) warmUp(); // (round 9: not built in the study phase — compiled now, drawn when ready)
      if (on) { resize(); requestAnimationFrame(() => { if (active && (canvas.clientWidth !== lastW || canvas.clientHeight !== lastH)) resize(); }); last = performance.now(); perfReset(4000); raf = requestAnimationFrame(frame); }
      else { cancelAnimationFrame(raf); endFinisher(); }
    },
    async cast(from, to, kanji, o = {}) {
      const kind = o.kind ?? 'attack';
      const gen = fxGen; // (0.9.9.9.9.8 round 2: a cast from a battle that has ended goes no further)
      const friendly = from === 'me' || from.startsWith('ally:');
      // (0.9.9.9.9.1: a staff's spell flies in the staff's colour — it was violet for yours, red for theirs)
      const color = kind === 'heal' ? '#5dffa8' : kind === 'mana' ? '#ffd479' : o.fx === 'bolt' ? '#bfe6ff' : o.fx === 'frost' ? '#8fdcff' : o.fx === 'fire' ? '#ff8a3a' : layout !== 'deck' && from !== 'boss' ? spellColour(from) : friendly ? '#a98bff' : '#ff6b6b';
      const caster = fighters.get(from);
      if (caster) { caster.lungeUntil = performance.now() + 450; if (o.kind !== 'mana') caster.model?.smile?.(1.6); } // (round 8: a spell away — a smile)
      if (from === 'me') { channelShown = 0; channelLevel = 0; }
      if (kind !== 'attack') {
        if (from === 'me' && bookMe) { thrustAt = performance.now(); gemState = 'gone'; bookOf(staff)?.flare(); }
        else if (from === 'me' && gemState !== 'gone' && fp.visible) {
          // heal / mana: the gem lifts off the staff and flies into you, then it's used up
          thrustAt = performance.now(); gemState = 'gone';
          const g = new THREE.Mesh(staff.gem.geometry, staff.gemMat);
          const a0 = pointOf('me', 'staff'), a1 = pointOf('me', 'chest');
          const mid = a0.clone().lerp(a1, 0.5).add(new THREE.Vector3(0, 0.35, 0));
          g.position.copy(a0); g.scale.setScalar(1.3);
          scene.add(g);
          const t0 = performance.now();
          await new Promise<void>((done) => {
            const step = () => {
              const t = Math.min(1, (performance.now() - t0) / 520);
              const p = a0.clone().lerp(mid, t).lerp(mid.clone().lerp(a1, t), t);
              g.position.copy(p); g.rotation.y += 0.3; g.scale.setScalar(1.3 * (1 - t * 0.7));
              if (Math.random() < 0.8) spark(p.clone(), color, { size: rnd(0.03, 0.07), life: 0.35, opacity: 0.9 });
              if (t < 1) requestAnimationFrame(step); else { scene.remove(g); done(); }
            };
            step();
          });
          if (gen !== fxGen) return;
        }
        const at = pointOf(from);
        for (let i = 0; i < 30; i++) spark(at.clone().add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.8, 0.2), rnd(-0.3, 0.3))), color, { size: rnd(0.08, 0.2), vel: new THREE.Vector3(rnd(-0.2, 0.2), rnd(0.8, 1.8), 0), life: rnd(0.6, 1.1) });
        if (from === 'me') screenHit(kind === 'heal' ? '80,255,160' : '255,212,121');
        if (o.damage) float(from, `+${o.damage}`, color);
        return;
      }
      const start = pointOf(from, from === 'boss' ? 'mouth' : 'staff');
      const firstPerson = to === 'me' && fp.visible;
      // at you (first person): it lands low and to the side, under the question
      const chest = pointOf(to, 'chest');
      const end = firstPerson ? chest.clone().add(new THREE.Vector3(screenSpot(0.42, chest.z) - chest.x, -0.5, 0)) : chest;
      const size = (o.crit ? 1.5 : 1) * 1.15;
      const swordCast = layout !== 'deck' && from !== 'boss' && isSword(staffIdOf(from));
      if (from === 'me' && swordCast) swingNo = filming && typeof (window as { __kwSwing?: number }).__kwSwing === 'number' ? (window as unknown as { __kwSwing: number }).__kwSwing : (swingNo + 1 + Math.floor(Math.random() * 2)) % SWINGS.length; // (picked here: the wave needs its angle)
      // 0.9.9.9.9.9 (round 13): a spell book - its spell plays itself (bookfx.ts); the flight is only the time until it lands
      const bookId = layout !== 'deck' && !o.fx && from !== 'boss' && isBook(staffIdOf(from)) ? staffIdOf(from) : null;
      const flight = fly(start, end, kanji, color, size, bookId ? BOOK_LANDS[bookId] : 0.85, firstPerson, swordCast, from === 'me' && swordCast ? SWINGS[swingNo].tilt : undefined,
        from === 'me' && swordCast ? () => pointOf('me', 'staff') : undefined, from === 'me' && swordCast ? SWING_MS * SW_END * 0.0009 : 0); // (it leaves the blade near the end of the cut)
      flights[flights.length - 1].target = to;
      if (bookId) {
        const fl = flights[flights.length - 1], t = fighters.get(to), by = fighters.get(from);
        fl.unseen = true; fl.sprite.visible = false;
        if (from === 'me') bookOf(staff)?.flare(); else bookOf(by?.model?.staff)?.flare();
        if (t) t.spellUntil = performance.now() + BOOK_LANDS[bookId] * 1000 + 500;
        if (by) by.lungeUntil = performance.now() + (BOOK_LANDS[bookId] > 0.5 ? 900 : 620); // (the arm held out longer)
        bookFx.cast({
          id: bookId, from: () => pointOf(from, 'staff'), chest: end, height: t ? t.height * t.group.scale.y : 1.6, crit: !!o.crit, firstPerson,
          ground: t ? t.group.position.clone().setY(0) : new THREE.Vector3(end.x, 0, end.z),
          cover: (hidden) => { const b = t?.model?.root ?? t?.dragon?.root ?? t?.sprite; if (b) b.visible = !hidden; },
        });
      }
      const waveTilt = swordCast ? flights[flights.length - 1].tilt : undefined; // (0.9.9.9.9.8: the hit cuts along the wave)
      if (from === 'me') {
        // your staff thrusts and its gem launches forward with the spell; a new one builds up when you next write
        // (0.9.9.9.9.5: a sword slashes — a different one from last time — and its light leaves as the wave)
        thrustAt = performance.now(); gemState = 'gone';
        if (!bookMe) {
          const g = new THREE.Mesh(staff.gem.geometry, staff.gemMat); g.scale.setScalar(1.5); g.position.copy(start);
          scene.add(g);
          flights[flights.length - 1].gem = g;
        }
      }
      await flight;
      if (gen !== fxGen) return;
      // (at you: a small burst at the side — the red screen flash says you were hit)
      if (firstPerson) burst(end, color, o.crit ? 14 : 8, o.crit ? 1.6 : 1.1, 0.12); else burst(end, color, o.crit ? 46 : 28, o.crit ? 4.4 : 3.2, 0.2);
      const t = fighters.get(to);
      if (t) t.hurtUntil = performance.now() + (fin ? 150 : 450); // (the finisher: a flash of it, they're seen from near)
      if (t && to !== 'me' && (o.kind ?? 'attack') === 'attack') react(t, start, o.crit ? 1.5 : myFlame && from === 'me' ? 1.25 : 1); // (0.9.9.9.7)
      cardEffect(to, o.fx, end);
      if (!o.fx) staffImpact(from, to, end, waveTilt);
      if (to === 'me') { if (!o.fx && (layout === 'deck' || from === 'boss')) screenHit(); kick(o.crit ? 0.16 : 0.09); }
      else kick(o.crit ? 0.07 : 0.035);
      if (o.damage) float(to, `−${o.damage}${o.crit ? '!' : ''}`, to === 'me' ? '#ff6b81' : o.crit ? '#ff9a3a' : '#ffd479');
    },
    fizzle(who) {
      const at = pointOf(who, who === 'boss' ? 'head' : 'staff');
      if (who !== 'me') for (let i = 0; i < 14; i++) spark(at, 0x9a9aa8, { size: rnd(0.1, 0.25), vel: new THREE.Vector3(rnd(-0.6, 0.6), rnd(0.3, 1), rnd(-0.3, 0.3)), life: 0.8, opacity: 0.6 });
      if (who === 'me') {
        channelShown = 0; channelLevel = 0; // (0.9.9.9.9.5: both — it crept back to the old level, and a sword shook on)
        // a miss shatters your gem: it's gone until you start writing / typing again
        if (gemState !== 'gone' && fp.visible) {
          staff.gem.getWorldPosition(tmp);
          for (let i = 0; i < 16; i++) spark(tmp.clone(), Math.random() < 0.5 ? staff.color : 0x9a9aa8, { size: rnd(0.02, 0.05), vel: new THREE.Vector3(rnd(-0.8, 0.8), rnd(-0.2, 0.9), rnd(-0.5, 0.5)), life: rnd(0.4, 0.7), gravity: -2.5 });
        }
        gemState = 'gone'; bookOf(staff)?.shatter();
      } else bookOf(fighters.get(who)?.model?.staff)?.shatter();
    },
    finisher(from, to, kanji, o = {}) {
      const a: Who = from === 'me' ? 'self' : from, b: Who = to === 'me' ? 'self' : to;
      const A = fighters.get(a), B = fighters.get(b);
      if (opts.preview || !cinemaOn || !active || fin || layout === 'deck' || !A?.model || !A.glb || !B?.glb) return null;
      A.group.visible = true; B.group.visible = true;
      const book = isBook(staffIdOf(a === 'self' ? 'me' : a)), castAt = FIN.cast + (book ? 0.65 : 0), slow = book ? castAt - FIN.cast + Math.max(0, BOOK_LANDS[staffIdOf(a === 'self' ? 'me' : a)] - 0.85) : 0;
      fin = { winner: a, victim: b, t0: performance.now(), landed: false, charge: 0, big: b === 'boss', castAt, go: null };
      cine = { kind: 'finisher', t: 0 };
      A.model.smile?.(5);
      // (the scene opens on their face with a cut: whatever the arms were at - a combo pose, the cast before, a hit - is over;
      // easing out of it, an arm was before the face)
      A.poseK = 0; A.lungeUntil = 0; A.hitAt = -1e9;
      if (from === 'me') A.flame = myFlame ? myFlame.clone() : null; // (in your combo's flames, if you are)
      if (!finBars) {
        finBars = document.createElement('div');
        finBars.className = 'fin-bars'; finBars.setAttribute('aria-hidden', 'true');
        finBars.append(document.createElement('i'), document.createElement('i'));
        canvas.after(finBars);
      }
      finBars.hidden = false;
      document.body.classList.add('finisher'); // (the battle's bars and words step aside)
      const gen = fxGen;
      const hit = new Promise<void>((done) => {
        fin!.go = () => { // (round 14: counted by the frames, so that a paused replay holds it too)
          if (gen !== fxGen) return;
          void api.cast(a, b, kanji, o).then(() => {
            if (gen !== fxGen || !fin) return;
            fin.landed = true; kick(0.13);
            done();
            setTimeout(() => { if (gen === fxGen) api.ko(b); }, 110);
          });
        };
      });
      return { hit, ms: ((fin.big ? FIN.bigEnd : FIN.end) + slow) * 1000, castIn: castAt * 1000 };
    },
    ko(who) {
      // (round 12: in the finisher they fall when its spell lands, not when the server says it's over)
      if (fin && (who === 'me' || (who === fin.victim && !fin.landed))) { if (who === 'me') { meDown = true; myFlame = null; } return; }
      // 0.9.9.6: the finishing spell lands first, then they fall (the KO came in while it was still flying)
      if (flights.some((fl) => fl.target === who) && !koWait.has(who)) {
        koWait.add(who);
        const t0 = performance.now(), g = koGen;
        const wait = () => {
          if (g !== koGen) return;
          if (flights.some((fl) => fl.target === who) && performance.now() - t0 < 2500) { setTimeout(wait, 60); return; }
          setTimeout(() => { if (g !== koGen) return; koWait.delete(who); api.ko(who); }, 120);
        };
        wait();
        return;
      }
      if (koWait.has(who)) return;
      if (who === 'me') {
        // you're down: your staff falls out of your hand
        if (meDown) return;
        meDown = true; myFlame = null;
        staff.gem.getWorldPosition(tmp);
        burst(tmp.clone(), 0x9a9aa8, 18, 1.6, 0.1);
        fp.visible = false;
        return;
      }
      const f = fighters.get(who);
      if (!f || f.ko) return;
      f.ko = true;
      { const b = bookOf(f.model?.staff); if (b) b.circle.visible = false; } // (round 13)
      // 0.9.9.9.6.9: you won — the camera walks round them
      if ((who === 'opp' || who === 'boss') && !meDown && !fin) {
        const d = camera.position.clone().sub(f.group.position);
        startCine({ kind: 'victory', t: 0, who, a0: Math.atan2(d.x, d.z) });
      }
      f.flame = null;
      (f.aura.material as THREE.SpriteMaterial).opacity = 0;
      const start = performance.now();
      // 0.9.9.9.7.3: what the last frames left on them — they're knocked out by a hit, mid-reaction (bent back, rocked
      // on their heels, a step off), maybe mid-cast or in their combo pose. The frame loop stops moving a fallen
      // fighter, so all that stayed frozen under the kneel (it went down leaning far back): it eases out as they kneel.
      const m = f.model;
      const was = m ? { rx: m.root.rotation.x, rz: m.root.rotation.z, px: m.root.position.x, pz: m.root.position.z, bx: m.body.rotation.x, by: m.body.rotation.y, bodyY: m.body.position.y, sx: m.staffPivot.rotation.x, pose: f.poseK } : null;
      const fall = () => {
        const t = Math.min(1, (performance.now() - start) / 700);
        const e = t * t;
        // 0.9.9.9.5.5: the rigged ones go down on one knee (a little give at the end); the dragon lies down on its stomach
        const t2 = Math.min(1, (performance.now() - start) / 900);
        const k = t2 < 0.8 ? 1 - (1 - t2 / 0.8) ** 3 : 1 + Math.sin(((t2 - 0.8) / 0.2) * Math.PI) * 0.04;
        if (m?.kneel && was) {
          const r = 1 - Math.min(1, k); // (1 → 0: the leftovers go)
          m.root.rotation.x = was.rx * r; m.root.rotation.z = was.rz * r; m.root.position.x = was.px * r; m.root.position.z = was.pz * r;
          m.body.rotation.x = was.bx * r; m.body.rotation.y = was.by * r; m.body.position.y = was.bodyY * r;
          m.staffPivot.rotation.x = was.sx * r;
          applyPose(m, f.pose, was.pose * r, time); // (the legs back to standing first — the kneel bends them)
          m.flinch?.(0); // (the chest straight again — the kneel sets the spine and the neck itself)
          m.kneel(k); m.groundFix?.();
        }
        // (the older models: fall over sideways and lie on the ground)
        else if (f.model) { f.model.root.rotation.z = (Math.PI / 2) * e; f.model.root.position.y = 0.24 * e; }
        else if (f.dragon) f.dragon.ko(1 - (1 - Math.min(1, (performance.now() - start) / 1400)) ** 2);
        else if (f.spriteMat) { f.spriteMat.rotation = (Math.PI / 2) * t * -1; f.spriteMat.opacity = 1 - t * 0.6; }
        if (t < 1 || (t2 < 1 && f.model?.kneel) || (f.dragon && performance.now() - start < 1400)) requestAnimationFrame(fall);
      };
      fall();
      burst(pointOf(who), 0xffffff, 40, 3, 0.25);
    },
    onfire(who, on, color) {
      if (who === 'me') {
        myFlame = on && !meDown ? new THREE.Color(color ?? '#6ee7ff') : null;
        if (myFlame) setFireColor(myFlame);
        return;
      }
      const f = fighters.get(who);
      if (f) f.flame = on ? new THREE.Color(color ?? '#6ee7ff') : null;
      if (f?.model?.eyes) f.model.eyes.visible = on; // their eyes glow in the character's colour
    },
    setPose(who, pose) {
      const p = isPose(pose) ? pose : 'none';
      // 0.9.9.9.9.8 (round 14): held in a pose, the new one waits for it to ease out (the frame loop swaps them); back to
      // the one held, it simply comes back
      if (who === 'me') {
        if (p === myPose) myPoseNext = null;
        else if (myPose !== 'none' && myPoseK > 0.03) myPoseNext = p;
        else { myPose = p; myPoseNext = null; }
        return;
      }
      const f = fighters.get(who);
      if (!f) return;
      if (p === f.pose) f.poseNext = undefined;
      else if (f.pose !== 'none' && f.poseK > 0.03) f.poseNext = p;
      else { f.pose = p; f.poseNext = undefined; }
    },
    focusOpp(on) { focusOn = on; fp.visible = !on; },
    spin(on) { if (spinning && !on) placeFighters(); spinning = on; },
    orbit(on) { if (on && !orbiting) orbitT = 0; orbiting = on; },
    setInset(on) { inset = on; },
    snapshot() {
      snapWant?.(null);
      return new Promise<Blob | null>((ok) => { snapWant = ok; setTimeout(() => { if (snapWant === ok) { snapWant = null; ok(null); } }, 3000); });
    },
    prewarm(ids, time) {
      if (!opts.preview) return;
      const todo = ids.filter((id) => !envCache.has(`${id}-${time}-${lite}`));
      const idle = (cb: () => void) => ((globalThis as unknown as { requestIdleCallback?: (f: () => void, o?: object) => number }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)))(cb, { timeout: 2000 });
      const next = () => {
        const id = todo.shift();
        if (!id) return;
        const k = `${id}-${time}-${lite}`;
        if (!envCache.has(k)) { try { const e = buildEnv(id, time, lite); if (e) envCache.set(k, e); } catch { /* skip it */ } }
        idle(next);
      };
      idle(next);
    },
    setBackground(key, time, svg) {
      if (!current) return;
      current = { ...current, bgKey: key, time, bgSvg: svg };
      applyBackground(current);
    },
    flashEyes(who) {
      const f = fighters.get(who);
      if (!f?.model?.eyes) return;
      f.model.eyes.visible = true;
      f.eyesFlashUntil = performance.now() + 1400;
    },
    channel(level) { channelLevel = Math.max(0, Math.min(1, level)); },
    twitch() {
      wantGem();
      twitchAmp = 0.35;
      twitchTarget.set(rnd(-0.35, 0.25), rnd(-0.25, 0.25), rnd(-0.3, 0.3));
      if (Math.random() < 0.6 && gemState === 'ready') { staff.gem.getWorldPosition(tmp); spark(tmp.clone(), staff.color.clone().lerp(new THREE.Color(0xffffff), 0.5), { size: rnd(0.04, 0.09), vel: new THREE.Vector3(rnd(-0.6, 0.6), rnd(0.2, 0.9), rnd(-0.3, 0.3)), life: 0.5 }); }
    },
    thrust() {
      if (bookMe) return; // (round 13: the palm goes forward with the spell itself)
      thrustAt = performance.now();
      staff.gem.getWorldPosition(tmp);
      burst(tmp.clone(), staff.color, 18, 1.6, 0.08);
    },
    oppChannel(on) { oppChannelOn = on; },
    typing(who, on) { const f = fighters.get(who); if (f) f.typing = on; },
    inhale(on) { inhaling = on; },
    tremble(seconds) { trembleFor = seconds * 1000; trembleUntil = performance.now() + trembleFor; },
    breath(victims, damage) {
      inhaling = false;
      dragonBreathUntil = performance.now() + 1300;
      const g = fxGen;
      // 0.9.9.9.9.5: one wide fan over the whole party, centred on it, sweeping from side to side (it went at each victim
      // in turn — with two teammates on the left, the fire leaned left)
      const targets = (victims.length ? victims : ['me' as Who]).map((v) => pointOf(v));
      const centre = targets.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / targets.length);
      const span = Math.max(3, ...targets.map((p) => Math.abs(p.x - centre.x) * 2 + 1.5));
      for (let i = 0; i < 160; i++) {
        setTimeout(() => {
          if (g !== fxGen) return;
          const mo = pointOf('boss', 'mouth'); // (from the jaws, wherever the head is now)
          const sweep = Math.sin((i / 160) * Math.PI * 2.5) * 0.5; // (left to right and back)
          const target = centre.clone().add(new THREE.Vector3(sweep * span + rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-0.4, 0.4)));
          const v = target.sub(mo).normalize().multiplyScalar(rnd(7, 11));
          spark(mo, Math.random() < 0.4 ? 0xffd25a : 0xff5a1a, { size: rnd(0.3, 0.7), vel: v, life: rnd(0.6, 0.9), grow: 1.2 });
        }, i * 5);
      }
      setTimeout(() => {
        if (g !== fxGen) return;
        const bossAt = fighters.get('boss')?.group.position ?? null;
        for (const v of victims) { const f = fighters.get(v); if (f) { f.hurtUntil = performance.now() + 500; f.burnUntil = performance.now() + 900; if (v !== 'me') react(f, bossAt, 1.2); } float(v, `−${damage}`, '#ff9a3a'); }
        if (victims.includes('me')) { screenHit('255,120,30'); kick(0.16); }
      }, 450);
    },
    claw(victim, damage) {
      const b = fighters.get('boss');
      if (b) b.lungeUntil = performance.now() + 450;
      const g = fxGen;
      setTimeout(() => {
        if (g !== fxGen) return;
        const f = fighters.get(victim);
        if (f) f.hurtUntil = performance.now() + 450;
        if (f && victim !== 'me') react(f, fighters.get('boss')?.group.position ?? null, 1.3); // (0.9.9.9.7)
        if (victim === 'me') { screenHit('255,40,60', 'claw'); kick(0.13); }
        float(victim, `−${damage}`, '#ff6b81');
      }, 200);
    },
    float,
    look(who, yaw, pitch) {
      const f = fighters.get(who);
      if (!f || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
      f.look.yaw = Math.max(-LOOK_YAW, Math.min(LOOK_YAW, yaw)); f.look.pitch = Math.max(-LOOK_PITCH, Math.min(LOOK_PITCH, pitch)); f.look.at = performance.now();
    },
    setLite(on) {
      const changed = lite !== on;
      if (!on) { softRes = false; lowRes = false; perfReset(4000); } // (round 14: picked High again: in full)
      lite = on;
      // the arena again, with less in it — only the arena (0.9.9.9.9.8 round 2: it was the whole setup, so a battle that
      // dropped to Lite by itself in its first seconds started its fly-in over, stood the fallen back up and dropped
      // the spells in the air)
      if (changed && env && current) { bgKey = ''; applyBackground(current); }
      renderer.setPixelRatio(pixelRatio());
      applyLook();
      grass.count = on ? 900 : GRASS;
      moteGeo.setDrawRange(0, on ? 90 : MOTES);
      resize();
      // (0.9.9.9.9.9 round 14) in a battle: the other look's shaders built in the background, the painting showing meanwhile
      if (changed && active && current) warmUp();
    },
    dispose() {
      api.setActive(false);
      ro?.disconnect();
      removeEventListener('pointermove', onMove);
      removeEventListener('deviceorientation', onOrient); removeEventListener('touchend', askTilt);
      removeEventListener('resize', resize);
      overlay.remove();
      if (env) { env.dispose(); env = null; }
      for (const m of new Set(keepers.values())) m.dispose(); keepers.clear(); // (round 13: the shaders kept go with the arena)
      for (const s of [...sparkPool.glow, ...sparkPool.solid]) (s.material as THREE.Material).dispose(); // (round 5)
      sparkPool.glow.length = 0; sparkPool.solid.length = 0;
      pmrem?.dispose(); pmrem = null; // (round 16)
      renderer.dispose();
    },
  };
  if (lite) api.setLite(true);
  if (location.search.includes('debug3d')) (globalThis as unknown as { __arenaDbg: unknown }).__arenaDbg = { get staff() { return staff; }, get gemState() { return gemState; }, /** 0.9.9.9.7.3: the camera shot now (screenshots) */ get cine() { return cine ? { kind: cine.kind, t: cine.t, w: cineW } : null; },
    /** 0.9.9.9.7.3: hold a fighter at `ms` into a hit's reaction (null lets go) — screenshots of a moment */
    /** 0.9.9.9.9.7 (round 6): your sword's swing `n` at `u` (0..1) of the way through — with a frozen clock, a picture of a moment */
    swingAt: (n: number, u: number) => { swingNo = n; thrustAt = performance.now() - u * SWING_MS; },
    /** 0.9.9.9.9.8: the weather by hand (frame-rate checks: rain, storm, snow…) */
    weatherNow: (w: string) => setWeather(w),
    holdHit: (who: string | null, ms = 0, leg = 0) => { heldHit = who ? { who, ms } : null; const f = who ? fighters.get(who as Who) : undefined; if (f) { f.hitPow = 1; f.hitLeg = leg; f.hitDir.set(0, 0, -1); } }, scene, camera, renderer, setStaff: (who: Who, id: string) => { if (who === 'me') setStaffSkin(id); else { const f = fighters.get(who); if (f) f.staffId = id; } } };
  resize();
  // compile every shader now (while you're in the menu), not in the first second of your first battle
  try { renderer.compile(scene, camera); } catch { /* fine — compiled on first draw */ }
  if (filming) (window as unknown as { __kwArena?: ArenaApi }).__kwArena = api; // (0.9.9.9.9.5: filming / testing: the arena by hand)
  return api;
}

// The bundle is loaded with a <script> tag; main.ts picks this up.
(globalThis as unknown as { KWArena3D: typeof createArena }).KWArena3D = createArena;
(globalThis as unknown as { KWStaffPreview: typeof createStaffPreview }).KWStaffPreview = createStaffPreview;
