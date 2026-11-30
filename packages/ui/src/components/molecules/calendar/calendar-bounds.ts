import { dayNumber, isValidDate } from "./calendar-dates";

/** The props that say which months a calendar can show. */
export type MonthBoundProps = {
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

const firstOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

const lastOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0);

/** The first and last day of the months the bound props allow. */
export function monthBounds({
  endMonth,
  fromMonth,
  fromYear,
  startMonth,
  toMonth,
  toYear,
}: MonthBoundProps): MonthBounds {
  const start =
    [startMonth, fromMonth].find(isValidDate) ??
    (fromYear === undefined ? undefined : new Date(fromYear, 0, 1));
  const end =
    [endMonth, toMonth].find(isValidDate) ??
    (toYear === undefined ? undefined : new Date(toYear, 11, 1));
  return {
    first: start ? firstOfMonth(start) : undefined,
    last: end ? lastOfMonth(end) : undefined,
  };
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
