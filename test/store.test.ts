import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { PgStore, cleanUrl } from '../src/server/db/PgStore';
import { FileStore, MemoryStore, type Store } from '../src/server/db/Store';
import { newCard } from '../src/shared/srs';
import { beta } from '../src/shared/progress';
beta.open = false; // these tests check the normal unlock rules (the closed beta opens everything)

// The same contract for every implementation. Postgres runs when TEST_DATABASE_URL is set.
const stores: Array<[string, () => Store]> = [
  ['memory', () => new MemoryStore()],
  ['file', () => new FileStore(path.join(mkdtempSync(path.join(tmpdir(), 'kw-')), 'db.json'))],
];
if (process.env.TEST_DATABASE_URL) stores.push(['postgres', () => new PgStore(process.env.TEST_DATABASE_URL! + (process.env.TEST_DATABASE_URL!.includes('?') ? '&' : '?') + 'channel_binding=require')]);

for (const [name, make] of stores) {
  test(`store contract: ${name}`, async () => {
    const s = make();
    await s.init();
    if (s instanceof PgStore) await (s as any).sql`truncate kw_users cascade`;
    const u = await s.create({ username: 'Mika', passwordHash: 'h', role: 'user' });
    assert.equal(u.username, 'mika');
    assert.deepEqual([u.xp, u.background, u.studyLevels, u.banned, u.newNotice], [0, 'forest', [], false, 0]);
    await assert.rejects(s.create({ username: 'MIKA', passwordHash: 'h', role: 'user' }), /UsernameTaken|Error/);
    assert.equal((await s.findByUsername('MiKa'))!.id, u.id);
    assert.equal(await s.findById('not-a-uuid'), null);
    assert.equal(await s.addXp(u.id, 372), 372);
    assert.equal(await s.addXp(u.id, -1000), 0, 'never negative');
    const upd = await s.update(u.id, { background: 'swamp', studyLevels: ['N5', 'N4'], lastNewDate: '2026-10-09', newNotice: 25, banned: true });
    assert.deepEqual([upd!.background, upd!.studyLevels, upd!.lastNewDate, upd!.newNotice, upd!.banned], ['swamp', ['N5', 'N4'], '2026-10-09', 25, true]);

    const now = 1_700_000_000_000;
    assert.deepEqual([u.dailyNew, u.badges], [25, []]);
    assert.deepEqual((await s.addCards(u.id, [newCard('山:やま', now), newCard('川:かわ', now)])).sort(), ['山:やま', '川:かわ'].sort());
    assert.deepEqual(await s.addCards(u.id, [newCard('山:やま', now), newCard('水:みず', now)]), ['水:みず'], 'existing cards are kept');
    const c = (await s.card(u.id, 'all', '山:やま'))!;
    assert.equal(c.addedAt, now);
    await s.saveCard(u.id, { ...c, state: 'review', intervalDays: 3, due: now + 3 * 86400000, reps: 3 });
    assert.equal(await s.learnedCount(u.id), 1);
    // 0.9.9: missed words get their own cards in Struggling spells; All spells is left as it was
    assert.deepEqual((await s.markStruggling(u.id, ['山:やま', '火:ひ'], now)).sort(), ['山:やま', '火:ひ'].sort());
    assert.deepEqual(await s.markStruggling(u.id, ['山:やま'], now + 5), [], 'already struggling: nothing new');
    const cards = await s.cards(u.id);
    assert.equal(cards.length, 5);
    const yamaAll = cards.find((x) => x.vocabId === '山:やま' && x.deck === 'all')!;
    const yamaStr = cards.find((x) => x.vocabId === '山:やま' && x.deck === 'struggling')!;
    assert.deepEqual([yamaAll.state, yamaAll.struggling], ['review', false], 'All spells keeps its progress');
    assert.deepEqual([yamaStr.state, yamaStr.struggling, yamaStr.due], ['new', true, now]);
    assert.equal(await s.learnedCount(u.id), 1, 'a word counts once');
    assert.equal(await s.removeCards(u.id, 'struggling', ['火:ひ', 'nope']), 1);
    assert.equal((await s.cards(u.id)).length, 4);
    await s.addCustomWord(u.id, { id: 'u:abc', kanji: '魔法陣', reading: 'まほうじん', meaning: 'magic circle', createdAt: now });
    assert.deepEqual((await s.customWords(u.id)).map((w) => w.kanji), ['魔法陣']);
    await s.deleteCustomWord(u.id, 'u:abc');
    assert.equal((await s.customWords(u.id)).length, 0);
    const upd2 = await s.update(u.id, { dailyNew: 60, badges: ['combo-20'] });
    assert.deepEqual([upd2!.dailyNew, upd2!.badges], [60, ['combo-20']]);
    assert.equal((await s.list()).length, 1);
    await s.close?.();
  });
}

