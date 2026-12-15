// 0.9.9.9.9.8: Song lyrics (a first line that never moved on, Sing once, words to add and green when known, grammar
// levels and nine new lessons, Back from a lesson, the tours, the live score, watching a friend sing, invites kept out of
// games, 箱庭の炎 cut), the sword's hit along its wave, rain that costs less, one button shape, a smoother arm
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { VERSION } from '../src/shared/version';

const src = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('0.9.9.9.9.8 version and patch notes', () => {
  assert.ok(['0.9.9.9.9.8', '0.9.9.9.9.9'].includes(VERSION)); // (0.9.9.9.9.9: the next one is checked in v099999.test.ts)
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.indexOf("v: '0.9.9.9.9.8'") < wn.indexOf("v: '0.9.9.9.9.7'"), 'the newest first');
});

test('0.9.9.9.9.8 Song lyrics: a line with nothing to type gives way to the next; Sing opens once, at once', () => {
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('while (li < lines.length - 1 && lineDone(li) && now >= lines[li + 1].start - LEAD) { li++; moved = true; }'), 'the first line of 運命を叩き起こせ / 限界の先へ moves on');
  assert.ok(c.includes('if (li < lines.length && lineDone(li)) li++;'), 'one line on after typing (a "Ready, go!" line is shown in its turn)');
  assert.ok(c.includes("if (prepping || !$('songPlay').hidden || document.querySelector('dialog.song-prep[open]')) return;"), 'a second press waits');
  assert.ok(c.includes('mm = mineNow ?? await Promise.race([loadMine()'), 'what it needs is loaded with the songs');
});

test('0.9.9.9.9.8 Song lyrics: words N5 first, a card to add each to a deck, green once learning; grammar with its level and a lesson that comes back', async () => {
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('[...s.words].sort((a, b) => (LV_ORDER[a.level] ?? 5) - (LV_ORDER[b.level] ?? 5))'));
  assert.ok(c.includes("k.rank >= 1 ? ' known' : ' in-deck'") && src('public/style.css').includes('.ssm-word.known {'), 'green, the words still clear');
  assert.ok(c.includes('function wordCard(w: StudyWord)') && c.includes('api.userDeckAddRows(dk.id') && !c.includes('tr(DECK_LABEL.custom)'), 'add to My words or a deck');
  assert.ok(c.includes("h('i', `ssm-glv lv-${lv.toLowerCase()}`, lv)"), 'the grammar level');
  assert.ok(c.includes('openGrammarLesson(g.lesson!, FROM_SONGS)') && src('src/client/grammarui.ts').includes('export function takeGrammarReturn()') && src('src/client/main.ts').includes('const r = takeGrammarReturn(); if (r) r.back();'), 'Back from the lesson returns to the song');
  const { SONGS } = await import('../src/shared/songs');
  const { GRAMMAR } = await import('../src/shared/grammar');
  const ids = new Set(GRAMMAR.map((g) => g.id));
  for (const s of SONGS) for (const g of s.grammar) assert.ok(g.lesson && ids.has(g.lesson), `${s.id}: ${g.pattern} has a lesson`);
  for (const id of ['n4-meireikei', 'n3-nante', 'n3-furi-o-suru', 'n3-te-miseru', 'n3-te-yaru', 'n3-ki-ga-suru', 'n2-goto', 'n2-kurai-nara', 'n1-you-ga']) {
    const g = GRAMMAR.find((x) => x.id === id)!;
    assert.ok(g && g.examples.length >= 2 && g.questions.length === 3 && g.rules.length === 2, id);
    for (const q of g.questions) assert.ok(q.jp.includes('＿＿') && q.options.length === 4, `${id}: a gap and four choices`);
  }
});

test('0.9.9.9.9.8 Song lyrics: the tours (grading explained), the live score from 0, the side panels on the song menu', async () => {
  const { PAGE_TOURS } = await import('../src/client/pagetours');
  assert.ok(PAGE_TOURS.songs.some((s) => /SS is a perfect 100/.test(s.text)) && PAGE_TOURS.songplay.some((s) => /starts at 0/.test(s.text)));
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('function liveScore(): number') && c.includes('liveShown = 0; liveTarget = 0; drawLive(true);'), 'it rises from 0');
  assert.ok(src('public/index.html').includes('id="songLive"') && c.includes('function scoringGuide()'));
  assert.ok(src('src/client/dictrail.ts').includes("new Set(['songs',") && src('src/client/friendrail.ts').includes("new Set(['songs',"));
  assert.ok(src('public/style.css').includes('body.song-playing :is(#railFab, #dictFab, #friendRail, #dictRail) { display: none !important; }'), 'not over a song being sung');
});

test('0.9.9.9.9.8 watching a friend sing: the song hub relays, friends see "Playing Song lyrics", invites wait', async () => {
  const { SongHub, cleanSongState, SONG_LIVE_MS } = await import('../src/server/SongHub');
  const sent: Array<[string, { type: string; state: unknown; score?: number | null }]> = [];
  let now = 1000;
  const hub = new SongHub((id, m) => sent.push([id, m as never]), (id) => id === 'shiroi-tegami', () => now);
  assert.equal(cleanSongState({ song: 'nope' }, (id) => id === 'shiroi-tegami'), null, 'an unknown song is no state');
  assert.equal(hub.watch('w', 'singer'), 'Your friend isn’t singing right now');
  hub.update('singer', 'Ann', { song: 'shiroi-tegami', mode: 'easy', t: 12.345, waiting: false, li: 2, states: ['ok', 'todo'], typed: ['ame', 'n'], score: 37, typos: 1 });
  assert.ok(hub.playing('singer'));
  assert.equal(hub.watch('w', 'singer'), null);
  assert.deepEqual(sent.at(-1)![0], 'w', 'the watcher gets where the song is at once');
  hub.update('singer', 'Ann', { song: 'shiroi-tegami', mode: 'easy', t: 13, waiting: true, li: 2, states: ['ok', 'ok'], typed: ['ame', 'no'], score: 41, typos: 1 });
  assert.equal((sent.at(-1)![1].state as { score: number }).score, 41);
  now += SONG_LIVE_MS + 1;
  assert.ok(!hub.playing('singer'), 'a silent singer is no longer live');
  now = 1000; hub.update('singer', 'Ann', { song: 'shiroi-tegami', mode: 'hard', t: 80, waiting: false, li: 21, states: [], typed: [], score: 88, typos: 2 });
  hub.end('singer', 92);
  assert.deepEqual([sent.at(-1)![1].state, sent.at(-1)![1].score], [null, 92], 'the watchers hear the end and the score');
  const s = src('src/server/Session.ts');
  assert.ok(s.includes("if (this.user && this.hub.songs?.playing(this.user.id)) return 'Playing Song lyrics';") && s.includes("songs: 'Choosing a song'"));
  assert.ok(s.includes("if (msg.type === 'song_live') { this.hub.songs?.update(") && s.includes('this.hub.songs?.end(this.user.id)'), 'a closed tab ends the song for its watchers');
  // invites: refused while the friend is "Playing …" — rooms already, now chess challenges and Grammar Clash too
  assert.ok(src('src/server/ChessHub.ts').includes('this.hooks.busy?.(invite)') && src('src/server/GrammarHub.ts').includes('this.hooks.busy?.(m.invite)'));
  assert.ok(src('src/server/index.ts').includes("hub.presence(to).activity?.startsWith('Playing')"));
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('export function watchSong(') && c.includes('export function songLive(') && c.includes("if (Math.abs(player.currentTime - st.t) > 0.8) player.currentTime = st.t;"), 'played in time with theirs');
  assert.ok(src('src/client/main.ts').includes("if (msg.on && msg.mode === 'songs') { watchSong("));
});

test('0.9.9.9.9.8 箱庭の炎: the second この胸 cut from the recording, the lines after it 1.035 s earlier', async () => {
  const { SONGS, songTimeline } = await import('../src/shared/songs');
  const s = SONGS.find((x) => x.id === 'hakoniwa-no-honoo')!;
  assert.equal(s.length, 82.5);
  const tl = songTimeline(s);
  assert.equal(tl[7].romaji, 'moyashite moyashite kono mune wo');
  assert.equal(tl[8].start, 41.2, 'was 42.2');
  assert.equal(tl.at(-1)!.end, 78.2, 'was 79.2');
});

test('0.9.9.9.9.8 a sword hit cuts along its wave; rain costs less; one button shape; a smoother arm and a rim of light', () => {
  assert.ok(src('src/client/staffhits.ts').includes('const cuts = h.tilt !== undefined ? [-h.tilt] : h.firstPerson ? [0.55] : [0.7, -0.7];'));
  assert.ok(src('src/client/arena3d.ts').includes('if (!o.fx) staffImpact(from, to, end, waveTilt);'));
  const look = src('src/client/arenalook.ts');
  assert.ok(look.includes('mat.uniforms.uTime.value = t % 1000;') && !look.includes('geo.attributes.position.needsUpdate = true;\n      if (kind === \'storm\''), 'the rain falls on the graphics card');
  const css = src('public/style.css');
  assert.ok(css.includes('body.has-3d #bg * { animation-play-state: paused !important; }') && css.includes('body.has-3d #bg .art-fx { display: none; }'), 'the painted weather stops behind the 3D arena');
  assert.ok(css.includes(':is(button.big, button.alt, button.primary, button.danger, .pill,') && css.includes('button { border-radius: 999px; }'), 'every action button round-ended');
  assert.ok(src('public/index.html').includes('<span class="ss-seal" lang="ja" aria-hidden="true">歌</span>'), 'Sing is our seal');
  assert.ok(src('src/client/fphands.ts').includes('function sleeveGeo(') && src('src/client/glbchars.ts').includes('function rimLight(m: THREE.MeshStandardMaterial) {')); // (round 11: and the surface's relief; round 13: taken out again)
});

// ── round 2 ──
test('0.9.9.9.9.8 (round 2) a hand for each character: four builds, a few draw calls each, the sleeve where the arm stretches it', async () => {
  const { buildFpHand, FP_WRIST } = await import('../src/client/fphands');
  const looks = new Set<string>();
  for (const kind of ['wizard', 'witch', 'goblin', 'knight']) {
    const h = buildFpHand(kind);
    const meshes = (o: { traverse: (f: (x: unknown) => void) => void }) => { let n = 0; o.traverse((x) => { if ((x as { isMesh?: boolean }).isMesh) n++; }); return n; };
    assert.ok(meshes(h.hand) <= 5 && meshes(h.forearm) <= 6, `${kind}: merged by material (${meshes(h.hand)} + ${meshes(h.forearm)})`);
    assert.equal(h.sleeve.position.y, -0.6, `${kind}: the sleeve centred where arena3d stretches it`);
    assert.ok(h.forearm.children.includes(h.sleeve));
    looks.add(h.hand.children.map((m) => ((m as unknown as { material: { color: { getHexString(): string } } }).material.color.getHexString())).sort().join());
    h.dispose();
  }
  assert.equal(looks.size, 4, 'four different hands');
  assert.deepEqual(FP_WRIST.toArray(), [0.072, -0.096, 0.03]);
  const f = src('src/client/fphands.ts');
  assert.ok(f.includes("if (kind === 'witch')") && f.includes("m: 'nail'") && f.includes("m: 'vein'") && f.includes('a plate gauntlet') && f.includes('a wide robe sleeve'));
  const a = src('src/client/arena3d.ts');
  assert.ok(a.includes("setHand(kindFor(s.me.character ?? 'wizard'));") && a.includes('fpLeftM.scale.x = -1;'), 'built for your character; your left hand is it mirrored');
});

test('0.9.9.9.9.8 (round 2) the forearm follows the wrist; the katana\'s edge faces the enemy', () => {
  const a = src('src/client/arena3d.ts');
  assert.ok(a.includes('const armToWrist = () => { fpArm.position.copy(FP_WRIST).applyQuaternion(staffGroup.quaternion).add(staffGroup.position); };'));
  assert.ok((a.match(/armToWrist\(\);/g) ?? []).length >= 3, 'after the staff turns, in the aim and the two-handed poses');
  assert.ok(src('src/client/swords3d.ts').includes('SWORD_LOOKS[id]?.single ? 1.37 : -1.15'));
});

test('0.9.9.9.9.8 (round 2) a new battle clears the last one\'s spells; dropping to Lite rebuilds only the arena', () => {
  const a = src('src/client/arena3d.ts');
  assert.ok(a.includes('function setup(s: ArenaSetup) {\n    clearEffects();'), 'a spell still flying from the battle you left never lands in the next fly-in');
  assert.ok(a.includes('for (const fl of flights.splice(0)) {') && a.includes('hits.clear();') && src('src/client/staffhits.ts').includes('clear() { for (const f of live.splice(0)) f.end(); },'));
  assert.ok(a.includes('await flight;\n      if (gen !== fxGen) return;'), 'and its cast goes no further');
  assert.ok(a.includes("if (changed && env && current) { bgKey = ''; applyBackground(current); }") && !a.includes("{ bgKey = ''; setup(current); }"), 'Lite mid-battle: no fly-in again');
});

test('0.9.9.9.9.8 (round 2) the dragon: a body under his scales, wings open wide towards you on the fire', () => {
  const buf = readFileSync('public/models/dragon.glb');
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  const core = json.meshes.find((m: { name: string }) => m.name === 'BodyCore');
  assert.ok(core, 'the inner body is in the model');
  const mat = json.materials[core.primitives[0].material];
  assert.equal(mat.name, 'Core');
  assert.ok(!mat.doubleSided, 'closed: one side drawn');
  assert.ok(core.primitives[0].attributes.JOINTS_0 !== undefined, 'skinned to the same bones');
  const g = src('src/client/glbchars.ts');
  assert.ok(g.includes('w.arm.rotation.set(-0.4 * spread, w.s * -1.2 * spread, w.s * (beat - 0.1 * spread));'), 'the wing swings round on its upright axis');
});

test('0.9.9.9.9.8 (round 2) arenas: ferns and toadstools, softer shafts, swamp cypresses, leafy far crowns', () => {
  const kit = src('src/client/arenas/kit.ts');
  assert.ok(kit.includes('export function fern(') && kit.includes('export function mushroom('));
  const forest = src('src/client/arenas/forest.ts'), swamp = src('src/client/arenas/swamp.ts'), wt = src('src/client/arenas/worldtree.ts');
  assert.ok(forest.includes('fern(mb, RF,') && forest.includes('0.35 * 0.26 * TH.beam_gain'));
  assert.ok(swamp.includes('// cypress knees') && swamp.includes('mushroom(caps,'));
  assert.ok(wt.includes('const crown = (mb: MB,'));
});

test('0.9.9.9.9.8 (round 2) an eye on every password field; the side buttons lifted only on the song menu', () => {
  const p = src('src/client/passeye.ts');
  assert.ok(p.includes("i.type = on ? 'text' : 'password';") && p.includes("i.form?.addEventListener('submit', () => show(false), true);") && p.includes('new MutationObserver('));
  assert.ok(src('src/client/main.ts').includes('passwordEyes();'));
  assert.ok(src('src/client/i18n.ts').includes("'Show password': 'Показать пароль', 'Hide password': 'Скрыть пароль'"));
  assert.ok(!/<span[^>]*>\p{Extended_Pictographic}/u.test(p), 'an SVG, not an emoji');
  const css = src('public/style.css');
  assert.ok(css.includes('body[data-screen="songs"]:has(#songList:not([hidden])) :is(.rail-fab, .dict-fab):not([hidden])') && !css.includes('{ body:has(#songList:not([hidden])) :is(.rail-fab'), 'not on every screen');
});

// ── round 3 ──
test('0.9.9.9.9.8 (round 3) Easy hides the song\'s words to know first, never この, は, まで, の', async () => {
  const { pickHidden, studyForms, isStudyWord } = await import('../src/shared/songs');
  const forms = studyForms([{ w: '雨', r: 'あめ', en: 'rain', ru: 'дождь', level: 'N5' }, { w: '消える', r: 'きえる', en: 'to disappear', ru: '', level: 'N4' }, { w: '呼ぶ', r: 'よぶ', en: 'to call', ru: '', level: 'N5' }]);
  assert.ok(isStudyWord('ame', forms) && isStudyWord('kiete', forms) && isStudyWord('kienai', forms) && isStudyWord('yonde', forms) && isStudyWord('yobu', forms), 'whole, and bent from the stem');
  assert.ok(!isStudyWord('oto', forms) && !isStudyWord('yo', forms) && !isStudyWord('kimi', forms));
  const words = ['kono', 'ame', 'made', 'kiete', 'no', 'oto', 'ga', 'kikoeru', 'yo'];
  for (let k = 0; k < 40; k++) {
    const st = pickHidden(words, 'easy', false, Math.random, forms);
    assert.equal(st[1], 'todo', 'ame, every time'); assert.equal(st[3], 'todo', 'kiete, every time');
    for (const i of [0, 2, 4, 6, 8]) assert.equal(st[i], 'shown', `${words[i]}: never`);
  }
  assert.ok(src('src/client/songs.ts').includes('pickHidden(words, m, !!l.unsure, Math.random, forms, l.jp)')); // (round 18: and the line, for Pick)
});

test('0.9.9.9.9.8 (round 3) the Japanese on the cover, plain, appearing as it is sung; a Restart button that asks once you have sung', () => {
  const html = src('public/index.html'), c = src('src/client/songs.ts'), css = src('public/style.css');
  assert.ok(html.includes('<p id="songJpStage" class="sp-jp" lang="ja"></p>') && html.includes('id="songRestart"'));
  assert.ok(!c.includes("jpLine(l.jp, 'sl-jp')"), 'no furigana line under the words any more');
  // (round 19: on Easy a word still to be chosen is its reading, in red, in among them)
  assert.ok(c.includes("const text = parseLine(l.jp).map((x) => x.text).join('');") && c.includes("for (const c of text.slice(p)) jpChars.push(h('i', '', c));"), 'plain text, a character at a time');
  assert.ok(c.includes('const n = Math.ceil(p * jpChars.length);') && c.includes('stageJp(); revealTr(); // (round 3'), 'as far as the song has got, every frame');
  assert.ok(css.includes('.sp-jp i { font-style: normal; opacity: 0;') && css.includes('.sp-jp i.on { opacity: 1; }'));
  assert.ok(c.includes("ui.confirmBox('Start the song again?', 'Your score so far starts again from 0.', 'Restart', 'Keep singing', false)") && c.includes("$('songRestart').onclick = () => void restart();"));
  assert.ok(src('src/client/i18n.ts').includes('"Restart the song": "Начать песню заново"'));
});

// ── round 4 ──
test('0.9.9.9.9.8 (round 4) after a song: the words you typed, the missed ones to My words, a 30-second quiz', () => {
  const c = src('src/client/songs.ts'), html = src('public/index.html');
  assert.ok(html.includes('<div id="songRecap" class="sd-recap" hidden></div>') && html.includes('id="songDoneFriend"'));
  assert.ok(c.includes('function recapWords()') && c.includes("const clean = s.state[i] === 'ok' && !s.wrong[i] && !s.hinted[i];"), 'clean: typed right, no wrong letter, no help');
  assert.ok(c.includes('mistakes++; s.wrong[i] = true;'), 'a wrong letter marks its word');
  assert.ok(c.includes('function songQuiz(') && c.includes('const T = 30_000') && c.includes("tr('What does it mean?')"), 'thirty seconds, the meaning of each');
  assert.ok(c.includes('const toAdd = missed.filter((w) => !knowOf(w));') && c.includes('api.userDeckAddRows(id, toAdd.map((w) => ({ kanji: w.w, reading: w.r'), 'only the ones not in a deck yet — into a deck of yours');
  assert.ok(src('src/client/i18n.ts').includes('"30-second quiz": "Тест на 30 секунд"'));
});

test('0.9.9.9.9.8 (round 4) friends\' best on each song: the server route, the song page, the end', () => {
  const r = src('src/server/router.ts'), c = src('src/client/songs.ts');
  assert.ok(r.includes("url === '/api/songs/friends'") && r.includes(".filter((f) => f.status === 'accepted')") && r.includes('best: await songs.best(f.id)'));
  assert.ok(src('src/client/api.ts').includes("songFriends: () => call<"));
  assert.ok(c.includes("tr('{name} got {grade} on {song} - can you beat {n}?')") && c.includes("tr('{name} has {n} on this song - {d} more to pass')") && c.includes("tr('You passed {name} ({n})!')"));
});

test('0.9.9.9.9.8 (round 4) the translation waits for the line; the Japanese on the cover follows the music; the phone keyboard', () => {
  const c = src('src/client/songs.ts'), css = src('public/style.css');
  assert.ok(c.includes("trEl.classList.toggle('on', review >= 0 || trFor < li || typedAll || !player || player.currentTime >= l.end - 0.15);") && css.includes('.sp2 .sl-tr:not(.on) { opacity: 0; }'));
  assert.ok(c.includes('function sungLine(): number {') && c.includes('for (let i = 0; i < lines.length && lines[i].start <= now; i++) k = i;') && c.includes('if (waiting && li < lines.length) return li;'), 'the line the music is on, not the one being typed');
  assert.ok(css.includes('body.kb-up.song-playing #songPlay { position: fixed; z-index: 900;') && css.includes('body.kb-up.song-playing :is(.topbar, .whoami) { display: none !important; }'));
});

test('0.9.9.9.9.8 (round 4) the 2D Black Dragon drawn again after the 3D one', async () => {
  const { dragonArt } = await import('../src/client/art2d');
  const svg = dragonArt();
  assert.ok(svg.startsWith('<svg viewBox="0 0 400 300"') && svg.includes('class="eye"'), 'the same frame and the glowing eye the game animates');
  assert.ok(svg.includes('#8f919d') && svg.includes('#2e2f3d'), 'pale belly plates, dark wing skin');
  assert.ok(src('src/client/art2d.ts').includes('the long, lean four-legged dragon of the 3D arena'));
});

