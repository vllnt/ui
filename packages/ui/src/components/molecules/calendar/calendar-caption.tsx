"use client";

import {
  CalendarMonthSelect,
  type CalendarSelectState,
  CalendarYearSelect,
} from "@ui-sdk/react/calendar";

import type { MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";

/** The name or number a select shows now. */
const shownLabel = (state: CalendarSelectState) =>
  state.options.find((option) => option.value === state.value)?.label ??
  String(state.value);

/** What a select shows in place of itself: its choice, as text. */
const asText = (_props: unknown, state: CalendarSelectState) => (
  <span>{shownLabel(state)}</span>
);

/** The options of a select, last to first. */
const lastToFirst = (state: CalendarSelectState) =>
  state.options.toReversed().map((option) => (
    <option disabled={option.disabled} key={option.value} value={option.value}>
      {option.label}
    </option>
  ));

type CaptionProperties = {
  display: Pick<
    MonthDisplay,
    "captionLayout" | "disableNavigation" | "reverseYears"
  >;
  /** The month and year, like "November 2026", which screen readers hear. */
  label: string;
  /** Which of the months shown this is, from 0. The first month holds the selects, as they turn the first month. */
  offset: number;
};

/**
 * A month's caption. A label by default; with a `captionLayout` that says so,
 * the first month swaps its month, its year, or both for a select.
 */
export function MonthCaption({ display, label, offset }: CaptionProperties) {
  const { captionLayout, disableNavigation, reverseYears } = display;
  if (captionLayout === "label" || offset > 0) {
    return (
      <span
        aria-live="polite"
        className={calendarLayout.captionLabel}
        role="status"
      >
        {label}
      </span>
    );
  }
  const off = disableNavigation ? { disabled: true } : {};

  return (
    <>
      <span className={calendarLayout.dropdowns}>
        <CalendarMonthSelect
          aria-label="Choose the Month"
          className={calendarLayout.dropdown}
          render={captionLayout === "dropdown-years" ? asText : undefined}
          {...off}
        />
        <CalendarYearSelect
          aria-label="Choose the Year"
          className={calendarLayout.dropdown}
          render={captionLayout === "dropdown-months" ? asText : undefined}
          {...off}
        >
          {reverseYears ? lastToFirst : undefined}
        </CalendarYearSelect>
      </span>
      <span aria-live="polite" className="sr-only" role="status">
        {label}
      </span>
    </>
  );
}
