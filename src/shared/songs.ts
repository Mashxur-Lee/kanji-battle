// 0.9.9.9.9.7 (round 3): Song lyrics — the owner's own five songs (made by the owner, with their lyrics; the files and
// the words the owner sent: MUSIC in the resources folder). A song plays, its line shows with some words hidden, and you
// type them in romaji as it is sung (round 13 of 0.9.9.9.9.9: it never waits for you). Sorted from easy to hard; each says what to
// study first (its words, and its grammar with the lesson that teaches it).
//
// The recordings are short cuts ("TV size", about 90 s) of longer lyrics, so not every line is sung. `times` says where
// each line starts in the recording (seconds), null for a line the cut leaves out. A song with no times yet isn't
// offered to players: an admin times it in the game (Song lyrics → Time this song: tap Space as each line starts) and
// the times are pasted here.
//
// Words in `jp`: {漢字|かんじ} gives a kanji its reading (furigana). `romaji`: the words to type, one per space, in the
// spelling people type (ou, uu for long vowels); any common spelling is accepted (canon below).

import { katakanaToHiragana, romajiToHiragana, toRomaji } from './kana';

export interface SongLine { jp: string; romaji: string; en: string; ru: string; /** the part of the song: Verse 1, Chorus… */ part?: string; /** (round 4) words heard from the recording, not checked: shown whole, nothing to type */ unsure?: boolean }
export interface StudyWord { w: string; r: string; en: string; ru: string; level: string }
export interface StudyGrammar { pattern: string; example: string; en: string; ru: string; /** the Grammar lesson that teaches it */ lesson?: string }
export interface Song {
  id: string;
  title: { jp: string; reading: string; romaji: string; en: string; ru: string };
  /** 1 (easiest) to 5 */
  difficulty: 1 | 2 | 3 | 4 | 5;
  level: string;
  bpm: number;
  about: { en: string; ru: string };
  words: StudyWord[];
  grammar: StudyGrammar[];
  lines: SongLine[];
  /** each line's start in the recording (s), null when the cut doesn't sing it; absent: not timed yet */
  times?: Array<number | null>;
  /** (round 4) where each line's singing ends (s): its words can be typed until then at least, and the visualizer shows until the next line */
  ends?: Array<number | null>;
  /** the recording's length (s) */
  length: number;
  /** 0.9.9.9.9.7 (round 7): where the cover's 10-second preview starts (s), when the chorus line's own time is off */
  preview?: number;
}

const L = (part: string, jp: string, romaji: string, en: string, ru: string): SongLine => ({ part, jp, romaji, en, ru });

