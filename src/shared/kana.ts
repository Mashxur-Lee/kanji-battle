// Answer normalisation: players may type kana via a Japanese IME, or romaji on a plain keyboard.
// Everything is converted to hiragana and compared against the vocabulary reading.

const BASE: Record<string, string> = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', si: 'し', shi: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', ti: 'ち', chi: 'ち', tu: 'つ', tsu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', hu: 'ふ', fu: 'ふ', he: 'へ', ho: 'ほ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  la: 'ら', li: 'り', lu: 'る', le: 'れ', lo: 'ろ',
  wa: 'わ', wo: 'を', wi: 'うぃ', we: 'うぇ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', zi: 'じ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ',
  xtu: 'っ', ltu: 'っ', xtsu: 'っ', ltsu: 'っ',
  '-': 'ー',
};

// Y-combinations: kya, sha/sya, cha/tya/cya, ja/jya/zya, …
const YOON: Array<[string[], string]> = [
  [['ky'], 'き'], [['gy'], 'ぎ'], [['sh', 'sy'], 'し'], [['j', 'jy', 'zy'], 'じ'],
  [['ch', 'ty', 'cy'], 'ち'], [['dy'], 'ぢ'], [['ny'], 'に'], [['hy'], 'ひ'],
  [['by'], 'び'], [['py'], 'ぴ'], [['my'], 'み'], [['ry', 'ly'], 'り'],
];
const SMALL: Record<string, string> = { a: 'ゃ', u: 'ゅ', o: 'ょ' };
for (const [prefixes, kana] of YOON) {
  for (const p of prefixes) {
    for (const [v, small] of Object.entries(SMALL)) BASE[p + v] ??= kana + small;
    if (p === 'sh' || p === 'ch' || p === 'j') BASE[p + 'e'] ??= kana + 'ぇ'; // she, che, je
  }
}

const VOWELS = new Set(['a', 'i', 'u', 'e', 'o']);

export function romajiToHiragana(input: string): string {
  const s = input.toLowerCase();
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const next = s[i + 1];

    // n → ん when followed by a non-vowel, by "n'", or at the end ("kanna" → かんな, "konnichiha" → こんにちは)
    if (c === 'n') {
      if (next === "'") { out += 'ん'; i += 2; continue; }
      if (next === undefined) { out += 'ん'; i += 1; continue; }
      if (next === 'n') {
        const after = s[i + 2];
        out += 'ん';
        i += after !== undefined && (VOWELS.has(after) || after === 'y') ? 1 : 2;
        continue;
      }
      if (!VOWELS.has(next) && next !== 'y') { out += 'ん'; i += 1; continue; }
    }
    // doubled consonant → っ ("kekka" → けっか, "matcha" → まっちゃ)
    if (c >= 'a' && c <= 'z' && !VOWELS.has(c) && (next === c || (c === 't' && next === 'c'))) {
      out += 'っ';
      i += 1;
      continue;
    }
    let matched = false;
    for (let len = 4; len >= 1; len--) {
      const kana = BASE[s.slice(i, i + len)];
      if (kana) { out += kana; i += len; matched = true; break; }
    }
    if (!matched) { out += c; i += 1; } // pass through (already-kana input, stray letters)
  }
  return out;
}

export const katakanaToHiragana = (s: string) =>
  s.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));

/** Normalise any player input (IME kana, katakana, romaji, full-width letters) to hiragana. */
export function normalizeAnswer(input: string): string {
  return romajiToHiragana(katakanaToHiragana(cleanInput(input)));
}
const MACRON: Record<string, string> = { ā: 'aa', ī: 'ii', ū: 'uu', ē: 'ei', ō: 'ou', â: 'aa', î: 'ii', û: 'uu', ê: 'ei', ô: 'ou' };
function cleanInput(input: string): string {
  const s = input.trim().toLowerCase().replace(/[āīūēōâîûêô]/g, (c) => MACRON[c]); // Hepburn macrons: tōkyō → toukyou
  return s.normalize('NFKC').replace(/[\s・.,。、]/g, ''); // full-width ｙｕｕ → yuu
}

/**
 * 0.9.9.7: every way romaji input can be read. A single "n" before a vowel or "y" is ambiguous — "shinyou" is
 * しにょう or しんよう (信用), "genin" げにん or げんいん (原因) — and Hepburn writes ん as "m" before b/p/m
 * (shimbun → しんぶん). All readings are tried, so typing the word the natural way always counts.
 */
