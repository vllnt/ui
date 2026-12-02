import { afterEach, describe, expect, it, vi } from "vitest";

import { releaseClosingLayer } from "./ui-sdk-layers";

const LAYERS = Symbol.for("ui-sdk.layers@2");

afterEach(() => {
  Reflect.deleteProperty(globalThis, LAYERS);
  document.body.replaceChildren();
});

type FakeLayer = { el: Element; exiting: () => boolean };

const closing = (element_: Element): FakeLayer => ({
  el: element_,
  exiting: () => true,
});
const open = (element_: Element): FakeLayer => ({
  el: element_,
  exiting: () => false,
});

/** Puts a stack where ui-sdk keeps its own. */
function shareStack(stack: unknown): void {
  Reflect.set(globalThis, LAYERS, { stack });
}

function element(parent: Element): HTMLElement {
  const child = document.createElement("div");
  parent.append(child);

  return child;
}

/** `outer` holds `inner`, which holds `panel`: a popup rendered inside another popup. */
function nested() {
  const outer = element(document.body);
  const inner = element(outer);
  const panel = element(inner);
  const sibling = element(document.body);

  return { inner, outer, panel, sibling };
}

describe("releaseClosingLayer", () => {
  it("takes the layer of the panel off the stack and leaves the others", () => {
    const { panel, sibling } = nested();
    const other = closing(sibling);
    const own = closing(panel);
    const stack = [other, own];
    shareStack(stack);

    releaseClosingLayer(panel);

    expect(stack).toEqual([other]);
  });

  it("takes the innermost closing layer that holds the panel when two nest and both close", () => {
    const { inner, outer, panel } = nested();
    const enclosing = closing(outer);
    const own = closing(inner);
    const stack = [enclosing, own];
    shareStack(stack);

    releaseClosingLayer(panel);

    expect(stack).toEqual([enclosing]);
  });

  it("takes the innermost layer whatever the order of the stack", () => {
    const { inner, outer, panel } = nested();
    const enclosing = closing(outer);
    const own = closing(inner);
    const stack = [own, enclosing];
    shareStack(stack);

    releaseClosingLayer(panel);

    expect(stack).toEqual([enclosing]);
  });

  it("takes the layer whose element is the panel before the one around it", () => {
    const { outer, panel } = nested();
    const enclosing = closing(outer);
    const own = closing(panel);
    const stack = [enclosing, own];
    shareStack(stack);

    releaseClosingLayer(panel);

    expect(stack).toEqual([enclosing]);
  });

  it("leaves a layer that is still open", () => {
    const { panel } = nested();
    const stack = [open(panel)];
    shareStack(stack);

    releaseClosingLayer(panel);

    expect(stack).toHaveLength(1);
  });

  it("does not throw when a layer's exiting() throws, and still releases the panel's layer", () => {
    const { outer, panel } = nested();
    const failing: FakeLayer = {
      el: outer,
      exiting: vi.fn(() => {
        throw new Error("exiting failed");
      }),
    };
    const own = closing(panel);
    const stack = [failing, own];
    shareStack(stack);

    expect(() => {
      releaseClosingLayer(panel);
    }).not.toThrow();

    expect(stack).toEqual([failing]);
  });

  it("does nothing, and does not throw, when the layer of the panel throws", () => {
    const { panel } = nested();
    const failing: FakeLayer = {
      el: panel,
      exiting: () => {
        throw new Error("exiting failed");
      },
    };
    const stack = [failing];
    shareStack(stack);

    expect(() => {
      releaseClosingLayer(panel);
    }).not.toThrow();

    expect(stack).toHaveLength(1);
  });

  it("does nothing when ui-sdk keeps no stack, or one of another shape", () => {
    const { panel } = nested();

    expect(() => {
      releaseClosingLayer(panel);
    }).not.toThrow();
    shareStack("not a stack");
    expect(() => {
      releaseClosingLayer(panel);
    }).not.toThrow();
    shareStack([null, 3, { el: panel }, { el: panel, exiting: "yes" }]);
    expect(() => {
      releaseClosingLayer(panel);
    }).not.toThrow();
  });
});