export const SONGS: Song[] = [
  {
    id: 'shiroi-tegami',
    title: { jp: '白い手紙', reading: 'しろいてがみ', romaji: 'Shiroi Tegami', en: 'The White Letter', ru: 'Белое письмо' },
    difficulty: 1, level: 'N5-N4', bpm: 72, length: 86.1,
    // (round 4: when each line is sung — heard with whisper; the cut sings verse 1, the chorus, then the final chorus's last lines)
    times: [12.0, 18.0, 20.8, 24.2, 27.4, 30.4, 33.6, 37.4, 40.0, 43.2, 45.4, 48.6, 51.4, 55.3, 58.0, 61.1, 64.5, 67.0, ...Array(27).fill(null), 69.6, 73.9, 76.3, 80.6],
    ends: [...Array(48).fill(null), 84.2],
    about: {
      en: 'A slow, gentle ballad on a rainy night: a letter you can\'t bring yourself to write. Almost every word is N5-N4, sung slowly - the best first song.',
      ru: 'Медленная нежная баллада дождливой ночью: письмо, которое никак не написать. Почти все слова уровня N5-N4, поётся медленно - лучшая первая песня.',
    },
    words: [
      { w: '雨', r: 'あめ', en: 'rain', ru: 'дождь', level: 'N5' },
      { w: '静か', r: 'しずか', en: 'quiet', ru: 'тихий', level: 'N5' },
      { w: '呼ぶ', r: 'よぶ', en: 'to call', ru: 'звать', level: 'N5' },
      { w: '痛い', r: 'いたい', en: 'painful', ru: 'больно', level: 'N5' },
      { w: '手紙', r: 'てがみ', en: 'letter', ru: 'письмо', level: 'N5' },
      { w: '心', r: 'こころ', en: 'heart', ru: 'сердце', level: 'N4' },
      { w: '気持ち', r: 'きもち', en: 'feeling', ru: 'чувство', level: 'N4' },
      { w: '消える', r: 'きえる', en: 'to disappear', ru: 'исчезать', level: 'N4' },
      { w: '温める', r: 'あたためる', en: 'to warm up', ru: 'согревать', level: 'N4' },
      { w: '止まる', r: 'とまる', en: 'to stop', ru: 'останавливаться', level: 'N4' },
      { w: '涙', r: 'なみだ', en: 'tears', ru: 'слёзы', level: 'N3' },
    ],
    grammar: [
      { pattern: '〜たい', example: '{見|み}たかった', en: 'want to ~', ru: 'хотеть ~', lesson: 'n5-tai' },
      { pattern: '〜ても', example: 'いなくなっても', en: 'even if ~', ru: 'даже если ~', lesson: 'n4-temo' },
      { pattern: '〜たら', example: '{見|み}えたら', en: 'if / when ~', ru: 'если / когда ~', lesson: 'n4-tara' },
      { pattern: '〜でしょう', example: '{消|き}えないでしょう', en: 'probably ~', ru: 'наверное ~', lesson: 'n5-deshou' },
      { pattern: '〜ばいいのに', example: 'なればいいのに', en: 'I wish ~', ru: 'вот бы ~', lesson: 'n4-ba' },
    ],
    lines: [
      L('Verse 1', '{雨|あめ}の {音|おと}が {聞|き}こえる', 'ame no oto ga kikoeru', 'I can hear the sound of the rain', 'Я слышу шум дождя'),
      L('Verse 1', '{静|しず}かな {夜|よる}の {窓|まど}', 'shizuka na yoru no mado', 'At the window on a quiet night', 'У окна тихой ночью'),
      L('Verse 1', 'あなたの {名前|なまえ}を', 'anata no namae wo', 'Your name', 'Твоё имя'),
      L('Verse 1', '{一人|ひとり}で {呼|よ}んで いた', 'hitori de yonde ita', 'I was calling it, all alone', 'Я звала совсем одна'),
      L('Verse 1', '「{大丈夫|だいじょうぶ}」と {言|い}った けど', 'daijoubu to itta kedo', 'I said "I\'m okay"', 'Я сказала «всё хорошо»'),
      L('Verse 1', '{本当|ほんとう}は {痛|いた}かった', 'hontou wa itakatta', 'But the truth is, it hurt', 'Но на самом деле было больно'),
      L('Verse 1', '{笑|わら}う {顔|かお}の {下|した}で', 'warau kao no shita de', 'Underneath my smiling face', 'Под улыбающимся лицом'),
      L('Verse 1', 'いつも {泣|な}いて いた', 'itsumo naite ita', 'I was always crying', 'Я всегда плакала'),
      L('Pre-Chorus', 'もし {心|こころ}が {見|み}えたら', 'moshi kokoro ga mietara', 'If you could see my heart', 'Если бы ты увидел моё сердце'),
      L('Pre-Chorus', 'あなたは {何|なに}を {言|い}う？', 'anata wa nani wo iu', 'What would you say?', 'Что бы ты сказал?'),
      L('Chorus', '{好|す}きだよ {好|す}きだよ', 'suki da yo suki da yo', 'I love you, I love you', 'Я люблю тебя, люблю'),
      L('Chorus', '{言|い}えない {言葉|ことば}', 'ienai kotoba', 'Words I can\'t say', 'Слова, что не сказать'),
      L('Chorus', '{白|しろ}い {手紙|てがみ}に', 'shiroi tegami ni', 'On a white letter', 'На белом письме'),
      L('Chorus', '{何|なに}も {書|か}けない', 'nani mo kakenai', 'I can\'t write anything', 'Не могу ничего написать'),
      L('Chorus', '{明日|あした} あなたが', 'ashita anata ga', 'Even if tomorrow', 'Даже если завтра'),
      L('Chorus', 'いなく なっても', 'inaku natte mo', 'You\'re gone', 'Тебя не станет'),
      L('Chorus', 'この {気持|きも}ちは', 'kono kimochi wa', 'This feeling', 'Это чувство'),
      L('Chorus', '{消|き}えないでしょう', 'kienai deshou', 'Probably won\'t ever disappear', 'Наверное, не исчезнет'),
      L('Verse 2', '{春|はる}の {花|はな}も {夏|なつ}の {空|そら}も', 'haru no hana mo natsu no sora mo', 'The spring flowers, the summer sky', 'Весенние цветы, летнее небо'),
      L('Verse 2', 'あなたと {見|み}たかった', 'anata to mitakatta', 'I wanted to see them with you', 'Я хотела увидеть с тобой'),
      L('Verse 2', '{冷|つめ}たい この {手|て}を', 'tsumetai kono te wo', 'This cold hand of mine', 'Эту холодную руку'),
      L('Verse 2', 'もう {一度|いちど} {温|あたた}めて', 'mou ichido atatamete', 'Please warm it one more time', 'Согрей ещё раз'),
      L('Verse 2', '「さようなら」は まだ', 'sayounara wa mada', 'Because I don\'t want', 'Ведь «прощай»'),
      L('Verse 2', '{言|い}いたく ないから', 'iitaku nai kara', 'To say "goodbye" yet', 'Я ещё не хочу говорить'),
      L('Verse 2', 'ゆっくり ゆっくり', 'yukkuri yukkuri', 'Slowly, slowly', 'Медленно, медленно'),
      L('Verse 2', '{歩|ある}いて いこう', 'aruite ikou', 'Let\'s keep walking', 'Пойдём дальше'),
      L('Pre-Chorus 2', 'もし {時間|じかん}が {止|と}まったら', 'moshi jikan ga tomattara', 'If time could stop', 'Если бы время остановилось'),
      L('Pre-Chorus 2', 'ずっと ここに いたい', 'zutto koko ni itai', 'I\'d want to stay here forever', 'Я хотела бы остаться здесь навсегда'),
      L('Chorus', '{好|す}きだよ {好|す}きだよ', 'suki da yo suki da yo', 'I love you, I love you', 'Я люблю тебя, люблю'),
      L('Chorus', '{言|い}えない {言葉|ことば}', 'ienai kotoba', 'Words I can\'t say', 'Слова, что не сказать'),
      L('Chorus', '{白|しろ}い {手紙|てがみ}に', 'shiroi tegami ni', 'On a white letter', 'На белом письме'),
      L('Chorus', '{何|なに}も {書|か}けない', 'nani mo kakenai', 'I can\'t write anything', 'Не могу ничего написать'),
      L('Chorus', '{明日|あした} あなたが', 'ashita anata ga', 'Even if tomorrow', 'Даже если завтра'),
      L('Chorus', 'いなく なっても', 'inaku natte mo', 'You\'re gone', 'Тебя не станет'),
      L('Chorus', 'この {気持|きも}ちは', 'kono kimochi wa', 'This feeling', 'Это чувство'),
      L('Chorus', '{消|き}えないでしょう', 'kienai deshou', 'Probably won\'t ever disappear', 'Наверное, не исчезнет'),
      L('Bridge', 'ごめんね ありがとう', 'gomen ne arigatou', 'I\'m sorry, and thank you', 'Прости и спасибо'),
      L('Bridge', 'ちゃんと {言|い}えなくて', 'chanto ienakute', 'I couldn\'t say it properly', 'Что не смогла сказать как следует'),
      L('Bridge', '{涙|なみだ}が {声|こえ}に', 'namida ga koe ni', 'I wish my tears', 'Вот бы мои слёзы'),
      L('Bridge', 'なれば いいのに', 'nareba ii no ni', 'Could become my voice', 'Стали моим голосом'),
      L('Final Chorus', '{好|す}きだよ {好|す}きだよ', 'suki da yo suki da yo', 'I love you, I love you', 'Я люблю тебя, люблю'),
      L('Final Chorus', 'やっと {言|い}えた', 'yatto ieta', 'I finally said it', 'Наконец сказала'),
      L('Final Chorus', '{白|しろ}い {手紙|てがみ}は', 'shiroi tegami wa', 'The white letter', 'Белое письмо'),
      L('Final Chorus', '{涙|なみだ}で ぬれた', 'namida de nureta', 'Is wet with my tears', 'Намокло от слёз'),
      L('Final Chorus', '{明日|あした} あなたが', 'ashita anata ga', 'Even if tomorrow', 'Даже если завтра'),
      L('Final Chorus', 'いなく なっても', 'inaku natte mo', 'You\'re gone', 'Тебя не станет'),
      L('Final Chorus', 'この {気持|きも}ちは', 'kono kimochi wa', 'This feeling', 'Это чувство'),
      L('Final Chorus', 'ずっと ここに', 'zutto koko ni', 'Will always be right here', 'Всегда будет здесь'),
      L('Outro', '{雨|あめ}が やんだ', 'ame ga yanda', 'The rain has stopped', 'Дождь закончился'),
    ],
  },
  {
    // (round 4: the words as the recording sings them — heard with whisper and checked line by line; the lyrics that
    // came with the song were written before it was made and aren't what is sung. Lines marked unsure weren't clear
    // enough to be sure of every word: they are shown, nothing in them is typed)
    id: 'koi-no-mahou',
    title: { jp: '恋の魔法と放課後', reading: 'こいのまほうとほうかご', romaji: 'Koi no Mahou to Houkago', en: 'Love\'s Magic and After School', ru: 'Магия любви после уроков' },
    difficulty: 2, level: 'N4-N3', bpm: 138, length: 88.6,
    about: {
      en: 'A bright, bouncy school love song: a crush that makes the world sparkle and a heart that won\'t stop pounding. Everyday N4-N3 words at a pop tempo.',
      ru: 'Яркая, задорная школьная песня о любви: влюблённость, от которой мир сверкает, и сердце, которое не перестаёт колотиться. Повседневные слова N4-N3 в темпе поп-песни.',
    },
    words: [
      { w: '届ける', r: 'とどける', en: 'to deliver, to reach', ru: 'доставить, донести', level: 'N4' },
      { w: '胸', r: 'むね', en: 'chest, heart', ru: 'грудь, сердце', level: 'N3' },
      { w: '姿', r: 'すがた', en: 'figure, appearance', ru: 'облик, фигура', level: 'N3' },
      { w: '瞬間', r: 'しゅんかん', en: 'moment, instant', ru: 'мгновение', level: 'N2' },
      { w: '授業', r: 'じゅぎょう', en: 'class, lesson', ru: 'урок, занятие', level: 'N4' },
      { w: '探す', r: 'さがす', en: 'to look for', ru: 'искать', level: 'N5' },
      { w: '真っ白', r: 'まっしろ', en: 'pure white, blank', ru: 'белоснежный, пустой', level: 'N4' },
      { w: '恥ずかしい', r: 'はずかしい', en: 'embarrassed, shy', ru: 'стыдно, неловко', level: 'N4' },
      { w: '響く', r: 'ひびく', en: 'to echo, to resound', ru: 'звучать, отдаваться', level: 'N3' },
      { w: '気づく', r: 'きづく', en: 'to notice', ru: 'заметить', level: 'N3' },
      { w: '煌めく', r: 'きらめく', en: 'to glitter', ru: 'сверкать', level: 'N1' },
      { w: '揺るがない', r: 'ゆるがない', en: 'unwavering', ru: 'непоколебимый', level: 'N1' },
    ],
    grammar: [
      { pattern: '〜たい', example: '{君|きみ}に{届|とど}けたい', en: 'want to ~', ru: 'хотеть ~', lesson: 'n5-tai' },
      { pattern: '〜てしまう', example: '{響|ひび}いてしまう', en: 'end up ~ (can\'t help it)', ru: 'невольно ~', lesson: 'n4-te-shimau' },
      { pattern: '〜られる (can)', example: '{目|め}が{合|あ}わせられない', en: 'can / can\'t ~', ru: 'мочь / не мочь ~', lesson: 'n4-potential' },
      { pattern: '〜せいだ', example: '{君|きみ}のせいだよね', en: 'it\'s because of ~ (blame)', ru: 'из-за ~ (вина)', lesson: 'n3-okage-sei' },
      { pattern: '〜てほしい', example: '{気|き}づいてほしいな', en: 'I want you to ~', ru: 'хочу, чтобы ты ~', lesson: 'n4-te-hoshii' },
      { pattern: '〜たらいいのに', example: '{言|い}えたらいいのにな', en: 'if only ~', ru: 'вот бы ~', lesson: 'n4-tara' },
    ],
    lines: [
      L('Intro', 'キラキラ{光|ひか}る {風|かぜ}の{中|なか}で', 'kirakira hikaru kaze no naka de', 'In the sparkling, shining wind', 'В сверкающем, сияющем ветре'),
      L('Verse 1', '{君|きみ}に{届|とど}けたい', 'kimi ni todoketai', 'I want it to reach you', 'Хочу, чтобы это дошло до тебя'),
      L('Verse 1', '{胸|むね}がいっぱい', 'mune ga ippai', 'My heart is full', 'Сердце переполнено'),
      L('Verse 1', '{君|きみ}の{姿|すがた} {見|み}えた{瞬間|しゅんかん}で', 'kimi no sugata mieta shunkan de', 'The moment I caught sight of you', 'В тот миг, когда я увидела тебя'),
      L('Verse 1', '{世界|せかい}が{急|きゅう}に {彩|いろど}り{出|だ}していくよ', 'sekai ga kyuu ni irodori dashite iku yo', 'The world suddenly bursts into colour', 'Мир вдруг начинает расцветать красками'),
      L('Verse 1', '{授業|じゅぎょう}のベルが{鳴|な}る{前|まえ}にも', 'jugyou no beru ga naru mae ni mo', 'Even before the class bell rings', 'Даже до звонка на урок'),
      { ...L('Verse 1', '{私|わたし}の{目|め}は {君|きみ}を{探|さが}してる', 'watashi no me wa kimi wo sagashiteru', 'My eyes are searching for you', 'Мои глаза ищут тебя'), unsure: true },
      L('Verse 1', '{頭|あたま}の{中|なか}が {真|ま}っ{白|しろ}になるよ', 'atama no naka ga masshiro ni naru yo', 'My mind goes completely blank', 'В голове становится совсем пусто'),
      L('Pre-Chorus', 'この{気持|きも}ちは {初|はじ}めてなんだ', 'kono kimochi wa hajimete nan da', 'I\'ve never felt this way before', 'Такое чувство у меня впервые'),
      { ...L('Pre-Chorus', 'もう{心|こころ}も ふわふわなんだ', 'mou kokoro mo fuwafuwa nan da', 'My heart is all fluttery', 'Сердце совсем порхает'), unsure: true },
      L('Pre-Chorus', 'もっと{近|ちか}くに {行|い}きたいんだけどね', 'motto chikaku ni ikitai n da kedo ne', 'I want to get closer, but...', 'Хочу подойти ближе, но...'),
      L('Pre-Chorus', '{恥|は}ずかしくて {目|め}が{合|あ}わせられないよ', 'hazukashikute me ga awaserarenai yo', 'I\'m too shy to meet your eyes', 'Так неловко, что не могу встретиться с тобой взглядом'),
      L('Pre-Chorus', '{胸|むね}の{音|おと}が {響|ひび}いてしまうのは', 'mune no oto ga hibiite shimau no wa', 'The reason my heartbeat echoes so loud', 'То, что стук сердца так громко отдаётся'),
      L('Pre-Chorus', '{君|きみ}のせいだよね', 'kimi no sei da yo ne', 'Is because of you, isn\'t it?', 'Это из-за тебя, правда?'),
      L('Chorus', 'ねえ どうしよう', 'nee dou shiyou', 'Hey, what do I do?', 'Эй, что же мне делать?'),
      L('Chorus', 'ドキドキが{止|と}まらないよ', 'dokidoki ga tomaranai yo', 'My heart won\'t stop pounding', 'Сердце не перестаёт колотиться'),
      { ...L('Chorus', 'このまま {君|きみ}のことだけ {思|おも}ってるのさ', 'kono mama kimi no koto dake omotteru no sa', 'Like this, I think only of you', 'Вот так я думаю только о тебе'), unsure: true },
      { ...L('Chorus', '「{好|す}きだよ」って {言|い}えたらいいのにな', 'suki da yo tte ietara ii no ni na', 'If only I could say "I love you"', 'Вот бы сказать «я люблю тебя»'), unsure: true },
      L('Chorus', '{甘|あま}すぎる{恋|こい}の {魔法|まほう}にかかってる', 'amasugiru koi no mahou ni kakatteru', 'I\'m under the spell of a too-sweet love', 'Я под чарами слишком сладкой любви'),
      L('Chorus', 'キラキラと{煌|きら}めく この{世界|せかい}で', 'kirakira to kirameku kono sekai de', 'In this glittering, sparkling world', 'В этом сверкающем, блестящем мире'),
      L('Chorus', '{君|きみ}と{二人|ふたり}で ずっといたいな', 'kimi to futari de zutto itai na', 'I want to stay with you forever, just us two', 'Хочу всегда быть вдвоём с тобой'),
      L('Chorus', 'お{願|ねが}い {私|わたし}に{気|き}づいてほしいな', 'onegai watashi ni kizuite hoshii na', 'Please, I want you to notice me', 'Пожалуйста, заметь меня'),
      L('Chorus', 'この{気持|きも}ちは {決|けっ}して{揺|ゆ}るがないよ', 'kono kimochi wa kesshite yuruganai yo', 'This feeling will never waver', 'Это чувство никогда не дрогнет'),
    ],
    times: [6.7, 13.8, 15.5, 17.5, 20.5, 24.3, 27.5, 32.1, 35.7, 38.5, 42.0, 45.7, 49.3, 52.9, 54.5, 56.2, 58.3, 63.0, 66.9, 70.3, 74.0, 77.2, 81.0],
    ends: [13.3, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, 85.2],
  },
  {
    id: 'hakoniwa-no-honoo',
    preview: 37.9, // (round 7: the chorus's first word — whisper: 37.6–38.0; at 37.2 the held end of the pre-chorus played first)
    title: { jp: '箱庭の炎', reading: 'はこにわのほのお', romaji: 'Hakoniwa no Honoo', en: 'Flame in the Miniature Garden', ru: 'Пламя в саду-миниатюре' },
    difficulty: 3, level: 'N3', bpm: 150, length: 82.5,
    // (round 4: heard with whisper — the cut sings the intro, verse 1, the pre-chorus, the chorus's first half, then the
    // final chorus from 明日が来なくても, and the outro)
    times: [5.0, 15.4, 19.4, 22.6, 25.2, 28.6, 31.6, 37.6, 41.2, 44.3, 47.3, ...Array(20).fill(null), 51.4, 60.1, 63.8, 66.5, 70.4],
    ends: [...Array(35).fill(null), 78.2],
    about: {
      en: 'Fast, dark, theatrical rock about breaking out of the box called "normal". N3 words and grammar, sung with sudden stops - you will need quick fingers.',
      ru: 'Быстрый, мрачный, театральный рок о том, как вырваться из коробки под названием «нормально». Слова и грамматика N3, с резкими остановками - нужны быстрые пальцы.',
    },
    words: [
      { w: '鏡', r: 'かがみ', en: 'mirror', ru: 'зеркало', level: 'N3' },
      { w: '真似', r: 'まね', en: 'copying', ru: 'подражание', level: 'N3' },
      { w: '包む', r: 'つつむ', en: 'to wrap', ru: 'заворачивать', level: 'N3' },
      { w: '灰', r: 'はい', en: 'ash', ru: 'пепел', level: 'N2' },
      { w: '傷つく', r: 'きずつく', en: 'to get hurt', ru: 'пострадать, ранить себя', level: 'N3' },
      { w: '触れる', r: 'ふれる', en: 'to touch', ru: 'касаться', level: 'N3' },
      { w: '飾る', r: 'かざる', en: 'to decorate', ru: 'украшать', level: 'N3' },
      { w: '汚れる', r: 'よごれる', en: 'to get dirty', ru: 'пачкаться', level: 'N3' },
      { w: '炎', r: 'ほのお', en: 'flame', ru: 'пламя', level: 'N2' },
    ],
    grammar: [
      { pattern: '〜ばかり', example: '{真似|まね}ばかり', en: 'nothing but ~', ru: 'одно лишь ~', lesson: 'n3-bakari' },
      { pattern: '〜さえ', example: '{笑|わら}い{方|かた}さえ', en: 'even ~', ru: 'даже ~', lesson: 'n3-sae' },
      { pattern: '〜てしまえば', example: '{壊|こわ}してしまえば', en: 'if I just (completely) ~', ru: 'если взять и ~', lesson: 'n4-te-shimau' },
      { pattern: '〜そう', example: '{忘|わす}れそうで', en: 'about to ~', ru: 'вот-вот ~', lesson: 'n4-sou-look' },
      { pattern: '〜たびに', example: '{叫|さけ}ぶたびに', en: 'every time ~', ru: 'каждый раз, когда ~', lesson: 'n3-tabi-ni' },
      { pattern: '〜という', example: '「{普通|ふつう}」という{箱|はこ}', en: 'a ~ called ~', ru: '~ под названием ~', lesson: 'n4-to-iu' },
      { pattern: '〜ふりをする', example: '{花|はな}のふりをしていた', en: 'to pretend to be ~', ru: 'притворяться ~', lesson: 'n3-furi-o-suru' },
      { pattern: '〜ずに', example: '{触|ふ}れずに', en: 'without ~ing', ru: 'не ~я', lesson: 'n4-naide' },
      { pattern: '〜こそ', example: 'この{炎|ほのお}こそ', en: 'this, above all', ru: 'именно это', lesson: 'n2-koso' },
    ],
    lines: [
      L('Intro', '{燃|も}えろ {燃|も}えろ {夜|よ}が {明|あ}けるまで', 'moero moero yo ga akeru made', 'Burn, burn, until the night turns to dawn', 'Гори, гори, пока не наступит рассвет'),
      L('Verse 1', '{鏡|かがみ}の {中|なか}の {私|わたし}は {誰|だれ}かの {真似|まね}ばかり', 'kagami no naka no watashi wa dareka no mane bakari', 'The me in the mirror does nothing but copy someone else', 'Я в зеркале лишь копирую кого-то'),
      L('Verse 1', '{笑|わら}い{方|かた}さえ {決|き}められて {息|いき}ができない', 'waraikata sae kimerarete iki ga dekinai', 'Even the way I laugh is decided for me, and I can\'t breathe', 'Даже то, как смеяться, решают за меня - не могу дышать'),
      L('Verse 1', '{正|ただ}しい {形|かたち}に なれないなら', 'tadashii katachi ni narenai nara', 'If I can\'t become the "right" shape', 'Если не могу стать «правильной» формы'),
      L('Verse 1', '{壊|こわ}してしまえば いいでしょう', 'kowashite shimaeba ii deshou', 'Then I might as well just break it, right?', 'То можно просто всё разбить, правда?'),
      L('Pre-Chorus', '{優|やさ}しい {嘘|うそ}に {包|つつ}まれて', 'yasashii uso ni tsutsumarete', 'Wrapped up in gentle lies', 'Окутанная нежной ложью'),
      L('Pre-Chorus', '{本当|ほんとう}の {声|こえ}を {忘|わす}れそうで', 'hontou no koe wo wasuresou de', 'I feel like I\'m forgetting my real voice', 'Я будто забываю свой настоящий голос'),
      // (0.9.9.9.9.8, the owner: "remove 2nd kono mune from 箱庭の炎 in both music and lyrics" — the recording's second この胸
      // (41.145–42.18 s, one phrase: two beats) was cut out of the mp3; every line after it is 1.035 s earlier)
      L('Chorus', '{燃|も}やして {燃|も}やして この{胸|むね}を', 'moyashite moyashite kono mune wo', 'Burn it, burn it, this heart of mine', 'Сожги, сожги это сердце'),
      L('Chorus', '{灰|はい}になるまで {愛|あい}してよ', 'hai ni naru made aishite yo', 'Love me until I turn to ash', 'Люби меня, пока я не стану пеплом'),
      L('Chorus', '{誰|だれ}にも{消|け}せない {火|ひ}のように', 'dare ni mo kesenai hi no you ni', 'Like a fire no one can put out', 'Как огонь, который никому не потушить'),
      L('Chorus', '{叫|さけ}ぶたびに {生|い}きていると {分|わ}かるから', 'sakebu tabi ni ikite iru to wakaru kara', 'Because every time I scream, I know I\'m alive', 'Ведь каждый крик напоминает, что я жива'),
      L('Chorus', '{泣|な}いても {泣|な}いても {終|お}わらない', 'naite mo naite mo owaranai', 'No matter how much I cry, it never ends', 'Сколько ни плачь - не кончается'),
      L('Chorus', '{痛|いた}みさえも {私|わたし}のもの', 'itami sae mo watashi no mono', 'Even the pain belongs to me', 'Даже боль - моя'),
      L('Verse 2', '「{普通|ふつう}」という {箱|はこ}の{中|なか}で', 'futsuu to iu hako no naka de', 'Inside a box called "normal"', 'В коробке под названием «нормально»'),
      L('Verse 2', 'きれいに{並|なら}んだ {花|はな}のふりをしていた', 'kirei ni naranda hana no furi wo shite ita', 'I pretended to be one of the neatly lined-up flowers', 'Я притворялась цветком в ровном ряду'),
      L('Verse 2', '{傷|きず}つくことが {怖|こわ}くて', 'kizutsuku koto ga kowakute', 'I was so afraid of getting hurt', 'Мне было так страшно пострадать'),
      L('Verse 2', '{誰|だれ}にも{触|ふ}れずに {生|い}きてきた', 'dare ni mo furezu ni ikite kita', 'That I lived without ever touching anyone', 'Что жила, ни к кому не прикасаясь'),
      L('Pre-Chorus 2', 'それでも {心|こころ}の{奥|おく}の{方|ほう}で', 'soredemo kokoro no oku no hou de', 'And yet, somewhere deep in my heart', 'И всё же где-то глубоко в сердце'),
      L('Pre-Chorus 2', '{小|ちい}さな{火|ひ}が {叫|さけ}んでいた', 'chiisana hi ga sakende ita', 'A small flame was screaming', 'Кричал маленький огонёк'),
      L('Chorus', '{燃|も}やして {燃|も}やして この{胸|むね}を', 'moyashite moyashite kono mune wo', 'Burn it, burn it, this heart of mine', 'Сожги, сожги это сердце'),
      L('Chorus', '{灰|はい}になるまで {愛|あい}してよ', 'hai ni naru made aishite yo', 'Love me until I turn to ash', 'Люби меня, пока я не стану пеплом'),
      L('Chorus', '{誰|だれ}にも{消|け}せない {火|ひ}のように', 'dare ni mo kesenai hi no you ni', 'Like a fire no one can put out', 'Как огонь, который никому не потушить'),
      L('Chorus', '{叫|さけ}ぶたびに {生|い}きていると {分|わ}かるから', 'sakebu tabi ni ikite iru to wakaru kara', 'Because every time I scream, I know I\'m alive', 'Ведь каждый крик напоминает, что я жива'),
      L('Chorus', '{泣|な}いても {泣|な}いても {終|お}わらない', 'naite mo naite mo owaranai', 'No matter how much I cry, it never ends', 'Сколько ни плачь - не кончается'),
      L('Chorus', '{痛|いた}みさえも {私|わたし}のもの', 'itami sae mo watashi no mono', 'Even the pain belongs to me', 'Даже боль - моя'),
      L('Bridge', 'ねえ {私|わたし}を{見|み}て', 'nee watashi wo mite', 'Hey, look at me', 'Эй, посмотри на меня'),
      L('Bridge', '{飾|かざ}らない {私|わたし}を{見|み}て', 'kazaranai watashi wo mite', 'Look at the real me, with nothing to hide behind', 'Посмотри на меня без прикрас'),
      L('Bridge', '{汚|よご}れても {壊|こわ}れても', 'yogorete mo kowarete mo', 'Even if I\'m dirty, even if I\'m broken', 'Пусть грязная, пусть сломанная'),
      L('Bridge', 'これが {私|わたし}だから', 'kore ga watashi da kara', 'This is who I am', 'Это я'),
      L('Final Chorus', '{燃|も}やして {燃|も}やして この{胸|むね}を', 'moyashite moyashite kono mune wo', 'Burn it, burn it, this heart of mine', 'Сожги, сожги это сердце'),
      L('Final Chorus', '{灰|はい}になるまで {愛|あい}してよ', 'hai ni naru made aishite yo', 'Love me until I turn to ash', 'Люби меня, пока я не стану пеплом'),
      // (the recording may sing 朝 (asa) here — not clear enough: shown, not typed)
      { ...L('Final Chorus', '{明日|あした}が{来|こ}なくても {構|かま}わない', 'ashita ga konakute mo kamawanai', 'I don\'t care if tomorrow never comes', 'Пусть завтра не наступит - всё равно'), unsure: true },
      L('Final Chorus', '{今|いま}ここで {生|い}きていると {叫|さけ}ぶから', 'ima koko de ikite iru to sakebu kara', 'Because right here, right now, I\'ll scream that I\'m alive', 'Ведь здесь и сейчас я кричу, что жива'),
      L('Final Chorus', '{泣|な}いても {泣|な}いても {消|き}えない', 'naite mo naite mo kienai', 'No matter how much I cry, it won\'t go out', 'Сколько ни плачь - не погаснет'),
      L('Final Chorus', 'この{炎|ほのお}こそ {私|わたし}のもの', 'kono honoo koso watashi no mono', 'This flame, more than anything, is mine', 'Именно это пламя - моё'),
      L('Outro', '{燃|も}えろ {燃|も}えろ {灰|はい}になるまで', 'moero moero hai ni naru made', 'Burn, burn, until I turn to ash', 'Гори, гори, пока не стану пеплом'),
    ],
  },
  {
    id: 'unmei-wo-tatakiokose',
    title: { jp: '運命を叩き起こせ', reading: 'うんめいをたたきおこせ', romaji: 'Unmei wo Tatakiokose', en: 'Break the Fate', ru: 'Разбуди судьбу' },
    difficulty: 4, level: 'N3-N2', bpm: 176, length: 89.2,
    about: {
      en: 'A full-speed anime-opening rock anthem: doubt, then defiance, then flight. 176 BPM - the words come fast.',
      ru: 'Рок-гимн в духе аниме-опенинга на полной скорости: сомнение, потом вызов, потом полёт. 176 ударов в минуту - слова летят быстро.',
    },
    words: [
      { w: '運命', r: 'うんめい', en: 'fate', ru: 'судьба', level: 'N3' },
      { w: '叩き起こす', r: 'たたきおこす', en: 'to jolt awake', ru: 'растолкать, разбудить', level: 'N2' },
      { w: '震える', r: 'ふるえる', en: 'to tremble', ru: 'дрожать', level: 'N3' },
      { w: '握りしめる', r: 'にぎりしめる', en: 'to grip tightly', ru: 'крепко сжимать', level: 'N2' },
      { w: '迷い', r: 'まよい', en: 'doubt, hesitation', ru: 'сомнение', level: 'N3' },
      { w: '燃え上がる', r: 'もえあがる', en: 'to blaze up', ru: 'вспыхнуть', level: 'N2' },
      { w: '限界', r: 'げんかい', en: 'limit', ru: 'предел', level: 'N2' },
      { w: '掴む', r: 'つかむ', en: 'to grab', ru: 'схватить', level: 'N3' },
      { w: '魂', r: 'たましい', en: 'soul', ru: 'душа', level: 'N2' },
    ],
    grammar: [
      { pattern: '〜させる (make / let)', example: 'この{声|こえ}は{消|け}させない', en: 'won\'t let ~ happen', ru: 'не дам ~', lesson: 'n4-causative' },
      { pattern: '〜なんて', example: '{限界|げんかい}なんて', en: 'something like ~ (dismissive)', ru: 'какой-то там ~', lesson: 'n3-nante' },
      { pattern: '〜ごと', example: '{魂|たましい}ごと', en: '~ and all, with all of ~', ru: 'вместе с ~, всем ~', lesson: 'n2-goto' },
      { pattern: '〜よりも', example: '{誰|だれ}よりも{高|たか}く', en: 'more than ~', ru: 'больше, чем ~', lesson: 'n5-yori' },
    ],
    // (round 4: the words as the recording sings them — heard with whisper and checked against the production guide that
    // came with the song; the English shouts and a line not heard clearly are shown, nothing in them to type)
    lines: [
      L('Intro', '{走|はし}り{出|だ}せ！', 'hashiridase', 'Start running!', 'Беги!'),
      L('Verse 1', '{砕|くだ}けた{空|そら}の {向|む}こう{側|がわ}', 'kudaketa sora no mukougawa', 'Beyond the shattered sky', 'По ту сторону разбитого неба'),
      L('Verse 1', '{震|ふる}える{手|て}を {握|にぎ}りしめて', 'furueru te wo nigirishimete', 'Clenching my trembling hands', 'Сжимая дрожащие руки'),
      // (round 8, the owner: "the lyrics … skip a word or it is a completely different word, especially in 運命を叩き起こせ":
      // heard again with two whisper models — what is sung)
      L('Verse 1', '{迷|まよ}いの{鎖|くさり} {引|ひ}きちぎれば いい', 'mayoi no kusari hikichigireba ii', 'Just tear apart the chains of doubt', 'Просто разорви цепи сомнений'),
      L('Pre-Chorus', '{運命|うんめい}を {叩|たた}き{起|お}こす', 'unmei wo tataki okosu', 'I\'ll jolt fate awake', 'Я растолкаю судьбу'),
      { ...L('Pre-Chorus', 'Ready, go!', 'ready go', 'Ready, go!', 'Готовы, вперёд!'), unsure: true },
      L('Chorus', '{燃|も}え{上|あ}がれ', 'moeagare', 'Blaze up!', 'Вспыхни!'),
      L('Chorus', '{限界|げんかい}なんて {振|ふ}り{切|き}って', 'genkai nante furikitte', 'Shake off any limits', 'Отбрось все пределы'),
      L('Chorus', 'さあ この{手|て}で{掴|つか}む {未来|みらい}がある', 'saa kono te de tsukamu mirai ga aru', 'Come on - there\'s a future I\'ll seize with these hands', 'Давай — есть будущее, которое я схвачу этими руками'),
      { ...L('Chorus', '{叫|さけ}べ {魂|たましい}ごと', 'sakebe tamashii goto', 'Shout with all your soul', 'Кричи всей душой'), unsure: true },
      { ...L('Chorus', 'Never give up!', 'never give up', 'Never give up!', 'Никогда не сдавайся!'), unsure: true },
      L('Bridge', 'もう {声|こえ}は {消|け}させない', 'mou koe wa kesasenai', 'I won\'t let my voice be silenced any more', 'Больше я не дам заглушить свой голос'),
      { ...L('Bridge', 'Break the silence!', 'break the silence', 'Break the silence!', 'Разорви тишину!'), unsure: true },
      L('Final Chorus', 'もう {燃|も}え{上|あ}がれ', 'mou moeagare', 'Blaze up, now!', 'Вспыхни же!'), // (sung at 76.7 — it was missing, so the song ran on with no words)
      L('Final Chorus', '{誰|だれ}よりも {高|たか}く！', 'dare yori mo takaku', 'Higher than anyone!', 'Выше всех!'),
    ],
    times: [13.2, 16.8, 25.0, 31.9, 39.6, 47.0, 49.8, 53.6, 57.2, 63.6, 67.2, 70.3, 72.2, 76.7, 78.8],
    // (round 5: only the intro's end and the song's — the others were guesses that cut the last syllable off)
    ends: [15.4, ...Array(13).fill(null), 82.6],
  },
  {
    id: 'aragae',
    title: { jp: '抗え、宿命なんて', reading: 'あらがえ、しゅくめいなんて', romaji: 'Aragae, Shukumei Nante', en: 'Resist, Never Mind Fate', ru: 'Сопротивляйся, к чёрту судьбу' },
    difficulty: 5, level: 'N2-N1', bpm: 175, length: 86.6,
    // (round 4: heard with whisper — the cut sings the intro, verse 1, the pre-chorus, the chorus and the outro)
    times: [12.0, 15.8, 18.9, 21.9, 25.4, 31.1, 33.6, 37.4, 41.1, 46.3, 49.2, 53.9, 57.1, 60.2, 63.2, 66.4, ...Array(24).fill(null), 69.4, 76.3],
    ends: [...Array(41).fill(null), 79.6],
    about: {
      en: 'The hardest: dark, cool rock at 175 BPM with literary N2+ words (抗う, 刹那, 宿命) and grammar like ざるを得ない. Study the list first.',
      ru: 'Самая сложная: мрачный рок в 175 ударов в минуту с книжной лексикой N2+ (抗う, 刹那, 宿命) и грамматикой вроде ざるを得ない. Сначала выучите список.',
    },
    words: [
      { w: '抗う', r: 'あらがう', en: 'to resist', ru: 'сопротивляться', level: 'N1' },
      { w: '宿命', r: 'しゅくめい', en: 'fate, destiny', ru: 'судьба, рок', level: 'N1' },
      { w: '滲む', r: 'にじむ', en: 'to blur, bleed (light)', ru: 'расплываться', level: 'N1' },
      { w: '虚ろ', r: 'うつろ', en: 'hollow', ru: 'пустой', level: 'N1' },
      { w: '嘲笑う', r: 'あざわらう', en: 'to sneer', ru: 'насмехаться', level: 'N1' },
      { w: '刹那', r: 'せつな', en: 'an instant', ru: 'миг', level: 'N1' },
      { w: '蝕む', r: 'むしばむ', en: 'to eat away at', ru: 'разъедать', level: 'N1' },
      { w: '焦燥', r: 'しょうそう', en: 'restless dread', ru: 'тревожное нетерпение', level: 'N1' },
      { w: '足掻く', r: 'あがく', en: 'to struggle', ru: 'барахтаться, биться', level: 'N1' },
      { w: '業', r: 'ごう', en: 'karma, sin', ru: 'карма, грех', level: 'N1' },
      { w: '儚い', r: 'はかない', en: 'fleeting', ru: 'мимолётный', level: 'N2' },
      { w: '断ち切る', r: 'たちきる', en: 'to cut off', ru: 'перерубить', level: 'N2' },
    ],
    grammar: [
      { pattern: '〜だらけ', example: '{綻|ほころ}びだらけ', en: 'full of ~ (bad)', ru: 'сплошь ~', lesson: 'n1-mamire' },
      { pattern: '〜ままではいられない', example: '{曖昧|あいまい}なままじゃいられない', en: 'can\'t stay ~', ru: 'нельзя оставаться ~', lesson: 'n3-mama' },
      { pattern: '〜ざるを得ない', example: '{選|えら}ばざるを{得|え}ない', en: 'have no choice but to ~', ru: 'приходится ~', lesson: 'n2-zaru-o-enai' },
      { pattern: '〜なんて', example: '{宿命|しゅくめい}なんて', en: 'something like ~ (dismissive)', ru: 'какой-то там ~', lesson: 'n3-nante' },
      { pattern: '〜に過ぎない', example: '{戯言|ざれごと}に{過|す}ぎない', en: 'nothing more than ~', ru: 'не более чем ~', lesson: 'n1-ni-suginai' },
      { pattern: '〜たまま', example: '{背負|せお}ったまま', en: 'while still ~', ru: 'всё ещё ~', lesson: 'n3-mama' },
      { pattern: '〜くらいなら', example: '{立|た}ち{止|ど}まるくらいなら', en: 'rather than ~', ru: 'чем ~, лучше', lesson: 'n2-kurai-nara' },
      { pattern: '〜ようが', example: '{朽|く}ち{果|は}てようが', en: 'no matter if ~', ru: 'даже если ~', lesson: 'n1-you-ga' },
      { pattern: '〜てやる', example: '{生|い}きてやる', en: 'I\'ll ~, just watch (defiant)', ru: 'вот увидишь, я ~', lesson: 'n3-te-yaru' },
    ],
    lines: [
      L('Intro', '{誰|た}そ{彼|かれ}の {街|まち}に {鐘|かね}が{鳴|な}る', 'tasogare no machi ni kane ga naru', 'In the twilight city, a bell is ringing', 'В сумеречном городе звонит колокол'),
      L('Verse 1', 'ネオンに{滲|にじ}んだ {虚|うつ}ろな{影|かげ}が', 'neon ni nijinda utsuro na kage ga', 'A hollow shadow, bleeding into the neon', 'Пустая тень, расплывшаяся в неоне'),
      L('Verse 1', '{嘲笑|あざわら}うように {足元|あしもと}を{這|は}う', 'azawarau you ni ashimoto wo hau', 'Crawls at my feet as if it\'s mocking me', 'Ползёт у ног, словно насмехаясь'),
      L('Verse 1', '{綻|ほころ}びだらけの {正義|せいぎ}を{掲|かか}げて', 'hokorobi darake no seigi wo kakagete', 'Holding up a justice that\'s coming apart at the seams', 'Поднимая справедливость, что трещит по швам'),
      L('Verse 1', '{何|なに}を{守|まも}れると {言|い}うのだろうか', 'nani wo mamoreru to iu no darou ka', 'What exactly do I think I can protect?', 'Что же я, по-твоему, могу защитить?'),
      L('Verse 1', '{曖昧|あいまい}なままじゃ いられない', 'aimai na mama ja irarenai', 'I can\'t stay undecided forever', 'Нельзя вечно оставаться в нерешительности'),
      L('Verse 1', '{選|えら}ばざるを{得|え}ない {刹那|せつな}の{狭間|はざま}で', 'erabazaru wo enai setsuna no hazama de', 'Caught in a split second where I have no choice but to choose', 'В миг, когда не выбрать нельзя'),
      L('Pre-Chorus', '{蝕|むしば}むような {焦燥|しょうそう}が', 'mushibamu you na shousou ga', 'A restless dread that eats away at me', 'Разъедающая тревога'),
      L('Pre-Chorus', '{心臓|しんぞう}の{奥|おく}で {囁|ささや}いた', 'shinzou no oku de sasayaita', 'Whispered from deep inside my heart', 'Прошептала из глубины сердца'),
      L('Pre-Chorus', '「お{前|まえ}は {何者|なにもの}だ」と', 'omae wa nanimono da to', '"Just who are you?"', '«Кто ты такой?»'),
      L('Chorus', '{抗|あらが}え {抗|あらが}え {宿命|しゅくめい}なんて', 'aragae aragae shukumei nante', 'Resist, resist, this thing called fate', 'Сопротивляйся, сопротивляйся - какая-то там судьба'),
      L('Chorus', '{紛|まが}い{物|もの}の {戯言|ざれごと}に{過|す}ぎない', 'magaimono no zaregoto ni suginai', 'Is nothing more than a fake\'s empty nonsense', 'Всего лишь вздор подделки'),
      L('Chorus', '{歪|ゆが}んだ{世界|せかい}の {真|ま}ん{中|なか}で', 'yuganda sekai no mannaka de', 'In the middle of this twisted world', 'Посреди искажённого мира'),
      L('Chorus', '{足掻|あが}いて {足掻|あが}いて {叫|さけ}んでいる', 'agaite agaite sakende iru', 'I struggle, I struggle, and I scream', 'Я бьюсь, бьюсь и кричу'),
      L('Chorus', '{拭|ぬぐ}えない {業|ごう}を{背負|せお}ったまま', 'nuguenai gou wo seotta mama', 'Still carrying the sins I can never wipe away', 'Неся грехи, которых не смыть'),
      L('Chorus', 'この{手|て}で {闇|やみ}を{断|た}ち{切|き}るまで', 'kono te de yami wo tachikiru made', 'Until I cut through the darkness with these hands', 'Пока этими руками не рассеку тьму'),
      L('Verse 2', '{誰|だれ}かの{痛|いた}みに {慣|な}れてしまえば', 'dareka no itami ni narete shimaeba', 'If I let myself get used to other people\'s pain', 'Если привыкну к чужой боли'),
      L('Verse 2', '{人|ひと}であることさえ {忘|わす}れるだろう', 'hito de aru koto sae wasureru darou', 'I\'ll probably forget that I\'m even human', 'То, наверное, забуду, что я человек'),
      L('Verse 2', '{失|うしな}うことを {恐|おそ}れて', 'ushinau koto wo osorete', 'Afraid of losing everything', 'Боясь потерять'),
      L('Verse 2', '{立|た}ち{止|ど}まるくらいなら {前|まえ}へ', 'tachidomaru kurai nara mae e', 'Rather than freezing in place, I\'ll go forward', 'Чем застыть на месте - лучше вперёд'),
      L('Verse 2', '{笑|わら}っていろよ {最後|さいご}まで', 'waratte iro yo saigo made', 'Keep smiling until the very end', 'Улыбайся до самого конца'),
      L('Verse 2', '{泣|な}いている{暇|ひま}など ありはしない', 'naite iru hima nado ari wa shinai', 'There\'s no time to stand around crying', 'Нет времени плакать'),
      L('Pre-Chorus 2', '{瞬|まばた}く{間|ま}に {過|す}ぎてゆく', 'matataku ma ni sugite yuku', 'That slip past in the blink of an eye', 'Что проходят в мгновение ока'),
      L('Pre-Chorus 2', '{儚|はかな}い{日々|ひび}を {掴|つか}むように', 'hakanai hibi wo tsukamu you ni', 'As if to catch hold of these fragile days', 'Словно ловя хрупкие дни'),
      L('Pre-Chorus 2', 'もう {迷|まよ}わないと {誓|ちか}った', 'mou mayowanai to chikatta', 'I swore I wouldn\'t hesitate again', 'Я поклялся больше не колебаться'),
      L('Chorus', '{抗|あらが}え {抗|あらが}え {宿命|しゅくめい}なんて', 'aragae aragae shukumei nante', 'Resist, resist, this thing called fate', 'Сопротивляйся, сопротивляйся - какая-то там судьба'),
      L('Chorus', '{紛|まが}い{物|もの}の {戯言|ざれごと}に{過|す}ぎない', 'magaimono no zaregoto ni suginai', 'Is nothing more than a fake\'s empty nonsense', 'Всего лишь вздор подделки'),
      L('Chorus', '{歪|ゆが}んだ{世界|せかい}の {真|ま}ん{中|なか}で', 'yuganda sekai no mannaka de', 'In the middle of this twisted world', 'Посреди искажённого мира'),
      L('Chorus', '{足掻|あが}いて {足掻|あが}いて {叫|さけ}んでいる', 'agaite agaite sakende iru', 'I struggle, I struggle, and I scream', 'Я бьюсь, бьюсь и кричу'),
      L('Chorus', '{拭|ぬぐ}えない {業|ごう}を{背負|せお}ったまま', 'nuguenai gou wo seotta mama', 'Still carrying the sins I can never wipe away', 'Неся грехи, которых не смыть'),
      L('Chorus', 'この{手|て}で {闇|やみ}を{断|た}ち{切|き}るまで', 'kono te de yami wo tachikiru made', 'Until I cut through the darkness with these hands', 'Пока этими руками не рассеку тьму'),
      L('Bridge', 'たとえ この{身|み}が {朽|く}ち{果|は}てようが', 'tatoe kono mi ga kuchihateyou ga', 'Even if this body rots away to nothing', 'Даже если это тело истлеет'),
      L('Bridge', '{君|きみ}の{明日|あした}が {続|つづ}くのなら', 'kimi no ashita ga tsuzuku no nara', 'As long as your tomorrow goes on', 'Лишь бы твоё завтра продолжалось'),
      L('Bridge', 'それだけで {構|かま}わないさ', 'sore dake de kamawanai sa', 'That alone is enough for me', 'Мне этого достаточно'),
      L('Final Chorus', '{抗|あらが}え {抗|あらが}え {宿命|しゅくめい}なんて', 'aragae aragae shukumei nante', 'Resist, resist, this thing called fate', 'Сопротивляйся, сопротивляйся - какая-то там судьба'),
      L('Final Chorus', '{紛|まが}い{物|もの}の {戯言|ざれごと}に{過|す}ぎない', 'magaimono no zaregoto ni suginai', 'Is nothing more than a fake\'s empty nonsense', 'Всего лишь вздор подделки'),
      L('Final Chorus', '{歪|ゆが}んだ{世界|せかい}の {真|ま}ん{中|なか}で', 'yuganda sekai no mannaka de', 'In the middle of this twisted world', 'Посреди искажённого мира'),
      L('Final Chorus', '{足掻|あが}いて {足掻|あが}いて {生|い}きてやる', 'agaite agaite ikite yaru', 'I\'ll struggle, I\'ll struggle, and I\'ll live, just watch me', 'Буду биться, биться и жить - вот увидишь'),
      L('Final Chorus', '{拭|ぬぐ}えない {業|ごう}を{背負|せお}ったまま', 'nuguenai gou wo seotta mama', 'Still carrying the sins I can never wipe away', 'Неся грехи, которых не смыть'),
      L('Final Chorus', '{夜明|よあ}けの {向|む}こうへ {行|い}くまで', 'yoake no mukou e iku made', 'Until I make it past the dawn', 'Пока не уйду за рассвет'),
      L('Outro', '{誰|た}そ{彼|かれ}の {街|まち}に {鐘|かね}が{鳴|な}る', 'tasogare no machi ni kane ga naru', 'In the twilight city, a bell is ringing', 'В сумеречном городе звонит колокол'),
      L('Outro', 'もう {振|ふ}り{返|かえ}らない', 'mou furikaeranai', 'I won\'t look back anymore', 'Я больше не оглянусь'),
    ],
  },
  // ── 0.9.9.9.9.7 (round 8): five more of the owner's songs. Their words and timing are as SUNG — heard with whisper
  // (12-second windows every 6 s), not as the song files' texts say: the texts plan a song, the recordings changed it
  // (金色の月 sings a second verse the text hasn't; 絶望を裂く翼 leaves a line out; 限界を笑い飛ばせ sings 今しかない
  // four times) ──
  {
    id: 'inazuma-wo-tsukande',
    title: { jp: '稲妻を掴んで', reading: 'いなずまをつかんで', romaji: 'Inazuma wo Tsukande', en: 'Catch the Lightning', ru: 'Поймай молнию' },
    difficulty: 3, level: 'N2', bpm: 81, length: 91.6,
    times: [0.0, 8.0, 14.0, 21.0, 24.2, 27.4, 33.5, 40.1, 45.6, 50.2, 56.3, 62.8, 69.0, 79.6],
    ends: [...Array(12).fill(null), 75.1, 88.0],
    about: {
      en: 'A heavy, slow storm at sea: despair turning into rage, then into the will to survive. N2 words like 絶叫, 雷鳴 and 稲妻, sung slowly (81 BPM) - long lines to type.',
      ru: 'Тяжёлая, медленная буря в море: отчаяние превращается в ярость, а потом — в волю выжить. Слова N2 вроде 絶叫, 雷鳴 и 稲妻, поются медленно (81 BPM) — длинные строки.',
    },
    words: [
      { w: '荒れ狂う', r: 'あれくるう', en: 'to rage', ru: 'бушевать', level: 'N1' },
      { w: '泡', r: 'あわ', en: 'bubbles, foam', ru: 'пузыри, пена', level: 'N2' },
      { w: '雷鳴', r: 'らいめい', en: 'thunder', ru: 'раскат грома', level: 'N1' },
      { w: '引き裂く', r: 'ひきさく', en: 'to tear apart', ru: 'разрывать', level: 'N2' },
      { w: '怒り', r: 'いかり', en: 'anger', ru: 'гнев', level: 'N3' },
      { w: '絶叫', r: 'ぜっきょう', en: 'a scream', ru: 'крик', level: 'N1' },
      { w: '飲み込む', r: 'のみこむ', en: 'to swallow', ru: 'проглатывать', level: 'N3' },
      { w: '闇', r: 'やみ', en: 'darkness', ru: 'тьма', level: 'N2' },
      { w: '溶ける', r: 'とける', en: 'to melt', ru: 'таять', level: 'N3' },
      { w: '嵐', r: 'あらし', en: 'storm', ru: 'буря', level: 'N3' },
      { w: '稲妻', r: 'いなずま', en: 'lightning', ru: 'молния', level: 'N2' },
      { w: '魂', r: 'たましい', en: 'soul', ru: 'душа', level: 'N2' },
      { w: '渡す', r: 'わたす', en: 'to hand over', ru: 'отдавать', level: 'N4' },
    ],
    grammar: [
      { pattern: '〜しか〜ない', example: '{嵐|あらし}の{中|なか}にしかない', en: 'only ~', ru: 'только ~', lesson: 'n5-shika' },
      { pattern: '〜まえに', example: '{飲|の}み{込|こ}まれる{前|まえ}に', en: 'before ~', ru: 'прежде чем ~', lesson: 'n5-mae-ato' },
      { pattern: '〜られる', example: '{飲|の}み{込|こ}まれる', en: 'to be ~ed (passive)', ru: 'быть ~ым (пассив)', lesson: 'n4-passive' },
      { pattern: '〜ていく', example: '{沈|しず}んでゆく', en: 'to go on ~ing (away)', ru: '~, удаляясь', lesson: 'n4-te-iku-kuru' },
      { pattern: '〜だけ', example: '{魂|たましい}だけは', en: 'only, just ~', ru: 'только ~', lesson: 'n5-dake' },
      { pattern: '〜ろ・〜え', example: '{叫|さけ}べ・{上|あ}げろ・{裂|さ}け', en: 'do ~! (command form)', ru: '~! (повелительная форма)', lesson: 'n4-meireikei' },
    ],
    lines: [
      L('Intro', '{波|なみ}の{音|おと}に {隠|かく}れて {誰|だれ}かが {泣|な}いている', 'nami no oto ni kakurete dareka ga naite iru', 'Hidden in the sound of the waves, someone is crying', 'Скрываясь в шуме волн, кто-то плачет'),
      L('Verse 1', '{荒|あ}れ{狂|くる}う {海|うみ}の{底|そこ}へ {沈|しず}んでゆく {声|こえ}', 'arekuruu umi no soko e shizunde yuku koe', 'A voice sinking to the bottom of the raging sea', 'Голос, тонущий на дно бушующего моря'),
      L('Verse 1', '{助|たす}けを {求|もと}めた {手|て}は {泡|あわ}になって {消|き}えた', 'tasuke wo motometa te wa awa ni natte kieta', 'The hand that reached for help turned to foam and vanished', 'Рука, что звала на помощь, стала пеной и исчезла'),
      L('Pre-Chorus', '{雷鳴|らいめい}が {空|そら}を {引|ひ}き{裂|さ}いた {瞬間|しゅんかん}', 'raimei ga sora wo hikisaita shunkan', 'The moment the thunder tore the sky apart', 'В тот миг, когда гром разорвал небо'),
      L('Pre-Chorus', '{眠|ねむ}っていた {怒|いか}りが {目|め}を{覚|さ}ます', 'nemutte ita ikari ga me wo samasu', 'The anger that was sleeping wakes up', 'Спавший гнев просыпается'),
      L('Chorus', '{叫|さけ}べ {叫|さけ}べ この {絶叫|ぜっきょう}の{海|うみ}で', 'sakebe sakebe kono zekkyou no umi de', 'Scream, scream, in this sea of screams', 'Кричи, кричи в этом море криков'),
      L('Chorus', '{飲|の}み{込|こ}まれる {前|まえ}に {声|こえ}を {上|あ}げろ', 'nomikomareru mae ni koe wo agero', 'Raise your voice before you are swallowed', 'Подними голос, пока тебя не поглотило'),
      L('Verse 2', '{本当|ほんとう}は {怖|こわ}かった {一人|ひとり}で {闇|やみ}に {溶|と}けるのが', 'hontou wa kowakatta hitori de yami ni tokeru no ga', 'The truth is, I was scared of melting into the dark alone', 'На самом деле мне было страшно одной раствориться во тьме'),
      L('Verse 2', 'それでも {光|ひかり}は {嵐|あらし}の {中|なか}に しか ない', 'soredemo hikari wa arashi no naka ni shika nai', 'Even so, the only light there is lies inside the storm', 'И всё же свет есть только внутри бури'),
      L('Final Chorus', '{叫|さけ}べ {叫|さけ}べ この {絶叫|ぜっきょう}の{海|うみ}で', 'sakebe sakebe kono zekkyou no umi de', 'Scream, scream, in this sea of screams', 'Кричи, кричи в этом море криков'),
      L('Final Chorus', '{飲|の}み{込|こ}まれる {前|まえ}に {声|こえ}を {上|あ}げろ', 'nomikomareru mae ni koe wo agero', 'Raise your voice before you are swallowed', 'Подними голос, пока тебя не поглотило'),
      L('Final Chorus', '{稲妻|いなずま}を {掴|つか}んで {夜|よる}を {裂|さ}け', 'inazuma wo tsukande yoru wo sake', 'Grab the lightning and rip the night apart', 'Схвати молнию и разорви ночь'),
      L('Final Chorus', '{魂|たましい}だけは {渡|わた}さない', 'tamashii dake wa watasanai', 'My soul is the one thing I won\'t hand over', 'Только душу я не отдам'),
      L('Outro', '{嵐|あらし}が {去|さ}った {海|うみ}に {私|わたし}の {声|こえ}だけが {残|のこ}った', 'arashi ga satta umi ni watashi no koe dake ga nokotta', 'In the sea the storm left behind, only my voice remained', 'В море, откуда ушла буря, остался лишь мой голос'),
    ],
  },
  {
    id: 'zetsubou-wo-saku-tsubasa',
    title: { jp: '絶望を裂く翼', reading: 'ぜつぼうをさくつばさ', romaji: 'Zetsubou wo Saku Tsubasa', en: 'Wings That Rend Despair', ru: 'Крылья, рассекающие отчаяние' },
    difficulty: 4, level: 'N2', bpm: 150, length: 91.3,
    // (the break's 「今こそ目覚めよ」と is not sung: the song goes from 心の鼓動が straight into the chorus)
    times: [0.0, 7.4, 15.9, 19.3, 22.5, 30.4, 36.9, null, 43.2, 48.0, 51.0, 56.8, 63.4, 67.4, 76.6],
    ends: [...Array(14).fill(null), 86.0],
    about: {
      en: 'Epic fantasy, dark and dramatic but rising toward hope: wings that cut through despair. N2 words like 祈り, 鼓動 and 奇跡 at 150 BPM.',
      ru: 'Эпическое фэнтези, мрачное и драматичное, но устремлённое к надежде: крылья, рассекающие отчаяние. Слова N2 вроде 祈り, 鼓動 и 奇跡 на 150 BPM.',
    },
    words: [
      { w: '凍てつく', r: 'いてつく', en: 'to freeze over', ru: 'замерзать', level: 'N1' },
      { w: '祈り', r: 'いのり', en: 'prayer', ru: 'молитва', level: 'N3' },
      { w: '繰り返す', r: 'くりかえす', en: 'to repeat', ru: 'повторять', level: 'N3' },
      { w: '羽ばたく', r: 'はばたく', en: 'to flap one\'s wings', ru: 'взмахивать крыльями', level: 'N1' },
      { w: '背中', r: 'せなか', en: 'back', ru: 'спина', level: 'N4' },
      { w: '試す', r: 'ためす', en: 'to test', ru: 'испытывать', level: 'N3' },
      { w: '受け止める', r: 'うけとめる', en: 'to take on, accept', ru: 'принимать', level: 'N2' },
      { w: '鼓動', r: 'こどう', en: 'heartbeat', ru: 'сердцебиение', level: 'N1' },
      { w: '奇跡', r: 'きせき', en: 'miracle', ru: 'чудо', level: 'N2' },
      { w: '翼', r: 'つばさ', en: 'wings', ru: 'крылья', level: 'N2' },
      { w: '絶望', r: 'ぜつぼう', en: 'despair', ru: 'отчаяние', level: 'N2' },
      { w: '彼方', r: 'かなた', en: 'far beyond', ru: 'даль', level: 'N1' },
    ],
    grammar: [
      { pattern: '〜さえ', example: '{羽|は}ばたき{方|かた}さえ', en: 'even ~', ru: 'даже ~', lesson: 'n3-sae' },
      { pattern: '〜まま', example: '{忘|わす}れたまま', en: 'still ~, as it is', ru: 'так и ~, оставаясь', lesson: 'n3-mama' },
      { pattern: '〜なら', example: '{試|ため}すのなら', en: 'if ~', ru: 'если ~', lesson: 'n4-nara' },
      { pattern: '〜たことがない', example: '{見|み}たことのない{空|そら}', en: 'never ~ed', ru: 'никогда не ~', lesson: 'n4-ta-koto' },
      { pattern: 'たとえ〜ようとも', example: 'たとえ{羽根|はね}が{折|お}れようとも', en: 'even if ~', ru: 'даже если ~', lesson: 'n4-temo' },
      { pattern: '〜てみせる', example: '{受|う}け{止|と}めてみせる', en: 'I\'ll show I can ~', ru: 'я докажу, что ~', lesson: 'n3-te-miseru' },
    ],
    lines: [
      L('Verse', '{凍|い}てついた {空|そら}を {見上|みあ}げては', 'itetsuita sora wo miagete wa', 'Looking up at the frozen sky', 'Глядя вверх на застывшее небо'),
      L('Verse', '{届|とど}かない {祈|いの}りを {繰|く}り{返|かえ}す', 'todokanai inori wo kurikaesu', 'I repeat prayers that never reach', 'Я повторяю молитвы, что не доходят'),
      L('Verse', '{羽|は}ばたき{方|かた}さえ {忘|わす}れたまま', 'habatakikata sae wasureta mama', 'Having forgotten even how to beat my wings', 'Забыв даже, как взмахивать крыльями'),
      L('Verse', 'この{背中|せなか}に {眠|ねむ}る {光|ひかり}', 'kono senaka ni nemuru hikari', 'The light asleep on my back', 'Свет, что спит у меня за спиной'),
      L('Pre-Chorus', '{運命|うんめい}が {試|ため}すのなら', 'unmei ga tamesu no nara', 'If fate is testing me', 'Если судьба меня испытывает'),
      L('Pre-Chorus', '{傷|きず}ごと {受|う}け{止|と}めてみせる', 'kizu goto uketomete miseru', 'I\'ll take it on, wounds and all', 'Я приму всё — вместе с ранами'),
      L('Break', '{聞|き}こえる {心|こころ}の {鼓動|こどう}が', 'kikoeru kokoro no kodou ga', 'I can hear my heart beating', 'Я слышу, как бьётся сердце'),
      L('Break', '「{今|いま}こそ {目覚|めざ}めよ」と', 'ima koso mezameyo to', 'Saying, "Now is the time - wake up"', 'Говоря: «Сейчас — проснись»'),
      L('Chorus', '{奇跡|きせき}を{起|お}こす {翼|つばさ} {広|ひろ}げて', 'kiseki wo okosu tsubasa hirogete', 'Spreading wings that work miracles', 'Расправив крылья, что творят чудеса'),
      L('Chorus', '{絶望|ぜつぼう}の{雲|くも}を {切|き}り{裂|さ}いて', 'zetsubou no kumo wo kirisaite', 'Cutting through the clouds of despair', 'Рассекая тучи отчаяния'),
      L('Chorus', '{誰|だれ}も {見|み}たことのない {空|そら}へ', 'dare mo mita koto no nai sora e', 'Toward a sky no one has ever seen', 'В небо, которого никто не видел'),
      L('Chorus', '{限|かぎ}りない {願|ねが}いを {乗|の}せて', 'kagirinai negai wo nosete', 'Carrying endless wishes', 'Неся бесконечные желания'),
      L('Chorus', 'たとえ {羽根|はね}が {折|お}れようとも', 'tatoe hane ga oreyou tomo', 'Even if my wings should break', 'Даже если крылья сломаются'),
      L('Chorus', 'この{想|おも}いは {決|けっ}して {墜|お}ちない', 'kono omoi wa kesshite ochinai', 'This feeling will never fall', 'Это чувство никогда не упадёт'),
      L('Outro', '{飛|と}べ {光|ひかり}の {彼方|かなた}へ', 'tobe hikari no kanata e', 'Fly - beyond the light', 'Лети — за край света'),
    ],
  },
  {
    id: 'kiniro-no-tsuki',
    title: { jp: '金色の月が照らす道', reading: 'きんいろのつきがてらすみち', romaji: 'Kin\'iro no Tsuki ga Terasu Michi', en: 'A Path Lit by a Golden Moon', ru: 'Путь под золотой луной' },
    difficulty: 2, level: 'N3', bpm: 78, length: 136.0,
    // (the recording sings a second verse the song's text doesn't have — 傷ついた分だけ … 光ってる)
    times: [0.0, 7.0, 18.3, 24.3, 31.0, 37.7, 44.0, 50.4, 57.1, 64.3, 70.5, 77.1, 82.8, 90.2, 96.5, 101.8, 108.4, 114.3, 120.8, 126.8],
    ends: [...Array(19).fill(null), 131.0],
    about: {
      en: 'A slow, hopeful ballad about getting up after a loss, under a golden moon. N3 words, sung slowly (78 BPM) - a gentle second song.',
      ru: 'Медленная, светлая баллада о том, как подняться после потери, под золотой луной. Слова N3, поются медленно (78 BPM) — спокойная вторая песня.',
    },
    words: [
      { w: '失くす', r: 'なくす', en: 'to lose', ru: 'терять', level: 'N4' },
      { w: '数える', r: 'かぞえる', en: 'to count', ru: 'считать', level: 'N4' },
      { w: '過ごす', r: 'すごす', en: 'to spend (time)', ru: 'проводить (время)', level: 'N4' },
      { w: '跡', r: 'あと', en: 'a trace, a mark', ru: 'след', level: 'N2' },
      { w: '道しるべ', r: 'みちしるべ', en: 'a signpost', ru: 'дорожный указатель', level: 'N1' },
      { w: '照らす', r: 'てらす', en: 'to light up', ru: 'освещать', level: 'N2' },
      { w: '描く', r: 'えがく', en: 'to draw, to picture', ru: 'рисовать, представлять', level: 'N3' },
      { w: '傷つく', r: 'きずつく', en: 'to get hurt', ru: 'пострадать', level: 'N3' },
      { w: '信じる', r: 'しんじる', en: 'to believe', ru: 'верить', level: 'N4' },
      { w: '砕ける', r: 'くだける', en: 'to shatter', ru: 'разбиваться', level: 'N2' },
      { w: '集める', r: 'あつめる', en: 'to gather', ru: 'собирать', level: 'N4' },
      { w: '過去', r: 'かこ', en: 'the past', ru: 'прошлое', level: 'N3' },
      { w: '沈む', r: 'しずむ', en: 'to sink, to set', ru: 'тонуть, заходить', level: 'N3' },
    ],
    grammar: [
      { pattern: '〜(よ)う', example: '{歩|ある}いていこう', en: 'let\'s ~', ru: 'давай ~', lesson: 'n4-volitional' },
      { pattern: '〜ば', example: '{集|あつ}めれば', en: 'if ~', ru: 'если ~', lesson: 'n4-ba' },
      { pattern: '〜ていく', example: '{走|はし}っていこう', en: 'to go on ~ing', ru: 'продолжать ~', lesson: 'n4-te-iku-kuru' },
      { pattern: '〜ている', example: '{待|ま}っている', en: 'is ~ing', ru: '~ (сейчас)', lesson: 'n5-te-iru' },
      { pattern: '〜から', example: '{描|えが}くから', en: 'because, so ~', ru: 'потому что ~', lesson: 'n5-kara' },
      { pattern: '〜気がする', example: '{呼|よ}んでいる{気|き}がした', en: 'to feel like ~', ru: 'кажется, что ~', lesson: 'n3-ki-ga-suru' },
    ],
    lines: [
      L('Intro', '{夜|よ}が {明|あ}ける{前|まえ}の {一番|いちばん} {暗|くら}い {空|そら}', 'yo ga akeru mae no ichiban kurai sora', 'The darkest sky, just before dawn', 'Самое тёмное небо — перед самым рассветом'),
      L('Verse 1', '{失|な}くしたものを {数|かぞ}えては', 'nakushita mono wo kazoete wa', 'Counting the things I lost', 'Пересчитывая всё, что потеряла'),
      L('Verse 1', '{眠|ねむ}れない{夜|よる}を {過|す}ごしてた', 'nemurenai yoru wo sugoshiteta', 'I spent nights I couldn\'t sleep', 'Я проводила бессонные ночи'),
      L('Verse 1', 'それでも {遠|とお}くで {誰|だれ}かが', 'soredemo tooku de dareka ga', 'Even so, far away, someone', 'И всё же где-то вдали кто-то'),
      L('Verse 1', '「まだ {終|お}わりじゃない」と {呼|よ}んでいる{気|き}がした', 'mada owari ja nai to yonde iru ki ga shita', 'Seemed to be calling, "It isn\'t over yet"', 'Будто звал: «Это ещё не конец»'),
      L('Chorus', '{光|ひかり}の{先|さき}へ {歩|ある}いていこう', 'hikari no saki e aruite ikou', 'Let\'s walk on, toward the light', 'Пойдём вперёд, туда, где свет'),
      L('Chorus', '{涙|なみだ}の{跡|あと}を {道|みち}しるべに', 'namida no ato wo michishirube ni', 'With the trail of my tears as a signpost', 'Пусть следы слёз станут указателями'),
      L('Chorus', '{金色|きんいろ}の{月|つき}が {照|て}らす{場所|ばしょ}で', 'kiniro no tsuki ga terasu basho de', 'In the place the golden moon lights up', 'Там, где светит золотая луна'),
      L('Chorus', 'もう{一度|いちど} {夢|ゆめ}を {描|えが}くから', 'mou ichido yume wo egaku kara', 'I\'ll draw my dream once more', 'Я снова нарисую свою мечту'),
      L('Verse 2', '{傷|きず}ついた{分|ぶん}だけ {強|つよ}くなれると', 'kizutsuita bun dake tsuyoku nareru to', 'That you grow stronger by as much as you were hurt', 'Что становишься сильнее ровно настолько, насколько было больно'),
      L('Verse 2', '{信|しん}じることは {簡単|かんたん}じゃない', 'shinjiru koto wa kantan ja nai', 'Believing that isn\'t easy', 'Поверить в это нелегко'),
      L('Verse 2', 'だけど {君|きみ}がくれた{言葉|ことば}が', 'dakedo kimi ga kureta kotoba ga', 'But the words you gave me', 'Но слова, что ты мне подарил'),
      L('Verse 2', '{今|いま}も {胸|むね}の{中|なか}で {光|ひか}ってる', 'ima mo mune no naka de hikatteru', 'Are still shining in my heart', 'До сих пор светятся в моём сердце'),
      L('Bridge', '{砕|くだ}けた{星|ほし}の かけらでも', 'kudaketa hoshi no kakera demo', 'Even the pieces of a shattered star', 'Даже осколки разбитой звезды'),
      L('Bridge', '{集|あつ}めれば {道|みち}になる', 'atsumereba michi ni naru', 'Become a path once you gather them', 'Если их собрать — станут дорогой'),
      L('Final Chorus', '{光|ひかり}の{先|さき}へ {走|はし}っていこう', 'hikari no saki e hashitte ikou', 'Let\'s run on, toward the light', 'Побежим вперёд, туда, где свет'),
      L('Final Chorus', '{過去|かこ}の{自分|じぶん}に {手|て}を{振|ふ}って', 'kako no jibun ni te wo futte', 'Waving goodbye to who I used to be', 'Помахав рукой себе прежней'),
      L('Final Chorus', '{金色|きんいろ}の{月|つき}が {沈|しず}む{頃|ころ}', 'kiniro no tsuki ga shizumu koro', 'By the time the golden moon sets', 'Когда золотая луна зайдёт'),
      L('Final Chorus', '{新|あたら}しい{朝|あさ}が {待|ま}っている', 'atarashii asa ga matte iru', 'A new morning will be waiting', 'Нас будет ждать новое утро'),
      L('Outro', '{光|ひかり}の{先|さき}へ', 'hikari no saki e', 'Toward the light', 'Туда, где свет'),
    ],
  },
  {
    id: 'genkai-no-saki-e',
    title: { jp: '限界の先へ', reading: 'げんかいのさきへ', romaji: 'Genkai no Saki e', en: 'Beyond the Limits', ru: 'За пределом' },
    difficulty: 4, level: 'N3', bpm: 152, length: 92.4,
    times: [0.0, 1.6, 11.6, 16.4, 21.2, 27.5, 31.6, 34.8, 37.9, 40.9, 44.0, 47.0, 54.3, 60.0, 63.0, 66.1, 69.4, 72.3, 75.8, 79.0],
    ends: [1.4, ...Array(18).fill(null), 84.0],
    about: {
      en: 'Super-fast eurobeat: a midnight race over a mountain pass - neon, adrenaline and speed. N3 words at 152 BPM; the lines come one right after another.',
      ru: 'Сверхбыстрый евробит: ночная гонка через горный перевал — неон, адреналин и скорость. Слова N3 на 152 BPM; строки идут одна за другой.',
    },
    words: [
      { w: '真夜中', r: 'まよなか', en: 'midnight', ru: 'полночь', level: 'N3' },
      { w: '峠', r: 'とうげ', en: 'a mountain pass', ru: 'горный перевал', level: 'N1' },
      { w: '吠える', r: 'ほえる', en: 'to roar, to howl', ru: 'реветь, выть', level: 'N2' },
      { w: '塗り替える', r: 'ぬりかえる', en: 'to repaint', ru: 'перекрашивать', level: 'N1' },
      { w: '抜き去る', r: 'ぬきさる', en: 'to overtake', ru: 'обгонять', level: 'N1' },
      { w: '心拍数', r: 'しんぱくすう', en: 'heart rate', ru: 'пульс', level: 'N1' },
      { w: '切り裂く', r: 'きりさく', en: 'to slash through', ru: 'рассекать', level: 'N2' },
      { w: '速さ', r: 'はやさ', en: 'speed', ru: 'скорость', level: 'N3' },
      { w: '越える', r: 'こえる', en: 'to cross, to go beyond', ru: 'пересекать', level: 'N3' },
      { w: '限界', r: 'げんかい', en: 'a limit', ru: 'предел', level: 'N2' },
      { w: '追いつく', r: 'おいつく', en: 'to catch up', ru: 'догонять', level: 'N3' },
      { w: '置き去り', r: 'おきざり', en: 'leaving behind', ru: 'оставить позади', level: 'N1' },
      { w: '朝日', r: 'あさひ', en: 'the morning sun', ru: 'утреннее солнце', level: 'N3' },
    ],
    grammar: [
      { pattern: '〜られる', example: '{止|と}められない', en: 'can ~ (potential)', ru: 'мочь ~', lesson: 'n4-potential' },
      { pattern: '〜まで', example: '{追|お}いつけない{場所|ばしょ}まで', en: 'as far as, until ~', ru: 'до ~', lesson: 'n5-kara-made' },
      { pattern: '〜ような', example: '{燃|も}えるような', en: 'like ~', ru: 'словно ~', lesson: 'n4-you-da' },
      { pattern: '〜ていく (〜てく)', example: '{塗|ぬ}り{替|か}えてく', en: 'to go on ~ing', ru: 'продолжать ~', lesson: 'n4-te-iku-kuru' },
      { pattern: '〜なんて', example: 'ブレーキなんて', en: 'things like ~ (dismissive)', ru: 'какие-то там ~', lesson: 'n3-nante' },
      { pattern: '〜ろ', example: '{走|はし}り{抜|ぬ}けろ', en: 'do ~! (command form)', ru: '~! (повелительная форма)', lesson: 'n4-meireikei' },
    ],
    lines: [
      { ...L('Intro', 'Night drive!', 'night drive', 'Night drive!', 'Ночная гонка!'), unsure: true },
      L('Verse', '{真夜中|まよなか}の {峠|とうげ}に エンジンが {吠|ほ}える', 'mayonaka no touge ni enjin ga hoeru', 'At midnight on the mountain pass, the engine roars', 'В полночь на перевале ревёт мотор'),
      L('Verse', 'ヘッドライトが {闇|やみ}を {塗|ぬ}り{替|か}えてく', 'heddoraito ga yami wo nurikaeteku', 'The headlights repaint the darkness', 'Фары перекрашивают тьму'),
      L('Verse', 'ブレーキなんて {今|いま}は いらない', 'bureeki nante ima wa iranai', 'Brakes? I don\'t need them now', 'Тормоза? Сейчас они не нужны'),
      L('Verse', '{次|つぎ}の カーブで {君|きみ}を {抜|ぬ}き{去|さ}る', 'tsugi no kaabu de kimi wo nukisaru', 'On the next curve, I\'ll pass you', 'На следующем повороте я тебя обгоню'),
      L('Pre-Chorus', '{心拍数|しんぱくすう} {上|あ}がる Higher and higher', 'shinpakusuu agaru higher and higher', 'My heart rate rises - higher and higher', 'Пульс растёт — всё выше и выше'),
      L('Pre-Chorus', 'もう {誰|だれ}にも {止|と}められない', 'mou dare ni mo tomerarenai', 'No one can stop me now', 'Теперь меня никто не остановит'),
      L('Chorus', '{風|かぜ}を {切|き}り{裂|さ}き {走|はし}り{抜|ぬ}けろ', 'kaze wo kirisaki hashirinukero', 'Tear through the wind and race on through', 'Рассекай ветер и мчись насквозь'),
      L('Chorus', '{光|ひかり}の {速|はや}さで {夜|よる}を {越|こ}えて', 'hikari no hayasa de yoru wo koete', 'Crossing the night at the speed of light', 'Со скоростью света сквозь ночь'),
      L('Chorus', 'Speed of light! {限界|げんかい}の {先|さき}へ', 'speed of light genkai no saki e', 'Speed of light! Beyond the limits', 'Скорость света! За предел'),
      L('Chorus', '{誰|だれ}も {追|お}いつけない {場所|ばしょ}まで', 'dare mo oitsukenai basho made', 'To a place no one can catch up to', 'Туда, где никто не догонит'),
      L('Drift Break', 'ドリフトで {描|えが}く {白|しろ}い ライン', 'dorifuto de egaku shiroi rain', 'A white line drawn in a drift', 'Белая линия, нарисованная в заносе'),
      L('Drift Break', '{迷|まよ}いも {過去|かこ}も {置|お}き{去|ざ}りに', 'mayoi mo kako mo okizari ni', 'Leaving doubt and the past behind', 'Оставив позади сомнения и прошлое'),
      L('Final Chorus', '{風|かぜ}を {切|き}り{裂|さ}き {走|はし}り{抜|ぬ}けろ', 'kaze wo kirisaki hashirinukero', 'Tear through the wind and race on through', 'Рассекай ветер и мчись насквозь'),
      L('Final Chorus', '{光|ひかり}の {速|はや}さで {夜|よる}を {越|こ}えて', 'hikari no hayasa de yoru wo koete', 'Crossing the night at the speed of light', 'Со скоростью света сквозь ночь'),
      L('Final Chorus', 'Speed of light! {限界|げんかい}の {先|さき}へ', 'speed of light genkai no saki e', 'Speed of light! Beyond the limits', 'Скорость света! За предел'),
      L('Final Chorus', '{誰|だれ}も {追|お}いつけない {場所|ばしょ}まで', 'dare mo oitsukenai basho made', 'To a place no one can catch up to', 'Туда, где никто не догонит'),
      L('Final Chorus', 'Fire! {燃|も}えるような テールランプ', 'fire moeru you na teeruranpu', 'Fire! Tail lights that look like they\'re burning', 'Огонь! Задние фары будто горят'),
      L('Final Chorus', '{朝日|あさひ}が {昇|のぼ}る その{時|とき}まで', 'asahi ga noboru sono toki made', 'Until the moment the morning sun rises', 'До того мига, когда взойдёт солнце'),
      L('Outro', 'Never stop! {風|かぜ}を {切|き}り{裂|さ}いて！', 'never stop kaze wo kirisaite', 'Never stop! Tearing through the wind!', 'Не останавливайся! Рассекая ветер!'),
    ],
  },
  {
    id: 'genkai-wo-waraitobase',
    title: { jp: '限界を笑い飛ばせ', reading: 'げんかいをわらいとばせ', romaji: 'Genkai wo Waraitobase', en: 'Laugh Off Your Limits', ru: 'Смейся над пределом' },
    difficulty: 2, level: 'N4', bpm: 150, length: 101.2,
    // (as sung: 今しかない four times, over two lines; 絶対に; 置いてゆく, 飛び越えてゆこう)
    times: [0.7, 6.4, 11.3, 14.3, 19.1, 24.0, 29.2, 35.0, 42.4, 48.0, 54.8, 60.4, 68.3, 73.8, 81.0, 87.0, 93.3],
    ends: [3.8, ...Array(15).fill(null), 97.6],
    about: {
      en: 'Sporty and determined, nonstop energy: a race you won\'t give up on. Everyday N4 words, sung fast (150 BPM) - a good song for Hard once Easy feels fine.',
      ru: 'Спортивная, решительная, полная энергии: забег, в котором не сдаёшься. Повседневные слова N4, поются быстро (150 BPM) — хорошая песня для «Сложно», когда «Легко» уже даётся.',
    },
    words: [
      { w: '震える', r: 'ふるえる', en: 'to tremble', ru: 'дрожать', level: 'N3' },
      { w: '叩く', r: 'たたく', en: 'to hit, to pat', ru: 'хлопать, бить', level: 'N3' },
      { w: '無理', r: 'むり', en: 'impossible', ru: 'невозможно', level: 'N4' },
      { w: '心臓', r: 'しんぞう', en: 'heart', ru: 'сердце', level: 'N3' },
      { w: '叫ぶ', r: 'さけぶ', en: 'to shout', ru: 'кричать', level: 'N3' },
      { w: '背中', r: 'せなか', en: 'back', ru: 'спина', level: 'N4' },
      { w: '押す', r: 'おす', en: 'to push', ru: 'толкать', level: 'N5' },
      { w: '絶対', r: 'ぜったい', en: 'absolutely', ru: 'обязательно', level: 'N3' },
      { w: '駆け抜ける', r: 'かけぬける', en: 'to run through', ru: 'промчаться', level: 'N1' },
      { w: '転ぶ', r: 'ころぶ', en: 'to fall over', ru: 'падать', level: 'N4' },
      { w: '立ち上がる', r: 'たちあがる', en: 'to stand up', ru: 'вставать', level: 'N3' },
      { w: '壁', r: 'かべ', en: 'a wall', ru: 'стена', level: 'N4' },
      { w: '飛び越える', r: 'とびこえる', en: 'to jump over', ru: 'перепрыгивать', level: 'N2' },
      { w: '未来', r: 'みらい', en: 'the future', ru: 'будущее', level: 'N4' },
    ],
    grammar: [
      { pattern: '〜しか〜ない', example: '{今|いま}しかない', en: 'only ~', ru: 'только ~', lesson: 'n5-shika' },
      { pattern: '〜ても', example: '{転|ころ}んでも', en: 'even if ~', ru: 'даже если ~', lesson: 'n4-temo' },
      { pattern: '〜でしょう', example: '{聞|き}こえるでしょう', en: 'right? / probably', ru: 'правда? / наверное', lesson: 'n5-deshou' },
      { pattern: '〜ていく', example: '{置|お}いてゆく', en: 'to leave ~ behind, go on', ru: 'оставить и уйти', lesson: 'n4-te-iku-kuru' },
      { pattern: '〜(よ)う', example: '{飛|と}び{越|こ}えてゆこう', en: 'let\'s ~', ru: 'давай ~', lesson: 'n4-volitional' },
      { pattern: '〜なんて', example: '「{無理|むり}だよ」なんて', en: 'things like ~ (dismissive)', ru: 'какие-то там ~', lesson: 'n3-nante' },
    ],
    lines: [
      L('Intro', '{行|い}くぞ！ Ready, go!', 'iku zo ready go', 'Here we go! Ready, go!', 'Поехали! Готовы — вперёд!'),
      L('Verse', 'スタートラインに {立|た}った{朝|あさ}', 'sutaatorain ni tatta asa', 'The morning I stood on the starting line', 'Утро, когда я встала на старт'),
      L('Verse', '{震|ふる}える {足|あし}を {叩|たた}いて', 'furueru ashi wo tataite', 'Slapping my trembling legs', 'Хлопнув по дрожащим ногам'),
      L('Verse', '「{無理|むり}だよ」なんて {声|こえ}は もう', 'muri da yo nante koe wa mou', 'Voices saying "you can\'t" -', 'Голоса «у тебя не выйдет» —'),
      L('Verse', '{風|かぜ}の {向|む}こうに {置|お}いてゆく', 'kaze no mukou ni oite yuku', 'I\'ll leave them behind, past the wind', 'Я оставлю их там, за ветром'),
      L('Pre-Chorus', '{心臓|しんぞう}が {叫|さけ}んでる', 'shinzou ga sakenderu', 'My heart is shouting', 'Сердце кричит'),
      L('Pre-Chorus', '{今|いま}しか ない {今|いま}しか ない', 'ima shika nai ima shika nai', 'It\'s now or never, now or never', 'Сейчас или никогда, сейчас или никогда'),
      L('Pre-Chorus', '{今|いま}しか ない {今|いま}しか ない', 'ima shika nai ima shika nai', 'It\'s now or never, now or never', 'Сейчас или никогда, сейчас или никогда'),
      L('Break', '{一人|ひとり}じゃない {聞|き}こえるでしょう？', 'hitori ja nai kikoeru deshou', 'You\'re not alone - can you hear it?', 'Ты не одна — слышишь?'),
      L('Break', 'みんなの {声|こえ}が {背中|せなか}を {押|お}す', 'minna no koe ga senaka wo osu', 'Everyone\'s voices push me on from behind', 'Голоса всех подталкивают меня в спину'),
      L('Chorus', '{絶対|ぜったい}に {駆|か}け{抜|ぬ}けて！', 'zettai ni kakenukete', 'Run right through, no matter what!', 'Обязательно промчись до конца!'),
      L('Chorus', '{転|ころ}んでも {何度|なんど}でも {立|た}ち{上|あ}がれ', 'koronde mo nando demo tachiagare', 'Even if you fall, get up again, as many times as it takes', 'Даже если упадёшь — вставай снова и снова'),
      L('Chorus', '{絶対|ぜったい}に {駆|か}け{抜|ぬ}けて！', 'zettai ni kakenukete', 'Run right through, no matter what!', 'Обязательно промчись до конца!'),
      L('Chorus', '{夢|ゆめ}の ゴールは すぐ そこだ', 'yume no gooru wa sugu soko da', 'The goal of your dream is right there', 'Финиш мечты совсем рядом'),
      L('Chorus', '{限界|げんかい}の {壁|かべ}なんて', 'genkai no kabe nante', 'The wall of your limits -', 'А стена предела —'),
      L('Chorus', '{笑|わら}って {飛|と}び{越|こ}えて ゆこう', 'waratte tobikoete yukou', 'Let\'s laugh and jump right over it', 'Давай со смехом перепрыгнем её'),
      L('Outro', '{走|はし}れ！ {走|はし}れ！ {未来|みらい}まで！', 'hashire hashire mirai made', 'Run! Run! All the way to the future!', 'Беги! Беги! До самого будущего!'),
    ],
  },
];

