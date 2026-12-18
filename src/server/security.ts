// 0.9.9.9.5: hardening for a game whose code is public — anyone can read how it works, so nothing may rely on
// that being secret. Response headers (a Content-Security-Policy that only lets the game's own scripts run), the
// caller's real address behind the host's proxy, flood limits on the live connection, and no well-known
// passwords on a public server.
import { createHash } from 'node:crypto';
import { BlockList, isIP } from 'node:net';
import type { IncomingMessage } from 'node:http';

/** sha256 hashes of the page's inline <script>s (the theme switch before the first paint), for the CSP */
import { WORD_VOICE_ORIGIN } from '../shared/wordvoice';
export function inlineScriptHashes(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    out.push(`'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
  }
  return out;
}

/**
 * Headers for every response. The CSP: scripts only from this site (and the page's own inline script by its hash),
 * no plugins, no framing by other sites, network only to this site (and GitHub's release API for "Update the app").
 */
export function securityHeaders(scriptHashes: string[], https: boolean, wasm = false): Record<string, string> {
  const csp = [
    "default-src 'self'",
    // (0.9.9.9.9.8 round 9: the Stockfish worker — its own files only — may compile WebAssembly; nothing else may)
    `script-src 'self' ${wasm ? "'wasm-unsafe-eval' " : ''}${scriptHashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'", // (styles set from code — no scripts can run from them)
    "img-src 'self' data: blob: https://media.giphy.com https://media0.giphy.com https://media1.giphy.com https://media2.giphy.com https://media3.giphy.com https://media4.giphy.com https://i.giphy.com", // (0.9.9.9.9.6: GIFs in Messages)
    "font-src 'self' data:",
    `media-src 'self' data: blob: ${WORD_VOICE_ORIGIN}`, // (0.9.9.9.9.7 round 4: the characters' recordings of the words)
    `connect-src 'self' https://api.github.com ${WORD_VOICE_ORIGIN}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ['upgrade-insecure-requests'] : []), // (0.9.9.9.8)
  ].join('; ');
  return {
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    // 0.9.9.9.8: other sites can't load the game's files into their pages (profile pictures, photos, the bundles);
    // and the browser keeps to https for a year (it was half a year)
    'Cross-Origin-Resource-Policy': 'same-origin',
    ...(https ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  };
}

/** Was this request made over https (directly, or to the host's proxy in front of us)? */
export const viaHttps = (req: IncomingMessage) => String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https';

/** Cloudflare's own addresses (https://www.cloudflare.com/ips/): it stands in front of Render, so they are a proxy's, not a player's */
const CLOUDFLARE = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
  '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32'];
/** addresses of a network's own inside: a host's balancers */
const INSIDE = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '::1/128', 'fc00::/7', 'fe80::/10'];
const blockOf = (list: string[]) => { const b = new BlockList(); for (const x of list) { const [a, n] = x.split('/'); b.addSubnet(a, Number(n), a.includes(':') ? 'ipv6' : 'ipv4'); } return b; };
const cloudflare = blockOf(CLOUDFLARE), inside = blockOf(INSIDE);
const within = (b: BlockList, ip: string) => b.check(ip, ip.includes(':') ? 'ipv6' : 'ipv4');
/** '::ffff:1.2.3.4' is 1.2.3.4; '' for what isn't an address */
const plainIp = (s: unknown) => { const ip = String(s ?? '').trim().replace(/^::ffff:(?=\d+\.)/i, ''); return isIP(ip) ? ip : ''; };
/** one home or phone has a whole /64 of IPv6 addresses and changes them as it likes: they count as one */
function networkOf(ip: string): string {
  if (!ip.includes(':') || within(inside, ip)) return ip;
  const [a, b = ''] = ip.toLowerCase().split('::'), head = a.split(':').filter(Boolean), tail = b.split(':').filter(Boolean);
  const all = ip.includes('::') ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return `${all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':')}::`;
}

/**
 * The caller's address, for the limits (an IPv6 one: its network). X-Forwarded-For is a list: first whatever the caller wrote
 * there, then the address Cloudflare saw (the caller's own), then the proxies between.
 * 0.9.9.9.9.9 (round 14, the owner: "i got 5 new accounts in the last 12 hrs … they might be the bots as well … is our security
 * good?"): it was the LAST entry - on Render that is one of its own three balancers, so the whole world was three addresses: 60
 * tries a minute where one visitor should have 20, and every guest, sign-up and connection in the world shared three limits (three
 * new guests a day, for everybody). Now: from the end, past the host's balancers and Cloudflare's one entry. What the caller wrote
 * stays further left, where it isn't read.
 */
export function clientIp(req: IncomingMessage): string {
  const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map(plainIp).filter(Boolean);
  // Cloudflare says whom it saw (and refuses a request that brings this header itself) - believed only when the list agrees,
  // with nothing but proxies after it
  const cf = plainIp(Array.isArray(req.headers['cf-connecting-ip']) ? '' : req.headers['cf-connecting-ip']), at = cf ? xff.lastIndexOf(cf) : -1;
  if (at >= 0 && xff.slice(at + 1).every((x) => within(inside, x) || within(cloudflare, x))) return networkOf(cf);
  let i = xff.length - 1;
  while (i > 0 && within(inside, xff[i])) i--;
  if (i > 0 && within(cloudflare, xff[i])) i--; // (one entry only: someone calling from inside Cloudflare can't push us on to what they wrote)
  return networkOf(i >= 0 ? xff[i] : plainIp(req.socket.remoteAddress) || String(req.socket.remoteAddress ?? ''));
}
/** what the list looks like, without an address in it - for the server's log, to see that the limits count visitors */
export function addressShape(req: IncomingMessage): string {
  const kind = (ip: string) => (within(inside, ip) ? 'balancer' : within(cloudflare, ip) ? 'Cloudflare' : 'visitor');
  const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map(plainIp).filter(Boolean);
  return `${xff.map(kind).join(', ') || 'no list (a direct connection)'}; CF-Connecting-IP ${req.headers['cf-connecting-ip'] ? 'there' : 'missing'}; counted as a ${kind(clientIp(req).replace(/::$/, '::1'))}`;
}

/**
 * A token bucket for one connection's messages: `burst` at once, refilled at `perSec`. A client sending far more
 * than any player could is cut off (the game sends a few per second at most).
 */
export class Bucket {
  private tokens: number;
  private last: number;
  constructor(private readonly burst: number, private readonly perSec: number, private readonly now: () => number = Date.now) {
    this.tokens = burst;
    this.last = now();
  }
  take(n = 1): boolean {
    const t = this.now();
    this.tokens = Math.min(this.burst, this.tokens + ((t - this.last) / 1000) * this.perSec);
    this.last = t;
    if (this.tokens < n) return false;
    this.tokens -= n;
    return true;
  }
}

/** A public server (Render, or NODE_ENV=production): no built-in accounts with the passwords in the README. */
export const isPublicServer = () => !!process.env.RENDER || process.env.NODE_ENV === 'production';

/**
 * 0.9.9.9.8: which pages may open the game's live connection. A browser always says which page a WebSocket comes from
 * (the Origin header): only the game's own pages (the same address as the server) may connect. Programs that aren't
 * browsers send no Origin; they need a login token to do anything anyway. Before, any website could open connections
 * to the game from its visitors' browsers. KW_ORIGINS (comma-separated) adds other addresses, for a test server.
 */
export function originAllowed(origin: unknown, host: unknown, extra = process.env.KW_ORIGINS ?? ''): boolean {
  if (origin === undefined || origin === '') return true;
  const o = String(origin);
  try {
    const u = new URL(o);
    if (u.host === String(host ?? '')) return true;
    return extra.split(',').map((x) => x.trim()).filter(Boolean).includes(u.origin);
  } catch { return false; }
}
