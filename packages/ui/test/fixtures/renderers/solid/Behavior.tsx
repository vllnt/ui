import { Badge, Button, Heading } from "@vllnt/ui-solid";
import { createSignal, Match, Switch } from "solid-js";
import { render } from "solid-js/web";

import type { BehaviorHandle, HeadingLevel, Recorder } from "../../../../scripts/renderers/targets/solid/behavior.ts";

function submitted(record: Recorder) {
  return (event: SubmitEvent) => {
    event.preventDefault();
    if (!(event.currentTarget instanceof HTMLFormElement)) throw new Error("Expected the submit to reach the form");
    record("submit", Array.from(new FormData(event.currentTarget, event.submitter), ([name, value]) => `${name}=${value}`));
  };
}

/** Render one scenario as a Solid app's JSX would, and hand the test the ways to change it as the app's state would. */
export function mountBehavior(target: HTMLElement, scenario: string, record: Recorder): BehaviorHandle {
  const [dot, setDot] = createSignal(false);
  const [level, setLevel] = createSignal<HeadingLevel>(2);
  let ref: HTMLElement | undefined;
  const dispose = render(() => (
    <Switch>
      <Match when={scenario === "form"}>
        <form onSubmit={submitted(record)}>
          <input name="field" />
          <Button type="submit" name="intent" value="save">Save</Button>
          <Button type="reset">Reset</Button>
          <Button>Plain</Button>
        </form>
      </Match>
      <Match when={scenario === "slot"}>
        <Button
          asChild
          class="host-class"
          title="Host title"
          aria-label="Host label"
          onClick={() => record("host")}
        >
          <a href="#saved" class="child-class" aria-label="Child label" onClick={(event) => { record("child"); event.preventDefault(); }}>Details</a>
        </Button>
      </Match>
      <Match when={scenario === "disabled-link"}>
        <Button asChild disabled><a href="#x">Link</a></Button>
      </Match>
      <Match when={scenario === "no-child"}>
        <Button asChild>text only</Button>
      </Match>
      <Match when={scenario === "badge"}>
        <Badge ref={(element) => { ref = element; }} dot={dot()} tone="success">Active</Badge>
      </Match>
      <Match when={scenario === "heading"}>
        <Heading level={level()}>Title</Heading>
      </Match>
    </Switch>
  ), target);
  return {
    root: () => ref ?? null,
    update(next) {
      if (next.dot !== undefined) setDot(next.dot);
      if (next.level !== undefined) setLevel(next.level);
    },
    unmount: dispose,
  };
}
