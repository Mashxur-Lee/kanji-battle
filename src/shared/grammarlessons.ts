// 0.9.9.9.9.8 (round 10, the owner: "too many lessons per level … lets combine the lessons we can, for example, desu + ka +
// mo, kono + kore, te + temo ii + tewa ikemasen"): the grammar points (grammar.ts) gathered into lessons of two to four that
// belong together — 219 points, 75 lessons. A lesson teaches each of its points in turn (the formula, how it is used,
// examples, then building a sentence from its pieces), then asks each point's questions. Points are still what is passed
// (kept on the account as before): a lesson is passed once all of its points are.
import { grammarById, plainJp, type GrammarLevel, type GrammarPoint, type Tr } from './grammar';
import { TILE_CUTS } from './grammar-tiles';

export interface GrammarLesson { id: string; level: GrammarLevel; title: Tr; points: GrammarPoint[] }

type Def = [string, string, string[]]; // [en, ru, point ids without the level]
const DEFS: Record<GrammarLevel, Def[]> = {
  N5: [
    ['Saying what something is (and isn\'t)', 'Что это такое (и что — нет)', ['wa-desu', 'janai', 'ka', 'mo']],
    ['This, that and which', 'Это, то и какое', ['kore', 'kosoado', 'question-ka-mo']],
    ['Joining nouns: の, と, や', 'Связываем существительные: の, と, や', ['no', 'to-ya']],
    ['The particles を, に, で, へ', 'Частицы を, に, で, へ', ['wo', 'ni-time', 'de-place', 'he']],
    ['There is…, from … to …', 'Есть…, от … до …', ['aru-iru', 'kara-made']],
    ['Verbs: polite and plain, now and past', 'Глаголы: вежливые и простые, сейчас и в прошлом', ['masu', 'mashita', 'plain']],
    ['Let\'s…, won\'t you…?, shall I…?', 'Давайте…, не хотите ли…?, может, мне…?', ['mashou', 'masenka', 'mashou-ka']],
    ['Wanting and asking for things', 'Хочу и прошу', ['tai', 'hoshii', 'wo-kudasai']],
    ['Adjectives', 'Прилагательные', ['i-adj', 'na-adj', 'deshita', 'kute-de']],
    ['The て-form: please, may, must not', 'Форма на て: пожалуйста, можно, нельзя', ['te-kudasai', 'te-mo-ii', 'te-wa-ikenai']],
    ['Doing now, please don\'t, must', 'Делаю сейчас, не надо, нужно', ['te-iru', 'naide-kudasai', 'nakereba']],
    ['One thing after another', 'Одно за другим', ['te-sequence', 'te-kara', 'mae-ato']],
    ['Because and but', 'Потому что и но', ['kara', 'ga-but']],
    ['Comparing', 'Сравнение', ['yori', 'ichiban']],
    ['Only', 'Только', ['dake', 'shika']],
    ['Likes and skills', 'Нравится и умею', ['suki', 'nominal-no']],
    ['Becoming, choosing, going to do', 'Становиться, выбирать, идти что-то сделать', ['naru', 'ni-suru', 'ni-iku']],
    ['When, already, not yet', 'Когда, уже, ещё не', ['toki', 'mou-mada']],
    ['Ending a sentence: でしょう, ね, よ', 'Конец фразы: でしょう, ね, よ', ['deshou', 'ne-yo']],
  ],
  N4: [
    ['Experiences and examples', 'Опыт и примеры', ['ta-koto', 'tari']],
    ['Plans and intentions', 'Планы и намерения', ['tsumori', 'volitional']],
    ['If: たら, ば, と, なら', 'Если: たら, ば, と, なら', ['tara', 'ba', 'to-cond', 'nara']],
    ['Even if, don\'t have to, without', 'Даже если, не обязательно, не делая', ['temo', 'nakute-mo-ii', 'naide']],
    ['Advice and ability', 'Совет и умение', ['hou-ga-ii', 'potential', 'koto-ga-dekiru']],
    ['Looks like, I hear, it seems, maybe', 'Похоже, говорят, кажется, может быть', ['sou-look', 'sou-hear', 'you-da', 'kamoshirenai']],
    ['Passive and causative', 'Страдательный и побудительный залог', ['passive', 'causative']],
    ['て + しまう, おく, みる', 'て + しまう, おく, みる', ['te-shimau', 'te-oku', 'te-miru']],
    ['States and timing', 'Состояния и момент действия', ['te-aru', 'te-iku-kuru', 'tokoro']],
    ['Giving and receiving', 'Давать и получать', ['giving', 'te-ageru']],
    ['What others want', 'Чего хотят другие', ['te-hoshii', 'tagaru']],
    ['So that, come to', 'Чтобы, стать способным', ['you-ni', 'you-ni-naru']],
    ['Giving reasons', 'Называем причины', ['shi', 'node']],
    ['Too, easy, as … as, the more', 'Слишком, легко, так же как, чем больше', ['sugiru', 'yasui-nikui', 'hodo-nai', 'ba-hodo']],
    ['How, start, finish, while', 'Как, начинать, заканчивать, одновременно', ['kata', 'hajimeru-owaru', 'nagara']],
    ['Quoting and thinking', 'Цитата и мнение', ['to-iu', 'to-omou', 'ka-douka']],
    ['Polite speech and orders', 'Вежливая речь и приказы', ['keigo', 'nasai', 'meireikei']],
  ],
  N3: [
    ['わけ and はず: reasoning', 'わけ и はず: рассуждаем', ['wake-da', 'hazu', 'wake-ga-nai', 'wake-dewa-nai']],
    ['Deciding and making a habit', 'Решаю и стараюсь', ['you-ni-suru', 'koto-ni-suru']],
    ['For, even though', 'Ради, хотя', ['tame-ni', 'noni', 'kuse-ni']],
    ['Nothing but, even, just because', 'Одно лишь, даже, только из-за', ['bakari', 'sae', 'ba-kari-ni']],
    ['Not only…', 'Не только…', ['dake-de-naku', 'ni-kagirazu']],
    ['While, every time, intervals', 'Пока, каждый раз, через', ['uchi-ni', 'tabi-ni', 'oki-ni', 'ta-tokoro']],
    ['As it is, as, in the role of', 'Как есть, как, в качестве', ['toori', 'mama', 'to-shite']],
    ['Have to, should, no need', 'Надо, следует, не нужно', ['nai-to', 'beki', 'koto-wa-nai']],
    ['Seeming and tending', 'Кажется и склонен', ['rashii', 'ppoi', 'gachi', 'ki-ga-suru']],
    ['Instead of', 'Вместо', ['kawari-ni', 'ni-kawatte']],
    ['Thanks to, because of', 'Благодаря, из-за', ['okage-sei', 'ni-tsuki']],
    ['What people say', 'Что говорят', ['ni-yoru-to', 'tte', 'kke', 'nante']],
    ['Supposing and considering', 'Если предположить и для', ['to-shitara', 'ni-shite-wa']],
    ['About, while, both … and', 'Примерно, с другой стороны, и … и', ['kurai', 'ippou', 'mo-sureba']],
    ['Pretending and showing', 'Притворяться и показывать', ['furi-o-suru', 'te-miseru', 'te-yaru']],
  ],
  N2: [
    ['For, towards, about', 'Для, по отношению к, о', ['ni-totte', 'ni-taishite', 'ni-tsuite']],
    ['By, according to, based on', 'Посредством, в зависимости от, на основе', ['ni-yotte', 'ni-oujite', 'ni-motozuite']],
    ['Compared with, along, against', 'По сравнению, вдоль, вопреки', ['ni-kurabete', 'ni-sotte', 'ni-hanshite']],
    ['Changing together', 'Меняется вместе с', ['ni-tsurete', 'ni-tomonatte', 'to-tomo-ni']],
    ['In, throughout, when it comes to', 'В, на протяжении, что касается', ['ni-oite', 'ni-wataru', 'ni-kakete-wa']],
    ['Must be, can\'t, have no choice', 'Наверняка, нельзя, приходится', ['ni-chigainai', 'wake-ni-ikanai', 'zaru-o-enai', 'nai-koto-wa-nai']],
    ['Precisely, besides, considering', 'Именно, вдобавок, для', ['koso', 'ue-ni', 'wari-ni']],
    ['As long as, as far as, now that', 'Пока, насколько, раз уж', ['kagiri', 'kagiri-dewa', 'kara-ni-wa']],
    ['Regrets and もの', 'Сожаление и もの', ['ba-yokatta', 'mono-da', 'mono-no']],
    ['While and in the middle of', 'Одновременно и в разгар', ['tsutsu', 'tsuide-ni', 'saichuu']],
    ['Before, after, as soon as', 'До, после, как только', ['uede', 'ni-sakidatte', 'shidai']],
    ['Without, whole, rather than, cannot', 'Без, целиком, чем, не могу', ['nuki-de', 'goto', 'kurai-nara', 'kaneru']],
  ],
  N1: [
    ['As soon as', 'Как только', ['ya-ina-ya', 'nari', 'ga-hayai-ka', 'sobakara']],
    ['Although and no matter', 'Хотя и как бы ни', ['nagara-mo', 'to-wa-ie', 'to-iedomo', 'you-ga']],
    ['Over, ignoring, starting with', 'Вокруг, не обращая внимания, начиная с', ['o-megutte', 'o-yoso-ni', 'o-kawakiri-ni']],
    ['Nothing but, merely, no need', 'Не что иное, всего лишь, незачем', ['ni-hoka-naranai', 'ni-suginai', 'made-mo-nai', 'made-da']],
    ['Cannot help, forced to', 'Не могу не, вынужден', ['zu-ni-wa-irarenai', 'o-kinjienai', 'o-yogi-naku']],
    ['By means of, in line with, in order to', 'Посредством, в соответствии, чтобы', ['o-motte', 'ni-soku-shite', 'beku']],
    ['Feelings and what is unique', 'Чувства и неповторимое', ['kagiri-da', 'nara-dewa', 'ni-katakunai']],
    ['Judging from, because, as for', 'Судя по, поскольку, что касается', ['kara-suru-to', 'to-atte', 'to-kitara']],
    ['In the end, once, will not', 'В итоге, стоит только, не стану', ['ageku', 'tara-saigo', 'mai']],
    ['Without meaning to, without doing', 'Невольно, не делая', ['tomo-naku', 'nagara-ni', 'koto-nashi-ni']],
    ['Covered in, nothing but, extremely', 'Весь в, сплошь, крайне', ['mamire', 'zukume', 'kiwamari-nai']],
    ['Worth, depending on', 'Достойный, в зависимости от', ['ni-taru', 'ikan']],
  ],
};

