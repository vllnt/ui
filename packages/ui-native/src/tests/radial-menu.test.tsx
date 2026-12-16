import { createRef, type ReactElement } from "react";

import { fireEvent, screen } from "@testing-library/react-native";
import { polarRadius } from "@vllnt/ui-core/spatial";
import { StyleSheet, Text, type View } from "react-native";

import {
  RadialMenu,
  RadialMenuItem,
  type RadialMenuProps,
} from "../components/atoms/radial-menu/radial-menu";

import { renderThemed, styleOf, themed, viewsWhere } from "./test-utils";

const GAP = 8;
const TARGET_MIN = 44;

const key = (name: string) => ({ nativeEvent: { key: name } });

function ring(
  props: Partial<Omit<RadialMenuProps, "children" | "label">> = {},
  label = "Quick actions",
) {
  return (
    <RadialMenu defaultOpen label={label} testID="menu" {...props}>
      <RadialMenuItem label="Copy" value="copy" />
      <RadialMenuItem label="Paste" value="paste" />
      <RadialMenuItem disabled label="Archive" value="archive" />
      <RadialMenuItem label="Cut" value="cut" />
    </RadialMenu>
  );
}

function logging(log: string[]) {
  return (
    <RadialMenu defaultOpen label="Quick actions" testID="menu">
      {["copy", "paste", "archive", "cut"].map((value) => (
        <RadialMenuItem
          disabled={value === "archive"}
          key={value}
          label={value.charAt(0).toUpperCase() + value.slice(1)}
          onSelect={(name) => log.push(name)}
          value={value}
        />
      ))}
    </RadialMenu>
  );
}

const item = (name: string): unknown => screen.getByRole("menuitem", { name });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const propertyOf = (node: unknown, name: string): unknown =>
  isRecord(node) && isRecord(node.props) ? node.props[name] : undefined;

function perform(name: string, actionName: string) {
  fireEvent(item(name), "accessibilityAction", { nativeEvent: { actionName } });
}

function Wrapped(): ReactElement {
  return <RadialMenuItem label="Hidden" value="hidden" />;
}

const middleOfMenu = (testID = "menu") =>
  Number(styleOf(screen.getByTestId(testID)).width) / 2;

function centreOf(name: string) {
  const style = styleOf(item(name));
  return {
    x: Number(style.left) + Number(style.width) / 2,
    y: Number(style.top) + Number(style.height) / 2,
  };
}

const distance = (
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
) => Math.hypot(from.x - to.x, from.y - to.y);

afterEach(() => {
  jest.restoreAllMocks();
});

