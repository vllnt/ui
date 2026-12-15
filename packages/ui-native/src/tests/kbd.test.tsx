import { createRef } from "react";

import { render, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import { Platform, View } from "react-native";

import { Kbd, type KbdSize } from "../components/atoms/kbd/kbd";
import { withAlpha } from "../primitives/color-alpha";
import { monospaceFontFamily } from "../primitives/font-family";
import { glassRenderer } from "../primitives/glass-peers";
import { GlassSurface } from "../primitives/glass-surface";

import {
  fakeService,
  GlassHarness,
  NO_RENDERER,
  settlePreferences,
} from "./glass-fixtures";
import { renderThemed, styleOf, viewsWhere } from "./test-utils";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

const { colors, glass, radius, typography } = lightTheme;

/** The key caps of the rendered tree: the views that set `minHeight`. */
function caps() {
  return viewsWhere(screen.toJSON(), (style) => style.minHeight !== undefined);
}

describe("Kbd", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("a single key", () => {
    it("shows its children as one key with no image role", () => {
      renderThemed(<Kbd>Esc</Kbd>);

      expect(screen.getByText("Esc")).toBeTruthy();
      expect(screen.queryByRole("image")).toBeNull();
      expect(caps()).toHaveLength(1);
    });

    it("prefers children over a shortcut", () => {
      renderThemed(<Kbd shortcut="mod+k">Enter</Kbd>);

      expect(screen.getByText("Enter")).toBeTruthy();
      expect(screen.queryByText("K")).toBeNull();
      expect(screen.queryByRole("image")).toBeNull();
    });

    it("draws an empty cap when it has neither children nor a shortcut", () => {
      renderThemed(<Kbd testID="empty" />);

      expect(screen.getByTestId("empty").children).toHaveLength(0);
      expect(styleOf(screen.getByTestId("empty")).minHeight).toBe(20);
    });

    it("renders a non-text child as it is", () => {
      renderThemed(
        <Kbd>
          <View testID="glyph" />
        </Kbd>,
      );

      expect(screen.getByTestId("glyph")).toBeTruthy();
    });

    it("forwards View props and the ref to the cap", () => {
      const ref = createRef<View>();
      renderThemed(
        <Kbd ref={ref} style={{ margin: 3 }} testID="key">
          K
        </Kbd>,
      );

      expect(ref.current).not.toBeNull();
      expect(styleOf(screen.getByTestId("key"))).toMatchObject({ margin: 3 });
    });

    it("is not interactive and adds no role", () => {
      renderThemed(<Kbd testID="key">K</Kbd>);

      const props = screen.getByTestId("key").props;
      expect(
        ["accessibilityRole", "accessible", "focusable", "onPress"].filter(
          (key) => props[key] !== undefined,
        ),
      ).toEqual([]);
    });
  });

  describe("a shortcut", () => {
    it("reads as one image named from the keys, on Mac", () => {
      renderThemed(<Kbd platform="mac" shortcut="mod+k" />);

      expect(screen.getByRole("image", { name: "Command + K" })).toBeTruthy();
      expect(screen.getByText("⌘")).toBeTruthy();
      expect(screen.getByText("K")).toBeTruthy();
      expect(caps()).toHaveLength(2);
    });

    it("reads as one image named from the keys, on Windows", () => {
      renderThemed(<Kbd platform="win" shortcut="mod+k" />);

      expect(screen.getByRole("image", { name: "Ctrl + K" })).toBeTruthy();
      expect(screen.getByText("Ctrl")).toBeTruthy();
      expect(screen.queryByText("⌘")).toBeNull();
    });

    it.each([
      ["ios", "Command + K"],
      ["macos", "Command + K"],
      ["android", "Ctrl + K"],
      ["windows", "Ctrl + K"],
    ] as const)("follows the device on %s", (os, name) => {
      jest.replaceProperty(Platform, "OS", os);
      renderThemed(<Kbd shortcut="mod+k" />);

      expect(screen.getByRole("image", { name })).toBeTruthy();
    });

    it("ignores the device when a platform is set", () => {
      jest.replaceProperty(Platform, "OS", "android");
      renderThemed(<Kbd platform="mac" shortcut="mod+k" />);

      expect(screen.getByRole("image", { name: "Command + K" })).toBeTruthy();
    });

    it("expands every modifier for each platform", () => {
      renderThemed(<Kbd platform="mac" shortcut="alt+ctrl+meta+shift" />);
      expect(
        screen.getByRole("image", { name: "⌥ + ⌃ + Command + ⇧" }),
      ).toBeTruthy();
    });

    it("expands every modifier on Windows", () => {
      renderThemed(<Kbd platform="win" shortcut="alt+ctrl+meta+shift" />);

      expect(
        screen.getByRole("image", { name: "Alt + Ctrl + Win + Shift" }),
      ).toBeTruthy();
    });

    it("spells special keys, upper-cases a single letter and keeps other names", () => {
      renderThemed(
        <Kbd platform="win" shortcut=" ctrl + ArrowLeft + p + F5 + space " />,
      );

      expect(
        screen.getByRole("image", { name: "Ctrl + ← + P + F5 + Space" }),
      ).toBeTruthy();
    });

    it("keeps a repeated key as its own cap", () => {
      const error = jest.spyOn(console, "error").mockImplementation(jest.fn());
      renderThemed(<Kbd platform="win" shortcut="shift+shift" />);

      expect(screen.getAllByText("Shift")).toHaveLength(2);
      expect(error).not.toHaveBeenCalled();
    });

    it("lets accessibilityLabel replace the derived name", () => {
      renderThemed(
        <Kbd accessibilityLabel="Commande K" platform="mac" shortcut="mod+k" />,
      );

      expect(screen.getByRole("image", { name: "Commande K" })).toBeTruthy();
      expect(screen.queryByRole("image", { name: "Command + K" })).toBeNull();
    });

    it("forwards View props and the ref to the outer view", () => {
      const ref = createRef<View>();
      renderThemed(<Kbd ref={ref} shortcut="mod+k" testID="shortcut" />);

      expect(ref.current).not.toBeNull();
      expect(screen.getByTestId("shortcut").props.accessibilityRole).toBe(
        "image",
      );
    });

    it("draws nothing for a shortcut of only separators", () => {
      renderThemed(<Kbd shortcut=" + + " />);

      expect(caps()).toHaveLength(0);
    });
  });

  describe("sizes", () => {
    it.each([
      ["lg", 28, "bodySmall"],
      ["md", 20, "caption"],
      ["sm", 16, "label"],
    ] as const satisfies readonly (readonly [KbdSize, number, string])[])(
      "sizes a %s key to a %d pt minimum with the %s step",
      (size, minimum, step) => {
        renderThemed(<Kbd size={size}>K</Kbd>);

        expect(styleOf(caps()[0])).toMatchObject({
          minHeight: minimum,
          minWidth: minimum,
        });
        expect(styleOf(screen.getByText("K"))).toMatchObject({
          fontSize: typography.scale[step].fontSize,
        });
      },
    );

    it("defaults to md", () => {
      renderThemed(<Kbd>K</Kbd>);

      expect(styleOf(caps()[0]).minHeight).toBe(20);
    });
  });

  describe("variants", () => {
    it("draws the default cap from the muted, border and radius tokens", () => {
      renderThemed(<Kbd>K</Kbd>);

      expect(styleOf(caps()[0])).toMatchObject({
        backgroundColor: colors.muted,
        borderBottomWidth: 2,
        borderColor: colors.border,
        borderRadius: radius.sm,
        borderWidth: 1,
      });
      expect(styleOf(screen.getByText("K"))).toMatchObject({
        color: colors.foreground,
        fontFamily: monospaceFontFamily,
        fontWeight: typography.fontWeight.label,
      });
    });

    it("draws the glass chip as a 9 % wash with 75 % text and no border", () => {
      renderThemed(<Kbd variant="glass">K</Kbd>);

      const cap = styleOf(caps()[0]);
      expect(cap).toMatchObject({
        backgroundColor: withAlpha(colors.foreground, 0.09),
        borderRadius: radius.sm,
      });
      expect(cap.borderWidth).toBeUndefined();
      expect(styleOf(screen.getByText("K")).color).toBe(
        withAlpha(colors.foreground, 0.75),
      );
    });

    it("drops the cap for brackets and hides the brackets from a screen reader", () => {
      renderThemed(<Kbd variant="bracket">K</Kbd>);

      const cap = styleOf(caps()[0]);
      expect(cap.backgroundColor).toBeUndefined();
      expect(cap.borderWidth).toBeUndefined();
      for (const mark of ["[", "]"]) {
        const bracket = screen.getByText(mark, { includeHiddenElements: true });
        expect(bracket.props.accessibilityElementsHidden).toBe(true);
        expect(styleOf(bracket).color).toBe(colors.mutedForeground);
      }
      expect(screen.queryByText("[")).toBeNull();
      expect(screen.getByText("K")).toBeTruthy();
    });

    it("brackets every key of a shortcut", () => {
      renderThemed(<Kbd platform="win" shortcut="ctrl+k" variant="bracket" />);

      expect(
        screen.getAllByText("[", { includeHiddenElements: true }),
      ).toHaveLength(2);
      expect(screen.getByRole("image", { name: "Ctrl + K" })).toBeTruthy();
    });
  });

  it("takes the text colour of the glass surface around it", async () => {
    jest.mocked(glassRenderer).mockReturnValue(NO_RENDERER);
    render(
      <GlassHarness fake={fakeService()}>
        <GlassSurface>
          <Kbd>K</Kbd>
        </GlassSurface>
      </GlassHarness>,
    );
    await settlePreferences();

    expect(styleOf(screen.getByText("K")).color).toBe(glass.solid.foreground);
  });

  it("takes the muted colour of the glass surface for its brackets", async () => {
    jest.mocked(glassRenderer).mockReturnValue(NO_RENDERER);
    render(
      <GlassHarness fake={fakeService()}>
        <GlassSurface>
          <Kbd variant="bracket">K</Kbd>
        </GlassSurface>
      </GlassHarness>,
    );
    await settlePreferences();

    const bracket = screen.getByText("[", { includeHiddenElements: true });
    expect(styleOf(bracket).color).toBe(glass.solid.mutedForeground);
  });
});
