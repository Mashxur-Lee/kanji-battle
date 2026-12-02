// 0.9.9.9.9.8 (round 10, the owner: "give AIs custom random profile pictures from internet that are usable, not their portrait"):
// each AI player's picture — a photo or painting of what its name is about, from Wikimedia Commons, every one in the public
// domain or under CC0 (credited in CREDITS.md) — cut to a 256 px square from the middle, into data/ai-avatars/<key>.webp.
// The server gives each AI player its picture once per set (AiPlayers.ensure, AI_PIC: bump it after changing a picture).
//   npx tsx scripts/ai-avatars.mts            (needs ffmpeg: FFMPEG=path, or on the PATH)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { AI_PERSONAS } from '../src/shared/aiplayers';

/** the Commons file for each AI player */
const AI_PICTURES: Record<string, string> = {
  hikari: 'Caspian Sea Sunrise Iran.jpg',
  kenji: 'Late 2010 MacBook Air.jpg',
  mossyfox: 'Vulpes lagopus in Iceland (cropped 3).jpg',
  yuki: 'Forest road Slavne 2017 G8.jpg',
  tanuki: 'Nyctereutes procyonoides - Proceedings of the Zoological Society of London, 1874.jpg',
  ronin: 'Katana exhibition at Matsumoto City Museum.jpg',
  matcha: 'Matcha layout with leaf, tea, and powder.jpg',
  kitsunebi: 'Kuki Chōchin Matsuri 05.jpg',
  hoshi: 'Milky Way and starry night sky (26972689115).jpg',
  daruma: 'Daruma doll, cut out, 03 (cropped).jpg',
  akira: 'Tokyo Tower at night from Shibuya Stream.jpg',
  nekomancer: 'Tabby cat with blue eyes-3336579.jpg',
  tsuki: 'Full moon. 010226.jpg',
  kaze: 'Tsunami by hokusai 19th century.jpg',
  onigiri: 'Onigiri 001.jpg',
  sora: 'Field, corn, Liechtenstein, Mountains, Alps, Vaduz, sky, clouds, landscape.jpg',
  mizu: 'Koi fish in pond 1.jpg',
  ryuu: 'Ukiyo-e dragon 2.jpg',
  kanakitten: 'A kitten in the hand (Flickr).jpg',
  haru: 'Cherry blossom in Yoyogi 2.jpg',
};
const OUT = 'data/ai-avatars';
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const UA = 'KanjiWizardsAvatarScript/1.0 (fetches public-domain profile pictures)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Info = { query: { pages: Record<string, { imageinfo?: { thumburl: string; extmetadata?: { LicenseShortName?: { value: string } } }[] }> } };

mkdirSync(OUT, { recursive: true });
for (const p of AI_PERSONAS) {
  const title = AI_PICTURES[p.key];
  if (!title) { console.log(`${p.key}: no picture listed`); continue; }
  const api = new URL('https://commons.wikimedia.org/w/api.php');
  const q = { action: 'query', format: 'json', titles: `File:${title}`, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '500' };
  for (const [k, v] of Object.entries(q)) api.searchParams.set(k, v);
  let info: Info | null = null;
  for (let t = 0; t < 6 && !info; t++) { // (too many requests: Commons answers in plain text — wait and ask again)
    try { info = (await (await fetch(api, { headers: { 'User-Agent': UA } })).json()) as Info; } catch { await sleep(20000); }
  }
  if (!info) { console.log(`${p.key}: Commons didn't answer - skipped`); continue; }
  const ii = Object.values(info.query.pages)[0]?.imageinfo?.[0];
  const lic = ii?.extmetadata?.LicenseShortName?.value ?? '';
  // only what anyone may use for anything: public domain or CC0
  if (!ii || !/^(cc0|pd|public domain)/i.test(lic)) { console.log(`${p.key}: ${title} is not public domain or CC0 (${lic}) - skipped`); continue; }
  const tmp = `${OUT}/${p.key}.src`;
  writeFileSync(tmp, Buffer.from(await (await fetch(ii.thumburl, { headers: { 'User-Agent': UA } })).arrayBuffer()));
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', tmp, '-vf', "crop='min(iw,ih)':'min(iw,ih)',scale=256:256:flags=lanczos", '-c:v', 'libwebp', '-quality', '84', `${OUT}/${p.key}.webp`]);
  rmSync(tmp);
  console.log(`${p.key}: ${title} (${lic})`);
  await sleep(1500); // (Commons asks scripts to go slowly)
}
