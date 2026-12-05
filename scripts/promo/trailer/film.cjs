// 0.9.9.9.9.9 (round 3): the takes of the new trailer, filmed in real time on the graphics card (rt.cjs). Each take has a
// setup (before the camera starts) and what is filmed.
//   BASE=http://localhost:3130 OUT=<frames folder> node scripts/promo/trailer/film.cjs hook,castle,boss,combo
const L = require('./lib.cjs');
const R = require('./rt.cjs');

/** a private room against the server's bots: from the menu to the battle */
async function room(p, mode, bots = 1, level = 'N5', screens = ['battle']) {
  await p.evaluate(() => document.getElementById('privateBtn').click()); await L.sleep(1200);
  await p.evaluate(() => document.getElementById('create').click()); await L.sleep(1500);
  await p.evaluate((m) => document.querySelector(`.mode-card[data-mode="${m}"]`)?.click(), mode); await L.sleep(1500);
  for (let i = 0; i < bots; i++) { await p.evaluate((lv) => { const s = document.getElementById('botLevel'); if (s) s.value = lv; document.getElementById('addBotBtn')?.click(); }, level); await L.sleep(900); }
  await p.evaluate(() => document.getElementById('readyBtn')?.click()); await L.sleep(800);
  await p.evaluate(() => { const s = document.getElementById('start'); if (s && !s.hidden) s.click(); }); await L.sleep(1200);
  await p.evaluate(() => document.getElementById('ready')?.click());
  for (let i = 0; i < 60 && !screens.includes(await p.evaluate(() => document.body.dataset.screen)); i++) await L.sleep(500);
  L.log(`${mode}: ${await p.evaluate(() => `${document.body.dataset.screen} 3d=${document.body.classList.contains('has-3d')}`)}`);
}
/** out of a battle or a lobby the account is still in (a solo game pauses when its window closes, and comes back) */
async function leave(p, wait = 2500) {
  await L.sleep(wait); // (the server puts a returning account back into its room a moment after the menu shows)
  for (let i = 0; i < 4; i++) {
    const sc = await p.evaluate(() => document.body.dataset.screen).catch(() => '');
    if (sc === 'menu' || !sc) return;
    await p.evaluate(() => { for (const id of ['leave', 'leaveLobby']) { const b = document.getElementById(id); if (b) { b.click(); break; } } }).catch(() => {});
    await L.sleep(500);
    await p.evaluate(() => document.getElementById('confirmYes')?.click()).catch(() => {});
    await L.sleep(1500);
  }
}
/** waits out the battle's countdown (2, 1, 戦!) */
const fight = async (p) => { for (let i = 0; i < 40; i++) { if (await p.evaluate(() => { const i = document.getElementById('answer'); return !!i && !i.disabled && !!document.getElementById('kanji')?.textContent.trim(); })) return; await L.sleep(250); } };
const arena = (p, fn, ...a) => p.evaluate(([f, a]) => { const x = window.__kwArena; if (x && x[f]) x[f](...a); return !!x; }, [fn, a]);
const at = async (t, s, stopped) => { while (!stopped() && t() < s) await L.sleep(30); };
const battle = (mode = 'reading', bots = 1, level = 'N5') => async (o) => { await room(o.p, mode, bots, level); await fight(o.p); };
const isKanji = (c) => /[㐀-䶿一-鿿]/.test(c);

