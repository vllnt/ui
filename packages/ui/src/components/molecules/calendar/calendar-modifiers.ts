import type * as React from "react";

import { type Matchers, matchesDate } from "./calendar-matchers";

/** Your own named groups of days, each one the dates a matcher names. */
export type Modifiers = Record<string, Matchers | undefined>;

/** The class names to put on the days of each modifier, by modifier name. */
export type ModifiersClassNames = Record<string, string | undefined>;

/** The styles to put on the days of each modifier, by modifier name. */
export type ModifiersStyles = Record<string, React.CSSProperties | undefined>;

/**
 * Which modifiers a day has, by name: `true` when it has it. The built-in
 * names are `disabled`, `hidden`, `outside`, `range_end`, `range_middle`,
 * `range_start`, `selected` and `today`; yours come with them.
 */
export type DayModifiers = Record<string, boolean>;

/** What the calendar knows about a day without your modifiers. */
export type DayFlags = {
  disabled: boolean;
  hidden: boolean;
  outside: boolean;
  rangeEnd: boolean;
  rangeMiddle: boolean;
  rangeStart: boolean;
  selected: boolean;
  today: boolean;
};

/**
 * The modifiers of one day: the built-in ones, then each of yours. A
 * modifier of yours with a built-in name replaces the built-in one.
 */
export function dayModifiers(
  date: Date,
  flags: DayFlags,
  modifiers?: Modifiers,
): DayModifiers {
  return Object.fromEntries([
    ["disabled", flags.disabled],
    ["hidden", flags.hidden],
    ["outside", flags.outside],
    ["range_end", flags.rangeEnd],
    ["range_middle", flags.rangeMiddle],
    ["range_start", flags.rangeStart],
    ["selected", flags.selected],
    ["today", flags.today],
    ...Object.entries(modifiers ?? {}).map(
      ([name, matcher]): [string, boolean] => [
        name,
        matchesDate(date, matcher),
      ],
    ),
  ]);
}

/** The entries of a by-name map that belong to the modifiers a day has. */
function activeEntries<TValue>(
  active: DayModifiers,
  byName: Record<string, TValue | undefined> | undefined,
): TValue[] {
  return Object.entries(byName ?? {}).flatMap(([name, value]) =>
    active[name] && value !== undefined ? [value] : [],
  );
}

/** The class names of the modifiers a day has, joined. */
export function modifiersClassName(
  active: DayModifiers,
  classNames?: ModifiersClassNames,
): string | undefined {
  return activeEntries(active, classNames).join(" ") || undefined;
}

/** The styles of the modifiers a day has, merged in listed order. */
export function modifiersStyle(
  active: DayModifiers,
  styles?: ModifiersStyles,
): React.CSSProperties | undefined {
  const matching = activeEntries(active, styles);
  return matching.length > 0
    ? matching.reduce<React.CSSProperties>(
        (merged, style) => ({ ...merged, ...style }),
        {},
      )
    : undefined;
}