test('file store survives a restart', async () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'kw-')), 'db.json');
  const a = new FileStore(file);
  const u = await a.create({ username: 'kenji', passwordHash: 'h', role: 'user' });
  await a.addXp(u.id, 1500);
  await a.addCards(u.id, [newCard('山:やま', 1)]);
  const b = new FileStore(file);
  assert.equal((await b.findById(u.id))!.xp, 1500);
  assert.equal((await b.cards(u.id)).length, 1);
});

test('cleanUrl drops libpq-only options from a Neon connection string', () => {
  const u = cleanUrl('postgresql://neondb_owner:pw@ep-x.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require');
  assert.equal(u, 'postgresql://neondb_owner:pw@ep-x.us-west-2.aws.neon.tech/neondb?sslmode=require');
});

test('XP saved before the steeper levels is converted once, so nobody drops a level', async () => {
  const { writeFileSync } = await import('node:fs');
  const { levelOf } = await import('../src/shared/progress');
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'kw-')), 'db.json');
  // a v0.4-era file: 5,400 XP meant level 5
  writeFileSync(file, JSON.stringify({ users: [{ id: 'u1', username: 'old', passwordHash: 'h', role: 'user', banned: false, createdAt: '2026-01-01', xp: 5400 }], srs: {} }));
  const a = new FileStore(file);
  const u = (await a.findById('u1'))!;
  assert.equal(levelOf(u.xp), 5);
  await a.addXp('u1', 0); // saves in the new format
  assert.equal((await new FileStore(file).findById('u1'))!.xp, u.xp, 'converted only once');
});

test('admin card stats: study-set size and learned cards per user', async () => {
  const s = new MemoryStore();
  const u = await s.create({ username: 'x', passwordHash: 'h', role: 'user' });
  await s.addCards(u.id, [newCard('a', 0), newCard('b', 0)]);
  await s.saveCard(u.id, { ...newCard('a', 0), state: 'review' });
  assert.deepEqual((await s.cardStats())[u.id], { cards: 2, learned: 1 });
});

