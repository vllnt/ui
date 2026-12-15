import { defineBadge, defineButton, defineHeading } from "@vllnt/ui-wc";
import type { BadgeElement, ButtonElement, HeadingElement } from "@vllnt/ui-wc";

import type { AdditionalInput, BadgeInput, RendererAdapter } from "../../../../scripts/renderers/parity/contract.ts";

document.head.append(Object.assign(document.createElement("style"), { textContent: "vllnt-badge span { position: relative; left: 1px }" }));

function attrs(node: HTMLElement, values: Record<string, string> = {}) {
  for (const [name, value] of Object.entries(values)) node.setAttribute(name, value);
}

function badgeProps(host: BadgeElement, { border, dot, size, tone, variant }: BadgeInput) {
  Object.assign(host, { border, dot, size, tone, variant });
}

function badgeContent(root: HTMLSpanElement, input: BadgeInput) {
  const text = Array.from(root.childNodes).find((node) => node.nodeType === Node.TEXT_NODE);
  if (text) text.textContent = input.children;
  else root.append(input.children);
}

window.rendererAdapter = {
  mount(container, input) {
    defineBadge();
    const host = document.createElement("vllnt-badge");
    const root = document.createElement("span");
    badgeProps(host, input);
    host.className = input.className ?? "";
    attrs(root, input.attrs);
    badgeContent(root, input);
    host.append(root);
    container.append(host);
    return root;
  },
  update(container, input) {
    const host = container.firstElementChild as BadgeElement;
    const root = host.root!;
    // The host owns the root's attributes while it is connected, so a new authored set is a new adoption.
    root.remove();
    host.remove();
    for (const name of root.getAttributeNames()) root.removeAttribute(name);
    attrs(root, input.attrs);
    badgeContent(root, input);
    badgeProps(host, input);
    host.className = input.className ?? "";
    host.append(root);
    container.append(host);
    return root;
  },
  unmount(container) { container.replaceChildren(); },
} satisfies RendererAdapter<BadgeInput>;

function additionalProps(host: HeadingElement | ButtonElement, input: AdditionalInput) {
  if (input.component === "heading") {
    Object.assign(host, { level: input.level, size: input.headingSize });
  } else {
    Object.assign(host, { size: input.size, variant: input.variant, asChild: Boolean(input.link), disabled: Boolean(input.disabled) });
  }
}

window.rendererAdditional = {
  mount(container, input) {
    const host = input.component === "heading"
      ? (defineHeading(), document.createElement("vllnt-heading"))
      : (defineButton(), document.createElement("vllnt-button"));
    const root = document.createElement(input.component === "heading" ? `h${input.level ?? 2}` : input.link ? "a" : "button");
    if (input.link) root.setAttribute("href", "#details");
    else if (input.component === "button") host.setAttribute("type", "button");
    additionalProps(host, input);
    attrs(root, input.attrs);
    if (input.className) root.className = input.className;
    root.textContent = input.children;
    host.append(root);
    container.append(host);
    return root;
  },
  update(container, input) {
    const host = container.firstElementChild as HeadingElement | ButtonElement;
    additionalProps(host, input);
    host.root!.textContent = input.children;
    return host.root!;
  },
  unmount(container) { container.replaceChildren(); },
} satisfies RendererAdapter<AdditionalInput>;

// Only fixture code sees the registrations before the normal adapter mounts.
Object.assign(window, { wcRegistrations: { defineBadge, defineButton, defineHeading } });
