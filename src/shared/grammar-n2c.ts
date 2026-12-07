// 0.9.9.9.9.9 (round 4, the owner: "there is no kagiri, that has a lot of types, and many more are missing … they are grammar
// topics as well that appear on JLPT frequently"): JLPT N2 grammar, part three — the kinds of 限り (に限り, に限る, に限って,
// とは限らない; 限り, 限りでは and に限らず were lessons already) and other points the test asks often (see grammar-n5b.ts
// for the form).
import type { GrammarPoint, GrammarQuestion } from './grammar';

type R = [string, string];
type E = [string, string, string];
type Q = [string, [string, string, string, string], string, string];
const plain = (x: string) => x.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
const p = (id: string, pattern: string, meaning: R, rules: R[], examples: E[], questions: Q[]): GrammarPoint => ({
  id: `n2-${id}`, level: 'N2', pattern: plain(pattern), meaning: { en: meaning[0], ru: meaning[1] },
  rules: rules.map(([en, ru]) => ({ en: plain(en), ru: plain(ru) })),
  examples: examples.map(([jp, en, ru]) => ({ jp, en, ru })),
  questions: questions.map(([jp, options, en, ru]): GrammarQuestion => ({ jp, options: options.map(plain) as Q[1], en, ru })),
});

export const N2C: GrammarPoint[] = [
  // ── 限り ──
  p('ni-kagiri', '〜に{限|かぎ}り', ['only (for), limited to', 'только (для), ограничено'], [
    ['Noun + に{限|かぎ}り: only in that case - the condition of an offer or a notice (本日に限り, 先着百名に限り).', 'Существительное + に限り: только в этом случае — условие предложения или объявления (本日に限り, 先着百名に限り).'],
    ['Formal; shops and notices use it. 〜に限って is different: "of all times".', 'Официально; так пишут магазины и объявления. 〜に限って — другое: «как назло именно».'],
  ], [
    ['{本日|ほんじつ}に{限|かぎ}り、{全品|ぜんぴん}{半額|はんがく}です。', 'Today only, everything is half price.', 'Только сегодня — всё за полцены.'],
    ['{先着|せんちゃく}{五十名|ごじゅうめい}に{限|かぎ}り、{入場|にゅうじょう}{無料|むりょう}です。', 'Free entry, limited to the first fifty people.', 'Вход бесплатный — только для первых пятидесяти человек.'],
  ], [
    ['{雨|あめ}の{日|ひ}＿＿、コーヒーが{一杯|いっぱい}{無料|むりょう}になります。', ['に限り', 'にとって', 'によると', 'に反して'], 'On rainy days only, you get a free cup of coffee.', 'Только в дождливые дни — чашка кофе бесплатно.'],
    ['{今月|こんげつ}＿＿、{送料|そうりょう}は{無料|むりょう}です。', ['に限り', 'に沿って', 'に応じて', 'について'], 'This month only, shipping is free.', 'Только в этом месяце доставка бесплатна.'],
    ['{二十歳|はたち}{以上|いじょう}の{方|かた}＿＿、お{酒|さけ}を{販売|はんばい}します。', ['に限り', 'において', 'にとって', 'に比べて'], 'We sell alcohol only to people aged twenty and over.', 'Алкоголь продаём только лицам от двадцати лет.'],
  ]),
  p('ni-kagiru', '〜に{限|かぎ}る', ['nothing beats …, … is best', 'лучше всего …, нет ничего лучше'], [
    ['Noun / dictionary form / ない-form + に{限|かぎ}る: in the speaker\'s view, this is the best thing to do (夏はビールに限る).', 'Сущ. / словарная форма / ない-форма + に限る: по мнению говорящего, это лучше всего (夏はビールに限る).'],
    ['It ends the sentence, and a situation often comes first: 疲れた時は〜に限る.', 'Стоит в конце, а перед ним часто ситуация: 疲れた時は〜に限る.'],
  ], [
    ['{疲|つか}れた{時|とき}は、{寝|ね}るに{限|かぎ}る。', 'When you\'re tired, there\'s nothing like sleep.', 'Когда устал, лучше всего поспать.'],
    ['{寿司|すし}なら、この{店|みせ}に{限|かぎ}る。', 'For sushi, nothing beats this place.', 'Если суши — то только в этом ресторане.'],
  ], [
    ['{暑|あつ}い{日|ひ}は、{冷|つめ}たいビール＿＿。', ['に限る', 'に限らない', 'にすぎない', 'に違いない'], 'On a hot day, nothing beats a cold beer.', 'В жаркий день нет ничего лучше холодного пива.'],
    ['{風邪|かぜ}を{引|ひ}いたら、{早|はや}く{休|やす}む＿＿。', ['に限る', 'ばかりだ', 'ところだ', 'ものか'], 'If you catch a cold, the best thing is to rest early.', 'Если простудился, лучше всего пораньше отдохнуть.'],
    ['{危|あぶ}ない{場所|ばしょ}には{近|ちか}づかない＿＿。', ['に限る', 'にすぎない', 'ばかりか', 'ものの'], 'It\'s best to stay away from dangerous places.', 'В опасные места лучше не соваться.'],
  ]),
  p('ni-kagitte', '〜に{限|かぎ}って', ['of all times (or people); … would never', 'как назло именно; уж кто-кто, а …'], [
    ['Noun + に{限|かぎ}って: just then, of all times, something annoying happens (急いでいる時に限って、バスが来ない).', 'Существительное + に限って: как назло именно тогда случается неприятное (急いでいる時に限って、バスが来ない).'],
    ['うちの子に{限|かぎ}って〜ない: someone you trust "would never" do it.', 'うちの子に限って〜ない: уж кто-кто, а он (тот, кому доверяешь) так не сделает.'],
  ], [
    ['{傘|かさ}を{忘|わす}れた{日|ひ}に{限|かぎ}って、{雨|あめ}が{降|ふ}る。', 'It always rains on the very day I forget my umbrella.', 'Дождь идёт как назло именно в тот день, когда я забыл зонт.'],
    ['{彼|かれ}に{限|かぎ}って、{嘘|うそ}をつくはずがない。', 'He, of all people, would never lie.', 'Уж кто-кто, а он врать не станет.'],
  ], [
    ['{大事|だいじ}な{試験|しけん}の{日|ひ}＿＿、{熱|ねつ}が{出|で}た。', ['に限って', 'に限り', 'に限る', 'に対して'], 'Of all days, I got a fever on the day of the big exam.', 'Как назло, именно в день важного экзамена поднялась температура.'],
    ['うちの{息子|むすこ}＿＿、そんなことをするはずがない。', ['に限って', 'に限り', 'にしては', 'にとって'], 'My son, of all people, would never do such a thing.', 'Уж мой-то сын такого сделать не мог.'],
    ['{急|いそ}いでいる{時|とき}＿＿、{信号|しんごう}が{全部|ぜんぶ}{赤|あか}になる。', ['に限って', 'にかけて', 'に沿って', 'にわたって'], 'Just when I\'m in a hurry, every light turns red.', 'Как назло, когда я тороплюсь, все светофоры красные.'],
  ]),
  p('to-wa-kagiranai', '〜とは{限|かぎ}らない', ['not necessarily, not always', 'не обязательно, не всегда'], [
    ['Plain form + とは{限|かぎ}らない: what you\'d expect is not always true.', 'Простая форма + とは限らない: то, чего ждёшь, не всегда верно.'],
    ['Often with 必ずしも, いつも or 誰でも: 必ずしも〜とは限らない.', 'Часто с 必ずしも, いつも или 誰でも: 必ずしも〜とは限らない.'],
  ], [
    ['{高|たか}い{物|もの}が{必|かなら}ずしもいい{物|もの}だとは{限|かぎ}らない。', 'Expensive things aren\'t necessarily good things.', 'Дорогие вещи не обязательно хорошие.'],
    ['{天気予報|てんきよほう}がいつも{当|あ}たるとは{限|かぎ}らない。', 'The weather forecast isn\'t always right.', 'Прогноз погоды не всегда сбывается.'],
  ], [
    ['{日本人|にほんじん}なら{誰|だれ}でも{寿司|すし}が{好|す}きだ＿＿。', ['とは限らない', 'に限る', 'に決まっている', 'に限って'], 'Not every Japanese person likes sushi.', 'Не каждый японец любит суши.'],
    ['{有名|ゆうめい}な{店|みせ}が{必|かなら}ずしもおいしい＿＿。', ['とは限らない', 'に違いない', 'に限る', 'はずだ'], 'A famous restaurant isn\'t necessarily good.', 'Известный ресторан не обязательно вкусный.'],
    ['{練習|れんしゅう}すれば、{誰|だれ}でも{上手|じょうず}になる＿＿。', ['とは限らない', 'にすぎない', 'に限って', 'わけにはいかない'], 'Practice doesn\'t make everyone good.', 'Тренировки не всех делают мастерами.'],
  ]),
  // ── regardless, despite, a risk ──
  p('ni-kakawarazu', '〜にかかわらず', ['regardless of, whether or not', 'независимо от'], [
    ['Noun + にかかわらず: it makes no difference - with a range or a pair (年齢, 天気, 経験の有無).', 'Существительное + にかかわらず: не имеет значения — с диапазоном или парой (年齢, 天気, 経験の有無).'],
    ['Two opposites: 行く行かないにかかわらず, 好き嫌いにかかわらず. Also written 〜に関わらず. Not 〜にもかかわらず, "despite".', 'Две противоположности: 行く行かないにかかわらず, 好き嫌いにかかわらず. Пишется и 〜に関わらず. Не путать с 〜にもかかわらず — «несмотря на».'],
  ], [
    ['{経験|けいけん}の{有無|うむ}にかかわらず、{誰|だれ}でも{応募|おうぼ}できます。', 'Anyone can apply, with or without experience.', 'Подать заявку может любой, независимо от опыта.'],
    ['{参加|さんか}するしないにかかわらず、{返事|へんじ}をください。', 'Please reply whether or not you\'ll take part.', 'Пожалуйста, ответьте, будете вы участвовать или нет.'],
  ], [
    ['{雨|あめ}が{降|ふ}る{降|ふ}らない＿＿、{試合|しあい}は{行|おこな}われます。', ['にかかわらず', 'にもかかわらず', 'に限って', 'に沿って'], 'Rain or no rain, the match will be held.', 'Будет дождь или нет — матч состоится.'],
    ['この{仕事|しごと}は{年齢|ねんれい}や{性別|せいべつ}＿＿、{誰|だれ}でもできます。', ['にかかわらず', 'にもかかわらず', 'にとって', 'によると'], 'Anyone can do this job, whatever their age or gender.', 'Эту работу может выполнять любой, независимо от возраста и пола.'],
    ['{好|す}き{嫌|きら}い＿＿、{野菜|やさい}も{食|た}べなさい。', ['にかかわらず', 'にもかかわらず', 'のおかげで', 'にとって'], 'Like them or not, eat your vegetables too.', 'Нравится или нет — ешь и овощи.'],
  ]),
  p('ni-mo-kakawarazu', '〜にもかかわらず', ['despite, even though', 'несмотря на, хотя'], [
    ['Plain form / noun + にもかかわらず: despite this fact, the result is the opposite of what you\'d expect (surprise or blame).', 'Простая форма / сущ. + にもかかわらず: несмотря на этот факт, вышло обратное ожидаемому (удивление или упрёк).'],
    ['Formal - like のに, but at home in writing and speeches too. A noun or な-adjective: 雨にもかかわらず, 静かであるにもかかわらず.', 'Официально — как のに, но уместно и в письме, и в речах. Сущ. или な-прил.: 雨にもかかわらず, 静かであるにもかかわらず.'],
  ], [
    ['{雨|あめ}にもかかわらず、たくさんの{人|ひと}が{集|あつ}まった。', 'Despite the rain, a lot of people came.', 'Несмотря на дождь, собралось много людей.'],
    ['{一生懸命|いっしょうけんめい}{勉強|べんきょう}したにもかかわらず、{試験|しけん}に{落|お}ちた。', 'Even though I studied hard, I failed the exam.', 'Хотя я усердно занимался, я провалил экзамен.'],
  ], [
    ['{注意|ちゅうい}した＿＿、{彼|かれ}はまた{同|おな}じミスをした。', ['にもかかわらず', 'にかかわらず', 'からには', 'おかげで'], 'Despite being warned, he made the same mistake again.', 'Несмотря на предупреждение, он снова сделал ту же ошибку.'],
    ['{熱|ねつ}がある＿＿、{彼女|かのじょ}は{会社|かいしゃ}に{来|き}た。', ['にもかかわらず', 'にかかわらず', 'ばかりに', 'とたんに'], 'She came to work even though she had a fever.', 'Несмотря на температуру, она пришла на работу.'],
    ['{平日|へいじつ}である＿＿、{店|みせ}は{混|こ}んでいた。', ['にもかかわらず', 'からといって', 'にかけては', 'に限り'], 'Even though it was a weekday, the shop was crowded.', 'Хотя был будний день, в магазине было многолюдно.'],
  ]),
  p('osore', '〜おそれがある', ['there is a risk of, may (something bad)', 'есть опасность, может (случиться плохое)'], [
    ['Dictionary form / noun + の + おそれがある: something bad may happen (news, forecasts, warnings).', 'Словарная форма / сущ. + の + おそれがある: может случиться плохое (новости, прогнозы, предупреждения).'],
    ['Formal, written or announced - in conversation, 〜かもしれない. In kanji: 恐れ.', 'Официально, в письме и объявлениях — в разговоре 〜かもしれない. Кандзи: 恐れ.'],
  ], [
    ['{台風|たいふう}が{上陸|じょうりく}するおそれがある。', 'There is a risk the typhoon will make landfall.', 'Есть опасность, что тайфун выйдет на сушу.'],
    ['この{薬|くすり}は{眠|ねむ}くなるおそれがあります。', 'This medicine may make you drowsy.', 'Это лекарство может вызывать сонливость.'],
  ], [
    ['{大雨|おおあめ}で{川|かわ}があふれる＿＿。', ['おそれがある', 'わけがない', 'ことにする', 'ようにする'], 'The heavy rain may make the river overflow.', 'Из-за ливня река может выйти из берегов.'],
    ['このままでは、{絶滅|ぜつめつ}の＿＿がある{動物|どうぶつ}も{多|おお}い。', ['おそれ', 'はず', 'ため', 'わけ'], 'As things are, many animals are at risk of dying out.', 'Если так пойдёт, многие животные под угрозой вымирания.'],
    ['{地震|じしん}のあと、{津波|つなみ}が{来|く}る＿＿があります。', ['おそれ', 'ばかり', 'ほう', 'ところ'], 'After the earthquake, there is a risk of a tsunami.', 'После землетрясения возможно цунами.'],
  ]),
  // ── を + a noun: what started it, through, centred on, made from ──
  p('o-kikkake-ni', '〜をきっかけに', ['triggered by, … got it started', 'с … всё началось, по случаю'], [
    ['Noun + をきっかけに(して): that event is what started a change (留学をきっかけに、料理を始めた).', 'Существительное + をきっかけに(して): это событие положило начало перемене (留学をきっかけに、料理を始めた).'],
    ['One event in the past that changed things. Also 〜がきっかけで.', 'Одно событие в прошлом, которое всё изменило. Также 〜がきっかけで.'],
  ], [
    ['{入院|にゅういん}をきっかけに、たばこをやめた。', 'Being in hospital was what made me quit smoking.', 'Попав в больницу, я бросил курить.'],
    ['アニメをきっかけに、{日本語|にほんご}に{興味|きょうみ}を{持|も}った。', 'Anime got me interested in Japanese.', 'Интерес к японскому у меня начался с аниме.'],
  ], [
    ['{結婚|けっこん}＿＿、{料理|りょうり}を{習|なら}い{始|はじ}めた。', ['をきっかけに', 'を中心に', 'をもとに', 'を通じて'], 'Getting married got me started on cooking lessons.', 'После свадьбы я начал учиться готовить.'],
    ['{一冊|いっさつ}の{本|ほん}＿＿、{彼|かれ}の{人生|じんせい}は{大|おお}きく{変|か}わった。', ['をきっかけに', 'を中心に', 'にとって', 'として'], 'One book changed his life completely.', 'Одна книга полностью изменила его жизнь.'],
    ['{旅行|りょこう}で{会|あ}ったこと＿＿、{二人|ふたり}は{付|つ}き{合|あ}い{始|はじ}めた。', ['がきっかけで', 'を中心に', 'に沿って', 'にわたって'], 'Meeting on a trip is how the two of them started going out.', 'Встреча в поездке положила начало их отношениям.'],
  ]),
  p('o-tsuujite', '〜を{通|つう}じて・〜を{通|とお}して', ['through, via; all through', 'через, посредством; на протяжении'], [
    ['Noun + を{通|つう}じて / を{通|とお}して: by way of a person or a medium (友人を通じて知り合った, ネットを通して).', 'Существительное + を通じて / を通して: через человека или средство (友人を通じて知り合った, ネットを通して).'],
    ['With a period of time: all through it (一年を通じて暖かい - warm all year round).', 'С отрезком времени: на всём его протяжении (一年を通じて暖かい — тепло круглый год).'],
  ], [
    ['{友人|ゆうじん}を{通|つう}じて、{彼女|かのじょ}と{知|し}り{合|あ}った。', 'I met her through a friend.', 'Я познакомился с ней через друга.'],
    ['この{島|しま}は{一年|いちねん}を{通|とお}して{暖|あたた}かい。', 'This island is warm all year round.', 'На этом острове тепло круглый год.'],
  ], [
    ['{留学|りゅうがく}＿＿、{多|おお}くのことを{学|まな}んだ。', ['を通じて', 'に限り', 'に限って', 'にかかわらず'], 'I learned a lot through studying abroad.', 'За время учёбы за границей я многому научился.'],
    ['この{地方|ちほう}は{四季|しき}＿＿{観光客|かんこうきゃく}が{多|おお}い。', ['を通して', 'をきっかけに', 'をもとに', 'に限り'], 'This region has lots of tourists in every season.', 'В этом регионе туристов много в любое время года.'],
    ['インターネット＿＿、{世界中|せかいじゅう}の{人|ひと}と{話|はな}せる。', ['を通じて', 'をもとに', 'を中心に', 'に限って'], 'Through the internet, you can talk to people all over the world.', 'Через интернет можно общаться с людьми со всего мира.'],
  ]),
  p('o-chuushin-ni', '〜を{中心|ちゅうしん}に', ['centred on, mainly', 'с центром в, в основном'], [
    ['Noun + を{中心|ちゅうしん}に(して): with that as the centre or the main part (東京を中心に, 若者を中心に人気).', 'Существительное + を中心に(して): с этим в центре или как главной частью (東京を中心に, 若者を中心に人気).'],
    ['Before a noun: を{中心|ちゅうしん}とした. Also 〜が中心になる.', 'Перед сущ.: を中心とした. Также 〜が中心になる.'],
  ], [
    ['この{歌|うた}は{若者|わかもの}を{中心|ちゅうしん}に{人気|にんき}がある。', 'This song is popular, mainly with young people.', 'Эта песня популярна в основном у молодёжи.'],
    ['{地球|ちきゅう}は{太陽|たいよう}を{中心|ちゅうしん}に{回|まわ}っている。', 'The Earth goes round the Sun.', 'Земля вращается вокруг Солнца.'],
  ], [
    ['{台風|たいふう}の{被害|ひがい}は{九州|きゅうしゅう}＿＿{広|ひろ}がった。', ['を中心に', 'をきっかけに', 'を通じて', 'に限って'], 'The typhoon damage spread, mainly across Kyushu.', 'Ущерб от тайфуна распространился в основном по Кюсю.'],
    ['{今日|きょう}の{会議|かいぎ}では、{来年|らいねん}の{計画|けいかく}＿＿{話|はな}し{合|あ}った。', ['を中心に', 'をきっかけに', 'に限り', 'に限って'], 'Today\'s meeting was mainly about next year\'s plans.', 'На сегодняшнем совещании говорили в основном о планах на следующий год.'],
    ['{駅|えき}を{中心|ちゅうしん}＿＿{町|まち}が{広|ひろ}がっている。', ['に', 'で', 'を', 'が'], 'The town spreads out around the station.', 'Город раскинулся вокруг станции.'],
  ]),
  p('o-moto-ni', '〜をもとに', ['based on (made from)', 'на основе (сделано из)'], [
    ['Noun + をもとに(して): using it as the source or the material to make something (実話をもとにした映画).', 'Существительное + をもとに(して): взяв это за источник или материал (実話をもとにした映画).'],
    ['Before a noun: をもとにした. 〜に基づいて is closer to "following (rules, facts)"; をもとに is "made from".', 'Перед сущ.: をもとにした. 〜に基づいて — скорее «следуя (правилам, фактам)»; をもとに — «сделано из».'],
  ], [
    ['この{映画|えいが}は{実話|じつわ}をもとにしている。', 'This film is based on a true story.', 'Этот фильм основан на реальных событиях.'],
    ['{集|あつ}めたデータをもとに、グラフを{作|つく}った。', 'I made a graph from the data I collected.', 'По собранным данным я построил график.'],
  ], [
    ['{昔|むかし}の{伝説|でんせつ}＿＿{書|か}かれた{小説|しょうせつ}です。', ['をもとに', 'を中心に', 'をきっかけに', 'に限って'], 'It\'s a novel written from an old legend.', 'Это роман, написанный по мотивам старинной легенды.'],
    ['アンケートの{結果|けっか}＿＿、{新|あたら}しい{商品|しょうひん}を{考|かんが}えた。', ['をもとに', 'に限り', 'に限って', 'に限る'], 'We came up with a new product based on the survey results.', 'На основе результатов опроса мы придумали новый товар.'],
    ['{自分|じぶん}の{経験|けいけん}を＿＿{話|はなし}を{作|つく}った。', ['もとに', 'くせに', 'うちに', 'たびに'], 'I made up a story from my own experience.', 'Я сочинил историю на основе собственного опыта.'],
  ]),
  // ── ever since, too much, no way ──
  p('te-irai', '〜て{以来|いらい}', ['ever since', 'с тех пор как'], [
    ['て-form + {以来|いらい}: from that point in the past until now, the state has gone on (卒業して以来、一度も会っていない).', 'て-форма + 以来: с того момента в прошлом и до сих пор (卒業して以来、一度も会っていない).'],
    ['Noun + 以来: 去年以来, あの日以来. Not for something that happens just once, nor for the future.', 'Существительное + 以来: 去年以来, あの日以来. Не для разового события и не для будущего.'],
  ], [
    ['{日本|にほん}に{来|き}て{以来|いらい}、{毎日|まいにち}{日本語|にほんご}を{勉強|べんきょう}している。', 'Ever since I came to Japan, I\'ve studied Japanese every day.', 'С тех пор как я приехал в Японию, каждый день учу японский.'],
    ['{卒業|そつぎょう}して{以来|いらい}、{彼|かれ}とは{一度|いちど}も{会|あ}っていない。', 'I haven\'t seen him once since we graduated.', 'После выпуска я ни разу его не видел.'],
  ], [
    ['あの{店|みせ}で{食|た}べて＿＿、{寿司|すし}が{好|す}きになった。', ['{以来|いらい}', '{以上|いじょう}', '{以外|いがい}', '{以下|いか}'], 'Ever since I ate at that place, I\'ve loved sushi.', 'С тех пор как поел в том ресторане, я полюбил суши.'],
    ['{結婚|けっこん}＿＿、{彼女|かのじょ}は{仕事|しごと}をしていない。', ['して以来', 'する以来', 'した以来', 'しない以来'], 'She hasn\'t worked since she got married.', 'С тех пор как вышла замуж, она не работает.'],
    ['{去年|きょねん}の{春|はる}＿＿、{一度|いちど}も{雨|あめ}が{降|ふ}っていない。', ['{以来|いらい}', 'までに', 'うちに', 'ところ'], 'It hasn\'t rained once since last spring.', 'С прошлой весны ни разу не было дождя.'],
  ]),
  p('amari', '〜あまり', ['so much … that, out of too much', 'от избытка, настолько … что'], [
    ['Noun + の + あまり / dictionary or た-form + あまり: a feeling or state so strong it led to an unusual result (心配のあまり眠れなかった).', 'Сущ. + の + あまり / словарная или た-форма + あまり: чувство или состояние настолько сильное, что привело к необычному результату (心配のあまり眠れなかった).'],
    ['Mostly with feelings: 喜び, 悲しみ, 緊張, 驚き. The result is usually not what you wanted.', 'Чаще с чувствами: 喜び, 悲しみ, 緊張, 驚き. Результат обычно нежелательный.'],
  ], [
    ['{心配|しんぱい}のあまり、{夜|よる}も{眠|ねむ}れなかった。', 'I was so worried I couldn\'t sleep at night.', 'От волнения я не мог спать по ночам.'],
    ['{嬉|うれ}しさのあまり、{泣|な}いてしまった。', 'I was so happy I cried.', 'От радости я расплакался.'],
  ], [
    ['{緊張|きんちょう}の＿＿、{何|なに}を{話|はな}したか{覚|おぼ}えていない。', ['あまり', 'くせに', 'ついでに', 'うえに'], 'I was so nervous I can\'t remember what I said.', 'От волнения я не помню, что говорил.'],
    ['{驚|おどろ}きの＿＿、{声|こえ}も{出|で}なかった。', ['あまり', 'までに', 'わりに', 'ついでに'], 'I was so surprised I couldn\'t make a sound.', 'От удивления я не мог вымолвить ни слова.'],
    ['{健康|けんこう}を{気|き}にする＿＿、{食|た}べられる{物|もの}が{少|すく}なくなった。', ['あまり', 'ものの', 'としたら', 'ところに'], 'He worries so much about his health that there\'s little he can eat.', 'Он так печётся о здоровье, что почти ничего не может есть.'],
  ]),
  p('kkonai', '〜っこない', ['no way, there\'s no chance', 'ни за что, никак не'], [
    ['Masu-stem + っこない: the speaker is sure it can\'t happen (分かりっこない, できっこない). Casual speech.', 'Основа на -masu + っこない: говорящий уверен, что это невозможно (分かりっこない, できっこない). Разговорное.'],
    ['The same as 〜わけがない, but only in conversation. Often with a potential verb: 勝てっこない.', 'То же, что 〜わけがない, но только в разговоре. Часто с потенциальной формой: 勝てっこない.'],
  ], [
    ['こんな{難|むずか}しい{問題|もんだい}、{分|わ}かりっこないよ。', 'There\'s no way I can solve a problem this hard.', 'Такую сложную задачу мне ни за что не решить.'],
    ['{一日|いちにち}で{全部|ぜんぶ}{覚|おぼ}えられっこない。', 'No way can I memorise it all in a day.', 'Запомнить всё за день — никак невозможно.'],
  ], [
    ['あんなに{強|つよ}いチームに{勝|か}て＿＿。', ['っこない', 'っぽい', 'っけ', 'って'], 'There\'s no way we can beat a team that strong.', 'Такую сильную команду нам ни за что не победить.'],
    ['{今|いま}から{走|はし}っても{間|ま}に{合|あ}い＿＿よ。', ['っこない', 'ながら', 'がち', 'かけ'], 'Even if you run now, there\'s no way you\'ll make it.', 'Даже если побежишь сейчас, никак не успеешь.'],
    ['{彼|かれ}に{言|い}っても、{分|わ}かり＿＿。', ['っこない', 'ましょう', 'なさい', 'たがる'], 'Tell him and he still won\'t get it - no way.', 'Скажешь ему — он ни за что не поймёт.'],
  ]),
];
