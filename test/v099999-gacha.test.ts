// 0.9.9.9.9.9 (round 14): keys, chests, coins, the shop, the day's tasks (shared/gacha.ts, server/study/WalletService.ts)
import assert from 'node:assert/strict';
import test from 'node:test';
import { AuthService } from '../src/server/auth/AuthService';
import { TokenSigner } from '../src/server/auth/tokens';
import { MemoryStore } from '../src/server/db/Store';
import { createApiRouter } from '../src/server/router';
import { StudyService } from '../src/server/study/StudyService';
import { lookOf } from '../src/server/study/look';
import { addRewards, complete, copiesOf, DAILY_TASKS, dayPoints, DUPLICATE, goldChance, MILESTONES, newWallet, ODDS, openChest, ownsItem, ownsWeapon, prizeCode, prizeFrom, raysOf, SHOP, WELCOME_KEYS, type Prize } from '../src/shared/gacha';
import { coloursOf, FLAMES, LEAGUE_KEYS, MONTH_REWARD, POSE_DEFS, STAFFS, weaponOf, WEAPON_KINDS } from '../src/shared/progress';
import { seededRng } from '../src/shared/rng';
import { WEAPON_JP } from '../src/shared/weaponnames';
import { StrokeData } from '../src/server/handwriting/strokeData';
import { existsSync, readFileSync } from 'node:fs';

const DAY = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
async function world() {
  const store = new MemoryStore();
  const auth = new AuthService(store, new TokenSigner('x'.repeat(40)));
  const study = new StudyService(store);
  const u = await store.create({ username: 'aya', passwordHash: 'x', role: 'user' });
  const now = async () => (await store.findById(u.id))!;
  return { store, auth, study, id: u.id, now, p: study.progress, w: study.progress.wallet };
}

test('round 14: five weapons of each kind from 2 to 5 stars, and three more colours of every one', () => {
  for (const k of WEAPON_KINDS) {
    const base = STAFFS.filter((s) => s.kind === k && !s.base);
    assert.deepEqual(base.map((s) => s.rarity), [2, 3, 4, 4, 5], k);
    for (const b of base) {
      const c = coloursOf(b.id);
      assert.equal(c.length, 4, `${b.id}: itself and three colours`);
      assert.ok(c.every((x) => x.kind === k && x.rarity === b.rarity && weaponOf(x.id) === b.id));
      assert.equal(new Set(c.map((x) => x.gem)).size, 4, `${b.id}: four different lights`);
    }
  }
  assert.equal(new Set(STAFFS.map((s) => s.id)).size, 60); assert.equal(new Set(STAFFS.map((s) => s.name)).size, 60);
  assert.deepEqual(STAFFS.filter((s) => s.rarity === 5 && !s.base).map((s) => s.id), ['void', 'dragonfang', 'heaventome'], 'the owner\'s three golds: "only void staff of all staffs is 5 star, same for celestial and the white book"');
  for (const id of ['frost', 'blossom', 'jade', 'abyss', 'moon', 'maple']) assert.ok(STAFFS.find((s) => s.id === id)?.base, `${id} stays, as a colour`);
  assert.ok(FLAMES.slice(1).every((f) => f.rarity === 3) && POSE_DEFS.slice(1).every((f) => f.rarity === 3), 'omnipotence effects and combo poses: 3 stars');
});

test('round 14: a new purse has the three first weapons and nothing else; copies open the colours in order', () => {
  const w = newWallet();
  assert.deepEqual(STAFFS.filter((s) => ownsWeapon(w, s.id)).map((s) => s.id), ['verdant', 'iron', 'primer']);
  w.own.katana = 1; assert.ok(ownsWeapon(w, 'katana') && !ownsWeapon(w, 'sakurablade'));
  w.own.katana = 2; assert.ok(ownsWeapon(w, 'sakurablade') && !ownsWeapon(w, 'bloodmoon'));
  w.own.katana = 4; assert.ok(ownsWeapon(w, 'midnight'));
  w.own.verdant = 1; assert.equal(copiesOf(w, 'verdant'), 2, 'the first copy was there already'); assert.ok(ownsWeapon(w, 'blossom') && !ownsWeapon(w, 'moon'));
  assert.ok(!ownsWeapon(w, 'nothing'));
  assert.ok(ownsItem(w, 'flame', 'blue') && !ownsItem(w, 'flame', 'sakura') && ownsItem(w, 'arena', 'forest') && !ownsItem(w, 'arena', 'castle') && ownsItem(w, 'pose', 'none'));
  assert.ok(!ownsItem(w, 'flame', 'nonsense'));
});

