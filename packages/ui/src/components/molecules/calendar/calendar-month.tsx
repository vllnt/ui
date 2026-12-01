"use client";

import * as React from "react";

import {
  CalendarGrid,
  type CalendarGridCell,
  type CalendarGridState,
} from "@ui-sdk/react/calendar";

import { MonthCaption } from "./calendar-caption";
import { fromISODate } from "./calendar-dates";
import { DayCell, type DayCellProperties } from "./calendar-day";
import type { MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";
import { partProps } from "./calendar-look";
import { CaptionNavigation, NavigationBar } from "./calendar-navigation";
import {
  WeekdaysRow,
  WeekNumberCell,
  weekRowKeys,
} from "./calendar-week-number";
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

  const keyed = display.showWeekNumber && display.onWeekNumberClick;

  return (
    <tr
      {...partProps(display.look, "week", calendarLayout.week)}
      onKeyDown={keyed ? weekRowKeys : undefined}
    >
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
  /** The number of months side by side. */
  months: number;
  /** Which of the months, from 0. */
  offset: number;
  /** Whether the months show last to first. */
  reverse: boolean;
};

type EdgeInput = {
  /** The last month the calendar can show, like "2026-12". */
  lastMonth?: string;
  /** This month, like "2026-11". */
  month: string;
  months: number;
  offset: number;
  reverse: boolean;
};

const monthNumber = (month: string) => {
  const [year = 0, number = 1] = month.split("-").map(Number);
  return year * 12 + number;
};

/**
 * Where a month stands among the months shown. A month after `lastMonth`
 * stays off, as react-day-picker leaves it off, so the last place goes to the
 * last month left: that is where Next sits, or Previous when they run in
 * reverse.
 */
function monthEdges({ lastMonth, month, months, offset, reverse }: EdgeInput) {
  const room =
    lastMonth === undefined
      ? months
      : monthNumber(lastMonth) - monthNumber(month);
  const latest = offset === months - 1 || room === 0;
  return {
    first: reverse ? latest : offset === 0,
    hidden: room < 0,
    last: reverse ? offset === 0 : latest,
  };
}

type MonthFrameProperties = Pick<
  CalendarMonthProperties,
  "display" | "months" | "offset" | "reverse"
> & {
  /** The month's state in the calendar. */
  grid: CalendarGridState;
  /** The props the calendar gives the month's table. */
  gridProps: React.ComponentProps<"table">;
};

/** The frame of one month: its caption above its table. A month after the last one the calendar can show draws nothing. */
function MonthFrame({
  display,
  grid,
  gridProps,
  months,
  offset,
  reverse,
}: MonthFrameProperties) {
  const { first, hidden, last } = monthEdges({
    lastMonth: display.lastMonth,
    month: grid.month,
    months,
    offset,
    reverse,
  });
  const { labelGrid } = display.look.labels;
  if (hidden) {
    return null;
  }

  return (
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
        {...(labelGrid
          ? { "aria-label": labelGrid(fromISODate(`${grid.month}-01`)) }
          : {})}
      />
    </div>
  );
}

/** One month: its caption above a table of weekday headers and weeks. */
function CalendarMonth({
  dayOptions,
  display,
  interactive,
  months,
  offset,
  reverse,
  showOutsideDays,
}: CalendarMonthProperties) {
  const idPrefix = React.useId();
  const shared = { dayOptions, idPrefix, interactive, showOutsideDays };

  return (
    <CalendarGrid
      offset={offset}
      render={(gridProps, grid) => (
        <MonthFrame
          display={display}
          grid={grid}
          gridProps={gridProps}
          months={months}
          offset={offset}
          reverse={reverse}
        />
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

type CalendarMonthsProperties = Omit<CalendarMonthProperties, "offset">;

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
        {(reverse ? [...offsets].reverse() : offsets).map((offset) => (
          <CalendarMonth
            {...month}
            key={offset}
            months={months}
            offset={offset}
            reverse={reverse}
          />
        ))}
      </div>
      <MonthsFooter display={display} />
    </>
  );
}
