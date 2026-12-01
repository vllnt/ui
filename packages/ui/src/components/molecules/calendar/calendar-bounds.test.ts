import { describe, expect, it } from "vitest";

import {
  boundedMonth,
  type InitialMonthProps,
  initialMonths,
  type MonthBounds,
  monthBounds,
} from "./calendar-bounds";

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

const TODAY = new Date(2026, 10, 26);

describe("initialMonths", () => {
  const cases: {
    expected: Date;
    months?: number;
    name: string;
    props: InitialMonthProps;
  }[] = [
    {
      expected: new Date(2026, 10, 1),
      name: "this month when nothing names one",
      props: {},
    },
    {
      expected: new Date(2020, 4, 1),
      months: 2,
      name: "the month before the last one when today is after the end bound and two months show",
      props: { endMonth: new Date(2020, 5, 1) },
    },
    {
      expected: new Date(2028, 0, 1),
      name: "the first month when today is before the start bound",
      props: { startMonth: new Date(2028, 0, 1) },
    },
    {
      expected: new Date(2020, 5, 1),
      name: "the month of toDate when today is after it",
      props: { toDate: new Date(2020, 5, 10) },
    },
    {
      expected: new Date(2024, 2, 1),
      name: "the month of fromDate when today is before it",
      props: { fromDate: new Date(2024, 2, 10), today: new Date(2020, 0, 1) },
    },
    {
      expected: new Date(2026, 2, 1),
      name: "the defaultMonth, before a selection",
      props: {
        defaultMonth: new Date(2026, 2, 5),
        selected: new Date(2026, 8, 1),
      },
    },
    {
      expected: new Date(2026, 8, 1),
      name: "the month of a single selection",
      props: { selected: new Date(2026, 8, 1) },
    },
    {
      expected: new Date(2026, 2, 1),
      name: "the month of the earliest date of a multiple selection",
      props: { selected: [new Date(2026, 6, 1), new Date(2026, 2, 1)] },
    },
    {
      expected: new Date(2026, 2, 1),
      name: "the month of the earliest valid date of a multiple selection",
      props: {
        selected: [
          new Date("nope"),
          new Date(2026, 6, 1),
          new Date(2026, 2, 1),
        ],
      },
    },
    {
      expected: new Date(2026, 10, 1),
      name: "this month when a selection of dates is empty",
      props: { selected: [] },
    },
    {
      expected: new Date(2026, 7, 1),
      name: "the month of the earlier end of a range that runs backwards",
      props: {
        selected: { from: new Date(2026, 8, 1), to: new Date(2026, 7, 1) },
      },
    },
    {
      expected: new Date(2026, 7, 1),
      name: "the month of the start of a range",
      props: {
        selected: { from: new Date(2026, 7, 1), to: new Date(2026, 8, 1) },
      },
    },
    {
      expected: new Date(2026, 8, 1),
      name: "the month of the end of a range with no start",
      props: { selected: { from: undefined, to: new Date(2026, 8, 1) } },
    },
    {
      expected: new Date(2026, 10, 1),
      name: "this month when the defaultMonth is not a date and nothing is selected",
      props: { defaultMonth: new Date("nope") },
    },
    {
      expected: new Date(2026, 11, 1),
      name: "the last month when a selection is after it",
      props: {
        endMonth: new Date(2026, 11, 1),
        selected: new Date(2027, 5, 1),
      },
    },
    {
      expected: new Date(2021, 5, 1),
      name: "the month of today as the prop gives it",
      props: { today: new Date(2021, 5, 9) },
    },
  ];

  it.each(cases)("opens on $name", ({ expected, months = 1, props }) => {
    expect(
      initialMonths({ today: TODAY, ...props }, months).defaultMonth,
    ).toEqual(expected);
  });

  it("holds a controlled month inside the bounds, and leaves none as none", () => {
    const props = { endMonth: new Date(2026, 11, 1), today: TODAY };
    expect(
      initialMonths({ ...props, month: new Date(2027, 5, 1) }, 1).month,
    ).toEqual(new Date(2026, 11, 1));
    expect(initialMonths(props, 1).month).toBeUndefined();
  });
});
