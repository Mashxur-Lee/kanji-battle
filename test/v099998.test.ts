// 0.9.9.9.9.8: Song lyrics (a first line that never moved on, Sing once, words to add and green when known, grammar
// levels and nine new lessons, Back from a lesson, the tours, the live score, watching a friend sing, invites kept out of
// games, 箱庭の炎 cut), the sword's hit along its wave, rain that costs less, one button shape, a smoother arm
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../src/shared/version';

const src = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('0.9.9.9.9.8 version and patch notes', () => {
  assert.equal(VERSION, '0.9.9.9.9.8');
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.indexOf("v: '0.9.9.9.9.8'") < wn.indexOf("v: '0.9.9.9.9.7'"), 'the newest first');
  for (const f of ['package.json', 'README.md']) assert.ok(src(f).includes('0.9.9.9.9.8'), f);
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
  assert.ok(src('src/client/fphands.ts').includes('function sleeveGeo(') && src('src/client/glbchars.ts').includes('function rimLight(m: THREE.MeshStandardMaterial)'));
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
  assert.ok(src('src/client/songs.ts').includes('pickHidden(words, m, !!l.unsure, Math.random, forms)'));
});

test('0.9.9.9.9.8 (round 3) the Japanese on the cover, plain, appearing as it is sung; a Restart button that asks once you have sung', () => {
  const html = src('public/index.html'), c = src('src/client/songs.ts'), css = src('public/style.css');
  assert.ok(html.includes('<p id="songJpStage" class="sp-jp" lang="ja"></p>') && html.includes('id="songRestart"'));
  assert.ok(!c.includes("jpLine(l.jp, 'sl-jp')"), 'no furigana line under the words any more');
  assert.ok(c.includes("jpChars = Array.from(parseLine(l.jp).map((x) => x.text).join('')).map((c) => h('i', '', c));"), 'plain text, a character at a time');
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
  assert.ok(a.includes("if (typeof off.suspend === 'function') for (let t = 2; t < end; t += 2) off.suspend(t).then(() => off.resume())"), 'paused every 2 s of music, resumed only by a page still here');
  assert.ok(api.includes("pushUnregister: (token: string) => fetch('/api/push', { method: 'DELETE', keepalive: true,"), 'the phone\'s token handed back even as the page reloads');
});

test('0.9.9.9.9.8 (round 5) the song menu: your scores before the words on a phone; Easy and Hard plays apart', () => {
  const c = src('src/client/songs.ts'), css = src('public/style.css');
  assert.ok(css.includes('@media (max-width: 980px) { .ss { grid-template-areas: "head" "right" "left" "mid" "foot"; } }'));
  assert.ok(c.includes('const plays = allPlays.filter((p) => p.mode === selMode);') && c.includes("h('h3', 'ssl-h', `${tr('History')} · ${modeName}`)"));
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
