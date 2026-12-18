// 0.9.9.9.9.8 (round 8, the owner: "in russian language a lot of words remain in english, check that thoroughly"): every UI
// string the game shows — index.html's text and labels, the client's literal texts (h(…, 'text'), textContent, toast,
// confirmBox, titles, placeholders), the names of staffs, flames, borders, arenas, achievements — run through the Russian
// translation; prints the ones that come back unchanged. `npx tsx scripts/check-ru.mts` (--all: also short and odd ones)
import { readFileSync, readdirSync } from 'node:fs';

(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => (k === 'kb:lang' ? 'ru' : null), setItem: () => {}, removeItem: () => {} };
const { tr } = await import('../src/client/i18n');

const out = new Map<string, Set<string>>();
/** kept in English on purpose: the name, the page's meta text (search engines), CAST!, examples of Japanese, the tier names
 * (shown only as "Gold ★★★", which a pattern translates) */
const KEEP = new Set(['Bronze', 'Silver', 'Gold', 'Sapphire', 'Ruby', '+500 XP', 'CAST! ✦', 'CAST!', 'Wizards', 'JMdict © EDRDG (CC BY-SA 4.0)', 'Language · Язык', 'かんじ - kanji', 'Kanji Wizards - learn kanji by dueling', 'Kanji Wizards needs JavaScript to play.',
  // (0.9.9.9.9.9 round 10) the names in About's credits and the contact address, which the check had skipped
  'KanjiWizards.apk', 'tanos.co.uk', 'JMdict / EDICT', 'CC BY-SA 4.0', 'KanjiCanvas', 'KanjiVG', 'three.js', 'Postgres.js', 'Electron', 'Rubber Band',
  'VCSL and VSCO 2', 'OpenGameArt', 'Poly Haven', 'WebXR Input Profiles', '(MIT, © 2019 Amazon).', 'Wikimedia Commons', 'lichess chess-openings', 'Kenney', 'Stockfish', 'stockfish.js', 'kanjiwizards.game@gmail.com',
  // (round 14) these have their Russian beside them, or are translated whole ("3 words added", "N3 · away")
  'Your sign-in couldn’t be brought over.', '- current', 'word added', 'words added', '· away']);
