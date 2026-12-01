"use client";

import * as React from "react";

import { CalendarGrid, type CalendarGridCell } from "@ui-sdk/react/calendar";

import { MonthCaption } from "./calendar-caption";
import { fromISODate } from "./calendar-dates";
import { DayCell, type DayCellProperties } from "./calendar-day";
import type { MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";
import { partProps } from "./calendar-look";
import { CaptionNavigation, NavigationBar } from "./calendar-navigation";
import { WeekdaysRow, WeekNumberCell } from "./calendar-week-number";
import { weekNumber } from "./calendar-weeks";

type SharedDayProperties = Omit<DayCellProperties, "cell" | "look">;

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
    <tr {...partProps(display.look, "week", calendarLayout.week)}>
      {display.showWeekNumber && first ? (
        <WeekNumberCell
          dates={dates}
          look={display.look}
          number={weekNumber(first, {
            firstWeekContainsDate: display.firstWeek,
            weekStartsOn: weekStart,
          })}
          reportClick={display.onWeekNumberClick}
        />
      ) : null}
      {week.map((cell) => (
        <DayCell {...shared} cell={cell} key={cell.date} look={display.look} />
      ))}
    </tr>
  );
}

type HeaderProperties = {
  display: MonthDisplay;
  first: boolean;
  /** The month and year, like "November 2026". */
  label: string;
  last: boolean;
  /** The month, like "2026-11". */
  month: string;
  offset: number;
};

/** A month's caption row: its caption between the buttons its `navLayout` puts there. */
function MonthHeader({
  display,
  first,
  label,
  last,
  month,
  offset,
}: HeaderProperties) {
  const navigation = { display, first, last };

  return (
    <div {...partProps(display.look, "month_caption", calendarLayout.caption)}>
      <CaptionNavigation {...navigation} side="before" />
      <MonthCaption
        display={display}
        label={label}
        month={month}
        offset={offset}
      />
      <CaptionNavigation {...navigation} side="after" />
    </div>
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
  const { labels } = display.look;

  return (
    <CalendarGrid
      offset={offset}
      render={(gridProps, grid) => (
        <div {...partProps(display.look, "month", calendarLayout.month)}>
          <MonthHeader
            display={display}
            first={first}
            label={grid.label}
            last={last}
            month={grid.month}
            offset={offset}
          />
          <table
            {...gridProps}
            {...(labels.labelGrid
              ? {
                  "aria-label": labels.labelGrid(
                    fromISODate(`${grid.month}-01`),
                  ),
                }
              : {})}
          />
        </div>
      )}
      {...partProps(display.look, "month_grid", calendarLayout.table)}
    >
      {(grid) => (
        <>
          {display.hideWeekdays ? null : (
            <WeekdaysRow
              dates={(grid.weeks[0] ?? []).map((cell) =>
                fromISODate(cell.date),
              )}
              display={display}
            />
          )}
          <tbody {...partProps(display.look, "weeks")}>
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

/** The footer below the months: the `Footer` you draw, or a status block that screen readers hear change. */
function MonthsFooter({ display }: { display: MonthDisplay }) {
  const { footer, look } = display;
  if (!footer) {
    return null;
  }
  const Footer = look.components.Footer ?? "div";

  return (
    <Footer
      aria-live="polite"
      role="status"
      {...partProps(look, "footer", calendarLayout.footer)}
    >
      {footer}
    </Footer>
  );
}

/** The months side by side, with the navigation bar above them unless a `navLayout` or `hideNavigation` says otherwise, and the footer below. */
export function CalendarMonths({
  months,
  reverse,
  ...month
}: CalendarMonthsProperties) {
  const offsets = Array.from({ length: months }, (_, offset) => offset);
  const { display } = month;

  return (
    <>
      <div {...partProps(display.look, "months", calendarLayout.months)}>
        {display.hideNavigation || display.navLayout ? null : (
          <NavigationBar display={display} />
        )}
        {(reverse ? [...offsets].reverse() : offsets).map(
          (offset, position) => (
            <CalendarMonth
              {...month}
              first={position === 0}
              key={offset}
              last={position === months - 1}
              offset={offset}
            />
          ),
        )}
      </div>
      <MonthsFooter display={display} />
    </>
  );
}
