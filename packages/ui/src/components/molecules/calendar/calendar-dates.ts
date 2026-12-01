import { todayDate } from "@ui-sdk/core/date";

const MS_PER_DAY = 86_400_000;

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

/**
 * What the calendar reads from a date-fns style locale object: its language
 * tag and the day its weeks start on. It takes a locale from date-fns, or any
 * object of this shape.
 */
export type DateLocale = {
  /** The language tag, like `"fr"` or `"en-US"`. */
  code?: string;
  options?: {
    /** The day of January that week 1 holds: 1 for the week of 1 January, 4 for ISO weeks. */
    firstWeekContainsDate?: 1 | 4;
    /** The first day of the week, 0 for Sunday. */
    weekStartsOn?: number;
  };
};

/** Whether a value is a `Date` that holds a real moment, not `Invalid Date`. */
export function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/** The calendar day of a local `Date`, as the `YYYY-MM-DD` the calendar works in. */
export function toISODate(date?: Date): string | undefined {
  return isValidDate(date)
    ? `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    : undefined;
}

/** The local `Date` at midnight of a `YYYY-MM-DD` calendar day. */
export function fromISODate(isoDate: string): Date {
  const [year = 0, month = 1, day = 1] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** The day to treat as today: a real `today` date, else today in the `timeZone`, as the calendar shows it. */
export const todayOf = ({
  timeZone,
  today,
}: {
  timeZone?: string;
  today?: Date;
}) => (isValidDate(today) ? today : fromISODate(todayDate(timeZone)));

/** A local `Date`'s month, as `YYYY-MM`. */
export const toISOMonth = (date?: Date) => toISODate(date)?.slice(0, 7);

/** The number of whole days from 1 January 1970 to the day a local `Date` falls on. */
export const dayNumber = (date: Date) =>
  Math.round(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY,
  );

/** Whether two dates fall on the same calendar day. */
export const sameDay = (first: Date, second: Date) =>
  dayNumber(first) === dayNumber(second);

/**
 * The day an event landed on, read from the `data-value` of the day it hit.
 * Undefined when the event has no day, like one a controller raised.
 */
export function eventDate(event: Event | undefined): Date | undefined {
  const target = event?.target;
  const isoDate =
    target instanceof Element
      ? target.closest("[data-value]")?.getAttribute("data-value")
      : undefined;
  return isoDate ? fromISODate(isoDate) : undefined;
}

/** The language tag a `locale` prop stands for. */
export function localeTag(
  locale: DateLocale | string | undefined,
): string | undefined {
  return typeof locale === "string" ? locale : locale?.code;
}

/** The first day of the week a locale object asks for, 0 for Sunday. */
export function localeWeekStart(
  locale: DateLocale | string | undefined,
): number | undefined {
  return typeof locale === "string" ? undefined : locale?.options?.weekStartsOn;
}

/** The day of January that week 1 holds, as a locale object asks. */
export function localeFirstWeek(
  locale: DateLocale | string | undefined,
): 1 | 4 | undefined {
  return typeof locale === "string"
    ? undefined
    : locale?.options?.firstWeekContainsDate;
}