if (process.env.TEST_DATABASE_URL) {
  // 0.9.9.9.9.9 (round 13): pictures in Cloudflare R2 (src/server/objects.ts) - a stand-in bucket here
  test('postgres: pictures are kept in the bucket, the ones already in the database move there, and go with their owner', async () => {
    const files = new Map<string, Buffer>(); let up = true;
    const bucket = {
      put: async (k: string, d: Buffer) => { if (!up) throw new Error('R2 is down'); files.set(k, Buffer.from(d)); },
      get: async (k: string) => files.get(k) ?? null, del: async (k: string) => { files.delete(k); },
    };
    const plain = new PgStore(process.env.TEST_DATABASE_URL!), s = new PgStore(process.env.TEST_DATABASE_URL!, bucket);
    await plain.init(); await (plain as any).sql`truncate kw_users cascade`; await (plain as any).sql`delete from kw_media`;
    const u = await plain.create({ username: 'painter', passwordHash: 'h', role: 'user' });
    const pic = (n: number) => ({ mime: 'image/webp' as const, data: Buffer.from([n, n, n]) });
    const photo = (id: string, n: number, at = 1000) => ({ id, ownerId: u.id, mime: 'image/webp', data: Buffer.from([n, n, n, n]), at });
    await plain.setAvatar(u.id, pic(1)); await plain.addMedia(photo('old-photo-1', 2));
    assert.equal(files.size, 0);
    // the ones in the database still show, then move
    assert.deepEqual([...(await s.getAvatar(u.id))!.data], [1, 1, 1]);
    assert.equal(await s.moveImages(), 2); assert.equal(files.size, 2); assert.equal(await s.moveImages(), 0);
    assert.deepEqual([...(await s.getAvatar(u.id))!.data], [1, 1, 1]); assert.deepEqual([...(await s.media('old-photo-1'))!.data], [2, 2, 2, 2]);
    assert.equal(Number((await (s as any).sql`select sum(octet_length(data)) as n from kw_media`)[0].n), 0, 'nothing left in the database');
    // a new profile picture: the old file goes
    await s.setAvatar(u.id, pic(3)); assert.equal(files.size, 2); assert.deepEqual([...(await s.getAvatar(u.id))!.data], [3, 3, 3]);
    await s.addMedia(photo('new-photo-1', 4, 2000)); assert.equal(files.size, 3);
    assert.equal(await s.mediaBytesSince(u.id, 0), 8, 'the day\'s limit counts their size, wherever they are');
    // the bucket does not answer: the database keeps it, and it moves later
    up = false; await s.addMedia(photo('late-photo-1', 5, 3000)); up = true;
    assert.equal(files.size, 3); assert.deepEqual([...(await s.media('late-photo-1'))!.data], [5, 5, 5, 5]);
    assert.equal(await s.moveImages(), 1); assert.equal(files.size, 4);
    // photos nobody uses, a picture taken off, an account deleted: their files go too
    assert.equal(await s.sweepMedia(2500), 2); assert.equal(files.size, 2);
    await s.setAvatar(u.id, null); assert.equal(files.size, 1); assert.equal(await s.getAvatar(u.id), null);
    await s.setAvatar(u.id, pic(6)); assert.equal(files.size, 2);
    await s.deleteUser(u.id); assert.equal(files.size, 0);
    await s.close!(); await plain.close!();
  });
  test('postgres: old XP rows are converted once on start, study cards are kept', async () => {
    const s = new PgStore(process.env.TEST_DATABASE_URL!);
    await s.init();
    await (s as any).sql`truncate kw_users cascade`;
    const u = await s.create({ username: 'veteran', passwordHash: 'h', role: 'user' });
    await s.addCards(u.id, [newCard('v1', 0)]);
    await (s as any).sql`update kw_users set xp = 5400, xp_scheme = 1 where id = ${u.id}`;
    // (0.9.9.9.7.3: a start runs the one-off fixes only when the schema code changed — a deploy of such a version)
    const deploy = async () => { await s.setValue('schema', null); await s.init(); };
    await deploy(); // what a deploy does
    const after = (await s.findById(u.id))!;
    assert.equal(after.xp, 15_000 + Math.round(0.4 * 6000));
    await deploy();
    assert.equal((await s.findById(u.id))!.xp, after.xp, 'only once');
    // the SQL conversion matches legacyXpToCurrent exactly
    const { legacyXpToCurrent } = await import('../src/shared/progress');
    const samples = [0, 1, 499, 500, 999, 1000, 1001, 2500, 9999, 12345, 48_000];
    const users = [];
    for (const [i, xp] of samples.entries()) {
      const v = await s.create({ username: `legacy${i}`, passwordHash: 'h', role: 'user' });
      await (s as any).sql`update kw_users set xp = ${xp}, xp_scheme = 1 where id = ${v.id}`;
      users.push(v.id);
    }
    await deploy();
    for (const [i, id] of users.entries()) assert.equal((await s.findById(id))!.xp, legacyXpToCurrent(samples[i]), `xp ${samples[i]}`);
    assert.equal((await s.cards(u.id)).length, 1, 'study set untouched');
    await s.close!();
  });
}

