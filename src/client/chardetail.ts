// 0.9.9.9.9.8 (round 11, the owner: "higher-quality 3D models: the characters and dragon"): the characters' and the dragon's
// surfaces get a fine relief of their own on High (as the arenas' stone and wood do): cloth a weave, leather a grain,
// metal brushed lines, the dragon its scales. Four small seamless patterns drawn once here; laid on each surface in the
// model's own (bind-pose) space, so the pattern moves with the body instead of sliding over it as it walks. Skin and faces
// stay smooth. On Lite nothing is added (glbchars: setCharDetail).
import * as THREE from 'three';

export type CharSurface = 'cloth' | 'leather' | 'metal' | 'scale' | 'none';
const N = 256;

/** a periodic value noise (it tiles every `p` cells) */
function pnoise(x: number, y: number, p: number, seed: number) {
  const h = (i: number, j: number) => {
    const a = (((i % p) + p) % p) * 374761393 + (((j % p) + p) % p) * 668265263 + seed * 2246822519;
    let t = (a ^ (a >>> 13)) * 1274126177;
    t ^= t >>> 16;
    return ((t >>> 0) % 10000) / 10000;
  };
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number, p: number, seed: number) => {
  let v = 0, amp = 0.5, f = 1;
  for (let o = 0; o < 4; o++) { v += amp * pnoise(x * f, y * f, p * f, seed + o); amp *= 0.5; f *= 2; }
  return v / 0.9375;
};

let textures: [THREE.DataTexture, THREE.DataTexture] | null = null;
/** [0]: weave (r), leather (g), brushed metal (b); [1]: scales (r) */
function patterns(): [THREE.DataTexture, THREE.DataTexture] {
  if (textures) return textures;
  const a = new Uint8Array(N * N * 4), s = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    // a plain weave: threads 16 to the tile each way, over and under in turn, with a little fibre
    const tu = u * 16, tv = v * 16, over = (Math.floor(tu) + Math.floor(tv)) % 2;
    const warp = Math.sin(Math.PI * (tv % 1)), weft = Math.sin(Math.PI * (tu % 1));
    const weave = 0.25 + 0.6 * (over ? warp * (0.6 + 0.4 * Math.sin(Math.PI * (tu % 1))) : weft * (0.6 + 0.4 * Math.sin(Math.PI * (tv % 1)))) + 0.15 * pnoise(u * 64, v * 64, 64, 3);
    // leather: pebbled grain with fine creases
    const g = fbm(u * 24, v * 24, 24, 7), crease = Math.abs(fbm(u * 6, v * 6, 6, 11) - 0.5) * 2;
    const leather = 0.65 * g + 0.35 * Math.min(1, crease * 3);
    // brushed metal: long fine streaks one way
    const brushed = 0.5 + 0.35 * (pnoise(u * 4, v * 128, 4, 5) - 0.5) * 2 * 0.8 + 0.15 * (pnoise(u * 2, v * 256, 2, 9) - 0.5);
    a[i] = Math.round(255 * Math.max(0, Math.min(1, weave)));
    a[i + 1] = Math.round(255 * Math.max(0, Math.min(1, leather)));
    a[i + 2] = Math.round(255 * Math.max(0, Math.min(1, brushed)));
    a[i + 3] = 255;
    // scales: rows of rounded scales, each row half a scale over, overlapping downwards (8 to the tile)
    const sr = v * 8, row = Math.floor(sr), su = u * 8 + (row % 2) * 0.5;
    const cx = Math.floor(su) + 0.5, dx = su - cx, dy = sr - row - 0.15;
    const d = Math.sqrt(dx * dx + dy * dy * 1.4);
    const scale = Math.max(0, 1 - d * 1.6) ** 0.6 * (0.85 + 0.15 * pnoise(u * 32, v * 32, 32, 13));
    s[i] = s[i + 1] = s[i + 2] = Math.round(255 * Math.max(0, Math.min(1, 0.15 + 0.85 * scale)));
    s[i + 3] = 255;
  }
  const make = (data: Uint8Array<ArrayBuffer>) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.colorSpace = THREE.NoColorSpace; // (heights, not colours)
    t.needsUpdate = true;
    return t;
  };
  textures = [make(a), make(s)];
  return textures;
}

