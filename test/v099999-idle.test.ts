// 0.9.9.9.9.9 (round 14): the database's free hours - a page nobody touches asks nothing, and is back at the first touch
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { idle, IDLE_MS, napping, onBack, touched } from '../src/client/idle';

test('round 14: a page left alone is idle after four minutes, and catches up at the first touch', () => {
  const t0 = Date.now();
  let back = 0;
  onBack(() => { back++; });
  touched(t0);
  assert.equal(idle(t0 + IDLE_MS - 1), false);
  assert.equal(idle(t0 + IDLE_MS + 1), true);
  touched(t0 + IDLE_MS + 1);
  assert.equal(back, 1, 'caught up once');
  touched(t0 + IDLE_MS + 2);
  assert.equal(back, 1);
  assert.equal(idle(t0 + IDLE_MS + 3), false);
  assert.ok(IDLE_MS < 5 * 60_000, 'sooner than Neon goes to sleep');
});
test('round 14: nobody is sent away from a battle, a lobby, a queue, a song', () => {
  touched(Date.now() - IDLE_MS * 2);
  for (const s of ['battle', 'prep', 'deck', 'lobby', 'queue', 'chess', 'clash', 'songs']) assert.equal(napping(s), false, s);
  assert.equal(napping('menu'), true);
  touched();
});
test('round 14: every timer that asks the server looks whether someone is there', () => {
  const src = (f: string) => readFileSync(`src/client/${f}.ts`, 'utf8');
  assert.match(src('friendrail'), /if \(!idle\(\) && document\.visibilityState === 'visible'\) void refreshRail\(\); \}, 60_000\)/);
  assert.match(src('inbox'), /!idle\(\)\) void refreshUnread\(\)/);
  assert.match(src('main'), /adminTab\(\) === 'users' && !idle\(\)\) void openAdmin\(\)/);
  assert.match(src('net'), /napping\(document\.body\.dataset\.screen\)/);
});
