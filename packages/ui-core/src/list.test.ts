import { describe, expect, it } from "vitest";

import {
  keyByOccurrence,
  rovingTarget,
  type RovingTargetOptions,
} from "./list";
import { intentKeys } from "./spatial";

const all = [true, true, true];

const target = (
  options: Pick<RovingTargetOptions, "current" | "enabled" | "key"> &
    Partial<RovingTargetOptions>,
): number | undefined => rovingTarget({ loop: false, ...options });

describe("keyByOccurrence", () => {
  it("keeps every key unique when items repeat", () => {
    const keyed = keyByOccurrence(["a", "b", "a", "a", "b"], (text) => text);
    expect(keyed.map(({ key }) => key)).toEqual([
      "a-0",
      "b-0",
      "a-1",
      "a-2",
      "b-1",
    ]);
    expect(new Set(keyed.map(({ key }) => key)).size).toBe(5);
  });

  it("keeps the key of an equal item when others change around it", () => {
    const before = keyByOccurrence(["x", "y", "x"], (text) => text);
    const after = keyByOccurrence(["z", "x", "y", "x"], (text) => text);
    expect(after.map(({ key }) => key)).toEqual(["z-0", "x-0", "y-0", "x-1"]);
    expect(before.at(2)?.key).toBe(after.at(3)?.key);
  });

  it("does not collide when an identity already ends in a number", () => {
    const keyed = keyByOccurrence(["a", "a-1", "a"], (text) => text);
    expect(new Set(keyed.map(({ key }) => key)).size).toBe(3);
  });

  it("treats items as equal by identity text, not by object reference", () => {
    const keyed = keyByOccurrence(
      [{ label: "Tax" }, { label: "Tax" }],
      (line) => line.label,
    );
    expect(keyed.map(({ key }) => key)).toEqual(["Tax-0", "Tax-1"]);
  });

  it("returns the original items and an empty list for no items", () => {
    const first = { id: 1 };
    expect(keyByOccurrence([first], () => "same").at(0)?.item).toBe(first);
    expect(keyByOccurrence([], () => "same")).toEqual([]);
  });
});

describe("rovingTarget arrows", () => {
  it("moves with the arrow keys of either axis when the axis is not restricted", () => {
    expect(target({ current: 0, enabled: all, key: "ArrowRight" })).toBe(1);
    expect(target({ current: 0, enabled: all, key: "ArrowDown" })).toBe(1);
    expect(target({ current: 2, enabled: all, key: "ArrowLeft" })).toBe(1);
    expect(target({ current: 2, enabled: all, key: "ArrowUp" })).toBe(1);
  });

  it.each([
    { current: 0, expected: 1, key: "ArrowRight", orientation: "horizontal" },
    { current: 1, expected: 0, key: "ArrowLeft", orientation: "horizontal" },
    {
      current: 0,
      expected: undefined,
      key: "ArrowDown",
      orientation: "horizontal",
    },
    {
      current: 1,
      expected: undefined,
      key: "ArrowUp",
      orientation: "horizontal",
    },
    { current: 0, expected: 1, key: "ArrowDown", orientation: "vertical" },
    { current: 1, expected: 0, key: "ArrowUp", orientation: "vertical" },
    {
      current: 0,
      expected: undefined,
      key: "ArrowRight",
      orientation: "vertical",
    },
    {
      current: 1,
      expected: undefined,
      key: "ArrowLeft",
      orientation: "vertical",
    },
  ] as const)(
    "on the $orientation axis, $key from item $current lands on $expected",
    ({ current, expected, key, orientation }) => {
      expect(target({ current, enabled: all, key, orientation })).toBe(
        expected,
      );
    },
  );

  it("wraps at the ends only when looping", () => {
    expect(
      target({ current: 2, enabled: all, key: "ArrowRight", loop: true }),
    ).toBe(0);
    expect(
      target({ current: 0, enabled: all, key: "ArrowLeft", loop: true }),
    ).toBe(2);
    expect(target({ current: 2, enabled: all, key: "ArrowRight" })).toBe(2);
    expect(target({ current: 0, enabled: all, key: "ArrowLeft" })).toBe(0);
  });

  it("skips disabled items, also across the wrap", () => {
    const enabled = [true, false, true, false];
    expect(target({ current: 0, enabled, key: "ArrowRight" })).toBe(2);
    expect(target({ current: 2, enabled, key: "ArrowRight" })).toBe(2);
    expect(target({ current: 2, enabled, key: "ArrowRight", loop: true })).toBe(
      0,
    );
  });

  it("lets focus leave a disabled item that currently holds it", () => {
    const enabled = [true, false, true];
    expect(target({ current: 1, enabled, key: "ArrowRight" })).toBe(2);
    expect(target({ current: 1, enabled, key: "ArrowLeft" })).toBe(0);
  });

  it("stays on a lone enabled item", () => {
    expect(
      target({
        current: 0,
        enabled: [true, false],
        key: "ArrowRight",
        loop: true,
      }),
    ).toBe(0);
  });
});

