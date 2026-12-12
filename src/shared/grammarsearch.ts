// 0.9.9.9.9.9 (round 6): what the grammar search looks in, apart from its page (src/client/grammarui.ts) so the tests can
// check it. The owner: "i still dont see grammars for kagiri" - the romaji only had the kana of a pattern, so 〜限り was "ri"
// and "kagiri" found nothing. Now its kanji are read too (かぎり, kagiri), and は / へ / を as spoken (dewa, e, o).
import { patternFurigana, plainJp, type GrammarPoint } from './grammar';
import { toRomaji } from './kana';

/** a search's text as it is compared: lower case, without 〜, ~, ・ and spaces */
export const normSearch = (s: string) => s.trim().toLowerCase().replace(/[〜~・\s]/g, '');

const hay = new Map<string, string>();
/** the pattern (and its reading in kana and romaji, as written and as said), its meanings - normalised, kept once made */
export function grammarHaystack(g: GrammarPoint): string {
  let x = hay.get(g.id);
  if (!x) {
    const kana = plainJp(patternFurigana(g.pattern.replace(/\s*\([^)]*\)\s*$/, '')), true).replace(/[^぀-ヿ・]/g, '');
    const roma = kana.split('・').map((k) => toRomaji(k));
    // (a pattern's last へ is the particle too: ところへ, tokoroe)
    const spoken = roma.map((r) => r.replace(/ha$|ha(?=[^aiueoy])/g, 'wa').replace(/(^|[^aiueo])he(?=[^aiueo]|$)/g, '$1e').replace(/he$/, 'e').replace(/wo/g, 'o'));
    x = normSearch([g.pattern, g.meaning.en, g.meaning.ru, kana, ...roma, ...spoken].join('|'));
    hay.set(g.id, x);
  }
  return x;
}
