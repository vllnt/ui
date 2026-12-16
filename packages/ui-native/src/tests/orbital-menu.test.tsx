import { createRef, type ReactElement } from "react";

import { act, fireEvent, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import {
  createManualIntentProvider,
  type InputIntent,
  polarRadius,
} from "@vllnt/ui-core/spatial";
import { AccessibilityInfo, Text, View } from "react-native";

import {
  OrbitalMenu,
  OrbitalMenuItem,
  type OrbitalMenuItemProps,
  type OrbitalMenuProps,
} from "../components/atoms/orbital-menu/orbital-menu";
import { Text as PackageText } from "../components/atoms/text/text";
import { IntentScope } from "../primitives/intent-scope";

import {
  advanceTimers,
  flushMicrotasks,
  renderThemed,
  styleOf,
  viewsWhere,
} from "./test-utils";

const GAP = 8;
const TARGET_MIN = 44;
const STEP = TARGET_MIN + GAP;
const RING_SIZE = 8;
const BAND = 48;

const ITEMS: readonly OrbitalMenuItemProps[] = [
  { label: "Copy", value: "copy" },
  { label: "Paste", value: "paste" },
  { disabled: true, label: "Archive", value: "archive" },
  { label: "Cut", value: "cut" },
];

const many = (count: number): readonly OrbitalMenuItemProps[] =>
  Array.from({ length: count }, (_, index) => ({
    label: `Tool ${index + 1}`,
    value: `tool-${index + 1}`,
  }));

type Options = Partial<Omit<OrbitalMenuProps, "children" | "label">> & {
  readonly items?: readonly OrbitalMenuItemProps[];
};

function bar({ items = ITEMS, ...props }: Options = {}): ReactElement {
  return (
    <OrbitalMenu label="Canvas tools" testID="bar" {...props}>
      {items.map((spec) => (
        <OrbitalMenuItem key={spec.value} {...spec} />
      ))}
    </OrbitalMenu>
  );
}

const key = (name: string) => ({ nativeEvent: { key: name } });

const item = (name: string): unknown => screen.getByRole("button", { name });

function press(name: string, keyName: string): void {
  fireEvent(item(name), "keyDown", key(keyName));
}

function perform(name: string, actionName: string): void {
  fireEvent(item(name), "accessibilityAction", { nativeEvent: { actionName } });
}

const middle = (): number =>
  Number(styleOf(screen.getByTestId("bar")).width) / 2;

function centreOf(name: string): { readonly x: number; readonly y: number } {
  const style = styleOf(item(name));
  return {
    x: Number(style.left) + Number(style.width) / 2,
    y: Number(style.top) + Number(style.height) / 2,
  };
}

const radiusOf = (name: string): number => {
  const { x, y } = centreOf(name);
  return Math.hypot(x - middle(), y - middle());
};

/** Degrees clockwise from the top at which an item sits. */
const angleOf = (name: string): number => {
  const { x, y } = centreOf(name);
  return ((Math.atan2(x - middle(), middle() - y) * 180) / Math.PI + 360) % 360;
};

const idealRadius = (count: number, inner: number): number =>
  Math.max(
    inner + STEP + (inner === 0 ? 0 : BAND),
    polarRadius({ count, gap: GAP, targetMin: TARGET_MIN }),
  );

afterEach(() => {
  jest.restoreAllMocks();
});

describe("OrbitalMenu structure", () => {
  it("is a toolbar with one button per item, on screen without being opened", () => {
    renderThemed(bar());
    expect(screen.getByTestId("bar")).toHaveProp(
      "accessibilityRole",
      "toolbar",
    );
    expect(screen.getAllByRole("button")).toHaveLength(ITEMS.length);
  });

  it("names the toolbar to a screen reader through each item's hint, as iOS ignores a label on a container", () => {
    renderThemed(bar());
    expect(screen.getByTestId("bar")).not.toHaveProp("accessibilityLabel");
    ITEMS.forEach(({ label }) => {
      expect(item(label)).toHaveProp("accessibilityHint", "Canvas tools");
    });
  });

  it("reads a disabled item as unavailable and gives it no actions", () => {
    renderThemed(bar());
    expect(item("Archive")).toBeDisabled();
    expect(item("Archive")).not.toHaveProp("accessibilityActions");
  });

  it("offers activate, next and previous, and leaves out dismiss without onDismiss", () => {
    renderThemed(bar());
    expect(item("Copy")).toHaveProp("accessibilityActions", [
      { name: "activate" },
      { label: "Next item", name: "increment" },
      { label: "Previous item", name: "decrement" },
    ]);
  });

  it("offers dismiss and escape once the app can dismiss", () => {
    renderThemed(bar({ onDismiss: jest.fn() }));
    expect(item("Copy")).toHaveProp("accessibilityActions", [
      { name: "activate" },
      { label: "Dismiss", name: "dismiss" },
      { label: "Next item", name: "increment" },
      { label: "Previous item", name: "decrement" },
      { name: "escape" },
    ]);
  });

  it("shows the hub label as text", () => {
    renderThemed(bar({ hubLabel: "Tools" }));
    expect(screen.getByText("Tools")).toBeTruthy();
  });

  it("draws an empty hub without a hub label", () => {
    renderThemed(bar());
    expect(screen.getByTestId("orbital-menu-hub").children).toHaveLength(0);
  });

  it("hides an icon from assistive technology and keeps the name", () => {
    renderThemed(
      bar({ items: [{ icon: <Text>★</Text>, label: "Star", value: "star" }] }),
    );
    expect(screen.queryByText("★")).toBeNull();
    expect(screen.getByText("★", { includeHiddenElements: true })).toBeTruthy();
    expect(item("Star")).toBeTruthy();
  });

  it.each([
    ["selected", true],
    ["not selected", false],
  ])("reads pressed as %s to a screen reader", (_name, pressed) => {
    renderThemed(bar({ items: [{ label: "Grid", pressed, value: "grid" }] }));
    expect(item("Grid")).toHaveProp(
      "accessibilityState",
      expect.objectContaining({ selected: pressed }),
    );
  });

  it("leaves selected off an item that is not a toggle", () => {
    renderThemed(bar());
    expect(item("Copy")).toHaveProp(
      "accessibilityState",
      expect.not.objectContaining({ selected: expect.any(Boolean) }),
    );
  });

  it("forwards the ref and the view props to the toolbar", () => {
    const reference = createRef<View>();
    renderThemed(bar({ ref: reference }));
    expect(reference.current).not.toBeNull();
    expect(screen.getByTestId("bar")).toBeTruthy();
  });

  it("draws every item, with a new ring for each eight, and warns about nothing", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    renderThemed(bar({ items: many(20) }));
    expect(screen.getAllByRole("button")).toHaveLength(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it("draws only items placed directly inside, and warns once", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => void 0);
    renderThemed(
      <OrbitalMenu label="Wrapped tools">
        <OrbitalMenuItem label="Copy" value="copy" />
        <>
          <OrbitalMenuItem label="Hidden" value="hidden" />
          <OrbitalMenuItem label="Also hidden" value="also-hidden" />
        </>
      </OrbitalMenu>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("[OrbitalMenu]");
  });
});

describe("OrbitalMenu layout", () => {
  it("gives each item the target size", () => {
    renderThemed(bar());
    expect(styleOf(item("Copy"))).toMatchObject({
      height: TARGET_MIN,
      width: TARGET_MIN,
    });
  });

  it.each([1, 2, 3, 5, 6, 7, 8])(
    "puts %i items at the radius polarRadius gives, never nearer than one step",
    (count) => {
      renderThemed(bar({ items: many(count) }));
      expect(radiusOf("Tool 1")).toBeCloseTo(idealRadius(count, 0), 3);
      expect(radiusOf("Tool 1")).toBeGreaterThanOrEqual(STEP - 0.001);
    },
  );

  it("keeps every item of a ring at one radius", () => {
    renderThemed(bar({ items: many(RING_SIZE) }));
    many(RING_SIZE).forEach(({ label }) => {
      expect(radiusOf(label)).toBeCloseTo(radiusOf("Tool 1"), 3);
    });
  });

  it("puts each ring one step and a label band beyond the one inside it", () => {
    renderThemed(bar({ items: many(RING_SIZE * 2 + 1) }));
    const first = radiusOf("Tool 1");
    const second = radiusOf(`Tool ${RING_SIZE + 1}`);
    const third = radiusOf(`Tool ${RING_SIZE * 2 + 1}`);
    expect(second).toBeCloseTo(idealRadius(RING_SIZE, first), 3);
    expect(third).toBeCloseTo(idealRadius(1, second), 3);
  });

  it("starts the first ring at startAngle", () => {
    renderThemed(bar({ items: many(RING_SIZE + 2), startAngle: 90 }));
    const { x, y } = centreOf("Tool 1");
    expect(y).toBeCloseTo(middle(), 3);
    expect(x).toBeGreaterThan(middle());
  });

  it("turns each ring half a slot from the ring inside it", () => {
    renderThemed(bar({ items: many(RING_SIZE * 3), startAngle: 10 }));
    [0, 1, 2, 3, 4, 5, 6, 7].forEach((slot) => {
      expect(angleOf(`Tool ${slot + 1}`)).toBeCloseTo(10 + slot * 45, 3);
      expect(angleOf(`Tool ${RING_SIZE + slot + 1}`)).toBeCloseTo(
        (10 + 22.5 + slot * 45) % 360,
        3,
      );
      expect(angleOf(`Tool ${RING_SIZE * 2 + slot + 1}`)).toBeCloseTo(
        (10 + slot * 45) % 360,
        3,
      );
    });
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    "puts the %i items of an outer ring between the rays of the ring inside",
    (count) => {
      renderThemed(bar({ items: many(RING_SIZE + count) }));
      many(count).forEach((_, index) => {
        const slot = Math.floor((index * RING_SIZE) / count);
        expect(angleOf(`Tool ${RING_SIZE + index + 1}`)).toBeCloseTo(
          22.5 + slot * 45,
          3,
        );
      });
    },
  );

  it("makes room for the outer ring around the hub", () => {
    renderThemed(bar({ items: many(RING_SIZE + 1) }));
    expect(middle()).toBeCloseTo(
      radiusOf(`Tool ${RING_SIZE + 1}`) + TARGET_MIN,
      3,
    );
  });

  it.each(Array.from({ length: 16 }, (_, index) => index + 1))(
    "keeps %i items from overlapping",
    (count) => {
      renderThemed(bar({ items: many(count) }));
      const centres = many(count).map(({ label }) => centreOf(label));
      centres.forEach((from, index) => {
        centres.slice(index + 1).forEach((to, offset) => {
          const apart = Math.hypot(from.x - to.x, from.y - to.y);
          const sameRing =
            Math.floor(index / RING_SIZE) ===
            Math.floor((index + 1 + offset) / RING_SIZE);
          expect(apart).toBeGreaterThanOrEqual(
            (sameRing ? STEP : TARGET_MIN) - 0.001,
          );
        });
      });
    },
  );
});

describe("OrbitalMenu labels", () => {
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

  it("puts each label just outside its item, away from the hub", () => {
    renderThemed(bar({ items: many(4) }));
    const { height } = labelOf("Tool 1");
    const cases = [
      ["Tool 1", "center", HALF - LABEL_WIDTH / 2, HALF - REACH - height],
      ["Tool 2", "left", HALF + REACH, HALF - height / 2],
      ["Tool 3", "center", HALF - LABEL_WIDTH / 2, HALF + REACH],
      ["Tool 4", "right", HALF - REACH - LABEL_WIDTH, HALF - height / 2],
    ] as const;
    cases.forEach(([name, align, left, top]) => {
      const label = labelOf(name);
      expect(label.align).toBe(align);
      expect(label.left).toBeCloseTo(left, 3);
      expect(label.top).toBeCloseTo(top, 3);
    });
  });

  it("puts a label between two sides at the matching corner", () => {
    renderThemed(bar({ items: many(RING_SIZE) }));
    const { height } = labelOf("Tool 1");
    const lean = REACH * Math.SQRT1_2;
    const upperRight = labelOf("Tool 2");
    expect(upperRight.align).toBe("left");
    expect(upperRight.left).toBeCloseTo(HALF + lean, 3);
    expect(upperRight.top).toBeCloseTo(HALF - lean - height, 3);
    const lowerLeft = labelOf("Tool 6");
    expect(lowerLeft.align).toBe("right");
    expect(lowerLeft.left).toBeCloseTo(HALF - lean - LABEL_WIDTH, 3);
    expect(lowerLeft.top).toBeCloseTo(HALF + lean, 3);
  });

  /** The words of a label are at most this wide; the band between rings clears them. */
  const TEXT_WIDTH = 56;

  /** The room the words of a label take on screen, from where the box starts and how the words align in it. */
  function wordsOf(name: string): {
    readonly bottom: number;
    readonly left: number;
    readonly right: number;
    readonly top: number;
  } {
    const { align, height, left, top } = labelOf(name);
    const origin = styleOf(item(name));
    const start =
      Number(origin.left) +
      left +
      (align === "left" ? 0 : LABEL_WIDTH - TEXT_WIDTH) /
        (align === "center" ? 2 : 1);
    return {
      bottom: Number(origin.top) + top + height,
      left: start,
      right: start + TEXT_WIDTH,
      top: Number(origin.top) + top,
    };
  }

  it.each([9, 10, 11, 12, 13, 14, 15, 16])(
    "keeps the words of %i labels clear of every item and of each other",
    (count) => {
      renderThemed(bar({ items: many(count) }));
      const names = many(count).map(({ label }) => label);
      const circles = names.map((name) => centreOf(name));
      const words = names.map((name) => wordsOf(name));
      const clashes: string[] = [];
      words.forEach((box, index) => {
        circles.forEach((circle, at) => {
          const nearX = Math.min(Math.max(circle.x, box.left), box.right);
          const nearY = Math.min(Math.max(circle.y, box.top), box.bottom);
          if (Math.hypot(circle.x - nearX, circle.y - nearY) < HALF)
            clashes.push(`label ${index + 1} meets item ${at + 1}`);
        });
        words.slice(index + 1).forEach((other, offset) => {
          if (
            box.left < other.right &&
            other.left < box.right &&
            box.top < other.bottom &&
            other.top < box.bottom
          )
            clashes.push(
              `label ${index + 1} meets label ${index + offset + 2}`,
            );
        });
      });
      expect(clashes).toEqual([]);
    },
  );
});

describe("OrbitalMenu keyboard", () => {
  it("moves on the arrows, skipping a disabled item, and wraps", () => {
    const onSelect = jest.fn();
    renderThemed(bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })) }));
    press("Copy", "ArrowRight");
    press("Copy", "ArrowRight");
    press("Copy", "Enter");
    expect(onSelect).toHaveBeenLastCalledWith("cut");
    press("Copy", "ArrowRight");
    press("Copy", "Enter");
    expect(onSelect).toHaveBeenLastCalledWith("copy");
  });

  it.each([
    ["ArrowDown", "paste"],
    ["ArrowLeft", "cut"],
    ["ArrowUp", "cut"],
    ["End", "cut"],
  ])("moves on %s", (keyName, expected) => {
    const onSelect = jest.fn();
    renderThemed(bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })) }));
    press("Copy", keyName);
    press("Copy", "Enter");
    expect(onSelect).toHaveBeenLastCalledWith(expected);
  });

  it("goes back to the first item on Home", () => {
    const onSelect = jest.fn();
    renderThemed(bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })) }));
    press("Copy", "End");
    press("Copy", "Home");
    press("Copy", "Enter");
    expect(onSelect).toHaveBeenLastCalledWith("copy");
  });

  it("goes on into the second ring", () => {
    const onSelect = jest.fn();
    renderThemed(
      bar({
        items: many(RING_SIZE + 1).map((spec) => ({ ...spec, onSelect })),
      }),
    );
    Array.from({ length: RING_SIZE }).forEach(() => {
      press("Tool 1", "ArrowRight");
    });
    press("Tool 1", "Enter");
    expect(onSelect).toHaveBeenLastCalledWith(`tool-${RING_SIZE + 1}`);
  });

  it.each([" ", "Enter"])(
    "runs the focused item on %j and stays on screen",
    (keyName) => {
      const onSelect = jest.fn();
      renderThemed(
        bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })) }),
      );
      press("Copy", keyName);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith("copy");
      expect(screen.getByTestId("bar")).toBeTruthy();
    },
  );

  it("calls onDismiss once on Escape", () => {
    const onDismiss = jest.fn();
    renderThemed(bar({ onDismiss }));
    press("Copy", "Escape");
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("bar")).toBeTruthy();
  });

  it("does nothing on Escape without onDismiss", () => {
    renderThemed(bar());
    expect(() => {
      press("Copy", "Escape");
    }).not.toThrow();
  });

  it("does not take Tab", () => {
    const onDismiss = jest.fn();
    const onSelect = jest.fn();
    renderThemed(
      bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })), onDismiss }),
    );
    press("Copy", "Tab");
    expect(onDismiss).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("runs an item on a press", () => {
    const onSelect = jest.fn();
    renderThemed(bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })) }));
    fireEvent.press(item("Cut"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("cut");
  });
});