/** the kanji written on the pad stroke by stroke, from the dictionary's stroke shapes, at a hand's pace */
async function drawWord(p, word, { per = 9 } = {}) {
  const box = await p.locator('#pad').boundingBox().catch(() => null);
  if (!box) return false;
  const chars = [...word];
  const cell = box.width / Math.max(1, Math.round(box.width / box.height));
  for (let ci = 0; ci < chars.length; ci++) {
    if (!isKanji(chars[ci])) continue;
    for (const s of L.strokesOf.get(chars[ci]) || []) {
      const pt = (q) => [box.x + ci * cell + cell * (0.12 + 0.76 * (q[0] + 10) / 276), box.y + box.height * (0.12 + 0.76 * (q[1] + 10) / 276)];
      const [x0, y0] = pt(s[0]); await p.mouse.move(x0, y0); await p.mouse.down();
      for (const q of s.slice(1)) { const [x, y] = pt(q); await p.mouse.move(x, y, { steps: 2 }); await L.sleep(per); }
      await p.mouse.up(); await L.sleep(140);
    }
  }
  return true;
}
/** Writing: each new kanji's Cast, then the kanji drawn, then Next */
async function writer(p, until) {
  let last = '';
  while (!until()) {
    const st = await p.evaluate(() => ({ k: document.getElementById('kanji')?.textContent.trim() ?? '', go: !document.getElementById('castGo').hidden, pad: !document.getElementById('writeArea').hidden && !document.getElementById('padNext').disabled })).catch(() => ({}));
    if ((st.go || st.pad) && st.k && st.k !== last) {
      last = st.k;
      if (st.go) { await L.sleep(900); await p.evaluate(() => document.getElementById('castGo').click()); await L.sleep(500); }
      await drawWord(p, st.k);
      await L.sleep(400); await p.evaluate(() => document.getElementById('padNext').click()).catch(() => {});
    }
    await L.sleep(100);
  }
}

