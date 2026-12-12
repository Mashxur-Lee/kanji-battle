// 0.9.9.9.9.9 (round 6, the owner: "i still dont see grammars for kagiri, and many other more that are common in N2, N3 and
// other levels"): JLPT N3 grammar, part four — more of the points the test asks often (see grammar-n5b.ts for the form).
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

export const N3D: GrammarPoint[] = [
  // advice, rules, no way, if only
  p('koto-da', '〜ことだ', ['the best thing is to; you should', 'лучше всего; следует'], [
    ['Dictionary or ない-form + ことだ: advice - "the best thing to do is…" (毎日練習することだ).', 'Словарная или ない-форма + ことだ: совет — «лучше всего…» (毎日練習することだ).'],
    ['Said by someone who knows better, to the listener or to people in general - not about yourself.', 'Так говорит тот, кто знает лучше, — собеседнику или людям вообще, а не о себе.'],
  ], [
    ['{上手|じょうず}になりたければ、{毎日|まいにち}{練習|れんしゅう}することだ。', 'If you want to get good, the best thing is to practise every day.', 'Хочешь научиться — занимайся каждый день.'],
    ['{風邪|かぜ}のときは、{無理|むり}をしないことだ。', 'When you have a cold, don\'t push yourself.', 'При простуде лучше не перенапрягаться.'],
  ], [
    ['{試験|しけん}に{合格|ごうかく}したいなら、もっと{勉強|べんきょう}する＿＿。', ['ことだ', 'ものか', 'わけだ', 'ところだ'], 'If you want to pass the exam, you should study more.', 'Хочешь сдать экзамен — больше занимайся.'],
    ['{友達|ともだち}を{増|ふ}やしたければ、{悪口|わるぐち}を{言|い}わない＿＿。', ['ことだ', 'はずだ', 'らしい', 'そうだ'], 'If you want more friends, don\'t speak ill of others.', 'Хочешь больше друзей — не говори о людях плохо.'],
    ['{疲|つか}れているなら、{今夜|こんや}は{早|はや}く{寝|ね}る＿＿。', ['ことだ', 'ことか', 'ことに', 'ことから'], 'If you\'re tired, the best thing is to go to bed early tonight.', 'Если устал, лучше всего лечь сегодня пораньше.'],
  ]),
  p('koto-ni-natte-iru', '〜ことになっている', ['it is the rule; it is arranged', 'так положено; так решено'], [
    ['Dictionary or ない-form + ことになっている: a rule, a custom or a plan already fixed - by others, not by you just now.', 'Словарная или ない-форма + ことになっている: правило, обычай или уже назначенный план — решён другими, а не вами сейчас.'],
    ['Not ことにしている, your own habit, and not ことになった, a decision just made.', 'Не путать с ことにしている — своя привычка — и ことになった — решение, только что принятое.'],
  ], [
    ['この{学校|がっこう}では、{制服|せいふく}を{着|き}ることになっている。', 'At this school, you are supposed to wear a uniform.', 'В этой школе положено носить форму.'],
    ['{会議|かいぎ}は{明日|あした}の{十時|じゅうじ}から{始|はじ}まることになっている。', 'The meeting is set to start at ten tomorrow.', 'Совещание назначено на десять утра завтра.'],
  ], [
    ['{図書館|としょかん}では{飲|の}み{物|もの}を{飲|の}まない＿＿。', ['ことになっている', 'ばかりだ', 'ものの', 'ことか'], 'In the library, you are not supposed to drink anything.', 'В библиотеке напитки пить не положено.'],
    ['{日本|にほん}では、{家|いえ}に{入|はい}るときに{靴|くつ}を{脱|ぬ}ぐ＿＿。', ['ことになっている', 'ばかりか', 'くせに', 'ついでに'], 'In Japan, you are supposed to take off your shoes when you enter a house.', 'В Японии, входя в дом, положено снимать обувь.'],
    ['{来週|らいしゅう}、{大阪|おおさか}へ{出張|しゅっちょう}する＿＿。', ['ことになっている', 'どころか', 'わりに', 'あまり'], 'I am scheduled to go to Osaka on business next week.', 'На следующей неделе у меня командировка в Осаку.'],
  ]),
  p('you-ga-nai', '〜ようがない', ['there is no way to', 'никак не; невозможно'], [
    ['Verb stem + ようがない: there is no way or means to do it (連絡しようがない - no way to contact them).', 'Основа глагола + ようがない: нет способа это сделать (連絡しようがない — никак не связаться).'],
    ['It is about having no means, not about not wanting to. 〜ようもない is stronger still.', 'Речь об отсутствии способа, а не желания. 〜ようもない — ещё сильнее.'],
  ], [
    ['{住所|じゅうしょ}が{分|わ}からないので、{手紙|てがみ}の{出|だ}しようがない。', 'I don\'t know the address, so there is no way to send a letter.', 'Адреса я не знаю, так что письмо никак не отправить.'],
    ['ここまで{壊|こわ}れていたら、{直|なお}しようがない。', 'Once it\'s broken this badly, there is no way to fix it.', 'Если сломано так сильно, починить уже никак.'],
  ], [
    ['{電話番号|でんわばんごう}を{知|し}らないから、{連絡|れんらく}し＿＿。', ['ようがない', 'たがらない', 'てならない', 'かねない'], 'I don\'t know the phone number, so there is no way to contact them.', 'Номера я не знаю, так что связаться никак.'],
    ['こんなに{字|じ}が{汚|きたな}いと、{読|よ}み＿＿。', ['ようがない', 'っぽい', 'がちだ', 'かけだ'], 'With handwriting this messy, there is no way to read it.', 'При таком почерке прочитать никак невозможно.'],
    ['{雪|ゆき}で{電車|でんしゃ}が{止|と}まって、{行|い}き＿＿。', ['ようがなかった', 'たくなった', 'そうだった', 'やすかった'], 'The trains stopped because of the snow, so there was no way to get there.', 'Из-за снега встали поезда, и добраться было никак.'],
  ]),
  p('ba-noni', '〜ばいいのに・〜たらいいのに', ['if only; why don\'t you just', 'вот бы; почему бы не'], [
    ['ば-form + いいのに: a wish that things were different (雨がやめばいいのに - if only the rain would stop).', 'Форма на ば + いいのに: желание, чтобы было иначе (雨がやめばいいのに — вот бы дождь кончился).'],
    ['Said about someone else, it is a mild complaint: "why don\'t you just…" (早く寝ればいいのに). たらいいのに means the same.', 'О другом человеке — мягкий упрёк: «почему бы просто не…» (早く寝ればいいのに). たらいいのに — то же самое.'],
  ], [
    ['{明日|あした}も{休|やす}みならいいのに。', 'If only tomorrow were a day off too.', 'Вот бы завтра тоже был выходной.'],
    ['そんなに{眠|ねむ}いなら、{早|はや}く{寝|ね}ればいいのに。', 'If you\'re that sleepy, why don\'t you just go to bed early?', 'Раз так хочется спать, лёг бы пораньше.'],
  ], [
    ['{雨|あめ}が{早|はや}くやめば＿＿。', ['いいのに', 'いいので', 'よくても', 'いいから'], 'If only the rain would stop soon.', 'Вот бы дождь скорее кончился.'],
    ['{分|わ}からないなら、{先生|せんせい}に{聞|き}け＿＿。', ['ばいいのに', 'ばかりに', 'ないで', 'てしまう'], 'If you don\'t understand, why don\'t you just ask the teacher?', 'Если не понимаешь, спросил бы учителя.'],
    ['もっと{近|ちか}くに{駅|えき}があれ＿＿。', ['ばいいのに', 'ばかりか', 'ほどに', 'ことに'], 'If only there were a station closer by.', 'Вот бы станция была поближе.'],
  ]),
  // only after, not until, just as, the first in a while
  p('te-hajimete', '〜てはじめて', ['only after; not until', 'только после того как; лишь когда'], [
    ['て-form + はじめて: only after this happened did something become clear or possible (病気になってはじめて - not until I fell ill).', 'Форма на て + はじめて: лишь после этого что-то стало понятно или возможно (病気になってはじめて — лишь заболев).'],
    ['The second half is a realisation or a change - 分かる, 気づく, 知る - not a plan or an order.', 'Вторая часть — осознание или перемена (分かる, 気づく, 知る), а не план или приказ.'],
  ], [
    ['{病気|びょうき}になってはじめて、{健康|けんこう}の{大切|たいせつ}さが{分|わ}かった。', 'Only after falling ill did I understand how precious health is.', 'Лишь заболев, я понял, как важно здоровье.'],
    ['{一人|ひとり}で{暮|く}らしてはじめて、{母|はは}の{苦労|くろう}に{気|き}づいた。', 'It wasn\'t until I lived on my own that I saw how hard my mother had worked.', 'Только живя один, я заметил, как тяжело было маме.'],
  ], [
    ['{外国|がいこく}に{住|す}んで＿＿、{自分|じぶん}の{国|くに}が{好|す}きだと{気|き}づいた。', ['はじめて', 'ばかりで', 'からでも', 'までに'], 'Only after living abroad did I realise that I love my own country.', 'Лишь пожив за границей, я понял, что люблю свою страну.'],
    ['{実際|じっさい}にやってみて＿＿、その{難|むずか}しさに{気|き}づいた。', ['はじめて', 'ばかりか', 'ほどに', 'ながら'], 'It wasn\'t until I actually tried it that I noticed how hard it was.', 'Только попробовав сам, я понял, как это трудно.'],
    ['{親|おや}になって＿＿{親|おや}の{気持|きも}ちが{分|わ}かる。', ['はじめて', 'ばかり', 'ほしい', 'みる'], 'You only understand how parents feel once you become one.', 'Чувства родителей понимаешь, лишь сам став родителем.'],
  ]),
  p('te-kara-de-nai-to', '〜てからでないと', ['not until; only after (… can)', 'не раньше чем; только после'], [
    ['て-form + からでないと: B can\'t happen until A is done (宿題をしてからでないと遊べない - no playing until the homework is done).', 'Форма на て + からでないと: Б невозможно, пока не сделано А (宿題をしてからでないと遊べない — гулять только после уроков).'],
    ['The second half is negative or hard - できない, 分からない, 無理だ. からでなければ is the same, a little more formal.', 'Вторая часть отрицательная или трудная: できない, 分からない, 無理だ. からでなければ — то же, чуть официальнее.'],
  ], [
    ['{宿題|しゅくだい}をしてからでないと、{遊|あそ}びに{行|い}けない。', 'I can\'t go out to play until I\'ve done my homework.', 'Пока не сделаю уроки, гулять не пойду.'],
    ['{実物|じつぶつ}を{見|み}てからでないと、{買|か}うかどうか{決|き}められない。', 'I can\'t decide whether to buy it until I\'ve seen the real thing.', 'Пока не увижу вещь вживую, не решу, покупать ли.'],
  ], [
    ['{料金|りょうきん}を{払|はら}って＿＿、{中|なか}に{入|はい}れません。', ['からでないと', 'からといって', 'ばかりで', 'しまえば'], 'You can\'t go in until you have paid.', 'Пока не заплатите, войти нельзя.'],
    ['{社長|しゃちょう}に{聞|き}いて＿＿、{返事|へんじ}はできません。', ['からでなければ', 'ばかりか', 'ほどで', 'までに'], 'I can\'t give you an answer until I\'ve asked the president.', 'Пока не спрошу директора, ответить не могу.'],
    ['よく{考|かんが}えて＿＿、{答|こた}えは{出|だ}せない。', ['からでないと', 'ばかりか', 'ほどで', 'ことに'], 'I can\'t give an answer until I\'ve thought it over.', 'Пока как следует не подумаю, ответа не дам.'],
  ]),
  p('tokoro-e', '〜ところに・〜ところへ・〜ところを', ['just as (someone came); caught in the act', 'как раз когда; застать за'], [
    ['A moment + ところに / ところへ: just then, someone or something arrived (出かけようとしたところに電話が来た).', 'Момент + ところに / ところへ: как раз тогда кто-то пришёл или что-то случилось (出かけようとしたところに電話が来た).'],
    ['〜ところを + 見る, 見つかる, 助ける: someone saw or caught you in the middle of it (寝ているところを見られた).', '〜ところを + 見る, 見つかる, 助ける: кто-то увидел или застал вас за этим (寝ているところを見られた).'],
  ], [
    ['{出|で}かけようとしたところに、{友達|ともだち}から{電話|でんわ}がかかってきた。', 'Just as I was about to go out, a friend phoned.', 'Как раз когда я собрался уходить, позвонил друг.'],
    ['{授業中|じゅぎょうちゅう}に{寝|ね}ているところを{先生|せんせい}に{見|み}られた。', 'The teacher caught me sleeping in class.', 'Учитель застал меня спящим на уроке.'],
  ], [
    ['{食事|しょくじ}をしている＿＿、{客|きゃく}が{来|き}た。', ['ところへ', 'ばかりに', 'ことには', 'うえに'], 'Just as we were eating, a guest arrived.', 'Как раз когда мы ели, пришёл гость.'],
    ['{弟|おとうと}はケーキを{食|た}べている＿＿{母|はは}に{見|み}つかった。', ['ところを', 'ばかりか', 'くせに', 'ほどに'], 'Mum caught my little brother eating the cake.', 'Мама застала младшего брата за поеданием торта.'],
    ['{財布|さいふ}を{取|と}られそうになった＿＿、{警察官|けいさつかん}に{助|たす}けられた。', ['ところを', 'ことで', 'までに', 'くらいで'], 'Just as someone was about to take my wallet, a police officer saved me.', 'Когда у меня чуть не украли кошелёк, меня выручил полицейский.'],
  ]),
  p('buri', '〜ぶり(に)', ['for the first time in (a while)', 'впервые за (долгое время)'], [
    ['A length of time + ぶりに: for the first time in that long (三年ぶりに会った - met for the first time in three years).', 'Срок + ぶりに: впервые за столько времени (三年ぶりに会った — встретились впервые за три года).'],
    ['久しぶり is the everyday word; 〜ぶりだ ends a sentence (雪は十年ぶりだ). A verb stem + ぶり is something else: "the way of" (話しぶり).', '久しぶり — обиходное слово; 〜ぶりだ заканчивает фразу (雪は十年ぶりだ). Основа глагола + ぶり — другое: «манера» (話しぶり).'],
  ], [
    ['{三年|さんねん}ぶりに{国|くに}へ{帰|かえ}った。', 'I went home to my country for the first time in three years.', 'Я впервые за три года съездил на родину.'],
    ['こんなに{雪|ゆき}が{降|ふ}ったのは{十年|じゅうねん}ぶりだ。', 'This is the first time in ten years it has snowed this much.', 'Такого снегопада не было десять лет.'],
  ], [
    ['{五年|ごねん}＿＿{昔|むかし}の{友達|ともだち}に{会|あ}った。', ['ぶりに', 'までに', 'ばかりに', 'くせに'], 'I met an old friend for the first time in five years.', 'Я впервые за пять лет встретил старого друга.'],
    ['{久|ひさ}し＿＿ですね。お{元気|げんき}でしたか。', ['ぶり', 'がち', 'っぽい', 'げ'], 'It\'s been a long time. Have you been well?', 'Давно не виделись. Как поживали?'],
    ['{一週間|いっしゅうかん}＿＿にお{風呂|ふろ}に{入|はい}った。', ['ぶり', 'ため', 'まま', 'よう'], 'I had a bath for the first time in a week.', 'Я впервые за неделю принял ванну.'],
  ]),
  // という: I hear, rather than, speaking of
  p('to-iu-koto-da', '〜ということだ', ['I hear; that means', 'говорят; это значит'], [
    ['Plain form + ということだ: passing on what you heard or read (明日は休みだということだ - I hear tomorrow is a holiday).', 'Простая форма + ということだ: передаём услышанное или прочитанное (明日は休みだということだ — говорят, завтра выходной).'],
    ['It can also sum up: "in other words, that means…" (つまり、行けないということだ).', 'Ещё это вывод: «то есть, это значит…» (つまり、行けないということだ).'],
  ], [
    ['ニュースによると、{台風|たいふう}が{来|く}るということだ。', 'According to the news, a typhoon is coming.', 'По новостям, приближается тайфун.'],
    ['{返事|へんじ}がないのは、{来|こ}ないということだ。', 'No reply means they\'re not coming.', 'Нет ответа — значит, не придут.'],
  ], [
    ['{天気予報|てんきよほう}によると、{明日|あした}は{雪|ゆき}が{降|ふ}る＿＿。', ['ということだ', 'ことにする', 'ようにする', 'ばかりだ'], 'According to the forecast, it will snow tomorrow.', 'По прогнозу, завтра пойдёт снег.'],
    ['{先生|せんせい}の{話|はなし}では、{試験|しけん}は{来月|らいげつ}だ＿＿。', ['ということだ', 'ようだった', 'ことになる', 'みたいだ'], 'From what the teacher said, the exam is next month.', 'По словам учителя, экзамен в следующем месяце.'],
    ['{全員|ぜんいん}{賛成|さんせい}だ。つまり、この{計画|けいかく}で{進|すす}める＿＿。', ['ということだ', 'ばかりだ', 'ものか', 'ほどだ'], 'Everyone agrees. In other words, we can go ahead with this plan.', 'Все согласны. Значит, можно действовать по этому плану.'],
  ]),
  p('to-iu-yori', '〜というより', ['rather than; more … than', 'скорее … чем; не столько … сколько'], [
    ['A + というより B: B is the better word for it (暑いというより痛い - not so much hot as painful).', 'A + というより B: Б точнее (暑いというより痛い — не столько жарко, сколько больно).'],
    ['むしろ often follows: AというよりむしろB.', 'Часто дальше идёт むしろ: AというよりむしろB.'],
  ], [
    ['{今日|きょう}は{暖|あたた}かいというより、{暑|あつ}い。', 'Today it isn\'t so much warm as hot.', 'Сегодня не столько тепло, сколько жарко.'],
    ['{彼|かれ}は{友達|ともだち}というより、{家族|かぞく}のような{存在|そんざい}だ。', 'He\'s less a friend than family to me.', 'Он мне не столько друг, сколько член семьи.'],
  ], [
    ['この{料理|りょうり}は{辛|から}い＿＿、{痛|いた}い。', ['というより', 'というと', 'とすれば', 'としたら'], 'This dish isn\'t so much spicy as painful.', 'Это блюдо не столько острое, сколько обжигающее.'],
    ['{彼女|かのじょ}は{歌手|かしゅ}＿＿、{女優|じょゆう}として{有名|ゆうめい}だ。', ['というより', 'によると', 'について', 'までに'], 'She is famous more as an actress than as a singer.', 'Она известна скорее как актриса, чем как певица.'],
    ['あの{人|ひと}は{先生|せんせい}＿＿、{友達|ともだち}のようだ。', ['というより', 'までに', 'しか', 'ごとに'], 'He is more like a friend than a teacher.', 'Он скорее как друг, чем учитель.'],
  ]),
  p('to-ieba', '〜といえば・〜というと', ['speaking of; when you say', 'кстати о; если говорить о'], [
    ['Noun + といえば / というと: a topic brings to mind what is typical of it (京都といえば寺 - Kyoto means temples).', 'Сущ. + といえば / というと: тема вызывает в памяти то, что для неё типично (京都といえば寺 — Киото — это храмы).'],
    ['In talk, そういえば: "that reminds me" - a new thought set off by what was just said.', 'В разговоре — そういえば: «кстати» — мысль, навеянная только что сказанным.'],
  ], [
    ['{日本|にほん}の{山|やま}といえば、やはり{富士山|ふじさん}だ。', 'When you think of Japan\'s mountains, it has to be Mt Fuji.', 'Если говорить о горах Японии, это, конечно, Фудзи.'],
    ['{夏|なつ}というと、{花火|はなび}を{思|おも}い{出|だ}す。', 'Summer makes me think of fireworks.', 'Лето напоминает мне о фейерверках.'],
  ], [
    ['{北海道|ほっかいどう}＿＿、おいしい{魚|さかな}が{有名|ゆうめい}だ。', ['といえば', 'といっても', 'としても', 'とともに'], 'Speaking of Hokkaido, it is famous for delicious fish.', 'Если говорить о Хоккайдо, он славится вкусной рыбой.'],
    ['「{昨日|きのう}、{田中|たなか}さんに{会|あ}ったよ。」「{田中|たなか}さん＿＿、{結婚|けっこん}したらしいね。」', ['といえば', 'によって', 'に対して', 'ばかりか'], '"I saw Tanaka yesterday." "Speaking of Tanaka, I hear he got married."', '«Вчера видел Танаку». — «Кстати о Танаке, говорят, он женился».'],
    ['{日本|にほん}の{料理|りょうり}＿＿、{何|なに}を{思|おも}い{浮|う}かべますか。', ['というと', 'にしては', 'ごとに', 'までに'], 'When you hear "Japanese food", what comes to mind?', 'Что вам приходит на ум при словах «японская кухня»?'],
  ]),
  // so much, without, made for, it's just that
  p('hodo', '〜ほど', ['so … that; to the point of', 'настолько, что; до того, что'], [
    ['Plain form + ほど: how far it goes (泣きたいほど - so much I want to cry). ほどだ ends the sentence.', 'Простая форма + ほど: до какой степени (泣きたいほど — так, что хочется плакать). ほどだ заканчивает фразу.'],
    ['くらい means much the same; ほど sounds a little stronger and more written.', 'くらい значит почти то же; ほど звучит чуть сильнее и книжнее.'],
  ], [
    ['{泣|な}きたいほど{悔|くや}しかった。', 'I was so frustrated I wanted to cry.', 'Было так обидно, что хотелось плакать.'],
    ['{今日|きょう}は{死|し}ぬほど{疲|つか}れた。', 'I\'m dead tired today.', 'Сегодня я устал до смерти.'],
  ], [
    ['{足|あし}が{動|うご}かなくなる＿＿{歩|ある}いた。', ['ほど', 'まま', 'しか', 'さえ'], 'I walked until my legs wouldn\'t move.', 'Я шёл, пока ноги не перестали слушаться.'],
    ['{息|いき}ができない＿＿{笑|わら}った。', ['ほど', 'ばかり', 'こそ', 'さえ'], 'I laughed so hard I couldn\'t breathe.', 'Я смеялся так, что не мог дышать.'],
    ['この{本|ほん}は{面白|おもしろ}くて、{時間|じかん}を{忘|わす}れる＿＿だ。', ['ほど', 'まま', 'さえ', 'しか'], 'This book is so interesting you lose track of time.', 'Эта книга такая интересная, что забываешь о времени.'],
  ]),
  p('zu-ni', '〜ずに', ['without (doing)', 'не делая; без'], [
    ['ない-form without ない + ずに: without doing it (朝ご飯を食べずに - without eating breakfast). する becomes せずに.', 'ない-форма без ない + ずに: не делая (朝ご飯を食べずに — не позавтракав). する → せずに.'],
    ['It means the same as 〜ないで but is more written. 〜ずにはいられない is a different point (N1).', 'То же, что 〜ないで, но книжнее. 〜ずにはいられない — другая тема (N1).'],
  ], [
    ['{朝|あさ}ご{飯|はん}を{食|た}べずに{学校|がっこう}へ{行|い}った。', 'I went to school without eating breakfast.', 'Я пошёл в школу, не позавтракав.'],
    ['{誰|だれ}にも{相談|そうだん}せずに{決|き}めてしまった。', 'I decided without asking anyone.', 'Я решил, ни с кем не посоветовавшись.'],
  ], [
    ['{傘|かさ}を{持|も}た＿＿{出|で}かけた。', ['ずに', 'ないと', 'れる', 'せる'], 'I went out without an umbrella.', 'Я вышел без зонта.'],
    ['{辞書|じしょ}を{使|つか}わ＿＿{新聞|しんぶん}が{読|よ}めるようになった。', ['ずに', 'ないか', 'なきゃ', 'れる'], 'I became able to read the newspaper without a dictionary.', 'Я научился читать газету без словаря.'],
    ['{彼|かれ}は{何|なに}も{言|い}わ＿＿{帰|かえ}ってしまった。', ['ずに', 'れて', 'せて', 'なきゃ'], 'He went home without saying anything.', 'Он ушёл домой, ничего не сказав.'],
  ]),
  p('muki-muke', '〜{向|む}き・〜{向|む}け', ['suited to; made for', 'подходит для; предназначен для'], [
    ['Noun + 向き: it happens to suit them (子ども向きの本 - a book that suits children; 南向き - facing south).', 'Сущ. + 向き: так вышло, что подходит им (子ども向きの本 — книга, подходящая детям; 南向き — на юг).'],
    ['Noun + 向け: made on purpose for them (子ども向けの番組 - a show made for children; 海外向け - for overseas).', 'Сущ. + 向け: сделано специально для них (子ども向けの番組 — передача для детей; 海外向け — для заграницы).'],
  ], [
    ['これは{初心者|しょしんしゃ}{向|む}けの{教科書|きょうかしょ}です。', 'This is a textbook made for beginners.', 'Это учебник для начинающих.'],
    ['この{料理|りょうり}は{辛|から}くないので、{子|こ}ども{向|む}きだ。', 'This dish isn\'t spicy, so it suits children.', 'Это блюдо не острое, так что подходит детям.'],
  ], [
    ['この{会社|かいしゃ}は{若者|わかもの}＿＿の{服|ふく}を{作|つく}っている。', ['向け', '向かい', '向こう', '向いて'], 'This company makes clothes for young people.', 'Эта компания шьёт одежду для молодёжи.'],
    ['この{部屋|へや}は{南|みなみ}＿＿で、{一日中|いちにちじゅう}{明|あか}るい。', ['向き', '向け', '向かって', '向こう'], 'This room faces south, so it is bright all day.', 'Эта комната выходит на юг, светло весь день.'],
    ['この{仕事|しごと}は{体力|たいりょく}がいるので、{若|わか}い{人|ひと}＿＿だ。', ['向き', '向かい', 'まま', 'ごと'], 'This job needs stamina, so it suits young people.', 'Эта работа требует сил, так что подходит молодым.'],
  ]),
  p('mono-dakara', '〜ものだから・〜もので', ['because (it\'s just that)', 'ведь; просто потому что'], [
    ['Plain form + ものだから / もので: a reason given as an excuse (電車が遅れたものだから - the train was late, you see).', 'Простая форма + ものだから / もので: причина как оправдание (電車が遅れたものだから — поезд, видите ли, опоздал).'],
    ['Casual speech says もんだから; a な-adjective or noun takes な (好きなものだから). It sounds like an excuse, so it isn\'t used for neutral facts in writing.', 'В разговоре — もんだから; на-прилагательное и сущ. берут な (好きなものだから). Звучит как оправдание, поэтому не для нейтральных фактов на письме.'],
  ], [
    ['{電車|でんしゃ}が{遅|おく}れたものだから、{会議|かいぎ}に{間|ま}に{合|あ}わなかった。', 'The train was late, you see, so I didn\'t make the meeting.', 'Поезд опоздал, вот я и не успел на совещание.'],
    ['あまりに{安|やす}かったもので、つい{買|か}ってしまった。', 'It was just so cheap that I ended up buying it.', 'Было так дёшево, что я не удержался и купил.'],
  ], [
    ['{道|みち}が{混|こ}んでいた＿＿、{遅|おく}れてしまいました。', ['ものだから', 'ものの', 'ものか', 'ものなら'], 'The roads were busy, you see, so I\'m late.', 'На дорогах были пробки, вот я и опоздал.'],
    ['{朝|あさ}{寝坊|ねぼう}した＿＿、{朝|あさ}ご{飯|はん}を{食|た}べる{時間|じかん}がなかった。', ['もので', 'ものの', 'ものか', 'ものなら'], 'I overslept, you see, so there was no time for breakfast.', 'Я проспал, вот и не было времени позавтракать.'],
    ['{甘|あま}いものが{好|す}きな＿＿、つい{食|た}べすぎてしまう。', ['ものだから', 'からには', 'わりに', 'ことに'], 'I just love sweet things, so I end up eating too much.', 'Я так люблю сладкое, что вечно объедаюсь.'],
  ]),
];
