// 0.9.9.9.9.9 (round 14): `npx tsx scripts/chest-room.mts <out folder>` packs what Blender made (scripts/chest/*.py) for the game:
//   public/models/chest.glb, chest-room.glb              the two models, their numbers as 16 bits, in the order a graphics card likes
//   public/textures/chest-room{,-low}.webp               the room in its own light (4096, phones 2048)
//   public/textures/chest-glow{,-low}.webp               the room in the open chest's light, white (2048, phones 1024): tinted in the game
//   public/textures/chest-skin.webp, chest-orm.webp      the chest's colour; its shade, roughness and metal (red, green, blue)
//   public/textures/chest-env.webp                       what its gold mirrors
//   src/client/chestlights.ts                            where the candles burn
// The whole way: blender -b -P scripts/chest/chest.py -- <out> bake; …/room.py -- <out> bake 4096 256; …/room.py -- <out> env;
// …/pack.py -- <out>; then this. Needs the installed Chrome (it writes WebP).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { MeshoptEncoder } from 'meshoptimizer';

const OUT = process.argv[2];
if (!OUT) { console.error('Where did Blender write? npx tsx scripts/chest-room.mts <out folder>'); process.exit(1); }
await MeshoptEncoder.ready;

// ── the models ──
interface Acc { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; min?: number[]; max?: number[] }
type Json = { accessors: Acc[]; bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[]; meshes: { name?: string; primitives: { attributes: Record<string, number>; indices: number; material?: number }[] }[]; nodes: { name?: string; mesh?: number; translation?: number[] }[]; materials?: { name: string }[] };
function read(file: string) {
  const b = readFileSync(file), len = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + len).toString('utf8')) as Json, bin = b.subarray(28 + len);
  const get = (i: number) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type]!, size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType]!, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? n * size;
    const out = a.componentType === 5126 ? new Float32Array(a.count * n) : new Uint32Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const p = at + k * step + c * size; out[k * n + c] = a.componentType === 5126 ? bin.readFloatLE(p) : size === 4 ? bin.readUInt32LE(p) : size === 2 ? bin.readUInt16LE(p) : bin[p]; }
    return out;
  };
  return { json, get };
}
function write(src: string, dst: string, normals: boolean) {
  const { json, get } = read(src);
  const chunks: Buffer[] = []; let at = 0;
  const views: object[] = [], accs: object[] = [], meshes: object[] = [], nodes: object[] = [];
  const put = (a: Uint16Array | Int16Array | Uint32Array, stride: number, target: number) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); views.push({ buffer: 0, byteOffset: at, byteLength: b.length, ...(stride ? { byteStride: stride } : {}), target }); chunks.push(b); at += b.length; const pad = (4 - (at % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } return views.length - 1; };
  let tris = 0, verts = 0;
  for (const nd of json.nodes) {
    if (nd.mesh == null) continue;
    const prims: object[] = [];
    // (one box for the whole node: its parts must meet to the last bit)
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of json.meshes[nd.mesh].primitives) { const v = get(p.attributes.POSITION); for (let i = 0; i < v.length; i++) { lo[i % 3] = Math.min(lo[i % 3], v[i]); hi[i % 3] = Math.max(hi[i % 3], v[i]); } }
    const mid = lo.map((x, i) => (x + hi[i]) / 2), half = Math.max(...hi.map((x, i) => (x - lo[i]) / 2));
    for (const p of json.meshes[nd.mesh].primitives) {
      const pos = get(p.attributes.POSITION) as Float32Array, uv = get(p.attributes.TEXCOORD_0) as Float32Array, nor = normals ? get(p.attributes.NORMAL) as Float32Array : null;
      const idx = new Uint32Array(get(p.indices));
      const [map, n] = MeshoptEncoder.reorderMesh(idx, true, false);
      const P = new Int16Array(n * 4), U = new Uint16Array(n * 2), N = new Int16Array(nor ? n * 4 : 0);
      map.forEach((to, from) => {
        if (to === 0xffffffff) return;
        for (let c = 0; c < 3; c++) P[to * 4 + c] = Math.round(((pos[from * 3 + c] - mid[c]) / half) * 32767);
        for (let c = 0; c < 2; c++) U[to * 2 + c] = Math.round(Math.min(1, Math.max(0, uv[from * 2 + c])) * 65535);
        if (nor) for (let c = 0; c < 3; c++) N[to * 4 + c] = Math.round(nor[from * 3 + c] * 32767);
      });
      const min = [32767, 32767, 32767], max = [-32767, -32767, -32767];
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], P[i * 4 + c]); max[c] = Math.max(max[c], P[i * 4 + c]); }
      const A = (o: object) => { accs.push(o); return accs.length - 1; };
      const attributes: Record<string, number> = {
        POSITION: A({ bufferView: put(P, 8, 34962), componentType: 5122, normalized: true, count: n, type: 'VEC3', min, max }),
        TEXCOORD_0: A({ bufferView: put(U, 4, 34962), componentType: 5123, normalized: true, count: n, type: 'VEC2' }),
      };
      if (nor) attributes.NORMAL = A({ bufferView: put(N, 8, 34962), componentType: 5122, normalized: true, count: n, type: 'VEC3' });
      const small = n < 65536;
      prims.push({ attributes, indices: A({ bufferView: put(small ? new Uint16Array(idx) : idx, 0, 34963), componentType: small ? 5123 : 5125, count: idx.length, type: 'SCALAR' }), ...(p.material != null && json.materials ? { material: p.material } : {}) });
      tris += idx.length / 3; verts += n;
    }
    const t = nd.translation ?? [0, 0, 0];
    // (the node keeps its place - the lid turns about it; what was measured goes into a child)
    meshes.push({ name: nd.name, primitives: prims });
    nodes.push({ name: nd.name, translation: t, children: [nodes.length + 1] }, { name: `${nd.name}_m`, mesh: meshes.length - 1, translation: mid, scale: [half, half, half] });
  }
  const roots = nodes.map((_, i) => i).filter((i) => i % 2 === 0);
  const out = { asset: { version: '2.0', generator: 'Kanji Wizards scripts/chest-room.mts' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: roots }], nodes, meshes, accessors: accs, bufferViews: views, buffers: [{ byteLength: at }], ...(json.materials ? { materials: json.materials.map((m) => ({ name: m.name })) } : {}) };
  let js = Buffer.from(JSON.stringify(out)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + at, 8); head.writeUInt32LE(js.length, 12); head.write('JSON', 16);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(at, 0); bh.write('BIN\0', 4);
  writeFileSync(dst, Buffer.concat([head, js, bh, ...chunks]));
  console.log(dst, `${Math.round((28 + js.length + at) / 1024)} KB, ${tris} triangles, ${verts} points`);
}
write(`${OUT}/chest-raw.glb`, 'public/models/chest.glb', true);
write(`${OUT}/room-raw.glb`, 'public/models/chest-room.glb', false);