export interface TimedLine extends SongLine { /** its place in `lines` */ i: number; start: number; end: number }
/** a song can be played once its lines are timed (and it has lyrics) */
export const playable = (s: Song) => s.lines.length > 0 && !!s.times && s.times.length === s.lines.length && s.times.some((t) => t !== null);
/** the lines the recording sings, in order, each until the next one starts (the last until the end) */
export function songTimeline(song: Song): TimedLine[] {
  if (!playable(song)) return [];
  const sung = song.lines.map((l, i) => ({ ...l, i, start: song.times![i] })).filter((l): l is SongLine & { i: number; start: number } => l.start !== null);
  // (round 4: its own end when known — then a gap to the next line; else until the next line starts)
  // 0.9.9.9.9.8 (round 16, the owner: "i put the lines right on their starting time, and i did one on top of another … even
  // if the song already sung the line, there should be a little of time for you to write down the words of the previous
  // line"): an end past the next line's start is kept — the line can still be typed while the next one is sung
  // (it was cut to the next start)
  return sung.map((l, k) => { const next = Math.min(song.length, sung[k + 1]?.start ?? song.length); const own = song.ends?.[l.i]; return { ...l, end: own && own > l.start ? Math.min(own, song.length) : next }; });
}

export const lineWords = (l: SongLine) => l.romaji.split(/\s+/).filter(Boolean);
export const songById = (id: string) => SONGS.find((s) => s.id === id) ?? null;

