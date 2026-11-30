import { createChangeSignal } from "./change-signal";

/**
 * What one `CommandItem` says about itself to the command around it.
 *
 * Building block for the registry shims of `command` and `select`, with no
 * promise of stability.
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
};

type Entries = Map<string, CommandItemEntry>;

/**
 * What `createCommandItems` returns.
 *
 * Building block for the registry shims of `command` and `select`, with no
 * promise of stability.
 */
export type CommandItems = ReturnType<typeof createCommandItems>;

/**
 * Where each item stands among the items you wrote. An item takes the next
 * place when it first registers, which is its place in the tree on the first
 * render. `record` reads the places from the page while nothing has ranked it,
 * so an order you render later, or an item you add in front, is the written
 * order from then on, and it forgets the items that left.
 */
function createPlaces(entries: Entries) {
  const places = new Map<string, number>();
  let claimed = 0;

  return {
    of: (key: string) => places.get(key) ?? Number.MAX_SAFE_INTEGER,
    record(elements: Iterable<Element>) {
      const onPage = new Map<Element, number>();
      [...elements].forEach((element, index) => onPage.set(element, index));
      const known = new Map(places);
      places.clear();
      entries.forEach(({ element }, key) => {
        places.set(
          key,
          (element && onPage.get(element)) ?? known.get(key) ?? claimed++,
        );
      });
    },
    seed(key: string) {
      if (!places.has(key)) {
        places.set(key, claimed++);
      }
    },
  };
}

type Places = ReturnType<typeof createPlaces>;

/** The key of the item first in written order that passes `test`. */
const firstKey = (
  entries: Entries,
  places: Places,
  test: (entry: CommandItemEntry) => boolean,
) =>
  [...entries]
    .filter(([, entry]) => test(entry))
    .sort(([first], [second]) => places.of(first) - places.of(second))[0]?.[0];

/** The written place of each item that is on the page. */
function elementPlaces(entries: Entries, places: Places) {
  const orders = new Map<HTMLElement, number>();
  entries.forEach(({ element }, key) => {
    if (element) {
      orders.set(element, places.of(key));
    }
  });
  return orders;
}

/** The count of items that match the search, without the items `forceMount` keeps. */
const shown = (entries: Entries) =>
  [...entries.values()].filter(({ forced, matches }) => matches && !forced)
    .length;

/** The elements of the items a search keeps in the list. */
function forcedElements(entries: Entries) {
  const forced = new Set<HTMLElement>();
  entries.forEach((entry) => {
    if (entry.forced && entry.element) {
      forced.add(entry.element);
    }
  });
  return forced;
}

/**
 * The items of one command. ui-sdk keys each item by an id of its own, so
 * items with the same value or text stay apart. This maps a name, the way cmdk
 * names an item, to that key and back, counts the items a search leaves, and
 * knows the order you wrote the items in. A name that two items share maps to
 * the first one you wrote. `subscribe` and `version` follow the
 * `useSyncExternalStore` contract.
 *
 * Building block for the registry shims of `command` and `select`, with no
 * promise of stability.
 */
export function createCommandItems() {
  const entries: Entries = new Map();
  const places = createPlaces(entries);
  const signal = createChangeSignal();

  return {
    elementOf: (key: string) => entries.get(key)?.element ?? undefined,
    forcedElements: () => forcedElements(entries),
    isForced: (key: string) => entries.get(key)?.forced === true,
    keyOf: (name: string) =>
      firstKey(entries, places, (entry) => entry.name === name),
    keyOfElement: (element: Element) =>
      firstKey(entries, places, (entry) => entry.element === element),
    nameOf: (key: string) => entries.get(key)?.name,
    orders: () => elementPlaces(entries, places),
    /** Reads the written order from the elements, in the order the page shows them. */
    record: places.record,
    register(key: string, entry: CommandItemEntry) {
      entries.set(key, entry);
      places.seed(key);
      signal.notify();
      return () => {
        entries.delete(key);
        signal.notify();
      };
    },
    shown: () => shown(entries),
    subscribe: signal.subscribe,
    version: signal.version,
  };
}
