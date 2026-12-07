// 0.9.9.9.9.9 (round 4, the owner: "it feels like we are missing a lot of topics in grammar … they are grammar topics as well
// that appear on JLPT frequently"): JLPT N3 grammar, part three — points the test asks often that weren't lessons yet
// (see grammar-n5b.ts for the form).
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

export const N3C: GrammarPoint[] = [
  p('totan', '〜たとたん(に)', ['the moment, just as', 'как только, в тот же миг'], [
    ['Past (た) form + とたん(に): at that very moment, something else happened.', 'Прошедшая форма (た) + とたん(に): в тот самый момент случилось другое.'],
    ['The second half is a surprise that already happened - not your own plan or wish.', 'Вторая часть — неожиданность, которая уже случилась, а не свой план или желание.'],
  ], [
    ['{家|いえ}を{出|で}たとたん、{雨|あめ}が{降|ふ}り{出|だ}した。', 'The moment I left the house, it started to rain.', 'Как только я вышел из дома, пошёл дождь.'],
    ['{立|た}ち{上|あ}がったとたんに、{頭|あたま}が{痛|いた}くなった。', 'Just as I stood up, my head began to hurt.', 'Стоило мне встать, как заболела голова.'],
  ], [
    ['ドアを{開|あ}けた＿＿、{猫|ねこ}が{飛|と}び{出|だ}してきた。', ['とたん', 'ながら', 'あいだ', 'ほど'], 'The moment I opened the door, a cat jumped out.', 'Как только я открыл дверь, выскочила кошка.'],
    ['{電車|でんしゃ}に{乗|の}った＿＿、{財布|さいふ}がないのに{気|き}づいた。', ['とたんに', 'ように', 'までに', 'ことに'], 'Right as I got on the train, I noticed my wallet was gone.', 'Едва я сел в поезд, как заметил, что нет кошелька.'],
    ['{彼|かれ}は{座|すわ}った＿＿{寝|ね}てしまった。', ['とたんに', 'ばかりか', 'くせに', 'としても'], 'He fell asleep the moment he sat down.', 'Он уснул, едва сел.'],
  ]),
  p('you-to-suru', '〜(よ)うとする', ['to try to; to be about to', 'пытаться; собираться (вот-вот)'], [
    ['Volitional form + とする: to try to do it, or to be just about to (出かけようとした時 - just as I was about to go out).', 'Волевая форма + とする: пытаться сделать или вот-вот сделать (出かけようとした時 — когда я как раз собирался выйти).'],
    ['〜ようとしない: won\'t even try (said of someone else). Not 〜てみる, which is trying something out.', '〜ようとしない: даже не пытается (о другом человеке). Не путать с 〜てみる — «попробовать».'],
  ], [
    ['{寝|ね}ようとしたとき、{電話|でんわ}が{鳴|な}った。', 'Just as I was about to go to sleep, the phone rang.', 'Когда я уже собирался спать, зазвонил телефон.'],
    ['{弟|おとうと}は{野菜|やさい}を{食|た}べようとしない。', 'My little brother won\'t even try to eat vegetables.', 'Младший брат даже не пытается есть овощи.'],
  ], [
    ['{重|おも}い{箱|はこ}を{持|も}ち{上|あ}げ＿＿が、{無理|むり}だった。', ['ようとした', 'てしまった', 'ておいた', 'てあった'], 'I tried to lift the heavy box, but it was impossible.', 'Я пытался поднять тяжёлую коробку, но не смог.'],
    ['{出|で}かけ＿＿ところに、{友|とも}だちが{来|き}た。', ['ようとした', 'ないで', 'たがる', 'ずに'], 'Just as I was about to go out, a friend came over.', 'Когда я как раз собрался уходить, пришёл друг.'],
    ['{彼|かれ}は{何|なに}を{聞|き}いても{答|こた}え＿＿。', ['ようとしない', 'ておかない', 'ようにない', 'てならない'], 'Whatever you ask him, he won\'t even try to answer.', 'О чём его ни спроси, он даже не пытается ответить.'],
  ]),
  p('kakeru', '〜かける・〜かけの', ['half-done; on the point of', 'недоделанный; чуть не'], [
    ['Masu-stem + かける: started, then stopped halfway (読みかけた本 - a book I started). かけの + noun: half-done (食べかけのパン).', 'Основа на -masu + かける: начал и бросил на полпути (読みかけた本 — начатая книга). かけの + сущ.: недоделанный (食べかけのパン).'],
    ['With some verbs it means "almost": 死にかける - to nearly die, 忘れかける - to almost forget.', 'С некоторыми глаголами — «чуть не»: 死にかける — чуть не умереть, 忘れかける — почти забыть.'],
  ], [
    ['{机|つくえ}の{上|うえ}に{読|よ}みかけの{本|ほん}がある。', 'There is a half-read book on the desk.', 'На столе лежит недочитанная книга.'],
    ['{言|い}いかけて、やめた。', 'I started to say something, then stopped.', 'Я начал говорить и замолчал.'],
  ], [
    ['{飲|の}み＿＿のジュースを{捨|す}てないで。', ['かけ', 'たて', 'すぎ', 'がち'], 'Don\'t throw away my half-drunk juice.', 'Не выбрасывай мой недопитый сок.'],
    ['{書|か}き＿＿{手紙|てがみ}が{引|ひ}き{出|だ}しに{入|はい}っている。', ['かけた', 'ながら', 'つつ', '{次第|しだい}'], 'A half-written letter is in the drawer.', 'В ящике лежит недописанное письмо.'],
    ['{子|こ}どもの{頃|ころ}、{川|かわ}でおぼれ＿＿ことがある。', ['かけた', 'ぬいた', 'あった', 'すぎた'], 'As a child, I once nearly drowned in a river.', 'В детстве я однажды чуть не утонул в реке.'],
  ]),
  p('te-tamaranai', '〜てたまらない・〜てしょうがない', ['unbearably, so much (I can\'t stand it)', 'невыносимо, ужасно (хочется и т. п.)'], [
    ['て-form of an adjective or a feeling + たまらない: a feeling or sensation too strong to bear (暑くてたまらない, 会いたくてたまらない).', 'て-форма прилагательного или чувства + たまらない: чувство или ощущение, которое трудно вынести (暑くてたまらない, 会いたくてたまらない).'],
    ['〜てしょうがない (〜てしかたがない) means the same, a little more casual. Said of your own feelings; of others, add 〜ようだ / 〜そうだ.', '〜てしょうがない (〜てしかたがない) — то же самое, чуть разговорнее. О своих чувствах; о чужих — с 〜ようだ / 〜そうだ.'],
  ], [
    ['{今日|きょう}は{暑|あつ}くてたまらない。', 'It\'s unbearably hot today.', 'Сегодня невыносимо жарко.'],
    ['{国|くに}の{家族|かぞく}に{会|あ}いたくてしょうがない。', 'I miss my family back home so much.', 'Ужасно хочется увидеть семью на родине.'],
  ], [
    ['{試験|しけん}の{結果|けっか}が{心配|しんぱい}で＿＿。', ['たまらない', 'すぎない', 'かまわない', 'ほかない'], 'I\'m terribly worried about the exam results.', 'Я ужасно волнуюсь о результатах экзамена.'],
    ['{歯|は}が{痛|いた}くて＿＿。', ['しょうがない', 'ちがいない', 'かまわない', 'たりない'], 'My tooth hurts like crazy.', 'Зуб болит невыносимо.'],
    ['{合格|ごうかく}して、{嬉|うれ}し＿＿たまらない。', ['くて', 'くても', 'ければ', 'いので'], 'I passed and I\'m over the moon.', 'Я сдал и безумно рад.'],
  ]),
  p('wa-mochiron', '〜はもちろん', ['not to mention, … of course, and also', 'не говоря уже о, само собой … и даже'], [
    ['A はもちろん B も: A goes without saying, and B too (the less expected one).', 'A はもちろん B も: A — само собой, и даже B (менее ожидаемое).'],
    ['〜はもとより means the same, more formally.', '〜はもとより — то же самое, официальнее.'],
  ], [
    ['この{店|みせ}は{味|あじ}はもちろん、{値段|ねだん}も{安|やす}い。', 'This place is tasty, of course, and cheap too.', 'В этом ресторане, конечно, вкусно, и к тому же дёшево.'],
    ['{彼女|かのじょ}は{英語|えいご}はもちろん、{中国語|ちゅうごくご}も{話|はな}せる。', 'She speaks English, of course, and Chinese too.', 'Она, конечно, говорит по-английски, а ещё и по-китайски.'],
  ], [
    ['{漢字|かんじ}＿＿、ひらがなもまだ{読|よ}めない。', ['はもちろん', 'にとって', 'によって', 'として'], 'I can\'t read hiragana yet, let alone kanji.', 'Я ещё не умею читать даже хирагану, не говоря уже о кандзи.'],
    ['この{歌|うた}は{日本|にほん}＿＿、{海外|かいがい}でも{人気|にんき}がある。', ['はもちろん', 'に対して', 'について', 'のくせに'], 'This song is popular in Japan, of course, and abroad too.', 'Эта песня популярна в Японии, само собой, и за рубежом тоже.'],
    ['{平日|へいじつ}はもちろん、{週末|しゅうまつ}＿＿{忙|いそが}しい。', ['も', 'は', 'を', 'で'], 'I\'m busy on weekdays, of course, and on weekends too.', 'Я занят по будням, само собой, и даже по выходным.'],
  ]),
  p('ni-kimatte-iru', '〜に{決|き}まっている', ['surely, it\'s bound to be', 'наверняка, конечно же'], [
    ['Plain form (a noun or な-adjective without だ) + に{決|き}まっている: the speaker is certain - a strong, personal guess.', 'Простая форма (сущ. или な-прил. без だ) + に決まっている: говорящий уверен — сильное личное предположение.'],
    ['More conversational and more subjective than 〜に違いない. Often shortened: 〜に決まってる.', 'Разговорнее и субъективнее, чем 〜に違いない. Часто сокращается: 〜に決まってる.'],
  ], [
    ['そんな{話|はなし}、{嘘|うそ}に{決|き}まっている。', 'A story like that is bound to be a lie.', 'Такая история — наверняка враньё.'],
    ['{今|いま}から{行|い}っても、{間|ま}に{合|あ}わないに{決|き}まっている。', 'Even if we go now, we\'re sure not to make it.', 'Даже если пойдём сейчас, точно не успеем.'],
  ], [
    ['あんなに{練習|れんしゅう}したんだから、{勝|か}つ＿＿。', ['に決まっている', 'にすぎない', 'わけがない', 'ものか'], 'We practised so hard - of course we\'ll win.', 'Мы так много тренировались — конечно, победим.'],
    ['{子|こ}どもにそんなことを{言|い}ったら、{泣|な}く＿＿よ。', ['に決まってる', 'に限る', 'ばかりだ', 'ところだ'], 'Say that to a child and they\'re sure to cry.', 'Скажи такое ребёнку — он точно заплачет.'],
    ['こんな{高|たか}い{店|みせ}、{学生|がくせい}には{無理|むり}＿＿。', ['に決まっている', 'ことにする', 'ようとする', 'かけている'], 'A place this expensive is obviously beyond students.', 'Такой дорогой ресторан студентам, конечно, не по карману.'],
  ]),
  p('darake', '〜だらけ', ['full of, covered in (something bad)', 'весь в, полно (чего-то плохого)'], [
    ['Noun + だらけ: covered in it or full of it - almost always something unwelcome (泥だらけ, 間違いだらけ).', 'Существительное + だらけ: весь в чём-то или полон чего-то — почти всегда неприятного (泥だらけ, 間違いだらけ).'],
    ['Before a noun: だらけの; at the end: だらけだ.', 'Перед сущ.: だらけの; в конце: だらけだ.'],
  ], [
    ['{子|こ}どもたちは{泥|どろ}だらけになって{帰|かえ}ってきた。', 'The children came home covered in mud.', 'Дети вернулись домой все в грязи.'],
    ['この{町|まち}は{坂|さか}だらけで、{自転車|じてんしゃ}では{大変|たいへん}だ。', 'This town is all hills - hard going on a bike.', 'В этом городе сплошные подъёмы, на велосипеде тяжело.'],
  ], [
    ['{部屋|へや}がごみ＿＿で、{座|すわ}る{所|ところ}もない。', ['だらけ', 'ぐらい', 'ずつ', 'ごろ'], 'The room is full of rubbish; there\'s nowhere to sit.', 'Комната завалена мусором, даже сесть негде.'],
    ['{転|ころ}んで、{膝|ひざ}が{傷|きず}＿＿になった。', ['だらけ', 'っぽく', 'がち', 'ずつ'], 'I fell and my knees got all scraped up.', 'Я упал, и колени все в ссадинах.'],
    ['{借金|しゃっきん}＿＿の{生活|せいかつ}から{抜|ぬ}け{出|だ}したい。', ['だらけ', 'がち', 'ぎみ', 'っぽい'], 'I want to get out of a life drowning in debt.', 'Хочу выбраться из жизни по уши в долгах.'],
  ]),
  p('gimi', '〜{気味|ぎみ}', ['a touch of, slightly, a bit', 'слегка, немного, с оттенком'], [
    ['Noun or masu-stem + {気味|ぎみ}: a slight sign of it - usually something not good (風邪気味, 疲れ気味).', 'Существительное или основа на -masu + 気味 (ぎみ): лёгкий признак — обычно чего-то нехорошего (風邪気味, 疲れ気味).'],
    ['気味だ at the end, 気味の before a noun. It is how things are now - 〜がち is "it often happens".', 'В конце 気味だ, перед сущ. 気味の. Это то, как сейчас; 〜がち — «часто бывает».'],
  ], [
    ['{今日|きょう}は{少|すこ}し{風邪|かぜ}{気味|ぎみ}なので、{早|はや}く{寝|ね}ます。', 'I have a bit of a cold today, so I\'ll go to bed early.', 'Сегодня я немного простужен, поэтому лягу пораньше.'],
    ['{最近|さいきん}、{仕事|しごと}が{忙|いそが}しくて{疲|つか}れ{気味|ぎみ}だ。', 'Work has been busy lately, and I\'m a bit worn out.', 'В последнее время много работы, я немного устал.'],
  ], [
    ['{最近|さいきん}{太|ふと}り＿＿なので、{甘|あま}い{物|もの}を{控|ひか}えている。', ['{気味|ぎみ}', 'だらけ', 'まみれ', 'ずくめ'], 'I\'ve put on a bit of weight lately, so I\'m cutting back on sweets.', 'В последнее время я немного поправился, поэтому меньше ем сладкого.'],
    ['{電車|でんしゃ}が{遅|おく}れ＿＿で、{会議|かいぎ}に{間|ま}に{合|あ}うか{心配|しんぱい}だ。', ['{気味|ぎみ}', 'ずくめ', 'だらけ', 'っぽい'], 'The train is running a little late, so I\'m worried I won\'t make the meeting.', 'Поезд немного опаздывает, и я волнуюсь, успею ли на встречу.'],
    ['{彼|かれ}は{少|すこ}し{緊張|きんちょう}＿＿の{顔|かお}で{話|はな}し{始|はじ}めた。', ['{気味|ぎみ}', 'だらけ', 'がち', 'ずつ'], 'He began to speak, looking a little nervous.', 'Он начал говорить с немного напряжённым лицом.'],
  ]),
  p('kiru', '〜きる・〜きれない', ['to do completely; can\'t (do it all)', 'сделать до конца; не осилить (всё)'], [
    ['Masu-stem + きる: to the very end, completely (読みきる, 使いきる). 〜きった: fully (疲れきった - exhausted).', 'Основа на -masu + きる: до конца, полностью (読みきる, 使いきる). 〜きった: совершенно (疲れきった — вымотанный).'],
    ['Masu-stem + きれない: too much to do it all (食べきれない - can\'t eat it all, 数えきれない - countless).', 'Основа на -masu + きれない: слишком много, не осилить (食べきれない — не съесть всё, 数えきれない — бесчисленные).'],
  ], [
    ['この{本|ほん}は{一晩|ひとばん}で{読|よ}みきった。', 'I read this book all the way through in one night.', 'Я прочитал эту книгу целиком за одну ночь.'],
    ['{料理|りょうり}が{多|おお}すぎて、{食|た}べきれない。', 'There\'s too much food; I can\'t eat it all.', 'Еды слишком много, мне всё не съесть.'],
  ], [
    ['{空|そら}には{数|かぞ}え＿＿ほどの{星|ほし}が{光|ひか}っていた。', ['きれない', 'かけない', 'すぎない', 'がちな'], 'Countless stars were shining in the sky.', 'На небе сияли бесчисленные звёзды.'],
    ['マラソンを{最後|さいご}まで{走|はし}り＿＿。', ['きった', 'かけた', 'がちだ', 'ぎみだ'], 'I ran the marathon all the way to the end.', 'Я пробежал марафон до самого конца.'],
    ['{一日|いちにち}で{給料|きゅうりょう}を{使|つか}い＿＿しまった。', ['きって', 'かけて', 'ぎみで', 'がちで'], 'I spent my whole pay in a single day.', 'Я потратил всю зарплату за один день.'],
  ]),
  p('kara-to-itte', '〜からといって', ['just because … (doesn\'t mean)', 'только потому что … (ещё не значит)'], [
    ['Plain form + からといって + a negative ending: that reason alone doesn\'t lead to it (〜わけではない, 〜とは限らない, 〜てはいけない).', 'Простая форма + からといって + отрицание: одной этой причины мало (〜わけではない, 〜とは限らない, 〜てはいけない).'],
    ['Casual: 〜からって.', 'Разговорно: 〜からって.'],
  ], [
    ['{試験|しけん}に{合格|ごうかく}したからといって、{安心|あんしん}してはいけない。', 'Passing the exam is no reason to relax.', 'Сдал экзамен — это ещё не повод расслабляться.'],
    ['{日本人|にほんじん}だからといって、{敬語|けいご}が{上手|じょうず}なわけではない。', 'Being Japanese doesn\'t mean you\'re good at keigo.', 'То, что человек японец, ещё не значит, что он хорошо владеет кэйго.'],
  ], [
    ['{忙|いそが}しい＿＿、{食事|しょくじ}を{抜|ぬ}いてはいけない。', ['からといって', 'ついでに', 'からには', 'ことから'], 'Being busy is no reason to skip meals.', 'Даже если занят, нельзя пропускать еду.'],
    ['{一度|いちど}{失敗|しっぱい}した＿＿、あきらめることはない。', ['からといって', 'おかげで', 'とたんに', 'うちに'], 'One failure is no reason to give up.', 'Одна неудача — не повод сдаваться.'],
    ['{子|こ}どもだ＿＿、{何|なに}をしてもいいわけではない。', ['からって', 'おかげで', 'くせに', 'うちに'], 'Being a child doesn\'t mean you can do whatever you like.', 'Если ты ребёнок, это не значит, что можно делать всё что угодно.'],
  ]),
  p('to-itte-mo', '〜といっても', ['although I say …, it\'s only …', 'хотя и …, но всего лишь'], [
    ['Plain form + といっても: it\'s true, but less than you\'d think (旅行といっても、近くの温泉だけ).', 'Простая форма + といっても: так-то оно так, но меньше, чем можно подумать (旅行といっても、近くの温泉だけ).'],
    ['The second half plays the first down: 〜だけ, 少し, 大したことはない.', 'Вторая часть преуменьшает первую: 〜だけ, 少し, 大したことはない.'],
  ], [
    ['{料理|りょうり}ができるといっても、{簡単|かんたん}なものだけです。', 'I can cook, but only simple things.', 'Готовить-то я умею, но только простое.'],
    ['{休|やす}みといっても、{一日|いちにち}だけだ。', 'It\'s a holiday, but just one day.', 'Выходной-то выходной, но всего один день.'],
  ], [
    ['{庭|にわ}がある＿＿、とても{狭|せま}いです。', ['といっても', 'としたら', 'ところで', 'とたん'], 'There is a garden, but it\'s very small.', 'Сад-то есть, но совсем маленький.'],
    ['{日本語|にほんご}が{話|はな}せる＿＿、{挨拶|あいさつ}ぐらいです。', ['といっても', 'からには', 'ばかりか', 'ように'], 'I can speak Japanese - well, greetings and so on.', 'Говорю по-японски — ну, разве что здороваюсь.'],
    ['{社長|しゃちょう}＿＿、{社員|しゃいん}は{三人|さんにん}しかいない。', ['といっても', 'にとって', 'によって', 'として'], 'He\'s a company president, but there are only three employees.', 'Он, конечно, директор, но сотрудников всего трое.'],
  ]),
  p('dokoro-ka', '〜どころか', ['far from …, let alone …', 'не то что…, куда там…'], [
    ['Plain form (a noun or な-adjective without だ) + どころか: the truth is the opposite, or goes much further.', 'Простая форма (сущ. или な-прил. без だ) + どころか: на деле всё наоборот или заходит гораздо дальше.'],
    ['〜どころか〜も〜ない: not even the easier thing.', '〜どころか〜も〜ない: нет даже более простого.'],
  ], [
    ['{雨|あめ}はやむどころか、ますます{強|つよ}くなった。', 'Far from stopping, the rain got even heavier.', 'Дождь не то что не прекратился — стал ещё сильнее.'],
    ['{忙|いそが}しくて、{旅行|りょこう}どころか{散歩|さんぽ}もできない。', 'I\'m so busy I can\'t even take a walk, let alone travel.', 'Я так занят, что не то что путешествовать — даже погулять не могу.'],
  ], [
    ['{薬|くすり}を{飲|の}んだのに、よくなる＿＿、{悪|わる}くなった。', ['どころか', 'ばかりか', 'ついでに', 'うちに'], 'I took the medicine, but far from getting better, I got worse.', 'Я выпил лекарство, но мне не то что не полегчало — стало хуже.'],
    ['{彼|かれ}は{英語|えいご}＿＿、{日本語|にほんご}も{話|はな}せない。', ['どころか', 'について', 'だけで', 'として'], 'He can\'t even speak Japanese, let alone English.', 'Он не то что по-английски — даже по-японски не говорит.'],
    ['{貯金|ちょきん}＿＿、{借金|しゃっきん}が{増|ふ}える{一方|いっぽう}だ。', ['どころか', 'からといって', 'について', 'にとって'], 'Far from saving money, my debts just keep growing.', 'Какие там сбережения — долги только растут.'],
  ]),
];
