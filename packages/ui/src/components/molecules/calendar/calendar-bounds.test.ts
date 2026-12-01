import { describe, expect, it } from "vitest";

import { boundedMonth, type MonthBounds, monthBounds } from "./calendar-bounds";

const bounds: MonthBounds = monthBounds({
  endMonth: new Date(2026, 11, 1),
  startMonth: new Date(2024, 2, 1),
});

describe("boundedMonth", () => {
  it.each([
    {
      expected: new Date(2026, 5, 1),
      month: new Date(2026, 5, 20),
      months: 1,
      name: "inside the bounds",
    },
    {
      expected: new Date(2026, 11, 1),
      month: new Date(2027, 5, 1),
      months: 1,
      name: "after the last month",
    },
    {
      expected: new Date(2024, 2, 1),
      month: new Date(2020, 0, 1),
      months: 1,
      name: "before the first month",
    },
    {
      expected: new Date(2026, 10, 1),
      month: new Date(2026, 11, 9),
      months: 2,
      name: "in the last month, with two months",
    },
    {
      expected: new Date(2024, 2, 1),
      month: new Date(2024, 2, 9),
      months: 2,
      name: "in the first month, with two months",
    },
  ])(
    "turns a month $name into the first month the bounds and the months shown allow",
    ({ expected, month, months }) => {
      expect(boundedMonth(month, bounds, months)).toEqual(expected);
    },
  );

  it("leaves no month as none, so the calendar picks its own", () => {
    expect(boundedMonth(undefined, bounds, 1)).toBeUndefined();
  });

  it("leaves a month alone when nothing bounds it", () => {
    expect(boundedMonth(new Date(2090, 4, 9), {}, 3)).toEqual(
      new Date(2090, 4, 1),
    );
  });

  it("starts at the first month when the bounds leave room for fewer months than shown", () => {
    const narrow = monthBounds({
      endMonth: new Date(2026, 3, 1),
      startMonth: new Date(2026, 3, 1),
    });
    expect(boundedMonth(new Date(2026, 3, 1), narrow, 3)).toEqual(
      new Date(2026, 3, 1),
    );
  });
});
