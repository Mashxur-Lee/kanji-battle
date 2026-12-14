// 0.9.9.9.9.9 (round 7): a way to remember each kana — the owner's folder of books had one on kana pictures, and the
// game had none. These are our own (written for Kanji Wizards, not taken from any book): a picture in the shape and
// a word with the sound, in English and in Russian (a Russian hook needs a Russian word with that sound, so the two
// are written separately, not translated). The sound is between *stars* (shown in bold). Voiced kana and the
// combinations get theirs from their base kana; the rules (small っ, long vowels, particles …) are a card of their own.
import { KANA_BY_CHAR, type KanaCell } from './kanachart';

type Hook = [en: string, ru: string];

export const KANA_HOOKS: Record<string, Hook> = {
  // ── hiragana ──
  'あ': ['An *a*crobat swinging round a pole - the cross is the pole, the loop is the swing.', '*А*кробат крутится вокруг шеста: крестик - шест, петля - его полёт.'],
  'い': ['Two *ea*gle feathers drifting down side by side.', 'Две *и*глы, наклонённые друг к другу.'],
  'う': ["Someone doubled over going '*oo*f!' - the dash is their hat flying off.", '*У*хо: изгиб - само ухо, чёрточка над ним - прядь волос.'],
  'え': ['A runner leaning over the *e*nd line - the dash is the head.', '*Э*стафета: бегун с чёрточкой-головой рвётся к финишу.'],
  'お': ['*Oh*! あ spun so fast a drop flew off - the dash on the right.', '*О*й! あ так раскрутилась, что отлетела капля - чёрточка справа.'],
  'か': ['A *ka*rate chop: power (力) and the spark of the hit beside it.', '*Ка*ратэ: сила (力) и искра удара рядом.'],
  'き': ["A ship's mast with two yards, and the curved *kee*l below.", 'Мачта с двумя реями, а внизу изогнутый *ки*ль.'],
  'く': ["A *cou*gar's hind leg, bent and ready to pounce.", '*Ку*знечик: его согнутая задняя лапка.'],
  'け': ['Two *ke*ndo swords: one plain, one with its guard (the bar) and a bent tip.', '*Ке*ндо: два меча - один простой, у другого гарда-перекладина.'],
  'こ': ['Two *ko*i fish swimming, one above the other.', 'Два карпа *ко*и плывут один над другим.'],
  'さ': ['き with one bar fewer: a little *sa*ilboat with a single yard.', 'Как き, но с одной перекладиной: *са*мый маленький кораблик.'],
  'し': ["A *shee*p herder's crook, turned upside down.", 'Хвост *ши*ншиллы: свисает и загибается вверх.'],
  'す': ['A *sw*ing: the rope loops once round the branch and hangs down.', '*Су*мка на вешалке: петля ручки вокруг перекладины.'],
  'せ': ['A table *se*t for one: a long top, a short leg, and a leg bent into a foot.', '*Се*рвировочный столик: столешница, короткая ножка и согнутая.'],
  'そ': ['*So*da poured from high up: a zigzag stream, then a swirl in the glass.', '*Со*к льётся зигзагом и закручивается в стакане.'],
  'た': ['A *ta*ll signpost (十) with two koi (こ) beside it.', '*Та*бличка на столбе (十), а рядом два карпа (こ).'],
  'ち': ["A 5 with its top crossed - count to five and say '*chee*se'!", 'Цифра 5 с перечёркнутым верхом: *чи*сло пять.'],
  'つ': ["A *zu*cchini lying on its side - say it the Italian way, '*tsu*-kini'.", 'Изогнутый *цу*кини лежит на боку.'],
  'て': ['A capital T with its leg bent back: *te*.', 'Буква Т с подогнутой ножкой: *те*.'],
  'と': ["A *to*ad's open mouth catching a fly - the short stroke.", 'Раскрытый рот жабы ловит мошку (короткий штрих) - *то*чно в цель.'],
  'な': ["A cross, a tick and a *kn*ot below - tie a knot so you don't forget: *na*.", 'Крестик, капля и узелок *на* память.'],
  'に': ['A *ni*che: a pillar with two shelves (こ) beside it.', '*Ни*ша: колонна и две полки (こ) рядом.'],
  'ぬ': ['*Noo*dles twirled round chopsticks - with a loop at the end (め has none).', 'Лапша, *ну*, накрученная на палочки - с петелькой на конце (у め её нет).'],
  'ね': ['A cat curling its tail round a post - *ne*ko means cat.', 'Кошка обвила хвостом столбик - *не*ко значит «кошка».'],
  'の': ['A *no*ught drawn in one swirl, the pen sliding off at the end.', '*Но*ль, нарисованный одним завитком.'],
  'は': ["A post and a coat *ha*nger: the cross is the peg, the loop is the coat. As a particle (the topic) it's said *wa*.", '*Ха*лат висит на вешалке: столбик и крестик с петлёй. Как частица (тема) читается *ва*.'],
  'ひ': ['A *hea*vy hammock sagging between two trees.', '*Хи*трая улыбка до ушей.'],
  'ふ': ['A *foo*tballer celebrating: head, body and both arms flung out.', '*Фу*тболист празднует гол: голова, тело и руки в стороны.'],
  'へ': ["A little hill - a *he*n walks up and over. As a particle (to, toward) it's said *e*.", 'Горка: залез, съехал - *хе*-хей! Как частица («в сторону») читается *э*.'],
  'ほ': ['は with a shelf on top for the hat: *ho*ld my hat.', 'は с полочкой сверху: *хо*зяин повесил и шапку.'],
  'ま': ["A *ma*rionette's cross with two bars, and the string looping below.", '*Ма*рионетка: крестовина с двумя планками и петля нити внизу.'],
  'み': ['A river *mea*nders in a loop, runs on, and a little bridge crosses it.', 'Река петляет и течёт дальше, а её пересекает *ми*ниатюрный мостик.'],
  'む': ['A leash looped round a post, and a *moo*ching fly (the dot) beside it.', 'Поводок вокруг столбика, а рядом *му*ха (точка).'],
  'め': ['め sounds like 目, eye: an eye with a lash across it - *me*. (ぬ has a loop at the end.)', 'め звучит как 目, «глаз»: глаз с ресницей поперёк - *ме*. (У ぬ на конце петля.)'],
  'も': ['A fishhook with two worms on it: *mo*re bait, *mo*re fish.', '*Мо*рская удочка: крючок с двумя червяками.'],
  'や': ['A *ya*cht: the curved sail, a little flag, and the mast.', '*Я*хта: изогнутый парус, флажок и мачта.'],
  'ゆ': ['On bathhouse curtains in Japan: ゆ, hot water (湯, *yu*) - a tub with the steam rising through it.', 'Так пишут на шторах японских бань: ゆ - горячая вода (湯, *ю*), бочка и пар сквозь неё.'],
  'よ': ['A *yo*ga pose: arm out to the side, one leg folded into a loop.', '*Йо*га: рука в сторону, нога согнута петлёй.'],
  'ら': ['A *ra*bbit sitting down, one ear sticking up.', '*Ра*з - и ушко торчит: сидящий кролик.'],
  'り': ['Two *ree*ds, one taller and bending in the wind.', 'Два стебля *ри*са, один выше и гнётся.'],
  'る': ["A *roo*ster's curled tail - る ends in a loop, ろ doesn't.", 'Росчерк *ру*чки с петлёй внизу - у る петля есть, у ろ нет.'],
  'れ': ["A post and a *re*feree's leg kicking out (ね curls, わ rounds off).", 'Столбик и нога *ре*гбиста, бьющая по мячу (у ね завиток, у わ полукруг).'],
  'ろ': ["A *ro*ad that zigzags, then swings round - no loop (that's る).", 'Дорога зигзагом и *ро*вный изгиб без петли (петля у る).'],
  'わ': ["A post and a round belly *wa*ddling past - no curl (that's ね).", 'Столбик и круглый бок *ва*зы - без завитка (завиток у ね).'],
  'を': ["Someone slipping, arms flailing: '*whoa*!' Only a particle (the object), and said *o*.", '*Во*т это да: кто-то поскользнулся и машет руками! Только частица (дополнение), читается *о*.'],
  'ん': ["A swoop down and a kick up: a hummed '*nnn*' - the only kana with no vowel.", 'Взмах вниз и подскок вверх: протяжное *нн* - единственная кана без гласной.'],
  // ── katakana ──
  'ア': ['An *a*xe over the shoulder: the head bent at the top, the handle curving down.', '*А*лебарда: лезвие загнуто сверху, древко уходит вниз.'],
  'イ': ["The 'person' radical 亻: someone leaning on a wall - *ee*, tired.", 'Ключ «человек» 亻: человек прислонился к стене - *и*.'],
  'ウ': ["う made angular: a roof (宀) with a chimney - '*oo*, a cosy house'.", 'Угловатая う: крыша (宀) с трубой - *у*ютный домик.'],
  'エ': ['The kanji 工, craft: a steel beam for an *e*ngineer.', 'Кандзи 工 («ремесло»): стальная балка для *э*стакады.'],
  'オ': ["The left half of お: a cross with a leg kicking out - '*oh*!'", 'Левая половинка お: крестик с выпадом - *о*!'],
  'カ': ['か without the spark: just power, 力 - *ka*rate.', 'か без искры: просто сила 力 - *ка*ратэ.'],
  'キ': ['き without the *kee*l: just the mast with two yards.', 'き без *ки*ля: одна мачта с двумя реями.'],
  'ク': ["The *cou*gar's bent leg (く) with a paw raised on top.", 'Лапка *ку*знечика (く) с коготком сверху.'],
  'ケ': ['A short stroke, a guard and a long blade: a *ke*ndo sword.', 'Короткий штрих, гарда и длинный клинок: меч для *ке*ндо.'],
  'コ': ['Half a box, open on the left: a *co*rner shelf.', 'Половинка *ко*робки, открытая слева.'],
  'サ': ['A bar on two legs, the right one *sa*gging away - a wobbly table.', 'Перекладина на двух ножках, правая *са*ма уехала вбок.'],
  'シ': ['Two dots on the left, the stroke rising: a *shee*p looking up the hill. (ツ: dots on top, stroke falling.)', 'Две точки слева, черта взлетает: *ши*рокая улыбка вверх. (У ツ точки сверху, черта падает.)'],
  'ス': ['Someone striding, the back leg kicking out: *sw*ift steps. (In ヌ the stroke cuts across.)', 'Человек шагает, отбрасывая ногу: *су*етливый шаг. (В ヌ штрих перечёркивает.)'],
  'セ': ['せ without its short leg: *se*t on one bent leg.', 'せ без короткой ножки: *се*ла на одну согнутую.'],
  'ソ': ["A drop and a long stroke falling from the top: *so*. (ン's last stroke sweeps up.)", 'Капля и длинный штрих, падающий сверху: *со*скальзывает. (У ン штрих взлетает.)'],
  'タ': ['ク with a dash inside: a *ta*ttoo on its arm.', 'ク с чёрточкой внутри: *та*туировка.'],
  'チ': ["Almost the kanji 千, a thousand: a thousand coins - '*chi*-ching'!", 'Почти кандзи 千 («тысяча»): большое *чи*сло.'],
  'ツ': ["Two dots on top, the stroke falling: rain dripping off a roof, *tsu*, *tsu*. (シ's stroke rises.)", 'Две точки сверху, черта падает: капли с крыши, *цу*-*цу*. (У シ черта взлетает.)'],
  'テ': ['A *te*legraph pole: two crossbars and the post bending down.', '*Те*леграфный столб: две перекладины и изогнутый столб.'],
  'ト': ['A post with a *to*w hook sticking out.', '*То*нкий столбик с сучком.'],
  'ナ': ['The cross from な on its own: *na*.', 'Крестик из な сам по себе: *на*.'],
  'ニ': ['The kanji 二, two - and two is *ni* in Japanese!', 'Кандзи 二 - «два», а «два» по-японски *ни*!'],
  'ヌ': ["ス struck through: '*noo*!'", 'ス, перечёркнутая крест-накрест: *ну* уж нет!'],
  'ネ': ["The 'altar' side of 神 (god): a *ne*at little shrine.", 'Левая часть 神 («бог»), «алтарь»: *не*большое святилище.'],
  'ノ': ['A single slash, *no*thing more.', 'Одна косая черта, *но* больше ничего.'],
  'ハ': ['The kanji 八, eight - *ha*chi in Japanese.', 'Кандзи 八 - «восемь», по-японски *ха*ти.'],
  'ヒ': ["Someone sitting with legs stretched out, one arm up: '*hea*r me!'", 'Сидит, вытянув ноги, и тянет руку: *хи*трец знает ответ.'],
  'フ': ['A *foo*t kicking forward, the toes curling back.', 'Носок *фу*тбольного удара: нога вперёд, пальцы загнуты.'],
  'ヘ': ['The same hill as へ - one *he*n, both scripts.', 'Та же горка, что и へ, - в обеих азбуках: *хе*.'],
  'ホ': ["Like 木 (tree) with two apples dropping off: '*ho*!'", 'Как 木 («дерево»), с которого падают два яблока: *хо*п!'],
  'マ': ['A slice of *ma*rgherita pizza with one olive.', 'Кусочек пиццы *ма*ргарита с одной оливкой.'],
  'ミ': ['Three strokes like 三, three - and three is *mi*ttsu!', 'Три черты, как 三 («три»), - а «три» это *ми*ттсу!'],
  'ム': ['A flexed arm with the *mu*scle bulging.', '*Му*скул: согнутая рука с бугорком.'],
  'メ': ['Two blades crossed in a *me*lee.', '*Ме*ч и кинжал крест-накрест.'],
  'モ': ['も with the hook straightened: still *mo*re bait.', 'も с выпрямленным крючком: *мо*жно ловить и так.'],
  'ヤ': ["や's *ya*cht made of straight lines.", '*Я*хта из や, только из прямых линий.'],
  'ユ': ['ゆ is hot water; ユ is the tub without the steam - *yu*.', 'ゆ - горячая вода, ユ - ванна без пара: *ю*.'],
  'ヨ': ["A backwards E, a comb with three teeth: '*yo*, nice hair!'", 'Зеркальная E - расчёска с тремя зубцами: *йо*-хо!'],
  'ラ': ["ら in straight lines: the rabbit's ear on top, the back bent - *ra*.", 'ら из прямых линий: ушко сверху и согнутая спинка - *ра*.'],
  'リ': ['り standing straighter: the two *ree*ds stiff in the cold.', 'り, только прямее: два стебля *ри*са стоят ровно.'],
  'ル': ["A kanga*roo*'s legs: one straight, the other kicking up.", '*Ру*сская присядка: одна нога прямая, другая выброшена вверх.'],
  'レ': ['A tick mark: *re*ady, done.', 'Галочка: *ре*шено!'],
  'ロ': ['A square, like 口, mouth - a *ro*aring open mouth.', 'Квадрат, как кандзи 口 («рот»), - *ро*т!'],
  'ワ': ["ウ's house with no chimney: just *wa*lls and a roof.", 'ウ без трубы на крыше: просто *ва*гончик.'],
  'ヲ': ['フ with a bar through it - rare, and said *o*.', 'フ с перекладиной: встречается редко, читается *о*.'],
  'ン': ["A dot and a stroke sweeping up: *n*. (ソ's stroke falls from the top.)", 'Точка и штрих, взлетающий вверх: *н*. (У ソ штрих падает сверху.)'],
};