test('0.9.9.9.9.8 (round 4) Hard: the line\'s last word or two written for you, waiting costs a third as much', async () => {
  const { pickHidden, songScore } = await import('../src/shared/songs');
  assert.deepEqual(pickHidden(['kimi', 'no', 'koe'], 'hard', false), ['todo', 'todo', 'shown'], 'a short line: the last word');
  assert.deepEqual(pickHidden(['kimi', 'no', 'koe', 'ga', 'kikoeta', 'yoru'], 'hard', false), ['todo', 'todo', 'todo', 'todo', 'shown', 'shown'], 'five words or more: the last two');
  assert.deepEqual(pickHidden(['hashire'], 'hard', false), ['shown'], 'a one-word line: written');
  const base = { total: 20, right: 20, shown: 0, mistakes: 0, waitedS: 10 };
  assert.equal(songScore(base), 70, 'Easy: 3 a second');
  assert.equal(songScore({ ...base, hard: true }), 90, 'Hard: 1 a second');
  assert.equal(songScore({ ...base, waitedS: 60, hard: true }), 80, 'at most 20');
  assert.ok(src('src/client/songs.ts').includes("waitedS: waitedMs / 1000, hard: mode === 'hard' }"), 'the end and the live score both');
});

// ── round 5 ──
test('0.9.9.9.9.8 (round 5) a phone keeps its keyboard up through a song; an eye to show the word you don\'t know', () => {
  const html = src('public/index.html'), c = src('src/client/songs.ts'), css = src('public/style.css');
  const words = html.slice(html.indexOf('<div class="sp-words">'), html.indexOf('<div class="sp-gapbox"'));
  assert.ok(!words.includes('id="songInput"') && html.includes('id="songInput"'), 'the box is out of the fade between lines (a hidden box lost its focus, and the keyboard closed)');
  assert.ok(css.includes('.sp2.gap > .song-input { opacity: .45; }'), 'dimmed, still there');
  assert.ok(c.includes("const keep = (e: Event) => { if ((e.target as Element).closest('button') && document.activeElement === input && !input.disabled) e.preventDefault(); };") && c.includes("$('songPlay').addEventListener('pointerdown', keep);"), 'the song\'s buttons don\'t take the focus');
  assert.ok(html.includes('<button id="songShow" class="sp-ic"') && c.includes("$('songShow').onclick = () => { skipWord(); input.focus(); };") && css.includes('@media (pointer: fine) { #songShow { display: none; } }'), 'Esc for a phone');
});

test('0.9.9.9.9.8 (round 5) logging out at once: the sign-in page straight away, the music recorded in steps', () => {
  const m = src('src/client/main.ts'), a = src('src/client/audio.ts'), api = src('src/client/api.ts');
  assert.ok(m.includes('  showAuth(message);\n') && m.includes('const cap = new Promise<void>((done) => setTimeout(done, 1000));') && m.includes('void Promise.race([Promise.allSettled([reminders, push, offline.signedOut()]), cap]).finally(() => location.reload());'));
  // the real cause: a page being left waited for the music's recording (~18 s of work for one theme) to finish
  assert.ok(a.includes("if (typeof off.suspend === 'function') for (let t = 2; t < end; t += 2) off.suspend(t).then(goOn)") && a.includes('else off.resume().catch('), 'paused every 2 s of music, resumed only by a page still here'); // (round 15: and not while a song is sung)
  assert.ok(api.includes("pushUnregister: (token: string) => fetch('/api/push', { method: 'DELETE', keepalive: true,"), 'the phone\'s token handed back even as the page reloads');
});

test('0.9.9.9.9.8 (round 5) the song menu: your scores before the words on a phone; Easy and Hard plays apart', () => {
  const c = src('src/client/songs.ts'), css = src('public/style.css');
  assert.ok(css.includes('@media (max-width: 980px) { .ss { grid-template-areas: "head" "right" "left" "mid" "foot"; } }'));
  assert.ok(c.includes('const plays = allPlays.filter((p) => p.mode === selMode);') && c.includes("h('h3', 'ssl-h', `${tr('History')} · ${selName}`)")); // (round 18: selName, Pick too)
  assert.ok(src('src/client/i18n.ts').includes('"No plays on {mode} yet": "На «{mode}» вы ещё не пели"'));
});

// ── round 6 ──
test('0.9.9.9.9.8 (round 6) important actions ask once more: log out, delete the account, remove a friend or your picture', () => {
  const m = src('src/client/main.ts');
  assert.ok(m.includes("async function askLogout() {") && m.includes("ui.$('logout').onclick = () => void askLogout();") && m.includes('onLogout: () => { emailAsked = false; void askLogout(); }'), 'everyone is asked, not only a guest');
  assert.ok(m.includes("ui.confirmBox('Delete your account for good?'") && m.includes("ui.confirmBox('Remove your profile picture?'"));
  assert.ok(src('src/client/friendsui.ts').includes("tr('Remove {name} from your friends?')") && src('src/client/adminui.ts').includes("confirmBox('Delete this report?'"));
  assert.ok(src('src/client/i18n.ts').includes('"Log out?": "Выйти из аккаунта?"'));
});

test('0.9.9.9.9.8 (round 6) "Add to…" lists your own decks by name, never the hidden Custom spells', () => {
  const d = src('src/client/decks.ts');
  assert.ok(d.includes('export function deckChoices(sel: HTMLSelectElement, builtins: DeckId[])'));
  assert.ok(!/\['struggling', 'all', 'custom'\]|\['ono', 'struggling', 'custom'\]/.test(d), 'no Custom spells in any list');
  assert.equal((d.match(/deckChoices\(sel, /g) ?? []).length, 3, 'missed words after a battle, a quiz\'s misses, a passage\'s word');
  const s = src('src/client/songs.ts');
  assert.ok(!s.includes('tr(DECK_LABEL.custom)') && s.includes("tr('+ Add the {n} missed to…')"));
});

// ── round 7 ──
import { MemoryStore } from '../src/server/db/Store';
import { AuthService, AuthError } from '../src/server/auth/AuthService';
import { TokenSigner } from '../src/server/auth/tokens';
import { AiPlayers, isAiId, AI_MATCH_MS } from '../src/server/AiPlayers';
import { AI_PERSONAS, aiOnlineAt } from '../src/shared/aiplayers';
import { levelOf } from '../src/shared/progress';
import { AI_AFTER_MS, AI_AFTER_RANKED_MS, Matchmaker } from '../src/server/Matchmaker';
import { RoomManager } from '../src/server/RoomManager';
import { MessageService, MessageError } from '../src/server/study/MessageService';
import { dailyKey } from '../src/server/study/DailyService';
import type { Room } from '../src/server/Room';
import type { GameMode, Level, ServerMessage } from '../src/shared/protocol';

const H = (h: number, m = 30) => Date.UTC(2026, 11, 1, h, m);

test('0.9.9.9.9.8 (round 7) twenty AI players: an account each (a look, a level, a league), no password anyone could type, made once', async () => {
  const store = new MemoryStore();
  const ai = new AiPlayers(store, {}, () => H(0), () => 0.5);
  await ai.ensure();
  assert.equal(AI_PERSONAS.length, 20);
  assert.equal(ai.ids.length, 20);
  assert.equal(new Set(AI_PERSONAS.map((p) => p.nickname.toLowerCase())).size, 20, 'twenty names');
  const u = (await store.findByUsername('ai_hikari'))!;
  assert.ok(isAiId(u.id));
  assert.equal(u.nickname, 'Hikari');
  assert.equal(u.email, null);
  assert.ok(u.unlocks.includes('ai') && u.unlocks.some((s) => s.startsWith('char:')) && u.unlocks.some((s) => s.startsWith('pose:')) && u.unlocks.includes('dleague:N5'), 'a look and a league');
  assert.ok(u.staff && u.flame && u.border, 'a staff, a flame, a border');
  assert.ok(levelOf(u.xp) >= 6, 'its level');
  assert.ok(u.wins > 20 && u.losses > 10 && u.streak >= 1 && u.bestStreak >= u.streak, 'the games and days behind it');
  const ids = ai.ids.join();
  await ai.ensure();
  assert.equal(ai.ids.join(), ids, 'a second start makes none again');
  // nobody signs into one, and nobody registers an "ai_" login
  const auth = new AuthService(store, new TokenSigner('t'));
  await assert.rejects(auth.login('ai_hikari', 'ai-account:'), (e) => e instanceof AuthError && e.status === 401);
  await assert.rejects(auth.register('ai_hikari2', 'tea-kettle-42', 'someone@example.com'), AuthError);
  // a person who already had such a login keeps their account as theirs
  const other = new MemoryStore();
  const person = await other.create({ username: 'ai_kaze', passwordHash: 'scrypt$x$y', role: 'user', email: null });
  const ai2 = new AiPlayers(other, {}, () => H(0), () => 0.5);
  await ai2.ensure();
  assert.equal(ai2.ids.length, 19);
  assert.ok(!isAiId(person.id) && !(await other.findById(person.id))!.unlocks.includes('ai'));
});

test('0.9.9.9.9.8 (round 7) the AI players keep their own hours: someone for every mode at any hour; friends see what they do', async () => {
  for (let h = 0; h < 24; h++) {
    const on = AI_PERSONAS.filter((p) => aiOnlineAt(p, H(h)));
    assert.ok(on.length >= 5, `${h}h: ${on.length} online`);
    for (const m of ['reading', 'writing', 'rapid'] as GameMode[]) assert.ok(on.some((p) => p.modes.includes(m)), `${h}h: someone plays ${m}`);
  }
  let now = H(0, 30);
  const store = new MemoryStore();
  const ai = new AiPlayers(store, {}, () => now, () => 0.2);
  await ai.ensure();
  const hikari = (await store.findByUsername('ai_hikari'))!.id; // online 0:00-5:00 and 12:00-16:00
  const p = ai.presence(hikari)!;
  assert.ok(p.online && p.activity && p.since === H(0, 0), 'online since its sitting began, doing something');
  ai.playing(hikari, 'reading');
  assert.equal(ai.presence(hikari)!.activity, 'Playing 1v1 Kanji Reading', 'in a match: the label a person shows');
  now = H(7);
  const off = ai.presence(hikari)!;
  assert.ok(!off.online && off.lastSeen === H(5, 0), 'away: last seen when its sitting ended');
  assert.equal(ai.presence('someone-else'), null, 'a person: not its business');
  now = H(0, 30) + AI_MATCH_MS + 1;
  assert.ok(!ai.presence(hikari)!.activity!.startsWith('Playing'), 'the match is over after a while');
});

function qPlayer(id: string) {
  const msgs: ServerMessage[] = [];
  let room: Room | undefined;
  const client = {
    send: (m: ServerMessage) => msgs.push(m),
    inRoom: () => !!room,
    joinMatched: async (r: Room, levels: Level[]) => { const ok = r.join(id, id.toUpperCase(), client, levels).ok; if (ok) room = r; return ok; },
  };
  return { id, client, msgs, room: () => room, last: <T extends ServerMessage['type']>(t: T) => msgs.filter((m) => m.type === t).at(-1) as Extract<ServerMessage, { type: T }> | undefined };
}
const settle = () => new Promise((r) => setImmediate(r));

test('0.9.9.9.9.8 (round 7) the online queue: after a wait an AI player online now takes the seat - named, tagged, a friendly game', async () => {
  let now = H(0, 30);
  const store = new MemoryStore();
  const ai = new AiPlayers(store, {}, () => now, () => 0);
  await ai.ensure();
  const mm = new Matchmaker(new RoomManager(), () => 0, () => now, ai);
  const a = qPlayer('a');
  mm.enqueue('a', a.client, ['reading'], ['N5']);
  now += AI_AFTER_MS - 1000; mm.tick(); await settle();
  assert.equal(a.last('queue')!.state, 'searching', 'not before the wait');
  now += 2000; mm.tick(); await settle();
  const found = a.last('queue')!;
  assert.equal(found.state, 'found');
  assert.equal(found.friendly, true);
  assert.equal(found.vs?.length, 1);
  assert.ok(found.vs![0].ai, 'the AI tag');
  assert.equal(found.accepted?.length, 1, 'the AI accepted already');
  const who = AI_PERSONAS.find((p) => p.nickname === found.vs![0].name)!;
  assert.ok(aiOnlineAt(who, now) && who.modes.includes('reading'), 'one who is online and plays it');
  assert.ok(['N5', 'N4'].includes(who.skill), 'one near what you picked');
  mm.accept('a', found.matchId);
  await settle(); await settle();
  const room = a.room()!;
  assert.ok(room, 'the game is on');
  const seat = a.msgs.filter((m) => m.type === 'lobby').flatMap((m) => (m as Extract<ServerMessage, { type: 'lobby' }>).players).find((p) => p.ai);
  assert.ok(seat && seat.name === who.nickname && seat.bot, 'it plays with the AI brain, under its own name');
  assert.equal(room.ranked, false, 'never ranked');
  assert.equal(mm.size, 0, 'nobody left waiting');
  assert.ok(ai.presence(seat!.id)!.activity!.startsWith('Playing'), 'friends see it playing');
});

test('0.9.9.9.9.8 (round 7) the Ranked side waits longer and gets a friendly game; the dragon gets a party; no AI players, the queue as before', async () => {
  let now = H(0, 30);
  const store = new MemoryStore();
  const ai = new AiPlayers(store, {}, () => now, () => 0);
  await ai.ensure();
  const mm = new Matchmaker(new RoomManager(), () => 0, () => now, ai);
  const r = qPlayer('r');
  mm.enqueue('r', r.client, ['rapid'], ['N5'], true);
  now += AI_AFTER_MS + 1000; mm.tick(); await settle();
  assert.equal(r.last('queue')!.state, 'searching', 'Ranked waits for a person longer');
  now += AI_AFTER_RANKED_MS; mm.tick(); await settle();
  assert.equal(r.last('queue')!.state, 'found');
  assert.equal(r.last('queue')!.friendly, true, 'and it is a friendly game');
  // the dragon: three AI players for one person
  const b = qPlayer('b');
  mm.enqueue('b', b.client, ['boss'], ['N5']);
  now += AI_AFTER_MS + 1000; mm.tick(); await settle();
  const f = b.last('queue')!;
  assert.equal(f.state, 'found');
  assert.equal(f.players, 4);
  assert.equal(f.vs?.length, 3);
  assert.equal(new Set(f.vs!.map((v) => v.name)).size, 3, 'three different ones');
  // without any AI players: the queue as before
  const lone = qPlayer('lone');
  const mm2 = new Matchmaker(new RoomManager(), () => 0, () => now);
  mm2.enqueue('lone', lone.client, ['reading'], ['N5']);
  now += 60_000; mm2.tick(); await settle();
  assert.equal(lone.last('queue')!.state, 'searching');
  const m = src('src/server/Matchmaker.ts');
  assert.ok(m.includes('ranked: tickets[0].ranked && isRankedMode(mode) && !withAi'), 'a match with an AI is never ranked');
  assert.ok(m.includes('this.tickets = this.tickets.filter((x) => !x.ai);'), 'an AI never waits in the queue');
  assert.ok(m.includes('group = [...group.filter((t) => !t.ai), ...group.filter((t) => t.ai)];'), 'a person is the host');
});

test('0.9.9.9.9.8 (round 7) an AI player accepts a friend request a few minutes later, never writes, and plays the Daily in its league', async () => {
  let now = H(0, 30);
  const store = new MemoryStore();
  const told: string[] = [];
  const ai = new AiPlayers(store, { accepted: (_id, friend, name) => told.push(`${friend}:${name}`) }, () => now, () => 0.1);
  await ai.ensure();
  const me = await store.create({ username: 'ann', passwordHash: 'scrypt$x$y', role: 'user', email: 'ann@example.com' });
  const hikari = (await store.findByUsername('ai_hikari'))!;
  await store.requestFriend(me.id, hikari.id);
  await ai.tick();
  assert.equal((await store.friends(me.id))[0].status, 'outgoing', 'not at once');
  now += 2 * 60_000;
  await ai.tick();
  assert.equal((await store.friends(me.id))[0].status, 'accepted', 'a couple of minutes later');
  assert.deepEqual(told, [`${me.id}:Hikari`]);
  // the Daily: one result in its league
  const day = new Date(now).toISOString().slice(0, 10);
  const row = await store.daily(dailyKey(day, 'N5'), hikari.id);
  assert.ok(row && row.correct >= 0 && row.correct <= 10 && row.marks?.length === 10, 'it played today');
  const played = (await store.findById(hikari.id))!.unlocks.filter((s) => s.startsWith('dplayed:'));
  await ai.tick();
  assert.deepEqual((await store.findById(hikari.id))!.unlocks.filter((s) => s.startsWith('dplayed:')), played, 'once a day');
  // the server starts again (after it moved up a league): still once — the account knows it played
  const moved = (await store.findById(hikari.id))!.unlocks.filter((s) => !s.startsWith('dleague:'));
  await store.update(hikari.id, { unlocks: [...moved, 'dleague:N4'] });
  const restarted = new AiPlayers(store, {}, () => now, () => 0.1);
  await restarted.ensure(); await restarted.tick();
  const n5 = (await store.dailyBoard(dailyKey(day, 'N5'), 50)).filter((r) => r.userId === hikari.id).length;
  const n4 = (await store.dailyBoard(dailyKey(day, 'N4'), 50)).filter((r) => r.userId === hikari.id).length;
  assert.equal(n5 + n4, 1, 'one Daily a day, even after a restart');
  const after = (await store.findById(hikari.id))!;
  assert.equal(after.streakDay, day, 'its streak goes on');
  assert.ok(after.streak >= 2, 'from yesterday');
  assert.ok(src('src/server/Room.ts').includes('p.id === botId && p.bot && !p.ai') && src('src/client/ui.ts').includes('if (p.bot && !p.ai && you === hostId)'), 'not removed from a lobby like a bot');
  // messages: refused (it would never answer); groups and invite cards too
  const msgs = new MessageService(store, { deliver: () => {} });
  await assert.rejects(msgs.send(me, hikari.id, 'hi!'), (e) => e instanceof MessageError && /AI players/.test(e.message));
  await assert.rejects(msgs.createGroup(me, 'study', [hikari.id]), MessageError);
  assert.equal(await msgs.invite(me, hikari.id, 'reading', 'ABCD', false), null);
  // the Daily board, the friends list and the profile say it's AI
  assert.ok(src('src/server/study/DailyService.ts').includes('...(isAiId(r.userId) ? { ai: true } : {})'));
  assert.ok(src('src/server/study/SocialService.ts').includes('...(isAiId(f.id) ? { ai: true } : {})'));
  assert.ok(src('src/server/study/StudyService.ts').includes("...((u.unlocks ?? []).includes('ai') ? { ai: true } : {})"));
});

test('0.9.9.9.9.8 (round 7) the "AI" tag wherever an AI player shows; its card has no Message or Challenge', () => {
  const ui = src('src/client/ui.ts'), q = src('src/client/queue.ts'), i18n = src('src/client/i18n.ts'), css = src('public/style.css');
  assert.ok(ui.includes("export const aiChip = () => h('span', 'ai-chip', 'AI'"));
  assert.ok(ui.includes('nameEl, ...(p.ai ? [aiChip()] : []), netBars(p.id)'), 'the battle');
  assert.ok(ui.includes("if (p.ai) li.append(aiChip(), h('span', 'lv', `Lv ${p.level}`));"), 'the lobby');
  assert.ok(ui.includes('profileActions(p, p.ai ? { ...actions, message: undefined, canChallenge: false, chess: undefined, clash: undefined, join: undefined, watch: undefined } : actions)'), 'the card');
  assert.ok(ui.includes('if (o.ai) vs.append(aiChip());'), 'match history');
  assert.ok(q.includes("ui.$('mfStatus').replaceChildren(who, span('mf-friendly'"), 'Match found: who and friendly');
  assert.ok(src('src/client/friendrail.ts').includes('if (f.ai) n.append(ui.aiChip());') && src('src/client/friendsui.ts').includes('if (f.ai) name.append(ui.aiChip());'), 'friends');
  assert.equal(src('src/client/dailyui.ts').split("li.querySelector('.db-name')!.append(ui.aiChip())").length, 3, 'both Daily boards');
  assert.ok(src('src/client/friendsui.ts').includes("f.status === 'accepted' && !f.ai && !lobbyIds.includes(f.id)"), 'not invited to a lobby');
  assert.ok(src('src/client/groupui.ts').includes("f.status === 'accepted' && !f.ai"), 'not put in a group');
  assert.ok(css.includes('.ai-chip {') && css.includes(':root[data-theme="light"] .ai-chip'));
  for (const k of ['"An AI player - it plays at its own hours and never writes"', '"a friendly match"', `"AI players don't read messages"`]) assert.ok(i18n.includes(k), k);
});

test('0.9.9.9.9.8 (round 7) About: all ten songs, the voices of the words you cast, GIPHY', () => {
  const html = src('public/index.html'), credits = src('CREDITS.md');
  const about = html.slice(html.indexOf('<dialog id="aboutDialog"'), html.indexOf('</dialog>', html.indexOf('<dialog id="aboutDialog"')));
  for (const song of ['白い手紙', '稲妻を掴んで', '絶望を裂く翼', '金色の月が照らす道', '限界の先へ', '限界を笑い飛ばせ']) assert.ok(about.includes(song), song);
  assert.ok(about.includes('Voices (the chess wizards, Grammar, the words you cast)') && about.includes('>GIPHY</a>'));
  assert.ok(credits.includes('- **GIPHY** supplies the GIFs'));
  assert.ok(src('src/client/i18n.ts').includes('"GIFs in messages:": "GIF в сообщениях:"'));
});

test('0.9.9.9.9.8 (round 7, QA) a phone\'s tab bar lights one tab; the admin page and its stats count people, the AI players apart', () => {
  const css = src('public/style.css');
  const fix = css.slice(css.indexOf('(round 7, QA): on a phone the tab bar\'s Home is a tab like the others'));
  assert.ok(fix.includes('.app-nav .an-item[data-nav="home"], :root[data-theme="light"] .app-nav .an-item[data-nav="home"] { color: var(--muted); background: transparent;'), 'Home not filled on every page');
  assert.ok(fix.includes('.app-nav .an-item[data-nav="home"].on {'), 'lit on the menu');
  const ui = src('src/client/ui.ts'), router = src('src/server/router.ts');
  assert.ok(ui.includes('const people = users.filter((u) => !u.ai);') && ui.includes("if (onDelete && !u.ai && u.role !== 'admin'"));
  assert.ok(router.includes('const users = (await auth.store.list()).filter((u) => !isAiId(u.id));'), 'sign-ups and returning players: people only');
  assert.ok(router.includes("const ai = isAiId(u.id) ? { ai: true } : {};"));
});

// ── round 8 ──
import { SongStore } from '../src/server/songstore';
import { SONGS } from '../src/shared/songs';
import { AI_AFTER_SPREAD_MS } from '../src/server/Matchmaker';
import { aiLearned } from '../src/server/AiPlayers';

test('0.9.9.9.9.8 (round 8) an AI player joins a queued mode 2-3 s in; it studies like anyone; the menu counts it online', async () => {
  assert.equal(AI_AFTER_MS, 2000);
  assert.equal(AI_AFTER_SPREAD_MS, 1000);
  let now = H(0, 30);
  const store = new MemoryStore();
  const ai = new AiPlayers(store, {}, () => now, () => 0.5);
  await ai.ensure();
  const mm = new Matchmaker(new RoomManager(), () => 0.5, () => now, ai);
  const a = qPlayer('a');
  mm.enqueue('a', a.client, ['writing'], ['N5']);
  now += 2000; mm.tick(); await settle();
  assert.equal(a.last('queue')!.state, 'searching', '2.5 s with this roll: not yet');
  now += 600; mm.tick(); await settle();
  assert.equal(a.last('queue')!.state, 'found', 'an AI player queued it');
  assert.ok(src('src/server/Matchmaker.ts').includes('setTimeout(() => this.tick(), wait + 50)'), 'it comes on time, not at the next 2-second tick');
  // studying: its words learned grow (its card and friends see them)
  const hikari = (await store.findByUsername('ai_hikari'))!;
  const before = aiLearned(hikari.unlocks);
  assert.ok(before >= 6 * 38, 'words behind its level');
  const studying = new AiPlayers(store, {}, () => now, () => 0.1); // 0.1: a studying pastime (Studying kana), and it learns this minute
  await studying.ensure();
  studying.presence(hikari.id);
  await studying.tick();
  const after = (await store.findById(hikari.id))!;
  assert.ok(aiLearned(after.unlocks) > before && after.critCount > 0 && after.critExpires > now, 'learned today, and in all');
  assert.ok(src('src/server/study/StudyService.ts').includes("learned: (u.unlocks ?? []).includes('ai') ? aiLearned(u.unlocks)"), 'its profile shows them');
  assert.ok(ai.onlineNow() >= 5);
  assert.ok(src('src/server/router.ts').includes('online: (onlineCount?.() ?? 0) + (extras.aiOnline?.() ?? 0)'), 'the menu\'s online count');
  assert.ok(src('src/server/index.ts').includes('aiOnline: () => aiPlayers.onlineNow()'));
});

test('0.9.9.9.9.8 (round 8) an admin turns a song off for everyone: out of the list, no scores, on again', async () => {
  const songs = new SongStore(new MemoryStore());
  const id = SONGS[0].id;
  assert.deepEqual(await songs.hidden(), []);
  assert.deepEqual(await songs.setHidden(id, true), [id]);
  assert.deepEqual(await songs.score('u1', id, 'easy', 90), {}, 'no score while it is off');
  assert.deepEqual(await songs.setHidden(id, false), []);
  assert.equal((await songs.score('u1', id, 'easy', 90))[id]?.easy, 90);
  await assert.rejects(songs.setHidden('no-such-song', true));
  const c = src('src/client/songs.ts'), r = src('src/server/router.ts');
  assert.ok(c.includes('[...SONGS].filter((s) => admin || !hiddenSongs.has(s.id))'), 'nobody else sees it');
  assert.ok(r.includes("/^\\/api\\/admin\\/songs\\/[a-z-]+\\/hidden$/.test(url)") && r.includes('hidden: await songs.hidden()'));
  assert.ok(r.slice(r.indexOf('/hidden$/.test(url)')).slice(0, 300).includes('await auth.requireAdmin(r.token);'), 'admins only');
  assert.ok(src('public/index.html').includes('<button id="ssHide" class="pill" type="button" hidden>'));
  assert.ok(src('src/client/i18n.ts').includes('"Turn off for everyone": "Отключить для всех"'));
});

import { ACHIEVEMENTS, ACH_GOALS, earnedAchievements, EMPEROR_AT, GRAMMAR_LESSONS, type AchFacts } from '../src/shared/achievements';
import { GRAMMAR } from '../src/shared/grammar';
import { StudyService } from '../src/server/study/StudyService';

test('0.9.9.9.9.8 (round 8) 24 new achievements for the newer modes; Sapphire (purple) with four stars; five Ruby (five stars) for the hardest; a round medal on a ribbon', () => {
  assert.equal(ACHIEVEMENTS.length, 74);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 74, 'no id twice');
  const prism = ACHIEVEMENTS.filter((a) => a.tier === 5).map((a) => a.id).sort();
  assert.deepEqual(prism, ['dragon-tamer', 'grand-sage', 'kanji-emperor', 'platinum-album', 'year-of-fire']);
  assert.equal(GRAMMAR_LESSONS, GRAMMAR.length, 'Grammar Sage: every lesson there is');
  // looked at again: luck down, long grinds up
  const tier = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!.tier;
  assert.deepEqual([tier('kingslayer'), tier('all-schools'), tier('deep-roots'), tier('tireless'), tier('unbreakable'), tier('marathon')], [3, 3, 4, 4, 4, 3]);
  // every counted one has a goal, every new one is counted or made of others
  for (const a of ACHIEVEMENTS.slice(50)) assert.ok(ACH_GOALS[a.id] || a.id === 'kanji-emperor', a.id);
  const base: AchFacts = { wins: 0, level: 1, bestStreak: 0, learned: 0, friends: 0, seasonal: 0 };
  const got = earnedAchievements({ ...base, songs: 5, songS: 1, songHardS: 10, grammar: GRAMMAR_LESSONS, clashWins: 1, chessWins: 1, chessDragon: 1, rankedGames: 10, rating: 1700, league: 5, bossWins: 10, watched: 1, replays: 1, groups: 1 });
  for (const id of ['first-song', 'setlist', 'gold-record', 'virtuoso', 'platinum-album', 'first-lesson', 'grammarian', 'grammar-sage', 'clash-victor', 'checkmate', 'dragon-tamer', 'contender', 'ranked-sage', 'grand-sage', 'climber', 'summit', 'dragonbane', 'spectator', 'archivist', 'guild']) assert.ok(got.includes(id), id);
  assert.ok(!got.includes('spellbreaker') && !got.includes('over-the-board') && !got.includes('clash-champion'));
  // Kanji Emperor: 50 others
  const others = ACHIEVEMENTS.filter((a) => a.id !== 'kanji-emperor').slice(0, EMPEROR_AT).map((a) => a.id);
  assert.ok(earnedAchievements(base, others).includes('kanji-emperor'));
  assert.ok(!earnedAchievements(base, others.slice(1)).includes('kanji-emperor'));
  // the badges: as many stars as the tier, a rainbow frame
  const c = src('src/client/achievements.ts'), css = src('public/style.css');
  assert.ok(c.includes('const stars = a.tier;') && c.includes("{ name: 'Sapphire', hi: '#e8dbff', mid: '#8a4dff'") && c.includes("{ name: 'Ruby',") && c.includes("tn.textContent = `${TIERS[a.tier]!.name} ${'★'.repeat(a.tier)}`;"));
  assert.ok(c.includes('<circle cx="32" cy="26" r="21.4"') && c.includes('const y = 52 + 3.2 * (1 - ((x - 32) / 26) ** 2);'), 'a medal; the stars along the ribbon');
  assert.ok(css.includes('.ach, .ach-badge { --hex: circle(34% at 50% 40.6%); }') && css.includes('.ach:not(.locked).tier-5 svg, .ach-badge.tier-5 svg { animation: achRuby'));
  assert.ok(!/prefers-reduced-motion/.test(css.slice(css.indexOf('(round 8, the owner: "come up with a better design'))));
  assert.ok(src('src/client/i18n.ts').includes("Sapphire: 'Сапфир', Ruby: 'Рубин'") && src('src/client/i18n.ts').includes('"Kanji Emperor": "Император кандзи"'));
});

