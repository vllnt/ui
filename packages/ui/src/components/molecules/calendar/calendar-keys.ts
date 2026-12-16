import { dayNumber } from "./calendar-dates";

type Unit = "day" | "month" | "week" | "year";

/** The unit a key moves by on its own, and with Shift. */
const KEY_UNITS: ReadonlyMap<string, readonly [Unit, Unit]> = new Map([
  ["ArrowDown", ["week", "year"]],
  ["ArrowLeft", ["day", "month"]],
  ["ArrowRight", ["day", "month"]],
  ["ArrowUp", ["week", "year"]],
  ["PageDown", ["month", "year"]],
  ["PageUp", ["month", "year"]],
]);

/** The most times a key steps over blocked days before it gives up. */
const MAX_ATTEMPTS = 365;

/** What a key move needs to know about the days it may land on. */
export type KeyRules = {
  /** The earliest day a key reaches. */
  first?: Date;
  /** Days a key steps over, or stops before when it moves to a week edge. */
  isBlocked: (date: Date) => boolean;
  /** The latest day a key reaches. */
  last?: Date;
};

type Search = KeyRules & {
  direction: -1 | 1;
  unit: Unit;
};

/** `date` moved by whole months, ending on the last day of a shorter month. */
function addMonths(date: Date, months: number) {
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  return new Date(
    first.getFullYear(),
    first.getMonth(),
    Math.min(date.getDate(), last.getDate()),
  );
}

function moved(date: Date, { direction, unit }: Search) {
  if (unit === "month" || unit === "year") {
    return addMonths(date, direction * (unit === "year" ? 12 : 1));
  }
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + direction * (unit === "week" ? 7 : 1),
  );
}

function clamped(date: Date, { first, last }: KeyRules) {
  if (first && dayNumber(date) < dayNumber(first)) {
    return first;
  }
  return last && dayNumber(date) > dayNumber(last) ? last : date;
}

/** The first day a repeated step reaches that no rule blocks, as react-day-picker finds it. */
function stepOver(from: Date, search: Search, attempt = 0): Date | undefined {
  const next = clamped(moved(from, search), search);
  if (!search.isBlocked(next)) {
    return next;
  }
  return attempt < MAX_ATTEMPTS
    ? stepOver(next, search, attempt + 1)
    : undefined;
}

/** A key pressed on `from`, and the day the calendar reaches for it by itself. */
export type KeyMove = {
  event?: Event;
  from: Date;
  reached: Date;
};

/**
 * Where react-day-picker puts focus for a key. A key that is not a move gets
 * the day the calendar reached back. Undefined means focus stays.
 *
 * Arrow keys step by a day or a week, Shift by a month or a year, Page Up
 * and Page Down by a month, Shift by a year. A blocking rule makes the step
 * repeat. Home and End stay put when a rule blocks the edge of the week.
 */
export function keyTarget(
  { event, from, reached }: KeyMove,
  rules: KeyRules,
): Date | undefined {
  if (!(event instanceof KeyboardEvent)) {
    return reached;
  }
  const units = KEY_UNITS.get(event.key);
  if (units) {
    return stepOver(from, {
      ...rules,
      direction: dayNumber(reached) < dayNumber(from) ? -1 : 1,
      unit: units[event.shiftKey ? 1 : 0],
    });
  }
  const edge = event.key === "Home" || event.key === "End";
  return edge && rules.isBlocked(reached) ? undefined : reached;
}
