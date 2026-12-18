// 0.9.9.9.9.9: the new Android app (the kanji on the lock screen needs it, and Settings says so where it can't be used);
// Song lyrics: Easy's picks with no wait and listed beside the song, choices that fit, the background moving, each level's
// medal in the list, the preview from the cover only
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import { checkObjects, objectsFrom, R2Bucket, signS3 } from '../src/server/objects';
import { MoveBox } from '../src/server/MoveBox';
import { addressShape, clientIp } from '../src/server/security';
import { RateLimiter } from '../src/server/router';
import { movedPage } from '../src/server/oldSite';
import { OLD_SITE, SITE } from '../src/shared/site';
import { dayWord } from '../src/shared/kanjiday';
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
  for (const k of ['Settings now says where it works', 'a wrong pick no longer holds you up', 'long words no longer run into each other', 'the background moves again', "a song's result in the list is your best on the level picked", 'the preview plays only when you tap a song\'s cover']) assert.ok(wn.includes(k), k);
  for (const k of ['теперь в настройках видно, где это работает', 'неверный выбор больше не задерживает', 'длинные слова больше не налезают друг на друга', 'фон снова движется', 'результат песни в списке', 'отрывок играет, только когда вы нажимаете на обложку']) assert.ok(wn.includes(k), k);
  // (round 13: the domain, the books and the rest; what it undid is no longer said: the intro's camera, the song that waits)
  for (const k of ['The game has its own address: kanjiwizards.me', 'Five spell books', 'the music never stops', 'У игры свой адрес: kanjiwizards.me', 'Пять книг заклинаний', 'музыка больше не останавливается']) assert.ok(wn.includes(k), k);
  const now = wn.slice(wn.indexOf("v: '0.9.9.9.9.9'"), wn.indexOf("v: '0.9.9.9.9.8'"));
  for (const k of ['the camera comes down from high above', 'When the song waits', 'камера спускается с высоты', 'Когда песня ждёт']) assert.ok(!now.includes(k), k);
  // (what the team may look at after a report is said wherever the game speaks of privacy)
  assert.ok(src('public/index.html').includes('and by our team if someone reports you') && src('src/client/i18n.ts').includes('а если на вас пожалуются, то и наша команда'));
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
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Your picks": "Ваши выборы",']) assert.ok(ru.includes(s), s);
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
  assert.ok(ui.includes('const whyBox = whyEl(g, options[answer], ok ? null : o, other, it.why);') && ui.includes('why.replaceWith(whyBox);'), 'and both rules show under the question'); // (round 4: and a link to the topic)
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
  // (round 6: r is the seal's own half height - a long word's seal is smaller)
  assert.ok(j.includes('float u = Math.min(w * .62f, h * .32f) / 120f, cx = w / 2f, cy = h * .55f, r = 60 * sealAt(w, h, it).u;'));
  assert.ok(j.includes('static Seal sealAt(int w, int h, Item it) { return fit(w / 2f, h * .55f, Math.min(w * .55f, h * .27f), w * .86f, it); }'));
  assert.ok(j.includes('float brandY = cy - r - 14 * u;') && j.includes('brand(c, logo, cx, brandY, u, w, a);'));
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
  assert.ok(ui.includes('const whyBox = whyEl(g, options[answer], ok ? null : o, other, it.why);') && ui.includes("if (note) box.append(h('p', 'gr-why-note', t(note)));"), 'a why after every answer');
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
  // (round 6: the slots between the pieces went - a piece is dragged to any place in the line, piecedrag.ts)
  assert.ok(ui.includes('if (at !== null) placed.splice(at, 0, i);'), 'a piece goes where it is dropped');
  assert.ok(ui.includes('typeText(said, `${line} ${task.why}`, guide);'), 'Master Fumi says why');
  const css = src('public/style.css');
  assert.ok(!/@media[^{]*prefers-reduced-motion/.test(css));
  const ru = src('src/client/i18n.ts');
  for (const s of ['"Why it goes this way": "Почему именно так",']) assert.ok(ru.includes(s), s);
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
  assert.ok(a3.includes('f.group.visible = true; // (round 3: kept hidden while it was the stand-in)') && a3.includes("f.group.visible = key !== 'self'; // (round 3: kept hidden while it was the stand-in)"), 'the dragon and the characters (round 12: but not you, waiting for the finisher)');
  // and an arena built before the scanned rocks came: hidden till it's built again with them
  assert.ok(a3.includes('if (envPlain && (opts.preview || !active)) {') && a3.includes('shown.group.visible = false;'));
  // the five grey flames never shown (only the classic one is): gone, and not made again
  for (const s of ['arcane', 'blaze', 'hitodama', 'sparks', 'trident']) {
    for (const f of [`public/flames/lost-${s}.webp`, `public/flames/m/lost-${s}.webp`, `public/flames/s/lost-${s}.png`]) assert.ok(!existsSync(f), f);
  }
  assert.ok(existsSync('public/flames/lost-classic.webp') && existsSync('public/flames/m/lost-classic.webp') && existsSync('public/flames/s/lost-classic.png'));
  assert.ok(src('scripts/streak-flames.mjs').includes('/^(lost-classic)\\.png$/'));
});

// ── 0.9.9.9.9.9 round 4, the owner's list: the reading passage at 4/8, the daily task's Go, grammar sentences of their own,
//    the topic after a grammar mistake, and the Moji goi quiz (was the JLPT quiz) with a usage question ──
import { addPlay as addPlay4, isPass as isPass4, passFail as passFail4, passShare, scoreScale } from '../src/shared/quizstats';
import { formQuestions as formQ4, particleQuestions as particleQ4, starQuestions as starQ4 } from '../src/shared/grammarquiz';
import { buildQuiz as buildQuiz4, usageQuestion, verbClass, wordMarkup } from '../src/shared/quiz';
import { exampleOf, VOCAB as VOCAB4 } from '../src/server/vocab';

test('0.9.9.9.9.9 round 4 reading passage: passes at 4/8, and its scores read out of 8', () => {
  assert.equal(passShare('passage'), 0.5); assert.equal(passShare('jlpt'), 0.7); assert.equal(passShare('grammar'), 0.7);
  assert.equal(scoreScale('passage'), 8); assert.equal(scoreScale('jlpt'), 10);
  assert.ok(isPass4(4, 8, passShare('passage')) && !isPass4(3, 8, passShare('passage')));
  // a record counted at 7/10: its 5/8 "fail" would pass now, so the old fails leave the pass rate
  const old = addPlay4(addPlay4(undefined, 8, 8, 0, 1), 5, 8, 0, 2);
  assert.deepEqual([old.passes, old.fails, old.mark], [1, 1, undefined]);
  assert.deepEqual(passFail4(old, 0.5), { passes: 1, fails: 0, uncounted: 1, rate: 1 });
  const now = addPlay4(old, 4, 8, 0, 3, 0.5);
  assert.deepEqual([now.passes, now.fails, now.mark], [2, 0, 0.5]);
  assert.ok(src('public/index.html').includes('<li>Pass: 4 / 8</li>'));
  assert.ok(src('src/client/quizzesui.ts').includes('const pf = passFail(r, passShare(kind)), of = scoreScale(kind);'));
  assert.ok(src('src/server/study/StudyService.ts').includes('passShare(kind)'), 'the server counts it the same way');
});

test("0.9.9.9.9.9 round 4 the daily streak task's Go for a quiz opens the Quizzes screen (to pick one), not a quiz", () => {
  const main = src('src/client/main.ts');
  assert.ok(main.includes("taskActions.quiz = () => ui.$('quizzesBtn').click();"));
  assert.ok(main.includes("taskActions.practice = () => ui.$('quizzesBtn').click();"));
});

test("0.9.9.9.9.9 round 4 grammar: the quiz's and the drills' sentences are never a lesson's examples", () => {
  const bare = (s: string) => plainJp3(s).replace(/[。！？!?]+$/, '');
  const examples = new Set(GRAMMAR3.flatMap((g) => g.examples.map((e) => bare(e.jp))));
  let n = 0;
  for (const lv of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) {
    for (const q of [...formQ4(lv, () => 0.5), ...particleQ4(lv, () => 0.5), ...starQ4(lv, () => 0.5)]) { n++; assert.ok(!examples.has(bare(q.full)), q.full); }
  }
  assert.ok(n > 1000, `the quiz still has plenty (${n})`);
  for (const l of GRAMMAR_LESSONS) {
    const d = drillOf(l);
    if (d) for (const q of d.questions) assert.ok(!examples.has(bare(q.jp.replace('＿＿', d.choices[q.answer]))), q.jp);
  }
  // nor the sentence "Build the sentence" uses
  for (const g of GRAMMAR3) { const b = BUILD[g.id]; if (b) assert.ok(!examples.has(bare(filledQuestion3(g.questions[b[0]]))), g.id); }
});

test('0.9.9.9.9.9 round 4 grammar quiz: a wrong answer names the topic, with a link to its lesson', () => {
  const gq = src('src/client/grammarquiz.ts');
  const map = /const PARTICLE_TOPIC[^{]*\{([^}]+)\}/.exec(gq)![1];
  const ids = [...map.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
  assert.ok(ids.length >= 13);
  for (const id of ids) assert.ok(grammarById3(id), `a particle's topic is a lesson topic: ${id}`);
  assert.ok(gq.includes('export function topicOf(q: GqQuestion): GrammarPoint | null {'));
  assert.ok(src('src/client/grammarui.ts').includes('read.onclick = () => openLesson(l, Math.max(0, l.points.indexOf(g)));'), 'and in a lesson\'s own questions');
  const ru = src('src/client/i18n.ts');
  for (const k of ['"The grammar": "Грамматика"', '"Open the lesson": "Открыть урок"', '"Read the topic": "Прочитать тему"']) assert.ok(ru.includes(k), k);
});

test('0.9.9.9.9.9 round 4 the Moji goi quiz: a usage question - four sentences, the word used right in one of them', () => {
  assert.equal(verbClass('食べる', 'たべる'), 'ichi'); assert.equal(verbClass('帰る', 'かえる'), 'gる'); assert.equal(verbClass('書く', 'かく'), 'gく');
  assert.equal(verbClass('気に入る', 'きにいる'), 'gる', 'a compound bends as its last verb');
  assert.equal(verbClass('持って行く', 'もっていく'), null); assert.equal(verbClass('勉強する', 'べんきょうする'), null);
  assert.equal(wordMarkup('届ける', 'とどける'), '[届|とど]ける');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const plain = (s: string) => s.replace(/\[([^\]|]+)\|[^\]]+\]/g, '$1');
  let made = 0;
  for (const v of VOCAB4.filter((x) => x.level === 'N5' && /^to /.test(x.meaning)).slice(0, 60)) {
    const q = usageQuestion({ id: v.id, kanji: v.kanji, reading: v.reading, meaning: v.meaning, level: v.level }, VOCAB4, exampleOf, rnd);
    if (!q) continue;
    made++;
    assert.equal(q.kind, 'usage'); assert.equal(q.choices.length, 4); assert.equal(new Set(q.choices).size, 4);
    assert.equal(q.choices[q.answer], exampleOf(v.id)![0], "the right one is the word's own sentence");
    assert.equal(q.ex?.en, exampleOf(v.id)![1], 'its translation shows after answering');
    for (const [i, c] of q.choices.entries()) {
      assert.ok(plain(/【([^】]+)】/.exec(c)![1]).startsWith(v.kanji.slice(0, -1)), `the word in every sentence: ${c}`);
      // a wrong one is another verb's sentence where a を, に or へ (not after an adverb, a time or kana) is wrong for this one
      if (i !== q.answer) assert.ok(/[一-鿿ァ-ヿ][をにへ]$/.test(plain(c.slice(0, c.indexOf('【')))), c);
    }
  }
  assert.ok(made > 30, `most N5 verbs get one (${made})`);
  // in a quiz: up to three, and no two share a wrong sentence
  const words = VOCAB4.filter((x) => x.level === 'N4' && /^to /.test(x.meaning)).slice(0, 10).map((v) => ({ id: v.id, kanji: v.kanji, reading: v.reading, meaning: v.meaning, level: v.level }));
  const us = buildQuiz4(words, VOCAB4, rnd, undefined, undefined, exampleOf).filter((q) => q.kind === 'usage');
  assert.ok(us.length >= 1 && us.length <= 3, `${us.length}`);
  const frames = us.flatMap((q) => q.choices.filter((_, i) => i !== q.answer).map((c) => c.replace(/【[^】]+】/, '【】')));
  assert.equal(new Set(frames).size, frames.length);
  assert.equal(buildQuiz4(words, VOCAB4, rnd).filter((q) => q.kind === 'usage').length, 0, 'none without the sentences');
  // the server and the offline app give it the sentences; the screen shows them
  assert.ok(src('src/server/study/StudyService.ts').includes('kanjiFacts, exampleOf);'));
  assert.ok(src('src/client/offline/vocab.ts').includes('export const exampleOf: ExampleOf = (id) => EXAMPLES?.get(id);'));
  const d = src('src/client/decks.ts');
  assert.ok(d.includes("usage: ['次のことばの使い方として最もよいものを選びなさい。', 'Choose the sentence that uses the word correctly.'],"));
  assert.ok(d.includes("$('quizChoices').classList.toggle('sentences', q.kind === 'usage');") && d.includes("q.kind === 'usage' ? q.answer + 1"));
});

test('0.9.9.9.9.9 round 4 the JLPT quiz is called the Moji goi quiz (文字・語彙) wherever it shows', () => {
  const html = src('public/index.html');
  assert.ok(html.includes('<h3>Moji goi quiz</h3>'));
  assert.ok(!html.replace(/<!--[\s\S]*?-->/g, '').includes('JLPT quiz'), 'the old name is gone from the page');
  assert.ok(src('src/server/Session.ts').includes("quiz: 'Taking a Moji goi quiz'"));
  assert.ok(src('src/client/pagetours.ts').includes("title: 'Moji goi quiz'"));
  assert.ok(!src('src/shared/achievements.ts').includes('JLPT quiz'));
  const ru = src('src/client/i18n.ts');
  for (const k of ["'Moji goi quiz': 'Тест модзи-гои',", "'Taking a Moji goi quiz': 'Проходит тест модзи-гои',", "'Choose the sentence that uses the word correctly.':"]) assert.ok(ru.includes(k), k);
});

test('0.9.9.9.9.9 round 4 lock screen: written quicker and smoother, the seal in the level\'s colour, a new kanji each time the screen turns on (if chosen)', () => {
  const J = 'mobile/android/app/src/main/java/com/kanjiwizards/app/';
  const l = src(`${J}LockKanji.java`), w = src(`${J}KanjiWallpaper.java`);
  // quicker: 150 ms before the first stroke, 70-170 ms a stroke, about 1.6 s at most for a kanji of many strokes
  assert.ok(l.includes('static final long FIRST_MS = 150;') && l.includes('static long stepMs(int strokes) { return Math.max(70, Math.min(170, 1600 / Math.max(1, strokes))); }'));
  const stepMs = (n: number) => Math.max(70, Math.min(170, Math.floor(1600 / Math.max(1, n))));
  for (const n of [1, 6, 12, 20]) assert.ok(150 + n * stepMs(n) <= 1800, `${n} strokes`);
  assert.ok(!l.includes('STEP_MS = 380'));
  // smoother: the still parts and the finished strokes kept as pictures, a frame on the graphics chip in step with the screen
  assert.ok(w.includes('implements Choreographer.FrameCallback') && w.includes('Choreographer.getInstance().postFrameCallback(this)'));
  assert.ok(w.includes('return holder.lockHardwareCanvas();') && w.includes('LockKanji.back(new Canvas(b), w, hgt, item, art, !live);'));
  assert.ok(w.includes('LockKanji.stroke(c, s.cx, s.cy, s.u, item.pts[inked], 1f, true);'), 'a finished stroke drawn once, with its blurred glow');
  assert.ok(w.includes('LockKanji.stroke(c, s.cx, s.cy, s.u, item.pts[done], ease(written - done), false);'), 'the one being written: no blur each frame');
  assert.ok(!w.includes('h.postDelayed(frame, 16)'));
  // the level's colour, as the game shows levels
  for (const [lv, c] of [['N5', '4FD1C5'], ['N4', '7FB2FF'], ['N3', 'C7A6FF'], ['N2', 'F2B866'], ['N1', 'FF6B81']]) assert.ok(l.includes(`case "${lv}": return 0xFF${c};`), lv);
  assert.ok(src('public/style.css').includes('.ssm-word.lv-n5 { --lv: #4fd1c5; } .ssm-word.lv-n4 { --lv: #7fb2ff; } .ssm-word.lv-n3 { --lv: #c7a6ff; } .ssm-word.lv-n2 { --lv: #f2b866; } .ssm-word.lv-n1 { --lv: #ff6b81; }'), 'the same colours');
  assert.ok(l.includes('int col = levelColor(it == null ? "" : it.level);') && l.includes('it.level = x.optString("level", "");'));
  // a new kanji each time the screen has been off: counted once, whichever wallpapers (home, lock) saw it go
  assert.ok(w.includes('new IntentFilter(Intent.ACTION_SCREEN_OFF)') && w.includes('LockKanji.screenOff(getApplicationContext());'));
  assert.ok(l.includes('if (t - lastOff < 2000) return;') && l.includes('p.edit().putLong("wakes", wakes).putLong("wakeDay", today).apply();')); // (round 5: counted per day)
  assert.ok(l.includes('static Item current(Context ctx, Data d, long now) {') && w.includes('item = LockKanji.current(app, data, now);'));
  assert.ok(l.includes('return rus ? "Из следующих дней" : "From the days ahead";'), 'the coming days\' kanji say so');
  // the game sends the levels and the choice
  const k = src('src/client/lockkanji.ts');
  assert.ok(k.includes("items: items.map((it, i) => ({ ...it, day: plan[i].day, level: lv.ofKanji([...it.ch].find((c) => HAN.test(c)) ?? it.ch) }))") /* (round 5: ten a day when it changes with the screen) */ && k.includes('level: lv.ofWord(w.vocabId) || lv.ofKanji(it.ch)'));
  // (round 7: the window's own "When it changes" - Each time the screen turns on)
  assert.ok(k.includes("turn: wake ? 'wake' : ''") && k.includes("choice('Each time the screen turns on', "));
  const ru = src('src/client/i18n.ts');
  for (const s of ['"A new kanji each time the screen turns on": "Новый кандзи при каждом включении экрана",', '"A new kanji each time your screen turns on - the kanji of the day first.":']) assert.ok(ru.includes(s), s);
});

import { patternFurigana as patternFurigana5 } from '../src/shared/grammar';
import { lessonOfPoint as lessonOfPoint5 } from '../src/shared/grammarlessons';
import { GRAMMAR_LESSONS as SAGE_AT } from '../src/shared/achievements';
import { dictionaryEndings as dictionaryEndings5, EXTRA_WORDS as EXTRA_WORDS5 } from '../src/shared/wordlookup';
import { spokenPattern as spokenPattern5 } from '../src/shared/chesslines';

test('0.9.9.9.9.9 round 4 grammar: the topics the JLPT asks often - the kinds of 限り and 32 more, each a whole lesson', () => {
  // (the owner: "there is no kagiri, that has a lot of types, and many more are missing")
  assert.equal(GRAMMAR3.length, 331); // (round 6: 251 + 33 more; round 7: + 36 from the owner's books; round 8: + 11 from Minna no Nihongo)
  assert.equal(GRAMMAR_LESSONS.length, 106); // (round 6: 85 + 9; round 7: + 9; round 8: + 3)
  assert.equal(SAGE_AT, GRAMMAR3.length, 'Grammar Sage: every topic');
  const kagiri = ['n2-ni-kagiri', 'n2-ni-kagiru', 'n2-ni-kagitte', 'n2-to-wa-kagiranai'];
  assert.equal(new Set(kagiri.map((id) => lessonOfPoint5(id)?.id)).size, 1, 'the kinds of 限り: one lesson');
  assert.deepEqual(drillOf(lessonOfPoint5('n2-ni-kagiri')!)!.choices, ['に限り', 'に限る', 'に限って', 'とは限らない']);
  // (and the 限り topics that were lessons already, with を限りに at N1)
  for (const id of ['n2-kagiri', 'n2-kagiri-dewa', 'n3-ni-kagirazu', 'n1-kagiri-da', 'n1-o-kagiri-ni']) assert.ok(grammarById3(id), id);
  const added = ['n3-totan', 'n3-you-to-suru', 'n3-kakeru', 'n3-te-tamaranai', 'n3-wa-mochiron', 'n3-ni-kimatte-iru', 'n3-darake', 'n3-gimi', 'n3-kiru',
    'n3-kara-to-itte', 'n3-to-itte-mo', 'n3-dokoro-ka', ...kagiri, 'n2-ni-kakawarazu', 'n2-ni-mo-kakawarazu', 'n2-osore', 'n2-o-kikkake-ni', 'n2-o-tsuujite',
    'n2-o-chuushin-ni', 'n2-o-moto-ni', 'n2-te-irai', 'n2-amari', 'n2-kkonai', 'n1-wa-oroka', 'n1-sura', 'n1-taritomo', 'n1-o-kagiri-ni', 'n1-n-bakari', 'n1-de-are'];
  assert.equal(added.length, 32);
  for (const id of added) {
    const g = grammarById3(id)!;
    assert.ok(g && g.rules.length >= 2 && g.examples.length >= 2 && g.questions.length === 3, id);
    assert.ok(/[а-яё]/i.test(g.meaning.ru) && g.rules.every((r) => /[а-яё]/i.test(r.ru)) && g.examples.every((e) => /[а-яё]/i.test(e.ru)), `${id}: in Russian`);
    assert.ok(!/[一-鿿]/.test(patternFurigana5(g.pattern).replace(/\{[^}]*\}/g, '')), `${id}: furigana over the pattern`);
    assert.ok(BUILD[id] && buildOf(g), `${id}: Build the sentence`);
    assert.ok(drillOf(lessonOfPoint5(id)!)!.questions.filter((q) => q.point === id).length === 3, `${id}: three drill questions`);
  }
  // (the levels stay at no more than 25 lessons each - round 6: was 19, then 23; round 7: N3 25; the new lessons hold four topics each instead)
  for (const lv of ['N5', 'N4', 'N3', 'N2', 'N1']) assert.ok(GRAMMAR_LESSONS.filter((l) => l.level === lv).length <= 25, lv);
  // Fumi says 気味 as ぎみ; a tap on the grammar's verbs finds them (飲みかけ, 勝てっこない, 言わんばかり, 多すぎて)
  assert.equal(spokenPattern5('〜気味'), '{気味|ぎみ}');
  assert.ok(dictionaryEndings5('みかけの').includes('む') && dictionaryEndings5('てっこな').includes('つ') && dictionaryEndings5('わんばか').includes('う') && dictionaryEndings5('すぎて、').includes('い'));
  assert.ok(!EXTRA_WORDS5['飛|と'], 'no fixed word for every 飛 (it made 飛ぶ, 飛び出す look up as 飛びつく)');
  assert.ok(dictionaryEndings5('びつく').includes('ぶ'), '(飛びつく: 飛ぶ)');
  // in What's new
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.includes('"Grammar: 32 new topics in 10 new lessons') && wn.includes('"Грамматика: 32 новые темы в 10 новых уроках'));
});

