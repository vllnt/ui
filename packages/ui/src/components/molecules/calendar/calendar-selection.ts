import * as React from "react";

import type { CalendarOptions } from "@ui-sdk/react/calendar";

import { eventDate, sameDay, toISODate } from "./calendar-dates";
import { type DateRange, matchesDate } from "./calendar-matchers";
import type { DayFlags, DayModifiers } from "./calendar-modifiers";
import { pressRange, type RangeRules } from "./calendar-range";

/**
 * What `onSelect` hears: the new selection, the day you pressed, that day's
 * modifiers as they were before the press, and the event behind the press.
 */
type Select<TValue> = (
  ...arguments_: [
    selected: TValue,
    triggerDate: Date,
    modifiers: DayModifiers,
    event: Event | undefined,
  ]
) => void;

/**
 * The `onSelect` and `required` props, which go together. A selection that is
 * `required` is never empty, so its `onSelect` never hears `undefined`.
 */
type Listener<TValue> =
  | { onSelect?: Select<TValue>; required: true }
  | { onSelect?: Select<TValue | undefined>; required?: false };

/** The `mode`, `selected`, `onSelect` and `required` props, which go together. */
export type Selection =
  | ({ mode: "multiple"; selected?: Date[] } & Listener<Date[]>)
  | ({ mode: "range"; selected?: DateRange } & Listener<DateRange>)
  | ({ mode: "single"; selected?: Date } & Listener<Date>)
  | { mode?: undefined; onSelect?: undefined; selected?: undefined };

/** The rules a selection follows, and how to describe a day you press. */
export type SelectionRules = RangeRules & {
  /** The modifiers of a day, given what the selection says about it. */
  modifiersOf: (date: Date, flags: Partial<DayFlags>) => DayModifiers;
};

/** What the calendar takes to show a selection and hear its presses. `value` stays empty for an empty selection. */
export type SelectionOptions = Pick<
  CalendarOptions,
  "deselectable" | "mode" | "onAnchorChange" | "onValueChange" | "readOnly"
> & { value?: string | string[] };

/** The part of a change the calendar reports that a press needs. */
type PressDetails = { cancel: () => void; event?: Event };

type Report<TValue> = (selected: TValue, date: Date, event?: Event) => void;

type Kept = Selection["selected"];

/** The selection that runs on `kept`, in the mode the props have. */
function keptSelection(
  mode: Selection["mode"],
  kept: Kept,
  onSelect: (selected: Kept) => void,
): Selection {
  switch (mode) {
    case "multiple":
      return {
        mode,
        onSelect,
        selected: Array.isArray(kept) ? kept : undefined,
      };
    case "range":
      return {
        mode,
        onSelect,
        selected:
          kept instanceof Date || Array.isArray(kept) ? undefined : kept,
      };
    case "single":
      return {
        mode,
        onSelect,
        selected: kept instanceof Date ? kept : undefined,
      };
    case undefined:
      return {};
  }
}

/**
 * Gives a selection with no `onSelect` a value of its own, as
 * react-day-picker did: it starts from `selected`, takes each press, and
 * ignores a later `selected`.
 */
export function useCalendarSelection(selection: Selection): Selection {
  const [kept, keep] = React.useState<Kept>(selection.selected);
  return selection.onSelect === undefined
    ? keptSelection(selection.mode, kept, (selected) => {
        keep(selected);
      })
    : selection;
}

/**
 * What a range says about a day: whether it holds it, and, once the range has
 * both ends, whether it starts, ends or runs through it. An open range holds
 * its one day and marks no start or end, as in react-day-picker.
 */
function rangeFlags(
  range: DateRange | undefined,
  date: Date,
): Partial<DayFlags> {
  const from = range?.from;
  const to = range?.to;
  const closed = from !== undefined && to !== undefined;
  const start = closed && sameDay(from, date);
  const end = closed && sameDay(to, date);
  const selected = matchesDate(date, range);
  return {
    rangeEnd: end,
    rangeMiddle: closed && selected && !start && !end,
    rangeStart: start,
    selected,
  };
}

/** What a selection says about a day: whether it holds it, and for a range, where. */
export function selectionFlags(
  selection: Selection,
  date: Date,
): Partial<DayFlags> {
  switch (selection.mode) {
    case "multiple":
      return {
        selected:
          selection.selected?.some((item) => sameDay(item, date)) ?? false,
      };
    case "range":
      return rangeFlags(selection.selected, date);
    case "single":
      return {
        selected:
          selection.selected !== undefined && sameDay(selection.selected, date),
      };
    case undefined:
      return {};
  }
}

