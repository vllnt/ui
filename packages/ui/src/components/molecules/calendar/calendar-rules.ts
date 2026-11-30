import { todayDate } from "@ui-sdk/core/date";
import type {
  CalendarController,
  CalendarOptions,
} from "@ui-sdk/react/calendar";

import {
  earlierOf,
  isBeyondMonths,
  laterOf,
  type MonthBoundProps,
  monthBounds,
} from "./calendar-bounds";
import { fromISODate, sameDay, toISODate } from "./calendar-dates";
import { withoutDisplay } from "./calendar-display";
import { steerFocus } from "./calendar-focus";
import { withoutLook } from "./calendar-look";
import { type Matchers, matchesDate } from "./calendar-matchers";
import {
  type DayFlags,
  dayModifiers,
  type Modifiers,
  type ModifiersClassNames,
  type ModifiersStyles,
} from "./calendar-modifiers";
import {
  type Selection,
  selectionFlags,
  type SelectionOptions,
  selectionOptions,
  type SelectionRules,
} from "./calendar-selection";

/** The props that say which days a calendar has, which you can pick, and what a press does. */
export type CalendarRuleProps = MonthBoundProps &
  Selection & {
    /** Dates nobody can pick: a date, a list of dates, a `{ from, to }` range, `{ before }`, `{ after }`, `{ dayOfWeek }`, a function that returns `true` for them, or a list of any of these. `true` disables the whole calendar. */
    disabled?: Matchers;
    /** In range mode, refuse a range that holds a disabled date. */
    excludeDisabled?: boolean;
    /** The earliest date to pick. */
    fromDate?: Date;
    /** Dates that show as an empty cell, in any form `disabled` takes. Days before the first month and after the last show as one too. */
    hidden?: Matchers;
    /** The most days to select, or the most nights a range spans. */
    max?: number;
    /** The fewest days to select, or the fewest nights a range spans. */
    min?: number;
    /** Your own groups of days, by name. Style them with `modifiersClassNames` and `modifiersStyles`. */
    modifiers?: Modifiers;
    /** The class names to add to the days of each modifier, built-in or yours. */
    modifiersClassNames?: ModifiersClassNames;
    /** The styles to add to the days of each modifier, built-in or yours. */
    modifiersStyles?: ModifiersStyles;
    /** Keep the selection from becoming empty: pressing the selected day again, or Escape, keeps it. */
    required?: boolean;
    /** In range mode, start a new range at the pressed day when the range is complete or has no start, instead of moving its start or end. */
    resetOnSelect?: boolean;
    /** The time zone that says what day today is, like `"America/New_York"`. Defaults to the browser's. */
    timeZone?: string;
    /** The latest date to pick. */
    toDate?: Date;
    /** The date to treat as today. Defaults to today in `timeZone`. */
    today?: Date;
  };

/** What every day of every month shares: what the selection says about a day, which days hide, and their modifiers. */
export type DayOptions = {
  flagsOf: (date: Date) => Partial<DayFlags>;
  isHidden: (date: Date) => boolean;
  modifiers?: Modifiers;
  modifiersClassNames?: ModifiersClassNames;
  modifiersStyles?: ModifiersStyles;
};

/** The options the calendar root takes from the rules. `value` stays empty for an empty selection. */
export type RuleOptions = Pick<
  CalendarOptions,
  "disabled" | "max" | "min" | "onFocusedChange" | "today" | "unavailable"
> &
  SelectionOptions;

/** The props that are not rules, left for the calendar's root element. */
function withoutRules<TProps extends CalendarRuleProps>({
  captionLayout,
  disabled,
  endMonth,
  excludeDisabled,
  fromDate,
  fromMonth,
  fromYear,
  hidden,
  max,
  min,
  mode,
  modifiers,
  modifiersClassNames,
  modifiersStyles,
  onSelect,
  required,
  resetOnSelect,
  selected,
  startMonth,
  timeZone,
  toDate,
  today,
  toMonth,
  toYear,
  ...rest
}: TProps): Omit<TProps, keyof CalendarRuleProps> {
  return rest;
}