test('0.9.9.9.9.8 (round 8) the feats behind the new achievements: counted, then granted; AI friends don\'t count', async () => {
  const store = new MemoryStore();
  const study = new StudyService(store);
  const me = await store.create({ username: 'ann', passwordHash: 'scrypt$x$y', role: 'user', email: 'ann@example.com' });
  assert.deepEqual(await study.feat(me.id, { chessWins: 1, chessWizard: 1 }), ['checkmate', 'spellbreaker']);
  for (let i = 0; i < 24; i++) await study.feat(me.id, { clashWins: 1 });
  assert.ok((await store.findById(me.id))!.unlocks.includes('ach:clash-victor'), 'Clash Victor came with the first');
  assert.deepEqual(await study.feat(me.id, { clashWins: 1 }), ['clash-champion'], 'the 25th: Clash Champion');
  await store.setValue(`songbest:${me.id}`, JSON.stringify({ a: { easy: 96 }, b: { hard: 97 } }));
  assert.deepEqual((await study.grantAchievements(me.id)).sort(), ['first-song', 'gold-record', 'virtuoso']);
  // an AI player as a friend: no Fellowship
  const ai = new AiPlayers(store, {}, () => H(0), () => 0.5);
  await ai.ensure();
  const hikari = (await store.findByUsername('ai_hikari'))!;
  await store.requestFriend(me.id, hikari.id); await store.acceptFriend(hikari.id, me.id);
  assert.equal((await study.achFacts((await store.findById(me.id))!)).friends, 0);
  // the moments that report them at once
  const r = src('src/server/router.ts');
  assert.ok(r.includes("const mated = end.over && end.winner === color;"), 'a chess win read from the moves (checkmate)');
  assert.ok(r.includes('achievements: passed.ok ? await study.grantAchievements(u.id) : []') && r.includes('achievements: await study.grantAchievements(u.id) }); // (round 8: the song achievements)'));
  assert.ok(src('src/server/index.ts').includes("hub.onWatch = (id) => { void study.feat(id, { watched: 1 })"));
  assert.ok(src('src/client/songs.ts').includes('for (const a of r.achievements ?? []) celebrate(a);'));
});

test('0.9.9.9.9.8 (round 8) the admin turns AI players off and on (one, or all); their own tab; a friend request answered even while away', async () => {
  let now = H(0, 30);
  const store = new MemoryStore();
  const ai = new AiPlayers(store, {}, () => now, () => 0.5);
  await ai.ensure();
  const hikari = (await store.findByUsername('ai_hikari'))!.id;
  assert.ok(ai.presence(hikari)!.online);
  await ai.setOff(hikari, true);
  assert.ok(!ai.presence(hikari)!.online, 'off: offline');
  assert.ok(ai.list().find((a) => a.id === hikari)!.off);
  await ai.setOff('all', true);
  assert.equal(ai.onlineNow(), 0);
  assert.equal(ai.seatFor('reading'), null, 'nobody in the queue');
  const again = new AiPlayers(store, {}, () => now, () => 0.5);
  await again.ensure();
  assert.equal(again.onlineNow(), 0, 'kept across a restart');
  await again.setOff('all', false);
  assert.ok(again.onlineNow() >= 5);
  await assert.rejects(again.setOff('nobody', true));
  // away for the night: still answers, 5-20 minutes later
  now = H(8); // Hikari: 0-5 and 12-16
  const me = await store.create({ username: 'bo', passwordHash: 'scrypt$x$y', role: 'user', email: 'bo@example.com' });
  await store.requestFriend(me.id, hikari);
  await again.tick();
  now += 4 * 60_000; await again.tick();
  assert.equal((await store.friends(me.id))[0].status, 'outgoing', 'not at once');
  now += 10 * 60_000; await again.tick();
  assert.equal((await store.friends(me.id))[0].status, 'accepted');
  const r = src('src/server/router.ts'), ui = src('src/client/ui.ts');
  assert.ok(r.includes("url === '/api/admin/ai'") && r.slice(r.indexOf("url === '/api/admin/ai'")).slice(0, 200).includes('requireAdmin'));
  assert.ok(ui.includes('users = people; // (round 8: the AI players have a tab of their own'), 'the Users tab: people only');
  assert.ok(src('public/index.html').includes('<button role="tab" data-atab="ai" class="cust-tab">AI players</button>'));
});

import { execFileSync } from 'node:child_process';

test('0.9.9.9.9.8 (round 8) Russian: every UI string has its translation (scripts/check-ru.mts); the replay notes match again; "Лига каны"', async () => {
  const outp = execFileSync(process.execPath, ['--import', 'tsx', 'scripts/check-ru.mts'], { encoding: 'utf8' });
  assert.match(outp, /\n0 strings show in English when the game is in Russian/, outp.slice(-600));
  // the patterns had (d+) and bare brackets: they never matched
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => (k === 'kb:lang' ? 'ru' : null), setItem: () => {}, removeItem: () => {} };
  const { tr } = await import('../src/client/i18n');
  assert.equal(tr('Replays are kept for a week. Save one (the Replay button on the results) and it stays here for good - up to 15.'), 'Повторы хранятся неделю. Сохраните повтор (кнопка «Повтор» в результатах) — и он останется здесь навсегда, до 15 штук.');
  assert.match(tr('You can keep 15 saved replays - remove one in Match history → Saved first'), /^Можно хранить 15 /);
  assert.equal(tr('In the menus · 2 min'), 'В меню · 2 мин');
  assert.equal(tr('Kana league'), 'Лига каны');
  assert.ok(src('src/client/leagueup.ts').includes("tr(`${LEAGUE_TITLE[current] ?? current} league`)"));
  assert.equal(tr('Iron Blade'), 'Железный клинок');
});

test('0.9.9.9.9.8 (round 8) the light theme: panels on the painted scene get dark text; the light colours reach 4.5:1', () => {
  const css = src('public/style.css');
  assert.ok(css.includes(':root[data-theme="light"] :is(.passage-card, .ss-left, .ss-mid, .ss-mode, .ssw-dialog, .sr-card) {'));
  assert.ok(!css.includes('#a26300') && !css.includes('#12895a') && !css.includes('#5d5880') && !css.includes('#0b7d9c'), 'the old light colours (under 4.5:1) are gone');
  assert.ok(css.includes(':root[data-theme="light"] :is(.q-tile, .mode-card, .lp-mode) .mode-badge.boss { color: #0f8a3c;'));
  assert.ok(css.includes(':root[data-theme="light"] .pv-card h3 { color: #fff; }'));
});

test('0.9.9.9.9.8 (round 8) the characters live: blinks and smiles (morph targets), the weight shifting; fists round the staff', () => {
  const glb = (n: string) => {
    const b = readFileSync(`public/models/${n}.glb`); const len = b.readUInt32LE(12);
    return JSON.parse(b.subarray(20, 20 + len).toString()) as { meshes: Array<{ name: string; extras?: { targetNames?: string[] } }>; nodes: Array<{ name: string }> };
  };
  for (const n of ['wizard', 'witch', 'goblin']) {
    const j = glb(n);
    const faces = j.meshes.filter((m) => m.extras?.targetNames?.includes('Blink')).map((m) => m.name);
    assert.ok(faces.length >= 3, `${n}: eyes and lashes blink (${faces})`);
    assert.ok(j.meshes.some((m) => m.extras?.targetNames?.includes('Smile') && /Skin/.test(m.name)), `${n}: the face round the mouth smiles too`);
  }
  for (const n of ['wizard', 'witch', 'goblin', 'knight']) {
    const names = glb(n).nodes.map((x) => x.name);
    for (const g of ['Grip.L', 'GripDir.L', 'Grip.R', 'GripDir.R']) assert.ok(names.includes(g), `${n}: ${g}`);
  }
  const c = src('src/client/glbchars.ts'), a = src('src/client/arena3d.ts');
  assert.ok(c.includes("if (d && m.morphTargetInfluences && ('Blink' in d || 'Smile' in d)) faceMeshes.push"));
  assert.ok(c.includes('nextBlink = t + (Math.random() < 0.16 ? 0.3 : 2 + Math.random() * 4)'), 'every 2-6 s, now and then twice');
  assert.ok(c.includes('spine.rotation.z = 0.022 * Math.sin(t * 0.42 + sway);'), 'the weight from foot to foot');
  assert.ok(c.includes("const gripL = scene.getObjectByName('GripL'), dirL = scene.getObjectByName('GripDirL');") && c.includes('function alignGrip('));
  assert.ok(a.includes('if (!f.ko) m.face?.(time, ') && a.includes("caster.model?.smile?.(1.6)"), 'every frame (previews too); a smile with a spell');
});

import { reviewGame, winChance, evalLabel, analysePosition } from '../src/shared/chessreview';
import { replay as chessReplay } from '../src/shared/chess';

test('0.9.9.9.9.8 (round 8) the chess Game review: each move judged, a mate carried back, the bar, Master Fumi', () => {
  assert.equal(Math.round(winChance(0)), 50);
  assert.ok(winChance(300) > 70 && winChance(-300) < 30);
  assert.equal(evalLabel(150), '+1.5');
  // Scholar's mate: Black's Nf6 lets Qxf7 mate
  const moves = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];
  const an = chessReplay(moves).positions.map((p) => analysePosition(p, 3, 250));
  const r = reviewGame(moves, an);
  assert.equal(r.moves[5].cls, 'blunder');
  assert.equal(r.moves[5].say.text, 'This walks into mate in {n} - {reply}.');
  assert.deepEqual(r.moves[5].say.vars, { n: '1', reply: 'Qxf7#' });
  assert.equal(r.moves[6].say.text, 'Checkmate!');
  assert.equal(r.moves[6].labelAfter, '1-0');
  assert.ok(r.moves.slice(0, 4).every((m) => m.cls === 'book'), 'the opening');
  assert.ok(r.accuracy.w > r.accuracy.b);
  const c = src('src/client/chessreview.ts'), ch = src('src/client/chess.ts'), w = src('src/client/chessworker.ts');
  assert.ok(w.includes('if (analyse) {') && c.includes("w.postMessage({ id: i, fen: toFen(g.positions[i]), bot: 'wizard', analyse: { depth: DEPTH, ms: MS_PER_POSITION } });"), 'searched in the worker');
  assert.ok(c.includes("svg.innerHTML = m && !['best', 'book', 'brilliant', 'great'].includes(m.cls) ? arrow(m.best, hooks.flipped) : '';"), 'the best move as an arrow');
  assert.ok(ch.includes("review = startReview(g.moves, g.color,") && ch.includes("$('chessReview').onclick = () => {"), 'in the replay, and from a game just ended');
  assert.ok(src('src/shared/chess.ts').includes('export function analyseMoves(') && src('src/shared/chessreview.ts').includes('const up = (v: number) =>'), 'a deeper search; the game judged from its end back');
});

// ── round 9 ──
test('0.9.9.9.9.8 (round 9) a changed model reaches players (its address carries its hash); the staff through the fist; gestures at rest', () => {
  const b = src('scripts/build-client.mjs'), g = src('src/client/glbchars.ts'), k = src('src/client/charkit.ts'), a = src('src/client/arena3d.ts');
  assert.ok(b.includes("createHash('sha1').update(readFileSync(r(`public/models/${x}`))).digest('hex').slice(0, 10)") && b.includes('define: { __KW_MODELS__: JSON.stringify(MODEL_HASH) }'));
  assert.ok(g.includes('const h = MODEL_HASH[FILES[k]] ?? v;'), 'the models were kept a week under one address — the faces and fists reached nobody');
  assert.ok(g.includes('hand.z + (gripL ? 0 : 0.02)') && k.includes('inFist ? 0 : 0.02'), 'in the fist, not 2 cm out of it');
  assert.ok(g.includes("const GESTURES: Array<[Gesture, number]> = [['stretch', 2.8], ['hand', 2.4], ['shoulders', 1.6], ['neck', 2.2], ['tap', 1.3], ['foot', 1.5]];"));
  assert.ok(g.includes('lowR.rotation.x = lowRRest; shoulders[0].rotation.x = 0; shoulders[1].rotation.x = 0;'), 'set afresh each frame (no drift)');
  assert.ok(a.includes("m.face?.(time, fin || lunge > 0 || hit > 0.02 || f.poseK > 0.05"), 'not while casting, hit or posing');
  assert.ok(a.includes("/[?&]kwdebug/.test(location.search) ? {} : null"), 'the debug camera only with ?kwdebug');
});

