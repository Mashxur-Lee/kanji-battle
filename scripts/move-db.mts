// 0.9.9.9.9.9 (round 14): `npx tsx scripts/move-db.mts` copies the game's whole database into another, empty one (a new Neon project has a
// full month's free hours). It asks for the two addresses here and shows neither: they are passwords - never in a file, a chat or a commit.
// The old database is only read. Then: the new address as DATABASE_URL in Render (docs/SETUP.md).
// On Windows: npx.cmd tsx scripts/move-db.mts (PowerShell refuses plain npx). Copy an address, then press Enter: it is taken from the clipboard
// (the owner: "it wont let me paste old url" - a pasted password showed nothing, so it looked as if nothing happened).
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { copyDb } from '../src/server/db/copyDb';

const clipboard = (): string => {
  try {
    if (process.platform === 'win32') return execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { encoding: 'utf8', windowsHide: true });
    if (process.platform === 'darwin') return execFileSync('pbpaste', { encoding: 'utf8' });
  } catch { /* no clipboard: pasting it still works */ }
  return '';
};
/** the address in what was copied: psql '…', DATABASE_URL=… and quotes fall away */
const address = (x: string) => /postgres(?:ql)?:\/\/[^\s'"]+@[^\s'"]+\/[^\s'"]+/.exec(x)?.[0].replace(/-pooler(?=\.[^/]*neon\.tech)/, '') ?? ''; // (Neon's direct address: steadier for a long copy)
const host = (u: string) => /@([^/:]+)/.exec(u)![1];
function ask(q: string): Promise<string> {
  return new Promise((ok) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let quiet = false;
    (rl as unknown as { _writeToOutput(s: string): void })._writeToOutput = (s) => { if (!quiet) process.stdout.write(s); };
    rl.on('close', () => process.exit(1)); // (Ctrl+C)
    rl.question(q, (x) => { rl.removeAllListeners('close'); rl.close(); process.stdout.write('\n'); ok(x); });
    quiet = true;
  });
}
async function get(name: string, not = ''): Promise<string> {
  for (;;) {
    const typed = await ask(`${name}\n   Copy it, come back here and press Enter: `), u = address(typed) || address(clipboard());
    if (!u) console.log('   That is not a database address. It starts with postgresql:// - copy the whole of it and press Enter again.\n');
    else if (/:\*+@/.test(u)) console.log('   The password in it is hidden (****). Copy it with the Copy button, or press Show password first, then Enter.\n');
    else if (u === not) console.log('   That is the old address again. Copy the new one and press Enter.\n');
    else { console.log(`   Got it: ${host(u)}\n`); return u; }
  }
}
console.log('Copies the Kanji Wizards database into a new one. The addresses stay on this computer; only the name of the server is shown.\n');
const from = await get('1. The OLD database (Render -> Environment -> DATABASE_URL).');
const to = await get('2. The NEW, empty database (the new Neon project -> Connect, Connection pooling off).', from);
console.log('Copying…');
try {
  const r = await copyDb(from, to, { log: (l) => console.log(l) });
  console.log(`\nDone: ${r.reduce((s, x) => s + x.rows, 0)} rows in ${r.length} tables, every count checked.`);
  console.log('Now in Render: Environment -> DATABASE_URL -> paste the NEW address -> Save. Play a little, then look that your account is as it was.');
  console.log('Keep the old project for a week or two, in case.');
} catch (e) { console.log(`\nStopped: ${(e as Error).message}\nNothing in the old database was changed.`); process.exit(1); }