for (const [name, make] of stores) {
  test(`store: wins/losses and profile pictures (${name})`, async () => {
    const s = make();
    await s.init();
    const u = await s.create({ username: `pic-${name}-${Date.now()}`, passwordHash: 'h', role: 'user' });
    await s.addResult(u.id, 'win'); await s.addResult(u.id, 'win'); await s.addResult(u.id, 'loss'); await s.addResult(u.id, 'draw');
    const rec = (await s.findById(u.id))!;
    assert.deepEqual([rec.wins, rec.losses, rec.avatarV], [2, 1, 0]);
    const png = Buffer.from('89504e470d0a1a0a0000', 'hex');
    const v1 = await s.setAvatar(u.id, { mime: 'image/png', data: png });
    assert.ok(v1 > 0);
    assert.deepEqual(await s.getAvatar(u.id), { mime: 'image/png', data: png });
    assert.equal(await s.setAvatar(u.id, null), 0);
    assert.equal(await s.getAvatar(u.id), null);
    assert.equal((await s.findById(u.id))!.avatarV <= 0, true, 'no picture');
    // 0.9.9.9.2: a picture after removing one gets a new version — never one used before
    const v2 = await s.setAvatar(u.id, { mime: 'image/png', data: png });
    assert.ok(v2 > v1, `${v2} > ${v1}`);
    await s.close?.();
  });
}

test('profile pictures: only small real PNG/JPEG/WebP files; an arena from the shop', async () => {
  const { StudyService } = await import('../src/server/study/StudyService');
  const s = new MemoryStore();
  const study = new StudyService(s);
  const u = await s.create({ username: 'p', passwordHash: 'h', role: 'user' });
  const png = 'data:image/png;base64,' + Buffer.from('89504e470d0a1a0a00000000', 'hex').toString('base64');
  await study.setAvatar(u, png);
  const prof = await study.profile((await s.findById(u.id))!);
  assert.match(prof.pic ?? '', new RegExp(`^/api/avatar/${u.id}\\?v=\\d+$`));
  // 0.9.9.9.2: removed, then a new one — a new address (it used to be ?v=1 again, showing the old cached picture)
  await study.setAvatar(u, null);
  assert.equal((await study.profile((await s.findById(u.id))!)).pic, null);
  await study.setAvatar(u, png);
  const again = (await study.profile((await s.findById(u.id))!)).pic;
  assert.ok(again && again !== prof.pic, `${again} vs ${prof.pic}`);
  await assert.rejects(study.setAvatar(u, 'data:image/svg+xml;base64,PHN2Zz4='), /PNG, JPEG or WebP/);
  await assert.rejects(study.setAvatar(u, 'data:image/png;base64,' + Buffer.from('not a png').toString('base64')), /not a valid picture/);
  await assert.rejects(study.setAvatar(u, 'data:image/jpeg;base64,' + Buffer.alloc(70_000, 0xff).toString('base64')), /too large/);
  // backgrounds: the castle is bought (0.9.9.9.9.9 round 14)
  await assert.rejects(study.setBackground(u, 'castle'), /shop/);
  await s.changeWallet(u.id, (w) => { w.items.push('arena:castle'); });
  await study.setBackground((await s.findById(u.id))!, 'castle');
  assert.equal((await s.findById(u.id))!.background, 'castle');
});

