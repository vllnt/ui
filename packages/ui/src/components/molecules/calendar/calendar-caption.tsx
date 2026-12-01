"use client";

import {
  CalendarMonthSelect,
  type CalendarSelectOption,
  type CalendarSelectState,
  CalendarYearSelect,
} from "@ui-sdk/react/calendar";

import { cn } from "../../../lib/utils";

import { fromISODate } from "./calendar-dates";
import type { MonthDisplay } from "./calendar-display";
import { calendarLayout } from "./calendar-layout";
import {
  type CalendarFormatters,
  type CalendarLook,
  partProps,
} from "./calendar-look";

/** The text of an option of a select, when a formatter writes it. */
type Describe = (option: CalendarSelectOption) => string;

const shownLabel = (state: CalendarSelectState, describe?: Describe) => {
  const option = state.options.find((item) => item.value === state.value);
  if (!option) {
    return String(state.value);
  }
  return describe ? describe(option) : option.label;
};

/** What a select shows in place of itself: its choice, as text. */
const asText = (describe?: Describe) =>
  function SelectedText(_props: unknown, state: CalendarSelectState) {
    return <span>{shownLabel(state, describe)}</span>;
  };

/** The options of a select, as you formatted them and in the order you asked. Nothing leaves the calendar's own. */
function optionsOf(describe: Describe | undefined, reverse: boolean) {
  return describe || reverse
    ? (state: CalendarSelectState) =>
        (reverse ? [...state.options].reverse() : state.options).map(
          (option) => (
            <option
              disabled={option.disabled}
              key={option.value}
              value={option.value}
            >
              {describe ? describe(option) : option.label}
            </option>
          ),
        )
    : undefined;
}

/** How `formatMonthDropdown` and `formatYearDropdown` write the options of the selects of a month like "2026-11". */
function describers(formatters: CalendarFormatters, month: string) {
  const { formatMonthDropdown, formatYearDropdown } = formatters;
  const year = Number(month.slice(0, 4));
  return {
    months: formatMonthDropdown
      ? (option: CalendarSelectOption) =>
          formatMonthDropdown(new Date(year, option.value - 1, 1))
      : undefined,
    years: formatYearDropdown
      ? (option: CalendarSelectOption) =>
          formatYearDropdown(new Date(option.value, 0, 1))
      : undefined,
  };
}

type SelectsProperties = {
  display: Pick<
    MonthDisplay,
    "captionLayout" | "disableNavigation" | "look" | "reverseYears"
  >;
  /** The month, like "2026-11". */
  month: string;
};

/** The look of one of the two selects: the class and style they share, then their own. */
function selectLook(
  { classNames, styles }: CalendarLook,
  own: "months_dropdown" | "years_dropdown",
  off: boolean,
) {
  return {
    className: cn(
      classNames.dropdown ?? calendarLayout.dropdown,
      classNames[own],
    ),
    style: { ...styles.dropdown, ...styles[own] },
    ...(off ? { disabled: true } : {}),
  };
}

/** The month and year selects of a caption, each a select or the text of its choice. */
function CaptionSelects({ display, month }: SelectsProperties) {
  const { captionLayout, disableNavigation, look, reverseYears } = display;
  const describe = describers(look.formatters, month);

  return (
    <span {...partProps(look, "dropdowns", calendarLayout.dropdowns)}>
      <CalendarMonthSelect
        aria-label={look.labels.labelMonthDropdown?.() ?? "Choose the Month"}
        render={
          captionLayout === "dropdown-years"
            ? asText(describe.months)
            : undefined
        }
        {...selectLook(look, "months_dropdown", disableNavigation)}
      >
        {optionsOf(describe.months, false)}
      </CalendarMonthSelect>
      <CalendarYearSelect
        aria-label={look.labels.labelYearDropdown?.() ?? "Choose the Year"}
        render={
          captionLayout === "dropdown-months"
            ? asText(describe.years)
            : undefined
        }
        {...selectLook(look, "years_dropdown", disableNavigation)}
      >
        {optionsOf(describe.years, reverseYears)}
      </CalendarYearSelect>
    </span>
  );
}

type CaptionProperties = SelectsProperties & {
  /** The month and year, like "November 2026", which screen readers hear. */
  label: string;
  /** Which of the months shown this is, from 0. The first month holds the selects, as they turn the first month. */
  offset: number;
};

/**
 * A month's caption. A label by default; with a `captionLayout` that says so,
 * the first month swaps its month, its year, or both for a select.
 */
export function MonthCaption({
  display,
  label,
  month,
  offset,
}: CaptionProperties) {
  const { captionLayout, look } = display;
  const text =
    look.formatters.formatCaption?.(fromISODate(`${month}-01`)) ?? label;
  if (captionLayout === "label" || offset > 0) {
    return (
      <span
        aria-live="polite"
        role="status"
        {...partProps(look, "caption_label", calendarLayout.captionLabel)}
      >
        {text}
      </span>
    );
  }

  return (
    <>
      <CaptionSelects display={display} month={month} />
      <span aria-live="polite" className="sr-only" role="status">
        {text}
      </span>
    </>
  );
}
