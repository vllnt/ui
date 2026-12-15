import { fireEvent, render, screen } from "@testing-library/react-native";
import { darkTheme, lightTheme } from "@vllnt/ui-core";
import type { ReactElement } from "react";
import type { TextStyle } from "react-native";

import { Dialog } from "../components/atoms/dialog/dialog";
import { Drawer } from "../components/atoms/drawer/drawer";
import { Input } from "../components/atoms/input/input";
import { Popover } from "../components/atoms/popover/popover";
import { Select } from "../components/atoms/select/select";
import { Sheet } from "../components/atoms/sheet/sheet";
import { Text } from "../components/atoms/text/text";
import { Tooltip } from "../components/atoms/tooltip/tooltip";
import { glassRenderer } from "../primitives/glass-peers";
import { GlassSurface } from "../primitives/glass-surface";
import type { MaterialProps } from "../primitives/material";
import { TextColorContext } from "../primitives/text-color";

import {
  BLUR_RENDERER,
  fakeService,
  type FakeServiceState,
  GlassHarness,
  hostsOfType,
  settlePreferences,
} from "./glass-fixtures";
import { styleOf } from "./test-utils";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

type Scene = {
  readonly colorScheme?: "dark" | "light";
  readonly glass?: boolean;
  readonly state?: FakeServiceState;
};

const THEMES = { dark: darkTheme, light: lightTheme } as const;

/**
 * Renders `element` on a device that draws a backdrop blur and waits for the
 * fake platform preferences to answer. The peers never load, because this file
 * replaces `glass-peers`.
 */
async function renderOnGlass(
  element: ReactElement,
  scene: Scene = {},
): Promise<void> {
  jest.mocked(glassRenderer).mockReturnValue(BLUR_RENDERER);
  render(
    <GlassHarness
      colorScheme={scene.colorScheme ?? "light"}
      fake={fakeService(scene.state)}
      glass={scene.glass}
    >
      {element}
    </GlassHarness>,
  );
  await settlePreferences();
}

function blurLayers(): number {
  return hostsOfType(screen.toJSON(), "BlurView").length;
}

function colorOf(text: string): unknown {
  return styleOf(screen.getByText(text)).color;
}

function borderOf(): unknown {
  return styleOf(screen.getByLabelText("Name")).borderColor;
}

function viewStyles(): readonly TextStyle[] {
  return hostsOfType(screen.toJSON(), "View").map((host) => styleOf(host));
}

describe("Text on a glass surface", () => {
  it.each(["light", "dark"] as const)(
    "takes the %s glass foreground and muted colors",
    async (scheme) => {
      await renderOnGlass(
        <GlassSurface>
          <Text>Body</Text>
          <Text tone="muted">Hint</Text>
        </GlassSurface>,
        { colorScheme: scheme },
      );
      expect(blurLayers()).toBe(1);
      expect(colorOf("Body")).toBe(THEMES[scheme].glass.foreground);
      expect(colorOf("Hint")).toBe(THEMES[scheme].glass.mutedForeground);
    },
  );

  it("takes the solid colors in a solid surface", async () => {
    await renderOnGlass(
      <GlassSurface material="solid">
        <Text tone="muted">Hint</Text>
      </GlassSurface>,
    );
    expect(blurLayers()).toBe(0);
    expect(colorOf("Hint")).toBe(lightTheme.glass.solid.mutedForeground);
  });

  it("keeps the theme colors outside a surface", async () => {
    await renderOnGlass(
      <>
        <Text>Body</Text>
        <Text tone="muted">Hint</Text>
      </>,
    );
    expect(colorOf("Body")).toBe(lightTheme.colors.foreground);
    expect(colorOf("Hint")).toBe(lightTheme.colors.mutedForeground);
  });

  it("lets the paired foreground of a filled surface win", async () => {
    await renderOnGlass(
      <GlassSurface>
        <TextColorContext value="#123456">
          <Text>Filled</Text>
        </TextColorContext>
      </GlassSurface>,
    );
    expect(colorOf("Filled")).toBe("#123456");
  });
});

