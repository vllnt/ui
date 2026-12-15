// Generated from the webRender definitions. Run pnpm renderers generate solid.
import { children, createComponent, createMemo, type JSX, mergeProps, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import { resolveBadgeStyles } from ".\u002frecipe-runtime.js";

/** The props of the Badge: its own, and the attributes of the element it renders. */
export type BadgeProps = Omit<JSX.HTMLAttributes<HTMLSpanElement>, "border" | "dot" | "size" | "tone" | "variant"> & { border?: "none" | "strong"; dot?: boolean; size?: "default" | "header" | "inline" | "sm"; tone?: "neutral" | "primary" | "info" | "success" | "warning" | "danger" | "solid" | "danger-tint" | "danger-solid"; variant?: "default" | "destructive" | "outline" | "secondary" | "soft" };

/** The Badge component. */
export function Badge(props: BadgeProps): JSX.Element {
  const [local, others] = splitProps(props, ["border","children","class","dot","size","tone","variant"]);
  const styles = createMemo(() => resolveBadgeStyles({ border: local.border, dot: local.dot, size: local.size, tone: local.tone, variant: local.variant, className: local.class }));
  const hasDot = createMemo(() => styles().dotClass !== undefined);
  const content = children(() => local.children);
  const dot = createMemo(() => hasDot() ? createComponent(Dynamic, mergeProps({"aria-hidden":"true","data-badge-dot":""}, { component: "span", get class() { return styles().dotClass; } })) : undefined);
  return createComponent(Dynamic, mergeProps(others, { component: "span", get class() { return styles().rootClass; }, get children() { return [dot, content]; } }));
}
