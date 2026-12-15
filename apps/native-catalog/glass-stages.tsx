import {
  ContentIntro,
  FloatingToolbar,
  GlassSurface,
  type Material,
  MetricCluster,
  OverviewBoard,
  Sidebar,
  SidebarProvider,
  StickyMetric,
  Text,
  useTheme,
} from "@vllnt/ui-native";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

const STRIPE_KEYS = [
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
  "k",
  "l",
] as const;
const BLOB_SIZE = 120;
const STRIPE_OPACITY = 0.35;
const noop = (): void => undefined;
const TOOLBAR_ACTIONS = [
  { id: "format", label: "Format", onPress: noop },
  { id: "share", label: "Share", onPress: noop },
];
const INTRO_SECTIONS = [{ id: "overview", title: "Overview" }];
const NO_SECTIONS: ReadonlySet<string> = new Set<string>();
const SIDEBAR_SECTIONS = [
  {
    id: "main",
    items: [
      { id: "home", label: "Glass home" },
      { id: "reports", label: "Reports" },
    ],
    label: "Main",
  },
];
const CLUSTER_METRICS = [
  { id: "load", label: "Cluster load", value: "42" },
  { id: "errors", label: "Errors", tone: "success", value: "0" },
] as const;
const BOARD_ITEMS = [
  {
    description: "Up on last week",
    heading: "Revenue",
    id: "revenue",
    metric: "12",
  },
];

function renderIntroContent(): ReactNode {
  return <Text>Sections drawn on glass.</Text>;
}

/**
 * A busy backdrop for glass to blur: two large color blobs under stripes. It
 * stands in for a photo, so the blur and the tint show on a real device.
 */
function Backdrop() {
  const theme = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <View
        style={{
          backgroundColor: theme.colors.primary,
          borderRadius: theme.radius.full,
          height: BLOB_SIZE,
          position: "absolute",
          right: theme.spacing[4],
          top: theme.spacing[2],
          width: BLOB_SIZE,
        }}
      />
      <View
        style={{
          backgroundColor: theme.colors.destructive,
          borderRadius: theme.radius.full,
          bottom: theme.spacing[2],
          height: BLOB_SIZE,
          left: theme.spacing[4],
          position: "absolute",
          width: BLOB_SIZE,
        }}
      />
      <View style={StyleSheet.absoluteFill}>
        {STRIPE_KEYS.map((key, index) => (
          <View
            key={key}
            style={{
              backgroundColor:
                index % 2 === 0 ? theme.colors.foreground : "transparent",
              flex: 1,
              opacity: STRIPE_OPACITY,
            }}
          />
        ))}
      </View>
    </View>
  );
}
Backdrop.displayName = "Backdrop";

/** Props for {@link Stage}. */
type StageProps = {
  readonly children: ReactNode;
  readonly minHeight: number;
  /** Component name shown above the stage; the stage's test id is `glass-<name>`. */
  readonly name: string;
};

/** A labelled, clipped box that puts `children` over the busy backdrop. */
export function Stage({ children, minHeight, name }: StageProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing[1] }}>
      <Text size="small" tone="muted">
        {name}
      </Text>
      <View
        style={{
          borderRadius: theme.radius.lg,
          minHeight,
          overflow: "hidden",
          padding: theme.spacing[3],
        }}
        testID={`glass-${name}`}
      >
        <Backdrop />
        {children}
      </View>
    </View>
  );
}
Stage.displayName = "Stage";

/** Glass that sits at a point or a screen corner of its parent. */
function PinnedStages({ material }: { readonly material: Material }) {
  const theme = useTheme();
  return (
    <>
      <Stage minHeight={120} name="FloatingToolbar">
        <FloatingToolbar
          actions={TOOLBAR_ACTIONS}
          labels={{ region: "Glass toolbar" }}
          material={material}
          x={theme.spacing[3]}
          y={theme.spacing[6]}
        />
      </Stage>
      <Stage minHeight={160} name="MetricCluster">
        <MetricCluster
          anchor="bottom-left"
          material={material}
          metrics={CLUSTER_METRICS}
          offsetX={theme.spacing[3]}
          offsetY={theme.spacing[3]}
          title="Cluster"
        />
      </Stage>
      <Stage minHeight={96} name="StickyMetric">
        <StickyMetric
          anchor="top-right"
          label="Sticky load"
          material={material}
          offsetX={theme.spacing[3]}
          offsetY={theme.spacing[3]}
          value="42"
        />
      </Stage>
    </>
  );
}
PinnedStages.displayName = "PinnedStages";

/** Glass that takes its place in the page layout. */
function PanelStages({ material }: { readonly material: Material }) {
  const theme = useTheme();
  return (
    <>
      <Stage minHeight={140} name="GlassSurface">
        <GlassSurface
          elevated
          material={material}
          style={{ alignSelf: "flex-start", padding: theme.spacing[3] }}
        >
          <Text>Text on glass</Text>
          <Text size="small" tone="muted">
            Muted text on glass
          </Text>
        </GlassSurface>
      </Stage>
      <Stage minHeight={240} name="ContentIntro">
        <ContentIntro
          completedSections={NO_SECTIONS}
          estimatedTime="5 min"
          material={material}
          onGoToSection={noop}
          onStart={noop}
          renderIntroContent={renderIntroContent}
          sections={INTRO_SECTIONS}
          title="Glass intro"
        />
      </Stage>
      <Stage minHeight={220} name="Sidebar">
        <View style={{ height: 200 }}>
          <SidebarProvider defaultOpen>
            <Sidebar material={material} sections={SIDEBAR_SECTIONS} />
          </SidebarProvider>
        </View>
      </Stage>
      <Stage minHeight={240} name="OverviewBoard">
        <OverviewBoard
          heading="Glass board"
          items={BOARD_ITEMS}
          material={material}
        />
      </Stage>
    </>
  );
}
PanelStages.displayName = "PanelStages";

/**
 * Every glass surface that stays on the page, each over its own backdrop. The
 * overlays that open on demand are in `GlassOverlays`.
 */
export function GlassStages({ material }: { readonly material: Material }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing[4] }}>
      <PanelStages material={material} />
      <PinnedStages material={material} />
    </View>
  );
}
GlassStages.displayName = "GlassStages";
