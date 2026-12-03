"use client";

import {
  CalendarDay,
  type CalendarDayState,
  type CalendarGridCell,
} from "@ui-sdk/react/calendar";
import type * as React from "react";

import { cn } from "../../../lib/utils";
import { buttonVariants } from "../../atoms/button/button";

import { fromISODate } from "./calendar-dates";
import { dayEvents } from "./calendar-day-events";
import { calendarLayout } from "./calendar-layout";
import type { CalendarClassNames, CalendarLook } from "./calendar-look";
import {
  type DayModifiers,
  dayModifiers,
  modifiersClassName,
  modifiersStyle,
} from "./calendar-modifiers";
import type { DayOptions } from "./calendar-rules";

/** The class names of the states a day has, each yours or the calendar's. */
function stateClassName(day: CalendarDayState, classNames: CalendarClassNames) {
  const middle = day.inRange && !day.rangeStart && !day.rangeEnd;
  let selected = "bg-primary text-primary-foreground";
  if (day.outside) {
    selected = "bg-accent/50 text-muted-foreground";
  } else if (middle) {
    selected = "bg-accent text-accent-foreground";
  }

  return cn(
    day.today && (classNames.today ?? "bg-accent text-accent-foreground"),
    day.outside && (classNames.outside ?? "text-muted-foreground"),
    day.selected && (classNames.selected ?? selected),
    day.disabled && (classNames.disabled ?? "text-muted-foreground opacity-50"),
    middle && classNames.range_middle,
  );
}

/** The class names of the ends of a range, on the days the range modifiers mark: a range with no end marks none. */
function rangeEndsClassName(
  modifiers: DayModifiers,
  { range_end, range_start }: CalendarClassNames,
) {
  return cn(
    modifiers.range_start && range_start,
    modifiers.range_end && range_end,
  );
}

function dayCellClassName(
  day: CalendarDayState,
  interactive: boolean,
  { classNames }: CalendarLook,
) {
  return cn(
    classNames.day ??
      "relative size-9 p-0 text-center text-sm focus-within:z-20",
    interactive && "group focus-visible:outline-none",
    interactive && !day.disabled && "cursor-pointer",
    stateClassName(day, classNames),
  );
}

/** The look of a day inside its cell. The cell keeps focus and this shows it. */
function dayButtonLook(
  day: CalendarDayState,
  { classNames, styles }: CalendarLook,
) {
  return {
    className: cn(
      classNames.day_button ??
        cn(buttonVariants({ variant: "ghost" }), "size-9 p-0 font-normal"),
      "group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2",
      day.disabled && "pointer-events-none opacity-50",
    ),
    style: styles.day_button,
  };
}

type DayContentProperties = {
  date: Date;
  day: CalendarDayState;
  interactive: boolean;
  look: CalendarLook;
  modifiers: DayModifiers;
  text: string;
};

function DayContent({
  date,
  day,
  interactive,
  look,
  modifiers,
  text,
}: DayContentProperties) {
  if (!interactive) {
    return text;
  }
  const { className, style } = dayButtonLook(day, look);
  const Button = look.components.DayButton;

  return Button ? (
    <Button
      aria-hidden="true"
      className={className}
      day={{ date }}
      modifiers={modifiers}
      style={style}
      tabIndex={-1}
      type="button"
    >
      {text}
    </Button>
  ) : (
    <span className={className} style={style}>
      {text}
    </span>
  );
}

export type DayCellProperties = {
  cell: CalendarGridCell;
  dayOptions: DayOptions;
  idPrefix: string;
  interactive: boolean;
  look: CalendarLook;
  showOutsideDays: boolean;
};

/** The modifiers a day shows with: the calendar's own, the selection's, then yours. */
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
      rangeEnd: false,
      rangeMiddle: false,
      rangeStart: false,
      selected: false,
      today: day.today,
      ...dayOptions.flagsOf(date),
    },
    dayOptions.modifiers,
  );
}

type CellProperties = {
  cell: CalendarGridCell;
  date: Date;
  interactive: boolean;
  look: CalendarLook;
  modifiers: DayModifiers;
  props: React.ComponentProps<"td">;
  text: string;
};

/**
 * The name of a day: yours, else the visible number then the calendar's own.
 * The own name starts with the number, so it contains the visible text
 * (WCAG 2.5.3).
 */
function cellLabel({
  date,
  interactive,
  look,
  modifiers,
  props,
  text,
}: CellProperties) {
  const own = interactive
    ? look.labels.labelDayButton
    : look.labels.labelGridcell;
  return own ? own(date, modifiers) : `${text}, ${props["aria-label"]}`;
}

/** The cell of a day: the calendar's `td`, or the `Day` you draw. */
function renderCell(properties: CellProperties) {
  const { cell, date, look, modifiers, props } = properties;
  const cellProps = {
    ...props,
    ...dayEvents(props, look.events, { date, modifiers }),
    "aria-hidden": cell.hidden || undefined,
    "aria-label": cellLabel(properties),
  };
  const Cell = look.components.Day;

  return Cell ? (
    <Cell {...cellProps} day={{ date }} modifiers={modifiers} />
  ) : (
    <td {...cellProps} />
  );
}

/** One day of a month: its cell, or an empty cell for a hidden day. */
export function DayCell({
  cell,
  dayOptions,
  idPrefix,
  interactive,
  look,
  showOutsideDays,
}: DayCellProperties) {
  const date = fromISODate(cell.date);
  if ((cell.hidden && !showOutsideDays) || dayOptions.isHidden(date)) {
    return (
      <td
        className={cn(calendarLayout.cell, look.classNames.hidden)}
        style={look.styles.hidden}
      />
    );
  }

  const modifiersOf = (day: CalendarDayState) =>
    shownModifiers(date, day, dayOptions);
  const textOf = (day: CalendarDayState) =>
    look.formatters.formatDay?.(date) ?? day.label;
  const classNameOf = (day: CalendarDayState) => {
    const modifiers = modifiersOf(day);
    return cn(
      dayCellClassName(day, interactive, look),
      rangeEndsClassName(modifiers, look.classNames),
      modifiersClassName(modifiers, dayOptions.modifiersClassNames),
    );
  };
  const styleOf = (day: CalendarDayState) => ({
    ...look.styles.day,
    ...modifiersStyle(modifiersOf(day), look.styles),
    ...modifiersStyle(modifiersOf(day), dayOptions.modifiersStyles),
  });
  const cellOf = (props: React.ComponentProps<"td">, day: CalendarDayState) =>
    renderCell({
      cell,
      date,
      interactive,
      look,
      modifiers: modifiersOf(day),
      props,
      text: textOf(day),
    });

  return (
    <CalendarDay
      className={classNameOf}
      // A repeat of a day another month shows needs its own id, or the
      // calendar takes the two for one day.
      id={cell.hidden ? `${idPrefix}-${cell.date}` : undefined}
      // Months side by side each show the days they share; screen readers
      // skip the repeats.
      render={cellOf}
      style={styleOf}
      value={cell.date}
    >
      {(day) => (
        <DayContent
          date={date}
          day={day}
          interactive={interactive}
          look={look}
          modifiers={modifiersOf(day)}
          text={textOf(day)}
        />
      )}
    </CalendarDay>
  );
}
