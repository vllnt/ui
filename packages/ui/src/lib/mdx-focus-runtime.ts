import type { evaluate as evaluateMDX } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";

import { FOCUS_RING } from "./focus-ring";
import { cn } from "./utils";

const literalControls = /^(a|button|input|select|summary|textarea)$/;

function withLiteralFocus(render: typeof runtime.jsx): typeof runtime.jsx {
  return (type, props, key) => {
    const attributes = props as { className?: string; tabIndex?: number };
    return render(
      type,
      typeof type === "string" &&
        (literalControls.test(type) || attributes.tabIndex != undefined)
        ? { ...attributes, className: cn(attributes.className, FOCUS_RING) }
        : props,
      key,
    );
  };
}

/** @internal */
export async function evaluateMDXWithFocus(
  content: string,
  baseUrl: string,
): ReturnType<typeof evaluateMDX> {
  const { evaluate } = await import("@mdx-js/mdx");
  // MDX's literal JSX tags bypass its Markdown component map.
  return evaluate(content, {
    ...runtime,
    baseUrl,
    jsx: withLiteralFocus(runtime.jsx),
    jsxs: withLiteralFocus(runtime.jsxs),
  });
}