export const GRAMMAR_LESSONS: GrammarLesson[] = (Object.entries(DEFS) as [GrammarLevel, Def[]][]).flatMap(([level, defs]) =>
  defs.map(([en, ru, ids], i): GrammarLesson => ({
    id: `${level.toLowerCase()}-l${String(i + 1).padStart(2, '0')}`, level, title: { en, ru },
    points: ids.map((x) => grammarById(`${level.toLowerCase()}-${x}`)).filter((g): g is GrammarPoint => !!g),
  })));
export const lessonsOf = (level: GrammarLevel) => GRAMMAR_LESSONS.filter((l) => l.level === level);
export const lessonById = (id: string) => GRAMMAR_LESSONS.find((l) => l.id === id) ?? null;
/** the lesson a grammar point is taught in */
export const lessonOfPoint = (pointId: string) => GRAMMAR_LESSONS.find((l) => l.points.some((p) => p.id === pointId)) ?? null;
export const lessonPassed = (l: GrammarLesson, passed: ReadonlySet<string>) => l.points.every((p) => passed.has(p.id));

/**
 * 0.9.9.9.9.9 (round 2, the owner: "in the final quiz about all topics, shuffle the order, right now it is 3 questions from
 * the 1st topic, 3 from the 2nd and so on … they might confuse the similar topics a lot, so if they make a mistake you need
 * to explain why it is not the other one"): a lesson's questions mixed — never one topic twice running when it can be helped
 */
