// 0.9.9.9.9.9 (round 3): the README cards' screenshots. A take of film.cjs is played again (at phone size, or at a
// computer's) and photographed at its moment; pages with nothing to play are just opened.
//   BASE=http://localhost:3130 OUT=<folder> node scripts/promo/trailer/stills.cjs [phone|pc] [names]
const L = require('./lib.cjs');
const R = require('./rt.cjs');
const fs = require('fs');
const { TAKES, leave, tap } = require('./film.cjs');

const PHONE = { w: 390, h: 844, dsf: 3, mobile: true };
const PC = { w: 1280, h: 720, dsf: 1.5 };
/** a page opened from the menu */
const page = (who, open, wait = 2500) => ({ who, run: async (o) => { await open(o.p); await L.sleep(wait); } });
const SHOTS = {
  duel: { take: 'combo', at: 8.5 },
  boss: { take: 'boss', at: 12.6 },
  writing: { take: 'writing', at: 18 },
  deck: { take: 'deck', at: 26 },
  clash: { take: 'clash', at: 9.6 },
  songs: { take: 'song', at: 22 },
  chess: { take: 'chess', at: 16 },
  grammar: { take: 'drill', at: 4.5 },
  study: { take: 'study', at: 4.8 },
  customize: { take: 'customize', at: 9.5 },
  progress: { take: 'progress', at: 1.5 },
  menu: { take: 'menu', at: 1 },
  kana: page('hikari', (p) => tap(p, '#kanaBtn')),
  daily: page('hikari', (p) => tap(p, '#dailyBtn'), 3500),
  messages: page('hikari', (p) => tap(p, '#inboxBtn'), 3000),
  dict: page('hikari', async (p) => { await tap(p, '#studyBtn'); await L.sleep(1200); await tap(p, '#studyDict'); await L.sleep(1200); await p.fill('#dictQ', '魔法'); await p.keyboard.press('Enter'); }, 3000),
};

(async () => {
  const size = process.argv[2] === 'pc' ? 'pc' : 'phone';
  const names = (process.argv[3] || Object.keys(SHOTS).join(',')).split(',');
  const dir = `${L.OUT}/stills`;
  fs.mkdirSync(dir, { recursive: true });
  for (const name of names) {
    const sh = SHOTS[name];
    if (!sh) { L.log('no still ' + name); continue; }
    const take = sh.take ? TAKES[sh.take] : sh;
    const me = await L.login(take.who);
    if (take.bg) await L.api('PUT', '/api/me/background', { background: take.bg }, me.token);
    if (take.pre) await take.pre(me);
    const b = await R.rtLaunch();
    try {
      const o = await R.rtOpen(b, me.token, { time: take.time || 'day', ...(take.open || {}), ...(size === 'pc' ? PC : PHONE) });
      await leave(o.p);
      if (take.setup) await take.setup(o);
      let stop = false;
      const start = Date.now(), t = () => (Date.now() - start) / 1000;
      const run = (take.run ? take.run(o, t, () => stop) : Promise.resolve()).catch((e) => L.log(`${name}: ${String(e).slice(0, 160)}`));
      if (sh.take) await L.sleep(sh.at * 1000); else await run;
      await o.p.screenshot({ path: `${dir}/${name}-${size}.png` });
      L.log(`${name}-${size}.png`);
      stop = true;
      await Promise.race([run, L.sleep(4000)]);
      await leave(o.p, 0);
    } catch (e) { L.log(`${name} failed: ${String(e).slice(0, 300)}`); }
    finally { await b.close().catch(() => {}); }
  }
  L.log('done'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
