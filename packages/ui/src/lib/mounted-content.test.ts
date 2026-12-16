import { describe, expect, it, vi } from "vitest";

import { createMountedContent } from "./mounted-content";

describe("createMountedContent", () => {
  it("returns what a mounted item shows, and tells the subscribers once per change", () => {
    const mounted = createMountedContent();
    const onChange = vi.fn();
    mounted.subscribe(onChange);

    mounted.mount("a", "Apple");
    expect(mounted.get("a")).toBe("Apple");
    expect(onChange).toHaveBeenCalledTimes(1);
    mounted.mount("a", "Apple");
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("drops the content of values nothing holds at the next mount", () => {
    const mounted = createMountedContent();

    mounted.mount("a", "Apple")();
    expect(mounted.get("a")).toBe("Apple");
    mounted.mount("b", "Banana");

    expect(mounted.get("a")).toBeUndefined();
    expect(mounted.get("b")).toBe("Banana");
  });

  it("keeps the content of a held value after its item leaves", () => {
    const mounted = createMountedContent();
    const release = mounted.hold("a");

    mounted.mount("a", "Apple")();
    mounted.mount("b", "Banana")();
    expect(mounted.get("a")).toBe("Apple");

    release();
    mounted.mount("c", "Cherry");
    expect(mounted.get("a")).toBeUndefined();
  });

  it("keeps a value that an item left and the trigger took in the same commit", () => {
    const mounted = createMountedContent();

    const leave = mounted.mount("a", "Apple");
    leave();
    mounted.hold("a");
    mounted.mount("b", "Banana");

    expect(mounted.get("a")).toBe("Apple");
  });

  it("shows the new content of an item that mounts again with other children", () => {
    const mounted = createMountedContent();

    mounted.mount("a", "Apple")();
    mounted.mount("a", "Apple pie");

    expect(mounted.get("a")).toBe("Apple pie");
  });
});
