// 0.9.9.9.9.9 (round 8, the owner: "the two Minna no Nihongo books … add any N5/N4 topics the game is missing"): JLPT N4
// grammar, part four - what the books' lesson lists teach that the game did not have: 〜んです, 〜ていただけませんか, the て of
// a cause, a verb before a noun (母が作る料理), 見える・聞こえる, 〜く・〜に and 〜くする, and the verb pairs (開く・開ける). The
// books were only the list: the explanations and the sentences are our own. The same form as grammar-n4b.ts.
import type { GrammarPoint, GrammarQuestion } from './grammar';

type R = [string, string];
type E = [string, string, string];
type Q = [string, [string, string, string, string], string, string];
const plain = (x: string) => x.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
const p = (id: string, pattern: string, meaning: R, rules: R[], examples: E[], questions: Q[]): GrammarPoint => ({
  id: `n4-${id}`, level: 'N4', pattern: plain(pattern), meaning: { en: meaning[0], ru: meaning[1] },
  rules: rules.map(([en, ru]) => ({ en: plain(en), ru: plain(ru) })),
  examples: examples.map(([jp, en, ru]) => ({ jp, en, ru })),
  questions: questions.map(([jp, options, en, ru]): GrammarQuestion => ({ jp, options: options.map(plain) as Q[1], en, ru })),
});

