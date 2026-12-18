// 0.9.9.9.9.9 (round 14): the chest's cinematic (chest3d.ts and its parts)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { chestPlan } from '../src/client/chestplan';
import { raysOf, rayOf, type Prize } from '../src/shared/gacha';

const src = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('round 14: one chest - the light starts blue and climbs; a better one takes a little longer; the lid opens in its own colour', () => {
  const b = chestPlan({ n: 1, rays: [], top: 'blue' }), p = chestPlan({ n: 1, rays: [], top: 'purple' }), g = chestPlan({ n: 1, rays: [], top: 'gold' });
  assert.deepEqual([b, p, g].map((x) => x.flips.map((f) => f[1])), [['blue'], ['blue', 'purple'], ['blue', 'purple', 'gold']]);
  assert.ok(b.open < p.open && p.open < g.open);
  for (const x of [b, p, g]) { assert.equal(x.hits.length, 0); assert.ok(x.flips.every((f) => f[0] > x.turn && f[0] < x.open)); assert.ok(x.end - x.open > 1.5 && x.end < 7, 'seen, and not long'); }
});

test('round 14: ten chests - three strikes before the lid opens, the lowest colour first, gold last (the owner\'s words); then the best colour', () => {
  const of = (...r: number[]) => [...r, ...Array(10 - r.length).fill(3)].map((rarity) => ({ rarity } as Prize));
  for (const [prizes, rays, top] of [[of(5), ['blue', 'blue', 'gold'], 'gold'], [of(4), ['blue', 'blue', 'purple'], 'purple'], [of(5, 5, 4), ['purple', 'gold', 'gold'], 'gold']] as const) {
    const r = raysOf(prizes); assert.deepEqual(r, rays);
    const p = chestPlan({ n: 10, rays: r, top: rayOf(prizes[0]) });
    assert.equal(p.hits.length, 3); assert.ok(p.turn < p.hits[0] && p.hits[0] < p.hits[1] && p.hits[1] < p.hits[2] && p.hits[2] < p.open, 'the key, the strikes, the lid');
    assert.deepEqual(p.flips.slice(0, 3).map((f) => f[1]), rays); assert.equal(p.flips[3][1], top);
    assert.ok(p.flips.every((f, i) => !i || f[0] > p.flips[i - 1][0])); assert.ok(p.end < 11);
    p.hits.forEach((h, i) => assert.ok(p.flips[i][0] < h, 'the strike breaks out in its own colour'));
  }
});

test('round 14: the stage comes by itself when Convene is opened, not with the game; its files are there and light; it goes away again', () => {
  const build = src('scripts/build-client.mjs'), c = src('src/client/chest.ts');
  assert.ok(build.includes('chest3d.js')); assert.ok(src('.gitignore').includes('public/chest3d.js'), 'built, not tracked');
  assert.ok(!src('src/client/main.ts').includes("'./chest3d'") && !/from '\.\/chest3d'|from 'three'/.test(c), 'three.js is not in the main bundle');
  assert.ok(src('src/server/index.ts').includes("'/chest3d.js'"), 'sent with the game\'s code rules (never a stale one)');
  let heavy = 0, light = 0;
  for (const f of ['models/chest.glb', 'models/chest-room.glb', 'textures/chest-skin.webp', 'textures/chest-orm.webp', 'textures/chest-env.webp']) { assert.ok(existsSync(`public/${f}`), f); const n = statSync(`public/${f}`).size; heavy += n; light += n; }
  for (const f of ['room', 'glow']) { heavy += statSync(`public/textures/chest-${f}.webp`).size; light += statSync(`public/textures/chest-${f}-low.webp`).size; }
  assert.ok(heavy < 9e6 && light < 5e6, `computers ${(heavy / 1e6).toFixed(1)} MB, phones ${(light / 1e6).toFixed(1)} MB`);
  assert.ok(src('src/client/chest3d.ts').includes('dispose'));
});

test('round 14: no motion switched off by the system, no picture of an emoji in the new screens', () => {
  for (const f of ['convene', 'shopui', 'purse', 'chest', 'chest3d', 'chestfx', 'dailytasks']) {
    const s = src(`src/client/${f}.ts`);
    assert.ok(!s.includes('prefers-reduced-motion'), f);
    assert.ok(!/\p{Extended_Pictographic}/u.test(s.replace(/\/\/.*$/gm, '').replace(/[✓©®™✦]/g, '')), f);
  }
});
