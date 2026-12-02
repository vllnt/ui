/** The key under which ui-sdk shares its stack of layers between copies of the library. */
const LAYERS = Symbol.for("ui-sdk.layers@2");

function isRecord(value: unknown): value is Record<PropertyKey, unknown> {
  return typeof value === "object" && value !== null;
}

function layerStack(): unknown[] {
  const realm: unknown = Reflect.get(globalThis, LAYERS);
  const stack = isRecord(realm) ? realm.stack : undefined;

  return Array.isArray(stack) ? stack : [];
}

/** Whether the layer is closing: no longer open, not yet unmounted. A layer that throws is not. */
function isClosing(layer: Record<PropertyKey, unknown>): boolean {
  if (typeof layer.exiting !== "function") {
    return false;
  }
  try {
    const closing: unknown = Reflect.apply(layer.exiting, layer, []);

    return closing === true;
  } catch {
    return false;
  }
}

/** The element of a layer that is closing and holds the panel. */
function closingElementOf(layer: unknown, panel: Element): Element | undefined {
  return isRecord(layer) &&
    layer.el instanceof Element &&
    layer.el.contains(panel) &&
    isClosing(layer)
    ? layer.el
    : undefined;
}

/**
 * Takes the layer of a modal that has started to close off ui-sdk's stack, so
 * the page is interactive for the whole exit. ui-sdk keeps that layer until
 * the exit ends. A modal layer that is closing swallows the press, and the
 * click after it, on any element over its veil and outside its panel: a button
 * pressed 100 ms after Escape does nothing, and a trigger that opens the next
 * overlay does not. ui-sdk has no public call for this, so the helper reads its
 * shared stack and does nothing when the stack has another shape. ui-sdk still
 * removes the layer itself when the exit ends.
 *
 * Layers can nest: a popup rendered inside another popup's element holds the
 * panel too. The helper takes the innermost layer that is closing and holds
 * the panel, which is the layer whose element is the panel when there is one.
 *
 * @param panel - The panel of the modal that is closing.
 */
export function releaseClosingLayer(panel: Element): void {
  const stack = layerStack();
  const holding = stack.flatMap((layer, index) => {
    const element = closingElementOf(layer, panel);

    return element ? [{ element, index }] : [];
  });
  const innermost = holding.find(({ element }) =>
    holding.every(
      (other) => other.element === element || !element.contains(other.element),
    ),
  );
  if (innermost) {
    stack.splice(innermost.index, 1);
  }
}