test('round 14: gold by the 60th chest at the latest, purple by the 10th; the counters start over with a win; the odds are as shown', () => {
  assert.equal(goldChance(0), 0.01); assert.equal(goldChance(43), 0.01); assert.ok(Math.abs(goldChance(44) - 0.08) < 1e-9); assert.equal(goldChance(59), 1);
  const w = newWallet(), never = () => 0.999;
  const got: Prize[] = []; for (let i = 0; i < 10; i++) got.push(openChest(w, 'staff', never));
  assert.deepEqual(got.map((p) => p.rarity), [2, 2, 2, 2, 2, 2, 2, 2, 2, 4], 'the worst luck there is: the 10th is purple');
  const rng = seededRng('seven'); let gold = 0, purple = 0, since = 0, sinceP = 0, worst = 0, worstP = 0; const N = 60_000, first = newWallet();
  for (let i = 0; i < N; i++) {
    first.own = {}; // (a weapon complete would come as coins)
    const p = openChest(first, 'sword', rng);
    since++; sinceP++;
    if (p.rarity === 5) { gold++; worst = Math.max(worst, since); since = 0; sinceP = 0; assert.equal(first.pity.sword!.gold, 0); }
    if (p.rarity === 4) { purple++; worstP = Math.max(worstP, sinceP); sinceP = 0; assert.equal(first.pity.sword!.purple, 0); }
  }
  assert.ok(worst <= ODDS.hard && worstP <= ODDS.purpleEvery, `${worst} ${worstP}`);
  assert.ok(N / gold > 36 && N / gold < 43, `a gold every ~39 chests: ${(N / gold).toFixed(1)}`);
  assert.ok((N - gold - purple) / N > 0.78 && (N - gold - purple) / N < 0.86, 'about 80 in 100 are blue');
  assert.equal(first.pity.staff, undefined, 'each banner counts for itself');
});

test('round 14: the more stars, the rarer (the owner: coins and XP are 2 stars, and 2 stars come more often than 3)', () => {
  const b = ODDS.blue; assert.ok(b.w2 > b.w3, 'a 2-star weapon more often than a 3-star one'); assert.equal(b.w3 + b.w2 + b.coins + b.xp, 100);
  const rng = seededRng('stars'), n = { 2: 0, 3: 0, 4: 0, 5: 0 };
  for (let i = 0; i < 20_000; i++) { const p = openChest(newWallet(), 'book', rng); n[p.rarity]++; if (p.kind !== 'weapon') assert.equal(p.rarity, 2); }
  assert.ok(n[2] > n[3] && n[3] > n[4] && n[4] > n[5], JSON.stringify(n));
});

test('round 14: coins instead of a weapon you have in all its colours; of two purples the one you miss; prizes survive the log', () => {
  const w = newWallet(); w.own = { void: 4, tide: 4 };
  const seq = (...v: number[]) => () => v.shift() ?? 0;
  const g = openChest(w, 'staff', seq(0, 0));
  assert.deepEqual([g, w.coins, w.pity.staff!.gold], [{ kind: 'coins', rarity: 2, amount: DUPLICATE[5] }, 1000, 0]);
  assert.ok(complete(w, 'staff', 5) && !complete(w, 'staff', 4) && !complete(w, 'book', 5));
  for (let i = 0; i < 4; i++) assert.equal(openChest(w, 'staff', seq(0.5, 0.05, 0)).id, 'storm', 'the Tide Staff is complete');
  assert.equal(w.own.storm, 4); assert.ok(complete(w, 'staff', 4));
  assert.deepEqual(openChest(w, 'staff', seq(0.5, 0.05, 0)), { kind: 'coins', rarity: 2, amount: DUPLICATE[4] });
  for (const p of [g, openChest(w, 'book', seq(0)), { kind: 'coins', rarity: 2, amount: 60 } as Prize]) { const q = prizeFrom(prizeCode(p))!; assert.deepEqual([q.kind, q.rarity, q.id, q.gives ?? null, q.amount], [p.kind, p.rarity, p.id, p.gives ?? null, p.amount]); }
  assert.equal(prizeFrom('w:gone::'), null);
});

