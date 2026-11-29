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
};

export type CommandItems = ReturnType<typeof createCommandItems>;

/**
 * The items of one command. ui-sdk keys each item by an id of its own, so
 * items with the same text stay apart. This maps a name, the way cmdk names
 * an item, to that key and back, and counts the items a search leaves.
 * `subscribe` and `version` follow the `useSyncExternalStore` contract.
 */
export function createCommandItems() {
  const entries = new Map<string, CommandItemEntry>();
  const signal = createChangeSignal();
  const keyWhere = (test: (entry: CommandItemEntry) => boolean) =>
    [...entries].find(([, entry]) => test(entry))?.[0];

  return {
    elementOf: (key: string) => entries.get(key)?.element ?? undefined,
    isForced: (key: string) => entries.get(key)?.forced === true,
    keyOf: (name: string) => keyWhere((entry) => entry.name === name),
    keyOfElement: (element: Element) =>
      keyWhere((entry) => entry.element === element),
    nameOf: (key: string) => entries.get(key)?.name,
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
