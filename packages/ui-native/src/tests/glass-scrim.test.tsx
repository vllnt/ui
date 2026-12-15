import { screen } from "@testing-library/react-native";
import { darkTheme, lightTheme } from "@vllnt/ui-core";
import type { ReactElement } from "react";

import { CompletionDialog } from "../components/atoms/completion-dialog/completion-dialog";
import { Dialog } from "../components/atoms/dialog/dialog";
import { KeyboardShortcutsHelp } from "../components/atoms/keyboard-shortcuts-help/keyboard-shortcuts-help";
import type { MaterialProps } from "../primitives/material";

import { hostsOfType } from "./glass-fixtures";
import { blurLayers, renderOnGlass } from "./glass-scene";
import { styleOf } from "./test-utils";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

const noop = (): void => undefined;

const THEMES = { dark: darkTheme, light: lightTheme } as const;
const SCRIM_OPACITY = 0.8;

type Layer = readonly [
  name: string,
  build: (props: MaterialProps) => ReactElement,
];

const LAYERS: readonly Layer[] = [
  [
    "Dialog",
    (props) => (
      <Dialog {...props} closeLabel="Close" defaultOpen title="Heading" />
    ),
  ],
  [
    "KeyboardShortcutsHelp",
    (props) => (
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
  ],
  [
    "CompletionDialog",
    (props) => (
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
  ],
];

function views() {
  return hostsOfType(screen.toJSON(), "View");
}

function scrimsOn(scheme: keyof typeof THEMES) {
  return views().filter((host) => {
    const style = styleOf(host);
    return (
      style.opacity === SCRIM_OPACITY &&
      style.backgroundColor === THEMES[scheme].colors.background
    );
  });
}

describe.each(LAYERS)("%s veil", (_name, build) => {
  it.each(["light", "dark"] as const)(
    "dims the page with the %s background",
    async (scheme) => {
      await renderOnGlass(build({}), { colorScheme: scheme });

      expect(scrimsOn(scheme)).toHaveLength(1);
    },
  );

  it("leaves the modal content view unpainted, so the page shows through", async () => {
    await renderOnGlass(build({}));

    const content = views().find(
      (host) => host.props.accessibilityViewIsModal === true,
    );
    expect(content).toBeDefined();
    if (content === undefined) return;
    expect(styleOf(content).backgroundColor).toBeUndefined();
  });

  it("keeps the veil when the panel is solid", async () => {
    await renderOnGlass(build({ material: "solid" }));

    expect(scrimsOn("light")).toHaveLength(1);
  });

  it.each([
    ["ThemeProvider glass off", { glass: false }],
    ["Reduce Transparency", { state: { reduceTransparency: true } }],
  ] as const)(
    "keeps the veil when the platform draws no glass: %s",
    async (_scene, scene) => {
      await renderOnGlass(build({}), scene);

      expect(blurLayers()).toBe(0);
      expect(scrimsOn("light")).toHaveLength(1);
    },
  );

  it("hides the veil from screen readers and touches", async () => {
    await renderOnGlass(build({}));

    const [scrim] = scrimsOn("light");
    expect(scrim?.props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
      pointerEvents: "none",
    });
  });
});
