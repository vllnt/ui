import type * as React from "react";

import type { CalendarDayEventProps } from "./calendar-look";
import type { DayModifiers } from "./calendar-modifiers";

type Own = React.ComponentProps<"td">;

/** A day and its modifiers: `selected`, `today`, `outside` and the rest, plus your own. */
export type DayInfo = { date: Date; modifiers: DayModifiers };

type Mine<TEvent> = (
  date: Date,
  modifiers: DayModifiers,
  event: TEvent,
) => void;

/** The handler the calendar has, then yours, which also hears the day and its modifiers. */
function chain<TEvent>(
  own: ((event: TEvent) => void) | undefined,
  mine: Mine<TEvent> | undefined,
  { date, modifiers }: DayInfo,
): ((event: TEvent) => void) | undefined {
  if (!mine) {
    return own;
  }
  return (event) => {
    own?.(event);
    mine(date, modifiers, event);
  };
}

/** A handler that stays quiet on a disabled day, as react-day-picker's click does. */
function whenEnabled<TEvent>(
  mine: Mine<TEvent> | undefined,
): Mine<TEvent> | undefined {
  return (
    mine &&
    ((date, modifiers, event) => {
      if (!modifiers.disabled) {
        mine(date, modifiers, event);
      }
    })
  );
}

function pointerEvents(own: Own, mine: CalendarDayEventProps, day: DayInfo) {
  return {
    onClick: chain(own.onClick, whenEnabled(mine.onDayClick), day),
    onMouseEnter: chain(own.onMouseEnter, mine.onDayMouseEnter, day),
    onMouseLeave: chain(own.onMouseLeave, mine.onDayMouseLeave, day),
    onPointerEnter: chain(own.onPointerEnter, mine.onDayPointerEnter, day),
    onPointerLeave: chain(own.onPointerLeave, mine.onDayPointerLeave, day),
  };
}

function keyEvents(own: Own, mine: CalendarDayEventProps, day: DayInfo) {
  return {
    onBlur: chain(own.onBlur, mine.onDayBlur, day),
    onFocus: chain(own.onFocus, mine.onDayFocus, day),
    onKeyDown: chain(own.onKeyDown, mine.onDayKeyDown, day),
    onKeyPress: chain(own.onKeyPress, mine.onDayKeyPress, day),
    onKeyUp: chain(own.onKeyUp, mine.onDayKeyUp, day),
  };
}

function touchEvents(own: Own, mine: CalendarDayEventProps, day: DayInfo) {
  return {
    onTouchCancel: chain(own.onTouchCancel, mine.onDayTouchCancel, day),
    onTouchEnd: chain(own.onTouchEnd, mine.onDayTouchEnd, day),
    onTouchMove: chain(own.onTouchMove, mine.onDayTouchMove, day),
    onTouchStart: chain(own.onTouchStart, mine.onDayTouchStart, day),
  };
}

/**
 * The event handlers of a day's cell: what the calendar's own cell has, then
 * your `onDay*` handlers, which also hear the day and its modifiers. A press
 * still picks the day, and the arrow keys still move.
 */
export function dayEvents(own: Own, mine: CalendarDayEventProps, day: DayInfo) {
  return {
    ...pointerEvents(own, mine, day),
    ...keyEvents(own, mine, day),
    ...touchEvents(own, mine, day),
  };
}