const SMALL_ROMAJI: Record<string, string> = { 'ゃ': 'ya', 'ゅ': 'yu', 'ょ': 'yo', 'ャ': 'ya', 'ュ': 'yu', 'ョ': 'yo' };

/** The hook for a kana (any of the chart's): its own for a basic one, made from its base kana otherwise. */
export function kanaHook(ch: string, ru = false): string | null {
  const own = KANA_HOOKS[ch];
  if (own) return own[ru ? 1 : 0];
  const cell: KanaCell | undefined = KANA_BY_CHAR.get(ch);
  if (!cell) return null;
  if (cell.set === 'combo') {
    const first = ch[0], small = ch.slice(1), fr = KANA_BY_CHAR.get(first)?.romaji ?? '';
    return ru
      ? `${first} + маленькая ${small}: ${fr} и ${SMALL_ROMAJI[small] ?? ''} одним слогом - *${cell.romaji}*.`
      : `${first} + a small ${small}: ${fr} and ${SMALL_ROMAJI[small] ?? ''} in one beat - *${cell.romaji}*.`;
  }
  // voiced: the base kana and its mark (が → か + ゛, ぱ → は + ゜)
  const parts = ch.normalize('NFD'), base = parts[0], circle = parts.includes('゚');
  const br = KANA_BY_CHAR.get(base)?.romaji ?? '';
  const rare = cell.row === 'da' && (cell.romaji === 'ji' || cell.romaji === 'zu');
  const twin = rare ? (cell.script === 'kata' ? (cell.romaji === 'ji' ? 'ジ' : 'ズ') : cell.romaji === 'ji' ? 'じ' : 'ず') : '';
  if (ru) {
    const s = circle ? `${base} с кружком (゜): ${br} превращается в *${cell.romaji}*.` : `${base} с двумя точками (゛): ${br} становится звонким - *${cell.romaji}*.`;
    return rare ? `${s} Звучит как ${twin} и встречается редко.` : s;
  }
  const s = circle ? `${base} with a little circle (゜): ${br} turns into *${cell.romaji}*.` : `${base} with two dots (゛): ${br} turns voiced - *${cell.romaji}*.`;
  return rare ? `${s} Said just like ${twin}, and rare.` : s;
}

