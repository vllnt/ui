import type { Unit } from "../fixtures.ts";
import type { VueBundle } from "./harness.ts";

/** The call a Vue template makes for one unit: the component with its props, and the default slot. */
export function vueNode({ spec }: Unit, bundle: VueBundle): unknown {
  const { h } = bundle;
  const { className, ...props } = spec.props;
  const { child } = spec;
  const content = child
    ? () => h("a", {
        ...child.attrs,
        ...(child.className !== undefined && { class: child.className }),
        ...(child.style && { style: child.style }),
      }, child.text)
    : () => spec.children;
  return h(bundle[spec.component], { ...props, class: className }, content);
}
