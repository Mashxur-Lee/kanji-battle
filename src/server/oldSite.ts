// 0.9.9.9.9.9 (round 13): at the old address, search engines and link previews are told for good (301) where the game is now,
// and so is anyone who opens one of its plain pages there. A person's browser gets the game's page, which brings the
// sign-in along (client/move.ts); an app from before the move stays where it is.
import { OLD_SITE, SITE, oldApp } from '../shared/site';

const OLD_HOST = new URL(OLD_SITE).host;
const PAGES = /^\/(robots\.txt|sitemap\.xml|llms\.txt|(privacy|terms|about|about-ru)\.html)$/;
const BOT = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|preview|GPTBot|ChatGPT|Claude|Perplexity|Google-|Yandex|Bing/i;
export function movedPage(host: unknown, ua: unknown, method: unknown, path: string): string | null {
  if (host !== OLD_HOST || (method !== 'GET' && method !== 'HEAD')) return null;
  const who = String(ua ?? '');
  if (oldApp(who)) return null;
  if (PAGES.test(path)) return SITE + path;
  return (path === '/' || path === '/index.html') && BOT.test(who) ? `${SITE}/` : null;
}
