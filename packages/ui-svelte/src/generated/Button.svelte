<!-- Generated from the webRender definitions. Run pnpm renderers generate svelte. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ClassValue, HTMLAttributes, HTMLButtonAttributes } from "svelte/elements";
  import { cn, cva } from "./recipe-runtime.js";

  type ButtonChildProps = HTMLAttributes<HTMLElement> & { disabled?: "" };
  type Props = { asChild?: boolean; child?: Snippet<[{ props: ButtonChildProps }]>; children?: Snippet; class?: ClassValue | null; disabled?: boolean; ref?: HTMLButtonElement | null; size?: "default" | "icon" | "icon-lg" | "lg" | "sm"; type?: "button" | "submit" | "reset"; variant?: "default" | "destructive" | "ghost" | "link" | "outline" | "secondary" | "unstyled" } & Omit<HTMLButtonAttributes, "asChild" | "child" | "children" | "class" | "disabled" | "ref" | "size" | "type" | "variant">;

  const styles = cva("relative ui-hit-area inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0", {"defaultVariants":{"size":"default","variant":"default"},"variants":{"size":{"default":"h-10 px-4 py-2","icon":"size-10","icon-lg":"size-11","lg":"h-11 rounded-md px-8","sm":"h-9 rounded-md px-3"},"variant":{"default":"bg-primary text-primary-foreground hover:bg-primary\u002f90","destructive":"bg-destructive text-destructive-foreground hover:bg-destructive\u002f90","ghost":"hover:bg-accent hover:text-accent-foreground","link":"text-primary underline-offset-4 hover:underline","outline":"border border-input bg-background hover:bg-accent hover:text-accent-foreground","secondary":"bg-secondary text-secondary-foreground hover:bg-secondary\u002f80"}}});
  let { asChild = false, child, children, class: className, disabled = false, ref = $bindable(null), size = "default", type, variant = "default", ...rest }: Props = $props();
  const classes = $derived(variant === "unstyled" ? cn(className) : cn(styles({ size, variant }), className));
  const rootProps = $derived({ ...rest, ...(classes ? { class: classes } : {}), disabled: disabled ? "" : undefined, type });
</script>

{#if asChild}{@render child?.({ props: rootProps })}{:else}<button {...rootProps} {disabled} type={type ?? "button"} bind:this={ref}>{@render children?.()}</button>{/if}
