// 0.9.9.9.9.9: the new Android app (the kanji on the lock screen needs it, and Settings says so where it can't be used);
// Song lyrics: Easy's picks with no wait and listed beside the song, choices that fit, the background moving, each level's
// medal in the list, the preview from the cover only
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_NEEDS, VERSION } from '../src/shared/version';

const src = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('0.9.9.9.9.9 version and patch notes; older Android apps are told to update', () => {
  assert.equal(VERSION, '0.9.9.9.9.9');
  assert.equal(APP_NEEDS, '0.9.9.9.9.9', 'the lock-screen kanji is the app\'s own code: an older app shows "Update the app"');
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.indexOf("v: '0.9.9.9.9.9'") < wn.indexOf("v: '0.9.9.9.9.8'"), 'the newest first');
  for (const f of ['package.json', 'README.md']) assert.ok(src(f).includes('0.9.9.9.9.9'), f);
  const lock = JSON.parse(src('package-lock.json')) as { version: string; packages: Record<string, { version?: string }> };
  assert.equal(lock.version, '0.9.9.9.9.9'); assert.equal(lock.packages['']?.version, '0.9.9.9.9.9');
  for (const k of ['Settings now says where it works', 'a wrong pick no longer holds you up', 'long words no longer run into each other', 'the background moves again', "a song's medal in the list is your best on the level picked", 'the preview plays only when you tap a song\'s cover']) assert.ok(wn.includes(k), k);
  for (const k of ['теперь в настройках видно, где это работает', 'неверный выбор больше не задерживает', 'длинные слова больше не налезают друг на друга', 'фон снова движется', 'медаль песни в списке', 'отрывок играет, только когда вы нажимаете на обложку']) assert.ok(wn.includes(k), k);
});

test('0.9.9.9.9.9 Settings: the lock-screen row everywhere - "Android app only" on a computer, "Needs the newest app" in an older app', () => {
  const html = src('public/index.html'), k = src('src/client/lockkanji.ts');
  assert.ok(html.includes('<div id="lockKanjiRow" class="toggle-row lk-row" hidden><span class="lk-label">Kanji on your lock screen<small id="lockKanjiNote" hidden></small></span><button id="lockKanjiBtn" class="pill" type="button">Set up</button></div>'));
  const init = k.slice(k.indexOf('export function initLockKanji'));
  assert.ok(init.indexOf('row.hidden = false;') < init.indexOf('if (!lockKanjiAvailable()) {'), 'shown before it is known whether it can be used');
  assert.ok(init.includes("const oldApp = !!bridge() || /KanjiWizardsAndroid/.test(navigator.userAgent);"));
  assert.ok(init.includes("note.textContent = tr(oldApp ? 'Needs the newest app' : 'Android app only');") && init.includes("btn.textContent = tr(oldApp ? 'Update the app' : 'Get the app');"));
  assert.ok(init.includes("btn.onclick = () => document.getElementById('appBtn')?.click();"), 'through the menu\'s app button');
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Android app only": "Только в приложении для Android",', '"Needs the newest app": "Нужна новая версия приложения",', "'Update the app': 'Обновить приложение',", "'Get the app': 'Скачать приложение',"]) assert.ok(ru.includes(s), s);
});

