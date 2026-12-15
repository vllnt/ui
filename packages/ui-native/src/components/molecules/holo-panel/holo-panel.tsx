import {
  createContext,
  type ReactNode,
  type Ref,
  use,
  useEffect,
  useMemo,
} from "react";

import type { AgentUiProblem } from "@vllnt/ui-core/agent";
import type { SceneDepth } from "@vllnt/ui-core/scene";
import { View } from "react-native";

import { useAnnounceOnChange } from "../../../primitives/accessibility";
import type { MaterialProps } from "../../../primitives/material";
import { useTheme } from "../../../theme/theme-provider";
import {
  GlassPanel,
  type GlassPanelProps,
} from "../../atoms/glass-panel/glass-panel";
import { Heading } from "../../atoms/heading/heading";
import { Text } from "../../atoms/text/text";

/** Most nested glass panels one stack draws. Deeper panels draw solid. */
export const HOLO_MAX_GLASS_LAYERS = 3;

type HoloPhase = "loading" | "ready" | "streaming";

type HoloLabels = Readonly<Partial<Record<HoloPhase, string>>>;

type HoloState =
  | { readonly error: AgentUiProblem; readonly phase: "error" }
  | { readonly error?: undefined; readonly phase?: HoloPhase };

/**
 * Props for the native HoloPanel. It takes the web props, with the section's
 * `className` and `aria-*` props replaced by `style` and View props. The panel
 * is never `accessible`, because a grouped panel would hide its heading and
 * its controls from the screen reader.
 */
export type HoloPanelProps = HoloState &
  Omit<GlassPanelProps, "accessibilityLabel" | "accessible"> & {
    /** Lifts the panel by its depth token, in points. Leave it out for a flat panel. */
    readonly depth?: SceneDepth;
    /** Level of the title heading. Defaults to 2. */
    readonly headingLevel?: 2 | 3 | 4 | 5 | 6;
    /** The words the status text says for each phase. Defaults to English. */
    readonly labels?: HoloLabels;
    readonly ref?: Ref<View>;
    /** The visible heading, which also names the panel for every user. */
    readonly title: ReactNode;
  };

type Layers = {
  readonly glass: number;
  readonly solid: boolean;
};

const LayersContext = /* @__PURE__ */ createContext<Layers>({
  glass: 0,
  solid: false,
});

const DEFAULT_LABELS = {
  loading: "Loading",
  ready: "Ready",
  streaming: "Streaming",
} as const satisfies Record<HoloPhase, string>;

/** Points per depth role: the `depth.*.offset` tokens of `@vllnt/ui-core/scene`. A test fails if they drift. */
const HOLO_DEPTH_LIFT = {
  "z-0": 0,
  "z-1": 2,
  "z-2": 8,
  "z-3": 16,
  "z-4": 32,
} as const satisfies Record<SceneDepth, number>;

let warned = false;

function warnCapped(): void {
  if (warned) return;
  warned = true;
  console.warn(
    `[HoloPanel] A panel sits more than ${HOLO_MAX_GLASS_LAYERS} glass layers deep, so it draws solid. HOLO_MAX_GLASS_LAYERS is ${HOLO_MAX_GLASS_LAYERS}. Flatten the stack or set material="solid" on the outer panel.`,
  );
}

type GlassLayer = {
  readonly glass: boolean;
  readonly layers: Layers;
};

/**
 * Decides whether this panel asks for glass. A solid panel, parent or
 * `material` makes it solid, and so does sitting past the cap. A solid panel
 * passes solid on to the panels inside it, so the count stays true to what
 * the stack asks for. Reduce Transparency and the other platform fallbacks
 * still turn a panel solid inside `GlassSurface`.
 */
function useGlassLayer(material: MaterialProps["material"]): GlassLayer {
  const parent = use(LayersContext);
  const wantsGlass = material === "glass" && !parent.solid;
  const capped = wantsGlass && parent.glass >= HOLO_MAX_GLASS_LAYERS;
  const glass = wantsGlass && !capped;
  const layers = useMemo<Layers>(
    () => ({ glass: parent.glass + (glass ? 1 : 0), solid: !glass }),
    [glass, parent.glass],
  );
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" && capped) warnCapped();
  }, [capped]);
  return { glass, layers };
}

type PhaseStatusProps = {
  readonly labels?: HoloLabels;
  readonly phase?: HoloPhase;
};

/**
 * Says the phase and nothing else, so a screen reader never reads the
 * streamed body word by word. A change of phase goes through the announce
 * helper, which speaks on iOS and Android alike. React Native has no visually
 * hidden text, so the word shows for every phase, `ready` included.
 */
function PhaseStatus({ labels, phase }: PhaseStatusProps) {
  const word =
    phase === undefined
      ? undefined
      : (labels?.[phase] ?? DEFAULT_LABELS[phase]);
  const busy = phase === "loading" || phase === "streaming";
  useAnnounceOnChange(word);
  if (word === undefined) return null;
  return (
    <Text
      accessibilityState={busy ? { busy } : undefined}
      role="status"
      size="caption"
      tone="muted"
    >
      {word}
    </Text>
  );
}
PhaseStatus.displayName = "PhaseStatus";

/**
 * A titled panel for streamed or agent-made content, on dense glass.
 *
 * The title is a heading and the panel's name. `phase` says loading, streaming,
 * ready or error in a status text, and `error` shows its message in an alert.
 * Panels nest, and {@link HOLO_MAX_GLASS_LAYERS} caps the glass layers of a
 * stack: the fourth panel draws solid and warns in development.
 *
 * The web panel is a landmark. This one is a plain group, because React Native
 * has no region role, and the busy state sits on the status text, because
 * React Native has no `aria-busy`. iOS does not speak an alert when it
 * appears, so the error message also goes through the announce helper.
 */
function HoloPanel({
  children,
  depth,
  error,
  headingLevel = 2,
  labels,
  material = "glass",
  phase,
  ref,
  style,
  title,
  ...props
}: HoloPanelProps) {
  const theme = useTheme();
  const { glass, layers } = useGlassLayer(material);
  const status = phase === "error" ? undefined : phase;
  const lift = depth === undefined ? 0 : HOLO_DEPTH_LIFT[depth];
  useAnnounceOnChange(error?.message);

  return (
    <GlassPanel
      {...props}
      material={glass ? "glass" : "solid"}
      ref={ref}
      style={[
        { gap: theme.spacing[2], padding: theme.spacing[4] },
        lift === 0 ? undefined : { transform: [{ translateY: -lift }] },
        style,
      ]}
    >
      <View
        style={{
          alignItems: "baseline",
          flexDirection: "row",
          gap: theme.spacing[2],
          justifyContent: "space-between",
        }}
      >
        <Heading level={headingLevel} size={6} style={{ flexShrink: 1 }}>
          {title}
        </Heading>
        <PhaseStatus labels={labels} phase={status} />
      </View>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{
            borderLeftColor: theme.colors.destructive,
            borderLeftWidth: 2,
            paddingLeft: theme.spacing[2],
          }}
        >
          {error.message}
        </Text>
      ) : null}
      <LayersContext value={layers}>
        <View>{children}</View>
      </LayersContext>
    </GlassPanel>
  );
}
HoloPanel.displayName = "HoloPanel";

export { HoloPanel };
