import { Badge, Button, Heading } from "@vllnt/ui-solid";
import { createSignal, Match, Show, Switch } from "solid-js";
import { render } from "solid-js/web";

import type { ChildSpec, Spec } from "../../../../scripts/renderers/targets/fixtures.ts";
import type { HostHandle } from "../../../../scripts/renderers/targets/solid/behavior.ts";

/** What a caller passes to the component: React's `className` is Solid's `class`. */
function attributes({ props }: Spec) {
  const { className, ...rest } = props;
  return { ...rest, class: className };
}

function anchor({ attrs, className, style }: ChildSpec) {
  return { ...attrs, class: className, style };
}

/** Render a spec as the app's JSX would, so the packed components get the props a Solid app gives them. */
function Host(props: { spec: Spec }) {
  return (
    <Switch>
      <Match when={props.spec.component === "Badge"}>
        <Badge {...attributes(props.spec)}>{props.spec.children}</Badge>
      </Match>
      <Match when={props.spec.component === "Heading"}>
        <Heading {...attributes(props.spec)}>{props.spec.children}</Heading>
      </Match>
      <Match when={props.spec.component === "Button"}>
        <Button {...attributes(props.spec)}>
          <Show when={props.spec.child} fallback={props.spec.children}>
            {(child) => <a {...anchor(child())}>{child().text}</a>}
          </Show>
        </Button>
      </Match>
    </Switch>
  );
}

/** Mount a host that renders a spec and keep it live, so `set` renders the way an app's reactive state does. */
export function mountHost(target: HTMLElement, first: Spec): HostHandle {
  const [spec, set] = createSignal(first);
  const dispose = render(() => <Host spec={spec()} />, target);
  return { set, unmount: dispose };
}
