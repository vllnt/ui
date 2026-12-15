import { Button } from "@vllnt/ui/button";
import { Heading } from "@vllnt/ui/heading";
import { Badge } from "@vllnt/ui/badge";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";

import type { AdditionalInput, BadgeInput, RendererAdapter } from "../../../../scripts/renderers/parity/contract.ts";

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

function renderAdditional(root: Root, input: AdditionalInput) {
  let element: HTMLElement | null = null;
  function ref(node: HTMLElement | null) { element = node; }
  flushSync(() => root.render(input.component === "heading"
    ? createElement(Heading, { ...input.attrs, className: input.className, level: input.level, size: input.headingSize, ref }, input.children)
    : createElement(Button, { ...input.attrs, className: input.className, size: input.size, variant: input.variant,
      disabled: input.disabled, asChild: input.link, ...(!input.link && { type: "button" }), ref },
      input.link ? createElement("a", { href: "#details" }, input.children) : input.children)));
  if (!element) throw new Error("Packed component did not return its semantic root.");
  return element;
}

window.rendererAdditional = {
  mount(container, props) {
    const root = createRoot(container);
    mounts.set(container, root);
    return renderAdditional(root, props);
  },
  update(container, props) {
    const root = mounts.get(container);
    if (!root) throw new Error("Cannot update an unmounted component.");
    return renderAdditional(root, props);
  },
  unmount: window.rendererAdapter.unmount,
} satisfies RendererAdapter<AdditionalInput>;
