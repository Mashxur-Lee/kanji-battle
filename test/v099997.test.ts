// 0.9.9.9.9.7: 210 grammar lessons (and their search), every word in the game's lines tappable as a whole word, Grammar
// Clash's translation and flames, the chess sounds and history, the break after 500 cards, Back during the tutorial
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { VERSION } from '../src/shared/version';
import { lineHash } from '../src/shared/chesslines';

const src = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('0.9.9.9.9.7 version and patch notes (and the older notes are whole again)', () => {
  assert.ok(['0.9.9.9.9.7', '0.9.9.9.9.8', '0.9.9.9.9.9'].includes(VERSION)); // (0.9.9.9.9.8: the next one is checked in v099998.test.ts)
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.indexOf("v: '0.9.9.9.9.7'") < wn.indexOf("v: '0.9.9.9.9.6'"), 'the newest first');
  // (round 5's edit script had cut the first letter off nearly a thousand older lines: "our own decks")
  assert.ok(!/^\s+['"][a-zа-яё]/m.test(wn), 'no patch line starts with a lower-case letter');
  assert.ok(wn.includes("'Your own decks in Study spells:"));
});

test('0.9.9.9.9.7 grammar: N5 to N1, 210 lessons, every one whole, read aloud — and searchable', async () => {
  const { GRAMMAR, grammarOf, filledQuestion } = await import('../src/shared/grammar');
  assert.ok(GRAMMAR.length >= 200);
  for (const l of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) assert.ok(grammarOf(l).length >= 35, l);
  const ids = new Set<string>();
  for (const g of GRAMMAR) {
    assert.ok(!ids.has(g.id), `unique ${g.id}`); ids.add(g.id);
    assert.ok(!/[{}|]/.test(g.pattern) && g.rules.every((r) => !/[{}]/.test(r.en + r.ru)), `${g.id}: no furigana marks in plain text`);
    assert.ok(g.examples.length >= 1 && g.questions.length >= 3, g.id);
    for (const e of g.examples) assert.ok(existsSync(join('public', `voices/grammar/${lineHash(e.jp)}.mp3`)), `${g.id}: example read aloud`);
    for (const q of g.questions) {
      assert.ok(q.jp.includes('＿＿'), `${g.id}: a gap`);
      assert.equal(new Set(q.options).size, 4, `${g.id}: four different choices`);
      assert.ok(q.options.every((o) => o.length > 0), `${g.id}: no empty choice`);
      assert.ok(existsSync(join('public', `voices/grammar/${lineHash(filledQuestion(q))}.mp3`)), `${g.id}: question read aloud`);
    }
  }
  const ui = src('src/client/grammarui.ts');
  assert.ok(src('public/index.html').includes('id="grammarSearch"') && ui.includes('const list = searching ? GRAMMAR_LESSONS.filter((l) => l.points.some((g) => grammarHaystack(g).includes(q))) : lessonsOf(level);')); // (0.9.9.9.9.8 round 10: lessons of several points; 0.9.9.9.9.9 round 6: the haystack in src/shared/grammarsearch.ts)
});

test('0.9.9.9.9.7 a tapped word is found: conjugated verbs, stems before another verb, numbers, compounds, names', async () => {
  const { dictionaryEndings, findInVocab, numberWord, splitCompound, EXTRA_WORDS, PREFIXED } = await import('../src/shared/wordlookup');
  const vocab = JSON.parse(readFileSync('data/vocab.json', 'utf8'));
  const find = (base: string, reading: string, after: string) => findInVocab(vocab, base, reading, after)?.kanji;
  assert.equal(find('勝', 'か', 'った！'), '勝つ');
  assert.equal(find('食', 'た', 'べません'), '食べる');
  assert.equal(find('住', 'す', 'んでいた'), '住む');
  assert.equal(find('習', 'なら', 'い始めま'), '習う', 'a stem before another verb');
  assert.equal(find('来', 'き', 'ました'), '来る');
  assert.ok(dictionaryEndings('かなけれ').includes('く'), '行かなければ → 行く');
  assert.deepEqual(numberWord('六時'), { en: "6 o'clock", ru: '6 часов' });
  assert.equal(numberWord('六百年前')?.en, '600 years ago');
  assert.equal(numberWord('一億円')?.en, '100000000 yen');
  assert.deepEqual(splitCompound('参加費', (p) => (['参加', '費'].includes(p) ? p : null))?.parts, ['参加', '費']);
  assert.ok(EXTRA_WORDS['小鬼|こおに'] && EXTRA_WORDS['后|きさき'] && PREFIXED['飯|はん'] === 'ご飯');
  assert.ok(src('src/client/grammarui.ts').includes('wordsTappable(p);'), 'grammar and Grammar Clash sentences: whole words');
  assert.ok(src('scripts/check-words.ts').includes('not found'), 'scripts/check-words.ts lists any word a new line adds that is not found');
});

test('0.9.9.9.9.7 Grammar Clash: the translation while answering, the battle\'s own flames at x3, its chat tidy', () => {
  const hub = src('src/server/GrammarHub.ts');
  assert.ok(hub.includes('en: q.q.en, ru: q.q.ru /* (0.9.9.9.9.7: the translation while you answer too) */'));
  assert.ok(hub.includes("flame: s.flame ?? 'blue'") && src('src/server/Session.ts').includes("flame: look?.flame ?? 'blue'"));
  const clash = src('src/client/clash.ts');
  assert.ok(clash.includes("b.prepend(h('span', 'aura'));") && clash.includes('flameColor(p.flame)'));
  const css = src('public/style.css');
  assert.ok(css.includes('.gc-av.gc-omni > .aura::before') && !css.includes('.gc-av.gc-omni::before'), 'the flames, not the rainbow ring');
  assert.ok(css.includes('.gc-chatside .cc-list li { margin: 0; padding: 3px 0;'));
});

test('0.9.9.9.9.7 chess: wooden recordings (CC0, credited), the Dragon\'s games kept, history rows like matches', () => {
  for (const w of ['light', 'medium', 'heavy']) for (let i = 0; i < 5; i++) assert.ok(existsSync(`public/sounds/chess/${w}${i}.mp3`), `${w}${i}`);
  assert.ok(src('src/client/audio.ts').includes('function wood(') && src('CREDITS.md').includes('Kenney') && src('public/index.html').includes('Chess sounds:'));
  assert.ok(src('scripts/build-client.mjs').includes("readdirSync(r('public/sounds/chess'))"), 'they work offline');
  assert.ok(src('src/server/router.ts').includes('const bots: string[] = CHESS_BOTS.map((x) => x.id);'), 'every bot, the Dragon too');
  assert.ok(src('src/client/chess.ts').includes("const b = h('button', `hist-row ${g.result}`") && src('src/client/clash.ts').includes("const b = h('button', `hist-row ${res}`"));
});

test('0.9.9.9.9.7 the small things: the break at 500 cards, Back in the tutorial, closed windows, the email after the tutorial', () => {
  const study = src('src/client/study.ts');
  assert.ok(study.includes('const BREAK_AT = 500;') && study.includes("document.getElementById('gamesBtn')?.click();"));
  const shell = src('src/client/appshell.ts');
  assert.ok(shell.includes('if (tut && !tut.hidden) return true;') && shell.includes('tourSkip.click()'), 'Back: the tour skipped, the tutorial stays (found on the Android emulator)');
  assert.ok(src('public/style.css').includes('dialog:not([open]) { display: none !important; }'), 'a closed window is never drawn (the menu grew)');
  assert.ok(src('src/client/main.ts').includes("if (!document.getElementById('tutorial')?.hidden || document.querySelector('.tut-spot')"), 'the email window waits for the tutorial');
});

// ── round 2 ──
const fakeTimers = () => {
  const c = { t: 1_000_000, due: [] as Array<{ at: number; fn: () => void; id: number }>, seq: 0 };
  const timers = {
    setTimeout: (fn: () => void, ms: number) => { c.due.push({ at: c.t + ms, fn, id: ++c.seq }); return c.seq; },
    clearTimeout: (h: number | undefined) => { const i = c.due.findIndex((d) => d.id === h); if (i >= 0) c.due.splice(i, 1); },
  };
  const advance = (ms: number) => { const end = c.t + ms; for (;;) { c.due.sort((a, b) => a.at - b.at); const d = c.due[0]; if (!d || d.at > end) break; c.due.shift(); c.t = d.at; d.fn(); } c.t = end; };
  return { c, timers, advance };
};

test('0.9.9.9.9.7 round 2: Grammar Clash takes AI players — they answer by their level; a player\'s passed lessons are in the game', async () => {
  const { GrammarHub, CLASH } = await import('../src/server/GrammarHub');
  const { grammarOf } = await import('../src/shared/grammar');
  const { c, timers, advance } = fakeTimers();
  const sent: Array<[string, { type: string; room?: { status: string; players: Array<{ id: string; score: number }> } }]> = [];
  const mine = grammarOf('N5').slice(3, 5).map((g) => g.id);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hub = new GrammarHub((id, m) => sent.push([id, m as never]), () => c.t, rnd, timers as never, { passed: async (id) => (id === 'me' ? mine : []) });
  hub.startMatch([{ id: 'me', name: 'Me', avatar: 'witch', staff: 'verdant' }, { id: 'ai-1', name: 'Kitsune (Bot N1)', avatar: 'goblin', staff: 'verdant', bot: 'N1' }], 'N5', 10, false, () => {});
  await new Promise((r) => setTimeout(r, 0)); // (the passed lessons looked up during the countdown)
  const inner = () => (hub as unknown as { rooms: Map<string, { qs: Array<{ g: { id: string }; answer: number }>; i: number; picks: Map<string, { k: number }> }> }).rooms.values().next().value!;
  assert.ok(inner().qs.some((q) => mine.includes(q.g.id)), 'at least one question from a lesson I passed');
  advance(CLASH.startMs);
  advance(CLASH.questionMs - 1);
  assert.ok(inner().picks.has('ai-1') || sent.some(([, m]) => m.room?.status === 'reveal'), 'the AI answered within the time');
  assert.ok(sent.every(([to]) => to !== 'ai-1'), 'nothing is sent to an AI player');
  // the AI's right answers: an N1 AI on N5 grammar is right (nearly) every time
  advance(60 * 60_000);
  const last = [...sent].reverse().find(([, m]) => m.room?.status === 'over')![1].room!;
  assert.ok(last.players.find((p) => p.id === 'ai-1')!.score > 0);
  assert.ok(src('src/server/Room.ts').includes("if (this.mode === 'chess') return this.clients.get(by)?.send({ type: 'error', message: 'Play the wizards on the Kanji chess page' });"), 'the room lets AI players into Grammar Clash');
  assert.ok(src('src/client/ui.ts').includes("$('addBot').hidden = !isHost || players.length >= maxPlayers || mode === 'chess';"));
});

test('0.9.9.9.9.7 round 2: a grammar lesson is a daily streak task — done by passing one today, or by having passed them all', async () => {
  const { DAILY_TASKS } = await import('../src/shared/progress');
  assert.ok(DAILY_TASKS.some((t) => t.id === 'grammar'));
  const { MemoryStore } = await import('../src/server/db/Store');
  const { StudyService } = await import('../src/server/study/StudyService');
  const { GRAMMAR } = await import('../src/shared/grammar');
  const store = new MemoryStore();
  const study = new StudyService(store);
  const u = await store.create({ username: 'gt', passwordHash: 'x', role: 'user' } as never);
  const day = '2026-11-28';
  const grammarTask = async () => (await study.progress.tasks(u.id, day)).find((t) => t.id === 'grammar')!.value;
  assert.equal(await grammarTask(), 0);
  await study.passGrammar(u.id, GRAMMAR[0].id, 0, day);
  assert.equal(await grammarTask(), 0, 'not passed: not done');
  await study.passGrammar(u.id, GRAMMAR[0].id, GRAMMAR[0].questions.length, day);
  assert.equal(await grammarTask(), 1, 'a lesson passed today');
  const v = await store.create({ username: 'gt2', passwordHash: 'x', role: 'user' } as never);
  await store.setValue(`grammar:${v.id}`, JSON.stringify(GRAMMAR.map((g) => g.id)));
  assert.equal((await study.progress.tasks(v.id, day)).find((t) => t.id === 'grammar')!.value, 1, 'every lesson passed: done by itself');
  assert.ok(src('src/client/main.ts').includes("taskActions.grammar = () => ui.$('grammarBtn').click();"));
});

test('0.9.9.9.9.7 round 2: Fumi names each lesson in Japanese; the Dictionary on the Grammar page; the chess wizards from the waist; the flames unclipped', async () => {
  const { spokenPattern, fumiLessonLine, fumiClip } = await import('../src/shared/chesslines');
  const { GRAMMAR } = await import('../src/shared/grammar');
  assert.equal(spokenPattern('〜(よ)う・〜(よ)うと思う'), 'よう');
  assert.equal(spokenPattern('〜に (time, place of being)'), 'に');
  assert.equal(spokenPattern('AはBです'), 'エーはビーです');
  for (const g of GRAMMAR) for (const again of [false, true]) assert.ok(existsSync(join('public', fumiClip(fumiLessonLine(g.pattern, again)))), `${g.id}: Fumi's line recorded`);
  assert.ok(src('src/client/grammarui.ts').includes('fumiLessonLine(g.pattern, passed.has(g.id))'));
  // (round 3: the Dictionary is a search bar now)
  // (round 3: a search bar; round 4, the owner: the side panel's dictionary, as on the other pages)
  assert.ok(!src('public/index.html').includes('id="grammarDictForm"') && src('src/client/dictrail.ts').includes("'kana', 'grammar']"));
  const css = src('public/style.css');
  assert.ok(css.includes('#chessOpp .cp-pic svg { scale: 1.28;') && css.includes('#chessOpp .cp-pic[data-bot="dragon"] svg { scale: 1;'));
  assert.ok(css.includes('.gc-av { overflow: visible; }'), 'the flames are no longer cut to a square');
});

test('0.9.9.9.9.7 round 3: Song lyrics — the owner\'s five songs, easy to hard, each with what to study first; a song plays once timed; romaji typed any common way', async () => {
  const { SONGS, songTimeline, playable, sameWord, startsWord, lineWords } = await import('../src/shared/songs');
  const { GRAMMAR } = await import('../src/shared/grammar');
  assert.deepEqual(SONGS.slice(0, 5).map((s) => s.id), ['shiroi-tegami', 'koi-no-mahou', 'hakoniwa-no-honoo', 'unmei-wo-tatakiokose', 'aragae']); // (round 8: five more after them)
  assert.deepEqual(SONGS.slice(0, 5).map((s) => s.difficulty), [1, 2, 3, 4, 5], 'easy to hard');
  for (const s of SONGS) {
    for (const ext of ['mp3', 'webp']) assert.ok(existsSync(join('public', 'songs', `${s.id}.${ext}`)), `${s.id}.${ext}`);
    assert.ok(s.words.length >= 5 && s.about.en && s.about.ru, `${s.id}: what to study, what it is`);
    for (const g of s.grammar) if (g.lesson) assert.ok(GRAMMAR.some((x) => x.id === g.lesson), `${s.id}: ${g.lesson} is a lesson`);
    for (const l of s.lines) {
      assert.ok(l.en && l.ru && lineWords(l).length >= 1, `${s.id}: ${l.romaji}`);
      assert.ok(/^[a-z ]+$/.test(l.romaji), `${s.id}: typeable romaji "${l.romaji}"`);
      assert.equal((l.jp.match(/\{/g) ?? []).length, (l.jp.match(/\}/g) ?? []).length, `${s.id}: furigana closed in ${l.jp}`);
    }
    if (s.times) assert.equal(s.times.length, s.lines.length, `${s.id}: a time for every line`);
  }
  for (const old of ['haru-no-ogawa', 'akatonbo', 'yuki']) assert.ok(!existsSync(join('public', 'songs', `${old}.mp3`)), `${old} is gone`);
  // untimed: not offered; timed: each line until the next, lines the cut skips left out
  const s = { ...SONGS[0] };
  assert.equal(playable(s), !!s.times);
  const times = s.lines.map((_, i) => (i < 3 ? 10 + i * 4 : i === 3 ? null : i < 6 ? 30 + i : null));
  const tl = songTimeline({ ...s, times });
  assert.deepEqual(tl.map((l) => [l.i, l.start, l.end]), [[0, 10, 14], [1, 14, 18], [2, 18, 34], [4, 34, 35], [5, 35, s.length]]);
  assert.equal(songTimeline({ ...SONGS[3], times: [] }).length, 0, 'no lyrics yet: nothing to play');
  for (const [a, b] of [['daijobu', 'daijoubu'], ['hontoo', 'hontou'], ['tumetai', 'tsumetai'], ['o', 'wo'], ['ha', 'wa'], ['he', 'e'], ['kiree', 'kirei'], ['daijōbu', 'daijoubu']]) assert.ok(sameWord(a, b), `${a} = ${b}`);
  assert.ok(startsWord('ts', 'tsumetai') && startsWord('o', 'wo') && !sameWord('suke', 'sake'));
  assert.ok(src('src/client/songs.ts').includes('player.pause();') && src('public/index.html').includes('data-go="songsOpen"'), 'the song waits at a line\'s end; the Games tile opens it');
  assert.ok(src('src/client/songs.ts').includes('function openEditor(s0: Song)') && src('public/index.html').includes('id="songTime"'), 'admins time a song in the game'); // (round 6: the timing editor)
  assert.ok(!src('public/index.html').includes('VOICEVOX:冥鳴ひまり') && !existsSync(join('scripts', 'songs.mts')), 'the sung public-domain songs are gone');
});

// ── 0.9.9.9.9.7 round 3 ──
const fakeClock = () => {
  const c = { t: 1_000_000, due: [] as Array<{ at: number; fn: () => void; id: number }>, seq: 0 };
  const timers = {
    setTimeout: (fn: () => void, ms: number) => { c.due.push({ at: c.t + ms, fn, id: ++c.seq }); return c.seq; },
    clearTimeout: (h: number | undefined) => { const i = c.due.findIndex((d) => d.id === h); if (i >= 0) c.due.splice(i, 1); },
  };
  const advance = (ms: number) => { const end = c.t + ms; for (;;) { c.due.sort((a, b) => a.at - b.at); const d = c.due[0]; if (!d || d.at > end) break; c.due.shift(); c.t = d.at; d.fn(); } c.t = end; };
  return { c, timers, advance };
};

test('0.9.9.9.9.7 round 3: a friend\'s Kanji chess and Grammar Clash can be watched; the watcher is told first, then sees each move, never acts', async () => {
  const { ChessHub } = await import('../src/server/ChessHub');
  type CV = { id: string; you: string | null; moves: string[] };
  const sent: Array<[string, { type: string; room?: CV }]> = [];
  const chess = new ChessHub((id, m) => sent.push([id, m as never]), () => 5_000, () => 0.1);
  assert.equal(chess.watch('w', 'a'), 'Your friend isn’t in a game right now');
  const gameId = chess.startMatch({ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bob' }, 0, 0, false, () => {});
  const order: string[] = [];
  assert.equal(chess.watch('w', 'a', () => order.push('told')), null);
  order.push(sent.at(-1)![1].type);
  assert.deepEqual(order, ['told', 'chess'], 'told they are watching before the board comes');
  assert.equal(sent.at(-1)![1].room!.you, null, 'a watcher has no side');
  assert.equal(chess.watch('a', 'b'), 'You’re playing in this game');
  const white = sent.find(([, m]) => m.type === 'chess' && m.room!.you === 'w')![0];
  const black = white === 'a' ? 'b' : 'a';
  const seen = () => sent.filter(([to]) => to === 'w');
  await chess.handle({ id: white, name: '' }, { type: 'chess_move', id: gameId, uci: 'e2e4' });
  assert.deepEqual(seen().at(-1)![1].room!.moves, ['e2e4'], 'the watcher sees the move');
  await chess.handle({ id: 'w', name: '' }, { type: 'chess_move', id: gameId, uci: 'e7e5' });
  assert.deepEqual(seen().filter(([, m]) => m.type === 'chess').at(-1)![1].room!.moves, ['e2e4'], 'and can\'t play');
  chess.unwatch('w');
  const n = seen().length;
  await chess.handle({ id: black, name: '' }, { type: 'chess_move', id: gameId, uci: 'e7e5' });
  assert.equal(seen().length, n, 'nothing after they stop');

  const { GrammarHub } = await import('../src/server/GrammarHub');
  const { c, timers, advance } = fakeClock();
  const got: Array<[string, { type: string; room?: { status: string } }]> = [];
  const clash = new GrammarHub((id, m) => got.push([id, m as never]), () => c.t, () => 0.42, timers as never);
  const P = (id: string, bot?: string) => ({ id, name: id, avatar: 'witch', staff: 'verdant', ...(bot ? { bot: bot as never } : {}) });
  clash.startMatch([P('a'), P('x', 'N5')], 'N5', 5, false, () => {});
  assert.equal(clash.watch('w', 'a'), null);
  advance(5_000);
  assert.ok(got.some(([to, m]) => to === 'w' && m.room?.status === 'question'), 'the watcher sees the questions');
  assert.equal(clash.watch('w2', 'nobody'), 'Your friend isn’t in a game right now');
  // the Session: chess and Clash go to their hubs; a friend in one is "Playing …" whatever the room says; Watch for both
  const session = src('src/server/Session.ts');
  assert.ok(session.includes('if (this.user && this.hub.grammar?.playing(this.user.id)) return `Playing ${MODE_LABEL.clash}`;'));
  assert.ok(session.includes('this.hub.chess?.watch(user.id, friendId, started)'));
  assert.ok(src('src/client/main.ts').includes("!/Deck Duel/.test(link.activity ?? '')"), 'Watch offered for chess and Clash');
});

test('0.9.9.9.9.7 round 3: a Grammar Clash from a private lobby stays "Playing" when the others leave', async () => {
  const { Room } = await import('../src/server/Room');
  const client = () => ({ send: () => {} });
  let ended = () => {};
  const room = new Room('WXYZ', 'clash', { onEmpty: () => {}, external: (_m, _p, _o, onEnd) => { ended = onEnd; }, externalLeave: () => {} });
  room.join('a', 'Ann', client() as never); room.join('b', 'Bob', client() as never); room.join('c', 'Cy', client() as never);
  room.setLobbyReady('a', true); room.setLobbyReady('b', true); room.setLobbyReady('c', true);
  assert.equal(room.stage, 'game');
  room.leave('b'); room.leave('c');
  assert.equal(room.stage, 'game', 'Ann still plays');
  ended();
  assert.equal(room.stage, 'lobby');
});

test('0.9.9.9.9.7 round 3: Games cards bigger, every kanji in the display font, the white knight for Kanji chess; Ranked one mode at a time', () => {
  const css = src('public/style.css'), html = src('public/index.html');
  for (const f of ['dela-gothic-one-97-400-normal.woff2', 'dela-gothic-one-107-400-normal.woff2']) assert.ok(existsSync(join('public', 'fonts', f)) && css.includes(`/fonts/${f}`), f);
  assert.ok(/dela-gothic-one-107[^}]*U\+6b4c/.test(css) && /dela-gothic-one-97[^}]*U\+5c06/.test(css), '歌 and 将 in the display font');
  assert.ok(css.includes('.games-grid { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));'));
  assert.ok(html.includes('<span class="gt-glyph gt-knight" aria-hidden="true"><img class="knight-ic" src="chess/wn.webp"'), 'the Games card');
  assert.ok(!/>将</.test(html.replace('<span class="chess-seal" lang="ja" aria-hidden="true">将</span>', '')), 'no 将 icon left but the chess page\'s seal');
  assert.ok(src('src/client/ui.ts').includes("if (mode === 'chess') b.append(knightImg());"), 'the queue tiles, history, results');
  const q = src('src/client/queue.ts');
  assert.ok(q.includes('const order: GameMode[] = rankedSide ? [...RANKED_MODES]') && q.includes('if (box.checked && rankedSide)'));
  assert.ok(css.includes('#queue.q-ranked .rank-box.rank-modes, #queue.q-ranked .q-tiles { grid-template-columns: repeat(4, minmax(0, 1fr));'), 'each rank above its mode, in the middle');
});

test('0.9.9.9.9.7 round 3: Song lyrics replays a line, no chime for a right word (a quiet zap for a wrong letter); Grammar: the dictionary bar, the question read after Fumi; one pointer listener for the guides', () => {
  const songs = src('src/client/songs.ts');
  assert.ok(!songs.includes('audio.sfx.correct') && songs.includes('audio.sfx.zap()') && songs.includes('function replayLine()'));
  assert.ok(src('public/index.html').includes('id="songReplay"') && src('src/client/audio.ts').includes('  zap() {'));
  // (round 4, the owner: the sentence first, then Master Fumi's verdict)
  assert.ok(src('src/client/grammarui.ts').includes("if (ok) void readOut(it.filled).then(() => { if (box.contains(opts)) void fumiSays('right'); });")) // (0.9.9.9.9.9 round 3: the sentence filled once per question, filledQuestion(q) or a drill's) // (0.9.9.9.9.8 round 10); // (round 5: a wrong guess, no sentence)
  assert.ok(src('src/client/voice.ts').includes('export function playClip(url: string, fallback: () => void): Promise<void> {'), 'a clip says when it is over');
  const g = src('src/client/tutorguide.ts');
  assert.ok(g.includes("addEventListener('pointermove', onMove, { passive: true })") && g.includes("if (box.closest('[hidden]')) continue;"), 'hidden guides cost nothing');
});

// ── 0.9.9.9.9.7 round 4 ──
test('0.9.9.9.9.7 round 4: Grammar Clash from several levels at once (the private lobby, the queue)', async () => {
  const { clashLevels, cleanClashLevel, clashLevelText } = await import('../src/shared/clashlevels');
  assert.deepEqual(clashLevels('N4,N5'), ['N5', 'N4']);
  assert.deepEqual(clashLevels('mix'), ['N5', 'N4', 'N3', 'N2', 'N1']);
  assert.equal(cleanClashLevel('N3,x,N3'), 'N3');
  assert.equal(cleanClashLevel('N1,N2,N3,N4,N5'), 'mix');
  assert.equal(cleanClashLevel('nonsense'), 'N5');
  assert.equal(clashLevelText('N5,N3'), 'N5 · N3');
  const { Room } = await import('../src/server/Room');
  const sent: Array<{ type: string; settings?: { level: string } }> = [];
  const room = new Room('LVLS', 'clash', { onEmpty: () => {} });
  room.join('a', 'Ann', { send: (m: never) => sent.push(m) } as never);
  room.setSettings('a', { level: 'N5,N3' });
  assert.equal(sent.filter((m) => m.type === 'lobby').at(-1)!.settings!.level, 'N5,N3', 'the host picks two levels');
  const { GrammarHub } = await import('../src/server/GrammarHub');
  const hub = new GrammarHub(() => {}, Date.now, () => 0.3);
  const qs = hub.pickQuestions('N5,N3', 20);
  assert.ok(qs.every((q) => q.g.level === 'N5' || q.g.level === 'N3') && new Set(qs.map((q) => q.g.level)).size === 2, 'questions from both');
  assert.ok(src('src/client/ui.ts').includes('const next = has ? (on.length > 1 ? on.filter((x) => x !== l) : on) : [...on, l];'), 'each level a toggle, one always on');
  assert.ok(src('src/server/Matchmaker.ts').includes("level: any && both.length ? both.join(',') : 'mix'"), 'the queue: every level the players share');
});

test('0.9.9.9.9.7 round 4: watching a friend\'s game against a chess wizard (it is played on their device, its moves told to the server)', async () => {
  const { ChessHub } = await import('../src/server/ChessHub');
  const sent: Array<[string, { type: string; room?: { moves: string[]; status: string; white: { id: string }; black: { id: string } }; error?: string }]> = [];
  const hub = new ChessHub((id, m) => sent.push([id, m as never]), () => 1000, () => 0.5);
  const ann = { id: 'ann', name: 'Ann' };
  assert.equal(hub.playingLocal('ann'), false);
  await hub.handle(ann, { type: 'chess_local', bot: 'witch', botName: 'Witch', color: 'b', moves: ['e2e4'], base: 0, inc: 0 });
  assert.ok(hub.playingLocal('ann') && hub.playing('ann'), '"Playing Kanji chess", watchable');
  let told = false;
  assert.equal(hub.watch('bob', 'ann', () => { told = true; }), null);
  const first = sent.filter(([to]) => to === 'bob').at(-1)![1];
  assert.ok(told && first.room!.black.id === 'ann' && first.room!.white.id === 'bot:witch' && first.room!.moves.join() === 'e2e4');
  await hub.handle(ann, { type: 'chess_local', bot: 'witch', color: 'b', moves: ['e2e4', 'e7e5', 'bogus!'] });
  assert.deepEqual(sent.filter(([to]) => to === 'bob').at(-1)![1].room!.moves, ['e2e4', 'e7e5'], 'each move reaches the watcher (nonsense dropped)');
  await hub.handle(ann, { type: 'chess_local', bot: 'witch', color: 'b', moves: ['e2e4', 'e7e5'], result: { winner: 'b', reason: 'resigned' } });
  assert.equal(sent.filter(([to]) => to === 'bob').at(-1)![1].room!.status, 'over');
  await hub.handle(ann, { type: 'chess_local', end: true });
  assert.equal(sent.filter(([to]) => to === 'bob').at(-1)![1].type, 'chess_error', 'the watcher is told the game is over');
  assert.equal(hub.playingLocal('ann'), false);
  assert.ok(src('src/server/Session.ts').includes('this.hub.chess?.playingLocal(friendId)'), 'the Session lets friends watch it');
  const c = src('src/client/chess.ts');
  assert.ok(c.includes("reportLocal(); // (round 4: each move, for friends watching)") && c.includes("if (spectating) { chessSpectate('', ''); return; }"), 'every move told; a watcher whose game ended stops asking');
});

test('0.9.9.9.9.7 round 4: Grammar — furigana over every kanji of a pattern; the sentence first, then Fumi; the side panel\'s dictionary', async () => {
  const { GRAMMAR, patternFurigana } = await import('../src/shared/grammar');
  for (const g of GRAMMAR) {
    const f = patternFurigana(g.pattern);
    assert.ok(!/[一-鿿]/.test(f.replace(/\{[^}]*\}/g, '')), `${g.pattern}: every kanji with its reading`);
  }
  assert.equal(patternFurigana('〜を余儀なくされる'), '〜を{余儀|よぎ}なくされる');
  assert.equal(patternFurigana('〜一方(で)'), '〜{一方|いっぽう}(で)');
  assert.ok(src('src/client/grammarui.ts').includes("patternEl('span', `gr-chip${have.has(g.id) ? ' done' : ''}`, g.pattern)") && src('src/client/clash.ts').includes("patternEl('span', 'gc-why-pat', q.why.pattern)"));
});