/**
 * romaji typed in any common way counts: shi / si, tsu / tu, chi / ti, fu / hu, ji / zi, long vowels written or not
 * (yuuyake / yuyake, booshi / boushi, ō), the particle は as wa or ha and を as wo or o
 */
export function canon(s: string): string {
  return s.toLowerCase().replace(/[āâ]/g, 'aa').replace(/[īî]/g, 'ii').replace(/[ūû]/g, 'uu').replace(/[ēê]/g, 'ee').replace(/[ōô]/g, 'ou')
    .replace(/[^a-z]/g, '')
    .replace(/sh/g, 'sy').replace(/ch/g, 'ty').replace(/ts/g, 't').replace(/j/g, 'zy').replace(/f/g, 'h')
    .replace(/si/g, 'syi').replace(/ti/g, 'tyi').replace(/zi/g, 'zyi').replace(/yy/g, 'y')
    .replace(/ou/g, 'oo').replace(/ei/g, 'ee').replace(/([aiueo])\1/g, '$1');
}
const PARTICLE: Record<string, string> = { wa: 'ha', wo: 'o', e: 'he' };
export const sameWord = (typed: string, word: string) => canon(typed) === canon(word) || (word in PARTICLE && canon(typed) === canon(PARTICLE[word]));
/** is what's typed so far the start of the word (any spelling)? */
export const startsWord = (typed: string, word: string) => canon(word).startsWith(canon(typed)) || (word in PARTICLE && canon(PARTICLE[word]).startsWith(canon(typed)));