export function answerVariants(input: string): string[] {
  const s = katakanaToHiragana(cleanInput(input));
  const out = new Set([romajiToHiragana(s)]);
  if (!/[a-z]/.test(s)) return [...out];
  const spots: Array<[number, string]> = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s[i + 1], prev = s[i - 1];
    if (c === 'n' && prev !== 'n' && n !== 'n' && n !== undefined && (VOWELS.has(n) || n === 'y')) spots.push([i, "n'"]);
    else if (c === 'm' && n !== undefined && 'bpm'.includes(n) && prev !== 'm') spots.push([i, "n'"]);
  }
  const k = Math.min(spots.length, 8);
  for (let mask = 1; mask < 1 << k; mask++) {
    let t = s;
    for (let j = k - 1; j >= 0; j--) if (mask & (1 << j)) t = t.slice(0, spots[j][0]) + spots[j][1] + t.slice(spots[j][0] + 1);
    out.add(romajiToHiragana(t));
  }
  return [...out];
}

/**
 * Forgiving reading check: besides the exact reading, one small slip is accepted —
 *  - one long-vowel う or お left out or swapped (せいかつ for せいかつ, きょと for きょうと, おうきい for おおきい),
 *  - a verb's する left off (せいかつ for せいかつする).
 */
const VOWEL_KANA: Record<string, string> = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お', ゃ: 'あ', ゅ: 'う', ょ: 'お', ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お' };
/**
 * Sounds that are written differently but typed the same: ぢ/づ → じ/ず, を → お (typed "o"), ー → the vowel
 * before it (ニャー typed "nyaa"), and a final っ (ぴかっ typed "pika") — 0.9.9.7.
 */
const foldJz = (s: string) => s.replace(/ぢ/g, 'じ').replace(/づ/g, 'ず').replace(/を/g, 'お')
  .replace(/(.)ー/g, (m, c: string) => { const v = VOWEL_KANA[c] ? c : toRomaji(c).slice(-1); return c + (VOWEL_KANA[v] ?? 'ー'); }).replace(/っ$/, '');
export function isCorrectReading(input: string, readings: readonly string[]): boolean {
  // 0.9.9.4.4.7: ぢ / づ sound like じ / ず and romaji "ji" / "zu" types those — so 続く is right as tsuzuku (つずく) too
  const answers = answerVariants(input).map(foldJz).filter((a) => a.length);
  if (!answers.length) return false;
  return readings.some((raw) => {
    const r = foldJz(katakanaToHiragana(raw));
    return answers.some((answer) => {
      if (r === answer) return true;
      if (r.length > 3 && r.endsWith('する') && r.slice(0, -2) === answer) return true;
      return longVowelSlip(r, answer);
    });
  });
}

/** Exactly one う/お missing (not the first sound), or one う↔お swapped; also えい written ええ or え (せんせえ). */
const E_ROW = 'えけげせぜてでねへべぺめれ';
function longVowelSlip(r: string, a: string): boolean {
  const LONG = 'うお';
  const eLong = (i: number) => r[i] === 'い' && E_ROW.includes(r[i - 1] ?? '');
  if (a.length === r.length - 1) {
    for (let i = 1; i < r.length; i++) if ((LONG.includes(r[i]) || eLong(i)) && r.slice(0, i) + r.slice(i + 1) === a) return true;
    return false;
  }
  if (a.length === r.length) {
    let diff = -1;
    for (let i = 0; i < r.length; i++) if (r[i] !== a[i]) { if (diff >= 0) return false; diff = i; }
    return diff > 0 && ((LONG.includes(r[diff]) && LONG.includes(a[diff])) || (eLong(diff) && a[diff] === 'え'));
  }
  return false;
}

