// 0.9.9.9.9.9 (round 8, the owner: "the two Minna no Nihongo books … add any N5/N4 topics the game is missing"): JLPT N5
// grammar, part three - what the books' lesson lists teach that the game did not have: places (ここ・そこ・あそこ・どこ), where
// a thing is (の上・の中・のとなり), AはBが〜 (象は鼻が長い) and counting. The books were only the list: the explanations and
// the sentences are our own. The same form as grammar-n5b.ts: furigana {漢字|かな}; a question's first choice is the right one.
import type { GrammarPoint, GrammarQuestion } from './grammar';

type R = [string, string];
type E = [string, string, string];
type Q = [string, [string, string, string, string], string, string];
// (the pattern, the rules and the choices are shown as plain text: their furigana marks are taken out; the sentences keep them)
const plain = (x: string) => x.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
const p = (id: string, pattern: string, meaning: R, rules: R[], examples: E[], questions: Q[]): GrammarPoint => ({
  id: `n5-${id}`, level: 'N5', pattern: plain(pattern), meaning: { en: meaning[0], ru: meaning[1] },
  rules: rules.map(([en, ru]) => ({ en: plain(en), ru: plain(ru) })),
  examples: examples.map(([jp, en, ru]) => ({ jp, en, ru })),
  questions: questions.map(([jp, options, en, ru]): GrammarQuestion => ({ jp, options: options.map(plain) as Q[1], en, ru })),
});

