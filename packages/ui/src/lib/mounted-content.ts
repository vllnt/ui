import type * as React from "react";

import { createChangeSignal } from "./change-signal";

type Entry = { content?: React.ReactNode; holders: number };

/**
 * What `createMountedContent` returns.
 *
 * Building block for the registry shims of `command` and `select`, with no
 * promise of stability.
 */
export type MountedContent = ReturnType<typeof createMountedContent>;

/**
 * Counts who holds each value. Once nothing holds a value, the next hold
 * taken drops it, never the release itself, since the trigger takes its hold
 * in the same commit that unmounts the item it picked.
 */
function createHolds() {
  const entries = new Map<string, Entry>();
  const unheld = new Set<string>();

  return {
    acquire(value: string) {
      const entry = entries.get(value) ?? { holders: 0 };
      entries.set(value, entry);
      unheld.delete(value);
      unheld.forEach((gone) => entries.delete(gone));
      unheld.clear();
      entry.holders += 1;

      return {
        entry,
        release() {
          entry.holders -= 1;
          if (entry.holders === 0) {
            unheld.add(value);
          }
        },
      };
    },
    entries,
  };
}

/**
 * What the items of a select show, by value, for the trigger to mirror. The
 * list unmounts on close, so the trigger cannot ask its items. A value stays
 * while an item shows it or the trigger holds it, and values that came and
 * went do not pile up. `subscribe` and `version` follow the
 * `useSyncExternalStore` contract.
 *
 * Building block for the registry shims of `command` and `select`, with no
 * promise of stability.
 */
export function createMountedContent() {
  const { acquire, entries } = createHolds();
  const signal = createChangeSignal();

  return {
    get: (value: string) => entries.get(value)?.content,
    /** Keeps what the items show for `value` until the returned function runs. */
    hold: (value: string) => acquire(value).release,
    /** An item on the page shows `content` for `value` until the returned function runs. */
    mount(value: string, content: React.ReactNode) {
      const { entry, release } = acquire(value);
      if (entry.content !== content) {
        entry.content = content;
        signal.notify();
      }
      return release;
    },
    subscribe: signal.subscribe,
    version: signal.version,
  };
}
