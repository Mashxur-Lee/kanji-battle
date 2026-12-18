// 0.9.9.9.9.9 (round 14): keys, chests, coins, the shop, the day's tasks (shared/gacha.ts, server/study/WalletService.ts)
import assert from 'node:assert/strict';
import test from 'node:test';
import { AuthService } from '../src/server/auth/AuthService';
import { TokenSigner } from '../src/server/auth/tokens';
import { MemoryStore } from '../src/server/db/Store';
import { createApiRouter } from '../src/server/router';
import { StudyService } from '../src/server/study/StudyService';
import { lookOf } from '../src/server/study/look';
import { addRewards, complete, copiesOf, DAILY_TASKS, dayPoints, DUPLICATE, goldChance, MILESTONES, newWallet, ODDS, openChest, ownsItem, ownsWeapon, prizeCode, prizeFrom, raysOf, SHOP, walletOf, WELCOME_KEYS, type Prize, type Wallet } from '../src/shared/gacha';
import { coloursOf, FLAMES, LEAGUE_KEYS, MONTH_REWARD, POSE_DEFS, STAFFS, weaponOf, WEAPON_KINDS } from '../src/shared/progress';
import { seededRng } from '../src/shared/rng';
import { WEAPON_JP } from '../src/shared/weaponnames';
import { StrokeData } from '../src/server/handwriting/strokeData';
import { existsSync, readFileSync, statSync } from 'node:fs';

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
  assert.ok(ownsItem(w, 'flame', 'blue') && !ownsItem(w, 'flame', 'sakura') && ownsItem(w, 'pose', 'none'));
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
    if (p.rarity === 5) { gold++; worst = Math.max(worst, since); since = 0; sinceP = 0; assert.equal(first.pity.gold, 0); }
    if (p.rarity === 4) { purple++; worstP = Math.max(worstP, sinceP); sinceP = 0; assert.equal(first.pity.purple, 0); }
  }
  assert.ok(worst <= ODDS.hard && worstP <= ODDS.purpleEvery, `${worst} ${worstP}`);
  assert.ok(N / gold > 36 && N / gold < 43, `a gold every ~39 chests: ${(N / gold).toFixed(1)}`);
  assert.ok((N - gold - purple) / N > 0.78 && (N - gold - purple) / N < 0.86, 'about 80 in 100 are blue');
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
  assert.deepEqual([g, w.coins, w.pity.gold], [{ kind: 'coins', rarity: 5, amount: DUPLICATE[5] }, 1000, 0]); // (round 15: its coins keep its stars)
  assert.ok(complete(w, 'staff', 5) && !complete(w, 'staff', 4) && !complete(w, 'book', 5));
  for (let i = 0; i < 4; i++) assert.equal(openChest(w, 'staff', seq(0.5, 0.05, 0)).id, 'storm', 'the Tide Staff is complete');
  assert.equal(w.own.storm, 4); assert.ok(complete(w, 'staff', 4));
  assert.deepEqual(openChest(w, 'staff', seq(0.5, 0.05, 0)), { kind: 'coins', rarity: 4, amount: DUPLICATE[4] });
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
  assert.equal(u.wallet!.keys, 0, '(round 15: with Collect)'); assert.deepEqual(u.wallet!.news.map((n) => n.kind), ['welcome']);
  await study.touchLogin(u, DAY); assert.equal((await now()).wallet!.news.length, 1, 'once');
  assert.equal((await w.collect(id, DAY)).keys, WELCOME_KEYS); assert.equal((await w.collect(id, DAY)).keys, 0, 'once');
  u = await now(); assert.equal(u.wallet!.keys, WELCOME_KEYS);
  const got = await w.pull(u, 'sword', 10, DAY);
  assert.equal(got.length, 10); u = await now();
  assert.equal(u.wallet!.keys, 0); assert.equal(u.wallet!.pulls, 10); assert.equal((await w.history(u)).length, 10);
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
  assert.deepEqual(lookOf(u), { character: 'goblin', border: 'none', staff: 'verdant', arena: 'castle', flame: 'blue', pose: 'none' });
  const pr = await study.profile(u);
  assert.equal(pr.staff, 'verdant'); assert.equal(pr.background, 'castle', '(round 15: the arenas are everyone\'s)'); assert.ok(!pr.unlocks.includes('pose:aim'));
  await assert.rejects(study.setStaff(u, 'void'), /Convene/); await assert.rejects(study.setFlame(u, 'sakura'), /shop/); await assert.rejects(study.setPose(u, 'aim'), /shop/); await study.setBackground(u, 'worldtree'); await assert.rejects(study.setBackground(u, 'moonbase'));
  await assert.rejects(w.buy(u, 'flame:sakura'), /Not enough coins/);
  await store.changeWallet(id, (x) => { x.coins = 1000; x.own.void = 2; });
  await w.buy(u, 'flame:sakura'); await assert.rejects(w.buy(u, 'flame:sakura'), /already/); await assert.rejects(w.buy(u, 'staff:void'), /no such/); await assert.rejects(w.buy(u, 'flame:blue'));
  u = await now(); assert.equal(u.wallet!.coins, 200);
  await study.setFlame(u, 'sakura'); await study.setStaff(u, 'nebula'); await assert.rejects(study.setStaff(u, 'eclipse'), /another copy/);
  assert.equal(lookOf(await now()).staff, 'nebula');
  assert.ok(SHOP.every((x) => x.price > 0) && SHOP.length === 7 + 3);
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
  await w.collect(id, yesterday); assert.equal((await now()).wallet!.keys, WELCOME_KEYS + 1);
  const xp = (await now()).xp;
  // the next day: the 500 XP at 50 points nobody pressed
  await study.touchLogin(await now(), DAY);
  u = await now(); assert.equal(u.xp, xp, '(round 15: with Collect)'); assert.equal(u.wallet!.day!.d, DAY); assert.deepEqual(u.wallet!.day!.claimed, []);
  assert.deepEqual(u.wallet!.news.at(-1), { kind: 'day', keys: 0, coins: 0, xp: 500, what: yesterday, due: true });
  await study.touchLogin(await now(), DAY); await w.collect(id, DAY); await w.collect(id, DAY); assert.equal((await now()).xp, xp + 500, 'once');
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
  await w.collect(id, '2026-11-12'); let u = await now(); assert.equal(u.wallet!.keys, WELCOME_KEYS + MONTH_REWARD.keys); assert.equal(u.wallet!.coins, MONTH_REWARD.coins);
  assert.ok((await p.month(u, '2026-11-12')).unlocked);
  await store.update(id, { unlocks: ['dreached:N5'] });
  await study.touchLogin(await now(), DAY); await study.touchLogin(await now(), DAY);
  await w.collect(id, DAY); u = await now(); assert.deepEqual(u.wallet!.leagues, ['KANA', 'N5']); assert.equal(u.wallet!.keys, WELCOME_KEYS + MONTH_REWARD.keys + 2 * LEAGUE_KEYS);
  await new Promise((r) => setTimeout(r, 5));
  await w.grantAll({ keys: 20, coins: 300 });
  const late = await store.create({ username: 'late', passwordHash: 'x', role: 'user' });
  await store.update(late.id, {}); (await store.findById(late.id))!;
  await study.touchLogin(await now(), DAY); await study.touchLogin(await now(), DAY); await w.collect(id, DAY);
  assert.equal((await now()).wallet!.keys, u.wallet!.keys + 20); assert.equal((await now()).wallet!.coins, MONTH_REWARD.coins + 300);
  const said: string[] = []; w.onNews = (x) => said.push(x);
  await w.grant(id, { keys: -5 }); await w.grant(id, { coins: 50 });
  assert.equal((await now()).wallet!.keys, u.wallet!.keys + 15); assert.deepEqual(said, [id, id]);
  assert.equal((await now()).wallet!.coins, MONTH_REWARD.coins + 300, 'the 50 wait'); await w.collect(id, DAY); assert.equal((await now()).wallet!.coins, MONTH_REWARD.coins + 350);
  await assert.rejects(w.grant(id, {})); await assert.rejects(w.grant(id, { keys: 1e9 })); await assert.rejects(w.grant('nobody', { keys: 1 }), /No such player/);
});