// ── the pictures ──
const br = await chromium.launch({ channel: 'chrome' });
const page = await br.newPage();
await page.goto('about:blank');
/** one picture, or three grey ones as the red, green and blue of one */
async function webp(files: string[], dst: string, size: number, q: number, high = size) {
  const urls = files.map((f) => `data:image/png;base64,${readFileSync(`${OUT}/${f}`).toString('base64')}`);
  const url = await page.evaluate(`(async () => {
    const urls = ${JSON.stringify(urls)}, W = ${size}, H = ${high};
    const ims = await Promise.all(urls.map(async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: W, resizeHeight: H, resizeQuality: 'high' })));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(ims[0], 0, 0);
    if (ims.length === 3) {
      const out = g.getImageData(0, 0, W, H);
      for (let k = 1; k < 3; k++) { g.drawImage(ims[k], 0, 0); const d = g.getImageData(0, 0, W, H).data; for (let i = 0; i < d.length; i += 4) out.data[i + k] = d[i]; }
      g.putImageData(out, 0, 0);
    }
    return c.toDataURL('image/webp', ${q});
  })()`) as string;
  const b = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(dst, b); console.log(dst, `${Math.round(b.length / 1024)} KB`);
}
const T = 'public/textures';
await webp(['room-L1.png'], `${T}/chest-room.webp`, 4096, 0.92);
await webp(['room-L1.png'], `${T}/chest-room-low.webp`, 2048, 0.95);
await webp(['room-L2.png'], `${T}/chest-glow.webp`, 2048, 0.86);
await webp(['room-L2.png'], `${T}/chest-glow-low.webp`, 1024, 0.93);
await webp(['chest-color.png'], `${T}/chest-skin.webp`, 2048, 0.9);
await webp(['chest-ao.png', 'chest-rough.png', 'chest-metal.png'], `${T}/chest-orm.webp`, 2048, 0.9);
await webp(['room-env.png'], `${T}/chest-env.webp`, 1024, 0.92, 512);
await br.close();

// ── the candles ── (Blender's up is z, the game's is y)
const lights = JSON.parse(readFileSync(`${OUT}/room.json`, 'utf8')) as { flames: number[][]; glows: number[][] };
const turn = ([x, y, z, s]: number[]) => [x, z, -y, s].map((v) => Math.round(v * 1000) / 1000);
const flames: number[][] = [];
for (const f of lights.flames.map(turn)) if (!flames.some((o) => Math.hypot(o[0] - f[0], o[1] - f[1], o[2] - f[2]) < 0.04)) flames.push(f);
writeFileSync('src/client/chestlights.ts', `// 0.9.9.9.9.9 (round 14): where the candles burn and the lanterns glow in the chest's room [x, y, z, size] - written by scripts/chest-room.mts
export const FLAMES: [number, number, number, number][] = ${JSON.stringify(flames)};
export const GLOWS: [number, number, number, number][] = ${JSON.stringify(lights.glows.map(turn))};
`);
