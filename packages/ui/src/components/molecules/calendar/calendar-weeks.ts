import { dayNumber } from "./calendar-dates";

/** The rules that number the weeks. */
export type WeekRules = {
  /** The day of January that week 1 must hold: 1 for the week of 1 January, 4 for ISO weeks. */
  firstWeekContainsDate: 1 | 4;
  /** The first day of the week, 0 for Sunday. */
  weekStartsOn: number;
};

const DAYS_IN_WEEK = 7;

/** The first day of the week a date falls in. */
function startOfWeek(date: Date, weekStartsOn: number): Date {
  const back = (date.getDay() - weekStartsOn + DAYS_IN_WEEK) % DAYS_IN_WEEK;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - back);
}

/** The first day of the first week of a year. */
const startOfWeekYear = (year: number, rules: WeekRules) =>
  startOfWeek(
    new Date(year, 0, rules.firstWeekContainsDate),
    rules.weekStartsOn,
  );

/** The year whose weeks a date counts in, which can differ from its calendar year. */
function weekYear(date: Date, rules: WeekRules): number {
  const year = date.getFullYear();
  if (dayNumber(date) >= dayNumber(startOfWeekYear(year + 1, rules))) {
    return year + 1;
  }
  return dayNumber(date) >= dayNumber(startOfWeekYear(year, rules))
    ? year
    : year - 1;
}

/** The number of the week a date falls in, counted from 1, as date-fns' `getWeek` counts it. */
export function weekNumber(date: Date, rules: WeekRules): number {
  const first = startOfWeekYear(weekYear(date, rules), rules);
  const weeks =
    (dayNumber(startOfWeek(date, rules.weekStartsOn)) - dayNumber(first)) /
    DAYS_IN_WEEK;
  return Math.round(weeks) + 1;
}