describe("OrbitalMenu screen reader actions", () => {
  it("runs the item on activate", () => {
    const onSelect = jest.fn();
    renderThemed(bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })) }));
    perform("Cut", "activate");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("cut");
  });

  it("moves to the next and the previous item", () => {
    const onSelect = jest.fn();
    renderThemed(bar({ items: ITEMS.map((spec) => ({ ...spec, onSelect })) }));
    perform("Copy", "increment");
    press("Copy", "Enter");
    expect(onSelect).toHaveBeenLastCalledWith("paste");
    perform("Copy", "decrement");
    press("Copy", "Enter");
    expect(onSelect).toHaveBeenLastCalledWith("copy");
  });

  it.each(["dismiss", "escape"])(
    "asks the app to dismiss on %s",
    (actionName) => {
      const onDismiss = jest.fn();
      renderThemed(bar({ onDismiss }));
      perform("Copy", actionName);
      expect(onDismiss).toHaveBeenCalledTimes(1);
    },
  );
});

type Scene = {
  readonly onDismiss: jest.Mock;
  readonly onIntent: jest.Mock;
  readonly onSelect: jest.Mock;
  readonly send: (
    intent: Pick<InputIntent, "intent" | "target"> & Partial<InputIntent>,
  ) => void;
};

function scene(options: Options = {}): Scene {
  const provider = createManualIntentProvider();
  const providers = [provider];
  const onIntent = jest.fn();
  const onSelect = jest.fn();
  const onDismiss = jest.fn();
  const { items = ITEMS, ...props } = options;
  renderThemed(
    <IntentScope onIntent={onIntent} providers={providers}>
      {bar({
        items: items.map((spec) => ({ ...spec, onSelect })),
        onDismiss,
        ...props,
      })}
    </IntentScope>,
  );
  return {
    onDismiss,
    onIntent,
    onSelect,
    send: ({ source = "voice", ...rest }) => {
      act(() => {
        provider.send({ source, ...rest });
      });
    },
  };
}