export function mixedOrder<T extends { g: GrammarPoint }>(items: T[], rnd = Math.random): T[] {
  const repeats = (a: T[]) => a.reduce((n, x, k) => n + (k > 0 && a[k - 1].g === x.g ? 1 : 0), 0);
  let best: T[] = items, bestN = Infinity;
  for (let tries = 0; tries < 60 && bestN > 0; tries++) {
    const a = [...items];
    for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; }
    const n = repeats(a);
    if (n < bestN) { best = a; bestN = n; }
  }
  return best;
}
/**
 * (round 2) the lesson's other topic a wrong choice belongs to, to say why it isn't that one: one of its pattern's words
 * (この in この・その・あの・どの), else the answer to one of its questions. Null when the choice is part of the right topic
 * too (は in AはBじゃありません for AはBです), or only a wrong form. (Not the rest of the level: there the same kana is
 * often another thing — が the subject, not 〜が "but".)
 */
const patternWords = (p: GrammarPoint) => formulasOf(p.pattern).flatMap((f) => f.filter((x) => !x.slot).flatMap((x) => x.text.split('・').map((w) => w.trim())));
const answersOf = (p: GrammarPoint) => p.questions.map((q) => plainJp(q.options[0]).trim());
export function pointOfChoice(choice: string, g: GrammarPoint, l: GrammarLesson): GrammarPoint | null {
  const c = plainJp(choice).trim();
  if (patternWords(g).includes(c) || answersOf(g).includes(c)) return null;
  const others = l.points.filter((p) => p !== g);
  return others.find((p) => patternWords(p).includes(c)) ?? others.find((p) => answersOf(p).includes(c)) ?? null;
}