describe("Input on a glass surface", () => {
  it("draws its border with the glass input color", async () => {
    await renderOnGlass(
      <GlassSurface>
        <Input accessibilityLabel="Name" />
      </GlassSurface>,
    );
    expect(borderOf()).toBe(lightTheme.glass.input);
  });

  it("draws its border with the solid input color in a solid surface", async () => {
    await renderOnGlass(
      <GlassSurface material="solid">
        <Input accessibilityLabel="Name" />
      </GlassSurface>,
    );
    expect(borderOf()).toBe(lightTheme.glass.solid.input);
  });

  it("keeps the theme input color outside a surface", async () => {
    await renderOnGlass(<Input accessibilityLabel="Name" />);
    expect(borderOf()).toBe(lightTheme.colors.input);
  });

  it("keeps the ring color while focused", async () => {
    await renderOnGlass(
      <GlassSurface>
        <Input accessibilityLabel="Name" />
      </GlassSurface>,
    );
    fireEvent(screen.getByLabelText("Name"), "focus");
    expect(borderOf()).toBe(lightTheme.colors.ring);
  });
});

type Overlay = readonly [
  name: string,
  build: (props: MaterialProps) => ReactElement,
  muted: string | undefined,
];

const OVERLAYS: readonly Overlay[] = [
  [
    "Dialog",
    (props) => (
      <Dialog
        {...props}
        closeLabel="Close"
        defaultOpen
        description="About it"
        title="Heading"
      />
    ),
    "About it",
  ],
  [
    "Sheet",
    (props) => (
      <Sheet
        {...props}
        closeLabel="Close"
        defaultOpen
        description="About it"
        title="Heading"
      />
    ),
    "About it",
  ],
  [
    "Drawer",
    (props) => (
      <Drawer
        {...props}
        closeLabel="Close"
        defaultOpen
        description="About it"
        title="Heading"
      />
    ),
    "About it",
  ],
  [
    "Popover",
    (props) => (
      <Popover
        {...props}
        cancelLabel="Close"
        defaultOpen
        description="About it"
        label="Heading"
      />
    ),
    "About it",
  ],
  [
    "Tooltip",
    (props) => (
      <Tooltip
        {...props}
        closeLabel="Close"
        defaultOpen
        helpHint="Opens help"
        label="Heading"
        trigger="Help"
        triggerLabel="Help"
      >
        About it
      </Tooltip>
    ),
    undefined,
  ],
  [
    "Select",
    (props) => (
      <Select
        {...props}
        defaultOpen
        labels={{
          close: "Close",
          open: "Open list",
          options: "Heading",
          placeholder: "Pick one",
        }}
        options={[{ id: "a", label: "Alpha" }]}
        selection={{ defaultValue: undefined, mode: "uncontrolled" }}
      />
    ),
    undefined,
  ],
];

describe.each(OVERLAYS)("%s", (_name, build, muted) => {
  it("draws on glass by default, with the glass text colors", async () => {
    await renderOnGlass(build({}));
    expect(blurLayers()).toBe(1);
    expect(colorOf("Heading")).toBe(lightTheme.glass.foreground);
    if (muted) expect(colorOf(muted)).toBe(lightTheme.glass.mutedForeground);
  });

  it("draws the dense tint and the floating shadow, not the regular ones", async () => {
    const { shadow, tint } = lightTheme.glass;
    await renderOnGlass(build({}));
    const styles = viewStyles();
    expect(styles.some((s) => s.backgroundColor === tint.denseTop)).toBe(true);
    expect(styles.some((s) => s.backgroundColor === tint.top)).toBe(false);
    expect(
      styles.some(
        (s) =>
          s.elevation === shadow.glassFloating.elevation &&
          s.shadowRadius === shadow.glassFloating.shadowRadius,
      ),
    ).toBe(true);
    expect(
      styles.some((s) => s.shadowRadius === shadow.glass.shadowRadius),
    ).toBe(false);
  });

  it("uses the dark glass colors in dark mode", async () => {
    await renderOnGlass(build({}), { colorScheme: "dark" });
    expect(blurLayers()).toBe(1);
    expect(colorOf("Heading")).toBe(darkTheme.glass.foreground);
  });

  it.each([
    ["material solid", { material: "solid" }, {}],
    ["ThemeProvider glass off", {}, { glass: false }],
    ["Reduce Transparency", {}, { state: { reduceTransparency: true } }],
    ["Increase Contrast", {}, { state: { darkerSystemColors: true } }],
    ["High Text Contrast", {}, { state: { highTextContrast: true } }],
  ] as const)("draws solid under %s", async (_label, props, scene) => {
    await renderOnGlass(build(props), scene);
    expect(blurLayers()).toBe(0);
    expect(colorOf("Heading")).toBe(lightTheme.glass.solid.foreground);
  });

  it("keeps the header and the close button named", async () => {
    await renderOnGlass(build({}));
    expect(screen.getByRole("header", { name: "Heading" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });
});
