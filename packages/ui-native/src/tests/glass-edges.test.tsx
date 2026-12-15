import { lightTheme } from "@vllnt/ui-core";
import type { ReactElement } from "react";
import type { TextStyle } from "react-native";

import { Drawer } from "../components/atoms/drawer/drawer";
import { Sheet } from "../components/atoms/sheet/sheet";
import { SidebarProvider } from "../components/atoms/sidebar-provider/sidebar-provider";
import { ContentIntro } from "../components/molecules/content-intro/content-intro";
import { Sidebar } from "../components/molecules/sidebar/sidebar";
import type { MaterialProps } from "../primitives/material";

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

const noop = (): void => undefined;

type EdgeCase = {
  readonly build: (props: MaterialProps) => ReactElement;
  /** The one border the web component draws. */
  readonly edge: (typeof WIDTHS)[number];
  readonly name: string;
};

const EDGE_CASES = [
  {
    build: (props) => (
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
    ),
    edge: "borderTopWidth",
    name: "ContentIntro footer",
  },
  {
    build: (props) => (
      <SidebarProvider defaultOpen>
        <Sidebar
          {...props}
          sections={[{ id: "main", items: [{ id: "home", label: "Home" }] }]}
        />
      </SidebarProvider>
    ),
    edge: "borderRightWidth",
    name: "Sidebar",
  },
] as const satisfies readonly EdgeCase[];

/**
 * The edges the web drawer shows: its backfill covers the border on the edge
 * it comes from, so it draws three.
 */
const DRAWER_HAIRLINES = {
  bottom: ["borderLeftWidth", "borderRightWidth", "borderTopWidth"],
  left: ["borderBottomWidth", "borderRightWidth", "borderTopWidth"],
  right: ["borderBottomWidth", "borderLeftWidth", "borderTopWidth"],
  top: ["borderBottomWidth", "borderLeftWidth", "borderRightWidth"],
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

describe.each(EDGE_CASES)("$name hairline", ({ build, edge }) => {
  it.each([
    ["glass", {}, glass.hairline],
    ["solid", { material: "solid" }, glass.solid.hairline],
  ] as const)(
    "is drawn on the web edge only, on %s",
    async (_name, props, hairline) => {
      await renderOnGlass(build(props));

      const style = only(stylesWith("borderColor", hairline));
      for (const width of WIDTHS) {
        expect(style[width]).toBe(width === edge ? 1 : 0);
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

  it.each([
    ["glass", {}, glass.hairline],
    ["solid", { material: "solid" }, glass.solid.hairline],
  ] as const)(
    "draws the hairline on the three edges it does not come from, on %s",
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
      const drawn: readonly string[] = DRAWER_HAIRLINES[direction];
      for (const width of WIDTHS) {
        expect(style[width]).toBe(drawn.includes(width) ? 1 : 0);
      }
      expect(style).not.toHaveProperty("borderWidth");
    },
  );
});
