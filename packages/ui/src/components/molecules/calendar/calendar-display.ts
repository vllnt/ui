import type { CalendarOptions } from "@ui-sdk/react/calendar";
import type * as React from "react";

import type { CaptionLayout } from "./calendar-bounds";
import {
  type DateLocale,
  fromISODate,
  localeFirstWeek,
  localeWeekStart,
} from "./calendar-dates";

/** Where the Previous and Next buttons sit: around the first and last month's caption, or after the last month's caption. */
export type NavLayout = "after" | "around";

/** The props that say how a calendar's months look and how you turn them. `captionLayout` is with the month bounds. */
export type DisplayProps = {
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
};

/** What each month needs to draw its caption, weekday row and week numbers. */
export type MonthDisplay = {
  captionLayout: CaptionLayout;
  disableNavigation: boolean;
  /** The day of January that week 1 holds. */
  firstWeek: 1 | 4;
  hideNavigation: boolean;
  hideWeekdays: boolean;
  navLayout?: NavLayout;
  onWeekNumberClick?: DisplayProps["onWeekNumberClick"];
  reverseYears: boolean;
  showWeekNumber: boolean;
};

type DisplayInput = DisplayProps & {
  captionLayout?: CaptionLayout;
  locale?: DateLocale | string;
};

/** Reads what the months look like from the calendar's props. */
export function monthDisplay(props: DisplayInput): MonthDisplay {
  return {
    captionLayout: props.captionLayout ?? "label",
    disableNavigation: props.disableNavigation === true,
    firstWeek: props.ISOWeek
      ? 4
      : (props.firstWeekContainsDate ?? localeFirstWeek(props.locale) ?? 1),
    hideNavigation: props.hideNavigation === true,
    hideWeekdays: props.hideWeekdays === true,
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

/** The props that are not about the months' look, left for the calendar's root element. */
export function withoutDisplay<TProps extends DisplayInput>({
  disableNavigation,
  firstWeekContainsDate,
  footer,
  hideNavigation,
  hideWeekdays,
  ISOWeek,
  navLayout,
  onMonthChange,
  onNextClick,
  onPrevClick,
  onWeekNumberClick,
  pagedNavigation,
  reverseMonths,
  reverseYears,
  showWeekNumber,
  ...rest
}: TProps): Omit<TProps, keyof DisplayProps> {
  return rest;
}

type MonthChangeProps = Pick<
  DisplayProps,
  "disableNavigation" | "onMonthChange" | "onNextClick" | "onPrevClick"
>;

/**
 * What runs when the months want to change. Without navigation nothing
 * changes. Otherwise Next and Previous report the month they turn to, and
 * every change reports it to `onMonthChange`.
 */
export function monthChanged({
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
    if (details.reason === "next-press") {
      onNextClick?.(month);
    } else if (details.reason === "previous-press") {
      onPrevClick?.(month);
    }
    onMonthChange?.(month);
  };
}
