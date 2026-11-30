import { createChangeSignal } from "./change-signal";

/**
 * What one `CommandItem` says about itself to the command around it.
 */
export type CommandItemEntry = {
  /** The item's element, or `null` while the search leaves it out of the list. */
  element: HTMLElement | null;
  /** True when a search keeps the item in the list. */
  forced: boolean;
  /** True when the item matches the search, or when nothing filters. */
  matches: boolean;
  /** What the item answers to: its `value`, or its text while it has none. */
  name?: string;
  /** Where the item stands among the items you wrote, from `claim`. */
  order: number;
};

type Entries = Map<string, CommandItemEntry>;

export type CommandItems = ReturnType<typeof createCommandItems>;

/** The key of the item first in written order that passes `test`. */
const keyWhere = (
  entries: Entries,
  test: (entry: CommandItemEntry) => boolean,
) =>
  [...entries]
    .filter(([, entry]) => test(entry))
    .sort(([, first], [, second]) => first.order - second.order)[0]?.[0];

/** The written place of each item that is on the page. */
function elementOrders(entries: Entries) {
  const orders = new Map<HTMLElement, number>();
  entries.forEach(({ element, order }) => {
    if (element) {
      orders.set(element, order);
    }
  });
  return orders;
}

/**
 * The items of one command. ui-sdk keys each item by an id of its own, so
 * items with the same text stay apart. This maps a name, the way cmdk names
 * an item, to that key and back, counts the items a search leaves, and knows
 * the order you wrote the items in. A name that two items share maps to the
 * first one you wrote. `subscribe` and `version` follow the
 * `useSyncExternalStore` contract.
 */
export function createCommandItems() {
  const entries: Entries = new Map();
  const signal = createChangeSignal();
  let claimed = 0;

  return {
    /** The next place in the written order. The first item to mount claims `0`. */
    claim: () => claimed++,
    elementOf: (key: string) => entries.get(key)?.element ?? undefined,
    isForced: (key: string) => entries.get(key)?.forced === true,
    keyOf: (name: string) => keyWhere(entries, (entry) => entry.name === name),
    keyOfElement: (element: Element) =>
      keyWhere(entries, (entry) => entry.element === element),
    nameOf: (key: string) => entries.get(key)?.name,
    orders: () => elementOrders(entries),
    register(key: string, entry: CommandItemEntry) {
      entries.set(key, entry);
      signal.notify();
      return () => {
        entries.delete(key);
        signal.notify();
      };
    },
    /** The count of items that match the search, without the items `forceMount` keeps. */
    shown: () =>
      [...entries.values()].filter(({ forced, matches }) => matches && !forced)
        .length,
    subscribe: signal.subscribe,
    version: signal.version,
  };
}
