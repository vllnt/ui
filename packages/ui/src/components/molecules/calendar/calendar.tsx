"use client";

import * as React from "react";

import {
  Calendar as CalendarRoot,
  type CalendarController,
  CalendarDay,
  type CalendarDayState,
  CalendarGrid,
  type CalendarGridCell,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  createCalendarController,
} from "@ui-sdk/react/calendar";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";
import { buttonVariants } from "../../atoms/button/button";

import {
  type DateLocale,
  fromISODate,
  localeTag,
  localeWeekStart,
  toISOMonth,
} from "./calendar-dates";
import { calendarLayout } from "./calendar-layout";
import {
  dayModifiers,
  modifiersClassName,
  modifiersStyle,
} from "./calendar-modifiers";
import {
  type CalendarRuleProps,
  calendarRules,
  type DayOptions,
} from "./calendar-rules";
import { useCalendarSelection } from "./calendar-selection";

export type CalendarProps = Omit<
  React.ComponentProps<"div">,
  "children" | "defaultValue" | "hidden" | "onSelect"
> &
  CalendarRuleProps & {
    /** The first month to show, when uncontrolled. Defaults to the selected date's month, else this month. */
    defaultMonth?: Date;
    /** Show six weeks in every month, so the calendar keeps its height. */
    fixedWeeks?: boolean;
    /** Focus the day that holds the tab stop (the selected day, else today) once the calendar shows. */
    initialFocus?: boolean;
    /** The language of the names and labels, like `"fr"` or a date-fns locale. Defaults to the page's language. */
    locale?: DateLocale | string;
    /** The first month to show. Pass it to control the calendar. */
    month?: Date;
    /** The number of months shown side by side. */
    numberOfMonths?: number;
    onMonthChange?: (month: Date) => void;
    /** Show the days of the months before and after at the edges. */
    showOutsideDays?: boolean;
    /** The time zone that says what day today is, like `"America/New_York"`. Defaults to the browser's. */
    timeZone?: string;
    /** The first day of the week, 0 for Sunday. Defaults to the locale's. */
    weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  };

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

type DayCellProperties = {
  cell: CalendarGridCell;
  dayOptions: DayOptions;
  idPrefix: string;
  interactive: boolean;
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

function DayCell({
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

type CalendarMonthProperties = {
  dayOptions: DayOptions;
  interactive: boolean;
  offset: number;
  showOutsideDays: boolean;
};

/** One month: its caption above a table of weekday headers and weeks. */
function CalendarMonth({
  dayOptions,
  interactive,
  offset,
  showOutsideDays,
}: CalendarMonthProperties) {
  const idPrefix = React.useId();

  return (
    <CalendarGrid
      className={calendarLayout.table}
      offset={offset}
      render={(gridProps, grid) => (
        <div className={calendarLayout.month}>
          <div className={calendarLayout.caption}>
            <span
              aria-live="polite"
              className={calendarLayout.captionLabel}
              role="status"
            >
              {grid.label}
            </span>
          </div>
          <table {...gridProps} />
        </div>
      )}
    >
      {(grid) => (
        <>
          <CalendarWeekdays className={calendarLayout.weekdays}>
            {(index) => (
              <CalendarWeekday className={calendarLayout.weekday} index={index}>
                {(weekday) => weekday.label.slice(0, 2)}
              </CalendarWeekday>
            )}
          </CalendarWeekdays>
          <tbody>
            {grid.weeks.map((week) => (
              <tr className={calendarLayout.week} key={week[0]?.date}>
                {week.map((cell) => (
                  <DayCell
                    cell={cell}
                    dayOptions={dayOptions}
                    idPrefix={idPrefix}
                    interactive={interactive}
                    key={cell.date}
                    showOutsideDays={showOutsideDays}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </>
      )}
    </CalendarGrid>
  );
}

const stepClassName = (side: "left" | "right") =>
  cn(
    buttonVariants({ variant: "outline" }),
    "size-7 bg-transparent p-0 opacity-50 hover:opacity-100 aria-disabled:pointer-events-none absolute",
    side === "left" ? "left-1" : "right-1",
  );

function CalendarNavigation() {
  return (
    <nav aria-label="Navigation bar" className={calendarLayout.nav}>
      <CalendarPrevious
        aria-label="Go to the Previous Month"
        className={stepClassName("left")}
      >
        <ChevronLeft className="size-4" />
      </CalendarPrevious>
      <CalendarNext
        aria-label="Go to the Next Month"
        className={stepClassName("right")}
      >
        <ChevronRight className="size-4" />
      </CalendarNext>
    </nav>
  );
}

/** Focuses the calendar's tab stop once it shows. */
function useInitialFocus(controller: CalendarController, enabled?: boolean) {
  React.useEffect(() => {
    if (!enabled) {
      return;
    }
    // The calendar reads today on the client after it mounts, so wait a
    // frame for the tab stop to land on today.
    const frame = requestAnimationFrame(() => {
      controller.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [controller, enabled]);
}

/**
 * A month grid for picking dates, built on ui-sdk's calendar: one tab stop,
 * arrow keys move by day and week, Page Up and Page Down by month. It shows
 * the `selected` it gets. Without a `mode` it displays the month and picks
 * nothing.
 */
const Calendar = /* @__PURE__ */ named(
  "Calendar",
  function Calendar(props: CalendarProps) {
    const {
      className,
      defaultMonth,
      fixedWeeks,
      initialFocus,
      locale,
      month,
      numberOfMonths = 1,
      onMonthChange,
      showOutsideDays = true,
      timeZone,
      weekStartsOn,
      ...ruleProps
    } = props;
    const [controller] = React.useState(createCalendarController);
    const months = Math.max(1, Math.floor(numberOfMonths) || 1);
    useInitialFocus(controller, initialFocus);
    const selection = useCalendarSelection(ruleProps);
    const { dayOptions, rest, root } = calendarRules(
      ruleProps,
      controller,
      selection,
    );

    return (
      <CalendarRoot
        className={cn(calendarLayout.root, className)}
        controller={controller}
        defaultMonth={toISOMonth(defaultMonth)}
        fixedWeeks={fixedWeeks}
        locale={localeTag(locale)}
        month={toISOMonth(month)}
        months={months}
        onMonthChange={
          onMonthChange
            ? (value: string) => {
                onMonthChange(fromISODate(`${value}-01`));
              }
            : undefined
        }
        showOutsideDays={showOutsideDays}
        timeZone={timeZone}
        weekStartsOn={weekStartsOn ?? localeWeekStart(locale)}
        {...root}
        value={root.value ?? null}
        {...rest}
      >
        <div className={calendarLayout.months}>
          <CalendarNavigation />
          {Array.from({ length: months }, (_, offset) => (
            <CalendarMonth
              dayOptions={dayOptions}
              interactive={props.mode !== undefined}
              key={offset}
              offset={offset}
              showOutsideDays={showOutsideDays}
            />
          ))}
        </div>
      </CalendarRoot>
    );
  },
);

export { Calendar };