// ── 0.9.9.9.9.7 (round 6): playing a song (shared, so the tests can reach them) ──
/** a song's Hard opens with this result (in percent) on its Medium */
export const UNLOCK_SCORE = 80;
/** small words Easy never hides (particles and such: Easy hid mostly "no", "ni", "wa") */
// (0.9.9.9.9.8 round 3, the owner: "not the words like kono, wa, made, no": the pointing words — この, それ, ここ… — and
// the little linking ones — だけ, でも, のに… — are never hidden either)
const SMALL = new Set(['no', 'ni', 'wa', 'wo', 'o', 'ga', 'de', 'to', 'mo', 'e', 'ya', 'ka', 'ne', 'yo', 'na', 'sa', 'da', 'tte', 'te', 'kara', 'made', 'nara',
  'kono', 'sono', 'ano', 'dono', 'kore', 'sore', 'are', 'dore', 'koko', 'soko', 'asoko', 'doko', 'konna', 'sonna', 'anna', 'donna',
  'dake', 'shika', 'demo', 'kedo', 'keredo', 'noni', 'node', 'yori', 'bakari', 'hodo', 'koso', 'sae', 'nado', 'ja', 'jaa', 'zo', 'ze', 'ha', 'he']);

/**
 * 0.9.9.9.9.8 (round 3, the owner: "prioritize the words from the words list, that way people will remember the words they
 * write"): a song's words to know as a line spells them in romaji — the whole word (ame, tegami, shizuka) and, for a word
 * that bends (a verb, an い-adjective), its stem when it says enough (kie- of kieru: kiete, kienai; ita- of itai: itakute)
 */
