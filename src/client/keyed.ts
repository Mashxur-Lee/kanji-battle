// 0.9.9.9.9.9 (round 6, the owner: "in chat, whenever you type or put a reaction, it feels like the whole chat is refreshing,
// everything disappears and comes back"): a list drawn again keeps the elements of the items that didn't change — only a
// new or changed item is built, and the box's children are moved into place one by one (nothing taken out and put back:
// pictures don't load again, the scroll stays where it was). Used by Messages (the conversation, the list of chats).

export interface Keyed<T> {
  /** the item's own id (a message's id) */
  key: (item: T, i: number) => string;
  /** everything its element is drawn from: the same → the element is kept */
  sig: (item: T, i: number) => string;
  /** builds its element */
  make: (item: T, i: number) => HTMLElement;
  /** a kept element brought up to date in place (a read tick) - optional */
  patch?: (el: HTMLElement, item: T, i: number) => void;
}

/** the elements drawn for each key, and what they were drawn from */
export type KeyedCache = Map<string, { sig: string; el: HTMLElement }>;

/** `box`'s children become `before`, one element per item, then `after` - the unchanged ones the same elements as before */
export function renderKeyed<T>(box: HTMLElement, items: readonly T[], spec: Keyed<T>, cache: KeyedCache, before: Node[] = [], after: Node[] = []): void {
  const used = new Set<string>();
  const nodes: Node[] = [...before];
  items.forEach((item, i) => {
    const k = spec.key(item, i), s = spec.sig(item, i);
    used.add(k);
    const had = cache.get(k);
    if (had && had.sig === s) { spec.patch?.(had.el, item, i); nodes.push(had.el); return; }
    const el = spec.make(item, i);
    cache.set(k, { sig: s, el });
    nodes.push(el);
  });
  nodes.push(...after);
  for (const k of cache.keys()) if (!used.has(k)) cache.delete(k);
  placeChildren(box, nodes);
}

/** `box`'s children made exactly `nodes`, touching only those out of place */
export function placeChildren(box: Node, nodes: readonly Node[]): void {
  const keep = new Set(nodes);
  let at: ChildNode | null = box.firstChild;
  const dropStale = () => { while (at && !keep.has(at)) { const next: ChildNode | null = at.nextSibling; box.removeChild(at); at = next; } };
  for (const n of nodes) {
    dropStale(); // (an old element where its new one goes: out first - or everything after it would be moved down one)
    if (n === at) { at = at.nextSibling; continue; }
    box.insertBefore(n, at);
  }
  dropStale();
  while (at) { const next: ChildNode | null = at.nextSibling; box.removeChild(at); at = next; }
}