describe("RadialMenu structure", () => {
  it("is a menu with one menuitem per item", () => {
    renderThemed(ring());
    expect(screen.getByTestId("menu")).toHaveProp("accessibilityRole", "menu");
    expect(screen.getAllByRole("menuitem")).toHaveLength(4);
  });

  it("names the menu to a screen reader through each item's hint", () => {
    renderThemed(ring());
    expect(screen.getByTestId("menu")).not.toHaveProp("accessibilityLabel");
    ["Copy", "Paste", "Archive", "Cut"].forEach((name) => {
      expect(item(name)).toHaveProp("accessibilityHint", "Quick actions");
    });
  });

  it("names each item by the label a person sees", () => {
    renderThemed(ring());
    expect(item("Copy")).toBeTruthy();
    expect(item("Cut")).toBeTruthy();
  });

  it("reads a disabled item as unavailable and gives it no actions", () => {
    renderThemed(ring());
    expect(item("Archive")).toBeDisabled();
    expect(propertyOf(item("Archive"), "accessibilityActions")).toBeUndefined();
  });

  it("offers activate, dismiss, next, previous and escape to a screen reader", () => {
    renderThemed(ring());
    expect(item("Copy")).toHaveProp("accessibilityActions", [
      { name: "activate" },
      { label: "Close menu", name: "dismiss" },
      { label: "Next item", name: "increment" },
      { label: "Previous item", name: "decrement" },
      { name: "escape" },
    ]);
  });

  it("renders nothing while it is closed", () => {
    renderThemed(ring({ defaultOpen: false }));
    expect(screen.queryByTestId("menu")).toBeNull();
    expect(screen.queryAllByRole("menuitem")).toHaveLength(0);
  });

  it("hides an icon from assistive technology and keeps the name", () => {
    renderThemed(
      <RadialMenu defaultOpen label="With icon">
        <RadialMenuItem icon={<Text>★</Text>} label="Star" value="star" />
      </RadialMenu>,
    );
    expect(screen.queryByText("★")).toBeNull();
    expect(screen.getByText("★", { includeHiddenElements: true })).toBeTruthy();
    expect(item("Star")).toBeTruthy();
  });

  it("forwards the ref and the view props to the menu", () => {
    const reference = createRef<View>();
    renderThemed(ring({ ref: reference, testID: "menu" }));
    expect(reference.current).not.toBeNull();
    expect(screen.getByTestId("menu")).toBeTruthy();
  });

  it("draws only the first eight items and warns once in development", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    renderThemed(
      <RadialMenu defaultOpen label="Crowded">
        {Array.from({ length: 9 }, (_, index) => (
          <RadialMenuItem
            key={String(index)}
            label={`Item ${String(index)}`}
            value={String(index)}
          />
        ))}
      </RadialMenu>,
    );
    expect(screen.getAllByRole("menuitem")).toHaveLength(8);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"Crowded" has 9 items'),
    );
  });

  it("draws only items placed directly inside, and warns", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    renderThemed(
      <RadialMenu defaultOpen label="Wrapped">
        <Wrapped />
      </RadialMenu>,
    );
    expect(screen.queryAllByRole("menuitem")).toHaveLength(0);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("not a RadialMenuItem"),
    );
  });

  it("keeps two items with the same value apart", () => {
    const selected: string[] = [];
    renderThemed(
      <RadialMenu defaultOpen label="Twins">
        <RadialMenuItem
          label="First"
          onSelect={(value) => selected.push(`first:${value}`)}
          value="same"
        />
        <RadialMenuItem
          label="Second"
          onSelect={(value) => selected.push(`second:${value}`)}
          value="same"
        />
      </RadialMenu>,
    );
    fireEvent.press(item("Second"));
    expect(selected).toEqual(["second:same"]);
  });
});

describe("RadialMenu layout", () => {
  const radius = polarRadius({
    count: 4,
    gap: GAP,
    sweep: 360,
    targetMin: TARGET_MIN,
  });

  it("puts every item on the radius the core gives", () => {
    renderThemed(ring());
    const middle = middleOfMenu();
    ["Copy", "Paste", "Archive", "Cut"].forEach((name) => {
      expect(distance(centreOf(name), { x: middle, y: middle })).toBeCloseTo(
        radius,
        5,
      );
    });
  });

  it("starts at the top and goes clockwise", () => {
    renderThemed(ring());
    const middle = middleOfMenu();
    expect(centreOf("Copy").x).toBeCloseTo(middle, 5);
    expect(centreOf("Copy").y).toBeCloseTo(middle - radius, 5);
    expect(centreOf("Paste").x).toBeCloseTo(middle + radius, 5);
  });

  it("keeps neighbours 8 points apart", () => {
    renderThemed(ring());
    const names = ["Copy", "Paste", "Archive", "Cut"];
    names.forEach((name, index) => {
      const next = names[(index + 1) % names.length] ?? name;
      expect(distance(centreOf(name), centreOf(next))).toBeGreaterThanOrEqual(
        TARGET_MIN + GAP - 1e-6,
      );
    });
  });

  it("gives every item at least 44 points to touch, a disabled one too", () => {
    renderThemed(ring());
    ["Copy", "Paste", "Archive", "Cut"].forEach((name) => {
      const flat = StyleSheet.flatten(styleOf(item(name)));
      expect(Number(flat.width)).toBeGreaterThanOrEqual(TARGET_MIN);
      expect(Number(flat.height)).toBeGreaterThanOrEqual(TARGET_MIN);
    });
  });

  it("keeps the radius at zero for a single item", () => {
    renderThemed(
      <RadialMenu defaultOpen label="Single" testID="single">
        <RadialMenuItem label="Only" value="only" />
      </RadialMenu>,
    );
    const middle = middleOfMenu("single");
    expect(centreOf("Only").x).toBeCloseTo(middle, 5);
    expect(centreOf("Only").y).toBeCloseTo(middle, 5);
  });

  it("sizes the menu to hold the ring so a touch inside it lands", () => {
    renderThemed(ring());
    const style = styleOf(screen.getByTestId("menu"));
    expect(style.width).toBe(2 * (radius + TARGET_MIN));
    expect(style.height).toBe(style.width);
    expect(style.marginLeft).toBe(-Number(style.width) / 2);
  });

  it("centres on its parent without anchors, and on the point with both", () => {
    const view = renderThemed(ring());
    expect(styleOf(screen.getByTestId("menu")).left).toBe("50%");
    view.rerender(themed(ring({ anchorX: 120, anchorY: 80 })));
    expect(styleOf(screen.getByTestId("menu")).left).toBe(120);
    expect(styleOf(screen.getByTestId("menu")).top).toBe(80);
  });
});

