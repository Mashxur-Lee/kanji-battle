// 0.9.9.9.9.9 (round 6, the owner: "i still dont see grammars for kagiri, and many other more that are common in N2, N3 and
// other levels"): JLPT N2 grammar, part four — more of the points the test asks often (see grammar-n5b.ts for the form).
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

export const N2D: GrammarPoint[] = [
  // on the other hand, more and more, on top of, starting with
  p('hanmen', '〜{反面|はんめん}', ['on the other hand; while', 'с другой стороны; зато'], [
    ['Plain form (な-adjectives with な, nouns with である) + 反面: one thing has two sides (便利な反面 - convenient, but…).', 'Простая форма (на-прил. с な, сущ. с である) + 反面: у одного и того же две стороны (便利な反面 — удобно, но…).'],
    ['Both halves are about the same thing. For two different things, use 一方.', 'Обе части — об одном и том же. Для двух разных вещей — 一方.'],
  ], [
    ['{都会|とかい}の{生活|せいかつ}は{便利|べんり}な{反面|はんめん}、ストレスも{多|おお}い。', 'City life is convenient, but on the other hand it\'s stressful.', 'Жизнь в городе удобна, но и стресса в ней много.'],
    ['この{仕事|しごと}は{大変|たいへん}な{反面|はんめん}、やりがいがある。', 'This job is hard, but it\'s rewarding.', 'Эта работа тяжёлая, зато приносит удовлетворение.'],
  ], [
    ['インターネットは{便利|べんり}な＿＿、{危険|きけん}もある。', ['反面', 'うえに', 'からには', 'ことに'], 'The internet is convenient, but it has its dangers too.', 'Интернет удобен, но в нём есть и опасности.'],
    ['{一人暮|ひとりぐ}らしは{自由|じゆう}な＿＿、{寂|さび}しいこともある。', ['反面', 'あげく', 'ついでに', 'とおり'], 'Living alone is free, but it can be lonely too.', 'Жить одному — свобода, но иногда бывает одиноко.'],
    ['{彼|かれ}は{厳|きび}しい＿＿、{優|やさ}しいところもある。', ['反面', 'ことか', 'ものか', 'ほどに'], 'He is strict, but he has a kind side too.', 'Он строгий, но есть в нём и доброта.'],
  ]),
  p('ippou-da', '〜{一方|いっぽう}だ', ['keeps on (more and more)', 'всё больше и больше; только (растёт)'], [
    ['Dictionary form of a verb of change + 一方だ: it keeps going one way, usually a bad way (増える一方だ - just keeps increasing).', 'Словарная форма глагола изменения + 一方だ: идёт только в одну сторону, обычно плохую (増える一方だ — только растёт).'],
    ['The verbs are of change: 増える, 減る, 悪くなる, 上がる. Not the same as 一方(で), "while, on the other hand".', 'Глаголы изменения: 増える, 減る, 悪くなる, 上がる. Не путать с 一方(で) — «с другой стороны».'],
  ], [
    ['{物価|ぶっか}は{上|あ}がる{一方|いっぽう}だ。', 'Prices just keep going up.', 'Цены только растут.'],
    ['{彼|かれ}の{病気|びょうき}は{悪|わる}くなる{一方|いっぽう}だった。', 'His illness just kept getting worse.', 'Его болезнь всё ухудшалась.'],
  ], [
    ['{若者|わかもの}が{都会|とかい}へ{出|で}ていくので、この{町|まち}の{人口|じんこう}は{減|へ}る＿＿。', ['一方だ', 'ものか', 'ことか', 'ばかりか'], 'Young people keep leaving for the city, so this town\'s population just keeps falling.', 'Молодёжь уезжает в города, и население этого городка всё сокращается.'],
    ['{仕事|しごと}が{忙|いそが}しくて、ストレスはたまる＿＿。', ['一方だ', 'ことはない', 'わけがない', 'ものか'], 'Work is so busy that the stress just keeps building.', 'Работы так много, что стресс всё копится.'],
    ['{円安|えんやす}で、{輸入品|ゆにゅうひん}の{値段|ねだん}は{上|あ}がる＿＿。', ['一方だ', 'ことはない', 'どころではない', 'ものか'], 'With the weak yen, the price of imports just keeps rising.', 'Из-за слабой иены цены на импорт всё растут.'],
  ]),
  p('ni-kuwaete', '〜に{加|くわ}えて', ['in addition to; on top of', 'вдобавок к; помимо'], [
    ['Noun + に加えて: on top of A, B as well (雨に加えて風も - wind as well as rain).', 'Сущ. + に加えて: к А добавляется ещё Б (雨に加えて風も — к дождю ещё и ветер).'],
    ['B usually takes も. It is written and formal; in speech, それに or 〜だけでなく.', 'Б обычно с も. Книжное и официальное; в разговоре — それに или 〜だけでなく.'],
  ], [
    ['{大雨|おおあめ}に{加|くわ}えて、{強|つよ}い{風|かぜ}も{吹|ふ}いてきた。', 'On top of the heavy rain, a strong wind began to blow.', 'К ливню добавился ещё и сильный ветер.'],
    ['この{仕事|しごと}は{英語|えいご}に{加|くわ}えて、{中国語|ちゅうごくご}も{必要|ひつよう}だ。', 'This job needs Chinese as well as English.', 'Для этой работы помимо английского нужен ещё и китайский.'],
  ], [
    ['{試験|しけん}には{筆記|ひっき}＿＿、{面接|めんせつ}もある。', ['に加えて', 'に比べて', 'に反して', 'に沿って'], 'The exam has an interview as well as the written part.', 'На экзамене помимо письменной части есть ещё собеседование.'],
    ['{熱|ねつ}＿＿、{咳|せき}も{出|で}てきた。', ['に加えて', 'にとって', 'に対して', 'について'], 'On top of the fever, I started coughing too.', 'К температуре добавился ещё и кашель.'],
    ['{家賃|やちん}＿＿、{電気代|でんきだい}も{上|あ}がった。', ['に加えて', 'にわたって', 'に基づいて', 'にかけては'], 'The electricity went up as well as the rent.', 'Помимо квартплаты подорожало и электричество.'],
  ]),
  p('o-hajime', '〜をはじめ(として)', ['starting with; … and others', 'начиная с; в том числе'], [
    ['Noun + をはじめ(として): the main example first, then the whole group (社長をはじめ社員全員 - the president and all the staff).', 'Сущ. + をはじめ(として): главный пример, затем вся группа (社長をはじめ社員全員 — президент и все сотрудники).'],
    ['The second half names the group (みんな, 多くの〜, 〜など). It is not a first step in time - that is 〜をきっかけに or 〜を皮切りに.', 'Вторая часть называет группу (みんな, 多くの〜, 〜など). Это не первый шаг во времени — для этого 〜をきっかけに или 〜を皮切りに.'],
  ], [
    ['{社長|しゃちょう}をはじめ、{社員|しゃいん}{全員|ぜんいん}が{会議|かいぎ}に{出|で}た。', 'Everyone from the president down attended the meeting.', 'На совещании были все — начиная с президента.'],
    ['{京都|きょうと}には{金閣寺|きんかくじ}をはじめとして、{有名|ゆうめい}なお{寺|てら}がたくさんある。', 'Kyoto has many famous temples, Kinkakuji among them.', 'В Киото много знаменитых храмов, в том числе Кинкакудзи.'],
  ], [
    ['{母|はは}＿＿、{家族|かぞく}みんなが{喜|よろこ}んでくれた。', ['をはじめ', 'をこめて', 'をめぐって', 'をよそに'], 'My whole family was happy for me, my mother most of all.', 'Обрадовалась вся семья, и в первую очередь мама.'],
    ['この{店|みせ}では、ラーメン＿＿いろいろな{料理|りょうり}が{食|た}べられる。', ['をはじめ', 'を問わず', 'を通じて', 'をこめて'], 'At this shop you can eat all sorts of dishes, ramen to start with.', 'В этом заведении можно поесть самые разные блюда, начиная с рамэна.'],
    ['{日本|にほん}には{富士山|ふじさん}＿＿、{美|うつく}しい{山|やま}が{多|おお}い。', ['をはじめ', 'について', 'のくせに', 'までに'], 'Japan has many beautiful mountains, Mt Fuji first among them.', 'В Японии много красивых гор, и первая среди них — Фудзи.'],
  ]),
  // regardless, leaving aside, even if
  p('o-towazu', '〜を{問|と}わず', ['regardless of; no matter', 'независимо от; вне зависимости'], [
    ['Noun + を問わず: it doesn\'t matter which (年齢を問わず - whatever your age).', 'Сущ. + を問わず: неважно, какой (年齢を問わず — независимо от возраста).'],
    ['Often with pairs of opposites: 男女を問わず, 昼夜を問わず, 経験の有無を問わず. Close to 〜にかかわらず.', 'Часто с парами противоположностей: 男女を問わず, 昼夜を問わず, 経験の有無を問わず. Близко к 〜にかかわらず.'],
  ], [
    ['このスポーツは{年齢|ねんれい}を{問|と}わず、{誰|だれ}でも{楽|たの}しめる。', 'Anyone can enjoy this sport, whatever their age.', 'Этим спортом может заниматься любой, независимо от возраста.'],
    ['この{店|みせ}は{昼夜|ちゅうや}を{問|と}わず{開|あ}いている。', 'This shop is open day and night.', 'Этот магазин открыт круглые сутки.'],
  ], [
    ['{経験|けいけん}の{有無|うむ}＿＿、{誰|だれ}でも{応募|おうぼ}できます。', ['を問わず', 'をはじめ', 'をこめて', 'をきっかけに'], 'Anyone can apply, with or without experience.', 'Подать заявку может любой, независимо от опыта.'],
    ['この{歌|うた}は{男女|だんじょ}＿＿{人気|にんき}がある。', ['を問わず', 'に加えて', 'をめぐって', 'にわたって'], 'This song is popular with men and women alike.', 'Эта песня популярна и у мужчин, и у женщин.'],
    ['この{大会|たいかい}には、{国籍|こくせき}＿＿{参加|さんか}できる。', ['を問わず', 'に反して', 'に沿って', 'をこめて'], 'Anyone can take part in this competition, whatever their nationality.', 'В этом турнире могут участвовать люди любого гражданства.'],
  ]),
  p('wa-tomokaku', '〜はともかく(として)', ['leaving aside; never mind', 'не говоря о; оставим в стороне'], [
    ['Noun + はともかく: A is put aside for now; B is what matters here (味はともかく、量が多い - never mind the taste, there\'s plenty).', 'Сущ. + はともかく: А пока оставим, важно здесь Б (味はともかく、量が多い — вкус ладно, зато много).'],
    ['Not the same as 〜はもちろん, "A of course, and B too": ともかく sets A aside.', 'Не путать с 〜はもちろん («А само собой, и Б тоже»): ともかく откладывает А.'],
  ], [
    ['{見|み}た{目|め}はともかく、{味|あじ}はいい。', 'Never mind the looks - it tastes good.', 'Вид пусть такой себе, зато вкусно.'],
    ['{結果|けっか}はともかくとして、よく{頑張|がんば}った。', 'Whatever the result, you did your best.', 'Каков бы ни был результат, ты отлично постарался.'],
  ], [
    ['{値段|ねだん}＿＿、デザインがとてもいい。', ['はともかく', 'はもちろん', 'をこめて', 'にとって'], 'Price aside, the design is really good.', 'Цена ценой, но дизайн отличный.'],
    ['{冗談|じょうだん}＿＿、{本当|ほんとう}にどうするつもりなの？', ['はともかく', 'に加えて', 'をはじめ', 'に応じて'], 'Joking aside, what are you really going to do?', 'Шутки в сторону, что ты на самом деле собираешься делать?'],
    ['{他|ほか}の{人|ひと}＿＿、{私|わたし}は{反対|はんたい}だ。', ['はともかく', 'をこめて', 'にわたって', 'に沿って'], 'I don\'t know about anyone else, but I\'m against it.', 'Не знаю, как другие, а я против.'],
  ]),
  p('ni-shiro', '〜にしろ・〜にせよ・〜にしても', ['even if; whether … or', 'даже если; будь то … или'], [
    ['Plain form or noun + にしろ / にせよ / にしても: even if that is so, what follows still holds (行くにしろ - even if you go).', 'Простая форма или сущ. + にしろ / にせよ / にしても: даже если так, следующее всё равно верно (行くにしろ — даже если пойдёшь).'],
    ['Said twice, it gives two choices: 行くにしろ行かないにしろ - whether you go or not.', 'Повторённое дважды — два варианта: 行くにしろ行かないにしろ — пойдёшь или нет.'],
  ], [
    ['{行|い}くにしろ{行|い}かないにしろ、{早|はや}めに{連絡|れんらく}してください。', 'Whether you go or not, let me know early.', 'Пойдёте или нет — сообщите заранее.'],
    ['どんな{理由|りゆう}があったにせよ、{嘘|うそ}はよくない。', 'Whatever the reason, lying is wrong.', 'Какая бы ни была причина, лгать нехорошо.'],
  ], [
    ['{忙|いそが}しい＿＿、{電話|でんわ}ぐらいできるでしょう。', ['にしても', 'からこそ', 'からには', 'ばかりに'], 'Even if you\'re busy, you can at least call.', 'Даже если занят, уж позвонить-то можно.'],
    ['どちらを{選|えら}ぶ＿＿、{後悔|こうかい}はしないでください。', ['にせよ', 'ために', 'までに', 'うちに'], 'Whichever you choose, don\'t have regrets.', 'Что бы вы ни выбрали, не жалейте.'],
    ['{冗談|じょうだん}＿＿、そんなことを{言|い}ってはいけない。', ['にしろ', 'ばかりか', 'ついでに', 'までに'], 'Even as a joke, you mustn\'t say that.', 'Даже в шутку такого говорить нельзя.'],
  ]),
  // if only, hard to, could, as if
  p('mono-nara', '〜ものなら', ['if (only) I could; if you dare', 'если бы только можно было; попробуй только'], [
    ['Potential form + ものなら: a wish for something hard (できるものなら - if only I could). 〜たい often follows.', 'Потенциальная форма + ものなら: желание чего-то трудного (できるものなら — если бы только можно было). Часто дальше 〜たい.'],
    ['Volitional form + ものなら: if you dared to, something bad would follow (遅刻しようものなら、怒られる).', 'Волевая форма + ものなら: если только посмеешь — будет плохо (遅刻しようものなら、怒られる).'],
  ], [
    ['できるものなら、{子|こ}どもの{頃|ころ}に{戻|もど}りたい。', 'If only I could, I\'d go back to my childhood.', 'Если бы только можно было, я бы вернулся в детство.'],
    ['{彼|かれ}に{本当|ほんとう}のことを{言|い}おうものなら、{大変|たいへん}なことになる。', 'If you dared tell him the truth, there\'d be real trouble.', 'Попробуй только сказать ему правду — будет беда.'],
  ], [
    ['{行|い}ける＿＿、{今|いま}すぐ{行|い}きたい。', ['ものなら', 'ものの', 'ものか', 'ものだ'], 'If only I could go, I\'d go right now.', 'Если бы только можно было, я бы пошёл прямо сейчас.'],
    ['{授業中|じゅぎょうちゅう}にスマホを{使|つか}おう＿＿、すぐ{取|と}り{上|あ}げられる。', ['ものなら', 'ものだから', 'もので', 'ものの'], 'If you dare use your phone in class, it gets taken away at once.', 'Попробуй только достать телефон на уроке — сразу отберут.'],
    ['やり{直|なお}せる＿＿、もう{一度|いちど}やり{直|なお}したい。', ['ものなら', 'ばかりか', 'くせに', 'ところで'], 'If only I could start over, I\'d do it all again.', 'Если бы можно было начать заново, я бы начал.'],
  ]),
  p('gatai', '〜がたい', ['hard to (bring yourself to)', 'трудно (решиться); невозможно'], [
    ['Verb stem + がたい: it is (almost) impossible to do, in your heart or mind (信じがたい - hard to believe).', 'Основа глагола + がたい: почти невозможно сделать — душой или умом (信じがたい — трудно поверить).'],
    ['Used with verbs of thinking and feeling: 信じる, 理解する, 許す, 忘れる, 言う. For physical difficulty, use 〜にくい.', 'С глаголами мысли и чувства: 信じる, 理解する, 許す, 忘れる, 言う. Для физической трудности — 〜にくい.'],
  ], [
    ['{彼|かれ}がそんなことをしたとは{信|しん}じがたい。', 'It\'s hard to believe he did something like that.', 'Трудно поверить, что он такое сделал.'],
    ['あの{日|ひ}のことは{忘|わす}れがたい{思|おも}い{出|で}だ。', 'That day is a memory I can never forget.', 'Тот день — незабываемое воспоминание.'],
  ], [
    ['{子|こ}どもにこんなことをするなんて、{許|ゆる}し＿＿。', ['がたい', 'やすい', 'たがる', 'ながら'], 'Doing this to a child is unforgivable.', 'Сделать такое с ребёнком — непростительно.'],
    ['{彼|かれ}の{考|かんが}え{方|かた}は{理解|りかい}し＿＿。', ['がたい', 'っぽい', 'ずに', 'ぎみ'], 'His way of thinking is hard to understand.', 'Его образ мыслей трудно понять.'],
    ['それは{何|なに}にも{代|か}え＿＿{宝物|たからもの}です。', ['がたい', 'ている', 'させる', 'られる'], 'It\'s a treasure that nothing could replace.', 'Это сокровище, которое ничем не заменить.'],
  ]),
  p('uru', '〜{得|う}る・〜{得|え}ない', ['can (possibly); cannot', 'может (быть); не может'], [
    ['Verb stem + 得る (read うる or える): it is possible, it can happen (起こり得る - could happen). The negative is always 得ない (えない).', 'Основа глагола + 得る (читается うる или える): возможно, может случиться (起こり得る — может произойти). Отрицание — всегда 得ない (えない).'],
    ['It is about possibility, not skill: for "I can swim", use the potential form (泳げる).', 'Это о возможности, а не об умении: «я умею плавать» — потенциальная форма (泳げる).'],
  ], [
    ['{大|おお}きな{地震|じしん}はいつでも{起|お}こり{得|う}る。', 'A big earthquake can happen at any time.', 'Сильное землетрясение может случиться в любой момент.'],
    ['{彼|かれ}が{犯人|はんにん}だなんて、あり{得|え}ない。', 'Him, the culprit? That\'s impossible.', 'Он — преступник? Быть такого не может.'],
  ], [
    ['それは{誰|だれ}にでも{起|お}こり＿＿ことだ。', ['得る', 'っぽい', 'ずに', 'ながら'], 'That is something that could happen to anyone.', 'Такое может случиться с кем угодно.'],
    ['{考|かんが}え＿＿{方法|ほうほう}はすべて{試|ため}した。', ['得る', 'すぎる', 'かける', 'ずに'], 'I have tried every method I could think of.', 'Я перепробовал все способы, какие только можно придумать.'],
    ['そんなことは、{絶対|ぜったい}にあり＿＿。', ['得ない', 'そうだ', 'がちだ', 'っぽい'], 'That could never happen.', 'Такого ни в коем случае не может быть.'],
  ]),
  p('ka-no-you-ni', '〜かのように', ['as if', 'как будто; словно'], [
    ['Plain form + かのように / かのようだ: as if it were so, though it isn\'t (何も知らないかのように - as if he knew nothing).', 'Простая форма + かのように / かのようだ: будто бы так, хотя это не так (何も知らないかのように — будто ничего не знает).'],
    ['A noun or な-adjective takes である (夢であるかのよう). It is more written than みたいに.', 'Сущ. и на-прилагательное берут である (夢であるかのよう). Книжнее, чем みたいに.'],
  ], [
    ['{彼|かれ}は{何|なに}も{知|し}らないかのように{笑|わら}っていた。', 'He was smiling as if he knew nothing.', 'Он улыбался, словно ничего не знал.'],
    ['まるで{夢|ゆめ}であるかのような{一日|いちにち}だった。', 'It was a day just like a dream.', 'Это был день, словно во сне.'],
  ], [
    ['{彼女|かのじょ}は{何|なに}もなかった＿＿{話|はな}し{続|つづ}けた。', ['かのように', 'ばかりに', 'ことに', 'ものの'], 'She went on talking as if nothing had happened.', 'Она продолжала говорить, будто ничего не случилось.'],
    ['まだ{三月|さんがつ}なのに、{夏|なつ}が{来|き}た＿＿{暑|あつ}さだ。', ['かのような', 'ことの', 'ための', 'ついでの'], 'It\'s only March, but it\'s as hot as if summer had come.', 'Ещё только март, а жара будто летом.'],
    ['{彼|かれ}はまるで{自分|じぶん}が{社長|しゃちょう}である＿＿{命令|めいれい}する。', ['かのように', 'からには', 'あまり', 'ものだから'], 'He gives orders as if he were the president.', 'Он командует, будто он директор.'],
  ]),
  // after much, to my surprise, unless, from the fact that
  p('sue-ni', '〜{末|すえ}(に)', ['after a long (struggle); in the end', 'после долгих; в итоге'], [
    ['た-form, or noun + の, + 末(に): after a long process, at last (悩んだ末に - after much agonising).', 'Форма た или сущ. + の, + 末(に): после долгого процесса, наконец (悩んだ末に — после долгих раздумий).'],
    ['The first half takes effort or time (考える, 迷う, 話し合い, 苦労); the result can be good or bad. Close to 〜あげく (N1), which is usually bad.', 'Первая часть требует усилий или времени (考える, 迷う, 話し合い, 苦労); итог может быть любым. Близко к 〜あげく (N1), где итог обычно плохой.'],
  ], [
    ['{何度|なんど}も{話|はな}し{合|あ}った{末|すえ}に、{計画|けいかく}は{中止|ちゅうし}になった。', 'After talking it over again and again, the plan was dropped.', 'После долгих обсуждений план отменили.'],
    ['{長|なが}い{苦労|くろう}の{末|すえ}、{彼|かれ}はついに{成功|せいこう}した。', 'After long hardship, he finally succeeded.', 'После долгих трудов он наконец добился успеха.'],
  ], [
    ['{迷|まよ}った＿＿、{赤|あか}いほうを{買|か}った。', ['末に', 'うちに', 'たびに', 'ついでに'], 'After a lot of dithering, I bought the red one.', 'После долгих колебаний я купил красный.'],
    ['{三時間|さんじかん}の{話|はな}し{合|あ}いの＿＿、やっと{結論|けつろん}が{出|で}た。', ['末', 'まま', 'こと', 'ほど'], 'After three hours of discussion, a conclusion was finally reached.', 'После трёх часов обсуждения наконец пришли к выводу.'],
    ['よく{考|かんが}えた＿＿、{会社|かいしゃ}を{辞|や}めることにした。', ['末に', 'うちに', 'までに', 'ごとに'], 'After thinking it through, I decided to leave the company.', 'Хорошо всё обдумав, я решил уволиться.'],
  ]),
  p('koto-ni', '〜ことに', ['to my (surprise, joy…)', 'к (моему) удивлению, радости…'], [
    ['A word of feeling + ことに: says how you feel about what follows (驚いたことに - to my surprise).', 'Слово чувства + ことに: как вы относитесь к тому, что дальше (驚いたことに — к моему удивлению).'],
    ['An い-adjective, a た-form or a な-adjective with な comes before it: うれしいことに, 驚いたことに, 残念なことに. Written and a little formal.', 'Перед ним い-прилагательное, форма た или на-прилагательное с な: うれしいことに, 驚いたことに, 残念なことに. Книжно и чуть официально.'],
  ], [
    ['{驚|おどろ}いたことに、{彼|かれ}は{一人|ひとり}で{家|いえ}を{建|た}てた。', 'To my surprise, he built the house on his own.', 'К моему удивлению, он построил дом сам.'],
    ['{残念|ざんねん}なことに、{雨|あめ}で{花火大会|はなびたいかい}は{中止|ちゅうし}になった。', 'Sadly, the fireworks were cancelled because of the rain.', 'К сожалению, из-за дождя фейерверк отменили.'],
  ], [
    ['うれしい＿＿、{息子|むすこ}が{大学|だいがく}に{合格|ごうかく}した。', ['ことに', 'ことで', 'ことか', 'ことから'], 'To my delight, my son got into university.', 'К моей радости, сын поступил в университет.'],
    ['{不思議|ふしぎ}な＿＿、{誰|だれ}もその{音|おと}を{聞|き}いていなかった。', ['ことに', 'ことだ', 'ものか', 'くせに'], 'Strangely enough, no one had heard the sound.', 'Как ни странно, никто этого звука не слышал.'],
    ['{困|こま}った＿＿、{財布|さいふ}を{家|いえ}に{忘|わす}れてきた。', ['ことに', 'ばかりか', 'ものか', 'ことだ'], 'Annoyingly, I left my wallet at home.', 'Вот незадача — я забыл кошелёк дома.'],
  ]),
  p('nai-koto-ni-wa', '〜ないことには', ['unless; not without', 'пока не; без этого не'], [
    ['ない-form + ことには: unless A happens, B can\'t (やってみないことには分からない - you won\'t know unless you try).', 'ない-форма + ことには: пока не будет А, не будет и Б (やってみないことには分からない — не попробуешь — не узнаешь).'],
    ['The second half is always negative: 分からない, 始まらない, 決められない.', 'Вторая часть всегда отрицательная: 分からない, 始まらない, 決められない.'],
  ], [
    ['やってみないことには、{分|わ}からない。', 'You won\'t know unless you try.', 'Пока не попробуешь — не узнаешь.'],
    ['{全員|ぜんいん}が{来|こ}ないことには、{会議|かいぎ}が{始|はじ}められない。', 'We can\'t start the meeting until everyone is here.', 'Пока все не придут, совещание не начать.'],
  ], [
    ['{実際|じっさい}に{会|あ}ってみない＿＿、どんな{人|ひと}か{分|わ}からない。', ['ことには', 'ことから', 'ことに', 'ことだ'], 'You can\'t tell what someone is like until you actually meet them.', 'Пока не встретишься лично, не поймёшь, что за человек.'],
    ['お{金|かね}がない＿＿、{何|なに}も{始|はじ}まらない。', ['ことには', 'までに', 'くせに', 'がたい'], 'Without money, nothing can get started.', 'Без денег ничего не начнётся.'],
    ['この{問題|もんだい}は{社長|しゃちょう}に{聞|き}かない＿＿、{答|こた}えられない。', ['ことには', 'ばかりか', 'あまり', 'ついでに'], 'I can\'t answer this until I\'ve asked the president.', 'На этот вопрос не ответить, пока не спрошу директора.'],
  ]),
  p('koto-kara', '〜ことから', ['from the fact that; because', 'из того, что; поскольку'], [
    ['Plain form + ことから: a fact from which something is judged, or the reason for a name (形が鈴に似ていることから - because its shape is like a bell).', 'Простая форма + ことから: факт, из которого что-то заключают, или причина названия (形が鈴に似ていることから — потому что по форме похож на колокольчик).'],
    ['Nouns take である (医者であることから), な-adjectives な or である. Used in explanations and in writing.', 'Сущ. берут である (医者であることから), на-прилагательные — な или である. В объяснениях и на письме.'],
  ], [
    ['{顔|かお}が{赤|あか}いことから、{熱|ねつ}があると{分|わ}かった。', 'From his red face, I could tell he had a fever.', 'По красному лицу я понял, что у него жар.'],
    ['{道|みち}が{濡|ぬ}れていることから、{夜|よる}に{雨|あめ}が{降|ふ}ったと{分|わ}かった。', 'From the wet road, I could tell it had rained in the night.', 'По мокрой дороге было видно, что ночью шёл дождь.'],
  ], [
    ['{形|かたち}が{鈴|すず}に{似|に}ている＿＿、この{花|はな}はスズランと{呼|よ}ばれる。', ['ことから', 'ことには', 'ことに', 'ことか'], 'This flower is called suzuran (lily of the valley) because its shape is like a little bell.', 'Этот цветок называют судзуран (ландыш), потому что он похож на колокольчик.'],
    ['{電気|でんき}がついている＿＿、{誰|だれ}かが{家|いえ}にいると{思|おも}った。', ['ことから', 'ことには', 'ことだ', 'ことか'], 'The lights were on, so I thought someone was home.', 'Горел свет, поэтому я решил, что кто-то дома.'],
    ['{彼|かれ}は{医者|いしゃ}である＿＿、みんなに{頼|たよ}りにされている。', ['ことから', 'くせに', 'ついでに', 'ものか'], 'Being a doctor, he is someone everyone relies on.', 'Поскольку он врач, на него все полагаются.'],
  ]),
];
