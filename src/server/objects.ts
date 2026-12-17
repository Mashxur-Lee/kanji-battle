// 0.9.9.9.9.9 (round 13, the owner: "storing images in a database is a poor decision no? can we store them in a free cloudflare R2
// database?"): where the pictures (profile pictures, chat photos) are kept. Neon's free plan has 1 GB for everything - when it is full
// nothing can be saved, a player's progress neither - and R2's has 10 GB, with free downloads. With the three R2_ variables set
// (docs/SETUP.md) the pictures go there and the database keeps only where; without them, or if R2 does not answer, they go into the
// database as before. The bucket stays private: the game's server fetches a picture and passes it on, at the same address as always.
import { createHash, createHmac } from 'node:crypto';

/** a place for files, by name */
export interface Objects {
  put(key: string, data: Buffer, mime: string): Promise<void>;
  /** null: there is no such file */
  get(key: string): Promise<Buffer | null>;
  del(key: string): Promise<void>;
}

const sha = (d: string | Buffer) => createHash('sha256').update(d).digest('hex');
const mac = (key: string | Buffer, d: string) => createHmac('sha256', key).update(d).digest();

/** the headers of a signed S3 request (AWS Signature Version 4: what R2 asks for) */
export function signS3(method: string, url: URL, body: Buffer | string, key: { id: string; secret: string }, at = new Date(), region = 'auto'): Record<string, string> {
  const stamp = at.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = stamp.slice(0, 8), hash = sha(body);
  const scope = `${day}/${region}/s3/aws4_request`, signed = 'host;x-amz-content-sha256;x-amz-date';
  const query = [...url.searchParams].map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).sort().join('&');
  const request = [method, url.pathname, query, `host:${url.host}`, `x-amz-content-sha256:${hash}`, `x-amz-date:${stamp}`, '', signed, hash].join('\n');
  const signing = mac(mac(mac(mac(`AWS4${key.secret}`, day), region), 's3'), 'aws4_request');
  const signature = createHmac('sha256', signing).update(['AWS4-HMAC-SHA256', stamp, scope, sha(request)].join('\n')).digest('hex');
  return { 'x-amz-content-sha256': hash, 'x-amz-date': stamp, Authorization: `AWS4-HMAC-SHA256 Credential=${key.id}/${scope},SignedHeaders=${signed},Signature=${signature}` };
}

/** a Cloudflare R2 bucket (or any S3 one): `base` is the bucket's "S3 API" address */
export class R2Bucket implements Objects {
  constructor(private readonly base: string, private readonly key: { id: string; secret: string }, private readonly waitMs = 15_000) {}
  private async ask(method: string, key: string, body?: Buffer, mime?: string) {
    const url = new URL(`${this.base}/${key}`);
    const r = await fetch(url, {
      method, body: body ? new Uint8Array(body) : undefined, signal: AbortSignal.timeout(this.waitMs),
      headers: { ...signS3(method, url, body ?? '', this.key), ...(mime ? { 'Content-Type': mime } : {}) },
    });
    if (!r.ok && r.status !== 404) throw new Error(`R2 ${method}: ${r.status} ${/<Code>([^<]+)/.exec(await r.text().catch(() => ''))?.[1] ?? ''}`.trim());
    return r;
  }
  async put(key: string, data: Buffer, mime: string) {
    const r = await this.ask('PUT', key, data, mime); await r.arrayBuffer().catch(() => null);
    if (r.status === 404) throw new Error('R2 PUT: no such bucket (check R2_URL)');
  }
  async get(key: string) { const r = await this.ask('GET', key); const d = Buffer.from(await r.arrayBuffer()); return r.status === 404 ? null : d; }
  async del(key: string) { await (await this.ask('DELETE', key)).arrayBuffer().catch(() => null); }
}

/** a small file is written, read back and deleted: null = all well, else what is wrong and where to look (for the server's log: a key
 *  pasted wrong would otherwise show only when someone's picture stays in the database) */
export async function checkObjects(o: Objects): Promise<string | null> {
  const key = `check/${createHash('md5').update(String(Date.now())).digest('hex')}`, data = Buffer.from('kanji wizards');
  try {
    await o.put(key, data, 'text/plain');
    const back = await o.get(key);
    await o.del(key);
    return back?.equals(data) ? null : 'the test file came back different';
  } catch (e) {
    const why = String((e as Error)?.message ?? e);
    const look = why.includes('no such bucket') ? '' : /: 40[01]|SignatureDoesNotMatch/.test(why) ? ' (check that R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY were copied whole)'
      : why.includes(': 403') ? ' (the token needs Object Read & Write for this bucket, and R2_URL has to end with the bucket\'s name)' : ' (check R2_URL)';
    return why + look;
  }
}

/** the bucket from the environment; null: pictures stay in the database */
export function objectsFrom(env: Record<string, string | undefined> = process.env): Objects | null {
  const base = (env.R2_URL ?? '').trim().replace(/\/+$/, ''), id = (env.R2_ACCESS_KEY_ID ?? '').trim(), secret = (env.R2_SECRET_ACCESS_KEY ?? '').trim();
  if (!base && !id && !secret) return null;
  let path = '';
  try { const u = new URL(base); if (u.protocol === 'https:') path = u.pathname; } catch { /* not an address */ }
  if (path.length < 2 || !id || !secret) {
    console.warn('Pictures: R2_URL (the bucket\'s S3 API address, with the bucket\'s name at its end), R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are all needed - until then pictures go into the database');
    return null;
  }
  return new R2Bucket(base, { id, secret });
}