test('0.9.9.9.9.7 round 4: your character says the words you cast — its recordings from their own site, kept once heard', async () => {
  const { spokenWord, wordClipUrl, WORD_VOICE_ORIGIN } = await import('../src/shared/wordvoice');
  const { lineHash } = await import('../src/shared/chesslines');
  assert.equal(spokenWord('会う', 'あう'), 'あう');
  assert.equal(spokenWord('あ', 'a'), 'あ', 'the kana levels say the kana');
  assert.equal(wordClipUrl('witch', 'あう'), `https://mashxur-lee.github.io/kanji-wizards-voices/words/witch/${lineHash('あう')}.mp3`);
  const { securityHeaders } = await import('../src/server/security');
  const csp = securityHeaders([], true)['Content-Security-Policy'];
  assert.ok(csp.includes(`media-src 'self' data: blob: ${WORD_VOICE_ORIGIN}`) && csp.includes(`connect-src 'self' https://api.github.com ${WORD_VOICE_ORIGIN}`), 'the page may load them');
  const main = src('src/client/main.ts');
  assert.ok(main.includes('void voice.speakWord(kana)') && main.includes('prefetchWords(msg.pool)') && main.includes('setWordCharacter(characterOf(p.unlocks))'));
  assert.ok(src('src/client/voice.ts').includes('if (await playWord(kana, prefs.vol)) return;\n    return await speak(kana);'), 'the device\'s voice when the clip isn\'t there');
  assert.ok(existsSync(join('scripts', 'wordvoices.mts')));
});

