// 0.9.9.9.9.8 (round 10, the owner: "too many lessons per level … lets combine the lessons we can, for example, desu + ka +
// mo, kono + kore, te + temo ii + tewa ikemasen"): the grammar points (grammar.ts) gathered into lessons of two to four that
// belong together — 219 points, 75 lessons (0.9.9.9.9.9 round 4: 251 in 85; round 6: 284 in 94; round 7: 320 in 103). A lesson teaches each of its points in turn (the formula, how it is used,
// examples, then building a sentence from its pieces), then asks each point's questions. Points are still what is passed
// (kept on the account as before): a lesson is passed once all of its points are.
import { grammarById, plainJp, type GrammarLevel, type GrammarPoint, type Tr } from './grammar';
import { TILE_CUTS } from './grammar-tiles';
import { BUILD } from './grammarbuild';
import type { LessonDrill } from './grammardrill';
import { DRILLS_N5 } from './grammardrills-n5';
import { DRILLS_N4 } from './grammardrills-n4';
import { DRILLS_N3 } from './grammardrills-n3';
import { DRILLS_N2 } from './grammardrills-n2';
import { DRILLS_N1 } from './grammardrills-n1';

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
    // (0.9.9.9.9.9 round 8: from Minna no Nihongo I)
    ['Where things are, and counting', 'Где что находится, и счёт', ['koko', 'ichi', 'wa-ga', 'josuushi']],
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
    // (0.9.9.9.9.9 round 6)
    ['In case, you only need to, I wonder', 'В случае, достаточно, интересно', ['baai', 'ba-ii', 'kana']],
    // (0.9.9.9.9.9 round 8: from Minna no Nihongo I and II)
    ['Explaining, asking kindly, describing', 'Объясняем, вежливо просим, описываем', ['n-desu', 'te-itadakemasenka', 'te-reason', 'rentai']],
    ['Seen and heard, how, and verb pairs', 'Видно и слышно, «как» и пары глаголов', ['mieru-kikoeru', 'adverb', 'jita']],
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
    // (0.9.9.9.9.9 round 4, the owner: "many more are missing … they are grammar topics as well that appear on JLPT frequently")
    ['The moment, about to, half-done', 'В тот же миг, вот-вот, недоделанный', ['totan', 'you-to-suru', 'kakeru']],
    ['Unbearably, of course, surely', 'Невыносимо, само собой, наверняка', ['te-tamaranai', 'wa-mochiron', 'ni-kimatte-iru']],
    ['Covered in, a touch of, all the way', 'Весь в, слегка, до конца', ['darake', 'gimi', 'kiru']],
    ['Just because, although, far from', 'Только потому что, хотя, не то что', ['kara-to-itte', 'to-itte-mo', 'dokoro-ka']],
    // (0.9.9.9.9.9 round 6, the owner: "many other more that are common in N2, N3 and other levels" - four to a lesson, so a
    // level doesn't grow too long)
    ['Advice, the rule, no way, if only', 'Совет, правило, никак, вот бы', ['koto-da', 'koto-ni-natte-iru', 'you-ga-nai', 'ba-noni']],
    ['Only after, not until, just as, the first in a while', 'Лишь после, не раньше, как раз когда, впервые за', ['te-hajimete', 'te-kara-de-nai-to', 'tokoro-e', 'buri']],
    ['という: I hear, rather than, speaking of', 'という: говорят, скорее, кстати о', ['to-iu-koto-da', 'to-iu-yori', 'to-ieba']],
    ['So much, without, made for, it\'s just that', 'Настолько, не делая, для, просто потому что', ['hodo', 'zu-ni', 'muki-muke', 'mono-dakara']],
    // (0.9.9.9.9.9 round 7, the owner's JLPT books: what their grammar indexes teach that the game didn't have yet)
    ['While, on the occasion, again, probably', 'Пока, при, заново, наверное', ['aida', 'sai', 'naosu', 'darou']],
    ['Lists, put-downs, not to mention, polite requests', 'Перечень, пренебрежение, не говоря уже, вежливые просьбы', ['toka', 'nanka', 'wa-motoyori', 'o-kudasaru']],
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
    // (0.9.9.9.9.9 round 4, the owner: "there is no kagiri, that has a lot of types, and many more are missing")
    ['限り: only, the best, of all times, not always', '限り: только, лучше всего, как назло, не всегда', ['ni-kagiri', 'ni-kagiru', 'ni-kagitte', 'to-wa-kagiranai']],
    ['Regardless, despite, a risk', 'Независимо, несмотря на, опасность', ['ni-kakawarazu', 'ni-mo-kakawarazu', 'osore']],
    ['Started by, through, centred on, made from', 'С чего началось, через, вокруг, на основе', ['o-kikkake-ni', 'o-tsuujite', 'o-chuushin-ni', 'o-moto-ni']],
    ['Ever since, too much, no way', 'С тех пор, от избытка, ни за что', ['te-irai', 'amari', 'kkonai']],
    // (0.9.9.9.9.9 round 6)
    ['On the other hand, more and more, on top of, starting with', 'С другой стороны, всё больше, вдобавок, начиная с', ['hanmen', 'ippou-da', 'ni-kuwaete', 'o-hajime']],
    ['Regardless, leaving aside, even if', 'Независимо, оставим в стороне, даже если', ['o-towazu', 'wa-tomokaku', 'ni-shiro']],
    ['If only I could, hard to, could, as if', 'Если бы только, трудно, может, будто', ['mono-nara', 'gatai', 'uru', 'ka-no-you-ni']],
    ['After much, to my surprise, unless, from the fact', 'После долгих, к удивлению, пока не, из того что', ['sue-ni', 'koto-ni', 'nai-koto-ni-wa', 'koto-kara']],
    // (0.9.9.9.9.9 round 7, the owner's JLPT books)
    ['Such as, except, only, it is … but', 'Такие как, кроме, только, -то … но', ['to-itta', 'o-nozoite', 'kiri', 'koto-wa-ga']],
    ['If it goes on like this, unless, whatever it takes', 'Если так пойдёт, если не, любой ценой', ['te-ite-wa', 'you-de-wa', 'de-nakereba', 'te-demo']],
    ['With feeling, under, no way, what with', 'С чувством, под, ни за что, то … то', ['o-komete', 'no-moto', 'mono-ka', 'yara']],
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
    // (0.9.9.9.9.9 round 4: を限りに, a kind of 限り, and other points the JLPT asks often)
    ['Let alone, even, not even one', 'Не говоря уже, даже, ни единого', ['wa-oroka', 'sura', 'taritomo']],
    ['The last, as if about to, whatever', 'В последний раз, словно вот-вот, что бы ни', ['o-kagiri-ni', 'n-bakari', 'de-are']],
    // (0.9.9.9.9.9 round 7, the owner's JLPT books)
    ['Two aims, alongside, on the pretext', 'Заодно, параллельно, под предлогом', ['katagata', 'katawara', 'gatera', 'ni-kakotsukete']],
    ['Because, in order to, in spite of', 'Из-за, ради, несмотря на', ['yue', 'koto-tote', 'n-ga-tame', 'o-oshite']],
    ['All the way to, beyond, unlike, even more than', 'Вплоть до, не ограничиваясь, в отличие, ещё больше', ['ni-itaru-made', 'ni-todomarazu', 'ni-hikikae', 'ni-mo-mashite']],
    ['Just when I thought, a tendency, the height of, even to think', 'Думал было, склонность, верх, даже подумать', ['ka-to-omoikiya', 'kirai-ga-aru', 'no-itari', 'dani']],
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
 * 0.9.9.9.9.9 (round 3, the owner: "all topics should be that way"): every lesson's final questions are a drill - the
 * lesson's own forms as the choices, the same every time, the sentence showing which one fits, a why after each answer
 * (grammardrill.ts; the drills themselves in grammardrills-n5.ts … grammardrills-n1.ts)
 */