/**
 * The day a press landed on. The calendar never keeps a selection of its
 * own, so `cancel` leaves each press to the parent, who hears it as `onSelect`.
 */
function pressedDate(details: PressDetails): Date | undefined {
  details.cancel();
  return eventDate(details.event);
}

/**
 * Hands each press to `onSelect`. A `required` selection is never empty, so
 * its `onSelect` hears no empty selection. The two calls stay apart because
 * each branch gives `onSelect` its own type, which one joined test would lose.
 */
function reporter<TValue>(
  { onSelect, required }: Listener<TValue>,
  selection: Selection,
  rules: SelectionRules,
): Report<TValue | undefined> {
  return (selected, date, event) => {
    const modifiers = rules.modifiersOf(date, selectionFlags(selection, date));
    if (required !== true) {
      onSelect?.(selected, date, modifiers, event);
    } else if (selected !== undefined) {
      onSelect?.(selected, date, modifiers, event);
    }
  };
}

/** The date a single selection holds after a press. */
function pressSingle(
  selected: Date | undefined,
  date: Date,
  required?: boolean,
): Date | undefined {
  return required !== true && selected !== undefined && sameDay(selected, date)
    ? undefined
    : date;
}

/**
 * The dates a multi-day selection holds after a press, as react-day-picker
 * made them: a pressed day goes in, or comes out; once `max` days are in,
 * the pressed day starts over. Nothing when `min` or `required` keeps a day.
 */
function pressMultiple(
  selected: readonly Date[],
  date: Date,
  { max, min, required }: SelectionRules,
): Date[] | undefined {
  if (!selected.some((item) => sameDay(item, date))) {
    return selected.length === max ? [date] : [...selected, date];
  }
  const keeps =
    selected.length === min || (required === true && selected.length === 1);
  return keeps ? undefined : selected.filter((item) => !sameDay(item, date));
}

function singleOptions(
  selection: Extract<Selection, { mode: "single" }>,
  rules: SelectionRules,
): SelectionOptions {
  const { selected } = selection;
  const report = reporter(selection, selection, rules);
  return {
    deselectable: true,
    mode: "single",
    onValueChange: (_value, details) => {
      const date = pressedDate(details);
      if (date !== undefined) {
        report(
          pressSingle(selected, date, rules.required),
          date,
          details.event,
        );
      }
    },
    value: toISODate(selected),
  };
}

function multipleOptions(
  selection: Extract<Selection, { mode: "multiple" }>,
  rules: SelectionRules,
): SelectionOptions {
  const { selected = [] } = selection;
  const report = reporter(selection, selection, rules);
  return {
    mode: "multiple",
    onValueChange: (_value, details) => {
      const date = pressedDate(details);
      const next =
        date === undefined ? undefined : pressMultiple(selected, date, rules);
      if (date !== undefined && next !== undefined) {
        report(next, date, details.event);
      }
    },
    value: selected.flatMap((date) => toISODate(date) ?? []),
  };
}

/** The ends of a range, as the calendar shows them: an open range shows its one day. */
function rangeValue(range?: DateRange): [string, string] | undefined {
  const ends = [range?.from, range?.to]
    .flatMap((date) => toISODate(date) ?? [])
    .sort();
  const [first] = ends;
  const last = ends.at(-1);
  return first === undefined || last === undefined ? undefined : [first, last];
}

/**
 * The calendar starts a range on every press, since it never keeps one; the
 * press goes to `onSelect` as the range react-day-picker would make.
 */
function rangeOptions(
  selection: Extract<Selection, { mode: "range" }>,
  rules: SelectionRules,
): SelectionOptions {
  const { selected } = selection;
  const report = reporter(selection, selection, rules);
  return {
    mode: "range",
    onAnchorChange: (_anchor, details) => {
      const date = pressedDate(details);
      if (date !== undefined) {
        report(pressRange(selected, date, rules), date, details.event);
      }
    },
    value: rangeValue(selected),
  };
}

/**
 * Translates `selected` and `onSelect` to the calendar's ISO dates, and
 * makes the selection react-day-picker made of each press, with `required`,
 * `min`, `max` and `excludeDisabled`. The calendar shows the `selected` it
 * gets and nothing else.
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
