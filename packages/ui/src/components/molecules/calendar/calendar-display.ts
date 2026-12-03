import type {
  CalendarController,
  CalendarOptions,
} from "@ui-sdk/react/calendar";
import type * as React from "react";

import {
  type CaptionLayout,
  type InitialMonthProps,
  initialMonths,
  monthBounds,
} from "./calendar-bounds";
import {
  type DateLocale,
  fromISODate,
  localeFirstWeek,
  localeWeekStart,
  toISOMonth,
} from "./calendar-dates";
import { inShownMonths } from "./calendar-focus";
import {
  type CalendarLook,
  calendarLook,
  type CalendarLookProps,
} from "./calendar-look";

/** Where the Previous and Next buttons sit: around the first and last month's caption, or after the last month's caption. */
export type NavLayout = "after" | "around";

/** The props that say how a calendar's months look and how you turn them. `captionLayout` is with the month bounds. */
export type CalendarDisplayProps = {
  /** Keep the months where they are: Previous and Next stay off, and keys stay on the days shown. */
  disableNavigation?: boolean;
  /** The day of January that week 1 holds, 1 or 4. Defaults to the locale's, else 1. */
  firstWeekContainsDate?: 1 | 4;
  /** Content below the months, which screen readers hear when it changes. */
  footer?: React.ReactNode;
  /** Hide Previous and Next. */
  hideNavigation?: boolean;
  /** Hide the row of weekday names. */
  hideWeekdays?: boolean;
  /** Number the weeks the ISO way: they start on Monday, and week 1 holds 4 January. Wins over `weekStartsOn` and `firstWeekContainsDate`. */
  ISOWeek?: boolean;
  /** Where Previous and Next sit. Without a layout they sit in a bar above the months. */
  navLayout?: NavLayout;
  /** Runs when the months shown change, with the first month now shown. */
  onMonthChange?: (month: Date) => void;
  /** Runs when Next turns the months, with the first month now shown. */
  onNextClick?: (month: Date) => void;
  /** Runs when Previous turns the months, with the first month now shown. */
  onPrevClick?: (month: Date) => void;
  /** Make each week number a button. It gets the week number, the week's days and the click. */
  onWeekNumberClick?: (
    weekNumber: number,
    dates: Date[],
    event: React.MouseEvent<HTMLButtonElement>,
  ) => void;
  /** Turn all the months shown with Previous and Next, not one. */
  pagedNavigation?: boolean;
  /** Show the months last to first. */
  reverseMonths?: boolean;
  /** List the years in the year select last to first. */
  reverseYears?: boolean;
  /** Add a column with the number of each week. */
  showWeekNumber?: boolean;
  /** The first day of the week, 0 for Sunday. Defaults to the locale's. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
};

/** What each month needs to draw its caption, weekday row and week numbers. */
export type MonthDisplay = {
  captionLayout: CaptionLayout;
  disableNavigation: boolean;
  /** The day of January that week 1 holds. */
  firstWeek: 1 | 4;
  /** Content below the months. */
  footer?: React.ReactNode;
  hideNavigation: boolean;
  hideWeekdays: boolean;
  /** The last month the calendar can show, like "2026-12". Months after it stay off. */
  lastMonth?: string;
  /** What the parts look like and say. */
  look: CalendarLook;
  navLayout?: NavLayout;
  onWeekNumberClick?: CalendarDisplayProps["onWeekNumberClick"];
  reverseYears: boolean;
  showWeekNumber: boolean;
};

type DisplayInput = CalendarDisplayProps &
  CalendarLookProps &
  InitialMonthProps & {
    locale?: DateLocale | string;
  };

/** Reads what the months look like from the calendar's props. */
function monthDisplay(props: DisplayInput): MonthDisplay {
  return {
    captionLayout: props.captionLayout ?? "label",
    disableNavigation: props.disableNavigation === true,
    firstWeek: props.ISOWeek
      ? 4
      : (props.firstWeekContainsDate ?? localeFirstWeek(props.locale) ?? 1),
    footer: props.footer,
    hideNavigation: props.hideNavigation === true,
    hideWeekdays: props.hideWeekdays === true,
    lastMonth: toISOMonth(monthBounds(props).last),
    look: calendarLook(props),
    navLayout: props.navLayout,
    onWeekNumberClick: props.onWeekNumberClick,
    reverseYears: props.reverseYears === true,
    showWeekNumber: props.showWeekNumber === true,
  };
}

/** The first day of the week: Monday for ISO weeks, else your `weekStartsOn`, else the locale's. */
export function firstWeekday(props: {
  ISOWeek?: boolean;
  locale?: DateLocale | string;
  weekStartsOn?: number;
}): number | undefined {
  return props.ISOWeek
    ? 1
    : (props.weekStartsOn ?? localeWeekStart(props.locale));
}

/** The props that are not about the months, left for the calendar's root element. */
export function withoutDisplay<TProps extends DisplayInput>({
  defaultMonth,
  disableNavigation,
  firstWeekContainsDate,
  footer,
  hideNavigation,
  hideWeekdays,
  ISOWeek,
  month,
  navLayout,
  onMonthChange,
  onNextClick,
  onPrevClick,
  onWeekNumberClick,
  pagedNavigation,
  reverseMonths,
  reverseYears,
  showWeekNumber,
  weekStartsOn,
  ...rest
}: TProps): Omit<
  TProps,
  "defaultMonth" | "month" | keyof CalendarDisplayProps
> {
  return rest;
}

type MonthChangeProps = Pick<
  CalendarDisplayProps,
  "disableNavigation" | "onMonthChange" | "onNextClick" | "onPrevClick"
>;

/**
 * What runs when the months want to change. Without navigation nothing
 * changes. Otherwise every change reports its month to `onMonthChange`, then
 * Next and Previous report the month they turn to, as react-day-picker does.
 */
function monthChanged({
  disableNavigation,
  onMonthChange,
  onNextClick,
  onPrevClick,
}: MonthChangeProps): NonNullable<CalendarOptions["onMonthChange"]> {
  return (value, details) => {
    if (disableNavigation) {
      details.cancel();
      return;
    }
    const month = fromISODate(`${value}-01`);
    onMonthChange?.(month);
    if (details.reason === "next-press") {
      onNextClick?.(month);
    } else if (details.reason === "previous-press") {
      onPrevClick?.(month);
    }
  };
}

/** What the display props give the calendar: the options for its root, the look of each month, and the days keys may reach. */
export type CalendarDisplay = {
  /** Says no to the days keys must stay off. Missing when keys may go to every day. */
  canFocus?: (date: Date) => boolean;
  display: MonthDisplay;
  root: Pick<
    CalendarOptions,
    "defaultMonth" | "month" | "onMonthChange" | "pageBy" | "weekStartsOn"
  >;
};

/**
 * Reads the display props of a calendar that shows `months` months: the month
 * it opens on, kept inside the month bounds, how the months turn and where the
 * week starts for its root, and what each month draws.
 */
export function calendarDisplay(
  props: DisplayInput,
  controller: CalendarController,
  months: number,
): CalendarDisplay {
  const { defaultMonth, month } = initialMonths(props, months);
  return {
    canFocus: props.disableNavigation
      ? (date) => inShownMonths(controller, months, date)
      : undefined,
    display: monthDisplay(props),
    root: {
      defaultMonth: toISOMonth(defaultMonth),
      month: toISOMonth(month),
      onMonthChange: monthChanged(props),
      pageBy: props.pagedNavigation ? "page" : "month",
      weekStartsOn: firstWeekday(props),
    },
  };
}
