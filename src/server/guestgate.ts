// 0.9.9.9.9.7 (round 7, the owner: "we are getting a lot of guest accounts … lock the guest account 1 per IP address"):
// one new guest account per network a day. Kept in the database ('guestip:<hash>'), not in memory — the free server
// sleeps after 15 minutes without visitors and woke with the old in-memory limit wiped, so it barely held. The address
// is never stored: only a keyed hash of it (with the server's secret), which can't be turned back into the address.
// Server only: the app's offline engine runs the router without it.
import { createHash } from 'node:crypto';
import type { Store } from './db/Store';

export const GUEST_PER_NETWORK = 1;
export const GUEST_WINDOW_MS = 24 * 3600_000;

export interface GuestGate {
  /** throws when this network already made its guest(s) today */
  check(ip: string): Promise<void>;
  /** a guest was made from this network */
  made(ip: string): Promise<void>;
}

export class GuestLimitError extends Error {}

export function createGuestGate(store: Store, secret = process.env.AUTH_SECRET ?? '', now: () => number = Date.now): GuestGate {
  const key = (ip: string) => `guestip:${createHash('sha256').update(`kw-guest\0${secret}\0${ip}`).digest('hex').slice(0, 32)}`;
  const read = async (ip: string): Promise<{ at: number; n: number } | null> => {
    try {
      const v = JSON.parse((await store.getValue(key(ip))) ?? 'null') as { at: number; n: number } | null;
      return v && now() - v.at < GUEST_WINDOW_MS ? v : null; // (a day later the network starts afresh)
    } catch { return null; }
  };
  return {
    async check(ip) {
      if (!ip) return;
      const r = await read(ip);
      if (r && r.n >= GUEST_PER_NETWORK) throw new GuestLimitError('A guest account was already made on this network today. Log in, or sign up - it takes a moment.');
    },
    async made(ip) {
      if (!ip) return;
      const r = await read(ip);
      await store.setValue(key(ip), JSON.stringify({ at: r?.at ?? now(), n: (r?.n ?? 0) + 1 }));
    },
  };
}
