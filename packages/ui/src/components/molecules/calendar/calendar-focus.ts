import type {
  CalendarController,
  CalendarOptions,
} from "@ui-sdk/react/calendar";

import { eventDate, fromISODate, toISODate } from "./calendar-dates";

/** More than a year of days, so a search for a shown day always ends. */
const MAX_STEPS = 400;

/** The first shown day from `from` in a direction, as an ISO date. */
function nextShown(
  from: Date,
  step: -1 | 1,
  isHidden: (date: Date) => boolean,
): string | undefined {
  return toISODate(
    Array.from(
      { length: MAX_STEPS },
      (_, offset) =>
        new Date(
          from.getFullYear(),
          from.getMonth(),
          from.getDate() + step * offset,
        ),
    ).find((date) => !isHidden(date)),
  );
}

/** Whether a date falls in one of the months the calendar shows now. */
export function inShownMonths(
  controller: CalendarController,
  months: number,
  date: Date,
): boolean {
  const first = fromISODate(`${controller.getMonth()}-01`);
  const apart =
    (date.getFullYear() - first.getFullYear()) * 12 +
    date.getMonth() -
    first.getMonth();
  return apart >= 0 && apart < months;
}

/**
 * Keeps focus off hidden days. A key that would land on one stays where it
 * was, then focus goes to the next shown day the way the key was heading.
 */
export function skipHiddenDays(
  controller: CalendarController,
  isHidden: (date: Date) => boolean,
): NonNullable<CalendarOptions["onFocusedChange"]> {
  return (isoDate, details) => {
    const target = fromISODate(isoDate);
    if (!isHidden(target)) {
      return;
    }
    details.cancel();
    if (details.reason !== "list-navigation") {
      return;
    }
    const from = eventDate(details.event);
    const next = nextShown(target, from && from > target ? -1 : 1, isHidden);
    if (next) {
      queueMicrotask(() => {
        controller.focus(next);
      });
    }
  };
}