test('0.9.9.9.9.8 (round 9) the Game review on Stockfish 18 (its own worker, UCI only, GPL credited with its source); fairer accuracy; the phone layout', () => {
  const sf = src('src/client/stockfish.ts'), rv = src('src/client/chessreview.ts'), sec = src('src/server/security.ts'), idx = src('src/server/index.ts');
  assert.ok(sf.includes("export const STOCKFISH_URL = '/stockfish/stockfish-19-lite-single.js';") /* (round 18: 19) */ && sf.includes("this.send(`go depth ${depth} movetime ${ms}`);"));
  assert.ok(rv.includes("engine = 'own'; ownSearch();"), 'the game\'s own search if Stockfish can\'t start');
  assert.ok(sec.includes("${wasm ? \"'wasm-unsafe-eval' \" : ''}") && idx.includes("securityHeaders(pageHashes, viaHttps(req), url.startsWith('/stockfish/'))"), 'WebAssembly only for the engine\'s files');
  assert.ok(idx.includes("'.wasm': 'application/wasm'"));
  const head = readFileSync('public/stockfish/stockfish-19-lite-single.js', 'utf8').slice(0, 400);
  assert.ok(/Stockfish\.js 19 \(c\) 2026, Chess\.com/.test(head) && /License: GPLv3/.test(head), 'its notice kept');
  assert.ok(src('public/stockfish/COPYING.txt').includes('GNU GENERAL PUBLIC LICENSE') && src('public/stockfish/README.txt').includes('https://github.com/nmrugg/stockfish.js'));
  assert.ok(src('public/index.html').includes('Chess Game review: <a href="https://stockfishchess.org"') && src('CREDITS.md').includes('[Stockfish](https://stockfishchess.org) 19'));
  const cr = src('src/shared/chessreview.ts');
  assert.ok(cr.includes('const harmonic = mine.length ? mine.length / mine.reduce((a, x) => a + 1 / Math.max(1, x.accuracy), 0) : 0;') && cr.includes('accuracy: moveAccuracy(loss),'));
  assert.ok(cr.includes("(wBest < 97 || (isMateScore(playedScore) && playedScore > 0))"), 'a sacrifice into mate is brilliant');
  assert.ok(src('public/style.css').includes('.crv-row .chess-boardwrap.crp-wrap { --size: calc(100cqi - 48px); }'));
});

import { ChessHub } from '../src/server/ChessHub';
test('0.9.9.9.9.8 (round 9) the chess chat as the lobby\'s: times, @mentions, emoji, "… is typing" to the other player', async () => {
  const sent: Array<[string, { type: string; room?: { id: string; code: string }; name?: string; on?: boolean }]> = [];
  const hub = new ChessHub((id, m) => sent.push([id, m as never]), () => 1000, () => 0.1);
  const last = (id: string) => [...sent].reverse().find(([to, m]) => to === id && m.type === 'chess')![1].room!;
  await hub.handle({ id: 'a', name: 'Ann' }, { type: 'chess_new', base: 0, inc: 0 } as never);
  await hub.handle({ id: 'b', name: 'Bob' }, { type: 'chess_join', code: last('a').code } as never);
  await hub.handle({ id: 'a', name: 'Ann' }, { type: 'chess_typing', id: last('a').id, on: true } as never);
  const toBob = sent.filter(([to, m]) => to === 'b' && m.type === 'chess_typing');
  assert.deepEqual(toBob.map(([, m]) => [m.name, m.on]), [['Ann', true]], 'Bob sees Ann typing');
  assert.ok(!sent.some(([to, m]) => to === 'a' && m.type === 'chess_typing'), 'not Ann herself');
  const c = src('src/client/chess.ts'), html = src('public/index.html');
  assert.ok(html.includes('<div id="chessChatBox" class="chess-chat in-game lobby-chat" hidden>') && html.includes('id="chessEmoji"') && html.includes('id="chessEmojiPick"'));
  assert.ok(c.includes("const li = h('div', `chat-line${c.from ? '' : ' sys'}${mine ? ' mine' : ''}${toMe ? ' to-me' : ''}`);") && c.includes("time.setAttribute('datetime'"), 'the lobby\'s lines, with the time');
  assert.ok(c.includes('attachMentionSuggest(input,') && c.includes('emojiPanel((em) => insertAtCaret(input, em))'));
});

test('0.9.9.9.9.8 (round 9) the first seconds: the loading screen until smooth; the study phase builds the real battle; no frame waits on a shader; AI players\' and bots\' pictures', () => {
  const ui = src('src/client/ui.ts'), a = src('src/client/arena3d.ts'), ar = src('src/client/arena.ts'), ai = src('src/server/AiPlayers.ts');
  assert.ok(ui.includes('void Promise.all([whenSmooth(4500), played]).then(out, out);') && ui.includes('good = d < 34 ? good + 1 : 0;'), 'six smooth frames, or 4.5 s at most');
  assert.ok(src('src/client/main.ts').includes('ui.hideBootScreen(true);'), 'the waking-up screen still takes over at once');
  assert.ok(ar.includes('if (primedKey !== null && primedKey === setupKey(s)) { primedKey = null; pending = null;'), 'the battle no longer builds the arena a second time');
  assert.ok(a.includes('await Promise.race([Promise.all([...[...new Set(kinds)].map((k) => loadModel(k)), loadEnvShapes()]), new Promise((r) => setTimeout(r, 6000))]);'), 'the fighters\' models before the build (round 11: and the scanned rocks)');
  assert.ok(a.includes('try { job = Promise.all([compileEvery().job, compileGlow()]); }') /* (round 13) */ && a.includes('ready = !prog.program || prog.isReady();') && a.includes('if (!hold) drawFrame();') && a.includes('function drawFrame() { if (post) post.render(); else renderer.render(scene, camera); }') /* (round 12: the hold; round 15: drawFrame) */, 'compiled off the thread; a frame with a fresh material isn\'t drawn');
  assert.ok(a.includes("for (const fx of [undefined, 'bolt', 'frost', 'fire'] as const)"), 'a spell of each kind warmed up, unseen');
  assert.ok(ai.includes("await this.store.setAvatar(u.id, { mime: 'image/webp', data: readFileSync(pic) });"));
  for (const p of AI_PERSONAS) assert.ok(existsSync(`data/ai-avatars/${p.key}.webp`), p.key);
  assert.ok(ui.includes('export function playerPic(') && ui.includes("append(h('span', 'n'), playerPic(p), nameEl"), 'everyone\'s picture in the battle');
});

test('0.9.9.9.9.8 (round 9) the streak flames: twice the frames, phones\' too, a new address; the best streak moves; a tapped achievement\'s card by its badge, over an open window', () => {
  const frames = (f: string) => { const b = readFileSync(f); let i = 12, n = 0; while (i < b.length) { const sz = b.readUInt32LE(i + 4); if (b.toString('ascii', i, i + 4) === 'ANMF') n++; i += 8 + sz + (sz & 1); } return n; };
  const names = [...Array.from({ length: 30 }, (_, k) => `week-${String(k + 1).padStart(2, '0')}`), 'lost-classic']; // (0.9.9.9.9.9 round 3: only the grey classic one is shown - the other five shapes, never used, are gone)
  for (const n of names) for (const dir of ['public/flames', 'public/flames/m']) assert.equal(frames(`${dir}/${n}.webp`), 48, `${dir}/${n}`);
  const dt = src('src/client/dailytasks.ts');
  assert.ok(/const FLAMES_V = '\?f=\d+';/.test(dt) && dt.includes(": (PHONE ? src.replace('/flames/', '/flames/m/') : src) + FLAMES_V);"), 'the new flames under a new address (the stills unchanged)');
  assert.ok(src('src/client/ui.ts').includes('const small = flameFn ? flameFn(best, best > 0) : h(\'span\');'), 'the best streak\'s flame moves');
  const ach = src('src/client/achievements.ts');
  assert.ok(ach.includes("if (pop) sheet.setAttribute('popover', 'manual');") && ach.includes('sheet.showPopover();'), 'in the top layer: over View profile');
  assert.ok(ach.includes('z = sheet.getBoundingClientRect().width / (sheet.offsetWidth || 1) || 1;') && ach.includes("sheet.style.top = `${Math.round(top / z)}px`;"), 'placed by the badge, with the UI scale');
  assert.ok(ach.includes("addEventListener('scroll', close, { passive: true, capture: true });"));
  assert.ok(!/ach-sheet[^{]*\{[^}]*bottom: calc\(100px/.test(src('public/style.css').split('(round 9): phones — a tapped achievement')[1] ?? ''), 'not at the foot of the screen');
});

// ── 0.9.9.9.9.8 (round 10) ──
import { AI_PIC } from '../src/server/AiPlayers';
const webpFrames = (f: string) => {
  const b = readFileSync(f); const out: { alpha: boolean }[] = []; let i = 12;
  while (i < b.length) {
    const sz = b.readUInt32LE(i + 4);
    if (b.toString('ascii', i, i + 4) === 'ANMF') { let j = i + 24, alpha = false; while (j < i + 8 + sz) { const s2 = b.readUInt32LE(j + 4); if (b.toString('ascii', j, j + 4) === 'ALPH') alpha = true; j += 8 + s2 + (s2 & 1); } out.push({ alpha }); }
    i += 8 + sz + (sz & 1);
  }
  return out;
};

test('0.9.9.9.9.8 (round 10) the streak flames see-through in every frame (they came out on black), under a new address', () => {
  const names = [...Array.from({ length: 30 }, (_, k) => `week-${String(k + 1).padStart(2, '0')}`), 'lost-classic']; // (0.9.9.9.9.9 round 3: only the grey classic one is shown - the other five shapes, never used, are gone)
  for (const n of names) for (const dir of ['public/flames', 'public/flames/m']) {
    const fr = webpFrames(`${dir}/${n}.webp`);
    assert.equal(fr.length, 48, `${dir}/${n}`);
    assert.ok(fr.every((x) => x.alpha), `${dir}/${n}: every frame keeps its transparency`);
  }
  assert.ok(src('src/client/dailytasks.ts').includes("const FLAMES_V = '?f=3';"));
  const s = src('scripts/streak-flames.mjs');
  assert.ok(!s.includes('framerate=') && s.includes('function mid(a, b)'), 'the in-between frames blended here, not by ffmpeg (it drops the alpha)');
});

test('0.9.9.9.9.8 (round 10) the arena\'s shader compile never hangs on a material that went away', () => {
  const a = src('src/client/arena3d.ts');
  assert.ok(!a.includes('renderer.compileAsync('), 'three.js\'s own wait threw ("reading \'isReady\'") and never settled');
  assert.ok(a.includes('function compileAll(root: THREE.Object3D = scene, rt: THREE.WebGLRenderTarget | null = null, lit: THREE.Scene = scene): { ready: boolean; job: Promise<void> }') /* (round 12; round 13: into a target, lit by a scene) */ && a.includes('ready = !prog.program || prog.isReady();'));
  // (round 12: the warm-up compiles the scene; a fresh material only its own object)
  assert.ok(a.includes('job = Promise.all([compileEvery().job, compileGlow()]);') && a.includes('const r = compileEvery(o);'), 'the warm-up and the fresh materials both'); // (round 13: every way a frame is drawn)
});

test('0.9.9.9.9.8 (round 10) the AI players\' pictures: public domain or CC0 photos and paintings, credited, given once per set', async () => {
  for (const p of AI_PERSONAS) {
    const f = `data/ai-avatars/${p.key}.webp`;
    assert.ok(existsSync(f), p.key);
    const b = readFileSync(f);
    assert.equal(b.toString('ascii', 8, 12), 'WEBP', p.key);
    assert.ok(b.length < 40_000, `${p.key}: small`);
  }
  const credits = src('CREDITS.md');
  assert.ok(credits.includes("## AI players' pictures"));
  for (const p of AI_PERSONAS) assert.ok(credits.includes(`- ${p.nickname} — "`), `${p.nickname} credited`);
  assert.ok(src('scripts/ai-avatars.mts').includes('/^(cc0|pd|public domain)/i.test(lic)'), 'the script takes nothing else');
  // a new set replaces the old pictures once; later starts leave them be
  const store = new MemoryStore();
  const ai = new AiPlayers(store, {}, () => H(0), () => 0.5);
  await ai.ensure();
  const u = (await store.findByUsername('ai_matcha'))!;
  assert.ok(u.avatarV > 0 && u.unlocks?.includes(AI_PIC));
  const v = u.avatarV;
  await new AiPlayers(store, {}, () => H(0), () => 0.5).ensure();
  assert.equal((await store.findByUsername('ai_matcha'))!.avatarV, v, 'not set again');
  await store.update(u.id, { unlocks: (u.unlocks ?? []).filter((x) => x !== AI_PIC).concat('aipic:1') });
  await new AiPlayers(store, {}, () => H(0), () => 0.5).ensure();
  const after = (await store.findByUsername('ai_matcha'))!;
  assert.ok(after.avatarV > v && after.unlocks?.includes(AI_PIC) && !after.unlocks.includes('aipic:1'), 'an older set replaced');
});

test('0.9.9.9.9.8 (round 10) Song lyrics on a phone: the line being sung the biggest on the cover; with the keyboard up the box one line high', () => {
  const css = src('public/style.css').split('(round 10, the owner: "on mobile the \'type the word\' box is big')[1] ?? '';
  assert.ok(/\.sp-jp \{ grid-column: 1 \/ -1; grid-row: 2; font-size: 1\.55rem;/.test(css) && /\.sp-head \.song-title b \{ font-size: 1rem;/.test(css), 'the line bigger than the song\'s name');
  assert.ok(css.includes('body.kb-up.song-playing #songPlay .song-input { flex: none;'), 'the box no longer takes the room left');
  assert.ok(css.includes('body.kb-up.song-playing #songPlay .sl-row { font-size: 1.45rem; }'));
});

test('0.9.9.9.9.8 (round 10) the Witch, Goblin and Knight close their fists round the hilt', () => {
  // (the grip markers moved in with the fingers: the hole's middle is ~1.2 cm from the nearest finger, as the Wizard's —
  // measured in three.js by scratch scripts; here: the markers sit nearer the hand than the loose ones did)
  const grip = (f: string) => { const b = readFileSync(f); const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as { nodes: { name: string; translation?: number[] }[] }; return j.nodes.find((n) => n.name === 'Grip.L')!.translation!; };
  for (const [k, oldX] of [['witch', 0.0549], ['goblin', 0.0014], ['knight', 0.0488]] as const) {
    const t = grip(`public/models/${k}.glb`);
    assert.ok(Math.abs(Math.abs(t[0]) - oldX) > 0.01, `${k}: the marker moved (${t.map((x) => x.toFixed(4)).join(', ')})`);
  }
  assert.ok(src('src/client/charkit.ts').includes("lean.name = 'StaffLean';"));
});

import { GRAMMAR as GR_ALL, filledQuestion as grFilled, plainJp as grPlain } from '../src/shared/grammar';
import { GRAMMAR_LESSONS as LESSON_LIST, formulasOf, lessonOfPoint, tilesOf } from '../src/shared/grammarlessons';
import { grammarQuiz, particleQuestions, starQuestions } from '../src/shared/grammarquiz';
import { QUIZ_KINDS } from '../src/shared/quizstats';

test('0.9.9.9.9.8 (round 10) Grammar: 219 points in 75 lessons of two to four, the owner\'s groups among them', () => {
  assert.equal(LESSON_LIST.length, 106); // (0.9.9.9.9.9 round 4: 75 + the new topics' 10; round 6: + 9; round 7: + 9; round 8: + 3)
  const seen = new Map<string, number>();
  for (const l of LESSON_LIST) {
    assert.ok(l.points.length >= 2 && l.points.length <= 4, l.id);
    for (const p of l.points) { seen.set(p.id, (seen.get(p.id) ?? 0) + 1); assert.equal(p.level, l.level, p.id); assert.ok(p.questions.length >= 3, `${p.id}: three questions`); }
  }
  assert.equal(seen.size, GR_ALL.length, 'every point in a lesson');
  assert.ok([...seen.values()].every((n) => n === 1), 'each in one');
  const same = (...ids: string[]) => new Set(ids.map((x) => lessonOfPoint(x)!.id)).size === 1;
  assert.ok(same('n5-wa-desu', 'n5-janai', 'n5-ka', 'n5-mo'), 'です + じゃありません + か + も');
  assert.ok(same('n5-kore', 'n5-kosoado'), 'これ + この');
  assert.ok(same('n5-te-kudasai', 'n5-te-mo-ii', 'n5-te-wa-ikenai'), 'て + てもいい + てはいけません');
  // (0.9.9.9.9.9 round 6: 23 - the owner's "many other more" topics, four to a lesson; one lesson a topic was 40 and more;
  // round 7: 25 - the topics from the owner's JLPT books, still four to a lesson)
  for (const lv of ['N5', 'N4', 'N3', 'N2', 'N1']) assert.ok(LESSON_LIST.filter((l) => l.level === lv).length <= 25, `${lv}: far fewer lessons`);
});

test('0.9.9.9.9.8 (round 10) Grammar: every sentence cut into pieces — whole again when joined, no reading split', () => {
  let n = 0;
  for (const g of GR_ALL) {
    const all: [string, string][] = [...g.examples.map((e, i): [string, string] => [e.jp, `${g.id}:e${i}`]), ...g.questions.map((q, i): [string, string] => [grFilled(q), `${g.id}:q${i}`])];
    for (const [jp, key] of all) {
      const t = tilesOf(jp, key);
      assert.ok(t, key);
      assert.equal(t!.join(''), jp, key);
      for (const piece of t!) assert.equal((piece.match(/\{/g) ?? []).length, (piece.match(/\}/g) ?? []).length, `${key}: ${piece}`);
      n++;
    }
  }
  assert.ok(n > 1000);
  const t = tilesOf(GR_ALL.find((g) => g.id === 'n5-te-mo-ii')!.examples[1].jp, 'n5-te-mo-ii:e1')!.map((x) => grPlain(x));
  assert.deepEqual(t, ['辞書', 'を', '使って', 'も', 'いいです。'], 'a particle its own piece, the て-form apart');
  assert.deepEqual(formulasOf('AはBです').map((f) => f.map((p) => (p.slot ? `[${p.text}]` : p.text)).join(' ')), ['[A] は [B] です']);
  assert.equal(formulasOf('AはBより〜・BよりAのほうが〜').length, 2, 'a line for each way of saying it');
  const ui = src('src/client/grammarui.ts');
  assert.ok(ui.includes("box.append(h('h4', 'gr-sub', tr('Build the sentence')), h('p', 'gr-prompt', task.prompt));") && ui.includes("main.append(head, h('h4', 'gr-sub', tr('Formula')), formulaEl(g.pattern)"));
  assert.ok(ui.includes('for (const g of l.points) {\n      try { const r = await api.passGrammar(g.id, right.get(g.id) ?? 0);'), 'each point kept on the account, as before');
});

test('0.9.9.9.9.8 (round 10) the Grammar quiz: JLPT-style forms, particles (に, へ, の, で…) and ★ sentence order at each level', () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const lv of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) {
    const qs = grammarQuiz(lv, 'mixed', 10, rnd);
    assert.equal(qs.length, 10, lv);
    assert.deepEqual([...new Set(qs.map((q) => q.type))], ['form', 'particle', 'star'], `${lv}: as the test runs`);
    // (0.9.9.9.9.9 round 4: made only from the sentences no lesson shows - the examples left - so fewer ★ ones)
    assert.ok(particleQuestions(lv, rnd).length > 100 && starQuestions(lv, rnd).length > 45, lv);
    for (const q of qs) {
      assert.equal(q.options.length, 4); assert.equal(new Set(q.options.map((o) => grPlain(o))).size, 4, 'four different choices');
      assert.ok(q.answer >= 0 && q.answer < 4);
    }
  }
  for (const q of particleQuestions('N5', rnd)) {
    assert.equal(grPlain(q.before + q.options[q.answer] + q.after), grPlain(q.full));
    const a = q.options[q.answer];
    if (a === 'に') assert.ok(!q.options.includes('へ'), 'に and へ are never each other\'s wrong answer');
    if (['は', 'が', 'を', 'も'].includes(a)) assert.ok(!q.options.some((o) => o !== a && ['は', 'が', 'を', 'も'].includes(o)), 'nor は, が, を and も');
  }
  for (const q of starQuestions('N4', rnd)) {
    assert.equal(q.blanks, 4); assert.ok(q.star >= 1 && q.star <= 3);
    assert.ok(grPlain(q.full).startsWith(grPlain(q.before)));
  }
  assert.ok(QUIZ_KINDS.includes('grammar'), 'its results kept like the other quizzes');
  const gq = src('src/client/grammarquiz.ts');
  assert.ok(gq.includes("recordQuiz('grammar', score, qs.length, Date.now() - started);") && gq.includes("void api.task('quiz', score, qs.length)"), '7 / 10 counts for the daily task');
  assert.ok(src('public/index.html').includes('<button id="gquizBtn" class="qz-go" type="button">Start the quiz</button>'));
  assert.ok(src('src/server/Session.ts').includes("gquiz: 'Taking a grammar quiz'"));
});

// ── 0.9.9.9.9.8 (round 11) ──

test('0.9.9.9.9.8 (round 11) phones move like an app: pages slide by how deep they are, the tab highlight glides, sheets rise', () => {
  const mo = src('src/client/motion.ts'), nav = src('src/client/nav.ts'), css = src('public/style.css');
  assert.ok(mo.includes('const DEPTH: Record<string, number> = {') && mo.includes("const dir = Math.sign((DEPTH[id] ?? 1) - (DEPTH[prev] ?? 1));"), 'deeper from the right, back from the left');
  assert.ok(mo.includes("[{ opacity: fade ? 0.35 : 1, translate: dir ? `${dir * 30}px 0` : '0 12px' }"));
  assert.ok(mo.includes("if (menu && prev) slideIn(menu, -1, false);"), 'the menu slides back in, never faded (its cards flickered)');
  assert.ok(nav.includes("ind.className = 'an-ind';") && nav.includes("on.querySelector('svg')?.animate([{ scale: '1' }, { scale: '1.24' }, { scale: '1' }]"), 'the highlight and the icon pop');
  assert.ok(nav.includes('if (on) rise([...sheet.children], { step: 22, from: 12, max: 8 });'));
  const block = css.split('(round 11, the owner: "proper mobile animations and transitions")')[1] ?? '';
  assert.ok(block.includes('@starting-style { dialog[open] { translate: 0 44px; scale: .98; } }') && block.includes('transition: translate .46s var(--ease-pop)'));
  assert.ok(!/prefers-reduced-motion/.test(block), 'motion for everyone');
});

test('0.9.9.9.9.8 (round 11) the arenas\' rocks and logs are Poly Haven scans (CC0), coloured by each arena', () => {
  const b = readFileSync('public/models/env.glb');
  assert.ok(b.length < 80_000, 'small');
  const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as { nodes: { name: string }[]; materials?: unknown[] };
  assert.deepEqual(j.nodes.map((n) => n.name).sort(), ['log_0', 'log_1', 'rock_0', 'rock_1', 'rock_2', 'rock_3', 'rock_4']);
  assert.ok(!j.materials?.length, 'shapes only: each arena colours them');
  for (const a of ['plains', 'forest', 'swamp']) assert.ok(src(`src/client/arenas/${a}.ts`).includes('rockGeo('), `${a}: scanned rocks`);
  for (const a of ['forest', 'swamp']) assert.ok(src(`src/client/arenas/${a}.ts`).includes('fallenLogs({'), `${a}: fallen logs`);
  const es = src('src/client/arenas/envshapes.ts');
  assert.ok(es.includes('const geo = new THREE.IcosahedronGeometry(1, 1);'), 'the old rock until the shapes have come');
  assert.ok(src('src/client/arena3d.ts').includes('loadEnvShapes()]), new Promise((r) => setTimeout(r, 6000))]); // (round 11: and the scanned rocks)'), 'the study phase waits for them');
  const credits = src('CREDITS.md');
  for (const id of ['boulder_01', 'rock_07', 'namaqualand_boulder_03', 'namaqualand_boulder_05', 'namaqualand_boulder_06', 'dead_tree_trunk_02', 'dead_tree_trunk']) assert.ok(credits.includes(`https://polyhaven.com/a/${id}`), id);
});

test('0.9.9.9.9.8 (round 11) the shader wait can\'t run for ever (the surfaces\' relief on High: taken out in round 13)', () => {
  // (round 13, the owner: "high graphics still very laggy, revert to how it was": chardetail.ts is gone, the rim light as before)
  assert.ok(!existsSync('src/client/chardetail.ts'));
  const a3 = src('src/client/arena3d.ts'), gl = src('src/client/glbchars.ts');
  assert.ok(!a3.includes('setCharDetail') && !gl.includes('chardetail') && gl.includes("m.customProgramCacheKey = () => 'kw-rim';"));
  assert.ok(a3.includes('ready = !prog.program || prog.isReady();') && a3.includes('if (!sweep() && performance.now() < until) setTimeout(check, 10); else resolve();') /* (round 12) */);
});

// ── round 12 ──
import { grammarQuiz as gq12, starQuestions as stars12 } from '../src/shared/grammarquiz';
import { GrammarHub as Hub12, starAsClash, starCount } from '../src/server/GrammarHub';
import { ACH_GROUPS, ACHIEVEMENTS as ACH12 } from '../src/shared/achievements';
import { openingKey, parseOpening, type OpeningBook } from '../src/shared/chessopenings';
import { START_FEN as START12, legalMoves as legal12, makeMove as make12, moveSan as san12, parseFen as fen12 } from '../src/shared/chess';

test('0.9.9.9.9.8 (round 12) High graphics: no freeze from hidden lights; a fresh material compiles only its own object, and a frame waits 20 at most', () => {
  const a = src('src/client/arena3d.ts');
  assert.ok(!a.includes('o.visible = true') && !a.includes('const shown: THREE.Object3D[] = [];'), 'the warm-up shows nothing hidden (its lights compiled every shader for nothing, then again: 10-13 s)');
  assert.ok(a.includes('function freshObjects()') && a.includes('scene.traverseVisible((o) => { if (matsOf(o).some((m) => !compiled.has(m))) out.push(o); })'));
  assert.ok(a.includes('function compileFresh(objs: THREE.Object3D[])') && a.includes('const r = compileEvery(o);'), 'each fresh object on its own (round 13: every way it is drawn)');
  assert.ok(a.includes('if (ext && sweep()) return { ready: true, job: Promise.resolve() };'), 'what is ready is drawn at once (the previews: a new spark each frame)');
  // (round 13: held by time, 1.5 s at most — see the round 13 test)
  assert.ok(a.includes('const hold = compiling && (holdSince === 0 || now - holdSince < 1500);'), 'never a frozen picture for long');
  assert.ok(a.includes('if (inset && focus > 0.5 && !hold) {'));
});

test('0.9.9.9.9.8 (round 12) the Grammar quiz: several levels at once, the meaning shown, nothing read out, no English inside a sentence', () => {
  const qs = gq12(['N5', 'N4'], 'mixed', 10);
  assert.equal(qs.length, 10);
  const one = gq12('N3', 'star', 10);
  assert.equal(one.length, 10, 'one level still works');
  for (const l of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) for (const q of stars12(l)) {
    assert.ok(!/[A-Za-z]/.test(q.full.replace(/\{[^}|]*\|[^}]*\}/g, '')), `${q.pointId}: no English in the pieces (見ない。（not watching）)`);
    assert.equal(q.order?.length, 4);
    assert.equal(q.order![q.star], q.options[q.answer], 'the ★ piece is the answer');
  }
  const c = src('src/client/grammarquiz.ts');
  assert.ok(c.includes('let levels: GrammarLevel[]') && c.includes('levelBar(lvBox, GRAMMAR_LEVELS.map(') && c.includes('run(grammarQuiz(levels, kind))'));
  assert.ok(c.includes("const meaning = h('p', 'gr-tr gq-meaning', t(q.tr));"), 'the translation while you answer');
  assert.ok(!c.includes('void readOut(q.full);') && c.includes('play.onclick = () => readOut(q.full);'), 'heard only when asked');
});

