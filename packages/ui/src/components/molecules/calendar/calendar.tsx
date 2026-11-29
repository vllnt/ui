"use client";

import * as React from "react";

import {
  Calendar as CalendarRoot,
  type CalendarController,
  createCalendarController,
} from "@ui-sdk/react/calendar";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

import { type DateLocale, localeTag, toISOMonth } from "./calendar-dates";
import {
  type DisplayProps,
  firstWeekday,
  monthChanged,
  monthDisplay,
  withoutDisplay,
} from "./calendar-display";
import { inShownMonths } from "./calendar-focus";
import { calendarLayout } from "./calendar-layout";
import { CalendarMonths } from "./calendar-month";
import { type CalendarRuleProps, calendarRules } from "./calendar-rules";

export type CalendarProps = Omit<
  React.ComponentProps<"div">,
  "children" | "defaultValue" | "hidden" | "onSelect"
> &
  CalendarRuleProps &
  DisplayProps & {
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
    /** Show the days of the months before and after at the edges. */
    showOutsideDays?: boolean;
    /** The time zone that says what day today is, like `"America/New_York"`. Defaults to the browser's. */
    timeZone?: string;
    /** The first day of the week, 0 for Sunday. Defaults to the locale's. */
    weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  };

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
      showOutsideDays = true,
      timeZone,
      weekStartsOn,
      ...ruleProps
    } = props;
    const [controller] = React.useState(createCalendarController);
    const months = Math.max(1, Math.floor(numberOfMonths) || 1);
    useInitialFocus(controller, initialFocus);
    const display = monthDisplay(props);
    const { dayOptions, rest, root } = calendarRules(
      ruleProps,
      controller,
      props.disableNavigation
        ? (date) => inShownMonths(controller, months, date)
        : undefined,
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
        onMonthChange={monthChanged(props)}
        pageBy={props.pagedNavigation ? "page" : "month"}
        showOutsideDays={showOutsideDays}
        timeZone={timeZone}
        weekStartsOn={firstWeekday({
          ISOWeek: props.ISOWeek,
          locale,
          weekStartsOn,
        })}
        {...root}
        value={root.value ?? null}
        {...withoutDisplay(rest)}
      >
        <CalendarMonths
          dayOptions={dayOptions}
          display={display}
          interactive={props.mode !== undefined}
          months={months}
          reverse={props.reverseMonths === true}
          showOutsideDays={showOutsideDays}
        />
        {props.footer ? (
          <div
            aria-live="polite"
            className={calendarLayout.footer}
            role="status"
          >
            {props.footer}
          </div>
        ) : null}
      </CalendarRoot>
    );
  },
);

export { Calendar };
