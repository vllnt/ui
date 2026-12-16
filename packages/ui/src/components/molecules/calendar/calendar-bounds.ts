import { dayNumber, isValidDate, todayOf } from "./calendar-dates";
import type { Selection } from "./calendar-selection";

/** How a month's caption shows the month and year: as a label, or with a select for the month, the year, or both. */
export type CaptionLayout =
  | "dropdown"
  | "dropdown-months"
  | "dropdown-years"
  | "label";

/** The props that say which months a calendar can show. */
export type MonthBoundProps = {
  /** How the caption shows the month and year. A year select with no bounds given offers the last 100 years, up to the end of this year. */
  captionLayout?: CaptionLayout;
  /** The last month to show. Wins over `toMonth` and `toYear`. */
  endMonth?: Date;
  /** The first month to show, when you give no `startMonth`. Wins over `fromYear`. */
  fromMonth?: Date;
  /** The first year to show, from its January, when you give no month. */
  fromYear?: number;
  /** The first month to show. */
  startMonth?: Date;
  /** The last month to show, when you give no `endMonth`. Wins over `toYear`. */
  toMonth?: Date;
  /** The last year to show, to its December, when you give no month. */
  toYear?: number;
};

/** The first and last day of the months a calendar can show. */
export type MonthBounds = { first?: Date; last?: Date };

/** Years a year select reaches back when you give no first month. */
const YEARS_BACK = 100;

const firstOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

const lastOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0);

/** The first month a year select reaches when no bound says: 100 years back. */
function defaultStart(today: Date, yearSelect: boolean) {
  return yearSelect
    ? new Date(today.getFullYear() - YEARS_BACK, 0, 1)
    : undefined;
}

/** The last month a year select reaches when no bound says: this year's December. */
function defaultEnd(today: Date, yearSelect: boolean) {
  return yearSelect ? new Date(today.getFullYear(), 11, 1) : undefined;
}

/** The first and last day of the months the bound props allow. */
export function monthBounds({
  captionLayout,
  endMonth,
  fromMonth,
  fromYear,
  startMonth,
  today,
  toMonth,
  toYear,
}: MonthBoundProps & { today?: Date }): MonthBounds {
  const now = isValidDate(today) ? today : new Date();
  const yearSelect =
    captionLayout === "dropdown" || captionLayout === "dropdown-years";
  const start =
    [startMonth, fromMonth].find(isValidDate) ??
    (fromYear === undefined
      ? defaultStart(now, yearSelect)
      : new Date(fromYear, 0, 1));
  const end =
    [endMonth, toMonth].find(isValidDate) ??
    (toYear === undefined
      ? defaultEnd(now, yearSelect)
      : new Date(toYear, 11, 1));
  return {
    first: start ? firstOfMonth(start) : undefined,
    last: end ? lastOfMonth(end) : undefined,
  };
}

const monthNumber = (date: Date) => date.getFullYear() * 12 + date.getMonth();

/**
 * The first month a calendar shows, kept inside the bounds as
 * react-day-picker's `getInitialMonth` does: a last month with no room for all
 * `months` pulls it back, then a first month after it pushes it forward. No
 * month stays none, and the calendar picks its own.
 */
export function boundedMonth(
  month: Date | undefined,
  { first, last }: MonthBounds,
  months: number,
): Date | undefined {
  if (!isValidDate(month)) {
    return month;
  }
  const pulled =
    last !== undefined && monthNumber(last) - monthNumber(month) < months - 1
      ? new Date(last.getFullYear(), last.getMonth() - (months - 1), 1)
      : month;
  return first !== undefined && monthNumber(pulled) < monthNumber(first)
    ? firstOfMonth(first)
    : firstOfMonth(pulled);
}

/** The first and last day a calendar can reach: the month bounds, narrowed by `fromDate` and `toDate`. */
export function dayBounds(
  bounds: MonthBounds,
  { fromDate, toDate }: { fromDate?: Date; toDate?: Date },
): MonthBounds {
  return {
    first: laterOf(bounds.first, fromDate),
    last: earlierOf(bounds.last, toDate),
  };
}

/** The props that say which month a calendar opens on. */
export type InitialMonthProps = MonthBoundProps & {
  /** The first month to show, when uncontrolled. */
  defaultMonth?: Date;
  fromDate?: Date;
  /** The first month to show, when controlled. */
  month?: Date;
  selected?: Selection["selected"];
  timeZone?: string;
  toDate?: Date;
  today?: Date;
};

/** The dates a selection holds, in the order you gave them. */
function selectedDates(selected: Selection["selected"]) {
  if (selected instanceof Date) {
    return [selected];
  }
  return Array.isArray(selected) ? selected : [selected?.from, selected?.to];
}

/**
 * The earliest of the dates a selection holds, which a calendar opens on when
 * you name no month: the first day of a list of dates or a range, as `ui-sdk`
 * sorts them.
 */
function firstSelected(selected: Selection["selected"]): Date | undefined {
  const [first] = selectedDates(selected)
    .filter(isValidDate)
    .sort((one, other) => one.getTime() - other.getTime());
  return first;
}

/**
 * The month a calendar opens on and the month you control it with, each kept
 * inside the bounds as react-day-picker's `getInitialMonth` does. A calendar
 * opens on its `defaultMonth`, else on its first selected date, else on today
 * clamped between `fromDate` and `toDate`, as `ui-sdk` does. `month` stays
 * none for a calendar you leave uncontrolled.
 */
export function initialMonths(props: InitialMonthProps, months: number) {
  const bounds = monthBounds(props);
  const { first, last } = dayBounds(bounds, props);
  const named = [props.defaultMonth, firstSelected(props.selected)].find(
    isValidDate,
  );
  const opening = named ?? earlierOf(laterOf(todayOf(props), first), last);
  return {
    defaultMonth: boundedMonth(opening, bounds, months),
    month: boundedMonth(props.month, bounds, months),
  };
}

/**
 * The number of the `months` side by side that a calendar shows from `first`
 * on: the months after the last month stay off, but one always shows.
 */
export function shownMonths(
  first: Date | undefined,
  { last }: MonthBounds,
  months: number,
): number {
  return first && last
    ? Math.max(1, Math.min(months, monthNumber(last) - monthNumber(first) + 1))
    : months;
}

/** Whether a date lies before the first month or after the last one. */
export function isBeyondMonths(
  { first, last }: MonthBounds,
  date: Date,
): boolean {
  return (
    (first !== undefined && dayNumber(date) < dayNumber(first)) ||
    (last !== undefined && dayNumber(date) > dayNumber(last))
  );
}

/** The later of two optional dates. */
export function laterOf(first?: Date, second?: Date): Date | undefined {
  return first && second && first < second ? second : (first ?? second);
}

/** The earlier of two optional dates. */
export function earlierOf(first?: Date, second?: Date): Date | undefined {
  return first && second && first > second ? second : (first ?? second);
}