/**
 * 0.9.9.9.9.9 (round 9): the kana whose own hook a kana uses (が → か, きゃ → き; null: none), and the key of its painted
 * picture (server/mnemonics.ts): one a hook - the English and the Russian are other words, so other pictures (あ, あ.ru).
 */
export function hookBase(ch: string): string | null {
  if (KANA_HOOKS[ch]) return ch;
  const cell = KANA_BY_CHAR.get(ch);
  if (!cell) return null;
  const base = cell.set === 'combo' ? [...ch][0] : ch.normalize('NFD')[0];
  return KANA_HOOKS[base] ? base : cell.set === 'combo' ? hookBase(base) : null; // (ぎゃ → ぎ → き)
}
export const kanaPicKey = (ch: string, ru = false): string | null => { const b = hookBase(ch); return b ? `${b}${ru ? '.ru' : ''}` : null; };
/** the file a kana's picture is shipped as, in public/kana/ (あ → hira-a.svg, あ.ru → hira-a-ru.svg: drawn for the game, scripts/kana-art.mts) */
export const kanaPicFile = (key: string): string | null => { const m = /^(.)(\.ru)?$/u.exec(key); const c = m ? KANA_BY_CHAR.get(m[1]) : undefined; return m && c ? `${c.script}-${c.romaji}${m[2] ? '-ru' : ''}.svg` : null; };
/** is this the key of a kana's picture (あ, あ.ru)? */
export const isKanaPicKey = (key: string): boolean => { const m = /^(.)(\.ru)?$/u.exec(key); return !!m && !!KANA_HOOKS[m[1]]; };