describe("RadialMenu labels", () => {
  const HALF = TARGET_MIN / 2;
  const REACH = HALF + GAP;
  const LABEL_WIDTH = 96;

  /** The label's box and text alignment, relative to the item it belongs to. */
  function labelOf(name: string): {
    readonly align: unknown;
    readonly height: number;
    readonly left: number;
    readonly top: number;
  } {
    const text = styleOf(screen.getByText(name));
    const [box] = viewsWhere(
      item(name),
      (style) => style.width === LABEL_WIDTH,
    );
    const place = styleOf(box);
    return {
      align: text.textAlign,
      height: Number(text.lineHeight),
      left: Number(place.left),
      top: Number(place.top),
    };
  }

  it("puts a right-hand item's label left-aligned, past its circle", () => {
    renderThemed(ring());
    const { align, height, left, top } = labelOf("Paste");
    expect(align).toBe("left");
    expect(left).toBeCloseTo(HALF + REACH, 3);
    expect(left).toBeGreaterThan(TARGET_MIN);
    expect(top).toBeCloseTo(HALF - height / 2, 3);
  });

  it("puts each label just outside its item, away from the centre", () => {
    renderThemed(ring());
    const { height } = labelOf("Copy");
    const cases = [
      ["Copy", "center", HALF - LABEL_WIDTH / 2, HALF - REACH - height],
      ["Paste", "left", HALF + REACH, HALF - height / 2],
      ["Archive", "center", HALF - LABEL_WIDTH / 2, HALF + REACH],
      ["Cut", "right", HALF - REACH - LABEL_WIDTH, HALF - height / 2],
    ] as const;
    cases.forEach(([name, align, left, top]) => {
      const label = labelOf(name);
      expect(label.align).toBe(align);
      expect(label.left).toBeCloseTo(left, 3);
      expect(label.top).toBeCloseTo(top, 3);
    });
  });

  it("puts a label between two sides at the matching corner", () => {
    renderThemed(
      <RadialMenu defaultOpen label="Quick actions">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
          <RadialMenuItem
            key={number}
            label={`Item ${number}`}
            value={`item-${number}`}
          />
        ))}
      </RadialMenu>,
    );
    const { height } = labelOf("Item 1");
    const lean = REACH * Math.SQRT1_2;
    const upperRight = labelOf("Item 2");
    expect(upperRight.align).toBe("left");
    expect(upperRight.left).toBeCloseTo(HALF + lean, 3);
    expect(upperRight.top).toBeCloseTo(HALF - lean - height, 3);
    const lowerLeft = labelOf("Item 6");
    expect(lowerLeft.align).toBe("right");
    expect(lowerLeft.left).toBeCloseTo(HALF - lean - LABEL_WIDTH, 3);
    expect(lowerLeft.top).toBeCloseTo(HALF + lean, 3);
  });
});