test('0.9.9.9.9.9 round 4 lock screen: "A new kanji each time the screen turns on" shows only in an app that can do it', () => {
  // (an app made earlier with the same version number would ignore "wake", so the app says it can)
  assert.ok(src('mobile/android/app/src/main/java/com/kanjiwizards/app/MainActivity.java').includes('public boolean lockKanjiTurns() { return true; }'));
  const k = src('src/client/lockkanji.ts');
  assert.ok(k.includes("const turns = typeof bridge()?.lockKanjiTurns === 'function';") && k.includes('wakeB.disabled = !turns;') && k.includes("const wake = turns && p.turn === 'wake';"));
});

// ── round 5 ──
import { kanjiOfDay as kanjiOfDayR5, kanjiOfDayTen as kanjiOfDayTenR5 } from '../src/shared/kanjiday';
import { APP_BUILD_NEEDS as APP_BUILD_NEEDS_R5 } from '../src/shared/version';
import { reviewGame as reviewGameR5 } from '../src/shared/chessreview';
import { Lookup as LookupR5 } from '../src/server/handwriting/lookup';

test('0.9.9.9.9.9 round 5 the daily streak moment: at once when the last task is done, and once a day', () => {
  const t = src('src/client/dailytasks.ts'), m = src('src/client/main.ts');
  // (the daily challenge and a grammar lesson return no profile: it's fetched again at once, not on the way back to the menu)
  assert.ok(t.includes('export const tasksChanged = { cb: () => {} };') && m.includes('tasksChanged.cb = () => void refreshProfile();'));
  assert.ok(src('src/client/dailyui.ts').includes('    if (r.done) {\n      tasksChanged.cb();'), 'the daily challenge');
  assert.ok(/passGrammar[^\n]*\n    \}\n    tasksChanged\.cb\(\);/.test(src('src/client/grammarui.ts')), 'after a grammar lesson is passed');
  // (offline and back: the offline profile's tasks undone, then all done again - the day's moment kept per account)
  assert.ok(t.includes("const MOMENT = 'kb:streakMoment';") && t.includes('const moment = `${who}|${localDay()}`;'));
  assert.ok(t.includes('const justDone = wasAll === false && all && store.get(MOMENT) !== moment;') && t.includes('if (all) store.set(MOMENT, moment);'));
  assert.ok(m.includes("renderTasks(p, user?.id ?? '');"));
});

test('0.9.9.9.9.9 round 5 lock screen: ten kanji a day, the next each time the screen turns on; older builds of the app asked to update', () => {
  const keys = Array.from({ length: 1500 }, (_, i) => `k${i}`);
  const seen = new Set<string>();
  for (let d = 20000; d < 20100; d++) {
    const ten = kanjiOfDayTenR5(keys, d);
    assert.equal(ten.length, 10); assert.equal(new Set(ten).size, 10);
    assert.equal(ten[0], kanjiOfDayR5(keys, d), 'the kanji of the day first');
    for (const k of ten) { assert.ok(!seen.has(k), 'none twice in 100 days'); seen.add(k); }
  }
  assert.equal(seen.size, 1000, 'all of the thousand in 100 days');
  assert.deepEqual(kanjiOfDayTenR5(keys.slice(0, 4), 3).length, 4, '(fewer than ten known: each once)');
  const k = src('src/client/lockkanji.ts');
  // (round 7: as many a day as chosen - the kanji of the day, then the rest of that day's ten)
  assert.ok(k.includes("const dayKanji = (keys: string[], d: number, count: number) => (count > 1 ? kanjiOfDayTen(keys, d).slice(0, count) : [kanjiOfDay(keys, d)]);"));
  assert.ok(k.includes("days.flatMap((d) => dayKanji(keys, d, wake ? count : 1).map((ch) => ({ ch, day: d })))") && k.includes('const WAKE_DAYS = 16;'));
  assert.ok(k.includes('(p.v ?? 0) < PREF_V'), 'sent again once to an app that has the old days');
  const j = src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockKanji.java');
  assert.ok(j.includes('static java.util.List<Item> ofDay(Data d, long today) {') && j.includes('return day.get((int) Math.floorMod(wakes, (long) day.size()));'), "today's ten, in turn");
  assert.ok(j.includes('long wakes = p.getLong("wakeDay", -1) == today ? p.getLong("wakes", 0) + 1 : 1;'), 'counted per day');
  assert.ok(j.includes('return (rus ? "Кандзи на сегодня " : "Today\'s kanji ") + (k + 1) + "/" + day.size();'), 'the other nine say which they are');
  assert.ok(j.includes('if (day.size() == 1) {'), '(one a day from a game before it: the days ahead in turn, as before)');
  // (the APK is rebuilt on each merge with the same version number: the app says which build it is)
  assert.ok(src('mobile/android/app/src/main/java/com/kanjiwizards/app/MainActivity.java').includes(`public int appBuild() { return ${APP_BUILD_NEEDS_R5}; }`));
  const a = src('src/client/appshell.ts');
  assert.ok(a.includes('return (Number(kw.appBuild?.()) || 0) < APP_BUILD_NEEDS;') && a.includes('const behind = sameVersionBehind();') && a.includes('btn.onclick = () => updateApp();'));
  assert.ok(k.includes('oldApp.hidden = turns && !sameVersionBehind();') && k.includes('updB.onclick = () => updateApp();'), 'beside the choice too');
});

test('0.9.9.9.9.9 round 5 quizzes: bigger text', () => {
  const css = src('public/style.css'), at = css.lastIndexOf('"the texts in quizzes are small"');
  assert.ok(at > 0);
  const tail = css.slice(at);
  assert.ok(tail.includes('.quiz-choice { font-size: 1.35rem;') && tail.includes('.quiz-ask .ja { font-size: 1.3rem; }') && tail.includes('.quiz-prompt.long { font-size: 1.85rem; }'));
});

test('0.9.9.9.9.9 round 5 High graphics on phones: no frame held for a spark, a shader built once never waited on again', () => {
  const a = src('src/client/arena3d.ts');
  // (every spark was a new material: compiled alone, the frame held - with no parallel compiling, every frame of a combo)
  assert.ok(a.includes('const s = sparkSprite(!!o.solid), sm = s.material as THREE.SpriteMaterial;') && a.includes('if (p.life >= p.max) { sparkGone(p.sprite); particles.splice(i, 1); continue; }'));
  assert.ok(!a.includes('const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color,'), 'no new material for each spark');
  assert.ok(a.includes('if (p && !builtProgs.has(p)) progs.add(p);') && a.includes('if (!progs.size) return { ready: true, job: Promise.resolve() };') && a.includes('progs.delete(prog); builtProgs.add(prog);'));
  assert.ok(a.includes('else perfHeld++;') && a.includes('const held = perfHeld > perfFrames * 0.75;'), 'held frames count as slow ones');
});

test('0.9.9.9.9.9 round 5 the chess Game review marks blunders: a piece given away while the game is on, a blunder from 15, no Miss for your own', () => {
  const none = {}; // (an empty book: no move is Book)
  // White's first move "costs" 0 → -1.9 (16.8 of the winning chance): a Mistake before, a Blunder as on lichess
  let r = reviewGameR5(['e2e4', 'e7e5'], [{ scores: { d2d4: 0 } }, { scores: { e7e5: 190 } }, { scores: { g1f3: -190 } }], none);
  assert.equal(r.moves[0].cls, 'blunder');
  // a rook hung at -9.7 (to -21.7): 2.7 of the chance, it was Good - a piece given away is a blunder
  r = reviewGameR5(['e2e4', 'e7e5'], [{ scores: { d2d4: -970 } }, { scores: { e7e5: 2170 } }, { scores: { g1f3: -2170 } }], none);
  assert.equal(r.moves[0].cls, 'blunder');
  assert.ok(r.moves[0].accuracy < 55, 'and counts as one in the accuracy');
  // already lost (-25 to -29): not marked
  r = reviewGameR5(['e2e4', 'e7e5'], [{ scores: { d2d4: -2500 } }, { scores: { e7e5: 2900 } }, { scores: { g1f3: -2900 } }], none);
  assert.ok(!['blunder', 'mistake'].includes(r.moves[0].cls));
  // still clearly won after it (+15 to +6): not a blunder by the piece rule
  r = reviewGameR5(['e2e4', 'e7e5'], [{ scores: { d2d4: 1500 } }, { scores: { e7e5: -600 } }, { scores: { g1f3: 600 } }], none);
  assert.notEqual(r.moves[0].cls, 'blunder');
  const c = src('src/shared/chessreview.ts');
  assert.ok(c.includes("else if (lost < 15) cls = 'mistake';") && c.includes('wPlayed >= 100 - prevBest - 3) cls = \'miss\';'), 'a Miss only when not worse off than before their slip');
  assert.ok(c.includes('const weight = (i: number) => Math.min(12, Math.max(0.5,'), "lichess's weights in the accuracy");
});

test('0.9.9.9.9.9 round 5 the dictionary reads a drawing on the device, by shape and by strokes', () => {
  const refs = JSON.parse(src('data/kanji-patterns.json')) as Array<[string, number, Array<Array<[number, number]>>]>;
  const look = new LookupR5(refs);
  const byCh = new Map(refs.map((x) => [x[0], x[2]]));
  // drawn slanted and bigger, two strokes run together (the old matcher looked only at kanji with nearly as many strokes)
  const drawn = (ch: string) => {
    const s = byCh.get(ch)!.map((st) => st.map(([x, y]) => [Math.round(40 + 2 * x + 0.25 * y), Math.round(60 + 2 * y)] as [number, number]));
    return [s[0].concat(s[1]), ...s.slice(2)];
  };
  for (const ch of ['語', '書', '曜', '働', '飲', '鬱', '込']) {
    const top = look.find(drawn(ch), 12);
    assert.ok(top.slice(0, 3).includes(ch), `${ch}: ${top.join('')}`);
  }
  assert.ok(src('src/client/dictui.ts').includes('const chars = await lookupDrawing(strokes);'), 'no trip to the server after every stroke');
  assert.ok(src('src/client/handlookup.ts').includes("worker = new Worker('handworker.js');") && src('src/client/handlookup.ts').includes('return (await api.recognize(strokes)).chars;'), 'the server only if the worker fails');
  const b = src('scripts/build-client.mjs');
  assert.ok(b.includes("entryPoints: [r('src/client/handworker.ts')]") && b.includes("'/handworker.js'") && b.includes("'/kanji-patterns.json']"), 'built, and kept for offline use');
  assert.ok(src('src/server/index.ts').includes('(lookup ??= new Lookup(recognizer.refs, undefined, recognizer)).find(s, 12)'), 'the server reads it the same way');
});

test('0.9.9.9.9.9 round 5 in What\'s new', () => {
  const wn = src('src/client/whatsnew.ts');
  for (const s of ['"Daily streak: the moment', '"Quizzes: bigger text', '"High graphics on phones: smooth again.', '"Kanji chess Game review: blunders are marked.', '"Dictionary, draw a kanji:', "it's ten kanji a day", '"Ежедневная серия:', '"Тесты: текст крупнее', '"Высокая графика на телефонах', '"Разбор партии в кандзи-шахматах: зевки', '"Словарь, нарисовать кандзи', 'это десять кандзи в день']) assert.ok(wn.includes(s), s);
});

// ── round 6 ──
import { placeChildren as placeChildrenR6 } from '../src/client/keyed';
import { CHECK_PASS as CHECK_PASS_R6, CHECK_PER_LEVEL as CHECK_PER_LEVEL_R6, checkQuestions as checkQuestionsR6, placedLevel as placedLevelR6 } from '../src/shared/grammarcheck';
import { grammarHaystack as grammarHaystackR6, normSearch as normSearchR6 } from '../src/shared/grammarsearch';
import { PITCH as PITCH_R6, WORD_CELLS as WORD_CELLS_R6, fittedPoints as fittedPointsR6, shortMeaning as shortMeaningR6, wordShape as wordShapeR6 } from '../src/shared/lockword';
import { APP_BUILD_NEEDS as APP_BUILD_NEEDS_R6 } from '../src/shared/version';
import { GRAMMAR as GRAMMAR_R6, GRAMMAR_LEVELS as GRAMMAR_LEVELS_R6 } from '../src/shared/grammar';

/** a stand-in for a DOM box: just what placeChildren uses, and a count of what it did */
class FakeBox {
  kids: FakeNode[] = []; inserts = 0; removes = 0;
  get firstChild() { return this.kids[0] ?? null; }
  insertBefore(n: FakeNode, ref: FakeNode | null) { const i = this.kids.indexOf(n); if (i >= 0) this.kids.splice(i, 1); n.box = this; this.kids.splice(ref ? this.kids.indexOf(ref) : this.kids.length, 0, n); this.inserts++; return n; }
  removeChild(n: FakeNode) { this.kids.splice(this.kids.indexOf(n), 1); n.box = null; this.removes++; return n; }
}
class FakeNode { box: FakeBox | null = null; constructor(readonly id: string) {} get nextSibling(): FakeNode | null { const k = this.box!.kids; return k[k.indexOf(this) + 1] ?? null; } }
const placeR6 = (box: FakeBox, nodes: FakeNode[]) => placeChildrenR6(box as unknown as Node, nodes as unknown as Node[]);

test('0.9.9.9.9.9 round 6 chat: a message changed or added touches only itself (nothing disappears and comes back)', () => {
  const n = Object.fromEntries('abcdefgxy'.split('').map((c) => [c, new FakeNode(c)]));
  const box = new FakeBox();
  placeR6(box, [n.a, n.b, n.c, n.d, n.e]);
  assert.deepEqual(box.kids.map((k) => k.id), ['a', 'b', 'c', 'd', 'e']);
  box.inserts = box.removes = 0;
  placeR6(box, [n.a, n.b, n.x, n.d, n.e]); // (a reaction: c drawn again as x)
  assert.deepEqual(box.kids.map((k) => k.id), ['a', 'b', 'x', 'd', 'e']);
  assert.deepEqual([box.removes, box.inserts], [1, 1], 'only the changed one - the ones after it are not moved');
  box.inserts = box.removes = 0;
  placeR6(box, [n.a, n.b, n.x, n.d, n.e, n.f]); // (a message sent)
  assert.deepEqual([box.removes, box.inserts], [0, 1]);
  box.inserts = box.removes = 0;
  placeR6(box, [n.a, n.x, n.d, n.e, n.f]); // (one deleted)
  assert.deepEqual([box.removes, box.inserts], [1, 0]);
  placeR6(box, [n.f, n.a, n.y]);
  assert.deepEqual(box.kids.map((k) => k.id), ['f', 'a', 'y'], 'any new order comes out right');
  const inbox = src('src/client/inbox.ts');
  assert.ok(inbox.includes("import { renderKeyed, type KeyedCache } from './keyed';"));
  assert.ok(inbox.includes('const UNDO_MS = 5000;') && inbox.includes("ui.confirmBox(tr('Delete this message?')"), 'Delete asks, then 5 seconds to undo');
  for (const f of ['function deleteLater(m: DmView)', 'async function flushDelete()', 'function undoDelete()']) assert.ok(inbox.includes(f), f);
});

test('0.9.9.9.9.9 round 6 grammar: the level check places you, and the server keeps it', async () => {
  assert.equal(CHECK_PER_LEVEL_R6, 4); assert.equal(CHECK_PASS_R6, 3);
  assert.equal(placedLevelR6([4, 3, 2, 0, 0]), 'N3', 'stops at the first level with fewer than three right');
  assert.equal(placedLevelR6([1, 4, 4, 4, 4]), 'N5');
  assert.equal(placedLevelR6([4, 4, 4, 4, 4]), GRAMMAR_LEVELS_R6[GRAMMAR_LEVELS_R6.length - 1], 'all right: the last level');
  for (const l of GRAMMAR_LEVELS_R6) {
    const qs = checkQuestionsR6(l);
    if (!GRAMMAR_R6.some((g) => g.level === l && g.questions.length)) continue;
    assert.ok(qs.length > 0 && qs.length <= CHECK_PER_LEVEL_R6, l);
    assert.equal(new Set(qs.map((x) => x.g.id)).size, qs.length, 'different topics');
    for (const x of qs) assert.equal(x.g.level, l);
  }
  const { MemoryStore } = await import('../src/server/db/Store');
  const { StudyService } = await import('../src/server/study/StudyService');
  const store = new MemoryStore();
  const study = new StudyService(store);
  const u = await store.create({ username: 'gp6', passwordHash: 'x', role: 'user' } as never);
  assert.equal(await study.grammarPlaced(u.id), null, 'not taken yet');
  assert.equal(await study.placeGrammar(u.id, 'N3'), 'N3');
  assert.equal(await study.grammarPlaced(u.id), 'N3');
  await assert.rejects(study.placeGrammar(u.id, 'N9'), /No such level/);
  assert.deepEqual(await study.grammarPassed(u.id), [], 'placing passes nothing on the server: the page counts the levels below as known');
  const r = src('src/server/router.ts');
  assert.ok(r.includes('const [passed, placed] = await Promise.all([study.grammarPassed(u.id), study.grammarPlaced(u.id)]);'));
  assert.ok(r.includes('try { return res(200, { placed: await study.placeGrammar(u.id, b.level) }); } catch (e) { return res(400, { error: (e as Error).message }); }'));
});

test('0.9.9.9.9.9 round 6 grammar search finds a point by its reading (kagiri, dewa)', () => {
  const find = (q: string) => GRAMMAR_R6.filter((g) => grammarHaystackR6(g).includes(normSearchR6(q))).map((g) => g.pattern);
  assert.ok(find('kagiri').some((p) => p.includes('限り')), '〜限り by its reading');
  assert.ok(find('かぎり').some((p) => p.includes('限り')));
  assert.ok(find('dewa').some((p) => p.includes('では')), 'は said as wa');
  assert.equal(normSearchR6(' 〜Kagiri '), 'kagiri');
});

test('0.9.9.9.9.9 round 6 grammar: 33 more topics the JLPT asks often, four to a lesson, none added to a lesson already passed', () => {
  // (the owner: "i still dont see grammars for kagiri, and many other more that are common in N2, N3 and other levels")
  const added = ['n4-baai', 'n4-ba-ii', 'n4-kana',
    'n3-koto-da', 'n3-koto-ni-natte-iru', 'n3-you-ga-nai', 'n3-ba-noni', 'n3-te-hajimete', 'n3-te-kara-de-nai-to', 'n3-tokoro-e', 'n3-buri',
    'n3-to-iu-koto-da', 'n3-to-iu-yori', 'n3-to-ieba', 'n3-hodo', 'n3-zu-ni', 'n3-muki-muke', 'n3-mono-dakara',
    'n2-hanmen', 'n2-ippou-da', 'n2-ni-kuwaete', 'n2-o-hajime', 'n2-o-towazu', 'n2-wa-tomokaku', 'n2-ni-shiro', 'n2-mono-nara', 'n2-gatai',
    'n2-uru', 'n2-ka-no-you-ni', 'n2-sue-ni', 'n2-koto-ni', 'n2-nai-koto-ni-wa', 'n2-koto-kara'];
  assert.equal(added.length, 33);
  for (const id of added) {
    const g = grammarById3(id)!;
    assert.ok(g && g.rules.length >= 2 && g.examples.length >= 2 && g.questions.length === 3, id);
    assert.ok(/[а-яё]/i.test(g.meaning.ru) && g.rules.every((r) => /[а-яё]/i.test(r.ru)) && g.questions.every((q) => /[а-яё]/i.test(q.ru)), `${id}: in Russian`);
    assert.ok(!/[一-鿿]/.test(patternFurigana5(g.pattern).replace(/\{[^}]*\}/g, '')), `${id}: furigana over the pattern`);
    assert.ok(BUILD[id] && buildOf(g), `${id}: Build the sentence`);
    assert.ok(drillOf(lessonOfPoint5(id)!)!.questions.filter((q) => q.point === id).length === 3, `${id}: three drill questions`);
  }
  // each found by its reading, as a learner would type it
  const typed: Record<string, string> = { 'n4-baai': 'baai', 'n4-ba-ii': 'baii', 'n4-kana': 'kana', 'n3-koto-da': 'kotoda', 'n3-koto-ni-natte-iru': 'kotoninatteiru',
    'n3-you-ga-nai': 'youganai', 'n3-ba-noni': 'baiinoni', 'n3-te-hajimete': 'tehajimete', 'n3-te-kara-de-nai-to': 'tekaradenaito', 'n3-tokoro-e': 'tokoroe',
    'n3-buri': 'buri', 'n3-to-iu-koto-da': 'toiukotoda', 'n3-to-iu-yori': 'toiuyori', 'n3-to-ieba': 'toieba', 'n3-hodo': 'hodo', 'n3-zu-ni': 'zuni',
    'n3-muki-muke': 'muke', 'n3-mono-dakara': 'monodakara', 'n2-hanmen': 'hanmen', 'n2-ippou-da': 'ippouda', 'n2-ni-kuwaete': 'nikuwaete',
    'n2-o-hajime': 'ohajime', 'n2-o-towazu': 'otowazu', 'n2-wa-tomokaku': 'watomokaku', 'n2-ni-shiro': 'nishiro', 'n2-mono-nara': 'mononara',
    'n2-gatai': 'gatai', 'n2-uru': 'uru', 'n2-ka-no-you-ni': 'kanoyouni', 'n2-sue-ni': 'sue', 'n2-koto-ni': 'kotoni', 'n2-nai-koto-ni-wa': 'naikotoniwa',
    'n2-koto-kara': 'kotokara' };
  assert.deepEqual(Object.keys(typed).sort(), [...added].sort());
  for (const [id, q] of Object.entries(typed)) assert.ok(GRAMMAR_R6.filter((x) => grammarHaystackR6(x).includes(normSearchR6(q))).some((x) => x.id === id), `${id}: found as "${q}"`);
  // new lessons only: a lesson someone has passed stays passed
  for (const l of GRAMMAR_LESSONS) if (l.points.some((p) => added.includes(p.id))) assert.ok(l.points.every((p) => added.includes(p.id)), l.id);
  assert.deepEqual(drillOf(lessonOfPoint5('n2-hanmen')!)!.choices, ['反面', '一方だ', 'に加えて', 'をはじめ']);
  assert.deepEqual(drillOf(lessonOfPoint5('n3-te-hajimete')!)!.choices, ['はじめて', 'からでないと', 'ところへ', 'ぶりに'], 'the look-alikes side by side');
  // Fumi says 得る as うる and 末 as すえ
  assert.equal(spokenPattern5('〜得る・〜得ない'), '{得|う}る');
  assert.equal(spokenPattern5('〜末(に)'), '{末|すえ}に');
  assert.equal(SAGE_AT, GRAMMAR3.length, 'Grammar Sage: every topic');
  // Build the sentence: the lesson's own form is one piece (the word splitter had cut こと|に|なって|いる)
  const pieces = (id: string) => buildOf(grammarById3(id)!)!.tiles.map((x) => plainJp3(x));
  assert.ok(pieces('n3-koto-ni-natte-iru').includes('ことになっている。'), 'the form one piece');
  assert.ok(pieces('n2-ka-no-you-ni').includes('かのように') && pieces('n3-to-iu-yori').includes('というより、'));
  assert.deepEqual(pieces('n3-ni-kawatte').slice(0, 3), ['病気の', '父', 'に代わって、'], 'cut where the particle starts');
  assert.ok(pieces('n5-masu').includes('飲みません。') && pieces('n5-tai').includes('食べたいです。'), 'a verb keeps its endings');
  assert.ok(pieces('n3-you-ga-nai').includes('しようがない。'), 'no kana left alone');
  assert.ok(!pieces('n3-ni-kimatte-iru').includes('ん'), 'a lone ん joins the piece before');
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.includes('"Grammar: 33 new topics in 9 new lessons') && wn.includes('"Грамматика: 33 новые темы в 9 новых уроках'));
});

