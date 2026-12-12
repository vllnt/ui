import { Badge } from "@vllnt/ui/badge";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";

import type { BadgeInput, RendererAdapter } from "../../../../scripts/renderers/parity/contract.ts";

const mounts = new WeakMap<HTMLElement, Root>();

function render(root: Root, { attrs, ...props }: BadgeInput) {
  let element: HTMLSpanElement | null = null;
  flushSync(() => {
    root.render(createElement(Badge, {
      ...attrs,
      ...props,
      ref: (node: HTMLSpanElement | null) => { element = node; },
    }));
  });
  if (!element) throw new Error("Packed Badge did not return a semantic root.");
  return element;
}

window.rendererAdapter = {
  mount(container, props) {
    const root = createRoot(container);
    mounts.set(container, root);
    return render(root, props);
  },
  update(container, props) {
    const root = mounts.get(container);
    if (!root) throw new Error("Cannot update an unmounted Badge.");
    return render(root, props);
  },
  unmount(container) {
    mounts.get(container)?.unmount();
    mounts.delete(container);
  },
} satisfies RendererAdapter<BadgeInput>;
