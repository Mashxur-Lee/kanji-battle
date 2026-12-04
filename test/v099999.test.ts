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
