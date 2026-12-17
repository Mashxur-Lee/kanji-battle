// 0.9.9.9.9.9 (round 13): the move to the game's own address, on /move.html at both of them. At the old one: what this
// browser keeps for the game is left with the server under a code (server/MoveBox.ts). At the new one: it is taken with
// that code and put in place, and the game opens - signed in, with the same settings. Once for each device.
import { movedFrom, movedTo } from '../shared/site';
import * as kv from './offline/idb';

const q = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ru = (() => { try { const l = localStorage.getItem('kb:lang'); return l ? l === 'ru' : /^(ru|uk|be|kk|uz)/.test(navigator.language); } catch { return false; } })();
const home = () => location.replace(`/${location.search}`);
/** this visit goes on at the old address (no connection, or something studied offline still to be sent from here) */
const stay = () => { try { sessionStorage.setItem('kw:stay', '1'); } catch { /* private mode */ } home(); };
const DONE = 'kw:moved';
// (copies the game makes again by itself, and the offline dictionary's "yes": the words aren't here, it asks again)
const SKIP = /^(kb:convs:|kw:update-fails|kw:wake-secs|kw:moved$|kb:dictOffline$)/;

async function post<T>(url: string, body: unknown): Promise<T> {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20_000);
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json() as T;
  } finally { clearTimeout(t); }
}

async function leave(to: string) {
  const uid = localStorage.getItem('kb:uid');
  if (uid && (await kv.get<unknown[]>(`outbox:${uid}`))?.length) return stay();
  const data: Record<string, string> = {};
  let size = 0;
  const keys = Object.keys(localStorage).sort((a, b) => Number(b === 'kb:token') - Number(a === 'kb:token')); // (the sign-in first)
  for (const k of keys) {
    const v = localStorage.getItem(k) ?? '';
    if (SKIP.test(k) || v.length > 60_000 || size + k.length + v.length > 250_000) continue;
    data[k] = v; size += k.length + v.length;
  }
  const { code } = await post<{ code: string }>('/api/move', { data });
  location.replace(`${to}/move.html${location.search}#${code}`);
}

async function arrive(from: string) {
  const code = location.hash.slice(1);
  history.replaceState(null, '', `/move.html${location.search}`);
  // only straight from the old address (a link made by someone else can't sign this browser in to their account), only
  // once, and never over an account signed in here
  const came = (() => { try { return new URL(document.referrer).origin === from; } catch { return false; } })();
  if (!code || !came || localStorage.getItem('kb:token') || localStorage.getItem(DONE)) return home();
  const take = async () => {
    const { data } = await post<{ data: Record<string, string> }>('/api/move/take', { code });
    for (const [k, v] of Object.entries(data)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
    localStorage.setItem(DONE, '1');
    home();
  };
  try { await take(); } catch {
    q('mvText').textContent = ru ? 'Не удалось перенести вход в игру.' : 'Your sign-in couldn’t be brought over.';
    q('mvBtns').hidden = false;
    q('mvAgain').onclick = () => location.replace(`${from}/move.html${location.search}`);
    q('mvSkip').onclick = home;
  }
}

if (ru) { document.documentElement.lang = 'ru'; q('mvText').textContent = 'Игра переехала на kanjiwizards.me. Переносим вас…'; q('mvAgain').textContent = 'Попробовать ещё раз'; q('mvSkip').textContent = 'Продолжить без входа'; }
void (async () => {
  try {
    const to = movedTo(location.origin), from = movedFrom(location.origin);
    if (to) await leave(to); else if (from) await arrive(from); else home();
  } catch { if (movedTo(location.origin)) stay(); else home(); }
})();
