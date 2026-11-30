import { describe, expect, it, vi } from "vitest";

import { createChangeSignal } from "./change-signal";

describe("createChangeSignal", () => {
  it("runs every listener and counts each notify", () => {
    const signal = createChangeSignal();
    const first = vi.fn();
    const second = vi.fn();
    signal.subscribe(first);
    signal.subscribe(second);

    expect(signal.version()).toBe(0);
    signal.notify();
    signal.notify();

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
    expect(signal.version()).toBe(2);
  });

  it("stops running a listener once it unsubscribes", () => {
    const signal = createChangeSignal();
    const listener = vi.fn();
    const unsubscribe = signal.subscribe(listener);

    signal.notify();
    unsubscribe();
    signal.notify();

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
