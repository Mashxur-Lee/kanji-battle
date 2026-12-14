// 0.9.9.9.9.9 (round 7, the owner's books: "study those books and implement, edit or improve our current game"): JLPT N2
// grammar, part five — points the N2 book's grammar index teaches that the game didn't have yet (the book was the list of
// what to cover; the explanations and sentences are our own). See grammar-n5b.ts for the form.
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

export const N2E: GrammarPoint[] = [
  // such as, except, only, it's true … but
  p('to-itta', '〜といった', ['such as; like (examples of a kind)', 'такие как; вроде'], [
    ['Noun + や/と + noun + といった + noun: examples that show what kind of thing the last noun is (英語や中国語といった外国語 - foreign languages such as English and Chinese).', 'Сущ. + や/と + сущ. + といった + сущ.: примеры, показывающие, что за вещь последнее существительное (英語や中国語といった外国語 — иностранные языки, такие как английский и китайский).'],
    ['Written and formal (in talk: とか, みたいな). A noun always follows it.', 'Письменно и официально (в разговоре: とか, みたいな). После него всегда идёт существительное.'],
  ], [
    ['{東京|とうきょう}や{大阪|おおさか}といった{大|おお}きな{都市|とし}は、{家賃|やちん}が{高|たか}い。', 'Big cities like Tokyo and Osaka have high rents.', 'В больших городах, таких как Токио и Осака, дорогая аренда.'],
    ['サッカーやテニスといったスポーツが{得意|とくい}だ。', 'I\'m good at sports like soccer and tennis.', 'Мне хорошо даются такие виды спорта, как футбол и теннис.'],
  ], [
    ['すしや{天|てん}ぷら＿＿{日本料理|にほんりょうり}は、{海外|かいがい}でも{人気|にんき}だ。', ['といった', 'にとって', 'によって', 'について'], 'Japanese dishes such as sushi and tempura are popular abroad too.', 'Японские блюда, такие как суши и тэмпура, популярны и за рубежом.'],
    ['{地震|じしん}や{台風|たいふう}＿＿{災害|さいがい}に{備|そな}えておこう。', ['といった', 'に比べて', 'のわりに', 'にしては'], 'Let\'s be ready for disasters such as earthquakes and typhoons.', 'Подготовимся к бедствиям, таким как землетрясения и тайфуны.'],
    ['{犬|いぬ}や{猫|ねこ}＿＿ペットを{飼|か}っている{人|ひと}が{多|おお}い。', ['といった', 'に対して', 'にかけて', 'のくせに'], 'Many people keep pets such as dogs and cats.', 'Многие держат домашних животных — собак, кошек.'],
  ]),
  p('o-nozoite', '〜を{除|のぞ}いて', ['except; apart from', 'кроме; за исключением'], [
    ['Noun + を除いて: all the rest, but not this (日曜日を除いて - every day except Sunday). Before a noun: を除く + noun.', 'Сущ. + を除いて: всё остальное, но не это (日曜日を除いて — каждый день, кроме воскресенья). Перед существительным: を除く + сущ.'],
    ['A formal 以外: 雨の日を除いて = 雨の日以外.', 'Официальное 以外: 雨の日を除いて = 雨の日以外.'],
  ], [
    ['この{店|みせ}は、{月曜日|げつようび}を{除|のぞ}いて{毎日|まいにち}{開|あ}いている。', 'This shop is open every day except Monday.', 'Этот магазин открыт каждый день, кроме понедельника.'],
    ['{一人|ひとり}を{除|のぞ}いて、{全員|ぜんいん}が{賛成|さんせい}した。', 'Everyone agreed except one person.', 'Все, кроме одного, согласились.'],
  ], [
    ['{日曜日|にちようび}＿＿、{毎日|まいにち}{働|はたら}いています。', ['を除いて', 'をはじめ', 'をめぐって', 'をこめて'], 'I work every day except Sunday.', 'Я работаю каждый день, кроме воскресенья.'],
    ['{少|すこ}しのミス＿＿、よくできたレポートだ。', ['を除いて', 'をきっかけに', 'を通じて', 'をもとに'], 'Apart from a few mistakes, it\'s a well-done report.', 'Если не считать нескольких ошибок, доклад хороший.'],
    ['この{島|しま}には、{夏|なつ}＿＿{観光客|かんこうきゃく}がほとんど{来|こ}ない。', ['を除いて', 'を中心に', 'をこめて', 'をもとに'], 'Almost no tourists come to this island except in summer.', 'Кроме лета, туристы на этот остров почти не приезжают.'],
  ]),
  p('kiri', '〜きり・〜たきり', ['only; just / (did …) and since then nothing', 'только; всего лишь / (сделал…) и с тех пор ничего'], [
    ['Noun or a number + きり: only that (二人きり - just the two of us, 一度きり - only once). In talk: っきり.', 'Сущ. или число + きり: только это (二人きり — только вдвоём, 一度きり — лишь однажды). В разговоре: っきり.'],
    ['た-form + きり + a negative: it happened, and since then nothing more (出かけたきり帰ってこない - went out and never came back).', 'た-форма + きり + отрицание: это случилось, и с тех пор больше ничего (出かけたきり帰ってこない — ушёл и так и не вернулся).'],
  ], [
    ['{彼|かれ}とは{去年|きょねん}{一度|いちど}{会|あ}ったきりだ。', 'I\'ve met him only once, last year.', 'Я видел его всего раз, в прошлом году.'],
    ['{兄|あに}は{朝|あさ}{出|で}かけたきり、まだ{帰|かえ}ってこない。', 'My brother went out this morning and still hasn\'t come back.', 'Брат ушёл утром и до сих пор не вернулся.'],
  ], [
    ['{部屋|へや}には{私|わたし}と{彼女|かのじょ}の{二人|ふたり}＿＿だった。', ['きり', 'ほど', 'ごと', 'ばかりか'], 'There were just the two of us in the room, she and I.', 'В комнате были только мы вдвоём — я и она.'],
    ['{彼|かれ}はアメリカへ{行|い}った＿＿、{連絡|れんらく}がない。', ['きり', 'うえで', 'とたん', 'ばかりに'], 'He went to America, and I haven\'t heard from him since.', 'Он уехал в Америку, и с тех пор от него ни слуху ни духу.'],
    ['チャンスは{一度|いちど}＿＿だと{思|おも}って、{頑張|がんば}ろう。', ['きり', 'ずつ', 'おき', 'ごと'], 'Let\'s give it our all, as if we only get one chance.', 'Постараемся, будто шанс бывает лишь раз.'],
  ]),
  p('koto-wa-ga', '〜ことは〜が', ['it\'s true that … but; … all right, but', 'что … то …, но; -то …, но'], [
    ['The same word twice: A ことは A が (or けど): it is so, but only up to a point (行くことは行くが - I\'ll go, all right, but…; 高いことは高いが - it is expensive, but…).', 'Одно и то же слово дважды: A ことは A が (или けど): так и есть, но лишь отчасти (行くことは行くが — пойти-то пойду, но…; 高いことは高いが — дорого-то дорого, но…).'],
    ['The second half takes something away: not quite enough, not quite what you hoped.', 'Вторая половина что-то отнимает: не совсем достаточно, не совсем то, на что надеялись.'],
  ], [
    ['{料理|りょうり}は{作|つく}れることは{作|つく}れるが、あまり{上手|じょうず}じゃない。', 'I can cook, sort of, but I\'m not very good at it.', 'Готовить-то я умею, но не очень хорошо.'],
    ['{映画|えいが}は{面白|おもしろ}いことは{面白|おもしろ}かったけど、{長|なが}すぎた。', 'The movie was interesting, I suppose, but too long.', 'Фильм-то был интересный, но слишком длинный.'],
  ], [
    ['{日本語|にほんご}は{話|はな}せる＿＿{話|はな}せるが、{敬語|けいご}は{苦手|にがて}だ。', ['ことは', 'ものの', 'からには', 'ほどに'], 'I can speak Japanese, sort of, but I\'m bad at keigo.', 'По-японски говорить-то могу, но с кэйго у меня плохо.'],
    ['この{部屋|へや}は{広|ひろ}い＿＿{広|ひろ}いが、{駅|えき}から{遠|とお}い。', ['ことは', 'わりに', 'うえに', 'くせに'], 'This room is spacious, I suppose, but it\'s far from the station.', 'Комната-то просторная, но далеко от станции.'],
    ['{宿題|しゅくだい}はやった＿＿やったけど、{自信|じしん}がない。', ['ことは', 'ばかりか', 'あげく', 'すえに'], 'I did the homework, sort of, but I\'m not confident about it.', 'Домашку-то я сделал, но не уверен в ней.'],
  ]),
  // if it goes on like this, unless, whatever it takes
  p('te-ite-wa', '〜ていては', ['if you keep doing … (it will go badly)', 'если всё время … (ничего не выйдет)'], [
    ['て-form + いては + a bad result or a negative: going on like this, it won\'t work out (遊んでばかりいては - if all you do is play).', 'て-форма + いては + плохой результат или отрицание: если так продолжать, ничего не выйдет (遊んでばかりいては — если только и делать, что играть).'],
    ['It points at what someone keeps doing now and warns where it leads; often with ばかり or そんなに.', 'Указывает на то, что кто-то постоянно делает сейчас, и предупреждает, к чему это приведёт; часто с ばかり или そんなに.'],
  ], [
    ['そんなに{休|やす}んでいては、{仕事|しごと}が{終|お}わらないよ。', 'If you keep resting like that, the work won\'t get done.', 'Если так отдыхать, работа не закончится.'],
    ['{文句|もんく}ばかり{言|い}っていては、{何|なに}も{変|か}わらない。', 'If all you do is complain, nothing will change.', 'Если только жаловаться, ничего не изменится.'],
  ], [
    ['{毎日|まいにち}{遅|おそ}くまで{起|お}き＿＿、{体|からだ}を{壊|こわ}しますよ。', ['ていては', 'たうえで', 'たところ', 'つつも'], 'If you stay up late every day, you\'ll ruin your health.', 'Если каждый день засиживаться допоздна, подорвёшь здоровье.'],
    ['テレビばかり{見|み}＿＿、{成績|せいせき}は{上|あ}がらない。', ['ていては', 'てからでないと', 'たとたん', 'たきり'], 'If all you do is watch TV, your grades won\'t go up.', 'Если только смотреть телевизор, оценки не улучшатся.'],
    ['そんなに{心配|しんぱい}し＿＿、{何|なに}もできないよ。', ['ていては', 'たあげく', 'たきり', 'つつ'], 'If you worry that much, you won\'t be able to do anything.', 'Если так переживать, ничего не сможешь сделать.'],
  ]),
  p('you-de-wa', '〜ようでは', ['if (someone) is like that … (it won\'t do)', 'если (так обстоит дело) … (никуда не годится)'], [
    ['Plain form + ようでは + a negative judgement: if that is how things are, it is no good (こんなミスをするようでは - if you make mistakes like this).', 'Простая форма + ようでは + отрицательная оценка: если дело обстоит так, это никуда не годится (こんなミスをするようでは — если делать такие ошибки).'],
    ['Like ていては, but it judges what someone is like rather than an action going on: プロとは言えない, 合格は無理だ, 困る.', 'Как ていては, но оценивает, каков человек, а не длящееся действие: プロとは言えない, 合格は無理だ, 困る.'],
  ], [
    ['この{程度|ていど}の{問題|もんだい}が{解|と}けないようでは、{合格|ごうかく}は{難|むずか}しい。', 'If you can\'t solve a problem this easy, passing will be hard.', 'Если не можешь решить такую простую задачу, сдать будет трудно.'],
    ['{約束|やくそく}の{時間|じかん}を{守|まも}れないようでは、{社会人|しゃかいじん}とは{言|い}えない。', 'If you can\'t keep to the time you agreed, you can\'t call yourself a working adult.', 'Если не можешь прийти вовремя, какой из тебя взрослый работник.'],
  ], [
    ['{朝|あさ}{起|お}きられない＿＿、この{仕事|しごと}は{無理|むり}だ。', ['ようでは', 'ことには', 'からには', 'うちに'], 'If you can\'t get up in the morning, this job isn\'t for you.', 'Если не можешь вставать по утрам, эта работа не для тебя.'],
    ['{挨拶|あいさつ}もできない＿＿、{店員|てんいん}として{困|こま}る。', ['ようでは', 'ついでに', 'とおりに', 'わりに'], 'If you can\'t even greet people, that\'s a problem for a shop assistant.', 'Если не умеешь даже поздороваться, как продавцу тебе будет трудно.'],
    ['{同|おな}じ{失敗|しっぱい}を{繰|く}り{返|かえ}す＿＿、{成長|せいちょう}しない。', ['ようでは', 'ばかりか', 'どころか', 'たびに'], 'If you keep repeating the same mistake, you won\'t grow.', 'Если повторять одни и те же ошибки, не вырастешь.'],
  ]),
  p('de-nakereba', '〜でなければ(〜ない)', ['unless it is; only … can', 'если не; только … может'], [
    ['Noun + でなければ + a negative: only this will do (専門家でなければ分からない - only an expert would know).', 'Сущ. + でなければ + отрицание: подойдёт только это (専門家でなければ分からない — разберётся только специалист).'],
    ['Also "if not that, then": 明日でなければ、来週にしよう - if not tomorrow, let\'s make it next week.', 'А также «если не это, то»: 明日でなければ、来週にしよう — если не завтра, давай на следующей неделе.'],
  ], [
    ['この{薬|くすり}は、{医者|いしゃ}の{許可|きょか}がある{人|ひと}でなければ{買|か}えない。', 'Only people with a doctor\'s permission can buy this medicine.', 'Это лекарство могут купить только те, у кого есть разрешение врача.'],
    ['{彼|かれ}でなければ、この{仕事|しごと}はできない。', 'Only he can do this job.', 'Эту работу может сделать только он.'],
  ], [
    ['この{部屋|へや}には{会員|かいいん}＿＿{入|はい}れません。', ['でなければ', 'にとって', 'に対して', 'にしては'], 'Only members can enter this room.', 'В эту комнату могут входить только члены клуба.'],
    ['{現金|げんきん}＿＿{払|はら}えない{店|みせ}もまだある。', ['でなければ', 'ばかりか', 'に加えて', 'をはじめ'], 'There are still shops where you can only pay in cash.', 'Ещё есть магазины, где можно платить только наличными.'],
    ['{本人|ほんにん}＿＿、この{書類|しょるい}は{受|う}け{取|と}れません。', ['でなければ', 'について', 'にとって', 'によると'], 'Only the person themselves can collect these documents.', 'Эти документы может получить только сам человек.'],
  ]),
  p('te-demo', '〜てでも', ['even if it means …; whatever it takes', 'даже если придётся …; любой ценой'], [
    ['て-form + でも + what you want: you would go that far to get it (借金してでも - even if it means borrowing money).', 'て-форма + でも + то, чего хотите: вы готовы пойти на это ради цели (借金してでも — даже если придётся занять денег).'],
    ['The first part is extreme or unpleasant; the second a strong wish or will: 〜たい, 〜つもりだ, 〜う.', 'Первая часть — что-то крайнее или неприятное; вторая — сильное желание или решимость: 〜たい, 〜つもりだ, 〜う.'],
  ], [
    ['{徹夜|てつや}してでも、{明日|あした}までに{終|お}わらせる。', 'I\'ll finish it by tomorrow, even if I have to stay up all night.', 'Закончу к завтрашнему дню, даже если придётся не спать всю ночь.'],
    ['{並|なら}んででも、あの{店|みせ}のラーメンが{食|た}べたい。', 'I want that shop\'s ramen, even if it means waiting in line.', 'Хочу рамен из той лавки, даже если придётся постоять в очереди.'],
  ], [
    ['{会社|かいしゃ}を＿＿、{子|こ}どもの{運動会|うんどうかい}に{行|い}きたい。', ['休んででも', '休んだきり', '休むことは', '休んだすえ'], 'I want to go to my child\'s sports day, even if I have to take a day off work.', 'Хочу пойти на спортивный праздник ребёнка, даже если придётся отпроситься с работы.'],
    ['{借金|しゃっきん}し＿＿、{自分|じぶん}の{店|みせ}を{持|も}ちたい。', ['てでも', 'てからでないと', 'ていては', 'たきり'], 'I want my own shop, even if it means borrowing money.', 'Хочу свой магазин, даже если придётся влезть в долги.'],
    ['どんな{手|て}を{使|つか}っ＿＿、{必|かなら}ず{勝|か}ってみせる。', ['てでも', 'ていては', 'たきり', 'たところ'], 'I\'ll win - whatever it takes.', 'Я непременно выиграю — любыми средствами.'],
  ]),
  // with feeling, under, no way, what with
  p('o-komete', '〜を{込|こ}めて', ['with (a feeling) put into it', 'с (чувством); вкладывая'], [
    ['Noun of feeling + を込めて: putting that feeling into what you do (心を込めて - with all your heart, 感謝を込めて - with gratitude).', 'Сущ. чувства + を込めて: вкладывая это чувство в то, что делаешь (心を込めて — от всего сердца, 感謝を込めて — с благодарностью).'],
    ['Before a noun: を込めた + noun (愛を込めた手紙 - a letter written with love).', 'Перед существительным: を込めた + сущ. (愛を込めた手紙 — письмо, написанное с любовью).'],
  ], [
    ['{母|はは}のために、{心|こころ}を{込|こ}めてケーキを{焼|や}いた。', 'I baked a cake for my mother, with all my heart.', 'Я испёк торт для мамы от всего сердца.'],
    ['{感謝|かんしゃ}の{気持|きも}ちを{込|こ}めて、{手紙|てがみ}を{書|か}きました。', 'I wrote a letter full of gratitude.', 'Я написал письмо, вложив в него благодарность.'],
  ], [
    ['{平和|へいわ}への{願|ねが}い＿＿、{鶴|つる}を{折|お}った。', ['を込めて', 'を除いて', 'をめぐって', 'を問わず'], 'We folded paper cranes as a prayer for peace.', 'Мы складывали журавликов, вкладывая в них мечту о мире.'],
    ['{愛|あい}＿＿{作|つく}られたお{弁当|べんとう}だ。', ['を込めて', 'を通じて', 'に沿って', 'にかけて'], 'It\'s a lunch box made with love.', 'Это обед, приготовленный с любовью.'],
    ['{先生|せんせい}への{感謝|かんしゃ}＿＿、{花|はな}を{贈|おく}った。', ['を込めて', 'をはじめ', 'を問わず', 'をもとに'], 'We gave the teacher flowers to say thank you.', 'Мы подарили учителю цветы в знак благодарности.'],
  ]),
  p('no-moto', '〜のもとで・〜のもとに', ['under (someone\'s guidance; a condition)', 'под (руководством); при (условии)'], [
    ['Noun + のもとで: under someone\'s care or guidance, or in a setting (先生の指導のもとで - under the teacher\'s guidance, 青空のもとで - under a blue sky).', 'Сущ. + のもとで: под чьим-то руководством или опекой, или в каких-то условиях (先生の指導のもとで — под руководством учителя, 青空のもとで — под голубым небом).'],
    ['のもとに: on the basis of, under a rule or a name (法のもとに - under the law, 約束のもとに - on the understanding that).', 'のもとに: на основании, по правилу или от имени (法のもとに — по закону, 約束のもとに — по договорённости).'],
  ], [
    ['{有名|ゆうめい}な{先生|せんせい}のもとで、ピアノを{習|なら}っている。', 'I\'m learning the piano under a famous teacher.', 'Я учусь игре на фортепиано у известного педагога.'],
    ['すべての{人|ひと}は{法|ほう}のもとに{平等|びょうどう}だ。', 'All people are equal under the law.', 'Все люди равны перед законом.'],
  ], [
    ['{医師|いし}の{管理|かんり}＿＿、{薬|くすり}を{飲|の}んでいる。', ['のもとで', 'のわりに', 'のくせに', 'のついでに'], 'I\'m taking the medicine under a doctor\'s supervision.', 'Я принимаю лекарство под наблюдением врача.'],
    ['{青|あお}い{空|そら}＿＿、{運動会|うんどうかい}が{行|おこな}われた。', ['のもとで', 'のわりに', 'のせいで', 'のくせに'], 'The sports day was held under a blue sky.', 'Спортивный праздник прошёл под голубым небом.'],
    ['{両親|りょうしん}の{温|あたた}かい{愛|あい}＿＿{育|そだ}った。', ['のもとで', 'のくせに', 'のわりに', 'のついでに'], 'I grew up in my parents\' warm love.', 'Я вырос в тёплой любви родителей.'],
  ]),
  p('mono-ka', '〜ものか', ['no way will I …; as if …!', 'ни за что; разве …!'], [
    ['Plain form + ものか (in talk: もんか): a strong "no!" - I won\'t, or it isn\'t so (二度と行くものか - I\'ll never go there again).', 'Простая форма + ものか (в разговоре: もんか): решительное «нет!» — не стану или это не так (二度と行くものか — больше ни ногой).'],
    ['A な-adjective or noun takes な: 平気なものか (as if I\'m fine!). It is emotional; politer speech has ものですか.', 'На-прил. или сущ. берут な: 平気なものか (какое там «всё в порядке»!). Это эмоционально; вежливее — ものですか.'],
  ], [
    ['あんなまずい{店|みせ}、{二度|にど}と{行|い}くものか。', 'That awful restaurant - I\'ll never go there again.', 'В ту ужасную забегаловку — больше ни ногой.'],
    ['こんな{簡単|かんたん}な{試合|しあい}で{負|ま}けるものか。', 'There\'s no way I\'ll lose a match this easy.', 'Разве я проиграю такой простой матч!'],
  ], [
    ['あんな{人|ひと}に{絶対|ぜったい}{謝|あやま}る＿＿。', ['ものか', 'ことか', 'ものだ', 'ほどだ'], 'There\'s no way I\'ll apologise to someone like that.', 'Ни за что не стану извиняться перед таким человеком.'],
    ['こんな{寒|さむ}い{日|ひ}に、{泳|およ}ぎになんか{行|い}く＿＿。', ['ものか', 'ものだ', 'ことだ', 'わけだ'], 'As if I\'d go swimming on a cold day like this!', 'Пойду я купаться в такой холод — как же!'],
    ['{負|ま}けてたまる＿＿。{最後|さいご}まで{頑張|がんば}るぞ。', ['ものか', 'ほどだ', 'ことか', 'わけだ'], 'I\'m not going to lose! I\'ll keep going to the end.', 'Не сдамся! Буду бороться до конца.'],
  ]),
  p('yara', '〜やら〜やら', ['what with … and …; … and … and all', 'то … то …; и … и … (всего навалилось)'], [
    ['Nouns, or the dictionary form of verbs and い-adjectives, + やら … + やら: a couple of examples from many, usually a busy or troublesome mix (宿題やらアルバイトやらで忙しい).', 'Существительные или словарная форма глаголов и い-прил. + やら … + やら: пара примеров из многих, обычно о суматохе или хлопотах (宿題やらアルバイトやらで忙しい).'],
    ['The feeling is "so many things at once": 嬉しいやら恥ずかしいやら - happy and embarrassed all at once.', 'Ощущение «столько всего сразу»: 嬉しいやら恥ずかしいやら — и радостно, и неловко одновременно.'],
  ], [
    ['{引|ひ}っ{越|こ}しの{準備|じゅんび}やら{仕事|しごと}やらで、{毎日|まいにち}{忙|いそが}しい。', 'What with packing for the move and work, I\'m busy every day.', 'То сборы к переезду, то работа — каждый день занят.'],
    ['{表彰|ひょうしょう}されて、{嬉|うれ}しいやら{恥|は}ずかしいやらだった。', 'When I got the award, I was happy and embarrassed all at once.', 'Когда меня наградили, было и радостно, и неловко.'],
  ], [
    ['{旅行中|りょこうちゅう}、{財布|さいふ}をなくす＿＿{道|みち}に{迷|まよ}うやら、{大変|たいへん}だった。', ['やら', 'ほど', 'こそ', 'さえ'], 'On the trip I lost my wallet, got lost and all - it was awful.', 'В поездке то кошелёк потерял, то заблудился — кошмар.'],
    ['{部屋|へや}には{本|ほん}＿＿{服|ふく}やらが{散|ち}らかっている。', ['やら', 'しか', 'こそ', 'ほど'], 'The room is a mess of books and clothes and things.', 'В комнате разбросаны то книги, то одежда.'],
    ['{合格|ごうかく}の{知|し}らせに、{驚|おどろ}く＿＿{喜|よろこ}ぶやらで{言葉|ことば}が{出|で}なかった。', ['やら', 'ほど', 'まで', 'だけ'], 'At the news I\'d passed I was so surprised and happy I couldn\'t speak.', 'От известия, что я сдал, я и удивился, и обрадовался — слов не было.'],
  ]),
];
