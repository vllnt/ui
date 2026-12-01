import { describe, expect, it } from "vitest";

import { weekNumber } from "./calendar-weeks";

/** Week numbers as date-fns' `getWeek` gives them, for the same rules. */
const CASES = [
  { date: [2026, 11, 1], expected: 45, first: 1, start: 0 },
  { date: [2026, 11, 8], expected: 46, first: 1, start: 0 },
  { date: [2026, 12, 27], expected: 1, first: 1, start: 0 },
  { date: [2027, 1, 1], expected: 1, first: 1, start: 0 },
  { date: [2027, 1, 3], expected: 2, first: 1, start: 0 },
  { date: [2026, 10, 26], expected: 44, first: 4, start: 1 },
  { date: [2026, 12, 28], expected: 53, first: 4, start: 1 },
  { date: [2027, 1, 4], expected: 1, first: 4, start: 1 },
  { date: [2025, 12, 29], expected: 1, first: 4, start: 1 },
  { date: [2024, 12, 30], expected: 1, first: 4, start: 1 },
  { date: [2021, 1, 3], expected: 53, first: 4, start: 1 },
  { date: [2020, 12, 28], expected: 53, first: 4, start: 1 },
  { date: [2023, 1, 1], expected: 1, first: 1, start: 1 },
  { date: [2022, 12, 31], expected: 1, first: 1, start: 6 },
] as const;

describe("weekNumber", () => {
  it.each(CASES)(
    "numbers $date with weeks from day $start and week 1 holding January $first",
    ({ date: [year, month, day], expected, first, start }) => {
      expect(
        weekNumber(new Date(year, month - 1, day), {
          firstWeekContainsDate: first,
          weekStartsOn: start,
        }),
      ).toBe(expected);
    },
  );
});
