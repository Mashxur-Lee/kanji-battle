// 0.9.9.9.9.9 (round 14): what happens when in the chest's cinematic, in seconds (chest3d.ts plays it, test/v099999-chest.test.ts checks it).
// One chest: the light is blue, and what is better than blue shows only as it grows - purple, then gold. Ten: three strikes break out of
// the closed chest, the lowest colour first (the owner: "if there is 1 gold, then the gold ray should be 3rd"), then it opens in the best.
import type { Ray } from '../shared/gacha';
import type { ChestPlay } from './chest';

export interface ChestPlan { /** the key turns */ turn: number; /** ten chests: the three strikes */ hits: number[]; /** from when the light has which colour */ flips: Array<[at: number, ray: Ray]>; /** the lid opens */ open: number; end: number }
const RANK: Ray[] = ['blue', 'purple', 'gold'];
export function chestPlan(p: ChestPlay): ChestPlan {
  if (p.n === 1) {
    const r = RANK.indexOf(p.top), turn = 1.62, flips: ChestPlan['flips'] = [[turn + 0.1, 'blue']];
    if (r >= 1) flips.push([turn + 0.95, 'purple']);
    if (r >= 2) flips.push([turn + 1.75, 'gold']);
    const open = turn + 1.15 + r * 0.72;
    return { turn, hits: [], flips, open, end: open + 1.75 + (r === 2 ? 0.35 : 0) };
  }
  const turn = 2.45, hits = [3.35, 4.3, 5.3];
  for (let i = 0, late = 0; i < 3; i++) { if (p.rays[i] === 'gold') late += i && p.rays[i - 1] === 'gold' ? 0.15 : 0.4; hits[i] += late; } // (a breath held before the gold)
  const flips = p.rays.map((r, i): [number, Ray] => [i ? hits[i - 1] + 0.45 : turn + 0.1, r]);
  const open = hits[2] + 1.3;
  flips.push([hits[2] + 0.3, p.top]);
  return { turn, hits, flips, open, end: open + 1.8 + (p.top === 'gold' ? 0.35 : 0) };
}
