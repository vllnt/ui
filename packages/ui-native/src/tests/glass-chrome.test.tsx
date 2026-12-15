import { screen } from "@testing-library/react-native";
import { darkTheme, lightTheme } from "@vllnt/ui-core";
import type { ReactElement } from "react";

import { CompletionDialog } from "../components/atoms/completion-dialog/completion-dialog";
import { FloatingToolbar } from "../components/atoms/floating-toolbar/floating-toolbar";
import { KeyboardShortcutsHelp } from "../components/atoms/keyboard-shortcuts-help/keyboard-shortcuts-help";
import { SidebarProvider } from "../components/atoms/sidebar-provider/sidebar-provider";
import { ContentIntro } from "../components/molecules/content-intro/content-intro";
import { MetricCluster } from "../components/molecules/metric-cluster/metric-cluster";
import { OverviewBoard } from "../components/molecules/overview-board/overview-board";
import { Sidebar } from "../components/molecules/sidebar/sidebar";
import { StickyMetric } from "../components/molecules/sticky-metric/sticky-metric";
import type { MaterialProps } from "../primitives/material";

import { blurLayers, colorOf, renderOnGlass, viewStyles } from "./glass-scene";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

const noop = (): void => undefined;

function contentIntro(props: MaterialProps): ReactElement {
  return (
    <ContentIntro
      {...props}
      completedSections={new Set<string>()}
      estimatedTime="5 min"
      onGoToSection={noop}
      onStart={noop}
      renderIntroContent={() => null}
      sections={[{ id: "one", title: "One" }]}
      title="Intro"
    />
  );
}

type Chrome = {
  readonly build: (props: MaterialProps) => ReactElement;
  readonly floating: boolean;
  readonly muted?: string;
  readonly name: string;
  /** Checks the accessibility names the component spoke before glass. */
  readonly named: () => void;
  readonly text?: string;
};

