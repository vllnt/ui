import type { CalendarOptions } from "@ui-sdk/react/calendar";

import { eventDate, fromISODate, sameDay, toISODate } from "./calendar-dates";
import { type DateRange, matchesDate } from "./calendar-matchers";
import type { DayFlags, DayModifiers } from "./calendar-modifiers";

/**
 * What `onSelect` hears: the new selection, the day you pressed, that day's
 * modifiers, and the event behind the press.
 */
type Select<TValue> = (
  ...arguments_: [
    selected: TValue,
    triggerDate: Date,
    modifiers: DayModifiers,
    event: Event | undefined,
  ]
) => void;

/** The `mode`, `selected` and `onSelect` props, which go together. */
export type Selection =
  | {
      mode: "multiple";
      onSelect?: Select<Date[] | undefined>;
      selected?: Date[];
    }
  | {
      mode: "range";
      onSelect?: Select<DateRange | undefined>;
      selected?: DateRange;
    }
  | { mode: "single"; onSelect?: Select<Date | undefined>; selected?: Date }
  | { mode?: undefined; onSelect?: undefined; selected?: undefined };

/** The rules a selection follows, and how to describe a day you press. */
export type SelectionRules = {
  /** The most days to select, or the most nights a range spans. */
  max?: number;
  /** The fewest days to select, or the fewest nights a range spans. */
  min?: number;
  /** The modifiers of a day, given what the selection says about it. */
  modifiersOf: (date: Date, flags: Partial<DayFlags>) => DayModifiers;
  /** Whether the selection must keep a day. */
  required?: boolean;
};

/** What the calendar takes to run a selection. `value` stays empty for an empty selection. */
export type SelectionOptions = Pick<
  CalendarOptions,
  | "deselectable"
  | "maxDays"
  | "minDays"
  | "mode"
  | "onAnchorChange"
  | "onValueChange"
  | "readOnly"
> & { value?: string | string[] };

/** The press that changed the selection. */
type Press = {
  date: Date;
  event?: Event;
  flags: Partial<DayFlags>;
};

type Report<TValue> = (selected: TValue, press: Press) => void;

/**
 * The day a press landed on: the day its event hit, else the first date
 * given. An invalid date stands in when a controller changed an empty
 * selection, since no date remains to name.
 */
function triggerDate(
  event: Event | undefined,
  ...fallbacks: (Date | undefined)[]
): Date {
  return (
    eventDate(event) ??
    fallbacks.find((date) => date !== undefined) ??
    new Date(Number.NaN)
  );
}

function reporter<TValue>(
  onSelect: Select<TValue> | undefined,
  rules: SelectionRules,
): Report<TValue> {
  return (selected, { date, event, flags }) => {
    onSelect?.(selected, date, rules.modifiersOf(date, flags), event);
  };
}

function singleOptions(
  { onSelect, selected }: Extract<Selection, { mode: "single" }>,
  rules: SelectionRules,
): SelectionOptions {
  const report = reporter(onSelect, rules);
  return {
    deselectable: rules.required !== true,
    mode: "single",
    onValueChange: (value, { event }) => {
      const next = typeof value === "string" ? fromISODate(value) : undefined;
      report(next, {
        date: triggerDate(event, next, selected),
        event,
        flags: { selected: next !== undefined },
      });
    },
    value: toISODate(selected),
  };
}

function multipleOptions(
  { onSelect, selected = [] }: Extract<Selection, { mode: "multiple" }>,
  rules: SelectionRules,
): SelectionOptions {
  const report = reporter(onSelect, rules);
  const keepsMinimum =
    selected.length === rules.min ||
    (rules.required === true && selected.length === 1);
  const reachesMaximum = (rules.max ?? 0) > 0 && selected.length === rules.max;
  return {
    mode: "multiple",
    onValueChange: (value, { event }) => {
      const next = Array.isArray(value) ? value.map(fromISODate) : [];
      if (next.length < selected.length ? keepsMinimum : reachesMaximum) {
        return;
      }
      const date = triggerDate(event, next.at(-1), selected.at(-1));
      report(next.length > 0 ? next : undefined, {
        date,
        event,
        flags: { selected: next.some((item) => sameDay(item, date)) },
      });
    },
    value: selected.flatMap((date) => toISODate(date) ?? []),
  };
}

/** What a range says about a day: whether it starts, ends or holds it. */
function rangeFlags(
  range: DateRange | undefined,
  date: Date,
): Partial<DayFlags> {
  const start = range?.from !== undefined && sameDay(range.from, date);
  const end = range?.to !== undefined && sameDay(range.to, date);
  const selected = matchesDate(date, range);
  return {
    rangeEnd: end,
    rangeMiddle: selected && !start && !end,
    rangeStart: start,
    selected,
  };
}

/** A range's length in days from the nights it spans, since both ends count. */
const daysOf = (nights?: number) =>
  nights === undefined ? undefined : nights + 1;

/** Reports the start of a range on its first press, and Escape clearing it. */
function rangeAnchorChange(
  report: Report<DateRange | undefined>,
  rules: SelectionRules,
  selected?: DateRange,
): NonNullable<CalendarOptions["onAnchorChange"]> {
  return (anchor, details) => {
    if (anchor) {
      const start = fromISODate(anchor);
      const open = { from: start };
      report(open, {
        date: triggerDate(details.event, start),
        event: details.event,
        flags: rangeFlags(open, start),
      });
    } else if (details.reason === "escape-key") {
      if (rules.required === true) {
        details.cancel();
        return;
      }
      report(undefined, {
        date: triggerDate(details.event, selected?.from),
        event: details.event,
        flags: {},
      });
    }
  };
}

/**
 * A range reports once both ends exist; the first press reports an open
 * range, as react-day-picker did. `min` and `max` count nights, so they ask
 * the calendar for one day more.
 */
function rangeOptions(
  { onSelect, selected }: Extract<Selection, { mode: "range" }>,
  rules: SelectionRules,
): SelectionOptions {
  const report = reporter(onSelect, rules);
  const from = toISODate(selected?.from);
  const to = toISODate(selected?.to);
  return {
    maxDays: daysOf(rules.max),
    minDays: daysOf(rules.min),
    mode: "range",
    onAnchorChange: rangeAnchorChange(report, rules, selected),
    onValueChange: (value, { event }) => {
      const range =
        Array.isArray(value) && value.length === 2
          ? { from: fromISODate(value[0]), to: fromISODate(value[1]) }
          : undefined;
      const date = triggerDate(event, range?.to, selected?.to);
      report(range, { date, event, flags: rangeFlags(range, date) });
    },
    value: from && to ? [from, to].sort() : undefined,
  };
}

/**
 * Translates `selected` and `onSelect` to the calendar's ISO dates, and
 * applies `required`, `min` and `max`. The calendar shows the `selected` it
 * gets and nothing else, as react-day-picker did.
 */
export function selectionOptions(
  selection: Selection,
  rules: SelectionRules,
): SelectionOptions {
  switch (selection.mode) {
    case "multiple":
      return multipleOptions(selection, rules);
    case "range":
      return rangeOptions(selection, rules);
    case "single":
      return singleOptions(selection, rules);
    case undefined:
      return { mode: "single", readOnly: true };
  }
}