test('round 14: three rays out of ten chests - the rarest three, the lowest first (the owner\'s examples)', () => {
  const of = (g: number, p: number) => raysOf([...Array(g).fill({ rarity: 5 }), ...Array(p).fill({ rarity: 4 }), ...Array(10 - g - p).fill({ rarity: 3 })]);
  assert.deepEqual(of(0, 1), ['blue', 'blue', 'purple']);
  assert.deepEqual(of(2, 1), ['purple', 'gold', 'gold']);
  assert.deepEqual(of(1, 0), ['blue', 'blue', 'gold']);
  assert.deepEqual(of(0, 0), ['blue', 'blue', 'blue']);
});

test('round 14: eight tasks worth 200 points; 25 keep the streak, 100 give everything', () => {
  assert.equal(DAILY_TASKS.length, 8); assert.equal(DAILY_TASKS.reduce((n, t) => n + t.points, 0), 200);
  assert.ok(DAILY_TASKS.every((t) => t.points < 100));
  assert.deepEqual(MILESTONES.map((m) => m.at), [25, 50, 75, 100]);
  assert.deepEqual(addRewards(MILESTONES.map((m) => m.reward)), { keys: 3, coins: 150, xp: 500 });
});

test('round 14: the first visit brings ten keys; a chest takes one, ten take ten, and none without keys', async () => {
  const { store, study, w, now, id } = await world();
  await study.touchLogin(await now(), DAY);
  let u = await now();
  assert.equal(u.wallet!.keys, WELCOME_KEYS); assert.deepEqual(u.wallet!.news.map((n) => n.kind), ['welcome']);
  await study.touchLogin(u, DAY); assert.equal((await now()).wallet!.news.length, 1, 'once');
  const got = await w.pull(u, 'sword', 10, DAY);
  assert.equal(got.length, 10); u = await now();
  assert.equal(u.wallet!.keys, 0); assert.equal(u.wallet!.pulls, 10); assert.equal(u.wallet!.log.length, 10);
  assert.ok(got.some((p) => p.rarity >= 4), 'ten chests: a purple at least');
  assert.equal(u.wallet!.coins, got.reduce((n, p) => n + (p.kind !== 'xp' ? p.amount ?? 0 : 0), 0));
  assert.equal(u.xp, got.reduce((n, p) => n + (p.kind === 'xp' ? p.amount! : 0), 0));
  await assert.rejects(w.pull(u, 'sword', 1, DAY), /Not enough keys/);
  await assert.rejects(w.pull(u, 'axes', 1, DAY), /banner/); await assert.rejects(w.pull(u, 'sword', 3, DAY));
  // two at the same moment with one key: one opens
  await store.changeWallet(id, (x) => { x.keys = 1; });
  const r = await Promise.allSettled([w.pull(u, 'staff', 1, DAY), w.pull(u, 'staff', 1, DAY)]);
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1); assert.equal((await now()).wallet!.keys, 0);
});

test('round 14: the shop takes coins once, and you wear only what you own', async () => {
  const { store, study, w, now, id } = await world();
  await store.update(id, { staff: 'void', flame: 'sakura', background: 'castle', unlocks: ['pose:aim', 'staff:void'] }); // (worn before everyone started over)
  let u = await now();
  assert.deepEqual(lookOf(u), { character: 'goblin', border: 'none', staff: 'verdant', arena: 'forest', flame: 'blue', pose: 'none' });
  const pr = await study.profile(u);
  assert.equal(pr.staff, 'verdant'); assert.equal(pr.background, 'forest'); assert.ok(!pr.unlocks.includes('pose:aim'));
  await assert.rejects(study.setStaff(u, 'void'), /Convene/); await assert.rejects(study.setFlame(u, 'sakura'), /shop/); await assert.rejects(study.setPose(u, 'aim'), /shop/); await assert.rejects(study.setBackground(u, 'castle'), /shop/);
  await assert.rejects(w.buy(u, 'flame:sakura'), /Not enough coins/);
  await store.changeWallet(id, (x) => { x.coins = 1000; x.own.void = 2; });
  await w.buy(u, 'flame:sakura'); await assert.rejects(w.buy(u, 'flame:sakura'), /already/); await assert.rejects(w.buy(u, 'staff:void'), /no such/); await assert.rejects(w.buy(u, 'flame:blue'));
  u = await now(); assert.equal(u.wallet!.coins, 200);
  await study.setFlame(u, 'sakura'); await study.setStaff(u, 'nebula'); await assert.rejects(study.setStaff(u, 'eclipse'), /another copy/);
  assert.equal(lookOf(await now()).staff, 'nebula');
  assert.ok(SHOP.every((x) => x.price > 0) && SHOP.length === 7 + 3 + 4);
});