const CHROME: readonly Chrome[] = [
  /** The toolbar sets no `text`: its labels sit on solid button fills, not on the glass. */
  {
    build: (props) => (
      <FloatingToolbar
        {...props}
        actions={[{ id: "save", label: "Save", onPress: noop }]}
        labels={{ region: "Editor actions" }}
        x={0}
        y={0}
      />
    ),
    floating: true,
    name: "FloatingToolbar",
    named: () => {
      const toolbars = screen.UNSAFE_root.findAll(
        (node: {
          readonly props: Record<string, unknown>;
          readonly type: unknown;
        }) =>
          typeof node.type === "string" &&
          node.props.accessibilityRole === "toolbar",
      );
      expect(toolbars).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Save" })).toBeOnTheScreen();
    },
  },
  {
    build: (props) => (
      <KeyboardShortcutsHelp
        {...props}
        defaultOpen
        labels={{
          close: "Close",
          hardwareKeyboardGuidance: "Use a keyboard",
          title: "Shortcuts",
        }}
        shortcuts={[
          { description: "Save file", id: "save", keys: ["Ctrl", "S"] },
        ]}
      />
    ),
    floating: true,
    muted: "Use a keyboard",
    name: "KeyboardShortcutsHelp",
    named: () => {
      expect(
        screen.getByRole("header", { name: "Shortcuts" }),
      ).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    },
    text: "Shortcuts",
  },
  {
    build: (props) => (
      <CompletionDialog
        {...props}
        cancelLabel="Not yet"
        closeLabel="Close"
        confirmLabel="Finish"
        defaultOpen
        description="Everything is saved"
        onCancel={noop}
        onConfirm={noop}
        title="All done"
      />
    ),
    floating: true,
    name: "CompletionDialog",
    named: () => {
      expect(
        screen.getByRole("header", { name: "All done" }),
      ).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    },
    text: "All done",
  },
  {
    build: contentIntro,
    floating: false,
    muted: "1 sections · 5 min",
    name: "ContentIntro",
    named: () => {
      expect(
        screen.getByRole("button", { name: "Start Tutorial" }),
      ).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "One" })).toBeOnTheScreen();
    },
  },
  {
    build: (props) => (
      <SidebarProvider defaultOpen>
        <Sidebar
          {...props}
          sections={[
            {
              id: "main",
              items: [{ id: "home", label: "Home" }],
              label: "Main",
            },
          ]}
        />
      </SidebarProvider>
    ),
    floating: false,
    muted: "Home",
    name: "Sidebar",
    named: () => {
      expect(screen.getByRole("header", { name: "Main" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Home" })).toBeOnTheScreen();
    },
  },
  {
    build: (props) => (
      <MetricCluster
        {...props}
        metrics={[{ id: "load", label: "Load", value: "42" }]}
      />
    ),
    floating: false,
    muted: "Load",
    name: "MetricCluster",
    named: () => {
      expect(screen.getByLabelText("Load: 42")).toBeOnTheScreen();
    },
    text: "42",
  },
  {
    build: (props) => <StickyMetric {...props} label="Load" value="42" />,
    floating: false,
    muted: "Load",
    name: "StickyMetric",
    named: () => {
      expect(screen.getByLabelText("Load")).toBeOnTheScreen();
    },
    text: "42",
  },
  {
    build: (props) => (
      <OverviewBoard
        {...props}
        heading="Board"
        items={[
          {
            description: "Up on last week",
            heading: "Revenue",
            id: "revenue",
            metric: "12",
          },
        ]}
      />
    ),
    floating: false,
    muted: "Revenue",
    name: "OverviewBoard",
    named: () => {
      expect(screen.getByRole("header", { name: "Board" })).toBeOnTheScreen();
      expect(screen.getByLabelText("12")).toBeOnTheScreen();
    },
    text: "12",
  },
];

const SOLID_CASES = [
  ["material solid", { material: "solid" }, {}],
  ["ThemeProvider glass off", {}, { glass: false }],
  ["Reduce Transparency", {}, { state: { reduceTransparency: true } }],
  ["Increase Contrast", {}, { state: { darkerSystemColors: true } }],
  ["High Text Contrast", {}, { state: { highTextContrast: true } }],
] as const;

describe.each(CHROME)("$name", ({ build, floating, muted, named, text }) => {
  it("draws on glass by default, with the glass text colors", async () => {
    await renderOnGlass(build({}));
    expect(blurLayers()).toBe(1);
    if (text) expect(colorOf(text)).toBe(lightTheme.glass.foreground);
    if (muted) expect(colorOf(muted)).toBe(lightTheme.glass.mutedForeground);
  });

  it("draws the dense tint and the shadow of its kind", async () => {
    const { shadow, tint } = lightTheme.glass;
    const [own, other] = floating
      ? [shadow.glassFloating, shadow.glass]
      : [shadow.glass, shadow.glassFloating];
    await renderOnGlass(build({}));
    const styles = viewStyles();
    expect(styles.some((s) => s.backgroundColor === tint.denseTop)).toBe(true);
    expect(styles.some((s) => s.backgroundColor === tint.top)).toBe(false);
    expect(
      styles.some(
        (s) =>
          s.elevation === own.elevation && s.shadowRadius === own.shadowRadius,
      ),
    ).toBe(true);
    expect(styles.some((s) => s.shadowRadius === other.shadowRadius)).toBe(
      false,
    );
  });

  it("uses the dark glass colors in dark mode", async () => {
    await renderOnGlass(build({}), { colorScheme: "dark" });
    expect(blurLayers()).toBe(1);
    if (text) expect(colorOf(text)).toBe(darkTheme.glass.foreground);
    if (muted) expect(colorOf(muted)).toBe(darkTheme.glass.mutedForeground);
  });

  it.each(SOLID_CASES)("draws solid under %s", async (_label, props, scene) => {
    await renderOnGlass(build(props), scene);
    expect(blurLayers()).toBe(0);
    if (text) expect(colorOf(text)).toBe(lightTheme.glass.solid.foreground);
    if (muted) {
      expect(colorOf(muted)).toBe(lightTheme.glass.solid.mutedForeground);
    }
  });

  it("keeps its accessibility names", async () => {
    await renderOnGlass(build({}));
    named();
  });
});

describe("ContentIntro footer", () => {
  it("is a full-width bar, as on web, not a rounded panel", async () => {
    const { elevation, shadowRadius } = lightTheme.glass.shadow.glass;
    await renderOnGlass(contentIntro({}));

    const hairline = viewStyles().filter(
      (s) => s.borderColor === lightTheme.glass.hairline,
    );
    const surface = viewStyles().filter(
      (s) => s.elevation === elevation && s.shadowRadius === shadowRadius,
    );
    expect(hairline).toHaveLength(1);
    expect(surface.length).toBeGreaterThan(0);
    for (const style of [...hairline, ...surface]) {
      expect(style.borderRadius).toBe(0);
    }
  });
});

describe("OverviewBoard tones", () => {
  it("keeps the danger and warning cards solid, as on web", async () => {
    await renderOnGlass(
      <OverviewBoard
        heading="Board"
        items={[
          {
            description: "Up",
            heading: "Revenue",
            id: "revenue",
            metric: "12",
          },
          {
            description: "Late",
            heading: "Errors",
            id: "errors",
            metric: "3",
            tone: "danger",
          },
          {
            description: "Slow",
            heading: "Latency",
            id: "latency",
            metric: "9",
            tone: "warning",
          },
        ]}
      />,
    );
    expect(blurLayers()).toBe(1);
    expect(colorOf("3")).toBe(lightTheme.colors.foreground);
  });
});
