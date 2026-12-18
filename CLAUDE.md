# Kanji Wizards: notes for an AI assistant (and for future me)

A real-time multiplayer Japanese-learning game: wizards duel by answering kanji, words and kana. One Node server
serves the web game, the Android app (a WebView shell) and the Windows app (Electron).

## Layout
- `src/server`: Node 22 + TypeScript. `index.ts` boots, `router.ts` holds the HTTP API, `Room.ts`, `Game.ts`,
  `DeckGame.ts` and `RapidGame.ts` run the battles over WebSockets, `auth/` handles accounts, email and password
  reset, `study/` covers SRS, daily, progress and leagues, `db/` the stores (PgStore on Neon Postgres in
  production, MemoryStore in tests), `mail.ts` sends mail (Brevo HTTPS API, then Resend, then SMTP. Render's
  free plan blocks the SMTP ports).
- `src/client`: the browser game, bundled by esbuild (`scripts/build-client.mjs`) into `public/app.js`. There is no
  framework, just plain DOM. `ui.ts` handles screens, `main.ts` wiring, `i18n.ts` English to Russian, `zoom.ts` the UI
  scale, `arena3d.ts` and friends the three.js arena (2D sprites when 3D is off), `whatsnew.ts` the patch notes.
- `src/shared`: code both sides use (protocol, SRS, kana, dictionary helpers).
- `public/app.js`, `arena3d.js` and `sw.js` are built, not tracked (0.9.9.9.6.9): run `npm run build` after cloning.
- `public/`: `index.html`, `style.css` (one big file; later rules override earlier ones, and each block is
  commented with the version that added it), assets, the service worker comes from `src/client/sw.js`.
- `mobile/` is the Android app, `desktop/` the Electron app. Both are built by `.github/workflows/apps.yml`.
- `test/`: `node --test` suites, one file per release (`v0999NN.test.ts`).

## Commands
- `npm test` (or `npx tsx --test test/*.test.ts`) runs everything against MemoryStore. `store.test.ts` needs
  Postgres and fails locally, which is expected.
- `npm run test:e2e` (0.9.9.9.9.6 round 7) runs the Playwright browser tests in `e2e/` on a computer and a phone screen,
  using the installed Chrome, against their own server (port 3998, a throwaway data file, never the database).
  `npm run test:all` runs both suites, `npm run test:coverage` writes `test-results/lcov.info`, and `npm run test:report`
  opens the last browser-test report.
- `scripts/emulator.sh` (0.9.9.9.9.7) runs the Android app on an Android 16 emulator (set up in `D:/AndroidTest`):
  start, install the newest release APK, open, tap, Back, screenshots — for what only the real app does.
- `npx tsx scripts/logo.mts` (0.9.9.9.9.9 round 12, it took over from boot-ink.mts and build-icons.mjs) writes the game's one logo, 漢字 with
  a wizard's hat, everywhere it is: the opening, menu and sign-in in `public/index.html`, `src/shared/logo.ts`, the app's lock screen, and every
  icon (tab, web app, Windows, Android). Run it after changing the brush (`src/shared/brush.ts`; the lock screen draws the same with
  `mobile/…/Brush.java`, step for step) or the logo. It needs Chrome.
- `npx tsx scripts/lock-lanterns.mts` (round 12) paints the sky in where the lock screen's lanterns hung (`res/drawable-nodpi/lock_clear_*.webp`), and
  `npx tsx scripts/stage-glow.mts` cuts the 2D backgrounds' own rune light out of them (`public/bg/glow/`): run one after changing those paintings.
- The dictionary's data changed (`scripts/build-dict.mjs`)? Change `DICT_V` (`src/client/dictui.ts`) and `MORE_V` (`src/client/dictpack.ts`), or devices that
  keep it offline stay on the old words.
- `npx tsx scripts/kanjivg-strokes.mts <kanjivg-*.xml>` (0.9.9.9.9.9 round 11) turns KanjiVG's release file (`gh release download -R KanjiVG/kanjivg`)
  into `data/kanji-strokes.br`: every character's strokes, which the server gives the lock screen (`/api/strokes`) before the recogniser's.