test('0.9.9.9.9.9 round 6 Build the sentence: pieces dragged anywhere in the line, or out of it', () => {
  const g = src('src/client/grammarui.ts'), d = src('src/client/piecedrag.ts');
  assert.ok(g.includes("if (from === 'line') { placed.splice(placed.indexOf(i), 1); if (at !== null) placed.splice(at, 0, i); }"), 'a line piece moved, or taken out');
  assert.ok(g.includes("else if (at !== null && !placed.includes(i)) placed.splice(at, 0, i);"), 'a pool piece put in where it is dropped');
  assert.ok(d.includes('export function pieceDrag(o: PieceDragOpts)') && d.includes('const NEAR_PX = 28;'));
  assert.ok(!/\.gr-gap\s*\{/.test(src('public/style.css')), 'the green gap lines are gone');
});

test('0.9.9.9.9.9 round 6 ten spells studied are one of the day\'s tasks (round 14: a task of its own, it was a lesson or 10 spells)', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { StudyService } = await import('../src/server/study/StudyService');
  const { TASK_SPELLS } = await import('../src/shared/progress'), { DAILY_TASKS } = await import('../src/shared/gacha');
  assert.equal(TASK_SPELLS, 10);
  assert.deepEqual([DAILY_TASKS.find((t) => t.id === 'grammar')?.label, DAILY_TASKS.find((t) => t.id === 'learn')?.label], ['Pass a grammar lesson', 'Study 10 spells']);
  const store = new MemoryStore();
  const study = new StudyService(store);
  const u = await store.create({ username: 'dt6', passwordHash: 'x', role: 'user' } as never);
  const day = '2026-12-12';
  const learn = async () => { const t = (await study.progress.tasks(u.id, day)).find((x) => x.id === 'learn')!; return [t.value, t.value >= t.target]; };
  await store.addActivity(u.id, day, { reviews: 9 });
  assert.deepEqual(await learn(), [9, false], '9 spells: not yet');
  await store.addActivity(u.id, day, { reviews: 1 });
  assert.deepEqual(await learn(), [10, true], '10 spells studied: done');
  assert.ok(src('src/client/i18n.ts').includes("'Study 10 spells':"));
});

test('0.9.9.9.9.9 round 6 no lightning while you study; the draw pad keeps still', () => {
  const a = src('src/client/arena3d.ts');
  assert.ok(a.includes('if (!active || warmingUp) return;'), 'the unseen warm-up spells hit nobody on screen');
  const css = src('public/style.css'), tail = css.slice(css.lastIndexOf('.dd-cands {'));
  assert.ok(tail.startsWith('.dd-cands { grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-rows: repeat(2, 46px); height: 98px;'), 'two rows of six, always the same height');
  assert.ok(tail.includes('.dd-row .dd-typed { height: 46px; flex-wrap: nowrap;'), 'the picked characters in one line that scrolls');
});

test('0.9.9.9.9.9 round 6 lock screen: a deck\'s words whole, in one seal drawn out sideways', () => {
  // (strokes fitted as one kanji's, side by side: the row's middle at 50)
  const box: number[][][] = [[[0, 0], [100, 100]]];
  assert.deepEqual(fittedPointsR6(box, 68), [[[16, 16], [84, 84]]]);
  const w = wordShapeR6(['月', 'コ', '並'], (c) => (c === 'コ' ? null : box));
  assert.equal(w.cells, 3);
  assert.deepEqual(w.glyphs, [[1, 'コ', 1]], 'katakana as text, after the strokes before it');
  assert.deepEqual(w.pts, [[[16 - PITCH_R6, 16], [84 - PITCH_R6, 84]], [[16 + PITCH_R6, 16], [84 + PITCH_R6, 84]]]);
  assert.equal(PITCH_R6, 76); assert.equal(WORD_CELLS_R6, 6);
  assert.equal(shortMeaningR6('common; trite; ordinary'), 'common, trite', 'a short first sense: two');
  assert.equal(shortMeaningR6('application form; entry blank'), 'application form');
  const k = src('src/client/lockkanji.ts');
  assert.ok(k.includes('if (wordsOn()) {') && k.includes('const items = await wordItems(all.map((x) => x.w), all.length);'), 'words only to an app that can draw them (round 8: each day\'s)');
  assert.ok(k.includes("kind: 'word', ch: w.kanji, mean: shortMeaning(ruMeaning(w) ?? w.meaning), on: '', kun: '', wordRead: HAN.test(w.kanji) ? w.reading : '',")); // (round 9: a kana word, no reading over it)
  assert.ok(k.includes('p.at !== today || !!p.words !== wordsOn()'), 'sent again once the app is updated');
  const j = src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockKanji.java');
  assert.ok(j.includes('static final float PITCH = 76;'), 'the same spacing on the phone');
  assert.ok(j.includes('it.cells = Math.max(1, Math.min(8, x.optInt("cells", 1)));') && j.includes('it.glyphAt[g] = e.getInt(2);'));
  assert.ok(j.includes('p.addRoundRect(new android.graphics.RectF(s.cx - hw, s.cy - r, s.cx + hw, s.cy + r), r, r, Path.Direction.CW);'), 'a ring: a circle, or drawn out for a word');
  assert.ok(j.includes('if (it.isWord()) line(c, it.wordRead, cx, on, 9.6f * u, maxW, 0xFFEDE7FF, Typeface.DEFAULT, a);'), "the word's reading under its meaning");
  const m = src('mobile/android/app/src/main/java/com/kanjiwizards/app/MainActivity.java');
  assert.ok(m.includes('public boolean lockKanjiWords() { return true; }'));
  assert.ok(APP_BUILD_NEEDS_R6 >= 3); // (round 8: 4 - a deck's days ahead)
  assert.ok(m.includes(`public int appBuild() { return ${APP_BUILD_NEEDS_R6}; }`), 'the app and the game agree on the build');
});

test('0.9.9.9.9.9 round 6 lock screen: the painting moves - only what is in it, on the graphics chip, not in the battery saver', () => {
  const s = src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockScene.java');
  for (const k of ['NIGHT_LANTERNS', 'SUNSET_LANTERNS', 'DAY_ISLES', 'NIGHT_LIGHTS', 'NIGHT_AURORA', 'NIGHT_CLOUDS', 'DAY_FALLS']) assert.ok(s.includes(`private static final int[][] ${k} = {`), k);
  assert.ok(!/bird/i.test(s.replace(/The paintings have no birds, so none fly\./, '').replace(/clouds and birds/, '')), 'nothing that is not in the paintings');
  assert.ok(s.includes('art.getPixels(px, 0, w, x0, y0, w, h);'), 'each part cut from the painting itself');
  assert.ok(s.includes('}, "lock-scene").start();'), 'made away from the screen\'s thread');
  const w = src('mobile/android/app/src/main/java/com/kanjiwizards/app/KanjiWallpaper.java');
  assert.ok(w.includes('return pm == null || !pm.isPowerSaveMode();') && w.includes('if (!hardware) return false;'));
  assert.ok(w.includes('MOVE_NS = 30_000_000L, MOVE_FOR_MS = 3 * 60_000L;'), 'about 30 frames a second, three minutes at most');
  assert.ok(w.includes('scene.draw(c, to, SystemClock.uptimeMillis() / 1000.0);'));
  assert.ok(src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockKanji.java').includes('else shadeOver(c, 0, 0, w, h);'), 'moving: the still picture is only the shade and the seal');
});

test('0.9.9.9.9.9 round 6 in What\'s new', () => {
  const wn = src('src/client/whatsnew.ts');
  for (const s of ['no more flash of lightning', 'the drawing pad stays still', 'the chat no longer flickers', 'a 5-second Undo', 'hold a piece and drag it anywhere', 'a grammar lesson or 10 spells studied', 'a winding ink trail', 'a level check the first time', 'kagiri finds 〜限り', 'the sky lanterns float', 'whole words now - 月並み']) assert.ok(wn.includes(s), s);
  for (const s of ['больше нет вспышки молнии', 'поле для рисования больше не сдвигается', 'чат больше не мигает', 'кнопка «Отменить»', 'зажмите кусочек', '10 изученных заклинаний', 'извилистой тропе из туши', 'проверка уровня в первый раз', 'kagiri находит 〜限り', 'небесные фонарики плывут', 'теперь целые слова — 月並み']) assert.ok(wn.includes(s), s);
});

// ── round 7 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('0.9.9.9.9.9 round 7 Back in a grammar lesson goes to the lessons (the navigation\'s Back and the phone\'s), one step', () => {
  const nav = src('src/client/nav.ts'), g = src('src/client/grammarui.ts'), shell = src('src/client/appshell.ts');
  assert.ok(nav.includes('export function innerBack(screen: string, step: () => boolean) { inner.set(screen, step); }'));
  const back = nav.slice(nav.indexOf('backBtn.onclick = () => {'));
  assert.ok(back.indexOf('if (inner.get(s)?.()) return;') < back.indexOf("const own = [...document.querySelectorAll<HTMLElement>(`#${s} > .back:not(.to-menu)`)]"), 'asked before the page\'s own button and the trail');
  const step = g.slice(g.indexOf("innerBack('grammar', () => {"), g.indexOf('function showList()'));
  assert.ok(step.includes("if ($('grammarLesson').hidden) return false;") && step.includes('if (r) r.back(); else { showList(); window.scrollTo({ top: 0 }); }'));
  assert.ok(shell.includes("const navBack = document.querySelector<HTMLElement>('body.has-nav .app-nav:not([hidden]) .an-back');"), 'the phone\'s Back presses the same button');
});

test('0.9.9.9.9.9 round 7 the queue\'s AI player is a player: no quiet Leave, no pause, Forfeit ends it with results at full XP', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 0 });
  const { Room, DEFAULT_ROOM_OPTIONS } = await import('../src/server/Room');
  const sent: unknown[] = [];
  let results: Array<{ id: string; vsAi: boolean; forfeited: boolean; outcome: string; record?: { opponents: Array<{ ai?: boolean }> } }> = [];
  const room = new Room('QAI7', 'reading', { onEmpty: () => {}, onMatchEnd: async (_m, r) => { results = r as never; return {}; } }, { ...DEFAULT_ROOM_OPTIONS, graceLobbyMs: 60_000, graceGameMs: 20_000 });
  room.queued = true;
  const msgs: Array<{ type: string; queued?: boolean; reason?: string }> = [];
  room.join('me', 'Me', { send: (m) => { msgs.push(m as never); sent.push(m); } });
  assert.equal(msgs.find((m) => m.type === 'joined')?.queued, true, 'the app knows the room came from the queue');
  assert.ok(room.addAiPlayer({ id: 'ai-hana', name: 'Hana', skill: 'N5', levels: ['N5'], profile: { crit: 0, xp: 0 } }));
  room.start('me');
  assert.equal(room.canPause('me'), false, 'an AI player waits for no one');
  room.leaveGame('me');
  assert.ok(!msgs.some((m) => m.type === 'game_over'), 'Leave (back to the lobby, nothing recorded) is not for this game');
  room.forfeit('me');
  for (let i = 0; i < 10 && !results.length; i++) { t.mock.timers.tick(10); await new Promise((r) => setImmediate(r)); }
  assert.equal(msgs.filter((m) => m.type === 'game_over').at(-1)?.reason, 'forfeit');
  assert.deepEqual(results.map((r) => [r.id, r.outcome, r.forfeited, r.vsAi]), [['me', 'loss', true, false]], 'counted as a game against a person');
  assert.equal(results[0].record?.opponents[0]?.ai, true, 'match history still shows who it was');
  room.leave('me');
});

test('0.9.9.9.9.9 round 7 a private game against a bot still pauses and leaves quietly', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 0 });
  const { Room, DEFAULT_ROOM_OPTIONS } = await import('../src/server/Room');
  const room = new Room('BOT7', 'reading', { onEmpty: () => {} }, { ...DEFAULT_ROOM_OPTIONS, graceLobbyMs: 60_000, graceGameMs: 20_000 });
  const msgs: Array<{ type: string; queued?: boolean }> = [];
  room.join('me', 'Me', { send: (m) => msgs.push(m as never) });
  assert.equal(msgs.find((m) => m.type === 'joined')?.queued, undefined);
  room.addBot('me', 'N5');
  room.start('me');
  assert.equal(room.canPause('me'), true);
  room.leave('me');
});

test('0.9.9.9.9.9 round 7 the app: Forfeit (not Leave) in a game from the queue, and leaving it goes back to the queue', () => {
  const m = src('src/client/main.ts'), mm = src('src/server/Matchmaker.ts');
  assert.ok(mm.includes('room.ranked = ranked;\n      room.queued = true;'));
  assert.ok(m.includes('if (msg.code !== code) fromQueue = !!msg.queued || !!pendingAi;'), 'a match found, or a bot while you wait');
  assert.ok(m.includes('soloVsAi = msg.players.filter((p) => !p.bot || p.ai).length === 1;'));
  assert.ok(m.includes('const leaveOnly = () => soloVsAi && !fromQueue;'));
  assert.ok(m.includes("socket.send(quiet ? { type: 'leave_game' } : { type: 'forfeit' });"));
  assert.ok(m.includes("{ const toQueue = fromQueue && !pendingJoin && !pendingChallenge; backToMenu(); if (toQueue) openQueue(); }"));
  assert.ok(m.includes("if (inRoom && fromQueue) return ui.$('leave').click();"), 'the results\' Back too');
  const u = src('src/client/ui.ts');
  assert.ok(u.includes("reason === 'forfeit' && outcome !== 'draw' ? (outcome === 'loss' ? 'You forfeited' : 'Your opponent forfeited')"));
});

test('0.9.9.9.9.9 round 7 Daily leagues: reaching a league brings its rewards; moving down never takes them back', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { DailyService, DAILY_WORDS, dailyWords } = await import('../src/server/study/DailyService');
  const { ProgressService } = await import('../src/server/study/ProgressService');
  const { borderUnlocked, leagueReached } = await import('../src/shared/progress');
  const { toRomaji } = await import('../src/shared/kana');
  const store = new MemoryStore();
  let now = Date.parse('2026-12-13T08:00:00Z');
  const daily = new DailyService(store, new ProgressService(store), () => now);
  const run = async (id: string, day: string, league: string, right: number) => {
    await daily.start((await store.findById(id))!, day);
    const words = dailyWords(day, league as never);
    let r;
    // (the Kana league takes romaji)
    for (let i = 0; i < DAILY_WORDS; i++) { r = await daily.answer((await store.findById(id))!, i < right ? (league === 'KANA' ? toRomaji(words[i].reading) : words[i].reading) : 'zzz'); now += 1000; }
    return r!.done!;
  };
  const u = await store.create({ username: 'climber7', passwordHash: 'x', role: 'user' } as never);
  await store.update(u.id, { unlocks: ['dleague:N4', 'dplayed:2026-12-12:N4'] });
  const up = await run(u.id, '2026-12-13', 'N4', 8);
  assert.equal(up.promoted, 'N3');
  assert.deepEqual(up.reached, ['N3'], 'up to N3: the N3 rewards');
  let un = (await store.findById(u.id))!.unlocks;
  assert.ok(un.includes('dreached:N3') && borderUnlocked('lg-n3', 0, un));
  now += 86_400_000;
  // (round 9: without the League shield the move up gave - it would keep you in N3)
  await store.update(u.id, { unlocks: (await store.findById(u.id))!.unlocks!.filter((x) => !x.startsWith('dshield:')) });
  const down = await run(u.id, '2026-12-14', 'N3', 1);
  assert.equal(down.demoted, 'N4');
  assert.deepEqual(down.reached, []);
  un = (await store.findById(u.id))!.unlocks;
  assert.ok(un.includes('dleague:N4') && un.includes('dreached:N3'));
  assert.ok(borderUnlocked('lg-n3', 0, un) && leagueReached('N3', un), 'still yours after moving down');
  now += 86_400_000;
  const again = await run(u.id, '2026-12-15', 'N4', 9);
  assert.equal(again.promoted, 'N3');
  assert.deepEqual(again.reached, [], 'back up to N3: reached before, no second reward screen');
  // the first challenge that moves you up reaches two leagues
  const fresh = await store.create({ username: 'newbie7', passwordHash: 'x', role: 'user' } as never);
  const first = await run(fresh.id, '2026-12-15', 'KANA', 10);
  assert.deepEqual(first.reached, ['KANA', 'N5']);
});

test('0.9.9.9.9.9 round 7 migration: rewards a move down took away come back (from the Daily results), once; league borders stay on', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { runMigrations } = await import('../src/server/migrations');
  const { borderUnlocked } = await import('../src/shared/progress');
  const store = new MemoryStore();
  const a = await store.create({ username: 'demoted', passwordHash: 'x', role: 'user' } as never);
  await store.update(a.id, { border: 'lg-n3', unlocks: ['dleague:N4'] });
  await store.saveDaily('2026-12-01:N4', a.id, 8, 9000);
  await store.saveDaily('2026-12-02:N3', a.id, 1, 9000); // in N3, then down
  const b = await store.create({ username: 'promoted', passwordHash: 'x', role: 'user' } as never);
  await store.update(b.id, { unlocks: ['dleague:N4'] });
  await store.saveDaily('2026-12-03:N4', b.id, 7, 9000); // 7/10 in N4: up to N3 (the result was its last)
  await runMigrations(store);
  const ua = (await store.findById(a.id))!, ub = (await store.findById(b.id))!;
  assert.ok(ua.unlocks.includes('dreached:N3') && borderUnlocked('lg-n3', 0, ua.unlocks));
  assert.equal(ua.border, 'lg-n3', 'the border worn stays on');
  assert.ok(ub.unlocks.includes('dreached:N3'));
  assert.equal(await store.getValue('mig:0.9.9.9.9.9-7-reached'), '1', 'once');
  const m = src('src/server/migrations.ts');
  assert.ok(!m.includes("patch.border = 'none'"), 'a league border is never taken off');
});

test('0.9.9.9.9.9 round 7 the Daily boards: who moves up and who moves down', () => {
  const d = src('src/client/dailyui.ts'), css = src('public/style.css');
  assert.ok(d.includes("const move = (c: number) => (c >= upAt && at < LEAGUES.length - 1 ? 'up' : c <= downAt && at > 0 ? 'down' : 'stay');"));
  assert.ok(d.includes("const z = el('li', `db-zone db-zone-${m}`);") && d.includes("const li = el('li', `${r.id === me ? 'me ' : ''}db-${m}`);"));
  assert.ok(css.includes('.daily-board li.db-up { box-shadow: inset 3px 0 0 var(--good, #4fd18b); }'));
  const ru = src('src/client/i18n.ts');
  for (const s of ["'Moving up': 'Поднимаются'", "'Moving down': 'Опускаются'", "'Staying': 'Остаются'"]) assert.ok(ru.includes(s), s);
});