test('0.9.9.9.9.7 round 4: Song lyrics — the words as the recordings sing them, timed; letters marked as they are typed; a wave line between lines', async () => {
  const { SONGS, playable, songTimeline } = await import('../src/shared/songs');
  const ready = SONGS.filter(playable);
  assert.ok(ready.length >= 4, 'four songs play');
  for (const s of ready) {
    const tl = songTimeline(s);
    for (let i = 0; i < tl.length; i++) {
      assert.ok(tl[i].end > tl[i].start, `${s.id}: line ${tl[i].i} takes time`);
      if (i) assert.ok(tl[i].start > tl[i - 1].start, `${s.id}: lines in order`);
    }
    assert.ok(tl[tl.length - 1].end <= s.length);
  }
  const koi = SONGS.find((s) => s.id === 'koi-no-mahou')!;
  assert.ok(koi.lines[1].jp.includes('{届|とど}けたい') && koi.lines.some((l) => l.unsure), 'the words as sung; the unclear lines shown, not typed');
  // a line's own end: the gap after it, until the next line (the wave line shows there)
  const s = SONGS.find((x) => x.id === 'shiroi-tegami')!;
  const last = songTimeline(s).at(-1)!;
  assert.equal(last.end, 84.2);
  const c = src('src/client/songs.ts');
  assert.ok(c.includes("el.append(h('i', `sl ${good ? 'good' : 'bad'}`, ch));"), 'each letter green or red, in its slot');
  assert.ok(!c.includes('value.slice(0, -1)'), 'a wrong letter isn\'t refused');
  assert.ok(c.includes("$('songPlay').classList.toggle('gap'") && c.includes('createMediaElementSource'), 'the music drawn between lines'); // (round 6: the visualizer takes the words' place)
  const html = src('public/index.html');
  for (const id of ['songPrev', 'songToggle', 'songReplay', 'songNext', 'songHint', 'songViz', 'songClock', 'songCount']) assert.ok(html.includes(`id="${id}"`), id);
});