export function studyForms(words: readonly StudyWord[]): string[] {
  const out = new Set<string>();
  for (const w of words) {
    const whole = canon(toRomaji(w.r));
    if (whole.length >= 2) out.add(whole);
    if (w.r.length >= 3 && /[うくぐすつぬぶむるい]$/.test(w.r)) { const stem = canon(toRomaji(w.r.slice(0, -1))); if (stem.length >= 3) out.add(`~${stem}`); }
    // a verb's own forms, for the short ones whose stem says too little (呼ぶ: yobi-, yonde, yoba-…; 見る: mite, minai…)
    const end = w.r.slice(-1), st = w.r.slice(0, -1), rows = VERB_FORMS[end];
    if (rows && st) for (const x of rows) { const f = canon(toRomaji(st + x)); if (f.length >= 3) out.add(`~${f}`); }
  }
  return [...out];
}
/** a verb ending → what replaces it in its common forms (masu stem, te / ta, nai, the e and o rows); る takes the ichidan
 * forms too (either kind may end in る) */
const VERB_FORMS: Record<string, string[]> = {
  う: ['い', 'って', 'った', 'わ', 'え', 'お'], く: ['き', 'いて', 'いた', 'か', 'け', 'こ'], ぐ: ['ぎ', 'いで', 'いだ', 'が', 'げ', 'ご'],
  す: ['し', 'さ', 'せ', 'そ'], つ: ['ち', 'って', 'った', 'た', 'て', 'と'], ぬ: ['に', 'んで', 'んだ', 'な', 'ね', 'の'],
  ぶ: ['び', 'んで', 'んだ', 'ば', 'べ', 'ぼ'], む: ['み', 'んで', 'んだ', 'ま', 'め', 'も'],
  る: ['り', 'って', 'った', 'ら', 'れ', 'ろ', 'て', 'た', 'ない', 'ます', 'よう'],
};
/** a line's word (romaji) is one of the words to know (as it is, with な / に after it, or bent from its stem) */
export function isStudyWord(word: string, forms: readonly string[]): boolean {
  const c = canon(word);
  return forms.some((f) => (f.startsWith('~') ? c.startsWith(f.slice(1)) : c === f || (c.startsWith(f) && c.length - f.length <= 3)));
}