test('0.9.9.9.9.9 Song lyrics, Easy: no wait after a wrong pick; "Your picks" beside the song (one line on a phone); choices that fit', () => {
  const c = src('src/client/songs.ts'), css = src('public/style.css'), html = src('public/index.html');
  // the next four at once
  assert.ok(!c.includes('pickHold') && !c.includes('PICK_HOLD_MS'), 'nothing holds the choices any more');
  const pr = c.slice(c.indexOf('function pickReading'), c.indexOf('function logPick'));
  assert.ok(pr.includes("bar.classList.add(ok ? 'flash-ok' : 'flash-bad');") && pr.includes('if (lineDone(li)) advance(); else draw();') && !pr.includes('disabled = true'));
  assert.ok(pr.includes("logPick(c.choices[c.right], s.spans[i]?.reading ?? '', ok ? '' : c.choices[k], ok && s.hinted[i]);"));
  // what was picked, listed
  assert.ok(html.includes('<div id="songPicks" class="sp-picks" aria-live="polite"><b class="spp-head">Your picks</b><ol id="songPickList" class="spp-list"></ol></div>') && html.indexOf('id="songPicks"') < html.indexOf('id="songChoices"'));
  assert.ok(c.includes("if (wrongPick) row.append(h('s', '', wrongPick,") && c.includes('while (list.childElementCount > 8) list.lastElementChild!.remove();'));
  assert.ok(c.includes("$('songPickList').replaceChildren(); $('songPicks').classList.remove('has');"), 'empty at each start');
  assert.ok(css.includes('.sp2.pick > .sp-picks { position: absolute; left: calc(100% + 16px); top: 0; width: 290px;') && css.includes('.spp-list li:not(:first-child) { display: none; }'), 'beside on a computer, one line on a phone');
  assert.ok(css.includes('.sp2.pick:not(.watching) > .sp-picks { display: block; }'), 'not while watching a friend');
  // the choices sized to their buttons
  assert.ok(c.includes("bar.style.setProperty('--len', String(len));") && c.includes("bar.classList.toggle('sc-long', len >= 5);"));
  assert.ok(css.includes('.sc-choice { container-type: inline-size; min-width: 0; }') && css.includes('.sc-choice b { font-size: min(1.75rem, calc(90cqi / var(--len, 3))); }') && css.includes('.sp2.pick > .song-choices.sc-long { grid-template-columns: repeat(2, minmax(0, 1fr)); }'));
  assert.ok(css.lastIndexOf('.sc-choice b { font-size: min(1.75rem') > css.lastIndexOf('.sc-choice b { font-size: 1.75rem; }'), 'after the old size, so it wins');
  // the wait on Easy asks for a pick
  assert.ok(c.includes("tr(m === 'pick' ? 'The song waits for you - pick the missing words' : 'The song waits for you - type the missing words')"));
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Your picks": "Ваши выборы",', '"The song waits for you - pick the missing words": "Песня ждёт вас — выберите пропущенные слова",']) assert.ok(ru.includes(s), s);
});

test('0.9.9.9.9.9 Song lyrics: the background moves on its page; each level\'s medal in the list; the preview from the cover only', () => {
  const c = src('src/client/songs.ts'), css = src('public/style.css');
  // the background (paused behind every other screen since 0.9.9.9.7.4)
  assert.ok(css.includes('body:not([data-screen="menu"]):not([data-screen="auth"]):not([data-screen="songs"]) :is(.art-stage, .art-stage *, .menu-veil, .menu-veil *) { animation-play-state: paused !important; }'));
  assert.ok(!css.includes('body:not([data-screen="menu"]):not([data-screen="auth"]) :is(.art-stage'), 'the old rule gone');
  // the medal: the level picked, not the hardest played
  assert.ok(!c.includes('my?.hard ?? my?.easy ?? my?.pick'));
  assert.ok(c.includes('const v = best[s.id]?.[selMode];') && c.includes('drawMedals(); // (0.9.9.9.9.9'), 'redrawn when the level changes (drawPicked runs on every change)');
  // the preview: the cover plays it, the name only picks the song
  const card = c.slice(c.indexOf('function songCard'), c.indexOf('/** pick a song'));
  assert.ok(card.includes("c.onclick = () => { if (selId !== s.id) pick(s.id, false); };"), 'the name: no preview');
  assert.ok(card.includes('cover.onclick = (e) => {') && card.includes('if (preview?.id === s.id) stopPreview(); else if (ready(s)) startPreview(s, cover);'));
  assert.ok(!c.includes('pick(nx.id, true)') && !c.includes('pick(s.id, true)'), 'the arrow keys pick without a preview too');
  assert.ok(c.includes('if (preview && preview.id !== id) stopPreview();'), 'another song picked: the preview stops');
  assert.ok(src("src/client/i18n.ts").includes('"Listen to the chorus": "Послушать припев",'), '(an older string, used again)');
});

// ── 0.9.9.9.9.9 round 2: the grammar lesson's final questions mixed, with why the other topic is wrong; Master Fumi's face
// in the chess Game review; the kanji as a widget; the lock screen painted for the time of day, its readings bigger ──
import { GRAMMAR_LESSONS, mixedOrder, pointOfChoice } from '../src/shared/grammarlessons';
import { replay as chessReplay2 } from '../src/shared/chess';
import { openingOf as openingOf2, type OpeningBook as OpeningBook2 } from '../src/shared/chessopenings';

