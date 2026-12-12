// 0.9.9.9.9.9 (round 6, the owner: "i still dont see grammars for kagiri, and many other more that are common in N2, N3 and
// other levels"): JLPT N4 grammar, part three — points the test asks often that weren't lessons yet (see grammar-n5b.ts for
// the form).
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

export const N4C: GrammarPoint[] = [
  p('baai', '〜{場合|ばあい}(は)', ['in case of, if', 'в случае, если'], [
    ['Plain form, or noun + の, + 場合(は): "in the case that…" - for instructions and rules (if there is a fire, if you are late).', 'Простая форма или сущ. + の, + 場合(は): «в случае, если…» — для инструкций и правил (при пожаре, если опаздываете).'],
    ['It is for a situation that may come up, not for one thing that already happened (for that, たら or とき).', 'Это ситуация, которая может возникнуть, а не то, что уже однажды случилось (для этого — たら или とき).'],
  ], [
    ['{火事|かじ}の{場合|ばあい}は、エレベーターを{使|つか}わないでください。', 'In case of fire, please do not use the lift.', 'В случае пожара не пользуйтесь лифтом.'],
    ['{遅|おく}れる{場合|ばあい}は、{電話|でんわ}してください。', 'If you are going to be late, please call.', 'Если опаздываете, позвоните, пожалуйста.'],
  ], [
    ['{雨|あめ}の＿＿は、{試合|しあい}は{中止|ちゅうし}です。', ['場合', 'ほう', 'ころ', 'あいだ'], 'In case of rain, the match is cancelled.', 'В случае дождя матч отменяется.'],
    ['{分|わ}からない＿＿は、{先生|せんせい}に{聞|き}いてください。', ['場合', 'ばかり', 'くらい', 'まで'], 'If there is anything you don\'t understand, ask the teacher.', 'Если что-то непонятно, спросите учителя.'],
    ['カードをなくした＿＿は、すぐに{銀行|ぎんこう}に{連絡|れんらく}してください。', ['場合', 'ところ', 'ように', 'ために'], 'If you lose your card, contact the bank right away.', 'Если потеряете карту, сразу свяжитесь с банком.'],
  ]),
  p('ba-ii', '〜ばいい', ['you only need to; what should I…?', 'достаточно…; что мне…?'], [
    ['ば-form + いい: "all you need to do is…", a simple piece of advice (このボタンを押せばいい - just press this button).', 'Форма на ば + いい: «достаточно…», простой совет (このボタンを押せばいい — просто нажмите эту кнопку).'],
    ['どうすればいいですか, 何を…ばいいですか: asking what you should do.', 'どうすればいいですか, 何を…ばいいですか: спрашиваем, что делать.'],
  ], [
    ['{分|わ}からなければ、{辞書|じしょ}を{引|ひ}けばいい。', 'If you don\'t know, just look it up in a dictionary.', 'Если не знаешь, просто посмотри в словаре.'],
    ['{駅|えき}までどうやって{行|い}けばいいですか。', 'How should I get to the station?', 'Как мне добраться до станции?'],
  ], [
    ['{切符|きっぷ}はどこで{買|か}え＿＿ですか。', ['ばいい', 'ばかり', 'ながら', 'たがる'], 'Where should I buy a ticket?', 'Где мне купить билет?'],
    ['{困|こま}ったときは、{私|わたし}に{言|い}え＿＿。', ['ばいい', 'ないで', 'たまま', 'すぎる'], 'When you\'re in trouble, you only have to tell me.', 'Если будет трудно, просто скажи мне.'],
    ['{何|なに}を{持|も}っていけ＿＿か、{教|おし}えてください。', ['ばいい', 'ながら', 'たまま', 'すぎる'], 'Please tell me what I should bring.', 'Скажите, пожалуйста, что мне взять с собой.'],
  ]),
  p('kana', '〜かな・〜かしら', ['I wonder', 'интересно…; ли'], [
    ['Plain form + かな: "I wonder (if)…", said to yourself or casually (明日晴れるかな). かしら means the same and is said mostly by women.', 'Простая форма + かな: «интересно…», про себя или в разговоре (明日晴れるかな). かしら — то же, говорят в основном женщины.'],
    ['〜ないかな: "I wish…, I hope…" (早く来ないかな - I wish they\'d come soon).', '〜ないかな: «хоть бы…, скорей бы…» (早く来ないかな — скорей бы пришёл).'],
  ], [
    ['{明日|あした}は{晴|は}れるかな。', 'I wonder if it will be sunny tomorrow.', 'Интересно, завтра будет солнечно?'],
    ['{早|はや}く{夏休|なつやす}みにならないかな。', 'I wish the summer holidays would come soon.', 'Скорей бы летние каникулы.'],
  ], [
    ['この{答|こた}えで{合|あ}っている＿＿。', ['かな', 'ことに', 'くせに', 'ほどに'], 'I wonder if this answer is right.', 'Интересно, этот ответ правильный?'],
    ['{田中|たなか}さんはもう{家|いえ}に{着|つ}いた＿＿。', ['かな', 'ために', 'ように', 'までに'], 'I wonder if Mr Tanaka has got home yet.', 'Интересно, Танака уже добрался домой?'],
    ['{誰|だれ}か{手伝|てつだ}ってくれない＿＿。', ['かな', 'ほど', 'こと', 'まま'], 'I wish someone would help me.', 'Хоть бы кто-нибудь помог.'],
  ]),
];
