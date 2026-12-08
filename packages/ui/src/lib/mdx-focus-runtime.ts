import type { evaluate as evaluateMDX } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";

import { FOCUS_RING } from "./focus-ring";
import { cn } from "./utils";

const formControls = /^(button|input|select|textarea)$/;

type LiteralAttributes = {
  className?: string;
  disabled?: boolean;
  href?: string;
  role?: string;
  tabIndex?: number;
  type?: string;
};

function withLiteralFocus(render: typeof runtime.jsx): typeof runtime.jsx {
  return (type, props, key) => {
    const attributes = props as LiteralAttributes;
    const {
      className,
      disabled,
      href,
      role,
      tabIndex,
      type: inputType,
    } = attributes;
    const focusable =
      typeof type === "string" &&
      (tabIndex ?? 0) >= 0 &&
      (type === "a"
        ? href != undefined
        : type === "summary" ||
          (formControls.test(type)
            ? !disabled &&
              (type !== "input" || !/^hidden$/i.test(inputType ?? ""))
            : tabIndex != undefined && (role === "button" || role === "link")));
    return render(
      type,
      focusable
        ? { ...attributes, className: cn(className, FOCUS_RING) }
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
