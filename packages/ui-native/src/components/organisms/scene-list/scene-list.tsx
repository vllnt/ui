import type {
  InputIntentName,
  SceneNode,
  SceneSpec,
} from "@vllnt/ui-core/scene";
import type { Ref } from "react";
import { View, type ViewProps } from "react-native";

import { interactionTokens } from "../../../primitives/interaction-state";
import { depthLift } from "../../../primitives/scene-depth";
import { useTheme } from "../../../theme/theme-provider";
import { Button } from "../../atoms/button/button";
import { HoloPanel } from "../../molecules/holo-panel/holo-panel";

type SceneListLabels = Readonly<Partial<Record<InputIntentName, string>>>;

/** Props for the native SceneList. It takes the View props. */
export type SceneListProps = Omit<ViewProps, "children"> & {
  /** The words on the action buttons. Defaults to English. */
  readonly labels?: SceneListLabels;
  /**
   * Called with the intent a button runs and the node it ran on, as
   * `SceneA11yMirror` does on web.
   */
  readonly onAction?: (intent: InputIntentName, node: SceneNode) => void;
  readonly ref?: Ref<View>;
  /** The scene. Check agent output with `validateSceneSpec` first. */
  readonly spec: SceneSpec;
};

/**
 * The words on the buttons. The record names every intent, so a new intent in
 * `@vllnt/ui-core` fails the build here, and its key order is the button order.
 */
const DEFAULT_LABELS = {
  activate: "Activate",
  dismiss: "Dismiss",
  next: "Next",
  previous: "Previous",
} as const satisfies Record<InputIntentName, string>;

function isIntent(name: string): name is InputIntentName {
  return name in DEFAULT_LABELS;
}

/**
 * The intents in button order. It comes from the record above, not from
 * `inputIntents` in `@vllnt/ui-core/spatial`, because Metro bundles that whole
 * module (the voice and gesture code) for one list of four names.
 */
const INTENTS = Object.keys(DEFAULT_LABELS).filter(isIntent);

type SceneItemProps = Pick<SceneListProps, "labels" | "onAction"> & {
  readonly node: SceneNode;
};

/**
 * One node: a glass panel named by its label and lifted by its depth, with a
 * button for each intent the node lists. A node that lists none has no button.
 * The panel's top margin is its lift. `HoloPanel` lifts with a transform, which
 * moves the panel and not the layout, so without the margin a lift of up to 32
 * points would eat the gap above the panel and cover the one before it.
 */
function SceneItem({ labels, node, onAction }: SceneItemProps) {
  const theme = useTheme();
  const { targetMin } = interactionTokens(theme);
  const listed = INTENTS.filter(
    (intent) => node.intents?.includes(intent) === true,
  );
  return (
    <HoloPanel
      depth={node.placement.depth}
      style={{ marginTop: depthLift(node.placement.depth) }}
      testID={`scene-node-${node.id}`}
      title={node.label}
    >
      {listed.length === 0 ? null : (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: theme.spacing[2],
          }}
        >
          {listed.map((intent) => {
            const word = labels?.[intent] ?? DEFAULT_LABELS[intent];
            return (
              <Button
                accessibilityLabel={`${word} ${node.label}`}
                key={intent}
                onPress={() => {
                  onAction?.(intent, node);
                }}
                style={{ minWidth: targetMin }}
                variant={intent === "activate" ? "default" : "outline"}
              >
                {word}
              </Button>
            );
          })}
        </View>
      )}
    </HoloPanel>
  );
}
SceneItem.displayName = "SceneItem";

/**
 * A native stand-in for a `SceneSpec`. It has no GL: it draws a list of glass
 * panels in the order of `spec.nodes`, the reading order of the web
 * `SceneA11yMirror`, so one spec reads the same on every platform. Each node
 * is a {@link HoloPanel} named by its label and lifted by its depth token. A
 * node gets one button for each intent it lists, in the order `activate`,
 * `dismiss`, `next`, `previous`, and a button runs that intent as the web
 * `SceneA11yMirror` does for a click or a key. A node that lists no intent has
 * no button.
 *
 * It uses `placement.depth` and nothing else of the placement: the position,
 * rotation, anchor and billboard have no meaning without a camera. Depth lifts
 * a panel and does not reorder it. Panels take their glass from HoloPanel, so
 * Reduce Transparency and the other platform fallbacks draw them solid.
 *
 * The list has the list role and no name, because VoiceOver ignores the name
 * of a container that is not an accessibility element, and making it one
 * would hide the buttons. The heading of each panel names its node. Put a
 * visible title above the list to name the scene for everyone.
 */
function SceneList({
  labels,
  onAction,
  ref,
  spec,
  style,
  ...props
}: SceneListProps) {
  const theme = useTheme();
  return (
    <View
      {...props}
      accessibilityRole="list"
      ref={ref}
      style={[{ gap: theme.spacing[3] }, style]}
    >
      {spec.nodes.map((node) => (
        <SceneItem
          key={node.id}
          labels={labels}
          node={node}
          onAction={onAction}
        />
      ))}
    </View>
  );
}
SceneList.displayName = "SceneList";

export { SceneList };
