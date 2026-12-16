"use client";

import * as React from "react";

import { named } from "../../../lib/named";

import type { CalendarProps } from "./calendar";
import { initialMonths, monthBounds, shownMonths } from "./calendar-bounds";
import { localeTag } from "./calendar-dates";
import { firstWeekday } from "./calendar-display";
import { CalendarFallback } from "./calendar-fallback";

const LoadedCalendar = /* @__PURE__ */ React.lazy(() =>
  import("./calendar").then((module_) => ({ default: module_.Calendar })),
);

/**
 * A Calendar that loads on demand, for the places that show it after a press,
 * like a popover. Until it arrives, blank space of the same size holds its
 * place, so what holds it doesn't jump.
 */
const LazyCalendar = /* @__PURE__ */ named(
  "LazyCalendar",
  function LazyCalendar(props: CalendarProps) {
    const { captionLayout, fixedWeeks, footer, locale } = props;
    const { hideNavigation, hideWeekdays, navLayout } = props;
    const { numberOfMonths, showWeekNumber } = props;
    const months = Math.max(1, Math.floor(numberOfMonths ?? 1) || 1);
    const opening = initialMonths(props, months);
    const month = opening.month ?? opening.defaultMonth;

    return (
      <React.Suspense
        fallback={
          <CalendarFallback
            captionLayout={captionLayout}
            fixedWeeks={fixedWeeks}
            footer={Boolean(footer)}
            hideNavigation={hideNavigation}
            hideWeekdays={hideWeekdays}
            locale={localeTag(locale)}
            month={month}
            navLayout={navLayout}
            numberOfMonths={shownMonths(month, monthBounds(props), months)}
            showWeekNumber={showWeekNumber}
            weekStartsOn={firstWeekday(props)}
          />
        }
      >
        <LoadedCalendar {...props} />
      </React.Suspense>
    );
  },
);

export { LazyCalendar };
