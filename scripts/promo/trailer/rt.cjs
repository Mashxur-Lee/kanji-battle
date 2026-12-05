// 0.9.9.9.9.9 (round 3): filming in real time on the graphics card. Chrome (headless, Direct3D) runs the game as a player
// would see it - the server's modes too (Writing, Deck Duel, Grammar Clash, chess, Song lyrics with its music) - and
// Chrome's screencast hands over every frame it draws (about 80 a second on a GTX 1650, never more than 40 ms apart).
// Each take is then resampled to exactly 30 fps by the frames' own timestamps.
const L = require('./lib.cjs');
const fs = require('fs');
const { chromium } = require('playwright');

const RT_ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb', '--no-proxy-server'];
const rtLaunch = () => chromium.launch({ channel: 'chrome', headless: true, args: RT_ARGS });

/** the game signed in, on the menu (a phone: Chrome's mobile emulation) */
async function rtOpen(browser, token, { w = 1280, h = 720, dsf = 1.5, time = 'day', threeD = true, lang = 'en', store = {}, mobile = false, init } = {}) {
  const tz = L.tzFor({ day: 11, sunset: 18, night: 22 }[time] ?? 11);
  const ctx = await browser.newContext({ serviceWorkers: 'block', timezoneId: tz, viewport: { width: w, height: h }, deviceScaleFactor: dsf,
    ...(mobile ? { isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' } : {}) });
  await ctx.addInitScript((o) => { try { if (location.origin.startsWith('http')) for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); } catch { /* about:blank */ } },
    { 'kb:token': token, 'kb:lang': lang, 'kb:seenVersion': 'x', 'kb:3d': threeD ? 'on' : 'off', 'kb:tasksNoticeOff': '1', 'kb:uizoom': '1', 'kb:filming': '1',
      'kw:pageTours': JSON.stringify(['inbox', 'grammar', 'games', 'private', 'study', 'customize', 'songs', 'songplay', 'quizzes', 'kana', 'daily', 'progress', 'chess', 'history', 'messages', 'dict', 'settings', 'menu']), ...store });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => L.log('pageerror ' + String(e).slice(0, 200)));
  await p.goto(L.BASE);
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) { ok = await p.evaluate(() => document.body?.dataset.screen === 'menu' && !document.getElementById('menu').hidden).catch(() => false); if (!ok) await L.sleep(500); }
  if (!ok) throw new Error('no menu');
  await L.sleep(1500);
  await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  return { ctx, p, w, h, dsf };
}

/**
 * films while `script(o, t)` plays (t() = seconds since the take began); stops when it resolves or after `maxS` seconds.
 * Frames go to OUT/<name>/NNNNN.jpg at 30 fps; raw frames and their times are kept in OUT/<name>/raw.
 */
async function rtRecord(o, name, maxS, script) {
  const dir = `${L.OUT}/${name}`, raw = `${dir}/raw`;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(raw, { recursive: true });
  const cdp = await o.ctx.newCDPSession(o.p);
  const ts = [], writes = [];
  let t0 = null;
  cdp.on('Page.screencastFrame', (f) => {
    const t = f.metadata.timestamp; if (t0 === null) t0 = t;
    const n = ts.push(t - t0);
    writes.push(fs.promises.writeFile(`${raw}/${String(n).padStart(6, '0')}.jpg`, Buffer.from(f.data, 'base64')));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const W = Math.round(o.w * o.dsf), H = Math.round(o.h * o.dsf);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  const start = Date.now(), t = () => (Date.now() - start) / 1000;
  let stop = false;
  await Promise.race([script ? script(o, t, () => stop) : L.sleep(maxS * 1000), L.sleep(maxS * 1000)]).catch((e) => L.log(`${name} script: ${String(e).slice(0, 200)}`));
  stop = true;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await Promise.all(writes);
  fs.writeFileSync(`${raw}/times.json`, JSON.stringify(ts));
  const n = resample(dir, ts, 30);
  const gaps = ts.slice(1).map((x, i) => x - ts[i]);
  L.log(`${name}: ${ts.length} raw frames over ${(ts[ts.length - 1] || 0).toFixed(1)} s (biggest gap ${(Math.max(0, ...gaps) * 1000).toFixed(0)} ms) -> ${n} frames at 30 fps`);
  return n;
}

/** the raw frames to an even 30 fps: for each tick, the newest frame drawn by then (hard links - no copies) */
function resample(dir, ts, fps) {
  const raw = `${dir}/raw`;
  const end = ts[ts.length - 1] || 0;
  let k = 0, n = 0;
  for (let f = 0; f / fps <= end; f++) {
    const at = f / fps;
    while (k + 1 < ts.length && ts[k + 1] <= at + 1e-4) k++;
    const out = `${dir}/${String(++n).padStart(5, '0')}.jpg`;
    try { fs.linkSync(`${raw}/${String(k + 1).padStart(6, '0')}.jpg`, out); } catch { fs.copyFileSync(`${raw}/${String(k + 1).padStart(6, '0')}.jpg`, out); }
  }
  fs.writeFileSync(`${dir}/count.txt`, String(n));
  return n;
}

/** a slow, eased look around with the game's mouse-look, by the clock: keys [[second, x, y], ...] in -1..1 */
async function rtPan(p, keys, t, stopped) {
  const ease = (u) => u * u * (3 - 2 * u);
  while (!stopped() && t() <= keys[keys.length - 1][0] + 0.1) {
    const s = t();
    let a = keys[0], b = keys[keys.length - 1];
    for (let i = 0; i + 1 < keys.length; i++) if (s >= keys[i][0] && s <= keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; break; }
    const u = b[0] === a[0] ? 1 : ease(Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0]))));
    await p.evaluate(([x, y]) => window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: (x + 1) / 2 * innerWidth, clientY: (y + 1) / 2 * innerHeight, bubbles: true })), [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]).catch(() => {});
    await L.sleep(16);
  }
}

