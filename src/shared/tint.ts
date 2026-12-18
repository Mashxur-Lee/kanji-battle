// 0.9.9.9.9.9 (round 14): the colours of a weapon's other colours, for its 3D model and its 2D picture alike. A colour is made from
// the weapon itself (STAFFS: `tint` the blade or cover, `metal`, `gem` the light), so a new one is a line there and nothing else.
import { STAFFS, type StaffDef, type WeaponKind } from './progress';

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** a, `k` of the way to b */
export const mixHex = (a: string, b: string, k: number): string => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };

/** adds every colour of this kind of weapon to a table of looks */
export function addColours<T>(looks: Record<string, T>, kind: WeaponKind, make: (base: T, v: StaffDef & { tint: string }) => T) {
  for (const v of STAFFS) if (v.kind === kind && v.base && v.tint && looks[v.base]) looks[v.id] = make(looks[v.base], v as StaffDef & { tint: string });
}
/** the parts every sword has, recoloured */
export const swordTint = (b: { blade: string; guard: string; grip: string }, v: StaffDef & { tint: string }) => ({
  blade: v.tint, edge: mixHex('#ffffff', v.gem, 0.16), glow: v.gem, gem: v.gem, guard: v.metal ?? b.guard, grip: mixHex(b.grip, mixHex(v.tint, '#000000', 0.7), 0.6),
});
/** and every book */
export const bookTint = (b: { metal: string; line: string; page: string }, v: StaffDef & { tint: string }) => ({
  cover: v.tint, metal: v.metal ?? mixHex(b.metal, v.gem, 0.2), line: v.metal ? mixHex(v.metal, v.gem, 0.3) : mixHex(b.line, v.gem, 0.35), glow: v.gem, page: mixHex(b.page, v.gem, 0.05),
});
