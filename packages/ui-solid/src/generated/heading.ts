// Generated from the webRender definitions. Run pnpm renderers generate solid.
import { createComponent, type JSX, mergeProps, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import { cn } from ".\u002frecipe-runtime.js";
const sizeClasses: Record<string, string> = {"1":"text-[length:var(--font-size-h1)] leading-[var(--line-height-h1)]","2":"text-[length:var(--font-size-h2)] leading-[var(--line-height-h2)]","3":"text-[length:var(--font-size-h3)] leading-[var(--line-height-h3)]","4":"text-[length:var(--font-size-h4)] leading-[var(--line-height-h4)]","5":"text-[length:var(--font-size-h5)] leading-[var(--line-height-h5)]","6":"text-[length:var(--font-size-h6)] leading-[var(--line-height-h6)]"};

/** The props of the Heading: its own, and the attributes of the element it renders. */
export type HeadingProps = Omit<JSX.HTMLAttributes<HTMLHeadingElement>, "level" | "size"> & { level?: 1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6"; size?: 1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6" };

/** The Heading component. */
export function Heading(props: HeadingProps): JSX.Element {
  const [local, others] = splitProps(props, ["children","class","level","size"]);
  return createComponent(Dynamic, mergeProps(others, { get component() { return `h${local.level ?? 2}`; }, get class() { return cn("font-[family-name:var(--font-display)] [font-weight:var(--font-weight-heading)] text-balance tracking-tight text-foreground", sizeClasses[local.size ?? local.level ?? 2], local.class); }, get children() { return local.children; } }));
}
