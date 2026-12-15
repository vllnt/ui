import { createRef, type ReactNode } from "react";

import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import {
  depthOffset,
  type SceneDepth,
  type SceneNode,
  type SceneSpec,
} from "@vllnt/ui-core/scene";
import { inputIntents } from "@vllnt/ui-core/spatial";
import type { View } from "react-native";

import {
  SceneList,
  type SceneListProps,
} from "../components/organisms/scene-list/scene-list";
import { glassRenderer } from "../primitives/glass-peers";
import type { GlassRenderer } from "../primitives/glass-renderer";
import { interactionTokens } from "../primitives/interaction-state";

import {
  fakeService,
  type FakeServiceState,
  GLASS_RENDERER,
  GlassHarness,
  hostsOfType,
  settlePreferences,
} from "./glass-fixtures";
import { styleOf } from "./test-utils";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

const mockedRenderer = jest.mocked(glassRenderer);

const TARGET_MIN = interactionTokens(lightTheme).targetMin;

function capitalized(word: string): string {
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

const BACKDROP: SceneNode = {
  id: "backdrop",
  kind: "panel",
  label: "Backdrop",
  placement: { depth: "z-0", position: [0, 0, 0] },
};

const FORECAST: SceneNode = {
  id: "forecast",
  intents: ["previous", "next", "dismiss", "activate"],
  kind: "panel",
  label: "Forecast",
  placement: { depth: "z-2", position: [0, 0, -1] },
};

const TOOLTIP: SceneNode = {
  id: "tooltip",
  intents: ["dismiss"],
  kind: "label",
  label: "Tooltip",
  placement: { depth: "z-4", position: [0, 0, -2] },
};

const PLAIN: SceneNode = {
  id: "plain",
  kind: "hud",
  label: "Plain",
  placement: { position: [0, 0, 0] },
};

function specOf(...nodes: readonly SceneNode[]): SceneSpec {
  return { nodes, version: 1 };
}

async function renderList(
  props: Partial<SceneListProps> = {},
  options: {
    readonly renderer?: GlassRenderer;
    readonly state?: FakeServiceState;
  } = {},
): Promise<void> {
  mockedRenderer.mockReturnValue(options.renderer ?? GLASS_RENDERER);
  const ui: ReactNode = (
    <SceneList spec={specOf(FORECAST, PLAIN)} testID="scene" {...props} />
  );
  render(<GlassHarness fake={fakeService(options.state)}>{ui}</GlassHarness>);
  await settlePreferences();
}

function panelIds(): readonly string[] {
  return screen
    .getAllByTestId(/^scene-node-/)
    .map((panel) => String(panel.props.testID));
}

const DEPTHS: readonly SceneDepth[] = ["z-0", "z-1", "z-2", "z-3", "z-4"];

function nodeAt(depth: SceneDepth): SceneNode {
  return {
    id: `depth-${depth}`,
    kind: "panel",
    label: `Panel ${depth}`,
    placement: { depth, position: [0, 0, 0] },
  };
}

function points(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

function listGap(): number {
  return points(styleOf(screen.getByTestId("scene")).gap);
}

/** How far a panel's transform moves it down the screen, in points. */
function shiftOf(panel: unknown): number {
  const { transform } = styleOf(panel);
  if (transform === undefined || typeof transform === "string") return 0;
  return transform.reduce(
    (sum, step) => sum + ("translateY" in step ? points(step.translateY) : 0),
    0,
  );
}

/**
 * Points between the bottom of one panel and the top of the next as drawn: the
 * list gap and the next panel's margin, plus how far a transform moves each
 * panel. Less than the gap means the lift cut into it, and below zero the
 * panels overlap, for the eye and for a touch.
 */
function clearance(above: string, below: string): number {
  const top = screen.getByTestId(`scene-node-${above}`);
  const bottom = screen.getByTestId(`scene-node-${below}`);
  return (
    listGap() +
    points(styleOf(bottom).marginTop) +
    shiftOf(bottom) -
    shiftOf(top)
  );
}

function buttonNames(): readonly string[] {
  return screen
    .getAllByRole("button")
    .map((button) => String(button.props.accessibilityLabel));
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("SceneList order", () => {
  it("draws the panels in spec order, as the web mirror lists them", async () => {
    await renderList({ spec: specOf(TOOLTIP, FORECAST, BACKDROP) });

    expect(panelIds()).toEqual([
      "scene-node-tooltip",
      "scene-node-forecast",
      "scene-node-backdrop",
    ]);
  });

  it("keeps the spec order whatever the depths are, with or without one", async () => {
    await renderList({ spec: specOf(BACKDROP, TOOLTIP, PLAIN, FORECAST) });

    expect(panelIds()).toEqual([
      "scene-node-backdrop",
      "scene-node-tooltip",
      "scene-node-plain",
      "scene-node-forecast",
    ]);
  });

  it("reads the headings in spec order", async () => {
    await renderList({ spec: specOf(TOOLTIP, FORECAST, BACKDROP) });

    const names = screen
      .getAllByRole("header")
      .map((heading) => String(heading.props.children));
    expect(names).toEqual(["Tooltip", "Forecast", "Backdrop"]);
  });

  it("lifts each panel by its depth token", async () => {
    await renderList({ spec: specOf(BACKDROP, FORECAST, TOOLTIP) });

    expect(
      styleOf(screen.getByTestId("scene-node-backdrop")).transform,
    ).toBeUndefined();
    expect(
      styleOf(screen.getByTestId("scene-node-forecast")).transform,
    ).toEqual([{ translateY: -depthOffset("z-2", 1) }]);
    expect(styleOf(screen.getByTestId("scene-node-tooltip")).transform).toEqual(
      [{ translateY: -depthOffset("z-4", 1) }],
    );
  });

  it("renders an empty list for a scene with no nodes", async () => {
    await renderList({ spec: specOf() });

    expect(screen.getByTestId("scene")).toHaveProp("accessibilityRole", "list");
    expect(screen.queryAllByTestId(/^scene-node-/)).toHaveLength(0);
  });
});

describe("SceneList lift and overlap", () => {
  it("keeps the gap between a flat panel and a panel at z-4", async () => {
    await renderList({ spec: specOf(BACKDROP, TOOLTIP) });

    expect(clearance("backdrop", "tooltip")).toBeGreaterThanOrEqual(listGap());
  });

  it.each(DEPTHS)(
    "keeps the gap above a panel at %s that follows a flat one",
    async (depth) => {
      await renderList({ spec: specOf(BACKDROP, nodeAt(depth)) });

      expect(clearance("backdrop", `depth-${depth}`)).toBeGreaterThanOrEqual(
        listGap(),
      );
    },
  );

  it("puts the lift in the margin above the panel, so the lift is not taken from the gap", async () => {
    await renderList({ spec: specOf(BACKDROP, FORECAST, TOOLTIP) });

    expect(styleOf(screen.getByTestId("scene-node-backdrop")).marginTop).toBe(
      0,
    );
    expect(styleOf(screen.getByTestId("scene-node-forecast")).marginTop).toBe(
      depthOffset("z-2", 1),
    );
    expect(styleOf(screen.getByTestId("scene-node-tooltip")).marginTop).toBe(
      depthOffset("z-4", 1),
    );
  });
});

describe("SceneList roles and names", () => {
  it("is a list", async () => {
    await renderList();

    expect(screen.getByTestId("scene")).toHaveProp("accessibilityRole", "list");
  });

  it("is not an accessible group, so the panels and buttons stay reachable", async () => {
    await renderList();

    expect(screen.getByTestId("scene").props.accessible).toBeUndefined();
  });

  it("names each panel with its node label", async () => {
    await renderList();

    expect(screen.getByRole("header", { name: "Forecast" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Plain" })).toBeTruthy();
  });

  it("names each button with its action and its node", async () => {
    await renderList();

    expect(buttonNames()).toEqual([
      "Activate Forecast",
      "Dismiss Forecast",
      "Next Forecast",
      "Previous Forecast",
    ]);
  });

  it("shows the action word on the button", async () => {
    await renderList();

    expect(
      screen.getByRole("button", { name: "Next Forecast" }),
    ).toHaveTextContent("Next");
  });

  it("takes its own words for the actions", async () => {
    await renderList({
      labels: { activate: "Ouvrir", dismiss: "Fermer" },
    });

    expect(
      screen.getByRole("button", { name: "Ouvrir Forecast" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Fermer Forecast" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next Forecast" })).toBeTruthy();
  });

  it("forwards the ref, style and View props", async () => {
    const ref = createRef<View>();
    await renderList({ ref, style: { margin: 4 } });

    expect(ref.current).not.toBeNull();
    expect(styleOf(screen.getByTestId("scene"))).toMatchObject({ margin: 4 });
  });
});

describe("SceneList mirror buttons", () => {
  it("gives a node a button for each intent it lists, in a fixed order", async () => {
    await renderList({ spec: specOf(FORECAST, TOOLTIP, PLAIN) });

    expect(buttonNames()).toEqual([
      "Activate Forecast",
      "Dismiss Forecast",
      "Next Forecast",
      "Previous Forecast",
      "Dismiss Tooltip",
    ]);
  });

  it("gives a node that lists no intent no button", async () => {
    await renderList({ spec: specOf(PLAIN) });

    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("gives a node a button for every intent ui-core names, in its order", async () => {
    const every: SceneNode = {
      ...FORECAST,
      intents: [...inputIntents].reverse(),
    };
    await renderList({ spec: specOf(every) });

    expect(buttonNames()).toEqual(
      inputIntents.map((intent) => `${capitalized(intent)} Forecast`),
    );
  });

  it.each(inputIntents)(
    "runs %s with the node it belongs to",
    async (intent) => {
      const onAction = jest.fn();
      await renderList({ onAction });
      const name = `${capitalized(intent)} Forecast`;

      fireEvent.press(screen.getByRole("button", { name }));

      expect(onAction).toHaveBeenCalledTimes(1);
      expect(onAction).toHaveBeenCalledWith(intent, FORECAST);
    },
  );

  it("runs an action on the node whose button was pressed", async () => {
    const onAction = jest.fn();
    await renderList({ onAction, spec: specOf(FORECAST, TOOLTIP) });

    fireEvent.press(screen.getByRole("button", { name: "Dismiss Tooltip" }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith("dismiss", TOOLTIP);
  });

  it("does nothing when there is no onAction", async () => {
    await renderList();

    expect(() => {
      fireEvent.press(
        screen.getByRole("button", { name: "Activate Forecast" }),
      );
    }).not.toThrow();
  });
});

describe("SceneList touch targets", () => {
  it("gives every button at least 44 points to touch", async () => {
    await renderList();

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(4);
    buttons.forEach((button) => {
      const { minHeight, minWidth } = styleOf(button);
      expect(minHeight).toBeGreaterThanOrEqual(TARGET_MIN);
      expect(minWidth).toBeGreaterThanOrEqual(TARGET_MIN);
    });
  });
});

describe("SceneList glass", () => {
  it("draws one glass panel for each node", async () => {
    await renderList({ spec: specOf(BACKDROP, FORECAST, TOOLTIP) });

    expect(hostsOfType(screen.toJSON(), "GlassView")).toHaveLength(3);
  });

  it("falls back to solid panels under Reduce Transparency", async () => {
    await renderList(
      { spec: specOf(BACKDROP, FORECAST, TOOLTIP) },
      { state: { reduceTransparency: true } },
    );

    expect(hostsOfType(screen.toJSON(), "GlassView")).toHaveLength(0);
    panelIds().forEach((id) => {
      expect(styleOf(screen.getByTestId(id)).backgroundColor).toBe(
        lightTheme.glass.solid.tint.denseTop,
      );
    });
  });
});