test('0.9.9.9.9.7 round 4: phones get their animations back — only a phone that can\'t keep up (body.lowfx) has them stopped; tours follow their part', () => {
  const css = src('public/style.css');
  assert.ok(css.includes('body.lowfx .menu-veil, body.lowfx .menu-veil * { animation: none !important; }'));
  assert.ok(css.includes('body.lowfx .fx-mist, body.lowfx .fx-rays, body.lowfx .fx-ring { animation: none !important; }'));
  assert.ok(!/@media \(pointer: coarse\) \{\n  \.menu-veil, \.menu-veil \* \{ animation: none/.test(css), 'not for every phone any more');
  const perf = src('src/client/perf.ts');
  assert.ok(perf.includes("types.includes('long-animation-frame')") && perf.includes('const KEEP_MS = 3 * 86_400_000;'), 'measured again, and watched while playing');
  assert.ok(src('src/client/tutorial.ts').includes("addEventListener('scroll', follow, true);"), 'the tour\'s light follows its part');
  assert.ok(!/@media[^{]*prefers-reduced-motion/.test(css), "animations run even with the OS animations off");
});


// ── 0.9.9.9.9.7 round 5 ──
test('0.9.9.9.9.7 round 5: songs can be jumped in (the server sends parts of a file), lines end where they are sung, a wrong quiz answer reads no sentence', async () => {
  const { byteRange } = await import('../src/server/http');
  assert.deepEqual(byteRange('bytes=100-199', 1000), [100, 199]);
  assert.deepEqual(byteRange('bytes=900-', 1000), [900, 999]);
  assert.deepEqual(byteRange('bytes=-100', 1000), [900, 999], 'the last 100 bytes');
  assert.deepEqual(byteRange('bytes=0-5000', 1000), [0, 999]);
  assert.equal(byteRange('bytes=2000-', 1000), 'bad');
  assert.equal(byteRange(undefined, 1000), null);
  assert.equal(byteRange('bytes=0-1,5-9', 1000), null, 'several ranges: the whole file');
  const idx = src('src/server/index.ts');
  assert.ok(idx.includes("fresh['Accept-Ranges'] = 'bytes';") && idx.includes("res.writeHead(206, { 'Content-Type': type, 'Content-Range':"), 'audio served in parts — Back / Replay / Next no longer restart the song');
  const songs = src('src/client/songs.ts');
  assert.ok(songs.includes('const END_GRACE = 0.18, FADE = 0.25;') && songs.includes('const stopAt = l ? l.end + END_GRACE : 0;'), 'the song stops a moment after a line, fading — the last syllable is never cut');
  const { SONGS } = await import('../src/shared/songs');
  const flash = SONGS.find((s) => s.id === 'unmei-wo-tatakiokose')!;
  assert.deepEqual(flash.ends!.filter((x) => x !== null), [15.4, 82.6], 'no guessed ends that cut a line short');
  assert.ok(src('src/client/grammarui.ts').includes("else void fumiSays('wrong');"));
});

test('0.9.9.9.9.7 round 5: the swords — grey steel until you write, each its own shape, thinner and longer; Duelist holds a sword en garde and lets it swing', async () => {
  const sw = src('src/client/swords3d.ts');
  for (const [id, guard] of [['iron', 'cross'], ['longsword', 'crystal'], ['saber', 'knuckle'], ['katana', 'tsuba'], ['dragonfang', 'crown']]) assert.ok(new RegExp(`id: '${id}'[\\s\\S]{0,400}guardKind: '${guard}'`).test(sw), `${id}: its own guard`);
  for (const m of sw.matchAll(/len: ([\d.]+), width: ([\d.]+)/g)) { assert.ok(Number(m[1]) >= 1.2 && Number(m[2]) <= 0.1, `long and slim: ${m[0]}`); }
  assert.ok(sw.includes("const GREY = { blade: '#a9afba'") && sw.includes('p.m.color.copy(p.rest).lerp(p.full, c);'), 'grey at rest, its colour with the charge');
  assert.ok(sw.includes('function streamGeo(d: SwordDef, phase: number)') && sw.includes('new THREE.Vector3(0, gy + 0.005, 0)'), 'the light starts at the guard\'s gem and hugs the blade');
  assert.ok(src('src/client/poses3d.ts').includes("} else if (pose === 'aim' && sword) {"), 'a sword en garde');
  const a3 = src('src/client/arena3d.ts');
  assert.ok(a3.includes('const pk = pk0 * (1 - smoothstep(0, 1, swingEnv));') && a3.includes('applyPose(m, f.pose, f.poseK * (1 - swingEnv3), time, swordF)'), 'the pose steps aside for the swing');
  assert.ok(Number(/const THUMBS_REV = (\d+);/.exec(src('src/client/study.ts'))![1]) >= 5, 'new pictures in Customize');
});

test('0.9.9.9.9.7 round 5: the Goblin speaks with VOICEVOX:栗田まろん (credited), his lines recorded again', async () => {
  const { BOT_VOICE, LINES, lineHash } = await import('../src/shared/chesslines');
  assert.equal(BOT_VOICE.goblin.name, '栗田まろん');
  assert.equal(BOT_VOICE.goblin.style, 67);
  for (const l of Object.values(LINES.goblin).flat()) assert.ok(existsSync(join('public', 'voices', 'goblin', `${lineHash(l!.jp)}.mp3`)), l!.jp);
  for (const f of ['CREDITS.md', 'public/index.html']) { assert.ok(src(f).includes('VOICEVOX:栗田まろん'), f); assert.ok(!src(f).includes('VOICEVOX:ずんだもん'), f); }
});

// ── 0.9.9.9.9.7 round 6 ──
test('0.9.9.9.9.7 round 6: Daily — 2/10 or less moves you down a league (never below Kana)', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { DailyService, DAILY_WORDS, DEMOTE_AT, dailyWords } = await import('../src/server/study/DailyService');
  const { ProgressService } = await import('../src/server/study/ProgressService');
  assert.equal(DEMOTE_AT, 2);
  const store = new MemoryStore();
  let now = Date.parse('2026-11-29T08:00:00Z');
  const daily = new DailyService(store, new ProgressService(store), () => now);
  const run = async (id: string, day: string, league: string, right: number) => {
    await daily.start((await store.findById(id))!, day);
    const words = dailyWords(day, league as never);
    let r;
    for (let i = 0; i < DAILY_WORDS; i++) { r = await daily.answer((await store.findById(id))!, i < right ? words[i].reading : 'zzz'); now += 1000; }
    return r!.done!;
  };
  const u = await store.create({ username: 'faller', passwordHash: 'x', role: 'user' } as never);
  await store.update(u.id, { unlocks: ['dleague:N4'] });
  const d = await run(u.id, '2026-11-29', 'N4', 2);
  assert.equal(d.demoted, 'N5');
  assert.ok((await store.findById(u.id))!.unlocks!.includes('dleague:N5'), 'tomorrow in N5');
  const k = await store.create({ username: 'kana', passwordHash: 'x', role: 'user' } as never);
  const d2 = await run(k.id, '2026-11-29', 'KANA', 0);
  assert.equal(d2.demoted ?? null, null, 'nothing below Kana');
  const m = await store.create({ username: 'middle', passwordHash: 'x', role: 'user' } as never);
  await store.update(m.id, { unlocks: ['dleague:N3'] });
  const d3 = await run(m.id, '2026-11-29', 'N3', 3);
  assert.equal(d3.demoted ?? null, null, '3/10 keeps the league');
  assert.ok(src('src/client/dailyui.ts').includes('r.done.demoted'), 'told when moved down');
});

test('0.9.9.9.9.7 round 6: Song lyrics — scores out of 100 kept per song, Hard opens at 80 on Easy, Easy hides random real words (never the last), the admin timing for everyone', async () => {
  const { songScore, pickHidden, UNLOCK_SCORE, SONGS } = await import('../src/shared/songs');
  assert.equal(UNLOCK_SCORE, 80);
  assert.equal(songScore({ total: 10, right: 10, shown: 0, mistakes: 0, waitedS: 0 }), 100);
  assert.ok(songScore({ total: 10, right: 10, shown: 0, mistakes: 0, waitedS: 5 }) < 100, 'the song waiting costs');
  assert.ok(songScore({ total: 10, right: 10, shown: 0, mistakes: 8, waitedS: 0 }) < 100, 'wrong letters cost');
  assert.equal(songScore({ total: 10, right: 0, shown: 10, mistakes: 99, waitedS: 99 }), 0, 'never below 0');
  const words = ['kimi', 'no', 'koe', 'ga', 'kikoeta', 'yoru', 'ni'];
  const seen = new Set<string>();
  for (let r = 0; r < 40; r++) {
    const st = pickHidden(words, 'easy', false);
    st.forEach((s, i) => { if (s === 'todo') seen.add(words[i]); });
    assert.equal(st[words.length - 1], 'shown', 'the last word is never to type');
    assert.ok(st.some((s) => s === 'todo'));
  }
  for (const small of ['no', 'ga', 'ni']) assert.ok(!seen.has(small), `never the particle ${small}`);
  assert.ok(seen.size >= 3, 'a different choice each time');
  assert.ok(pickHidden(words, 'hard', false).slice(0, -2).every((s) => s === 'todo'), 'Hard: every word but the last one or two (0.9.9.9.9.8 round 4)');
  assert.ok(pickHidden(words, 'hard', true).every((s) => s === 'shown'), 'a line not heard clearly: nothing to type');
  // the server keeps your best and the editor's timing
  const { MemoryStore } = await import('../src/server/db/Store');
  const { SongStore } = await import('../src/server/songstore');
  const ss = new SongStore(new MemoryStore(), () => 5);
  await ss.score('u1', 'shiroi-tegami', 'easy', 70);
  await ss.score('u1', 'shiroi-tegami', 'easy', 60);
  assert.deepEqual(await ss.best('u1'), { 'shiroi-tegami': { easy: 70 } }, 'the best is kept');
  assert.deepEqual(await ss.score('u1', 'nope', 'easy', 99), { 'shiroi-tegami': { easy: 70 } }, 'no such song: nothing');
  const s = SONGS[0];
  await assert.rejects(ss.setTiming(s.id, { times: [1, 2] }), /every line/);
  const times = s.lines.map((_, i) => i * 1.5); // (inside the song)
  await ss.setTiming(s.id, { times, ends: s.lines.map(() => null) });
  assert.deepEqual((await ss.timings())[s.id].times, times, 'saved for everyone');
  await ss.setTiming(s.id, null);
  assert.equal((await ss.timings())[s.id], undefined, 'reset to the built-in timing');
  const router = src('src/server/router.ts');
  assert.ok(router.includes('/^\\/api\\/admin\\/songs\\/[a-z-]+\\/timing$/') && router.includes('requireAdmin'), 'only admins edit the timing');
  assert.ok(src('src/client/main.ts').includes("audio.setScene(s === 'songs' ? 'silent'"), "the game's own music is off on Song lyrics");
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('function prevLine()') && c.includes('review'), 'Back to a line keeps what you typed');
  assert.ok(c.includes("$('songPlay').classList.toggle('gap'") && !src('public/index.html').includes('id="songWave"'), 'one visualizer, in place of the words between lines');
  assert.ok(c.includes('function openEditor(s0: Song)') && c.includes('Not sung'), 'the timing editor');
  assert.ok(c.includes("'Music'"), 'the Music deck offer');
});

test('0.9.9.9.9.7 round 6: the chorus preview on the song covers — 10 s from the chorus, a ring, one at a time', async () => {
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('const PREVIEW_S = 10'), '10 seconds');
  assert.ok(c.includes('export function chorusAt(s: Song)') && c.includes("/chorus/i.test(l.part ?? '') && !/pre/i.test(l.part ?? '')"), 'from the first sung chorus line');
  assert.ok(c.includes("stopPreview(); // (another cover's preview stops completely first)"), 'another cover stops the first');
  assert.ok(/function stop\(\) \{\n  stopPreview\(\);/.test(c), 'playing a song or leaving stops it');
  assert.ok(src('public/style.css').includes('.scr-fill') && c.includes("setAttribute('stroke-dashoffset'"), 'the ring counts the 10 seconds');
  const { SONGS } = await import('../src/shared/songs');
  for (const s of SONGS) assert.ok(s.lines.some((l, i) => /chorus/i.test(l.part ?? '') && !/pre/i.test(l.part ?? '') && typeof s.times?.[i] === 'number'), `${s.id} has a sung chorus`);
});

test('0.9.9.9.9.7 round 6: a private lobby starts when the ready host adds an AI', async () => {
  const { Room } = await import('../src/server/Room');
  const room = new Room('RDYB', 'rapid', { onEmpty: () => {} });
  room.join('a', 'Ann', { send: () => {} } as never);
  room.setLobbyReady('a', true);
  assert.equal(room.stage, 'lobby', 'alone and ready: no match');
  room.addBot('a', 'N5');
  assert.notEqual(room.stage, 'lobby', 'ready, then an AI: it starts');
});

test("0.9.9.9.9.7 round 6: chess marks and arrows (right mouse button), a friend's own picture; the Clash board in fixed columns", () => {
  const ch = src('src/client/chess.ts');
  assert.ok(ch.includes('initAnnot(); // (round 6: right-click marks and arrows)') && ch.includes("svg.classList.add('chess-annot')"));
  assert.ok(ch.includes("heroSvg(hero, 'opp', them?.staff ?? null)"), 'a friend shows as their own character');
  assert.ok(src('src/shared/protocol.ts').includes('avatar?'));
  assert.ok(src('src/client/clash.ts').includes("row.append(h('span', 'gc-gain'"), 'the +points always in their own column');
  assert.ok(src('public/style.css').includes('#clashBoardList .gc-row { grid-template-columns:'), 'the board never shifts');
});

test("0.9.9.9.9.7 round 6: swords — side cuts in one plane (like the reference), single-edged blades turned to show their flat, the Celestial's crescent guard, two hands on the grip, no first-person sword in a cinematic", () => {
  const a3 = src('src/client/arena3d.ts');
  assert.equal((a3.match(/plane: -?[\d.]+, drop: true/g) ?? []).length, 2, 'the diagonal and the flat cut');
  assert.ok(a3.includes("staffGroup.rotation.order = 'ZXY';") && a3.includes("staffGroup.rotation.order = 'XYZ';"), 'the blade turns in its plane');
  assert.ok(a3.includes('if (inCine && (cineW > 0.5 || performance.now() - thrustAt < SWING_MS)) fp.visible = false;') && a3.includes('if (inCine) trail.visible = false;'), 'no swing in a cinematic');
  assert.ok(src('src/client/swords3d.ts').includes('export const swordTurn') && a3.includes('staff.group.rotation.y = swordTurn(id)'));
  assert.ok(src('src/client/swords3d.ts').includes('moon.bezierCurveTo('), 'the crescent guard');
  assert.ok(src('src/client/poses3d.ts').includes('if (sword) yL = yR - lenR * 0.19;'), 'the left hand on the grip, under the right');
});

test("0.9.9.9.9.7 round 6: the Goblin's voice lower (older); secrets and keys never committed", async () => {
  const { BOT_VOICE } = await import('../src/shared/chesslines');
  assert.ok(BOT_VOICE.goblin.pitch < 0 && /asetrate=24000\*0\.9/.test(BOT_VOICE.goblin.fx ?? ''), "lower than the voice's own");
  const gi = src('.gitignore').split('\n');
  for (const p of ['.env', '*.jks', '*firebase-adminsdk*.json', 'google-services.json']) assert.ok(gi.includes(p), p);
  const wv = src('src/client/wordvoice.ts');
  assert.ok(wv.includes("const CACHE = 'kw-words-v2';") && wv.includes("if (k.startsWith('kw-words-') && k !== CACHE) await caches.delete(k);"), 'clips kept from the old voice are dropped: everyone hears the new Goblin');
});

// ── 0.9.9.9.9.7 round 7 ──
test('0.9.9.9.9.7 round 7: one new guest per network a day — kept in the database, the address only as a keyed hash', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { AuthService } = await import('../src/server/auth/AuthService');
  const { TokenSigner } = await import('../src/server/auth/tokens');
  const { StudyService } = await import('../src/server/study/StudyService');
  const { createApiRouter } = await import('../src/server/router');
  const { createGuestGate, GUEST_WINDOW_MS } = await import('../src/server/guestgate');
  const store = new MemoryStore();
  let now = Date.parse('2026-11-29T10:00:00Z');
  const route = createApiRouter(new AuthService(store, new TokenSigner('t')), new StudyService(store), { guestGate: createGuestGate(store, 'secret', () => now) });
  const guest = (ip: string) => route({ method: 'POST', url: '/api/guest', query: new URLSearchParams(), token: '', ip, json: async () => ({}) });
  assert.equal((await guest('203.0.113.7'))!.status, 200);
  const again = (await guest('203.0.113.7'))!;
  assert.equal(again.status, 429, 'a second guest from the same network the same day');
  assert.match(String((again.body as { error?: string }).error), /already made on this network/);
  assert.equal((await guest('198.51.100.2'))!.status, 200, 'another network is free');
  now += GUEST_WINDOW_MS + 1000;
  assert.equal((await guest('203.0.113.7'))!.status, 200, 'a day later, a new one');
  const keys = [...(store as unknown as { values: Map<string, string> }).values.keys()].filter((k) => k.startsWith('guestip:'));
  assert.ok(keys.length >= 2 && keys.every((k) => !k.includes('203.0') && /^guestip:[0-9a-f]{32}$/.test(k)), 'never the address itself');
  // the automated tests' own server (KW_E2E, no database) and the app's offline engine don't use it
  assert.ok(src('src/server/router.ts').includes('if (extras.guestGate && !extras.testLimits)'));
  assert.ok(src('src/server/http.ts').includes('guestGate: createGuestGate(auth.store)'));
  assert.ok(!src('src/server/router.ts').includes("from './guestgate'"), 'the router stays free of node:crypto (it runs offline in the app)');
  assert.ok(src('src/client/i18n.ts').includes('"A guest account was already made on this network today. Log in, or sign up - it takes a moment."'));
});