for (const [name, make] of stores) {
  test(`store: match history keeps only the newest 15, list without the heavy parts, detail with them (${name})`, async () => {
    const { MATCH_HISTORY_LIMIT } = await import('../src/server/db/Store');
    const s = make();
    await s.init();
    const u = await s.create({ username: `hist-${name}-${Date.now()}`, passwordHash: 'h', role: 'user' });
    const stats = { [u.id]: { damageDealt: 300, attempts: 4, correct: 3, accuracy: 0.75, avgResponseMs: 2100, bestCombo: 2, words: [], struggled: [] } };
    for (let i = 0; i < MATCH_HISTORY_LIMIT + 3; i++) {
      await s.addMatch(u.id, {
        mode: i % 2 ? 'deck' : 'reading', outcome: i % 3 ? 'win' : 'loss', character: i % 2 ? 'witch' : 'kid', at: 1_700_000_000_000 + i,
        opponents: [{ id: 'bot-1', name: 'Oni (AI N3)', bot: true, character: 'wizard' }],
        you: u.id, players: [], winnerId: u.id, teamWon: null, reason: 'ko', stats,
      });
    }
    const list = await s.matches(u.id, 100);
    assert.equal(list.length, MATCH_HISTORY_LIMIT);
    assert.equal(list[0].at, 1_700_000_000_000 + MATCH_HISTORY_LIMIT + 2, 'newest first');
    const newest = MATCH_HISTORY_LIMIT + 2;
    assert.deepEqual([list[0].mode, list[0].character, list[0].opponents[0].name], [newest % 2 ? 'deck' : 'reading', newest % 2 ? 'witch' : 'kid', 'Oni (AI N3)']);
    assert.equal(MATCH_HISTORY_LIMIT, 15);
    assert.equal((list[0] as any).stats, undefined, 'the list stays small');
    const d = (await s.match(u.id, list[0].id))!;
    assert.equal(d.stats[u.id].correct, 3);
    assert.equal(await s.match(u.id, 'nope'), null);
    const other = await s.create({ username: `hist2-${name}-${Date.now()}`, passwordHash: 'h', role: 'user' });
    assert.equal(await s.match(other.id, list[0].id), null, "someone else's match");
    await s.close?.();
  });
}

for (const [name, make] of stores) {
  test(`store: the combo flame colour and staff skin are saved (${name})`, async () => {
    const s = make();
    await s.init();
    const u = await s.create({ username: `flm-${name}-${Date.now()}`, passwordHash: 'h', role: 'user' });
    assert.equal(u.flame, 'blue');
    assert.equal((await s.update(u.id, { flame: 'purple' }))!.flame, 'purple');
    assert.equal((await s.findById(u.id))!.flame, 'purple');
    assert.equal(u.staff, 'verdant');
    assert.equal((await s.update(u.id, { staff: 'storm' }))!.staff, 'storm');
    assert.equal((await s.findById(u.id))!.staff, 'storm');
    await s.close?.();
  });
}

for (const [name, make] of stores) {
  // 0.9.9.9.9.9 (round 14)
  test(`store: the purse - a new one is whole, changes are saved one after another, a refused one changes nothing (${name})`, async () => {
    const s = make();
    await s.init();
    const u = await s.create({ username: `purse-${name}-${Date.now()}`, passwordHash: 'h', role: 'user' });
    const first = (await s.changeWallet(u.id, (w) => { w.coins += 5; return w.keys; }))!;
    assert.equal(first.wallet.coins, 5); assert.equal(first.out, first.wallet.keys);
    await Promise.all(Array.from({ length: 8 }, () => s.changeWallet(u.id, (w) => { w.coins += 10; w.own = { ...w.own, void: (w.own.void ?? 0) + 1 }; })));
    let w = (await s.findById(u.id))!.wallet!;
    assert.equal(w.coins, 85, 'eight at once: none lost'); assert.equal(w.own.void, 8);
    await assert.rejects(s.changeWallet(u.id, (x) => { x.coins = 0; throw new Error('no'); }), /no/);
    w = (await s.findById(u.id))!.wallet!;
    assert.equal(w.coins, 85, 'a change that throws leaves it as it was');
    assert.equal(await s.changeWallet('nobody', () => 1), null);
    await s.close?.();
  });
}