export type { DrillQuestion, LessonDrill } from './grammardrill';
const DRILLS: Record<string, LessonDrill> = { ...DRILLS_N5, ...DRILLS_N4, ...DRILLS_N3, ...DRILLS_N2, ...DRILLS_N1 };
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

// 0.9.9.9.9.9 (round 3, the owner: "the build the sentence task just asks you to build the example sentence which is already
// written above in examples, it should be a new sentence which is not shown yet, and it should also explain why it was that
// way"): the sentence is the one grammarbuild.ts names for the point (one of its own question sentences), with why it goes
// that way. A fixed phrase is never cut into pieces (や否|や, とは|いえ came out of the word splitter), and a long sentence
// is brought down to 8 pieces by putting its shortest piece back on the one before it (a particle on its word).
const GLUE = ['や否や', 'とはいえ', 'いえども', '違いない', 'ほかならない', '禁じ得ない', '早いか', '余儀なく', '皮切り', 'ならでは', 'いただけませんか']; // (0.9.9.9.9.9 round 8: not いた|だけ|ません|か)
const MAX_TILES = 8;
export function fitTiles(tiles: string[]): string[] {
  const t = [...tiles];
  const join = (i: number) => t.splice(i, 2, t[i] + t[i + 1]);
  for (const phrase of GLUE) {
    for (let again = true; again;) {
      again = false;
      const plain = t.map((x) => plainJp(x));
      const at = plain.join('').indexOf(phrase);
      if (at < 0) break;
      // the pieces that lie wholly inside the phrase are one piece
      let pos = 0;
      for (let i = 0; i < t.length - 1; i++) {
        // (a piece's own 、 or 。 after the phrase doesn't count: や否|や、)
        const s = pos, e = pos + plain[i].length, e2 = e + plain[i + 1].replace(/[。、！？!?」]+$/, '').length;
        if (s >= at && e2 <= at + phrase.length) { join(i); again = true; break; }
        pos = e;
      }
    }
  }
  // (0.9.9.9.9.9 round 6: a lone ん is never a piece - したん|だ, not した|ん|だ)
  for (let i = t.length - 1; i > 0; i--) if (plainJp(t[i]) === 'ん') join(i - 1);
  // (a kana-only piece — a particle — goes first: 部屋|に → 部屋に, not 部屋に|誰 → 部屋に誰)
  const weight = (x: string) => plainJp(x).length + (/[一-鿿゠-ヿ]/.test(plainJp(x)) ? 10 : 0);
  while (t.length > MAX_TILES) {
    let k = 1;
    for (let i = 2; i < t.length; i++) if (weight(t[i]) < weight(t[k])) k = i;
    join(k - 1);
  }
  return t;
}
/** 0.9.9.9.9.9 (round 6): a piece (markup) cut where its plain text has n letters before - null inside a {漢字|かな} word */
function cutAt(x: string, n: number): [string, string] | null {
  let plain = 0;
  for (let i = 0; i < x.length;) {
    if (plain === n) return [x.slice(0, i), x.slice(i)];
    if (x[i] === '{') { const bar = x.indexOf('|', i), end = x.indexOf('}', i); if (bar < 0 || end < 0) return null; plain += bar - i - 1; i = end + 1; } else { plain++; i++; }
    if (plain > n) return null;
  }
  return null;
}
/**
 * 0.9.9.9.9.9 (round 6, while adding the owner's "many other more" topics: the word splitter cut こと|に|なって|いる, と|いう|より,
 * かの|よう|に - the very form the lesson teaches came apart): the form - what fills the question's gap, `len` letters from
 * `at` - is one piece. Where the form starts with a particle right after a word (父に|代わって → 父|に代わって), that piece
 * is cut there; anywhere else the piece goes into the form whole - a verb keeps its endings (飲みません, しようがない, as
 * grammar-tiles.mts cut them) - and its 、 or 。 stays on.
 */
