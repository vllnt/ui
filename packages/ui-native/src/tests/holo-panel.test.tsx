import { createRef, type ReactNode } from "react";

import { render, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import { depthOffset, type SceneDepth } from "@vllnt/ui-core/scene";
import { AccessibilityInfo, Text, type View } from "react-native";

import {
  HOLO_MAX_GLASS_LAYERS,
  HoloPanel,
  type HoloPanelProps,
} from "../components/molecules/holo-panel/holo-panel";
import { glassRenderer } from "../primitives/glass-peers";
import type { GlassRenderer } from "../primitives/glass-renderer";

import {
  fakeService,
  type FakeServiceState,
  GLASS_RENDERER,
  GlassHarness,
  hostsOfType,
  NO_RENDERER,
  settlePreferences,
} from "./glass-fixtures";
import { styleOf } from "./test-utils";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

const mockedRenderer = jest.mocked(glassRenderer);

const DEPTHS = [
  "z-0",
  "z-1",
  "z-2",
  "z-3",
  "z-4",
] as const satisfies readonly SceneDepth[];

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

type PanelProps = DistributiveOmit<HoloPanelProps, "children" | "title">;

async function renderUi(
  ui: ReactNode,
  options: {
    readonly renderer?: GlassRenderer;
    readonly state?: FakeServiceState;
  } = {},
): Promise<void> {
  mockedRenderer.mockReturnValue(options.renderer ?? GLASS_RENDERER);
  render(<GlassHarness fake={fakeService(options.state)}>{ui}</GlassHarness>);
  await settlePreferences();
}

function panelOf(props: PanelProps, body = "body"): ReactNode {
  return (
    <HoloPanel testID="panel" title="Forecast" {...props}>
      <Text>{body}</Text>
    </HoloPanel>
  );
}

async function renderPanel(
  props: PanelProps = {},
  options: Parameters<typeof renderUi>[1] = {},
): Promise<void> {
  await renderUi(panelOf(props), options);
}

function nested(levels: number, material?: "glass" | "solid"): ReactNode {
  return Array.from({ length: levels }).reduceRight<ReactNode>(
    (inner, _, index) => (
      <HoloPanel
        material={material}
        testID={`level-${index + 1}`}
        title={`Level ${index + 1}`}
      >
        {inner}
      </HoloPanel>
    ),
    <Text>leaf</Text>,
  );
}

function drawsSolid(level: number): boolean {
  return (
    styleOf(screen.getByTestId(`level-${level}`)).backgroundColor ===
    lightTheme.glass.solid.tint.denseTop
  );
}

function glassViews(): number {
  return hostsOfType(screen.toJSON(), "GlassView").length;
}

async function flushAnnouncements(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("HoloPanel structure", () => {
  it("names the panel with a heading and shows its body", async () => {
    await renderPanel();

    expect(screen.getByRole("header", { name: "Forecast" })).toBeTruthy();
    expect(screen.getByText("body")).toBeTruthy();
  });

  it.each([2, 3, 4, 5, 6] as const)(
    "renders its title as a heading at level %i",
    async (headingLevel) => {
      await renderPanel({ headingLevel });

      expect(screen.getByRole("header", { name: "Forecast" })).toBeTruthy();
    },
  );

  it("is not an accessible group, so the heading and body stay reachable", async () => {
    await renderPanel();

    expect(screen.getByTestId("panel").props.accessible).toBeUndefined();
  });

  it("forwards the ref, style and View props", async () => {
    const ref = createRef<View>();
    await renderPanel({ ref, style: { margin: 4 } });

    expect(ref.current).not.toBeNull();
    expect(styleOf(screen.getByTestId("panel"))).toMatchObject({ margin: 4 });
  });

  it.each(DEPTHS)("lifts the panel by the %s token", async (depth) => {
    await renderPanel({ depth });

    const { transform } = styleOf(screen.getByTestId("panel"));
    if (depth === "z-0") expect(transform).toBeUndefined();
    else expect(transform).toEqual([{ translateY: -depthOffset(depth, 1) }]);
  });

  it("does not move a panel with no depth", async () => {
    await renderPanel();

    expect(styleOf(screen.getByTestId("panel")).transform).toBeUndefined();
  });
});

describe("HoloPanel phase", () => {
  it.each(["loading", "streaming"] as const)(
    "marks the status busy while %s",
    async (phase) => {
      await renderPanel({ phase });

      expect(screen.getByRole("status").props.accessibilityState).toEqual({
        busy: true,
      });
    },
  );

  it("is not busy when the stream is ready", async () => {
    await renderPanel({ phase: "ready" });

    expect(screen.getByRole("status").props.accessibilityState).toBe(undefined);
  });

  it("says the phase in a status that holds nothing else", async () => {
    await renderPanel({ phase: "streaming" });

    const status = screen.getByRole("status");
    expect(screen.getByText("Streaming")).toBe(status);
    expect(screen.getByText("body")).not.toBe(status);
  });

  it("shows no status before a phase arrives", async () => {
    await renderPanel();

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says Ready when the stream ends", async () => {
    await renderPanel({ phase: "ready" });

    expect(screen.getByRole("status")).toHaveTextContent("Ready");
  });

  it("takes its own words for each phase", async () => {
    await renderPanel({ labels: { loading: "Chargement" }, phase: "loading" });

    expect(screen.getByRole("status")).toHaveTextContent("Chargement");
  });
});

describe("HoloPanel announcements", () => {
  it("speaks each change of phase once, and never the streamed body", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const fake = fakeService();
    const at = (phase: "loading" | "ready" | "streaming", body: string) => (
      <GlassHarness fake={fake}>{panelOf({ phase }, body)}</GlassHarness>
    );
    mockedRenderer.mockReturnValue(GLASS_RENDERER);
    render(at("loading", "one"));
    await settlePreferences();
    await flushAnnouncements();
    expect(speak).not.toHaveBeenCalled();

    screen.rerender(at("streaming", "one"));
    await flushAnnouncements();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith("Streaming");

    screen.rerender(at("streaming", "one two three"));
    await flushAnnouncements();
    expect(speak).toHaveBeenCalledTimes(1);

    screen.rerender(at("ready", "one two three"));
    await flushAnnouncements();
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenLastCalledWith("Ready");
  });

  it("speaks the problem message when the phase becomes error, because iOS does not speak an alert", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const fake = fakeService();
    const at = (props: PanelProps) => (
      <GlassHarness fake={fake}>{panelOf(props)}</GlassHarness>
    );
    mockedRenderer.mockReturnValue(GLASS_RENDERER);
    render(at({ phase: "streaming" }));
    await settlePreferences();
    await flushAnnouncements();
    expect(speak).not.toHaveBeenCalled();

    const error = { code: "stream-mismatch", message: "The stream stopped." };
    screen.rerender(at({ error, phase: "error" }));
    await flushAnnouncements();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith("The stream stopped.");

    screen.rerender(at({ error, phase: "error" }));
    await flushAnnouncements();
    expect(speak).toHaveBeenCalledTimes(1);

    screen.rerender(
      at({ error: { message: "The source timed out." }, phase: "error" }),
    );
    await flushAnnouncements();
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenLastCalledWith("The source timed out.");
  });
});

