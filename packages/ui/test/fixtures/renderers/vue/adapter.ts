import { Badge, Button, Heading } from "@vllnt/ui-vue";
import { createApp, h, nextTick, ref, shallowReactive, type App, type VNode } from "vue";

import type { AdditionalInput, BadgeInput, RendererAdapter } from "../../../../scripts/renderers/parity/contract.ts";
import type { VueRegistrations } from "../../../../scripts/renderers/targets/vue/behavior.ts";

document.head.append(Object.assign(document.createElement("style"), { textContent: "[data-mount] > span { position: relative; left: 1px }" }));

/** Mount a view of the input and keep it live, so `update` renders the way an app's reactive state does. */
function adapter<Input extends object>(view: (input: Input) => VNode): RendererAdapter<Input> {
  const mounts = new WeakMap<HTMLElement, { app: App; state: { input: Input } }>();
  function root(container: HTMLElement) {
    const element = container.firstElementChild;
    if (!(element instanceof HTMLElement)) throw new Error("Packed component did not return a semantic root.");
    return element;
  }
  return {
    mount(container, input) {
      const state = shallowReactive({ input });
      const app = createApp({ render: () => view(state.input) });
      app.mount(container);
      mounts.set(container, { app, state });
      return root(container);
    },
    async update(container, input) {
      const mounted = mounts.get(container);
      if (!mounted) throw new Error("Cannot update an unmounted component.");
      mounted.state.input = input;
      await nextTick();
      return root(container);
    },
    unmount(container) {
      mounts.get(container)?.app.unmount();
      mounts.delete(container);
    },
  };
}

window.rendererAdapter = adapter(({ attrs, children, className, ...props }: BadgeInput) =>
  h(Badge, { ...attrs, ...props, class: className }, () => children));

window.rendererAdditional = adapter((input: AdditionalInput) => {
  const { attrs, children, className } = input;
  if (input.component === "heading") {
    return h(Heading, { ...attrs, class: className, level: input.level, size: input.headingSize }, () => children);
  }
  return h(Button, {
    ...attrs,
    class: className,
    size: input.size,
    variant: input.variant,
    disabled: input.disabled,
    asChild: input.link,
    ...(!input.link && { type: "button" }),
  }, () => input.link ? h("a", { href: "#details" }, children) : children);
});

const registrations: VueRegistrations = { Badge, Button, Heading, createApp, h, nextTick, ref };
Object.assign(window, { vueRegistrations: registrations });