test('round 14: the API - chests, the shop and rewards for who is signed in; gifts only from an admin; not without internet', async () => {
  const { store, auth, study } = await world();
  const route = createApiRouter(auth, study, {}), off = createApiRouter(auth, study, { offline: true });
  const call = (r: typeof route, method: string, url: string, token: string, body: Record<string, unknown> = {}) => r({ method, url: url.split('?')[0], query: new URLSearchParams(url.split('?')[1] ?? ''), token, ip: '1', json: async () => body }) as Promise<{ status: number; body: any }>;
  const g = (await call(route, 'POST', '/api/guest', '')).body as { token: string; user: { id: string } };
  assert.equal((await call(route, 'GET', `/api/me?today=${DAY}`, g.token)).body.profile.purse.keys, 0);
  assert.equal((await call(route, 'POST', '/api/purse/seen', g.token, { n: 1, today: DAY })).body.profile.purse.keys, WELCOME_KEYS, '(round 15) Collect');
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
  assert.deepEqual((await call(route, 'POST', `/api/admin/users/${g.user.id}/purse`, g.token, { keys: 50 })).body, { keys: WELCOME_KEYS - 1, coins: r.body.profile.purse.coins }, '(round 15: the 50 wait for Collect)');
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

// ── round 15 ──
test('round 15: one guarantee for the three banners, and a purse of round 14 keeps the furthest of its three counts', () => {
  const w = newWallet(); w.pity = { gold: 59, purple: 3 };
  assert.deepEqual([openChest({ ...w }, 'book', () => 0.5).id, openChest({ ...w }, 'sword', () => 0.5).id, openChest({ ...w }, 'staff', () => 0.5).id], ['heaventome', 'dragonfang', 'void'], 'the 60th chest is gold on whichever banner');
  // twenty chests, the banner changed with every one: still a purple in every ten
  const x = newWallet(), got = Array.from({ length: 20 }, (_, i) => openChest(x, WEAPON_KINDS[i % 3], () => 0.999));
  assert.deepEqual(got.flatMap((p, i) => (p.rarity >= 4 ? [i + 1] : [])), [10, 20]); assert.equal(x.pity.gold, 20);
  assert.deepEqual(walletOf({ pity: { staff: { gold: 12, purple: 4 }, book: { gold: 31, purple: 1 } } } as unknown as Wallet).pity, { gold: 31, purple: 4 });
  assert.deepEqual(walletOf(null).pity, { gold: 0, purple: 0 }); assert.deepEqual(walletOf({ pity: { gold: 7, purple: 2 } }).pity, { gold: 7, purple: 2 });
});

test('round 15: any ten chests in a row show a purple or better, even when those weapons are complete (the owner: "i had all 10 green a lot of times")', () => {
  for (const full of [false, true]) {
    const w = newWallet(), rng = seededRng(`ten ${full}`); let since = 0;
    if (full) for (const s of STAFFS) if (!s.base) w.own[s.id] = 4;
    for (let i = 0; i < 5000; i++) { if (!full) w.own = {}; const p = openChest(w, WEAPON_KINDS[i % 3], rng); since = p.rarity >= 4 ? 0 : since + 1; assert.ok(since < 10, `chest ${i}`); if (full) assert.notEqual(p.kind, 'weapon'); }
  }
});

test('round 15: gifts wait for Collect; only what its window showed comes in; nothing is lost when many wait', async () => {
  const { study, w, now, id } = await world();
  await study.touchLogin(await now(), DAY); await w.grant(id, { keys: 5 }); await w.grant(id, { coins: 70 });
  let u = await now(); assert.deepEqual([u.wallet!.keys, u.wallet!.coins, u.wallet!.news.length], [0, 0, 3]);
  assert.deepEqual(await w.collect(id, DAY, 2), { keys: WELCOME_KEYS + 5, coins: 0, xp: 0 }); // (the third came while the window was open)
  u = await now(); assert.deepEqual([u.wallet!.keys, u.wallet!.coins, u.wallet!.news.length], [WELCOME_KEYS + 5, 0, 1]);
  const twice = await Promise.all([w.collect(id, DAY), w.collect(id, DAY)]); assert.equal(twice.reduce((n, r) => n + r.coins!, 0), 70, 'pressed twice: once');
  for (let i = 0; i < 40; i++) await w.grant(id, { keys: 1 });
  u = await now(); assert.ok(u.wallet!.news.length <= 12); assert.equal((await w.collect(id, DAY)).keys, 40);
  await w.grant(id, { keys: -5 }); assert.equal((await now()).wallet!.keys, WELCOME_KEYS + 40, 'taken away at once');
});

test('round 15: the history - the newest first, out of the purse, the old purse\'s lines with it; two chests at once keep both lines', async () => {
  const { store, study, w, now, id } = await world();
  await study.touchLogin(await now(), DAY);
  await store.changeWallet(id, (x) => { x.keys = 30; x.log = ['1000|sword|coins:60']; });
  assert.equal((await w.history(await now())).length, 1, 'before the next chest: from the purse');
  const u = await now(), got = [await w.pull(u, 'sword', 10, DAY), ...(await Promise.all([w.pull(u, 'book', 1, DAY), w.pull(u, 'staff', 1, DAY)]))];
  const log = await w.history(await now());
  assert.equal(log.length, 1 + got.flat().length); assert.equal((await now()).wallet!.log.length, 0); assert.equal(log.at(-1)!.at, 1000);
  assert.deepEqual(log.slice(2, 12).map((x) => prizeCode(x.prize)), got[0].map(prizeCode).reverse());
  const c: Prize = { kind: 'coins', rarity: 4, amount: 300 }; assert.deepEqual(prizeFrom(prizeCode(c)), c);
});

test('round 15: every arena is everyone\'s; whoever bought one in round 14 gets the coins back, once', async () => {
  const { store, study, w, now, id } = await world();
  await study.touchLogin(await now(), DAY); await w.collect(id, DAY);
  for (const a of ['forest', 'swamp', 'plains', 'castle', 'worldtree']) await study.setBackground(await now(), a);
  assert.ok(!SHOP.some((x) => (x.kind as string) === 'arena'));
  await store.changeWallet(id, (x) => { x.items = ['flame:sakura', 'arena:castle', 'arena:swamp']; });
  await study.touchLogin(await now(), DAY); await study.touchLogin(await now(), DAY);
  const u = await now(); assert.deepEqual(u.wallet!.items, ['flame:sakura']); assert.deepEqual(u.wallet!.news.map((n) => [n.kind, n.coins]), [['arenas', 2500]]);
  await w.collect(id, DAY); assert.equal((await now()).wallet!.coins, 2500);
});

test('round 15: the database\'s diary - five minutes awake for a question alone, the same minutes once for many', async () => {
  const { DbDiary, SLEEPS_AFTER } = await import('../src/server/db/diary');
  let t = 1_000_000; const d = new DbDiary(() => t), min = 60_000;
  d.why('GET /api/me'); d.ask(); t += min; d.ask(); t += min; d.why('GET /api/notify'); d.ask(); // awake for 2 minutes, and 5 more
  t += 60 * min; assert.equal(d.report().awakeMs, 2 * min + SLEEPS_AFTER);
  d.ask(); t += min; const r = d.report(); // awake again, a minute so far
  assert.equal(r.awakeMs, 3 * min + SLEEPS_AFTER); assert.equal(r.asked, 4);
  assert.deepEqual(r.by, [{ by: 'GET /api/me', n: 1 }, { by: 'GET /api/notify', n: 1 }]);
});

test('round 15: every sound the game plays is there, small, and the recordings are credited; the day\'s tasks have no Claim button', async () => {
  const a = readFileSync('src/client/audio.ts', 'utf8'), names = new Set([...a.matchAll(/one\('([\w-]+)'/g)].map((m) => m[1]));
  for (const n of [1, 2, 3, 4, 5]) names.add(`correct-${n}`).add(`ring-${n}`);
  for (const n of [2, 3, 4, 5]) names.add(`get-${n}`);
  for (const n of [1, 2, 3]) names.add(`podium-${n}`);
  for (const b of STAFFS.filter((s) => !s.base)) for (const n of [1, 2, 3]) names.add(`${b.kind === 'sword' ? 'sword' : b.id}-${n}`);
  for (const n of ['key', 'keys', 'merge', 'lock', 'turn', 'rise', 'flip-purple', 'flip-gold', 'strike-blue', 'strike-purple', 'strike-gold', 'open-blue', 'open-purple', 'open-gold']) names.add(`chest-${n}`);
  const missing = [...names].filter((n) => !existsSync(`public/sounds/fx/${n}.mp3`)); assert.deepEqual(missing, []);
  assert.ok(names.size > 80, String(names.size));
  for (const n of names) assert.ok(statSync(`public/sounds/fx/${n}.mp3`).size < 200_000, `${n} is light`);
  assert.ok(/CC0/.test(readFileSync('CREDITS.md', 'utf8').split('Sounds')[1] ?? ''), 'credited');
  const d = readFileSync('src/client/dailytasks.ts', 'utf8');
  assert.ok(d.includes('await api.claimDaily();') && !/Claim all/.test(d) && d.includes("mk('b', '', points)"), 'a reward pressed takes every one reached; the points count on past 100');
});