/** which surface a model's material is, by its name */
export function surfaceOf(name: string): CharSurface {
  if (/^(Cloak|CloakInner|Tunic|TunicDark|Hat|HatUnder|Dress|DressPanel|Robe|RobeInner|RobeTrim|Underskirt|Scarf|ScarfDark|Shorts|Loin|Cloth|ClothDark|Sash|SashDark|Under)$/.test(name)) return 'cloth';
  if (/^(Belt|BeltDark|BeltWrap|Boots|Leather|LeatherDark|Strap|Scabbard|Grip|HatBand|Belly|BellyDark|Membrane|MembraneDark)$/.test(name)) return 'leather';
  if (/^(Gold|Moon|Metal|Plate|PlateDark|Horn|Claw|Spine)$/.test(name)) return 'metal';
  if (/^(Scale|ScaleDark|ScaleLight)$/.test(name)) return 'scale';
  return 'none';
}
/** per surface: the pattern, its channel, tiles per metre (of the model's own units), how much colour and light follow it */
const LOOK: Record<Exclude<CharSurface, 'none'>, { tex: 0 | 1; ch: string; scale: number; albedo: number; bump: number }> = {
  cloth: { tex: 0, ch: 'r', scale: 7.5, albedo: 0.07, bump: 0.4 }, // (a fine linen: coarser, the robes looked quilted)
  leather: { tex: 0, ch: 'g', scale: 3.5, albedo: 0.22, bump: 1.1 },
  metal: { tex: 0, ch: 'b', scale: 1.6, albedo: 0.12, bump: 0.5 },
  scale: { tex: 1, ch: 'r', scale: 1.8, albedo: 0.35, bump: 1.6 },
};

/**
 * the shader additions for one material: the relief (if `surface` isn't 'none') — and the rim light every model has.
 * Returns the program cache key.
 */
export function patchCharMaterial(m: THREE.MeshStandardMaterial, surface: CharSurface, rim: { color: THREE.Color; k: number }) {
  const look = surface === 'none' ? null : LOOK[surface];
  m.onBeforeCompile = (sh) => {
    sh.uniforms.kwRimColor = { value: rim.color };
    sh.uniforms.kwRimK = { value: rim.k };
    let frag = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 kwRimColor;\nuniform float kwRimK;');
    if (look) {
      sh.uniforms.kwDetail = { value: patterns()[look.tex] };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vKwObj;\nvarying vec3 vKwON;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvKwON = objectNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKwObj = transformed;');
      frag = frag
        .replace('#include <common>', `#include <common>
uniform sampler2D kwDetail; varying vec3 vKwObj; varying vec3 vKwON;
vec3 kwPerturb(vec3 sp, vec3 sn, vec2 dh, float fd) {
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp));
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;
  return normalize(abs(det) * sn - sign(det) * (dh.x * r1 + dh.y * r2));
}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 kwW = pow(abs(normalize(vKwON)), vec3(4.0)); kwW /= (kwW.x + kwW.y + kwW.z + 1e-5);
vec3 kwP = vKwObj * ${look.scale.toFixed(3)};
float kwH = texture2D(kwDetail, kwP.zy).${look.ch} * kwW.x + texture2D(kwDetail, kwP.xz).${look.ch} * kwW.y + texture2D(kwDetail, kwP.xy).${look.ch} * kwW.z;
diffuseColor.rgb *= 1.0 + (kwH - 0.5) * ${(2 * look.albedo).toFixed(3)};`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = kwPerturb(-vViewPosition, normal, vec2(dFdx(kwH), dFdy(kwH)) * ${look.bump.toFixed(3)}, faceDirection);`);
    }
    sh.fragmentShader = frag.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float kwRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += kwRimColor * kwRim * kwRimK; }');
  };
  m.customProgramCacheKey = () => `kw-rim-${surface}`;
}
