// 0.9.9.9.9.8 (round 10, the owner: "add a grammar quiz in quizzes section, and make a JLPT level grammar quizzes, like tests
// for ni, he, no, de. tests like stars in jlpt"): Quizzes → Grammar quiz. Pick a level and a kind — mixed as the test runs,
// particles, ★ sentence order or grammar forms — then ten questions (shared/grammarquiz.ts). After each one the whole
// sentence, read aloud, and what it means; at the end the score, the ones you missed, and 7 / 10 counts for the daily
// streak task like the other quizzes.
import { plainJp, GRAMMAR_LEVELS, grammarById, type GrammarLevel, type GrammarPoint } from '../shared/grammar';
import { grammarClip, parseLine } from '../shared/chesslines';
import { grammarQuiz, type GqKind, type GqQuestion } from '../shared/grammarquiz';
import { api } from './api';
import * as audio from './audio';
import { lang, tr } from './i18n';
import { jpLine, openGrammarLesson, patternEl } from './grammarui';
import { recordQuiz } from './quizzesui';
import * as ui from './ui';
import { playClip, say as sayWord } from './voice';

const $ = ui.$;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string, attrs: Record<string, string> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const KEY = 'kw:gquiz';
const pick = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as { level?: GrammarLevel; levels?: GrammarLevel[]; kind?: GqKind }; } catch { return {}; } })();
// (round 12, the owner: "i should be able to choose multiple levels": one or more, each on or off)
let levels: GrammarLevel[] = (pick.levels ?? (pick.level ? [pick.level] : ['N5'])).filter((l) => GRAMMAR_LEVELS.includes(l));
if (!levels.length) levels = ['N5'];
let kind: GqKind = pick.kind ?? 'mixed';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ levels, kind })); } catch { /* private mode */ } };
const KINDS: [GqKind, string, string][] = [
  ['mixed', 'Mixed', 'As the JLPT runs: forms, particles, then ★'],
  ['particles', 'Particles', 'に, へ, の, で, を, が… taken out of a sentence'],
  ['star', '★ Sentence order', 'Four pieces in a row - which one goes in ★?'],
  ['forms', 'Grammar forms', 'The right form for the gap'],
];
const TYPE_LABEL: Record<GqQuestion['type'], string> = { form: 'Grammar form', particle: 'Particle', star: '★ Sentence order' };
const readOut = (jp: string) => playClip(grammarClip(jp), () => sayWord(plainJp(jp, true)));
const t = (x: { en: string; ru: string }) => (lang() === 'ru' ? x.ru : x.en);

/**
 * 0.9.9.9.9.9 (round 3, the owner: "in grammar quiz, after every mistake tell the grammar that was guessed wrong and have a
 * link to that grammar"): the topic a question tests - a form or ★ question its sentence's own topic, a particle question
 * the topic of that particle - and a button into its lesson; Back from the lesson comes back to the quiz where you were
 */
const PARTICLE_TOPIC: Record<string, string> = {
  は: 'n5-wa-desu', が: 'n5-aru-iru', を: 'n5-wo', に: 'n5-ni-time', へ: 'n5-he', で: 'n5-de-place', と: 'n5-to-ya', や: 'n5-to-ya',
  も: 'n5-mo', の: 'n5-no', から: 'n5-kara-made', まで: 'n5-kara-made', より: 'n5-yori',
};
export function topicOf(q: GqQuestion): GrammarPoint | null {
  const id = q.type === 'particle' ? PARTICLE_TOPIC[plainJp(q.options[q.answer])] ?? q.pointId : q.pointId;
  return grammarById(id);
}
const FROM_QUIZ = { label: 'Grammar quiz', back: () => ui.show('gquiz') };
function topicEl(q: GqQuestion): HTMLElement | null {
  const g = topicOf(q);
  if (!g) return null;
  const box = h('div', 'gq-topic');
  const txt = h('p', 'gq-topic-txt');
  txt.append(h('span', 'gq-topic-lbl', tr('The grammar')), patternEl('b', 'gq-topic-pat', g.pattern), h('span', 'gq-topic-mean', t(g.meaning)));
  const open = h('button', 'pill gq-topic-go', tr('Open the lesson'), { type: 'button' }) as HTMLButtonElement;
  open.onclick = () => openGrammarLesson(g.id, FROM_QUIZ);
  box.append(txt, open);
  return box;
}