test('0.9.9.9.9.9 round 2 grammar: the final questions mixed, never two of one topic in a row where it can be helped', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const l of GRAMMAR_LESSONS) {
    const items = l.points.flatMap((g) => g.questions.map((q) => ({ g, q })));
    const qs = mixedOrder(items, rnd);
    assert.equal(qs.length, items.length, `${l.id}: every question kept`);
    assert.deepEqual(new Set(qs), new Set(items), `${l.id}: the same questions`);
    // (a lesson of two topics with 3 questions each can always alternate; one topic alone can't)
    if (l.points.length >= 2) {
      const most = Math.max(...l.points.map((g) => g.questions.length)), rest = items.length - most;
      if (most <= rest + 1) assert.equal(qs.filter((x, k) => k > 0 && qs[k - 1].g === x.g).length, 0, `${l.id}: no two of one topic in a row`);
    }
  }
  const ui = src('src/client/grammarui.ts');
  assert.ok(ui.includes('qs: mixedOrder(items)') && ui.includes(': l.points.flatMap((g) => g.questions.map((q): QuizItem => {'), '(round 3: built as items, a drill or each topic\'s own)');
  assert.ok(!ui.includes('gr-qtopic'), 'the topic is not named before the answer (that gave it away)');
});

test('0.9.9.9.9.9 round 2 grammar: a wrong answer that is another topic of the lesson says which, with both rules side by side', () => {
  let found = 0;
  for (const l of GRAMMAR_LESSONS) for (const g of l.points) for (const q of g.questions) for (const o of q.options.slice(1)) {
    const p = pointOfChoice(o, g, l);
    if (!p) continue;
    found++;
    assert.notEqual(p, g, 'never the right topic itself');
    assert.ok(l.points.includes(p), 'only a topic of the same lesson');
  }
  assert.ok(found > 100, `many wrong answers are another topic of the lesson (${found})`);
  // the right answer is never "another topic"
  for (const l of GRAMMAR_LESSONS) for (const g of l.points) for (const q of g.questions) assert.equal(pointOfChoice(q.options[0], g, l), null);
  const ui = src('src/client/grammarui.ts');
  assert.ok(ui.includes('pointOf: (k) => pointOfChoice(options[k], g, l)') && ui.includes('const other = ok ? null : it.pointOf(k);'));
  assert.ok(ui.includes("${other ? ` ${o} ${tr('is another topic:')} ${patternName(other.pattern)}.` : ''}"), 'Fumi says it');
  assert.ok(ui.includes('why.replaceWith(whyEl(g, options[answer], ok ? null : o, other, it.why));'), 'and both rules show under the question');
  assert.ok(ui.includes("if (chosen !== null) box.append(row('gr-why-no', 'You chose', chosen, other));"));
  const css = src('public/style.css');
  assert.ok(css.includes('.gr-why-row.gr-why-no') && css.includes('.gr-why-row.gr-why-yes'), "(not .no/.yes: the page's .no paints text red)");
  const ru = src('src/client/i18n.ts');
  for (const s of ['"You chose": "Вы выбрали",', '"Here it is": "Здесь нужно",', '"The topic": "Тема",', '"is another topic:": "— это другая тема:",']) assert.ok(ru.includes(s), s);
});