for (const [name, make] of stores) {
  test(`store: activity, daily challenge results, friends, tutorial and unlocks (${name})`, async () => {
    const s = make();
    await s.init();
    const tag = `${name}-${Date.now().toString(36)}`;
    const a = await s.create({ username: `act-a-${tag}`, passwordHash: 'h', role: 'user' });
    const b = await s.create({ username: `act-b-${tag}`, passwordHash: 'h', role: 'user' });
    const c = await s.create({ username: `act-c-${tag}`, passwordHash: 'h', role: 'user' });
    assert.equal(a.tutorialDone, false, 'new accounts get the tutorial');
    assert.deepEqual(a.unlocks, []);
    assert.equal((await s.update(a.id, { tutorialDone: true, unlocks: ['flame:harvest'] }))!.unlocks[0], 'flame:harvest');
    // activity adds up per day
    await s.addActivity(a.id, '2026-10-01', { login: true });
    await s.addActivity(a.id, '2026-10-01', { reviews: 3, games: 1, wins: 1, xp: 300 });
    await s.addActivity(a.id, '2026-10-02', { reviews: 2 });
    const act = await s.activity(a.id, '2026-10-01');
    assert.deepEqual(act.map((d) => [d.day, d.login, d.reviews, d.games, d.wins, d.xp]), [['2026-10-01', true, 3, 1, 1, 300], ['2026-10-02', false, 2, 0, 0, 0]]);
    assert.equal((await s.activity(a.id, '2026-10-02')).length, 1);
    // daily challenge: one result per player per day, best first
    const day = `2099-01-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`;
    if (s instanceof PgStore) await (s as any).sql`delete from kw_daily where day = ${day}`;
    assert.equal(await s.saveDaily(day, a.id, 7, 50_000, '1110111011'), true);
    assert.equal(await s.saveDaily(day, a.id, 10, 1), false, 'only one try');
    await s.saveDaily(day, b.id, 7, 40_000);
    await s.saveDaily(day, c.id, 9, 90_000);
    assert.deepEqual((await s.dailyBoard(day, 10)).map((r) => r.userId), [c.id, b.id, a.id]);
    assert.equal(await s.dailyBetter(day, 7, 50_000), 2);
    assert.deepEqual(await s.daily(day, a.id), { correct: 7, ms: 50_000, marks: '1110111011' });
    // friends: request → incoming / outgoing → accept; a mutual request accepts at once; remove
    assert.equal(await s.requestFriend(a.id, b.id), 'requested');
    assert.equal(await s.requestFriend(a.id, b.id), 'exists');
    assert.deepEqual((await s.friends(a.id)).map((f) => [f.id, f.status]), [[b.id, 'outgoing']]);
    assert.deepEqual((await s.friends(b.id)).map((f) => [f.id, f.status]), [[a.id, 'incoming']]);
    assert.equal(await s.acceptFriend(b.id, a.id), true);
    assert.deepEqual((await s.friends(b.id)).map((f) => f.status), ['accepted']);
    await s.requestFriend(c.id, a.id);
    assert.equal(await s.requestFriend(a.id, c.id), 'accepted', 'both asked: friends');
    assert.equal((await s.friends(a.id)).filter((f) => f.status === 'accepted').length, 2);
    await s.removeFriend(a.id, b.id);
    assert.deepEqual((await s.friends(b.id)), []);
    await s.close?.();
  });
}

