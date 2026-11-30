const ITEM = "[cmdk-item]";
const GROUP = "[cmdk-group]";

type ItemNumber = (item: HTMLElement) => number;

/**
 * What decides where a node of one parent goes: its best score, its first
 * written place, and whether it holds a group.
 */
type Unit = { group: boolean; order: number; score: number };

const unitOf = (node: Element, parent: Element): Element =>
  node.parentElement && node.parentElement !== parent
    ? unitOf(node.parentElement, parent)
    : node;

type Units = Map<Element, Map<Element, Unit>>;

type Addition = { node: Element; parent: Element; unit: Unit };

/** Adds what `unit` says about `node` to the units of `parent`. */
function addUnit(parents: Units, { node, parent, unit }: Addition) {
  const units = parents.get(parent) ?? new Map<Element, Unit>();
  const target = unitOf(node, parent);
  const known = units.get(target);
  units.set(target, {
    group: (known?.group ?? false) || unit.group,
    order: Math.min(known?.order ?? Number.MAX_SAFE_INTEGER, unit.order),
    score: Math.max(known?.score ?? 0, unit.score),
  });
  parents.set(parent, units);
}

function unitsByParent(
  list: HTMLElement,
  score: ItemNumber,
  order: ItemNumber,
): Units {
  const parents: Units = new Map();
  list.querySelectorAll<HTMLElement>(ITEM).forEach((item) => {
    const unit = { group: false, order: order(item), score: score(item) };
    const group = item.closest(GROUP);
    addUnit(parents, { node: item, parent: group ?? list, unit });
    if (group) {
      addUnit(parents, {
        node: group,
        parent: list,
        unit: { ...unit, group: true },
      });
    }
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
 * items of a group rank among themselves, best score first. In the list, the
 * items outside any group come first, then the groups, the group with the best
 * item first. Equal scores keep the written order, `order` of each item. While
 * no item scores above `0` nothing ranks, so the items and the groups return
 * to the written order, and an item that left the page returns to its written
 * place. A list in order stays untouched.
 *
 * Building block for the registry shims of `command` and `select`, with no
 * promise of stability.
 */
export function arrangeCommandList(
  list: HTMLElement,
  score: ItemNumber,
  order: ItemNumber,
): void {
  const parents = unitsByParent(list, score, order);
  const ranking = [...parents.values()].some((units) =>
    [...units.values()].some((unit) => unit.score > 0),
  );
  const before = (first: Unit, second: Unit) =>
    (ranking ? Number(first.group) - Number(second.group) : 0) ||
    second.score - first.score ||
    first.order - second.order;

  parents.forEach((units, parent) => {
    place(
      parent,
      [...units]
        .sort(([, first], [, second]) => before(first, second))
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