/** markup with its kanji's readings over them, into an element */
function rubyInto(el: HTMLElement, markup: string) {
  for (const part of parseLine(markup)) {
    if (!part.reading) { el.append(part.text); continue; }
    const r = h('ruby'); r.append(part.text, h('rt', '', part.reading)); el.append(r);
  }
  return el;
}

export function openGrammarQuiz() {
  ui.show('gquiz');
  setup();
}

function setup() {
  const body = $('gquizBody');
  const lvBox = h('div', 'seg gq-levels', undefined, { role: 'group', 'aria-label': tr('JLPT level') });
  for (const l of GRAMMAR_LEVELS) {
    const on = levels.includes(l);
    const b = h('button', on ? 'on' : '', l, { type: 'button', 'aria-pressed': String(on) }) as HTMLButtonElement;
    // (a level on or off; the last one stays on)
    b.onclick = () => { if (on && levels.length > 1) levels = levels.filter((x) => x !== l); else if (!on) levels = GRAMMAR_LEVELS.filter((x) => x === l || levels.includes(x)); save(); setup(); };
    lvBox.append(b);
  }
  const kinds = h('div', 'gq-kinds', undefined, { role: 'radiogroup', 'aria-label': tr('Kind of questions') });
  for (const [k, name, note] of KINDS) {
    const b = h('button', `gq-kind${k === kind ? ' on' : ''}`, undefined, { type: 'button', role: 'radio', 'aria-checked': String(k === kind) }) as HTMLButtonElement;
    b.append(h('b', '', tr(name)), h('span', '', tr(note)));
    b.onclick = () => { kind = k; save(); setup(); };
    kinds.append(b);
  }
  const start = h('button', 'big gq-start', tr('Start the quiz'), { type: 'button' }) as HTMLButtonElement;
  start.onclick = () => run(grammarQuiz(levels, kind));
  body.replaceChildren(h('p', 'sub', tr('Ten questions at your JLPT level, as the test asks them. 7 / 10 counts for your daily streak.')),
    h('h4', 'gr-sub', tr('Levels - one or more')), lvBox, h('h4', 'gr-sub', tr('Questions')), kinds, start);
}

/** the sentence with its blanks — one, or four with ★ */
function sentenceEl(q: GqQuestion, fill?: string[]): HTMLElement {
  const p = h('p', 'gq-sentence', undefined, { lang: 'ja' });
  rubyInto(p, q.before);
  for (let i = 0; i < q.blanks; i++) {
    const b = h('span', `gq-blank${i === q.star ? ' star' : ''}`);
    if (fill) rubyInto(b, fill[i]); else b.textContent = i === q.star ? '★' : '';
    p.append(b);
  }
  rubyInto(p, q.after);
  return p;
}

