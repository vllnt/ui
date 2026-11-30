/**
 * A change signal for `useSyncExternalStore`. `subscribe` adds a listener and
 * returns the call that removes it, `version` reads a count that grows with
 * each `notify`, and `notify` runs every listener.
 *
 * Building block for the registry shims of `command` and `select`, with no
 * promise of stability.
 */
export function createChangeSignal() {
  const listeners = new Set<() => void>();
  let version = 0;

  return {
    notify() {
      version += 1;
      listeners.forEach((listener) => {
        listener();
      });
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    version: () => version,
  };
}