test('0.9.9.9.9.7 round 7: Song lyrics — typos cost less, marks S to F, the preview starts on the chorus, the words and the visualizer cross-fade, the editor moves one line at a time', async () => {
  const { songScore, songGrade, SONGS } = await import('../src/shared/songs');
  assert.equal(songScore({ total: 20, right: 20, shown: 0, mistakes: 4, waitedS: 0 }), 100, 'one typo in five words is free');
  assert.equal(songScore({ total: 20, right: 20, shown: 0, mistakes: 14, waitedS: 0 }), 94, 'then 0.6 each');
  assert.equal(songScore({ total: 20, right: 20, shown: 0, mistakes: 200, waitedS: 0 }), 85, 'at most 15');
  assert.deepEqual([100, 99, 95, 94, 85, 70, 55, 40, 39, 0].map(songGrade), ['SS', 'S', 'S', 'A', 'A', 'B', 'C', 'D', 'F', 'F']); // (round 8: SS for 100)
  const c = src('src/client/songs.ts'), html = src('public/index.html'), css = src('public/style.css');
  assert.ok(c.includes('export function gradeMedal(score: number') && html.includes('id="songDoneGrade" class="sd-medal"') && c.includes("gradeMedal(v, 'mini')"), 'a medal at the end and on the song\'s card'); // (round 8: the song select; 0.9.9.9.9.9: the level picked)
  assert.equal(SONGS.find((s) => s.id === 'hakoniwa-no-honoo')!.preview, 37.9, '箱庭の炎 starts on the chorus\'s first word'); // (0.9.9.9.9.8: 37.9)
  assert.ok(c.includes("if (typeof s.preview === 'number') return s.preview;") && c.includes('at - 0.08'));
  assert.ok(html.includes('<div class="sp-swap">') && css.includes('.sp2.gap .sp-words { opacity: 0;') && !css.includes('.sp2.gap .song-line, .sp2.gap .song-input, .sp2.gap .song-wait { display: none; }'), 'a cross-fade, not a snap');
  assert.ok(c.includes('rows.forEach((r, i) => { if (r.start !== null && r.end === null)'), 'each line its own end in the editor');
});