test("0.9.9.9.9.9 round 2 chess: Master Fumi's face whole in the Game review (each portrait's own gradients); the opening named by the position", async () => {
  const { fumiBust } = await import('../src/client/fumibust');
  const a = fumiBust(), b = fumiBust();
  const ids = (s: string) => [...s.matchAll(/ id="(fu[A-Z][\w-]*)"/g)].map((m) => m[1]);
  assert.ok(ids(a).length >= 5);
  for (const id of ids(a)) { assert.ok(!ids(b).includes(id), `${id}: a second portrait has its own`); assert.ok(a.includes(`url(#${id})`), `${id} used by its own portrait`); }
  assert.ok(!/url\(#fu(Robe|Hat|Skin|Hair|Gold)\)/.test(a), 'no gradient left with the shared name');
  // (the owner asked if every game is the Van Geet: 1. Nc3 is, until the moves reach a named line)
  const book = JSON.parse(src('public/chess-openings.json')) as OpeningBook2;
  assert.match(openingOf2(book, chessReplay2(['b1c3']).positions)?.name ?? '', /Van Geet/);
  assert.match(openingOf2(book, chessReplay2(['b1c3', 'c7c6', 'g1f3', 'd7d5', 'e2e4']).positions)?.name ?? '', /Caro-Kann/);
  assert.match(openingOf2(book, chessReplay2(['b1c3', 'c7c5', 'e2e4']).positions)?.name ?? '', /Sicilian/);
});

test('0.9.9.9.9.9 round 2 Android: the kanji as a widget (home screen, and the lock screen where the phone allows it)', () => {
  const dir = 'mobile/android/app/src/main/';
  const man = src(dir + 'AndroidManifest.xml'), xml = src(dir + 'res/xml/kanji_widget.xml'), w = src(dir + 'java/com/kanjiwizards/app/KanjiWidget.java');
  assert.ok(man.includes('<receiver android:name=".KanjiWidget" android:label="@string/lock_kanji_widget" android:exported="false">') && man.includes('<meta-data android:name="android.appwidget.provider" android:resource="@xml/kanji_widget" />'));
  assert.ok(xml.includes('android:widgetCategory="home_screen|keyguard"') && xml.includes('android:initialKeyguardLayout="@layout/widget_kanji"'));
  assert.ok(w.includes('extends AppWidgetProvider') && w.includes('LockKanji.drawCard('), 'the same kanji, drawn as a card');
  assert.ok(w.includes('requestPinAppWidget'), 'the game adds it');
  const act = src(dir + 'java/com/kanjiwizards/app/MainActivity.java');
  assert.ok(act.includes('public boolean lockKanjiWidget() { return KanjiWidget.requestPin(MainActivity.this); }'));
  assert.ok(act.includes('LockKanji.changed(getApplicationContext());'), 'a new choice redraws the widgets');
  const k = src('src/client/lockkanji.ts');
  assert.ok(k.includes("widgetBox.hidden = typeof bridge()?.lockKanjiWidget !== 'function';"), 'only an app that has it');
  assert.ok(k.includes("tr(s?.widgets ? 'Add another widget' : 'Add the widget')"));
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Add the widget": "Добавить виджет",', '"Add another widget": "Добавить ещё виджет",']) assert.ok(ru.includes(s), s);
  for (const f of ['res/values/strings.xml', 'res/values-ru/strings.xml']) assert.ok(src(dir + f).includes('name="lock_kanji_widget"') && src(dir + f).includes('name="lock_kanji_widget_desc"'), f);
});

test('0.9.9.9.9.9 round 2 Android: the lock screen painted for the time of day (as the game), the readings bigger, the logo small', () => {
  const dir = 'mobile/android/app/src/main/', j = src(dir + 'java/com/kanjiwizards/app/LockKanji.java');
  assert.ok(j.includes('static final int DAY_FROM = 6, SUNSET_FROM = 17, NIGHT_FROM = 20;'));
  assert.ok(src('src/client/backgrounds.ts').includes('const DAY_FROM = 6, SUNSET_FROM = 17, NIGHT_FROM = 20;'), 'the same hours as the game');
  for (const t of ['day', 'sunset', 'night']) assert.ok(readFileSync(`${dir}res/drawable-nodpi/lock_bg_${t}.webp`).subarray(8, 12).toString() === 'WEBP', t);
  assert.ok(j.includes('"lock_bg_" + t, "lock_bg_night", "lock_bg_sunset", "lock_bg_day"'), 'another time\'s painting when one is missing');
  assert.ok(j.includes('{ 0, 1 }, { DAY_FROM, 0 }, { SUNSET_FROM, 0 }, { NIGHT_FROM, 0 }'), 'the still picture and the widgets change at each');
  // the readings: each on its own line, bigger than the 5.6 they were
  assert.ok(j.includes('pair(c, rus ? "он" : "on", it.on, cx, on, 8.2f * u, maxW, a, true);') && j.includes('pair(c, rus ? "кун" : "kun", it.kun, cx, kun, 8.2f * u, maxW, a, true);'));
  // lower, under the clock and a notification or two (the owner: "the clock and the messages would hide the kanji"), the
  // words keeping their size; the logo above the seal (low down it went behind the dock and the lock)
  assert.ok(j.includes('float u = Math.min(w * .62f, h * .32f) / 120f, S = Math.min(w * .55f, h * .27f), cx = w / 2f, cy = h * .55f, r = S / 2f;'));
  assert.ok(j.includes('float brandY = cy - r - 10 * u;') && j.includes('brand(c, logo, cx, brandY, u, w, a);'));
  assert.ok(src('CREDITS.md').includes('lock_bg_*.webp'));
  const wn = src('src/client/whatsnew.ts');
  for (const s of ['a painted fantasy valley behind the kanji', 'Kanji as a widget:', "a lesson's final questions are mixed", "Master Fumi's face"]) assert.ok(wn.includes(s), s);
  for (const s of ['нарисованная волшебная долина', 'Кандзи виджетом:', 'итоговые вопросы урока теперь перемешаны', 'лицо мастера Фуми']) assert.ok(wn.includes(s), s);
});

// ── 0.9.9.9.9.9 round 3: every grammar lesson's final questions asked with the same choices every time (the lesson's own
// forms), a why after each answer; Build the sentence with a sentence not shown yet, why it goes that way, a piece put
// between two placed ones; the quiz picked up where you left it; Finish once ──
import { buildOf, drillOf, drillLines, fitTiles, lessonById, quizSize } from '../src/shared/grammarlessons';
import { BUILD } from '../src/shared/grammarbuild';
import { GRAMMAR as GRAMMAR3, filledQuestion as filledQuestion3, grammarById as grammarById3, passMark as passMark3, plainJp as plainJp3 } from '../src/shared/grammar';
import { existsSync } from 'node:fs';
import { grammarClip } from '../src/shared/chesslines';

test('0.9.9.9.9.9 round 3 grammar: every lesson a drill - the same choices, the sentence says which, a why after each', () => {
  let n = 0;
  for (const l of GRAMMAR_LESSONS) {
    const d = drillOf(l);
    assert.ok(d, `${l.id} has a drill`);
    assert.equal(quizSize(l), d.questions.length);
    assert.equal(d.points.length, d.choices.length, l.id);
    assert.equal(new Set(d.choices).size, d.choices.length, `${l.id}: no choice twice`);
    assert.ok(d.choices.length >= 2 && d.choices.length <= 6, l.id);
    // as many per topic as the topic's own questions: passed the same way (the server counts all but one right)
    for (const g of l.points) {
      const k = d.questions.filter((q) => q.point === g.id).length;
      assert.equal(k, g.questions.length, `${l.id} ${g.id}`);
      assert.ok(passMark3(g) <= k);
    }
    for (const q of d.questions) {
      n++;
      assert.ok(grammarById3(q.point) && l.points.some((p) => p.id === q.point), q.jp);
      assert.equal((q.jp.match(/＿＿/g) ?? []).length, 1, q.jp);
      assert.ok(q.answer >= 0 && q.answer < d.choices.length, q.jp);
      // the choice's topic, when it is one (そうです is two)
      const p = d.points[q.answer];
      assert.ok(p === null || p === q.point, q.jp);
      assert.ok(q.en && q.why.en && /[а-яё]/i.test(q.ru) && /[а-яё]/i.test(q.why.ru), q.jp);
      assert.ok(!/\{[^|}]*\}/.test(q.jp), `${q.jp}: furigana is {kanji|reading}`);
    }
    // a choice with a topic is the answer somewhere (one without is a trap: 好きを)
    d.choices.forEach((c, k) => { if (d.points[k]) assert.ok(d.questions.some((q) => q.answer === k), `${l.id} ${c}`); });
  }
  assert.ok(n > 600, `${n} questions`);
  // そうです, ようです, みたいです, かもしれません: the clue is in the Japanese
  const l6 = lessonById('n4-l06')!, d6 = drillOf(l6)!;
  assert.deepEqual(d6.choices, ['そうです', 'ようです', 'みたいです', 'かもしれません']);
  for (const q of d6.questions) {
    const before = q.jp.slice(0, q.jp.indexOf('＿＿'));
    if (q.point === 'n4-sou-hear') assert.ok(before.endsWith('だ'), q.jp);
    if (q.point === 'n4-kamoshirenai') assert.ok(/もしか(したら|すると)/.test(q.jp), q.jp);
    if (q.answer === 1) assert.ok(/[のな]$/.test(before), q.jp);
    if (q.answer === 2) assert.ok(before.includes('まるで') && !/[のなだ]$/.test(before), q.jp);
  }
  // recorded, and in the word check
  for (const jp of drillLines()) assert.ok(existsSync(`public/${grammarClip(jp)}`), jp);
  assert.ok(src('scripts/voices.mts').includes('...drillLines()') && src('scripts/check-words.ts').includes('...drillLines()'));
  const ui = src('src/client/grammarui.ts');
  assert.ok(ui.includes('const drill = drillOf(l);') && ui.includes('trn.hidden = !!drill;'), 'the translation after the answer');
  assert.ok(ui.includes('why.replaceWith(whyEl(g, options[answer], ok ? null : o, other, it.why));') && ui.includes("if (note) box.append(h('p', 'gr-why-note', t(note)));"), 'a why after every answer');
  const ru = src('src/client/i18n.ts');
  for (const s of ['"The same choices every time - the sentence shows which one fits.": "Каждый раз одни и те же варианты — какой подходит, видно по предложению.",', '"Back to the questions": "Снова к вопросам",']) assert.ok(ru.includes(s), s);
});

test('0.9.9.9.9.9 round 3 grammar: Build the sentence - a sentence not shown yet, why it goes that way, a piece between two', () => {
  const norm = (s: string) => plainJp3(s).replace(/[。、！？!?\s「」]/g, '');
  assert.equal(Object.keys(BUILD).length, GRAMMAR3.length, 'every topic');
  for (const l of GRAMMAR_LESSONS) {
    const d = drillOf(l)!;
    const drillS = new Set(d.questions.map((q) => norm(q.jp.replace('＿＿', d.choices[q.answer]))));
    for (const g of l.points) {
      const b = buildOf(g);
      assert.ok(b, g.id);
      // not an example (they are right above it), not one of the lesson's final questions
      assert.ok(!g.examples.some((e) => norm(e.jp) === norm(b.jp)), `${g.id}: not an example`);
      assert.ok(!drillS.has(norm(b.jp)), `${g.id}: not a drill sentence`);
      assert.equal(b.jp, filledQuestion3(g.questions[BUILD[g.id][0]]));
      assert.ok(b.tiles.length >= 3 && b.tiles.length <= 8, `${g.id}: ${b.tiles.length} pieces`);
      assert.equal(b.tiles.join(''), b.jp, `${g.id}: the pieces make the sentence`);
      assert.ok(!/[A-Za-z]/.test(plainJp3(b.jp)), g.id);
      assert.ok(b.why.en.length > 10 && /[а-яё]/i.test(b.why.ru), `${g.id}: why`);
      assert.ok(existsSync(`public/${grammarClip(b.jp)}`), `${g.id}: recorded`);
    }
  }
  // a fixed phrase stays one piece; a long sentence comes down to 8, a short piece going back on its word
  assert.deepEqual(fitTiles(['ベルが', '鳴る', 'や否', 'や、', '生徒たち']), ['ベルが', '鳴る', 'や否や、', '生徒たち']);
  assert.deepEqual(fitTiles(['休み', 'とは', 'いえ、', '家で']), ['休み', 'とはいえ、', '家で']);
  assert.deepEqual(fitTiles(['部屋', 'に', '誰', 'か', 'います', 'か。', 'いいえ、', '誰', 'も', 'いません。']), ['部屋に', '誰か', 'います', 'か。', 'いいえ、', '誰', 'も', 'いません。']);
  const ui = src('src/client/grammarui.ts');
  assert.ok(ui.includes('const b = buildOf(g);') && !ui.includes('for (const [i, e] of g.examples.entries()) { const tl = tilesOf('), 'no longer the first example');
  assert.ok(ui.includes('placed.splice(caret, 0, i); caret++;') && ui.includes("b.onclick = () => { caret = k; paint(); };"), 'a piece goes where the lit slot is');
  assert.ok(ui.includes('typeText(said, `${line} ${task.why}`, guide);'), 'Master Fumi says why');
  const css = src('public/style.css');
  assert.ok(css.includes('.gr-gap.on::after {') && !/@media[^{]*prefers-reduced-motion/.test(css));
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Missed one? Tap between two pieces, then the piece.":', '"Put the next piece here":', '"Why it goes this way": "Почему именно так",']) assert.ok(ru.includes(s), s);
});

test('0.9.9.9.9.9 round 3 grammar: the final questions picked up where you left them; Finish only once, the result at once', () => {
  const ui = src('src/client/grammarui.ts');
  assert.ok(ui.includes('let unfinished: { id: string; qs: QuizItem[]; i: number; right: Map<string, number> } | null = null;'));
  assert.ok(ui.includes('const back = !fresh && unfinished?.id === l.id ? unfinished : null;'), 'the same lesson: picked up');
  assert.ok(ui.includes('st.i = i + 1; // (answered: coming back, the next one)'), 'an answered question is not asked again');
  assert.ok(ui.includes('retry.onclick = () => quiz(l, guide, said, true);'), 'Try again: from the start');
  assert.ok(ui.includes("`${tr('Back to the questions')} (${left.i + 1} / ${left.qs.length})`"), 'the button says where you were');
  // Finish: once; the result before the topics are saved
  assert.ok(ui.includes('go.onclick = () => { if (go.disabled) return; go.disabled = true; i++; next(); };'));
  const end = ui.slice(ui.indexOf('const end = async () => {'), ui.indexOf('  next();\n}', ui.indexOf('const end = async () => {')));
  assert.ok(end.includes('if (ended) return;'));
  assert.ok(end.indexOf('area.replaceChildren(res, rows, foot);') < end.indexOf('await api.passGrammar('), 'shown before the saving');
  // Master Fumi's bubble: a new line stops the one being typed (the longer one, finishing last, was left showing)
  const tg = src('src/client/tutorguide.ts');
  assert.ok(tg.includes('clearInterval(typing.get(p));') && tg.includes('typing.set(p, timer);'));
  const wn = src('src/client/whatsnew.ts');
  for (const s of ['the same ones every time', 'you come back to the same question with your score kept', 'Missed a piece? Tap between two pieces', 'каждый раз одни и те же', 'вы продолжите с того же вопроса', 'Пропустили часть? Нажмите между']) assert.ok(wn.includes(s), s);
});

test('0.9.9.9.9.9 round 3: Customize frames every weapon the same; no stand-in models showing while the real ones load; unused flames gone', () => {
  // each weapon measured as it's made and framed by its own height and middle (a sword came out a third smaller, up high)
  const sp = src('src/client/staffpreview.ts');
  assert.ok(sp.includes('measure(staff); // (before it goes on the tilted holder: its own upright size)'));
  assert.ok(sp.includes('fitH = box.max.y - box.min.y; fitMid = (box.max.y + box.min.y) / 2;'));
  assert.ok(sp.includes('const d = Math.max(fitH / 2 / 0.72 / tanH,') && sp.includes('camera.lookAt(0, fitMid, 0);'));
  // and the canvas is the stage's size (in the stage's grid it took its own picture's height: 784 px in a 250 px stage on a
  // phone), ending above the staff's colours when they show
  const css = src('public/style.css');
  assert.ok(css.includes('.cust-stage > .staff-canvas { position: absolute; inset: 0; }'));
  assert.ok(css.includes('.cust-stage:has(> .cust-swatches:not([hidden]):not(:empty)) > #staffCanvas { height: calc(100% - 70px); }'));
  assert.ok(!sp.includes('camera.position.set(0, 0.35, d); camera.lookAt(0, 0.3, 0);'), 'no longer the one fixed framing');
  // a fighter whose model is still on its way isn't shown (the shapes built in code stood in); shown when it's swapped in,
  // or as it is if the model can't load
  const a3 = src('src/client/arena3d.ts');
  assert.ok(a3.includes("const pending = key === 'boss' ? !dragon && !!sprite : !!model && !glb;") && a3.includes('group.visible = false;'));
  assert.ok(a3.includes('.then((ok) => { if (!ok) reveal(); });') && a3.includes('setTimeout(reveal, 10000);'));
  assert.equal(a3.split('f.group.visible = true; // (round 3: kept hidden while it was the stand-in)').length - 1, 2, 'the dragon and the characters');
  // and an arena built before the scanned rocks came: hidden till it's built again with them
  assert.ok(a3.includes('if (envPlain && (opts.preview || !active)) {') && a3.includes('shown.group.visible = false;'));
  // the five grey flames never shown (only the classic one is): gone, and not made again
  for (const s of ['arcane', 'blaze', 'hitodama', 'sparks', 'trident']) {
    for (const f of [`public/flames/lost-${s}.webp`, `public/flames/m/lost-${s}.webp`, `public/flames/s/lost-${s}.png`]) assert.ok(!existsSync(f), f);
  }
  assert.ok(existsSync('public/flames/lost-classic.webp') && existsSync('public/flames/m/lost-classic.webp') && existsSync('public/flames/s/lost-classic.png'));
  assert.ok(src('scripts/streak-flames.mjs').includes('/^(lost-classic)\\.png$/'));
});