/** which words of a line are to be typed: Hard every one but the last one or two (round 4); Easy about half, never the small words nor the line's last word
 * (sung as the line ends: the song would wait every time) — the song's words to know first, every one of them, then
 * others at random; a line not heard clearly: none */
export function pickHidden(words: string[], m: SongMode, unsure: boolean, rnd: () => number = Math.random, forms: readonly string[] = [], jp = ''): Array<'shown' | 'todo'> {
  if (unsure) return words.map(() => 'shown');
  // (0.9.9.9.9.8 round 4, the owner: "the hard mode … is insanely hard because you cant write as they sing … the last 1 or
  // 2 words depending on the line length should be pre written"): the words sung as the line ends are written for you —
  // the last one, the last two in a line of five words or more
  if (m === 'hard') { const keep = words.length >= 5 ? 2 : 1; return words.map((_, i) => (i < words.length - keep ? 'todo' : 'shown')); }
  // (0.9.9.9.9.8 round 18: Pick hides what Easy does — the same words, the same pace; round 19: only the ones the line
  // writes with a kanji, whose writing is chosen)
  const spans = m === 'pick' ? wordSpans(words, jp) : [];
  const can = words.map((w, i) => i < words.length - 1 && !SMALL.has(w.toLowerCase().replace(/[^a-z]/g, '')) && w.length >= 2 && (m !== 'pick' || pickable(spans[i])));
  const idx = can.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const first = idx.filter((i) => isStudyWord(words[i], forms)), rest = idx.filter((i) => !first.includes(i));
  const n = Math.max(idx.length ? 1 : 0, Math.round(idx.length * 0.55), first.length);
  const take = new Set([...first, ...rest].slice(0, n));
  return words.map((_, i) => (take.has(i) ? 'todo' : 'shown'));
}