test('round 14: the day - one task keeps the streak, each milestone is taken once, what was left is paid the next day', async () => {
  const { store, study, p, w, now, id } = await world();
  await study.touchLogin(await now(), yesterday);
  await p.record(id, yesterday, { challenges: 1 }); // 30 points
  let u = await now(); assert.equal(u.streak, 1, '25 points keep the streak'); assert.equal(u.streakDay, yesterday);
  await p.mark(id, yesterday, 'win', 'boss'); // 70
  const t = await p.tasks(id, yesterday); assert.equal(dayPoints(t), 70);
  const claims = await Promise.allSettled([w.claim(u, yesterday, t, 25), w.claim(u, yesterday, t, 25)]);
  assert.equal(claims.filter((x) => x.status === 'fulfilled').length, 1, 'pressed twice: one key');
  await assert.rejects(w.claim(u, yesterday, t, 75), /Not enough points/);
  assert.equal((await now()).wallet!.keys, WELCOME_KEYS + 1);
  const xp = (await now()).xp;
  // the next day: the 500 XP at 50 points nobody pressed
  await study.touchLogin(await now(), DAY);
  u = await now(); assert.equal(u.xp, xp + 500); assert.equal(u.wallet!.day!.d, DAY); assert.deepEqual(u.wallet!.day!.claimed, []);
  assert.deepEqual(u.wallet!.news.at(-1), { kind: 'day', keys: 0, coins: 0, xp: 500, what: yesterday });
  await study.touchLogin(await now(), DAY); assert.equal((await now()).xp, xp + 500, 'once');
  assert.equal(dayPoints(await p.tasks(id, DAY)), 0);
  // a device still on yesterday's date gets nothing a second time
  await assert.rejects(w.claim(await now(), yesterday, await p.tasks(id, yesterday), 50));
  // everything: 100 points, all four at once
  await p.record(id, DAY, { quizzes: 1, challenges: 1, reviews: 10 }); await p.mark(id, DAY, 'song');
  assert.equal((await now()).streak, 2);
  const all = await w.claim(await now(), DAY, await p.tasks(id, DAY)); assert.deepEqual(all, { keys: 3, coins: 150, xp: 500 });
  void store;
});

test('round 14: a month\'s goals give keys and coins once, a league reached keys once, a gift to everyone once each', async () => {
  const { store, study, w, p, now, id } = await world();
  for (let d = 1; d <= 12; d++) await store.addActivity(id, `2026-11-${String(d).padStart(2, '0')}`, { login: true, wins: 1, reviews: 13 });
  assert.equal(await p.checkSeason(id, '2026-11-12'), '2026-11'); assert.equal(await p.checkSeason(id, '2026-11-12'), null);
  let u = await now(); assert.equal(u.wallet!.keys, WELCOME_KEYS + MONTH_REWARD.keys); assert.equal(u.wallet!.coins, MONTH_REWARD.coins);
  assert.ok((await p.month(u, '2026-11-12')).unlocked);
  await store.update(id, { unlocks: ['dreached:N5'] });
  await study.touchLogin(await now(), DAY); await study.touchLogin(await now(), DAY);
  u = await now(); assert.deepEqual(u.wallet!.leagues, ['KANA', 'N5']); assert.equal(u.wallet!.keys, WELCOME_KEYS + MONTH_REWARD.keys + 2 * LEAGUE_KEYS);
  await new Promise((r) => setTimeout(r, 5));
  await w.grantAll({ keys: 20, coins: 300 });
  const late = await store.create({ username: 'late', passwordHash: 'x', role: 'user' });
  await store.update(late.id, {}); (await store.findById(late.id))!;
  await study.touchLogin(await now(), DAY); await study.touchLogin(await now(), DAY);
  assert.equal((await now()).wallet!.keys, u.wallet!.keys + 20); assert.equal((await now()).wallet!.coins, MONTH_REWARD.coins + 300);
  const said: string[] = []; w.onNews = (x) => said.push(x);
  await w.grant(id, { keys: -5 }); await w.grant(id, { coins: 50 });
  assert.equal((await now()).wallet!.keys, u.wallet!.keys + 15); assert.deepEqual(said, [id, id]);
  await assert.rejects(w.grant(id, {})); await assert.rejects(w.grant(id, { keys: 1e9 })); await assert.rejects(w.grant('nobody', { keys: 1 }), /No such player/);
});