describe("rovingTarget result", () => {
  it.each([
    { current: 2, expected: 2, key: "ArrowRight" },
    { current: 0, expected: 0, key: "ArrowLeft" },
    { current: 0, expected: 0, key: "Home" },
    { current: 2, expected: 2, key: "End" },
    { current: 1, expected: undefined, key: "a" },
    { current: 1, expected: undefined, key: "Enter" },
    { current: 1, expected: undefined, key: "PageDown" },
  ])(
    "$key on item $current gives $expected: the item that keeps focus when the key applies, undefined when it does not",
    ({ current, expected, key }) => {
      expect(target({ current, enabled: all, key })).toBe(expected);
    },
  );

  it("stays for an arrow of the axis and ignores an arrow of the other axis", () => {
    const horizontal = { enabled: all, orientation: "horizontal" } as const;
    expect(target({ ...horizontal, current: 2, key: "ArrowRight" })).toBe(2);
    expect(
      target({ ...horizontal, current: 2, key: "ArrowDown" }),
    ).toBeUndefined();
  });
});

describe("rovingTarget Home, End and paging", () => {
  it("jumps to the first and last enabled item with Home and End", () => {
    const enabled = [false, true, true, false];
    expect(target({ current: 2, enabled, key: "Home" })).toBe(1);
    expect(target({ current: 1, enabled, key: "End" })).toBe(2);
    expect(target({ current: 1, enabled, key: "Home" })).toBe(1);
    expect(target({ current: 2, enabled, key: "End" })).toBe(2);
  });

  it.each([
    { current: 0, end: 2, home: 1 },
    { current: 3, end: 2, home: 1 },
  ])(
    "leaves a disabled focused item $current for the first and last enabled item",
    ({ current, end, home }) => {
      const enabled = [false, true, true, false];
      expect(target({ current, enabled, key: "Home" })).toBe(home);
      expect(target({ current, enabled, key: "End" })).toBe(end);
    },
  );

  it("stays when no item is enabled", () => {
    const enabled = [false, false];
    expect(target({ current: 1, enabled, key: "Home", loop: true })).toBe(1);
    expect(target({ current: 1, enabled, key: "End", loop: true })).toBe(1);
  });

  it("ignores PageUp and PageDown unless a page step is given", () => {
    expect(
      target({ current: 1, enabled: all, key: "PageDown" }),
    ).toBeUndefined();
    expect(target({ current: 1, enabled: all, key: "PageUp" })).toBeUndefined();
  });

  it("skips a page step of enabled items and stops at the ends instead of wrapping", () => {
    const enabled = [true, true, false, true, true, true];
    const paged = { enabled, loop: true, pageStep: 2 };
    expect(target({ ...paged, current: 0, key: "PageDown" })).toBe(3);
    expect(target({ ...paged, current: 3, key: "PageDown" })).toBe(5);
    expect(target({ ...paged, current: 5, key: "PageDown" })).toBe(5);
    expect(target({ ...paged, current: 5, key: "PageUp" })).toBe(3);
    expect(target({ ...paged, current: 1, key: "PageUp" })).toBe(0);
    expect(target({ ...paged, current: 0, key: "PageUp" })).toBe(0);
  });
});

describe("rovingTarget pageStep", () => {
  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "throws for a page step of %s, whatever the key",
    (pageStep) => {
      expect(() =>
        target({ current: 0, enabled: all, key: "ArrowRight", pageStep }),
      ).toThrow(
        new RangeError(
          `rovingTarget pageStep is ${String(pageStep)}; use a positive integer.`,
        ),
      );
    },
  );

  it.each([1, 2, 10])("accepts a page step of %s", (pageStep) => {
    expect(() =>
      target({ current: 0, enabled: all, key: "PageDown", pageStep }),
    ).not.toThrow();
  });
});

describe("rovingTarget input", () => {
  it.each([-1, 3, 1.5, Number.NaN])(
    "does nothing when the focused index is %s",
    (current) => {
      expect(
        target({ current, enabled: all, key: "ArrowRight", loop: true }),
      ).toBeUndefined();
    },
  );

  it("does nothing for an empty list", () => {
    expect(
      target({ current: 0, enabled: [], key: "ArrowRight", loop: true }),
    ).toBeUndefined();
  });
});

const moves = (key: string): -1 | 0 | 1 => {
  const moved = target({ current: 1, enabled: all, key });
  if (moved === 2) return 1;
  if (moved === 0) return -1;
  return 0;
};

describe("rovingTarget and the input intents", () => {
  it.each(intentKeys.next)(
    "%s moves to the next item, as the next intent",
    (key) => {
      expect(moves(key)).toBe(1);
    },
  );

  it.each(intentKeys.previous)(
    "%s moves to the previous item, as the previous intent",
    (key) => {
      expect(moves(key)).toBe(-1);
    },
  );

  it("moves on no arrow key that the next and previous intents leave out", () => {
    const intentKeyList: readonly string[] = [
      ...intentKeys.next,
      ...intentKeys.previous,
    ];
    const arrowKeys = ["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp"];
    expect(arrowKeys.filter((key) => moves(key) !== 0).sort()).toEqual(
      intentKeyList.filter((key) => arrowKeys.includes(key)).sort(),
    );
    expect(
      [...intentKeys.activate, ...intentKeys.dismiss].filter(
        (key) => moves(key) !== 0,
      ),
    ).toEqual([]);
  });
});
