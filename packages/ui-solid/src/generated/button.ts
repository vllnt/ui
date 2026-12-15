// Generated from the webRender definitions. Run pnpm renderers generate solid.
import { createComponent, type JSX, mergeProps, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import { cn, cva } from ".\u002frecipe-runtime.js";
import { slotRoot } from ".\u002fslot.js";
const styles = cva("relative ui-hit-area inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0", {"defaultVariants":{"size":"default","variant":"default"},"variants":{"size":{"default":"h-10 px-4 py-2","icon":"size-10","icon-lg":"size-11","lg":"h-11 rounded-md px-8","sm":"h-9 rounded-md px-3"},"variant":{"default":"bg-primary text-primary-foreground hover:bg-primary\u002f90","destructive":"bg-destructive text-destructive-foreground hover:bg-destructive\u002f90","ghost":"hover:bg-accent hover:text-accent-foreground","link":"text-primary underline-offset-4 hover:underline","outline":"border border-input bg-background hover:bg-accent hover:text-accent-foreground","secondary":"bg-secondary text-secondary-foreground hover:bg-secondary\u002f80"}}});

/** The props of the Button: its own, and the attributes of the element it renders. */
export type ButtonProps = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "asChild" | "disabled" | "size" | "type" | "variant"> & { asChild?: boolean; disabled?: boolean; size?: "default" | "icon" | "icon-lg" | "lg" | "sm"; type?: "button" | "submit" | "reset"; variant?: "default" | "destructive" | "ghost" | "link" | "outline" | "secondary" | "unstyled" };

/** The Button component. */
export function Button(props: ButtonProps): JSX.Element {
  const [local, others] = splitProps(props, ["asChild","children","class","disabled","size","type","variant"]);
  const root = mergeProps(others, {
    get class() { return (local.variant === "unstyled" ? cn(local.class) : cn(styles({ size: local.size, variant: local.variant }), local.class)) || undefined; },
    get disabled() { return local.disabled || undefined; },
  });
  const link = mergeProps(root, { get disabled() { return local.disabled ? "" : undefined; }, get type() { return local.type; } });
  const button = mergeProps(root, { get type() { return local.type ?? "button"; }, get children() { return local.children; } });
  const slot = () => slotRoot(() => local.children, link);
  return createComponent(Dynamic, mergeProps(button, { get component() { return local.asChild ? slot : "button"; } }));
}
