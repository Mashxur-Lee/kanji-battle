// 0.9.9.9.9.9 (round 13): what a browser or an app had saved at the old address (the sign-in, the settings), on its way to
// the new one. A browser keeps them per address, so the new one would start empty - and a guest, who has no login to sign
// in with, would have lost the account. The old address leaves them here under a code, the new one takes them with it:
// once, within two minutes, in memory only (the sign-in itself never goes into an address or a log).
import { randomBytes } from 'node:crypto';

const KEEP_MS = 120_000, MAX_ONE = 300_000, MAX_ALL = 20_000_000;
export class MoveBox {
  private readonly box = new Map<string, { data: Record<string, string>; size: number; at: number }>();
  private size = 0;
  constructor(private readonly now: () => number = Date.now) {}

  /** null: not what a browser keeps, too much of it, or too many on their way right now */
  put(raw: unknown): string | null {
    this.sweep();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const data: Record<string, string> = {};
    let size = 0;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v !== 'string' || !k || k.length > 200) continue;
      size += k.length + v.length;
      data[k] = v;
    }
    if (size > MAX_ONE || this.size + size > MAX_ALL) return null;
    const code = randomBytes(24).toString('base64url');
    this.box.set(code, { data, size, at: this.now() });
    this.size += size;
    return code;
  }
  take(code: unknown): Record<string, string> | null {
    this.sweep();
    const x = typeof code === 'string' ? this.box.get(code) : undefined;
    if (!x) return null;
    this.drop(code as string);
    return x.data;
  }
  private drop(code: string) { this.size -= this.box.get(code)?.size ?? 0; this.box.delete(code); }
  private sweep() { for (const [c, x] of this.box) if (this.now() - x.at > KEEP_MS) this.drop(c); }
}
