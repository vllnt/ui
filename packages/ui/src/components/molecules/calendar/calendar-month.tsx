"use client";

import * as React from "react";

import { CalendarGrid, type CalendarGridCell } from "@ui-sdk/react/calendar";

import { MonthCaption } from "./calendar-caption";
import { fromISODate } from "./calendar-dates";
import { DayCell, type DayCellProperties } from "./calendar-day";
import type { MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";
import { CaptionNavigation, NavigationBar } from "./calendar-navigation";
import { WeekdaysRow, WeekNumberCell } from "./calendar-week-number";
import { weekNumber } from "./calendar-weeks";

type SharedDayProperties = Omit<DayCellProperties, "cell">;

type WeekRowProperties = {
  display: MonthDisplay;
  shared: SharedDayProperties;
  week: CalendarGridCell[];
  /** The weekday the week starts on, 0 for Sunday. */
  weekStart: number;
};

/** One week: its number when they show, then its days. */
function WeekRow({ display, shared, week, weekStart }: WeekRowProperties) {
  const dates = week.map((cell) => fromISODate(cell.date));
  const [first] = dates;

  return (
    <tr className={calendarLayout.week}>
      {display.showWeekNumber && first ? (
        <WeekNumberCell
          dates={dates}
          number={weekNumber(first, {
            firstWeekContainsDate: display.firstWeek,
            weekStartsOn: weekStart,
          })}
          reportClick={display.onWeekNumberClick}
        />
      ) : null}
      {week.map((cell) => (
        <DayCell {...shared} cell={cell} key={cell.date} />
      ))}
    </tr>
  );
}

type CalendarMonthProperties = Omit<SharedDayProperties, "idPrefix"> & {
  display: MonthDisplay;
  /** Whether this month shows first. */
  first: boolean;
  /** Whether this month shows last. */
  last: boolean;
  /** Which of the months, from 0. */
  offset: number;
};

/** One month: its caption above a table of weekday headers and weeks. */
function CalendarMonth({
  dayOptions,
  display,
  first,
  interactive,
  last,
  offset,
  showOutsideDays,
}: CalendarMonthProperties) {
  const idPrefix = React.useId();
  const shared = { dayOptions, idPrefix, interactive, showOutsideDays };

  return (
    <CalendarGrid
      className={calendarLayout.table}
      offset={offset}
      render={(gridProps, grid) => (
        <div className={calendarLayout.month}>
          <div className={calendarLayout.caption}>
            <CaptionNavigation
              display={display}
              first={first}
              last={last}
              side="before"
            />
            <MonthCaption
              display={display}
              label={grid.label}
              offset={offset}
            />
            <CaptionNavigation
              display={display}
              first={first}
              last={last}
              side="after"
            />
          </div>
          <table {...gridProps} />
        </div>
      )}
    >
      {(grid) => (
        <>
          {display.hideWeekdays ? null : (
            <WeekdaysRow showWeekNumber={display.showWeekNumber} />
          )}
          <tbody>
            {grid.weeks.map((week) => (
              <WeekRow
                display={display}
                key={week[0]?.date}
                shared={shared}
                week={week}
                weekStart={grid.weekdays[0] ?? 0}
              />
            ))}
          </tbody>
        </>
      )}
    </CalendarGrid>
  );
}

type CalendarMonthsProperties = Omit<
  CalendarMonthProperties,
  "first" | "last" | "offset"
> & {
  /** The number of months side by side. */
  months: number;
  /** Show them last to first. */
  reverse: boolean;
};

/** The months side by side, with the navigation bar above them unless a `navLayout` or `hideNavigation` says otherwise. */
export function CalendarMonths({
  months,
  reverse,
  ...month
}: CalendarMonthsProperties) {
  const offsets = Array.from({ length: months }, (_, offset) => offset);
  const { display } = month;

  return (
    <div className={calendarLayout.months}>
      {display.hideNavigation || display.navLayout ? null : (
        <NavigationBar off={display.disableNavigation} />
      )}
      {(reverse ? offsets.toReversed() : offsets).map((offset, position) => (
        <CalendarMonth
          {...month}
          first={position === 0}
          key={offset}
          last={position === months - 1}
          offset={offset}
        />
      ))}
    </div>
  );
}