test("0.9.9.9.9.7 round 7: swords — the edge turned away from you, light only when you write, the Celestial inlaid, 2D swords drawn like the 3D ones", async () => {
  const sw = src('src/client/swords3d.ts');
  assert.ok(sw.includes('SWORD_LOOKS[id]?.single ? 1.37 : -1.15'), 'a single edge faces the foe (0.9.9.9.9.8 round 2: straight at it)');
  assert.ok(sw.includes('st.s.visible = ct > 0.04;'), 'the streams only while you write'); // (0.9.9.9.9.8 round 15: the halo rings gone)
  assert.ok(sw.includes('const enamel = part(') && sw.includes('coreMat = lit(d.glow, 1.8);'), 'the inlaid crescent and the gem\'s light');
  const { staffSvg } = await import('../src/client/art2d');
  const svgs = ['iron', 'longsword', 'saber', 'katana', 'dragonfang'].map((id) => staffSvg(id));
  assert.equal(new Set(svgs).size, 5, 'five different pictures');
  for (const s of svgs) assert.ok(s.includes('class="orb"') && s.includes('class="orb-glow"'), 'the gem still flashes as you cast');
  assert.ok(svgs[4].split('<path').length > svgs[0].split('<path').length, 'the Celestial the richest');
  assert.ok(Number(/const THUMBS_REV = (\d+);/.exec(src('src/client/study.ts'))![1]) >= 7, 'new pictures in Customize');
});

