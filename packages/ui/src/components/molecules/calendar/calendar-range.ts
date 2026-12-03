import { dayNumber, sameDay } from "./calendar-dates";
import {
  type DateRange,
  type Matchers,
  matchesDate,
  withoutOpenRanges,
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
  /** Start a new range at the pressed day when the range is complete or has no start. */
  resetOnSelect?: boolean;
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

/**
 * The range after a press on a range that has both ends. A day before the
 * start moves the start, and a day after it moves the end. The start day and
 * the end day keep an edge of their own.
 */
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

/**
 * Whether a matcher names a day from `from` to `to`, both included. A
 * `{ from }` or `{ to }` alone names no range here, as in react-day-picker,
 * though it still disables its own day.
 */
function rangeHolds(from: Date, to: Date, matcher: Matchers | undefined) {
  const length = dayNumber(to) - dayNumber(from) + 1;
  const closed = withoutOpenRanges(matcher);
  return Array.from(
    { length },
    (_, offset) =>
      new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset),
  ).some((day) => matchesDate(day, closed));
}

/**
 * The range `resetOnSelect` starts: the pressed day alone. The one day of a
 * one-day range clears it unless `required` keeps it.
 */
function restart(
  { from, to }: DateRange,
  date: Date,
  required?: boolean,
): DateRange | undefined {
  const onlyDay =
    from !== undefined &&
    to !== undefined &&
    sameDay(from, to) &&
    sameDay(from, date);
  return onlyDay && required !== true
    ? undefined
    : { from: date, to: undefined };
}

/**
 * The range a press makes, before `min`, `max` and `excludeDisabled` look at
 * it. A range with an end and no start gives no selection, unless `required`
 * keeps one: then the press starts a range, as on an empty one.
 */
function followPress(
  { from, to }: DateRange,
  date: Date,
  rules: RangeRules,
): DateRange | undefined {
  if (from === undefined && (to === undefined || rules.required === true)) {
    return { from: date, to: (rules.min ?? 0) > 0 ? undefined : date };
  }
  if (from === undefined) {
    return undefined;
  }
  return to === undefined
    ? closeRange(from, date, rules)
    : moveEdge({ from, to }, date, rules);
}

/**
 * The range after a press on `date`, as react-day-picker made it. A press on
 * a complete range moves its start when the day comes before the start, and
 * its end when it comes after. A press on an open range closes it, and a
 * press on none starts one. With `resetOnSelect`, a press on a complete range
 * starts a new one at the pressed day. A range that breaks `min`, `max` or,
 * with `excludeDisabled`, holds a disabled day starts over from the pressed
 * day.
 */
export function pressRange(
  selected: DateRange | undefined,
  date: Date,
  rules: RangeRules,
): DateRange | undefined {
  const { from, to } = selected ?? {};
  if (
    rules.resetOnSelect === true &&
    (from === undefined || to !== undefined)
  ) {
    return restart({ from, to }, date, rules.required);
  }
  const range = withinLimits(
    followPress({ from, to }, date, rules),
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
