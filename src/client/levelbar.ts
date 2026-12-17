// 0.9.9.9.9.9 (round 12, the owner: "the selecter you picked as our default is cooked, i mean it was the worst one … can you
// make a different one, more neat, well designed one", "in private lobby the level picker for grammar clash is different
// still"): the one level picker, the same wherever levels are chosen (the online queue, a room's levels, Grammar Clash's,
// the grammar quiz, the word quiz, the stories): one quiet bar of equal cells, the two kana first, then N5 to N1; a chosen
// cell is filled. Tap any of them, one always stays; All takes every one, and again gives back what was chosen before.
import { tr } from './i18n';

export interface LevelCell { v: string; on: boolean; /** why it can't be chosen yet */ locked?: string }
export interface LevelBarOptions {
  title?: string;
  /** nobody but the host changes a room's levels: shown, not for tapping */
  readonly?: boolean;
  change: (levels: string[]) => void;
}
/** what a cell says: the kana a letter of their own with its name under it, the JLPT levels as they are */
const FACE: Record<string, [string, string]> = { KANA: ['あ', 'Hiragana'], KATA: ['ア', 'Katakana'], BOTH: ['あア', 'Kana'] };

const opts = new WeakMap<HTMLElement, LevelBarOptions>();
const beforeAll = new WeakMap<HTMLElement, string[]>();
const boxes = (box: HTMLElement) => [...box.querySelectorAll<HTMLInputElement>('.lvbar input')].filter((i) => !i.disabled && !i.closest('label')!.hidden);

/** draws the picker in `box`, or brings the one already there up to date (so a tap isn't interrupted by the server's answer) */
export function levelBar(box: HTMLElement, cells: LevelCell[], o: LevelBarOptions) {
  opts.set(box, o);
  const key = JSON.stringify([cells.map((c) => [c.v, c.locked ?? '']), o.title ?? '', !!o.readonly, tr('All')]);
  if (box.dataset.lv !== key) {
    box.dataset.lv = key;
    box.classList.add('lvpick');
    const bar = document.createElement('div'); bar.className = 'lvbar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', tr(o.title ?? 'Levels'));
    for (const c of cells) {
      const cell = document.createElement('label'); cell.className = 'lvcell'; // (round 13: not .lv, the small level tag elsewhere)
      const input = document.createElement('input'); input.type = 'checkbox'; input.value = c.v; input.disabled = !!o.readonly || !!c.locked;
      const face = FACE[c.v], name = document.createElement('b'); name.textContent = face ? face[0] : c.v; if (face) name.lang = 'ja';
      cell.append(input, name);
      if (face) { const cap = document.createElement('span'); cap.textContent = tr(face[1]); cell.append(cap); cell.classList.add('kana'); input.setAttribute('aria-label', tr(face[1])); }
      if (c.locked) { cell.classList.add('locked'); cell.title = tr(c.locked); }
      input.onchange = () => {
        if (!boxes(box).some((i) => i.checked)) { input.checked = true; cell.classList.remove('stay'); void cell.offsetWidth; cell.classList.add('stay'); return; }
        paint(box); opts.get(box)!.change(levelsOf(box));
      };
      bar.append(cell);
    }
    const parts: HTMLElement[] = [bar];
    if (o.title || !o.readonly) {
      const head = document.createElement('div'); head.className = 'lv-head';
      const t = document.createElement('span'); t.className = 'lv-title'; t.textContent = tr(o.title ?? ''); head.append(t);
      if (!o.readonly) {
        const all = document.createElement('button'); all.type = 'button'; all.className = 'lv-all'; all.textContent = tr('All');
        all.onclick = () => {
          const list = boxes(box), full = list.every((i) => i.checked);
          const back = beforeAll.get(box)?.filter((v) => list.some((i) => i.value === v)) ?? [];
          if (full) { const keep = back.length && back.length < list.length ? back : [list[0]?.value]; for (const i of list) i.checked = keep.includes(i.value); }
          else { beforeAll.set(box, list.filter((i) => i.checked).map((i) => i.value)); for (const i of list) i.checked = true; }
          paint(box); opts.get(box)!.change(levelsOf(box));
        };
        head.append(all);
      }
      parts.unshift(head);
    }
    box.replaceChildren(...parts);
  }
  for (const i of box.querySelectorAll<HTMLInputElement>('.lvbar input')) { const c = cells.find((x) => x.v === i.value); i.checked = !!c?.on && !c.locked; }
  paint(box);
}
/** the levels chosen in it (a hidden cell's too: it is kept for when it shows again) */
export const levelsOf = (box: HTMLElement) => [...box.querySelectorAll<HTMLInputElement>('.lvbar input')].filter((i) => i.checked).map((i) => i.value);
/** the cells as their boxes are (also after some were hidden or shown) */
export function paint(box: HTMLElement) {
  for (const i of box.querySelectorAll<HTMLInputElement>('.lvbar input')) i.closest('label')!.classList.toggle('on', i.checked);
  const list = boxes(box);
  box.querySelector('.lv-all')?.setAttribute('aria-pressed', String(list.length > 0 && list.every((i) => i.checked)));
  // (the line between the kana and the JLPT levels only when both are there)
  box.querySelector('.lvbar')?.classList.toggle('both', !!box.querySelector('.lvcell.kana:not([hidden]) ~ .lvcell:not(.kana):not([hidden])'));
}
