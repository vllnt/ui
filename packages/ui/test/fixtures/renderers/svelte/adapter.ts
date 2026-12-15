import { flushSync, mount, unmount } from "svelte";

import type { AdditionalInput, BadgeInput, RendererAdapter } from "../../../../scripts/renderers/parity/contract.ts";
import type { Spec } from "../../../../scripts/renderers/targets/fixtures.ts";
import type { HostHandle, SvelteRegistrations } from "../../../../scripts/renderers/targets/svelte/behavior.ts";
import Behavior from "./Behavior.svelte";
import Host from "./Host.svelte";

document.head.append(Object.assign(document.createElement("style"), { textContent: "[data-mount] > span { position: relative; left: 1px }" }));

/** Mount a host that renders a spec of the input and keep it live, so `update` renders the way an app's reactive state does. */
function adapter<Input extends object>(spec: (input: Input) => Spec): RendererAdapter<Input> {
  const mounts = new WeakMap<HTMLElement, HostHandle>();
  function root(container: HTMLElement) {
    const element = container.firstElementChild;
    if (!(element instanceof HTMLElement)) throw new Error("Packed component did not return a semantic root.");
    return element;
  }
  return {
    mount(container, input) {
      const host: HostHandle = mount(Host, { target: container, props: { spec: spec(input) } });
      flushSync();
      mounts.set(container, host);
      return root(container);
    },
    async update(container, input) {
      const host = mounts.get(container);
      if (!host) throw new Error("Cannot update an unmounted component.");
      host.set(spec(input));
      flushSync();
      return root(container);
    },
    unmount(container) {
      const host = mounts.get(container);
      if (host) void unmount(host);
      mounts.delete(container);
    },
  };
}

window.rendererAdapter = adapter(({ attrs, children, className, ...props }: BadgeInput): Spec => ({
  component: "Badge",
  props: { ...attrs, ...props, className },
  children,
}));

window.rendererAdditional = adapter((input: AdditionalInput): Spec => {
  const { attrs, children, className } = input;
  if (input.component === "heading") {
    return { component: "Heading", props: { ...attrs, className, level: input.level, size: input.headingSize }, children };
  }
  const { disabled, link, size, variant } = input;
  return {
    component: "Button",
    props: { ...attrs, className, size, variant, disabled, asChild: link, ...(!link && { type: "button" }) },
    children,
    ...(link && { child: { attrs: { href: "#details" }, text: children } }),
  };
});

const registrations: SvelteRegistrations = { Behavior, flushSync, mount, unmount };
Object.assign(window, { svelteRegistrations: registrations });