export const N4D: GrammarPoint[] = [
  p('n-desu', '〜んです', ['it\'s that… (explaining, or asking why)', 'дело в том, что… (объясняем или спрашиваем, в чём дело)'], [
    ['The plain form + んです gives the reason or the story behind what the listener sees: 頭が痛いんです, "(it\'s that) I have a headache".', 'Простая форма + んです объясняет причину или обстоятельства того, что видит собеседник: 頭が痛いんです, «(дело в том, что) у меня болит голова».'],
    ['As a question it asks for that story: どうしたんですか, "what happened?". Nouns and な-adjectives take な first: 休みなんです, 好きなんです.', 'В вопросе просит этих обстоятельств: どうしたんですか, «что случилось?». Существительные и な-прилагательные сначала берут な: 休みなんです, 好きなんです.'],
    ['〜んですが opens a request or a question gently: 道が分からないんですが…, and then what you need.', '〜んですが мягко начинает просьбу или вопрос: 道が分からないんですが…, а затем то, что нужно.'],
  ], [
    ['{遅|おく}れてすみません。バスが{来|こ}なかったんです。', 'Sorry I am late. The bus didn\'t come.', 'Простите за опоздание. Автобус не пришёл.'],
    ['きれいな{傘|かさ}ですね。どこで{買|か}ったんですか。', 'What a pretty umbrella. Where did you buy it?', 'Красивый зонт. Где вы его купили?'],
  ], [
    ['どうした＿＿か。{元気|げんき}がありませんね。', ['んです', 'ます', 'です', 'ました'], 'What happened? You don\'t seem well.', 'Что случилось? Вы какой-то невесёлый.'],
    ['{明日|あした}は{休|やす}み＿＿んです。', ['な', 'だ', 'の', 'に'], 'It\'s that tomorrow is my day off.', 'Дело в том, что завтра у меня выходной.'],
    ['{日本語|にほんご}の{本|ほん}を{探|さが}している＿＿が、どこにありますか。', ['んです', 'です', 'ます', 'でした'], 'I am looking for books in Japanese; where are they?', 'Я ищу книги на японском — где они?'],
  ]),
  p('te-itadakemasenka', '〜ていただけませんか', ['could you kindly…? (a polite request)', 'не могли бы вы…? (вежливая просьба)'], [
    ['The て-form + いただけませんか is a very polite request, "could you kindly…?": softer than てください, for strangers, staff and people above you.', 'て-форма + いただけませんか — очень вежливая просьба, «не могли бы вы…?»: мягче, чем てください, для незнакомых, персонала и старших.'],
    ['〜てくださいませんか means the same. いただけ is "can receive": you ask whether you could receive the favour, so not いただきませんか.', '〜てくださいませんか значит то же самое. いただけ — «могу получить»: вы спрашиваете, можно ли получить эту услугу, поэтому не いただきませんか.'],
    ['It often follows 〜んですが: 字が読めないんですが、読んでいただけませんか.', 'Часто идёт после 〜んですが: 字が読めないんですが、読んでいただけませんか.'],
  ], [
    ['すみません、もう{少|すこ}しゆっくり{話|はな}していただけませんか。', 'Excuse me, could you speak a little more slowly?', 'Простите, не могли бы вы говорить чуть медленнее?'],
    ['この{書類|しょるい}をチェックしてくださいませんか。', 'Would you check this document for me?', 'Не проверите ли вы этот документ?'],
  ], [
    ['{写真|しゃしん}を＿＿いただけませんか。', ['{撮|と}って', '{撮|と}り', '{撮|と}る', '{撮|と}った'], 'Could you take a photo of us?', 'Не могли бы вы нас сфотографировать?'],
    ['すみませんが、ここに{名前|なまえ}を{書|か}いて＿＿ませんか。', ['いただけ', 'いただき', 'いただく', 'いただい'], 'Excuse me, could you write your name here?', 'Простите, не могли бы вы написать здесь своё имя?'],
    ['この{荷物|にもつ}を{持|も}って＿＿ませんか。{重|おも}くて{一人|ひとり}では{無理|むり}なんです。', ['ください', 'いただき', 'あげ', 'さしあげ'], 'Would you carry this bag for me? It is too heavy for me alone.', 'Не поможете донести эту сумку? Одному мне не справиться, она тяжёлая.'],
  ]),
  p('te-reason', '〜て・〜くて・〜で (a cause)', ['…, and so (a cause, then a feeling or what couldn\'t be done)', '…, и поэтому (причина, затем чувство или то, что не получилось)'], [
    ['The て-form can give a cause: 手紙をもらって、うれしかったです, "I got a letter and was happy". What follows is a feeling (うれしい, びっくりする, 困る, 安心する) or what could not be done (行けない, 寝られない).', 'て-форма может называть причину: 手紙をもらって、うれしかったです, «я получил письмо и обрадовался». Дальше — чувство (うれしい, びっくりする, 困る, 安心する) или то, что не получилось (行けない, 寝られない).'],
    ['い-adjectives take 〜くて (問題が難しくて、分かりません); nouns and な-adjectives take で (病気で、休みました).', 'い-прилагательные берут 〜くて (問題が難しくて、分かりません); существительные и な-прилагательные — で (病気で、休みました).'],
    ['No wish, request or invitation after it: for those use から (暑いから、窓を開けてください), not 暑くて、窓を開けてください.', 'После неё не бывает желания, просьбы или приглашения: для них — から (暑いから、窓を開けてください), а не 暑くて、窓を開けてください.'],
  ], [
    ['{試験|しけん}に{合格|ごうかく}して、ほっとしました。', 'I passed the exam and felt relieved.', 'Я сдал экзамен, и у меня отлегло от сердца.'],
    ['{台風|たいふう}で{電車|でんしゃ}が{止|と}まりました。', 'The trains stopped because of the typhoon.', 'Из-за тайфуна поезда остановились.'],
  ], [
    ['ニュースを＿＿、びっくりしました。', ['{聞|き}いて', '{聞|き}く', '{聞|き}きます', '{聞|き}いた'], 'I heard the news and was surprised.', 'Я услышал новость и удивился.'],
    ['この{問題|もんだい}は{難|むずか}し＿＿、{分|わ}かりません。', ['くて', 'いで', 'かって', 'くで'], 'This problem is hard, so I don\'t understand it.', 'Эта задача трудная, я её не понимаю.'],
    ['{風邪|かぜ}＿＿、{学校|がっこう}を{休|やす}みました。', ['で', 'を', 'に', 'が'], 'I missed school because of a cold.', 'Я пропустил школу из-за простуды.'],
  ]),
  p('rentai', '{母|はは}が{作|つく}る{料理|りょうり} (a verb before a noun)', ['a verb that describes a noun: "the food my mother makes"', 'глагол, который описывает существительное: «еда, которую готовит мама»'], [
    ['A whole little sentence can stand before a noun and describe it, with no word for "which" or "that": 母が作る料理 (the food mother makes), 昨日見た映画 (the film I saw yesterday).', 'Целое маленькое предложение может стоять перед существительным и описывать его, без слова «который»: 母が作る料理 (еда, которую готовит мама), 昨日見た映画 (фильм, который я видел вчера).'],
    ['Its verb is in the plain form (作る, 作った, 作らない), never the ます-form: not 作りました料理.', 'Его глагол — в простой форме (作る, 作った, 作らない), никогда не на ます: не 作りました料理.'],
    ['Inside it, the one who does it takes が (or の), not は: 私が撮った写真, not 私は撮った写真.', 'Внутри него тот, кто действует, отмечается が (или の), а не は: 私が撮った写真, а не 私は撮った写真.'],
  ], [
    ['これは{父|ちち}がくれた{時計|とけい}です。', 'This is the watch my father gave me.', 'Это часы, которые мне подарил папа.'],
    ['{駅|えき}の{前|まえ}にあるパン{屋|や}はとても{人気|にんき}があります。', 'The bakery in front of the station is very popular.', 'Пекарня перед станцией очень популярна.'],
  ], [
    ['これは{私|わたし}＿＿{描|か}いた{絵|え}です。', ['が', 'は', 'を', 'で'], 'This is a picture I drew.', 'Это картина, которую нарисовал я.'],
    ['{昨日|きのう}＿＿{映画|えいが}はとても{面白|おもしろ}かったです。', ['{見|み}た', '{見|み}ました', '{見|み}ます', '{見|み}ましょう'], 'The film I saw yesterday was very interesting.', 'Фильм, который я посмотрел вчера, был очень интересный.'],
    ['あそこで{本|ほん}を{読|よ}んでいる＿＿は{田中|たなか}さんです。', ['{人|ひと}', 'です', 'ます', 'か'], 'The person reading a book over there is Mr Tanaka.', 'Человек, который читает книгу вон там, — Танака.'],
  ]),
  p('mieru-kikoeru', '{見|み}える・{聞|き}こえる', ['can be seen, can be heard (by itself)', 'виднеться, слышаться (само по себе)'], [
    ['見える and 聞こえる: something reaches your eyes or ears by itself. What is seen or heard takes が: 窓から山が見えます.', '見える и 聞こえる: что-то само попадает в поле зрения или в уши. То, что видно или слышно, — с が: 窓から山が見えます.'],
    ['見られる and 聞ける are "can (choose to) see / listen": a film you can watch, a song you can hear online. 見える and 聞こえる are about eyes, ears and distance.', '見られる и 聞ける — «можно (при желании) посмотреть / послушать»: фильм, песня в сети. 見える и 聞こえる — о глазах, ушах и расстоянии.'],
  ], [
    ['{晴|は}れた{日|ひ}は、ここから{富士山|ふじさん}が{見|み}えます。', 'On a clear day you can see Mount Fuji from here.', 'В ясный день отсюда виден Фудзи.'],
    ['{夜|よる}になると、{川|かわ}の{音|おと}が{聞|き}こえます。', 'At night you can hear the river.', 'Ночью слышно, как шумит река.'],
  ], [
    ['{窓|まど}から{山|やま}＿＿{見|み}えます。', ['が', 'を', 'で', 'へ'], 'You can see the mountains from the window.', 'Из окна видны горы.'],
    ['{電話|でんわ}の{声|こえ}がよく＿＿。もう{少|すこ}し{大|おお}きい{声|こえ}で{話|はな}してください。', ['{聞|き}こえません', '{聞|き}きません', '{聞|き}かせません', '{聞|き}いていません'], 'I can\'t hear you well on the phone. Please speak a little louder.', 'Вас плохо слышно по телефону. Говорите, пожалуйста, чуть громче.'],
    ['{目|め}が{悪|わる}いので、{遠|とお}くの{字|じ}がよく＿＿。', ['{見|み}えません', '{見|み}せません', '{見|み}ていません', '{見|み}つけません'], 'My eyes are bad, so I can\'t see letters far away well.', 'У меня плохое зрение, поэтому я плохо вижу буквы вдали.'],
  ]),
  p('adverb', '〜く・〜に (adverbs)・〜くする', ['-ly (how), and make it … (〜くする・〜にする)', 'как (наречие), и сделать каким-то (〜くする・〜にする)'], [
    ['An adjective before a verb says how: い-adjectives change い to く (早い → 早く起きる), な-adjectives take に (きれい → きれいに書く).', 'Прилагательное перед глаголом говорит «как»: у い-прилагательных い → く (早い → 早く起きる), な-прилагательные берут に (きれい → きれいに書く).'],
    ['With する it means "make it so": 部屋を暖かくする, 部屋をきれいにする. With なる it is "become": 暖かくなる.', 'Со する — «сделать таким»: 部屋を暖かくする, 部屋をきれいにする. С なる — «стать»: 暖かくなる.'],
    ['いい becomes よく: よく眠れた, 字をもっとよくする.', 'いい становится よく: よく眠れた, 字をもっとよくする.'],
  ], [
    ['{名前|なまえ}はここに{大|おお}きく{書|か}いてください。', 'Please write your name here, in big letters.', 'Напишите имя здесь, крупно.'],
    ['{塩|しお}を{入|い}れて、{味|あじ}を{少|すこ}し{濃|こ}くしました。', 'I added salt and made the taste a little stronger.', 'Я добавил соли и сделал вкус чуть насыщеннее.'],
  ], [
    ['もう{少|すこ}し{安|やす}＿＿してください。', ['く', 'い', 'に', 'くて'], 'Could you make it a little cheaper?', 'Сделайте, пожалуйста, чуть дешевле.'],
    ['{子|こ}どもたちは{元気|げんき}＿＿{遊|あそ}んでいます。', ['に', 'く', 'な', 'の'], 'The children are playing happily and full of energy.', 'Дети резво играют.'],
    ['{暗|くら}いので、{部屋|へや}を{明|あか}る＿＿しました。', ['く', 'に', 'な', 'くて'], 'It was dark, so I made the room brighter.', 'Было темно, и я сделал в комнате светлее.'],
  ]),
  p('jita', '{開|あ}く・{開|あ}ける (verb pairs)', ['opens / open it: one verb for what happens, one for what you do', 'открывается / открыть: один глагол — что происходит, другой — что делают'], [
    ['Many verbs come in pairs. One says what happens by itself, with が: ドアが開く (the door opens). The other says what someone does to it, with を: ドアを開ける (I open the door).', 'Многие глаголы идут парами. Один говорит, что происходит само, с が: ドアが開く (дверь открывается). Другой — что кто-то с этим делает, с を: ドアを開ける (я открываю дверь).'],
    ['Common pairs: 開く・開ける, 閉まる・閉める, 始まる・始める, 止まる・止める, つく・つける, 消える・消す, 入る・入れる, 落ちる・落とす.', 'Частые пары: 開く・開ける, 閉まる・閉める, 始まる・始める, 止まる・止める, つく・つける, 消える・消す, 入る・入れる, 落ちる・落とす.'],
    ['The が-verb + ている is a state you see: 窓が開いている (the window is open). The を-verb + てある says someone left it so: 窓が開けてある.', 'Глагол с が + ている — видимое состояние: 窓が開いている (окно открыто). Глагол с を + てある — кто-то так оставил: 窓が開けてある.'],
  ], [
    ['{風|かぜ}でドアが{閉|し}まりました。', 'The door shut in the wind.', 'Дверь захлопнулась от ветра.'],
    ['{寝|ね}る{前|まえ}に{電気|でんき}を{消|け}してください。', 'Please turn off the light before you go to bed.', 'Перед сном выключите свет.'],
  ], [
    ['{暑|あつ}いですね。{窓|まど}を＿＿ましょうか。', ['{開|あ}け', '{開|あ}き', '{開|あ}い', '{開|あ}か'], 'It is hot, isn\'t it? Shall I open the window?', 'Жарко, правда? Открыть окно?'],
    ['あ、{財布|さいふ}が＿＿よ。', ['{落|お}ちました', '{落|お}としました', '{落|お}としましょう', '{落|お}としてください'], 'Oh, your wallet fell (on the floor)!', 'Ой, кошелёк упал!'],
    ['{店|みせ}の{前|まえ}に{車|くるま}＿＿{止|と}まっています。', ['が', 'を', 'に', 'で'], 'A car has stopped in front of the shop.', 'Перед магазином стоит машина.'],
  ]),
];