test('0.9.9.9.9.8 (round 12) Grammar lessons: any topic, any time', () => {
  const g = src('src/client/grammarui.ts');
  assert.ok(g.includes('function stepsEl(l: GrammarLesson, at: number, go: (i: number) => void): HTMLElement') && g.includes("h('button', 'gr-stepbtn'"), 'the steps are buttons');
  assert.ok(!g.includes('Build the sentence first'), 'no topic waits on the one before');
  assert.ok(g.includes("const on = s.querySelector<HTMLElement>('li.on');") && g.includes('s.scrollLeft += b.left - a.left - (a.width - b.width) / 2;'), 'on a phone the step you are on is in view');
});

test('0.9.9.9.9.8 (round 12) ★ sentence order in Grammar Clash', () => {
  const s = stars12('N4')[0];
  const c = starAsClash(s)!;
  assert.ok(c.q.jp.includes('＿★＿') && (c.q.jp.match(/＿＿＿/g) ?? []).length === 3, 'four blanks, one ★');
  assert.equal(c.q.options[0], s.options[s.answer], 'the right piece first, as in a lesson question');
  assert.ok(c.full.includes(`【${s.order![s.star]}】`) && c.q.en === s.tr.en);
  assert.equal(starCount(10), 2); assert.equal(starCount(20), 5); assert.equal(starCount(5), 1);
  const hub = new Hub12(() => {}, Date.now, () => 0.3);
  const qs = hub.pickQuestions('N5,N4', 20);
  assert.equal(qs.length, 20);
  assert.equal(qs.filter((q) => q.full).length, 5);
  const gh = src('src/server/GrammarHub.ts'), cl = src('src/client/clash.ts');
  assert.ok(gh.includes("...(q.full ? { star: true, ...(r.status !== 'question' ? { full: q.full } : {}) } : {})"), 'the whole sentence only once revealed');
  assert.ok(cl.includes("const revealed = (x: { jp: string; filled?: string; full?: string }) => x.full ?? x.jp.replace('＿＿', `【${x.filled}】`);"));
  assert.ok(cl.includes("ruby(h('span', 'gc-text'), o)"), 'the pieces with their readings, not {漢字|かな}');
  assert.ok(cl.includes('const WJ = String.fromCharCode(0x2060);') && cl.includes("jpLine(r.status === 'question' ? keepBlanks(q.jp) : revealed(q), q.star && r.status === 'question' ? 'gc-q gc-q-star' : 'gc-q')") && src('public/style.css').includes('.gc-q.gc-q-star { word-break: keep-all; overflow-wrap: anywhere; }'), 'a blank never breaks over two lines, nor です in two');
});

test('0.9.9.9.9.8 (round 12) 80% for everyone, dark only, achievements in groups, Close at the top, the report box', () => {
  assert.ok(src('src/client/zoom.ts').includes('export const UI_ZOOM = 0.8;'));
  const html = src('public/index.html'), m = src('src/client/main.ts');
  assert.ok(!html.includes('id="uiZoom"') && !html.includes('id="themeSel"') && !html.includes("localStorage.getItem('kb:theme')"), 'no UI size, no Theme');
  assert.ok(m.includes("apply('dark');") && !m.includes('setUiZoomPref('));
  // every achievement in exactly one group
  const seen = new Map<string, string>();
  for (const g of ACH_GROUPS) for (const id of g.ids) { assert.ok(ACH12.some((a) => a.id === id), `${g.id}: ${id} exists`); assert.ok(!seen.has(id), `${id} in ${seen.get(id)} and ${g.id}`); seen.set(id, g.id); }
  assert.ok(ACH12.every((a) => seen.has(a.id)), `ungrouped: ${ACH12.filter((a) => !seen.has(a.id)).map((a) => a.id).join(', ')}`);
  const i18n = src('src/client/i18n.ts');
  for (const g of ACH_GROUPS) assert.ok(i18n.includes(`'${g.name}':`) || i18n.includes(`"${g.name}":`), `${g.name} in Russian`);
  for (const d of ['howDialog', 'aboutDialog']) {
    const at = html.indexOf(`id="${d}"`);
    assert.ok(at > 0 && html.slice(at, at + 600).includes('class="dd-head"') && html.slice(at, at + 900).includes('dd-close'), `${d}: Close at the top right`);
  }
  assert.ok(!html.includes('<button value="close" class="big">Got it</button>'));
  assert.ok(src('public/style.css').includes('dialog.how .dd-head .dd-close { width: auto; flex: none; }'), 'a small Close, not a full-width bar');
  assert.ok(src('public/style.css').includes('.report-text { padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--field, #0f0d27); color: var(--text);'), 'not a white box');
});