- `npx tsx scripts/check-words.ts` looks up every furigana word of the chess lines and grammar sentences the way a tap
  does; run it after adding lines (a word it can't find goes in `EXTRA_WORDS`, `src/shared/wordlookup.ts`).
- `npx tsx scripts/voices.mts` (with the VOICEVOX engine running) records any new chess or grammar line.
- `npx tsx scripts/check-ru.mts` (0.9.9.9.9.8 round 8) runs every UI string (index.html, the client's literal texts, item and
  achievement names) through the Russian translation and lists any still in English; a test keeps it at 0.
- Song lyrics (0.9.9.9.9.7 round 3) plays the owner's own songs: `public/songs/<id>.mp3` and `.webp` (the cover) from
  the owner's files, the lyrics and study notes in `src/shared/songs.ts`. A song is offered once it has `times` (and
  `ends` for gaps). Round 4 got the words and times with whisper.cpp (`D:/DESKTOP/Kanji wizards resources/_claude-work/whisper`,
  model ggml-large-v3-turbo-q5_0: transcribe 12 s windows every 6 s with `-ot/-d -ml 1 -mc 0`; whole-song runs
  invent text over intros). The lyrics files that came with a song are not always what is sung; a line not heard
  clearly is `unsure` (shown, nothing typed). An admin can also time a song in the game (Song lyrics → Time this song).
  Since 0.9.9.9.9.9 round 13 the music never waits: a wrong letter turns red, and the result is the % of letters right.
- The game's address is https://kanjiwizards.me (round 13; `src/shared/site.ts`). The same server still answers on the old
  onrender.com address: browsers there are moved with their sign-in and settings (`client/move.ts`, `server/MoveBox.ts`,
  `server/oldSite.ts`), older apps just go on working, so keep Render's own address on. DNS, search engines and pictures in
  Cloudflare R2 (`server/objects.ts`, optional): `docs/SETUP.md`.
- `public/about.html` and `about-ru.html` (round 13) are what search engines and AI assistants read: keep them, `llms.txt` and
  `sitemap.xml` true when the game changes. They need no JavaScript.
- Player reports (round 13): a report keeps its evidence (`server/study/ReviewService.ts`), and an admin sees chats only through a
  report. What the team may see is written in the report window, `privacy.html` and the note in Settings: change all three together.
- `npx tsx scripts/wordvoices.mts --out <kanji-wizards-voices folder>` (VOICEVOX running) records the battle words in
  the four characters' voices for the separate voices site (repo kanji-wizards-voices, GitHub Pages; ~24,600 clips,
  hours): only missing clips, `--levels N5,N4` to do some. Commit and push that repo to publish them.