test('0.9.9.9.9.7 round 7: the score as a medal (its own shape and colours per mark), your best on the cover; Ctrl+Z in the timing editor; the phone tab bar fits in Russian', () => {
  const c = src('src/client/songs.ts'), css = src('public/style.css'), html = src('public/index.html');
  for (const g of ['S', 'A', 'B', 'C', 'D', 'F']) assert.ok(new RegExp(`\\b${g}: (\\[|'|\`)`).test(c), `${g}: a shape and colours`);
  assert.ok(c.includes("medal.innerHTML = gradeMedal(score, 'big', 0);") && c.includes("arc?.setAttribute('stroke-dashoffset'"), 'the ring fills as the score counts up');
  assert.ok(html.includes('id="songDoneStats"') && c.includes("chip(tr(mode === 'pick' ? 'Wrong picks' : 'Typos'), String(mistakes))"), 'the numbers as chips (0.9.9.9.9.8 round 18: wrong picks on Pick)');
  assert.ok(c.includes("const m = h('span', 'ssc-medal'"), 'your best, a medal on the song\'s card'); // (round 8: the song select)
  assert.ok(c.includes('if (justPlayed) selId = justPlayed;'), 'back in the list, the song just played is picked and its new play lit');
  assert.ok(!/^\.g-f \{ background/m.test(css) && !css.includes('.g-a { background: #4fd1c5; }'), 'no stray mark colours painting squares');
  assert.ok(c.includes('const edSnap = () =>') && c.includes("edUndo((k === 'z' || k === 'я') && !e.shiftKey)") && (c.match(/edSnap\(\);/g) ?? []).length >= 4, 'every change can be undone (Ctrl+Z) and redone (Ctrl+Y)');
  assert.ok(html.includes('Ctrl+Z: undo · Ctrl+Y: redo'));
  assert.ok(css.includes('.app-nav .an-item span { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }'), 'the tab bar\'s labels one line each');
});

// ── 0.9.9.9.9.7 round 8 ──
test('0.9.9.9.9.7 round 8: five more songs, their words as sung — each timed, studied, linked to its lessons, its audio and cover there', async () => {
  const { SONGS, playable, songTimeline, lineWords } = await import('../src/shared/songs');
  const { GRAMMAR } = await import('../src/shared/grammar');
  const lessons = new Set(GRAMMAR.map((g) => g.id));
  const fresh = ['inazuma-wo-tsukande', 'zetsubou-wo-saku-tsubasa', 'kiniro-no-tsuki', 'genkai-no-saki-e', 'genkai-wo-waraitobase'];
  for (const id of fresh) {
    const s = SONGS.find((x) => x.id === id)!;
    assert.ok(s && playable(s), id);
    assert.equal(s.ends!.length, s.lines.length, `${id}: an end slot per line`);
    for (const f of [`${id}.mp3`, `${id}.webp`]) assert.ok(existsSync(join('public', 'songs', f)), f);
    for (const g of s.grammar) if (g.lesson) assert.ok(lessons.has(g.lesson), `${id}: ${g.lesson}`);
    assert.ok(s.words.length >= 10 && s.grammar.length >= 5, `${id}: what to study`);
    const tl = songTimeline(s);
    for (let i = 1; i < tl.length; i++) assert.ok(tl[i].start > tl[i - 1].start, `${id}: in order at ${tl[i].start}`);
    for (const l of s.lines) assert.ok(lineWords(l).length > 0, `${id}: ${l.jp}`);
  }
  // as sung, not as the texts say
  const sung = (id: string) => songTimeline(SONGS.find((x) => x.id === id)!).map((l) => l.jp);
  assert.ok(!sung('zetsubou-wo-saku-tsubasa').some((j) => j.includes('{目覚|めざ}めよ')), 'a line the recording leaves out is not timed');
  assert.ok(sung('kiniro-no-tsuki').some((j) => j.includes('{信|しん}じることは')), 'the verse the text left out');
  assert.equal(sung('genkai-wo-waraitobase').filter((j) => j.startsWith('{今|いま}しか')).length, 2, '今しかない, as many times as it is sung');
});

test('0.9.9.9.9.7 round 8: lyrics fixed to what is sung (運命を叩き起こせ, 箱庭の炎); SS for 100; holding + / − in the editor speeds up', async () => {
  const { SONGS, songTimeline, songGrade } = await import('../src/shared/songs');
  const unmei = songTimeline(SONGS.find((x) => x.id === 'unmei-wo-tatakiokose')!).map((l) => l.romaji);
  for (const r of ['saa kono te de tsukamu mirai ga aru', 'mou koe wa kesasenai', 'mou moeagare']) assert.ok(unmei.includes(r), r);
  const hk = songTimeline(SONGS.find((x) => x.id === 'hakoniwa-no-honoo')!)[7];
  assert.equal(hk.romaji, 'moyashite moyashite kono mune wo', 'この胸 once — the second was cut from the recording (0.9.9.9.9.8)');
  assert.equal(songGrade(100), 'SS');
  assert.equal(songGrade(99), 'S');
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('const size = n > 16 ? 0.5 : n > 7 ? 0.2 : 0.1;') && c.includes('btn.onpointerdown') && c.includes('function drawTimeline()'), 'held, it repeats faster and further');
});