const PARTICLE_START = /^(から|まで|より|で(?![すし])|[にをはとがもへのや])/; // (not です, でした: a word's own ending)
export function glueForm(tiles: string[], at: number, len: number, formText: string): string[] {
  const out: string[] = [];
  const end = at + len;
  let pos = 0, form: string | null = null;
  for (const x of tiles) {
    const s = pos, e = pos + plainJp(x).length;
    pos = e;
    if (e <= at || s >= end) { if (form !== null) { out.push(form); form = null; } out.push(x); continue; }
    let piece = x, tail = '';
    if (s < at && PARTICLE_START.test(formText)) {
      const c = cutAt(piece, at - s);
      if (c && /[一-鿿々゠-ヿ]$/.test(plainJp(c[0]))) { out.push(c[0]); piece = c[1]; }
    }
    if (e > end) {
      const c = cutAt(piece, plainJp(piece).length - (e - end));
      if (c && PARTICLE_START.test(plainJp(c[1])) && plainJp(c[1]).replace(/[。、！？!?」]+$/, '').length > 1) { piece = c[0]; tail = c[1]; }
    }
    form = (form ?? '') + piece;
    if (tail) { out.push(form, tail); form = null; }
  }
  if (form !== null) out.push(form);
  return out;
}
/** a point's "Build the sentence": the sentence (markup), its pieces, its translation and why it goes that way */
export function buildOf(g: GrammarPoint): { jp: string; tiles: string[]; tr: Tr; why: Tr } | null {
  const b = BUILD[g.id];
  const q = b && g.questions[b[0]];
  if (!q) return null;
  const jp = q.jp.replace(/＿＿/, q.options[0]);
  const tiles = tilesOf(jp, `${g.id}:q${b[0]}`);
  if (!tiles || tiles.length < 3) return null;
  // (round 6: the lesson's own form one piece, when that still leaves three or more)
  const glued = glueForm(tiles, plainJp(q.jp.split('＿＿')[0]).length, plainJp(q.options[0]).length, plainJp(q.options[0]));
  return { jp, tiles: fitTiles(glued.length >= 3 ? glued : tiles), tr: { en: q.en, ru: q.ru }, why: { en: b[1], ru: b[2] } };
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