/** A hook split for showing: [text, bold?] pairs (the *sound* parts bold). */
export const hookParts = (hook: string): Array<[string, boolean]> => hook.split('*').map((t, i) => [t, i % 2 === 1] as [string, boolean]).filter(([t]) => t);

/** How kana work: the rules beyond the chart (our own words; the examples are everyday words). */
export interface KanaRule { title: Hook; text: Hook; ex: Array<[kana: string, romaji: string, meaning: Hook]> }
export const KANA_RULES: KanaRule[] = [
  {
    title: ['Two dots and a circle', 'Две точки и кружок'],
    text: ['Two dots (゛) make a sound voiced: か ka → が ga, さ sa → ざ za, た ta → だ da, は ha → ば ba. A little circle (゜) turns the h-row into p: は ha → ぱ pa.', 'Две точки (゛) делают звук звонким: か ka → が ga, さ sa → ざ za, た ta → だ da, は ha → ば ba. Кружок (゜) превращает ряд h в p: は ha → ぱ pa.'],
    ex: [['かぎ', 'kagi', ['key', 'ключ']], ['えんぴつ', 'enpitsu', ['pencil', 'карандаш']]],
  },
  {
    title: ['Small ゃ ゅ ょ', 'Маленькие ゃ ゅ ょ'],
    text: ['Written small after a kana ending in i, ゃ ゅ ょ fuse with it into one beat: き + ゃ → きゃ kya, し + ょ → しょ sho.', 'Маленькие ゃ ゅ ょ после каны на i сливаются с ней в один слог: き + ゃ → きゃ kya, し + ょ → しょ sho.'],
    ex: [['きょう', 'kyō', ['today', 'сегодня']], ['しゃしん', 'shashin', ['photo', 'фотография']]],
  },
  {
    title: ['Small っ', 'Маленькая っ'],
    text: ['A small っ is a short pause: the next consonant is doubled.', 'Маленькая っ - короткая пауза: следующая согласная удваивается.'],
    ex: [['きって', 'kitte', ['stamp', 'марка']], ['がっこう', 'gakkō', ['school', 'школа']]],
  },
  {
    title: ['Long vowels', 'Долгие гласные'],
    text: ['A vowel can be held twice as long. In hiragana another vowel is written after it: ああ, いい, うう; a long e is mostly えい, a long o mostly おう. In katakana a dash ー does it.', 'Гласную можно тянуть вдвое дольше. В хирагане после неё пишут ещё одну: ああ, いい, うう; долгое e чаще пишут えい, долгое o - おう. В катакане для этого черта ー.'],
    ex: [['おかあさん', 'okāsan', ['mother', 'мама']], ['せんせい', 'sensei', ['teacher', 'учитель']], ['コーヒー', 'kōhī', ['coffee', 'кофе']]],
  },
  {
    title: ['Particles は へ を', 'Частицы は へ を'],
    text: ['As particles, three kana are read differently: は is said wa, へ is said e, を is said o.', 'Как частицы три каны читаются иначе: は - wa, へ - e, を - o.'],
    ex: [['わたしは', 'watashi wa', ['I (the topic)', 'я (тема)']], ['がっこうへ', 'gakkō e', ['to school', 'в школу']], ['みずを', 'mizu o', ['water (the object)', 'воду (дополнение)']]],
  },
  {
    title: ['ん before b, m, p', 'ん перед b, m, p'],
    text: ['Before b, m or p, ん sounds like m.', 'Перед b, m или p ん звучит как m.'],
    ex: [['さんぽ', 'sanpo', ['a walk', 'прогулка']], ['しんぶん', 'shinbun', ['newspaper', 'газета']]],
  },
  {
    title: ['What katakana is for', 'Зачем катакана'],
    text: ['Katakana writes words from other languages, foreign names and sounds. Small ァ ィ ゥ ェ ォ make sounds Japanese lacks: ファ fa, ティ ti.', 'Катаканой пишут слова из других языков, иностранные имена и звуки. Маленькие ァ ィ ゥ ェ ォ дают звуки, которых в японском нет: ファ fa, ティ ti.'],
    ex: [['テレビ', 'terebi', ['TV', 'телевизор']], ['パーティー', 'pātī', ['party', 'вечеринка']]],
  },
  {
    title: ['Full stop, comma, quotes', 'Точка, запятая, кавычки'],
    text: ['。 is a full stop, 、 a comma, and 「 」 are quotation marks.', '。 - точка, 、 - запятая, 「 」 - кавычки.'],
    ex: [['「はい。」', 'hai.', ['"Yes."', '«Да.»']]],
  },
];