for (const [name, make] of stores) {
  test(`delete an account and everything of it (0.9.9.3.1): ${name}`, async () => {
    const s = make();
    await s.init();
    const a = await s.create({ username: `gone${Date.now() % 100000}`, passwordHash: 'h', role: 'user' });
    const b = await s.create({ username: `stay${Date.now() % 100000}`, passwordHash: 'h', role: 'user' });
    await s.saveCard(a.id, newCard('n5-1', Date.now()));
    await s.addActivity(a.id, '2026-10-16', { reviews: 3 });
    await s.requestFriend(a.id, b.id);
    assert.equal(await s.deleteUser(a.id), true);
    assert.equal(await s.findById(a.id), null);
    assert.equal((await s.cards(a.id)).length, 0);
    assert.equal((await s.activity(a.id, '2026-01-01')).length, 0);
    assert.ok(await s.findById(b.id), 'other accounts stay');
    assert.equal(await s.deleteUser(a.id), false, 'already gone');
  });
}

for (const [name, make] of stores) {
  test(`store: the same open error is one row with a count (0.9.9.9.5, ${name})`, async () => {
    const s = make();
    await s.init();
    const text = `[server] test-${name}-${Date.now()}: boom`;
    await s.addReport({ kind: 'error', userId: null, username: '', text, meta: 'a', at: 1 });
    await s.addReport({ kind: 'error', userId: null, username: '', text, meta: 'b', at: 2 });
    await s.addReport({ kind: 'bug', userId: null, username: '', text, meta: '', at: 3 }); // a bug report is never merged
    let mine = (await s.reports(300)).filter((r) => r.text === text);
    const err = mine.find((r) => r.kind === 'error')!;
    assert.equal(mine.filter((r) => r.kind === 'error').length, 1);
    assert.deepEqual([err.count, err.meta, err.at], [2, 'b', 2]);
    await s.setReportDone(err.id, true);
    await s.addReport({ kind: 'error', userId: null, username: '', text, meta: 'c', at: 4 });
    mine = (await s.reports(300)).filter((r) => r.text === text && r.kind === 'error');
    assert.equal(mine.length, 2, 'after Done: a new row');
    for (const r of await s.reports(300)) if (r.text === text) await s.deleteReport(r.id);
    await s.close?.();
  });
}

for (const [name, make] of stores) {
  test(`store: kana progress and push tokens are saved; accounts by push token (0.9.9.9.5, ${name})`, async () => {
    const s = make();
    await s.init();
    const u = await s.create({ username: `push-${name}-${Date.now()}`, passwordHash: 'h', role: 'user' });
    assert.deepEqual(u.pushTokens ?? [], []);
    const tok = `tok-${name}-${Date.now()}-${'y'.repeat(24)}`;
    await s.update(u.id, { pushTokens: [tok], kana: { あ: { s: 3, m: true } } });
    const back = (await s.findById(u.id))!;
    assert.deepEqual(back.pushTokens, [tok]);
    assert.deepEqual(back.kana, { あ: { s: 3, m: true } });
    assert.deepEqual((await s.usersWithPushToken!(tok)).map((x) => x.id), [u.id]);
    assert.deepEqual(await s.usersWithPushToken!(`${tok}-none`), []);
    await s.update(u.id, { pushTokens: [] });
    assert.deepEqual(await s.usersWithPushToken!(tok), []);
    await s.close?.();
  });
}

