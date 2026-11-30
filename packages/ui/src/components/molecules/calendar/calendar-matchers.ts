import { dayNumber, isValidDate, sameDay } from "./calendar-dates";

/** A date, or nothing yet. */
type MaybeDate = Date | undefined;

/**
 * A start and an end date. `to` stays empty while the range is open. `from`
 * is a required key, and `to` takes an explicit `undefined`, as in
 * react-day-picker, so its `DateRange` and a `setState` typed with it fit.
 */
export type DateRange = { from: MaybeDate; to?: MaybeDate };

/** Every date before `before`. */
export type DateBefore = { before: Date };

/** Every date after `after`. */
export type DateAfter = { after: Date };

/**
 * The dates between two: after `after` and before `before`, both left out.
 * When `before` comes first, every date outside them.
 */
export type DateInterval = { after: Date; before: Date };

/** Every date on these weekdays, 0 for Sunday. */
export type DayOfWeek = { dayOfWeek: number | readonly number[] };

/**
 * Says which dates a prop like `disabled` or `hidden` means: `true` for all,
 * a date, a list of dates, a `{ from, to }` range, `{ before }`, `{ after }`,
 * `{ after, before }`, `{ dayOfWeek }`, or a function that returns `true`
 * for them.
 */
export type Matcher =
  | ((date: Date) => boolean)
  | boolean
  | Date
  | DateAfter
  | DateBefore
  | DateInterval
  | DateRange
  | DayOfWeek
  | readonly Date[];

/** One matcher, or a list of them. */
export type Matchers = Matcher | readonly Matcher[];

function matchesRange(date: Date, from: unknown, to: unknown): boolean {
  if (isValidDate(from) && isValidDate(to)) {
    const [start, end] =
      dayNumber(from) <= dayNumber(to) ? [from, to] : [to, from];
    return (
      dayNumber(date) >= dayNumber(start) && dayNumber(date) <= dayNumber(end)
    );
  }
  const only = isValidDate(to) ? to : from;
  return isValidDate(only) && sameDay(date, only);
}

function matchesInterval(date: Date, before: Date, after: Date): boolean {
  const isBefore = dayNumber(date) < dayNumber(before);
  const isAfter = dayNumber(date) > dayNumber(after);
  return dayNumber(before) > dayNumber(after)
    ? isAfter && isBefore
    : isBefore || isAfter;
}

function matchesWeekday(date: Date, weekdays: unknown): boolean {
  return Array.isArray(weekdays)
    ? weekdays.includes(date.getDay())
    : weekdays === date.getDay();
}

/** Reads one field of an object the caller built, whatever its type says. */
const field = (matcher: object, key: string): unknown =>
  Reflect.get(matcher, key);

function matchesObject(date: Date, matcher: object): boolean {
  if ("dayOfWeek" in matcher) {
    return matchesWeekday(date, matcher.dayOfWeek);
  }
  const before = field(matcher, "before");
  const after = field(matcher, "after");
  if (isValidDate(before) && isValidDate(after)) {
    return matchesInterval(date, before, after);
  }
  if (isValidDate(after)) {
    return dayNumber(date) > dayNumber(after);
  }
  if (isValidDate(before)) {
    return dayNumber(date) < dayNumber(before);
  }
  return matchesRange(date, field(matcher, "from"), field(matcher, "to"));
}

/** Whether a matcher is a `{ from }` or a `{ to }` without the other end. */
function isOpenRange(matcher: unknown): boolean {
  if (
    typeof matcher !== "object" ||
    matcher === null ||
    Array.isArray(matcher) ||
    isValidDate(matcher)
  ) {
    return false;
  }
  const named = "from" in matcher || "to" in matcher;
  return (
    named &&
    !(isValidDate(field(matcher, "from")) && isValidDate(field(matcher, "to")))
  );
}

/**
 * The matcher without its `{ from }` and `{ to }` that have no other end.
 * Each names one day, but no range, which `excludeDisabled` needs, as in
 * react-day-picker.
 */
export function withoutOpenRanges(matcher: unknown): unknown {
  if (Array.isArray(matcher)) {
    return matcher.filter((item: unknown) => !isOpenRange(item));
  }
  return isOpenRange(matcher) ? undefined : matcher;
}

/**
 * Whether a date is one a matcher names. It compares calendar days, not
 * clock times, and a shape it does not know matches nothing, so a prop from
 * untyped code never throws.
 */
export function matchesDate(date: Date, matcher: unknown): boolean {
  if (typeof matcher === "boolean") {
    return matcher;
  }
  if (typeof matcher === "function") {
    return Boolean(Reflect.apply(matcher, undefined, [date]));
  }
  if (Array.isArray(matcher)) {
    return matcher.some((item: unknown) => matchesDate(date, item));
  }
  if (isValidDate(matcher)) {
    return sameDay(date, matcher);
  }
  return typeof matcher === "object" && matcher !== null
    ? matchesObject(date, matcher)
    : false;
}
