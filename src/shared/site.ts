// 0.9.9.9.9.9 (round 13, the owner: "now lets do the full migration to domain"): the game's own address. The one before it
// is the same server: apps installed before this round know only that one, so it stays on and nothing sends them away from it.
export const SITE = 'https://kanjiwizards.me';
export const OLD_SITE = 'https://kanji-battle-ev0o.onrender.com';
/** [from, to] - the second pair is the browser tests' (e2e/move.spec.ts) */
const MOVES: ReadonlyArray<readonly [string, string]> = [[OLD_SITE, SITE], ['http://old.localhost:3998', 'http://localhost:3998']];
/** where this address has moved to (null: it hasn't) */
export const movedTo = (origin: string): string | null => MOVES.find(([a]) => a === origin)?.[1] ?? null;
/** which address moved here */
export const movedFrom = (origin: string): string | null => MOVES.find(([, b]) => b === origin)?.[0] ?? null;
/** the address to share: a link made in an app that is still at the old one leads to the new one */
export const shareBase = (origin: string): string => movedTo(origin) ?? origin;
/** an app from before the move: it would open any other address in the browser, outside itself */
export const oldApp = (ua: string): boolean => /KanjiWizards(Android|Desktop)\//.test(ua) && !/KanjiWizardsMove\//.test(ua);
