// 0.9.9.9.9.9 (round 13, the owner: "i as admin should have access to each reported player's chat log"): what is said in the rooms
// (Deck Duel, Kanji chess, Grammar Clash) was gone with the room, so a report about it could not be checked. The last lines of
// each room are kept here for a day, in memory only: nobody reads them unless someone in them is reported - then the report
// takes the lines along (study/ReviewService.ts).
export interface TalkLine { from: string; name: string; text: string; at: number }
export interface Talk { where: string; lines: TalkLine[] }

const KEEP_MS = 24 * 3_600_000, ROOMS = 300, LINES = 60;
export class TalkLog {
  private readonly rooms = new Map<string, Talk & { at: number }>(); // (the newest last)
  constructor(private readonly now: () => number = Date.now) {}

  add(key: string, where: string, line: TalkLine) {
    const r = this.rooms.get(key) ?? { where, lines: [], at: 0 };
    r.lines.push({ ...line, text: line.text.slice(0, 300) });
    if (r.lines.length > LINES) r.lines.shift();
    r.at = this.now();
    this.rooms.delete(key); this.rooms.set(key, r);
    for (const [k, x] of this.rooms) { if (this.rooms.size <= ROOMS && this.now() - x.at < KEEP_MS) break; this.rooms.delete(k); }
  }
  /** the rooms this player wrote in, the newest first */
  of(userId: string, max = 3): Talk[] {
    return [...this.rooms.values()].reverse().filter((r) => this.now() - r.at < KEEP_MS && r.lines.some((l) => l.from === userId)).slice(0, max).map((r) => ({ where: r.where, lines: r.lines.map((l) => ({ ...l })) }));
  }
}
/** the one the rooms write to */
export const talkLog = new TalkLog();
