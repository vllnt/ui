import { Html } from "@react-three/drei";
import type { SceneNode, SceneSpec } from "@vllnt/ui-core/scene";
import {
  type InputIntentName,
  inputIntents,
  intentKeys,
} from "@vllnt/ui-core/spatial";
import type { CSSProperties, KeyboardEvent, ReactElement } from "react";

import { NoBridge, type SceneBridge } from "./bridge";
import { useHtmlPortal } from "./html-portal";

/** The usual visually hidden box: out of sight, still in the accessibility tree. */
const visuallyHidden: CSSProperties = {
  border: 0,
  clipPath: "inset(50%)",
  height: 1,
  margin: -1,
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: 1,
};

/** Enter and Space press a button, so the browser's click already runs `activate`. */
const keyedIntents = inputIntents.filter((intent) => intent !== "activate");

/**
 * Passed to drei `Html` as `onOcclude`. With one, `Html` leaves the element's
 * `display` alone. Without it, `Html` sets `display: none` while the scene
 * origin is behind the camera, which takes the buttons out of the tab order
 * and the accessibility tree, and a focused button loses focus.
 * @returns Nothing.
 */
const keepMounted = (): null => null;

export type SceneA11yMirrorProps = {
  /** See `SceneBridge`. Default: none. */
  readonly bridge?: SceneBridge;
  /** The list's accessible name. Default: `Scene`. */
  readonly label?: string;
  /**
   * Called with the intent a button or key runs and the node it ran on. A key
   * press or a click is not an `InputIntent`, so it has no `source`.
   */
  readonly onAction?: (intent: InputIntentName, node: SceneNode) => void;
  readonly spec: SceneSpec;
};

function keyIntent(key: string): InputIntentName | undefined {
  return keyedIntents.find((intent) => {
    const keys: readonly string[] = intentKeys[intent];
    return keys.includes(key);
  });
}

function Item({
  node,
  onAction,
}: {
  readonly node: SceneNode;
  readonly onAction: SceneA11yMirrorProps["onAction"];
}): ReactElement {
  const listed = (intent: InputIntentName): boolean =>
    node.intents?.includes(intent) === true;
  const run = (intent: InputIntentName): boolean => {
    if (!listed(intent)) return false;
    onAction?.(intent, node);
    return true;
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    const intent = keyIntent(event.key);
    if (intent !== undefined && run(intent)) event.preventDefault();
  };
  return (
    <li>
      <button
        aria-disabled={listed("activate") ? undefined : true}
        data-scene-node={node.id}
        onClick={() => {
          run("activate");
        }}
        onKeyDown={onKeyDown}
        type="button"
      >
        {node.label}
      </button>
    </li>
  );
}

/**
 * The keyboard and screen reader path to the canvas: a hidden list with one
 * real button per node. A button runs the node's `activate` on a click, Enter
 * or Space. Escape, the next keys and the previous keys run `dismiss`, `next`
 * and `previous`, as `intentKeys` says. A node runs the intents in its
 * `intents` list and no others. Without `activate` the button is
 * `aria-disabled` and does nothing. A key that runs an intent does not also
 * scroll the page. The list stays in the page when the camera turns away from
 * the scene.
 * @param props - The scene and where to report.
 * @param props.bridge - Provides the app's context inside the list.
 * @param props.label - The list's accessible name. Default: `Scene`.
 * @param props.onAction - Called for each intent a button or key runs.
 * @param props.spec - The scene. Check agent output with `validateSceneSpec` first.
 * @returns An `Html` layer holding the list.
 * @example
 * <SceneA11yMirror spec={spec} onAction={(intent, node) => run(node.id, intent)} />
 */
export function SceneA11yMirror({
  bridge: Bridge = NoBridge,
  label = "Scene",
  onAction,
  spec,
}: SceneA11yMirrorProps): ReactElement {
  const portal = useHtmlPortal();
  return (
    <Html onOcclude={keepMounted} portal={portal}>
      <Bridge>
        <ul aria-label={label} style={visuallyHidden}>
          {spec.nodes.map((node) => (
            <Item key={node.id} node={node} onAction={onAction} />
          ))}
        </ul>
      </Bridge>
    </Html>
  );
}
