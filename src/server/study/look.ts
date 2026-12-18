// 0.9.9.9.9.9 (round 14): what a player wears, as everyone sees it. Everybody started over when the weapons moved into the chests, so
// what is still saved from before but not owned shows as the first of its kind. The AI players keep what they were given.
import type { UserRecord } from '../db/Store';
import { wornItem, wornWeapon } from '../../shared/gacha';
import { borderOf, characterOf, isFlame, isStaff, poseOf, type PoseId } from '../../shared/progress';

export interface Look { character: string; staff: string; arena: string; flame: string; pose: PoseId; border: string }
export function lookOf(u: Pick<UserRecord, 'unlocks' | 'wallet' | 'staff' | 'flame' | 'background' | 'border'>): Look {
  const base = { character: characterOf(u.unlocks), border: borderOf(u.border) };
  if ((u.unlocks ?? []).includes('ai')) return { ...base, staff: isStaff(u.staff) ? u.staff : 'verdant', arena: u.background, flame: isFlame(u.flame) ? u.flame : 'blue', pose: poseOf(u.unlocks) };
  return { ...base, staff: wornWeapon(u.wallet, u.staff), arena: u.background, /* (round 15: every arena is everyone's) */ flame: wornItem(u.wallet, 'flame', u.flame), pose: wornItem(u.wallet, 'pose', poseOf(u.unlocks)) as PoseId };
}
/** the player's unlocks without a pose they don't own (the pose is kept there) */
export const wornUnlocks = (u: Pick<UserRecord, 'unlocks' | 'wallet'>): string[] => {
  const un = u.unlocks ?? [], p = poseOf(un);
  return p !== 'none' && wornItem(u.wallet, 'pose', p) !== p ? un.filter((x) => !x.startsWith('pose:')) : un;
};
/** what goes into a battle with them */
export const battleLook = (u: Parameters<typeof lookOf>[0]) => { const { arena: _, ...l } = lookOf(u); return l; };