test('round 14: the API - chests, the shop and rewards for who is signed in; gifts only from an admin; not without internet', async () => {
  const { store, auth, study } = await world();
  const route = createApiRouter(auth, study, {}), off = createApiRouter(auth, study, { offline: true });
  const call = (r: typeof route, method: string, url: string, token: string, body: Record<string, unknown> = {}) => r({ method, url: url.split('?')[0], query: new URLSearchParams(url.split('?')[1] ?? ''), token, ip: '1', json: async () => body }) as Promise<{ status: number; body: any }>;
  const g = (await call(route, 'POST', '/api/guest', '')).body as { token: string; user: { id: string } };
  assert.equal((await call(route, 'GET', `/api/me?today=${DAY}`, g.token)).body.profile.purse.keys, WELCOME_KEYS);
  assert.equal((await call(route, 'POST', '/api/gacha/pull', '', { banner: 'staff', n: 1 })).status, 401);
  assert.equal((await call(off, 'POST', '/api/gacha/pull', g.token, { banner: 'staff', n: 1 })).status, 503);
  const r = await call(route, 'POST', '/api/gacha/pull', g.token, { banner: 'staff', n: 1 });
  assert.equal(r.status, 200); assert.equal(r.body.prizes.length, 1); assert.equal(r.body.profile.purse.keys, WELCOME_KEYS - 1);
  assert.equal((await call(route, 'GET', '/api/gacha/log', g.token)).body.log.length, 1);
  assert.equal((await call(route, 'POST', '/api/shop/buy', g.token, { key: 'flame:sun' })).status, 409);
  assert.equal((await call(route, 'POST', '/api/dailies/claim', g.token, { at: 25 })).status, 400);
  assert.equal((await call(route, 'POST', `/api/admin/users/${g.user.id}/purse`, g.token, { keys: 50 })).status, 403, 'not for yourself');
  assert.equal((await call(route, 'POST', '/api/admin/purse', g.token, { keys: 50 })).status, 403);
  await store.update(g.user.id, { role: 'admin' });
  assert.deepEqual((await call(route, 'POST', `/api/admin/users/${g.user.id}/purse`, g.token, { keys: 50 })).body, { keys: WELCOME_KEYS - 1 + 50, coins: r.body.profile.purse.coins });
  await call(route, 'POST', '/api/purse/seen', g.token); assert.equal((await store.findById(g.user.id))!.wallet!.news.length, 0);
});

test('round 14: Convene - every weapon and colour has a Japanese name the brush can write, and its pictures', () => {
  const data = new StrokeData(), names = new Set<string>();
  for (const s of STAFFS) {
    const [name, reading] = WEAPON_JP[s.id] ?? [];
    assert.ok(name && /^[ぁ-ん]+$/u.test(reading), `${s.id}: a name and its reading`);
    for (const c of name) assert.ok(data.strokes(c)?.length, `${s.id}: ${c} has strokes`);
    assert.ok(!names.has(name), `${name} is one weapon's`); names.add(name);
    assert.ok(existsSync(`public/convene/w/${s.id}.webp`), `${s.id} has its large picture`);
  }
  assert.equal(Object.keys(WEAPON_JP).length, STAFFS.length, 'nobody else');
  for (const k of WEAPON_KINDS) for (const x of ['', '-p', '-s']) assert.ok(existsSync(`public/convene/room-${k}${x}.webp`), `the ${k} banner's place (${x || 'whole'})`);
});

test('round 14: the top bar - the buttons on the left, keys, coins, streak and name on the right (the owner: "can we put the profile which is on the left to the right")', () => {
  const html = readFileSync('public/index.html', 'utf8'), bar = html.slice(html.indexOf('<header class="topbar">'), html.indexOf('</header>'));
  const at = ['class="audio-ctl"', 'id="inboxBtn"', 'id="volBtn"', 'id="lockBtn"', 'id="adminBtn"', 'id="purse"', 'id="whoami"', 'id="streakTopBtn"', 'id="whoBtn"', 'id="profilePop"'].map((x) => bar.indexOf(x));
  assert.ok(at.every((x, i) => x > 0 && (!i || x > at[i - 1])), String(at));
  assert.ok(readFileSync('public/style.css', 'utf8').includes('.profile-pop { position: absolute; right: 0;'), 'its window opens inward');
});