// Grammar Clash: a question's right choice is its data's first one (the whole sentence's ★ questions are guessed)
const G = require(L.ROOT + '/dist/shared/grammar.js');
const norm = (s) => G.plainJp(s).replace(/[\s＿_★【】⁠​]/g, ''); // (on screen the gaps are joined by U+2060)
const clashRight = new Map();
for (const g of G.GRAMMAR) for (const q of g.questions || []) clashRight.set(norm(q.jp) + '|' + [...q.options].map(norm).sort().join('/'), norm(q.options[0]));
async function clasher(p, until, { right = 0.85 } = {}) {
  let last = '';
  while (!until()) {
    const st = await p.evaluate(() => {
      const plain = (el) => { const c = el.cloneNode(true); c.querySelectorAll('rt, .gc-mark, .gc-who').forEach((r) => r.remove()); return c.textContent; };
      const q = document.getElementById('clashQ'), bs = [...document.querySelectorAll('#clashOpts button.gc-opt')];
      return { q: q ? plain(q) : '', opts: bs.map(plain), open: bs.length > 0 && bs.every((b) => !b.disabled) };
    }).catch(() => ({}));
    if (st.open && st.q + st.opts.join() !== last) {
      last = st.q + st.opts.join();
      const want = clashRight.get(norm(st.q) + '|' + st.opts.map(norm).sort().join('/'));
      let k = want !== undefined && Math.random() < right ? st.opts.findIndex((o) => norm(o) === want) : -1;
      if (k < 0) k = Math.floor(Math.random() * st.opts.length);
      await L.sleep(1400 + Math.random() * 1600);
      await p.evaluate((k) => document.querySelectorAll('#clashOpts button.gc-opt')[k]?.click(), k).catch(() => {});
    }
    await L.sleep(120);
  }
}
/** Deck Duel: a hero picked, the draft, cards played, a kanji cast by its reading or written */
async function decker(p, until) {
  let seen = '', wrote = '';
  while (!until()) {
    const st = await p.evaluate(() => {
      const vis = (e) => e && e.offsetParent && !e.disabled;
      const k = document.querySelector('#dkCast .dkc-k:not(.unknown)')?.textContent.trim() || '';
      const pick = [...document.querySelectorAll('.char-card')].find(vis);
      if (pick && !document.querySelector('.char-card.on')) { pick.click(); return { did: 'hero', k }; }
      const draft = [...document.querySelectorAll('.draft-board button.dkc')].find(vis);
      if (draft) { draft.click(); return { did: 'draft', k }; }
      const cast = [...document.querySelectorAll('#dkCast .cast-btn')].find(vis);
      if (cast) { cast.click(); return { did: 'cast', k }; }
      const ot = document.querySelector('#dkCast .ot-input');
      if (ot && ot.offsetParent) return { did: 'ot', k };
      const pad = document.querySelector('#dkWrite #writeArea:not([hidden]) #pad');
      if (pad && pad.offsetParent && !document.getElementById('padNext').disabled) return { did: 'write', k };
      const hand = [...document.querySelectorAll('#dkHand button.dkc')].find(vis);
      if (hand) { hand.click(); return { did: 'play', k }; }
      return { did: '', k };
    }).catch(() => ({}));
    if (st.k) seen = st.k;
    if (st.did === 'write' && seen && wrote !== seen) { wrote = seen; await drawWord(p, seen, { per: 6 }); await L.sleep(300); await p.click('#padNext').catch(() => {}); }
    else if (st.did === 'ot' && st.k) { const r = L.reading.get(st.k); await p.focus('#dkCast .ot-input').catch(() => {}); for (const ch of r ? L.toRomaji(r) : 'nani') { await p.keyboard.type(ch); await L.sleep(80); } await p.keyboard.press('Enter'); }
    await L.sleep(st.did ? 1300 : 400);
  }
}
// ---- the learning pages, as the hero ----
const tap = (p, sel) => p.evaluate((s) => { const e = typeof s === 'string' ? document.querySelector(s) : null; if (e) e.click(); return !!e; }, sel).catch(() => false);
const smooth = (p, sel, block = 'center') => p.evaluate(([s, b]) => document.querySelector(s)?.scrollIntoView({ behavior: 'smooth', block: b }), [sel, block]).catch(() => {});
const games = async (p, go) => { await tap(p, '#gamesBtn'); await L.sleep(1200); await tap(p, `#games .game-tile[data-go="${go}"]`); await L.sleep(1800); };
const LS = require(L.ROOT + '/dist/shared/grammarlessons.js');
/** a grammar lesson opened by searching for it (the hero's search, before the camera starts) */
async function lesson(p, q) {
  await tap(p, '#grammarBtn'); await L.sleep(1500);
  await p.fill('#grammarSearch', q); await L.sleep(1200);
  await tap(p, '.gr-item'); await L.sleep(1800);
}
/** Build the sentence: the pieces put in order - one left out, then slipped in between two placed ones */
async function build(p, tiles, skip) {
  const plain = tiles.map((x) => G.plainJp(x));
  const put = (txt) => p.evaluate((t) => { const b = [...document.querySelectorAll('.gr-build .gr-pool .gr-tile')].find((x) => { const c = x.cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent.trim() === t && !x.disabled; }); b?.click(); return !!b; }, txt);
  for (let i = 0; i < plain.length; i++) { if (i === skip) continue; await put(plain[i]); await L.sleep(750); }
  await L.sleep(900);
  await p.evaluate((k) => document.querySelectorAll('.gr-build .gr-answer .gr-gap')[k]?.click(), skip); await L.sleep(800);
  await put(plain[skip]); await L.sleep(1100);
  await tap(p, '.gr-build .gr-check');
}
/** a lesson's drill: each question answered right (now and then after a moment's thought), then Fumi's why read */
async function drill(p, lessonId, n, until) {
  const d = LS.drillOf(LS.lessonById(lessonId));
  for (let i = 0; i < n && !until(); i++) {
    const shown = await p.locator('#grammarLesson .gr-q').first().evaluate((el) => { const c = el.cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent ?? ''; }).catch(() => '');
    const q = d.questions.find((x) => G.plainJp(x.jp) === shown);
    const right = q ? d.choices[q.answer] : d.choices[0];
    await L.sleep(1900);
    await p.evaluate((r) => [...document.querySelectorAll('#grammarLesson .gr-opt')].find((b) => b.textContent.trim() === r)?.click(), right);
    await L.sleep(5200);
    await tap(p, '#grammarLesson .gr-next'); await L.sleep(900);
  }
}
/** Song lyrics, Easy (pick): each word in red picked as its kanji, a moment after it shows */
const SONG = require(L.ROOT + '/dist/shared/songs.js').SONGS.find((s) => s.id === 'koi-no-mahou');
const SONG_LINES = SONG.lines.map((l) => G.plainJp(l.jp).replace(/\s/g, ''));
async function singer(p, until, log) {
  let key = '';
  while (!until()) {
    const st = await p.evaluate(() => {
      const bar = document.getElementById('songChoices'), m = window.__kwMedia;
      const chars = [...document.querySelectorAll('#songJpStage i')];
      const first = chars.findIndex((c) => c.classList.contains('jp-pick'));
      return { key: bar?.dataset.key ?? '', pre: first < 0 ? '' : chars.slice(0, first).map((c) => c.textContent).join(''), opts: [...bar.querySelectorAll('.sc-choice')].map((b) => (b.disabled ? '' : b.querySelector('b')?.textContent ?? '')), at: m ? m.currentTime : -1, paused: m ? m.paused : true };
    }).catch(() => null);
    if (st) log.push([Number(process.hrtime.bigint() / 1000000n), st.at, st.paused]);
    if (st && st.key && st.key !== key && st.opts.some(Boolean)) {
      key = st.key;
      const pre = st.pre.replace(/\s/g, '');
      let k = st.opts.findIndex((o) => o && SONG_LINES.some((l) => l.startsWith(pre + o)));
      if (k < 0) k = st.opts.findIndex(Boolean);
      await L.sleep(450 + Math.random() * 300);
      await p.evaluate((k) => document.querySelectorAll('#songChoices .sc-choice')[k]?.click(), k).catch(() => {});
    }
    await L.sleep(90);
  }
}
/** chess against a bot: the hero's moves from the game's own engine (as the Wizard plays), the bot's read off the board */
const C = require(L.ROOT + '/dist/shared/chess.js');
async function chessPlay(p, moves, until) {
  let pos = C.parseFen(C.START_FEN);
  const board = () => p.evaluate(() => { const b = Array(64).fill(''); for (const s of document.querySelectorAll('#chessBoard [data-sq]')) { const pc = s.querySelector('.piece'); if (pc) { const k = [...pc.classList].find((c) => c.startsWith('k-')).slice(2); b[Number(s.dataset.sq)] = pc.classList.contains('w') ? k.toUpperCase() : k; } } return b; }).catch(() => null);
  const same = (a, b) => a && a.every((x, i) => (x || '') === (b[i] || ''));
  for (let n = 0; n < moves && !until(); n++) {
    const m = C.botMove(pos, 'wizard');
    if (!m) return;
    await L.sleep(1500 + Math.random() * 1200);
    await p.click(`#chessBoard [data-sq="${m.from}"]`).catch(() => {}); await L.sleep(380);
    await p.click(`#chessBoard [data-sq="${m.to}"]`).catch(() => {}); await L.sleep(300);
    if (m.promo) await tap(p, '#chessPromo button');
    pos = C.makeMove(pos, m);
    let got = null;
    for (let i = 0; i < 200 && !got && !until(); i++) {
      const b = await board();
      if (b && !same(b, pos.board)) got = C.legalMoves(pos).find((x) => same(b, C.makeMove(pos, x).board));
      if (!got) await L.sleep(100);
    }
    if (!got) { L.log('chess: lost the thread'); return; }
    pos = C.makeMove(pos, got);
  }
}
const MEDIA_HOOK = () => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (...a) { if (this.duration > 30 || /songs\//.test(this.src)) window.__kwMedia = this; return play.apply(this, a); }; };

/** the online queue: Reading at N5, Search, the match found (an AI player), Accept */
async function queue(o) {
  await o.p.evaluate(() => document.getElementById('gamesBtn').click()); await L.sleep(1200);
  await o.p.evaluate(() => document.getElementById('gamesOnline').click()); await L.sleep(1200);
  await o.p.evaluate(() => { const u = document.querySelector('#qSide [data-side="unranked"]'); if (u && !u.classList.contains('on')) u.click(); }); await L.sleep(900);
  await o.p.evaluate(() => {
    const set = (sel, want) => { for (const i of document.querySelectorAll(sel)) if (!i.disabled && i.checked !== want(i.value)) i.closest('label')?.click(); };
    set('#qModes input', (v) => v === 'reading' || v === 'writing' || v === 'rapid');
    set('#qLevels input', (v) => v === 'N5' || v === 'N4');
  });
}

const TAKES = {
  // the cold open: a kanji, its reading typed, the Celestial Blade swung - in the Castle at sunset
  hook: { who: 'kaze', bg: 'castle', time: 'sunset', s: 26, setup: battle(), run: (o, t, stopped) => Promise.all([
    R.rtTypist(o.p, { think: 900, per: 120, until: stopped }),
    R.rtPan(o.p, [[0, 0, 0], [6, -0.25, -0.05], [14, 0.3, -0.08], [22, 0, 0]], t, stopped)]) },
  // the Castle's war behind the duel, no HUD: a slow look from side to side
  castle: { who: 'kaze', bg: 'castle', time: 'sunset', s: 20, setup: async (o) => { await battle()(o); await o.p.addStyleTag({ content: R.NO_HUD }); },
    run: (o, t, stopped) => R.rtPan(o.p, [[0, 0, -0.05], [5, -0.95, -0.2], [12, 0.95, -0.25], [18, 0.2, -0.1]], t, stopped) },
  // the Black Dragon: a party of four, its wings opening, and its fire
  boss: { who: 'sora', bg: 'worldtree', time: 'night', s: 26, setup: battle('boss', 3), run: (o, t, stopped) => Promise.all([
    (async () => { for (const s of [9, 20]) { await at(t, s, stopped); await arena(o.p, 'inhale', true); await at(t, s + 1.8, stopped); await arena(o.p, 'breath', ['me'], 110); } })(),
    R.rtTypist(o.p, { think: 700, per: 100, until: stopped }),
    R.rtPan(o.p, [[0, 0, -0.1], [7, 0.35, -0.3], [15, -0.3, -0.3], [24, 0, -0.15]], t, stopped)]) },
  // the game's own fly-in as a battle starts (high behind you, swinging down into your eyes), over the countdown
  intro: { who: 'kaze', bg: 'castle', time: 'sunset', s: 9, setup: (o) => room(o.p, 'reading', 1, 'N5'), run: () => L.sleep(9000) },
  // a whole duel won: on fire, the cinematic side shots, the knockout, the slow orbit round the fallen foe
  victory: { who: 'akira', bg: 'castle', time: 'night', s: 95, setup: battle(), run: async (o, t, stopped) => {
    let over = 0;
    const done = () => stopped() || (over && t() > over + 9);
    const watch = (async () => { while (!done()) { const st = await o.p.evaluate(() => ({ s: document.body.dataset.screen, hp: document.querySelector('#oppCard .hp-fill, #oppCard .bar i, #oppCard [class*=hp]')?.getAttribute('style') ?? '' })).catch(() => ({})); if (!over && (st.s !== 'battle' || /width:\s*0(%|px)?;?/.test(st.hp))) { over = t(); L.log('over at ' + over.toFixed(1)); } await L.sleep(200); } })();
    await Promise.all([watch, R.rtTypist(o.p, { think: 260, per: 45, until: () => done() || !!over })]);
    while (!done()) await L.sleep(100);
  } },
  // round the opponent, slowly (the Customize orbit), no HUD: the arena and the Castle's war all around
  orbit: { who: 'kaze', bg: 'castle', time: 'sunset', s: 16, setup: async (o) => { await battle()(o); await o.p.addStyleTag({ content: R.NO_HUD }); await arena(o.p, 'focusOpp', true); await arena(o.p, 'orbit', true); await L.sleep(600); },
    run: () => L.sleep(16000) },
  // a run of right answers: the combo counter, the Omnipotence flames from x5
  combo: { who: 'kaze', bg: 'forest', time: 'night', s: 34, setup: battle(), run: (o, t, stopped) => Promise.all([
    R.rtTypist(o.p, { think: 350, per: 55, until: stopped }),
    R.rtPan(o.p, [[0, 0, 0], [10, 0.3, -0.1], [22, -0.25, -0.08], [32, 0, 0]], t, stopped)]) },
  // Writing: the kanji drawn on the pad, stroke by stroke
  writing: { who: 'yui', bg: 'forest', time: 'day', s: 40, setup: async (o) => { await room(o.p, 'writing', 1, 'N5'); await L.sleep(4500); }, run: (o, t, stopped) => writer(o.p, stopped) },
  // Rapid: words one after another against the clock
  rapid: { who: 'kaito', bg: 'plains', time: 'day', s: 28, setup: async (o) => { await room(o.p, 'rapid', 1, 'N5', ['battle', 'rapid']); await fight(o.p); }, run: (o, t, stopped) => R.rtTypist(o.p, { think: 250, per: 45, until: stopped }) },
  // Deck Duel: a hero, the draft, cards played and kanji cast
  deck: { who: 'rin', bg: 'forest', time: 'night', s: 60, setup: (o) => room(o.p, 'deck', 1, 'N5', ['deck']), run: (o, t, stopped) => decker(o.p, stopped) },
  // Grammar Clash: four players, a sentence with a gap, the board after each question
  clash: { who: 'nagi', s: 60, setup: (o) => room(o.p, 'clash', 3, 'N5', ['clash']), run: (o, t, stopped) => clasher(o.p, stopped) },
  // the online queue: modes and levels ticked, Search, a match found with an AI player, Accept, the duel begins
  queue: { who: 'haru', bg: 'swamp', time: 'sunset', s: 34, setup: queue, run: async (o, t, stopped) => {
    await L.sleep(1800);
    await o.p.evaluate(() => document.getElementById('qStart').click());
    for (let i = 0; i < 80 && !stopped(); i++) { if (await o.p.evaluate(() => !document.getElementById('matchFound').hidden)) break; await L.sleep(150); }
    await L.sleep(1600);
    await o.p.evaluate(() => document.getElementById('mfAccept').click());
    for (let i = 0; i < 60 && !stopped() && (await o.p.evaluate(() => document.body.dataset.screen)) !== 'battle'; i++) await L.sleep(250);
    await fight(o.p);
    await R.rtTypist(o.p, { think: 600, per: 80, until: stopped });
  } },

  // ---- learning, as the hero (Hikari) ----
  // the menu: the Kanji of the day, the cards turning
  menu: { who: 'hikari', s: 12, run: async (o) => { await L.sleep(3000); for (let i = 0; i < 3; i++) { await tap(o.p, '.mcc-next'); await L.sleep(2600); } } },
  // study cards: a word, its answer, its strokes drawn in order, rated Good
  study: { who: 'hikari', s: 30, pre: (me) => L.api('PUT', '/api/study/daily-levels', { levels: { N4: 8 } }, me.token),
    setup: async (o) => { await tap(o.p, '#studyBtn'); await L.sleep(1500); await tap(o.p, '#studyAll'); await L.sleep(1800); },
    run: async (o, t, stopped) => { for (let i = 0; i < 4 && !stopped(); i++) { await L.sleep(1500); await tap(o.p, '#showAnswer'); await L.sleep(1300); await tap(o.p, '#fcStrokes'); await L.sleep(4200); await tap(o.p, '#rateRow .rate.good'); await L.sleep(900); } } },
  // a grammar lesson: Master Fumi, the pattern, the formula and examples, then Build the sentence (a piece slipped in between)
  grammar: { who: 'hikari', s: 30, open: { w: 1024, h: 576, dsf: 1.875 }, setup: (o) => lesson(o.p, 'it seems'), run: async (o) => {
    await L.sleep(2500); await smooth(o.p, '#grammarLesson .gr-examples'); await L.sleep(2500); await smooth(o.p, '#grammarLesson .gr-build');
    await L.sleep(2000); await build(o.p, LS.buildOf(G.grammarById('n4-sou-look')).tiles, 2);
    await L.sleep(1200); await smooth(o.p, '#grammarLesson .gr-build .gr-why'); await L.sleep(5000);
  } },
  // the lesson's drill: the same four choices, the sentence says which, Fumi says why
  drill: { who: 'hikari', s: 34, open: { w: 1024, h: 576, dsf: 1.875 }, setup: async (o) => {
    await lesson(o.p, 'it seems');
    for (let i = 0; i < 6; i++) { const t = await o.p.evaluate(() => document.querySelector('#grammarLesson .gr-ask')?.textContent ?? ''); await tap(o.p, '#grammarLesson .gr-ask'); await L.sleep(1300); if (/Questions|questions/.test(t)) break; }
  }, run: (o, t, stopped) => drill(o.p, 'n4-l06', 5, stopped) },
  // Progress: the week, the heat map, achievements, the kanji grid
  progress: { who: 'hikari', s: 16, setup: async (o) => { await tap(o.p, '#progressBtn'); await L.sleep(2500); },
    run: async (o) => { await L.sleep(3000); await smooth(o.p, '#progAch', 'start'); await L.sleep(5000); await smooth(o.p, '#progLevels', 'start'); await L.sleep(6000); } },
  // Customize: the hero turning, the Celestial Blade, a flame
  customize: { who: 'hikari', bg: 'castle', s: 24, setup: async (o) => { await tap(o.p, '#customizeBtn'); await L.sleep(4000); }, run: async (o) => {
    await L.sleep(3500);
    await tap(o.p, '.lk-slot[data-tab="staff"]'); await L.sleep(2200);
    for (const name of ['Celestial Blade', 'Dragon', 'Moon']) { await o.p.evaluate((n) => [...document.querySelectorAll('#custGrid .cust-item')].find((b) => b.querySelector('.ci-name')?.textContent.includes(n))?.click(), name); await L.sleep(4200); }
    await tap(o.p, '.lk-slot[data-tab="flame"]'); await L.sleep(2500);
    await o.p.evaluate(() => [...document.querySelectorAll('#custGrid .cust-item:not(.locked)')][3]?.click()); await L.sleep(3500);
  } },
  // Song lyrics: 恋の魔法と放課後 on Easy (pick), sung through with its music; the time of the music is logged for the edit
  song: { who: 'hikari', s: 105, open: { store: { 'kw:songStudyAsked:koi-no-mahou': '1' }, init: MEDIA_HOOK },
    setup: async (o) => { await games(o.p, 'songsOpen'); await tap(o.p, '.ssc[data-song="koi-no-mahou"], #songCards [data-song="koi-no-mahou"]'); await L.sleep(1500); await tap(o.p, '#ssPick'); await L.sleep(1200); },
    run: async (o, t, stopped) => {
      const log = [];
      await L.sleep(1500); await tap(o.p, '#ssSing');
      const t0 = Number(process.hrtime.bigint() / 1000000n) - t() * 1000;
      let doneAt = 0;
      const until = () => stopped() || (doneAt && t() > doneAt + 8);
      const watch = (async () => { while (!until()) { if (!doneAt && await o.p.evaluate(() => !document.getElementById('songDone').hidden).catch(() => false)) { doneAt = t(); L.log('song done at ' + doneAt.toFixed(1)); } await L.sleep(250); } })();
      await Promise.all([watch, singer(o.p, until, log)]);
      require('fs').writeFileSync(`${L.OUT}/song-audio.json`, JSON.stringify(log.map(([ms, at, paused]) => [+((ms - t0) / 1000).toFixed(3), +at.toFixed(3), paused])));
    } },
  // chess against the Dragon: its words in Japanese, a few moves, then resign and the game review
  chess: { who: 'hikari', s: 75, setup: async (o) => {
    await games(o.p, 'chessOpen');
    await tap(o.p, '#chessTabs [data-tab="bot"]'); await L.sleep(600);
    await tap(o.p, '#chessBots .cb-dragon'); await L.sleep(900);
  }, run: async (o, t, stopped) => {
    await L.sleep(1500); await tap(o.p, '#chessStart'); await L.sleep(1500);
    await chessPlay(o.p, 14, () => stopped() || t() > 52);
    await tap(o.p, '#chessResign'); await L.sleep(700); await tap(o.p, '#confirmYes'); await L.sleep(2500);
    await tap(o.p, '#chessReview'); await L.sleep(4000);
    for (let i = 0; i < 12 && !stopped(); i++) { await o.p.keyboard.press('ArrowRight'); await L.sleep(900); }
  } },
};

module.exports = { TAKES, room, leave, fight, arena, tap, games, lesson };
if (require.main === module) (async () => {
  const names = (process.argv[2] || Object.keys(TAKES).join(',')).split(',');
  for (const name of names) {
    const s = TAKES[name];
    if (!s) { L.log('no take ' + name); continue; }
    const me = await L.login(s.who);
    if (s.bg) { const r = await L.api('PUT', '/api/me/background', { background: s.bg }, me.token); if (r.error) L.log('bg: ' + r.error); }
    if (s.pre) await s.pre(me);
    const b = await R.rtLaunch();
    try {
      const o = await R.rtOpen(b, me.token, { time: s.time || 'day', ...(s.open || {}) });
      await leave(o.p);
      if (s.setup) await s.setup(o);
      await R.rtRecord(o, 'rt-' + name, s.s, s.run);
      await leave(o.p, 0);
    } catch (e) { L.log(`${name} failed: ${String(e).slice(0, 300)}`); }
    finally { await b.close().catch(() => {}); }
  }
  L.log('done'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
