"use client";

import {
  CalendarDay,
  type CalendarDayState,
  type CalendarGridCell,
} from "@ui-sdk/react/calendar";

import { cn } from "../../../lib/utils";
import { buttonVariants } from "../../atoms/button/button";

import { fromISODate } from "./calendar-dates";
import { calendarLayout } from "./calendar-layout";
import {
  dayModifiers,
  modifiersClassName,
  modifiersStyle,
} from "./calendar-modifiers";
import type { DayOptions } from "./calendar-rules";

function dayCellClassName(day: CalendarDayState, interactive: boolean) {
  const middle = day.inRange && !day.rangeStart && !day.rangeEnd;
  let state = "bg-primary text-primary-foreground";
  if (day.outside) {
    state = "bg-accent/50 text-muted-foreground";
  } else if (middle) {
    state = "bg-accent text-accent-foreground";
  }

  return cn(
    "relative size-9 p-0 text-center text-sm focus-within:z-20",
    interactive && "group focus-visible:outline-none",
    interactive && !day.disabled && "cursor-pointer",
    day.today && "bg-accent text-accent-foreground",
    day.outside && "text-muted-foreground",
    day.selected && state,
    day.disabled && "text-muted-foreground opacity-50",
  );
}

/** The look of a day inside its cell. The cell keeps focus and this shows it. */
function dayButtonClassName(day: CalendarDayState) {
  return cn(
    buttonVariants({ variant: "ghost" }),
    "size-9 p-0 font-normal group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2",
    day.disabled && "pointer-events-none opacity-50",
  );
}

function DayContent({
  day,
  interactive,
}: {
  day: CalendarDayState;
  interactive: boolean;
}) {
  return interactive ? (
    <span className={dayButtonClassName(day)}>{day.label}</span>
  ) : (
    day.label
  );
}

export type DayCellProperties = {
  cell: CalendarGridCell;
  dayOptions: DayOptions;
  idPrefix: string;
  interactive: boolean;
  showOutsideDays: boolean;
};

/** The modifiers a day shows with: the calendar's own, then yours. */
function shownModifiers(
  date: Date,
  day: CalendarDayState,
  dayOptions: DayOptions,
) {
  return dayModifiers(
    date,
    {
      disabled: day.disabled,
      hidden: false,
      outside: day.outside,
      rangeEnd: day.rangeEnd,
      rangeMiddle: day.inRange && !day.rangeStart && !day.rangeEnd,
      rangeStart: day.rangeStart,
      selected: day.selected,
      today: day.today,
    },
    dayOptions.modifiers,
  );
}

/** One day of a month: its cell, or an empty cell for a hidden day. */
export function DayCell({
  cell,
  dayOptions,
  idPrefix,
  interactive,
  showOutsideDays,
}: DayCellProperties) {
  const date = fromISODate(cell.date);
  if ((cell.hidden && !showOutsideDays) || dayOptions.isHidden(date)) {
    return <td className={calendarLayout.cell} />;
  }

  const classNameOf = (day: CalendarDayState) =>
    cn(
      dayCellClassName(day, interactive),
      modifiersClassName(
        shownModifiers(date, day, dayOptions),
        dayOptions.modifiersClassNames,
      ),
    );
  const styleOf = (day: CalendarDayState) =>
    modifiersStyle(
      shownModifiers(date, day, dayOptions),
      dayOptions.modifiersStyles,
    );

  return (
    <CalendarDay
      className={classNameOf}
      // A repeat of a day another month shows needs its own id, or the
      // calendar takes the two for one day.
      id={cell.hidden ? `${idPrefix}-${cell.date}` : undefined}
      // The name starts with the visible number, so it contains the visible
      // text (WCAG 2.5.3). Months side by side each show the days they share;
      // screen readers skip the repeats.
      render={(props, day) => (
        <td
          {...props}
          aria-hidden={cell.hidden || undefined}
          aria-label={`${day.label}, ${props["aria-label"]}`}
        />
      )}
      style={styleOf}
      value={cell.date}
    >
      {(day) => <DayContent day={day} interactive={interactive} />}
    </CalendarDay>
  );
}