/** Hiragana practice must be answered in romaji (typing the shown kana back via IME would be trivial). */
export const isRomajiInput = (input: string) => /^[a-z' \-]+$/i.test(input.normalize('NFKC').trim());

const HAN = /[\p{Script=Han}々〆ヶ]/u;

/**
 * What you actually write in Kanji Writing and Deck Duel: only the kanji — the kana around them
 * (必ず → ず, 食べる → べる) are written for you. Hiragana practice words (no kanji) are written whole.
 * '□' stands for a hidden kanji (Deck Duel shows only the shape of the word).
 */
const WRITE = /[\p{Script=Han}々〆ヶ□]/u;
export const writeTargets = (word: string): string[] => {
  const all = [...word];
  const k = all.filter((c) => WRITE.test(c));
  return k.length ? k : all;
};
/** The word with its kanji hidden: 必ず → □ず (what Deck Duel and the pad show). */
export const writeTemplate = (word: string): string => [...word].map((c) => (WRITE.test(c) ? '□' : c)).join('');

/**
 * A word typed with a Japanese IME. Besides the exact dictionary spelling, accept the spellings an IME
 * commonly gives where some kanji are written in kana instead (朝御飯 → 朝ご飯, 御菓子 → お菓子), as
 * long as at least one kanji is still written and the kana match the word's reading.
 */
export function isCorrectWriting(input: string, kanji: string, reading: string): boolean {
  const typed = input.normalize('NFKC').replace(/\s+/g, '');
  if (typed === kanji) return true;
  if (!HAN.test(typed)) return false;
  // only the kanji typed (the kana are written for you): 必 for 必ず
  const only = writeTargets(kanji).join('');
  if (only !== kanji && typed === only) return true;
  // longer words (3+ kanji): one kanji picked wrong from the IME list is forgiven
  const tk = [...typed], kk = [...kanji];
  if (writeTargets(kanji).length >= 3 && tk.length === kk.length && tk.filter((c, i) => c !== kk[i]).length === 1 && tk.every((c, i) => c === kk[i] || (HAN.test(c) && HAN.test(kk[i])))) return true;
  const T = [...kanji], X = [...katakanaToHiragana(typed)], R = [...katakanaToHiragana(reading)];
  const hira = (s: string) => katakanaToHiragana(s);
  const go = (ti: number, xi: number, ri: number): boolean => {
    if (ti === T.length) return xi === X.length && ri === R.length;
    const t = T[ti];
    if (!HAN.test(t)) {
      const k = hira(t);
      return X[xi] === k && R[ri] === k && go(ti + 1, xi + 1, ri + 1);
    }
    // this kanji reads as R[ri .. ri+len): either it is written as itself, or as exactly that kana
    for (let len = 1; ri + len <= R.length; len++) {
      if (X[xi] === t && go(ti + 1, xi + 1, ri + len)) return true;
      if (X.slice(xi, xi + len).join('') === R.slice(ri, ri + len).join('') && go(ti + 1, xi + len, ri + len)) return true;
    }
    return false;
  };
  return go(0, 0, 0);
}

// kana → Hepburn romaji (0.9.9.4.4: the onomatopoeia cards show how a word sounds, ドキドキ → dokidoki)
const ROMA: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko', さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to', な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo', だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo', ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゔ: 'vu',
};
export function toRomaji(kana: string): string {
  const s = katakanaToHiragana(kana);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s[i + 1];
    if (c === 'っ') { const next = toRomaji(s.slice(i + 1, i + 3))[0] ?? ''; out += next === 'c' ? 't' : /[a-z]/.test(next) ? next : ''; continue; }
    if (c === 'ー') { out += out.slice(-1); continue; }
    if (n && 'ゃゅょ'.includes(n) && ROMA[c]) {
      const base = ROMA[c], v = { ゃ: 'a', ゅ: 'u', ょ: 'o' }[n as 'ゃ']!;
      out += /^(shi|chi|ji)$/.test(base) ? base.slice(0, -1) + v : base.slice(0, -1) + 'y' + v;
      i++; continue;
    }
    if (n && 'ぁぃぅぇぉ'.includes(n) && ROMA[c]) { out += ROMA[c].slice(0, -1) + ROMA[n]; i++; continue; }
    out += ROMA[c] ?? c;
  }
  return out;
}

/**
 * 0.9.9.9.9.9 (round 10, the owner: "when i search on romaji on my filter of my deck, it doesnt show anything even tho i have
 * that word, that filter should work as dictionary search"): does a reading hold what was typed - in hiragana, katakana or
 * romaji, the whole word or the start of it (nikumu and nikum find にくむ; shimbun, shinbun, sinbun; toukyou, tokyo, tōkyō)
 */
export function readingHas(reading: string, typed: string): boolean {
  const q = typed.normalize('NFKC').trim().toLowerCase();
  if (!q) return true;
  const r = katakanaToHiragana(reading);
  if (r.includes(katakanaToHiragana(q))) return true;
  const plain = q.normalize('NFD').replace(/[̀-ͯ]/g, ''); // (macrons: tōkyō → tokyo)
  if (!isRomajiInput(plain)) return false;
  // every way the romaji reads as kana (an n before a vowel, an m before b or p) ...
  if (answerVariants(q).some((v) => v && !/[a-z]/.test(v) && r.includes(v))) return true;
  // ... and as romaji, long sounds folded (kouhii, koohii and kohi are コーヒー), so a word half typed is found too
  const fold = (s: string) => s.replace(/[\s'-]/g, '').replace(/ou/g, 'o').replace(/([aeiou])\1+/g, '$1');
  const want = fold(plain);
  return !!want && fold(toRomaji(r)).includes(want);
}
