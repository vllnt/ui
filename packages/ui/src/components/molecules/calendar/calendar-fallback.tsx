"use client";

import { firstDayOfWeek } from "@ui-sdk/core/date";

import { named } from "../../../lib/named";

import type { CaptionLayout } from "./calendar-bounds";
import type { NavLayout } from "./calendar-display";
import { calendarLayout, hasNavigationBar } from "./calendar-layout";

export type CalendarFallbackProps = {
  /** How the caption shows the month and year. A select makes it taller than a label. */
  captionLayout?: CaptionLayout;
  fixedWeeks?: boolean;
  /** Add a line for the footer below the months. */
  footer?: boolean;
  /** Leave out the bar of Previous and Next above the months. */
  hideNavigation?: boolean;
  /** Leave out the weekday names above the weeks. */
  hideWeekdays?: boolean;
  locale?: string;
  /** The first month the calendar will show. Defaults to this month. */
  month?: Date;
  /** Where Previous and Next sit. Any layout takes the bar above the months away. */
  navLayout?: NavLayout;
  numberOfMonths?: number;
  /** Add the column of week numbers. */
  showWeekNumber?: boolean;
  weekStartsOn?: number;
};

const DAYS_IN_WEEK = [0, 1, 2, 3, 4, 5, 6];

/** The page language, or US English where there is no document to ask. */
function pageLocale() {
  return typeof document === "undefined"
    ? "en-US"
    : document.documentElement.lang || "en-US";
}

/** The number of week rows a month takes, like the calendar's grid for it. */
function weekCount(month: Date, weekStartsOn: number) {
  const year = month.getFullYear();
  const leadingDays =
    (new Date(year, month.getMonth(), 1).getDay() - weekStartsOn + 7) % 7;
  const days = new Date(year, month.getMonth() + 1, 0).getDate();
  return Math.ceil((leadingDays + days) / 7);
}

/** The caption of a month: a line of text, or the height of the selects. */
function PlaceholderCaption({ select }: { select: boolean }) {
  return (
    <div className={calendarLayout.caption}>
      {select ? (
        <span className={calendarLayout.dropdowns}>
          <span className="h-8" />
        </span>
      ) : (
        <span className={calendarLayout.captionLabel}>&nbsp;</span>
      )}
    </div>
  );
}

/** The row of weekday names, with a header over the week numbers when they show. */
function PlaceholderWeekdays({ showWeekNumber }: { showWeekNumber?: boolean }) {
  return (
    <thead className={calendarLayout.weekdays}>
      <tr>
        {showWeekNumber ? (
          <th className={calendarLayout.weekNumberHeader}>&nbsp;</th>
        ) : null}
        {DAYS_IN_WEEK.map((day) => (
          <th className={calendarLayout.weekday} key={day}>
            &nbsp;
          </th>
        ))}
      </tr>
    </thead>
  );
}

type PlaceholderMonthProps = Pick<
  CalendarFallbackProps,
  "hideWeekdays" | "showWeekNumber"
> & {
  /** Whether the caption holds selects. */
  select: boolean;
  /** The number of week rows. */
  weeks: number;
};

/** One month: its caption above a table of weekday names and weeks. */
function PlaceholderMonth({
  hideWeekdays,
  select,
  showWeekNumber,
  weeks,
}: PlaceholderMonthProps) {
  return (
    <div className={calendarLayout.month}>
      <PlaceholderCaption select={select} />
      <table className={calendarLayout.table}>
        {hideWeekdays ? null : (
          <PlaceholderWeekdays showWeekNumber={showWeekNumber} />
        )}
        <tbody>
          {Array.from({ length: weeks }, (_week, row) => (
            <tr className={calendarLayout.week} key={row}>
              {showWeekNumber ? (
                <th className={calendarLayout.weekNumber} />
              ) : null}
              {DAYS_IN_WEEK.map((day) => (
                <td className={calendarLayout.cell} key={day} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Blank space the size of a Calendar, so whatever holds it keeps its size
 * while the calendar loads. It uses the calendar's own layout classes, the
 * number of weeks each month will have, the column of week numbers, the
 * weekday names, the bar of Previous and Next, a line for the footer and the
 * height of the caption.
 */
const CalendarFallback = /* @__PURE__ */ named(
  "CalendarFallback",
  function CalendarFallback({
    captionLayout = "label",
    fixedWeeks,
    footer,
    hideNavigation,
    hideWeekdays,
    locale = pageLocale(),
    month = new Date(),
    navLayout,
    numberOfMonths = 1,
    showWeekNumber,
    weekStartsOn = firstDayOfWeek(locale),
  }: CalendarFallbackProps) {
    const months = Math.max(1, Math.floor(numberOfMonths) || 1);

    return (
      <div aria-hidden="true" className={calendarLayout.root}>
        <div className={calendarLayout.months}>
          {hasNavigationBar({ hideNavigation, navLayout }) ? (
            <nav className={calendarLayout.nav} />
          ) : null}
          {Array.from({ length: months }, (_, offset) => (
            <PlaceholderMonth
              hideWeekdays={hideWeekdays}
              key={offset}
              select={offset === 0 && captionLayout !== "label"}
              showWeekNumber={showWeekNumber}
              weeks={
                fixedWeeks
                  ? 6
                  : weekCount(
                      new Date(
                        month.getFullYear(),
                        month.getMonth() + offset,
                        1,
                      ),
                      weekStartsOn,
                    )
              }
            />
          ))}
        </div>
        {footer ? <div className={calendarLayout.footer}>&nbsp;</div> : null}
      </div>
    );
  },
);

export { CalendarFallback };
