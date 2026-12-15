import type { Unit } from "../fixtures.ts";
import type { SolidBundle } from "./harness.ts";

/**
 * The call a Solid app's compiled JSX makes for one unit: the component with its props,
 * and a children getter that makes the element when it is read, as compiled JSX does.
 */
export function solidNode({ spec }: Unit, bundle: SolidBundle): unknown {
  const { Dynamic, createComponent } = bundle;
  const { className, ...props } = spec.props;
  const { child } = spec;
  return createComponent(bundle[spec.component], {
    ...props,
    class: className,
    get children() {
      return child
        ? createComponent(Dynamic, { ...child.attrs, component: "a", class: child.className, style: child.style, children: child.text })
        : spec.children;
    },
  });
}

/** What Solid's server renderer adds to each element: a hydration key, and a class that is empty or padded. */
export function withoutServerMarks(element: Element) {
  element.removeAttribute("data-hk");
  const classes = element.getAttribute("class")?.trim();
  if (classes) element.setAttribute("class", classes);
  else element.removeAttribute("class");
}
