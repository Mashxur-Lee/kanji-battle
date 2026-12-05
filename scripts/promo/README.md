# Promo pictures and trailer

## The trailer and cards of 0.9.9.9.9.9 (December 2026): filmed in real time

`docs/promo/trailer.mp4` (90 s), the README loop `trailer.webp`, the banner and the cards. They are filmed from the
game running on this computer and cut to the game's own song 恋の魔法と放課後 (`public/songs/koi-no-mahou.mp3`).
No Python is needed: Node 22, the system Chrome, a graphics card, ffmpeg (libx264, libwebp), and the Remotion project
for the edit (kept outside the repo, in the resources folder: `_claude-work/promo-video`).

1. **Accounts**: as below (`seed.ts`, on its own `USERS_FILE`, never the real data). The seed also gives the hero
   (Hikari) Song lyrics scores, grammar lessons passed and nearly every achievement. The battle actors get every look
   (Kaze carries the Celestial Blade). Start the server with `node --import tsx src/server/index.ts`, not `npx tsx`:
   npx leaves a child running when stopped.
2. **Film**: `BASE=http://localhost:3130 OUT=<frames> node scripts/promo/trailer/film.cjs <takes>`. With no takes it
   films them all, one at a time.
   - `rt.cjs` runs headless Chrome on the graphics card (`--use-angle=d3d11`). Chrome's screencast hands over every
     frame it draws (60–80 a second on a GTX 1650), and each take is resampled to exactly 30 fps by the frames' own
     timestamps. It plays in real time, so the server's modes can be filmed too: Writing, Deck Duel, Grammar Clash,
     the online queue with an AI player, chess, and Song lyrics with its music.
   - The takes (`TAKES` in `film.cjs`):
     - battles: hook, boss, combo, victory, orbit, intro, writing, rapid, deck, clash, queue
     - learning, as the hero: menu, study, grammar, drill, progress, customize, song, chess
   - The player's answers are real. Readings come from `data/vocab.json`, and handwriting is replayed from
     `data/kanji-patterns.json`. Grammar answers are looked up in the lessons and the drill, chess moves come from the
     game's own engine, and each Song lyrics kanji is matched against the lyrics.
   - The `song` take writes `song-audio.json`: the music's time against the take's, so the edit can line the
     footage up with the soundtrack. The music ran a steady 1.81 s behind the take.
   - Before each take the account leaves any room it is still in (a solo game pauses when its window closes, and the
     server puts the account back into it).
   - `NO_HUD` hides the battle's HUD for the wide shots. `window.__kwArena` (filming mode only) gives the camera moves
     (`focusOpp`, `orbit`) and the dragon's `inhale` / `breath`.
3. **The lock screen** (Android): the emulator (`scripts/emulator.sh`) started with `-gpu host -cores 4 -memory 4096`
   draws smoothly. Lock-screen notifications are off (`settings put secure lock_screen_show_notifications 0`) and the
   clock is on one line (`lockscreen_use_double_line_clock 0`) so it doesn't cover the kanji. Android's own
   `screenrecord` stops when the screen is off, so the emulator records instead:
   `adb emu screenrecord start --time-limit 14 'D:\path\without\spaces\lock.webm'`. Turn the screen off, start the
   recording, then wake the phone (`input keyevent 224`).
4. **Stills** for the cards: `node scripts/promo/trailer/stills.cjs phone|pc [names]` plays a take again at phone size
   (390×844 at 3×, Chrome's mobile emulation) or a computer's, and photographs its moment. Pages with nothing to play
   (kana, daily, messages, dictionary) are just opened.
5. **Edit** in Remotion (`src/Trailer.tsx`):
   - Times are the song's seconds, and each cut moves onto the nearest onset measured from the song (`onsets.json`).
   - The takes are first encoded to H.264 with a short GOP (`-crf 14 -g 15`) for exact seeking.
   - Captions use the game's fonts (Dela Gothic One as "KW Display", M PLUS Rounded 1c) and colours.
   - Render with `npx remotion render Trailer out/trailer.mp4`.
   - `Loop` is the README's `trailer.webp`: `ffmpeg -i loop.mp4 -vf "fps=15,scale=960:-2:flags=lanczos" -c:v libwebp_anim -quality 62 -loop 0 trailer.webp`.
     Keep it under about 8 MB so GitHub shows it.
   - `Card` and `Banner` are the README pictures: `npx remotion still Card out/duel.png --props=…`, then convert to
     webp.

## The trailer (after 0.9.9.9.6.8): `trailer/`

`docs/promo/trailer.mp4` (91 s), `trailer-short.mp4` (41 s) and the README loop `trailer.webp` are filmed from the game
running on your own computer, in 1920×1080 at 30 fps, and cut to their own soundtrack. Needs Node 22 with the
project's packages plus `playwright` (its Chromium headless shell), Python 3 with Pillow, numpy and scipy, ffmpeg with
libx264 and libwebp, the Inter and Noto CJK fonts.

1. **Accounts**: `USERS_FILE=/tmp/kw-promo-users.json npx tsx scripts/promo/trailer/seed.ts` writes demo accounts
   into their own file (never your own `.data`): a hero half a year in (2,900 study cards, 26 weeks of activity,
   badges, the N2 league), six friends and eight battle actors with every look open. Start the game on that file:
   `npm run build:client && USERS_FILE=/tmp/kw-promo-users.json PORT=3130 npx tsx src/server/index.ts`, then
   `node --import tsx scripts/promo/trailer/setup.cjs` (messages and a group, through the API) and
   `python3 scripts/promo/trailer/avatars.py a.json && node --import tsx scripts/promo/trailer/avatars.cjs a.json`
   (profile pictures: square crops of the painted arenas).
2. **Film**, one take at a time (two at once starve each other). Frames go to `$OUT/<clip>/NNNNN.jpg` (`OUT`
   defaults to `/tmp/kw-frames`), `count.txt` says how many belong to the take.
   - `node --import tsx scripts/promo/trailer/scene3d.cjs duel,boss,combo,rapid`: the 3D battles.
   - `… scene2d.cjs`: every screen (or name some): menu, progress, study, kana, daily, messages, dict, modes.
   - `… lobby.cjs`: a private Boss room; three friends join from their own (ordinary, real-time) windows, talk in the
     lobby chat and get ready. Filmed in a 960×540 window at twice the pixels, so faces and chat are a third larger.
   - `… phone.cjs`: the menu, a 3D duel on the game's battle keyboard, and the flashcards at 390×844 (Chrome's
     mobile emulation).
   - `… customize.cjs`: the Hero Locker in motion.

   How it works (`lib.cjs`): Chrome under begin-frame control with the page's clock moved 33⅓ ms a frame, so every
   frame is whole however slow the software renderer is (about 0.2 s a frame for the screens, 1.3–1.7 s for the 3D
   arena). Things worth knowing:
   - The first frame may only be asked for some seconds after the page starts loading — one begun during the load
     never comes back, and then no frame can be drawn at all.
   - The 3D battles run in the page (offline mode against the AI) so they keep to the filming clock. Offline mode
     must be ON before the room is made (`body.offline`), or the room is the server's and runs on the server's clock.
   - `localStorage kb:filming = 1` (no screen shake, no drop to Lite); service workers blocked; the arenas follow the
     local time, so the browser's time zone picks day / sunset / night.
   - The camera only ever moves with the game's own mouse-look (`panner`): slow, eased, no shake.
   - Customize stalls under begin-frame control (its WebGL previews), so `customize.cjs` films it in an ordinary
     window and takes the page's clocks over by hand: `performance.now`, `Date.now`, `requestAnimationFrame` and the
     timers step 33⅓ ms a frame, and CSS animations are set to the same time through the Web Animations API.
   - A room outlives its window: an account that was in a lobby comes back into it. `lobby.cjs` leaves first.
   - Writing and Deck Duel need the server (handwriting is judged there), so they are not filmed in play yet.