- `node scripts/hand-mesh.mjs <right.glb>` (0.9.9.9.9.9 round 14) turns WebXR's "generic-hand" into `src/client/handdata.ts`, the one hand of the first-person view
  (`hand3d.ts`: its skin, nails, sleeves and the grips; `bookhands.ts`: a spell book's hands).
- Keys, coins and chests (round 14): the rules are one file, `src/shared/gacha.ts` (odds, guarantees, day's tasks, shop prices), used by `server/study/WalletService.ts`;
  a purse changes only through `store.changeWallet`. The owner's star rule: 5★ is the Void Staff, the Celestial Blade and the Scripture of Heaven, nothing else (the Storm
  Staff is 4★); coins and XP are 2★, and more stars are always rarer; a weapon complete in every colour comes as coins. Everybody started over with the first weapon of each kind, admins too; an admin gives keys in the admin panel. Never sell keys, coins or chests.
  Round 15: the three banners share one guarantee; whatever arrives (gifts, months, leagues, the welcome keys) waits in `news` until Collect (`/api/purse/seen`); coins for a complete
  weapon keep its stars; arenas are everyone's; the history is in `kw_values` (`chests:<user>`), not in the purse; after the chest every item is shown alone, Skip shows the ten.
- The sounds (round 15): `public/sounds/fx/*.mp3`, made by `npx tsx scripts/sounds/make.mts [name …|none] [--page file.html]` from CC0 recordings outside the repo (`KW_SOUND_ASSETS`, see
  `CREDITS.md`): `fx.ts` menus, prizes and battle, `casts.ts` the weapons, `chest.ts` Convene. Menus and Convene are in B major, battles in D minor. `--page` writes a page to listen to
  them all. After making one again put `REV` in `src/client/samples.ts` one up. `audio.ts`'s old made-up sounds play only when a recording can't come in time.
- `npx tsx scripts/shop-pics.mts <local server>` (round 15) takes the shop's small pictures of the flames and poses from its own live view.
- The admin's Stats (round 15) say how long the database was awake since the last restart and what woke it (`server/db/diary.ts`). Never log a query's parameters.
- `npx tsx scripts/convene-pics.mts [weapons|large|icons]` draws the weapons' pictures in `public/convene/` from the game's own models (needs Chrome). `weapons.webp` is in the
  order of STAFFS: run it after changing that order or a weapon, and put `REV` in `src/client/purse.ts` one up.
- The banners' backgrounds (`public/convene/room-*.webp`) are views of the chest's tower: `blender -b -P scripts/chest/room.py -- <out> banner 2160 320 [staff sword book]` (7 minutes each),
  then `npx tsx scripts/convene-pics.mts rooms <out>`. A picture of the same name can replace one. The weapons' Japanese names are `src/shared/weaponnames.ts`, written with the brush.
  The owner called the first Convene (purple gradients, glows, rings, boxes) "AI slop": keep it, the results, the odds and the shop flat (ink, ivory, one brass, each rarity's plain colour).
- The chest's cinematic (`chest3d.ts`, `chestfx.ts`, `chestsfx.ts`, its timing in `chestplan.ts`; built as `public/chest3d.js`, not tracked): the chest and the tower are made by
  `scripts/chest/*.py` in Blender without a window, their light baked, then `npx tsx scripts/chest-room.mts <out>` packs them (its first lines give the whole way). The Poly Haven
  files they need are outside the repo (`KW_CHEST_ASSETS`, see `CREDITS.md`).
- `npx tsx scripts/move-db.mts` (round 14) copies the whole database to another Neon project (`docs/SETUP.md`). Neon's free hours are per project, and the database must sleep while
  nobody plays: no timer, and no open page nobody uses, may ask it anything.
- `npm run typecheck` checks the server and client. Locally the three.js typings may be missing; CI has them.
- `npm run dev` builds the client and runs the server on :3000 (`PORT`); without `DATABASE_URL` it keeps data in a local JSON file.

## Releasing (how every version so far was shipped)
1. Branch `v<version>` off `main`.
2. Bump the version in `src/shared/version.ts`, `package.json`, `package-lock.json` (2 places), and README line 1.
3. Add a What's new entry at the top of `PATCHES` in `src/client/whatsnew.ts`, in English and Russian.
4. Every new UI string needs its Russian in `src/client/i18n.ts` (the dictionary, or the regex list for strings
   with numbers). A duplicate key fails the typecheck.
5. Add a test file for the release's behaviour. Push. CI (`check.yml`) typechecks, tests and audits.
6. Screenshots: `check.yml` can be dispatched with a `scenario` (base64 of an
   `async (page, shot, sleep, info) => {}` function) and `sizes` (`pc:1440x900,phone:390x844`); the pictures
   are pushed to the `ci-shots` branch. `scripts/ci-shots.sh` wraps this. Push the branch before dispatching.
7. `gh workflow run apps.yml --ref <branch>` builds the APK and Windows installer as a GitHub release.
8. Open a PR to `main`. The owner merges it, and Render deploys `main`.

## Rules the owner set (do not break these)
- Never commit a keystore (`*.jks`). The Android signing key lives only in the repo secrets
  `ANDROID_KEYSTORE_B64` and `ANDROID_KEYSTORE_PASSWORD`.
- No in-app APK installer and no `REQUEST_INSTALL_PACKAGES` permission.
- FCM data payloads must not use reserved keys (`from`, `notification`, `message_type`, `google.*`, `gcm.*`).
- Animations must run even with Windows "Animation effects" off, so no `prefers-reduced-motion` rules (a test
  enforces this).
- No emojis as design elements in the UI.
- Never put credentials or setup secrets in the README. Keep the README a description; setup lives in
  `docs/SETUP.md`.
- Each account needs an email. An email can be changed once a week, and changing it asks for the password.
  Guests (0.9.9.9.6.9, `POST /api/guest`) are the exception: no email until they save the account
  (`/api/guest/claim`); they can't write to people (messages, friends, groups, picture, nickname); unseen for 7 days → removed (round 10; it was 30).
- License: all rights reserved (see `LICENSE`). Art is AI-generated and credited in `CREDITS.md`.

## Style
- Comments start with the version that introduced the code (`// 0.9.9.9.6.7: ...`), which makes the history
  easy to follow.
- Check UI changes on a computer size and a phone size, in English and Russian, dark and light themes.

## Promo material
`docs/promo/` (README cards, `trailer.webp` loop, `trailer.mp4`) is generated: see `scripts/promo/README.md`.
