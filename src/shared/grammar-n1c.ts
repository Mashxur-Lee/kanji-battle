// 0.9.9.9.9.9 (round 4, the owner: "many more are missing … they are grammar topics as well that appear on JLPT
// frequently"): JLPT N1 grammar, part three — を限りに (a kind of 限り) and other points the test asks often (see
// grammar-n5b.ts for the form).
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

export const N1C: GrammarPoint[] = [
  p('wa-oroka', '〜はおろか', ['let alone, never mind', 'не говоря уже о, что уж говорить о'], [
    ['Noun + はおろか + B も / さえ / すら: not even B - so A, the bigger thing, is out of the question.', 'Существительное + はおろか + B も / さえ / すら: нет даже B — что уж говорить об A, более серьёзном.'],
    ['Written and formal; it sounds surprised or critical. Not for requests or wishes.', 'Книжное и официальное; звучит удивлённо или критично. Не для просьб и желаний.'],
  ], [
    ['{怪我|けが}で、{走|はし}ることはおろか{歩|ある}くこともできない。', 'With this injury I can\'t even walk, let alone run.', 'С этой травмой я не могу даже ходить, не говоря уже о беге.'],
    ['{海外|かいがい}はおろか、{隣|となり}の{県|けん}にも{行|い}ったことがない。', 'I\'ve never even been to the next prefecture, let alone abroad.', 'Я не бывал даже в соседней префектуре, не то что за границей.'],
  ], [
    ['{貯金|ちょきん}＿＿、{明日|あした}の{食費|しょくひ}もない。', ['はおろか', 'ならでは', 'といえども', 'をよそに'], 'I don\'t even have money for tomorrow\'s food, let alone savings.', 'У меня нет денег даже на завтрашнюю еду, не то что сбережений.'],
    ['この{村|むら}には、{病院|びょういん}＿＿{薬局|やっきょく}すらない。', ['はおろか', 'をめぐって', 'をもって', 'に即して'], 'This village doesn\'t even have a pharmacy, let alone a hospital.', 'В этой деревне нет даже аптеки, не то что больницы.'],
    ['{彼|かれ}は{謝|あやま}ること＿＿、{挨拶|あいさつ}もしなかった。', ['はおろか', 'をよそに', 'をもって', 'なりに'], 'He didn\'t even say hello, let alone apologise.', 'Он даже не поздоровался, не говоря уже об извинениях.'],
  ]),
  p('sura', '〜すら', ['even (not even)', 'даже (даже не)'], [
    ['Noun (+ particle) + すら: even this, the most basic thing - usually with a negative (名前すら知らない).', 'Существительное (+ частица) + すら: даже это, самое простое — обычно с отрицанием (名前すら知らない).'],
    ['Like さえ, but more written. With で: 専門家ですら分からない - even the experts don\'t know.', 'Как さえ, но книжнее. С で: 専門家ですら分からない — даже специалисты не знают.'],
  ], [
    ['{忙|いそが}しくて、{食事|しょくじ}をする{時間|じかん}すらない。', 'I\'m so busy I don\'t even have time to eat.', 'Я так занят, что нет времени даже поесть.'],
    ['この{問題|もんだい}は{先生|せんせい}ですら{解|と}けなかった。', 'Even the teacher couldn\'t solve this problem.', 'Эту задачу не смог решить даже учитель.'],
  ], [
    ['{疲|つか}れて、{立|た}っていること＿＿できない。', ['すら', 'こそ', 'なり', 'ずつ'], 'I\'m so tired I can\'t even stand.', 'Я так устал, что не могу даже стоять.'],
    ['{彼|かれ}は{自分|じぶん}の{名前|なまえ}＿＿{漢字|かんじ}で{書|か}けない。', ['すら', 'ばかり', 'ほど', 'ずつ'], 'He can\'t even write his own name in kanji.', 'Он не может написать иероглифами даже собственное имя.'],
    ['この{病気|びょうき}は{医者|いしゃ}で＿＿{原因|げんいん}が{分|わ}からない。', ['すら', 'ほど', 'ずつ', 'なり'], 'Even doctors don\'t know what causes this illness.', 'Причину этой болезни не знают даже врачи.'],
  ]),
  p('taritomo', '〜たりとも', ['not even one', 'ни одного, ни единого'], [
    ['一 + a counter + たりとも + a negative: not even one, none at all (一日たりとも, 一円たりとも).', '一 + счётное слово + たりとも + отрицание: ни единого (一日たりとも, 一円たりとも).'],
    ['Strong and formal: a firm will or a strict rule (〜ない, 〜てはならない, 〜できない).', 'Сильно и официально: твёрдая воля или строгое правило (〜ない, 〜てはならない, 〜できない).'],
  ], [
    ['{一日|いちにち}たりとも{練習|れんしゅう}を{休|やす}んだことはない。', 'I have never missed practice, not even for one day.', 'Я не пропустил ни дня тренировок.'],
    ['{試験中|しけんちゅう}は{一秒|いちびょう}たりとも{油断|ゆだん}できない。', 'During the exam you can\'t drop your guard for a single second.', 'На экзамене нельзя расслабляться ни на секунду.'],
  ], [
    ['{税金|ぜいきん}は{一円|いちえん}＿＿{無駄|むだ}にしてはならない。', ['たりとも', 'ばかりか', 'ならでは', 'なりに'], 'Not a single yen of tax money may be wasted.', 'Ни одной иены налогов нельзя тратить впустую.'],
    ['{一人|ひとり}＿＿{見逃|みのが}すな。', ['たりとも', 'ずつ', 'ごとに', 'おきに'], 'Don\'t let a single one get past.', 'Не упусти ни одного!'],
    ['{一瞬|いっしゅん}＿＿{目|め}を{離|はな}してはいけない。', ['たりとも', 'だけに', 'ばかりに', 'ずつ'], 'Don\'t take your eyes off it for even a moment.', 'Нельзя отводить глаза ни на миг.'],
  ]),
  p('o-kagiri-ni', '〜を{限|かぎ}りに', ['as of (and no more), … is the last', 'начиная с (и больше не), в последний раз'], [
    ['A time + を{限|かぎ}りに: that day is the last - something ends there (今日を限りに、たばこをやめる).', 'Слово времени + を限りに: этот день последний — на нём что-то заканчивается (今日を限りに、たばこをやめる).'],
    ['For quitting, retiring, closing down. Also 声を限りに: at the top of your voice.', 'Об уходе, отставке, закрытии. Также 声を限りに — во весь голос.'],
  ], [
    ['{今日|きょう}を{限|かぎ}りに、お{酒|さけ}をやめます。', 'As of today, I\'m giving up drinking.', 'С сегодняшнего дня я бросаю пить.'],
    ['あの{店|みせ}は{今月|こんげつ}を{限|かぎ}りに{閉店|へいてん}する。', 'That shop is closing at the end of this month.', 'Этот магазин закрывается в конце месяца.'],
  ], [
    ['{彼|かれ}は{今|こん}シーズン＿＿{引退|いんたい}すると{発表|はっぴょう}した。', ['を限りに', 'を皮切りに', 'をよそに', 'をもとに'], 'He announced he will retire at the end of this season.', 'Он объявил, что завершит карьеру по окончании этого сезона.'],
    ['{本日|ほんじつ}＿＿、この{番組|ばんぐみ}は{終了|しゅうりょう}いたします。', ['を限りに', 'をよそに', 'を問わず', 'に先立って'], 'With today\'s show, this programme comes to an end.', 'Сегодняшним выпуском эта передача завершается.'],
    ['{彼女|かのじょ}は{声|こえ}を＿＿{助|たす}けを{呼|よ}んだ。', ['限りに', '込めて', 'もとに', '中心に'], 'She called for help at the top of her voice.', 'Она во весь голос звала на помощь.'],
  ]),
  p('n-bakari', '〜んばかりに', ['as if about to, all but', 'словно вот-вот, чуть ли не'], [
    ['ない-stem + んばかりに / んばかりの + noun: it looked as if it were about to happen (泣かんばかりに - nearly in tears). する → せんばかり.', 'Основа на ない + んばかりに / んばかりの + сущ.: выглядело так, будто вот-вот случится (泣かんばかりに — чуть не плача). する → せんばかり.'],
    ['Written; it describes how someone or something looks. 言わんばかりに: as if to say.', 'Книжное; описывает вид человека или предмета. 言わんばかりに — словно говоря.'],
  ], [
    ['{彼女|かのじょ}は{泣|な}かんばかりに{頼|たの}んだ。', 'She begged, almost in tears.', 'Она умоляла чуть не плача.'],
    ['{会場|かいじょう}は{割|わ}れんばかりの{拍手|はくしゅ}に{包|つつ}まれた。', 'The hall rang with thunderous applause.', 'Зал утонул в оглушительных аплодисментах.'],
  ], [
    ['{彼|かれ}は「お{前|まえ}のせいだ」と{言|い}わ＿＿、こちらを{見|み}た。', ['んばかりに', 'ないばかりに', 'ずにはいられず', 'ないまでも'], 'He looked at me as if to say "It\'s your fault."', 'Он посмотрел на меня так, словно говорил: «Это ты виноват».'],
    ['{子|こ}どもは{今|いま}にも{泣|な}き{出|だ}さ＿＿{顔|かお}をしていた。', ['んばかりの', 'ないばかりの', 'ずにはいられない', 'なくもない'], 'The child looked as if about to burst into tears.', 'Ребёнок выглядел так, будто вот-вот расплачется.'],
    ['ドアを{壊|こわ}さ＿＿{勢|いきお}いで{叩|たた}いた。', ['んばかりの', 'ないばかりの', 'ずにすむ', 'なくても'], 'He pounded on the door as if to break it down.', 'Он колотил в дверь так, будто хотел её выломать.'],
  ]),
  p('de-are', '〜であれ', ['whether, whoever, whatever it is', 'будь то, кто бы / что бы ни'], [
    ['Noun + であれ: whatever it is, it makes no difference (理由は何であれ - whatever the reason).', 'Существительное + であれ: что бы это ни было, неважно (理由は何であれ — какова бы ни была причина).'],
    ['Two cases: A であれ B であれ - whether A or B. With 誰, 何 or どこ: 誰であれ - whoever it is.', 'Два варианта: A であれ B であれ — будь то A или B. С 誰, 何 или どこ: 誰であれ — кто бы ни был.'],
  ], [
    ['{理由|りゆう}が{何|なん}であれ、{暴力|ぼうりょく}は{許|ゆる}されない。', 'Whatever the reason, violence can\'t be allowed.', 'Какова бы ни была причина, насилие недопустимо.'],
    ['{大人|おとな}であれ{子|こ}どもであれ、ルールは{守|まも}るべきだ。', 'Adult or child, everyone should keep the rules.', 'Взрослый или ребёнок — правила нужно соблюдать.'],
  ], [
    ['{相手|あいて}が{誰|だれ}＿＿、{言|い}うべきことは{言|い}う。', ['であれ', 'であって', 'なのに', 'だけに'], 'Whoever they are, I say what needs saying.', 'Кто бы ни был передо мной, я скажу то, что должен.'],
    ['{晴|は}れであれ{雨|あめ}＿＿、{式|しき}は{予定|よてい}{通|どお}り{行|おこな}う。', ['であれ', 'なので', 'だから', 'なのに'], 'Rain or shine, the ceremony goes ahead as planned.', 'Дождь или солнце — церемония пройдёт по плану.'],
    ['どんな{仕事|しごと}＿＿、{責任|せきにん}を{持|も}ってやるべきだ。', ['であれ', 'であって', 'として', 'にして'], 'Whatever the job, you should do it responsibly.', 'Какой бы ни была работа, делать её надо ответственно.'],
  ]),
];