/**
 * 0.9.9.9.9.9 (round 3, the owner, in the lesson "Looks like, I hear, it seems, maybe": "let's make all 4 options そうです,
 * ようです, みたいです and かもしれない, and they will not change, the questions will change and the user will choose based on
 * what's needed - don't forget about explaining after each answer"): a lesson whose topics fill the same gap can have a
 * drill for its final questions - the same choices, in the same order, every time, and sentences where the Japanese itself
 * shows which one fits (the translation comes after the answer: "it looks like" / "I hear" would give it away). Each
 * question says why. As many per topic as the topic's own questions, so a topic is passed the same way (all but one right).
 */
export interface DrillQuestion extends Tr {
  /** the sentence, ＿＿ for the gap */
  jp: string;
  /** the right choice (its place in `choices`) and the topic it is */
  answer: number; point: string;
  /** why this one - and not the others */
  why: Tr;
}
export interface LessonDrill {
  choices: string[];
  /** the topic each choice stands for (null: more than one - そうです is "looks like" after a stem, "I hear" after だ) */
  points: Array<string | null>;
  questions: DrillQuestion[];
}
const DRILLS: Record<string, LessonDrill> = {
  // N4, lesson 6: Looks like, I hear, it seems, maybe
  'n4-l06': {
    choices: ['そうです', 'ようです', 'みたいです', 'かもしれません'],
    points: [null, 'n4-you-da', 'n4-you-da', 'n4-kamoshirenai'],
    questions: [
      // looks like: a stem, or an い-adjective without its い - only そう goes there
      { jp: '{空|そら}が{暗|くら}いですね。{雨|あめ}が{降|ふ}り＿＿。', answer: 0, point: 'n4-sou-look', en: 'The sky is dark. It looks like it\'s going to rain.', ru: 'Небо тёмное. Похоже, пойдёт дождь.',
        why: { en: '降り is the stem (from 降ります): only そうです, "looks like", goes after a stem. The other three need the plain form 降る.', ru: '降り — основа глагола (от 降ります): после основы ставится только そうです, «похоже». Остальным трём нужна простая форма 降る.' } },
      { jp: 'このケーキはおいし＿＿。', answer: 0, point: 'n4-sou-look', en: 'This cake looks delicious.', ru: 'Этот торт выглядит вкусным.',
        why: { en: 'おいし has lost its い: an い-adjective drops い before そうです (looks …). ようです, みたいです and かもしれません take the whole word, おいしい.', ru: 'У おいし нет い: い-прилагательное теряет い перед そうです (выглядит…). ようです, みたいです и かもしれません берут слово целиком — おいしい.' } },
      { jp: 'この{辞書|じしょ}はよさ＿＿。', answer: 0, point: 'n4-sou-look', en: 'This dictionary looks good.', ru: 'Этот словарь выглядит хорошим.',
        why: { en: 'よさ is いい before そう: いい → よさそう, "looks good". The other three would need いい.', ru: 'よさ — это いい перед そう: いい → よさそう, «выглядит хорошим». Остальным трём нужно いい.' } },
      // I hear: だ before the gap - only そう (hearsay) follows だ
      { jp: '{天気予報|てんきよほう}によると、{明日|あした}は{雨|あめ}だ＿＿。', answer: 0, point: 'n4-sou-hear', en: 'The weather forecast says it will rain tomorrow.', ru: 'По прогнозу погоды, завтра будет дождь.',
        why: { en: 'によると names where you heard it, and だ comes before the gap: only そうです, "I hear", follows だ (雨だそうです). ようです would need の (雨のよう), みたいです and かもしれません the noun alone (雨みたい, 雨かもしれない).', ru: 'によると называет источник, а перед пропуском стоит だ: после だ идёт только そうです, «говорят» (雨だそうです). ようです нужно の (雨のよう), みたいです и かもしれません — одно существительное (雨みたい, 雨かもしれない).' } },
      { jp: '{友|とも}だちの{話|はなし}では、あの{町|まち}はとても{静|しず}かだ＿＿。', answer: 0, point: 'n4-sou-hear', en: 'My friend says that town is very quiet.', ru: 'Друг говорит, что тот город очень тихий.',
        why: { en: '静かだ + そうです: what someone told you, "I hear". "Looks quiet" would be 静かそう, with no だ; ようです needs な (静かなよう).', ru: '静かだ + そうです: то, что вам рассказали, «говорят». «Выглядит тихим» — 静かそう, без だ; ようです нужно な (静かなよう).' } },
      { jp: '{田中|たなか}さんのお{兄|にい}さんは{医者|いしゃ}だ＿＿。', answer: 0, point: 'n4-sou-hear', en: 'I hear Tanaka\'s older brother is a doctor.', ru: 'Говорят, старший брат Танаки — врач.',
        why: { en: 'A noun + だ before the gap: そうです, "I hear". You can\'t see that someone is a doctor - you were told.', ru: 'Существительное + だ перед пропуском: そうです, «говорят». Что он врач, не видно — вам это сказали.' } },
      // it seems / like: まるで, and の or な before ようです, the noun alone before みたいです
      { jp: 'この{景色|けしき}は、まるで{絵|え}の＿＿。', answer: 1, point: 'n4-you-da', en: 'This view is just like a painting.', ru: 'Этот вид — прямо как картина.',
        why: { en: 'まるで, "just like", goes with ようです or みたいです. After の it is ようです (絵のよう); みたいです takes the noun alone (絵みたい).', ru: 'まるで, «прямо как», сочетается с ようです или みたいです. После の — ようです (絵のよう); みたいです берёт существительное без の (絵みたい).' } },
      { jp: '{彼|かれ}の{日本語|にほんご}は、まるで{日本人|にほんじん}＿＿。', answer: 2, point: 'n4-you-da', en: 'His Japanese is just like a Japanese person\'s.', ru: 'Его японский — прямо как у японца.',
        why: { en: 'まるで + a noun with nothing in between: みたいです (日本人みたい). ようです would need の (日本人のよう).', ru: 'まるで + существительное, между ними ничего: みたいです (日本人みたい). ようです нужно の (日本人のよう).' } },
      { jp: '{山田|やまだ}さんは{今日|きょう}、{暇|ひま}な＿＿。', answer: 1, point: 'n4-you-da', en: 'Yamada seems to be free today.', ru: 'Ямада сегодня, кажется, свободен.',
        why: { en: 'A な-adjective keeps な before ようです (暇なようです): a guess from what you see. みたいです and かもしれません take 暇 alone; "looks free" would be 暇そう.', ru: 'Перед ようです な-прилагательное сохраняет な (暇なようです): догадка по тому, что видно. みたいです и かもしれません берут просто 暇; «выглядит свободным» — 暇そう.' } },
      // maybe: もしかしたら / もしかすると go with かもしれません
      { jp: 'もしかしたら、{明日|あした}は{雪|ゆき}＿＿。', answer: 3, point: 'n4-kamoshirenai', en: 'Maybe it will snow tomorrow.', ru: 'Может быть, завтра пойдёт снег.',
        why: { en: 'もしかしたら, "maybe", goes with かもしれません: you are about 50% sure. After a bare noun only かもしれません or みたいです fit, and みたいです is a guess from what you see, not a "maybe".', ru: 'もしかしたら, «может быть», сочетается с かもしれません: уверенность примерно 50%. После голого существительного подходят только かもしれません или みたいです, а みたいです — догадка по увиденному, не «может быть».' } },
      { jp: 'もしかすると、{兄|あに}はもう{家|いえ}に{帰|かえ}った＿＿。', answer: 3, point: 'n4-kamoshirenai', en: 'My brother might have gone home already.', ru: 'Может быть, брат уже ушёл домой.',
        why: { en: 'もしかすると, "perhaps", asks for かもしれません. ようです and みたいです say you have seen signs of it; そうです after 帰った would mean someone told you.', ru: 'もしかすると, «возможно», требует かもしれません. ようです и みたいです — вы видели признаки; そうです после 帰った значило бы, что вам сказали.' } },
      { jp: '{来週|らいしゅう}の{試合|しあい}は、もしかしたら{中止|ちゅうし}＿＿。', answer: 3, point: 'n4-kamoshirenai', en: 'Next week\'s match might be cancelled.', ru: 'Матч на следующей неделе, может быть, отменят.',
        why: { en: 'もしかしたら again: かもしれません. 中止 is a noun, so ようです would need の and そうです would need だ.', ru: 'Снова もしかしたら: かもしれません. 中止 — существительное, поэтому ようです нужно の, а そうです — だ.' } },
    ],
  },
};
export const drillOf = (l: GrammarLesson): LessonDrill | null => DRILLS[l.id] ?? null;
/** every drill's sentences, the gap filled (for the voices and the word check) */
export const drillLines = (): string[] => Object.values(DRILLS).flatMap((d) => d.questions.map((q) => q.jp.replace('＿＿', d.choices[q.answer])));
/** how many final questions a lesson has */
export const quizSize = (l: GrammarLesson) => drillOf(l)?.questions.length ?? l.points.reduce((n, p) => n + p.questions.length, 0);

