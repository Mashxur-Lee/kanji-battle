// 0.9.9.9.9.9 (round 6, the owner: "when someone logs in to the Grammar session first, you need to give them mini quiz to
// determine their level, and based on their level it should pre pass the grammar, because if the user is N2 level, there is no
// need to do grammars for at least N5 N4"): the level check — four questions from each level, N5 first; three right and it
// goes on to the next level, fewer and it stops there. You start at the level it stopped at; the levels below count as known
// (the server keeps it: StudyService.placeGrammar). Taken again from the path's header at any time.
import { GRAMMAR_LEVELS, grammarOf, shuffled, type GrammarLevel, type GrammarPoint, type GrammarQuestion } from '../shared/grammar';
import * as audio from './audio';
import { lang, tr } from './i18n';

export const CHECK_PER_LEVEL = 4;
export const CHECK_PASS = 3;

/** the level a check ends at: the first level with fewer than CHECK_PASS right (all passed: the last level) */
export function placedLevel(rightPerLevel: number[]): GrammarLevel {
  const i = rightPerLevel.findIndex((r) => r < CHECK_PASS);
  return GRAMMAR_LEVELS[i < 0 ? GRAMMAR_LEVELS.length - 1 : i];
}
/** a level's questions for the check: different topics, one question each */
export function checkQuestions(level: GrammarLevel, rnd = Math.random): { g: GrammarPoint; q: GrammarQuestion }[] {
  const pool = grammarOf(level).filter((g) => g.questions.length);
  for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
  return pool.slice(0, CHECK_PER_LEVEL).map((g) => ({ g, q: g.questions[Math.floor(rnd() * g.questions.length)] }));
}

export interface CheckOpts {
  box: HTMLElement;
  /** a Japanese line with its furigana */
  jpLine: (s: string, cls?: string) => HTMLElement;
  /** finished: the level to start at (saved by the caller) */
  done: (level: GrammarLevel) => void;
  /** left halfway: nothing saved */
  leave: () => void;
}

const el = (tag: string, cls = '', text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const t = (x: { en: string; ru: string }) => (lang() === 'ru' ? x.ru : x.en);

export function levelCheck(o: CheckOpts) {
  const right: number[] = [];
  let li = 0, ended = false;
  const wrap = el('section', 'gpath-check-run');
  const ladder = el('ol', 'gpath-ladder');
  ladder.setAttribute('aria-label', tr('Levels'));
  const rungs = GRAMMAR_LEVELS.map((l) => { const r = el('li', '', l); ladder.append(r); return r; });
  const stop = el('button', 'pill', tr('Stop the check')) as HTMLButtonElement;
  stop.type = 'button';
  stop.onclick = () => o.leave();
  const head = el('div', 'gpath-check-head');
  head.append(el('h3', '', tr('Level check')), stop);
  const area = el('div', 'gpath-check-q');
  wrap.append(head, ladder, area);
  o.box.replaceChildren(wrap);
  window.scrollTo({ top: 0 });

  const paintLadder = () => rungs.forEach((r, k) => { r.className = k < li ? (right[k] >= CHECK_PASS ? 'ok' : 'no') : k === li && !ended ? 'on' : ''; });
  const level = () => {
    paintLadder();
    const qs = checkQuestions(GRAMMAR_LEVELS[li]);
    let qi = 0, got = 0;
    const ask = () => {
      if (qi >= qs.length) {
        right[li] = got;
        if (got >= CHECK_PASS && li < GRAMMAR_LEVELS.length - 1) { li++; audio.sfx.correct(2); level(); return; }
        li++; ended = true; paintLadder();
        return finish(placedLevel(right));
      }
      const { q } = qs[qi];
      const { options, answer } = shuffled(q);
      const step = el('p', 'gpath-check-step', `${GRAMMAR_LEVELS[li]} · ${qi + 1} / ${qs.length}`);
      const sentence = o.jpLine(q.jp, 'gr-q');
      const trn = el('p', 'gr-tr', t(q));
      const opts = el('div', 'gr-opts');
      options.forEach((x, k) => {
        const b = el('button', 'gr-opt', x) as HTMLButtonElement;
        b.type = 'button'; b.lang = 'ja';
        b.onclick = () => {
          for (const y of opts.querySelectorAll<HTMLButtonElement>('button')) y.disabled = true;
          const ok = k === answer;
          if (ok) { got++; audio.sfx.correct(1); } else audio.sfx.wrong();
          b.classList.add(ok ? 'right' : 'wrong');
          opts.children[answer].classList.add('right');
          setTimeout(() => { qi++; ask(); }, ok ? 650 : 1300);
        };
        opts.append(b);
      });
      area.replaceChildren(step, sentence, trn, opts);
    };
    ask();
  };
  const finish = (at: GrammarLevel) => {
    const i = GRAMMAR_LEVELS.indexOf(at);
    const below = GRAMMAR_LEVELS.slice(0, i);
    audio.sfx.win();
    const res = el('div', 'gpath-check-res');
    const badge = el('b', 'gpath-check-lvl', at);
    badge.dataset.level = at;
    const line = el('p', 'gpath-check-line', below.length
      ? tr(`Start at ${at}. The ${below.join(', ')} lessons count as known - you can still open any of them.`)
      : tr('Start at N5 - every lesson from the beginning.'));
    const go = el('button', 'big', tr(`Start ${at}`)) as HTMLButtonElement;
    go.type = 'button';
    go.onclick = () => o.done(at);
    const again = el('button', 'pill', tr('Take it again')) as HTMLButtonElement;
    again.type = 'button';
    again.onclick = () => levelCheck(o);
    const btns = el('div', 'gpath-check-btns');
    btns.append(again, go);
    res.append(el('small', '', tr('Your level')), badge, line, btns);
    area.replaceChildren(res);
    stop.hidden = true;
  };
  level();
}
