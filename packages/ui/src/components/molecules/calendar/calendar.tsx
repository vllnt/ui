"use client";

import * as React from "react";

import {
  Calendar as CalendarRoot,
  type CalendarController,
  createCalendarController,
} from "@ui-sdk/react/calendar";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";

import { boundedMonth, monthBounds } from "./calendar-bounds";
import { type DateLocale, localeTag, toISOMonth } from "./calendar-dates";
import { calendarDisplay, type CalendarDisplayProps } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";
import type { CalendarLookProps } from "./calendar-look";
import { CalendarMonths } from "./calendar-month";
import { type CalendarRuleProps, calendarRules } from "./calendar-rules";
import { useCalendarSelection } from "./calendar-selection";

export type CalendarProps = Omit<
  React.ComponentProps<"div">,
  "children" | "defaultValue" | "hidden" | "onSelect"
> &
  CalendarRuleProps &
  CalendarDisplayProps &
  CalendarLookProps & {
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
      ...ruleProps
    } = props;
    const [controller] = React.useState(createCalendarController);
    const months = Math.max(1, Math.floor(numberOfMonths) || 1);
    const bounds = monthBounds(props);
    useInitialFocus(controller, initialFocus);
    const shown = calendarDisplay(props, controller, months);
    const selection = useCalendarSelection(ruleProps);
    const { dayOptions, rest, root } = calendarRules(ruleProps, controller, {
      canFocus: shown.canFocus,
      selection,
    });
    const { classNames, styles } = shown.display.look;

    return (
      <CalendarRoot
        className={cn(calendarLayout.root, classNames.root, className)}
        controller={controller}
        defaultMonth={toISOMonth(boundedMonth(defaultMonth, bounds, months))}
        fixedWeeks={fixedWeeks}
        locale={localeTag(locale)}
        month={toISOMonth(boundedMonth(month, bounds, months))}
        months={months}
        showOutsideDays={showOutsideDays}
        timeZone={ruleProps.timeZone}
        {...shown.root}
        {...root}
        value={root.value ?? null}
        {...rest}
        style={{ ...styles.root, ...props.style }}
      >
        <CalendarMonths
          dayOptions={dayOptions}
          display={shown.display}
          interactive={
            props.mode !== undefined || props.onDayClick !== undefined
          }
          months={months}
          reverse={props.reverseMonths === true}
          showOutsideDays={showOutsideDays}
        />
      </CalendarRoot>
    );
  },
);

export { Calendar };
