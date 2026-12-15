<script lang="ts">
  import { Badge, Button, Heading, mergeProps } from "@vllnt/ui-svelte";

  type Child = { attrs: Record<string, string>; className?: string; style?: Record<string, string>; text: string };
  type Spec = { component: "Badge" | "Button" | "Heading"; props: Record<string, unknown>; children: string; child?: Child };

  let { spec }: { spec: Spec } = $props();
  let current = $derived(spec);

  /** Replace what the host renders, as a parent that changes its props would. */
  export function set(next: Spec) {
    current = next;
  }

  /** A style as the string Svelte takes: React's style object becomes declarations, and a string stays as it is. */
  function declarations(style: unknown) {
    if (typeof style !== "object" || style === null) return style;
    return Object.entries(style).map(([name, value]) => `${name}: ${value}`).join("; ");
  }

  const props = $derived.by(() => {
    const { className, style, ...rest } = current.props;
    return { ...rest, class: className, ...(style !== undefined && { style: declarations(style) }) };
  });

  function anchor({ attrs, className, style }: Child) {
    return { ...attrs, ...(className !== undefined && { class: className }), ...(style && { style: declarations(style) }) };
  }
</script>

{#if current.component === "Badge"}
  <Badge {...props}>{current.children}</Badge>
{:else if current.component === "Heading"}
  <Heading {...props}>{current.children}</Heading>
{:else}
  <Button {...props}>
    {#snippet child({ props: root })}
      {#if current.child}<a {...mergeProps(root, anchor(current.child))}>{current.child.text}</a>{/if}
    {/snippet}
    {current.children}
  </Button>
{/if}