/** the player answering each new kanji: a moment to read it, then its reading typed key by key, then Enter */
async function rtTypist(p, { think = 600, per = 90, until = () => false, miss = () => false } = {}) {
  let last = '';
  const got = [];
  while (!until()) {
    await p.evaluate(() => { const b = document.getElementById('resumeBtn'); if (b && b.offsetParent) b.click(); }).catch(() => {});
    const st = await p.evaluate(() => { const i = document.getElementById('answer'); return { k: document.getElementById('kanji')?.textContent.trim() ?? '', ok: !!i && !i.disabled && i.dataset.locked !== '1' && i.offsetParent !== null && document.body.dataset.screen === 'battle' }; }).catch(() => ({ k: '', ok: false }));
    if (st.ok && st.k && st.k !== last) {
      last = st.k;
      const r = L.reading.get(st.k);
      const text = miss(got.length) ? 'nanika' : (r ? L.toRomaji(r) : 'nani');
      await L.sleep(think);
      await p.focus('#answer').catch(() => {});
      for (const ch of text) { if (until()) return got; await p.keyboard.type(ch); await L.sleep(per); }
      await L.sleep(per * 2);
      await p.keyboard.press('Enter');
      got.push(st.k);
    }
    await L.sleep(60);
  }
  return got;
}

/** CSS that hides the battle's HUD (a clean, cinematic look at the arena) */
const NO_HUD = `#battle .arena-top, #battle #challenge, #battle #log, #battle #comboHud, #battle #countdown, #battle .side, #battle #fire,
  .bt-mode, .battle-mode, #modeTag, .ver, #ver, .version, #toast, .toast { visibility: hidden !important; }`;

module.exports = { rtLaunch, rtOpen, rtRecord, resample, rtPan, rtTypist, NO_HUD };
