<!-- Generated from the webRender definitions. Run pnpm renderers generate svelte. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ClassValue, HTMLAttributes } from "svelte/elements";
  import { cn } from "./recipe-runtime.js";

  type Props = { children?: Snippet; class?: ClassValue | null; level?: 1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6"; ref?: HTMLHeadingElement | null; size?: 1 | "1" | 2 | "2" | 3 | "3" | 4 | "4" | 5 | "5" | 6 | "6" } & Omit<HTMLAttributes<HTMLHeadingElement>, "children" | "class" | "level" | "ref" | "size">;

  const sizeClasses: Record<string, string> = {"1":"text-[length:var(--font-size-h1)] leading-[var(--line-height-h1)]","2":"text-[length:var(--font-size-h2)] leading-[var(--line-height-h2)]","3":"text-[length:var(--font-size-h3)] leading-[var(--line-height-h3)]","4":"text-[length:var(--font-size-h4)] leading-[var(--line-height-h4)]","5":"text-[length:var(--font-size-h5)] leading-[var(--line-height-h5)]","6":"text-[length:var(--font-size-h6)] leading-[var(--line-height-h6)]"};
  let { children, class: className, level = 2, ref = $bindable(null), size, ...rest }: Props = $props();
  const classes = $derived(cn("font-[family-name:var(--font-display)] [font-weight:var(--font-weight-heading)] text-balance tracking-tight text-foreground", sizeClasses[size ?? level], className));
</script>

<svelte:element this={"h" + level} {...rest} class={classes} bind:this={ref}>{@render children?.()}</svelte:element>
