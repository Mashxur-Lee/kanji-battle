// 0.9.9.9.9.9 (round 14): `npx tsx scripts/move-db.mts` copies the game's whole database into another, empty one (a new Neon project has a
// full month's free hours). It asks for the two addresses here and shows neither: they are passwords - never in a file, a chat or a commit.
// The old database is only read. Then: the new address as DATABASE_URL in Render (docs/SETUP.md).
import { createInterface } from 'node:readline';
import { copyDb } from '../src/server/db/copyDb';

function ask(q: string): Promise<string> {
  return new Promise((ok) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let quiet = false;
    (rl as unknown as { _writeToOutput(s: string): void })._writeToOutput = (s) => { if (!quiet) process.stdout.write(s); };
    rl.question(q, (a) => { rl.close(); process.stdout.write(`\n  got it (${a.trim().length} characters)\n`); ok(a.trim().replace(/^psql\s+/, '').replace(/^['"]|['"]$/g, '')); });
    quiet = true;
  });
}
const good = (u: string) => /^postgres(ql)?:\/\/\S+@\S+\/\S+/.test(u);
console.log('Copies the Kanji Wizards database into a new one. What you paste stays on this computer and is not shown.\n');
const from = await ask('1. The OLD database (DATABASE_URL in Render), then Enter: ');
if (!good(from)) { console.log('That is not a database address: it starts with postgresql://'); process.exit(1); }
const to = await ask('2. The NEW, empty database (Connect in the new Neon project), then Enter: ');
if (!good(to)) { console.log('That is not a database address: it starts with postgresql://'); process.exit(1); }
console.log('\nCopying…');
try {
  const r = await copyDb(from, to, { log: (l) => console.log(l) });
  console.log(`\nDone: ${r.reduce((s, x) => s + x.rows, 0)} rows in ${r.length} tables, every count checked.`);
  console.log('Now in Render: Environment -> DATABASE_URL -> paste the NEW address -> Save. Play a little, then look that your account is as it was.');
  console.log('Keep the old project for a week or two, in case.');
} catch (e) { console.log(`\nStopped: ${(e as Error).message}\nNothing in the old database was changed.`); process.exit(1); }
