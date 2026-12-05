# Kanji Wizards · v0.9.9.9.9.9

<p align="center"><img src="docs/promo/banner.webp" alt="Kanji Wizards — learn Japanese by casting it" width="100%"></p>

**Learn Japanese by casting it.** Kanji Wizards is a free multiplayer game where every word you study becomes a
spell. Read a kanji, type its reading or write it by hand, and your wizard casts it at your opponent. Study with
spaced-repetition flashcards, climb the Daily challenge leagues from Kana to N1, and play your friends in real time
on the web, on Android or on Windows.

<p align="center">
  <a href="https://kanji-battle-ev0o.onrender.com/"><b>Play in the browser</b></a> ·
  <a href="https://github.com/Mashxur-Lee/kanji-battle/releases/latest/download/KanjiWizards.apk">Android app</a> ·
  <a href="https://github.com/Mashxur-Lee/kanji-battle/releases/latest/download/KanjiWizards-Setup.exe">Windows app</a>
</p>

<p align="center"><img src="docs/promo/trailer.webp" alt="Gameplay: a kanji cast in the castle at sunset, the Black Dragon, a kanji written by hand, Song lyrics, a grammar lesson, Kanji chess and a knockout" width="100%"></p>
<p align="center"><a href="docs/promo/trailer.mp4"><b>Watch the full trailer</b></a> (a minute and a half, set to the game's own song 恋の魔法と放課後)</p>

## What's inside

- **Seven ways to play**: 1v1 Kanji Reading, 1v1 Kanji Writing (handwriting recognition), 1v1 Rapid, Deck Duel
  (a card game built from your own words), Boss Elimination (up to four players against the Black Dragon), Grammar
  Clash (everyone fills the gap in the same sentence) and Kanji chess (every piece is a kanji; the Dragon talks back
  in Japanese). Play friends, the online queue, or AI players, always marked as AI.
- **Song lyrics**: ten original songs, sung in Japanese. Pick or type each word as it is sung, from Easy to Hard.
- **Combos that matter**: answer fast and right to chain combos, go *On fire* at ×5, and land critical hits.
- **Study that sticks**: Anki-style flashcards for every JLPT level (N5–N1) with stroke-order animations, a Kana
  trainer for hiragana and katakana, JLPT quizzes, onomatopoeia and reading passages, and a full
  Japanese–English–Russian dictionary.
- **Grammar with Master Fumi**: 75 lessons from N5 to N1. Read each pattern, build a sentence with it, then take a
  drill where Fumi explains why each answer fits and the others don't.
- **On your phone's lock screen** (Android): the Kanji of the day, or the words of a deck, written stroke by stroke
  each time the phone wakes.
- **Daily challenge leagues**: ten words a day, the same for everyone in your league. Pass a league to earn its
  animated frame and move up, or race the best of your friends word by word.
- **Friends**: a friends list, invites, and a messenger with groups, photos, reactions and @mentions.
- **Your wizard**: four characters, staffs and swords, flames, poses, frames and painted arenas, earned by playing
  and studying. The battles play in a 3D arena or in 2D.
- **Everywhere**: phone, tablet and computer, with an offline mode for studying. English and Russian.

## A closer look

<table>
  <tr>
    <td width="50%"><img src="docs/promo/duel.webp" alt="Duel in the 3D arena: read the kanji, type its reading, and your weapon casts it"></td>
    <td width="50%"><img src="docs/promo/boss.webp" alt="Boss Elimination: up to four wizards against the Black Dragon"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/promo/songs.webp" alt="Song lyrics: pick each kanji as the song sings it"></td>
    <td width="50%"><img src="docs/promo/chess.webp" alt="Kanji chess against the Dragon, who talks back in Japanese"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/promo/clash.webp" alt="Grammar Clash: everyone gets the same sentence with a gap"></td>
    <td width="50%"><img src="docs/promo/deck.webp" alt="Deck Duel: draft kanji cards, then cast them by reading or by hand"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/promo/writing.webp" alt="Write it by hand: handwriting recognition checks every stroke"></td>
    <td width="50%"><img src="docs/promo/grammar.webp" alt="Grammar with Master Fumi: build the sentence, then a drill that says why"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/promo/study.webp" alt="Spaced-repetition flashcards with stroke order"></td>
    <td width="50%"><img src="docs/promo/lock.webp" alt="The Kanji of the day on the Android lock screen"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/promo/customize.webp" alt="Customize your wizard: weapons, flames, poses and arenas"></td>
    <td width="50%"><img src="docs/promo/progress.webp" alt="Progress: your week, what you know, achievements"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/promo/kana.webp" alt="The Kana trainer"></td>
    <td width="50%"><img src="docs/promo/daily.webp" alt="Daily challenge leagues"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/promo/messages.webp" alt="Messages and groups with friends"></td>
    <td width="50%"><img src="docs/promo/dict.webp" alt="The dictionary, open from any screen"></td>
  </tr>
</table>

## Built with

TypeScript on both sides: a Node.js server (WebSocket games, REST API, PostgreSQL) and a browser client bundled
with esbuild, with three.js for the 3D arena. The Android app is a small WebView shell with push notifications;
the Windows app is Electron.

- Running your own server, building the apps, environment variables: [docs/SETUP.md](docs/SETUP.md)
- Credits and licences of the word data, the dictionary and the libraries: [CREDITS.md](CREDITS.md)
- Found a bug or have an idea? Use **Feedback** in the game's main menu.

© Kanji Wizards — all rights reserved. The source is public to read, not to reuse: see [LICENSE](LICENSE).