3. **Music**: `python3 scripts/promo/trailer/music.py full full.wav` and `… short short.wav`. An original theme,
   synthesised in code: koto-like plucks, a soft electric piano, a warm pad, light drums; 96 BPM, one chord a bar
   (2.5 s = 75 frames), so every scene is a whole number of bars and the cuts land on the bar lines. The bar list
   in `song()` follows the scene list in `edit.py`: change them together.
4. **Cut**: `python3 scripts/promo/trailer/edit.py $OUT out full full.wav` (and `short short.wav`, `loop`): one
   encoded file per scene, joined without re-encoding, the music added last. The scene list (clip, first frame,
   bars, caption) is at the bottom of `edit.py`; the title and end cards use the painted arenas in `public/bg/`.
   The README loop: `ffmpeg -i out/loop-silent.mp4 -vf "fps=15,scale=960:-2:flags=lanczos" -c:v libwebp_anim -quality 62 -loop 0 trailer.webp`
   (keep it under about 8 MB so GitHub shows it).

## The README cards (0.9.9.9.6.7) and the first trailer

How `docs/promo/` was made (0.9.9.9.6.7). Needs Python 3 with Pillow, ffmpeg with libx264 and libwebp, Noto CJK fonts.

1. **Capture** on CI: `scripts/ci-shots.sh shots scripts/promo/capture.js pc:1366x768`. It plays every mode with real,
   correct answers (readings from `data/vocab.json`, handwriting replayed from `data/kanji-patterns.json`) and saves
   Chrome's screencast frames (`f-<clip>/`, with `times.json`) and stills (`still-*.png`) to the `ci-shots` branch.
   It uses its own Chrome with software raster on 4 threads (about 20–40 fps) and blanks the harness page.
   **The 3D arena** (0.9.9.9.6.8): `capture-3d.js` films it frame by frame in virtual time — Chrome with
   `--deterministic-mode` (begin-frame control), the page's clock advanced 40 ms per frame
   (`Emulation.setVirtualTimePolicy`), each frame drawn with `HeadlessExperimental.beginFrame`. The battles run in the
   page (offline mode against the AI), so they keep to that clock; every frame is full quality however slow the
   software renderer is (about 1–1.5 s a frame). `localStorage kb:filming = 1` keeps the camera steady and stops the
   arena dropping to Lite. Never reload a page under begin-frame control (a frame left pending blocks all later
   ones); some windows still get stuck — the script retries in a new one.
2. **Look**: `python3 sheet.py <shots>/f-<clip> FROM TO STEP out.png` makes a contact sheet to pick the moments.
3. **Captions**: `python3 caps.py caps` (title card, end card, one caption per clip).
4. **Trailer**: edit `order.json` (clip, start, length), then `MUSIC=menu-theme.wav python3 assemble.py <shots> <out> order.json trailer`.
   The music is the game's own menu theme: the capture hooks `AudioBufferSourceNode.start` and saves the looped buffer
   (`capture-music.js`); the theme itself is made by `src/client/audio.ts`.
  
   the README loop: `BARE=1 python3 assemble.py <shots> <out> order-short.json short`, then
   `ffmpeg -i short.mp4 -vf "fps=15,scale=960:-2:flags=lanczos" -c:v libwebp_anim -quality 72 -loop 0 trailer.webp`
   (keep it under about 8 MB so GitHub shows it).
5. **Cards**: `bash cards.sh <shots> <out>`.
