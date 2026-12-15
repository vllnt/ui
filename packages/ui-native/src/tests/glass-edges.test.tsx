import { lightTheme } from "@vllnt/ui-core";
import type { TextStyle } from "react-native";

import { Drawer } from "../components/atoms/drawer/drawer";
import { Sheet } from "../components/atoms/sheet/sheet";

import { renderOnGlass, viewStyles } from "./glass-scene";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

const { glass, radius } = lightTheme;

const SIDES = ["bottom", "left", "right", "top"] as const;
const WIDTHS = [
  "borderBottomWidth",
  "borderLeftWidth",
  "borderRightWidth",
  "borderTopWidth",
] as const;
const CORNERS = [
  "borderBottomLeftRadius",
  "borderBottomRightRadius",
  "borderTopLeftRadius",
  "borderTopRightRadius",
] as const;

/** The border the web sheet draws: the edge that faces the page. */
const SHEET_OPEN_EDGE = {
  bottom: "borderTopWidth",
  left: "borderRightWidth",
  right: "borderLeftWidth",
  top: "borderBottomWidth",
} as const;

/** The two corners the drawer rounds: the ones away from the edge it comes from. */
const DRAWER_CORNERS = {
  bottom: ["borderTopLeftRadius", "borderTopRightRadius"],
  left: ["borderBottomRightRadius", "borderTopRightRadius"],
  right: ["borderBottomLeftRadius", "borderTopLeftRadius"],
  top: ["borderBottomLeftRadius", "borderBottomRightRadius"],
} as const;

function stylesWith(key: "borderColor", value: string): readonly TextStyle[] {
  return viewStyles().filter((style) => style[key] === value);
}

function only(styles: readonly TextStyle[]): TextStyle {
  expect(styles).toHaveLength(1);
  const [style] = styles;
  if (style === undefined) throw new Error("Missing style");
  return style;
}

describe.each(SIDES)("Sheet on the %s edge", (side) => {
  it.each([
    ["glass", {}, glass.hairline],
    ["solid", { material: "solid" }, glass.solid.hairline],
  ] as const)(
    "draws the hairline on the open edge only, on %s",
    async (_name, props, hairline) => {
      await renderOnGlass(
        <Sheet
          {...props}
          closeLabel="Close"
          defaultOpen
          side={side}
          title="T"
        />,
      );

      const style = only(stylesWith("borderColor", hairline));
      for (const width of WIDTHS) {
        expect(style[width]).toBe(width === SHEET_OPEN_EDGE[side] ? 1 : 0);
      }
      expect(style).not.toHaveProperty("borderWidth");
    },
  );
});

describe.each(SIDES)("Drawer from the %s edge", (direction) => {
  it.each([
    ["glass", {}, glass.hairline],
    ["solid", { material: "solid" }, glass.solid.hairline],
  ] as const)(
    "rounds only the two corners away from its edge, on %s",
    async (_name, props, hairline) => {
      await renderOnGlass(
        <Drawer
          {...props}
          closeLabel="Close"
          defaultOpen
          direction={direction}
          title="T"
        />,
      );

      const style = only(stylesWith("borderColor", hairline));
      const rounded: readonly string[] = DRAWER_CORNERS[direction];
      expect(style.borderRadius).toBe(0);
      for (const corner of CORNERS) {
        expect(style[corner]).toBe(
          rounded.includes(corner) ? radius.lg : undefined,
        );
      }
    },
  );

  it("draws the hairline on all four edges, as the web drawer does", async () => {
    await renderOnGlass(
      <Drawer closeLabel="Close" defaultOpen direction={direction} title="T" />,
    );

    expect(only(stylesWith("borderColor", glass.hairline)).borderWidth).toBe(1);
  });
});