const note = (s: string, where: string) => {
  const t = s.replace(/\s+/g, ' ').trim();
  if (!/[A-Za-z]{2,}/.test(t) || /^[\w-]+$/.test(t) && !/^[A-Z][a-z]/.test(t)) return; // ids, classes, keys
  if (/[а-яё]{3}/i.test(t)) return; // (0.9.9.9.9.9 round 13: already Russian - the moving page has its own two languages)
  if (/^(https?:|\/|#|\.|data:|[a-z]+\/[a-z])/.test(t) || /[{}<>=;]|=>/.test(t)) return; // urls, paths, code
  if (/^(N[1-5]|JLPT|AI|XP|OK|GIF|GIPHY|UTC|BPM|VOICEVOX|Kanji Wizards|Android|Windows|Chrome|Edge|APK|Esc|Enter|Tab|Space|Ctrl|Shift)$/.test(t)) return;
  if (tr(t) !== t || KEEP.has(t) || /^Kanji Wizards is a free multiplayer game/.test(t) || t.includes('\\t')) return; // (an import example: words and tabs)
  if (!out.has(t)) out.set(t, new Set());
  out.get(t)!.add(where);
};

// index.html: text between tags, and the labels people read
const html = readFileSync('public/index.html', 'utf8')
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, '')
  // (0.9.9.9.9.9 round 10: not an <input lang="ja">: it has no end tag, so it hid ~27,000 characters of the page)
  .replace(/<(?!input\b)([a-z]+)[^>]*(lang="ja"|data-no-i18n)[^>]*>[\s\S]*?<\/\1>/g, '<i></i>'); // (round 10: a gap, so the texts around it stay apart)
for (const m of html.matchAll(/>([^<>]+)</g)) note(m[1].replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’'), 'index.html');
for (const m of html.matchAll(/(?:placeholder|title|aria-label)="([^"]+)"/g)) note(m[1], 'index.html');

// the client: literal texts in the places that show them
const files = readdirSync('src/client').filter((f) => f.endsWith('.ts')).map((f) => `src/client/${f}`);
const lit = String.raw`'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"`;
const pats = [
  new RegExp(String.raw`\b(?:h|el)\(\s*'[^']*'\s*,\s*'[^']*'\s*,\s*(?:${lit})`, 'g'), // h('b', 'cls', 'Text')
  new RegExp(String.raw`\.textContent\s*=\s*(?:${lit})`, 'g'),
  new RegExp(String.raw`\b(?:tr|toast|confirmBox|setError|alertBox)\(\s*(?:${lit})`, 'g'),
  new RegExp(String.raw`\b(?:title|placeholder|'aria-label'|label|name|how|text|hint|sub|desc)\s*:\s*(?:${lit})`, 'g'),
  new RegExp(String.raw`\.(?:title|placeholder)\s*=\s*(?:${lit})`, 'g'),
];
for (const f of files) {
  if (f.endsWith('/i18n.ts')) continue;
  const src = readFileSync(f, 'utf8');
  for (const re of pats) for (const m of src.matchAll(re)) { const s = (m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, ' '); if (s) note(s, f.replace('src/client/', '')); }
  // (0.9.9.9.9.9 round 14) one of two texts: tr(x ? 'One' : 'Other'), h('b', 'cls', x ? 'One' : 'Other'), textContent = x ? … - "Reward:" was missed so
  const two = new RegExp(String.raw`(?:\b(?:tr|toast)\(|\b(?:h|el)\(\s*'[^']*'\s*,\s*'[^']*'\s*,|\.(?:textContent|title|placeholder)\s*=)\s*[^'"\n;,]*\?\s*(?:${lit})\s*:\s*(?:${lit})`, 'g');
  for (const m of src.matchAll(two)) for (const s of [m[1] ?? m[2], m[3] ?? m[4]]) if (s) note(s.replace(/\\'/g, "'"), f.replace('src/client/', ''));
  // confirmBox's other texts (its 2nd-4th strings)
  for (const m of src.matchAll(/confirmBox\(([^)]*)\)/g)) for (const x of m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) note(x[1].replace(/\\'/g, "'"), f.replace('src/client/', ''));
}

// the shared names people see: staffs, flames, borders, arenas, characters, poses, achievements, modes, leagues
const progress = await import('../src/shared/progress');
const named = (list: unknown, where: string) => { if (Array.isArray(list)) for (const x of list as Array<Record<string, unknown>>) for (const k of ['name', 'label', 'desc', 'how', 'title']) if (typeof x?.[k] === 'string') note(x[k] as string, where); };
for (const [k, v] of Object.entries(progress)) if (Array.isArray(v)) named(v, `progress.${k}`);
const ach = await import('../src/shared/achievements');
named(ach.ACHIEVEMENTS as unknown as unknown[], 'achievements');
const proto = await import('../src/shared/protocol');
for (const v of Object.values(proto.MODE_LABEL)) note(v, 'MODE_LABEL');
for (const v of Object.values(proto.LEVEL_LABEL)) note(v, 'LEVEL_LABEL');

const rows = [...out.entries()].sort((a, b) => [...a[1]][0].localeCompare([...b[1]][0]));
const all = process.argv.includes('--all');
let n = 0;
for (const [s, where] of rows) {
  if (!all && (s.length < 3 || /^[A-Z]?[a-z]?$/.test(s))) continue;
  n++;
  console.log(`${[...where].slice(0, 2).join(', ').padEnd(26)} ${s}`);
}
console.log(`\n${n} strings show in English when the game is in Russian`);