describe("OrbitalMenu intents", () => {
  it("moves on next and previous, then runs the focused item on activate", () => {
    const { onSelect, send } = scene();
    send({ intent: "next" });
    send({ intent: "next" });
    send({ intent: "previous" });
    send({ intent: "activate" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("paste");
    expect(screen.getByTestId("bar")).toBeTruthy();
  });

  it("runs the item a label names, in any ring, from any source", () => {
    const { onIntent, onSelect, send } = scene({ items: many(10) });
    send({ intent: "activate", source: "agent", target: "Tool 10" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("tool-10");
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "activate", source: "agent", target: "Tool 10" },
      "handled",
    );
  });

  it("matches a label the way a reader sees it", () => {
    const { onSelect, send } = scene();
    send({ intent: "activate", target: " C​u‍t. " });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("cut");
  });

  it("gives focus to the item that activate runs, as a key press does", () => {
    const focus = jest.spyOn(View.prototype, "focus");
    const { send } = scene();
    focus.mockClear();
    send({ intent: "activate", target: "Cut" });
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("asks the app to dismiss on dismiss, as Escape does", () => {
    const { onDismiss, send } = scene();
    send({ intent: "dismiss" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith();
    expect(screen.getByTestId("bar")).toBeTruthy();
  });

  it("ignores dismiss when the app gave no onDismiss", () => {
    const { onIntent, send } = scene({ onDismiss: undefined });
    send({ intent: "dismiss" });
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "dismiss", source: "voice" },
      "ignored",
    );
  });

  it.each([
    ["a disabled item", "Archive"],
    ["a label no item has", "Share"],
  ])("ignores %s", (_name, target) => {
    const { onIntent, onSelect, send } = scene();
    send({ intent: "activate", target });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "activate", source: "voice", target },
      "ignored",
    );
  });

  it("takes only dismiss when no item can run", () => {
    const { onDismiss, onIntent, send } = scene({
      items: [{ disabled: true, label: "Archive", value: "archive" }],
    });
    send({ intent: "next" });
    expect(onIntent).toHaveBeenLastCalledWith(
      { intent: "next", source: "voice" },
      "ignored",
    );
    send({ intent: "dismiss" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("OrbitalMenu danger items (A5)", () => {
  const DANGER: readonly OrbitalMenuItemProps[] = [
    { label: "Copy", value: "copy" },
    { label: "Delete", tone: "danger", value: "delete" },
    { label: "Archive", tone: "danger", value: "archive" },
  ];

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("runs a danger item at once on a press", () => {
    const { onSelect } = scene({ items: DANGER });
    fireEvent.press(item("Delete"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("delete");
  });

  it("runs nothing on the first activate, fills the item and says so", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    await flushMicrotasks();
    expect(onSelect).not.toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith("Delete. Activate again to confirm.");
    expect(styleOf(item("Delete")).backgroundColor).not.toBe(
      styleOf(item("Copy")).backgroundColor,
    );
  });

  it.each(["agent", "gesture", "voice"] as const)(
    "runs on a second activate from a %s",
    (source) => {
      const { onSelect, send } = scene({ items: DANGER });
      send({ intent: "activate", source, target: "Delete" });
      advanceTimers(4900);
      send({ intent: "activate", source, target: "Delete" });
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith("delete");
    },
  );

  it("asks again after five seconds", () => {
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    advanceTimers(5001);
    send({ intent: "activate", target: "Delete" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("does not count an activate on another item", () => {
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    send({ intent: "activate", target: "Archive" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each(["next", "previous"] as const)("starts over after a %s", (intent) => {
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Delete" });
    send({ intent });
    send({ intent: "activate", target: "Delete" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("never asks twice for a plain item", () => {
    const { onSelect, send } = scene({ items: DANGER });
    send({ intent: "activate", target: "Copy" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("copy");
  });
});

const glyphColorOf = (name: string): unknown =>
  styleOf(screen.getByText(name, { includeHiddenElements: true })).color;

describe("OrbitalMenu colours", () => {
  const GLYPHS: readonly OrbitalMenuItemProps[] = [
    {
      icon: <PackageText>copy-glyph</PackageText>,
      label: "Copy",
      value: "copy",
    },
    {
      icon: <PackageText>delete-glyph</PackageText>,
      label: "Delete",
      tone: "danger",
      value: "delete",
    },
    {
      icon: <PackageText>pen-glyph</PackageText>,
      label: "Pen",
      pressed: true,
      value: "pen",
    },
  ];

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("tints a danger glyph red, then to the destructive foreground while it waits", () => {
    const { send } = scene({ items: GLYPHS });
    expect(glyphColorOf("delete-glyph")).toBe(lightTheme.colors.destructive);
    expect(glyphColorOf("copy-glyph")).toBe(lightTheme.colors.foreground);
    send({ intent: "activate", target: "Delete" });
    expect(glyphColorOf("delete-glyph")).toBe(
      lightTheme.colors.destructiveForeground,
    );
    expect(glyphColorOf("copy-glyph")).toBe(lightTheme.colors.foreground);
    advanceTimers(5001);
    expect(glyphColorOf("delete-glyph")).toBe(lightTheme.colors.destructive);
  });

  it("fills a pressed toggle with the primary colours, not the destructive ones", () => {
    scene({ items: GLYPHS });
    expect(styleOf(item("Pen")).backgroundColor).toBe(
      lightTheme.colors.primary,
    );
    expect(glyphColorOf("pen-glyph")).toBe(lightTheme.colors.primaryForeground);
    expect(styleOf(item("Copy")).backgroundColor).toBe(
      lightTheme.colors.background,
    );
  });
});
