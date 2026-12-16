import { describe, expect, it } from "vitest";

import type { Matchers } from "./calendar-matchers";
import { pressRange } from "./calendar-range";

const nov = (date: number) => new Date(2026, 10, date);

describe("pressRange on an open range", () => {
  it.each([
    ["is left out", undefined, undefined],
    ["keeps the start open", true, { from: nov(10), to: undefined }],
  ])(
    "gives a selection that %s when its start is pressed and min asks for nights",
    (_name, required, expected) => {
      const range = pressRange({ from: nov(10) }, nov(10), {
        min: 2,
        required,
      });
      expect(range).toStrictEqual(expected);
    },
  );

  it("closes it on its start when min asks for no nights", () => {
    expect(pressRange({ from: nov(10) }, nov(10), {})).toStrictEqual({
      from: nov(10),
      to: nov(10),
    });
  });
});

describe("pressRange on a complete range when min asks for nights", () => {
  it.each([
    ["start", 10, { from: nov(10), to: undefined }],
    ["end", 14, { from: nov(14), to: undefined }],
  ])(
    "starts an open range from the %s that is pressed",
    (_edge, pressed, expected) => {
      const range = pressRange({ from: nov(10), to: nov(14) }, nov(pressed), {
        min: 2,
      });
      expect(range).toStrictEqual(expected);
    },
  );
});

describe("pressRange on a range with only an end", () => {
  it("gives no selection, as react-day-picker does", () => {
    const range = pressRange({ from: undefined, to: nov(14) }, nov(10), {});
    expect(range).toBeUndefined();
  });

  it("starts a range when required, as it does on an empty one", () => {
    const only = { from: undefined, to: nov(14) };
    expect(pressRange(only, nov(10), { required: true })).toStrictEqual({
      from: nov(10),
      to: nov(10),
    });
    expect(pressRange(only, nov(16), { required: true })).toStrictEqual({
      from: nov(16),
      to: nov(16),
    });
    expect(pressRange(only, nov(10), { min: 2, required: true })).toStrictEqual(
      { from: nov(10), to: undefined },
    );
  });

  it("starts as an empty range when both ends are undefined", () => {
    const range = pressRange({ from: undefined, to: undefined }, nov(10), {});
    expect(range).toStrictEqual({ from: nov(10), to: nov(10) });
  });
});

describe("pressRange with excludeDisabled", () => {
  const press = (disabled: Matchers) =>
    pressRange({ from: nov(10) }, nov(14), { disabled, excludeDisabled: true });
  const reset = { from: nov(14), to: undefined };
  const kept = { from: nov(10), to: nov(14) };

  it.each([
    ["a date", nov(12)],
    ["a range with both ends", { from: nov(12), to: nov(13) }],
    ["a weekday", { dayOfWeek: nov(12).getDay() }],
    ["a function", (date: Date) => date.getDate() === 12],
    ["a list that holds a date", [nov(13), nov(20)]],
  ])("starts over when the range holds %s", (_name, disabled) => {
    expect(press(disabled)).toStrictEqual(reset);
  });

  it.each([
    ["a range with only a start", { from: nov(12) }],
    ["a range with only an end", { from: undefined, to: nov(12) }],
    ["a date outside the range", nov(20)],
  ])("keeps the range for %s", (_name, disabled) => {
    expect(press(disabled)).toEqual(kept);
  });

  it("checks the other matchers of a list that holds a range with only a start", () => {
    expect(press([{ from: nov(12) }, nov(13)])).toStrictEqual(reset);
    expect(press([{ from: nov(12) }, nov(20)])).toEqual(kept);
  });
});
