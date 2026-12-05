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
