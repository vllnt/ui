import { renderToString } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { PopperProps } from "./use-popper";
import { usePopper } from "./use-popper";

/** Calls the hook as every popper content part does, and prints what it returns. */
function Probe(props: PopperProps) {
  const { collisionPadding, ref } = usePopper(
    { align: "center", side: "bottom", sideOffset: 4, ...props },
    10,
  );
  return <i data-padding={collisionPadding} ref={ref} />;
}

/**
 * `Element` is the one DOM global the hook reads while rendering, to tell an
 * element from a boundary that is not one. A server has none, so it comes off
 * `globalThis` for this file. The test setup needs jsdom, so the other globals
 * stay.
 */
let element: PropertyDescriptor | undefined;

beforeAll(() => {
  element = Object.getOwnPropertyDescriptor(globalThis, "Element");
  Reflect.deleteProperty(globalThis, "Element");
});

afterAll(() => {
  if (element) {
    Reflect.defineProperty(globalThis, "Element", element);
  }
});

describe("usePopper on the server", () => {
  it("renders without the Element global and keeps the fallback padding", () => {
    expect(globalThis).not.toHaveProperty("Element");

    expect(renderToString(<Probe />)).toContain('data-padding="10"');
  });

  it.each<[string, PopperProps]>([
    ["avoidCollisions", { avoidCollisions: false }],
    ["a collision boundary", { collisionBoundary: [] }],
    ["no collision boundary", { collisionBoundary: null }],
    ["a per-side collisionPadding", { collisionPadding: { left: 8, top: 4 } }],
    ["hideWhenDetached", { hideWhenDetached: true }],
    ["sticky", { sticky: "always" }],
    ["updatePositionStrategy", { updatePositionStrategy: "always" }],
  ])("renders with %s", (_name, props) => {
    expect(renderToString(<Probe {...props} />)).toContain("data-padding");
  });
});