test('0.9.9.9.9.9 round 7 the lock screen has its own button on the main menu and its own window: what, which decks, how many a day, when it changes', () => {
  const html = src('public/index.html'), k = src('src/client/lockkanji.ts'), css = src('public/style.css'), ru = src('src/client/i18n.ts');
  assert.ok(html.indexOf('id="lockBtn"') > html.indexOf('id="inboxBtn"') && html.indexOf('id="lockBtn"') < html.indexOf('id="purse"'), 'beside Messages (round 14: on the left, after it)');
  assert.ok(css.includes('body:not([data-screen="menu"]) .audio-ctl .lock-btn { display: none; }'), 'the main menu only');
  assert.ok(k.includes('menuBtn.hidden = !onAndroid();') && k.includes('menuBtn.onclick = () => { if (lockKanjiAvailable()) openLockKanji(); else btn?.click(); };'), 'on Android; an older app is led to the update');
  // every deck, ticked - the game's four and your own
  assert.ok(k.includes("for (const id of ['all', 'struggling', 'custom', 'ono'] as const) deckList.append(deckRow(id, tr(DECK_LABEL[id])));"));
  assert.ok(k.includes('deckList.append(deckRow(`set:${x.id}`, x.name))') && k.includes("if (!on.length) { c.checked = true; ui.toast(tr('Pick at least one deck')); return; }"));
  assert.ok(k.includes('for (const l of lists) for (const w of phoneWords(l.words)) if (!seen.has(w.kanji)) { seen.add(w.kanji); rows.push(w); }'), 'each word once'); // (round 9: the words that go on the phone)
  // how many a day, and when it changes
  assert.ok(k.includes('const DECK_COUNTS = [5, 10, 15, 20, 30], DAY_COUNTS = [1, 3, 5, 10];'));
  assert.ok(k.includes("const dayAsDeck = (p: Pref) => p.mode === 'day' && p.turn !== 'wake' && countOf(p) > 1;"), 'several kanji of the day, ten minutes each');
  assert.ok(k.includes('const deck = p.mode === \'deck\' ? await deckData(p, n) : null;') && k.includes('...(deck ? deck.data : dayAsDeck(p) ? await todayData(n) : await dayData(wake, n))')); // (round 8: the deck's days planned)
  assert.ok(k.includes("whenNote.textContent = one ? tr('One kanji all day - a new one at midnight.')"), 'one a day: nothing to choose');
  assert.ok(k.includes("const daily = mode === 'deck' || dayAsDeck(q);"), 'today\'s few chosen again each day');
  for (const s of ['Words from my decks', 'How many a day', 'Words a day', 'Kanji a day', 'When it changes', 'Every 10 minutes', 'Each time the screen turns on', 'Other ways', 'Pick at least one deck', 'Those decks have no words with kanji yet - add some words first.']) {
    assert.ok(k.includes(`'${s}'`) && ru.includes(`'${s}': '`), s);
  }
  // (the old .lk- names are Customize's too)
  assert.ok(!/['"` ]lk-(?!row|label)/.test(k.slice(k.indexOf('export function openLockKanji'))), 'its own class names');
});

test('0.9.9.9.9.9 round 7 one window for the whole game: the same frame, a round X at the top right, a press outside closes it', () => {
  const w = src('src/client/windows.ts'), css = src('public/style.css'), m = src('src/client/main.ts');
  assert.ok(m.includes("import { initWindows } from './windows';") && m.includes('initWindows();'));
  assert.ok(w.includes('proto.showModal = function (this: HTMLDialogElement) { frameWindow(this);'), 'every window, made in the page or in code');
  assert.ok(w.includes("x.type = 'button'; x.className = 'win-x';") && w.includes('d.prepend(x);'));
  assert.ok(w.includes('if (own && !fixed) own.classList.add(\'win-closer\');') && css.includes('dialog.kw-win .win-closer { display: none !important; }'), 'its own Close goes');
  assert.ok(w.includes("if (!d || !was || !d.open || !d.classList.contains('kw-win') || d.dataset.win === 'fixed' || !outside(d, e)) return;"), 'a press outside, not on a window that must be answered');
  assert.ok(src('src/client/account.ts').includes("d.dataset.win = 'fixed';"));
  assert.ok(css.includes('dialog.kw-win.kw-win { width: calc(100 * var(--vw) - 24px); max-width: none; box-sizing: border-box; }'), 'on a phone, all the same width');
});

test('0.9.9.9.9.9 round 7 the grammar path runs left to right on a wide screen, round at each row\'s end; down on a phone', async () => {
  const { cellOf, colsFor, WIDE_AT } = await import('../src/client/grammarpath');
  assert.equal(WIDE_AT, 860);
  assert.equal(colsFor(1452), 6); assert.equal(colsFor(1084), 5); assert.equal(colsFor(870), 4); assert.equal(colsFor(500), 3);
  // row 1 left to right, row 2 back from the right (under where row 1 ended), row 3 left to right again
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => cellOf(i, 3)), [{ row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 }, { row: 2, col: 3 }, { row: 2, col: 2 }, { row: 2, col: 1 }]);
  assert.deepEqual(cellOf(6, 3), { row: 3, col: 1 });
  const g = src('src/client/grammarpath.ts'), css = src('public/style.css');
  assert.ok(g.includes("box.classList.toggle('wide', !!cols);") && g.includes('ro.observe(watched);'), 'decided by the room it has, again when that changes');
  assert.ok(css.includes('.gpath-path.wide { max-width: 1180px; display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr));'));
});

test('0.9.9.9.9.9 round 7 the main menu plays the owner\'s track, slowed and looped seamlessly; the synthesised theme if it can\'t', () => {
  const a = src('src/client/audio.ts');
  assert.ok(a.includes("const MENU_FILE = { url: '/music/temple-of-still-waters.mp3', loopStart: 16.648, loopEnd: 148.198, gain: 0.31, phrase: 131.55 / 10 };"));
  assert.ok(a.includes('src.loop = true; src.loopStart = f.loopStart; src.loopEnd = f.loopEnd;'), 'the loop points, sample-exact');
  assert.ok(a.includes('const menuTheme = makeFileTrack(MENU_FILE, () => menuBus, synthMenuTheme);'));
  assert.ok(a.includes('if (wanted) fallback.fadeIn();') && a.includes('if (failed) { fallback.fadeIn(); return; }'), 'no file: the old theme');
  assert.ok(a.includes('resumeAt = posNow();'), 'back from a battle: on where it was');
  const size = statSync('public/music/temple-of-still-waters.mp3').size;
  assert.ok(size > 3_000_000 && size < 4_000_000, `the file (${size})`);
  assert.ok(src('CREDITS.md').includes('Temple of Still Waters') && src('public/index.html').includes('Main menu music:'));
});

test('0.9.9.9.9.9 round 7 the Dragon\'s chess portrait is its head from the front (the 3D model rendered)', () => {
  const c = src('src/client/chess.ts');
  assert.ok(c.includes(`const DRAGON_HEAD = '<svg class="dragon-head" viewBox="0 0 512 512" aria-hidden="true"><image href="/chess/dragon-head.webp" width="512" height="512"/></svg>';`));
  assert.ok(c.includes("const botPic = (id: BotId) => (id === 'dragon' ? DRAGON_HEAD : heroSvg(id, 'opp'));"), 'the portrait, the picker and the match history');
  const pic = readFileSync('public/chess/dragon-head.webp');
  assert.equal(pic.subarray(0, 4).toString(), 'RIFF'); assert.equal(pic.subarray(8, 12).toString(), 'WEBP');
  assert.ok(pic.length < 60_000, 'small');
  // (in the offline shell: every picture in public/chess is)
  assert.ok(src('scripts/build-client.mjs').includes("...readdirSync(r('public/chess')).filter((f) => f.endsWith('.webp')).map((f) => `/chess/${f}`),"));
});

test('0.9.9.9.9.9 round 7 kana memory hooks: our own for every basic kana, in English and Russian; the rest made from their base', async () => {
  const { KANA_HOOKS, kanaHook, hookParts, KANA_RULES } = await import('../src/shared/kanahooks');
  const { kanaCells } = await import('../src/shared/kanachart');
  const basic = [...kanaCells('hira', 'basic'), ...kanaCells('kata', 'basic')];
  assert.equal(basic.length, 92);
  for (const c of basic) {
    const h = KANA_HOOKS[c.ch];
    assert.ok(h, `a hook for ${c.ch}`);
    for (const t of h) {
      assert.ok(hookParts(t).some(([, bold]) => bold), `${c.ch}: the sound is marked: ${t}`);
      assert.ok(!/\p{Extended_Pictographic}/u.test(t), `${c.ch}: no emoji`);
      assert.ok(t.split('*').length % 2 === 1, `${c.ch}: the stars pair up`);
    }
    assert.ok(/[а-яё]/i.test(h[1]), `${c.ch}: the Russian one is Russian`);
  }
  assert.equal(Object.keys(KANA_HOOKS).length, 92, 'nothing extra');
  // voiced and combinations: from the base kana
  assert.equal(kanaHook('が'), 'か with two dots (゛): ka turns voiced - *ga*.');
  assert.equal(kanaHook('パ', true), 'ハ с кружком (゜): ha превращается в *pa*.');
  assert.equal(kanaHook('きゃ'), 'き + a small ゃ: ki and ya in one beat - *kya*.');
  assert.ok(kanaHook('ぢ')!.includes('Said just like じ, and rare.'));
  for (const c of [...kanaCells('hira'), ...kanaCells('kata')]) assert.ok(kanaHook(c.ch) && kanaHook(c.ch, true), `every kana of the chart: ${c.ch}`);
  assert.equal(kanaHook('x'), null);
  assert.deepEqual(hookParts('A *ka*rate chop'), [['A ', false], ['ka', true], ['rate chop', false]]);
  // How kana work: each rule in both languages, its examples in kana
  assert.ok(KANA_RULES.length >= 6);
  for (const r of KANA_RULES) {
    assert.ok(r.title[0] && r.title[1] && r.text[0] && r.text[1] && r.ex.length);
    for (const [kana] of r.ex) assert.ok(/^[\u3040-\u30ff「」。ー]+$/.test(kana), kana);
  }
  // the screen: the strip over the chart, the hook under a new kana and after a miss (a moment longer to read it)
  const html = src('public/index.html'), k = src('src/client/kanaui.ts');
  assert.ok(html.includes('<p id="khText" class="kh-text">Tap a kana to hear it and see a way to remember it.</p>') && html.includes('<button id="kanaRules" class="pill kh-rules" type="button">How kana work</button>'));
  assert.ok(html.includes('<p id="kpHook" class="kp-hook" hidden></p>'));
  assert.ok(k.includes('showHook(c); openKanaWindow(c); };') /* (round 9: and its own window) */ && k.includes("const hooked = q.intro && hookInto($('kpHook'), q.cell.ch);") && k.includes("const hooked = !right && hookInto($('kpHook'), q.cell.ch);"));
  assert.ok(k.includes('const introMs = (q: KanaQuestion) => (kanaHook(q.cell.ch) ? 5200 : INTRO_MS);') && k.includes('setTimeout(nextQuestion, right ? 650 : hooked ? 3400 : 1500);'));
  const ru = src('src/client/i18n.ts');
  assert.ok(ru.includes("'How kana work': 'Как устроена кана'") && ru.includes("'Tap a kana to hear it and see a way to remember it.':"));
});

test('0.9.9.9.9.9 round 7 writing mistakes stay: the last one under your health bar, all of them again in the results', () => {
  const ui = src('src/client/ui.ts'), html = src('public/index.html'), css = src('public/style.css');
  // each miss written on the pad is kept (Kanji Writing and Deck Duel), with its reading and meaning
  assert.ok(ui.includes('keepWriteMiss({ word, ...about, ink });'));
  assert.ok(ui.includes("showWrongStrokes(el, f.kanji, { reading: f.reading, meaning: f.meaning })"));
  assert.ok(src('src/client/deckui.ts').includes('ui.showWrongStrokes(strokesBox, e.kanji, { reading: e.reading, meaning: e.meaning })'));
  // a new match starts its own list; back in the room too
  assert.ok(ui.includes('resetWriteMisses(); // (0.9.9.9.9.9 round 7: a new match - its own mistakes)'));
  assert.ok(src('src/client/main.ts').includes('ui.resetWriteMisses(); // (0.9.9.9.9.9 round 7: back in the room'));
  // the battle card: under your health bar; a phone: a chip that opens on a tap (and closes with a tap elsewhere)
  assert.ok(ui.includes("const top = Math.round(phone ? r.top : r.bottom + 6);") && ui.includes('wmOpen = !phoneSized();'));
  assert.ok(css.includes('body:not([data-screen="battle"]) .write-miss { display: none; }'));
  // the results: every one, not for an old match from the history (its strokes were never kept)
  assert.ok(html.includes('<div id="writeMissBox" class="write-miss-box" hidden>') && html.includes('Your writing mistakes <span id="writeMissCount"'));
  assert.ok(ui.includes('fillWriteMisses(!opts.history);'));
  const ru = src('src/client/i18n.ts');
  for (const k of ["'Last mistake': 'Последняя ошибка'", "'Your writing mistakes': 'Ваши ошибки в написании'", "'All of them again in the results':"]) assert.ok(ru.includes(k), k);
});

test("0.9.9.9.9.9 round 7 the database can sleep: the AI players only live while a person has the game on screen", () => {
  // (Neon's email: 80 of the free plan's 100 compute hours by the 14th - the AI players asked the database something every
  // minute, so it never had the 5 quiet minutes it needs to suspend)
  const idx = src('src/server/index.ts');
  assert.ok(idx.includes('setInterval(() => { if (hub.hereCount > 0) { dbDiary.why(\'AI players\'); void aiPlayers.tick(); } }, 60_000).unref();'));
  assert.ok(!idx.includes('setInterval(() => void aiPlayers.tick(), 60_000)'), 'not every minute regardless');
  assert.ok(src('src/server/Session.ts').includes('get hereCount() { let n = 0; for (const s of this.byUser.values()) if (!s.away) n++; return n; }'));
  // a hidden page closes its connection within seconds (so a tab in the background doesn't count as someone here)
  assert.ok(src('src/client/net.ts').includes("parkTimer = window.setTimeout(() => { if (document.visibilityState === 'hidden') this.park(); }, 4000);"));
  // the keep-awake ping keeps Render up, not the database: the online count is in memory
  assert.ok(src('src/server/router.ts').includes("return res(200, { online: (onlineCount?.() ?? 0) + (extras.aiOnline?.() ?? 0) });"));
  for (const f of ['Matchmaker', 'SongHub', 'GrammarHub']) assert.ok(!src(`src/server/${f}.ts`).includes('store'), `${f}'s timer: no database`);
});

test("0.9.9.9.9.9 round 7 grammar: 36 topics from the owner's JLPT books, four to a lesson, none added to a lesson already passed", () => {
  // (the owner: "study those books and implement, edit or improve our current game" - what their grammar indexes teach that
  // the game didn't have; the books were the list, the explanations and sentences are our own)
  const typed: Record<string, string> = { 'n3-aida': 'aida', 'n3-sai': 'sai', 'n3-naosu': 'naosu', 'n3-darou': 'darou', 'n3-toka': 'toka', 'n3-nanka': 'nanka',
    'n3-wa-motoyori': 'wamotoyori', 'n3-o-kudasaru': 'kudasaru', 'n2-to-itta': 'toitta', 'n2-o-nozoite': 'onozoite', 'n2-kiri': 'kiri', 'n2-koto-wa-ga': 'kotowa',
    'n2-te-ite-wa': 'teitewa', 'n2-you-de-wa': 'youdewa', 'n2-de-nakereba': 'denakereba', 'n2-te-demo': 'tedemo', 'n2-o-komete': 'okomete', 'n2-no-moto': 'nomoto',
    'n2-mono-ka': 'monoka', 'n2-yara': 'yara', 'n1-katagata': 'katagata', 'n1-katawara': 'katawara', 'n1-gatera': 'gatera', 'n1-ni-kakotsukete': 'nikakotsukete',
    'n1-yue': 'yue', 'n1-koto-tote': 'kototote', 'n1-n-ga-tame': 'ngatame', 'n1-o-oshite': 'ooshite', 'n1-ni-itaru-made': 'niitarumade', 'n1-ni-todomarazu': 'nitodomarazu',
    'n1-ni-hikikae': 'nihikikae', 'n1-ni-mo-mashite': 'nimomashite', 'n1-ka-to-omoikiya': 'katoomoikiya', 'n1-kirai-ga-aru': 'kiraigaaru', 'n1-no-itari': 'noitari', 'n1-dani': 'dani' };
  const added = Object.keys(typed);
  assert.equal(added.length, 36);
  for (const id of added) {
    const g = grammarById3(id)!;
    assert.ok(g && g.rules.length >= 2 && g.examples.length >= 2 && g.questions.length === 3, id);
    assert.ok(/[а-яё]/i.test(g.meaning.ru) && g.rules.every((r) => /[а-яё]/i.test(r.ru)) && g.examples.every((e) => /[а-яё]/i.test(e.ru)) && g.questions.every((q) => /[а-яё]/i.test(q.ru)), `${id}: in Russian`);
    assert.ok(!/[一-鿿]/.test(patternFurigana5(g.pattern).replace(/\{[^}]*\}/g, '')), `${id}: furigana over the pattern`);
    assert.ok(BUILD[id] && buildOf(g), `${id}: Build the sentence`);
    assert.ok(drillOf(lessonOfPoint5(id)!)!.questions.filter((q) => q.point === id).length === 3, `${id}: three drill questions`);
    // found by its reading, as a learner would type it
    assert.ok(GRAMMAR_R6.filter((x) => grammarHaystackR6(x).includes(normSearchR6(typed[id]))).some((x) => x.id === id), `${id}: found as "${typed[id]}"`);
  }
  // new lessons only: a lesson someone has passed stays passed
  for (const l of GRAMMAR_LESSONS) if (l.points.some((p) => added.includes(p.id))) assert.ok(l.points.every((p) => added.includes(p.id)), l.id);
  assert.deepEqual(['n3', 'n2', 'n1'].map((lv) => GRAMMAR_LESSONS.filter((l) => l.id.startsWith(`${lv}-`)).length), [25, 23, 18]);
  // the look-alikes side by side: が or に decides くださった or いただいた, the stem decides がてら or かたわら
  assert.deepEqual(drillOf(lessonOfPoint5('n3-o-kudasaru')!)!.choices, ['とか', 'なんか', 'はもとより', 'くださった', 'いただいた']);
  assert.deepEqual(drillOf(lessonOfPoint5('n1-gatera')!)!.choices, ['かたがた', 'かたわら', 'がてら', 'にかこつけて']);
  assert.equal(SAGE_AT, GRAMMAR3.length, 'Grammar Sage: every topic');
  // a tap finds 近づいて (近づく) and the two words the dictionary lacks
  assert.ok(dictionaryEndings5('づいて、').includes('づく'));
  assert.ok(EXTRA_WORDS5['若気|わかげ'] && EXTRA_WORDS5['出航|しゅっこう']);
  // Master Fumi names them with a pause where the 〜 was (not とかとか)
  assert.equal(spokenPattern5('〜とか〜とか'), 'とか、とか');
  assert.equal(spokenPattern5('お〜ください・お〜くださる・お〜いただく'), 'お、ください');
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.includes('"Grammar: 36 new topics in 9 new lessons') && wn.includes('"Грамматика: 36 новых тем в 9 новых уроках'));
});

