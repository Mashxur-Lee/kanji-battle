// 0.9.9.9.9.9 (round 7, the owner: "i made you a folder … with 1 book for each level … you can study those books and
// implement, edit or improve our current game"): JLPT N3 grammar, part five — points the N3 book's grammar index teaches
// that the game didn't have yet (the books were the list of what to cover; the explanations and sentences are our own).
// See grammar-n5b.ts for the form.
import type { GrammarPoint, GrammarQuestion } from './grammar';

type R = [string, string];
type E = [string, string, string];
type Q = [string, [string, string, string, string], string, string];
const plain = (x: string) => x.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
const p = (id: string, pattern: string, meaning: R, rules: R[], examples: E[], questions: Q[]): GrammarPoint => ({
  id: `n3-${id}`, level: 'N3', pattern: plain(pattern), meaning: { en: meaning[0], ru: meaning[1] },
  rules: rules.map(([en, ru]) => ({ en: plain(en), ru: plain(ru) })),
  examples: examples.map(([jp, en, ru]) => ({ jp, en, ru })),
  questions: questions.map(([jp, options, en, ru]): GrammarQuestion => ({ jp, options: options.map(plain) as Q[1], en, ru })),
});

export const N3E: GrammarPoint[] = [
  // while, on the occasion of, redo, probably
  p('aida', '〜{間|あいだ}・〜{間|あいだ}に', ['while; during (all of it) / at some point during', 'пока; всё время, пока / за то время, пока'], [
    ['Noun + の, or a verb (dictionary form or ている) + 間: the whole time something lasts - and the other thing goes on all that time (夏休みの間、ずっと国にいた).', 'Сущ. + の или глагол (словарная форма или ている) + 間: всё время, пока что-то длится, — и другое длится всё это время (夏休みの間、ずっと国にいた).'],
    ['間に: something happens once, at some point inside that time (留守の間に泥棒が入った). 間 - it lasts; 間に - it happens.', '間に: что-то случается один раз, в какой-то момент этого времени (留守の間に泥棒が入った). 間 — длится, 間に — случается.'],
  ], [
    ['{夏休|なつやす}みの{間|あいだ}、ずっと{国|くに}に{帰|かえ}っていました。', 'I was back home the whole summer vacation.', 'Все летние каникулы я провёл на родине.'],
    ['{母|はは}が{寝|ね}ている{間|あいだ}に、{部屋|へや}を{片付|かたづ}けた。', 'While my mother was asleep, I tidied the room.', 'Пока мама спала, я прибрался в комнате.'],
  ], [
    ['{電車|でんしゃ}に{乗|の}っている＿＿、ずっと{本|ほん}を{読|よ}んでいた。', ['間', 'までに', 'ところで', 'たびに'], 'I read a book the whole time I was on the train.', 'Всё время, пока ехал в поезде, я читал книгу.'],
    ['{留守|るす}の＿＿、{友達|ともだち}が{訪|たず}ねてきたらしい。', ['間に', 'までに', 'ほど', 'ばかりに'], 'It seems a friend came by while I was out.', 'Похоже, пока меня не было, заходил друг.'],
    ['{日本|にほん}にいる＿＿、{一度|いちど}{富士山|ふじさん}に{登|のぼ}りたい。', ['間に', 'ところに', 'ことに', 'わりに'], 'While I\'m in Japan, I want to climb Mount Fuji once.', 'Пока я в Японии, хочу хоть раз подняться на Фудзи.'],
  ]),
  p('sai', '〜{際|さい}(に)', ['when; on the occasion of (formal)', 'при; когда (официально)'], [
    ['Noun + の, or a verb (dictionary or た-form) + 際(に): a formal "when" - on signs, in announcements, at work (お帰りの際は - when you leave).', 'Сущ. + の или глагол (словарная или た-форма) + 際(に): официальное «когда» — на табличках, в объявлениях, на работе (お帰りの際は — когда будете уходить).'],
    ['One occasion, not "every time" (that is たびに). In everyday talk とき says the same.', 'Один случай, а не «каждый раз» (это たびに). В обычной речи то же самое говорит とき.'],
  ], [
    ['お{帰|かえ}りの{際|さい}は、{忘|わす}れ{物|もの}にご{注意|ちゅうい}ください。', 'When you leave, please take care not to forget anything.', 'Уходя, пожалуйста, не забудьте свои вещи.'],
    ['{会議室|かいぎしつ}を{使|つか}う{際|さい}には、{受付|うけつけ}に{連絡|れんらく}してください。', 'When you use the meeting room, please let reception know.', 'Если будете пользоваться переговорной, сообщите на ресепшен.'],
  ], [
    ['{非常|ひじょう}の＿＿は、エレベーターを{使|つか}わないでください。', ['際', 'うえ', 'ほど', 'ばかり'], 'In an emergency, please do not use the elevator.', 'В экстренной ситуации не пользуйтесь лифтом.'],
    ['{入国|にゅうこく}の＿＿、パスポートを{見|み}せる{必要|ひつよう}があります。', ['際に', 'くせに', 'わりに', 'ばかりに'], 'You need to show your passport when you enter the country.', 'При въезде в страну нужно показать паспорт.'],
    ['{書類|しょるい}を{送|おく}る＿＿は、{必|かなら}ず{名前|なまえ}を{書|か}いてください。', ['際', 'まま', 'ほど', 'だけ'], 'When you send the documents, be sure to write your name on them.', 'Отправляя документы, обязательно укажите своё имя.'],
  ]),
  p('naosu', '〜{直|なお}す', ['do again; redo (better this time)', 'переделать; сделать заново']
    , [
    ['Verb stem + 直す: do it again, usually to get it right this time (書き直す - rewrite, やり直す - start over, 見直す - look over again).', 'Основа глагола + 直す: сделать ещё раз, обычно чтобы теперь вышло правильно (書き直す — переписать, やり直す — начать заново, 見直す — пересмотреть).'],
    ['The new verb changes like 直す itself: 書き直して, 見直した, 考え直さない.', 'Новый глагол спрягается как сам 直す: 書き直して, 見直した, 考え直さない.'],
  ], [
    ['{間違|まちが}いが{多|おお}かったので、レポートを{書|か}き{直|なお}した。', 'There were a lot of mistakes, so I rewrote the report.', 'Ошибок было много, и я переписал доклад.'],
    ['もう{一度|いちど}{考|かんが}え{直|なお}してみます。', 'I\'ll think it over again.', 'Я ещё раз всё обдумаю.'],
  ], [
    ['{番号|ばんごう}が{違|ちが}っていたので、{電話|でんわ}をかけ＿＿。', ['直した', 'すぎた', 'かけた', 'きった'], 'The number was wrong, so I called again.', 'Номер был неверный, и я перезвонил.'],
    ['{出|だ}す{前|まえ}に、もう{一度|いちど}{答|こた}えを{見|み}＿＿ください。', ['直して', 'すぎて', 'かけて', 'がちで'], 'Before you hand it in, please look your answers over once more.', 'Прежде чем сдать, ещё раз проверьте ответы.'],
    ['{失敗|しっぱい}しても、{何度|なんど}でもやり＿＿ばいい。', ['直せ', 'すぎれ', 'かけれ', 'がちなら'], 'Even if you fail, you can just start over as many times as you like.', 'Даже если не получилось, можно начинать заново сколько угодно раз.'],
  ]),
  p('darou', '〜だろう・〜だろうと{思|おも}う', ['probably; I think (the plain でしょう)', 'наверное; думаю, что (простая форма でしょう)'], [
    ['Plain form + だろう (な-adjectives and nouns drop だ: 静かだろう, 雨だろう): でしょう in plain speech - "probably".', 'Простая форма + だろう (на-прил. и сущ. без だ: 静かだろう, 雨だろう): でしょう в простой речи — «наверное».'],
    ['だろうと思う: "I think … probably" - a softer guess. Said rising, だろう? asks "right?"', 'だろうと思う: «думаю, что … наверное» — мягкое предположение. С повышением, だろう? спрашивает «ведь так?»'],
  ], [
    ['{明日|あした}はたぶん{晴|は}れるだろう。', 'It will probably be sunny tomorrow.', 'Завтра, наверное, будет ясно.'],
    ['この{仕事|しごと}は{今日中|きょうじゅう}には{終|お}わらないだろうと{思|おも}う。', 'I don\'t think this work will be finished today.', 'Думаю, эту работу сегодня не закончить.'],
  ], [
    ['{彼|かれ}はもう{家|いえ}に{着|つ}いた＿＿。', ['だろう', 'なさい', 'ましょう', 'たがる'], 'He has probably got home by now.', 'Он, наверное, уже добрался до дома.'],
    ['あの{店|みせ}は{日曜日|にちようび}なら{込|こ}んでいる＿＿{思|おも}う。', ['だろうと', 'ようにと', 'ばかりと', 'ためと'], 'I think that shop will probably be crowded on a Sunday.', 'Думаю, в воскресенье в том магазине будет людно.'],
    ['{山|やま}の{上|うえ}は{寒|さむ}い＿＿から、コートを{持|も}っていこう。', ['だろう', 'ように', 'ばかり', 'ところ'], 'It\'ll probably be cold at the top of the mountain, so let\'s take coats.', 'На вершине, наверное, холодно — возьмём пальто.'],
  ]),
  // lists, put-downs, not to mention, very polite requests
  p('toka', '〜とか〜とか', ['things like … and …', 'например … и …; то … то …'], [
    ['Nouns or verbs (dictionary form) + とか, two or more: examples from a longer list, in talk (a casual や…など). The last とか can drop.', 'Существительные или глаголы (словарная форма) + とか, два и больше: примеры из длинного списка, в разговоре (разговорное や…など). Последнее とか можно опустить.'],
    ['With verbs it lists things one does or could do: 運動するとか、早く寝るとか.', 'С глаголами перечисляет, что делают или можно сделать: 運動するとか、早く寝るとか.'],
  ], [
    ['{休|やす}みの{日|ひ}は、{映画|えいが}とか{買|か}い{物|もの}とかに{行|い}きます。', 'On my days off I go to things like movies and shopping.', 'В выходные хожу, например, в кино или по магазинам.'],
    ['{健康|けんこう}のために、{野菜|やさい}を{食|た}べるとか、{歩|ある}くとかしたほうがいい。', 'For your health you should do things like eat vegetables and walk.', 'Ради здоровья стоит, например, есть овощи и ходить пешком.'],
  ], [
    ['{部屋|へや}にはテレビ＿＿パソコンとかがあります。', ['とか', 'ほど', 'さえ', 'だけ'], 'In the room there are things like a TV and a computer.', 'В комнате есть, например, телевизор и компьютер.'],
    ['{暇|ひま}なときは、{本|ほん}を{読|よ}む＿＿{音楽|おんがく}を{聞|き}くとかしています。', ['とか', 'ほど', 'まで', 'こそ'], 'When I\'m free I do things like read and listen to music.', 'В свободное время я, например, читаю или слушаю музыку.'],
    ['りんご＿＿みかんとか、{果物|くだもの}が{好|す}きです。', ['とか', 'しか', 'ばかりか', 'でさえ'], 'I like fruit - apples, mandarins and so on.', 'Я люблю фрукты — яблоки, мандарины и тому подобное.'],
  ]),
  p('nanka', '〜なんか', ['something like (casual); someone like (making light of it)', 'что-нибудь вроде (разг.); какой-то там (пренебрежительно)'], [
    ['Noun + なんか: a casual など - an example offered ("something like tea?"): お茶なんかどう?', 'Сущ. + なんか: разговорное など — пример («может, чаю или чего-то такого?»): お茶なんかどう?'],
    ['With a negative or a put-down it makes light of something - often yourself: 私なんか (someone like me), 宿題なんかしたくない.', 'С отрицанием или пренебрежением принижает что-то — часто себя: 私なんか (такой, как я), 宿題なんかしたくない.'],
  ], [
    ['プレゼントには、{花|はな}なんかどうですか。', 'For a present, how about something like flowers?', 'Как насчёт цветов в подарок?'],
    ['{私|わたし}なんか、まだまだ{初心者|しょしんしゃ}です。', 'Someone like me is still just a beginner.', 'Я-то ещё совсем новичок.'],
  ], [
    ['{暑|あつ}い{日|ひ}は、アイスクリーム＿＿{食|た}べたくなる。', ['なんか', 'ほど', 'こそ', 'さえ'], 'On hot days you feel like having something like ice cream.', 'В жаркий день хочется чего-нибудь вроде мороженого.'],
    ['あんな{人|ひと}の{言|い}うこと＿＿{信|しん}じるな。', ['なんか', 'ばかりか', 'ほど', 'として'], 'Don\'t believe the things someone like that says.', 'Не верь тому, что говорит такой человек.'],
    ['{忙|いそが}しくて、{映画|えいが}を{見|み}る{時間|じかん}＿＿ない。', ['なんか', 'だけ', 'ほど', 'ごとに'], 'I\'m so busy I don\'t have time for things like movies.', 'Я так занят, что на кино и времени нет.'],
  ]),
  p('wa-motoyori', '〜はもとより', ['not to mention; … of course, and … too (formal)', 'не говоря уже о; само собой … и … тоже (книжн.)'], [
    ['Noun + はもとより: the first goes without saying, and the second is true too (日本はもとより、海外でも - in Japan, of course, and abroad too).', 'Сущ. + はもとより: первое само собой разумеется, и второе тоже верно (日本はもとより、海外でも — в Японии само собой, и за рубежом тоже).'],
    ['A formal はもちろん; the second half usually has も.', 'Официальное はもちろん; во второй части обычно стоит も.'],
  ], [
    ['この{店|みせ}は、{味|あじ}はもとより、サービスもすばらしい。', 'This restaurant\'s food is great, of course, and so is the service.', 'В этом ресторане прекрасна не только еда, но и обслуживание.'],
    ['この{歌|うた}は、{子|こ}どもはもとより、{大人|おとな}にも{人気|にんき}がある。', 'This song is popular with children, of course, and with adults too.', 'Эта песня популярна не только у детей, но и у взрослых.'],
  ], [
    ['{彼|かれ}は{英語|えいご}＿＿、フランス{語|ご}も{話|はな}せる。', ['はもとより', 'にしては', 'に対して', 'のわりに'], 'He speaks English, of course, and French too.', 'Он говорит по-английски, само собой, и по-французски тоже.'],
    ['{地震|じしん}のときは、{自分|じぶん}の{安全|あんぜん}＿＿、{周|まわ}りの{人|ひと}のことも{考|かんが}えよう。', ['はもとより', 'にとって', 'によって', 'について'], 'In an earthquake, think of your own safety, of course, and of the people around you too.', 'При землетрясении думай, конечно, о своей безопасности — и о людях вокруг тоже.'],
    ['この{本|ほん}は{学生|がくせい}＿＿、{先生|せんせい}にも{役立|やくだ}つ。', ['はもとより', 'にしては', 'に対して', 'のくせに'], 'This book is useful to students, of course, and to teachers too.', 'Эта книга полезна не только студентам, но и преподавателям.'],
  ]),
  p('o-kudasaru', 'お〜ください・お〜くださる・お〜いただく', ['please (very polite); kindly does / I kindly receive', 'пожалуйста (очень вежливо); любезно делает / мне любезно сделали'], [
    ['お + verb stem + ください: a very polite "please" (お待ちください). A する-noun takes ご (ご注意ください).', 'お + основа глагола + ください: очень вежливое «пожалуйста» (お待ちください). Существительное на する берёт ご (ご注意ください).'],
    ['お〜くださる: someone above you kindly does it, the giver with が (先生がお書きくださった). お〜いただく: you receive it from them, the giver with に (先生にお書きいただいた).', 'お〜くださる: вышестоящий любезно делает это, даритель с が (先生がお書きくださった). お〜いただく: вы получаете это от него, даритель с に (先生にお書きいただいた).'],
  ], [
    ['{少々|しょうしょう}お{待|ま}ちください。', 'Please wait a moment.', 'Подождите, пожалуйста, немного.'],
    ['お{忙|いそが}しいところ、お{集|あつ}まりいただき、ありがとうございます。', 'Thank you for gathering here when you are so busy.', 'Спасибо, что собрались, несмотря на занятость.'],
  ], [
    ['こちらの{用紙|ようし}にお{名前|なまえ}をお{書|か}き＿＿。', ['ください', 'なさい', 'になる', 'する'], 'Please write your name on this form.', 'Пожалуйста, напишите своё имя на этом бланке.'],
    ['{先生|せんせい}が{推薦状|すいせんじょう}をお{書|か}き＿＿。', ['くださった', 'いただいた', 'させた', 'された'], 'The teacher kindly wrote me a letter of recommendation.', 'Учитель любезно написал мне рекомендательное письмо.'],
    ['{田中|たなか}{先生|せんせい}に{作文|さくぶん}をお{直|なお}し＿＿。', ['いただいた', 'くださった', 'になった', 'した'], 'I had Professor Tanaka kindly correct my essay.', 'Профессор Танака любезно исправил моё сочинение.'],
  ]),
];