for (const [name, make] of stores) {
  test(`store: an open player report holds its replays, and a deleted account goes from the reports (0.9.9.9.9.9 round 13, ${name})`, async () => {
    const s = make();
    await s.init();
    const tag = `${name[0]}${Date.now().toString(36)}`, mk = (n: string) => s.create({ username: `${n}${tag}`.slice(0, 16), passwordHash: 'h', role: 'user' });
    const a = await mk('ra'), b = await mk('rb'), held = `held${tag}`.padEnd(16, '0').slice(0, 16), loose = `loos${tag}`.padEnd(16, '0').slice(0, 16);
    await s.saveReplay(held, 1000, Buffer.from('x')); await s.saveReplay(loose, 1000, Buffer.from('x'));
    const line = (from: string, text: string) => ({ id: text, from, text, at: 1 });
    await s.addReport({ kind: 'report', userId: a.id, username: a.username, text: tag, at: 5, meta: JSON.stringify({ target: b.id, evidence: { chat: [line(a.id, 'from-a'), line(b.id, 'from-b')], rooms: [], replays: [held] } }) });
    const mine = async () => (await s.reports(500)).find((r) => r.text === tag);
    await s.sweepReplays(2000); await s.trimReplays(0);
    assert.deepEqual([!!(await s.replay(held)), !!(await s.replay(loose))], [true, false]);
    await s.deleteUser(a.id);
    assert.ok((await mine())!.meta.includes('from-b') && !(await mine())!.meta.includes('from-a'));
    await s.setReportDone((await mine())!.id, true);
    await s.sweepReplays(2000);
    assert.equal(await s.replay(held), null, 'done: the replay goes with the others');
    await s.deleteUser(b.id);
    assert.equal(await mine(), undefined);
    await s.close?.();
  });
}

// 0.9.9.9.9.9 (round 14): scripts/move-db.mts - the whole database into a new one, and every row the same there
test('round 14: the database moves to a new place, row for row', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  const { copyDb } = await import('../src/server/db/copyDb');
  const postgres = (await import('postgres')).default;
  const at = new URL(process.env.TEST_DATABASE_URL!), admin = postgres(process.env.TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
  const names = ['kw_move_from', 'kw_move_to'], url = (n: string) => { const u = new URL(at); u.pathname = `/${n}`; return u.toString(); };
  for (const n of names) { await admin.unsafe(`drop database if exists ${n} with (force)`); await admin.unsafe(`create database ${n}`); }
  const a = new PgStore(url(names[0]));
  await a.init();
  const [mika, ren] = [await a.create({ username: 'Mika', passwordHash: 'h:1\\2\t\n|', role: 'user', email: 'm@example.com' }), await a.create({ username: 'Ren', passwordHash: 'h', role: 'admin' })];
  await a.update(mika.id, { studyLevels: ['N5', 'N4'], unlocks: ['staff:storm', 'a,b "c" {d}'], nickname: 'ミカ \\N 🧙' });
  await a.addCards(mika.id, Array.from({ length: 500 }, (_, i) => newCard(`語${i}:ご${i}`, 1_700_000_000_000 + i)));
  await a.setAvatar(mika.id, { mime: 'image/webp', data: Buffer.from(Array.from({ length: 4096 }, (_, i) => i % 256)) });
  await a.setValue('wallet-note', '{"keys":10}');
  const sa = (a as unknown as { sql: import('postgres').Sql }).sql;
  await a.requestFriend(mika.id, ren.id);
  const copied = await copyDb(url(names[0]), url(names[1]));
  assert.ok(copied.some((x) => x.table === 'kw_cards' && x.rows === 500));
  const sb = postgres(url(names[1]), { max: 1 });
  for (const { table } of copied) {
    const sum = async (s: import('postgres').Sql) => (await s.unsafe(`select count(*)::int as n, md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by to_jsonb(t)::text), '')) as h from ${table} t`))[0];
    assert.deepEqual({ ...(await sum(sb)) }, { ...(await sum(sa)) }, table);
  }
  // the game runs on it: the same account, and the numbered rows go on
  const b = new PgStore(url(names[1])); await b.init();
  assert.equal((await b.findByUsername('mika'))!.nickname, 'ミカ \\N 🧙');
  assert.equal((await b.cards(mika.id)).length, 500);
  await assert.rejects(copyDb(url(names[0]), url(names[1])), /already has 2 accounts/, 'never over a database in use');
  await assert.rejects(copyDb(url(names[0]), url(names[0])), /same database/);
  await Promise.all([a.close(), b.close(), sb.end()]);
  for (const n of names) await admin.unsafe(`drop database if exists ${n} with (force)`);
  await admin.end();
});
