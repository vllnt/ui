import type {
  CalendarController,
  CalendarOptions,
} from "@ui-sdk/react/calendar";

import { eventDate, fromISODate, sameDay, toISODate } from "./calendar-dates";
import { type KeyRules, keyTarget } from "./calendar-keys";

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

/** The days focus may reach, and the range the keys stay in. */
export type FocusRules = {
  /** The earliest day a key reaches. */
  first?: Date;
  /** Days keys step over. A pointer may still focus them. */
  isDisabled: (date: Date) => boolean;
  /** Days focus never reaches. */
  isHidden: (date: Date) => boolean;
  /** The latest day a key reaches. */
  last?: Date;
};

type FocusChange = Parameters<
  NonNullable<CalendarOptions["onFocusedChange"]>
>[1];

/** The day focus goes to: the one the calendar reached, or the one react-day-picker picks for a key. */
function wantedDay(reached: Date, change: FocusChange, rules: KeyRules) {
  const from =
    change.reason === "list-navigation" ? eventDate(change.event) : undefined;
  return from
    ? keyTarget({ event: change.event, from, reached }, rules)
    : reached;
}

/**
 * Moves focus the way react-day-picker does. Arrow keys with Shift go by a
 * month or a year. A key steps over disabled and hidden days, and focus
 * stays put when a key finds none. Nothing else puts focus on a hidden day.
 */
export function steerFocus(
  controller: CalendarController,
  rules: FocusRules,
): NonNullable<CalendarOptions["onFocusedChange"]> {
  const keyRules = {
    first: rules.first,
    isBlocked: (date: Date) => rules.isHidden(date) || rules.isDisabled(date),
    last: rules.last,
  };
  return (isoDate, details) => {
    const reached = fromISODate(isoDate);
    const wanted = wantedDay(reached, details, keyRules);
    const stays = wanted !== undefined && sameDay(wanted, reached);
    if (stays && !rules.isHidden(reached)) {
      return;
    }
    details.cancel();
    const next = wanted && !stays ? toISODate(wanted) : undefined;
    if (next) {
      queueMicrotask(() => {
        controller.focus(next);
      });
    }
  };
}
