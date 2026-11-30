const ITEM = "[cmdk-item]";
const GROUP = "[cmdk-group]";

type ItemNumber = (item: HTMLElement) => number;

/** What decides where a node of one parent goes: its best score, and its first written place. */
type Unit = { order: number; score: number };

const unitOf = (node: Element, parent: Element): Element =>
  node.parentElement && node.parentElement !== parent
    ? unitOf(node.parentElement, parent)
    : node;

function unitsByParent(
  list: HTMLElement,
  score: ItemNumber,
  order: ItemNumber,
): Map<Element, Map<Element, Unit>> {
  const parents = new Map<Element, Map<Element, Unit>>();
  list.querySelectorAll<HTMLElement>(ITEM).forEach((item) => {
    const parent = item.closest(GROUP) ?? list;
    const units = parents.get(parent) ?? new Map<Element, Unit>();
    const unit = unitOf(item, parent);
    const known = units.get(unit);
    units.set(unit, {
      order: Math.min(known?.order ?? Number.MAX_SAFE_INTEGER, order(item)),
      score: Math.max(known?.score ?? 0, score(item)),
    });
    parents.set(parent, units);
  });
  return parents;
}

function place(parent: Element, wanted: Element[]): void {
  const members = new Set(wanted);
  const waiting = [...parent.children].filter((child) => members.has(child));
  if (wanted.every((node, index) => node === waiting[index])) {
    return;
  }
  wanted.forEach((node) => {
    if (node !== waiting[0]) {
      waiting[0]?.before(node);
    }
    waiting.splice(waiting.indexOf(node), 1);
  });
}

/**
 * Puts a cmdk-style list in score order by moving its items, as cmdk does,
 * since callers compose the items and ui-sdk leaves their order alone. The
 * items of each group, and the items outside any group, swap places inside
 * their own parent, best score first; groups keep their place. Equal scores
 * keep the written order, `order` of each item, so a score of `0` for every
 * item restores it, and an item that left the page returns to its written
 * place. A list in order stays untouched.
 */
export function arrangeCommandList(
  list: HTMLElement,
  score: ItemNumber,
  order: ItemNumber,
): void {
  unitsByParent(list, score, order).forEach((units, parent) => {
    place(
      parent,
      [...units]
        .sort(([, a], [, b]) => b.score - a.score || a.order - b.order)
        .map(([node]) => node),
    );
  });
}

type Ranker = {
  /**
   * `arrangeCommandList` for a list whose items nothing numbers: the written
   * order is the order in which the ranker first saw each item, so a score of
   * `0` for every item restores that order.
   */
  arrange: (list: HTMLElement, score: ItemNumber) => void;
};

/**
 * A ranker that remembers the order it first saw the items in. An item that
 * leaves the page and comes back is a new item to it, and goes last among its
 * equals; `arrangeCommandList` with an `order` of your own does not have that
 * limit.
 */
export function createCommandRanker(): Ranker {
  let seen: Element[] = [];
  return {
    arrange(list, score) {
      const known = new Set(seen);
      seen = [
        ...seen.filter((node) => node.isConnected),
        ...[...list.querySelectorAll(ITEM)].filter((node) => !known.has(node)),
      ];
      const authored = new Map(seen.map((node, index) => [node, index]));
      arrangeCommandList(list, score, (item) => authored.get(item) ?? 0);
    },
  };
}
