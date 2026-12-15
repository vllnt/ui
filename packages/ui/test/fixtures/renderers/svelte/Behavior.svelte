<script lang="ts">
  import { Badge, Button, Heading, mergeProps } from "@vllnt/ui-svelte";

  let { scenario, record }: { scenario: string; record: (name: string, detail?: string[]) => void } = $props();
  let ref = $state<HTMLElement | null>(null);
  let dot = $state(false);
  let level = $state<number | string>(2);

  /** The element the Badge bound to `ref`. */
  export function root() {
    return ref;
  }

  /** Change what the reactive scenarios render, as a parent that changes its state would. */
  export function update(next: { dot?: boolean; level?: number | string }) {
    if (next.dot !== undefined) dot = next.dot;
    if (next.level !== undefined) level = next.level;
  }

  function submitted(event: SubmitEvent) {
    event.preventDefault();
    if (!(event.currentTarget instanceof HTMLFormElement)) throw new Error("Expected the submit to reach the form");
    record("submit", Array.from(new FormData(event.currentTarget, event.submitter), ([name, value]) => `${name}=${value}`));
  }
</script>

{#if scenario === "form"}
  <form onsubmit={submitted}>
    <input name="field" />
    <Button type="submit" name="intent" value="save">Save</Button>
    <Button type="reset">Reset</Button>
    <Button>Plain</Button>
  </form>
{:else if scenario === "slot"}
  <Button asChild class="host-class" title="Host title" aria-label="Host label" onclick={() => record("host")}>
    {#snippet child({ props })}
      <a {...mergeProps(props, { href: "#saved", class: "child-class", "aria-label": "Child label", onclick: (event: Event) => { record("child"); event.preventDefault(); } })}>Details</a>
    {/snippet}
  </Button>
{:else if scenario === "disabled-link"}
  <Button asChild disabled>
    {#snippet child({ props })}<a {...mergeProps(props, { href: "#x" })}>Link</a>{/snippet}
  </Button>
{:else if scenario === "no-child"}
  <Button asChild>text only</Button>
{:else if scenario === "types"}
  <Button>Plain</Button>
  <Button type="submit">Submit</Button>
  <Button asChild>
    {#snippet child({ props })}<a {...mergeProps(props, { href: "#x" })}>Link</a>{/snippet}
  </Button>
{:else if scenario === "badge"}
  <Badge bind:ref {dot} tone="success">Active</Badge>
{:else if scenario === "bare-dot"}
  <Badge dot>Live</Badge>
{:else if scenario === "heading"}
  <Heading {level}>Title</Heading>
{:else if scenario === "heading-strings"}
  <Heading level="3" size="1">Title</Heading>
{:else if scenario === "heading-numbers"}
  <Heading level={3} size={1}>Title</Heading>
{/if}