test('0.9.9.9.9.8 (round 12) the chess Game review: the openings by name (lichess, CC0), Book from the book, a phone layout', () => {
  const book = JSON.parse(src('public/chess-openings.json')) as OpeningBook;
  assert.ok(Object.keys(book).length > 5000);
  const play = (sans: string[]) => {
    let p = fen12(START12);
    for (const s of sans) { const m = legal12(p).find((x) => san12(p, x).replace(/[+#]/g, '') === s); assert.ok(m, s); p = make12(p, m!); }
    return p;
  };
  assert.deepEqual(parseOpening(book[openingKey(play(['e4', 'c5']))]), { eco: 'B20', name: 'Sicilian Defense' });
  assert.equal(parseOpening(book[openingKey(play(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']))])?.name, 'Ruy Lopez');
  const moves = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];
  const an = chessReplay(moves).positions.map((p) => analysePosition(p, 3, 250));
  const r = reviewGame(moves, an, book);
  assert.equal(r.moves[0].cls, 'book');
  assert.ok(r.opening && r.opening.name.length > 3, 'the game\'s opening');
  assert.equal(r.moves[5].cls, 'blunder', 'out of the book, judged as before');
  let out = false;
  for (const m of r.moves) { if (m.cls !== 'book') out = true; else assert.ok(!out, 'once out of the book, never back'); }
  const c = src('src/client/chessreview.ts'), css = src('public/style.css');
  assert.ok(c.includes("fetch('/chess-openings.json?v=2')") /* (round 18: the book made again) */ && c.includes("el('p', 'crv-opening')"));
  assert.ok(src('CREDITS.md').includes('## Chess openings') && src('public/index.html').includes('lichess chess-openings'), 'credited');
  assert.ok(css.includes('.chess-replay .crp-boardcol, .chess-replay .crv-panel { display: contents; }') && css.includes('height: calc(100 * var(--dvh, 1dvh));'), 'on a phone: one column, the whole screen');
});

test('0.9.9.9.9.8 (round 12) the streak kept: the banner steps aside, the flame waits by Messages and opens the stats', () => {
  const d = src('src/client/dailytasks.ts'), html = src('public/index.html'), css = src('public/style.css');
  assert.ok(!d.includes("$('tasksBtn')") && d.includes("const top = $('streakTopBtn');") && d.includes('top.hidden = false;'), 'the flame by your name every day (round 18: the banner is gone, the flame is the way in)');
  assert.ok(d.includes("$('streakTopBtn').onclick = openTasks;"), 'it opens the streak window');
  assert.ok(d.includes("card('ts-best', streakFlame(best, best > 0), 'Best streak',") && d.includes("'Next flame', tr(nx.name)"), 'the best streak and the next flame (round 18: each with its flame)');
  assert.ok(html.indexOf('id="streakTopBtn"') > html.indexOf('id="whoami"') && html.indexOf('id="streakTopBtn"') < html.indexOf('id="profilePop"'), 'by your name (round 16: it was beside Messages)');
  assert.ok(!/id="streakTopBtn"[^>]*>[^<]*\p{Extended_Pictographic}/u.test(html), 'the game\'s own flame, not an emoji');
  assert.ok(css.includes('.audio-ctl .streak-top-btn.settings-btn {') && css.includes('body:is([data-screen="battle"], [data-screen="prep"], [data-screen="deck"], [data-screen="auth"]) .streak-top-btn { display: none; }'));
  assert.ok(src('src/client/i18n.ts').includes('"Best streak": "Лучшая серия",'));
});

test('0.9.9.9.9.8 (round 12) at 80% on any screen: the menu\'s round buttons, the tabs, the next flame, ★ blanks, What\'s new', () => {
  const css = src('public/style.css'), html = src('public/index.html');
  assert.ok(css.includes('#menu .mc-nav-btn .mn-txt b { white-space: nowrap; font-size: min(.82rem, 13.5cqw); letter-spacing: -.01em; }'), 'Кастомизация fits its circle');
  assert.ok(html.includes('<span class="mn-txt"><b>History</b><small>Your recent games</small></span>'), 'one line, as in the side menu');
  assert.ok(css.includes('.cust-tabs > .cust-tab { flex-shrink: 0; white-space: nowrap; }'), 'ひらがな not one letter a line');
  assert.ok(css.includes('@media (max-width: 640px) { #historyTabs > button { flex: 1 1 auto; justify-content: center; } }'));
  assert.ok(css.includes('#menu .tasks-btn .tn-text { flex-wrap: wrap; row-gap: 0; white-space: normal; }'), 'the next flame not cut off');
  assert.ok(css.includes('.news-dialog .dd-head h3 { white-space: nowrap; }'));
});

test('0.9.9.9.9.8 (round 12) more of the game in Russian: the patterns\' notes, Spell mastery, the 3D setting, another tab', async () => {
  const g = src('src/client/grammarui.ts');
  const body = g.match(/const PATTERN_NOTE_RU: Record<string, string> = (\{[\s\S]*?\n\});/)![1];
  const MAP = new Function(`return ${body}`)() as Record<string, string>;
  const { GRAMMAR } = await import('../src/shared/grammar');
  for (const x of GRAMMAR) {
    const r = x.pattern.replace(/\(([^)]*[A-Za-z][^)]*)\)/g, (m, y: string) => (MAP[y] ? `(${MAP[y]})` : m)).replace(/-adjectives\b/g, '-прилагательные');
    assert.ok(!/[A-Za-z]{3,}/.test(r), `${x.id}: ${r}`);
  }
  assert.ok(g.includes("if (at > 0) el.append(' ', h('span', 'pat-note', name.slice(at).trim(), { lang: lang() }));"), 'the note in the game\'s own letters (not full-width Cyrillic)');
  const pr = src('src/client/progressui.ts');
  assert.ok(pr.includes("tr(`${label} · ${n}`)") && pr.includes("tr(`Show more (${list.length - mShown} left)`)"));
  assert.ok(src('src/server/Session.ts').includes("old.kick('You opened Kanji Wizards somewhere else.');") && src('src/client/main.ts').includes("ui.setError(`${tr(msg.message)} ${tr('Refresh this page to play here.')}`);"));
});

// ── 0.9.9.9.9.8 (round 13) ──
test('0.9.9.9.9.8 (round 13) High graphics: the arena draws the screen\'s pixels, not the zoomed page\'s', () => {
  const a = src('src/client/arena3d.ts');
  // the canvas sits in the zoomed page: its own size is the window's ÷ the zoom (2400×1500 for a 1440×900 window at 60%)
  assert.ok(a.includes('const shownScale = () => { const cw = canvas.clientWidth; const k = cw > 0 ? canvas.getBoundingClientRect().width / cw : 1; return k > 0.2 && k < 5 ? k : 1; };'));
  assert.ok(a.includes('const pixelRatio = () => (lowRes ? 0.75 : lite ? 1 : Math.min(devicePixelRatio || 1, 1.5)) * shownScale();'));
  assert.ok(a.includes('if (Math.floor(w * pr) !== had.x || Math.floor(h * pr) !== had.y) renderer.setDrawingBufferSize(w, h, pr);'), 'set again on every resize (round 15: at once, and only when the pixels change)');
  assert.ok(src('src/client/staffpreview.ts').includes('renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * (k > 0.2 && k < 5 ? k : 1));'), 'the staff preview too');
});

test('0.9.9.9.9.8 (round 13) High graphics: shaders built for the way High draws, kept, and the glow\'s own ready — no freeze as a battle starts', () => {
  const a = src('src/client/arena3d.ts'), look = src('src/client/arenalook.ts');
  // compiled with the target bound: the glow's buffer makes shaders of another kind (linear colour, no tone mapping)
  assert.ok(a.includes('try { renderer.setRenderTarget(rt); mats = renderer.compile(root, camera, lit)') && a.includes('finally { try { renderer.setRenderTarget(was); } catch { /* fine */ } }'));
  // (round 15: one way only — see the round-15 test)
  assert.ok(a.includes('const ways: Array<THREE.WebGLRenderTarget | null> = post ? [post.target] : [null];'), 'the glow on High; Lite: the screen');
  assert.ok(a.includes('fp.visible = true;\n      for (const rt of ways) {') && a.includes('} finally { fp.visible = handWas; }'), 'the hand put back as it was');
  // the programs a compile made are kept as it makes them (the material's own is replaced by the next kind)
  assert.ok(a.includes('for (const m of mats) { const p = (renderer.properties.get(m) as { currentProgram?: Prog }).currentProgram; if (p && !builtProgs.has(p)) progs.add(p); }')); // (0.9.9.9.9.9 round 5: one seen ready isn't waited on again)
  assert.ok(a.includes("try { job = Promise.all([compileEvery().job, compileGlow()]); } catch { job = Promise.resolve(); }"), 'the warm-up: every kind, and the glow');
  assert.ok(look.includes('    target,\n') && look.includes('for (const p of composer.passes) for (const v of Object.values(p)) {'), 'the glow tells what it draws into and its materials');
  assert.ok(a.includes('const jobs = [compileAll(tmp, post.target, tmp).job, compileAll(tmp, null, tmp).job];'), 'its passes: no lights, into a buffer or onto the screen');
  // a material let go keeps its shader if no other kept one does
  assert.ok(a.includes('const keepers = new Map<string, THREE.Material>();') && a.includes('if (progs) for (const k of progs.keys()) if (!keepers.has(k)) { keepers.set(k, m); keep = true; }') && a.includes('if (!keep) m.dispose();'));
  assert.equal((a.match(/drop\(/g) ?? []).length, 11, 'the fighters, the spells, the sparks, the bolts, the numbers'); // (0.9.9.9.9.9 round 5: the sparks' two through sparkGone - kept for the next spark, or let go)
  assert.ok(!/\(p\.sprite\.material as THREE\.Material\)\.dispose\(\)/.test(a), 'no spark lets its shader go');
  assert.ok(a.includes('for (const m of new Set(keepers.values())) m.dispose(); keepers.clear();'), 'all go with the arena');
  assert.ok(a.includes('const hold = compiling && (holdSince === 0 || now - holdSince < 1500);') && a.includes('holdSince = hold ? holdSince || now : 0;'));
});

test('0.9.9.9.9.8 (round 13) Song lyrics: nothing measured on every frame; the count right at the end', () => {
  const s = src('src/client/songs.ts'), z = src('src/client/zoom.ts');
  assert.ok(!s.includes('cv.offsetParent === null') && !/draw\(on: boolean\) \{[\s\S]{0,400}getBoundingClientRect\(\), d = /.test(s), 'the visualizer asks no layout each frame');
  assert.ok(s.includes('ro = typeof ResizeObserver === \'function\' ? new ResizeObserver(() => {'), 'its size from a ResizeObserver');
  assert.ok(s.includes("if (bar !== shownBar) { shownBar = bar; $<HTMLElement>('songBar').style.width = bar; }") && s.includes("if (clk !== shownClock) { shownClock = clk; $('songClock').textContent = clk; }") && s.includes("if (note !== shownNote) { shownNote = note; $('songGapNote').textContent = note; }"));
  assert.ok(s.includes('if (!force && performance.now() - liveSentAt < 250) return;'), 'nothing built between two sends');
  // the count before the end's early return (it said "51 of 52 words" under a finished 52 of 52)
  const d = s.slice(s.indexOf('function draw() {'));
  assert.ok(d.indexOf("$('songScore').textContent") > 0 && d.indexOf("$('songScore').textContent") < d.indexOf('if (!l) { box.replaceChildren(); return; }'));
  // the page centring: not for a text alone
  assert.ok(z.includes("const grows = (recs: MutationRecord[]) => recs.some((r) => r.type === 'attributes' || [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType === 1));"));
  assert.ok(z.includes('new MutationObserver((recs) => { if (grows(recs)) refit(); })') && !z.includes('new MutationObserver(refit)'));
});

test('0.9.9.9.9.8 (round 13) the streak flame at the top: the flame alone, bigger', () => {
  const d = src('src/client/dailytasks.ts'), css = src('public/style.css');
  assert.ok(d.includes('top.replaceChildren(flame);') /* (round 14: the moving one) */ && !d.includes("className: 'st-n'"), 'no number beside it');
  assert.ok(d.includes("const topName = `${tr('Daily streak')}: ${tr(`${p.streak ?? 0} days`)}") && d.includes("top.setAttribute('aria-label', topName);"), 'the number in its name (round 16: and whether the day is kept)');
  const block = css.slice(css.indexOf('/* ── 0.9.9.9.9.8 (round 13, the owner: "just big fire emoji itself without anything")'));
  assert.ok(block.includes('.audio-ctl .streak-top-btn.settings-btn { width: 44px !important; height: 44px; padding: 0 !important; background: none; border: 0; box-shadow: none; overflow: visible; }'));
  assert.ok(block.includes('.streak-top-btn .sf.st-flame { width: 62px; margin: -9px;'), 'the flame bigger than its place');
});

test('0.9.9.9.9.8 (round 13) the pages use more of a computer screen', () => {
  const css = src('public/style.css');
  const block = css.slice(css.indexOf('/* ── 0.9.9.9.9.8 (round 13, the owner: "still a lot of space on the sides")'));
  assert.ok(block.includes('body.has-nav .grammar-screen { max-width: calc(1720px + var(--nav-pad)); }'), 'Grammar: the navigation\'s room on top, as the others since 0.9.9.9.9.5');
  assert.ok(block.includes('@media (min-width: 1400px) { #quizzes .qz-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }'));
  assert.ok(block.includes('body.has-nav #history { max-width: calc(1180px + var(--nav-pad)); }') && block.includes('body.has-nav .inbox-screen { max-width: calc(1500px + var(--nav-pad)); }'));
  assert.ok(!block.includes('.gr-lesson {') && block.includes('#grammarList > .sub { max-width: 92ch; }'), 'a lesson as wide as the list, under its title; the text a comfortable width');
});

test('0.9.9.9.9.8 (round 13) the chess Game review: analysing first, the marks on the board, the counts lead to their moves', () => {
  const r = src('src/client/chessreview.ts'), c = src('src/client/chess.ts'), css = src('public/style.css'), i18n = src('src/client/i18n.ts');
  // nothing of the results until every move is judged (and the animation at least 1.4 s)
  assert.ok(r.includes('const MIN_ANALYSE_MS = 1400;') && r.includes('const ready = done >= total && !!review && left <= 0;'));
  assert.ok(r.includes("panel!.replaceChildren(head, analysingCard(pct));") && r.includes("dlg.querySelectorAll('#chessReplayMoves .crv-mark').forEach((x) => x.remove());"), 'only the animation while it works');
  assert.ok(r.includes('if (fresh) countUp(acc, r.accuracy[c]);'), 'the accuracy counts up once');
  // the mark on the corner of the square the piece went to
  assert.ok(r.includes("const [x, y] = square(uci[at - 1].slice(2, 4), hooks.flipped);") && css.includes('.crv-badge { position: absolute; z-index: 4; left: calc((var(--bx) + 1) * 12.5%); top: calc(var(--by) * 12.5%);'));
  // the counts: the first of the kind, then the next each press, round again
  assert.ok(r.includes("const idx = cycle && cycle.key === key && hooks.at() === list[cycle.idx] + 1 ? (cycle.idx + 1) % list.length : 0;") && r.includes('hooks.go(list[idx] + 1);'));
  assert.ok(r.includes("const list = review.moves.map((mv, j) => (mv.mover === c && mv.cls === k ? j : -1)).filter((j) => j >= 0);"), 'that side\'s moves of that kind');
  assert.ok(c.includes('go: (i) => { stop(); at = Math.max(0, Math.min(r.moves.length, i)); show(); }'));
  assert.ok(css.includes('button.crv-cnt { margin: 0; padding: 2px 8px;'), 'a button that looks like the chip');
  for (const k of ['Analysing your game…', 'Checking every move - the results come when all are done.', 'press to see the first, again for the next', 'press to see it']) assert.ok(i18n.includes(`"${k}":`), k);
});

test('0.9.9.9.9.8 (round 13) What\'s new tells it, in English and Russian', () => {
  const w = src('src/client/whatsnew.ts');
  assert.ok(w.includes('High graphics, smooth for real:') && w.includes('Высокое качество графики — теперь по-настоящему плавно:'));
  assert.ok(w.includes('Song lyrics no longer lag:') && w.includes('Слова песен больше не тормозят:'));
  assert.ok(w.includes('Kanji chess Game review: the analysing comes first') && w.includes('Разбор партии в шахматах кандзи: сначала идёт анализ'));
});

// ── 0.9.9.9.9.8 (round 14) ──
test('0.9.9.9.9.8 (round 14) Combo pose preview: from one pose to another it moves, through standing, as from Standing', () => {
  const a = src('src/client/arena3d.ts');
  // a pose held: the new one waits (it used to swap at full strength — a snap)
  assert.ok(a.includes('if (p === f.pose) f.poseNext = undefined;\n      else if (f.pose !== \'none\' && f.poseK > 0.03) f.poseNext = p;\n      else { f.pose = p; f.poseNext = undefined; }'));
  assert.ok(a.includes("if (p === myPose) myPoseNext = null;\n        else if (myPose !== 'none' && myPoseK > 0.03) myPoseNext = p;"), 'the first-person corner too');
  // the old one eases out (quicker), then the new one comes in
  assert.ok(a.includes('if (f.poseNext !== undefined && f.poseK < 0.03) { f.pose = f.poseNext; f.poseNext = undefined; }'));
  assert.ok(a.includes("f.poseK += ((f.poseNext === undefined && f.flame && f.pose !== 'none' && fin?.winner !== key ? 1 : 0) - f.poseK) * Math.min(1, dt * (f.poseNext === undefined && fin?.winner !== key ? 3 : 7));"));
  assert.ok(a.includes('if (myPoseNext !== null && myPoseK < 0.03) { myPose = myPoseNext; myPoseNext = null; }') && a.includes('myPoseK = 0; myPoseNext = null;'));
});

test('0.9.9.9.9.8 (round 14) the streak flame at the top: moving, with its kanji, bigger', () => {
  const d = src('src/client/dailytasks.ts'), css = src('public/style.css');
  assert.ok(d.includes('const flame = streakFlame(p.streak ?? 0, all);') && !d.includes('streakFlame(p.streak ?? 0, true, true)'), 'the moving picture once the day is kept (round 18: before that the window\'s grey flame, not a still dying one)');
  assert.ok(d.includes("if (top.dataset.n !== key || !top.querySelector('.st-flame')) {"), 'made again only for a new day count (its fire not started over)');
  const block = css.slice(css.indexOf('/* (round 14, the owner: "the daily streak image in the top right is just image'));
  assert.ok(block.includes('.streak-top-btn .sf.st-flame { width: 84px; margin: -10px -20px -30px; }') && block.includes('.streak-top-btn .sf.st-flame .sf-k { display: block; }'));
});

// ── 0.9.9.9.9.8 (round 15) ─────────────────────────────────────────────────────────────────────────────────────────
test('0.9.9.9.9.8 (round 15) the streak flame at the top: its kanji kept on hover, level with Messages, on the main menu only', () => {
  const css = src('public/style.css');
  const block = css.slice(css.indexOf('/* (round 15, the owner: "when you hover on a daily streak flame the number kanji disappears'));
  assert.ok(block.includes('.streak-top-btn .sf.st-flame { width: 76px; margin: -20px -16px -12px; filter: none; transition: none; }'), 'centred on its place (it hung below it, over the friends bar)');
  assert.ok(block.includes('.streak-top-btn:is(:hover, :active) .sf.st-flame { transform: none; }') && block.includes('.streak-top-btn:hover .sf.st-flame .sf-img { transform: scale(1.1) rotate(-3deg); }'), 'the hover moves the picture only (the whole flame turned under its glow lost the kanji)');
  assert.ok(block.includes('.streak-top-btn .sf.st-flame .sf-img { filter: drop-shadow('), 'the glow on the picture');
  // the round-12 rule (battle, prep…) lost to the button's own display: inline-flex
  assert.ok(block.includes('body:not([data-screen="menu"]) .audio-ctl .streak-top-btn.settings-btn { display: none; }'), 'the main menu only');
  assert.ok(block.includes('body:not([data-screen="menu"]) .menu-veil { visibility: hidden; transition: opacity .6s, visibility 0s .6s; }'), 'the menu\'s blurred veil gone outside the menu');
});

test('0.9.9.9.9.8 (round 15) a match from the queue starts without its lobby flashing up', () => {
  const ui = src('src/client/ui.ts'), q = src('src/client/queue.ts'), m = src('src/client/main.ts');
  assert.ok(ui.includes('export const holdLobby = (ms: number) => { lobbyHoldUntil = ms > 0 ? Date.now() + ms : 0; clearTimeout(lobbyHoldTimer); };'));
  assert.ok(ui.includes("if (screen !== 'queue' && lobbyHoldUntil) holdLobby(0);"), 'the game up (or elsewhere): the hold ends');
  assert.ok(ui.includes("if (held > 0) { clearTimeout(lobbyHoldTimer); lobbyHoldTimer = window.setTimeout(() => { if (currentScreen() === 'queue') show('lobby'); }, held); }"), 'the lobby only if the game never came');
  assert.ok(q.includes("if (msg.state === 'matched') {\n    ui.holdLobby(6000);"), 'held from the moment the match is made');
  assert.ok(q.includes("if (ui.lobbyHeld() && !ui.$('qSearching').hidden) { searching = false; clearInterval(tick); showAiOffer(false); return; }"), '"Player found - Starting…" stays meanwhile');
  assert.ok(m.includes("pendingAi = { mode: m, level };\n  ui.holdLobby(8000);"), 'the AI game while you wait too');
});

test('0.9.9.9.9.8 (round 15) the Halo and Celestial blades without their rings', async () => {
  const sw = src('src/client/swords3d.ts');
  assert.ok(!sw.includes('TorusGeometry(0.16, 0.0035') && !sw.includes('ring2') && !/ring: '#/.test(sw), 'no halo rings');
  const { staffSvg } = await import('../src/client/art2d');
  assert.ok(!staffSvg('dragonfang').includes('stroke-width="1.1" opacity=".55"'), 'nor in 2D');
  assert.ok(Number(/const THUMBS_REV = (\d+);/.exec(src('src/client/study.ts'))![1]) >= 8, 'Customize\'s pictures made again');
  const p = src('src/shared/progress.ts');
  assert.ok(!p.includes('under a ring of light') && !p.includes('a halo and stars'), 'their descriptions say so');
});

test('0.9.9.9.9.8 (round 15) High graphics, the first battle: one kind of shader, the light count fixed, the canvas sized once', () => {
  const a = src('src/client/arena3d.ts'), look = src('src/client/arenalook.ts');
  // your hand hidden (a cinematic, a KO) took the gem's light out of the count: every lit shader built again for it
  assert.ok(a.includes('const gemLight = new THREE.PointLight(staff.color, 0.6, 4, 2);\n  scene.add(gemLight);') && !a.includes('staffGroup.add(gemLight)'), 'the gem\'s light in the scene, not in the hand');
  assert.ok(a.includes('if (fp.visible) { staffGroup.updateWorldMatrix(true, false); gemLight.position.set(0, gemAt, 0).applyMatrix4(staffGroup.matrixWorld); } else gemLight.intensity = 0;'), 'where the gem is, dark while the hand is hidden');
  assert.ok(a.includes('const gemWas = placeGemLight();') && a.includes('gemLight.intensity = gemWas;'), 'its own brightness back after the frame');
  // on High the battle is drawn through the glow only: the warm-up drew onto the screen (another kind) and compiled it too
  assert.ok(a.includes('const ways: Array<THREE.WebGLRenderTarget | null> = post ? [post.target] : [null];'));
  assert.equal((a.match(/drawFrame\(\)/g) ?? []).length, 4, 'its definition, the frame and the warm-up\'s two draws');
  assert.ok(!/warmUp\(\(\) => \{[\s\S]{0,300}renderer\.render\(scene, camera\)/.test(a), 'no draw straight onto the screen in the warm-up');
  // the battle's start set the zoom's pixel ratio, then the size: every buffer made twice (864×540, then 1440×900 again)
  assert.ok(a.includes('if (Math.floor(w * pr) !== had.x || Math.floor(h * pr) !== had.y) renderer.setDrawingBufferSize(w, h, pr);'));
  assert.ok(look.includes('composer.setPixelRatio(1); composer.setSize(size.x, size.y);') && look.includes("setSize(pw: number, ph: number) { const k = `${pw}x${ph}`; if (k === made) return; made = k; composer.setSize(pw, ph); },"), 'the glow in the canvas\'s pixels, made again only for new ones');
  assert.ok(a.includes('const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); post.setSize(sz.x, sz.y);'));
});

test('0.9.9.9.9.8 (round 15) Song lyrics: the music\'s recording waits while you sing; the songs\' own volume in Settings', () => {
  const a = src('src/client/audio.ts'), s = src('src/client/songs.ts'), m = src('src/client/main.ts'), html = src('public/index.html');
  assert.ok(a.includes("const goOn = () => { if (document.body.classList.contains('song-playing')) setTimeout(goOn, 500); else off.resume()"), 'the recording held while a song plays');
  assert.ok(html.includes('<label>Song lyrics volume <span id="songVolVal"></span><input id="songVol" type="range" min="0" max="100" step="1"></label>'));
  assert.ok(s.includes("const SONG_VOL = 'kw:songVol';") && s.includes('export function setSongVolume(v: number) {') && !s.includes('VOLUME'), 'saved; every song volume reads it');
  assert.ok(s.includes('if (player && !player.paused) player.volume = songVol;'), 'heard at once');
  assert.ok(m.includes('sv.oninput = () => { setSongVolume(Number(sv.value) / 100); show(); };') && m.includes('for (const r of [music, fx, vo, sv])'));
  assert.ok(src('src/client/i18n.ts').includes("'Song lyrics volume': 'Громкость песен',"));
});

test('0.9.9.9.9.8 (round 15) What\'s new', () => {
  const w = src('src/client/whatsnew.ts');
  for (const k of ['keeps its kanji when you point at it', "the room's lobby no longer flashes up first", 'no longer have the spinning rings', 'less than half as many shaders', 'now waits while you sing', 'a Song lyrics volume']) assert.ok(w.includes(k), k);
  for (const k of ['иероглифы больше не пропадают при наведении', 'лобби комнаты больше не мелькает', 'вращающихся колец', 'меньше половины прежних шейдеров', 'ждёт, пока вы поёте', 'громкость песен']) assert.ok(w.includes(k), k);
});

// ── 0.9.9.9.9.8 (round 16) ─────────────────────────────────────────────────────────────────────────────────────────
test('0.9.9.9.9.8 (round 16) Messages opened from a game: Back leads back into it, not to the menu', () => {
  const ib = src('src/client/inbox.ts'), sh = src('src/client/appshell.ts');
  assert.ok(ib.includes("const GAMES = new Set(['chess', 'clash', 'songs', 'results']);"));
  assert.ok(ib.includes('if (from && from !== \'inbox\') returnTo = LESSONS.has(from) || GAMES.has(from) ? from : null;'), 'where it was opened from is kept');
  assert.ok(ib.includes("returnTo === 'results' ? '← Back to the results' : returnTo && GAMES.has(returnTo) ? '← Back to the game'"), 'its Back says where it goes');
  // Kanji chess's game goes on while you are away (leaving it only stops watching); Song lyrics stops its song: its list
  assert.ok(ib.includes("if (!ui.isLobbyAside() && to === 'chess') { openChess(); return; }") && ib.includes("if (!ui.isLobbyAside() && to === 'songs') { openSongs(); return; }"));
  assert.ok(ib.includes("const LESSONS = new Set(['study', 'review', 'quiz', 'passage', 'quizzes', 'kana', 'kanaplay', 'daily', 'dict', 'grammar', 'gquiz']);"), 'the grammar lessons and quiz too');
  // a computer's Back (the mouse's, Alt+←): the chat's own Back is hidden there (the chat sits beside the list) — it left
  // Messages for nowhere; now it goes on to Messages' own Back
  assert.ok(sh.includes("if (scr === 'inbox' && chatBack && chatBack.getClientRects().length > 0) { chatBack.click(); return true; }"));
  const ru = src('src/client/i18n.ts');
  assert.ok(ru.includes("'← Back to the game': '← Назад к игре',") && ru.includes("'← Back to the results': '← Назад к результатам',"));
});

test('0.9.9.9.9.8 (round 16) Song lyrics: a line that ends after the next one starts keeps its end', async () => {
  const { SONGS, songTimeline, playable } = await import('../src/shared/songs');
  const s = SONGS.find(playable)!;
  const times = s.lines.map((_, i) => 10 + i * 4);
  const ends = s.lines.map((_, i) => 10 + i * 4 + 5); // each one a second into the next
  const tl = songTimeline({ ...s, times, ends, length: 10 + s.lines.length * 4 + 10 });
  assert.equal(tl[0].start, 10);
  assert.equal(tl[0].end, 15, 'kept past the next line\'s start (14): time to finish its words while the next is sung');
  assert.ok(tl[1].start < tl[0].end);
  const plain = songTimeline({ ...s, times, ends: undefined, length: 10 + s.lines.length * 4 + 10 });
  assert.equal(plain[0].end, 14, 'without its own end: until the next line, as before');
  const short = songTimeline({ ...s, times, ends: s.lines.map((_, i) => 10 + i * 4 + 2), length: 10 + s.lines.length * 4 + 10 });
  assert.equal(short[0].end, 12, 'an end before the next line: a gap (the waves) until it');
  const long = songTimeline({ ...s, times, ends: s.lines.map(() => 9999), length: 10 + s.lines.length * 4 + 10 });
  assert.ok(long.every((l) => l.end <= 10 + s.lines.length * 4 + 10), 'never past the song');
});

test('0.9.9.9.9.8 (round 16) an admin deletes the team\'s messages: a reply, and a message to everyone from every chat', async () => {
  const { MemoryStore, SUPPORT_ID } = await import('../src/server/db/Store');
  const { MessageService } = await import('../src/server/study/MessageService');
  const store = new MemoryStore();
  let now = Date.parse('2026-12-03T10:00:00Z');
  const messages = new MessageService(store, { deliver: () => {} }, () => now);
  const boss = (await store.findById((await store.create({ username: 'boss', passwordHash: 'x', role: 'admin' } as never)).id))!;
  const [ann, bob, cat] = await Promise.all(['ann', 'bob', 'cat'].map(async (n) => (await store.findById((await store.create({ username: n, passwordHash: 'x', role: 'user' } as never)).id))!));
  // a reply from the team: the admin deletes it; the player can't
  const reply = await messages.send(boss, ann.id, 'thanks for the report', true);
  await assert.rejects(messages.remove(ann, reply.id), /your own messages/);
  assert.ok((await messages.remove(boss, reply.id)).deleted);
  // a message to everyone: each player's copy, and the admin's own (in their chat with the team: it was "not yours")
  now += 120_000;
  assert.equal((await messages.broadcast(boss, 'servers down at 9')).sent, 4);
  const copies = (await store.messagesFromBetween(SUPPORT_ID, now - 1, now + 1)).filter((m) => m.text === 'servers down at 9');
  assert.equal(copies.length, 4);
  const own = copies.find((m) => m.toId === boss.id)!;
  await assert.rejects(messages.remove(bob, copies.find((m) => m.toId === bob.id)!.id), /your own messages/, 'a player can\'t');
  assert.ok((await messages.remove(boss, own.id)).deleted, 'deleted from the admin\'s own chat');
  const after = await Promise.all(copies.map((m) => store.message(m.id)));
  assert.ok(after.every((m) => m!.deleted && m!.text === ''), 'gone from every player\'s chat');
  // one reply is one message: another player's reply with the same words stays
  now += 120_000;
  const r1 = await messages.send(boss, ann.id, 'ok', true), r2 = await messages.send(boss, cat.id, 'ok', true);
  await messages.remove(boss, r1.id);
  assert.ok(!(await store.message(r2.id))!.deleted, 'two replies alike are not a message to everyone');
  const c = src('src/client/inbox.ts');
  assert.ok(c.includes('const teamMsg = (m: DmView) => isAdmin && m.from === SUPPORT && !openWith?.group;') && c.includes('(m.from === myId() || teamMsg(m) ||'), 'Delete in the admin\'s menu');
  assert.ok(src('src/server/db/PgStore.ts').includes('select * from kw_messages where from_id = ${fromId} and at between ${after} and ${before} order by at'));
  assert.ok(src('src/client/i18n.ts').includes("'It is deleted for everyone in the chat. A message to everyone is deleted for every player.': '"));
});

test('0.9.9.9.9.8 (round 16) the streak flame by your name, there every day: grey and slow until the day is kept', () => {
  const html = src('public/index.html'), d = src('src/client/dailytasks.ts'), css = src('public/style.css');
  const who = html.slice(html.indexOf('<div id="whoami"'), html.indexOf('<div id="profilePop"'));
  assert.ok(who.includes('<button id="streakTopBtn" class="streak-top-btn" type="button"'), 'in the name bar, not with Messages');
  assert.ok(!html.slice(html.indexOf('<div class="audio-ctl"'), html.indexOf('id="inboxBtn"')).includes('streakTopBtn'));
  assert.ok(d.includes("const key = `${p.streak ?? 0}${all ? ' lit' : ''}`;"), 'made again when it is lit');
  assert.ok(d.includes("${all ? '' : ` - ${tr('not kept today yet')}`}"), 'its name says so');
  assert.ok(css.includes('body:not([data-screen="menu"]) .whoami .streak-top-btn { display: none; }'), 'the main menu only');
  // (round 18, the owner: "the gray dying streak near the profile is weird, so maybe just use the orange window's gray streak")
  assert.ok(!css.includes('.streak-top-btn.dying') && !css.includes('stDying'), 'the dying flicker gone: the window\'s grey flame');
  assert.ok(src('src/client/i18n.ts').includes("'not kept today yet': 'сегодня ещё не сохранена',"));
});

test('0.9.9.9.9.8 (round 16) High graphics: the sky\'s reflections and the glow\'s last step ready before the battle; the sky kept', () => {
  const a = src('src/client/arena3d.ts'), look = src('src/client/arenalook.ts'), kit = src('src/client/arenas/kit.ts');
  // three.js turned a reflected sky into a cube (or its blur) inside the compile, after every shader it had sent: it waited for all of them
  assert.ok(a.includes('try { pmrem = new THREE.PMREMGenerator(renderer); pmrem.compileEquirectangularShader(); } catch { pmrem = null; }'));
  assert.ok(a.includes('function bakeEnvMaps(root: THREE.Object3D = scene) {') && a.includes('rt.fromEquirectangularTexture(renderer, src);') && a.includes('const rt = pmrem.fromEquirectangular(src);'));
  assert.ok(/try \{ bakeEnvMaps\(\); \} catch[^\n]*\n[\s\S]{0,1200}try \{ job = Promise\.all\(\[compileEvery\(\)\.job, compileGlow\(\)\]\); \}/.test(a), 'turned before the compile, which is all at once (a few at a time was slower)');
  assert.ok(!a.includes('compileSpread') && !a.includes('__kwSpread'), 'no test switches left in');
  assert.ok(a.includes('pmrem?.dispose(); pmrem = null;'));
  // the glow's last step set up on its first draw (a shader built again in the battle's first frame)
  assert.ok(look.includes('out._outputColorSpace = renderer.outputColorSpace; out._toneMapping = renderer.toneMapping;') && look.includes('out.material.defines = defs;'));
  // the arena built, a frame drawn, then the shaders sent: two shorter pauses, not one long one
  assert.ok(a.includes('await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 60); });\n      if (active || gen !== primeGen) return false;'));
  assert.ok(a.includes('try { if (prog.program) prog.getUniforms?.(); } catch'), 'each program\'s uniforms read as it\'s built, not all on the first frame');
  // the painted sky, clouds and sun or moon kept: an arena seen again skips 0.6 s
  assert.ok(kit.includes('const PAINTED_KEEP = 9;') && kit.includes("const key = paintKey('sky', th, W, o), had = keptPaint(key);") && kit.includes("paintKey('clouds', th, W, body)") && kit.includes("paintKey('body', kind, size, o)"));
  assert.ok(kit.includes('if (had) return { tex: finishTex(had.c), stars: had.stars ?? null };'), 'each arena its own texture of it (an arena lets its own go)');
});

test('0.9.9.9.9.8 (round 16) What\'s new', () => {
  const w = src('src/client/whatsnew.ts');
  for (const k of ['takes you back to the game', 'keeps its time', 'Admins can delete their own messages to players', 'beside your name at the top of the main menu', 'prepared before the shaders']) assert.ok(w.includes(k), k);
  for (const k of ['возвращает в игру', 'сохраняет своё время', 'Админы теперь могут удалять', 'рядом с вашим именем', 'готовится до шейдеров']) assert.ok(w.includes(k), k);
});

test('0.9.9.9.9.8 (round 17) Song lyrics: the wait counts from zero at each line, its first second free', async () => {
  const { waitCost, WAIT_FREE_S, songScore } = await import('../src/shared/songs');
  assert.equal(WAIT_FREE_S, 1);
  assert.equal(waitCost(0.9), 0); assert.equal(waitCost(1), 0); assert.ok(Math.abs(waitCost(2.5) - 1.5) < 1e-9);
  // late at every one of twelve lines, under a second each: still 100
  const waited = Array.from({ length: 12 }, () => waitCost(0.95)).reduce((a, b) => a + b, 0);
  assert.equal(songScore({ total: 40, right: 40, shown: 0, mistakes: 0, waitedS: waited }), 100);
  assert.equal(songScore({ total: 40, right: 40, shown: 0, mistakes: 0, waitedS: waitCost(3) }), 94, '3 s at one line: 2 s counted, 3 points each');
  const c = src('src/client/songs.ts');
  assert.ok(c.includes('const waitedAt = new Map<number, number>();') && c.includes('return (waitCost((had + cur) / 1000) - waitCost(had / 1000)) * 1000;'), 'each line its own wait, a second free (a line waited for twice adds up)');
  assert.ok(c.includes('const waited = waitedMs + waitAdds();') && c.includes('waitedAt.clear();'), 'the live score counts it the same way; a new song starts clean');
  assert.ok(c.includes("'the time the song waited for you, past the first second at each line - 3 points a second, at most 40 (on Hard 1 point, at most 20)'"));
  assert.ok(src('src/client/i18n.ts').includes('сверх первой секунды на каждой строке'));
});

test('0.9.9.9.9.8 (round 17) Quizzes: the pass rate (7/10 for all), the passes and fails; plays from before counted when it is known', async () => {
  const { addPlay, passFail, isPass, cleanRecord, mergeRecord, PASS_SHARE } = await import('../src/shared/quizstats');
  assert.equal(PASS_SHARE, 0.7);
  assert.ok(isPass(7, 10) && isPass(14, 20) && !isPass(6, 10) && !isPass(13, 20) && !isPass(0, 0));
  let r = addPlay(undefined, 8, 10, 0, 1); r = addPlay(r, 5, 10, 0, 2); r = addPlay(r, 10, 10, 0, 3);
  assert.deepEqual(passFail(r), { passes: 2, fails: 1, uncounted: 0, rate: 2 / 3 });
  // a record from before: its best under 7/10, so every play failed; a best of 7/10 or more says nothing of the others
  const old = { best: 6, bestOf: 10, last: 4, lastOf: 10, plays: 5, at: 1 };
  assert.deepEqual(passFail(old), { passes: 0, fails: 5, uncounted: 0, rate: 0 });
  const oldGood = { best: 9, bestOf: 10, last: 4, lastOf: 10, plays: 5, at: 1 };
  assert.deepEqual(passFail(oldGood), { passes: 0, fails: 0, uncounted: 5, rate: null });
  const next = addPlay(oldGood, 7, 10, 0, 2);
  assert.deepEqual(passFail(next), { passes: 1, fails: 0, uncounted: 5, rate: 1 }, 'counted from now on');
  assert.deepEqual(passFail(addPlay(old, 9, 10, 0, 2)), { passes: 1, fails: 5, uncounted: 0, rate: 1 / 6 });
  // a device's record is checked; two devices' records add up
  assert.equal(cleanRecord({ ...r, passes: 9, fails: 9 })?.passes, undefined, 'more than were played: dropped');
  assert.equal(cleanRecord(r)?.passes, 2);
  const m = mergeRecord(r, old)!;
  assert.equal(m.plays, 8); assert.deepEqual(passFail(m), { passes: 2, fails: 6, uncounted: 0, rate: 0.25 });
  const ui = src('src/client/quizzesui.ts');
  assert.ok(ui.includes("ring.append(mk('i', '', pct === null ? '-' : `${pct}%`));") && ui.includes("ring.title = tr(kind === 'passage' ? 'Pass rate: 4/8 or better' : 'Pass rate: 7/10 or better');") /* (0.9.9.9.9.9 round 4: a passage at 4/8) */, 'the ring is the pass rate');
  assert.ok(ui.includes("pass.append(mk('b', '', String(pf.passes)), mk('small', '', tr('Passed')));") && ui.includes("fail.append(mk('b', '', String(pf.fails)), mk('small', '', tr('Failed')));"));
  assert.ok(ui.includes("tr('Earlier plays not in the pass rate')"));
  const html = src('public/index.html');
  assert.equal(html.split('<li>Pass: 7 / 10</li>').length - 1, 3, 'every quiz card says 7/10 (0.9.9.9.9.9 round 4: the reading passage 4/8)'); assert.ok(!html.includes('<li>Pass: half right</li>'));
  const css = src('public/style.css');
  assert.ok(css.includes('.qz-stats .qs-tally') && css.includes('.qs-pass') && css.includes('.qs-fail'));
  const i18n = src('src/client/i18n.ts');
  for (const k of ['"Failed": "Не пройдено"', '"Pass rate: 7/10 or better": "Доля пройденных: 7/10 или лучше"', '"Earlier plays not in the pass rate": "Прежние попытки вне доли пройденных"']) assert.ok(i18n.includes(k), k);
});

test('0.9.9.9.9.8 (round 17) the main menu\'s cards come in each at its place (they piled up, see-through, for a second)', () => {
  const c = src('src/client/menucarousel.ts');
  const deal = c.slice(c.indexOf('function dealIn() {'), c.indexOf('function enable() {'));
  assert.ok(deal.includes("for (const it of items) { it.getAnimations().forEach((x) => x.cancel()); it.style.transition = 'none'; }"), 'no slide fighting the deal');
  assert.ok(deal.includes('const from = d === 0 ? `translate(0px, 22px) ${t}` : `translate(${Math.sign(d) * 40}px, 0px) ${t}`;'), 'from its own place, not from behind the middle card');
  assert.ok(deal.includes("[{ transform: from, opacity: 0 }, { transform: `translate(0px, 0px) ${t}`, opacity: o }]") && deal.includes("fill: 'backwards'"));
  assert.ok(!deal.includes('translateY(60px) scale(.82)'));
});

test('0.9.9.9.9.8 (round 17) High graphics: fewer lights (the lanterns by the camera left out), a flash borrows one', () => {
  const a = src('src/client/arena3d.ts');
  assert.ok(a.includes('const NEAR_LANTERN_Z = 2;') && a.includes('const far = (l: Env[\'lights\'][number]) => !l.flicker || fromBlender(l.pos, env!.floor).z < NEAR_LANTERN_Z;'));
  assert.ok(a.includes('for (const l of lite ? env.lights.slice(0, 2) : env.lights.filter(far)) {'));
  assert.ok(a.includes('const l = envLights.find((x) => !x.userData.flicker) ?? flashLight;'), 'a steady arena light, not a new one (a new light rebuilds every lit shader)');
  assert.ok(a.includes('l.color.copy(flashHome.color); l.position.copy(flashHome.pos); l.intensity = flashHome.intensity; l.distance = flashHome.distance;'), 'put back after');
  assert.ok(a.includes('flashLight.visible = !env;'), 'the classic arena keeps its own');
  assert.ok(a.includes('if (flashing && performance.now() > flashUntil) flashEnd();'));
});

test('0.9.9.9.9.8 (round 17) the Castle arena: a castle worth the name', () => {
  const c = src('src/client/arenas/castle.ts');
  const castle = c.slice(c.indexOf('// ── the castles ──'), c.indexOf('// ── the battle round the arena ──'));
  assert.ok(!castle.includes('const pyramid = ('), 'no four-sided roofs on square towers');
  for (const k of ['const roundTower = (', 'const cone = (', 'const machi = (', 'const dormer = (', 'const gable = (', 'const wall = (', '// the gatehouse', '// the portcullis, half raised', '// the drawbridge, down', '// the keep', '// the stair tower', '// the hall', '// the chapel', "(its tracery)"]) assert.ok(castle.includes(k), k);
  assert.ok(castle.includes("vcMat({ surface: 'brick' })") && castle.includes("vcMat({ surface: 'tiles' })") && castle.includes("vcMat({ double: true, surface: 'planks' })"), 'the same materials');
  assert.ok(castle.includes('const SEG = lite ? 14 : 28;') && castle.includes('if (!lite) for (let s = 0.55;'), 'the light mode leaves out the small parts');
  assert.ok(castle.includes("const litShare = time === 'day' ? 0.3 : 0.8;"), 'by day most windows are dark glass');
  assert.ok(castle.includes("if (idx === 0) lights.push({ pos: W([sx, -6, 5.6]), color: TH.torch_col, intensity: 0.6, dist: 12, flicker: 0.3 });"), 'the gate torches\' lights as before (the light budget)');
  assert.ok(!castle.includes('R2.') && castle.includes('const RC = rand(71 + idx);'), 'its own dice: the battle round it stays where it was drawn');
  assert.ok(castle.includes('/** an arrow slit, its foot splayed'), 'not a cross (from afar they looked like graves)');
});

test('0.9.9.9.9.8 (round 17) the Castle arena\'s battle: every figure moves on the graphics card, one mesh', () => {
  const c = src('src/client/arenas/castle.ts');
  assert.ok(!c.includes('class Sil') && !c.includes('morphTargetInfluences![0] = ia'), 'the two-pose duels are gone');
  assert.ok(c.includes("g.setAttribute('kwRoot'") && c.includes("g.setAttribute('kwAnim'") && c.includes("g.setAttribute('kwPivot'"));
  assert.ok(c.includes("crowdMat.customProgramCacheKey = () => 'kwcrowd';") && c.includes('crowdMesh.frustumCulled = false;'));
  assert.ok(c.includes('crowdT.value = f / 30; // (seconds)'));
  // the shader: a bout drawn for each, the shield and a step back, a cry in the army, runners and riders over the ground
  for (const k of ['float who = h < 0.15 ? -1.0 : (h < 0.575 ? 0.0 : 1.0);', 'kwThrust = 0.6 * hit;', 'aShield = 0.8 * (smoothstep(0.25, 0.42, u) - smoothstep(0.65, 0.95, u));', 'kwSpin = 0.5 * sin(kwT * 0.21 + kwAnim.y * 3.0);', '1.3 * smoothstep(0.6, 0.95, sin(kwT * 0.31 + kwAnim.w * 40.0))', 'aFore = 0.6 * sin(w); aHind = 0.6 * sin(w + 1.7);', 'kwP.z += kwGround(f2.xy) - kwFeet.z;']) assert.ok(c.includes(k), k);
  // the ground in the shader is gh()'s
  const gh = c.slice(c.indexOf('const gh = (x: number, y: number) => {'), c.indexOf('const roadW'));
  assert.ok(gh.includes('clamp01((r - 12) / 10) * 0.35 * (Math.sin(x * 0.09) + Math.cos(y * 0.11) + 0.5 * Math.sin((x + y) * 0.19))') && gh.includes('clamp01((r - 60) / 60) * 3 * Math.sin(x * 0.05 + 1) * Math.cos(y * 0.04)') && gh.includes('sstep(22, 40,'));
  assert.ok(c.includes('float h = clamp((r - 12.0) / 10.0, 0.0, 1.0) * 0.35 * (sin(p.x * 0.09) + cos(p.y * 0.11) + 0.5 * sin((p.x + p.y) * 0.19));') && c.includes('h += clamp((r - 60.0) / 60.0, 0.0, 1.0) * 3.0 * sin(p.x * 0.05 + 1.0) * cos(p.y * 0.04);'));
  for (const k of ['// duels, three to a knot', '// the fallen', '// the army further out, in clumps', '// squads running round the field, riders galloping round it the other way']) assert.ok(c.includes(k), k);
});

test('0.9.9.9.9.8 (round 17) What\'s new', () => {
  const w = src('src/client/whatsnew.ts');
  for (const k of ["The Castle arena's castle is rebuilt", "The Castle arena's battle comes alive", 'the first second at every line costs nothing', 'the ring shows your pass rate', "The main menu's cards no longer pile up", 'fewer lights in the Castle']) assert.ok(w.includes(k), k);
  for (const k of ['Замок на арене «Замок» перестроен', 'Битва на арене «Замок» ожила', 'первая секунда на каждой строке ничего не стоит', 'кольцо показывает долю пройденных', 'Карточки главного меню больше не громоздятся', 'меньше источников света']) assert.ok(w.includes(k), k);
});

// ── 0.9.9.9.9.8 (round 18) ──
// (round 19: Pick's readings in kana became the Easy level's kanji — morae and readingChoices went, pickable takes a word's span)
import { SONGS as SONGS18, lineWords as lineWords18, pickable, pickHidden as pickHidden18, studyForms as studyForms18, wordKana, wordSpans, kanjiChoices, lookAlikes, type KanjiTable } from '../src/shared/songs';
import { katakanaToHiragana as kata18 } from '../src/shared/kana';
// (round 19: the build's own kanji table maker, a plain JavaScript script)
import { kanjiTable } from '../scripts/kanjitable.mjs';
import { sacrifice } from '../src/shared/chessreview';
import { BOOK_PLIES, openingOf } from '../src/shared/chessopenings';
import { findMove as find18 } from '../src/shared/chess';

/** a seeded random, so a test plays the same every time */
const seeded18 = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

test('0.9.9.9.9.8 (round 18) Song lyrics, Pick: the right reading sure from the line, the same words as Easy (round 19: the Easy level, chosen in kanji)', () => {
  // the right reading: the romaji, checked against the line's own furigana
  assert.equal(wordKana('ame'), 'あめ');
  assert.equal(wordKana('kiniro', '{金色|きんいろ}の{月|つき}が {照|て}らす{場所|ばしょ}で'), 'きんいろ', 'the romaji "kiniro" is きんいろ: an n before a vowel is tried as ん');
  assert.equal(wordKana('kizuite', 'お{願|ねが}い {私|わたし}に{気|き}づいてほしいな'), 'きづいて', "the line's づ where the romaji says zu");
  assert.equal(wordKana('ready', '{行|い}くぞ！ Ready, go!'), '', 'an English word is never a blank');
  assert.equal(wordKana('go', '{行|い}くぞ！ Ready, go!'), '');
  assert.ok(!pickable(wordSpans(['bureeki'], 'ブレーキなんて {今|いま}は いらない')[0]), 'a long ー sound is left out (round 19: and a word in kana)');
  // the same words as Medium (the old Easy), the same pace — on a line where every word is written with a kanji
  const l0 = SONGS18[0].lines[0], ws0 = lineWords18(l0), forms0 = studyForms18(SONGS18[0].words);
  if (wordSpans(ws0, l0.jp).every(pickable)) assert.deepEqual(pickHidden18(ws0, 'pick', false, seeded18(5), forms0, l0.jp), pickHidden18(ws0, 'easy', false, seeded18(5), forms0, l0.jp));
  assert.deepEqual(pickHidden18(['Ready,', 'go!', 'ima'], 'pick', false, seeded18(2), [], '{行|い}くぞ！ Ready, go! {今|いま}'), ['shown', 'shown', 'shown'], 'English never; the last word never (it is sung as the line ends)');
});

test('0.9.9.9.9.8 (round 18) Song lyrics, Pick: its own best and history on the server, watched too; picked by tap or 1-4; a wrong one shows the right one', async () => {
  const songs = new SongStore(new MemoryStore());
  const best = await songs.score('u1', 'shiroi-tegami', 'pick', 77, { right: 20, total: 23, typos: 2, waited: 1 });
  assert.equal(best['shiroi-tegami']?.pick, 77);
  assert.equal(best['shiroi-tegami']?.easy, undefined, 'apart from Easy');
  assert.equal((await songs.history('u1'))['shiroi-tegami'][0].mode, 'pick');
  assert.equal((await songs.score('u1', 'shiroi-tegami', 'nope', 99))['shiroi-tegami']?.pick, 77, 'an unknown mode is no score');
  const { cleanSongState } = await import('../src/server/SongHub');
  assert.equal(cleanSongState({ song: 'shiroi-tegami', mode: 'pick' }, (id) => id === 'shiroi-tegami')?.mode, 'pick', 'friends watch it as Pick');
  const c = src('src/client/songs.ts'), html = src('public/index.html'), css = src('public/style.css');
  assert.ok(c.includes("mistakes: mode === 'pick' ? 0 : mistakes"), 'a wrong reading costs as a word shown, not as a typo as well');
  assert.ok(c.includes("const unlocked = mode === 'easy' && score >= UNLOCK_SCORE"), 'only Easy opens Hard');
  assert.ok(c.includes("if (mode === 'pick') { el.classList.add('sw-q');"), 'a blank of one size: its letters would give a long vowel away');
  assert.ok(c.includes("const n = '1234'.indexOf(e.key);") && c.includes('b.onclick = () => pickReading(k);'));
  // (0.9.9.9.9.9: no more holding the four after a wrong pick — the next come at once, the picks listed beside: v099999.test.ts)
  assert.ok(!c.includes('PICK_HOLD_MS') && c.includes("bar.classList.add(ok ? 'flash-ok' : 'flash-bad');"));
  assert.ok(c.includes("if (mode === 'pick') { pickHint(i); return; }") && c.includes('pickGone = [li, i, ...wrong.slice(0, 2)];'), 'the hint takes two wrong readings away');
  // (round 19: Pick is the first of the three, Easy; then Medium, the old Easy; then Hard)
  assert.ok(html.includes('<button id="ssPick" type="button"') && html.indexOf('id="ssPick"') < html.indexOf('id="ssEasy"') && html.indexOf('id="ssEasy"') < html.indexOf('id="ssHard"'));
  assert.ok(html.includes('<div id="songChoices" class="song-choices" role="group" aria-label="Pick the kanji"></div>'));
  assert.ok(css.includes('.sp2.pick > .song-input { display: none; }') && css.includes('.sp2.watching > .song-choices { display: none !important; }'), 'no keyboard on a phone; nothing to press while watching');
  assert.ok(src('src/client/pagetours.ts').includes("{ sel: '#songChoices', title: 'Pick the kanji',"));
  const ru = src('src/client/i18n.ts');
  for (const k of ['"Wrong picks": "Неверные выборы",', '"Take away two wrong answers": "Убрать два неверных ответа",']) assert.ok(ru.includes(k), k);
});

test("0.9.9.9.9.8 (round 18) chess: a defended piece is no sacrifice (the owner's 22. Nd3); the opening by the position reached, shown in the game; Stockfish 19; the review from the start", () => {
  // the owner's game: after 21...Qb5, 22. Nd3 was "!! Brilliant" - the queen can take the knight, the c2 pawn takes her back
  const sac = (fen: string, uci: string) => { const p = fen12(fen), m = find18(p, uci); assert.ok(m, uci); return sacrifice(make12(p, m!), m!); };
  assert.equal(sac('b4rk1/p1r2ppp/2p1p3/1qQp4/1N1P4/P7/1PP2PPP/R3R1K1 w - - 0 22', 'b4d3'), false, 'defended by a pawn: no sacrifice');
  const g = chessReplay(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5', 'd7d5', 'e4d5', 'f6d5', 'g5f7']);
  assert.equal(sacrifice(g.positions[11], g.moves[10]), true, 'the Fried Liver: Nxf7, the king takes it');
  const t = chessReplay(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4']);
  assert.equal(sacrifice(t.positions[7], t.moves[6]), false, 'a pawn taken back: no sacrifice');
  // the opening: the Four Knights with d4, not the Van Geet the first move named
  const book = JSON.parse(src('public/chess-openings.json')) as OpeningBook;
  const fourUci = ['b1c3', 'b8c6', 'g1f3', 'g8f6', 'e2e4', 'e7e5', 'd2d4'], four = chessReplay(fourUci);
  assert.equal(openingOf(book, four.positions)?.name, 'Four Knights Game: Scotch Variation');
  assert.match(openingOf(book, chessReplay(['b1c3']).positions)?.name ?? '', /Van Geet/);
  const e4 = chessReplay(['e2e4']).positions[1];
  assert.equal(openingKey(e4), openingKey({ ...e4, ep: -1 }), 'a pawn that could be taken en passant by nothing: the same position');
  assert.ok(BOOK_PLIES >= 20);
  const an = four.positions.map((p) => analysePosition(p, 2, 120));
  const r = reviewGame(fourUci, an, book);
  assert.equal(r.opening?.name, 'Four Knights Game: Scotch Variation');
  assert.equal(r.moves[6].cls, 'book', 'd4 is in the book again');
  // shown in the game, above the moves
  const html = src('public/index.html'), ch = src('src/client/chess.ts');
  assert.ok(html.includes('<p id="chessOpening" class="chess-opening" hidden></p>') && html.indexOf('id="chessOpening"') < html.indexOf('id="chessMoves"'));
  assert.ok(ch.includes('openingSeen.op = openingOf(book, replay(uci).positions);') && ch.includes("box.replaceChildren(h('small', 'co-lbl', tr('Opening')), name, h('span', 'co-eco', op.eco));"));
  // Stockfish 19, unmodified, the 18 files gone
  assert.ok(src('src/client/stockfish.ts').includes("export const STOCKFISH_URL = '/stockfish/stockfish-19-lite-single.js';"));
  assert.ok(existsSync('public/stockfish/stockfish-19-lite-single.wasm') && !existsSync('public/stockfish/stockfish-18-lite-single.js') && !existsSync('public/stockfish/stockfish-18-lite-single.wasm'));
  assert.ok(src('public/stockfish/README.txt').includes('19.0.1') && src('src/client/chessreview.ts').includes("'Stockfish 19'"));
  // the review, once done, from the first move (it was left at the end)
  assert.ok(ch.includes('const ready = () => { if (at === 0 || at !== openedAt) return false; stop(); at = 0; show(); return true; };') && src('src/client/chessreview.ts').includes('if (hooks.ready?.()) return;'));
});

test("0.9.9.9.9.8 (round 18) the streak: no banner; the grey flame by your name opens the window with the best and the next flame; your name and Messages bigger; Back from Messages to the game", () => {
  const html = src('public/index.html'), d = src('src/client/dailytasks.ts'), css = src('public/style.css');
  assert.ok(!html.includes('id="tasksBtn"') && html.includes('id="tasksToday"'), 'the orange banner gone; today in the window');
  assert.ok(d.includes("const stats = [card('ts-best', streakFlame(best, best > 0), 'Best streak',") && d.includes("card('ts-next', streakFlame(at, true), 'Next flame', tr(nx.name)"), 'the best flame and the next one, pictured');
  assert.ok(d.includes("$('tasksToday').onclick = () => { const nx = last && todayNext(last); if (!nx) return; $<HTMLDialogElement>('tasksDialog').close();"), 'today, one tap away');
  assert.ok(src('src/client/tutorial.ts').includes("{ sel: '#streakTopBtn:not([hidden])', title: 'Daily streak',"), 'the tour shows the flame');
  assert.ok(css.includes('.ts-flame .tf-pic.sf { width: 86px; flex: none; margin-bottom: -2px; }'));
  // (the owner: "increase the main menu profille-nickname size and messages size … not to overlap with dictionary and friends list bar. on pc")
  assert.ok(css.includes('body[data-screen="menu"] .topbar .who-btn { gap: 10px; padding: 4px 18px 4px 4px; font-size: 1.12rem; }') && css.includes('body[data-screen="menu"] .audio-ctl .inbox-btn.settings-btn { width: 50px; height: 44px; }'));
  assert.ok(css.includes('@media (min-width: 901px) { .dict-rail, .friend-rail { top: 72px; } }'), 'the side tabs below the bar');
  // Back: the spare entries made while the page is touched (a browser skips untouched ones), two of them
  const a = src('src/client/appshell.ts');
  assert.ok(a.includes('const SPARES = 2;') && a.includes('userActivation?.isActive ?? true') && a.includes("for (const ev of ['pointerup', 'mousedown', 'keydown', 'touchend'])"));
  assert.ok(a.includes('if (guards) { dropping = guards; guards = 0; history.go(-dropping); }'), 'at the menu the spares left are stepped over: the next Back leaves');
});

test("0.9.9.9.9.8 (round 18) the kanji of the day: one for everyone on a day, none twice in 1000 days; under the menu's cards on a computer where it fits", async () => {
  const { kanjiOfDay, dayNumber, KANJI_DAY_POOL } = await import('../src/shared/kanjiday');
  const keys = Array.from({ length: 2026 }, (_, i) => `k${i}`);
  const seen = new Set<string>();
  for (let d = 20000; d < 20000 + KANJI_DAY_POOL; d++) seen.add(kanjiOfDay(keys, d));
  assert.equal(seen.size, KANJI_DAY_POOL, 'a thousand days, a thousand kanji');
  assert.ok([...seen].every((k) => Number(k.slice(1)) < KANJI_DAY_POOL), 'from the top of the list');
  assert.equal(kanjiOfDay(keys, 20500), kanjiOfDay(keys, 20500));
  assert.equal(kanjiOfDay([], 5), '');
  assert.equal(dayNumber(new Date(2026, 11, 4, 23, 59)), dayNumber(new Date(2026, 11, 4, 0, 1)), 'your own calendar day');
  assert.equal(dayNumber(new Date(2026, 11, 5, 0, 1)) - dayNumber(new Date(2026, 11, 4, 23, 59)), 1);
  assert.ok(src('public/index.html').includes('<div id="kanjiDay" class="kanji-day" hidden></div>'));
  const css = src('public/style.css');
  // (0.9.9.9.9.9 round 11: on a phone too, under the cards; written with the brush, its strokes revealed one by one)
  assert.ok(!css.includes('@media (max-width: 900px) { .kanji-day { display: none; } }'), 'a phone too');
  void css;
  const k = src('src/client/kanjiday.ts');
  assert.ok(k.includes('box.hidden = room < (phone() ? NEED_PHONE : NEED);'), 'only where there is room under the cards');
  assert.ok(k.includes("pathLength: 1, style: `animation-delay:${FIRST_MS + i * STEP_MS}ms;"), 'written stroke by stroke, in order');
  assert.ok(k.includes('sealBtn.onclick = open;') && k.includes('const open = () => void showKanji(ch);'), 'a tap opens its card');
  assert.ok(src('src/client/main.ts').includes('initKanjiDay();'));
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Kanji of the day": "Кандзи дня"', '"Learn it": "Изучить"']) assert.ok(ru.includes(s), s);
});

test("0.9.9.9.9.8 (round 18) What's new", () => {
  const w = src('src/client/whatsnew.ts');
  assert.ok(w.includes('the kanji of the day under the cards, written in light stroke by stroke') && w.includes('кандзи дня под карточками'));
  // (round 19: its Pick line now tells of the three levels)
  for (const k of ['Song lyrics has three levels: Easy, Medium and Hard', 'the orange tasks banner on the main menu is gone', 'your name and Messages are bigger', 'a protected piece is no longer taken for a sacrifice', "shows the opening's name during the game", 'runs on Stockfish 19', 'Back from a chat, then Back from the list of chats, returns to the game']) assert.ok(w.includes(k), k);
  for (const k of ['три уровня: «Легко», «Средне» и «Трудно»', 'оранжевая плашка с заданиями', 'ваше имя и «Сообщения» крупнее', 'защищённая фигура больше не считается жертвой', 'название дебюта прямо в партии', 'Stockfish 19', 'возвращают в игру']) assert.ok(w.includes(k), k);
});

// ── 0.9.9.9.9.8 (round 19) ──
test('0.9.9.9.9.8 (round 19) Song lyrics, Easy: the word read in red, its writing chosen from four kanji (look-alikes, none read the same)', () => {
  // (the table the game ships, made as the build makes it: CI runs the tests before the build)
  const t = kanjiTable(process.cwd()) as KanjiTable;
  // each romaji word found in the line as the line writes it
  const sp = wordSpans(['kiniro', 'no', 'tsuki', 'ga', 'terasu', 'basho', 'de'], '{金色|きんいろ}の{月|つき}が {照|て}らす{場所|ばしょ}で');
  assert.deepEqual(sp.map((s) => s && `${s.surface}:${s.reading}:${s.from}-${s.to}`), ['金色:きんいろ:0-2', 'の:の:2-3', '月:つき:3-4', 'が:が:4-5', '照らす:てらす:6-9', '場所:ばしょ:9-11', 'で:で:11-12']);
  assert.deepEqual(sp.map((s) => pickable(s)), [true, false, true, false, true, true, false], 'only a word written with a kanji is a blank');
  assert.deepEqual(wordSpans(['ki', 'mochi'], '{気持|きも}ち'), [null, null], 'never half of a word with a reading');
  // the look-alikes: a part shared (聞 / 間), it inside (雨 / 雪), a stroke apart (日 / 目); never one read the same (聞 / 聴: きく)
  assert.ok(lookAlikes('聞', t).includes('間') && lookAlikes('雨', t).includes('雪') && lookAlikes('日', t).includes('目') && lookAlikes('持', t)[0] === '待');
  assert.ok(!lookAlikes('聞', t).includes('聴'), '聴く is read きく too: both would be right');
  /** a kanji's readings as stems (as Pick reads kanji.json) */
  const heard = (k: string) => new Set([t[k]?.[2], t[k]?.[3]].flatMap((f) => (typeof f === 'string' ? f.split('、') : [])).map((r) => kata18(r.split('.')[0].replace(/-/g, '').trim())).filter(Boolean));
  // every blank of every song: four ways to write it, its own among them, the others one kanji changed for one read differently
  const rnd = seeded18(19);
  let blanks = 0;
  for (const s of SONGS18) {
    const forms = studyForms18(s.words);
    for (const l of s.lines) {
      const ws = lineWords18(l), st = pickHidden18(ws, 'pick', !!l.unsure, rnd, forms, l.jp), spans = wordSpans(ws, l.jp);
      ws.forEach((w, i) => {
        if (st[i] !== 'todo') return;
        blanks++;
        const span = spans[i];
        assert.ok(pickable(span), `${w}: written with a kanji`);
        const { choices, right } = kanjiChoices(span.surface, t, rnd);
        assert.equal(choices.length, 4, `${w}: four`); assert.equal(new Set(choices).size, 4, `${w}: four different`);
        assert.equal(choices[right], span.surface, `${w}: its own writing is there`);
        for (const c of choices) {
          if (c === span.surface) continue;
          const a = [...span.surface], b = [...c], diff = a.map((x, j) => (x === b[j] ? -1 : j)).filter((j) => j >= 0);
          assert.equal(a.length, b.length, `${c}: as long`); assert.equal(diff.length, 1, `${span.surface} / ${c}: one kanji changed`);
          const was = a[diff[0]], now = b[diff[0]];
          assert.ok(t[now], `${now} is a kanji of the list`);
          assert.ok(![...heard(now)].some((r) => heard(was).has(r)), `${was} / ${now}: not read the same way`);
        }
      });
    }
  }
  assert.ok(blanks > 300, `${blanks} blanks`);
  // the levels: Easy (choose), Medium (type about half), Hard; Medium opens Hard
  const c = src('src/client/songs.ts'), css = src('public/style.css'), html = src('public/index.html');
  assert.ok(c.includes("const modeName = (m: Mode) => tr(m === 'hard' ? 'Hard' : m === 'pick' ? 'Easy' : 'Medium');"));
  assert.ok(html.includes('<button id="ssPick" type="button" title="Choose how each hidden word is written: four kanji choices">Easy</button><button id="ssEasy" type="button" title="Type about half of the words">Medium</button>'));
  assert.ok(c.includes("tr('Score {n} on Medium to unlock Hard')") && c.includes("let selMode: Mode = 'pick';"), 'Easy picked to begin with');
  // the choices made from the line's own writing; the reading in red in the line and on the cover; an answer in kanji
  assert.ok(c.includes('kanjiChoices(sp.surface, kanjiTable ?? {}, Math.random)'));
  assert.ok(c.includes("for (const c of sp.reading) jpChars.push(h('i', 'jp-pick', c));") && c.includes("el.classList.add('sw-kj'); el.lang = 'ja'; el.textContent = sp.surface;"));
  assert.ok(css.includes('.sp-jp i.jp-pick { color: #ff5c6c;') && css.includes('.sp2.pick .sw.sw-q .sl { font-family: var(--jp, serif); color: #ff5c6c;'));
  // the kanji list fetched before the first Easy song starts, Sing busy meanwhile
  assert.ok(c.includes("if (m === 'pick' && !kanjiTable) {\n    prepping = true; $('ssSing').classList.add('busy');\n    try { kanjiTable = await loadKanji(); }"));
  const ru = src('src/client/i18n.ts');
  for (const k of ['"Medium": "Средне",', '"Pick the kanji": "Выберите кандзи",', '"Score {n} on Medium to unlock Hard": "Наберите {n} на «Средне», чтобы открыть «Трудно»",']) assert.ok(ru.includes(k), k);
});

test('0.9.9.9.9.8 (round 19) the main menu: the magic circle and the floating kanji off unless turned on in Settings', () => {
  const m = src('src/client/menuveil.ts'), css = src('public/style.css'), html = src('public/index.html');
  assert.ok(m.includes("const DECOR = { circle: 'kw:menuCircle', glyphs: 'kw:menuGlyphs' } as const;") && m.includes("return localStorage.getItem(DECOR[k]) === '1';"), 'off unless turned on');
  assert.ok(m.includes("document.body.classList.toggle('mv-circle-on', menuDecorOn('circle'));") && m.includes("document.body.classList.toggle('mv-glyphs-on', menuDecorOn('glyphs'));"));
  assert.ok(css.includes('body:not(.mv-circle-on) .menu-veil .mv-circle { display: none !important; }') && css.includes('body:not(.mv-glyphs-on) .menu-veil .mv-glyphs { display: none !important; }'), 'hidden, not removed');
  assert.ok(m.includes('<svg class="mv-circle"') && m.includes('<div class="mv-glyphs">'), 'still drawn');
  assert.ok(html.includes('<button id="menuCircleBtn" class="pill set-switch" type="button" aria-pressed="false" aria-label="Magic circle on the menu">Off</button>') && html.includes('<button id="menuGlyphsBtn" class="pill set-switch" type="button" aria-pressed="false" aria-label="Floating kanji on the menu">Off</button>'));
  assert.ok(src('src/client/main.ts').includes('initMenuDecorSettings(tr);'));
  const ru = src('src/client/i18n.ts');
  for (const k of ['"Magic circle on the menu": "Магический круг в меню",', '"Floating kanji on the menu": "Летающие кандзи в меню",']) assert.ok(ru.includes(k), k);
});

test("0.9.9.9.9.8 (round 19) a kanji's card (the kanji of the day's too) has + Add to…", () => {
  const k = src('src/client/kanjihelp.ts');
  const at = k.indexOf('export async function showKanji'), end = k.indexOf('\n}\n', at);
  // (0.9.9.9.9.9 round 9: a round + beside the ✕ that opens your decks, in place of the dropdown)
  assert.ok(at >= 0 && k.slice(at, end).includes('tools(wordHooks.addTo ? wordHooks.addTo(ch) : null, back)'), 'in the card');
  const d = src('src/client/decks.ts');
  assert.ok(d.includes('wordHooks.addTo = (w, id, entry) => addButton(w, id, entry);'));
  assert.ok(d.includes('`${hit.kanji} → ${label}`') && d.includes('hits.find((w) => w.kanji === word)'), 'the toast names the word that went in');
});

test('0.9.9.9.9.8 (round 19) the kanji on the lock screen: a live wallpaper (the day or ten of a deck), a still picture where the lock screen keeps its own; nothing dangerous asked for', () => {
  const man = src('mobile/android/app/src/main/AndroidManifest.xml'), J = 'mobile/android/app/src/main/java/com/kanjiwizards/app/';
  assert.ok(man.includes('<uses-permission android:name="android.permission.SET_WALLPAPER" />'), 'a normal permission, granted at install');
  assert.ok(man.includes('<uses-feature android:name="android.software.live_wallpaper" android:required="false" />'), 'phones without live wallpapers still install the app');
  assert.ok(man.includes('android:name=".KanjiWallpaper"') && man.includes('android:permission="android.permission.BIND_WALLPAPER"') && man.includes('android:resource="@xml/kanji_wallpaper"'));
  assert.ok(man.includes('<receiver android:name=".LockKanji$Refresh" android:exported="false">'));
  assert.ok(!man.includes('REQUEST_INSTALL_PACKAGES') && !man.includes('usesCleartextTraffic="true"'), 'no installer; plain http only in debug builds');
  assert.ok(src('mobile/android/app/src/debug/AndroidManifest.xml').includes('<application android:usesCleartextTraffic="true" />'));
  for (const f of ['res/xml/kanji_wallpaper.xml', 'res/values/strings.xml', 'res/values-ru/strings.xml']) assert.ok(existsSync(`mobile/android/app/src/main/${f}`), f);
  const w = src(`${J}KanjiWallpaper.java`), l = src(`${J}LockKanji.java`), a = src(`${J}MainActivity.java`);
  assert.ok(w.includes('public class KanjiWallpaper extends WallpaperService') && w.includes('public void onVisibilityChanged(boolean v)'), 'written when the screen comes on, then still');
  assert.ok(l.includes('static final long DECK_STEP_MS = 10 * 60_000L;') && l.includes('return day.get((int) Math.floorMod(now / DECK_STEP_MS, (long) day.size()));'), 'a deck: the next kanji every 10 minutes (0.9.9.9.9.9 round 8: of today\'s)');
  assert.ok(l.includes('static long localDay(long now) { return Math.floorDiv(now + TimeZone.getDefault().getOffset(now), 86_400_000L); }'));
  // the phone's day is the game's day (dayNumber, the kanji of the day's)
  for (const iso of ['2026-12-04T00:01:00', '2026-12-04T23:59:00', '2027-03-28T02:30:00']) {
    const d = new Date(iso);
    assert.equal(Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000), Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000), iso);
  }
  // the game cannot set a live wallpaper itself: it opens the phone's own screen with ours ready; a still picture it can
  assert.ok(l.includes('new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, component(ctx))'));
  assert.ok(l.includes('WallpaperManager.getInstance(ctx).setBitmap(bmp, null, true, WallpaperManager.FLAG_LOCK);') && l.includes('WallpaperManager.getInstance(ctx).clear(WallpaperManager.FLAG_LOCK);'), 'the lock screen only, and taken away again');
  for (const m of ['lockKanjiSave(String json)', 'lockKanjiState()', 'lockKanjiOpen()', 'lockKanjiChooser()', 'lockKanjiStill(boolean on)']) assert.ok(a.includes(m), m);
  const k = src('src/client/lockkanji.ts');
  assert.ok(k.includes('const DAYS = 30;') && k.includes('const DECK_KANJI = 10;'), 'a month of days ahead; ten of a deck');
  for (const s of ['Tap Set as wallpaper below. Your phone shows the kanji wallpaper.', 'Tap Set wallpaper (on some phones: Apply).', 'Choose Home screen and lock screen.']) assert.ok(k.includes(`'${s}'`), s);
  // (0.9.9.9.9.9: shown everywhere, with a note where it can't be used — v099999.test.ts)
  assert.ok(src('public/index.html').includes('<div id="lockKanjiRow" class="toggle-row lk-row" hidden><span class="lk-label">Kanji on your lock screen<small id="lockKanjiNote" hidden></small></span><button id="lockKanjiBtn" class="pill" type="button">Set up</button></div>'));
  assert.ok(src('src/client/main.ts').includes('initLockKanji();'));
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Kanji on your lock screen": "Кандзи на экране блокировки",', '"Choose Home screen and lock screen.": ']) assert.ok(ru.includes(s), s);
});

test("0.9.9.9.9.8 (round 19) What's new", () => {
  const w = src('src/client/whatsnew.ts');
  for (const k of ['Android app: a kanji on your lock screen', 'Every kanji\'s card, the kanji of the day\'s too, has + Add to…', 'the big magic circle behind the cards and the floating kanji are off']) assert.ok(w.includes(k), k);
  for (const k of ['Приложение для Android: кандзи на экране блокировки', 'есть «+ Добавить в…»', 'большой магический круг за карточками и летающие кандзи выключены']) assert.ok(w.includes(k), k);
});