/** The first and last day the calendar can reach, and whether a date is one of its hidden days. */
function dayLimits(props: CalendarRuleProps) {
  const bounds = monthBounds(props);
  return {
    first: laterOf(bounds.first, props.fromDate),
    isHidden: (date: Date) =>
      matchesDate(date, props.hidden) || isBeyondMonths(bounds, date),
    last: earlierOf(bounds.last, props.toDate),
  };
}

/** The day to treat as today: the `today` prop, else today in the `timeZone`, as the calendar shows it. */
const todayOf = ({ timeZone, today }: CalendarRuleProps) =>
  today ?? fromISODate(todayDate(timeZone));

/** The rules a press follows, and how it describes the day it pressed. */
function pressRules(
  props: CalendarRuleProps,
  isHidden: (date: Date) => boolean,
): SelectionRules {
  return {
    disabled: props.disabled,
    excludeDisabled: props.excludeDisabled,
    max: props.max,
    min: props.min,
    modifiersOf: (date, flags) =>
      dayModifiers(
        date,
        {
          disabled: matchesDate(date, props.disabled),
          hidden: isHidden(date),
          outside: false,
          rangeEnd: false,
          rangeMiddle: false,
          rangeStart: false,
          selected: false,
          today: sameDay(date, todayOf(props)),
          ...flags,
        },
        props.modifiers,
      ),
    required: props.required,
    resetOnSelect: props.resetOnSelect,
  };
}

/**
 * The dates `disabled` names, as the calendar takes them. Nothing for `true`
 * or no `disabled`: the calendar's own `disabled` option covers the first.
 */
function unavailableDates({ disabled }: CalendarRuleProps) {
  return typeof disabled === "boolean" || disabled === undefined
    ? undefined
    : (isoDate: string) => matchesDate(fromISODate(isoDate), disabled);
}

/** What the rules need beyond the props: the selection to run on, and which days focus may reach. */
type RuleContext = {
  canFocus?: (date: Date) => boolean;
  selection: Selection;
};

/** What every day shares: what the selection says about it, which days hide, and the modifiers with their class names and styles. */
function dayOptionsOf(
  props: CalendarRuleProps,
  selection: Selection,
  isHidden: (date: Date) => boolean,
): DayOptions {
  return {
    flagsOf: (date) => selectionFlags(selection, date),
    isHidden,
    modifiers: props.modifiers,
    modifiersClassNames: props.modifiersClassNames,
    modifiersStyles: props.modifiersStyles,
  };
}

/**
 * Turns the rule props into what the calendar root takes and what each day
 * needs, and hands back the props that are not rules. `selection` is the
 * `mode`, `selected` and `onSelect` the calendar runs on, which
 * `useCalendarSelection` can make from the props. Focus stays off hidden
 * days and off any day `canFocus` refuses, and the keys step over disabled
 * days.
 */
export function calendarRules<TProps extends CalendarRuleProps>(
  props: TProps,
  controller: CalendarController,
  { canFocus = () => true, selection }: RuleContext,
) {
  const limits = dayLimits(props);
  const root: RuleOptions = {
    ...selectionOptions(selection, pressRules(props, limits.isHidden)),
    disabled: props.disabled === true,
    max: toISODate(limits.last),
    min: toISODate(limits.first),
    onFocusedChange: steerFocus(controller, {
      ...limits,
      isDisabled: (date) => matchesDate(date, props.disabled),
      isHidden: (date) => limits.isHidden(date) || !canFocus(date),
    }),
    today: toISODate(props.today),
    unavailable: unavailableDates(props),
  };
  return {
    dayOptions: dayOptionsOf(props, selection, limits.isHidden),
    rest: withoutLook(withoutDisplay(withoutRules(props))),
    root,
  };
}