describe("HoloPanel error", () => {
  it("shows the problem message in an alert and no status", async () => {
    await renderPanel({
      error: { code: "stream-mismatch", message: "The stream stopped." },
      phase: "error",
    });

    expect(screen.getByRole("alert")).toHaveTextContent("The stream stopped.");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows no alert without an error", async () => {
    await renderPanel({ phase: "ready" });

    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("HoloPanel material", () => {
  it("draws dense glass by default", async () => {
    await renderPanel();

    expect(glassViews()).toBe(1);
    expect(hostsOfType(screen.toJSON(), "GlassView")[0]?.props.tintColor).toBe(
      lightTheme.glass.tint.denseTop,
    );
  });

  it("draws solid when material is solid", async () => {
    await renderPanel({ material: "solid" });

    expect(glassViews()).toBe(0);
    expect(styleOf(screen.getByTestId("panel")).backgroundColor).toBe(
      lightTheme.glass.solid.tint.denseTop,
    );
  });

  it("draws solid with no glass renderer", async () => {
    await renderPanel({}, { renderer: NO_RENDERER });

    expect(glassViews()).toBe(0);
    expect(styleOf(screen.getByTestId("panel")).backgroundColor).toBe(
      lightTheme.glass.solid.tint.denseTop,
    );
  });

  it("draws solid under Reduce Transparency", async () => {
    await renderPanel({}, { state: { reduceTransparency: true } });

    expect(glassViews()).toBe(0);
    expect(styleOf(screen.getByTestId("panel")).backgroundColor).toBe(
      lightTheme.glass.solid.tint.denseTop,
    );
  });
});

describe("HoloPanel glass layering", () => {
  it("caps glass at three layers", () => {
    expect(HOLO_MAX_GLASS_LAYERS).toBe(3);
  });

  it("draws glass on the first three nested panels", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    await renderUi(nested(HOLO_MAX_GLASS_LAYERS));

    expect(glassViews()).toBe(HOLO_MAX_GLASS_LAYERS);
    expect([1, 2, 3].map(drawsSolid)).toEqual([false, false, false]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("draws the fourth and deeper panels solid and warns once in development", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    await renderUi(nested(HOLO_MAX_GLASS_LAYERS + 2));

    expect(glassViews()).toBe(HOLO_MAX_GLASS_LAYERS);
    expect([1, 2, 3, 4, 5].map(drawsSolid)).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("HOLO_MAX_GLASS_LAYERS"),
    );
  });

  it("makes everything inside a solid panel solid, without a warning", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    await renderUi(
      <HoloPanel material="solid" testID="level-1" title="Outer">
        <HoloPanel testID="level-2" title="Inner">
          <Text>leaf</Text>
        </HoloPanel>
      </HoloPanel>,
    );

    expect(glassViews()).toBe(0);
    expect([1, 2].map(drawsSolid)).toEqual([true, true]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps side-by-side stacks apart", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    await renderUi(
      <>
        {nested(HOLO_MAX_GLASS_LAYERS)}
        <HoloPanel title="Side">
          <Text>leaf</Text>
        </HoloPanel>
      </>,
    );

    expect(glassViews()).toBe(HOLO_MAX_GLASS_LAYERS + 1);
    expect(warn).not.toHaveBeenCalled();
  });
});
