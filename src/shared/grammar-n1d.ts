// 0.9.9.9.9.9 (round 7, the owner's books: "study those books and implement, edit or improve our current game"): JLPT N1
// grammar, part four — points the N1 book's grammar index teaches that the game didn't have yet (the book was the list of
// what to cover; the explanations and sentences are our own). See grammar-n5b.ts for the form.
import type { GrammarPoint, GrammarQuestion } from './grammar';

type R = [string, string];
type E = [string, string, string];
type Q = [string, [string, string, string, string], string, string];
const plain = (x: string) => x.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
const p = (id: string, pattern: string, meaning: R, rules: R[], examples: E[], questions: Q[]): GrammarPoint => ({
  id: `n1-${id}`, level: 'N1', pattern: plain(pattern), meaning: { en: meaning[0], ru: meaning[1] },
  rules: rules.map(([en, ru]) => ({ en: plain(en), ru: plain(ru) })),
  examples: examples.map(([jp, en, ru]) => ({ jp, en, ru })),
  questions: questions.map(([jp, options, en, ru]): GrammarQuestion => ({ jp, options: options.map(plain) as Q[1], en, ru })),
});

export const N1D: GrammarPoint[] = [
  // two aims at once, alongside, on the pretext of
  p('katagata', '〜かたがた', ['while also; partly to (formal visits and letters)', 'заодно; совмещая (официально)'], [
    ['Noun (an act) + かたがた + a verb of going or visiting: one trip with two aims (お礼かたがた伺う - come by, partly to thank you).', 'Сущ. (действие) + かたがた + глагол движения или визита: одна поездка, две цели (お礼かたがた伺う — зайти, заодно поблагодарить).'],
    ['Very formal - letters, business, set phrases: ご挨拶かたがた, お見舞いかたがた, ご報告かたがた.', 'Очень официально — письма, деловая речь, устойчивые фразы: ご挨拶かたがた, お見舞いかたがた, ご報告かたがた.'],
  ], [
    ['{先日|せんじつ}のお{礼|れい}かたがた、ご{挨拶|あいさつ}に{伺|うかが}いました。', 'I\'ve come to pay my respects, and to thank you for the other day.', 'Я пришёл засвидетельствовать почтение, а заодно поблагодарить за тот день.'],
    ['{転勤|てんきん}のご{報告|ほうこく}かたがた、{近況|きんきょう}をお{知|し}らせします。', 'I write to tell you of my transfer, and with news of how I am.', 'Сообщаю о своём переводе по работе, а заодно о том, как у меня дела.'],
  ], [
    ['{就職|しゅうしょく}のご{報告|ほうこく}＿＿、{恩師|おんし}を{訪|たず}ねた。', ['かたがた', 'かたわら', 'ゆえに', 'だに'], 'I visited my old teacher, partly to tell him about my new job.', 'Я навестил своего учителя, заодно сообщив о трудоустройстве.'],
    ['お{見舞|みま}い＿＿、{入院中|にゅういんちゅう}の{部長|ぶちょう}を{訪|たず}ねた。', ['かたがた', 'にひきかえ', 'にもまして', 'にとどまらず'], 'I called on the department head in hospital, to wish him well.', 'Я навестил начальника отдела в больнице, заодно пожелав скорейшего выздоровления.'],
    ['{近|ちか}くまで{来|き}たので、ご{挨拶|あいさつ}＿＿お{寄|よ}りしました。', ['かたがた', 'なくして', 'に至るまで', 'だに'], 'I was nearby, so I\'ve dropped in to say hello.', 'Я был неподалёку и зашёл заодно поздороваться.'],
  ]),
  p('katawara', '〜かたわら', ['alongside (one\'s main work); while also', 'параллельно с (основным делом); помимо'], [
    ['Noun + の, or a verb in the dictionary form + かたわら: besides one\'s main job or role, one also does something else, over a long time (会社に勤めるかたわら、小説を書く).', 'Сущ. + の или глагол в словарной форме + かたわら: помимо основной работы или роли, человек долгое время занимается ещё чем-то (会社に勤めるかたわら、小説を書く).'],
    ['Not two things at one moment (that is ながら) - two lives side by side.', 'Не два дела в один момент (это ながら) — две жизни бок о бок.'],
  ], [
    ['{彼|かれ}は{会社|かいしゃ}に{勤|つと}めるかたわら、{小説|しょうせつ}を{書|か}いている。', 'He writes novels alongside his office job.', 'Он работает в компании, а параллельно пишет романы.'],
    ['{母|はは}は{子育|こそだ}てのかたわら、{大学|だいがく}で{学|まな}んだ。', 'My mother studied at university while raising children.', 'Мама, растя детей, параллельно училась в университете.'],
  ], [
    ['{彼女|かのじょ}は{教師|きょうし}の{仕事|しごと}の＿＿、ボランティア{活動|かつどう}も{続|つづ}けている。', ['かたわら', 'かたがた', 'がてら', 'にひきかえ'], 'Alongside her teaching job, she keeps up volunteer work.', 'Помимо работы учителем, она продолжает заниматься волонтёрством.'],
    ['{父|ちち}は{農業|のうぎょう}を{営|いとな}む＿＿、{村|むら}の{歴史|れきし}を{研究|けんきゅう}している。', ['かたわら', 'かたがた', 'だに', 'んがため'], 'Alongside running his farm, my father researches the village\'s history.', 'Мой отец ведёт хозяйство, а параллельно изучает историю деревни.'],
    ['{彼|かれ}は{医者|いしゃ}として{働|はたら}く＿＿、{作曲家|さっきょくか}としても{活躍|かつやく}した。', ['かたわら', 'がてら', 'かたがた', 'ゆえ'], 'Alongside working as a doctor, he was also active as a composer.', 'Работая врачом, он параллельно успешно сочинял музыку.'],
  ]),
  p('gatera', '〜がてら', ['while (out doing); on the way (two aims, one trip)', 'заодно; попутно (по дороге)'], [
    ['Noun (an act, usually going out) or a verb stem + がてら + a verb of moving: while doing one thing, you also do another (散歩がてら - while out for a walk, 買い物がてら).', 'Сущ. (действие, обычно выход куда-то) или основа глагола + がてら + глагол движения: делая одно, заодно делаешь другое (散歩がてら — гуляя заодно, 買い物がてら).'],
    ['The everyday cousin of かたがた; ついでに says much the same.', 'Повседневный родственник かたがた; почти то же говорит ついでに.'],
  ], [
    ['{散歩|さんぽ}がてら、パンを{買|か}いに{行|い}った。', 'I went to buy bread while out for a walk.', 'Пошёл за хлебом, заодно прогулялся.'],
    ['{駅|えき}まで{送|おく}りがてら、{少|すこ}し{話|はな}そう。', 'Let\'s talk a little while I walk you to the station.', 'Давай поговорим, пока я провожу тебя до станции.'],
  ], [
    ['{花見|はなみ}＿＿、{公園|こうえん}でお{弁当|べんとう}を{食|た}べた。', ['がてら', 'かたわら', 'ゆえ', 'だに'], 'We ate our lunch in the park while out to see the blossoms.', 'Пошли любоваться сакурой и заодно пообедали в парке.'],
    ['{運動|うんどう}＿＿、{会社|かいしゃ}まで{歩|ある}いて{行|い}くことにした。', ['がてら', 'にひきかえ', 'なくして', 'の至り'], 'I decided to walk to work - it\'s exercise as well.', 'Я решил ходить на работу пешком — заодно и разминка.'],
    ['{買|か}い{物|もの}に{行|い}き＿＿、{郵便局|ゆうびんきょく}に{寄|よ}ってきます。', ['がてら', 'かたわら', 'にもまして', 'ゆえに'], 'I\'ll drop in at the post office on my way to the shops.', 'Пойду за покупками и заодно загляну на почту.'],
  ]),
  p('ni-kakotsukete', '〜にかこつけて', ['using … as an excuse; on the pretext of', 'под предлогом; прикрываясь'], [
    ['Noun + にかこつけて: using that as an excuse for what you really want to do (出張にかこつけて観光する - sightsee on the pretext of a business trip).', 'Сущ. + にかこつけて: прикрываясь этим ради того, что на самом деле хочется сделать (出張にかこつけて観光する — осматривать достопримечательности под предлогом командировки).'],
    ['The reason given is not the real one - it sounds disapproving, often about someone else.', 'Названная причина ненастоящая — звучит неодобрительно, часто о ком-то другом.'],
  ], [
    ['{彼|かれ}は{体調|たいちょう}にかこつけて、{会議|かいぎ}を{休|やす}んだ。', 'He skipped the meeting, using his health as an excuse.', 'Он пропустил совещание, сославшись на самочувствие.'],
    ['{仕事|しごと}にかこつけて、{家事|かじ}を{手伝|てつだ}わない{夫|おっと}もいる。', 'Some husbands use work as an excuse not to help with the housework.', 'Некоторые мужья, прикрываясь работой, не помогают по дому.'],
  ], [
    ['{父|ちち}は{付|つ}き{合|あ}い＿＿、{毎晩|まいばん}{飲|の}みに{行|い}く。', ['にかこつけて', 'にひきかえ', 'に至るまで', 'にもまして'], 'My father goes drinking every night, on the pretext of keeping up with colleagues.', 'Отец под предлогом общения с коллегами каждый вечер ходит выпивать.'],
    ['{出張|しゅっちょう}＿＿、{温泉|おんせん}を{楽|たの}しんできた。', ['にかこつけて', 'に至るまで', 'にひきかえ', 'なくして'], 'Using the business trip as an excuse, I enjoyed the hot springs.', 'Под предлогом командировки я наслаждался горячими источниками.'],
    ['{雨|あめ}＿＿、{子|こ}どもは{宿題|しゅくだい}をしなかった。', ['にかこつけて', 'に至るまで', 'にもまして', 'かたがた'], 'The child used the rain as an excuse not to do his homework.', 'Ребёнок, прикрываясь дождём, не сделал домашнее задание.'],
  ]),
  // because, in order to, in spite of
  p('yue', '〜ゆえ(に)', ['because of; owing to (formal, written)', 'из-за; вследствие (книжн.)'], [
    ['Noun (+ の), or plain form + ゆえ(に): a formal, written "because" (若さゆえ - because of youth, 貧しいゆえに - because one is poor).', 'Сущ. (+ の) или простая форма + ゆえ(に): официальное, письменное «потому что» (若さゆえ — по молодости, 貧しいゆえに — по бедности).'],
    ['Before a noun: ゆえの + noun (若さゆえの失敗 - a mistake of youth). At the start of a sentence: ゆえに, "therefore".', 'Перед существительным: ゆえの + сущ. (若さゆえの失敗 — ошибка молодости). В начале фразы: ゆえに — «следовательно».'],
  ], [
    ['{若|わか}さゆえの{過|あやま}ちだった。', 'It was a mistake of youth.', 'Это была ошибка молодости.'],
    ['{経験|けいけん}が{少|すく}ないゆえに、{判断|はんだん}を{誤|あやま}った。', 'Owing to a lack of experience, I made the wrong call.', 'Из-за недостатка опыта я принял неверное решение.'],
  ], [
    ['{彼女|かのじょ}は{真面目|まじめ}な{性格|せいかく}＿＿、{悩|なや}みも{多|おお}い。', ['ゆえに', 'かたがた', 'がてら', 'だに'], 'Because she is so earnest by nature, she has many worries.', 'Из-за серьёзного характера у неё много переживаний.'],
    ['{貧|まず}しさ＿＿、{学校|がっこう}に{行|い}けない{子|こ}どもたちがいる。', ['ゆえに', 'がてら', 'かたわら', 'かたがた'], 'There are children who can\'t go to school because of poverty.', 'Есть дети, которые из-за бедности не могут ходить в школу.'],
    ['{親|おや}が{子|こ}を{叱|しか}るのは、{愛|あい}＿＿のことだ。', ['ゆえ', 'がてら', 'かたがた', 'だに'], 'When parents scold their children, it is out of love.', 'Родители ругают детей из любви.'],
  ]),
  p('koto-tote', '〜こととて', ['because; as (asking pardon; formal, old-fashioned)', 'поскольку; так как (извиняясь; книжн., старомодно)'], [
    ['Noun + の, or plain form + こととて: a formal reason, often when asking to be forgiven (慣れぬこととて - as I am not used to it).', 'Сущ. + の или простая форма + こととて: официальная причина, часто когда просят прощения (慣れぬこととて — поскольку я к этому не привык).'],
    ['Old-fashioned; often with ぬ (= ない): 知らぬこととて; 子どものこととて - he is only a child, so…', 'Старомодно; часто с ぬ (= ない): 知らぬこととて; 子どものこととて — он ведь всего лишь ребёнок, так что…'],
  ], [
    ['{慣|な}れぬこととて、ご{迷惑|めいわく}をおかけしました。', 'Not being used to it, I\'m afraid I caused you trouble.', 'По неопытности я доставил вам неудобства — прошу прощения.'],
    ['{子|こ}どものしたこととて、{許|ゆる}してやってください。', 'It was only a child who did it, so please forgive him.', 'Это сделал ребёнок — пожалуйста, простите его.'],
  ], [
    ['{何|なに}も{知|し}らなかった＿＿、{失礼|しつれい}なことを{申|もう}しました。', ['こととて', 'がてら', 'かたわら', 'にひきかえ'], 'Knowing nothing of it, I said something rude - forgive me.', 'Ничего не зная, я сказал грубость — простите.'],
    ['{急|きゅう}な{話|はなし}の＿＿、{準備|じゅんび}が{間|ま}に{合|あ}いませんでした。', ['こととて', 'かたがた', 'がてら', 'にもまして'], 'It was so sudden that we couldn\'t get ready in time.', 'Всё было так неожиданно, что мы не успели подготовиться.'],
    ['{初|はじ}めての＿＿、{至|いた}らない{点|てん}もあるかと{思|おも}います。', ['こととて', 'かたがた', 'にかこつけて', 'だに'], 'As it is my first time, I may fall short in places.', 'Поскольку это в первый раз, возможно, где-то будут недочёты.'],
  ]),
  p('n-ga-tame', '〜んがため(に)', ['in order to (formal; a strong will)', 'ради того чтобы; во имя (книжн.)'], [
    ['ない-stem + んがため(に) (する → せんがため): in order to, with a strong will to make it happen (勝たんがため - in order to win).', 'Основа на ない + んがため(に) (する → せんがため): чтобы, с сильной волей этого добиться (勝たんがため — ради победы).'],
    ['Written and dramatic: a big goal, hard work. Before a noun: んがための.', 'Письменно и торжественно: большая цель, упорный труд. Перед существительным: んがための.'],
  ], [
    ['{夢|ゆめ}を{実現|じつげん}せんがため、{彼|かれ}は{毎日|まいにち}{努力|どりょく}している。', 'He works hard every day in order to make his dream come true.', 'Чтобы осуществить мечту, он трудится каждый день.'],
    ['{生|い}きんがために、{必死|ひっし}で{働|はたら}いた。', 'He worked desperately, just to survive.', 'Чтобы выжить, он работал из последних сил.'],
  ], [
    ['{試合|しあい}に{勝|か}た＿＿、{選手|せんしゅ}たちは{厳|きび}しい{練習|れんしゅう}に{耐|た}えた。', ['んがため', 'ゆえ', 'かたがた', 'がてら'], 'The players endured hard training in order to win the match.', 'Чтобы выиграть матч, спортсмены выдержали тяжёлые тренировки.'],
    ['{真実|しんじつ}を{知|し}ら＿＿、{彼|かれ}は{調査|ちょうさ}を{続|つづ}けた。', ['んがため', 'こととて', 'かたわら', 'だに'], 'He kept investigating in order to learn the truth.', 'Чтобы узнать правду, он продолжал расследование.'],
    ['{家族|かぞく}を{守|まも}ら＿＿の{決断|けつだん}だった。', ['んがため', 'ゆえ', 'がてら', 'かたがた'], 'It was a decision made to protect his family.', 'Это решение было принято ради защиты семьи.'],
  ]),
  p('o-oshite', '〜を{押|お}して', ['in spite of (illness, objections) - pushing through', 'несмотря на (болезнь, возражения) — превозмогая'], [
    ['Noun + を押して: you do it anyway, pushing through what stands in the way (病気を押して出席する - attend in spite of illness).', 'Сущ. + を押して: делаешь всё равно, превозмогая помеху (病気を押して出席する — прийти, несмотря на болезнь).'],
    ['Only a few nouns: 病気, 痛み, 反対, 無理, 悪天候. It says you knew it would be hard.', 'Существительных немного: 病気, 痛み, 反対, 無理, 悪天候. Подчёркивает, что было понятно, как это трудно.'],
  ], [
    ['{社長|しゃちょう}は{病気|びょうき}を{押|お}して、{会議|かいぎ}に{出席|しゅっせき}した。', 'The company president attended the meeting in spite of being ill.', 'Президент компании пришёл на совещание, несмотря на болезнь.'],
    ['{家族|かぞく}の{反対|はんたい}を{押|お}して、{彼女|かのじょ}は{留学|りゅうがく}した。', 'She went to study abroad in spite of her family\'s objections.', 'Несмотря на возражения семьи, она уехала учиться за границу.'],
  ], [
    ['{選手|せんしゅ}は{足|あし}の{痛|いた}み＿＿、{最後|さいご}まで{走|はし}った。', ['を押して', 'にかこつけて', 'かたがた', 'がてら'], 'The runner ran to the end in spite of the pain in his leg.', 'Бегун добежал до конца, превозмогая боль в ноге.'],
    ['{周囲|しゅうい}の{反対|はんたい}＿＿、{二人|ふたり}は{結婚|けっこん}した。', ['を押して', 'にひきかえ', 'がてら', 'かたわら'], 'The two married in spite of everyone\'s objections.', 'Несмотря на возражения окружающих, они поженились.'],
    ['{悪天候|あくてんこう}＿＿、{船|ふね}は{出航|しゅっこう}した。', ['を押して', 'がてら', 'かたがた', 'の至り'], 'The ship set sail in spite of the bad weather.', 'Несмотря на непогоду, корабль вышел в море.'],
  ]),
  // all the way to, beyond, unlike, even more than
  p('ni-itaru-made', '〜に{至|いた}るまで', ['down to; right up to (even the smallest)', 'вплоть до; даже'], [
    ['Noun + に至るまで: the range reaches all the way to something you might not expect (子どもからお年寄りに至るまで - from children right up to the elderly).', 'Сущ. + に至るまで: охват доходит до того, чего можно не ожидать (子どもからお年寄りに至るまで — от детей до стариков).'],
    ['Often with から: AからBに至るまで. It stresses how far it goes - a formal まで.', 'Часто с から: AからBに至るまで. Подчёркивает, как далеко простирается, — официальное まで.'],
  ], [
    ['この{店|みせ}は、{食器|しょっき}から{家具|かぐ}に{至|いた}るまで、{何|なん}でもそろう。', 'This shop has everything, from tableware right up to furniture.', 'В этом магазине есть всё — от посуды до мебели.'],
    ['{彼|かれ}は{服装|ふくそう}から{話|はな}し{方|かた}に{至|いた}るまで、{父親|ちちおや}にそっくりだ。', 'From the way he dresses down to the way he talks, he\'s just like his father.', 'От манеры одеваться до манеры говорить — он вылитый отец.'],
  ], [
    ['この{祭|まつ}りは、{子|こ}どもからお{年寄|としよ}り＿＿、{町|まち}の{皆|みな}が{楽|たの}しみにしている。', ['に至るまで', 'にひきかえ', 'にかこつけて', 'を押して'], 'Everyone in town, from children right up to the elderly, looks forward to this festival.', 'Этот праздник ждут все жители города — от детей до стариков.'],
    ['{細|こま}かいところ＿＿、よく{調|しら}べてある。', ['に至るまで', 'にもまして', 'にかこつけて', 'かたがた'], 'It has been researched well, right down to the small details.', 'Всё тщательно изучено, вплоть до мелочей.'],
    ['{事件|じけん}の{原因|げんいん}から{結果|けっか}＿＿、{詳|くわ}しく{説明|せつめい}された。', ['に至るまで', 'にひきかえ', 'を押して', 'がてら'], 'Everything about the incident, from its causes to its results, was explained in detail.', 'Всё о происшествии — от причин до последствий — объяснили подробно.'],
  ]),
  p('ni-todomarazu', '〜にとどまらず', ['not only; not limited to (it reaches further)', 'не ограничиваясь; не только'], [
    ['Noun + にとどまらず: it doesn\'t stop at that, it spreads wider (国内にとどまらず、海外でも - not just in this country, abroad too).', 'Сущ. + にとどまらず: не останавливается на этом, а распространяется шире (国内にとどまらず、海外でも — не только внутри страны, но и за рубежом).'],
    ['A formal だけでなく about how far something reaches; the second half often has も or まで.', 'Официальное だけでなく — о том, как далеко что-то распространяется; во второй части часто も или まで.'],
  ], [
    ['その{歌手|かしゅ}の{人気|にんき}は、{日本|にほん}にとどまらず、アジア{全体|ぜんたい}に{広|ひろ}がっている。', 'The singer\'s popularity has spread beyond Japan to all of Asia.', 'Популярность этого певца не ограничилась Японией и распространилась на всю Азию.'],
    ['{被害|ひがい}は{一|ひと}つの{町|まち}にとどまらず、{県全体|けんぜんたい}に{及|およ}んだ。', 'The damage was not limited to one town; it reached the whole prefecture.', 'Ущерб не ограничился одним городом и затронул всю префектуру.'],
  ], [
    ['{彼|かれ}の{研究|けんきゅう}は{医学|いがく}＿＿、{多|おお}くの{分野|ぶんや}に{影響|えいきょう}を{与|あた}えた。', ['にとどまらず', 'にかこつけて', 'を押して', 'がてら'], 'His research influenced many fields, not only medicine.', 'Его исследования повлияли не только на медицину, но и на многие другие области.'],
    ['{環境問題|かんきょうもんだい}は、{一国|いっこく}＿＿{世界全体|せかいぜんたい}の{問題|もんだい}だ。', ['にとどまらず', 'かたがた', 'がてら', 'こととて'], 'Environmental problems are not one country\'s problem but the whole world\'s.', 'Экологические проблемы — это проблемы не одной страны, а всего мира.'],
    ['この{習慣|しゅうかん}は、{若者|わかもの}＿＿{高齢者|こうれいしゃ}にも{広|ひろ}まっている。', ['にとどまらず', 'にかこつけて', 'を押して', 'の至り'], 'This habit has spread not only among the young but to older people too.', 'Эта привычка распространилась не только среди молодёжи, но и среди пожилых.'],
  ]),
  p('ni-hikikae', '〜にひきかえ', ['in contrast to; unlike', 'в отличие от; по сравнению с'], [
    ['Noun (or plain form + の) + にひきかえ: two things set side by side as opposites, usually one good, one bad (兄にひきかえ、弟は - unlike his older brother, the younger one…).', 'Сущ. (или простая форма + の) + にひきかえ: две вещи как противоположности, обычно одна хорошая, другая плохая (兄にひきかえ、弟は — в отличие от старшего брата, младший…).'],
    ['It carries a feeling - surprise or criticism. A plain comparison is に比べて.', 'Несёт эмоцию — удивление или упрёк. Нейтральное сравнение — に比べて.'],
  ], [
    ['{去年|きょねん}にひきかえ、{今年|ことし}の{夏|なつ}はずいぶん{涼|すず}しい。', 'Unlike last year, this summer is much cooler.', 'В отличие от прошлого года, этим летом заметно прохладнее.'],
    ['{真面目|まじめ}な{姉|あね}にひきかえ、{妹|いもうと}は{遊|あそ}んでばかりいる。', 'Unlike her serious older sister, the younger one does nothing but play.', 'В отличие от серьёзной старшей сестры, младшая только и делает, что развлекается.'],
  ], [
    ['{前|まえ}の{社長|しゃちょう}＿＿、{今度|こんど}の{社長|しゃちょう}はとても{優|やさ}しい。', ['にひきかえ', 'にとどまらず', 'に至るまで', 'を押して'], 'Unlike the previous president, the new one is very kind.', 'В отличие от прежнего президента, новый очень добрый.'],
    ['よく{働|はたら}く{妻|つま}＿＿、{夫|おっと}は{何|なに}もしない。', ['にひきかえ', 'にかこつけて', 'がてら', 'かたがた'], 'Unlike his hard-working wife, the husband does nothing.', 'В отличие от трудолюбивой жены, муж ничего не делает.'],
    ['{都会|とかい}の{便利|べんり}さ＿＿、{田舎|いなか}は{店|みせ}が{少|すく}ない。', ['にひきかえ', 'に至るまで', 'にとどまらず', 'こととて'], 'Unlike the convenience of the city, the countryside has few shops.', 'В отличие от удобного города, в деревне мало магазинов.'],
  ]),
  p('ni-mo-mashite', '〜にもまして', ['even more than; above all', 'даже больше, чем; более всего'], [
    ['Noun + にもまして: even more than that - which was already a lot (去年にもまして暑い - even hotter than last year).', 'Сущ. + にもまして: даже больше, чем это, — а этого и так было немало (去年にもまして暑い — ещё жарче, чем в прошлом году).'],
    ['With a question word, "more than anything": 何にもまして, 誰にもまして, いつにもまして (more than ever).', 'С вопросительным словом — «больше всего»: 何にもまして, 誰にもまして, いつにもまして (как никогда).'],
  ], [
    ['{今年|ことし}の{冬|ふゆ}は、{去年|きょねん}にもまして{寒|さむ}い。', 'This winter is even colder than last year\'s.', 'Эта зима ещё холоднее прошлогодней.'],
    ['{何|なに}にもまして{大切|たいせつ}なのは、{健康|けんこう}だ。', 'What matters more than anything is health.', 'Важнее всего — здоровье.'],
  ], [
    ['{今年|ことし}の{夏|なつ}は、{暑|あつ}かった{去年|きょねん}＿＿{暑|あつ}い。', ['にもまして', 'にひきかえ', 'に至るまで', 'にかこつけて'], 'This summer is even hotter than last year, which was hot enough.', 'Это лето ещё жарче прошлого, а оно и так было жарким.'],
    ['{何|なに}＿＿{嬉|うれ}しかったのは、{家族|かぞく}が{喜|よろこ}んでくれたことだ。', ['にもまして', 'にひきかえ', 'にとどまらず', 'かたがた'], 'What made me happier than anything was that my family was pleased.', 'Больше всего меня обрадовало то, что семья была довольна.'],
    ['{試験|しけん}が{近|ちか}づいて、{弟|おとうと}はいつ＿＿{真剣|しんけん}に{勉強|べんきょう}している。', ['にもまして', 'にひきかえ', 'に至るまで', 'かたがた'], 'With the exam coming up, my brother is studying more seriously than ever.', 'Экзамен близко, и брат занимается серьёзнее, чем когда-либо.'],
  ]),
  // just when I thought, a tendency, the height of, even to think of
  p('ka-to-omoikiya', '〜かと{思|おも}いきや', ['just when I thought …, (in fact) …', 'думал было, что …, а оказалось …'], [
    ['Plain form + かと思いきや: what you expected, then the surprise that came instead (晴れるかと思いきや、雨が降ってきた).', 'Простая форма + かと思いきや: то, чего ожидал, а затем неожиданность (晴れるかと思いきや、雨が降ってきた).'],
    ['The second half is always the unexpected result. Mostly written, a little playful.', 'Вторая половина — всегда неожиданный результат. В основном письменно, немного шутливо.'],
  ], [
    ['{晴|は}れるかと{思|おも}いきや、{急|きゅう}に{雨|あめ}が{降|ふ}ってきた。', 'Just when I thought it would clear up, it suddenly started to rain.', 'Думал, прояснится, а тут вдруг пошёл дождь.'],
    ['{簡単|かんたん}な{試験|しけん}かと{思|おも}いきや、{最後|さいご}の{問題|もんだい}がとても{難|むずか}しかった。', 'I thought it would be an easy test, but the last question was really hard.', 'Думал, экзамен будет лёгким, а последний вопрос оказался очень трудным.'],
  ], [
    ['{彼|かれ}は{怒|おこ}る＿＿、{笑|わら}って{許|ゆる}してくれた。', ['かと思いきや', 'がてら', 'かたわら', 'ゆえに'], 'I thought he would get angry, but he laughed and forgave me.', 'Я думал, он рассердится, а он рассмеялся и простил меня.'],
    ['もう{終|お}わった＿＿、まだ{半分|はんぶん}も{残|のこ}っていた。', ['かと思いきや', 'こととて', 'にひきかえ', 'がてら'], 'I thought it was all done, but half of it was still left.', 'Думал, уже всё, а оказалось, осталась ещё половина.'],
    ['{高|たか}い{店|みせ}＿＿、{意外|いがい}に{安|やす}かった。', ['かと思いきや', 'ゆえ', 'にとどまらず', 'かたがた'], 'I thought it was an expensive restaurant, but it was surprisingly cheap.', 'Думал, ресторан дорогой, а он оказался неожиданно дешёвым.'],
  ]),
  p('kirai-ga-aru', '〜きらいがある', ['tends to (a bad habit)', 'имеет склонность (к плохому)'], [
    ['Dictionary form or ない-form (or noun + の) + きらいがある: someone tends to do something, and it is not a good thing (大げさに言うきらいがある - tends to exaggerate).', 'Словарная форма или форма на ない (или сущ. + の) + きらいがある: кто-то склонен делать что-то, и это нехорошо (大げさに言うきらいがある — склонен преувеличивать).'],
    ['A critical judgement, written or formal, often with どうも or 少し. Never for good habits.', 'Критическая оценка, письменная или официальная, часто с どうも или 少し. О хороших привычках так не говорят.'],
  ], [
    ['{彼|かれ}は{何|なん}でも{一人|ひとり}で{決|き}めてしまうきらいがある。', 'He has a tendency to decide everything on his own.', 'У него есть склонность всё решать в одиночку.'],
    ['{最近|さいきん}の{若者|わかもの}は、{本|ほん}を{読|よ}まないきらいがある。', 'Young people these days tend not to read books.', 'Нынешняя молодёжь склонна не читать книг.'],
  ], [
    ['{部長|ぶちょう}は{人|ひと}の{話|はなし}を{最後|さいご}まで{聞|き}かない＿＿。', ['きらいがある', 'に至るまで', 'かたがた', 'にもまして'], 'The department head tends not to hear people out.', 'Начальник отдела склонен не дослушивать людей до конца.'],
    ['{彼女|かのじょ}は{物事|ものごと}を{悪|わる}く{考|かんが}えすぎる＿＿。', ['きらいがある', 'こととて', 'にひきかえ', 'がてら'], 'She tends to take too dark a view of things.', 'Она склонна видеть всё в чёрном цвете.'],
    ['あの{政治家|せいじか}は、{約束|やくそく}を{軽|かる}く{考|かんが}える＿＿。', ['きらいがある', 'の至りだ', 'だにしない', 'にとどまらず'], 'That politician tends to treat promises lightly.', 'Этот политик склонен легкомысленно относиться к обещаниям.'],
  ]),
  p('no-itari', '〜の{至|いた}り', ['the height of; utterly (formal feelings)', 'верх (чего-то); крайне (книжн.)'], [
    ['A few set nouns + の至りだ: the feeling or state at its highest (光栄の至りです - it is the greatest honour, 感激の至り - deeply moved).', 'Несколько устойчивых сущ. + の至りだ: чувство или состояние в высшей степени (光栄の至りです — это величайшая честь, 感激の至り — глубоко тронут).'],
    ['Also 若気の至り - "the folly of youth", for something foolish done when young. Very formal: speeches and letters.', 'А также 若気の至り — «по молодости и глупости», о глупости, сделанной в юности. Очень официально: речи и письма.'],
  ], [
    ['このような{賞|しょう}をいただき、{光栄|こうえい}の{至|いた}りです。', 'Receiving such an award is the greatest honour.', 'Получить такую награду — величайшая честь.'],
    ['あの{頃|ころ}の{失敗|しっぱい}は、{若気|わかげ}の{至|いた}りだった。', 'The mistakes of those days were the folly of youth.', 'Те ошибки были по молодости и глупости.'],
  ], [
    ['{皆様|みなさま}にお{会|あ}いでき、{感激|かんげき}＿＿です。', ['の至り', 'のきらい', 'にひきかえ', 'ゆえ'], 'Meeting you all moves me beyond words.', 'Встреча с вами меня безмерно трогает.'],
    ['{若|わか}い{頃|ころ}に{髪|かみ}を{金色|きんいろ}に{染|そ}めたのは、{若気|わかげ}＿＿だ。', ['の至り', 'のかたわら', 'のこととて', 'のがてら'], 'Dyeing my hair gold when I was young was just the folly of youth.', 'Покрасить волосы в золотой в юности — это было по молодости и глупости.'],
    ['このような{立派|りっぱ}な{会|かい}でお{話|はなし}できるのは、{光栄|こうえい}＿＿です。', ['の至り', 'ゆえ', 'のきらい', 'かたがた'], 'Being able to speak at such a fine gathering is the greatest honour.', 'Выступить на таком прекрасном собрании — величайшая честь.'],
  ]),
  p('dani', '〜だに', ['even (just to think of it); not even', 'даже (только подумать); даже не'], [
    ['考える, 想像する, 聞く, 思い出す (dictionary form) + だに: even just thinking of it or hearing it (想像するだに恐ろしい - terrifying even to imagine).', '考える, 想像する, 聞く, 思い出す (словарная форма) + だに: даже только подумать или услышать (想像するだに恐ろしい — страшно даже представить).'],
    ['Noun + だに + a negative: not even that (夢にだに思わなかった - never even dreamed of it, 微動だにしない - doesn\'t move an inch). Old and written.', 'Сущ. + だに + отрицание: даже этого нет (夢にだに思わなかった — и во сне не снилось, 微動だにしない — не шелохнётся). Старинно, письменно.'],
  ], [
    ['{事故|じこ}のことは、{思|おも}い{出|だ}すだに{恐|おそ}ろしい。', 'The accident is frightening even to remember.', 'Об аварии даже вспоминать страшно.'],
    ['{兵士|へいし}たちは{微動|びどう}だにしなかった。', 'The soldiers didn\'t move an inch.', 'Солдаты не шелохнулись.'],
  ], [
    ['{地球|ちきゅう}の{水|みず}がなくなるなんて、{考|かんが}える＿＿{恐|おそ}ろしい。', ['だに', 'がてら', 'かたわら', 'かたがた'], 'The earth running out of water - it\'s frightening even to think about.', 'Что на Земле закончится вода — страшно даже подумать.'],
    ['こんな{結果|けっか}になるとは、{夢|ゆめ}に＿＿{思|おも}わなかった。', ['だに', 'がてら', 'の至り', 'かたがた'], 'I never even dreamed it would turn out like this.', 'И во сне не снилось, что всё так обернётся.'],
    ['{彼|かれ}は{先生|せんせい}に{叱|しか}られても、{微動|びどう}＿＿しなかった。', ['だに', 'の至り', 'ゆえ', 'がてら'], 'Even when the teacher scolded him, he didn\'t move a muscle.', 'Даже когда учитель его отругал, он и бровью не повёл.'],
  ]),
];