export const N5C: GrammarPoint[] = [
  p('koko', 'ここ・そこ・あそこ・どこ', ['here / there (by you) / over there / where', 'здесь / там (у вас) / вон там / где'], [
    ['Places, at the same three distances as これ・それ・あれ: ここ is where I am, そこ is near you, あそこ is far from both of us, and どこ asks where.', 'Места, на тех же трёх расстояниях, что これ・それ・あれ: ここ — где я, そこ — рядом с вами, あそこ — далеко от обоих, どこ спрашивает «где?».'],
    ['They are nouns, so particles follow them: ここは駅です, ここに来てください, どこへ行きますか.', 'Это существительные, после них идут частицы: ここは駅です, ここに来てください, どこへ行きますか.'],
    ['こちら・そちら・あちら・どちら are the polite forms (shops, offices, the phone): 入口はあちらです.', 'こちら・そちら・あちら・どちら — вежливые формы (магазин, офис, телефон): 入口はあちらです.'],
  ], [
    ['すみません、トイレはどこですか。', 'Excuse me, where is the toilet?', 'Простите, где туалет?'],
    ['ここは{私|わたし}の{大学|だいがく}です。', 'This is my university (the place we are at).', 'Здесь мой университет.'],
    ['{入口|いりぐち}はあちらです。', 'The entrance is that way.', 'Вход вон там.'],
  ], [
    ['{郵便局|ゆうびんきょく}は＿＿ですか。', ['どこ', 'だれ', 'なに', 'いつ'], 'Where is the post office?', 'Где почта?'],
    ['{田中|たなか}さんは＿＿にいます。', ['あそこ', 'あの', 'あれ', 'ああ'], 'Mr Tanaka is over there.', 'Танака вон там.'],
    ['{明日|あした}も＿＿へ{来|き}てください。', ['ここ', 'この', 'これ', 'こう'], 'Please come here tomorrow too.', 'Приходите сюда и завтра.'],
  ]),
  p('ichi', '〜の{上|うえ}・〜の{中|なか}・〜のとなり', ['on, in, next to (where a thing is)', 'на, в, рядом (где что находится)'], [
    ['A thing + の + a position word says exactly where: 机の上 (on the desk), 箱の中 (in the box), 駅のとなり (next to the station).', 'Предмет + の + слово положения точно говорит, где: 机の上 (на столе), 箱の中 (в коробке), 駅のとなり (рядом со станцией).'],
    ['The position words: 上 (on, above), 下 (under), 中 (in), 外 (outside), 前 (in front of), 後ろ (behind), となり (next to), 近く (near), and 間 (between A と B).', 'Слова положения: 上 (на, над), 下 (под), 中 (в), 外 (снаружи), 前 (перед), 後ろ (за), となり (рядом), 近く (недалеко) и 間 (между A と B).'],
    ['After them comes に with ある・いる (いすの下に猫がいます), or で with an action (木の下で休みます).', 'После них — に с ある・いる (いすの下に猫がいます) или で с действием (木の下で休みます).'],
  ], [
    ['{冷蔵庫|れいぞうこ}の{中|なか}に{牛乳|ぎゅうにゅう}があります。', 'There is milk in the fridge.', 'В холодильнике есть молоко.'],
    ['{本屋|ほんや}は{花屋|はなや}と{銀行|ぎんこう}の{間|あいだ}です。', 'The bookshop is between the flower shop and the bank.', 'Книжный магазин — между цветочным и банком.'],
  ], [
    ['ペンは{机|つくえ}＿＿{上|うえ}にあります。', ['の', 'に', 'を', 'が'], 'The pen is on the desk.', 'Ручка на столе.'],
    ['{雨|あめ}なので、{子|こ}どもたちは{家|いえ}の＿＿で{遊|あそ}んでいます。', ['{中|なか}', '{外|そと}', '{上|うえ}', '{後|うし}ろ'], 'It is raining, so the children are playing inside the house.', 'Идёт дождь, поэтому дети играют в доме.'],
    ['{本|ほん}は{本棚|ほんだな}の＿＿に{入|い}れてください。', ['{中|なか}', '{下|した}', '{後|うし}ろ', 'となり'], 'Please put the books in the bookcase.', 'Поставьте книги в шкаф.'],
  ]),
  p('wa-ga', 'AはBが〜', ['A has a … B (象は鼻が長い)', 'у A такой-то B (象は鼻が長い)'], [
    ['は names who or what you talk about; が names the part the adjective describes: 象は鼻が長い, "elephants have long trunks".', 'は называет, о ком или о чём речь; が — часть, которую описывает прилагательное: 象は鼻が長い, «у слона длинный хобот».'],
    ['It describes people by one feature (兄は背が高い), says what hurts (私は頭が痛い), and describes places (東京は人が多い).', 'Так описывают человека по одной черте (兄は背が高い), говорят, что болит (私は頭が痛い), описывают места (東京は人が多い).'],
  ], [
    ['この{町|まち}は{緑|みどり}が{多|おお}いです。', 'This town has a lot of greenery.', 'В этом городе много зелени.'],
    ['{妹|いもうと}は{髪|かみ}が{長|なが}いです。', 'My younger sister has long hair.', 'У младшей сестры длинные волосы.'],
  ], [
    ['{兄|あに}は{背|せ}＿＿{高|たか}いです。', ['が', 'を', 'に', 'で'], 'My older brother is tall.', 'Мой старший брат высокий.'],
    ['{私|わたし}は{頭|あたま}＿＿{痛|いた}いです。', ['が', 'を', 'で', 'へ'], 'I have a headache.', 'У меня болит голова.'],
    ['うさぎ＿＿{耳|みみ}が{長|なが}いです。', ['は', 'を', 'へ', 'で'], 'Rabbits have long ears.', 'У кроликов длинные уши.'],
  ]),
  p('josuushi', '〜つ・〜{人|にん}・〜{枚|まい} (counting)', ['counting things, people and times', 'счёт вещей, людей и раз'], [
    ['A number takes a counter after it: 〜つ for most things (一つ, 二つ… up to ten), 〜人 for people (一人 ひとり, 二人 ふたり, then 三人 さんにん), 〜枚 for flat things (paper, tickets, shirts), 〜本 for long ones, 〜台 for machines, 〜回 for times.', 'После числа стоит счётный суффикс: 〜つ — для большинства вещей (一つ, 二つ… до десяти), 〜人 — для людей (一人 ひとり, 二人 ふたり, дальше 三人 さんにん), 〜枚 — для плоского (бумага, билеты, рубашки), 〜本 — для длинного, 〜台 — для машин, 〜回 — для раз.'],
    ['The number usually goes just before the verb, with no particle of its own: りんごを三つ買いました, 学生が五人います.', 'Число обычно стоит прямо перед глаголом, без своей частицы: りんごを三つ買いました, 学生が五人います.'],
    ['How often: a stretch of time + に + times: 一週間に二回, "twice a week".', 'Как часто: отрезок времени + に + раз: 一週間に二回, «два раза в неделю».'],
  ], [
    ['{教室|きょうしつ}に{学生|がくせい}が{八人|はちにん}います。', 'There are eight students in the classroom.', 'В классе восемь студентов.'],
    ['{月|つき}に{一回|いっかい}、{映画|えいが}を{見|み}に{行|い}きます。', 'Once a month I go to see a film.', 'Раз в месяц я хожу в кино.'],
  ], [
    ['{切手|きって}を＿＿{買|か}いました。', ['{三枚|さんまい}', '{三人|さんにん}', '{三台|さんだい}', '{三本|さんぼん}'], 'I bought three stamps.', 'Я купил три марки.'],
    ['うちの{家族|かぞく}は＿＿です。{父|ちち}と{母|はは}と{姉|あね}と{私|わたし}です。', ['{四人|よにん}', '{四枚|よんまい}', '{四|よっ}つ', '{四台|よんだい}'], 'There are four of us in my family: my father, my mother, my sister and me.', 'Нас в семье четверо: папа, мама, сестра и я.'],
    ['{一週間|いっしゅうかん}＿＿{三回|さんかい}プールで{泳|およ}ぎます。', ['に', 'を', 'が', 'へ'], 'I swim in the pool three times a week.', 'Я плаваю в бассейне три раза в неделю.'],
  ]),
];