function run(qs: GqQuestion[]) {
  const body = $('gquizBody');
  let i = 0, score = 0;
  const started = Date.now();
  const missed: GqQuestion[] = [];
  const next = () => {
    if (i >= qs.length) return end();
    const q = qs[i];
    const card = h('div', 'gr-quiz gq-card');
    const head = h('div', 'gq-head');
    head.append(h('span', 'gr-step', `${i + 1} / ${qs.length}`), h('span', `gq-type t-${q.type}`, tr(TYPE_LABEL[q.type])), h('span', 'gq-score', `${score} ✓`));
    const how = h('p', 'gq-how', tr(q.type === 'star' ? 'Put the four pieces in order - which one goes in ★?' : 'Choose what goes in the gap.'));
    let sentence = sentenceEl(q);
    const opts = h('div', 'gr-opts gq-opts');
    const after = h('div', 'gq-after');
    after.hidden = true;
    const go = h('button', 'big gr-next', tr(i === qs.length - 1 ? 'Finish' : 'Next'), { type: 'button' }) as HTMLButtonElement;
    go.hidden = true;
    go.onclick = () => { i++; next(); };
    q.options.forEach((o, k) => {
      const b = rubyInto(h('button', 'gr-opt gq-opt', undefined, { type: 'button', lang: 'ja' }), o) as HTMLButtonElement;
      b.onclick = () => {
        for (const x of opts.querySelectorAll<HTMLButtonElement>('button')) x.disabled = true;
        const ok = k === q.answer;
        b.classList.add(ok ? 'right' : 'wrong');
        opts.children[q.answer].classList.add('right');
        if (ok) { score++; audio.sfx.correct(1); } else { audio.sfx.wrong(); missed.push(q); }
        // the blanks filled: the gap with the right answer; ★'s row in its order
        const fill = q.type === 'star' ? orderOf(q) : [q.options[q.answer]];
        const filled = sentenceEl(q, fill);
        filled.classList.add(ok ? 'gq-ok' : 'gq-no'); // (not .ok / .no: the page has those already)
        sentence.replaceWith(filled); sentence = filled;
        // (round 12, the owner: "there is no need to readout after correct answer": a button to hear it, if wanted)
        const play = h('button', 'gr-say', undefined, { type: 'button', 'aria-label': tr('Listen') });
        play.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" fill="currentColor"/></svg>';
        play.onclick = () => readOut(q.full);
        after.replaceChildren(play);
        if (!ok) { const topic = topicEl(q); if (topic) after.append(topic); } // (0.9.9.9.9.9 round 3)
        after.hidden = false;
        head.querySelector('.gq-score')!.textContent = `${score} ✓`;
        go.hidden = false; go.focus();
      };
      opts.append(b);
    });
    // (round 12, the owner: "it should show translation as well, because sometimes multiple options might be true if context is
    // not given": what the sentence means, from the start)
    const meaning = h('p', 'gr-tr gq-meaning', t(q.tr));
    card.append(head, how, sentence, meaning, opts, after, go);
    body.replaceChildren(card);
  };
  const end = () => {
    const pass = score >= Math.ceil(qs.length * 0.7);
    if (pass) audio.sfx.win();
    recordQuiz('grammar', score, qs.length, Date.now() - started);
    void api.task('quiz', score, qs.length).catch(() => { /* offline */ }); // (7 / 10: the daily streak's quiz task)
    const res = h('div', 'gr-quiz gq-end');
    const top = h('div', `gr-result ${pass ? 'pass' : 'fail'}`);
    top.append(h('b', '', tr(pass ? 'Passed' : 'Not yet')), h('span', '', `${score} / ${qs.length}`));
    res.append(top, h('p', 'gr-tr', `${levels.join(', ')} · ${tr(KINDS.find((k) => k[0] === kind)![1])}`));
    if (missed.length) {
      res.append(h('h4', 'gr-sub', tr('To read again')));
      const list = h('div', 'gq-missed');
      for (const q of missed) {
        const row = h('div', 'gq-miss');
        const play = h('button', 'gr-say', undefined, { type: 'button', 'aria-label': tr('Listen') });
        play.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" fill="currentColor"/></svg>';
        play.onclick = () => readOut(q.full);
        row.append(play, jpLine(q.full), h('p', 'gr-tr', t(q.tr)));
        const topic = topicEl(q); if (topic) row.append(topic); // (0.9.9.9.9.9 round 3: its grammar, and the way to its lesson)
        list.append(row);
      }
      res.append(list);
    }
    const foot = h('div', 'gr-foot');
    const back = h('button', 'pill', tr('Other settings'), { type: 'button' });
    back.onclick = () => setup();
    const again = h('button', 'big', tr('Play again'), { type: 'button' });
    again.onclick = () => run(grammarQuiz(levels, kind));
    foot.append(back, again);
    res.append(foot);
    body.replaceChildren(res);
  };
  next();
}

/** a ★ question's four pieces in the sentence's own order */
function orderOf(q: GqQuestion): string[] {
  const whole = plainJp(q.full);
  const start = plainJp(q.before).length;
  // the pieces as they come after `before` in the sentence (each used once)
  const left = [...q.options];
  const out: string[] = [];
  let at = start;
  while (left.length) {
    const k = left.findIndex((o) => whole.startsWith(plainJp(o), at));
    if (k < 0) return [...out, ...left];
    out.push(left[k]); at += plainJp(left[k]).length; left.splice(k, 1);
  }
  return out;
}

export function initGrammarQuiz() {
  $('gquizBtn').onclick = (e) => { e.stopPropagation(); openGrammarQuiz(); };
  $('gquizBack').onclick = () => ui.show('quizzes');
}
