// 0.9.9.9.9.8 (round 7, the owner: "can you add bots to online queue … bots that have nickname, a specific accessory, a profile,
// league, can be added as friend but doesn't write. Around 20 of them, and they play at different particular times different
// modes, they also play daily leagues"): twenty AI players. Each has an account of its own (a name, a character, a staff, flames,
// a combo pose, a border, a level, a Daily challenge league), comes online at its own hours of the day, plays its favourite
// modes from the online queue against whoever is waiting, plays the Daily challenge once a day in its league (moving up and down
// like anyone) and accepts friend requests — but never writes.
//
// They are AI players and say so: a small "AI" tag on their name wherever it shows (the queue, a battle, a profile, the
// friends list, a Daily board). A game against one is never ranked (no rating moves — as with every AI in the game), and the
// Daily leagues move by your own score, so they never take a place from anyone.
import { BORDERS, CHARACTERS, FLAMES, POSES, STAFFS, type CharacterId } from './progress';
import type { GameMode } from './protocol';

/** how well an AI player knows Japanese: the AI level it plays at (and so the Daily league it settles in) */
export type AiSkill = 'BEGINNER' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export interface AiPersona {
  /** the account's login, "ai_" + this (never typed by anyone) */
  key: string;
  /** the name everyone sees */
  nickname: string;
  skill: AiSkill;
  /** the modes it queues for (room modes only: the AI plays them like the battles' AIs) */
  modes: GameMode[];
  /** when it is online: [start hour (UTC), hours] — one or two sittings a day */
  hours: Array<[number, number]>;
  /** the account's level to begin with */
  level: number;
  /** a line on its profile */
  about: string;
}

const R: GameMode[] = ['reading', 'rapid'], W: GameMode[] = ['reading', 'writing'], B: GameMode[] = ['rapid', 'boss'], ALL: GameMode[] = ['reading', 'writing', 'rapid', 'boss'];
export const AI_PERSONAS: readonly AiPersona[] = [
  { key: 'hikari', nickname: 'Hikari', skill: 'N5', modes: R, hours: [[0, 5], [12, 4]], level: 6, about: 'Learning a little every morning.' },
  { key: 'kenji', nickname: 'kenji_studies', skill: 'N4', modes: ALL, hours: [[1, 5], [14, 4]], level: 12, about: 'Rapid is my favourite.' },
  { key: 'mossyfox', nickname: 'MossyFox', skill: 'BEGINNER', modes: ['reading'], hours: [[2, 4], [16, 5]], level: 2, about: 'Still learning my kana!' },
  { key: 'yuki', nickname: 'Yuki.reads', skill: 'N3', modes: W, hours: [[3, 5], [18, 4]], level: 17, about: 'Writing practice every day.' },
  { key: 'tanuki', nickname: 'TanukiTea', skill: 'N5', modes: B, hours: [[4, 4], [19, 5]], level: 7, about: 'Boss raids with tea.' },
  { key: 'ronin', nickname: 'Ronin42', skill: 'N2', modes: ['rapid', 'writing'], hours: [[5, 5], [20, 4]], level: 24, about: 'Aiming for N1.' },
  { key: 'matcha', nickname: 'Matcha Mage', skill: 'N4', modes: R, hours: [[6, 4], [21, 5]], level: 11, about: 'Kanji and green tea.' },
  { key: 'kitsunebi', nickname: 'kitsunebi', skill: 'N3', modes: ALL, hours: [[7, 5], [22, 4]], level: 16, about: 'Fox fire!' },
  { key: 'hoshi', nickname: 'Hoshi', skill: 'N5', modes: ['reading', 'boss'], hours: [[8, 5], [23, 3]], level: 5, about: 'Stars and kanji.' },
  { key: 'daruma', nickname: 'daruma_d', skill: 'BEGINNER', modes: ['reading', 'rapid'], hours: [[9, 4], [17, 4]], level: 3, about: 'Fall seven times, stand up eight.' },
  { key: 'akira', nickname: 'Akira learns', skill: 'N4', modes: W, hours: [[10, 5], [1, 3]], level: 10, about: 'One word at a time.' },
  { key: 'nekomancer', nickname: 'NekoMancer', skill: 'N3', modes: B, hours: [[11, 4], [2, 4]], level: 15, about: 'Cats and dragons.' },
  { key: 'tsuki', nickname: 'Tsuki', skill: 'N2', modes: ['reading', 'writing', 'rapid'], hours: [[12, 5], [4, 3]], level: 22, about: 'Reading novels in Japanese.' },
  { key: 'kaze', nickname: 'Kaze', skill: 'N1', modes: ['rapid', 'writing'], hours: [[13, 4], [5, 4]], level: 30, about: 'Fast as the wind.' },
  { key: 'onigiri', nickname: 'onigiri_kun', skill: 'N5', modes: ALL, hours: [[14, 5], [6, 3]], level: 8, about: 'Snack, study, repeat.' },
  { key: 'sora', nickname: 'Sora', skill: 'N4', modes: R, hours: [[15, 4], [7, 4]], level: 13, about: 'Sky-high goals.' },
  { key: 'mizu', nickname: 'Mizu', skill: 'N3', modes: ['writing', 'boss'], hours: [[16, 5], [8, 3]], level: 18, about: 'Calm as water.' },
  { key: 'ryuu', nickname: 'Ryuu', skill: 'N1', modes: ['rapid', 'boss'], hours: [[18, 5], [10, 3]], level: 28, about: 'The dragon hunter.' },
  { key: 'kanakitten', nickname: 'KanaKitten', skill: 'BEGINNER', modes: ['reading'], hours: [[20, 4], [11, 4]], level: 1, about: 'Hiragana first!' },
  { key: 'haru', nickname: 'Haru', skill: 'N4', modes: ALL, hours: [[21, 5], [13, 3]], level: 12, about: 'Spring is for studying.' },
];

/** the account's login for a persona (lower case, not something a person registers: "ai_" is refused at sign-up) */
export const aiUsername = (p: AiPersona) => `ai_${p.key}`;
export const AI_USERNAME = /^ai_/i;

/** online now: inside one of its sittings (hours in UTC; a sitting may run past midnight) */
export function aiOnlineAt(p: AiPersona, at: number): boolean {
  const d = new Date(at), h = d.getUTCHours() + d.getUTCMinutes() / 60;
  return p.hours.some(([start, len]) => { const end = start + len; return end <= 24 ? h >= start && h < end : h >= start || h < end - 24; });
}

/** the persona's look — the same every time (picked by its place in the list from the game's own sets) */
export function aiLook(i: number) {
  const pick = <T>(xs: readonly T[], k: number) => xs[(i * k + 3) % xs.length];
  const character = pick(CHARACTERS, 5) as CharacterId;
  return {
    character,
    // (0.9.9.9.9.9 round 13: one in five reads from a spell book; the others keep the staff or sword they had)
    staff: i % 5 === 2 ? pick(STAFFS.filter((s) => s.book), Math.floor(i / 5) * 2).id : pick(STAFFS.filter((s) => !s.book), 7).id,
    flame: pick(FLAMES, 3).id,
    pose: pick(POSES.filter((x) => x !== 'none'), 1),
    border: pick(BORDERS, 11).id,
  };
}

/** the Daily league it settles in (its own level; a beginner plays the Kana league) */
export const aiHomeLeague = (p: AiPersona) => (p.skill === 'BEGINNER' ? 'KANA' : p.skill);