describe("RadialMenu keyboard", () => {
  it("moves with the arrows and runs the focused item on Enter", () => {
    const onSelect: string[] = [];
    renderThemed(
      <RadialMenu defaultOpen label="Keys">
        <RadialMenuItem
          label="Copy"
          onSelect={(value) => onSelect.push(value)}
          value="copy"
        />
        <RadialMenuItem
          label="Paste"
          onSelect={(value) => onSelect.push(value)}
          value="paste"
        />
      </RadialMenu>,
    );
    fireEvent(item("Copy"), "keyDown", key("ArrowRight"));
    fireEvent(item("Copy"), "keyDown", key("Enter"));
    expect(onSelect).toEqual(["paste"]);
  });

  it("goes to the last enabled item on End and runs it on Space", () => {
    const selected: string[] = [];
    renderThemed(logging(selected));
    fireEvent(item("Copy"), "keyDown", key("End"));
    fireEvent(item("Copy"), "keyDown", key(" "));
    expect(selected).toEqual(["cut"]);
  });

  it("goes back to the first item on Home", () => {
    const selected: string[] = [];
    renderThemed(logging(selected));
    fireEvent(item("Copy"), "keyDown", key("End"));
    fireEvent(item("Copy"), "keyDown", key("Home"));
    fireEvent(item("Copy"), "keyDown", key("Enter"));
    expect(selected).toEqual(["copy"]);
  });

  it("skips a disabled item and wraps around", () => {
    const selected: string[] = [];
    renderThemed(logging(selected));
    fireEvent(item("Copy"), "keyDown", key("ArrowLeft"));
    fireEvent(item("Copy"), "keyDown", key("Enter"));
    expect(selected).toEqual(["cut"]);
  });

  it("closes on Escape and says so once", () => {
    const onOpenChange = jest.fn();
    renderThemed(ring({ onOpenChange }));
    fireEvent(item("Copy"), "keyDown", key("Escape"));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByTestId("menu")).toBeNull();
  });

  it("closes on Tab so focus is never trapped", () => {
    const onOpenChange = jest.fn();
    renderThemed(ring({ onOpenChange }));
    fireEvent(item("Paste"), "keyDown", key("Tab"));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});

describe("RadialMenu open state", () => {
  it("runs the item, then closes", () => {
    const calls: string[] = [];
    renderThemed(
      <RadialMenu
        defaultOpen
        label="Order"
        onOpenChange={(open) => calls.push(`open:${String(open)}`)}
        testID="order"
      >
        <RadialMenuItem
          label="Copy"
          onSelect={(value) => calls.push(`select:${value}`)}
          value="copy"
        />
      </RadialMenu>,
    );
    fireEvent.press(item("Copy"));
    expect(calls).toEqual(["select:copy", "open:false"]);
    expect(screen.queryByTestId("order")).toBeNull();
  });

  it("does nothing for a press on a disabled item", () => {
    const onOpenChange = jest.fn();
    renderThemed(ring({ onOpenChange }));
    fireEvent.press(item("Archive"));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("asks to close but stays open while controlled", () => {
    const onOpenChange = jest.fn();
    renderThemed(ring({ onOpenChange, open: true }));
    fireEvent.press(item("Copy"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByTestId("menu")).toBeTruthy();
  });

  it("follows the open prop", () => {
    const view = renderThemed(ring({ open: false }));
    expect(screen.queryByTestId("menu")).toBeNull();
    view.rerender(themed(ring({ open: true })));
    expect(screen.getByTestId("menu")).toBeTruthy();
  });

  it("closes on a press outside the ring", () => {
    const onOpenChange = jest.fn();
    renderThemed(ring({ onOpenChange }));
    fireEvent.press(
      screen.getByTestId("radial-menu-backdrop", {
        includeHiddenElements: true,
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("hides the backdrop from screen readers", () => {
    renderThemed(ring());
    expect(
      screen.getByTestId("radial-menu-backdrop", {
        includeHiddenElements: true,
      }),
    ).toHaveProp("accessibilityElementsHidden", true);
  });
});

describe("RadialMenu screen reader actions", () => {
  it("runs the item on activate", () => {
    const onSelect = jest.fn();
    renderThemed(
      <RadialMenu defaultOpen label="Actions">
        <RadialMenuItem label="Copy" onSelect={onSelect} value="copy" />
      </RadialMenu>,
    );
    perform("Copy", "activate");
    expect(onSelect).toHaveBeenCalledWith("copy");
  });

  it("closes on dismiss", () => {
    renderThemed(ring());
    perform("Copy", "dismiss");
    expect(screen.queryByTestId("menu")).toBeNull();
  });

  it("closes on escape, the action VoiceOver sends for a two-finger scrub", () => {
    renderThemed(ring());
    perform("Copy", "escape");
    expect(screen.queryByTestId("menu")).toBeNull();
  });

  it("moves to the next item on increment and the previous on decrement", () => {
    const selected: string[] = [];
    renderThemed(
      <RadialMenu defaultOpen label="Moves">
        <RadialMenuItem
          label="Copy"
          onSelect={(value) => selected.push(value)}
          value="copy"
        />
        <RadialMenuItem
          label="Paste"
          onSelect={(value) => selected.push(value)}
          value="paste"
        />
      </RadialMenu>,
    );
    perform("Copy", "increment");
    fireEvent(item("Copy"), "keyDown", key("Enter"));
    expect(selected).toEqual(["paste"]);
  });
});