// ── 0.9.9.9.9.8 (round 18): Pick — the words a line hides are chosen from four, not typed ──
// (round 19, the owner: "make the pick difficulity easy, easy where you write should be medium and hard stays as hard. in pick,
// the options should be kanji instead of hiragana, because hiragana takes too long to read, and in the lyrics make the kanji
// that should be picked in hiragana, and make it a different color, lets say red, so that they see the reading"): Pick is the
// Easy level now. Its blanks are words the line writes with kanji: the word's reading shows in red, and its writing is chosen
// from four — its own and three with one kanji changed for one that looks like it (sharing a part: 聞 / 間 / 開; or with it
// inside: 雨 / 雪; or a stroke apart: 日 / 目), never one read the same way (聞こえる / 聴こえる would both be right)
export type SongMode = 'easy' | 'hard' | 'pick';
/** a line's Japanese read out in hiragana: {漢字|かんじ} gives its reading, katakana turns to hiragana */
const lineReading = (jp: string) => katakanaToHiragana(jp.replace(/\{[^|}]*\|([^}]*)\}/g, '$1'));
/** づ and ぢ read as ず and じ (the romaji's "zu" and "ji" are either) */
const sameSound = (k: string) => k.replace(/づ/g, 'ず').replace(/ぢ/g, 'じ');
/** a romaji word's spellings in hiragana to look for: an n before a vowel tried as ん too ("kiniro" is きんいろ) */
function kanaTries(word: string): string[] {
  const w = word.toLowerCase().replace(/[āâ]/g, 'aa').replace(/[īî]/g, 'ii').replace(/[ūû]/g, 'uu').replace(/[ēê]/g, 'ei').replace(/[ōô]/g, 'ou').replace(/[^a-z']/g, '');
  if (!w) return [];
  const tries = [w, w.replace(/n(?=[aiueoy])/g, "n'"), ...[...w.matchAll(/n(?=[aiueoy])/g)].map((m) => `${w.slice(0, m.index + 1)}'${w.slice(m.index + 1)}`)];
  return tries.map((x) => romajiToHiragana(x)).filter((k) => !/[a-z']/.test(k) && !/^[っんーゃゅょぁぃぅぇぉ]/.test(k));
}
/**
 * a song word's reading in hiragana, from its romaji — checked against the line's own reading when the line is given (the
 * romaji "kiniro" is 金色, きんいろ). '' for a word that can't be read so: an English word ("Ready, go!"), a long ー sound
 * written in the romaji's vowels
 */
export function wordKana(word: string, jp?: string): string {
  const said = jp ? lineReading(jp) : '', heard = sameSound(said);
  for (const k of kanaTries(word)) {
    if (!jp) return k;
    const at = heard.indexOf(sameSound(k));
    if (at >= 0) return said.slice(at, at + k.length); // (気づいて: the line's づ, where the romaji says "zu")
  }
  return '';
}

/** (round 19) a line's word as the line writes it: where it is in the line's text without its readings (the text the cover
 * shows), how it is written there, and how it is read */
export interface WordSpan { from: number; to: number; surface: string; reading: string }
const FURI = /\{([^|}]+)\|([^}]+)\}/g;
/**
 * each romaji word of a line found in the line's Japanese, in order: null where it isn't (an English word, a ー sound, a
 * particle written は) or where it would cut a word with a reading in two
 */
export function wordSpans(words: readonly string[], jp: string): Array<WordSpan | null> {
  // the line in pieces: a {漢字|かんじ} whole, every other character on its own
  const segs: Array<{ text: string; read: string; whole: boolean }> = [];
  const plain = (s: string) => { for (const c of s) segs.push({ text: c, read: katakanaToHiragana(c), whole: false }); };
  let last = 0;
  for (const m of jp.matchAll(FURI)) {
    plain(jp.slice(last, m.index));
    segs.push({ text: m[1], read: katakanaToHiragana(m[2]), whole: true });
    last = m.index + m[0].length;
  }
  plain(jp.slice(last));
  // where each piece starts in the reading and in the text (and where the last one ends)
  const rAt: number[] = [], tAt: number[] = [];
  let r = 0, t = 0;
  for (const s of segs) { rAt.push(r); tAt.push(t); r += s.read.length; t += s.text.length; }
  rAt.push(r); tAt.push(t);
  const said = segs.map((s) => s.read).join(''), heard = sameSound(said);
  let from = 0;
  return words.map((w) => {
    for (const k of kanaTries(w)) {
      const at = heard.indexOf(sameSound(k), from);
      // (found only past spaces, marks and a few kana the romaji has no word for — not further on, in another word)
      if (at < 0 || [...said.slice(from, at)].filter((c) => c >= 'ぁ' && c <= 'ゖ').length > 3) continue;
      const end = at + k.length;
      let a = -1, b = -1;
      for (let i = 0; i < segs.length; i++) { if (rAt[i] <= at && at < rAt[i + 1]) a = i; if (rAt[i] < end && end <= rAt[i + 1]) b = i; }
      from = end;
      if (a < 0 || b < 0 || (segs[a].whole && rAt[a] !== at) || (segs[b].whole && rAt[b + 1] !== end)) return null; // (it cuts a word with a reading)
      return { from: tAt[a], to: tAt[b + 1], surface: segs.slice(a, b + 1).map((s) => s.text).join(''), reading: said.slice(at, end) };
    }
    return null;
  });
}
const HAN = /\p{Script=Han}/u;
/** can the word be a Pick blank: found in the line, and written there with a kanji */
export const pickable = (span: WordSpan | null | undefined): span is WordSpan => !!span && HAN.test(span.surface.replace(/々/g, ''));

/** kanji.json's entries, as far as Pick needs them: [meanings, Russian, on, kun, parts ([kanji, en, ru] each), …] */
export type KanjiTable = Readonly<Record<string, readonly unknown[]>>;
/** a kanji's readings as stems, in hiragana (き.く → き, あま- → あま) */
function stems(info: readonly unknown[] | undefined): Set<string> {
  const out = new Set<string>();
  for (const f of [info?.[2], info?.[3]]) if (typeof f === 'string') for (const r of f.split('、')) { const x = katakanaToHiragana(r.split('.')[0].replace(/-/g, '').trim()); if (x) out.add(x); }
  return out;
}
const partsOf = (info: readonly unknown[] | undefined): string[] => (Array.isArray(info?.[4]) ? (info[4] as unknown[]).map((p) => (Array.isArray(p) ? String(p[0] ?? '') : '')).filter(Boolean) : []);
const readSame = (a: Set<string>, b: Set<string>) => [...a].some((r) => b.has(r));
/** simple kanji with no parts listed, told apart by a stroke or two */
const LOOK = ['日目白田旧百自', '人入八', '大太犬天夫', '土士工王主玉', '千干午牛', '未末本木', '手毛矢失', '右石左', '刀力万方', '今令', '子字学', '川州', '水氷永', '小少',
  '中申由甲', '内肉', '月円用', '心必', '雨両', '己已', '夕多名', '上下止', '母毎', '休体', '見貝', '耳取', '口品回'];
let idx: { t: KanjiTable; byPart: Map<string, string[]>; pos: Map<string, number>; keys: string[] } | null = null;
function indexed(t: KanjiTable) {
  if (idx?.t === t) return idx;
  const keys = Object.keys(t), byPart = new Map<string, string[]>();
  for (const k of keys) for (const p of partsOf(t[k])) { const l = byPart.get(p); if (l) l.push(k); else byPart.set(p, [k]); }
  return (idx = { t, byPart, pos: new Map(keys.map((k, i) => [k, i])), keys });
}
/** the kanji that look like this one, closest first: a stroke apart (日 / 目), with it inside (雨 / 雪), sharing a part (聞 /
 * 間), about as common; none read the same way */
export function lookAlikes(k: string, t: KanjiTable): string[] {
  const { byPart, pos, keys } = indexed(t);
  const mine = partsOf(t[k]), heard = stems(t[k]), score = new Map<string, number>();
  const add = (x: string, s: number) => { if (x !== k && x !== '々' && t[x]) score.set(x, (score.get(x) ?? 0) + s); };
  for (const p of mine) for (const x of byPart.get(p) ?? []) add(x, 2);
  for (const x of byPart.get(k) ?? []) add(x, 2.5);
  for (const g of LOOK) if (g.includes(k)) for (const x of g) add(x, 3);
  const at = pos.get(k) ?? keys.length;
  return [...score].filter(([x]) => !readSame(stems(t[x]), heard))
    .map(([x, s]) => [x, s + (partsOf(t[x]).length === mine.length ? 0.5 : 0) - Math.abs((pos.get(x) ?? keys.length) - at) / 1500] as const)
    .sort((a, b) => b[1] - a[1]).map(([x]) => x);
}
/**
 * four ways to write a Pick blank, shuffled: the word's own, and three with one of its kanji (each in turn) changed for a
 * look-alike — and which one is right
 */
export function kanjiChoices(surface: string, t: KanjiTable, rnd: () => number = Math.random): { choices: string[]; right: number } {
  const chars = [...surface];
  const at = chars.map((c, i) => (HAN.test(c) && c !== '々' ? i : -1)).filter((i) => i >= 0);
  if (!at.length) return { choices: [], right: -1 };
  const { keys, pos } = indexed(t);
  const pools = at.map((i) => {
    const k = chars[i], near = lookAlikes(k, t).slice(0, 5);
    // (one with too few look-alikes in the list: kanji from near it in the list — about as common — read differently)
    if (near.length < 3) {
      const heard = stems(t[k]), p = pos.get(k) ?? Math.floor(rnd() * keys.length);
      for (let d = 1; near.length < 5 && d < keys.length; d++) for (const x of [keys[p - d], keys[p + d]]) if (x && x !== k && near.length < 5 && !near.includes(x) && !readSame(stems(t[x]), heard)) near.push(x);
    }
    return near;
  });
  const out: string[] = [], seen = new Set([surface]);
  for (let n = 0; out.length < 3 && n < 40; n++) {
    const p = n % at.length, pool = pools[p];
    if (!pool.length) continue;
    const x = pool.splice(Math.floor(rnd() * Math.min(3, pool.length)), 1)[0];
    const c = [...chars]; c[at[p]] = x;
    const s = c.join('');
    if (!seen.has(s)) { seen.add(s); out.push(s); }
  }
  const all = [surface, ...out];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return { choices: all, right: all.indexOf(surface) };
}

// ── 0.9.9.9.9.9 (round 13, the owner: "in song lyrics , we need to make the so that the music doesnt stop, it keeps going, and
// the user has to type as music goes, if the letter is wrong, it should just make the letter red and thats it, even if 1st
// letter is wrong but the 2nd is right, it should make the 2nd green and it should keep going, and desmiss the current grading
// system, the final result should be how many of the letters are correct out of all"): no more waiting song, no points taken
// off, no marks from S to F — a song's result is the letters right out of all the hidden ones ──
/** a result in percent (100 only when every one is right) */
export const songPct = (right: number, total: number) => (total <= 0 ? 0 : right >= total ? 100 : Math.min(99, Math.round((100 * Math.max(0, right)) / total)));

/** a typed word's letters so far, one mark each: g right · b wrong · h shown to you · m not typed in time */
export type LetterMarks = string;
const VOWEL = /[aiueo]/;
/** the letter that only makes the vowel before it long (kou, yuu, sensei): may be left out, or written another way */
const lengthens = (want: string | undefined, was: string | undefined) => !!want && !!was && VOWEL.test(want) && (want === was || (was === 'o' && want === 'u') || (was === 'e' && want === 'i'));
/**
 * one letter typed in `word`, whose first letters have `marks`: the marks now. Each letter takes the next place, right or
 * wrong, and the next one is judged on its own. Any common spelling is right (si, tu, ti, hu, zi, zya, は as ha, を as o, a
 * long vowel written or not, nn for ん). One slip costs one letter, not the rest of the word: a letter too many, or the right
 * one typed after a wrong one, isn't counted again; a letter left out is the only one marked.
 * `used` false: the word was over already (a last long vowel left out) — the letter is the next word's
 */
export function typeLetter(word: string, marks: LetterMarks, ch: string): { marks: LetterMarks; used: boolean } {
  const k = marks.length, want = word[k], next = word[k + 1], was = word[k - 1];
  const good = (n = 1) => ({ marks: marks + 'g'.repeat(n), used: true }), same = { marks, used: true };
  if (!want) return { marks, used: false };
  if (ch === want) return good();
  // the same kana written another way
  if (ch === 'h' && want === 'f') return good();                                   // hu
  if ((ch === 'z' || ch === 'd') && want === 'j') return good();                   // zi, zya, di
  if (ch === 'y' && was === 'j' && /[auo]/.test(want)) return same;                 // zya, jya
  if (ch === 'd' && want === 'z') return good();                                   // du
  if (ch === 't' && want === 'c') return good();                                   // ti, tya, matchi
  if (want === 'h' && (was === 's' || was === 'c')) {
    if (ch === 'y' && next !== 'i') return good();                                 // sya, tya
    if (ch === 'i' && next === 'i') return good(2);                                // si, ti
  }
  if (ch === 'u' && want === 's' && was === 't' && next === 'u') return good(2);    // tu
  if (k === 0 && word === 'wa' && ch === 'h') return good();                        // は
  if (k === 0 && word === 'wo' && ch === 'o') return good(2);                       // を
  if (k === 0 && ((word === 'o' && ch === 'w') || (word === 'e' && ch === 'h'))) return same; // を, へ
  if (ch === 'n' && was === 'n') return same;                                       // nn
  if (lengthens(want, was)) {
    if (lengthens(ch, was)) return good();                                         // oo for ou
    if (!next) return { marks: marks + 'g', used: false };                         // ko for kou: the letter is the next word's
    if (ch === next) return good(2);                                               // yuyake for yuuyake
  }
  if (/g$/.test(marks) && lengthens(ch, was)) return same;                          // yuuyake for yuyake
  // a slip: the right letter after a wrong one, or a letter left out
  if (/bg?$/.test(marks) && ch === was) return same;
  if (ch === next && !/b$/.test(marks)) return { marks: marks + 'bg', used: true };
  return { marks: marks + 'b', used: true };
}
/** the word left as it is (the song went on, a space): what wasn't typed is missed — but not a last long vowel */
export function endWord(word: string, marks: LetterMarks, mark: 'm' | 'h' = 'm'): LetterMarks {
  const left = word.length - marks.length;
  return left === 1 && /g$/.test(marks) && lengthens(word[word.length - 1], word[word.length - 2]) ? marks + 'g' : marks + mark.repeat(Math.max(0, left));
}
