"use client";

import { CalendarWeekday, CalendarWeekdays } from "@ui-sdk/react/calendar";

import { cn } from "../../../lib/utils";
import { buttonVariants } from "../../atoms/button/button";

import type { CalendarDisplayProps } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";

/** The row of weekday names, with a blank header over the week numbers when they show. */
export function WeekdaysRow({ showWeekNumber }: { showWeekNumber: boolean }) {
  return (
    <CalendarWeekdays className={calendarLayout.weekdays}>
      {(index) => (
        <>
          {showWeekNumber && index === 0 ? (
            <th
              aria-label="Week Number"
              className={calendarLayout.weekNumberHeader}
              scope="col"
            />
          ) : null}
          <CalendarWeekday className={calendarLayout.weekday} index={index}>
            {(weekday) => weekday.label.slice(0, 2)}
          </CalendarWeekday>
        </>
      )}
    </CalendarWeekdays>
  );
}

type WeekNumberProperties = {
  /** The seven days of the week. */
  dates: Date[];
  number: number;
  /** Makes the number a button that reports the click. */
  reportClick?: CalendarDisplayProps["onWeekNumberClick"];
};

/** The number of a week, at the start of its row. A number below 10 shows with a leading zero, and its name does not. */
export function WeekNumberCell({
  dates,
  number,
  reportClick,
}: WeekNumberProperties) {
  const label = `Week ${number}`;
  const shown = String(number).padStart(2, "0");

  return (
    <th
      aria-label={label}
      className={calendarLayout.weekNumber}
      role="rowheader"
      scope="row"
    >
      {reportClick ? (
        <button
          aria-label={label}
          className={cn(
            buttonVariants({ variant: "ghost" }),
            "size-9 p-0 text-[0.8rem] font-normal text-muted-foreground",
          )}
          onClick={(event) => {
            reportClick(number, dates, event);
          }}
          type="button"
        >
          {shown}
        </button>
      ) : (
        shown
      )}
    </th>
  );
}
