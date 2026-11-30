import { dayNumber, sameDay } from "./calendar-dates";
import {
  type DateRange,
  type Matchers,
  matchesDate,
} from "./calendar-matchers";

/** What decides the range a press makes. `min` and `max` count nights. */
export type RangeRules = {
  /** The matchers `excludeDisabled` checks a range against. */
  disabled?: Matchers;
  /** Start over when a range holds a day `disabled` names. */
  excludeDisabled?: boolean;
  /** The most nights a range spans. */
  max?: number;
  /** The fewest nights a range spans. */
  min?: number;
  /** Keep a day in the range. */
  required?: boolean;
};

const isBefore = (first: Date, second: Date) =>
  dayNumber(first) < dayNumber(second);

/** The range after a press on a range with a start and no end. */
function closeRange(
  from: Date,
  date: Date,
  { min = 0, required }: RangeRules,
): DateRange | undefined {
  if (sameDay(from, date)) {
    if (min === 0) {
      return { from, to: date };
    }
    return required === true ? { from, to: undefined } : undefined;
  }
  return isBefore(date, from) ? { from: date, to: from } : { from, to: date };
}

/** The range after a press on a range that has both ends: the press moves an edge. */
function moveEdge(
  { from, to }: { from: Date; to: Date },
  date: Date,
  { min = 0, required }: RangeRules,
): DateRange | undefined {
  const end = min > 0 ? undefined : date;
  if (sameDay(from, date) && sameDay(to, date)) {
    return required === true ? { from, to } : undefined;
  }
  if (sameDay(from, date)) {
    return { from, to: end };
  }
  if (sameDay(to, date)) {
    return { from: date, to: end };
  }
  return isBefore(date, from) ? { from: date, to } : { from, to: date };
}

/** A range over `max` nights or under `min` nights starts over from the pressed day. */
function withinLimits(
  range: DateRange | undefined,
  date: Date,
  { max = 0, min = 0 }: RangeRules,
): DateRange | undefined {
  if (range?.from === undefined || range.to === undefined) {
    return range;
  }
  const nights = dayNumber(range.to) - dayNumber(range.from);
  const outside = (max > 0 && nights > max) || (min > 1 && nights < min);
  return outside ? { from: date, to: undefined } : range;
}

/** Whether a matcher names a day from `from` to `to`, both included. */
function rangeHolds(from: Date, to: Date, matcher: Matchers | undefined) {
  const length = dayNumber(to) - dayNumber(from) + 1;
  return Array.from(
    { length },
    (_, offset) =>
      new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset),
  ).some((day) => matchesDate(day, matcher));
}

/**
 * The range after a press on `date`, as react-day-picker made it: a press
 * moves the nearest edge of a complete range, closes an open one, or starts
 * one. A range that breaks `min`, `max` or, with `excludeDisabled`, holds a
 * disabled day starts over from the pressed day.
 */
export function pressRange(
  selected: DateRange | undefined,
  date: Date,
  rules: RangeRules,
): DateRange | undefined {
  const { from, to } = selected ?? {};
  if (from === undefined && to === undefined) {
    return { from: date, to: (rules.min ?? 0) > 0 ? undefined : date };
  }
  if (from === undefined) {
    return undefined;
  }
  const range = withinLimits(
    to === undefined
      ? closeRange(from, date, rules)
      : moveEdge({ from, to }, date, rules),
    date,
    rules,
  );
  const holdsDisabled =
    rules.excludeDisabled === true &&
    range?.from !== undefined &&
    range.to !== undefined &&
    rangeHolds(range.from, range.to, rules.disabled);
  return holdsDisabled ? { from: date, to: undefined } : range;
}
