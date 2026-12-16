"use client";

import { CalendarWeekday, CalendarWeekdays } from "@ui-sdk/react/calendar";
import type * as React from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { cn } from "../../../lib/utils";
import { buttonVariants } from "../../atoms/button/button";

import type { CalendarDisplayProps, MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";
import { type CalendarLook, partProps } from "./calendar-look";

type WeekdaysProperties = {
  /** The days of the month's first week, in the order of the columns. */
  dates: Date[];
  display: Pick<MonthDisplay, "look" | "showWeekNumber">;
};

/** The row of weekday names, with a header over the week numbers when they show. */
export function WeekdaysRow({ dates, display }: WeekdaysProperties) {
  const { look, showWeekNumber } = display;
  const { formatWeekdayName, formatWeekNumberHeader } = look.formatters;
  const { labelWeekday, labelWeekNumberHeader } = look.labels;

  return (
    <CalendarWeekdays {...partProps(look, "weekdays", calendarLayout.weekdays)}>
      {(index) => {
        const date = dates[index];
        const name =
          date && labelWeekday ? { "aria-label": labelWeekday(date) } : {};
        const written =
          date && formatWeekdayName ? formatWeekdayName(date) : undefined;

        return (
          <>
            {showWeekNumber && index === 0 ? (
              <th
                aria-label={labelWeekNumberHeader?.() ?? "Week Number"}
                scope="col"
                {...partProps(
                  look,
                  "week_number_header",
                  calendarLayout.weekNumberHeader,
                )}
              >
                {formatWeekNumberHeader?.()}
              </th>
            ) : null}
            <CalendarWeekday
              index={index}
              {...partProps(look, "weekday", calendarLayout.weekday)}
              {...name}
            >
              {(weekday) => written ?? weekday.label.slice(0, 2)}
            </CalendarWeekday>
          </>
        );
      }}
    </CalendarWeekdays>
  );
}

type WeekNumberProperties = {
  /** The seven days of the week. */
  dates: Date[];
  look: CalendarLook;
  number: number;
  /** Makes the number a button that reports the click. */
  reportClick?: CalendarDisplayProps["onWeekNumberClick"];
};

/**
 * The keys between a week's first day and its number button, which no Tab
 * reaches. Home on the first day that takes focus, where it has nowhere else
 * to go, moves to the button; Right Arrow or End on the button moves back.
 * Enter and Space press the button as they press any button.
 */
export function weekRowKeys(event: React.KeyboardEvent<HTMLTableRowElement>) {
  const row = event.currentTarget;
  const button = row.querySelector<HTMLElement>("th button");
  const firstDay = row.querySelector<HTMLElement>("td[tabindex]");
  const toButton =
    button !== null && event.key === "Home" && event.target === firstDay;
  const toDay =
    (event.key === "ArrowRight" || event.key === "End") &&
    event.target === button;
  if (toButton || toDay) {
    event.preventDefault();
    (toButton ? button : firstDay)?.focus();
  }
}

/**
 * The number of a week, at the start of its row. A number below 10 shows with
 * a leading zero, and its name does not. A button here is no Tab stop, since
 * the calendar keeps one for the days; `weekRowKeys` and a screen reader
 * reach it. The name sits on the button, or on the cell when no button holds
 * it.
 */
export function WeekNumberCell({
  dates,
  look,
  number,
  reportClick,
}: WeekNumberProperties) {
  const label = look.labels.labelWeekNumber?.(number) ?? `Week ${number}`;
  const shown = String(number).padStart(2, "0");
  const text = look.formatters.formatWeekNumber?.(number) ?? shown;
  const Custom = look.components.WeekNumber;
  const cellProps = {
    ...(reportClick ? {} : { "aria-label": label }),
    role: "rowheader",
    scope: "row",
    ...partProps(look, "week_number", calendarLayout.weekNumber),
  };
  const content = reportClick ? (
    <button
      aria-label={label}
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "size-9 p-0 text-[0.8rem] font-normal text-muted-foreground",
        FOCUS_RING,
      )}
      onClick={(event) => {
        reportClick(number, dates, event);
      }}
      tabIndex={-1}
      type="button"
    >
      {text}
    </button>
  ) : (
    text
  );

  return Custom ? (
    <Custom
      {...cellProps}
      week={{ days: dates.map((date) => ({ date })), weekNumber: number }}
    >
      {content}
    </Custom>
  ) : (
    <th {...cellProps}>{content}</th>
  );
}
