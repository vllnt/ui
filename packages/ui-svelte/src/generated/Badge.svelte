<!-- Generated from the webRender definitions. Run pnpm renderers generate svelte. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ClassValue, HTMLAttributes } from "svelte/elements";
  import { resolveBadgeStyles } from "./recipe-runtime.js";

  type Props = { border?: "none" | "strong"; children?: Snippet; class?: ClassValue | null; dot?: boolean; ref?: HTMLSpanElement | null; size?: "default" | "header" | "inline" | "sm"; tone?: "neutral" | "primary" | "info" | "success" | "warning" | "danger" | "solid" | "danger-tint" | "danger-solid"; variant?: "default" | "destructive" | "outline" | "secondary" | "soft" } & Omit<HTMLAttributes<HTMLSpanElement>, "border" | "children" | "class" | "dot" | "ref" | "size" | "tone" | "variant">;

  let { border, children, class: className, dot = false, ref = $bindable(null), size = "default", tone, variant, ...rest }: Props = $props();
  const styles = $derived(resolveBadgeStyles({ border, dot, size, tone, variant, className }));
</script>

<span {...rest} class={styles.rootClass} bind:this={ref}>{#if styles.dotClass !== undefined}<span aria-hidden="true" data-badge-dot="" class={styles.dotClass}></span>{/if}{@render children?.()}</span>