test('0.9.9.9.9.9 round 8 one set of buttons: actions raised on a lip, choices flat, the chosen one amethyst', () => {
  const css = src('public/style.css');
  const at = css.indexOf('(round 8, the owner: "making all buttons look the same');
  assert.ok(at > 0, 'the round 8 block');
  const b = css.slice(at);
  // the tokens: one amethyst, one slate, one ember
  for (const t of ['--kb-pri-top', '--kb-pri-bot', '--kb-pri-lip', '--kb-sec-top', '--kb-sec-lip', '--kb-dgr-top', '--kb-dgr-lip', '--kb-off', '--kb-dis']) assert.ok(b.includes(`${t}:`), t);
  // every rule beats the older per-screen ones by the same means, never by !important on the shared look
  assert.ok((b.match(/:is\(\*, #kw#kw\)/g) ?? []).length > 40);
  const rule = (head: string) => { const i = b.indexOf(head); assert.ok(i >= 0, head); return b.slice(i, b.indexOf('{', i)); };
  // primary: the main thing on a screen, wherever it was its own colour (green Practice, per-card quiz colours, cyan Get the app)
  const pri = rule(':where(button.big:not(:is(.alt, .danger)), button.primary');
  for (const c of ['.pill.primary', '.qz-go', '.kana-go', '.chess-go', '.q-start', '#authSubmit', 'a.btn-link']) assert.ok(pri.includes(c), `primary ${c}`);
  // secondary: everything else, and every icon (the old cyan Words and Back included)
  const sec = rule(':where(button.alt, button.pill:not(:is(.primary, .danger');
  for (const c of ['.deck-open', '.back', '.an-back', '.how-btn', '.win-x', '.set-close', '.mcc-arrow', '.gr-say']) assert.ok(sec.includes(c), `secondary ${c}`);
  // one chosen look for every tab, filter and switch (gold, pink, green and gradients before)
  const chosen = b.slice(b.indexOf('/* the chosen one */'));
  const ch = chosen.slice(0, chosen.indexOf('{'));
  for (const c of ['.seg > button', '.set-tabs > .set-tab', '.tabs > .tab', '.word-tab', '.cust-tab', '.dt-tab', '.cs-opt', '.mg-f', '.kana-sets > button', '.ks-seg > button', '.ks-row', '.set-switch', 'label.chip:not(.q-tile)'])
    assert.ok(ch.includes(c), `chosen ${c}`);
  assert.ok(ch.includes('[aria-selected="true"]') && ch.includes('[aria-pressed="true"]') && ch.includes('.on'));
  // the press sinks into the lip; a button you can't press is flat
  assert.match(b, /:active:not\(:disabled\) \{\n  transform: none; translate: 0 calc\(var\(--lip\) - 1px\);/);
  assert.match(b, /:disabled \{\n  background: var\(--kb-dis\);[^}]*box-shadow: none;/);
  // three sizes
  for (const h of ['min-height: 34px', 'min-height: 44px', 'min-height: 52px']) assert.ok(b.includes(h), h);
  // content isn't a button: the queue's mode tiles keep their own look
  assert.ok(!/label\.chip\)/.test(b));
  // no arrow tacked on one kind of button
  assert.ok(b.includes('.qz-go::after { content: none; }'));
  // the phone's tab bar Home stays a tab: the rail's Home is amethyst on a computer only
  assert.match(b, /@media \(min-width: 761px\) \{ \.app-nav \.an-item\[data-nav="home"\]/);
  assert.ok(!/prefers-reduced-motion/.test(b));
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.includes('Every button looks the same now, in two kinds') && wn.includes('Все кнопки теперь одинаковые, двух видов'));
});

import { planDays as planDaysR8 } from '../src/shared/lockword';
test("0.9.9.9.9.9 round 8 grammar: what Minna no Nihongo I and II teach that the game lacked - 11 topics in 3 new lessons", () => {
  // (the owner: "the two Minna no Nihongo books … I could read the scans with OCR and then add any N5/N4 topics the game is
  // missing" - their lesson lists were the list; the explanations and sentences are our own)
  const typed: Record<string, string> = { 'n5-koko': 'asoko', 'n5-ichi': 'tonari', 'n5-wa-ga': 'waga', 'n5-josuushi': 'mai', 'n4-n-desu': 'ndesu',
    'n4-te-itadakemasenka': 'itadakemasenka', 'n4-te-reason': 'kute', 'n4-rentai': 'ryouri', 'n4-mieru-kikoeru': 'kikoeru', 'n4-adverb': 'kusuru', 'n4-jita': 'akeru' };
  const added = Object.keys(typed);
  for (const id of added) {
    const g = grammarById3(id)!;
    assert.ok(g && g.rules.length >= 2 && g.examples.length >= 2 && g.questions.length === 3, id);
    assert.ok(/[а-яё]/i.test(g.meaning.ru) && g.rules.every((r) => /[а-яё]/i.test(r.ru)) && g.examples.every((e) => /[а-яё]/i.test(e.ru)) && g.questions.every((q) => /[а-яё]/i.test(q.ru)), `${id}: in Russian`);
    assert.ok(!/[一-鿿]/.test(patternFurigana5(g.pattern).replace(/\{[^}]*\}/g, '')), `${id}: furigana over the pattern`);
    assert.ok(BUILD[id] && buildOf(g), `${id}: Build the sentence`);
    assert.ok(drillOf(lessonOfPoint5(id)!)!.questions.filter((q) => q.point === id).length === 3, `${id}: three drill questions`);
    assert.ok(GRAMMAR_R6.filter((x) => grammarHaystackR6(x).includes(normSearchR6(typed[id]))).some((x) => x.id === id), `${id}: found as "${typed[id]}"`);
    // Master Fumi says a word, not 「つ」, 「て」 or an English note
    assert.ok(!/[A-Za-z]{3,}/.test(spokenPattern5(g.pattern)) && spokenPattern5(g.pattern).length > 2, `${id}: ${spokenPattern5(g.pattern)}`);
  }
  // new lessons at the end of their levels: a lesson someone has passed stays passed
  for (const l of GRAMMAR_LESSONS) if (l.points.some((p) => added.includes(p.id))) assert.ok(l.points.every((p) => added.includes(p.id)), l.id);
  assert.deepEqual(['n5-l20', 'n4-l19', 'n4-l20'].map((id) => GRAMMAR_LESSONS.find((l) => l.id === id)?.points.length), [4, 4, 3]);
  // the drills: places, a counter for people and one for flat things; んです or なんです by what comes before; 始まる with が, 始める with を
  assert.deepEqual(drillOf(lessonOfPoint5('n5-koko')!)!.choices, ['どこ', 'あそこ', 'の中', 'が', '三人', '三枚']);
  const d19 = drillOf(lessonOfPoint5('n4-n-desu')!)!;
  for (const q of d19.questions) if (q.answer === 1) assert.ok(/試験＿＿/.test(plainJp3(q.jp)), q.jp);
  assert.ok(d19.points[5] === null, '作りました is the trap: never before a noun');
  for (const q of drillOf(lessonOfPoint5('n4-jita')!)!.questions.filter((x) => x.point === 'n4-jita')) {
    const before = plainJp3(q.jp).split('＿＿')[0];
    assert.ok(q.answer === 4 ? before.endsWith('が') : before.endsWith('を'), q.jp);
  }
  // いただけませんか is one piece, not いた|だけ|ません|か
  assert.ok(buildOf(grammarById3('n4-te-itadakemasenka')!)!.tiles.some((t) => plainJp3(t).startsWith('いただけませんか')));
  assert.equal(SAGE_AT, GRAMMAR3.length, 'Grammar Sage: every topic');
  const ru = src('src/client/grammarui.ts');
  for (const s of ["counting: 'счёт'", "'a cause': 'причина'", "adverbs: 'наречия'", "'verb pairs': 'пары глаголов'", "'a verb before a noun': 'глагол перед существительным'"]) assert.ok(ru.includes(s), s);
  const wn = src('src/client/whatsnew.ts');
  assert.ok(wn.includes('"Grammar: 11 new topics in 3 new lessons') && wn.includes('"Грамматика: 11 новых тем в 3 новых уроках'));
});

test("0.9.9.9.9.9 round 8 lock screen: a deck's words, a new ten each day - and the days ahead kept on the phone", () => {
  // (the owner: "i selected all spells on my lock screen, but the same 10 keep appearing for the 3rd day, it should show the
  // new 10 from my deck the next day" - the first ten in order, and a word not studied has no due day: the order never moved)
  const words = Array.from({ length: 3000 }, (_, i) => ({ kanji: `w${i}` }));
  const seenOn = (r: ReturnType<typeof planDaysR8>) => r.days.map(([, ws]) => ws.map((w) => w.kanji));
  // three days, the game opened each day: three different tens
  const d1 = planDaysR8(words, 10, 100, 1, 'all|10'), d2 = planDaysR8(words, 10, 101, 1, 'all|10', d1.keep), d3 = planDaysR8(words, 10, 102, 1, 'all|10', d2.keep);
  const three = [...seenOn(d1), ...seenOn(d2), ...seenOn(d3)];
  assert.equal(new Set(three.flat()).size, 30, 'thirty words, none twice');
  // sent again the same day (the window, another start of the app): the same ten
  assert.deepEqual(seenOn(planDaysR8(words, 10, 101, 1, 'all|10', d2.keep)), seenOn(d2));
  // the days ahead: each its own ten, and the day that comes is the one planned
  const ahead = planDaysR8(words, 10, 100, 16, 'all|10');
  assert.equal(new Set(seenOn(ahead).flat()).size, 160);
  assert.deepEqual(seenOn(planDaysR8(words, 10, 101, 16, 'all|10', ahead.keep))[0], seenOn(ahead)[1]);
  // every word has had its day: round again; a deck smaller than a day's words shows them all each day
  const small = Array.from({ length: 25 }, (_, i) => ({ kanji: `s${i}` }));
  const r = planDaysR8(small, 10, 100, 4, 'k');
  assert.ok(seenOn(r).every((ws) => ws.length === 10 && new Set(ws).size === 10));
  assert.deepEqual(seenOn(planDaysR8(small.slice(0, 4), 10, 100, 2, 'k')), [['s0', 's1', 's2', 's3'], ['s0', 's1', 's2', 's3']]);
  assert.deepEqual(seenOn(planDaysR8([], 10, 100, 2, 'k')), [[], []]);
  // another choice (decks, how many) plans again, but the days gone by still count as had
  const other = planDaysR8(words, 5, 101, 1, 'all|5', d1.keep);
  assert.ok(seenOn(other)[0].every((w) => !seenOn(d1)[0].includes(w)));
  const lk = src('src/client/lockkanji.ts');
  assert.ok(lk.includes('const ahead = wordsOn() && !!phone()?.deckDays;') && lk.includes("items: items.map((it, i) => ({ ...it, day: ahead ? all[i].day : 0 }))"), 'the days ahead only to an app that keeps them');
  assert.ok(lk.includes('if (deck) p.dayPlan = deck.keep;'), 'the plan kept with the choice');
  assert.ok(lk.includes("ui.onScreen((s) => { if (s === 'menu') again(); });") && lk.includes("if (document.visibilityState === 'visible' && doneDay >= 0) again();"), 'once a day, not once a session');
  const j = src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockKanji.java');
  assert.ok(j.includes('static java.util.List<Item> deckToday(Data d, long today) {') && j.includes('.put("deckDays", true);'));
  assert.ok(!/"deck"\.equals\(d\.mode\)\) return d\.items\[/.test(j), "a deck's word is today's, not any of what was sent");
  assert.ok(APP_BUILD_NEEDS_R5 >= 4); // (round 10: 5 - the brush)
  assert.ok(src('mobile/android/app/src/main/java/com/kanjiwizards/app/MainActivity.java').includes(`public int appBuild() { return ${APP_BUILD_NEEDS_R5}; }`));
});

// ── 0.9.9.9.9.9 round 9 ──
test('0.9.9.9.9.9 round 9 Daily leagues: a move up gives a League shield; it saves you once from moving down, and the next move up gives a whole one again', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { DailyService, DAILY_WORDS, dailyWords, shieldOf } = await import('../src/server/study/DailyService');
  const { ProgressService } = await import('../src/server/study/ProgressService');
  const store = new MemoryStore();
  let now = Date.parse('2026-12-14T08:00:00Z');
  const daily = new DailyService(store, new ProgressService(store), () => now);
  const run = async (id: string, day: string, league: string, right: number) => {
    now = Date.parse(`${day}T08:00:00Z`);
    await daily.start((await store.findById(id))!, day);
    const words = dailyWords(day, league as never);
    let r;
    for (let i = 0; i < DAILY_WORDS; i++) { r = await daily.answer((await store.findById(id))!, i < right ? words[i].reading : 'zzz'); now += 1000; }
    return r!.done!;
  };
  const me = async (id: string) => (await store.findById(id))!;
  const u = await store.create({ username: 'shielded', passwordHash: 'x', role: 'user' } as never);
  await store.update(u.id, { unlocks: ['dleague:N5'] });
  assert.equal(shieldOf(await me(u.id)), null, 'none before a move up');
  const up = await run(u.id, '2026-12-14', 'N5', 8);
  assert.equal(up.promoted, 'N4'); assert.equal(up.shield, true);
  assert.equal(shieldOf(await me(u.id)), 'N4');
  assert.equal((await daily.overview(await me(u.id), '2026-12-15')).shield, 'N4', 'the Daily page shows it');
  // a middling day keeps it
  const mid = await run(u.id, '2026-12-15', 'N4', 4);
  assert.equal(mid.shield, true); assert.equal(shieldOf(await me(u.id)), 'N4');
  // a day that would move you down: the shield breaks instead
  const saved = await run(u.id, '2026-12-16', 'N4', 1);
  assert.equal(saved.demoted ?? null, null); assert.equal(saved.shielded, 'N4'); assert.equal(saved.shield, false);
  assert.equal(shieldOf(await me(u.id)), null, 'used up');
  assert.ok((await me(u.id)).unlocks!.includes('dleague:N4'), 'still in N4');
  // only once: the next such day moves you down
  const down = await run(u.id, '2026-12-17', 'N4', 2);
  assert.equal(down.demoted, 'N5'); assert.equal(down.shielded ?? null, null);
  // the next move up gives a whole one again
  const again = await run(u.id, '2026-12-18', 'N5', 9);
  assert.equal(again.promoted, 'N4'); assert.equal(again.shield, true); assert.equal(shieldOf(await me(u.id)), 'N4');
  assert.equal((await me(u.id)).unlocks!.filter((x) => x.startsWith('dshield:')).length, 1, 'one at a time');
  // the client: beside your league, explained, and the moment it saves you
  const lu = src('src/client/leagueup.ts'), dui = src('src/client/dailyui.ts');
  assert.ok(lu.includes('export function shieldChip(') && lu.includes('export function explainShield(') && lu.includes('export function showShieldSaved('));
  assert.ok(dui.includes('if (r.done.shielded) { const kept = r.done.shielded; setTimeout(() => showShieldSaved(kept), 1400); }'));
});

test('0.9.9.9.9.9 round 9 lock screen: New words any time; decks of kana words (Onomatopoeia) go on the phone; a preview in the window', async () => {
  const { planDays, newWordsToday, phoneWords } = await import('../src/shared/lockword');
  const words = Array.from({ length: 40 }, (_, i) => ({ kanji: `w${i}` }));
  const kanji = (r: ReturnType<typeof planDays>) => r.days[0][1].map((w) => w.kanji);
  const d1 = planDays(words, 10, 200, 1, 'k');
  const first = kanji(d1);
  const d2 = planDays(words, 10, 200, 1, 'k', newWordsToday(d1.keep, 200, first, 'k'));
  const second = kanji(d2);
  assert.equal(second.length, 10); assert.ok(second.every((w) => !first.includes(w)), 'ten others, the same day');
  const d3 = planDays(words, 10, 200, 1, 'k', newWordsToday(d2.keep, 200, second, 'k'));
  assert.ok(kanji(d3).every((w) => !first.includes(w) && !second.includes(w)));
  assert.deepEqual(kanji(planDays(words, 10, 200, 1, 'k', d3.keep)), kanji(d3), 'kept until asked again');
  // which words go on the phone: kanji words; a deck with none gives its kana words (not romaji, not too long)
  assert.deepEqual(phoneWords([{ kanji: 'ワンワン' }, { kanji: 'ドキドキ' }, { kanji: 'wanwan' }, { kanji: '' }]).map((w) => w.kanji), ['ワンワン', 'ドキドキ']);
  assert.deepEqual(phoneWords([{ kanji: '食べる' }, { kanji: 'ワンワン' }, { kanji: '食べられなかった' }]).map((w) => w.kanji), ['食べる']);
  const lk = src('src/client/lockkanji.ts');
  assert.ok(lk.includes("import { fitPreviewText, lockPreview } from './lockpreview';") && lk.includes('newWordsToday(') && lk.includes('phoneWords('));
  assert.ok(src('src/client/lockpreview.ts').includes('export function lockPreview('));
  for (const t of ['day', 'sunset', 'night']) assert.ok(statSync(`public/bg/lock-${t}.webp`).size < 60_000, `the ${t} painting, small`);
});

test('0.9.9.9.9.9 round 9 dictionary: the rest of JMdict on the server - 夢見 finds 夢見, 夢見る, 夢見心地 …', async () => {
  const { DictMore } = await import('../src/server/study/DictMore');
  const { Dictionary } = await import('../src/shared/dict');
  const more = new DictMore();
  assert.ok((await more.size()) > 150_000, 'about 182,000 words');
  const r = await more.search('夢見');
  const ks = r.words.map((w) => w.k[0]);
  for (const k of ['夢見', '夢見る', '夢見心地', '夢見がち']) assert.ok(ks.includes(k), k);
  assert.ok(Object.keys(r.tags).length > 0, 'with the names of their tags');
  assert.ok((await more.search('dreamy')).words.length > 0, 'by an English meaning');
  assert.ok((await more.search('yumemi')).words.some((w) => w.k[0] === '夢見'), 'by romaji');
  assert.equal((await more.search('a')).words.length, 0, 'not for one letter');
  // the app joins them to its own dictionary, once
  const d = new Dictionary(JSON.parse(src('public/dict.json')), []);
  const n0 = d.words.length;
  assert.ok(!d.search('夢見', 30).some((e) => e.kanji[0] === '夢見る'), 'the common words alone lack it');
  assert.equal(d.add(r.words, r.tags), r.words.length);
  assert.equal(d.add(r.words, r.tags), 0, 'not twice');
  assert.equal(d.words.length, n0 + r.words.length);
  const hits = d.search('夢見', 10).map((e) => e.kanji[0]);
  assert.equal(hits[0], '夢見'); assert.ok(hits.includes('夢見る'));
  assert.equal(d.search('夢見た', 5)[0]?.kanji[0], '夢見る', 'a form of it');
  // served at /api/dict/more, asked a moment after the typing stops, in the dictionary and its side panel
  assert.ok(src('src/server/router.ts').includes("url === '/api/dict/more'"));
  assert.ok(src('src/client/dictui.ts').includes('export function thenMore(') && src('src/client/dictrail.ts').includes('thenMore(q, () => n === busy'));
  assert.ok(src('CREDITS.md').includes('data/dict-more.br'));
});

test('0.9.9.9.9.9 round 9 kana: a tapped kana opens its own window - big, its sound, the hook, its picture, ‹ › through the chart', async () => {
  const { hookBase, kanaPicKey, kanaPicFile, isKanaPicKey } = await import('../src/shared/kanahooks');
  assert.equal(hookBase('あ'), 'あ'); assert.equal(hookBase('が'), 'か'); assert.equal(hookBase('きゃ'), 'き'); assert.equal(hookBase('ぎょ'), 'き'); assert.equal(hookBase('パ'), 'ハ'); assert.equal(hookBase('x'), null);
  assert.equal(kanaPicKey('ぴゃ', true), 'ひ.ru');
  assert.equal(kanaPicFile('あ'), 'hira-a.svg'); assert.equal(kanaPicFile('ヲ.ru'), 'kata-wo-ru.svg');
  assert.ok(isKanaPicKey('こ.ru') && !isKanaPicKey('食') && !isKanaPicKey('が'));
  // a picture painted for a hook (when the server paints pictures): the English hook, or the Russian, no characters in it
  const { kanaPrompt } = await import('../src/server/mnemonics');
  const p = kanaPrompt('こ')!;
  assert.ok(p.includes('koi') && p.includes('"ko"') && !/[\u3040-\u30ff]/.test(p));
  assert.ok(kanaPrompt('こ.ru')!.includes('карпа')); assert.equal(kanaPrompt('食'), null);
  assert.ok(src('src/server/router.ts').includes("if (!isKanaPicKey(ch) && ([...ch].length !== 1 || !/\\p{Script=Han}/u.test(ch))) return res(400, { error: 'One kanji' });"));
  const k = src('src/client/kanaui.ts');
  assert.ok(k.includes("showHook(c); openKanaWindow(c); };"), 'opened by a tap');
  assert.ok(k.includes("void showStrokeOrder(strokes, k.ch, { kana: true, stepMs: 640 });") && k.includes('kanaArt(key, art,'));
  assert.ok(src('src/client/strokes.ts').includes("`↻ ${tr('Replay')}`"), 'Replay in Russian too');
  assert.ok(src('public/style.css').includes('dialog.kw-dialog {'));
  // the pictures: every kana drawn as vector art (scripts/kana-art.mts), one for the English hook and one for the Russian -
  // small, whole SVG files, no attribute written twice in a tag (that breaks the picture), shown before the painter is asked
  const { KANA_HOOKS } = await import('../src/shared/kanahooks');
  let files = 0;
  for (const ch of Object.keys(KANA_HOOKS)) for (const ru of [false, true]) {
    const f = `public/kana/${kanaPicFile(kanaPicKey(ch, ru)!)}`;
    const svg = src(f); files++;
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">') && svg.endsWith('</svg>') && svg.length < 8000, f);
    for (const tag of svg.match(/<[^>]+>/g)!) { const names = [...tag.matchAll(/\s([\w:-]+)=/g)].map((m) => m[1]); assert.equal(new Set(names).size, names.length, `${f}: ${tag.slice(0, 60)}`); }
  }
  assert.equal(files, 184);
  assert.ok(k.includes("if (file) img.src = `/kana/${file}`;") && k.includes('img.onerror = () => void aiPicture(key, art, shown);'), 'the drawing first, the painter after');
  assert.ok(src('public/style.css').includes('.kw-pic.has-art :where(.kw-swap):is(*, #kw#kw) { display: inline-flex;'), 'Stroke order shows beside a picture');
});

test('0.9.9.9.9.9 round 9 round icons in the middle; no menu effects in Settings on a phone; the kanji window with a + for decks', () => {
  const css = src('public/style.css'), html = src('public/index.html');
  const fix = css.indexOf(':where(.msg-mute, .msg-emoji-btn, .msg-attach-btn, .msg-gif-btn, #msgSend, .set-close, .wb-icon, .kp-top .kp-back, .ud-dialog .dlg-x):is(*, #kw#kw) {');
  assert.ok(fix > 0 && css.slice(fix, fix + 260).includes('padding-inline: 0;'), 'the round 8 buttons\' padding no longer pushes the icon aside');
  assert.equal(html.split('class="toggle-row decor-row"').length - 1, 2);
  assert.ok(/@media \(pointer: coarse\) \{\s*\.toggle-row\.decor-row \{ display: none; \}/.test(css), 'Magic circle and Floating kanji only where they show');
  const kh = src('src/client/kanjihelp.ts'), dk = src('src/client/decks.ts');
  assert.ok(kh.includes('function tools(') && dk.includes('function openAddMenu(') && /wordHooks\.addTo = \(w, id[^)]*\) => addButton\(w, id/.test(dk));
  const wn = src('src/client/whatsnew.ts');
  for (const k of ['about 182,000 more words', 'opens in a window of its own', 'the League shield', 'Settings shows a preview of your phone', 'Onomatopoeia and your own', 'a round + that opens your decks', 'icons in the middle again', 'Magic circle and Floating kanji are gone']) assert.ok(wn.includes(k), k);
  for (const k of ['ещё около 182 000 слов', 'в отдельном окне', 'Щит лиги', 'превью телефона', 'Ономатопея и ваши', 'круглая кнопка +', 'снова по центру', '«Магический круг»']) assert.ok(wn.includes(k), k);
});

// 0.9.9.9.9.9 (round 10): the deck filter by romaji, GIFs you can take out (24 at most), a week for guests and a banner
// that says so, Fumi after the first battle, each account its own grammar, the music stepping back for voices, the staff's
// sound when the spell lands, the lock screen's kinds of words, the phone menu on one screen, the new opening
test('0.9.9.9.9.9 round 10 a deck\'s filter finds romaji like the dictionary', async () => {
  const { readingHas } = await import('../src/shared/kana');
  for (const [r, q] of [['にくむ', 'nikumu'], ['にくむ', 'NIKUMU'], ['にくむ', 'nikum'], ['しんぶん', 'shimbun'], ['しんぶん', 'sinbun'], ['とうきょう', 'tokyo'], ['とうきょう', 'tōkyō'], ['とうきょう', 'toukyou'], ['コーヒー', 'kouhii'], ['きって', 'kitte'], ['しんよう', 'shinyou'], ['にくむ', 'くむ'], ['にくむ', '']] as const)
    assert.ok(readingHas(r, q), `${r} / ${q}`);
  assert.ok(!readingHas('にくむ', 'taberu'));
  assert.ok(src('src/client/decks.ts').includes('readingHas(r.reading, f)'));
});

test('0.9.9.9.9.9 round 10 GIFs: a ✕ on each of yours, 24 at most', () => {
  const g = src('src/client/gifpicker.ts');
  assert.ok(g.includes('export const MAX_GIFS = 24;'));
  assert.ok(g.includes("if (m.saved.length >= MAX_GIFS) { ui.toast(tr('Your GIFs are full - remove one first (its ✕ in the GIF panel)'), 4500); return false; }"));
  assert.ok(g.includes("const del = h('button', 'gif-del');") && g.includes("tr('Remove from my GIFs')"), 'each saved GIF has its ✕');
});

test('0.9.9.9.9.9 round 10 guests: gone after a week away, and told so where they can\'t miss it', async () => {
  const { GUEST_TTL_DAYS, GUEST_TTL_MS } = await import('../src/server/auth/AuthService');
  assert.equal(GUEST_TTL_DAYS, 7); assert.equal(GUEST_TTL_MS, 7 * 86_400_000);
  const html = src('public/index.html');
  assert.ok(html.includes('<div id="guestWarn" class="guest-warn" hidden>') && html.includes('<b>You are a guest</b><span>Unsaved progress is deleted after 7 days away.</span>'));
  assert.ok(html.indexOf('id="guestWarn"') < html.indexOf('id="studyLock"'), 'at the top of the menu');
  assert.ok(src('src/client/ui.ts').includes("$('guestWarn').hidden = !user?.guest;") && src('src/client/main.ts').includes("ui.$('guestWarnSave').onclick = () => saveGuest();"));
  assert.ok(src('src/client/tutorial.ts').includes('function guestNudge()'), 'and Fumi says it once more after the tour');
});

test('0.9.9.9.9.9 round 10 grammar is each account\'s own (a guest had the admin\'s N2)', () => {
  const g = src('src/client/grammarui.ts');
  assert.ok(g.includes('const KEY = () => `kb:grammar:${who}`;') && g.includes('const PLACED_KEY = () => `kb:grammarPlaced:${who}`;'));
  assert.ok(g.includes('export function setGrammarUser(id: string)'));
  assert.ok(src('src/client/main.ts').includes('setGrammarUser(u.id);'));
});

test('0.9.9.9.9.9 round 10 the music steps back while words are spoken; the staff sounds when the spell lands', () => {
  const a = src('src/client/audio.ts'), v = src('src/client/voice.ts'), m = src('src/client/main.ts');
  assert.ok(a.includes('export function duckMusic(on: boolean)') && a.includes('export function setMusicCalm(on: boolean)') && a.includes('const DUCKED = 0.25, CALM = 0.55;'));
  const sw = v.slice(v.indexOf('export async function speakWord'), v.indexOf('export async function speakWord') + 600);
  assert.ok(sw.includes('duckMusic(true);') && sw.includes('} finally { duckMusic(false); }'));
  assert.ok(m.includes("audio.setMusicCalm(s === 'grammar' || s === 'clash');"));
  const cs = m.slice(m.indexOf('async function castSoundAfter'), m.indexOf('async function castSoundAfter') + 600);
  assert.ok(cs.includes('await said;') && cs.includes('await Promise.race([myLanding.done, wait(finisherUntil ? 3500 : 2000)]);'), 'after the word and the landing (2 s at most; longer in the finisher)');
  assert.ok(m.includes("if (caster === 'me') myLanding = { at: performance.now(), done: landed.catch(() => {}) };"));
});

test('0.9.9.9.9.9 round 10 Fumi after the first battle: the results, then the menu, then (a guest) saving', () => {
  const t = src('src/client/tutorial.ts');
  for (const k of ['const RESULTS_TOUR: Step[] = [', 'const AFTER_TOUR: Step[] = [', 'function afterBattle()', 'function menuTour()']) assert.ok(t.includes(k), k);
  const after = t.slice(t.indexOf('const AFTER_TOUR'), t.indexOf('function afterBattle'));
  for (const id of ['#dailyBtn', '#studyBtn', '#grammarBtn', '#quizzesBtn', '#kanaBtn', '#progressBtn', '#guestWarn:not([hidden])', '#gamesBtn']) assert.ok(after.includes(id), id);
  assert.ok(src('test/v099996.test.ts').includes("el('button', 'pill', 'Skip the battle')") && t.includes("el('button', 'pill', 'Skip the battle')"));
});

test('0.9.9.9.9.9 round 10 the lock screen: New, Learning, Learned, Mastered - any mix, the day\'s ten at random', async () => {
  const { WORD_KINDS, wordKind, seededOrder } = await import('../src/shared/lockword');
  assert.deepEqual([...WORD_KINDS], ['new', 'learning', 'learned', 'mastered']);
  assert.equal(wordKind({ state: 'new' }), 'new'); assert.equal(wordKind({ state: 'relearning' }), 'learning');
  assert.equal(wordKind({ state: 'review', intervalDays: 5 }), 'learned'); assert.equal(wordKind({ state: 'review', intervalDays: 21 }), 'mastered');
  const words = Array.from({ length: 40 }, (_, i) => ({ kanji: `語${i}` }));
  const a = seededOrder(words, 7), b = seededOrder(words, 7), c = seededOrder(words, 8);
  assert.deepEqual(a, b, 'the same seed, the same order'); assert.notDeepEqual(a, c); assert.equal(new Set(a).size, 40);
  assert.notDeepEqual(a.slice(0, 10), words.slice(0, 10), 'not the first ten');
  const k = src('src/client/lockkanji.ts');
  assert.ok(k.includes("'Those decks have no words of the kinds ticked.'") && k.includes("'Pick at least one'"));
});

test('0.9.9.9.9.9 round 10 the opening and the phone menu', () => {
  const html = src('public/index.html'), css = src('public/style.css'), ui = src('src/client/ui.ts');
  const boot = html.slice(html.indexOf('id="bootScreen"'), html.indexOf('id="wakeScreen"'));
  // (round 12: the game's one logo, its strokes uncovered by plain boxes that slide - the graphics chip's work, no masks)
  assert.equal(boot.split('<i class="bs" style="').length - 1, 16, '漢字 written stroke by stroke (the hat is the roof of 字)');
  assert.ok(!boot.includes('mask='), 'no masks: they were painted again every frame');
  assert.ok(ui.includes("const bootWatch = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => { if (document.querySelector('dialog[open]')) hideBootScreen(true); });"), 'a window at the start ends the opening');
  assert.ok(css.includes('#menu .mc-cards > :is(#kanaBtn, #dailyBtn, #studyBtn, #quizzesBtn)'), 'the small cards in a row each');
  assert.ok(!/@media[^{]*prefers-reduced-motion\s*:\s*reduce/.test(css), 'the opening runs with Windows animation effects off');
  assert.ok(!html.includes('☰') && !html.includes('⎋') && !html.includes('Cast ✦'), 'no decorations on buttons');
  assert.ok(src('scripts/check-ru.mts').includes('<(?!input\\b)([a-z]+)'), 'the Russian check no longer skips the page after a Japanese input');
  const wn = src('src/client/whatsnew.ts');
  for (const k of ['a new opening', 'You can keep up to 24', 'Master Fumi explains the results', 'any mix', 'fits on one screen', 'written as a brush pen (筆ペン) writes']) assert.ok(wn.includes(k), k);
  for (const k of ['новая заставка', 'Сохранить можно до 24', 'Мастер Фуми объясняет итоги', 'в любом сочетании', 'помещается на один экран', 'пишутся как кистевой ручкой']) assert.ok(wn.includes(k), k);
});

test('0.9.9.9.9.9 round 10 the kanji written with a brush pen: the opening, the lock screen and its preview', async () => {
  const { brushOutline, centreLine, ending, brushWidth, brushTip } = await import('../src/shared/brush');
  const { Recognizer } = await import('../src/server/handwriting/recognizer');
  const { fittedPoints } = await import('../src/shared/lockword');
  const rec = Recognizer.fromFile();
  const kinds = (ch: string) => fittedPoints(rec.strokes(ch)!, 84).map((p) => ending(centreLine(p, 7 * 0.35), 7).kind);
  assert.deepEqual(kinds('人'), ['sweep', 'wave'], '人: a sweep down-left, then one that swells and sweeps');
  assert.equal(kinds('水')[0], 'hook', '水 starts with a hook');
  assert.deepEqual(kinds('漢').slice(0, 3), ['dot', 'dot', 'rise'], '氵: two dots and a rising stroke');
  // a shape, not a line: wider where it lands than where a sweep ends, and every point within reach of the line
  const s = fittedPoints(rec.strokes('人')!, 84)[0];
  const poly = brushOutline(s, 7);
  assert.ok(poly.length > 20 && poly.every((p) => p.every(Number.isFinite)));
  const e = ending(centreLine(s, 7 * 0.35), 7);
  assert.ok(brushWidth(8, 60, 7, e) > 1 && brushWidth(60, 60, 7, e) < 0.2, 'presses in, sweeps away');
  assert.ok(brushOutline(s, 7, 0.3).length < poly.length, 'part of it while it is written');
  assert.ok(brushTip(fittedPoints(rec.strokes('水')!, 84)[0], 7), 'a hook flicks on past its last point');
  // the phone draws the same (Brush.java, step for step - checked point for point when it was written)
  const j = src('mobile/android/app/src/main/java/com/kanjiwizards/app/Brush.java'), lk = src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockKanji.java');
  assert.ok(j.includes('TIP_A = 1.15, TIP_B = 0.85') && j.includes('STEP = 0.35') && src('src/shared/brush.ts').includes('TIP_A = 1.15, TIP_B = 0.85'));
  assert.ok(lk.includes('static final float BRUSH = 4.8f;') && src('src/client/lockpreview.ts').includes('const BRUSH = 4.8;'));
  assert.ok(lk.includes('c.drawPath(Brush.path(Brush.outline(pts, BRUSH, part), cx, cy, u), ink);') && lk.includes('c.drawPath(Brush.path(Brush.outline(st, BRUSH, 1), cx, cy, u), ghost);'));
  assert.ok(src('src/client/lockpreview.ts').includes("ink.append(el('path', { d: shape, mask: `url(#${id}m${i})` }));"));
  assert.ok(src('public/style.css').includes('.lkp-mask { stroke-dasharray: 1 1.1; stroke-dashoffset: 1.05;'), 'no dot of a stroke before its turn');
  const { APP_BUILD_NEEDS } = await import('../src/shared/version');
  assert.ok(APP_BUILD_NEEDS >= 5, 'the phone needs the new app for it'); // (round 11: 6)
});

// ── 0.9.9.9.9.9 round 11 ──────────────────────────────────────────────────────────────────────────────────────────────
test('0.9.9.9.9.9 round 11 every character has its strokes (KanjiVG): 騙, katakana, small kana, 々, ー - no font in their place', async () => {
  const { StrokeData } = await import('../src/server/handwriting/strokeData');
  const kvg = new StrokeData();
  assert.ok(kvg.size > 6500, 'the whole of KanjiVG, not the recogniser\'s 2,284');
  const n = (c: string) => kvg.strokes(c)?.length ?? 0;
  assert.equal(n('騙'), 19); assert.equal(n('駆'), 14); assert.equal(n('ア'), 2); assert.equal(n('ゅ'), 2); assert.equal(n('っ'), 1); assert.equal(n('々'), 3); assert.equal(n('ー'), 1); assert.equal(n('ぎ'), 6);
  for (const c of ['騙', 'ア', 'ゅ']) for (const st of kvg.strokes(c)!) for (const [x, y] of st) assert.ok(x > -5 && x < 115 && y > -5 && y < 115, 'in KanjiVG\'s 109 box');
  // (smooth: a curve is many points, not one every 20 units)
  assert.ok(kvg.strokes('の')![0].length > 12);
  assert.equal(new StrokeData('no/such/file.br').strokes('人'), null, 'no file: none (the recogniser answers)');
  assert.ok(src('src/server/index.ts').includes('strokes: (ch) => strokeData.strokes(ch) ?? recognizer.strokes(ch)'));
  // a small kana is written small and low in a word, as in print
  const { wordShape } = await import('../src/shared/lockword');
  const box = (pts: number[][][]) => { const a = pts.flat(); const ys = a.map((p) => p[1]), xs = a.map((p) => p[0]); return { h: Math.max(...ys) - Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), mid: (Math.max(...ys) + Math.min(...ys)) / 2 }; };
  const big = box(wordShape(['ゆ'], (c) => kvg.strokes(c)).pts), small = box(wordShape(['ゅ'], (c) => kvg.strokes(c)).pts);
  assert.ok(Math.max(small.h, small.w) < Math.max(big.h, big.w) * 0.65 && small.mid > big.mid + 8);
  assert.deepEqual(wordShape([...'ぎゅうぎゅう'], (c) => kvg.strokes(c)).glyphs, [], 'every character drawn, none typed in a font');
});

test('0.9.9.9.9.9 round 11 the + menu ticks the decks a word is in already', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { StudyService } = await import('../src/server/study/StudyService');
  const { VOCAB } = await import('../src/server/vocab');
  const store = new MemoryStore();
  const study = new StudyService(store);
  const me = await store.create({ username: 'ann', passwordHash: 'scrypt$x$y', role: 'user', email: 'ann@example.com' });
  const hit = VOCAB.find((v) => v.kanji === '水')!;
  assert.ok(hit, 'the dictionary has 水');
  assert.deepEqual(await study.decksWith(me, '水'), []);
  await study.addToDeck(me, 'all', [hit.id]);
  assert.deepEqual(await study.decksWith(me, '水'), ['all']);
  await study.addToDeck(me, 'custom', [hit.id]);
  assert.deepEqual((await study.decksWith(me, ' 水 ')).sort(), ['all', 'custom'], 'every deck it is in');
  assert.deepEqual(await study.decksWith(me, '火'), []);
  assert.deepEqual(await study.decksWith(me, ' '), []);
  const d = src('src/client/decks.ts');
  assert.ok(d.includes('await api.decksWith(w?.kanji ?? word, w?.id)') && d.includes("if (it.classList.contains('done')) { ui.toast("), 'ticked, and not sent twice');
});

test('0.9.9.9.9.9 round 11 every choice of several looks the same: a box that ticks, the chosen one edged', () => {
  const css = src('public/style.css'), d = src('src/client/decks.ts'), k = src('src/client/kanaui.ts');
  assert.ok(css.includes(':where(.ks-row)::before, .mc-tick:is(*, #kw), .kp-am-ok:is(*, #kw), .lkw-deck-box:is(*, #kw) {'));
  assert.ok(css.includes('label.chip > input[type="checkbox"]:is(*, #kw#kw) { display: inline-grid;') && css.includes('label.chip.on::before { content: none; display: none; }'), 'a chip shows its box, no ✓ badge');
  assert.ok(!d.includes("? '✓ ' : ''") && !k.includes('`✓ ${tr(\'All\')}`') && !d.includes("tick.textContent = on ? '✓' : '';"), 'no ✓ typed into the text');
});

test('0.9.9.9.9.9 round 11 the menu: the kanji of the day on a phone too, the links in one line, Admin at the top, four quiet icons', () => {
  const html = src('public/index.html'), css = src('public/style.css'), kd = src('src/client/kanjiday.ts');
  assert.ok(kd.includes('NEED_PHONE = 104') && kd.includes('box.hidden = room < (phone() ? NEED_PHONE : NEED);'));
  assert.ok(kd.includes("import { brushOutline"), 'written with the lock screen\'s brush');
  assert.ok(css.includes('#menu .menu-foot:is(*, #kw) { flex-wrap: nowrap; gap: 6px; }') && !css.includes('#menu .menu-foot:is(*, #kw) { flex-wrap: nowrap; gap: 6px; margin-top: 10px; }'), 'one line, still at the bottom');
  assert.ok(html.indexOf('id="adminBtn"') > html.indexOf('class="audio-ctl') && !html.slice(html.indexOf('class="menu-foot'), html.indexOf('class="menu-foot') + 2000).includes('id="adminBtn"'));
  // line icons, one stroke weight, one detail each in its colour; no tile, no seal
  for (const id of ['customizeBtn', 'progressBtn', 'historyBtn', 'menuSettingsBtn']) {
    const b = html.slice(html.indexOf(`id="${id}"`), html.indexOf('</button>', html.indexOf(`id="${id}"`)));
    assert.ok(/<span class="mn-ic" aria-hidden="true"><svg viewBox="0 0 24 24">/.test(b) && b.includes('class="ac"') && !b.includes('data-k='), id);
  }
  const nav = css.slice(css.indexOf('/* 0.9.9.9.9.9 (round 11, the owner, after a glass strip and brush seals'));
  assert.ok(nav.includes('stroke-width: 1.75; stroke-linecap: round;') && nav.includes('#menu .mc-nav-btn .mn-ic > svg .ac { fill: var(--mn-c); stroke: none; }'));
  assert.ok(nav.includes('#menu .mc-nav-btn:is(:hover, :focus-visible) .mn-txt b::after { transform: scaleX(1); }'), 'the brush stroke under the name');
  assert.ok(nav.includes('#menu .mc-top:is(*, #kw) { display: flex; flex-direction: column; align-items: center; justify-content: center;'), 'centred on a computer');
  // (round 12: "not really visible" - one plain dark bar behind the four)
  assert.ok(nav.includes('border-radius: 20px; background: rgba(17, 12, 40, .9);'), 'easy to see: on a dark bar of their own');
  assert.ok(!css.includes('repeating-conic-gradient(color-mix(in srgb, var(--mn-c) 75%') && !css.includes('one glass strip of four'), 'the seals and the strip are gone');
});

test('0.9.9.9.9.9 round 11 Grammar Clash: a head with pips, place and everyone; the board shows who passed whom; a stage at the end', () => {
  const c = src('src/client/clash.ts'), css = src('public/style.css'), ru = src('src/client/i18n.ts');
  assert.ok(c.includes("$('clashTop').replaceChildren(...hud(r));") && c.includes("const pips = h('div', 'gc-pips'"));
  assert.ok(c.includes('const before = (p: ClashView[\'players\'][number]) => p.score - (p.last?.right ? p.last.points : 0);'), 'the board opens as it stood');
  assert.ok(c.includes("if (boardDrawn === key) return;") && c.includes("if (overDrawn === key) return;"), 'a chat line doesn\'t start the show over');
  assert.ok(c.includes('countUp(x.pts, before(x.p), x.p.score, 520);') && c.includes('translate3d(0, ${x.moved * step}px, 0)'), 'the points come in, the rows move past each other');
  for (const k of ['You took the lead!', '{name} takes the lead!', 'You overtook {names}!', '{name} overtook you!', '{name} is on fire: {n} in a row', 'You are on fire: {n} in a row', 'Right answers']) assert.ok(c.includes(`'${k}'`) && ru.includes(`"${k}":`), k);
  assert.ok(css.includes('.clash-screen .gc-top:not(.gc-top-start) { flex-direction: column; flex-wrap: nowrap;'), 'the head never wider than its panel');
  assert.ok(css.includes('.gc-layout { grid-template-columns: 340px minmax(0, 1fr) 280px; }') && css.includes('.gc-chatside { min-height: min(560px,'), 'a big chat on a computer');
  assert.ok(css.includes('.gc-confetti i {') && c.includes("stats.append(card(`${mine + 1} / ${list.length}`, 'Place')"));
  // one way back at the end, and Leave / Forfeit in the corner while the game is on
  assert.ok(c.includes('  b.hidden = over;') && c.includes("b.append(h('span', '', tr(r.ranked ? 'Forfeit' : 'Leave')));") && c.includes('  corner(r);'));
  assert.ok(c.includes("ui.confirmBox(ranked ? 'Forfeit this game?' : 'Leave the game?'") && ru.includes('"Forfeit this game?":'));
  const html = src('public/index.html');
  assert.ok(html.includes('<div class="clb-btns gc-over-btns"><button id="clashAgain" class="big" type="button"><svg') && html.includes('<span>Leave the room</span></button></div>'));
  assert.ok(css.includes('#clashOver .gc-over-btns:is(*, #kw#kw) { position: sticky; bottom: 12px;') && css.includes('grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr);'), 'two equal buttons that stay in reach');
  assert.ok(css.includes('#clash > #clashBack[hidden] { display: none !important; }'));
});

test('0.9.9.9.9.9 round 11 the 3D: levitation hovers; the left hand from below; Customize opens on its picture', () => {
  const a = src('src/client/arena3d.ts'), css = src('public/style.css'), st = src('src/client/study.ts'), sw = src('src/client/sw.js');
  assert.ok(!/@media[^{]*prefers-reduced-motion\s*:\s*reduce/.test(css));
  assert.ok(a.includes('const floatLift = (t: number) => 0.34 + Math.sin(t * 1.25) * 0.075;') && a.includes("if (myPose === 'float') camera.position.y += floatLift(time) * myPoseK;"), 'the corner view hovers too');
  assert.ok(!a.includes('fpLeft.scale.setScalar(Math.max(0.01, pk));'), 'no hand out of nothing');
  assert.ok(a.includes('snapshot() {') && a.includes("canvas.toBlob((b) => give(b), 'image/webp', 0.82)"));
  assert.ok(st.includes("const SNAP_CACHE = 'kw-snap', SNAP_URL = '/__snap/customize';") && st.includes("stage2.replaceChildren(Object.assign(document.createElement('img'), { className: 'cust-snap', src: snapNow.url, alt: '' }));"));
  assert.ok(sw.includes("const ASSETS = ['/bg/', '/models/', '/textures/', '/frames/', '/flames/', '/fonts/', '/music/', '/convene/', '/sounds/'];") && sw.includes('e.respondWith(keptFirst(req, url.pathname))'));
  assert.ok(!sw.includes("k.startsWith('kw-assets')"), 'kept across new builds');
});

test('0.9.9.9.9.9 round 11 the lock screen: the sky lanterns rise into the sky (app build 6)', async () => {
  const ls = src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockScene.java');
  assert.ok(ls.includes('p.rise = cy - up - SKY_TOP * s;') && ls.includes('float q = (float) (((t * p.speed / p.rise + p.go) % 1 + 1) % 1);'));
  assert.ok(ls.includes('c.drawBitmap(p.glow, null, dst, pic);'), 'its light alone travels: the valley it was cut from stays');
  const { APP_BUILD_NEEDS } = await import('../src/shared/version');
  assert.ok(APP_BUILD_NEEDS >= 6);
});

// 0.9.9.9.9.9 (round 12): one logo, the finisher, the dictionary's newer words offline, kana in your own decks, the one level
// picker, Undo after the +, the podium one place at a time, the music with the menu, the 2D background's own light
test('0.9.9.9.9.9 round 12 your own decks: a kana picked from the search goes in, and a refusal is said', async () => {
  const { MemoryStore } = await import('../src/server/db/Store');
  const { StudyService } = await import('../src/server/study/StudyService');
  const store = new MemoryStore();
  const study = new StudyService(store);
  const me = await store.create({ username: 'ann', passwordHash: 'scrypt$x$y', role: 'user', email: 'ann@example.com' });
  const deck = await study.decks.create(me.id, 'Kana');
  for (const ch of ['あ', 'ア', 'きゃ']) {
    const hit = study.search(ch)[0]; // (as the deck's window does: the kana's own entry is read "a" and means "hiragana")
    assert.equal(hit.kanji, ch);
    const r = await study.decks.addWords(me, deck.id, [{ kanji: hit.kanji, reading: hit.reading, meaning: hit.meaning }]);
    assert.equal(r.added, 1, ch); assert.equal(r.ids.length, 1); assert.deepEqual(r.skipped, []);
  }
  const cards = (await study.deckList(me, 'custom')).map((w) => [w.kanji, w.reading, w.meaning]).sort();
  assert.deepEqual(cards, [['あ', 'あ', 'a'], ['きゃ', 'きゃ', 'kya'], ['ア', 'ア', 'a']].sort(), 'read as written, its sound for a meaning');
  const again = await study.decks.addWords(me, deck.id, [{ kanji: 'あ', reading: 'a', meaning: 'hiragana' }]);
  assert.equal(again.added, 0, 'not twice');
  // Undo takes it out again by the ids the add gave
  const u = await study.decks.addWords(me, deck.id, [{ kanji: '水', reading: 'みず', meaning: 'water' }]);
  assert.ok((await study.decksWith(me, '水')).includes(`set:${deck.id}`) && (await study.decksWith(me, 'x', u.ids[0])).includes(`set:${deck.id}`), 'found by its id too');
  await study.decks.removeWords(me, deck.id, u.ids);
  assert.ok(!(await study.decksWith(me, '水')).includes(`set:${deck.id}`));
  const d = src('src/client/decks.ts');
  assert.ok(d.includes('if (!r.added && r.skipped.length) throw new Error(tr(r.skipped[0].why));') && d.includes('(await intoSet(openSet.id, w)).added > 0'), 'a word it can\'t take is never "added"');
  assert.ok(d.includes('ui.toastUndo(r.text, undoAdd(r.undo, r.word))'));
});

test('0.9.9.9.9.9 round 12 the dictionary offline: the newer words on the device, searched as on the server', async () => {
  const { searchMore, lineAt } = await import('../src/shared/dictmore');
  const words = [{ k: ['夢見'], r: ['ゆめみ'], s: [[['n'], 'dreaming', [], '']] }, { k: ['夢見る'], r: ['ゆめみる'], s: [[['v1'], 'to dream (of)', [], '']] }, { k: ['夕霧'], r: ['ゆうぎり'], s: [[['n'], 'evening mist', [], '']] }] as never[];
  const lines = { head: ['夢見\u0002ゆめみ', '夢見る\u0002ゆめみる', '夕霧\u0002ゆうぎり'], en: ['dreaming', 'to dream (of)', 'evening mist'], ru: ['', '', ''] };
  const source = { tags: { n: 'noun', v1: 'Ichidan verb' }, word: (i: number) => words[i], find: (p: 'head' | 'en' | 'ru', q: string, out: Set<number>) => lines[p].forEach((l, i) => { if (l.includes(q)) out.add(i); }) };
  assert.deepEqual(searchMore(source, '夢見').words.map((w) => w.k[0]), ['夢見', '夢見る']);
  assert.equal(searchMore(source, '夢見た').words[0]?.k[0], '夢見る', 'a form of it');
  assert.deepEqual(searchMore(source, 'mist').words.map((w) => w.k[0]), ['夕霧']);
  assert.deepEqual(searchMore(source, 'yumemi').words.map((w) => w.k[0]), ['夢見', '夢見る']);
  assert.deepEqual(Object.keys(searchMore(source, '夕霧').tags), ['n']);
  assert.equal(searchMore(source, 'm').words.length, 0, 'not for one letter');
  assert.deepEqual([0, 4, 5, 9].map((p) => lineAt(Int32Array.from([0, 5, 9]), p)), [0, 0, 1, 2]);
  const p = src('src/client/dictpack.ts'), u = src('src/client/dictui.ts'), s = src('src/server/index.ts');
  assert.ok(s.includes("if (pathOnly === '/dict-more') { dictMore.send(") && p.includes('fetch(`/dict-more?v=${MORE_V}`'));
  assert.ok(u.includes('keepPackFresh();') && u.includes("net?.type === 'cellular'"), 'by itself, but not on a phone plan');
  assert.ok(u.includes('.catch(() => searchPack(key))'), 'without the server: from here');
});

test('0.9.9.9.9.9 round 12 the dictionary file goes out as it is, or unpacked for a browser without Brotli', async () => {
  const http = await import('node:http');
  const { DictMore } = await import('../src/server/study/DictMore');
  const more = new DictMore();
  const server = http.createServer((req, res) => more.send(String(req.headers['accept-encoding'] ?? ''), res)).listen(0);
  const port = (server.address() as { port: number }).port;
  const get = (enc: string) => new Promise<[string | undefined, number, number]>((done, fail) => http.get({ port, headers: { 'accept-encoding': enc } }, (r) => { let n = 0; r.on('data', (c: Buffer) => { n += c.length; }); r.on('end', () => done([r.headers['content-encoding'], n, r.statusCode!])); }).on('error', fail));
  const [br, plain] = [await get('gzip, br'), await get('gzip')];
  server.close();
  assert.deepEqual(br, ['br', statSync('data/dict-more.br').size, 200]);
  assert.ok(plain[0] === undefined && plain[1] > 40_000_000, 'the whole of it');
});

test('0.9.9.9.9.9 round 12 the finisher: the last hit is a scene of its own, and what follows waits for it', () => {
  const a = src('src/client/arena3d.ts'), m = src('src/client/main.ts'), css = src('public/style.css'), u = src('src/client/ui.ts');
  assert.ok(a.includes("makeFighter('self', s.me)") && a.includes("if (key === 'self' && !f.group.visible) continue;"), 'you, seen from outside: only in it');
  assert.ok(a.includes("if (cine.kind === 'finisher') return finisherPose();") && a.includes("if (fin && (who === 'me' || (who === fin.victim && !fin.landed)))"), 'they fall when it lands');
  assert.ok(a.includes('endFinisher();\n    myFlame'), 'a new battle starts clean');
  assert.ok(u.includes("arena3d()?.finisher(caster, target, kanji, { damage, crit }) ?? null"));
  assert.ok(m.includes('const fin = !quiet && lastHit(msg) ? ui.finisher(') && m.includes('overTimers.push(afterBattle(() => {') && m.includes('afterBattle(() => { // (round 12: after the finisher)'));
  assert.ok(m.includes("addEventListener('pointerdown', skipFinisher);"));
  assert.ok(css.includes('.fin-bars') && css.includes('body.finisher :is(#battle, #modeTitle, .topbar, #achPop)'));
});

test('0.9.9.9.9.9 round 12 one logo everywhere; no marks in the lock screen\'s sky; the 2D background\'s own light', async () => {
  const html = src('public/index.html'), { LOGO_INK, LOGO_VIEW } = await import('../src/shared/logo');
  assert.ok(LOGO_INK && LOGO_VIEW);
  for (const k of ['symbol', 'boot']) assert.ok(html.includes(`<!-- logo:${k} (scripts/logo.mts) -->`), k);
  assert.ok(src('src/client/lockpreview.ts').includes('LOGO_INK') && src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockKanji.java').includes('R.drawable.kw_logo'));
  for (const f of ['public/favicon.svg', 'public/favicon.ico', 'public/icons/icon-192.png', 'public/icons/icon-512.png', 'public/icons/maskable-512.png', 'desktop/icon.png', 'mobile/android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png']) assert.ok(statSync(f).size > 300, f);
  // the lantern's piece: the same box in the script that makes it and the app that draws it
  const ts = src('scripts/lock-lanterns.mts'), ja = src('mobile/android/app/src/main/java/com/kanjiwizards/app/LockScene.java');
  assert.ok(ts.includes('Math.floor(l * 2 + 14)') && ja.includes('Math.floor(l[2] * 2 + 14)') && ts.includes('l * 2.6 + 14') && ja.includes('l[2] * 2.6 + 14') && ts.includes('l * 2.8 + 14') && ja.includes('l[2] * 2.8 + 14'));
  for (const t of ['night', 'sunset']) assert.ok(statSync(`mobile/android/app/src/main/res/drawable-nodpi/lock_clear_${t}.webp`).size < 20_000, t);
  const b = src('src/client/backgrounds.ts');
  assert.ok(b.includes('glow.src = `/bg/glow/${id}-${t}.webp`;') && !b.includes("add('fx-ring'"));
  for (const id of ['castle', 'forest', 'plains', 'swamp', 'worldtree']) for (const t of ['day', 'sunset', 'night']) assert.ok(statSync(`public/bg/glow/${id}-${t}.webp`).size > 1000, `${id}-${t}`);
});

test('0.9.9.9.9.9 round 12 one level picker; the podium one place at a time; the music with the menu; notes', () => {
  for (const f of ['ui.ts', 'grammarquiz.ts']) assert.ok(src(`src/client/${f}`).includes("import { levelBar"), f);
  const c = src('src/client/clash.ts');
  assert.ok(c.includes('for (const i of [2, 1]) if (list[i])') && c.includes("audio.sfx.drumroll(ROLL / 1000)"), 'third, second, the drums, first');
  assert.ok(c.includes('opening = r.n <= 1;') && c.includes('if (r.n > 1 && now[0] && was[0]'), 'nobody overtaken after the first question');
  const a = src('src/client/audio.ts'), ui = src('src/client/ui.ts');
  assert.ok(ui.includes("document.dispatchEvent(new Event('kw:opened'))") && a.includes("document.addEventListener('kw:opened'") && a.includes('export function warmMusic'));
  const wn = src('src/client/whatsnew.ts');
  for (const k of ['One logo everywhere', 'a finisher', 'the 182,000 words added lately', 'one bar from かな to N1', '5 seconds to undo it', 'adding a kana', 'a roll of drums', 'starts together with the menu', 'Install the new app (build 7)']) assert.ok(wn.includes(k), k);
  for (const k of ['Один логотип везде', 'добивание', '182 000 недавно добавленных слов', 'одна полоса от かな до N1', 'в течение 5 секунд', 'попадает в колоду', 'под дробь барабанов', 'вместе с меню', '(сборка 7)']) assert.ok(wn.includes(k), k);
  const needs = /APP_BUILD_NEEDS = (\d+);/.exec(src('src/shared/version.ts'))![1];
  assert.ok(src('mobile/android/app/src/main/java/com/kanjiwizards/app/MainActivity.java').includes(`public int appBuild() { return ${needs}; }`), 'the app built now has what the game asks for');
});

test('0.9.9.9.9.9 round 12 every kana on the lock screen is written with the brush, and words saved before are sent again', async () => {
  const { StrokeData } = await import('../src/server/handwriting/strokeData');
  const { wordShape } = await import('../src/shared/lockword');
  const kvg = new StrokeData(), of = (c: string) => kvg.strokes(c);
  const kana = Array.from({ length: 0x30ff - 0x3041 }, (_, i) => String.fromCodePoint(0x3041 + i)).filter((c) => /[\p{Script=Hiragana}\p{Script=Katakana}ー・]/u.test(c) && c !== 'ゟ');
  assert.ok(kana.length > 175);
  assert.deepEqual(kana.filter((c) => !of(c)?.length), [], 'hiragana, katakana, the small ones, ー and the repeat marks');
  for (const w of ['コピー機', 'Ｔシャツ', 'CD', '２０歳', '二〇', '〜', 'ｺﾋ']) assert.deepEqual(wordShape([...w], of).glyphs, [], w);
  // every word of the game
  const vocab = JSON.parse(src('data/vocab.json')) as Array<{ kanji: string }>;
  assert.deepEqual(vocab.filter((v) => [...v.kanji].some((c) => !of(c))).map((v) => v.kanji), []);
  // a dot stays a dot (fitted like a kanji it filled the seal)
  const dot = wordShape(['・'], of).pts.flat(), xs = dot.map((p) => p[0]);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 25);
  // the ゜ of ピ is a ring (it had come out as one speck: a stroke ending where it starts was thinned to a point)
  const { brushOutline, ending, centreLine } = await import('../src/shared/brush');
  for (const c of 'ぱぴぷぺぽパピプペポ') {
    const ring = of(c)!.at(-1)!;
    assert.ok(ring.length > 8, c);
    assert.equal(ending(centreLine(ring, 1.7), 4.8).kind, 'ring', c);
    assert.ok(brushOutline(ring, 4.8).length > 40, c);
  }
  assert.ok(src('mobile/android/app/src/main/java/com/kanjiwizards/app/Brush.java').includes('if (e.kind == RING) return (len < 8 * width ? 0.52 : 0.95)') && src('src/shared/brush.ts').includes("if (e.kind === 'ring') return (len < 8 * width ? 0.52 : 0.95)"), 'the same on the phone');
  const s = src('src/client/strokes.ts'), l = src('src/client/lockkanji.ts');
  assert.ok(s.includes('} catch { return false; }') && s.includes("if (!(await load(some))) throw"), 'not fetched is not "has none"');
  assert.ok(/const PREF_V = 4;/.test(l), 'saved words sent again once');
});

// 0.9.9.9.9.9 (round 13): the game at kanjiwizards.me, five spell books, the eyes closing on the study phase, and the owner's two lists
test('0.9.9.9.9.9 round 13 spell books: five, each with its look, its spell and its sounds (round 14: out of the chests; the server checks it)', async () => {
  const { STAFFS, isBookId, isSwordId } = await import('../src/shared/progress');
  const { spellsOf, STAFF_FAMILIES } = await import('../src/client/staffsfx');
  const books = STAFFS.filter((s) => s.book && !s.base);
  assert.deepEqual(books.map((b) => [b.id, b.rarity]), [['primer', 2], ['codex', 3], ['earthtome', 4], ['stonetome', 4], ['heaventome', 5]]);
  const b3 = src('src/client/books3d.ts'), fx = src('src/client/bookfx.ts'), d2 = src('src/client/art2d.ts');
  for (const b of books) {
    assert.ok(isBookId(b.id) && !isSwordId(b.id));
    assert.ok(b3.includes(`${b.id}: { id: '${b.id}'`) && d2.includes(`  ${b.id}: { cover:`), `${b.id} in 3D and in 2D`);
    assert.ok(new RegExp(`BOOK_LANDS[^\\n]*${b.id}: [\\d.]+`).test(fx), `${b.id}'s spell`);
    assert.ok(STAFF_FAMILIES.includes(b.id) && spellsOf(b.id) === 3, `${b.id}'s sounds`);
  }
  const { MemoryStore } = await import('../src/server/db/Store');
  const { StudyService } = await import('../src/server/study/StudyService');
  const store = new MemoryStore(), study = new StudyService(store);
  const me = await store.create({ username: 'ann', passwordHash: 'scrypt$x$y', role: 'user', email: 'ann@example.com' });
  await study.setStaff(me, 'primer'); // (the first book is everyone's)
  assert.equal((await store.findById(me.id))!.staff, 'primer');
  const admin = await store.create({ username: 'boss', passwordHash: 'scrypt$x$y', role: 'admin' });
  await assert.rejects(study.setStaff(admin, 'heaventome'), /comes out of the chests/, 'admins start over too');
});

test('0.9.9.9.9.9 round 13 a book\'s sound goes with its spell (the ball bursts, the pillar lands), not after the word is said', () => {
  const m = src('src/client/main.ts'), s = src('src/client/staffsfx.ts'), fx = src('src/client/bookfx.ts');
  const lands = (id: string) => Number(new RegExp(`BOOK_LANDS[^\\n]*${id}: ([\\d.]+)`).exec(fx)![1]);
  assert.ok(s.includes(`at = stone ? ${lands('stonetome')} : ${lands('earthtome')}`) && s.includes(`at = ${lands('heaventome')}`), 'timed to what you see');
  assert.ok(m.includes("isBookId(myStaff()) && mode !== 'deck' && !!arena()") && m.includes('fin ? fin.castIn : 0'));
  // no part of a book without a normal: its pixels were "not a number", and the glow spread them over the whole view
  assert.ok(src('src/client/books3d.ts').includes('keep.length < n.count'));
});

test('0.9.9.9.9.9 round 13 a report can be checked: the chat and the rooms as they stood, the conversations, the matches - admins only, by the report', async () => {
  const { MemoryStore } = await import('../src/server/db/Store'), { SocialService } = await import('../src/server/study/SocialService'), { SessionHub } = await import('../src/server/Session');
  const { ReviewService, withoutEvidence, REPLAY_MS } = await import('../src/server/study/ReviewService');
  const { talkLog, TalkLog } = await import('../src/server/TalkLog'), { REPLAY_DAYS } = await import('../src/server/study/RankedService');
  assert.equal(REPLAY_MS, REPLAY_DAYS * 86_400_000);
  const store = new MemoryStore();
  const mk = (username: string) => store.create({ username, passwordHash: 'x', role: 'player' } as never);
  const ann = await mk('annrv'), bob = await mk('bobrv'), cat = await mk('catrv');
  const social = new SocialService(store, new SessionHub(() => {})), say = (from: string, to: string, text: string, at: number) => store.addMessage({ fromId: from, toId: to, text, at } as never);
  const now = Date.now();
  await say(ann.id, bob.id, 'good game', now - 5000); await say(bob.id, ann.id, 'an insult', now - 4000); await say(bob.id, cat.id, 'to somebody else', now - 3000);
  talkLog.add('chess:1', 'Kanji chess', { from: bob.id, name: 'bobrv', text: 'said in the room', at: now }); talkLog.add('chess:1', 'Kanji chess', { from: ann.id, name: 'annrv', text: 'hey', at: now });
  talkLog.add('chess:2', 'Kanji chess', { from: cat.id, name: 'catrv', text: 'a room bob was not in', at: now });
  await store.saveReplay('r'.repeat(16), now - 30 * 86_400_000, Buffer.from('x')); await store.saveReplay('q'.repeat(16), now - 30 * 86_400_000, Buffer.from('x'));
  await store.addMatch(bob.id, { mode: 'reading', outcome: 'win', character: 'wizard', at: now - 30 * 86_400_000, opponents: [], replay: 'r'.repeat(16), you: bob.id, players: [], winnerId: bob.id, teamWon: null, reason: 'ko', stats: { [bob.id]: { damageDealt: 1, attempts: 20, correct: 20, accuracy: 1, avgResponseMs: 300, bestCombo: 20, words: [], struggled: [] } } } as never);
  const msgs = await store.messagesBetween(ann.id, bob.id, 10), insult = msgs.find((m) => m.text === 'an insult')!;
  await social.report(ann, bob.id, 'rude', 'he was rude', insult.id);
  const [rep] = (await store.reports(10)).filter((r) => r.kind === 'report');
  assert.ok(rep.meta.includes('said in the room') && !withoutEvidence(rep).meta.includes('said in the room'), 'the inbox lists it without the evidence');
  // deleted afterwards: still there, and marked
  await store.updateMessage(insult.id, { deleted: true, text: '' });
  const review = new ReviewService(store), r = await review.open(rep.id);
  assert.equal(r.target.login, 'bobrv'); assert.equal(r.by.name, 'annrv'); assert.equal(r.message, insult.id); assert.equal(r.target.reports, 1);
  const line = r.evidence.chat.find((l) => l.id === insult.id)!;
  assert.equal(line.text, 'an insult'); assert.equal((line as { gone?: boolean }).gone, true);
  assert.deepEqual(r.evidence.rooms.map((x) => x.lines.map((l) => l.text)), [['said in the room', 'hey']], 'only the rooms they wrote in');
  assert.deepEqual(r.chats.map((c) => [c.name, c.reporter]), [['annrv', true], ['catrv', false]], 'the reporter first');
  assert.deepEqual((await review.chat(rep.id, cat.id)).lines.map((l) => [l.name, l.text]), [['bobrv', 'to somebody else']]);
  // the match: how they answered, and its replay held until the report is done
  assert.deepEqual([r.matches[0].accuracy, r.matches[0].avgMs, r.matches[0].replay], [1, 300, 'r'.repeat(16)]);
  assert.equal(await store.sweepReplays(now - 7 * 86_400_000), 1, 'the other old replay goes'); assert.ok(await store.replay('r'.repeat(16)));
  await store.setReportDone(rep.id, true);
  assert.equal((await review.open(rep.id)).matches[0].replay, undefined);
  assert.equal(await store.sweepReplays(now - 7 * 86_400_000), 1); assert.equal(await store.replay('r'.repeat(16)), null);
  // no way in without a report; an account deleted goes from the evidence, and a report about it too
  await assert.rejects(review.open('nope'), /No such report/);
  await assert.rejects(review.chat(rep.id, 'g:somegroup'), /not in that group/);
  await store.deleteUser(ann.id);
  const kept = (await store.reports(10)).find((x) => x.id === rep.id)!;
  assert.ok(kept.meta.includes('an insult') && !kept.meta.includes('good game'));
  await store.deleteUser(bob.id);
  assert.equal((await store.reports(10)).some((x) => x.id === rep.id), false);
  // the room log: the last lines, a day
  let t = 0; const log = new TalkLog(() => t);
  for (let i = 0; i < 80; i++) log.add('a', 'Deck Duel', { from: 'u', name: 'u', text: String(i), at: t });
  assert.equal(log.of('u')[0].lines.length, 60); assert.equal(log.of('u')[0].lines.at(-1)!.text, '79');
  t = 25 * 3_600_000; assert.deepEqual(log.of('u'), []);
});

test('0.9.9.9.9.9 round 13 checking a report: admins only, said in the report window and on the privacy page', () => {
  const r = src('src/server/router.ts'), at = r.indexOf("a player report opened - its evidence"), part = r.slice(at, at + 400);
  assert.ok(at > 0 && part.indexOf('await auth.requireAdmin(r.token);') < part.indexOf('review.'), 'the admin is checked before anything is read');
  assert.ok(src('src/client/account.ts').includes('may look at the player’s messages and replays to check it'));
  const p = src('public/privacy.html');
  assert.ok(p.includes('the team may look at your messages to check the report') && p.includes('команда может посмотреть ваши сообщения, чтобы проверить жалобу') && !/30 days|30 дней/.test(p));
  const pg = src('src/server/db/PgStore.ts');
  for (const f of ['sweepReplays', 'trimReplays']) assert.ok(new RegExp(`async ${f}.*kw_reports p where p.kind = 'report' and not p.done`).test(pg), f);
});

test('0.9.9.9.9.9 round 13 Song lyrics: each letter green or red and on to the next; any common spelling; one slip costs one letter; the result is the letters right out of all', async () => {
  const { typeLetter, endWord, songPct, SONGS, lineWords } = await import('../src/shared/songs');
  const run = (words: readonly string[], keys: string) => {
    const m = words.map(() => ''); let i = 0;
    for (const c of keys) for (;;) { if (i >= words.length) break; const r = typeLetter(words[i], m[i], c); m[i] = r.marks; if (r.marks.length >= words[i].length) i++; if (r.used) break; }
    return m.join(' ');
  };
  // the owner: "even if 1st letter is wrong but the 2nd is right, it should make the 2nd green and it should keep going"
  assert.equal(run(['kimi'], 'ximi'), 'bggg'); assert.equal(run(['kimi', 'no'], 'zzzzno'), 'bbbb gg');
  assert.deepEqual([run(['kimi'], 'kkimi'), run(['kimi'], 'kmi'), run(['kimi'], 'xkimi')], ['gbgg', 'gbgg', 'bggg'], 'a letter too many, one left out, the right one after a wrong one: one letter each');
  for (const [w, k] of [['shizuka', 'siduka'], ['tsuki', 'tuki'], ['chikai', 'tikai'], ['cha', 'tya'], ['fune', 'hune'], ['ja', 'zya'], ['macchi', 'matchi'], ['yuuyake', 'yuyake'], ['yuyake', 'yuuyake'], ['toori', 'touri'], ['kanji', 'kannji']] as const) assert.match(run([w], k), /^g+$/, `${w} typed ${k}`);
  assert.equal(run(['kou', 'wa', 'wo', 'e'], 'kohaohe'), 'ggg gg gg g', 'a last long vowel left out; は を へ as they are written');
  const ime = (w: string) => w.replace(/shi/g, 'si').replace(/sh/g, 'sy').replace(/chi/g, 'ti').replace(/ch/g, 'ty').replace(/tsu/g, 'tu').replace(/ji/g, 'zi').replace(/j/g, 'zy').replace(/fu/g, 'hu');
  for (const s of SONGS) for (const l of s.lines) { const w = lineWords(l).filter((x) => /^[a-z]+$/.test(x)); for (const f of [(x: string) => x, ime]) assert.equal(run(w, w.map(f).join('')), w.map((x) => 'g'.repeat(x.length)).join(' '), `${s.id}: ${w.join(' ')}`); }
  assert.deepEqual([endWord('kimi', 'gb'), endWord('kou', 'gg'), endWord('kimi', '', 'h')], ['gbmm', 'ggg', 'hhhh'], 'the rest is missed, or shown');
  assert.deepEqual([songPct(0, 0), songPct(0, 200), songPct(50, 200), songPct(199, 200), songPct(200, 200)], [0, 0, 25, 99, 100], '100 only when every letter is right');
});

test('0.9.9.9.9.9 round 13 Song lyrics: the music never stops, no marks from S to F, nothing taken off; the server keeps the letters', async () => {
  const c = src('src/client/songs.ts'), html = src('public/index.html'), css = src('public/style.css');
  assert.ok(!/waiting|waitedMs|songWait/.test(c) && !html.includes('songWait') && !css.includes('song-wait'), 'no waiting song');
  const lp = c.slice(c.indexOf('function loop() {'), c.indexOf('function drawLive('));
  assert.ok(!lp.includes('.pause()'), 'the loop never pauses it');
  assert.ok(lp.includes('closeLine(li);') && c.includes('Math.max(due, lines[i].end)'), 'a line with words left goes as the next one is due, the rest missed');
  assert.ok(!/songGrade|gradeMedal|SONG_GRADES/.test(c + src('src/shared/songs.ts')) && !/\.spl-grade|\.sd-medal|\.medal/.test(css));
  assert.ok(c.includes('const score = songPct(right, total);') && c.includes("tr(mode === 'pick' ? '{r} of {n} words' : '{r} of {n} letters')"));
  const { MemoryStore } = await import('../src/server/db/Store'), { SongStore } = await import('../src/server/songstore');
  const ss = new SongStore(new MemoryStore(), () => 5);
  await ss.score('u', 'shiroi-tegami', 'hard', 92, { right: 1203, total: 1310, typos: 40, letters: true });
  assert.deepEqual((await ss.history('u'))['shiroi-tegami'][0], { at: 5, mode: 'hard', score: 92, right: 1203, total: 1310, typos: 40, letters: true });
  const { cleanSongState } = await import('../src/server/SongHub');
  const st = cleanSongState({ song: 'x', t: 3, li: 1, states: ['miss'], typed: ['k-'], marks: ['gbmm'], score: 12, right: 24, total: 200, typos: 3 }, () => true)!;
  assert.deepEqual([st.marks, st.right, st.total], [['gbmm'], 24, 200], 'a friend watching sees each letter as it went');
});

// 0.9.9.9.9.9 (round 13): the dictionary's badges were stretched ("fix the issue with this screenshot as well") - the level picker's cell style was on every .lv tag
test('round 13: the level picker styles only its own cells, not every small level tag', () => {
  const css = readFileSync('public/style.css', 'utf8');
  for (const m of css.matchAll(/^\.lv \{([^}]*)\}/gm)) assert.ok(!/min-height|user-select/.test(m[1]), 'a plain .lv rule with the picker\'s size');
  assert.match(css, /^\.lvcell, \.rs-opt/m);
  assert.match(readFileSync('src/client/levelbar.ts', 'utf8'), /className = 'lvcell'/);
  assert.match(css, /\.dw-tags \{ display: flex; align-items: center;/);
});

// ── 0.9.9.9.9.9 (round 13): pictures in Cloudflare R2 ("storing images in a database is a poor decision no?") ──
test('round 13: an S3 request is signed the way Amazon\'s own example is', () => {
  // (AWS docs, "Signature Calculations for the Authorization Header": GET Bucket Lifecycle)
  const h = signS3('GET', new URL('https://examplebucket.s3.amazonaws.com/?lifecycle='), '', { id: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' }, new Date('2013-05-24T00:00:00Z'), 'us-east-1');
  assert.match(h.Authorization, /Signature=fea454ca298b7da1c68078a5d1bdbfbbe0d65c699e0f91ac7a200a0136783543$/);
  assert.equal(h['x-amz-date'], '20130524T000000Z');
});
test('round 13: a picture goes to the bucket, comes back, and is deleted; a refused key is an error, a missing file is not', async () => {
  const files = new Map<string, Buffer>(); const seen: string[] = [];
  const s = createServer((q, r) => {
    const parts: Buffer[] = []; q.on('data', (d) => parts.push(d));
    q.on('end', () => {
      const body = Buffer.concat(parts); seen.push(`${q.method} ${q.url}`);
      const want = signS3(q.method!, new URL(`http://${q.headers.host}${q.url}`), body, { id: 'k', secret: 's' }, new Date(String(q.headers['x-amz-date']).replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, '$1-$2-$3T$4:$5:$6Z')));
      if (q.headers.authorization !== want.Authorization) { r.writeHead(403); r.end('<Error><Code>SignatureDoesNotMatch</Code></Error>'); return; }
      if (q.method === 'PUT') { files.set(q.url!, body); r.end(); } else if (q.method === 'DELETE') { files.delete(q.url!); r.writeHead(204); r.end(); }
      else if (files.has(q.url!)) r.end(files.get(q.url!)); else { r.writeHead(404); r.end('<Error><Code>NoSuchKey</Code></Error>'); }
    });
  });
  await new Promise<void>((ok) => s.listen(0, ok));
  try {
    const base = `http://localhost:${(s.address() as { port: number }).port}/pictures`, b = new R2Bucket(base, { id: 'k', secret: 's' });
    await b.put('media/one', Buffer.from([1, 2, 3]), 'image/webp');
    assert.deepEqual([...(await b.get('media/one'))!], [1, 2, 3]);
    await b.del('media/one'); assert.equal(await b.get('media/one'), null);
    assert.equal(seen[0], 'PUT /pictures/media/one');
    await assert.rejects(new R2Bucket(base, { id: 'k', secret: 'wrong' }).put('a', Buffer.from([1]), 'image/png'), /403 SignatureDoesNotMatch/);
    // (the server tries it at start and says in its log whether the keys work)
    assert.equal(await checkObjects(b), null); assert.equal(files.size, 0, 'the test file is gone again');
    assert.match((await checkObjects(new R2Bucket(base, { id: 'k', secret: 'wrong' })))!, /SignatureDoesNotMatch \(check that R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY were copied whole\)/);
    const says = (why: string) => checkObjects({ put: async () => { throw new Error(why); }, get: async () => null, del: async () => {} });
    assert.match((await says('R2 PUT: 403 AccessDenied'))!, /Object Read & Write for this bucket/);
    assert.match((await says('R2 PUT: 401 Unauthorized'))!, /copied whole/);
    assert.match((await says('fetch failed'))!, /check R2_URL/);
    assert.equal(await says('R2 PUT: no such bucket (check R2_URL)'), 'R2 PUT: no such bucket (check R2_URL)');
  } finally { s.close(); }
});
test('round 13: R2 is used only once all three of its settings are there', () => {
  const warn = console.warn; const said: string[] = []; console.warn = (m: string) => { said.push(m); };
  try {
    assert.equal(objectsFrom({}), null); assert.equal(said.length, 0);
    assert.equal(objectsFrom({ R2_URL: 'https://x.r2.cloudflarestorage.com/pics' }), null); assert.equal(said.length, 1);
    assert.equal(objectsFrom({ R2_URL: 'https://x.r2.cloudflarestorage.com', R2_ACCESS_KEY_ID: 'a', R2_SECRET_ACCESS_KEY: 'b' }), null, 'the bucket\'s name is missing');
    assert.ok(objectsFrom({ R2_URL: 'https://x.r2.cloudflarestorage.com/pics/', R2_ACCESS_KEY_ID: 'a', R2_SECRET_ACCESS_KEY: 'b' }) instanceof R2Bucket);
  } finally { console.warn = warn; }
});

// ── 0.9.9.9.9.9 (round 13): the owner's lists ──
test('round 13: in a group an admin can delete anyone\'s message, a member only their own', async () => {
  const { MemoryStore } = await import('../src/server/db/Store'), { MessageService } = await import('../src/server/study/MessageService');
  const store = new MemoryStore(), ms = new MessageService(store, { deliver: () => {}, online: () => false });
  const mk = async (n: string) => (await store.findById((await store.create({ username: n, passwordHash: 'x', role: 'user' } as never)).id))!;
  const own = await mk('gowner'), adm = await mk('gadmin'), mem = await mk('gmember');
  for (const x of [adm, mem]) { await store.requestFriend(own.id, x.id); await store.acceptFriend(x.id, own.id); }
  const key = (await ms.createGroup(own, 'Study', [adm.id, mem.id])).id.replace(/^(g:)?/, 'g:');
  await ms.setRole(own, key, adm.id, 'admin');
  const byOwner = await ms.send(own, key, 'from the owner'), byMember = await ms.send(mem, key, 'from a member'), again = await ms.send(own, key, 'stays');
  await assert.rejects(ms.remove(mem, again.id), /your own/);
  assert.equal((await ms.remove(adm, byMember.id)).deleted, true);
  assert.equal((await ms.remove(adm, byOwner.id)).deleted, true, 'the owner\'s too: the menu offers it');
  assert.deepEqual((await ms.thread(mem, key)).messages.filter((m) => !m.deleted && m.text).map((m) => m.text).slice(-1), ['stays']);
});
test('round 13: the sign-in moves to the new address under a code that works once, for two minutes', () => {
  let t = 0; const b = new MoveBox(() => t);
  const c = b.put({ 'kb:token': 'mine', 'kb:lang': 'ru', bad: 5 })!;
  assert.deepEqual(b.take(c), { 'kb:token': 'mine', 'kb:lang': 'ru' }); assert.equal(b.take(c), null, 'once');
  const late = b.put({ a: 'b' })!; t = 120_001; assert.equal(b.take(late), null, 'two minutes');
  assert.equal(b.put({ a: 'x'.repeat(300_001) }), null); assert.equal(b.put(['a']), null); assert.equal(b.put(null), null);
});
test('round 13: the old address: search engines and plain pages go to the new one, a person\'s browser gets the page that brings the sign-in, an old app stays', () => {
  const old = new URL(OLD_SITE).host, web = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', app = `${web} KanjiWizardsAndroid/7`;
  assert.equal(movedPage(old, 'Googlebot/2.1', 'GET', '/'), `${SITE}/`); assert.equal(movedPage(old, web, 'GET', '/privacy.html'), `${SITE}/privacy.html`);
  assert.equal(movedPage(old, web, 'GET', '/'), null); assert.equal(movedPage(old, app, 'GET', '/privacy.html'), null); assert.equal(movedPage(old, 'Googlebot/2.1', 'GET', '/api/me'), null);
  assert.equal(movedPage(new URL(SITE).host, 'Googlebot/2.1', 'GET', '/'), null, 'the new address sends nobody on');
  // what search engines read: the game's own address, and no "waking up" text in the page
  for (const f of ['public/index.html', 'public/about.html', 'public/about-ru.html', 'public/sitemap.xml', 'public/robots.txt', 'public/llms.txt']) { assert.ok(!src(f).replace(/<script>[^]*?<\/script>/g, '' /* (the one that moves a browser on) */).includes('onrender.com'), f); assert.ok(src(f).includes('https://kanjiwizards.me'), f); }
  assert.ok(!/asleep|waking up/i.test(src('public/index.html')));
  assert.match(src('public/index.html'), /<link rel="canonical" href="https:\/\/kanjiwizards\.me\/">/);
  for (const f of ['public/about.html', 'public/about-ru.html']) assert.ok(!src(f).includes('<script src'), 'readable without JavaScript');
});
test('round 13: the kanji of the day is a whole word: a noun, or the verb in full', () => {
  const w = (kanji: string, level: string) => ({ id: kanji, kanji, reading: '', meaning: '', level });
  const words = [w('会社', 'N5'), w('会う', 'N4'), w('山', 'N5'), w('山道', 'N5'), w('社会人', 'N3'), w('食べ物', 'N5'), w('食べる', 'N5')];
  assert.equal(dayWord('山', words)!.kanji, '山'); assert.equal(dayWord('会', words)!.kanji, '会う'); assert.equal(dayWord('食', words)!.kanji, '食べる'); assert.equal(dayWord('社', words)!.kanji, '会社');
  assert.equal(dayWord('水', words), null);
});
test('round 13: Home goes to the main menu wherever you are; a download icon stays in the dictionary after "Not now"', () => {
  assert.ok(src('src/client/nav.ts').includes("if (it.id === 'home' && ui.currentScreen() !== 'menu') ui.show('menu');"));
  assert.match(src('public/index.html'), /id="dictRailSave"[^>]*hidden/);
});

// ── 0.9.9.9.9.9 (round 14) ──
test('round 14: the game\'s own accounts elsewhere are named where search engines read (sameAs), on the About pages and in llms.txt', () => {
  const ig = 'https://www.instagram.com/kanji_wizards/';
  const data = [...src('public/index.html').matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as { '@type': string; sameAs?: string[] });
  for (const t of ['WebSite', 'VideoGame']) assert.deepEqual(data.find((d) => d['@type'] === t)?.sameAs, [ig], t);
  for (const f of ['public/about.html', 'public/about-ru.html', 'public/llms.txt']) assert.ok(src(f).includes(ig), f);
});

test('round 14: the limits count visitors, not the host\'s own balancers (on Render the last address of the list is one of three of those)', () => {
  const req = (xff?: string, cf?: string, remote = '10.0.0.1') => ({ headers: { ...(xff ? { 'x-forwarded-for': xff } : {}), ...(cf ? { 'cf-connecting-ip': cf } : {}) }, socket: { remoteAddress: remote } }) as unknown as IncomingMessage;
  // the visitor, Cloudflare's edge, Render's balancer
  assert.equal(clientIp(req('203.0.113.9, 172.70.1.2, 10.220.3.4')), '203.0.113.9');
  assert.equal(clientIp(req('203.0.113.9, 172.70.1.2, 10.220.99.1')), '203.0.113.9', 'another balancer: the same visitor');
  assert.equal(clientIp(req('203.0.113.9, 10.220.3.4')), '203.0.113.9');
  assert.equal(clientIp(req('203.0.113.9, 172.70.1.2, 10.220.3.4', '203.0.113.9')), '203.0.113.9');
  // what the caller writes there themselves is never it - nor a CF-Connecting-IP the list doesn't bear out
  assert.equal(clientIp(req('6.6.6.6, 203.0.113.9, 172.70.1.2, 10.220.3.4')), '203.0.113.9');
  assert.equal(clientIp(req('6.6.6.6, 203.0.113.9, 172.70.1.2, 10.220.3.4', '6.6.6.6')), '203.0.113.9');
  assert.equal(clientIp(req('6.6.6.6, 172.70.9.9, 172.70.1.2, 10.220.3.4')), '172.70.9.9', 'someone calling from inside Cloudflare: their own address, not the one they wrote');
  assert.equal(clientIp(req('not an address, 203.0.113.9')), '203.0.113.9');
  // IPv6: a home's whole /64 is one; an IPv4 address written as IPv6 is that address
  assert.equal(clientIp(req('2001:db8:1:2:aaaa::1, 172.70.1.2, 10.0.0.3')), clientIp(req('2001:0db8:1:2:bbbb:cc::9, 172.70.1.2, 10.0.0.3')));
  assert.notEqual(clientIp(req('2001:db8:1:2::1')), clientIp(req('2001:db8:1:3::1')));
  assert.equal(clientIp(req(undefined, undefined, '::ffff:127.0.0.1')), '127.0.0.1');
  assert.equal(clientIp(req(undefined, undefined, '::1')), '::1');
  // the log's line says what the list looks like, with no address in it
  const said = addressShape(req('203.0.113.9, 172.70.1.2, 10.220.3.4', '203.0.113.9'));
  assert.match(said, /visitor, Cloudflare, balancer.*counted as a visitor/); assert.doesNotMatch(said, /\d{1,3}\.\d/);
});

test('round 14: a flood of made-up addresses doesn\'t wipe everybody\'s limits', () => {
  const l = new RateLimiter(3, 60_000);
  for (let i = 0; i < 9_000; i++) l.allow(`old${i}`, 1000);
  for (let i = 0; i < 5; i++) l.allow('me', 2000);
  assert.equal(l.allow('me', 2000), false);
  for (let i = 0; i < 5_000; i++) l.allow(`new${i}`, 3000);
  assert.equal(l.allow('me', 3000), false, 'still counted: the oldest went first');
  assert.equal(l.allow('me', 70_000), true, 'a new minute');
});

test('round 14: one left hand takes a spell book from hold to hold, the right one only points while it casts; the mid-battle close-up is gone', async () => {
  assert.ok(!existsSync('src/client/fphands.ts'), 'the hand of separate pieces');
  const b = src('src/client/bookhands.ts'), a = src('src/client/arena3d.ts');
  assert.ok(b.includes("from './hand3d'") && a.includes("type Cine = { kind: 'victory' | 'finisher'") && !a.includes("kind: 'impact'"));
  const { buildFpHand } = await import('../src/client/hand3d');
  for (const k of ['wizard', 'witch', 'goblin', 'knight']) { const h = buildFpHand(k, 'free'); assert.ok(h.hand.children.length > 0, k); h.dispose(); }
  assert.ok(src('CREDITS.md').includes('WebXR Input Profiles') && existsSync('data/LICENSE-webxr-input-profiles.txt') && src('public/index.html').includes('WebXR Input Profiles'));
});
test('round 14: one hitch doesn\'t switch High to Low; Low\'s shaders are built before it is shown; the arena is built in the room and the queue', () => {
  const a = src('src/client/arena3d.ts'), m = src('src/client/main.ts');
  assert.ok(a.includes('.slice(0, Math.max(1, perfFrames - 3))') && a.includes('if (++perfSlow < 2) return;') && a.includes('if (!lite && !softRes) { softRes = true;'));
  assert.ok(a.includes('if (changed && active && current) warmUp();') && a.includes('.then(() => drawInParts(gen))'));
  assert.ok(m.includes("const PRIMED = new Set<string>(['reading', 'writing', 'rapid', 'boss']);") && m.includes('if (PRIMED.has(msg.mode) && msg.players.length >= msg.minPlayers)') && m.includes('primeMine();'));
  // the battle began during the unseen warm-up: you don't stand in it
  assert.ok(a.includes("const me = fighters.get('self'); if (me && !fin) me.group.visible = false; clearEffects();"));
});
test('round 14: a replay shows the last scene to its end, with Exit; the preparation\'s words fill a computer\'s screen', () => {
  const css = src('public/style.css');
  assert.ok(css.includes('body.finisher[data-watch] #battle #watchExit') && src('src/client/main.ts').includes('sceneStarted(fin.ms - 250);'));
  assert.match(css, /#prep #studyGrid \{ flex: 1 1 0;[^}]*repeat\(var\(--cols, 5\)/);
  assert.ok(css.includes('#prep > #prepBack { align-self: flex-start; }'));
});
test('round 14: the About pages show the game: every picture is there, both languages have the same parts, and the questions are data too', () => {
  for (const f of ['public/about.html', 'public/about-ru.html']) {
    const h = src(f);
    for (const m of h.matchAll(/(?:src|srcset|href)="(\/(?:about|bg|icons)[^"?]*)/g)) if (/\.\w+$/.test(m[1])) assert.ok(existsSync('public' + m[1]), `${f}: ${m[1]}`);
    const faq = [...h.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as { '@type': string; mainEntity?: unknown[] }).find((d) => d['@type'] === 'FAQPage');
    assert.equal(faq?.mainEntity?.length, (h.match(/<h3>/g) ?? []).length, f);
    assert.ok(h.includes('Anki'), 'not to be taken for a deck');
  }
  const parts = (f: string) => (src(f).match(/<(section|figure|li|dt|h2|h3|img)\b/g) ?? []).join();
  assert.equal(parts('public/about.html'), parts('public/about-ru.html'));
});