test('0.9.9.9.9.7 round 8: the song select — cards with no buttons on the right, your best and every play on the left, the words and grammar in the middle, Sing below; plays kept on the server', async () => {
  const html = src('public/index.html'), c = src('src/client/songs.ts'), css = src('public/style.css');
  for (const id of ['ssBg', 'ssHead', 'ssLeft', 'ssMid', 'songCards', 'ssEasy', 'ssHard', 'ssSing']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(!/function songCard[\s\S]{0,2500}h\('button'/.test(c.slice(c.indexOf('function songCard'), c.indexOf('function pick('))), 'no buttons on a song\'s card');
  assert.ok(c.includes("c.onkeydown = (e) => {") && c.includes("e.key === 'Enter'"), '↑ ↓ and Enter');
  assert.ok(css.includes('grid-template-areas: "head head right" "left mid right" "foot foot foot"') && css.includes('animation: ssBeat var(--beat)'), 'the layout; Sing beats with the song');
  const { MemoryStore } = await import('../src/server/db/Store');
  const { SongStore, HISTORY_PER_SONG } = await import('../src/server/songstore');
  let now = 1000;
  const ss = new SongStore(new MemoryStore(), () => now);
  for (let i = 0; i < 15; i++) { now += 1; await ss.score('u', 'kiniro-no-tsuki', 'easy', 50 + i, { right: 10, total: 12, typos: i, waited: 1.25 }); }
  const h = (await ss.history('u'))['kiniro-no-tsuki'];
  assert.equal(h.length, HISTORY_PER_SONG, 'the last 12 plays');
  assert.equal(h[0].score, 64, 'the newest first');
  assert.equal(h[0].typos, 14);
  assert.ok(src('src/server/router.ts').includes('history: await songs.history(u.id)'));
});

test('0.9.9.9.9.7 round 8: the side cuts cross the middle of the view — the blade does the crossing, not a long arm', () => {
  const a3 = src('src/client/arena3d.ts');
  assert.ok(a3.includes('plane: 2.36, drop: true') && a3.includes('plane: 1.571, drop: true'), 'a 45° cut and a flat one, each in its plane');
  assert.ok(a3.includes('to: [-0.95, -0.2, 0.9, -0.3]') && a3.includes('to: [-0.95, 0.5, 1.25, -0.3]'), 'the hand stops right of the middle');
});