/** a sentence's pieces in its own markup ({漢字|かな} kept whole) — `key`: "<point id>:e<n>" / ":q<n>" */
export function tilesOf(markup: string, key: string): string[] | null {
  const c = TILE_CUTS[key];
  if (c === undefined) return null;
  const cuts = c ? c.split(',').map(Number) : [];
  const out: string[] = [];
  let a = 0;
  for (const p of [...cuts, markup.length]) { out.push(markup.slice(a, p)); a = p; }
  return out;
}

/**
 * a pattern as a formula: its slots (A, B, V, N, 〜 — what you put in) and the fixed part between them —
 * 'AはBです' → [A] + は + [B] + です
 */
/** a formula for each way the pattern can be said ('AはBより〜・BよりAのほうが〜': two) — one if the ・ only lists words */
export function formulasOf(pattern: string): { slot: boolean; text: string }[][] {
  const alts = pattern.replace(/\s*\([^)]*\)\s*/g, '').split('・');
  const fs = alts.map(formulaOf);
  return alts.length > 1 && fs.every((f) => f.some((p) => p.slot)) ? fs : [formulaOf(pattern)];
}
export function formulaOf(pattern: string): { slot: boolean; text: string }[] {
  pattern = pattern.replace(/\s*\([^)]*\)\s*/g, ''); // ("〜に (time, place of being)": the note isn't part of it)
  if (/[a-z]{3,}/i.test(pattern)) return [{ slot: false, text: pattern }]; // ("い-adjectives": no formula to draw)
  const out: { slot: boolean; text: string }[] = [];
  for (const part of pattern.split(/(〜|[A-DNV](?![a-z]))/).filter(Boolean)) {
    const slot = /^(〜|[A-DNV])$/.test(part);
    out.push({ slot, text: slot ? (part === '〜' ? '…' : part) : part });
  }
  return out;
}
